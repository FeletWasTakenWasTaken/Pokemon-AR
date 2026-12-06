/**
 * Main-series Pokémon AI Engine (Score / Flags System).
 *
 * Tiers:
 *   - "wild":         Wild Pokémon — chooses completely at random among usable moves.
 *   - "basic":        Basic trainers — 100 base points, avoids redundant status/stat moves.
 *   - "intermediate": Intermediate trainers — evaluates type effectiveness chart.
 *   - "advanced":     Gym Leaders / Elite Four / Champions — estimates exact damage,
 *                     prioritizes KOs, evaluates switching & potion usage.
 */
(function (global) {
  "use strict";

  const TIER_FLAGS = {
    wild:         { randomOnly: true },
    basic:        { avoidRedundant: true },
    intermediate: { avoidRedundant: true, checkTypes: true },
    advanced:     { avoidRedundant: true, checkTypes: true, checkKO: true, smartSwitch: true, useItems: true },
  };

  function chooseMove(ctx) {
    const { attacker, defender, moves, tier = "wild", estimateDamage } = ctx;
    const usable = moves.filter((m) => m && m.pp > 0);
    if (!usable.length) {
      return { slug: "struggle", name: "Struggle", type: "normal", cat: "physical", power: 50, acc: 100, pp: 1, maxPp: 1, effect: "Recoil" };
    }

    const flags = TIER_FLAGS[tier] || TIER_FLAGS.wild;

    // Comportamiento de Pokémon salvajes: elección completamente aleatoria
    if (flags.randomOnly) {
      return usable[Math.floor(Math.random() * usable.length)];
    }

    const scored = usable.map((move) => {
      let score = 100; // Puntuación base oficial (Gen III–V+)
      const eff = move.cat !== "status" ? global.TypeChart.getEffectiveness(move.type, defender.types) : 1;

      // Flag: evitar movimientos redundantes o inútiles
      if (flags.avoidRedundant) {
        if (move.cat !== "status" && eff === 0) score -= 100;
        const statMeta = move.statEffect;
        if (statMeta) {
          const targetObj = statMeta.target === "self" ? attacker : defender;
          const stage = (targetObj.stages && targetObj.stages[statMeta.stat]) || 0;
          if ((statMeta.delta > 0 && stage >= 6) || (statMeta.delta < 0 && stage <= -6)) {
            score -= 80;
          }
          if (attacker.hp / attacker.maxHp < 0.35 && move.cat === "status") {
            score -= 20;
          }
        }
        if (move.statusEffect && defender.status) {
          score -= 90;
        }
      }

      // Flag: evaluar tabla de tipos (Entrenadores intermedios+)
      if (flags.checkTypes && move.cat !== "status") {
        if (eff >= 4) score += 40;
        else if (eff >= 2) score += 25;
        else if (eff === 0) score -= 100;
        else if (eff <= 0.25) score -= 40;
        else if (eff <= 0.5) score -= 20;
      }

      // Flag: cálculo de daño exacto y priorización de KO (Líderes / Alto Mando / Campeones)
      if (flags.checkKO && move.cat !== "status" && typeof estimateDamage === "function") {
        const expectedDmg = estimateDamage(attacker, defender, move);
        if (expectedDmg >= defender.hp) {
          score += 80;
        } else {
          score += Math.min(30, Math.round((expectedDmg / Math.max(1, defender.maxHp)) * 35));
        }
      }

      return { move, score };
    });

    const maxScore = Math.max(...scored.map((s) => s.score));
    const best = scored.filter((s) => s.score >= maxScore - 2);
    return best[Math.floor(Math.random() * best.length)].move;
  }

  // Hooks listos para futuros combates contra entrenadores / líderes de gimnasio
  function shouldUsePotion(ctx) {
    const flags = TIER_FLAGS[ctx.tier || "wild"] || {};
    if (!flags.useItems || !ctx.potionsLeft) return false;
    const hpRatio = ctx.attacker.hp / Math.max(1, ctx.attacker.maxHp);
    const lastDmg = ctx.lastDamageTaken || 0;
    const healAmt = ctx.potionHeal || 20;
    return hpRatio > 0 && hpRatio <= 0.35 && lastDmg < healAmt;
  }

  function shouldSwitch(ctx) {
    const flags = TIER_FLAGS[ctx.tier || "wild"] || {};
    if (!flags.smartSwitch || !Array.isArray(ctx.party)) return null;
    const alive = ctx.party.filter((p) => p !== ctx.attacker && p.hp > 0);
    if (!alive.length) return null;
    const bestEff = Math.max(
      ...ctx.moves.map((m) => (m.cat === "status" ? 0.5 : global.TypeChart.getEffectiveness(m.type, ctx.defender.types)))
    );
    if (bestEff > 0.5) return null;
    // Elegir relevo que resista mejor al oponente
    let pick = null, bestResist = Infinity;
    for (const cand of alive) {
      const incoming = Math.max(
        ...(ctx.defender.types || ["normal"]).map((t) => global.TypeChart.getEffectiveness(t, cand.types))
      );
      if (incoming < bestResist) {
        bestResist = incoming;
        pick = cand;
      }
    }
    return pick;
  }

  global.BattleAI = { TIER_FLAGS, chooseMove, shouldUsePotion, shouldSwitch };
})(window);
