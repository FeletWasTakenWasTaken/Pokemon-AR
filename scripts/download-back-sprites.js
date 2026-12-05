#!/usr/bin/env node
/**
 * Downloads Gen 5 back sprites from Pokémon Showdown:
 *   - gen5ani-back/       -> Sprites/Back/         (animated GIFs)
 *   - gen5ani-back-shiny/ -> Sprites/Back/Shiny/   (animated shiny GIFs)
 *   - gen5-back/          -> Sprites/Back-Static/  (static PNGs, includes newer gens)
 *
 * Features:
 *   - Resumable: skips files that already exist locally (> 100 bytes)
 *   - Concurrent pool (12 workers) with automatic retries
 *   - Generates Sprites/Back/index.json
 *
 * Usage:
 *   node scripts/download-back-sprites.js
 *   node scripts/download-back-sprites.js --only=ani,ani-shiny
 *   node scripts/download-back-sprites.js --only=static,ani-shiny
 */
const fs = require("fs");
const path = require("path");
const https = require("https");

const ROOT = path.join(__dirname, "..");
const CONCURRENCY = 12;
const RETRIES = 3;

const SOURCES = {
  ani: {
    label: "gen5ani-back (GIFs animados)",
    url: "https://play.pokemonshowdown.com/sprites/gen5ani-back/",
    ext: ".gif",
    outDir: path.join(ROOT, "Sprites", "Back"),
  },
  "ani-shiny": {
    label: "gen5ani-back-shiny (GIFs shiny)",
    url: "https://play.pokemonshowdown.com/sprites/gen5ani-back-shiny/",
    ext: ".gif",
    outDir: path.join(ROOT, "Sprites", "Back", "Shiny"),
  },
  static: {
    label: "gen5-back (PNGs estáticos)",
    url: "https://play.pokemonshowdown.com/sprites/gen5-back/",
    ext: ".png",
    outDir: path.join(ROOT, "Sprites", "Back-Static"),
  },
};

const agent = new https.Agent({ keepAlive: true, maxSockets: CONCURRENCY * 2 });

function fetchBuffer(url, attempt = 1) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { agent, headers: { "User-Agent": "Pokemon-AR-AssetDownloader/1.0" } },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchBuffer(new URL(res.headers.location, url).href, attempt));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve(Buffer.concat(chunks)));
      }
    );
    req.setTimeout(15000, () => req.destroy(new Error(`Timeout for ${url}`)));
    req.on("error", (err) => {
      if (attempt < RETRIES) {
        setTimeout(() => resolve(fetchBuffer(url, attempt + 1)), 500 * attempt);
      } else {
        reject(err);
      }
    });
  });
}

async function listFiles(baseUrl, ext) {
  const html = (await fetchBuffer(baseUrl)).toString("utf8");
  const re = new RegExp(`href="([^"]+\\${ext})"`, "gi");
  const files = new Set();
  let m;
  while ((m = re.exec(html)) !== null) {
    const name = decodeURIComponent(m[1]).replace(/^.*\//, "");
    if (name && !name.startsWith("?")) files.add(name);
  }
  return [...files].sort();
}

async function downloadCategory(key) {
  const src = SOURCES[key];
  console.log(`\n[${key}] Listando ${src.label} ...`);
  const files = await listFiles(src.url, src.ext);
  fs.mkdirSync(src.outDir, { recursive: true });

  const todo = [];
  let skipped = 0;
  for (const file of files) {
    const dest = path.join(src.outDir, file);
    try {
      if (fs.statSync(dest).size > 100) {
        skipped++;
        continue;
      }
    } catch (_) {}
    todo.push(file);
  }

  console.log(
    `[${key}] Total: ${files.length} | Ya descargados: ${skipped} | Pendientes: ${todo.length}`
  );

  let done = 0;
  let failed = 0;
  let idx = 0;

  async function worker() {
    while (idx < todo.length) {
      const file = todo[idx++];
      const dest = path.join(src.outDir, file);
      try {
        const buf = await fetchBuffer(src.url + encodeURIComponent(file));
        if (buf.length > 100) {
          fs.writeFileSync(dest, buf);
          done++;
        } else {
          failed++;
        }
      } catch (_) {
        failed++;
      }
      if ((done + failed) % 50 === 0 || done + failed === todo.length) {
        process.stdout.write(
          `\r[${key}] Progreso: ${done + failed}/${todo.length} (ok: ${done}, err: ${failed})   `
        );
      }
    }
  }

  if (todo.length) {
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    process.stdout.write("\n");
  }

  return files.map((f) => f.slice(0, -src.ext.length));
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const keys = onlyArg
    ? onlyArg
        .slice("--only=".length)
        .split(",")
        .map((k) => k.trim())
        .filter((k) => SOURCES[k])
    : ["ani", "ani-shiny", "static"];

  if (!keys.length) {
    console.error("Uso: node scripts/download-back-sprites.js [--only=ani,ani-shiny,static]");
    process.exit(1);
  }

  const index = {};
  for (const key of keys) {
    index[key] = await downloadCategory(key);
  }

  const indexPath = path.join(ROOT, "Sprites", "Back", "index.json");
  fs.mkdirSync(path.dirname(indexPath), { recursive: true });
  fs.writeFileSync(indexPath, JSON.stringify(index), "utf8");
  console.log(`\nÍndice guardado en ${indexPath}`);
  console.log("Listo!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
