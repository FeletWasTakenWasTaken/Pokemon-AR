#!/usr/bin/env node
/**
 * Syncs official moves (https://pokemondb.net/move/all) into data/moves.json
 * and level-up learnsets for all starters + early-route wild Pokémon from
 * https://pokemondb.net/pokedex/<slug> into data/learnsets.json.
 *
 * Usage: node scripts/sync-moves-learnsets.js
 */
const fs = require("fs");
const path = require("path");
const https = require("https");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const MOVES_URL = "https://pokemondb.net/move/all";
const MOVES_OUT = path.join(ROOT, "data", "moves.json");
const LEARNSETS_OUT = path.join(ROOT, "data", "learnsets.json");
const POKEDEX_PATH = path.join(ROOT, "data", "pokedex.json");
const EVO_PATH = path.join(ROOT, "data", "evolutions.json");

const agent = new https.Agent({ keepAlive: true, maxSockets: 8 });

function fetchText(url, attempt = 1) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { agent, headers: { "User-Agent": "Pokemon-AR-Sync/1.0" } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchText(new URL(res.headers.location, url).href, attempt));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve(data));
      }
    );
    req.setTimeout(15000, () => req.destroy(new Error(`Timeout for ${url}`)));
    req.on("error", (err) => {
      if (attempt < 3) setTimeout(() => resolve(fetchText(url, attempt + 1)), 500 * attempt);
      else reject(err);
    });
  });
}

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&eacute;/g, "é")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function parseMovesTable(html) {
  const moves = {};
  const rowRe = /<tr>\s*<td class="cell-name"[\s\S]*?<\/tr>/g;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const row = m[0];
    const nameMatch = row.match(/<a class="ent-name" href="\/move\/([^"]+)"[^>]*>([^<]+)<\/a>/);
    if (!nameMatch) continue;
    const slug = nameMatch[1].trim().toLowerCase();
    const name = decodeHtml(nameMatch[2]);
    const typeMatch = row.match(/<a class="type-icon type-([a-z]+)"/i);
    const catMatch = row.match(/data-filter-value="(physical|special|status)"/i);
    const nums = [...row.matchAll(/<td class="cell-num"[^>]*>([^<]*)<\/td>/g)].map((x) =>
      x[1].trim()
    );
    const effMatch = row.match(/<td class="cell-long-text">([\s\S]*?)<\/td>/);
    const power = /^\d+$/.test(nums[0] || "") ? Number(nums[0]) : 0;
    const acc = /^\d+$/.test(nums[1] || "") ? Number(nums[1]) : 100;
    const pp = /^\d+$/.test(nums[2] || "") ? Number(nums[2]) : 20;
    moves[slug] = {
      name,
      type: typeMatch ? typeMatch[1].toLowerCase() : "normal",
      cat: catMatch ? catMatch[1].toLowerCase() : "status",
      power,
      acc,
      pp,
      effect: effMatch ? decodeHtml(effMatch[1]) : "",
    };
  }
  return moves;
}

function parseEvolutionMoves(html) {
  const re = /<h3>Moves learnt on evolution<\/h3>([\s\S]*?)(?=<h3>|<\/div>\s*<div class="grid-col)/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const chunk = m[1];
    const tableMatch = chunk.match(/<table class="data-table">[\s\S]*?<\/table>/i);
    if (!tableMatch) continue;
    const seen = new Set();
    const entries = [];
    const rowRe = /<a class="ent-name" href="\/move\/([^"]+)"/g;
    let rm;
    while ((rm = rowRe.exec(tableMatch[0])) !== null) {
      const mv = rm[1].trim().toLowerCase();
      if (!seen.has(mv)) {
        seen.add(mv);
        entries.push([0, mv]);
      }
    }
    if (entries.length) return entries;
  }
  return [];
}

function parseLevelUpLearnset(html) {
  // Find every "Moves learnt by level up" section and pick the first one that has a real <table>
  const re = /<h3>Moves learnt by level up<\/h3>([\s\S]*?)(?=<h3>|<\/div>\s*<div class="grid-col)/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const chunk = m[1];
    const tableMatch = chunk.match(/<table class="data-table">[\s\S]*?<\/table>/i);
    if (!tableMatch) continue;
    const entries = [];
    const rowRe = /<tr>\s*<td class="cell-num">(\d+)<\/td>\s*<td class="cell-name"><a class="ent-name" href="\/move\/([^"]+)"/g;
    let rm;
    while ((rm = rowRe.exec(tableMatch[0])) !== null) {
      entries.push([Number(rm[1]), rm[2].trim().toLowerCase()]);
    }
    if (entries.length) return entries;
  }
  return [];
}

function parseCatchRate(html) {
  const m = html.match(/Catch rate<\/th>\s*<td>\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

function getRegionPokemonSlugs() {
  const ctx = { window: {} };
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "src", "game", "regions.js"), "utf8"), ctx);
  const slugs = new Set();
  const special = {
    nidoranm: "nidoran-m",
    nidoranf: "nidoran-f",
    "rattata-alola": "rattata",
    "zigzagoon-galar": "zigzagoon",
  };
  for (const reg of ctx.GameRegions.REGIONS) {
    for (const s of reg.starters) slugs.add(special[s.id] || s.id);
    for (const e of reg.earlyRoutes) slugs.add(special[e.id] || e.id);
  }
  // Also include evolved stages (up to 2 hops) from data/evolutions.json
  try {
    const evoMap = JSON.parse(fs.readFileSync(EVO_PATH, "utf8")).evolutions || {};
    for (let pass = 0; pass < 2; pass++) {
      for (const s of [...slugs]) {
        for (const ev of evoMap[s] || []) slugs.add(ev.to);
      }
    }
  } catch (_) {}
  return [...slugs].sort();
}

async function main() {
  if (!fs.existsSync(MOVES_OUT) || process.argv.includes("--moves")) {
    console.log("Fetching all moves from pokemondb.net/move/all ...");
    const movesHtml = await fetchText(MOVES_URL);
    const moves = parseMovesTable(movesHtml);
    const moveCount = Object.keys(moves).length;
    if (moveCount < 200) throw new Error("Failed to parse moves table");
    fs.mkdirSync(path.dirname(MOVES_OUT), { recursive: true });
    fs.writeFileSync(MOVES_OUT, JSON.stringify({ source: MOVES_URL, moves }), "utf8");
    console.log(`Saved ${moveCount} moves to ${MOVES_OUT}`);
  }

  const slugs = getRegionPokemonSlugs();
  const pokedexJson = JSON.parse(fs.readFileSync(POKEDEX_PATH, "utf8"));
  const existingLs = fs.existsSync(LEARNSETS_OUT)
    ? JSON.parse(fs.readFileSync(LEARNSETS_OUT, "utf8")).learnsets || {}
    : {};
  const learnsets = { ...existingLs };
  console.log(`Syncing learnsets + catchRate for ${slugs.length} Pokémon (including evolutions) ...`);
  let idx = 0, done = 0, catchUpdated = 0;

  async function worker() {
    while (idx < slugs.length) {
      const slug = slugs[idx++];
      try {
        const html = await fetchText(`https://pokemondb.net/pokedex/${encodeURIComponent(slug)}`);
        const evoMoves = parseEvolutionMoves(html);
        const ls = parseLevelUpLearnset(html);
        if (evoMoves.length || ls.length) learnsets[slug] = [...evoMoves, ...ls];
        const cr = parseCatchRate(html);
        if (cr !== null && pokedexJson.pokemon[slug]) {
          pokedexJson.pokemon[slug].catchRate = cr;
          catchUpdated++;
        }
      } catch (e) {
        console.warn(`  warn: ${slug}: ${e.message}`);
      }
      done++;
      if (done % 15 === 0 || done === slugs.length) {
        process.stdout.write(`\rProgress: ${done}/${slugs.length}   `);
      }
    }
  }

  await Promise.all(Array.from({ length: 8 }, worker));
  process.stdout.write("\n");

  fs.writeFileSync(
    LEARNSETS_OUT,
    JSON.stringify({ source: "https://pokemondb.net/pokedex/", learnsets }),
    "utf8"
  );
  fs.writeFileSync(POKEDEX_PATH, JSON.stringify(pokedexJson), "utf8");
  console.log(`Saved ${Object.keys(learnsets).length} learnsets & ${catchUpdated} catchRates.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
