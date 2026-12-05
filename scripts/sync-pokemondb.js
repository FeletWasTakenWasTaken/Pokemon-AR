#!/usr/bin/env node
/**
 * Syncs official Pokémon heights (in meters) from https://pokemondb.net/pokedex/stats/height-weight
 * into data/pokedex.json for offline/static fallback (e.g. GitHub Pages where direct browser
 * requests to pokemondb.net are blocked by CORS).
 *
 * Usage: node scripts/sync-pokemondb.js
 */
const fs = require("fs");
const path = require("path");
const https = require("https");

const SOURCE_URL = "https://pokemondb.net/pokedex/stats/height-weight";
const OUT_PATH = path.join(__dirname, "..", "data", "pokedex.json");

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        { headers: { "User-Agent": "Pokemon-AR-Sync/1.0 (+https://pokemondb.net/pokedex)" } },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            return resolve(fetchText(new URL(res.headers.location, url).href));
          }
          if (res.statusCode !== 200) {
            return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          }
          let data = "";
          res.setEncoding("utf8");
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => resolve(data));
        }
      )
      .on("error", reject);
  });
}

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&eacute;/g, "é")
    .trim();
}

function normKey(str) {
  return str.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function parseHeightWeightTable(html) {
  const pokemon = {};
  const rowRe = /<tr>\s*<td class="cell-num cell-fixed"[\s\S]*?<\/tr>/g;
  let rowMatch;
  let count = 0;

  while ((rowMatch = rowRe.exec(html)) !== null) {
    const row = rowMatch[0];
    const slugMatch = row.match(/<a class="ent-name" href="\/pokedex\/([^"]+)"[^>]*>([^<]+)<\/a>/);
    if (!slugMatch) continue;

    const slug = slugMatch[1].trim().toLowerCase();
    const baseName = decodeHtml(slugMatch[2]);
    const formNameMatch = row.match(/<small class="text-muted">([^<]+)<\/small>/);
    const formName = formNameMatch ? decodeHtml(formNameMatch[1]) : "";
    const iconMatch = row.match(/\/icon\/([a-z0-9-]+)\.png/i);
    const iconSlug = iconMatch ? iconMatch[1].toLowerCase() : slug;

    const numCells = [...row.matchAll(/<td class="cell-num"[^>]*>([^<]*)<\/td>/g)].map((m) =>
      m[1].trim()
    );
    // Columns: [0]=Height(ft), [1]=Height(m), [2]=Weight(lbs), [3]=Weight(kgs), [4]=BMI
    const heightM = parseFloat(numCells[1]);
    if (!Number.isFinite(heightM) || heightM <= 0) continue;

    if (!pokemon[slug]) {
      pokemon[slug] = { slug, name: baseName, height: heightM };
    }

    if (formName) {
      if (!pokemon[slug].forms) pokemon[slug].forms = {};
      // Derive clean form key from iconSlug (e.g. "venusaur-mega" -> "mega", "charizard-mega-x" -> "mega-x")
      let formKey = iconSlug.startsWith(slug + "-")
        ? iconSlug.slice(slug.length + 1)
        : normKey(formName.replace(new RegExp(baseName, "i"), "").trim());
      if (!formKey) formKey = normKey(formName);
      pokemon[slug].forms[formKey] = { name: formName, height: heightM };
    } else {
      // Base form height
      pokemon[slug].height = heightM;
    }
    count++;
  }

  return { count, pokemon };
}

async function main() {
  console.log(`Fetching ${SOURCE_URL} ...`);
  const html = await fetchText(SOURCE_URL);
  const { count, pokemon } = parseHeightWeightTable(html);
  const speciesCount = Object.keys(pokemon).length;
  if (speciesCount < 100) {
    throw new Error(`Parsed only ${speciesCount} species; HTML layout may have changed.`);
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const payload = {
    source: SOURCE_URL,
    pokedexBase: "https://pokemondb.net/pokedex/",
    updatedAt: new Date().toISOString(),
    pokemon,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload), "utf8");
  console.log(`Saved ${speciesCount} species (${count} total forms) to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
