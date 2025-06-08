import fetch from "node-fetch";
import { Ollama } from "ollama";
import fs from "fs";
import path from "path";
import { convert } from "html-to-text";

import { removeFilePaths } from "./helpers/removeFilePaths.js";
import { removeSquareBrackets } from "./helpers/removeSquareBrackets.js";
import { removeSectionsByTitles } from "./helpers/removeSectionsByTitles.js";
import { removeSectionByTitle } from "./helpers/removeSectionByTitle.js";

const ollama = new Ollama({ baseURL: "http://localhost:11434" });

const sessionsDir = path.join(process.cwd(), "search-responses");
if (!fs.existsSync(sessionsDir)) {
  fs.mkdirSync(sessionsDir);
}
const rawFile = path.join(sessionsDir, `search-result-raw.txt`);

async function fetchWikipediaContent(title) {
  const encodedTitle = encodeURIComponent(title.trim());
  const url = `https://en.wikipedia.org/api/rest_v1/page/html/${encodedTitle}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    // const rawText = html
    //   .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    //   .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    //   .replace(/<[^>]+>/g, '')
    //   .replace(/\[\d+\]/g, '') // remove [15]-style references
    //   .replace(/\s+/g, ' ')
    //   .trim();

    return html;
  } catch (err) {
    console.error("Wikipedia fetch error:", err.message);
    return "";
  }
}

async function testWiki(title) {
  const raw = await fetchWikipediaContent(title);
  fs.writeFileSync(rawFile, raw);
  if (!raw) return;

  let curated = convert(raw, {
    wordwrap: false,
  });
  curated = removeSquareBrackets(curated);
  curated = removeFilePaths(curated);

  const titlesToRemove = [
    "SEE ALSO",
    "NOTES",
    "REFERENCES",
    "BIBLIOGRAPHY",
    "EXTERNAL LINKS",
    "* FID",
    "* DDB",
    "FREQUENT COLLABORATORS",
    "CITATIONS",
    "ACADEMIC BOOKS AND JOURNALS",
    "MAGAZINES, NEWSPAPERS AND WEBSITES",
  ];

  curated = removeSectionsByTitles(curated, titlesToRemove);
  curated = removeSectionByTitle(curated, "EXTERNAL LINKS");

  const dummy = `POLITICAL VIEWS

As a public figure, Francoise Hardy was known for her frankness regarding her political views,  which have been described as right-wing .   She was raised in a Gaullist  family and she told Télérama in 2011: "I don't like everything that is said or done on the right, and I don't denigrate everything that is done or said on the left … basically I'm pretty centrist ."  In her 2008 autobiography, she wrote that she "only identif with ecology ", which she considered "neither right nor left". 

While promoting her album Décalages, Hardy was interviewed by the magazine Rockland. The conversation strayed into politics, the 1988 French presidential election  having taken place the day before,  and believing that an off-the-record discussion would not be included in the final article, Hardy expressed contempt for people on the left.  She was outraged when the political part of the interview was published, and defended herself in a televised interview on 13 May with Thierry Ardisson , in which she recounted an altercation with singer Renaud , claiming that he had insulted her for her support of Minister of Culture François Léotard .  In the Rockland interview, she commented about racism in France , saying "We do not talk about anti-French  racism, that there are places where you are more likely to enter if you are not French",  as well as about antisemitism , suggesting that "those who see it everywhere could actually be sowing its seeds."  The singer wrote in her autobiography that she distanced herself from these remarks. 

Hardy was an opponent of the solidarity tax on wealth  (French: impôt de solidarité sur la fortune; ISF). She defended the tax shield  put in place by the government of Nicolas Sarkozy  in 2010 and denounced François Hollande 's tax program during the 2012 French presidential election , telling Paris Match: "I believe that most people do not realize the tragedy that the ISF causes to people in my category. I am forced, almost 70 years old and ill, to sell my apartment and move out."   This prompted her son Thomas Dutronc to write on Twitter : "But no mom, don't worry I'll invite you over to my place just in case..."   Hardy later denied claims that she would be homeless and clarified that "the tragedy is the people who are losing their jobs because of offshoring and the  crisis ". 

Hardy expressed her support for legalising abortion , while distancing herself from feminism .  In 2015, the singer criticized feminist activists  in her essay  "Avis non autorisés ...", in which she wrote: "I find them surly, ugly, that is to say not feminine for two cents. I have never been able to identify in anything with feminists. There are, however, some that I could have idealized..."  

During the 2017–2018 protests in France , Hardy expressed her support for President Emmanuel Macron .`;

  const prompt = `
    CONTEXT: \n
    ${dummy} \n\n
    QUESTION: \n
    What were her political views?
  `;
  const result = await ollama.chat({
    model: "gemma3:12b",
    messages: [
      {
        role: "system",
        content: dummy
      },
      { role: "user", content: `What were her political views?` },
    ],
  });
  const churnedByModel = result.message.content;

  const responseFile = path.join(sessionsDir, `fr-hardy-political-views.txt`);

  fs.writeFileSync(responseFile, churnedByModel);
  // fs.writeFileSync(responseFile, curated);

  // Stefan Busnatu - cardiolog
}

testWiki("Francoise Hardy");
