/**
 * Main-series Pokémon Battle Engine (Gen 5 mechanics).
 * Uses official moves (data/moves.json) and level-up learnsets (data/learnsets.json)
 * synced from pokemondb.net.
 */
(function (global) {
  "use strict";

  const MOVES_URL = "data/moves.json";
  const LEARNSETS_URL = "data/learnsets.json?v=2";
  const EVOLUTIONS_URL = "data/evolutions.json?v=2";
  const FRIENDSHIP_EVO_THRESHOLD = 160; // Umbral oficial moderno (Gen 8–9)

  let movesDb = null;
  let learnsetsDb = null;
  let evolutionsDb = null;
  let loadPromise = null;

  const PRIORITY_MOVES = new Set([
    "quick-attack", "aqua-jet", "mach-punch", "bullet-punch", "ice-shard",
    "shadow-sneak", "sucker-punch", "accelerock", "vacuum-wave", "water-shuriken",
    "extreme-speed", "fake-out", "feint", "protect", "detect",
  ]);

  const DRAIN_MOVES = new Set([
    "absorb", "mega-drain", "giga-drain", "leech-life", "drain-punch", "draining-kiss", "horn-leech",
  ]);

  const PRIMARY_STATUS_MOVES = {
    "thunder-wave": "PAR", "stun-spore": "PAR", "glare": "PAR",
    "sleep-powder": "SLP", "hypnosis": "SLP", "sing": "SLP", "yawn": "SLP",
    "spore": "SLP", "grass-whistle": "SLP", "lovely-kiss": "SLP",
    "poison-powder": "PSN", "poison-gas": "PSN", "toxic": "PSN",
    "will-o-wisp": "BRN",
  };

  const HIGH_STATUS_CHANCE_30 = new Set([
    "body-slam", "spark", "lick", "discharge", "bounce", "force-palm", "dragon-breath",
    "scald", "lava-plume", "poison-sting", "sludge", "sludge-bomb", "poison-fang", "smog", "gunk-shot",
  ]);

  function inferStatusEffect(slug, cat, effectText) {
    if (PRIMARY_STATUS_MOVES[slug]) {
      return { status: PRIMARY_STATUS_MOVES[slug], chance: 100 };
    }
    if (slug === "nuzzle") return { status: "PAR", chance: 100 };
    const e = String(effectText || "").toLowerCase();
    const ch = cat === "status" ? 100 : (HIGH_STATUS_CHANCE_30.has(slug) ? 30 : 10);
    if (e.includes("paralyze")) return { status: "PAR", chance: ch };
    if (e.includes("burn")) return { status: "BRN", chance: ch };
    if (e.includes("poison")) return { status: "PSN", chance: ch };
    if (e.includes("sleep")) return { status: "SLP", chance: cat === "status" ? 100 : 10 };
    return null;
  }

  function inferStatEffect(slug, effectText) {
    const e = String(effectText || "").toLowerCase();
    if (slug === "growl" || slug === "play-nice" || slug === "charm") return { target: "foe", stat: "atk", delta: -1 };
    if (slug === "leer" || slug === "tail-whip") return { target: "foe", stat: "def", delta: -1 };
    if (slug === "withdraw" || slug === "defense-curl" || slug === "harden") return { target: "self", stat: "def", delta: 1 };
    if (slug === "string-shot" || slug === "scary-face") return { target: "foe", stat: "spe", delta: -1 };
    if (slug === "howl" || slug === "meditate" || slug === "sharpen") return { target: "self", stat: "atk", delta: 1 };
    if (slug === "swords-dance") return { target: "self", stat: "atk", delta: 2 };
    if (slug === "agility" || slug === "rock-polish") return { target: "self", stat: "spe", delta: 2 };
    if (slug === "sand-attack" || slug === "smokescreen") return { target: "foe", stat: "atk", delta: -1 };
    if (e.includes("lowers opponent's attack")) return { target: "foe", stat: "atk", delta: -1 };
    if (e.includes("lowers opponent's defense")) return { target: "foe", stat: "def", delta: -1 };
    if (e.includes("lowers opponent's speed")) return { target: "foe", stat: "spe", delta: -1 };
    if (e.includes("raises user's attack")) return { target: "self", stat: "atk", delta: 1 };
    if (e.includes("raises user's defense")) return { target: "self", stat: "def", delta: 1 };
    if (e.includes("raises user's speed")) return { target: "self", stat: "spe", delta: 1 };
    return null;
  }

  function preload() {
    if (loadPromise) return loadPromise;
    loadPromise = Promise.all([
      fetch(MOVES_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(LEARNSETS_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(EVOLUTIONS_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([mJson, lJson, eJson]) => {
      movesDb = (mJson && mJson.moves) || {};
      learnsetsDb = (lJson && lJson.learnsets) || {};
      evolutionsDb = (eJson && eJson.evolutions) || {};
      return { movesDb, learnsetsDb, evolutionsDb };
    });
    return loadPromise;
  }

  function normalizeMoveSlug(nameOrSlug) {
    return String(nameOrSlug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function buildMoveInstance(nameOrSlug) {
    const slug = normalizeMoveSlug(nameOrSlug);
    const rec = (movesDb && movesDb[slug]) || {
      name: slug.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()),
      type: "normal",
      cat: "physical",
      power: 40,
      acc: 100,
      pp: 35,
      effect: "",
    };
    return {
      slug,
      name: rec.name,
      type: rec.type,
      cat: rec.cat,
      power: rec.power || 0,
      acc: rec.acc || 100,
      pp: rec.pp || 20,
      maxPp: rec.pp || 20,
      priority: PRIORITY_MOVES.has(slug) ? 1 : 0,
      drain: DRAIN_MOVES.has(slug) ? 0.5 : 0,
      statEffect: rec.cat === "status" ? inferStatEffect(slug, rec.effect) : null,
      statusEffect: inferStatusEffect(slug, rec.cat, rec.effect),
      effect: rec.effect || "",
    };
  }

  /**
   * Returns up to 4 level-appropriate moves for a Pokémon from pokemondb.net learnsets.
   */
  async function getMovesForPokemon(slug, level, fallbackNames) {
    await preload();
    const key = String(slug || "").toLowerCase();
    const ls = learnsetsDb && learnsetsDb[key];
    let pickedSlugs = [];
    if (Array.isArray(ls) && ls.length) {
      const learned = ls.filter(([lv]) => lv <= level).map(([, mv]) => mv);
      // Keep latest unique moves (up to 4)
      const dedup = [];
      for (const mv of learned) {
        const i = dedup.indexOf(mv);
        if (i !== -1) dedup.splice(i, 1);
        dedup.push(mv);
      }
      pickedSlugs = dedup.slice(-4);
    }
    if (!pickedSlugs.length && Array.isArray(fallbackNames) && fallbackNames.length) {
      pickedSlugs = fallbackNames.map(normalizeMoveSlug);
    }
    if (!pickedSlugs.length) pickedSlugs = ["tackle", "growl"];
    return pickedSlugs.map(buildMoveInstance);
  }

  function stageMultiplier(stage) {
    const s = Math.max(-6, Math.min(6, stage || 0));
    return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
  }

  function ensureBattleFields(mon) {
    if (!mon.stages) mon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    if (typeof mon.defenseCurl !== "boolean") mon.defenseCurl = false;
    if (typeof mon.rolloutCount !== "number") mon.rolloutCount = 0;
    if (typeof mon.substituteHp !== "number") mon.substituteHp = 0;
    if (mon.lockedMove === undefined) mon.lockedMove = null;
    if (!Array.isArray(mon.moves) || !mon.moves.length || typeof mon.moves[0] === "string") {
      mon.moves = (mon.moves || ["tackle", "growl"]).map(buildMoveInstance);
    }
    return mon;
  }

  function resetVolatiles(mon) {
    if (!mon) return;
    mon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    mon.defenseCurl = false;
    mon.rolloutCount = 0;
    mon.lockedMove = null;
    mon.substituteHp = 0;
  }

  function getEffectivePower(attacker, move) {
    if (!move) return 0;
    if (move.slug === "rollout" || move.slug === "ice-ball") {
      const turnIdx = Math.max(0, Math.min(4, (attacker && attacker.rolloutCount) || 0));
      const base = 30 * Math.pow(2, turnIdx);
      return attacker && attacker.defenseCurl ? base * 2 : base;
    }
    return move.power || 0;
  }

  function calcDamage(attacker, defender, move, opts = {}) {
    const movePower = getEffectivePower(attacker, move);
    if (!move || move.cat === "status" || !movePower) {
      return { damage: 0, eff: 1, crit: false, stab: false };
    }
    const eff = global.TypeChart.getEffectiveness(move.type, defender.types);
    if (eff === 0) return { damage: 0, eff: 0, crit: false, stab: false };

    const deterministic = Boolean(opts.deterministic);
    const crit = !deterministic && Math.random() < 1 / 16;

    const isPhys = move.cat === "physical";
    const atkKey = isPhys ? "atk" : "spa";
    const defKey = isPhys ? "def" : "spd";
    const atkStage = (attacker.stages && attacker.stages[atkKey]) || 0;
    const defStage = (defender.stages && defender.stages[defKey]) || 0;

    let effAtk = attacker.stats[atkKey] * stageMultiplier(crit ? Math.max(0, atkStage) : atkStage);
    if (isPhys && attacker.status === "BRN") effAtk *= 0.5;
    const effDef = Math.max(1, defender.stats[defKey] * stageMultiplier(crit ? Math.min(0, defStage) : defStage));

    const lvFactor = Math.floor((2 * attacker.level) / 5) + 2;
    let base = Math.floor(Math.floor(lvFactor * movePower * (effAtk / effDef)) / 50) + 2;

    const stab = Array.isArray(attacker.types) && attacker.types.includes(move.type);
    if (stab) base = Math.floor(base * 1.5);
    if (crit) base = Math.floor(base * 1.5);
    base = Math.floor(base * eff);
    const rand = deterministic ? 0.925 : 0.85 + Math.random() * 0.15;
    const damage = Math.max(1, Math.floor(base * rand));
    return { damage, eff, crit, stab };
  }

  const STAT_LABELS = { atk: "Ataque", def: "Defensa", spa: "At. Esp.", spd: "Def. Esp.", spe: "Velocidad" };
  const STATUS_NAMES = { PAR: "paralizado", BRN: "quemado", PSN: "envenenado", SLP: "dormido" };

  function applyStatus(target, status) {
    if (!target || target.hp <= 0 || !status) return { applied: false, log: null };
    if (target.status) return { applied: false, log: null };
    const types = Array.isArray(target.types) ? target.types : [];
    if (status === "PAR" && types.includes("electric")) return { applied: false, log: `No afecta a ${target.name}…` };
    if (status === "BRN" && types.includes("fire")) return { applied: false, log: `No afecta a ${target.name}…` };
    if (status === "PSN" && (types.includes("poison") || types.includes("steel"))) {
      return { applied: false, log: `No afecta a ${target.name}…` };
    }
    target.status = status;
    if (status === "SLP") target.sleepTurns = 1 + Math.floor(Math.random() * 3);
    return { applied: true, log: `¡${target.name} quedó ${STATUS_NAMES[status] || status}!` };
  }

  function canActWithStatus(mon) {
    if (!mon || !mon.status) return { canAct: true, logs: [] };
    if (mon.status === "SLP") {
      mon.sleepTurns = (mon.sleepTurns || 1) - 1;
      if (mon.sleepTurns <= 0) {
        mon.status = null;
        return { canAct: true, logs: [`¡${mon.name} se despertó!`] };
      }
      mon.rolloutCount = 0;
      mon.lockedMove = null;
      return { canAct: false, logs: [`¡${mon.name} está dormido como un tronco!`] };
    }
    if (mon.status === "PAR") {
      if (Math.random() < 0.25) {
        mon.rolloutCount = 0;
        mon.lockedMove = null;
        return { canAct: false, logs: [`¡${mon.name} está paralizado y no se puede mover!`] };
      }
    }
    return { canAct: true, logs: [] };
  }

  function applyEndOfTurnStatus(mon) {
    if (!mon || mon.hp <= 0 || !mon.status) return { damage: 0, logs: [] };
    if (mon.status === "BRN" || mon.status === "PSN") {
      const dmg = Math.max(1, Math.floor(mon.maxHp / 8));
      mon.hp = Math.max(0, mon.hp - dmg);
      const msg = mon.status === "BRN"
        ? `¡${mon.name} se resiente de la quemadura!`
        : `¡El veneno resta PS a ${mon.name}!`;
      return { damage: dmg, logs: [msg] };
    }
    return { damage: 0, logs: [] };
  }

  function executeMove(attacker, defender, move) {
    ensureBattleFields(attacker);
    ensureBattleFields(defender);
    const isRollout = move.slug === "rollout" || move.slug === "ice-ball";
    // Rollout solo gasta 1 PP en el primer turno de la racha de 5 turnos
    if (move.pp > 0 && (!isRollout || !attacker.rolloutCount)) move.pp--;

    const logs = [`¡${attacker.name} usó ${move.name}!`];
    const effAcc = isRollout ? 90 : (move.acc || 100);
    if (effAcc < 100 && Math.random() * 100 > effAcc) {
      if (isRollout) {
        attacker.rolloutCount = 0;
        attacker.lockedMove = null;
      }
      logs.push(`¡El ataque de ${attacker.name} falló!`);
      return { hit: false, damage: 0, eff: 1, crit: false, logs };
    }

    // Sustituto: consume 25% de PS máximos y crea un peluche que absorbe daño
    if (move.slug === "substitute") {
      if (attacker.substituteHp > 0) {
        logs.push(`¡${attacker.name} ya tiene un Sustituto!`);
        return { hit: false, damage: 0, eff: 1, crit: false, logs };
      }
      const cost = Math.floor(attacker.maxHp / 4);
      if (cost < 1 || attacker.hp <= cost) {
        logs.push(`¡A ${attacker.name} no le quedan suficientes PS para crear un Sustituto!`);
        return { hit: false, damage: 0, eff: 1, crit: false, logs };
      }
      attacker.hp -= cost;
      attacker.substituteHp = cost;
      logs.push(`¡${attacker.name} creó un Sustituto!`);
      return { hit: true, damage: 0, eff: 1, crit: false, subCreated: true, logs };
    }

    if (move.cat === "status") {
      let didSomething = false;
      if (move.slug === "defense-curl") {
        attacker.defenseCurl = true;
      }
      if (move.statusEffect) {
        if (defender.substituteHp > 0) {
          logs.push(`¡Pero el Sustituto protegió a ${defender.name}!`);
          return { hit: true, damage: 0, eff: 1, crit: false, logs };
        }
        // Thunder Wave no afecta a tipo Tierra
        if (move.slug === "thunder-wave" && Array.isArray(defender.types) && defender.types.includes("ground")) {
          logs.push(`No afecta a ${defender.name}…`);
          return { hit: true, damage: 0, eff: 0, crit: false, logs };
        }
        if (defender.status) {
          logs.push(`¡Pero falló!`);
        } else {
          const st = applyStatus(defender, move.statusEffect.status);
          if (st.log) logs.push(st.log);
        }
        didSomething = true;
      }
      if (move.statEffect) {
        const { target, stat, delta } = move.statEffect;
        if (target === "foe" && defender.substituteHp > 0) {
          logs.push(`¡Pero el Sustituto protegió a ${defender.name}!`);
          return { hit: true, damage: 0, eff: 1, crit: false, logs };
        }
        const tMon = target === "self" ? attacker : defender;
        const prev = tMon.stages[stat] || 0;
        const next = Math.max(-6, Math.min(6, prev + delta));
        tMon.stages[stat] = next;
        if (next === prev) {
          logs.push(`¡${STAT_LABELS[stat]} de ${tMon.name} no puede ${delta > 0 ? "subir" : "bajar"} más!`);
        } else {
          logs.push(`¡${delta > 0 ? "Subió" : "Bajó"} ${STAT_LABELS[stat]} de ${tMon.name}!`);
        }
        didSomething = true;
      }
      if (!didSomething) {
        logs.push(`No tuvo efecto notable por ahora.`);
      }
      return { hit: true, damage: 0, eff: 1, crit: false, logs };
    }

    const res = calcDamage(attacker, defender, move);
    if (res.eff === 0) {
      if (isRollout) {
        attacker.rolloutCount = 0;
        attacker.lockedMove = null;
      }
      logs.push(`No afecta a ${defender.name}…`);
      return { hit: true, damage: 0, eff: 0, crit: false, logs };
    }

    let dealt = 0;
    let hitSub = false;
    if (defender.substituteHp > 0) {
      hitSub = true;
      dealt = Math.min(defender.substituteHp, res.damage);
      defender.substituteHp = Math.max(0, defender.substituteHp - res.damage);
      if (res.crit) logs.push("¡Un golpe crítico!");
      if (res.eff >= 2) logs.push("¡Es súper eficaz!");
      else if (res.eff <= 0.5) logs.push("No es muy eficaz…");
      logs.push(`¡El Sustituto recibió el daño en lugar de ${defender.name}!`);
      if (defender.substituteHp <= 0) {
        defender.substituteHp = 0;
        logs.push(`¡El Sustituto de ${defender.name} se desvaneció!`);
      }
    } else {
      dealt = Math.min(defender.hp, res.damage);
      defender.hp = Math.max(0, defender.hp - dealt);

      if (res.crit) logs.push("¡Un golpe crítico!");
      if (res.eff >= 2) logs.push("¡Es súper eficaz!");
      else if (res.eff <= 0.5) logs.push("No es muy eficaz…");

      if (move.drain > 0 && dealt > 0 && attacker.hp < attacker.maxHp) {
        const heal = Math.max(1, Math.floor(dealt * move.drain));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        logs.push(`¡${attacker.name} absorbió ${heal} PS!`);
      }

      // Efecto secundario de estado alterado (10% o 30%)
      if (defender.hp > 0 && move.statusEffect && Math.random() * 100 < move.statusEffect.chance) {
        const st = applyStatus(defender, move.statusEffect.status);
        if (st.applied && st.log) logs.push(st.log);
      }
    }

    // Racha de Rollout (5 turnos consecutivos: 30 → 60 → 120 → 240 → 480; ×2 con Defense Curl)
    if (isRollout) {
      attacker.rolloutCount = (attacker.rolloutCount || 0) + 1;
      if (attacker.rolloutCount >= 5) {
        attacker.rolloutCount = 0;
        attacker.lockedMove = null;
      } else {
        attacker.lockedMove = move;
      }
    }

    return { hit: true, damage: dealt, eff: res.eff, crit: res.crit, hitSub, logs };
  }

  function effectiveSpeed(mon) {
    const stage = (mon.stages && mon.stages.spe) || 0;
    let spe = mon.stats.spe * stageMultiplier(stage);
    if (mon.status === "PAR") spe *= 0.5;
    return spe;
  }

  function playerGoesFirst(player, playerMove, wild, wildMove) {
    const pPrio = (playerMove && playerMove.priority) || 0;
    const wPrio = (wildMove && wildMove.priority) || 0;
    if (pPrio !== wPrio) return pPrio > wPrio;
    const pSpe = effectiveSpeed(player);
    const wSpe = effectiveSpeed(wild);
    if (pSpe !== wSpe) return pSpe > wSpe;
    return Math.random() < 0.5;
  }

  function tryCatch(wild, ballKey) {
    const ballMult = ballKey === "ultraball" ? 2.0 : ballKey === "greatball" ? 1.5 : 1.0;
    const statusMult = wild.status === "SLP" ? 2.0 : (wild.status === "PAR" || wild.status === "BRN" || wild.status === "PSN") ? 1.5 : 1.0;
    const speciesRate = Math.max(3, Math.min(255, Number(wild.catchRate) || 190));
    const maxHp = Math.max(1, wild.maxHp || 1);
    const hp = Math.max(1, wild.hp || 1);
    // Fórmula oficial de los juegos principales (Gen 5): a = ((3*maxHP - 2*HP) / (3*maxHP)) * catchRate * ballMult * statusMult
    const a = ((3 * maxHp - 2 * hp) / (3 * maxHp)) * speciesRate * ballMult * statusMult;
    if (a >= 255) {
      return { caught: true, shakes: 3, catchProb: 1 };
    }
    const shakeProb = Math.min(0.999, Math.pow(a / 255, 0.25));
    const catchProb = Math.pow(shakeProb, 4);
    let shakes = 0;
    for (let i = 0; i < 4; i++) {
      if (Math.random() < shakeProb) shakes++;
      else break;
    }
    const caught = shakes >= 4;
    return { caught, shakes: caught ? 3 : Math.min(3, Math.max(1, shakes)), catchProb };
  }

  function getNewMovesAtLevel(slug, level, existingMoves, opts = {}) {
    const key = String(slug || "").toLowerCase();
    const ls = learnsetsDb && learnsetsDb[key];
    if (!Array.isArray(ls)) return [];
    const onEvolve = Boolean(opts && opts.onEvolve);
    const known = new Set(
      (existingMoves || []).map((m) => (typeof m === "string" ? normalizeMoveSlug(m) : m.slug))
    );
    const result = [];
    for (const [lv, mvSlug] of ls) {
      const match = onEvolve ? (lv === 0 || lv === level) : (lv > 0 && lv === level);
      if (match && !known.has(mvSlug)) {
        known.add(mvSlug);
        result.push(buildMoveInstance(mvSlug));
      }
    }
    return result;
  }

  function isDaytime(date = new Date()) {
    const h = date.getHours();
    return h >= 6 && h < 20;
  }

  function getPendingEvolution(mon, now = new Date()) {
    if (!mon || !evolutionsDb) return null;
    const list = evolutionsDb[String(mon.slug || mon.id || "").toLowerCase()];
    if (!Array.isArray(list) || !list.length) return null;
    const day = isDaytime(now);
    const fr = typeof mon.friendship === "number" ? mon.friendship : 70;
    const hasFairyMove = (mon.moves || []).some((m) => {
      if (!m) return false;
      const t = typeof m === "string" ? (movesDb && movesDb[normalizeMoveSlug(m)] && movesDb[normalizeMoveSlug(m)].type) : m.type;
      return String(t || "").toLowerCase() === "fairy";
    });

    for (const e of list) {
      const txt = String(e.text || "").toLowerCase();
      const needsFriendship = /friendship|affection/.test(txt);
      const needsDay = /daytime/.test(txt);
      const needsNight = /nighttime/.test(txt);
      const needsFairy = /fairy-type move/.test(txt);

      if (needsFriendship) {
        if (fr < FRIENDSHIP_EVO_THRESHOLD) continue;
      } else {
        if (mon.level < (e.level || 100)) continue;
      }
      if (needsDay && !day) continue;
      if (needsNight && day) continue;
      if (needsFairy && !hasFairyMove) continue;
      return e;
    }
    return null;
  }

  async function evolvePokemon(mon, targetSlug) {
    const db = await global.PokemonDB.getPokemon(targetSlug);
    const prevName = mon.name;
    const prevMax = mon.maxHp;
    mon.slug = db.slug;
    mon.id = db.slug.replace(/-/g, "") === "hooh" ? "hooh" : db.slug;
    mon.name = db.name;
    mon.types = db.types || mon.types;
    mon.baseStats = db.baseStats || mon.baseStats;
    mon.heightMeters = db.heightMeters || mon.heightMeters;
    mon.weightKg = db.weightKg || mon.weightKg;
    const newStats = global.GameState.calcStats(mon.baseStats, mon.level, mon.ivs);
    mon.stats = newStats;
    mon.maxHp = newStats.hp;
    mon.hp = Math.min(mon.maxHp, mon.hp + Math.max(0, newStats.hp - prevMax));
    const save = global.GameState.loadSave();
    if (save) {
      if (!save.pokedex.seen.includes(mon.slug)) save.pokedex.seen.push(mon.slug);
      if (!save.pokedex.caught.includes(mon.slug)) save.pokedex.caught.push(mon.slug);
      global.GameState.writeSave(save);
    }
    return { prevName, nextName: mon.name, mon };
  }

  function awardExp(playerMon, wildMon, multiplier = 1) {
    const baseGain = Math.max(12, Math.floor((64 * wildMon.level) / 5));
    const gain = Math.max(1, Math.floor(baseGain * (Number.isFinite(multiplier) ? multiplier : 1)));
    playerMon.exp = (playerMon.exp || playerMon.level ** 3) + gain;
    const leveledUp = [];
    const newMoves = [];
    while (playerMon.exp >= (playerMon.level + 1) ** 3 && playerMon.level < 100) {
      playerMon.level++;
      playerMon.nextExp = (playerMon.level + 1) ** 3;
      const prevMax = playerMon.maxHp;
      const newStats = global.GameState.calcStats(playerMon.baseStats, playerMon.level, playerMon.ivs);
      playerMon.stats = newStats;
      playerMon.maxHp = newStats.hp;
      playerMon.hp = Math.min(playerMon.maxHp, playerMon.hp + Math.max(1, newStats.hp - prevMax));
      playerMon.friendship = Math.min(255, (typeof playerMon.friendship === "number" ? playerMon.friendship : 70) + 3);
      leveledUp.push(playerMon.level);
      const learned = getNewMovesAtLevel(playerMon.slug, playerMon.level, [
        ...(playerMon.moves || []),
        ...newMoves,
      ]);
      newMoves.push(...learned);
    }
    return { gain, leveledUp, newMoves };
  }

  preload();

  global.BattleEngine = {
    preload,
    buildMoveInstance,
    getMovesForPokemon,
    getNewMovesAtLevel,
    getPendingEvolution,
    evolvePokemon,
    isDaytime,
    FRIENDSHIP_EVO_THRESHOLD,
    ensureBattleFields,
    resetVolatiles,
    getEffectivePower,
    applyStatus,
    canActWithStatus,
    applyEndOfTurnStatus,
    calcDamage,
    executeMove,
    playerGoesFirst,
    tryCatch,
    awardExp,
  };
})(window);
