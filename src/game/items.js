/**
 * Official Pokémon Item Catalog & Poké Mart prices (₽).
 */
(function (global) {
  "use strict";

  const ITEMS = [
    { id: "pokeball",    name: "Poké Ball",     price: 200,   cat: "ball",   mult: 1.0,  icon: "assets/ui/icon-pokeball.png?v=4",  desc: "Catches wild Pokémon (1×)." },
    { id: "greatball",   name: "Great Ball",    price: 600,   cat: "ball",   mult: 1.5,  icon: "assets/ui/icon-greatball.png?v=4", desc: "Higher catch rate than Poké Ball (1.5×)." },
    { id: "ultraball",   name: "Ultra Ball",    price: 800,   cat: "ball",   mult: 2.0,  icon: "assets/ui/icon-ultraball.png?v=4", desc: "High-performance Ball (2×)." },
    { id: "potion",      name: "Potion",        price: 200,   cat: "heal",   heal: 20,   icon: "assets/ui/icon-potion.png",        desc: "Restores 20 HP." },
    { id: "superpotion", name: "Super Potion",  price: 700,   cat: "heal",   heal: 60,   icon: "assets/ui/icon-superpotion.png",   desc: "Restores 60 HP." },
    { id: "hyperpotion", name: "Hyper Potion",  price: 1500,  cat: "heal",   heal: 120,  icon: "assets/ui/icon-hyperpotion.png",   desc: "Restores 120 HP." },
    { id: "maxpotion",   name: "Max Potion",    price: 2500,  cat: "heal",   heal: 9999, icon: "assets/ui/icon-maxpotion.png?v=1", desc: "Fully restores HP." },
    { id: "revive",      name: "Revive",        price: 2000,  cat: "revive", heal: 0.5,  icon: "assets/ui/icon-revive.png",        desc: "Revives a fainted Pokémon with 50% HP." },
    { id: "maxrevive",   name: "Max Revive",    price: 4000,  cat: "revive", heal: 1.0,  icon: "assets/ui/icon-maxrevive.png",     desc: "Revives a fainted Pokémon with 100% HP." },
    { id: "fullheal",    name: "Full Heal",     price: 600,   cat: "status",               icon: "assets/ui/icon-fullheal.png?v=1",  desc: "Cures all status conditions (PAR/BRN/PSN/SLP)." },
    { id: "repel",       name: "Repel",         price: 400,   cat: "field",                icon: "assets/ui/icon-repel.png?v=2",     desc: "Repels weak wild Pokémon." },
    { id: "expshare",    name: "Exp. Share",    price: 10000, cat: "key",    unique: true, icon: "assets/ui/icon-expshare.png?v=1",  desc: "ON: 100% EXP to participants & 50% to healthy party." },
  ];

  const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

  function getItem(id) {
    return ITEM_MAP[id] || null;
  }

  function formatMoney(n) {
    return "$" + Number(n || 0).toLocaleString("en-US");
  }

  global.GameItems = { ITEMS, ITEM_MAP, getItem, formatMoney };
})(window);
