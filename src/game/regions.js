/**
 * Regions, Starters, and Authentic Early-Route Wild Encounter Tables (Gen I – VIII).
 * Selecting a generation sets both your 3 starter choices and the wild Pokémon
 * that appear in your starting routes (just like the beginning of each main game).
 */
(function (global) {
  "use strict";

  const REGIONS = [
    {
      id: "gen1",
      gen: 1,
      roman: "I",
      name: "Kanto",
      games: "Red / Blue / Yellow",
      routeName: "Route 1 · Viridian Forest",
      accent: "#ef4444",
      starters: [
        { id: "bulbasaur", name: "Bulbasaur", type: "grass", moves: ["Tackle", "Growl", "Vine Whip"] },
        { id: "charmander", name: "Charmander", type: "fire", moves: ["Scratch", "Growl", "Ember"] },
        { id: "squirtle", name: "Squirtle", type: "water", moves: ["Tackle", "Tail Whip", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "pidgey", weight: 28, minLv: 2, maxLv: 5 },
        { id: "rattata", weight: 26, minLv: 2, maxLv: 4 },
        { id: "caterpie", weight: 14, minLv: 3, maxLv: 5 },
        { id: "weedle", weight: 14, minLv: 3, maxLv: 5 },
        { id: "spearow", weight: 7, minLv: 3, maxLv: 5 },
        { id: "nidoranm", weight: 4, minLv: 3, maxLv: 5 },
        { id: "nidoranf", weight: 4, minLv: 3, maxLv: 5 },
        { id: "pikachu", weight: 3, minLv: 3, maxLv: 5 },
      ],
    },
    {
      id: "gen2",
      gen: 2,
      roman: "II",
      name: "Johto",
      games: "Gold / Silver / Crystal",
      routeName: "Route 29 · Route 30",
      accent: "#f59e0b",
      starters: [
        { id: "chikorita", name: "Chikorita", type: "grass", moves: ["Tackle", "Growl", "Razor Leaf"] },
        { id: "cyndaquil", name: "Cyndaquil", type: "fire", moves: ["Tackle", "Leer", "Ember"] },
        { id: "totodile", name: "Totodile", type: "water", moves: ["Scratch", "Leer", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "sentret", weight: 24, minLv: 2, maxLv: 4 },
        { id: "pidgey", weight: 22, minLv: 2, maxLv: 4 },
        { id: "hoothoot", weight: 16, minLv: 2, maxLv: 4 },
        { id: "rattata", weight: 12, minLv: 2, maxLv: 4 },
        { id: "ledyba", weight: 8, minLv: 3, maxLv: 5 },
        { id: "spinarak", weight: 8, minLv: 3, maxLv: 5 },
        { id: "poliwag", weight: 5, minLv: 3, maxLv: 5 },
        { id: "mareep", weight: 5, minLv: 4, maxLv: 5 },
      ],
    },
    {
      id: "gen3",
      gen: 3,
      roman: "III",
      name: "Hoenn",
      games: "Ruby / Sapphire / Emerald",
      routeName: "Route 101 · Route 102",
      accent: "#10b981",
      starters: [
        { id: "treecko", name: "Treecko", type: "grass", moves: ["Pound", "Leer", "Absorb"] },
        { id: "torchic", name: "Torchic", type: "fire", moves: ["Scratch", "Growl", "Ember"] },
        { id: "mudkip", name: "Mudkip", type: "water", moves: ["Tackle", "Growl", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "poochyena", weight: 24, minLv: 2, maxLv: 4 },
        { id: "zigzagoon", weight: 24, minLv: 2, maxLv: 4 },
        { id: "wurmple", weight: 18, minLv: 2, maxLv: 4 },
        { id: "taillow", weight: 10, minLv: 3, maxLv: 5 },
        { id: "wingull", weight: 8, minLv: 3, maxLv: 5 },
        { id: "lotad", weight: 6, minLv: 3, maxLv: 4 },
        { id: "seedot", weight: 6, minLv: 3, maxLv: 4 },
        { id: "ralts", weight: 4, minLv: 4, maxLv: 4 },
      ],
    },
    {
      id: "gen4",
      gen: 4,
      roman: "IV",
      name: "Sinnoh",
      games: "Diamond / Pearl / Platinum",
      routeName: "Route 201 · Route 202 · Route 203",
      accent: "#3b82f6",
      starters: [
        { id: "turtwig", name: "Turtwig", type: "grass", moves: ["Tackle", "Withdraw", "Absorb"] },
        { id: "chimchar", name: "Chimchar", type: "fire", moves: ["Scratch", "Leer", "Ember"] },
        { id: "piplup", name: "Piplup", type: "water", moves: ["Pound", "Growl", "Bubble"] },
      ],
      earlyRoutes: [
        { id: "starly", weight: 28, minLv: 2, maxLv: 4 },
        { id: "bidoof", weight: 26, minLv: 2, maxLv: 4 },
        { id: "shinx", weight: 20, minLv: 3, maxLv: 5 },
        { id: "kricketot", weight: 9, minLv: 3, maxLv: 4 },
        { id: "budew", weight: 7, minLv: 4, maxLv: 5 },
        { id: "zubat", weight: 5, minLv: 3, maxLv: 5 },
        { id: "abra", weight: 3, minLv: 4, maxLv: 5 },
        { id: "machop", weight: 2, minLv: 4, maxLv: 5 },
      ],
    },
    {
      id: "gen5",
      gen: 5,
      roman: "V",
      name: "Unova",
      games: "Black / White / B2W2",
      routeName: "Route 1 · Route 2 · Route 3",
      accent: "#a855f7",
      starters: [
        { id: "snivy", name: "Snivy", type: "grass", moves: ["Tackle", "Leer", "Vine Whip"] },
        { id: "tepig", name: "Tepig", type: "fire", moves: ["Tackle", "Tail Whip", "Ember"] },
        { id: "oshawott", name: "Oshawott", type: "water", moves: ["Tackle", "Tail Whip", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "patrat", weight: 26, minLv: 2, maxLv: 4 },
        { id: "lillipup", weight: 26, minLv: 2, maxLv: 4 },
        { id: "purrloin", weight: 18, minLv: 3, maxLv: 5 },
        { id: "pidove", weight: 12, minLv: 3, maxLv: 5 },
        { id: "blitzle", weight: 8, minLv: 4, maxLv: 5 },
        { id: "roggenrola", weight: 5, minLv: 4, maxLv: 5 },
        { id: "munna", weight: 3, minLv: 4, maxLv: 5 },
        { id: "audino", weight: 2, minLv: 4, maxLv: 5 },
      ],
    },
    {
      id: "gen6",
      gen: 6,
      roman: "VI",
      name: "Kalos",
      games: "X / Y",
      routeName: "Route 2 · Santalune Forest",
      accent: "#ec4899",
      starters: [
        { id: "chespin", name: "Chespin", type: "grass", moves: ["Tackle", "Growl", "Vine Whip"] },
        { id: "fennekin", name: "Fennekin", type: "fire", moves: ["Scratch", "Tail Whip", "Ember"] },
        { id: "froakie", name: "Froakie", type: "water", moves: ["Pound", "Growl", "Bubble"] },
      ],
      earlyRoutes: [
        { id: "fletchling", weight: 28, minLv: 2, maxLv: 5 },
        { id: "scatterbug", weight: 22, minLv: 2, maxLv: 4 },
        { id: "pidgey", weight: 16, minLv: 3, maxLv: 5 },
        { id: "zigzagoon", weight: 12, minLv: 3, maxLv: 4 },
        { id: "caterpie", weight: 8, minLv: 3, maxLv: 4 },
        { id: "weedle", weight: 6, minLv: 3, maxLv: 4 },
        { id: "pikachu", weight: 4, minLv: 3, maxLv: 5 },
        { id: "riolu", weight: 4, minLv: 4, maxLv: 5 },
      ],
    },
    {
      id: "gen7",
      gen: 7,
      roman: "VII",
      name: "Alola",
      games: "Sun / Moon",
      routeName: "Route 1 · Hau'oli Outskirts",
      accent: "#f97316",
      starters: [
        { id: "rowlet", name: "Rowlet", type: "grass", moves: ["Tackle", "Growl", "Leafage"] },
        { id: "litten", name: "Litten", type: "fire", moves: ["Scratch", "Growl", "Ember"] },
        { id: "popplio", name: "Popplio", type: "water", moves: ["Pound", "Growl", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "pikipek", weight: 26, minLv: 2, maxLv: 4 },
        { id: "yungoos", weight: 24, minLv: 2, maxLv: 4 },
        { id: "rattata-alola", weight: 14, minLv: 2, maxLv: 4 },
        { id: "caterpie", weight: 10, minLv: 2, maxLv: 4 },
        { id: "ledyba", weight: 8, minLv: 2, maxLv: 4 },
        { id: "grubbin", weight: 8, minLv: 3, maxLv: 5 },
        { id: "pichu", weight: 5, minLv: 3, maxLv: 5 },
        { id: "cutiefly", weight: 5, minLv: 4, maxLv: 5 },
      ],
    },
    {
      id: "gen8",
      gen: 8,
      roman: "VIII",
      name: "Galar",
      games: "Sword / Shield",
      routeName: "Route 1 · Route 2",
      accent: "#06b6d4",
      starters: [
        { id: "grookey", name: "Grookey", type: "grass", moves: ["Scratch", "Growl", "Branch Poke"] },
        { id: "scorbunny", name: "Scorbunny", type: "fire", moves: ["Tackle", "Growl", "Ember"] },
        { id: "sobble", name: "Sobble", type: "water", moves: ["Pound", "Growl", "Water Gun"] },
      ],
      earlyRoutes: [
        { id: "rookidee", weight: 28, minLv: 2, maxLv: 5 },
        { id: "wooloo", weight: 26, minLv: 3, maxLv: 5 },
        { id: "zigzagoon-galar", weight: 16, minLv: 3, maxLv: 5 },
        { id: "yamper", weight: 12, minLv: 3, maxLv: 5 },
        { id: "chewtle", weight: 10, minLv: 4, maxLv: 5 },
        { id: "purrloin", weight: 8, minLv: 3, maxLv: 5 },
      ],
    },
  ];

  const REGION_MAP = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

  function getRegion(id) {
    return REGION_MAP[id] || null;
  }

  // Multi-region world encounter pool with rarity tiers, temperament hints, and biome tags (ready for future zones).
  const WORLD_ENCOUNTERS = {
    common: [
      { id: "pidgey", region: "gen1", biomes: ["grassland", "urban"] },
      { id: "rattata", region: "gen1", biomes: ["grassland", "urban"] },
      { id: "caterpie", region: "gen1", biomes: ["forest"] },
      { id: "oddish", region: "gen1", biomes: ["forest", "grassland"] },
      { id: "poliwag", region: "gen1", biomes: ["water"] },
      { id: "geodude", region: "gen1", biomes: ["mountain", "cave"] },
      { id: "zubat", region: "gen1", biomes: ["cave", "night"] },
      { id: "gastly", region: "gen1", biomes: ["urban", "night"] },
      { id: "magikarp", region: "gen1", biomes: ["water"] },
      { id: "jigglypuff", region: "gen1", biomes: ["grassland"], sleepy: true },
      { id: "sentret", region: "gen2", biomes: ["grassland"] },
      { id: "hoothoot", region: "gen2", biomes: ["forest", "night"], sleepy: true },
      { id: "mareep", region: "gen2", biomes: ["grassland"] },
      { id: "hoppip", region: "gen2", biomes: ["grassland"] },
      { id: "marill", region: "gen2", biomes: ["water"] },
      { id: "poochyena", region: "gen3", biomes: ["grassland", "forest"], aggressive: true },
      { id: "zigzagoon", region: "gen3", biomes: ["grassland", "forest"] },
      { id: "taillow", region: "gen3", biomes: ["grassland"] },
      { id: "wurmple", region: "gen3", biomes: ["forest"] },
      { id: "lotad", region: "gen3", biomes: ["water"] },
      { id: "seedot", region: "gen3", biomes: ["forest"] },
      { id: "wingull", region: "gen3", biomes: ["water"] },
      { id: "slakoth", region: "gen3", biomes: ["forest"], sleepy: true },
      { id: "starly", region: "gen4", biomes: ["grassland"] },
      { id: "bidoof", region: "gen4", biomes: ["grassland", "water"] },
      { id: "shinx", region: "gen4", biomes: ["grassland"], aggressive: true },
      { id: "budew", region: "gen4", biomes: ["forest", "grassland"] },
      { id: "patrat", region: "gen5", biomes: ["grassland"] },
      { id: "lillipup", region: "gen5", biomes: ["grassland", "urban"] },
      { id: "purrloin", region: "gen5", biomes: ["urban", "night"] },
      { id: "pidove", region: "gen5", biomes: ["urban", "grassland"] },
      { id: "sewaddle", region: "gen5", biomes: ["forest"] },
      { id: "venipede", region: "gen5", biomes: ["forest"], aggressive: true },
      { id: "cottonee", region: "gen5", biomes: ["grassland", "forest"] },
      { id: "petilil", region: "gen5", biomes: ["forest"] },
      { id: "munna", region: "gen5", biomes: ["urban", "night"], sleepy: true },
      { id: "fletchling", region: "gen6", biomes: ["grassland", "forest"] },
      { id: "pikipek", region: "gen7", biomes: ["forest", "grassland"] },
      { id: "yungoos", region: "gen7", biomes: ["grassland"], aggressive: true },
      { id: "rookidee", region: "gen8", biomes: ["grassland", "urban"] },
      { id: "wooloo", region: "gen8", biomes: ["grassland"] },
      { id: "yamper", region: "gen8", biomes: ["urban", "grassland"] },
    ],
    uncommon: [
      { id: "pikachu", region: "gen1", biomes: ["forest", "urban"] },
      { id: "vulpix", region: "gen1", biomes: ["grassland", "mountain"] },
      { id: "growlithe", region: "gen1", biomes: ["grassland", "urban"] },
      { id: "abra", region: "gen1", biomes: ["urban"], sleepy: true },
      { id: "machop", region: "gen1", biomes: ["mountain"], aggressive: true },
      { id: "magnemite", region: "gen1", biomes: ["urban"] },
      { id: "ponyta", region: "gen1", biomes: ["grassland"] },
      { id: "slowpoke", region: "gen1", biomes: ["water"], sleepy: true },
      { id: "cubone", region: "gen1", biomes: ["mountain", "cave"] },
      { id: "rhyhorn", region: "gen1", biomes: ["mountain"], aggressive: true },
      { id: "eevee", region: "gen1", biomes: ["urban", "grassland"] },
      { id: "houndour", region: "gen2", biomes: ["night", "mountain"], aggressive: true },
      { id: "phanpy", region: "gen2", biomes: ["mountain", "grassland"] },
      { id: "teddiursa", region: "gen2", biomes: ["forest"] },
      { id: "sneasel", region: "gen2", biomes: ["night", "mountain"], aggressive: true },
      { id: "ralts", region: "gen3", biomes: ["grassland", "urban"] },
      { id: "aron", region: "gen3", biomes: ["cave", "mountain"] },
      { id: "electrike", region: "gen3", biomes: ["grassland"] },
      { id: "roselia", region: "gen3", biomes: ["forest", "grassland"] },
      { id: "swablu", region: "gen3", biomes: ["grassland"] },
      { id: "trapinch", region: "gen3", biomes: ["mountain"] },
      { id: "duskull", region: "gen3", biomes: ["night"] },
      { id: "buizel", region: "gen4", biomes: ["water"] },
      { id: "buneary", region: "gen4", biomes: ["forest", "grassland"] },
      { id: "riolu", region: "gen4", biomes: ["mountain"] },
      { id: "skorupi", region: "gen4", biomes: ["forest", "cave"], aggressive: true },
      { id: "croagunk", region: "gen4", biomes: ["water", "forest"], aggressive: true },
      { id: "blitzle", region: "gen5", biomes: ["grassland"] },
      { id: "roggenrola", region: "gen5", biomes: ["cave", "mountain"] },
      { id: "drilbur", region: "gen5", biomes: ["cave"] },
      { id: "sandile", region: "gen5", biomes: ["mountain"], aggressive: true },
      { id: "darumaka", region: "gen5", biomes: ["mountain"] },
      { id: "scraggy", region: "gen5", biomes: ["urban"], aggressive: true },
      { id: "zorua", region: "gen5", biomes: ["forest", "night"] },
      { id: "joltik", region: "gen5", biomes: ["cave", "forest"] },
      { id: "litwick", region: "gen5", biomes: ["urban", "night"] },
      { id: "axew", region: "gen5", biomes: ["cave", "mountain"], aggressive: true },
      { id: "honedge", region: "gen6", biomes: ["night", "urban"] },
      { id: "inkay", region: "gen6", biomes: ["water", "night"] },
      { id: "phantump", region: "gen6", biomes: ["forest", "night"] },
      { id: "rockruff", region: "gen7", biomes: ["mountain", "grassland"] },
      { id: "mimikyu", region: "gen7", biomes: ["urban", "night"] },
      { id: "impidimp", region: "gen8", biomes: ["forest", "night"], aggressive: true },
      { id: "toxel", region: "gen8", biomes: ["urban"] },
      { id: "snom", region: "gen8", biomes: ["mountain"], sleepy: true },
    ],
    rare: [
      { id: "scyther", region: "gen1", biomes: ["forest", "grassland"], aggressive: true },
      { id: "pinsir", region: "gen1", biomes: ["forest"], aggressive: true },
      { id: "lapras", region: "gen1", biomes: ["water"] },
      { id: "snorlax", region: "gen1", biomes: ["grassland", "mountain"], sleepy: true },
      { id: "dratini", region: "gen1", biomes: ["water"] },
      { id: "heracross", region: "gen2", biomes: ["forest"], aggressive: true },
      { id: "skarmory", region: "gen2", biomes: ["mountain"], aggressive: true },
      { id: "larvitar", region: "gen2", biomes: ["mountain", "cave"], aggressive: true },
      { id: "absol", region: "gen3", biomes: ["mountain", "night"], aggressive: true },
      { id: "bagon", region: "gen3", biomes: ["mountain", "cave"], aggressive: true },
      { id: "beldum", region: "gen3", biomes: ["mountain", "urban"] },
      { id: "feebas", region: "gen3", biomes: ["water"] },
      { id: "gible", region: "gen4", biomes: ["cave", "mountain"], aggressive: true },
      { id: "rotom", region: "gen4", biomes: ["urban", "night"] },
      { id: "larvesta", region: "gen5", biomes: ["mountain"] },
      { id: "deino", region: "gen5", biomes: ["cave", "night"], aggressive: true },
      { id: "pawniard", region: "gen5", biomes: ["mountain", "urban"], aggressive: true },
      { id: "goomy", region: "gen6", biomes: ["water", "forest"] },
      { id: "noibat", region: "gen6", biomes: ["cave", "night"] },
      { id: "dreepy", region: "gen8", biomes: ["night", "water"] },
      { id: "duraludon", region: "gen8", biomes: ["mountain", "urban"], aggressive: true },
      { id: "arcanine", region: "gen1", biomes: ["grassland"] },
      { id: "gardevoir", region: "gen3", biomes: ["grassland", "urban"] },
      { id: "chandelure", region: "gen5", biomes: ["night", "urban"] },
    ],
    ultraRare: [
      { id: "dragonite", region: "gen1", biomes: ["water", "mountain"] },
      { id: "gyarados", region: "gen1", biomes: ["water"], aggressive: true },
      { id: "charizard", region: "gen1", biomes: ["mountain"], aggressive: true },
      { id: "tyranitar", region: "gen2", biomes: ["mountain"], aggressive: true },
      { id: "salamence", region: "gen3", biomes: ["mountain"], aggressive: true },
      { id: "metagross", region: "gen3", biomes: ["mountain", "urban"] },
      { id: "lucario", region: "gen4", biomes: ["mountain"] },
      { id: "garchomp", region: "gen4", biomes: ["mountain", "cave"], aggressive: true },
      { id: "haxorus", region: "gen5", biomes: ["cave", "mountain"], aggressive: true },
      { id: "hydreigon", region: "gen5", biomes: ["cave", "night"], aggressive: true },
      { id: "volcarona", region: "gen5", biomes: ["mountain"] },
      { id: "aegislash", region: "gen6", biomes: ["night", "urban"] },
      { id: "goodra", region: "gen6", biomes: ["water", "forest"] },
      { id: "greninja", region: "gen6", biomes: ["water", "night"] },
      { id: "dragapult", region: "gen8", biomes: ["night"] },
      { id: "corviknight", region: "gen8", biomes: ["urban", "mountain"], aggressive: true },
    ],
  };

  function rollTemperament(entry, isNight) {
    const r = Math.random();
    const sleepChance = entry && entry.sleepy
      ? (isNight ? 0.68 : 0.36)
      : (isNight ? 0.45 : 0.14);
    if (r < sleepChance) return "sleeping";
    const aggroChance = entry && entry.aggressive ? 0.54 : 0.22;
    if (r < sleepChance + aggroChance) return "aggressive";
    return "peaceful";
  }

  function pickWeightedEncounter(regionId, opts = {}) {
    const score = Math.max(0, Math.min(1, Number(opts.rarityScore) || 0));
    const now = opts.now instanceof Date ? opts.now : new Date();
    const isNight = typeof opts.isNight === "boolean" ? opts.isNight : (now.getHours() >= 20 || now.getHours() < 6);
    const biome = opts.biome ? String(opts.biome).toLowerCase() : null;

    // Tier probabilities shift smoothly toward rarer Pokémon as progression/time increases
    const tierWeights = {
      common:    Math.max(0.28, 0.68 - score * 0.38),
      uncommon:  0.25 + score * 0.10,
      rare:      0.06 + score * 0.19,
      ultraRare: 0.01 + score * 0.09,
    };
    const tierTotal = tierWeights.common + tierWeights.uncommon + tierWeights.rare + tierWeights.ultraRare;
    let tr = Math.random() * tierTotal;
    let rarity = "common";
    for (const [k, w] of Object.entries(tierWeights)) {
      tr -= w;
      if (tr <= 0) { rarity = k; break; }
    }

    const pool = WORLD_ENCOUNTERS[rarity] || WORLD_ENCOUNTERS.common;
    const weighted = pool.map((entry) => {
      let w = 1.0;
      if (regionId && entry.region === regionId) w *= 1.5; // Light affinity for home region while mixing all regions
      if (biome && Array.isArray(entry.biomes) && entry.biomes.includes(biome)) w *= 2.5;
      if (isNight && Array.isArray(entry.biomes) && entry.biomes.includes("night")) w *= 1.6;
      return { entry, w };
    });
    const totalW = weighted.reduce((acc, x) => acc + x.w, 0);
    let pick = Math.random() * totalW;
    let chosen = weighted[0].entry;
    for (const x of weighted) {
      pick -= x.w;
      if (pick <= 0) { chosen = x.entry; break; }
    }

    const chosenReg = getRegion(chosen.region) || getRegion(regionId);
    const baseMin = rarity === "ultraRare" ? 6 : rarity === "rare" ? 4 : 2;
    const baseMax = rarity === "ultraRare" ? 9 : rarity === "rare" ? 7 : 5;
    const level = baseMin + Math.floor(Math.random() * (baseMax - baseMin + 1));
    const temperament = opts.temperament || rollTemperament(chosen, isNight);

    return {
      id: chosen.id,
      level,
      rarity,
      temperament,
      regionId: chosen.region,
      routeName: chosenReg ? `${chosenReg.name} · ${chosenReg.routeName}` : "Wild Area",
    };
  }

  global.GameRegions = {
    REGIONS,
    WORLD_ENCOUNTERS,
    getRegion,
    rollTemperament,
    pickWeightedEncounter,
  };
})(window);
