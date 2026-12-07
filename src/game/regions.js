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

  function pickWeightedEncounter(regionId) {
    const region = getRegion(regionId);
    if (!region || !region.earlyRoutes.length) return null;
    const total = region.earlyRoutes.reduce((acc, e) => acc + e.weight, 0);
    let roll = Math.random() * total;
    for (const entry of region.earlyRoutes) {
      roll -= entry.weight;
      if (roll <= 0) {
        const level =
          entry.minLv + Math.floor(Math.random() * (entry.maxLv - entry.minLv + 1));
        return { id: entry.id, level, routeName: region.routeName };
      }
    }
    const last = region.earlyRoutes[region.earlyRoutes.length - 1];
    return { id: last.id, level: last.minLv, routeName: region.routeName };
  }

  global.GameRegions = {
    REGIONS,
    getRegion,
    pickWeightedEncounter,
  };
})(window);
