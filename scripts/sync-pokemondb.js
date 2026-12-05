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
const STATS_URL = "https://pokemondb.net/pokedex/all";
const LEVITATE_URL = "https://pokemondb.net/ability/levitate";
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

function parseLevitateSet(html) {
  const set = new Set();
  const rowRe = /<tr>\s*<td class="cell-num cell-fixed"[\s\S]*?<\/tr>/g;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const row = m[0];
    const slugMatch = row.match(/class="ent-name" href="\/pokedex\/([^"]+)"/);
    if (!slugMatch) continue;
    const slug = slugMatch[1].trim().toLowerCase();
    const formMatch = row.match(/<small class="text-muted">([^<]+)<\/small>/);
    const formName = formMatch ? decodeHtml(formMatch[1]).toLowerCase() : "";
    set.add(formName ? `${slug}::${formName}` : slug);
  }
  return set;
}

function parseBaseStatsMap(html) {
  const map = new Map();
  const rowRe = /<tr>\s*<td class="cell-num cell-fixed"[\s\S]*?<\/tr>/g;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const row = m[0];
    const slugMatch = row.match(/<a class="ent-name" href="\/pokedex\/([^"]+)"[^>]*>/);
    if (!slugMatch) continue;
    const slug = slugMatch[1].trim().toLowerCase();
    const formMatch = row.match(/<small class="text-muted">([^<]+)<\/small>/);
    const formName = formMatch ? decodeHtml(formMatch[1]).toLowerCase() : "";
    const nums = [...row.matchAll(/<td class="cell-num">(\d+)<\/td>/g)].map((x) => Number(x[1]));
    if (nums.length >= 6) {
      map.set(formName ? `${slug}::${formName}` : slug, nums.slice(0, 6));
    }
  }
  return map;
}

function parseHeightWeightTable(html, levitateSet, statsMap) {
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

    const types = [...row.matchAll(/<a class="type-icon type-([a-z]+)"/gi)].map((m) =>
      m[1].toLowerCase()
    );
    const hasLevitate = formName
      ? levitateSet.has(`${slug}::${formName.toLowerCase()}`)
      : levitateSet.has(slug);
    const stats =
      (formName && statsMap.get(`${slug}::${formName.toLowerCase()}`)) || statsMap.get(slug) || null;

    const numCells = [...row.matchAll(/<td class="cell-num"[^>]*>([^<]*)<\/td>/g)].map((m) =>
      m[1].trim()
    );
    // Columns: [0]=Height(ft), [1]=Height(m), [2]=Weight(lbs), [3]=Weight(kgs), [4]=BMI
    const heightM = parseFloat(numCells[1]);
    const weightKg = parseFloat(numCells[3]);
    if (!Number.isFinite(heightM) || heightM <= 0) continue;
    const validWeight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null;

    if (!pokemon[slug]) {
      pokemon[slug] = { slug, name: baseName, height: heightM, types };
      if (validWeight !== null) pokemon[slug].weight = validWeight;
      if (stats) pokemon[slug].stats = stats;
      if (!formName && hasLevitate) pokemon[slug].levitate = true;
    }

    if (formName) {
      if (!pokemon[slug].forms) pokemon[slug].forms = {};
      // Derive clean form key from iconSlug (e.g. "venusaur-mega" -> "mega", "charizard-mega-x" -> "mega-x")
      let formKey = iconSlug.startsWith(slug + "-")
        ? iconSlug.slice(slug.length + 1)
        : normKey(formName.replace(new RegExp(baseName, "i"), "").trim());
      if (!formKey) formKey = normKey(formName);
      const formObj = { name: formName, height: heightM, types };
      if (validWeight !== null) formObj.weight = validWeight;
      if (stats) formObj.stats = stats;
      if (hasLevitate) formObj.levitate = true;
      pokemon[slug].forms[formKey] = formObj;
    } else {
      // Base form height, weight, stats & types
      pokemon[slug].height = heightM;
      if (validWeight !== null) pokemon[slug].weight = validWeight;
      if (stats) pokemon[slug].stats = stats;
      pokemon[slug].types = types;
      if (hasLevitate) pokemon[slug].levitate = true;
    }
    count++;
  }

  return { count, pokemon };
}

async function main() {
  console.log(`Fetching height/weight, base stats, and Levitate from pokemondb.net ...`);
  const [html, statsHtml, levHtml] = await Promise.all([
    fetchText(SOURCE_URL),
    fetchText(STATS_URL),
    fetchText(LEVITATE_URL),
  ]);
  const levitateSet = parseLevitateSet(levHtml);
  const statsMap = parseBaseStatsMap(statsHtml);
  const { count, pokemon } = parseHeightWeightTable(html, levitateSet, statsMap);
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
  console.log(
    `Saved ${speciesCount} species (${count} total forms, ${levitateSet.size} Levitate) to ${OUT_PATH}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
