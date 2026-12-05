/**
 * PokemonDB client (https://pokemondb.net/pokedex/<slug>)
 *
 * Fetches and parses official Pokémon data (currently Height in meters, with
 * clean extension points for Moves and Evolutions from the same pokemondb.net pages).
 *
 * Resolution order:
 *   1. In-memory & localStorage cache
 *   2. Live HTML fetch from https://pokemondb.net/pokedex/<slug>
 *      (via local /api/pokemondb/pokedex/<slug> proxy when available, or configured proxy)
 *      parsing <th>Height</th><td>...</td> (including multi-form tabs)
 *   3. Local snapshot data/pokedex.json (synced from pokemondb.net/pokedex/stats/height-weight)
 *      so static deployments (e.g. GitHub Pages) work reliably without CORS issues.
 */
(function (global) {
  "use strict";

  const POKEDEX_BASE = "https://pokemondb.net/pokedex/";
  const LOCAL_DB_URL = "data/pokedex.json";
  const CACHE_PREFIX = "pkdb:v1:";
  const DEFAULT_HEIGHT_M = 0.7;

  // Common Showdown sprite suffix -> PokémonDB form key aliases
  const FORM_ALIASES = {
    alola: "alolan",
    galar: "galarian",
    hisui: "hisuian",
    paldea: "paldean",
    megax: "mega-x",
    megay: "mega-y",
    gmax: "gigantamax",
    therian: "therian",
    incarnate: "incarnate",
    origin: "origin",
    sky: "sky",
    attack: "attack",
    defense: "defense",
    speed: "speed",
    blade: "blade",
    shield: "shield",
    zen: "zen",
    galarzen: "galarian-zen",
    school: "school",
    crowned: "crowned",
    ice: "ice-rider",
    shadow: "shadow-rider",
    bloodmoon: "bloodmoon",
    "10": "10",
    complete: "complete",
  };

  // Showdown IDs whose base species has a hyphen or special slug on pokemondb.net
  const SPECIAL_SLUGS = {
    nidoranf: "nidoran-f",
    nidoranm: "nidoran-m",
    mrmime: "mr-mime",
    mimejr: "mime-jr",
    mrrime: "mr-rime",
    hooh: "ho-oh",
    porygonz: "porygon-z",
    typenull: "type-null",
    farfetchd: "farfetchd",
    sirfetchd: "sirfetchd",
    flabebe: "flabebe",
  };

  const memCache = new Map();
  let localDbPromise = null;
  let localDbData = null;
  let flatSlugIndex = null;
  let apiProxyAvailable = null; // null = untested, true/false after first probe

  function loadLocalDb() {
    if (localDbPromise) return localDbPromise;
    localDbPromise = fetch(LOCAL_DB_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && json.pokemon) {
          localDbData = json.pokemon;
          flatSlugIndex = new Map();
          for (const slug of Object.keys(localDbData)) {
            flatSlugIndex.set(slug, slug);
            flatSlugIndex.set(slug.replace(/-/g, ""), slug);
          }
        }
        return localDbData;
      })
      .catch(() => null);
    return localDbPromise;
  }

  /**
   * Maps a sprite/Showdown ID (e.g. "bulbasaur", "charizard-megax", "exeggutor-alola",
   * "abomasnow-f", "mrmime") to a pokemondb.net species slug + optional form key.
   */
  function resolveSpriteId(rawId) {
    const clean = String(rawId || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    if (!clean) return { slug: "", form: "" };

    // Strip pure female gender suffix (-f), except nidoran-f
    const withoutGender =
      clean !== "nidoran-f" && clean.endsWith("-f") ? clean.slice(0, -2) : clean;

    const mapSpecies = (token) => {
      if (SPECIAL_SLUGS[token]) return SPECIAL_SLUGS[token];
      if (flatSlugIndex && flatSlugIndex.has(token)) return flatSlugIndex.get(token);
      if (flatSlugIndex && flatSlugIndex.has(token.replace(/-/g, ""))) {
        return flatSlugIndex.get(token.replace(/-/g, ""));
      }
      return token;
    };

    // Exact species match first (handles hyphenated species like "ho-oh", "mr-mime", "chi-yu")
    if (flatSlugIndex && flatSlugIndex.has(withoutGender)) {
      return { slug: flatSlugIndex.get(withoutGender), form: "" };
    }
    if (SPECIAL_SLUGS[withoutGender]) {
      return { slug: SPECIAL_SLUGS[withoutGender], form: "" };
    }

    // Split species-form (e.g. "charizard-megax" -> species "charizard", form "mega-x")
    const parts = withoutGender.split("-").filter(Boolean);
    if (parts.length > 1) {
      // Try progressively shorter prefixes as species slug
      for (let i = parts.length - 1; i >= 1; i--) {
        const prefix = parts.slice(0, i).join("-");
        const suffix = parts.slice(i).join("-");
        const mapped = mapSpecies(prefix);
        if (
          (localDbData && localDbData[mapped]) ||
          (i === 1 && !localDbData)
        ) {
          const normForm = FORM_ALIASES[suffix.replace(/-/g, "")] || FORM_ALIASES[suffix] || suffix;
          return { slug: mapped, form: normForm };
        }
      }
    }

    return { slug: mapSpecies(withoutGender), form: "" };
  }

  /**
   * Extracts height in meters from a pokemondb.net Height cell, e.g. "0.7 m (2′04″)" -> 0.7
   */
  function parseHeightText(text) {
    if (!text) return null;
    const normalized = text.replace(/\u00a0/g, " ");
    const m = normalized.match(/(\d+(?:\.\d+)?)\s*m\b/i);
    if (!m) return null;
    const val = parseFloat(m[1]);
    return Number.isFinite(val) && val > 0 ? val : null;
  }

  function extractVitalsHeight(container) {
    if (!container) return null;
    const rows = container.querySelectorAll("table.vitals-table tr, tr");
    for (const row of rows) {
      const th = row.querySelector("th");
      const td = row.querySelector("td");
      if (th && td && /^height$/i.test(th.textContent.trim())) {
        const h = parseHeightText(td.textContent);
        if (h !== null) return h;
      }
    }
    return null;
  }

  /**
   * Parses a live HTML document from https://pokemondb.net/pokedex/<slug>.
   * Designed to be extended in the future with parseMoves(doc) and parseEvolutions(doc).
   */
  function parsePokemonPage(html, slug, formHint) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const h1 = doc.querySelector("main h1, h1");
    const baseName = h1 ? h1.textContent.trim() : slug;

    const forms = {};
    let baseHeight = null;

    // pokemondb puts form vitals inside the first .sv-tabs-wrapper (tab-basic-*)
    const tabWrappers = doc.querySelectorAll(".sv-tabs-wrapper");
    for (const wrapper of tabWrappers) {
      const tabs = wrapper.querySelectorAll(".sv-tabs-tab-list > a.sv-tabs-tab");
      if (!tabs.length) continue;
      let foundVitals = false;
      tabs.forEach((tab, idx) => {
        const href = tab.getAttribute("href") || "";
        const panel = href.startsWith("#") ? doc.getElementById(href.slice(1)) : null;
        const h = extractVitalsHeight(panel);
        if (h === null) return;
        foundVitals = true;
        const label = tab.textContent.trim();
        if (idx === 0 && baseHeight === null) baseHeight = h;
        const formKey = label
          .toLowerCase()
          .replace(baseName.toLowerCase(), "")
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        if (formKey) forms[formKey] = { name: label, height: h };
      });
      if (foundVitals) break;
    }

    if (baseHeight === null) {
      baseHeight = extractVitalsHeight(doc);
    }

    let heightMeters = baseHeight;
    let displayName = baseName;
    if (formHint && Object.keys(forms).length) {
      const matched = matchFormEntry(forms, formHint);
      if (matched) {
        heightMeters = matched.height;
        displayName = matched.name || baseName;
      }
    }

    return {
      slug,
      name: displayName,
      form: formHint || "",
      heightMeters,
      forms,
      sourceUrl: POKEDEX_BASE + encodeURIComponent(slug),
      source: "pokemondb-live",
      // Extension points for future features using the same pokemondb.net page:
      moves: null,
      evolutions: null,
    };
  }

  function matchFormEntry(forms, formHint) {
    if (!forms || !formHint) return null;
    const norm = formHint.toLowerCase();
    if (forms[norm]) return forms[norm];
    const flat = norm.replace(/-/g, "");
    for (const [k, v] of Object.entries(forms)) {
      const kf = k.replace(/-/g, "");
      if (kf === flat || kf.includes(flat) || flat.includes(kf)) return v;
    }
    return null;
  }

  async function fetchLiveHtml(slug) {
    const targetUrl = POKEDEX_BASE + encodeURIComponent(slug);
    const urls = [];

    // 1. Local proxy endpoint (served by server.js)
    if (apiProxyAvailable !== false && location.protocol.startsWith("http")) {
      urls.push({ url: `/api/pokemondb/pokedex/${encodeURIComponent(slug)}`, isLocalProxy: true });
    }
    // 2. Optional user-configured proxy (e.g. Cloudflare Worker)
    if (global.POKEMONDB_PROXY) {
      urls.push({
        url: global.POKEMONDB_PROXY.replace("{url}", encodeURIComponent(targetUrl)).replace(
          "{slug}",
          encodeURIComponent(slug)
        ),
        isLocalProxy: false,
      });
    }

    for (const item of urls) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch(item.url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const text = await res.text();
          if (text.includes("vitals-table") || text.includes("Height")) {
            if (item.isLocalProxy) apiProxyAvailable = true;
            return text;
          }
        } else if (item.isLocalProxy && res.status === 404) {
          // Static host (e.g. GitHub Pages) without /api/pokemondb proxy
          apiProxyAvailable = false;
        }
      } catch (_) {
        if (item.isLocalProxy) apiProxyAvailable = false;
      }
    }
    return null;
  }

  function readStorage(key) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(parsed.heightMeters) && parsed.heightMeters > 0) {
        return { ...parsed, source: "pokemondb-cache" };
      }
    } catch (_) {}
    return null;
  }

  function writeStorage(key, entry) {
    try {
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    } catch (_) {}
  }

  /**
   * Main entry point: gets Pokémon info (including official heightMeters) for a sprite ID.
   * Example: await PokemonDB.getPokemon("bulbasaur") -> { slug: "bulbasaur", heightMeters: 0.7, ... }
   */
  async function getPokemon(spriteId) {
    await loadLocalDb();
    const { slug, form } = resolveSpriteId(spriteId);
    if (!slug) {
      return {
        slug: "",
        name: String(spriteId || ""),
        form: "",
        heightMeters: DEFAULT_HEIGHT_M,
        sourceUrl: POKEDEX_BASE,
        source: "fallback",
      };
    }

    const cacheKey = form ? `${slug}:${form}` : slug;
    if (memCache.has(cacheKey)) return memCache.get(cacheKey);

    const cached = readStorage(cacheKey);
    if (cached) {
      memCache.set(cacheKey, cached);
      return cached;
    }

    // Try live scrape from https://pokemondb.net/pokedex/<slug>
    const html = await fetchLiveHtml(slug);
    if (html) {
      const parsed = parsePokemonPage(html, slug, form);
      if (parsed.heightMeters) {
        memCache.set(cacheKey, parsed);
        writeStorage(cacheKey, parsed);
        return parsed;
      }
    }

    // Fallback to local snapshot synced from pokemondb.net
    if (localDbData && localDbData[slug]) {
      const rec = localDbData[slug];
      const matchedForm = matchFormEntry(rec.forms, form);
      const entry = {
        slug,
        name: matchedForm ? matchedForm.name : rec.name,
        form,
        heightMeters: matchedForm ? matchedForm.height : rec.height,
        sourceUrl: POKEDEX_BASE + encodeURIComponent(slug),
        source: "pokemondb-local-db",
        moves: null,
        evolutions: null,
      };
      memCache.set(cacheKey, entry);
      return entry;
    }

    const fallback = {
      slug,
      name: slug.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()),
      form,
      heightMeters: DEFAULT_HEIGHT_M,
      sourceUrl: POKEDEX_BASE + encodeURIComponent(slug),
      source: "fallback",
      moves: null,
      evolutions: null,
    };
    memCache.set(cacheKey, fallback);
    return fallback;
  }

  // Preload local snapshot index in background so resolveSpriteId is instant
  loadLocalDb();

  global.PokemonDB = {
    POKEDEX_BASE,
    DEFAULT_HEIGHT_M,
    getPokemon,
    resolveSpriteId,
    parsePokemonPage,
    parseHeightText,
    preload: loadLocalDb,
  };
})(window);
