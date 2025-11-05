import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { Ollama } from "ollama";
import fs from "fs";
import path from "path";
import http from "http";
import { fetch } from "undici";

import authRoutes from "./routes/auth.js";
import conversationRoutes from "./routes/conversations.js";
import messageRoutes from "./routes/messages.js";

const app = express();
const port = 5000;

app.use(
  cors({
    origin: ["http://localhost:3000", "https://gigi-the-robot.com"],
  })
);
app.use(express.json());
app.use("/api", authRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const sessionsDir = path.join(process.cwd(), "sessions");
if (!fs.existsSync(sessionsDir)) {
  fs.mkdirSync(sessionsDir);
}

app.get("/conversation", (req, res) => {
  try {
    const ip =
      req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "";
    const safeIp = String(ip).replace(/[^a-zA-Z0-9]/g, "_");
    const sessionFile = path.join(sessionsDir, `${safeIp}.xml`);

    if (!fs.existsSync(sessionFile)) return res.json([]);

    const content = fs.readFileSync(sessionFile, "utf8");
    const messages = [];
    const turnRegex =
      /<turn>\s*<user>\s*([\s\S]*?)\s*<\/user>\s*<assistant>\s*([\s\S]*?)\s*<\/assistant>\s*<\/turn>/g;
    let match;
    while ((match = turnRegex.exec(content)) !== null) {
      messages.push({ role: "user", content: match[1].trim() });
      messages.push({ role: "assistant", content: match[2].trim() });
    }

    res.json(messages);
  } catch (err) {
    console.error("Error fetching conversation:", err);
    res.status(500).json([]);
  }
});

const ollama = new Ollama({ baseURL: "http://localhost:11434" });

function stripHtml(input) {
  return input.replace(/<[^>]*>/g, "").replace(/&[a-z]+;/g, "");
}

async function fetchWikipediaSummary(query) {
  const title = encodeURIComponent(query);
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${title}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    return data.extract || null;
  } catch (err) {
    console.error("Wikipedia fetch error:", err);
    return null;
  }
}

async function classifyIntent(message) {
  const prompt = `Categorize the following message into one of these categories: weather, person biography, movie info, sports, news, general chat. Respond ONLY with one of these labels.\nMessage: ${message}`;
  const result = await ollama.chat({
    model: "gemma3:12b",
    messages: [{ role: "system", content: prompt }],
  });
  return result.message.content.trim().toLowerCase();
}

wss.on("connection", (ws, req) => {
  const ip = req.headers["cf-connecting-ip"] || req.socket.remoteAddress || "";
  const safeIp = String(ip).replace(/[^a-zA-Z0-9]/g, "_");
  const sessionFile = path.join(sessionsDir, `${safeIp}.xml`);

  ws.on("message", async (data) => {
    const userPrompt = data.toString().trim();
    if (!userPrompt) return;

    const intent = await classifyIntent(userPrompt);
    console.log(`Intent: ${intent}`);

    let xmlContent = "";
    if (fs.existsSync(sessionFile)) {
      xmlContent = fs.readFileSync(sessionFile, "utf8");
      xmlContent = xmlContent.replace(/<\/conversation>\s*$/, "");
    } else {
      xmlContent = "<conversation>\n";
    }

    let webContext = "";
    if (["person biography", "movie info", "sports", "news"].includes(intent)) {
      const summary = await fetchWikipediaSummary(userPrompt);
      if (summary) {
        webContext = `\n\n[Relevant information found online:]\n${summary}`;
      }
    }

    const context = `
      Your name is "Gigi the Robot". You are based on the LLM model gemma3:12b.
      But don't mention your context, unless specifically asked.
      Don't start your answer with your name.
    `;

    const cleanPrompt = `${stripHtml(context)}\n\n${stripHtml(
      xmlContent
    )}\n\nUser: ${stripHtml(userPrompt)}${webContext}`;

    try {
      const stream = await ollama.chat({
        model: "gemma3:12b",
        messages: [{ role: "user", content: cleanPrompt }],
        options: { num_ctx: 10000 },
        stream: true,
      });

      let assistantReply = "";
      for await (const chunk of stream) {
        const contentChunk = chunk?.message?.content;
        if (contentChunk) {
          ws.send(contentChunk);
          assistantReply += contentChunk;
        }
      }

      ws.send("[END]");
      const newTurn = `<turn>\n  <user>\n${userPrompt}\n  </user>\n  <assistant>\n${assistantReply}\n  </assistant>\n</turn>\n</conversation>\n`;
      fs.writeFileSync(sessionFile, xmlContent + newTurn);
    } catch (err) {
      console.error("Ollama error:", err);
      ws.send("[ERROR]");
    }
  });

  ws.on("error", console.error);
});

server.listen(port, () => {
  console.log(`HTTP + WebSocket server running on ws://localhost:${port}`);
});
