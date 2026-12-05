#!/usr/bin/env node
/**
 * Lightweight local static server + PokémonDB proxy for Pokemon-AR.
 *
 * Serves static project files AND proxies /api/pokemondb/pokedex/<slug>
 * directly to https://pokemondb.net/pokedex/<slug> so the browser can
 * fetch and parse Height (and future Moves / Evolutions) without CORS blocks.
 *
 * Usage: node server.js [port]
 */
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const ROOT = __dirname;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const pageCache = new Map();

function proxyPokemonDb(slug, res) {
  if (!/^[a-z0-9-]+$/i.test(slug)) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Invalid slug");
    return;
  }
  const key = slug.toLowerCase();
  if (pageCache.has(key)) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    });
    res.end(pageCache.get(key));
    return;
  }

  const url = `https://pokemondb.net/pokedex/${encodeURIComponent(key)}`;
  https
    .get(url, { headers: { "User-Agent": "Pokemon-AR/1.0" } }, (up) => {
      if (up.statusCode !== 200) {
        res.writeHead(up.statusCode || 502, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(`PokemonDB returned ${up.statusCode}`);
        up.resume();
        return;
      }
      let html = "";
      up.setEncoding("utf8");
      up.on("data", (chunk) => (html += chunk));
      up.on("end", () => {
        pageCache.set(key, html);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        });
        res.end(html);
      });
    })
    .on("error", (err) => {
      res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Proxy error: " + err.message);
    });
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  // Live proxy to https://pokemondb.net/pokedex/<slug>
  const apiMatch = pathname.match(/^\/api\/pokemondb\/pokedex\/([^/]+)$/);
  if (apiMatch) {
    return proxyPokemonDb(apiMatch[1], res);
  }

  const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const fullPath = path.resolve(ROOT, relPath);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`Pokemon-AR server running at http://localhost:${PORT}`);
  console.log(`Live PokemonDB proxy active at /api/pokemondb/pokedex/<slug>`);
});
