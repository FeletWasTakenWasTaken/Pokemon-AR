/**
 * Trainer Save State & Pokémon Instance Factory.
 * Persists region, starter/party (up to 6), PC box, bag, and Pokédex in localStorage.
 */
(function (global) {
  "use strict";

  const SAVE_KEY = "pkar:save:v1";
  const SHINY_ODDS = 1 / 8192; // Probabilidad shiny clásica natural (Gen 2–5: 1 en 8192)

  function randInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function calcStats(baseStats, level, ivs) {
    const b = Array.isArray(baseStats) && baseStats.length === 6 ? baseStats : [50, 50, 50, 50, 50, 50];
    const iv = Array.isArray(ivs) && ivs.length === 6 ? ivs : [15, 15, 15, 15, 15, 15];
    const hp = Math.floor(((2 * b[0] + iv[0]) * level) / 100) + level + 10;
    const other = (i) => Math.floor(((2 * b[i] + iv[i]) * level) / 100) + 5;
    return {
      hp,
      atk: other(1),
      def: other(2),
      spa: other(3),
      spd: other(4),
      spe: other(5),
    };
  }

  function expForLevel(lv) {
    return lv * lv * lv;
  }

  function makePokemonInstance(dbEntry, opts = {}) {
    const level = opts.level || 5;
    const ivs = opts.ivs || Array.from({ length: 6 }, () => randInt(0, 31));
    const stats = calcStats(dbEntry.baseStats, level, ivs);
    const shiny = typeof opts.shiny === "boolean" ? opts.shiny : Math.random() < SHINY_ODDS;
    const gender = opts.gender || (Math.random() < 0.5 ? "M" : "F");
    return {
      uid: "pk_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
      id: opts.spriteId || dbEntry.slug,
      slug: dbEntry.slug,
      name: dbEntry.name,
      level,
      exp: expForLevel(level),
      nextExp: expForLevel(level + 1),
      hp: stats.hp,
      maxHp: stats.hp,
      ivs,
      baseStats: dbEntry.baseStats || [50, 50, 50, 50, 50, 50],
      stats,
      types: dbEntry.types || [],
      moves: opts.moves ? [...opts.moves] : ["Tackle", "Growl"],
      shiny,
      gender,
      status: null,
      friendship: 70,
      catchRate: dbEntry.catchRate || 190,
      heightMeters: dbEntry.heightMeters || 0.7,
      weightKg: dbEntry.weightKg || 15,
      caughtAt: new Date().toISOString(),
    };
  }

  let currentSave = null;

  function loadSave() {
    if (currentSave) return currentSave;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.regionId && Array.isArray(parsed.party) && parsed.party.length) {
          if (typeof parsed.money !== "number") parsed.money = 1500;
          if (!parsed.bag) parsed.bag = { pokeball: 10, greatball: 2, potion: 5 };
          currentSave = parsed;
          return currentSave;
        }
      }
    } catch (_) {}
    return null;
  }

  function writeSave(save) {
    currentSave = save;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
    return currentSave;
  }

  function clearSave() {
    currentSave = null;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
  }

  async function startNewGame(regionId, starterId, trainerName) {
    const region = global.GameRegions.getRegion(regionId);
    if (!region) throw new Error("Región desconocida: " + regionId);
    const starterMeta = region.starters.find((s) => s.id === starterId) || region.starters[0];
    const db = await global.PokemonDB.getPokemon(starterMeta.id);
    const moves = global.BattleEngine
      ? await global.BattleEngine.getMovesForPokemon(db.slug, 5, starterMeta.moves)
      : starterMeta.moves;
    const starter = makePokemonInstance(db, {
      spriteId: starterMeta.id,
      level: 5,
      moves,
      shiny: Math.random() < SHINY_ODDS,
    });
    const save = {
      version: 1,
      trainerName: (trainerName || "Trainer").trim() || "Trainer",
      regionId: region.id,
      startedAt: new Date().toISOString(),
      money: 1500,
      party: [starter],
      box: [],
      bag: {
        pokeball: 10,
        greatball: 2,
        ultraball: 0,
        potion: 5,
      },
      pokedex: {
        seen: [starter.slug],
        caught: [starter.slug],
      },
    };
    return writeSave(save);
  }

  function addMoney(amount) {
    const save = loadSave();
    if (!save) return 0;
    save.money = Math.max(0, (save.money || 0) + Math.floor(amount || 0));
    writeSave(save);
    return save.money;
  }

  function buyItem(itemId) {
    const save = loadSave();
    const item = global.GameItems && global.GameItems.getItem(itemId);
    if (!save || !item) return { ok: false, reason: "invalid" };
    if (item.unique && (save.bag[item.id] || 0) >= 1) return { ok: false, reason: "owned" };
    if ((save.money || 0) < item.price) return { ok: false, reason: "funds" };
    save.money -= item.price;
    save.bag[item.id] = (save.bag[item.id] || 0) + 1;
    if (item.id === "expshare") save.expShareOn = true;
    writeSave(save);
    return { ok: true, money: save.money, qty: save.bag[item.id] };
  }

  function toggleExpShare() {
    const save = loadSave();
    if (!save || (save.bag.expshare || 0) <= 0) return false;
    save.expShareOn = !save.expShareOn;
    writeSave(save);
    return Boolean(save.expShareOn);
  }

  function wildMoneyReward(wildLevel) {
    const raw = 50 + Math.floor((wildLevel || 3) * 18 + Math.random() * 65);
    return Math.max(50, Math.min(200, raw));
  }

  function scaledWildLevel(baseLevel, party) {
    if (!Array.isArray(party) || !party.length) return baseLevel;
    const levels = party.map((p) => p.level || 5);
    const avgLv = levels.reduce((a, b) => a + b, 0) / levels.length;
    const maxLv = Math.max(...levels);
    const refLv = Math.round(avgLv * 0.7 + maxLv * 0.3);
    if (refLv <= 5) return baseLevel;
    const minLv = Math.max(2, refLv - 3);
    const maxWild = Math.min(100, refLv + 1);
    return randInt(minLv, maxWild);
  }

  const SESSION_START_MS = Date.now();

  function computeRarityScore(save) {
    if (!save) return 0;
    const party = Array.isArray(save.party) ? save.party : [];
    const maxLv = party.length ? Math.max(...party.map((p) => p.level || 5)) : 5;
    const caught = (save.pokedex && Array.isArray(save.pokedex.caught)) ? save.pokedex.caught.length : 1;
    const sessionMins = Math.max(0, (Date.now() - SESSION_START_MS) / 60000);
    const saveAgeMins = save.startedAt ? Math.max(0, (Date.now() - Date.parse(save.startedAt)) / 60000) : 0;
    const lvScore = Math.min(0.45, Math.max(0, (maxLv - 5) / 30) * 0.45);
    const dexScore = Math.min(0.25, Math.max(0, (caught - 1) / 18) * 0.25);
    // Playtime gradually unlocks rarer spawns over time (session + adventure age)
    const timeScore = Math.min(0.30, (sessionMins / 12) * 0.20 + Math.min(0.10, (saveAgeMins / 60) * 0.10));
    return Math.max(0, Math.min(1, lvScore + dexScore + timeScore));
  }

  async function rollWildPokemon(opts = {}) {
    const save = loadSave();
    if (!save) return null;
    const party = Array.isArray(save.party) ? save.party : [];
    const partyMaxLv = party.length ? Math.max(...party.map((p) => p.level || 5)) : 5;
    const env = global.WorldEnv ? global.WorldEnv.getState() : null;
    const rarityScore = typeof opts.rarityScore === "number" ? opts.rarityScore : computeRarityScore(save);
    const enc = global.GameRegions.pickWeightedEncounter(save.regionId, {
      rarityScore,
      partyMaxLv,
      biome: opts.biome || (env ? env.biome : null),
      secondaryBiomes: opts.secondaryBiomes || (env ? env.secondaryBiomes : []),
      weather: opts.weather || (env ? env.weather : null),
      isNight: typeof opts.isNight === "boolean" ? opts.isNight : (env ? env.isNight : undefined),
      temperament: opts.temperament,
    });
    if (!enc) return null;
    const scaled = scaledWildLevel(enc.level, party);
    // Evolved / high-stage Pokémon NEVER appear below their authentic evolution level (e.g. Haxorus >= 48)
    const wildLevel = Math.min(100, Math.max(enc.minLv || 2, enc.evolved ? Math.max(enc.level, scaled) : scaled));
    const db = await global.PokemonDB.getPokemon(enc.id);
    const moves = global.BattleEngine
      ? await global.BattleEngine.getMovesForPokemon(db.slug, wildLevel)
      : ["Tackle", "Growl"];
    const wild = makePokemonInstance(db, {
      spriteId: enc.id,
      level: wildLevel,
      moves,
    });
    if (enc.temperament === "sleeping" && opts.applySleep !== false) {
      wild.status = "SLP";
      wild.sleepTurns = 2 + Math.floor(Math.random() * 2);
    }
    if (!save.pokedex.seen.includes(wild.slug)) {
      save.pokedex.seen.push(wild.slug);
      writeSave(save);
    }
    return {
      ...wild,
      routeName: enc.routeName,
      rarity: enc.rarity,
      temperament: enc.temperament,
    };
  }

  function addCaughtPokemon(wildMon) {
    const save = loadSave();
    if (!save) return { where: "none" };
    const clean = { ...wildMon };
    delete clean.stages;
    delete clean.routeName;
    if (!save.pokedex.caught.includes(clean.slug)) save.pokedex.caught.push(clean.slug);
    let where = "party";
    if (save.party.length < 6) {
      save.party.push(clean);
    } else {
      save.box.push(clean);
      where = "box";
    }
    writeSave(save);
    return { where, save };
  }

  function healParty() {
    const save = loadSave();
    if (!save) return;
    for (const p of save.party) {
      p.hp = p.maxHp;
      p.status = null;
      if (Array.isArray(p.moves)) {
        for (const m of p.moves) {
          if (m && typeof m === "object" && m.maxPp) m.pp = m.maxPp;
        }
      }
    }
    writeSave(save);
  }

  function depositToBox(partyIndex) {
    const save = loadSave();
    if (!save || save.party.length <= 1 || partyIndex < 0 || partyIndex >= save.party.length) return false;
    const [removed] = save.party.splice(partyIndex, 1);
    save.box.push(removed);
    writeSave(save);
    return true;
  }

  function addFriendship(uid, delta) {
    const save = loadSave();
    if (!save || !save.party) return 70;
    const mon = save.party.find((p) => p.uid === uid) || save.party[0];
    if (!mon) return 70;
    if (typeof mon.friendship !== "number") mon.friendship = 70;
    mon.friendship = Math.max(0, Math.min(255, mon.friendship + Math.round(delta || 0)));
    writeSave(save);
    return mon.friendship;
  }

  function addBagItem(itemId, qty = 1) {
    const save = loadSave();
    if (!save || !itemId) return 0;
    if (!save.bag) save.bag = {};
    save.bag[itemId] = (save.bag[itemId] || 0) + qty;
    writeSave(save);
    return save.bag[itemId];
  }

  global.GameState = {
    SAVE_KEY,
    loadSave,
    writeSave,
    clearSave,
    startNewGame,
    rollWildPokemon,
    addCaughtPokemon,
    depositToBox,
    addFriendship,
    addBagItem,
    healParty,
    addMoney,
    buyItem,
    toggleExpShare,
    wildMoneyReward,
    makePokemonInstance,
    calcStats,
  };
})(window);
