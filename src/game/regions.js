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

  // Multi-region world encounter pool with authentic evolution minLv gates, biome tags, and weather affinities.
  const WORLD_ENCOUNTERS = {
    common: [
      { id: "pidgey", region: "gen1", biomes: ["grassland", "urban"], weathers: ["clear", "windy"] },
      { id: "rattata", region: "gen1", biomes: ["grassland", "urban"], weathers: ["cloudy", "clear"] },
      { id: "caterpie", region: "gen1", biomes: ["forest"], weathers: ["clear", "rain"] },
      { id: "oddish", region: "gen1", biomes: ["forest", "grassland"], weathers: ["clear", "rain"] },
      { id: "poliwag", region: "gen1", biomes: ["water"], weathers: ["rain", "storm"] },
      { id: "geodude", region: "gen1", biomes: ["mountain", "cave"], weathers: ["clear", "cloudy"] },
      { id: "zubat", region: "gen1", biomes: ["cave", "night"], weathers: ["fog", "cloudy"] },
      { id: "gastly", region: "gen1", biomes: ["urban", "night"], weathers: ["fog"] },
      { id: "magikarp", region: "gen1", biomes: ["water"], weathers: ["rain", "storm"] },
      { id: "jigglypuff", region: "gen1", biomes: ["grassland", "urban"], weathers: ["cloudy", "fog"], sleepy: true },
      { id: "sentret", region: "gen2", biomes: ["grassland"], weathers: ["clear", "cloudy"] },
      { id: "hoothoot", region: "gen2", biomes: ["forest", "night"], weathers: ["windy", "fog"], sleepy: true },
      { id: "mareep", region: "gen2", biomes: ["grassland"], weathers: ["rain", "storm"] },
      { id: "hoppip", region: "gen2", biomes: ["grassland"], weathers: ["windy", "clear"] },
      { id: "marill", region: "gen2", biomes: ["water"], weathers: ["rain", "cloudy"] },
      { id: "poochyena", region: "gen3", biomes: ["grassland", "forest"], weathers: ["fog", "cloudy"], aggressive: true },
      { id: "zigzagoon", region: "gen3", biomes: ["grassland", "forest"], weathers: ["clear", "cloudy"] },
      { id: "taillow", region: "gen3", biomes: ["grassland"], weathers: ["windy", "clear"] },
      { id: "wurmple", region: "gen3", biomes: ["forest"], weathers: ["rain", "clear"] },
      { id: "lotad", region: "gen3", biomes: ["water"], weathers: ["rain", "storm"] },
      { id: "seedot", region: "gen3", biomes: ["forest"], weathers: ["clear"] },
      { id: "wingull", region: "gen3", biomes: ["water"], weathers: ["rain", "windy"] },
      { id: "slakoth", region: "gen3", biomes: ["forest"], weathers: ["cloudy"], sleepy: true },
      { id: "starly", region: "gen4", biomes: ["grassland", "urban"], weathers: ["windy", "clear"] },
      { id: "bidoof", region: "gen4", biomes: ["grassland", "water"], weathers: ["cloudy", "rain"] },
      { id: "shinx", region: "gen4", biomes: ["grassland", "urban"], weathers: ["rain", "storm"], aggressive: true },
      { id: "budew", region: "gen4", biomes: ["forest", "grassland"], weathers: ["clear", "cloudy"] },
      { id: "patrat", region: "gen5", biomes: ["grassland"], weathers: ["clear", "cloudy"] },
      { id: "lillipup", region: "gen5", biomes: ["grassland", "urban"], weathers: ["clear", "cloudy"] },
      { id: "purrloin", region: "gen5", biomes: ["urban", "night"], weathers: ["fog"] },
      { id: "pidove", region: "gen5", biomes: ["urban", "grassland"], weathers: ["windy", "cloudy"] },
      { id: "sewaddle", region: "gen5", biomes: ["forest"], weathers: ["clear", "rain"] },
      { id: "venipede", region: "gen5", biomes: ["forest"], weathers: ["rain", "cloudy"], aggressive: true },
      { id: "cottonee", region: "gen5", biomes: ["grassland", "forest"], weathers: ["windy", "clear"] },
      { id: "petilil", region: "gen5", biomes: ["forest"], weathers: ["clear"] },
      { id: "munna", region: "gen5", biomes: ["urban", "night"], weathers: ["fog", "windy"], sleepy: true },
      { id: "fletchling", region: "gen6", biomes: ["grassland", "forest"], weathers: ["clear", "windy"] },
      { id: "pikipek", region: "gen7", biomes: ["forest", "grassland"], weathers: ["windy", "clear"] },
      { id: "yungoos", region: "gen7", biomes: ["grassland", "urban"], weathers: ["clear"], aggressive: true },
      { id: "rookidee", region: "gen8", biomes: ["grassland", "urban"], weathers: ["windy", "cloudy"] },
      { id: "wooloo", region: "gen8", biomes: ["grassland"], weathers: ["cloudy", "clear"] },
      { id: "yamper", region: "gen8", biomes: ["urban", "grassland"], weathers: ["rain", "storm"] },
    ],
    uncommon: [
      { id: "pikachu", region: "gen1", biomes: ["forest", "urban"], weathers: ["rain", "storm"] },
      { id: "vulpix", region: "gen1", biomes: ["grassland", "mountain"], weathers: ["clear"] },
      { id: "growlithe", region: "gen1", biomes: ["grassland", "urban"], weathers: ["clear"] },
      { id: "abra", region: "gen1", biomes: ["urban"], weathers: ["windy", "fog"], sleepy: true },
      { id: "machop", region: "gen1", biomes: ["mountain"], weathers: ["cloudy"], aggressive: true },
      { id: "magnemite", region: "gen1", biomes: ["urban"], weathers: ["storm", "snow"] },
      { id: "ponyta", region: "gen1", biomes: ["grassland"], weathers: ["clear"] },
      { id: "slowpoke", region: "gen1", biomes: ["water"], weathers: ["rain", "windy"], sleepy: true },
      { id: "cubone", region: "gen1", biomes: ["mountain", "cave"], weathers: ["clear"] },
      { id: "rhyhorn", region: "gen1", biomes: ["mountain"], weathers: ["clear"], aggressive: true },
      { id: "eevee", region: "gen1", biomes: ["urban", "grassland"], weathers: ["clear", "cloudy"] },
      { id: "houndour", region: "gen2", biomes: ["night", "mountain"], weathers: ["clear", "fog"], aggressive: true },
      { id: "phanpy", region: "gen2", biomes: ["mountain", "grassland"], weathers: ["clear"] },
      { id: "teddiursa", region: "gen2", biomes: ["forest"], weathers: ["cloudy"] },
      { id: "sneasel", region: "gen2", biomes: ["night", "mountain"], weathers: ["snow", "fog"], aggressive: true },
      { id: "ralts", region: "gen3", biomes: ["grassland", "urban"], weathers: ["cloudy", "fog", "windy"] },
      { id: "aron", region: "gen3", biomes: ["cave", "mountain"], weathers: ["snow", "cloudy"] },
      { id: "electrike", region: "gen3", biomes: ["grassland"], weathers: ["rain", "storm"] },
      { id: "roselia", region: "gen3", biomes: ["forest", "grassland"], weathers: ["clear", "cloudy"], minLv: 14 },
      { id: "swablu", region: "gen3", biomes: ["grassland"], weathers: ["windy", "clear"] },
      { id: "trapinch", region: "gen3", biomes: ["mountain"], weathers: ["clear"] },
      { id: "duskull", region: "gen3", biomes: ["night", "urban"], weathers: ["fog"] },
      { id: "buizel", region: "gen4", biomes: ["water"], weathers: ["rain", "storm"] },
      { id: "buneary", region: "gen4", biomes: ["forest", "grassland"], weathers: ["cloudy"] },
      { id: "riolu", region: "gen4", biomes: ["mountain"], weathers: ["cloudy", "clear"] },
      { id: "skorupi", region: "gen4", biomes: ["forest", "cave"], weathers: ["cloudy", "rain"], aggressive: true },
      { id: "croagunk", region: "gen4", biomes: ["water", "forest"], weathers: ["rain", "cloudy"], aggressive: true },
      { id: "blitzle", region: "gen5", biomes: ["grassland"], weathers: ["storm", "rain"] },
      { id: "roggenrola", region: "gen5", biomes: ["cave", "mountain"], weathers: ["clear", "cloudy"] },
      { id: "drilbur", region: "gen5", biomes: ["cave", "mountain"], weathers: ["clear"] },
      { id: "sandile", region: "gen5", biomes: ["mountain"], weathers: ["clear", "fog"], aggressive: true },
      { id: "darumaka", region: "gen5", biomes: ["mountain"], weathers: ["clear"] },
      { id: "scraggy", region: "gen5", biomes: ["urban"], weathers: ["cloudy", "fog"], aggressive: true },
      { id: "zorua", region: "gen5", biomes: ["forest", "night"], weathers: ["fog"] },
      { id: "joltik", region: "gen5", biomes: ["cave", "forest"], weathers: ["rain", "storm"] },
      { id: "litwick", region: "gen5", biomes: ["urban", "night"], weathers: ["fog", "clear"] },
      { id: "axew", region: "gen5", biomes: ["cave", "mountain"], weathers: ["windy", "storm"], aggressive: true },
      { id: "honedge", region: "gen6", biomes: ["night", "urban"], weathers: ["fog", "snow"] },
      { id: "inkay", region: "gen6", biomes: ["water", "night"], weathers: ["fog", "windy"] },
      { id: "phantump", region: "gen6", biomes: ["forest", "night"], weathers: ["fog"] },
      { id: "rockruff", region: "gen7", biomes: ["mountain", "grassland"], weathers: ["clear"] },
      { id: "mimikyu", region: "gen7", biomes: ["urban", "night"], weathers: ["fog", "cloudy"] },
      { id: "impidimp", region: "gen8", biomes: ["forest", "night"], weathers: ["fog", "cloudy"], aggressive: true },
      { id: "toxel", region: "gen8", biomes: ["urban"], weathers: ["storm", "cloudy"] },
      { id: "snom", region: "gen8", biomes: ["mountain", "forest"], weathers: ["snow"], sleepy: true },
    ],
    rare: [
      { id: "scyther", region: "gen1", biomes: ["forest", "grassland"], weathers: ["windy", "rain"], aggressive: true, minLv: 15 },
      { id: "pinsir", region: "gen1", biomes: ["forest"], weathers: ["rain", "clear"], aggressive: true, minLv: 15 },
      { id: "lapras", region: "gen1", biomes: ["water"], weathers: ["rain", "snow"], minLv: 18 },
      { id: "snorlax", region: "gen1", biomes: ["grassland", "mountain"], weathers: ["cloudy"], sleepy: true, minLv: 22 },
      { id: "dratini", region: "gen1", biomes: ["water"], weathers: ["rain", "windy"], minLv: 12 },
      { id: "heracross", region: "gen2", biomes: ["forest"], weathers: ["cloudy", "rain"], aggressive: true, minLv: 15 },
      { id: "skarmory", region: "gen2", biomes: ["mountain"], weathers: ["windy", "snow"], aggressive: true, minLv: 16 },
      { id: "larvitar", region: "gen2", biomes: ["mountain", "cave"], weathers: ["clear"], aggressive: true, minLv: 12 },
      { id: "absol", region: "gen3", biomes: ["mountain", "night"], weathers: ["fog"], aggressive: true, minLv: 18 },
      { id: "bagon", region: "gen3", biomes: ["mountain", "cave"], weathers: ["windy"], aggressive: true, minLv: 12 },
      { id: "beldum", region: "gen3", biomes: ["mountain", "urban"], weathers: ["snow", "windy"], minLv: 12 },
      { id: "feebas", region: "gen3", biomes: ["water"], weathers: ["rain"], minLv: 10 },
      { id: "gible", region: "gen4", biomes: ["cave", "mountain"], weathers: ["clear", "windy"], aggressive: true, minLv: 12 },
      { id: "rotom", region: "gen4", biomes: ["urban", "night"], weathers: ["storm", "fog"], minLv: 16 },
      { id: "larvesta", region: "gen5", biomes: ["mountain"], weathers: ["clear"], minLv: 14 },
      { id: "deino", region: "gen5", biomes: ["cave", "night"], weathers: ["fog", "windy"], aggressive: true, minLv: 14 },
      { id: "pawniard", region: "gen5", biomes: ["mountain", "urban"], weathers: ["snow", "fog"], aggressive: true, minLv: 14 },
      { id: "goomy", region: "gen6", biomes: ["water", "forest"], weathers: ["rain", "storm"], minLv: 14 },
      { id: "noibat", region: "gen6", biomes: ["cave", "night"], weathers: ["windy"], minLv: 12 },
      { id: "dreepy", region: "gen8", biomes: ["night", "water"], weathers: ["fog", "windy"], minLv: 14 },
      { id: "duraludon", region: "gen8", biomes: ["mountain", "urban"], weathers: ["snow", "windy"], aggressive: true, minLv: 22 },
    ],
    // Evolved / final-stage Pokémon: strictly gated by authentic evolution minLv, biome-specific, and very rare!
    ultraRare: [
      { id: "gyarados",    region: "gen1", biomes: ["water"],              weathers: ["rain", "storm"],  aggressive: true, evolved: true, minLv: 20 },
      { id: "gardevoir",   region: "gen3", biomes: ["grassland", "urban"], weathers: ["cloudy", "fog"],  evolved: true, minLv: 30 },
      { id: "lucario",     region: "gen4", biomes: ["mountain"],           weathers: ["cloudy", "clear"],evolved: true, minLv: 32 },
      { id: "arcanine",    region: "gen1", biomes: ["grassland"],          weathers: ["clear"],          evolved: true, minLv: 34 },
      { id: "aegislash",   region: "gen6", biomes: ["night", "urban"],     weathers: ["fog", "snow"],    evolved: true, minLv: 35 },
      { id: "charizard",   region: "gen1", biomes: ["mountain"],           weathers: ["clear", "windy"], aggressive: true, evolved: true, minLv: 36 },
      { id: "greninja",    region: "gen6", biomes: ["water", "night"],     weathers: ["rain", "fog"],    evolved: true, minLv: 36 },
      { id: "corviknight", region: "gen8", biomes: ["urban", "mountain"],  weathers: ["windy", "snow"],  aggressive: true, evolved: true, minLv: 38 },
      { id: "chandelure",  region: "gen5", biomes: ["night", "urban"],     weathers: ["fog"],            evolved: true, minLv: 41 },
      { id: "metagross",   region: "gen3", biomes: ["mountain", "urban"],  weathers: ["snow", "windy"],  evolved: true, minLv: 45 },
      { id: "haxorus",     region: "gen5", biomes: ["mountain", "cave"],   weathers: ["windy", "storm"], aggressive: true, evolved: true, minLv: 48 },
      { id: "garchomp",    region: "gen4", biomes: ["mountain", "cave"],   weathers: ["clear", "windy"], aggressive: true, evolved: true, minLv: 48 },
      { id: "salamence",   region: "gen3", biomes: ["mountain"],           weathers: ["windy"],          aggressive: true, evolved: true, minLv: 50 },
      { id: "goodra",      region: "gen6", biomes: ["water", "forest"],    weathers: ["rain", "storm"],  evolved: true, minLv: 50 },
      { id: "dragonite",   region: "gen1", biomes: ["water", "mountain"],  weathers: ["windy", "storm"], evolved: true, minLv: 55 },
      { id: "tyranitar",   region: "gen2", biomes: ["mountain", "cave"],   weathers: ["clear", "storm"], aggressive: true, evolved: true, minLv: 55 },
      { id: "volcarona",   region: "gen5", biomes: ["mountain"],           weathers: ["clear"],          evolved: true, minLv: 59 },
      { id: "dragapult",   region: "gen8", biomes: ["night", "water"],     weathers: ["fog", "windy"],   evolved: true, minLv: 60 },
      { id: "hydreigon",   region: "gen5", biomes: ["cave", "night"],      weathers: ["fog", "storm"],   aggressive: true, evolved: true, minLv: 64 },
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
    const partyMaxLv = Math.max(1, Number(opts.partyMaxLv) || 5);
    const now = opts.now instanceof Date ? opts.now : new Date();
    const isNight = typeof opts.isNight === "boolean" ? opts.isNight : (now.getHours() >= 20 || now.getHours() < 6);
    const biome = opts.biome ? String(opts.biome).toLowerCase() : null;
    const secondaryBiomes = Array.isArray(opts.secondaryBiomes) ? opts.secondaryBiomes.map((b) => String(b).toLowerCase()) : [];
    const weather = opts.weather ? String(opts.weather).toLowerCase() : null;

    // Helper: filter a tier by evolution / minLv gate so evolved Pokémon never appear way above party level
    const eligibleIn = (tierName) => {
      const list = WORLD_ENCOUNTERS[tierName] || [];
      return list.filter((e) => !e.minLv || partyMaxLv >= e.minLv - 5);
    };

    const eligUltra = eligibleIn("ultraRare");
    const eligRare = eligibleIn("rare");
    const eligUncommon = eligibleIn("uncommon");
    const eligCommon = eligibleIn("common");

    // Evolved Pokémon (ultraRare) stay VERY RARE even at high levels (0.4% -> 2.4% max)
    const tierWeights = {
      common:    Math.max(0.46, 0.69 - score * 0.23),
      uncommon:  0.24 + score * 0.11,
      rare:      eligRare.length ? (0.065 + score * 0.095) : 0,
      ultraRare: eligUltra.length ? (0.004 + score * 0.020) : 0,
    };
    const tierTotal = tierWeights.common + tierWeights.uncommon + tierWeights.rare + tierWeights.ultraRare;
    let tr = Math.random() * tierTotal;
    let rarity = "common";
    for (const [k, w] of Object.entries(tierWeights)) {
      tr -= w;
      if (tr <= 0) { rarity = k; break; }
    }

    const pool = rarity === "ultraRare" && eligUltra.length ? eligUltra
      : rarity === "rare" && eligRare.length ? eligRare
      : rarity === "uncommon" && eligUncommon.length ? eligUncommon
      : eligCommon;

    const weighted = pool.map((entry) => {
      let w = 1.0;
      if (regionId && entry.region === regionId) w *= 1.45;
      if (biome && Array.isArray(entry.biomes)) {
        if (entry.biomes.includes(biome)) {
          w *= entry.evolved ? 5.5 : 3.8;
        } else if (secondaryBiomes.some((sb) => entry.biomes.includes(sb))) {
          w *= 2.0;
        } else {
          // Non-native biome: strongly reduce rare/evolved spawns (e.g. Haxorus outside mountains)
          w *= entry.evolved ? 0.08 : (rarity === "rare" ? 0.25 : 0.65);
        }
      }
      if (weather && Array.isArray(entry.weathers) && entry.weathers.includes(weather)) {
        w *= 2.3;
      }
      if (isNight && Array.isArray(entry.biomes) && entry.biomes.includes("night")) {
        w *= 2.0;
      }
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
    const minEvoLv = chosen.minLv || 2;
    const baseMin = Math.max(minEvoLv, rarity === "ultraRare" ? minEvoLv : rarity === "rare" ? Math.max(4, minEvoLv) : 2);
    const baseMax = Math.max(baseMin + 3, rarity === "ultraRare" ? minEvoLv + 4 : rarity === "rare" ? baseMin + 3 : 5);
    const level = baseMin + Math.floor(Math.random() * (baseMax - baseMin + 1));
    const temperament = opts.temperament || rollTemperament(chosen, isNight);

    return {
      id: chosen.id,
      level,
      minLv: chosen.minLv || 2,
      evolved: Boolean(chosen.evolved),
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
