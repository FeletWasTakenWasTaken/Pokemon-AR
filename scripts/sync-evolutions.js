#!/usr/bin/env node
/**
 * Syncs official evolution chains from https://pokemondb.net/evolution
 * into data/evolutions.json.
 *
 * Usage: node scripts/sync-evolutions.js
 */
const fs = require("fs");
const path = require("path");
const https = require("https");

const EVO_URL = "https://pokemondb.net/evolution";
const OUT_PATH = path.join(__dirname, "..", "data", "evolutions.json");

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "Pokemon-AR-Sync/1.0" } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchText(new URL(res.headers.location, url).href));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve(data));
      })
      .on("error", reject);
  });
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function parseCondition(text) {
  const clean = stripTags(text).replace(/^\(|\)$/g, "").trim();
  const lvMatch = clean.match(/\bLevel\s+(\d+)\b/i);
  if (lvMatch) {
    return { level: Number(lvMatch[1]), text: clean };
  }
  if (/friendship/i.test(clean)) {
    return { level: 18, friendship: true, text: clean };
  }
  return null;
}

function parseEvolutions(html) {
  const evoMap = {};
  // Split by each evolution chain block
  const blocks = html.split('<div class="infocard-list-evo">').slice(1);

  for (const rawBlock of blocks) {
    const endIdx = rawBlock.indexOf("\n\t\t</div>");
    const block = endIdx > 0 ? rawBlock.slice(0, endIdx) : rawBlock.slice(0, 12000);

    // Tokenize into species cards and arrow conditions in document order
    const tokenRe = /<a class="ent-name" href="\/pokedex\/([^"]+)"|<span class="infocard infocard-arrow">[\s\S]*?<small>([\s\S]*?)<\/small><\/span>|<span class="infocard-evo-split">/g;
    const tokens = [];
    let m;
    while ((m = tokenRe.exec(block)) !== null) {
      if (m[1]) tokens.push({ type: "mon", slug: m[1].trim().toLowerCase() });
      else if (m[2]) tokens.push({ type: "arrow", cond: parseCondition(m[2]) });
      else tokens.push({ type: "split" });
    }

    // Walk tokens: track base before a split so branched evolutions map from the shared base
    let lastMon = null;
    let splitBase = null;
    let inSplit = false;
    let pendingCond = null;

    for (const tk of tokens) {
      if (tk.type === "split") {
        inSplit = true;
        splitBase = lastMon;
      } else if (tk.type === "arrow") {
        pendingCond = tk.cond;
      } else if (tk.type === "mon") {
        const from = inSplit && splitBase && pendingCond ? splitBase : lastMon;
        if (from && pendingCond && from !== tk.slug) {
          if (!evoMap[from]) evoMap[from] = [];
          if (!evoMap[from].some((e) => e.to === tk.slug)) {
            evoMap[from].push({ to: tk.slug, level: pendingCond.level, text: pendingCond.text });
          }
        }
        if (!inSplit) lastMon = tk.slug;
        pendingCond = null;
      }
    }
  }

  return evoMap;
}

async function main() {
  console.log(`Fetching ${EVO_URL} ...`);
  const html = await fetchText(EVO_URL);
  const evolutions = parseEvolutions(html);
  const count = Object.keys(evolutions).length;
  if (count < 100) throw new Error(`Only parsed ${count} evolutions`);
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify({ source: EVO_URL, evolutions }), "utf8");
  console.log(`Saved ${count} evolution entries to ${OUT_PATH}`);
  for (const k of ["bulbasaur", "ivysaur", "piplup", "prinplup", "turtwig", "chimchar", "starly", "shinx", "bidoof", "budew"]) {
    console.log(" ", k, "->", JSON.stringify(evolutions[k] || null));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
