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

    const allyName = document.getElementById("allyName");
    const allyLv = document.getElementById("allyLv");
    const allyHpBar = document.getElementById("allyHpBar");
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

    function setLog(text) {
      logEl.textContent = text;
    }

    function renderBars() {
      if (!playerMon || !wildMon) return;
      foeName.innerHTML = `${wildMon.shiny ? "✨ " : ""}${wildMon.name} ${genderHtml(wildMon.gender)}`;
      foeLv.textContent = String(wildMon.level);
      const fRatio = Math.max(0, Math.min(1, wildMon.hp / Math.max(1, wildMon.maxHp)));
      foeHpBar.style.width = (fRatio * 100).toFixed(1) + "%";
      foeHpBar.style.background = hpColor(fRatio);

      allyName.innerHTML = `${playerMon.shiny ? "✨ " : ""}${playerMon.name} ${genderHtml(playerMon.gender)}`;
      allyLv.textContent = String(playerMon.level);
      const aRatio = Math.max(0, Math.min(1, playerMon.hp / Math.max(1, playerMon.maxHp)));
      allyHpBar.style.width = (aRatio * 100).toFixed(1) + "%";
      allyHpBar.style.background = hpColor(aRatio);
      allyHpCur.textContent = String(playerMon.hp);
      allyHpMax.textContent = String(playerMon.maxHp);

      const curFloor = playerMon.level ** 3;
      const nextFloor = (playerMon.level + 1) ** 3;
      const expRatio = Math.max(0, Math.min(1, ((playerMon.exp || curFloor) - curFloor) / Math.max(1, nextFloor - curFloor)));
      allyExpBar.style.width = (expRatio * 100).toFixed(1) + "%";
    }

    function setBusy(v) {
      busy = v;
      panel.querySelectorAll("button").forEach((b) => (b.disabled = v));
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
            <div class="mv-top"><b>Olvidar ${mv.name}</b><span class="type-pill" style="background:${mt.color}">${mt.label}</span></div>
            <div class="mv-sub"><span>${mv.power ? "Pow " + mv.power : "Estado"}</span><span>PP ${mv.pp}/${mv.maxPp}</span></div>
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
        (it) => (it.cat === "ball" || it.cat === "heal") && save && (save.bag[it.id] || 0) > 0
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
          btn.onclick = () => (it.cat === "ball" ? onThrowBall(it.id) : onUsePotion(it.id));
          bagGrid.appendChild(btn);
        }
      }
      mainMenu.hidden = true;
      movesMenu.hidden = true;
      partyMenu.hidden = true;
      bagMenu.hidden = false;
    }

    function showPartyMenu(isForced = false) {
      forcedSwitch = Boolean(isForced);
      if (btnBackParty) btnBackParty.style.visibility = forcedSwitch ? "hidden" : "visible";
      const save = global.GameState.loadSave();
      partyGrid.innerHTML = "";
      if (save && save.party) {
        for (const mon of save.party) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "move-btn";
          const isCur = mon.uid === playerMon.uid;
          btn.disabled = isCur || mon.hp <= 0;
          btn.style.setProperty("--mv-col", isCur ? "#ffc93c" : mon.hp <= 0 ? "#ef4444" : "#22c55e");
          btn.innerHTML = `
            <div class="mv-top"><b>${mon.shiny ? "✨ " : ""}${mon.name}</b><span>Nv.${mon.level}</span></div>
            <div class="mv-sub"><span>PS ${mon.hp}/${mon.maxHp}</span><span>${isCur ? "En combate" : mon.hp <= 0 ? "Debilitado" : "Sacar"}</span></div>
          `;
          btn.addEventListener("beforexrselect", (e) => e.preventDefault());
          btn.onclick = () => onSwitchPokemon(mon);
          partyGrid.appendChild(btn);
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
      if (!playerMon.moves || !playerMon.moves.length || typeof playerMon.moves[0] === "string") {
        playerMon.moves = await global.BattleEngine.getMovesForPokemon(playerMon.slug, playerMon.level, playerMon.moves);
      }
      playerMon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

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
        const catLbl = mv.cat === "physical" ? "Fís" : mv.cat === "special" ? "Esp" : "Est";
        const pwrLbl = mv.power ? `Pow ${mv.power}` : "Estado";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "move-btn";
        btn.style.setProperty("--mv-col", tm.color);
        btn.disabled = mv.pp <= 0;
        btn.innerHTML = `
          <div class="mv-top"><b>${mv.name}</b><span class="type-pill" style="background:${tm.color}">${tm.label}</span></div>
          <div class="mv-sub"><span>${catLbl} · ${pwrLbl}</span><span>PP ${mv.pp}/${mv.maxPp}</span></div>
        `;
        btn.addEventListener("beforexrselect", (e) => e.preventDefault());
        btn.onclick = () => onPlayerMove(mv);
        movesGrid.appendChild(btn);
      }
      mainMenu.hidden = true;
      movesMenu.hidden = false;
    }

    async function playAttackSequence(who, attacker, defender, move) {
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

    async function handleWildFainted() {
      setLog(`¡${wildMon.name} salvaje se debilitó!`);
      if (hooks.onFaint) await hooks.onFaint("wild");
      else await wait(800);
      const expRes = global.BattleEngine.awardExp(playerMon, wildMon);
      const reward = global.GameState.wildMoneyReward(wildMon.level);
      global.GameState.addMoney(reward);
      global.GameState.writeSave(global.GameState.loadSave());
      renderBars();
      setLog(`¡${playerMon.name} ganó ${expRes.gain} EXP y ${global.GameItems.formatMoney(reward)}!`);
      await wait(950);
      for (const lv of expRes.leveledUp) {
        setLog(`¡${playerMon.name} subió al nivel ${lv}!`);
        await wait(850);
      }
      if (expRes.newMoves && expRes.newMoves.length) {
        await processLearnedMoves(playerMon, expRes.newMoves);
      }
      const pendingEvo = global.BattleEngine.getPendingEvolution(playerMon);
      if (pendingEvo) {
        setLog(`¡Anda! ¡${playerMon.name} está evolucionando!`);
        const evoRes = await global.BattleEngine.evolvePokemon(playerMon, pendingEvo.to);
        if (hooks.onEvolve) await hooks.onEvolve(playerMon);
        renderBars();
        setLog(`¡Enhorabuena! ¡${evoRes.prevName} evolucionó a ${evoRes.nextName}!`);
        await wait(1400);
        const evoMoves = global.BattleEngine.getNewMovesAtLevel(playerMon.slug, playerMon.level, playerMon.moves);
        if (evoMoves.length) await processLearnedMoves(playerMon, evoMoves);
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
      const wMove = global.BattleAI.chooseMove({
        attacker: wildMon,
        defender: playerMon,
        moves: wildMon.moves,
        tier: aiTier,
        estimateDamage: (a, d, m) => global.BattleEngine.calcDamage(a, d, m, { deterministic: true }).damage,
      });
      await playAttackSequence("wild", wildMon, playerMon, wMove);
      if (playerMon.hp <= 0) {
        await handlePlayerFainted();
      }
    }

    async function onPlayerMove(pMove) {
      if (busy || !active) return;
      setBusy(true);
      showMainMenu();

      const wMove = global.BattleAI.chooseMove({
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

      global.GameState.writeSave(global.GameState.loadSave());
      setLog(`¿Qué debería hacer ${playerMon.name}?`);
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
      if (hooks.onHit) hooks.onHit("wild");
      await wait(750);

      const res = global.BattleEngine.tryCatch(wildMon, item.id);
      for (let i = 1; i <= res.shakes; i++) {
        setLog(`${"● ".repeat(i)}La ${item.name} se movió…`);
        await wait(620);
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

    async function onUsePotion(itemId = "potion") {
      if (busy || !active) return;
      const save = global.GameState.loadSave();
      const item = global.GameItems.getItem(itemId) || { id: "potion", name: "Poción", heal: 20 };
      if (!save || (save.bag[item.id] || 0) <= 0) {
        setLog(`¡No te quedan ${item.name}s!`);
        return;
      }
      if (playerMon.hp >= playerMon.maxHp) {
        setLog(`${playerMon.name} ya tiene todos sus PS.`);
        return;
      }
      setBusy(true);
      showMainMenu();
      save.bag[item.id]--;
      const heal = Math.min(item.heal || 20, playerMon.maxHp - playerMon.hp);
      playerMon.hp += heal;
      global.GameState.writeSave(save);
      renderBars();
      setLog(`Usaste ${item.name}. ¡${playerMon.name} recuperó ${heal} PS!`);
      await wait(750);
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

      // Asegurar movimientos reales desde pokemondb.net
      await global.BattleEngine.preload();
      if (!playerMon.moves || !playerMon.moves.length || typeof playerMon.moves[0] === "string") {
        playerMon.moves = await global.BattleEngine.getMovesForPokemon(playerMon.slug, playerMon.level, playerMon.moves);
      }
      if (!wildMon.moves || !wildMon.moves.length || typeof wildMon.moves[0] === "string") {
        wildMon.moves = await global.BattleEngine.getMovesForPokemon(wildMon.slug, wildMon.level);
      }
      playerMon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      wildMon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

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
      if (hooks.onEnd) await hooks.onEnd(reason, playerMon, wildMon);
    }

    btnFight.onclick = showMovesMenu;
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
