/**
 * Gen 5-style Battle HUD & Turn Controller (matches onboarding UI aesthetic).
 * Works seamlessly in both 2D stage and WebXR AR dom-overlay.
 */
(function (global) {
  "use strict";

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function hpColor(ratio) {
    if (ratio > 0.5) return "#22c55e";
    if (ratio > 0.2) return "#f59e0b";
    return "#ef4444";
  }

  function genderHtml(g) {
    if (g === "M") return '<span class="g-m">♂</span>';
    if (g === "F") return '<span class="g-f">♀</span>';
    return "";
  }

  function initBattleUI(hooks) {
    const hud = document.getElementById("battleHud");
    const panel = document.getElementById("battlePanel");
    const logEl = document.getElementById("battleLog");
    const mainMenu = document.getElementById("battleMainMenu");
    const movesMenu = document.getElementById("battleMovesMenu");
    const movesGrid = document.getElementById("battleMovesGrid");
    const bagMenu = document.getElementById("battleBagMenu");
    const bagGrid = document.getElementById("battleBagGrid");
    const partyMenu = document.getElementById("battlePartyMenu");
    const partyGrid = document.getElementById("battlePartyGrid");
    const learnMenu = document.getElementById("battleLearnMenu");
    const learnNewInfo = document.getElementById("battleLearnNew");
    const learnGrid = document.getElementById("battleLearnGrid");
    const btnSkipLearn = document.getElementById("btnSkipLearn");

    const foeName = document.getElementById("foeName");
    const foeLv = document.getElementById("foeLv");
    const foeHpBar = document.getElementById("foeHpBar");
    const foeStatus = document.getElementById("foeStatus");

    const allyName = document.getElementById("allyName");
    const allyLv = document.getElementById("allyLv");
    const allyHpBar = document.getElementById("allyHpBar");
    const allyStatus = document.getElementById("allyStatus");
    const allyHpCur = document.getElementById("allyHpCur");
    const allyHpMax = document.getElementById("allyHpMax");
    const allyExpBar = document.getElementById("allyExpBar");

    const btnFight = document.getElementById("btnFight");
    const btnBag = document.getElementById("btnBag");
    const btnParty = document.getElementById("btnParty");
    const btnRun = document.getElementById("btnRun");
    const btnBackMoves = document.getElementById("btnBackMoves");
    const btnBackBag = document.getElementById("btnBackBag");
    const btnBackParty = document.getElementById("btnBackParty");

    let active = false;
    let busy = false;
    let forcedSwitch = false;
    let playerMon = null;
    let wildMon = null;
    let aiTier = "wild";
    let participants = new Set();

    function setLog(text) {
      logEl.textContent = text;
    }

    function renderStatusBadge(el, st) {
      if (!el) return;
      if (st) {
        el.textContent = st;
        el.className = "status-badge st-" + st.toLowerCase();
        el.hidden = false;
      } else {
        el.textContent = "";
        el.className = "status-badge";
        el.hidden = true;
      }
    }

    function renderBars() {
      if (!playerMon || !wildMon) return;
      foeName.innerHTML = `${wildMon.shiny ? "✨ " : ""}${wildMon.name} ${genderHtml(wildMon.gender)}`;
      foeLv.textContent = String(wildMon.level);
      const fRatio = Math.max(0, Math.min(1, wildMon.hp / Math.max(1, wildMon.maxHp)));
      foeHpBar.style.width = (fRatio * 100).toFixed(1) + "%";
      foeHpBar.style.background = hpColor(fRatio);
      renderStatusBadge(foeStatus, wildMon.status);

      allyName.innerHTML = `${playerMon.shiny ? "✨ " : ""}${playerMon.name} ${genderHtml(playerMon.gender)}`;
      allyLv.textContent = String(playerMon.level);
      const aRatio = Math.max(0, Math.min(1, playerMon.hp / Math.max(1, playerMon.maxHp)));
      allyHpBar.style.width = (aRatio * 100).toFixed(1) + "%";
      allyHpBar.style.background = hpColor(aRatio);
      renderStatusBadge(allyStatus, playerMon.status);
      allyHpCur.textContent = String(playerMon.hp);
      allyHpMax.textContent = String(playerMon.maxHp);

      const curFloor = playerMon.level ** 3;
      const nextFloor = (playerMon.level + 1) ** 3;
      const expRatio = Math.max(0, Math.min(1, ((playerMon.exp || curFloor) - curFloor) / Math.max(1, nextFloor - curFloor)));
      allyExpBar.style.width = (expRatio * 100).toFixed(1) + "%";

      if (hooks.onSubstitute) {
        hooks.onSubstitute("player", Boolean(playerMon.substituteHp > 0));
        hooks.onSubstitute("wild", Boolean(wildMon.substituteHp > 0));
      }
    }

    function setBusy(v) {
      busy = v;
      panel.querySelectorAll("button").forEach((b) => (b.disabled = v));
      if (!v && playerMon && playerMon.lockedMove) {
        btnParty.disabled = true;
        btnBag.disabled = true;
      }
    }

    function showMainMenu() {
      movesMenu.hidden = true;
      bagMenu.hidden = true;
      partyMenu.hidden = true;
      if (learnMenu) learnMenu.hidden = true;
      mainMenu.hidden = false;
    }

    function promptForgetMove(mon, newMove) {
      return new Promise((resolve) => {
        if (!learnMenu || !learnGrid) return resolve(-1);
        const tm = global.TypeChart.getTypeMeta(newMove.type);
        const catLbl = newMove.cat === "physical" ? "Fís" : newMove.cat === "special" ? "Esp" : "Est";
        const pwrLbl = newMove.power ? `Pow ${newMove.power}` : "Estado";
        learnNewInfo.innerHTML = `Nuevo: <b>${newMove.name}</b> <span class="type-pill" style="background:${tm.color}">${tm.label}</span> (${catLbl} · ${pwrLbl})`;
        learnGrid.innerHTML = "";
        mon.moves.forEach((mv, idx) => {
          const mt = global.TypeChart.getTypeMeta(mv.type);
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "move-btn";
          btn.style.setProperty("--mv-col", mt.color);
          btn.innerHTML = `
            <div class="mv-top"><b class="mv-name">Olvidar ${mv.name}</b><span class="mv-pow">${mv.power ? mv.power : "—"}</span></div>
            <div class="mv-sub"><span class="type-pill" style="background:${mt.color}">${mt.label}</span><span class="mv-pp">PP ${mv.pp}/${mv.maxPp}</span></div>
          `;
          btn.addEventListener("beforexrselect", (e) => e.preventDefault());
          btn.onclick = () => {
            learnMenu.hidden = true;
            resolve(idx);
          };
          learnGrid.appendChild(btn);
        });
        btnSkipLearn.disabled = false;
        btnSkipLearn.onclick = () => {
          learnMenu.hidden = true;
          resolve(-1);
        };
        mainMenu.hidden = true;
        movesMenu.hidden = true;
        bagMenu.hidden = true;
        partyMenu.hidden = true;
        learnMenu.hidden = false;
      });
    }

    async function processLearnedMoves(mon, movesToLearn) {
      for (const mv of movesToLearn || []) {
        if (mon.moves.length < 4) {
          mon.moves.push(mv);
          global.GameState.writeSave(global.GameState.loadSave());
          setLog(`¡${mon.name} aprendió ${mv.name}!`);
          await wait(950);
        } else {
          setLog(`¡${mon.name} quiere aprender ${mv.name}! Elegí qué movimiento olvidar.`);
          const idx = await promptForgetMove(mon, mv);
          if (idx >= 0) {
            const old = mon.moves[idx];
            mon.moves[idx] = mv;
            global.GameState.writeSave(global.GameState.loadSave());
            setLog(`¡1, 2 y… listo! ${mon.name} olvidó ${old.name} y aprendió ${mv.name}!`);
            await wait(1100);
          } else {
            setLog(`${mon.name} no aprendió ${mv.name}.`);
            await wait(800);
          }
        }
      }
    }

    function showBagMenu() {
      const save = global.GameState.loadSave();
      bagGrid.innerHTML = "";
      const usable = (global.GameItems ? global.GameItems.ITEMS : []).filter(
        (it) =>
          (it.cat === "ball" || it.cat === "heal" || it.cat === "revive" || it.cat === "status") &&
          save &&
          (save.bag[it.id] || 0) > 0
      );
      if (!usable.length) {
        const empty = document.createElement("div");
        empty.style.cssText = "grid-column:1/-1;text-align:center;font-size:11px;color:var(--mut);padding:8px";
        empty.textContent = "No tenés objetos usables. ¡Comprá en la Tienda!";
        bagGrid.appendChild(empty);
      } else {
        for (const it of usable) {
          const qty = save.bag[it.id] || 0;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = it.cat === "ball" ? "on" : "";
          btn.innerHTML = `<img class="px-ico" src="${it.icon}" alt="">${it.name} (${qty})`;
          btn.addEventListener("beforexrselect", (e) => e.preventDefault());
          btn.onclick = () => (it.cat === "ball" ? onThrowBall(it.id) : showItemTargetMenu(it));
          bagGrid.appendChild(btn);
        }
      }
      mainMenu.hidden = true;
      movesMenu.hidden = true;
      partyMenu.hidden = true;
      bagMenu.hidden = false;
    }

    function buildBattlePartyCard(mon, { accent, tagText, disabled, onClick }) {
      const ratio = Math.max(0, Math.min(1, mon.hp / Math.max(1, mon.maxHp)));
      const col = hpColor(ratio);
      const curFloor = mon.level ** 3;
      const nextFloor = (mon.level + 1) ** 3;
      const expRatio = Math.max(0, Math.min(1, ((mon.exp || curFloor) - curFloor) / Math.max(1, nextFloor - curFloor)));
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bp-card";
      btn.disabled = Boolean(disabled);
      btn.style.setProperty("--mv-col", accent);
      btn.innerHTML = `
        <div class="bp-spr">
          <img src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
        </div>
        <div class="bp-info">
          <div class="bp-head">
            <b class="bp-name">${mon.shiny ? "✨ " : ""}${mon.name} - Nv.${mon.level}${mon.status ? " [" + mon.status + "]" : ""}</b>
            <span class="bp-tag">${tagText}</span>
          </div>
          <div class="bp-bar-row">
            <span class="bp-bar-lbl" style="color:#4ade80">HP</span>
            <div class="bp-bar-track"><div class="bp-bar-fill" style="width:${(ratio * 100).toFixed(1)}%;background:${col}"></div></div>
            <span class="bp-bar-num">${mon.hp}/${mon.maxHp}</span>
          </div>
          <div class="bp-bar-row">
            <span class="bp-bar-lbl" style="color:#38bdf8">EXP</span>
            <div class="bp-bar-track"><div class="bp-bar-fill" style="width:${(expRatio * 100).toFixed(1)}%;background:#38bdf8"></div></div>
            <span class="bp-bar-num">${Math.round(expRatio * 100)}%</span>
          </div>
        </div>
      `;
      btn.addEventListener("beforexrselect", (e) => e.preventDefault());
      btn.onclick = onClick;
      return btn;
    }

    function showItemTargetMenu(item) {
      forcedSwitch = false;
      if (btnBackParty) btnBackParty.style.visibility = "visible";
      const save = global.GameState.loadSave();
      partyGrid.innerHTML = "";
      setLog(`¿En qué Pokémon querés usar ${item.name}?`);
      if (save && save.party) {
        for (const mon of save.party) {
          let canUse = false;
          let hint = "";
          if (item.cat === "revive") {
            canUse = mon.hp <= 0;
            hint = canUse ? "Revivir" : "Sano";
          } else if (item.cat === "status") {
            canUse = mon.hp > 0 && Boolean(mon.status);
            hint = canUse ? `Curar ${mon.status}` : "Sin estado";
          } else {
            canUse = mon.hp > 0 && mon.hp < mon.maxHp;
            hint = canUse ? "Curar" : mon.hp <= 0 ? "Debilitado" : "Lleno";
          }
          partyGrid.appendChild(
            buildBattlePartyCard(mon, {
              accent: canUse ? "#22c55e" : "#64748b",
              tagText: hint,
              disabled: !canUse,
              onClick: () => onUseItemOnTarget(item, mon),
            })
          );
        }
      }
      mainMenu.hidden = true;
      movesMenu.hidden = true;
      bagMenu.hidden = true;
      partyMenu.hidden = false;
    }

    function showPartyMenu(isForced = false) {
      forcedSwitch = Boolean(isForced);
      if (btnBackParty) btnBackParty.style.visibility = forcedSwitch ? "hidden" : "visible";
      const save = global.GameState.loadSave();
      partyGrid.innerHTML = "";
      if (save && save.party) {
        for (const mon of save.party) {
          const isCur = mon.uid === playerMon.uid;
          partyGrid.appendChild(
            buildBattlePartyCard(mon, {
              accent: isCur ? "#ffc93c" : mon.hp <= 0 ? "#ef4444" : "#22c55e",
              tagText: isCur ? "Activo" : mon.hp <= 0 ? "K.O." : "Sacar",
              disabled: isCur || mon.hp <= 0,
              onClick: () => onSwitchPokemon(mon),
            })
          );
        }
      }
      mainMenu.hidden = true;
      movesMenu.hidden = true;
      bagMenu.hidden = true;
      partyMenu.hidden = false;
    }

    async function onSwitchPokemon(nextMon) {
      if (busy || !active || nextMon.uid === playerMon.uid || nextMon.hp <= 0) return;
      const wasForced = forcedSwitch;
      forcedSwitch = false;
      setBusy(true);
      showMainMenu();

      if (!wasForced) {
        setLog(`¡Vuelve, ${playerMon.name}!`);
      }

      playerMon = nextMon;
      participants.add(playerMon.uid);
      if (!playerMon.moves || !playerMon.moves.length || typeof playerMon.moves[0] === "string") {
        playerMon.moves = await global.BattleEngine.getMovesForPokemon(playerMon.slug, playerMon.level, playerMon.moves);
      }
      global.BattleEngine.resetVolatiles(playerMon);

      if (hooks.onSwitch) {
        await hooks.onSwitch(playerMon, {
          forced: wasForced,
          onSendLog: () => setLog(`¡Adelante, ${playerMon.name}!`),
        });
      }
      renderBars();
      setLog(`¡Adelante, ${playerMon.name}!`);
      await wait(650);

      if (!wasForced) {
        await runWildTurn();
      }
      if (active) {
        setLog(`¿Qué debería hacer ${playerMon.name}?`);
        setBusy(false);
      }
    }

    function showMovesMenu() {
      if (!playerMon) return;
      movesGrid.innerHTML = "";
      for (const mv of playerMon.moves) {
        const tm = global.TypeChart.getTypeMeta(mv.type);
        const catLbl = mv.cat === "physical" ? "FÍS" : mv.cat === "special" ? "ESP" : "EST";
        const pwrLbl = mv.power ? `${mv.power} ${catLbl}` : catLbl;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "move-btn";
        btn.style.setProperty("--mv-col", tm.color);
        btn.disabled = mv.pp <= 0;
        btn.innerHTML = `
          <div class="mv-top"><b class="mv-name">${mv.name}</b><span class="mv-pow">${pwrLbl}</span></div>
          <div class="mv-sub"><span class="type-pill" style="background:${tm.color}">${tm.label}</span><span class="mv-pp">PP ${mv.pp}/${mv.maxPp}</span></div>
        `;
        btn.addEventListener("beforexrselect", (e) => e.preventDefault());
        btn.onclick = () => onPlayerMove(mv);
        movesGrid.appendChild(btn);
      }
      mainMenu.hidden = true;
      movesMenu.hidden = false;
    }

    async function playAttackSequence(who, attacker, defender, move) {
      if (global.BattleEngine.canActWithStatus) {
        const chk = global.BattleEngine.canActWithStatus(attacker);
        for (const line of chk.logs) {
          renderBars();
          setLog(line);
          await wait(700);
        }
        if (!chk.canAct) return;
      }

      const res = global.BattleEngine.executeMove(attacker, defender, move);
      if (hooks.onMoveFx) {
        await hooks.onMoveFx({ who, move, hit: res.hit, damage: res.damage, eff: res.eff });
      } else {
        if (hooks.onAttack) hooks.onAttack(who);
        if (res.hit && res.damage > 0 && hooks.onHit) {
          hooks.onHit(who === "player" ? "wild" : "player");
        }
      }
      renderBars();
      for (const line of res.logs) {
        setLog(line);
        await wait(700);
      }
    }

    async function applyEndOfTurnEffects() {
      if (!active || !global.BattleEngine.applyEndOfTurnStatus) return false;
      for (const [who, mon] of [["player", playerMon], ["wild", wildMon]]) {
        if (!active || !mon || mon.hp <= 0) continue;
        const stRes = global.BattleEngine.applyEndOfTurnStatus(mon);
        if (stRes.damage > 0) {
          if (global.BattleSFX) global.BattleSFX.weakHit();
          renderBars();
          for (const line of stRes.logs) {
            setLog(line);
            await wait(700);
          }
          if (mon.hp <= 0) {
            if (who === "wild") await handleWildFainted();
            else await handlePlayerFainted();
            return true;
          }
        }
      }
      return false;
    }

    async function handleWildFainted() {
      setLog(`¡${wildMon.name} salvaje se debilitó!`);
      if (hooks.onFaint) await hooks.onFaint("wild");
      else await wait(800);

      const save = global.GameState.loadSave();
      const reward = global.GameState.wildMoneyReward(wildMon.level);
      global.GameState.addMoney(reward);

      const party = (save && save.party) || [playerMon];
      const expShareActive = Boolean(save && (save.bag.expshare || 0) > 0 && save.expShareOn);
      const aliveParticipants = party.filter((p) => p.hp > 0 && participants.has(p.uid));
      if (!aliveParticipants.length && playerMon.hp > 0) aliveParticipants.push(playerMon);

      // Reparto de EXP:
      // - Con Repartir Exp. encendido: 100% a los que participaron y 50% al resto del equipo sano.
      // - Sin Repartir Exp. (o apagado): 100% dividido entre los participantes sanos (50% si son 2, 33% si son 3, etc.).
      const recipients = [];
      if (expShareActive) {
        for (const mon of party) {
          if (mon.hp <= 0) continue;
          const participated = participants.has(mon.uid);
          recipients.push({ mon, mult: participated ? 1.0 : 0.5, fromShare: !participated });
        }
      } else {
        const shareMult = 1 / Math.max(1, aliveParticipants.length);
        for (const mon of aliveParticipants) {
          recipients.push({ mon, mult: shareMult, fromShare: false });
        }
      }

      // Mostrar primero al Pokémon activo y luego al resto
      recipients.sort((a, b) => (a.mon.uid === playerMon.uid ? -1 : b.mon.uid === playerMon.uid ? 1 : 0));

      const results = recipients.map((r) => ({
        ...r,
        expRes: global.BattleEngine.awardExp(r.mon, wildMon, r.mult),
      }));
      global.GameState.writeSave(save);
      renderBars();

      if (expShareActive && results.length > 1) {
        const main = results[0];
        setLog(`¡${main.mon.name} ganó ${main.expRes.gain} EXP y el resto del equipo recibió EXP gracias a Repartir Exp.! (+${global.GameItems.formatMoney(reward)})`);
        await wait(1150);
      } else if (results.length > 1) {
        const summary = results.map((r) => `${r.mon.name} +${r.expRes.gain}`).join(" · ");
        setLog(`EXP repartida: ${summary} (+${global.GameItems.formatMoney(reward)})`);
        await wait(1150);
      } else if (results.length === 1) {
        setLog(`¡${results[0].mon.name} ganó ${results[0].expRes.gain} EXP y ${global.GameItems.formatMoney(reward)}!`);
        await wait(950);
      } else {
        setLog(`¡Ganaste ${global.GameItems.formatMoney(reward)}!`);
        await wait(850);
      }

      for (const { mon, expRes } of results) {
        for (const lv of expRes.leveledUp) {
          if (global.BattleSFX) global.BattleSFX.levelUp();
          renderBars();
          setLog(`¡${mon.name} subió al nivel ${lv}!`);
          await wait(850);
        }
        if (expRes.newMoves && expRes.newMoves.length) {
          await processLearnedMoves(mon, expRes.newMoves);
        }
        const pendingEvo = global.BattleEngine.getPendingEvolution(mon);
        if (pendingEvo) {
          if (global.BattleSFX) global.BattleSFX.evolve();
          const isActiveMon = mon.uid === playerMon.uid;
          setLog(
            isActiveMon
              ? `¡Anda! ¡${mon.name} está evolucionando! (Tocá la pantalla para omitir)`
              : `¡Anda! ¡${mon.name} está evolucionando!`
          );
          const evoRes = await global.BattleEngine.evolvePokemon(mon, pendingEvo.to);
          if (isActiveMon && hooks.onEvolve) await hooks.onEvolve(mon);
          else await wait(1000);
          renderBars();
          setLog(`¡Enhorabuena! ¡${evoRes.prevName} evolucionó a ${evoRes.nextName}!`);
          await wait(1400);
          const evoMoves = global.BattleEngine.getNewMovesAtLevel(mon.slug, mon.level, mon.moves, { onEvolve: true });
          if (evoMoves.length) await processLearnedMoves(mon, evoMoves);
        }
      }
      await endBattle("win");
    }

    async function handlePlayerFainted() {
      setLog(`¡${playerMon.name} se debilitó!`);
      if (hooks.onFaint) await hooks.onFaint("player");
      else await wait(850);

      const save = global.GameState.loadSave();
      global.GameState.writeSave(save);
      const hasAlive = save && save.party.some((p) => p.hp > 0);
      if (hasAlive) {
        setLog("Elegí tu próximo Pokémon para sacar al combate.");
        setBusy(false);
        showPartyMenu(true);
        return;
      }

      global.GameState.healParty();
      setLog("¡No te quedan Pokémon! Corriste al Centro Pokémon para curar a tu equipo.");
      await wait(1200);
      await endBattle("lose");
    }

    async function runWildTurn() {
      if (!active || wildMon.hp <= 0) return;
      const wMove = wildMon.lockedMove || global.BattleAI.chooseMove({
        attacker: wildMon,
        defender: playerMon,
        moves: wildMon.moves,
        tier: aiTier,
        estimateDamage: (a, d, m) => global.BattleEngine.calcDamage(a, d, m, { deterministic: true }).damage,
      });
      await playAttackSequence("wild", wildMon, playerMon, wMove);
      if (playerMon.hp <= 0) {
        await handlePlayerFainted();
        return;
      }
      await applyEndOfTurnEffects();
    }

    async function onPlayerMove(pMove) {
      if (busy || !active) return;
      setBusy(true);
      showMainMenu();

      const wMove = wildMon.lockedMove || global.BattleAI.chooseMove({
        attacker: wildMon,
        defender: playerMon,
        moves: wildMon.moves,
        tier: aiTier,
        estimateDamage: (a, d, m) => global.BattleEngine.calcDamage(a, d, m, { deterministic: true }).damage,
      });

      const pFirst = global.BattleEngine.playerGoesFirst(playerMon, pMove, wildMon, wMove);

      if (pFirst) {
        await playAttackSequence("player", playerMon, wildMon, pMove);
        if (wildMon.hp <= 0) {
          await handleWildFainted();
          return;
        }
        await playAttackSequence("wild", wildMon, playerMon, wMove);
        if (playerMon.hp <= 0) {
          await handlePlayerFainted();
          return;
        }
      } else {
        await playAttackSequence("wild", wildMon, playerMon, wMove);
        if (playerMon.hp <= 0) {
          await handlePlayerFainted();
          return;
        }
        await playAttackSequence("player", playerMon, wildMon, pMove);
        if (wildMon.hp <= 0) {
          await handleWildFainted();
          return;
        }
      }

      if (await applyEndOfTurnEffects()) return;

      global.GameState.writeSave(global.GameState.loadSave());
      if (playerMon.lockedMove) {
        setLog(`¡${playerMon.name} sigue con ${playerMon.lockedMove.name}! (Turno ${playerMon.rolloutCount + 1}/5 — Tocá LUCHAR)`);
      } else {
        setLog(`¿Qué debería hacer ${playerMon.name}?`);
      }
      setBusy(false);
    }

    async function onThrowBall(ballId = "pokeball") {
      if (busy || !active) return;
      const save = global.GameState.loadSave();
      const item = global.GameItems.getItem(ballId) || { id: "pokeball", name: "Poké Ball" };
      if (!save || (save.bag[item.id] || 0) <= 0) {
        setLog(`¡No te quedan ${item.name}s!`);
        return;
      }
      setBusy(true);
      showMainMenu();
      save.bag[item.id]--;
      global.GameState.writeSave(save);
      renderBars();

      setLog(`¡Lanzaste una ${item.name} a ${wildMon.name}!`);
      const res = global.BattleEngine.tryCatch(wildMon, item.id);

      if (hooks.onWildCapture) {
        await hooks.onWildCapture({
          ballId: item.id,
          shakes: res.shakes,
          caught: res.caught,
          onShake: (i) => setLog(`${"● ".repeat(i)}La ${item.name} se movió…`),
        });
      } else {
        if (hooks.onHit) hooks.onHit("wild");
        await wait(750);
        for (let i = 1; i <= res.shakes; i++) {
          setLog(`${"● ".repeat(i)}La ${item.name} se movió…`);
          await wait(620);
        }
      }

      if (res.caught) {
        const added = global.GameState.addCaughtPokemon(wildMon);
        const reward = global.GameState.wildMoneyReward(wildMon.level);
        global.GameState.addMoney(reward);
        setLog(
          `¡Atrapaste a ${wildMon.name}! (+${global.GameItems.formatMoney(reward)} · ${
            added.where === "party" ? "Al equipo" : "Caja PC"
          })`
        );
        await wait(1250);
        await endBattle("caught");
      } else {
        setLog(`¡Oh no! ¡${wildMon.name} salvaje se escapó!`);
        await wait(750);
        await runWildTurn();
        if (active) {
          setLog(`¿Qué debería hacer ${playerMon.name}?`);
          setBusy(false);
        }
      }
    }

    async function onUseItemOnTarget(item, targetMon) {
      if (busy || !active || !item || !targetMon) return;
      const save = global.GameState.loadSave();
      if (!save || (save.bag[item.id] || 0) <= 0) {
        setLog(`¡No te quedan ${item.name}s!`);
        return;
      }
      setBusy(true);
      showMainMenu();
      save.bag[item.id]--;
      let msg = "";
      if (item.cat === "revive") {
        const restored = Math.max(1, Math.floor(targetMon.maxHp * (item.heal || 0.5)));
        targetMon.hp = restored;
        targetMon.status = null;
        msg = `¡Usaste ${item.name}! ¡${targetMon.name} volvió al combate con ${restored} PS!`;
      } else if (item.cat === "status") {
        targetMon.status = null;
        targetMon.sleepTurns = 0;
        msg = `¡Usaste ${item.name}! ¡${targetMon.name} se curó de su estado!`;
      } else {
        const heal = Math.min(item.heal || 20, targetMon.maxHp - targetMon.hp);
        targetMon.hp += heal;
        msg = `Usaste ${item.name}. ¡${targetMon.name} recuperó ${heal} PS!`;
      }
      if (global.BattleSFX) global.BattleSFX.buff();
      global.GameState.writeSave(save);
      renderBars();
      setLog(msg);
      await wait(800);
      await runWildTurn();
      if (active) {
        setLog(`¿Qué debería hacer ${playerMon.name}?`);
        setBusy(false);
      }
    }

    async function onRun() {
      if (busy || !active) return;
      setBusy(true);
      setLog("¡Escapaste sin problemas!");
      await wait(650);
      await endBattle("run");
    }

    async function startBattle(wild, tier = "wild") {
      const save = global.GameState.loadSave();
      if (!save || !save.party.length) return;
      playerMon = save.party.find((p) => p.hp > 0) || save.party[0];
      if (playerMon.hp <= 0) {
        global.GameState.healParty();
      }
      wildMon = wild;
      aiTier = tier;
      participants = new Set([playerMon.uid]);

      // Asegurar movimientos reales desde pokemondb.net
      await global.BattleEngine.preload();
      if (!playerMon.moves || !playerMon.moves.length || typeof playerMon.moves[0] === "string") {
        playerMon.moves = await global.BattleEngine.getMovesForPokemon(playerMon.slug, playerMon.level, playerMon.moves);
      }
      if (!wildMon.moves || !wildMon.moves.length || typeof wildMon.moves[0] === "string") {
        wildMon.moves = await global.BattleEngine.getMovesForPokemon(wildMon.slug, wildMon.level);
      }
      global.BattleEngine.resetVolatiles(playerMon);
      global.BattleEngine.resetVolatiles(wildMon);

      active = true;
      hud.hidden = false;
      panel.hidden = false;
      showMainMenu();
      renderBars();
      setBusy(false);
      setLog(
        `${wildMon.shiny ? "✨ ¡SHINY! " : ""}¡Un ${wildMon.name} salvaje (Nv. ${wildMon.level}) apareció! ¡Adelante, ${playerMon.name}!`
      );
      if (hooks.onStart) await hooks.onStart(playerMon, wildMon);
    }

    async function endBattle(reason) {
      active = false;
      busy = false;
      hud.hidden = true;
      panel.hidden = true;
      if (hooks.onSubstitute) {
        hooks.onSubstitute("player", false);
        hooks.onSubstitute("wild", false);
      }
      if (hooks.onEnd) await hooks.onEnd(reason, playerMon, wildMon);
    }

    btnFight.onclick = () => {
      if (playerMon && playerMon.lockedMove) onPlayerMove(playerMon.lockedMove);
      else showMovesMenu();
    };
    btnBag.onclick = showBagMenu;
    btnParty.onclick = () => showPartyMenu(false);
    btnRun.onclick = onRun;
    btnBackMoves.onclick = showMainMenu;
    btnBackBag.onclick = showMainMenu;
    btnBackParty.onclick = showMainMenu;

    panel.querySelectorAll("button").forEach((b) =>
      b.addEventListener("beforexrselect", (e) => e.preventDefault())
    );

    return {
      startBattle,
      endBattle,
      isActive: () => active,
      getParticipants: () => ({ playerMon, wildMon }),
    };
  }

  global.BattleUI = { initBattleUI };
})(window);
