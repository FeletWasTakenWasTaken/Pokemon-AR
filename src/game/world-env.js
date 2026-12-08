/**
 * Real-World Weather (Open-Meteo) & Map Biome (OpenStreetMap Overpass) Module.
 * 100% free, CORS-enabled, zero API keys required.
 * Gracefully falls back when GPS or network is unavailable and caches results
 * for 10 minutes / 300 m movement to stay fast and mobile-battery friendly.
 */
(function (global) {
  "use strict";

  const CACHE_KEY = "pkar:worldEnv:v1";
  const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  const MIN_MOVE_M = 300;              // Re-query OSM/weather only after moving 300 m

  const BIOME_META = {
    urban:     { id: "urban",     label: "Urban",     icon: "🏙️", desc: "City & town streets (Normal, Electric, Steel, Poison, Ghost)" },
    forest:    { id: "forest",    label: "Forest",    icon: "🌲", desc: "Parks & woodlands (Grass, Bug, Flying, Fairy)" },
    water:     { id: "water",     label: "Water",     icon: "🌊", desc: "Rivers, lakes & coast (Water, Dragon, Ice)" },
    mountain:  { id: "mountain",  label: "Mountain",  icon: "⛰️", desc: "Highlands, cliffs & peaks (Rock, Ground, Fighting, Dragon)" },
    grassland: { id: "grassland", label: "Grassland", icon: "🌾", desc: "Open meadows & fields (Normal, Grass, Fire, Electric)" },
    cave:      { id: "cave",      label: "Cave",      icon: "🪨", desc: "Rocky caverns & tunnels (Rock, Ground, Dark, Dragon)" },
  };

  const WEATHER_META = {
    clear:  { id: "clear",  label: "Clear",  icon: "☀️", boostTypes: ["fire", "grass", "ground"] },
    cloudy: { id: "cloudy", label: "Cloudy", icon: "☁️", boostTypes: ["normal", "fairy", "fighting", "poison"] },
    rain:   { id: "rain",   label: "Rain",   icon: "🌧️", boostTypes: ["water", "electric", "bug"] },
    storm:  { id: "storm",  label: "Storm",  icon: "⛈️", boostTypes: ["electric", "water", "dragon", "flying"] },
    snow:   { id: "snow",   label: "Snow",   icon: "❄️", boostTypes: ["ice", "steel"] },
    fog:    { id: "fog",    label: "Fog",    icon: "🌫️", boostTypes: ["ghost", "dark", "psychic", "fairy"] },
    windy:  { id: "windy",  label: "Windy",  icon: "💨", boostTypes: ["flying", "dragon", "psychic"] },
  };

  // Map WMO weather code (Open-Meteo) + wind speed -> Pokémon weather ID
  function classifyWeather(wmoCode, windKmh) {
    const c = Number(wmoCode);
    if (c >= 95) return "storm";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
    if (c === 45 || c === 48) return "fog";
    if (Number(windKmh) >= 26) return "windy";
    if (c === 2 || c === 3) return "cloudy";
    return "clear";
  }

  function haversineM(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function classifyOsmBiome(elements, elevationM) {
    const scores = { water: 0, forest: 0, mountain: 0, grassland: 0, urban: 0, cave: 0 };
    if (Number.isFinite(elevationM)) {
      if (elevationM >= 900) scores.mountain += 8;
      else if (elevationM >= 550) scores.mountain += 4;
    }

    for (const el of elements || []) {
      const t = el && el.tags;
      if (!t) continue;
      if (t.natural === "water" || t.natural === "coastline" || t.natural === "beach" || t.waterway) {
        scores.water += 4;
      }
      if (t.natural === "wood" || t.landuse === "forest" || t.leisure === "park" || t.leisure === "nature_reserve") {
        scores.forest += 3;
      }
      if (t.natural === "peak" || t.natural === "cliff" || t.natural === "ridge" || t.natural === "bare_rock") {
        scores.mountain += 5;
      }
      if (t.natural === "cave_entrance") {
        scores.cave += 6;
      }
      if (t.natural === "grassland" || t.landuse === "meadow" || t.landuse === "farmland" || t.leisure === "pitch") {
        scores.grassland += 3;
      }
      if (t.landuse === "residential" || t.landuse === "commercial" || t.landuse === "retail" || t.building) {
        scores.urban += 1;
      }
    }

    // Rank biomes by score; default to urban if buildings exist, else grassland
    const ranked = Object.entries(scores)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);

    if (!ranked.length) return { primary: "grassland", secondary: [] };
    return {
      primary: ranked[0][0],
      secondary: ranked.slice(1, 3).map(([k]) => k),
    };
  }

  let current = {
    biome: "grassland",
    secondaryBiomes: [],
    weather: "clear",
    tempC: null,
    windKmh: null,
    elevationM: null,
    isNight: (() => { const h = new Date().getHours(); return h >= 20 || h < 6; })(),
    lat: null,
    lon: null,
    source: "fallback", // "live" | "cache" | "fallback"
    updatedAt: 0,
    error: null,
  };

  const listeners = new Set();
  function notify() {
    for (const fn of listeners) {
      try { fn(getState()); } catch (_) {}
    }
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.updatedAt && Date.now() - parsed.updatedAt < CACHE_TTL_MS) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  function saveCache(st) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(st)); } catch (_) {}
  }

  async function fetchWeather(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,weather_code,wind_speed_10m,is_day`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("Weather HTTP " + res.status);
    const data = await res.json();
    const cur = data.current || {};
    return {
      weather: classifyWeather(cur.weather_code, cur.wind_speed_10m),
      tempC: Number.isFinite(cur.temperature_2m) ? Math.round(cur.temperature_2m) : null,
      windKmh: Number.isFinite(cur.wind_speed_10m) ? Math.round(cur.wind_speed_10m) : null,
      elevationM: Number.isFinite(data.elevation) ? Math.round(data.elevation) : null,
      isNight: cur.is_day === 0 ? true : cur.is_day === 1 ? false : current.isNight,
    };
  }

  async function fetchOsmBiome(lat, lon, elevationM) {
    const q = `[out:json][timeout:6];(
      way(around:280,${lat.toFixed(5)},${lon.toFixed(5)})["natural"~"water|wood|grassland|beach|coastline|cliff|ridge|bare_rock"];
      way(around:280,${lat.toFixed(5)},${lon.toFixed(5)})["landuse"~"forest|meadow|farmland|residential|commercial|retail"];
      way(around:280,${lat.toFixed(5)},${lon.toFixed(5)})["leisure"~"park|nature_reserve|pitch"];
      way(around:280,${lat.toFixed(5)},${lon.toFixed(5)})["waterway"];
      node(around:400,${lat.toFixed(5)},${lon.toFixed(5)})["natural"~"peak|cave_entrance"];
    );out tags 40;`;
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: "data=" + encodeURIComponent(q),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    if (!res.ok) throw new Error("Overpass HTTP " + res.status);
    const data = await res.json();
    return classifyOsmBiome(data.elements || [], elevationM);
  }

  function getPositionPromise(timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Geolocation unavailable"));
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => reject(err),
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 180000 }
      );
    });
  }

  let refreshing = false;

  async function refresh({ force = false } = {}) {
    if (refreshing) return getState();
    const cached = !force ? loadCache() : null;
    if (cached) {
      current = { ...current, ...cached, source: "cache" };
      notify();
      return getState();
    }

    refreshing = true;
    try {
      const { lat, lon } = await getPositionPromise();
      if (
        !force &&
        current.lat !== null &&
        current.lon !== null &&
        Date.now() - current.updatedAt < CACHE_TTL_MS &&
        haversineM(current.lat, current.lon, lat, lon) < MIN_MOVE_M
      ) {
        return getState();
      }

      const wData = await fetchWeather(lat, lon).catch(() => null);
      const elev = wData ? wData.elevationM : null;
      const bData = await fetchOsmBiome(lat, lon, elev).catch(() => null);

      const h = new Date().getHours();
      current = {
        biome: bData ? bData.primary : (Number.isFinite(elev) && elev >= 650 ? "mountain" : current.biome),
        secondaryBiomes: bData ? bData.secondary : [],
        weather: wData ? wData.weather : current.weather,
        tempC: wData ? wData.tempC : current.tempC,
        windKmh: wData ? wData.windKmh : current.windKmh,
        elevationM: elev,
        isNight: wData ? wData.isNight : (h >= 20 || h < 6),
        lat,
        lon,
        source: "live",
        updatedAt: Date.now(),
        error: null,
      };
      saveCache(current);
      notify();
      return getState();
    } catch (err) {
      const h = new Date().getHours();
      current.isNight = h >= 20 || h < 6;
      current.error = (err && err.message) || "Location unavailable";
      notify();
      return getState();
    } finally {
      refreshing = false;
    }
  }

  function getState() {
    const bMeta = BIOME_META[current.biome] || BIOME_META.grassland;
    const wMeta = WEATHER_META[current.weather] || WEATHER_META.clear;
    return {
      ...current,
      biomeMeta: bMeta,
      weatherMeta: wMeta,
    };
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Hydrate from cache immediately on load
  const initialCache = loadCache();
  if (initialCache) {
    current = { ...current, ...initialCache, source: "cache" };
  }

  global.WorldEnv = {
    BIOME_META,
    WEATHER_META,
    classifyWeather,
    classifyOsmBiome,
    refresh,
    getState,
    subscribe,
  };
})(window);
