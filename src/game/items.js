/**
 * Official Pokémon Item Catalog & Poké Mart prices (₽).
 */
(function (global) {
  "use strict";

  const ITEMS = [
    { id: "pokeball",    name: "Poké Ball",      price: 200,  cat: "ball",   mult: 1.0,  icon: "assets/ui/icon-pokeball.png?v=4",  desc: "Captura Pokémon salvajes (1×)." },
    { id: "greatball",   name: "Super Ball",     price: 600,  cat: "ball",   mult: 1.5,  icon: "assets/ui/icon-greatball.png?v=4", desc: "Mayor probabilidad de captura (1.5×)." },
    { id: "ultraball",   name: "Ultra Ball",     price: 800,  cat: "ball",   mult: 2.0,  icon: "assets/ui/icon-ultraball.png?v=4", desc: "Alta probabilidad de captura (2×)." },
    { id: "potion",      name: "Poción",         price: 200,  cat: "heal",   heal: 20,   icon: "assets/ui/icon-potion.png",        desc: "Restaura 20 PS." },
    { id: "superpotion", name: "Superpoción",    price: 700,  cat: "heal",   heal: 60,   icon: "assets/ui/icon-superpotion.png",   desc: "Restaura 60 PS." },
    { id: "hyperpotion", name: "Hiperpoción",    price: 1500, cat: "heal",   heal: 120,  icon: "assets/ui/icon-hyperpotion.png",   desc: "Restaura 120 PS." },
    { id: "maxpotion",   name: "Poción Máxima",  price: 2500, cat: "heal",   heal: 9999, icon: "assets/ui/icon-maxpotion.png?v=1", desc: "Restaura todos los PS." },
    { id: "revive",      name: "Revivir",        price: 2000, cat: "revive", heal: 0.5,  icon: "assets/ui/icon-revive.png",        desc: "Revive a un Pokémon debilitado con 50% PS." },
    { id: "maxrevive",   name: "Revivir Máximo", price: 4000, cat: "revive", heal: 1.0,  icon: "assets/ui/icon-maxrevive.png",     desc: "Revive a un Pokémon debilitado con 100% PS." },
    { id: "fullheal",    name: "Cura Total",     price: 600,   cat: "status",               icon: "assets/ui/icon-fullheal.png?v=1",  desc: "Cura cualquier estado alterado (PAR/BRN/PSN/SLP)." },
    { id: "repel",       name: "Repelente",      price: 400,   cat: "field",                icon: "assets/ui/icon-repel.png?v=2",     desc: "Ahuyenta Pokémon salvajes débiles." },
    { id: "expshare",    name: "Repartir Exp.",  price: 10000, cat: "key",    unique: true, icon: "assets/ui/icon-expshare.png?v=1",  desc: "Encendido: 100% EXP a los que luchan y 50% al resto sano del equipo." },
  ];

  const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

  function getItem(id) {
    return ITEM_MAP[id] || null;
  }

  function formatMoney(n) {
    return Number(n || 0).toLocaleString("es-AR") + " ₽";
  }

  global.GameItems = { ITEMS, ITEM_MAP, getItem, formatMoney };
})(window);
