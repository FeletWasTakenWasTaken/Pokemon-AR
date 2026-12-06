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
    const partyMenu = document.getElementById("battlePartyMenu");
    const partyGrid = document.getElementById("battlePartyGrid");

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
    const btnBall = document.getElementById("btnBall");
    const btnPotion = document.getElementById("btnPotion");
    const btnRun = document.getElementById("btnRun");
    const btnBackMoves = document.getElementById("btnBackMoves");
    const btnBackBag = document.getElementById("btnBackBag");
    const btnBackParty = document.getElementById("btnBackParty");

    let active = false;
    let busy = false;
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

      const save = global.GameState.loadSave();
      const balls = save ? save.bag.pokeball : 0;
      const pots = save ? save.bag.potion : 0;
      btnBall.innerHTML = `<img class="px-ico" src="assets/ui/icon-pokeball.png" alt="">Poké Ball (${balls})`;
      btnPotion.innerHTML = `<img class="px-ico" src="assets/ui/icon-potion.png" alt="">Poción (${pots})`;
    }

    function setBusy(v) {
      busy = v;
      panel.querySelectorAll("button").forEach((b) => (b.disabled = v));
    }

    function showMainMenu() {
      movesMenu.hidden = true;
      bagMenu.hidden = true;
      partyMenu.hidden = true;
      mainMenu.hidden = false;
    }

    function showBagMenu() {
      mainMenu.hidden = true;
      movesMenu.hidden = true;
      partyMenu.hidden = true;
      bagMenu.hidden = false;
    }

    function showPartyMenu() {
      const save = global.GameState.loadSave();
      partyGrid.innerHTML = "";
      if (save && save.party) {
        for (const mon of save.party) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "move-btn";
          const isCur = mon === playerMon;
          btn.disabled = isCur || mon.hp <= 0;
          btn.style.setProperty("--mv-col", isCur ? "#ffc93c" : "#22c55e");
          btn.innerHTML = `
            <div class="mv-top"><b>${mon.shiny ? "✨ " : ""}${mon.name}</b><span>Nv.${mon.level}</span></div>
            <div class="mv-sub"><span>PS ${mon.hp}/${mon.maxHp}</span><span>${isCur ? "En combate" : mon.hp <= 0 ? "Debilitado" : "Cambiar"}</span></div>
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
      if (busy || !active || nextMon === playerMon || nextMon.hp <= 0) return;
      setBusy(true);
      showMainMenu();
      playerMon = nextMon;
      if (!playerMon.moves || !playerMon.moves.length || typeof playerMon.moves[0] === "string") {
        playerMon.moves = await global.BattleEngine.getMovesForPokemon(playerMon.slug, playerMon.level, playerMon.moves);
      }
      playerMon.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      if (hooks.onSwitch) await hooks.onSwitch(playerMon);
      renderBars();
      setLog(`¡Adelante, ${playerMon.name}!`);
      await wait(750);
      await runWildTurn();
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
      await wait(800);
      const expRes = global.BattleEngine.awardExp(playerMon, wildMon);
      global.GameState.writeSave(global.GameState.loadSave());
      renderBars();
      setLog(`¡${playerMon.name} ganó ${expRes.gain} pts. de EXP!`);
      await wait(850);
      for (const lv of expRes.leveledUp) {
        setLog(`¡${playerMon.name} subió al nivel ${lv}!`);
        await wait(900);
      }
      await endBattle("win");
    }

    async function handlePlayerFainted() {
      setLog(`¡${playerMon.name} se debilitó!`);
      await wait(850);
      global.GameState.healParty();
      setLog("Corriste al Centro Pokémon para curar a tu equipo.");
      await wait(1000);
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

    async function onThrowBall() {
      if (busy || !active) return;
      const save = global.GameState.loadSave();
      if (!save || save.bag.pokeball <= 0) {
        setLog("¡No te quedan Poké Balls!");
        return;
      }
      setBusy(true);
      showMainMenu();
      save.bag.pokeball--;
      global.GameState.writeSave(save);
      renderBars();

      setLog(`¡Lanzaste una Poké Ball a ${wildMon.name}!`);
      if (hooks.onHit) hooks.onHit("wild");
      await wait(750);

      const res = global.BattleEngine.tryCatch(wildMon, "pokeball");
      for (let i = 1; i <= res.shakes; i++) {
        setLog(`${"● ".repeat(i)}La Poké Ball se movió…`);
        await wait(620);
      }

      if (res.caught) {
        const added = global.GameState.addCaughtPokemon(wildMon);
        setLog(
          `¡Ya está! ¡Atrapaste a ${wildMon.name}! (${
            added.where === "party" ? "Añadido a tu equipo" : "Enviado a la Caja PC"
          })`
        );
        await wait(1200);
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

    async function onUsePotion() {
      if (busy || !active) return;
      const save = global.GameState.loadSave();
      if (!save || save.bag.potion <= 0) {
        setLog("¡No te quedan Pociones!");
        return;
      }
      if (playerMon.hp >= playerMon.maxHp) {
        setLog(`${playerMon.name} ya tiene todos sus PS.`);
        return;
      }
      setBusy(true);
      showMainMenu();
      save.bag.potion--;
      const heal = Math.min(20, playerMon.maxHp - playerMon.hp);
      playerMon.hp += heal;
      global.GameState.writeSave(save);
      renderBars();
      setLog(`Usaste una Poción. ¡${playerMon.name} recuperó ${heal} PS!`);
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
    btnParty.onclick = showPartyMenu;
    btnBall.onclick = onThrowBall;
    btnPotion.onclick = onUsePotion;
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
