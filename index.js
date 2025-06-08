import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { Ollama } from "ollama";
import http from "http";
import { fetch } from "undici";
import authRoutes from "./routes/auth.js";
import conversationRoutes from "./routes/conversations.js";
import messageRoutes from "./routes/messages.js";
import pool from "./db.js";
import url from "url";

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

wss.on("connection", (ws) => {
  let conversationId = null;

  ws.on("message", async (data) => {
    try {
      const text = Buffer.isBuffer(data) ? data.toString() : data;

      // If it's the first message, expect a JSON handshake
      if (!conversationId) {
        try {
          const parsed = JSON.parse(text);
          if (parsed.type === "start" && parsed.conversationId) {
            conversationId = parseInt(parsed.conversationId);
            console.log("Conversation ID set:", conversationId);
            return;
          }
        } catch {
          // If parsing failed, ignore — maybe it's a normal message
        }

        // If no valid conversationId, reject
        ws.close(1008, "Missing or invalid conversationId");
        return;
      }

      const userPrompt = text.trim();
      if (!userPrompt) return;

      const intent = await classifyIntent(userPrompt);
      console.log(`Intent: ${intent}`);

      await pool.query(
        `INSERT INTO messages (conversation_id, sender, content)
         VALUES ($1, 'user', $2)`,
        [conversationId, userPrompt]
      );

      const { rows: history } = await pool.query(
        `SELECT sender, content
           FROM messages
          WHERE conversation_id = $1
       ORDER BY timestamp ASC
          LIMIT 20`,
        [conversationId]
      );

      const contextStr = history
        .map(
          (m) =>
            `${m.sender === "user" ? "User" : "Assistant"}: ${stripHtml(
              m.content
            )}`
        )
        .join("\n");

      let webContext = "";
      if (
        ["person biography", "movie info", "sports", "news"].includes(intent)
      ) {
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

      const cleanPrompt = `${stripHtml(
        context
      )}\n\n${contextStr}\n\nUser: ${stripHtml(userPrompt)}${webContext}`;

      const stream = await ollama.chat({
        model: "gemma3:12b",
        messages: [{ role: "user", content: cleanPrompt }],
        options: { num_ctx: 10000 },
        stream: true,
      });

      let assistantReply = "";
      for await (const chunk of stream) {
        const content = chunk?.message?.content;
        if (content) {
          ws.send(content);
          assistantReply += content;
        }
      }

      ws.send("[END]");

      await pool.query(
        `INSERT INTO messages (conversation_id, sender, content)
         VALUES ($1, 'gigi', $2)`,
        [conversationId, assistantReply]
      );
    } catch (err) {
      console.error("WebSocket handler error:", err);
      ws.send("[ERROR]");
    }
  });

  ws.on("error", console.error);
});

server.listen(port, () => {
  console.log(`HTTP + WebSocket server running on ws://localhost:${port}`);
});
