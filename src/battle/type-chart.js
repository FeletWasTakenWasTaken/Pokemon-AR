/**
 * Official 18-type effectiveness chart + Spanish labels & colors.
 */
(function (global) {
  "use strict";

  const TYPE_META = {
    normal:   { label: "Normal",    color: "#9ca3af" },
    fire:     { label: "Fuego",     color: "#f97316" },
    water:    { label: "Agua",      color: "#3b82f6" },
    electric: { label: "Eléctrico", color: "#eab308" },
    grass:    { label: "Planta",    color: "#22c55e" },
    ice:      { label: "Hielo",     color: "#38bdf8" },
    fighting: { label: "Lucha",     color: "#dc2626" },
    poison:   { label: "Veneno",    color: "#a855f7" },
    ground:   { label: "Tierra",    color: "#d97706" },
    flying:   { label: "Volador",   color: "#818cf8" },
    psychic:  { label: "Psíquico",  color: "#ec4899" },
    bug:      { label: "Bicho",     color: "#84cc16" },
    rock:     { label: "Roca",      color: "#a16207" },
    ghost:    { label: "Fantasma",  color: "#6366f1" },
    dragon:   { label: "Dragón",    color: "#4f46e5" },
    dark:     { label: "Siniestro", color: "#475569" },
    steel:    { label: "Acero",     color: "#64748b" },
    fairy:    { label: "Hada",      color: "#f472b6" },
  };

  // CHART[attackType][defenseType] = multiplier (default 1)
  const CHART = {
    normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
    fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
    dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
  };

  function getEffectiveness(moveType, defenderTypes) {
    const row = CHART[String(moveType || "normal").toLowerCase()] || {};
    let mult = 1;
    for (const t of defenderTypes || []) {
      const k = String(t).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(row, k)) mult *= row[k];
    }
    return mult;
  }

  function getTypeMeta(type) {
    return TYPE_META[String(type || "normal").toLowerCase()] || TYPE_META.normal;
  }

  global.TypeChart = { TYPE_META, CHART, getEffectiveness, getTypeMeta };
})(window);
