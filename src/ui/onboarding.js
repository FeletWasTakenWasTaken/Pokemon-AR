/**
 * Generation & Starter Selection Onboarding + Trainer Bar & Early-Route Wild Radar.
 */
(function (global) {
  "use strict";

  const TYPE_ES = {
    grass: { label: "Planta", bg: "#22c55e" },
    fire: { label: "Fuego", bg: "#f97316" },
    water: { label: "Agua", bg: "#3b82f6" },
  };

  // [canvasW, canvasH, opaqueH, bottomPad, ext] medidos directamente de Sprites/
  // Garantiza tamaño visual idéntico y pies alineados en Gen I–VIII incluso en file:// o con caché
  const STARTER_BOUNDS = {
    bulbasaur: [37, 38, 33, 0, ".gif"],
    charmander: [41, 42, 42, 0, ".gif"],
    squirtle: [39, 43, 39, 0, ".gif"],
    chikorita: [41, 56, 44, 0, ".gif"],
    cyndaquil: [44, 37, 37, 0, ".gif"],
    totodile: [43, 59, 36, 0, ".gif"],
    treecko: [43, 63, 45, 6, ".gif"],
    torchic: [33, 47, 43, 0, ".gif"],
    mudkip: [43, 49, 42, 0, ".gif"],
    turtwig: [31, 42, 42, 0, ".gif"],
    chimchar: [41, 56, 45, 1, ".gif"],
    piplup: [30, 41, 35, 1, ".gif"],
    snivy: [48, 44, 37, 1, ".gif"],
    tepig: [44, 48, 39, 2, ".gif"],
    oshawott: [46, 52, 36, 0, ".gif"],
    chespin: [96, 96, 47, 25, ".png"],
    fennekin: [44, 45, 43, 0, ".gif"],
    froakie: [96, 96, 35, 25, ".gif"],
    rowlet: [63, 35, 35, 0, ".gif"],
    litten: [48, 49, 40, 0, ".gif"],
    popplio: [46, 55, 39, 1, ".gif"],
    grookey: [96, 96, 42, 12, ".gif"],
    scorbunny: [96, 96, 51, 13, ".gif"],
    sobble: [96, 96, 46, 1, ".gif"],
  };

  function applyExactSpriteSize(imgEl, id, targetPx) {
    const b = STARTER_BOUNDS[id];
    if (!b) {
      imgEl.style.height = targetPx + "px";
      imgEl.style.width = "auto";
      return;
    }
    const [w, h, opaqueH, bottomPad] = b;
    const scale = targetPx / opaqueH;
    imgEl.style.width = Math.round(w * scale) + "px";
    imgEl.style.height = Math.round(h * scale) + "px";
    imgEl.style.maxWidth = "none";
    imgEl.style.maxHeight = "none";
    imgEl.style.marginBottom = -Math.round(bottomPad * scale) + "px";
  }

  function loadStarterPreview(imgEl, id, targetPx) {
    const b = STARTER_BOUNDS[id];
    const primaryExt = b ? b[4] : ".gif";
    const fallbacks = [
      "Sprites/" + id + (primaryExt === ".gif" ? ".png" : ".gif"),
      "https://play.pokemonshowdown.com/sprites/gen5ani/" + id + ".gif",
      "https://play.pokemonshowdown.com/sprites/gen5/" + id + ".png",
    ];
    let step = 0;
    applyExactSpriteSize(imgEl, id, targetPx);
    imgEl.onerror = () => {
      if (step < fallbacks.length) {
        imgEl.src = fallbacks[step++];
      } else {
        imgEl.onerror = null;
      }
    };
    imgEl.src = "Sprites/" + id + primaryExt;
  }

  function initGameUI(hooks) {
    const modal = document.getElementById("setupModal");
    const stepGen = document.getElementById("setupStepGen");
    const stepStarter = document.getElementById("setupStepStarter");
    const genGrid = document.getElementById("genGrid");
    const starterGrid = document.getElementById("starterGrid");
    const starterRegionTitle = document.getElementById("starterRegionTitle");
    const starterRoutePreview = document.getElementById("starterRoutePreview");
    const trainerNameInput = document.getElementById("trainerNameInput");
    const startAdvBtn = document.getElementById("startAdvBtn");
    const backToGenBtn = document.getElementById("backToGenBtn");

    const trainerBar = document.getElementById("trainerBar");
    const tbRegion = document.getElementById("tbRegion");
    const tbLead = document.getElementById("tbLead");
    const tbMoney = document.getElementById("tbMoney");
    const tbBalls = document.getElementById("tbBalls");
    const arMoney = document.getElementById("arMoney");
    const arBalls = document.getElementById("arBalls");
    const wildBtn = document.getElementById("wildBtn");
    const mainPartyBtn = document.getElementById("mainPartyBtn");
    const mainBagBtn = document.getElementById("mainBagBtn");
    const mainShopBtn = document.getElementById("mainShopBtn");
    const mainDexBtn = document.getElementById("mainDexBtn");
    const mainSettingsBtn = document.getElementById("mainSettingsBtn");
    const arPartyBtn = document.getElementById("arPartyBtn");
    const arBagBtn = document.getElementById("arBagBtn");
    const arShopBtn = document.getElementById("arShopBtn");
    const arDexBtn = document.getElementById("arDexBtn");
    const arSettingsBtn = document.getElementById("arSettingsBtn");
    const myStarterBtn = document.getElementById("myStarterBtn");
    const newGameBtn = document.getElementById("newGameBtn");
    const arWildBtn = document.getElementById("arWild");

    const menuModal = document.getElementById("menuModal");
    const menuModalTitle = document.getElementById("menuModalTitle");
    const menuModalBadge = document.getElementById("menuModalBadge");
    const menuModalBody = document.getElementById("menuModalBody");
    const closeMenuModalBtn = document.getElementById("closeMenuModalBtn");
    const tbHpFill = document.getElementById("tbHpFill");

    function setModalHeader(title, badgeText = "") {
      menuModalTitle.textContent = title;
      if (menuModalBadge) {
        menuModalBadge.textContent = badgeText;
        menuModalBadge.hidden = !badgeText;
      }
    }

    let pickedRegion = null;
    let pickedStarter = null;

    function openOnboarding() {
      pickedRegion = null;
      pickedStarter = null;
      stepGen.hidden = false;
      stepStarter.hidden = true;
      modal.classList.add("open");
      renderRegionGrid();
    }

    function closeOnboarding() {
      modal.classList.remove("open");
    }

    function renderRegionGrid() {
      genGrid.innerHTML = "";
      for (const reg of global.GameRegions.REGIONS) {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "gen-card";
        card.style.setProperty("--reg-acc", reg.accent);

        const spritesHtml = reg.starters
          .map(
            (s) =>
              `<div class="gen-mini-wrap"><img class="gen-mini" data-id="${s.id}" alt="${s.name}"></div>`
          )
          .join("");

        card.innerHTML = `
          <div class="gen-head"><span class="gen-pill">GEN ${reg.roman}</span><b>${reg.name}</b></div>
          <div class="gen-games">${reg.games}</div>
          <div class="gen-minis">${spritesHtml}</div>
          <div class="gen-route">${reg.routeName}</div>
        `;
        card.querySelectorAll("img.gen-mini").forEach((im) =>
          loadStarterPreview(im, im.dataset.id, 42)
        );
        card.onclick = () => selectRegion(reg);
        genGrid.appendChild(card);
      }
    }

    async function selectRegion(reg) {
      pickedRegion = reg;
      pickedStarter = null;
      startAdvBtn.disabled = true;
      startAdvBtn.textContent = "Elegí un Pokémon inicial";
      starterRegionTitle.innerHTML = `<span class="gen-pill" style="background:${reg.accent}">GEN ${reg.roman}</span> ${reg.name}`;
      const routeNames = reg.earlyRoutes
        .slice(0, 6)
        .map((e) => e.id.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()))
        .join(", ");
      starterRoutePreview.textContent = `Primeros salvajes (${reg.routeName}): ${routeNames}…`;

      stepGen.hidden = true;
      stepStarter.hidden = false;
      starterGrid.innerHTML = "";

      for (const st of reg.starters) {
        const tInfo = TYPE_ES[st.type] || { label: st.type, bg: "#64748b" };
        const card = document.createElement("button");
        card.type = "button";
        card.className = "starter-card";
        card.dataset.id = st.id;
        card.innerHTML = `
          <div class="starter-img-wrap"><img alt="${st.name}"></div>
          <div class="starter-name">${st.name}</div>
          <span class="type-pill" style="background:${tInfo.bg}">${tInfo.label}</span>
          <div class="starter-meta" data-meta="${st.id}">Cargando datos…</div>
        `;
        loadStarterPreview(card.querySelector("img"), st.id, 64);
        card.onclick = () => {
          pickedStarter = st;
          starterGrid.querySelectorAll(".starter-card").forEach((c) => {
            c.classList.toggle("picked", c.dataset.id === st.id);
          });
          startAdvBtn.disabled = false;
          startAdvBtn.textContent = `¡Elegir a ${st.name} y empezar!`;
        };
        starterGrid.appendChild(card);

        // Fetch height/weight asynchronously from PokemonDB
        global.PokemonDB.getPokemon(st.id).then((db) => {
          const el = starterGrid.querySelector(`[data-meta="${st.id}"]`);
          if (el && db) {
            el.textContent = `${db.heightMeters.toFixed(1)} m · ${db.weightKg} kg`;
          }
        });
      }
    }

    backToGenBtn.onclick = () => {
      stepStarter.hidden = true;
      stepGen.hidden = false;
    };

    startAdvBtn.onclick = async () => {
      if (!pickedRegion || !pickedStarter) return;
      startAdvBtn.disabled = true;
      startAdvBtn.textContent = "Preparando partida…";
      const save = await global.GameState.startNewGame(
        pickedRegion.id,
        pickedStarter.id,
        trainerNameInput.value
      );
      closeOnboarding();
      refreshTrainerBar();
      const lead = save.party[0];
      await hooks.showPokemon(lead.id, lead.shiny, {
        banner: `${lead.shiny ? "✨ ¡Tu inicial salió SHINY! " : "¡Bienvenido a " + pickedRegion.name + "! "}Recibiste a ${lead.name} (Nv. ${lead.level}).`,
      });
    };

    function refreshTrainerBar() {
      const save = global.GameState.loadSave();
      if (!save) {
        trainerBar.hidden = true;
        return;
      }
      const reg = global.GameRegions.getRegion(save.regionId);
      const lead = save.party[0];
      trainerBar.hidden = false;
      tbRegion.textContent = reg ? `${reg.name} · Gen ${reg.roman}` : save.regionId;
      tbRegion.style.borderColor = reg ? reg.accent : "var(--line)";
      tbLead.textContent = lead
        ? `${lead.shiny ? "✨ " : ""}${lead.name} Nv.${lead.level} · ${lead.hp}/${lead.maxHp}`
        : "—";
      if (tbHpFill && lead) {
        const r = Math.max(0, Math.min(1, lead.hp / Math.max(1, lead.maxHp)));
        tbHpFill.style.width = (r * 100).toFixed(0) + "%";
        tbHpFill.style.background = r > 0.5 ? "#22c55e" : r > 0.2 ? "#f59e0b" : "#ef4444";
      }
      const moneyTxt = global.GameItems.formatMoney(save.money || 0);
      const ballsHtml = `<img class="px-ico" src="assets/ui/icon-pokeball.png?v=4" alt="">${save.bag.pokeball || 0}`;
      if (tbMoney) tbMoney.textContent = moneyTxt;
      tbBalls.innerHTML = ballsHtml;
      if (arMoney) arMoney.textContent = moneyTxt;
      if (arBalls) arBalls.innerHTML = ballsHtml;
    }

    async function triggerWildEncounter(opts = {}) {
      const wild = await global.GameState.rollWildPokemon();
      if (!wild) {
        openOnboarding();
        return;
      }
      if (hooks.startWildBattle) {
        await hooks.startWildBattle(wild, opts);
        return;
      }
      const shinyTxt = wild.shiny ? "✨ ¡SHINY! " : "";
      await hooks.showPokemon(wild.id, wild.shiny, {
        banner: `${shinyTxt}¡Un ${wild.name} salvaje (Nv. ${wild.level}) apareció en ${wild.routeName}!`,
      });
    }

    function closeMenuModal() {
      menuModal.classList.remove("open");
    }

    function openBagTargetPicker(it) {
      const save = global.GameState.loadSave();
      if (!save) return;
      setModalHeader(`Usar ${it.name}`, "Elegí Pokémon");
      menuModalBody.innerHTML = "";
      const backRow = document.createElement("div");
      backRow.className = "menu-actions";
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.textContent = "← Volver a la Mochila";
      backBtn.onclick = openBagModal;
      backRow.appendChild(backBtn);
      menuModalBody.appendChild(backRow);

      save.party.forEach((mon) => {
        let canUse = false;
        let lbl = "";
        if (it.cat === "revive") {
          canUse = mon.hp <= 0;
          lbl = canUse ? "Revivir" : "Sano";
        } else if (it.cat === "status") {
          canUse = mon.hp > 0 && Boolean(mon.status);
          lbl = canUse ? `Curar ${mon.status}` : "Sin estado";
        } else {
          canUse = mon.hp > 0 && mon.hp < mon.maxHp;
          lbl = canUse ? "Curar" : mon.hp <= 0 ? "Debilitado" : "PS al máximo";
        }
        const ratio = Math.max(0, Math.min(1, mon.hp / Math.max(1, mon.maxHp)));
        const col = ratio > 0.5 ? "#22c55e" : ratio > 0.2 ? "#f59e0b" : "#ef4444";
        const card = document.createElement("div");
        card.className = "menu-item-card";
        card.innerHTML = `
          <img class="item-ico" src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
          <div class="menu-item-info">
            <b>${mon.shiny ? "✨ " : ""}${mon.name} · Nv.${mon.level}${mon.status ? " [" + mon.status + "]" : ""}</b>
            <small>PS ${mon.hp}/${mon.maxHp}</small>
            <div class="party-mini-hp"><div style="width:${(ratio * 100).toFixed(0)}%;background:${col}"></div></div>
          </div>
          <div class="menu-actions"></div>
        `;
        const useBtn = document.createElement("button");
        useBtn.type = "button";
        useBtn.className = canUse ? "on" : "";
        useBtn.disabled = !canUse;
        useBtn.textContent = lbl;
        useBtn.onclick = () => {
          if ((save.bag[it.id] || 0) <= 0) return;
          save.bag[it.id]--;
          if (it.cat === "revive") {
            mon.hp = Math.max(1, Math.floor(mon.maxHp * (it.heal || 0.5)));
            mon.status = null;
          } else if (it.cat === "status") {
            mon.status = null;
            mon.sleepTurns = 0;
          } else {
            mon.hp = Math.min(mon.maxHp, mon.hp + (it.heal || 20));
          }
          if (global.BattleSFX) global.BattleSFX.buff();
          global.GameState.writeSave(save);
          refreshTrainerBar();
          if ((save.bag[it.id] || 0) > 0) openBagTargetPicker(it);
          else openBagModal();
        };
        card.querySelector(".menu-actions").appendChild(useBtn);
        menuModalBody.appendChild(card);
      });
      menuModal.classList.add("open");
    }

    function openBagModal() {
      const save = global.GameState.loadSave();
      if (!save) return;
      setModalHeader("Mochila", global.GameItems.formatMoney(save.money || 0));
      menuModalBody.innerHTML = "";
      let shown = 0;
      for (const it of global.GameItems.ITEMS) {
        const qty = save.bag[it.id] || 0;
        if (qty <= 0) continue;
        shown++;
        const card = document.createElement("div");
        card.className = "menu-item-card";
        card.innerHTML = `
          <img class="item-ico" src="${it.icon}" alt="${it.name}">
          <div class="menu-item-info">
            <b>${it.name}${it.unique ? "" : " ×" + qty}${it.id === "expshare" ? (save.expShareOn ? " · 🟢 Encendido" : " · ⚫ Apagado") : ""}</b>
            <small>${it.desc}</small>
          </div>
          <div class="menu-actions"></div>
        `;
        if (it.id === "expshare") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = save.expShareOn ? "on" : "";
          btn.textContent = save.expShareOn ? "Apagar" : "Encender";
          btn.onclick = () => {
            global.GameState.toggleExpShare();
            openBagModal();
          };
          card.querySelector(".menu-actions").appendChild(btn);
        } else if (it.cat === "heal" || it.cat === "revive" || it.cat === "status") {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "on";
          btn.textContent = "Usar";
          btn.onclick = () => openBagTargetPicker(it);
          card.querySelector(".menu-actions").appendChild(btn);
        }
        menuModalBody.appendChild(card);
      }
      if (!shown) {
        menuModalBody.innerHTML = `<div style="color:var(--mut);font-size:12px;padding:10px">Tu mochila está vacía. ¡Pasá por la Tienda!</div>`;
      }
      menuModal.classList.add("open");
    }

    function openShopModal() {
      const save = global.GameState.loadSave();
      if (!save) return;
      setModalHeader("Tienda Pokémon", global.GameItems.formatMoney(save.money || 0));
      menuModalBody.innerHTML = "";
      for (const it of global.GameItems.ITEMS) {
        const owned = save.bag[it.id] || 0;
        const alreadyOwned = Boolean(it.unique && owned >= 1);
        const canAfford = !alreadyOwned && (save.money || 0) >= it.price;
        const card = document.createElement("div");
        card.className = "menu-item-card";
        card.innerHTML = `
          <img class="item-ico" src="${it.icon}" alt="${it.name}">
          <div class="menu-item-info">
            <div class="item-title-row"><b>${it.name}</b><span class="price-tag">${global.GameItems.formatMoney(it.price)}</span></div>
            <small>${it.desc} ${alreadyOwned ? "· Ya lo tenés" : `· Tienes: ${owned}`}</small>
          </div>
          <div class="menu-actions"></div>
        `;
        const buyBtn = document.createElement("button");
        buyBtn.type = "button";
        buyBtn.className = canAfford ? "on" : "";
        buyBtn.disabled = !canAfford;
        buyBtn.textContent = alreadyOwned ? "Comprado" : "Comprar";
        buyBtn.onclick = () => {
          const res = global.GameState.buyItem(it.id);
          if (res.ok) {
            refreshTrainerBar();
            openShopModal();
          }
        };
        card.querySelector(".menu-actions").appendChild(buyBtn);
        menuModalBody.appendChild(card);
      }
      menuModal.classList.add("open");
    }

    function statusTagHtml(st) {
      if (!st) return "";
      const colors = { PAR: "#eab308", BRN: "#ea580c", PSN: "#9333ea", SLP: "#64748b" };
      const fg = st === "PAR" ? "#111" : "#fff";
      return `<span class="bw-st-tag" style="background:${colors[st] || "#475569"};color:${fg}">${st}</span>`;
    }

    function genderIconHtml(g) {
      if (g === "M") return '<span class="g-m">♂</span>';
      if (g === "F") return '<span class="g-f">♀</span>';
      return "";
    }

    function openPokemonSummaryModal(mon, activeTab = "stats") {
      if (!mon) return;
      setModalHeader(`Datos · ${mon.name}`, `Nv.${mon.level}`);
      menuModalBody.innerHTML = "";

      const wrap = document.createElement("div");
      wrap.className = "bw-summary";

      const top = document.createElement("div");
      top.className = "bw-sum-top";
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "bw-cmd-btn";
      backBtn.textContent = "← Volver al Equipo";
      backBtn.onclick = () => openPartyModal();

      const tabs = document.createElement("div");
      tabs.className = "bw-sum-tabs";
      const tabStats = document.createElement("button");
      tabStats.type = "button";
      tabStats.className = "bw-sum-tab" + (activeTab === "stats" ? " active" : "");
      tabStats.textContent = "📊 Stats";
      tabStats.onclick = () => openPokemonSummaryModal(mon, "stats");

      const tabMoves = document.createElement("button");
      tabMoves.type = "button";
      tabMoves.className = "bw-sum-tab" + (activeTab === "moves" ? " active" : "");
      tabMoves.textContent = "⚔️ Movimientos";
      tabMoves.onclick = () => openPokemonSummaryModal(mon, "moves");

      tabs.appendChild(tabStats);
      tabs.appendChild(tabMoves);
      top.appendChild(backBtn);
      top.appendChild(tabs);
      wrap.appendChild(top);

      const body = document.createElement("div");
      body.className = "bw-sum-body";

      // Columna izquierda: Stats o Movimientos
      const left = document.createElement("div");
      if (activeTab === "stats") {
        const stats = mon.stats || global.GameState.calcStats(mon.baseStats, mon.level, mon.ivs);
        const ivs = Array.isArray(mon.ivs) && mon.ivs.length === 6 ? mon.ivs : [15, 15, 15, 15, 15, 15];
        const statList = [
          { label: "PS",       val: `${mon.hp}/${mon.maxHp}`, num: stats.hp,  iv: ivs[0], col: "#22c55e" },
          { label: "Ataque",   val: stats.atk, num: stats.atk, iv: ivs[1], col: "#f97316" },
          { label: "Defensa",  val: stats.def, num: stats.def, iv: ivs[2], col: "#eab308" },
          { label: "At. Esp.", val: stats.spa, num: stats.spa, iv: ivs[3], col: "#38bdf8" },
          { label: "Def. Esp.",val: stats.spd, num: stats.spd, iv: ivs[4], col: "#a855f7" },
          { label: "Velocidad",val: stats.spe, num: stats.spe, iv: ivs[5], col: "#ec4899" },
        ];
        const maxRef = Math.max(40, ...statList.map((s) => s.num));
        for (const st of statList) {
          const pct = Math.max(8, Math.min(100, Math.round((st.num / maxRef) * 100)));
          const row = document.createElement("div");
          row.className = "bw-stat-row";
          row.style.borderLeftColor = st.col;
          row.innerHTML = `
            <b>${st.label}</b>
            <span style="text-align:right;font-variant-numeric:tabular-nums">${st.val}</span>
            <div class="bw-stat-bar"><div style="width:${pct}%;background:${st.col}"></div></div>
            <span style="color:var(--mut);font-size:9px;text-align:right">IV ${st.iv}</span>
          `;
          left.appendChild(row);
        }
        const curFloor = mon.level ** 3;
        const nextFloor = (mon.level + 1) ** 3;
        const curExp = Math.max(curFloor, mon.exp || curFloor);
        const toNext = Math.max(0, nextFloor - curExp);
        const expPct = Math.max(0, Math.min(100, Math.round(((curExp - curFloor) / Math.max(1, nextFloor - curFloor)) * 100)));
        const expBox = document.createElement("div");
        expBox.className = "bw-sum-meta";
        expBox.style.marginTop = "8px";
        expBox.innerHTML = `
          <div style="display:flex;justify-content:space-between"><span>EXP Total: <b>${curExp}</b></span><span>Sig. Nv: <b>${toNext}</b></span></div>
          <div class="bw-stat-bar"><div style="width:${expPct}%;background:#38bdf8"></div></div>
        `;
        left.appendChild(expBox);
      } else {
        const moves = (mon.moves || []).map((m) =>
          typeof m === "string" && global.BattleEngine ? global.BattleEngine.buildMoveInstance(m) : m
        );
        if (!moves.length) {
          left.innerHTML = `<div style="color:var(--mut);font-size:11px;padding:8px">Sin movimientos cargados.</div>`;
        } else {
          for (const mv of moves) {
            const tm = global.TypeChart ? global.TypeChart.getTypeMeta(mv.type) : { label: mv.type || "Normal", color: "#94a3b8" };
            const catLbl = mv.cat === "physical" ? "Físico" : mv.cat === "special" ? "Especial" : "Estado";
            const hex = document.createElement("div");
            hex.className = "bw-move-hex";
            hex.innerHTML = `
              <div class="bw-move-hex-top">
                <span class="type-pill" style="background:${tm.color};font-size:9px">${tm.label}</span>
                <span>${mv.name || mv}</span>
              </div>
              <div class="bw-move-hex-bot">
                <span>${catLbl} · ${mv.power ? "Pow " + mv.power : "Estado"} · Acc ${mv.acc || 100}%</span>
                <b>PP ${mv.pp ?? 20}/${mv.maxPp ?? 20}</b>
              </div>
            `;
            left.appendChild(hex);
          }
        }
      }

      // Columna derecha: Placa blanca BW + Sprite + Tipos + Medidas
      const right = document.createElement("div");
      right.className = "bw-sum-right";
      const typePills = (mon.types || ["normal"])
        .map((t) => {
          const tm = global.TypeChart ? global.TypeChart.getTypeMeta(t) : { label: t, color: "#64748b" };
          return `<span class="type-pill" style="background:${tm.color}">${tm.label}</span>`;
        })
        .join(" ");

      right.innerHTML = `
        <div class="bw-sum-plate">
          <span><img class="px-ico" src="assets/ui/icon-pokeball.png?v=4" alt="">${mon.shiny ? "✨ " : ""}${mon.name} ${genderIconHtml(mon.gender)}</span>
          <span>Nv.${mon.level}</span>
        </div>
        <div class="bw-sum-stage">
          <img src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">${typePills} ${statusTagHtml(mon.status)}</div>
        </div>
        <div class="bw-sum-meta">
          <div>Altura: <b>${(mon.heightMeters || 0.7).toFixed(1)} m</b> · Peso: <b>${mon.weightKg ?? 15} kg</b></div>
          <div>❤️ Amistad: <b>${typeof mon.friendship === "number" ? mon.friendship : 70}/255</b> ${(typeof mon.friendship === "number" ? mon.friendship : 70) >= 160 ? "✨" : ""}</div>
        </div>
      `;

      body.appendChild(left);
      body.appendChild(right);
      wrap.appendChild(body);
      menuModalBody.appendChild(wrap);
      menuModal.classList.add("open");
    }

    function openPartyModal(selectedIdx = -1) {
      const save = global.GameState.loadSave();
      if (!save) return;
      setModalHeader("Tu Equipo", `${save.party.length}/6`);
      menuModalBody.innerHTML = "";

      const healAllRow = document.createElement("div");
      healAllRow.className = "menu-actions";
      const healBtn = document.createElement("button");
      healBtn.type = "button";
      healBtn.className = "bw-accent-green";
      healBtn.style.width = "100%";
      healBtn.textContent = "Curar equipo (Centro Pokémon)";
      healBtn.onclick = () => {
        global.GameState.healParty();
        refreshTrainerBar();
        openPartyModal(-1);
      };
      healAllRow.appendChild(healBtn);
      menuModalBody.appendChild(healAllRow);

      // Contenedor estilo Pokémon Blanco y Negro (grilla táctica + 6 tarjetas hexagonales cian)
      const bwWrap = document.createElement("div");
      bwWrap.className = "bw-party-wrap";

      const grid = document.createElement("div");
      grid.className = "bw-party-grid";

      save.party.forEach((mon, idx) => {
        const ratio = Math.max(0, Math.min(1, mon.hp / Math.max(1, mon.maxHp)));
        const col = ratio > 0.5 ? "#22c55e" : ratio > 0.2 ? "#f59e0b" : "#ef4444";
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = "bw-slot" + (idx === 0 ? " lead" : "") + (mon.hp <= 0 ? " fainted" : "") + (selectedIdx === idx ? " selected" : "");
        slot.dataset.partyIdx = String(idx);
        slot.innerHTML = `
          <div class="bw-slot-spr">
            <img src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
          </div>
          <div class="bw-slot-body">
            <div class="bw-slot-top">
              <span class="bw-slot-name">${mon.shiny ? "✨ " : ""}${mon.name}${statusTagHtml(mon.status)}</span>
              <span>${genderIconHtml(mon.gender)}</span>
            </div>
            <div class="bw-slot-hp-row">
              <span class="bw-hp-lbl">HP</span>
              <div class="bw-hp-track"><div class="bw-hp-fill" style="width:${(ratio * 100).toFixed(0)}%;background:${col}"></div></div>
            </div>
            <div class="bw-slot-bot">
              <span>Nv.${mon.level}${idx === 0 ? " ★" : ""}</span>
              <span>${mon.hp}/${mon.maxHp}</span>
            </div>
          </div>
        `;

        // Drag & drop (mouse + touch) para reordenar el equipo arrastrando; click normal abre opciones
        let dragMoved = false;
        slot.addEventListener("pointerdown", (ev) => {
          if (ev.button !== 0 && ev.pointerType === "mouse") return;
          if (save.party.length < 2) return;
          const pointerId = ev.pointerId;
          const startX = ev.clientX;
          const startY = ev.clientY;
          let dragging = false;
          let ghost = null;
          let targetIdx = -1;
          dragMoved = false;
          try { slot.setPointerCapture(pointerId); } catch (_) {}

          const clearHighlights = () => {
            grid.querySelectorAll(".bw-slot.drop-target").forEach((el) => el.classList.remove("drop-target"));
          };

          const onMove = (me) => {
            if (me.pointerId !== pointerId) return;
            const dx = me.clientX - startX;
            const dy = me.clientY - startY;
            if (!dragging && Math.hypot(dx, dy) > 8) {
              dragging = true;
              dragMoved = true;
              slot.classList.add("dragging");
              ghost = slot.cloneNode(true);
              ghost.classList.remove("dragging", "selected");
              ghost.classList.add("bw-drag-ghost");
              ghost.style.width = slot.offsetWidth + "px";
              ghost.style.margin = "0";
              document.body.appendChild(ghost);
            }
            if (dragging && ghost) {
              me.preventDefault();
              ghost.style.left = me.clientX + "px";
              ghost.style.top = me.clientY + "px";
              clearHighlights();
              const under = document.elementFromPoint(me.clientX, me.clientY);
              const hitSlot = under && under.closest ? under.closest(".bw-slot") : null;
              if (hitSlot && hitSlot !== slot && hitSlot.dataset.partyIdx !== undefined) {
                targetIdx = Number(hitSlot.dataset.partyIdx);
                hitSlot.classList.add("drop-target");
              } else {
                targetIdx = -1;
              }
            }
          };

          const onUp = (ue) => {
            if (ue && ue.pointerId !== undefined && ue.pointerId !== pointerId) return;
            slot.removeEventListener("pointermove", onMove);
            slot.removeEventListener("pointerup", onUp);
            slot.removeEventListener("pointercancel", onUp);
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            try { slot.releasePointerCapture(pointerId); } catch (_) {}
            slot.classList.remove("dragging");
            clearHighlights();
            if (ghost) ghost.remove();
            if (dragging && targetIdx >= 0 && targetIdx !== idx && targetIdx < save.party.length) {
              const tmp = save.party[idx];
              save.party[idx] = save.party[targetIdx];
              save.party[targetIdx] = tmp;
              global.GameState.writeSave(save);
              refreshTrainerBar();
              if (idx === 0 || targetIdx === 0) {
                const lead = save.party[0];
                if (lead) hooks.showPokemon(lead.id, lead.shiny, { silent: true });
              }
              openPartyModal(-1);
            }
          };

          slot.addEventListener("pointermove", onMove, { passive: false });
          slot.addEventListener("pointerup", onUp);
          slot.addEventListener("pointercancel", onUp);
          window.addEventListener("pointermove", onMove, { passive: false });
          window.addEventListener("pointerup", onUp);
          window.addEventListener("pointercancel", onUp);
        });

        slot.onclick = () => {
          if (dragMoved) { dragMoved = false; return; }
          openPartyModal(selectedIdx === idx ? -1 : idx);
        };
        grid.appendChild(slot);
      });

      bwWrap.appendChild(grid);

      // Barra inferior estilo BW: "Elegí un Pokémon" o acciones del Pokémon clickeado
      const cmdBar = document.createElement("div");
      cmdBar.className = "bw-cmd-bar";
      if (selectedIdx >= 0 && save.party[selectedIdx]) {
        const mon = save.party[selectedIdx];
        const prompt = document.createElement("div");
        prompt.className = "bw-cmd-prompt";
        prompt.textContent = `¿Qué hacer con ${mon.name}?`;
        cmdBar.appendChild(prompt);

        const btns = document.createElement("div");
        btns.className = "bw-cmd-btns";

        const statsBtn = document.createElement("button");
        statsBtn.type = "button";
        statsBtn.className = "bw-cmd-btn primary";
        statsBtn.textContent = "📊 Ver datos";
        statsBtn.onclick = () => openPokemonSummaryModal(mon, "stats");
        btns.appendChild(statsBtn);

        if (selectedIdx > 0) {
          const leadBtn = document.createElement("button");
          leadBtn.type = "button";
          leadBtn.className = "bw-cmd-btn";
          leadBtn.textContent = "⭐ Poner 1°";
          leadBtn.onclick = () => {
            const [picked] = save.party.splice(selectedIdx, 1);
            save.party.unshift(picked);
            global.GameState.writeSave(save);
            refreshTrainerBar();
            openPartyModal(-1);
            hooks.showPokemon(picked.id, picked.shiny, { silent: true });
          };
          btns.appendChild(leadBtn);
        }

        if (save.party.length > 1) {
          const boxBtn = document.createElement("button");
          boxBtn.type = "button";
          boxBtn.className = "bw-cmd-btn";
          boxBtn.textContent = "📦 A la PC";
          boxBtn.onclick = () => {
            const ok = global.GameState.depositToBox(selectedIdx);
            if (ok) {
              refreshTrainerBar();
              openPartyModal(-1);
              const updated = global.GameState.loadSave();
              if (updated && updated.party[0]) {
                hooks.showPokemon(updated.party[0].id, updated.party[0].shiny, { silent: true });
              }
            }
          };
          btns.appendChild(boxBtn);
        }

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "bw-cmd-btn";
        cancelBtn.textContent = "✕";
        cancelBtn.onclick = () => openPartyModal(-1);
        btns.appendChild(cancelBtn);

        cmdBar.appendChild(btns);
      } else {
        cmdBar.innerHTML = `<div class="bw-cmd-prompt">Tocá un Pokémon para ver sus datos o arrastralo para cambiar su orden.</div>`;
      }
      bwWrap.appendChild(cmdBar);
      menuModalBody.appendChild(bwWrap);

      if (save.box && save.box.length) {
        const title = document.createElement("div");
        title.style.cssText = "margin-top:10px;font-size:12px;color:var(--mut)";
        title.textContent = `Caja PC (${save.box.length})`;
        menuModalBody.appendChild(title);
        save.box.forEach((mon, bIdx) => {
          const card = document.createElement("div");
          card.className = "menu-item-card";
          card.innerHTML = `
            <img class="item-ico" src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
            <div class="menu-item-info">
              <b>${mon.shiny ? "✨ " : ""}${mon.name} · Nv.${mon.level}</b>
              <small>En Caja PC</small>
            </div>
            <div class="menu-actions"></div>
          `;
          const acts = card.querySelector(".menu-actions");
          const dataBtn = document.createElement("button");
          dataBtn.type = "button";
          dataBtn.textContent = "Datos";
          dataBtn.onclick = () => openPokemonSummaryModal(mon, "stats");
          acts.appendChild(dataBtn);
          if (save.party.length < 6) {
            const moveBtn = document.createElement("button");
            moveBtn.type = "button";
            moveBtn.className = "on";
            moveBtn.textContent = "Al equipo";
            moveBtn.onclick = () => {
              const [picked] = save.box.splice(bIdx, 1);
              save.party.push(picked);
              global.GameState.writeSave(save);
              refreshTrainerBar();
              openPartyModal(-1);
            };
            acts.appendChild(moveBtn);
          }
          menuModalBody.appendChild(card);
        });
      }

      menuModal.classList.add("open");
    }

    async function openPokedexModal() {
      const save = global.GameState.loadSave();
      if (!save) return;
      const seen = Array.from(new Set([...(save.pokedex.seen || []), ...(save.pokedex.caught || [])]));
      const caughtSet = new Set(save.pokedex.caught || []);
      const shinySet = new Set(save.pokedex.shinies || []);
      setModalHeader("Pokédex", `${caughtSet.size}/${seen.length}`);
      menuModalBody.innerHTML = "";

      const summary = document.createElement("div");
      summary.style.cssText = "font-size:11px;color:var(--mut);padding:2px 4px 6px;display:flex;gap:12px;flex-wrap:wrap";
      summary.innerHTML = `<span>👁️ Vistos: <b style="color:var(--txt)">${seen.length}</b></span><span>⚪ Atrapados: <b style="color:var(--txt)">${caughtSet.size}</b></span><span>✨ Shinies: <b style="color:#facc15">${shinySet.size}</b></span>`;
      menuModalBody.appendChild(summary);

      if (!seen.length) {
        const empty = document.createElement("div");
        empty.style.cssText = "color:var(--mut);font-size:12px;padding:10px";
        empty.textContent = "Todavía no registraste Pokémon. ¡Buscá salvajes!";
        menuModalBody.appendChild(empty);
      } else {
        const grid = document.createElement("div");
        grid.className = "dex-grid";
        for (const slug of seen) {
          const isCaught = caughtSet.has(slug);
          const isShiny = shinySet.has(slug);
          const id = slug.replace(/-/g, "") === "hooh" ? "hooh" : slug;
          const niceName = slug.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase());
          const card = document.createElement("div");
          card.className = "dex-card" + (isCaught ? " caught" : " seen-only");
          card.innerHTML = `
            <div class="dex-badges">
              ${isCaught ? '<img class="px-ico" src="assets/ui/icon-pokeball.png?v=4" alt="Atrapado">' : ""}
              ${isShiny ? '<span title="Shiny">✨</span>' : ""}
            </div>
            <img class="dex-spr" src="Sprites/${isShiny ? "Shiny/" : ""}${id}.gif" alt="${niceName}" onerror="this.onerror=null;this.src='Sprites/${id}.png'">
            <div class="dex-name">${niceName}</div>
            <div class="dex-meta" data-dex="${slug}">…</div>
          `;
          grid.appendChild(card);
          if (global.PokemonDB) {
            global.PokemonDB.getPokemon(slug).then((db) => {
              const el = grid.querySelector(`[data-dex="${slug}"]`);
              if (el && db) {
                el.textContent = `${db.heightMeters.toFixed(1)}m · ${db.weightKg}kg`;
              }
            });
          }
        }
        menuModalBody.appendChild(grid);
      }
      menuModal.classList.add("open");
    }

    function openSettingsModal() {
      const sfxPct = global.BattleSFX ? Math.round(global.BattleSFX.getSfxVolume() * 100) : 80;
      const musPct = global.BattleSFX ? Math.round(global.BattleSFX.getMusicVolume() * 100) : 60;
      const dynOn = hooks.getDynamicShadows ? hooks.getDynamicShadows() : true;
      const occMode = hooks.getArOcclusionMode ? hooks.getArOcclusionMode() : "off";
      const occDesc = occMode === "native"
        ? "Nativa (usa sensor ARCore Depth para ocultar el sprite detrás de objetos reales)"
        : "Desactivada (recomendado si tu celular no tiene sensor Depth)";

      setModalHeader("Configuración", "Sistema");
      menuModalBody.innerHTML = `
        <div class="menu-item-card setting-row">
          <div class="menu-item-info">
            <b>Sombras dinámicas</b>
            <small>${dynOn ? "Silueta proyectada y difuminada según la luz" : "Óvalo clásico (ahorro de GPU)"}</small>
          </div>
          <div class="menu-actions">
            <button type="button" id="toggleDynShdBtn" class="${dynOn ? "bw-accent-cyan" : ""}">${dynOn ? "ON" : "OFF"}</button>
          </div>
        </div>
        <div class="menu-item-card setting-row">
          <div class="menu-item-info">
            <b>Oclusión AR (Depth)</b>
            <small>${occDesc}</small>
          </div>
          <div class="menu-actions seg-group">
            <button type="button" data-occ="native" class="${occMode === "native" ? "bw-accent-cyan" : ""}">Nativa</button>
            <button type="button" data-occ="off" class="${occMode === "off" ? "on" : ""}">Off</button>
          </div>
        </div>
        <div class="menu-item-card" style="flex-direction:column;align-items:stretch;gap:10px">
          <div style="font-size:12px;font-weight:700;color:var(--bw-cyan)">Audio</div>
          <label style="margin:0">
            Volumen SFX <b id="sfxVolLbl">${sfxPct}%</b>
            <input id="sfxVolRange" type="range" min="0" max="100" step="5" value="${sfxPct}">
          </label>
          <label style="margin:0">
            Volumen Música <b id="musVolLbl">${musPct}%</b>
            <input id="musVolRange" type="range" min="0" max="100" step="5" value="${musPct}">
          </label>
          <small style="color:var(--mut);font-size:10px">El volumen de música quedará guardado para futuras pistas.</small>
        </div>
        <div class="menu-item-card setting-row danger-card">
          <div class="menu-item-info">
            <b style="color:#fca5a5">Nueva partida</b>
            <small>Reinicia tu aventura desde cero</small>
          </div>
          <div class="menu-actions">
            <button type="button" id="settingsNewGameBtn" class="bw-accent-danger">Reiniciar</button>
          </div>
        </div>
      `;

      const shdBtn = document.getElementById("toggleDynShdBtn");
      if (shdBtn) {
        shdBtn.onclick = () => {
          if (hooks.setDynamicShadows) hooks.setDynamicShadows(!dynOn);
          openSettingsModal();
        };
      }
      menuModalBody.querySelectorAll("[data-occ]").forEach((btn) => {
        btn.onclick = () => {
          if (hooks.setArOcclusionMode) hooks.setArOcclusionMode(btn.dataset.occ);
          openSettingsModal();
        };
      });
      const sfxRange = document.getElementById("sfxVolRange");
      const sfxLbl = document.getElementById("sfxVolLbl");
      if (sfxRange) {
        sfxRange.oninput = () => {
          const val = Number(sfxRange.value);
          if (sfxLbl) sfxLbl.textContent = val + "%";
          if (global.BattleSFX) global.BattleSFX.setSfxVolume(val / 100);
        };
        sfxRange.onchange = () => {
          if (global.BattleSFX && Number(sfxRange.value) > 0) global.BattleSFX.buff();
        };
      }
      const musRange = document.getElementById("musVolRange");
      const musLbl = document.getElementById("musVolLbl");
      if (musRange) {
        musRange.oninput = () => {
          const val = Number(musRange.value);
          if (musLbl) musLbl.textContent = val + "%";
          if (global.BattleSFX) global.BattleSFX.setMusicVolume(val / 100);
        };
      }
      const ngBtn = document.getElementById("settingsNewGameBtn");
      if (ngBtn) ngBtn.onclick = openNewGameConfirmModal;

      menuModal.classList.add("open");
    }

    if (closeMenuModalBtn) closeMenuModalBtn.onclick = closeMenuModal;
    if (mainBagBtn) mainBagBtn.onclick = openBagModal;
    if (mainShopBtn) mainShopBtn.onclick = openShopModal;
    if (mainPartyBtn) mainPartyBtn.onclick = openPartyModal;
    if (mainDexBtn) mainDexBtn.onclick = openPokedexModal;
    if (mainSettingsBtn) mainSettingsBtn.onclick = openSettingsModal;
    if (arBagBtn) arBagBtn.onclick = openBagModal;
    if (arShopBtn) arShopBtn.onclick = openShopModal;
    if (arPartyBtn) arPartyBtn.onclick = openPartyModal;
    if (arDexBtn) arDexBtn.onclick = openPokedexModal;
    if (arSettingsBtn) arSettingsBtn.onclick = openSettingsModal;

    wildBtn.onclick = () => triggerWildEncounter({ fromAR: false });
    if (arWildBtn) arWildBtn.onclick = () => triggerWildEncounter({ fromAR: true });

    if (myStarterBtn) {
      myStarterBtn.onclick = async () => {
        const save = global.GameState.loadSave();
        if (!save || !save.party.length) return openOnboarding();
        const lead = save.party[0];
        await hooks.showPokemon(lead.id, lead.shiny, {
          banner: `Mostrando a tu compañero ${lead.name} (Nv. ${lead.level}).`,
        });
      };
    }

    function openNewGameConfirmModal() {
      const save = global.GameState.loadSave();
      if (!save) {
        openOnboarding();
        return;
      }
      setModalHeader("Nueva partida", "Atención");
      menuModalBody.innerHTML = `
        <div class="menu-item-card" style="flex-direction:column;align-items:stretch;gap:12px;border-color:rgba(239,68,68,.45)">
          <div style="font-size:12px;line-height:1.5;color:var(--ink)">
            ¿Seguro que querés empezar una <b>nueva partida desde cero</b>?
          </div>
          <div style="font-size:11px;color:var(--mut);line-height:1.4">
            Se borrará tu equipo actual, Caja PC, dinero, objetos y progreso de la Pokédex.
          </div>
          <div class="menu-actions" style="justify-content:flex-end">
            <button type="button" id="cancelNewGameBtn">Cancelar</button>
            <button type="button" id="confirmNewGameBtn" style="background:#dc2626;border-color:#ef4444;color:#fff;font-weight:700">Sí, empezar de cero</button>
          </div>
        </div>
      `;
      const cancelBtn = document.getElementById("cancelNewGameBtn");
      const confirmBtn = document.getElementById("confirmNewGameBtn");
      if (cancelBtn) cancelBtn.onclick = closeMenuModal;
      if (confirmBtn) {
        confirmBtn.onclick = () => {
          closeMenuModal();
          global.GameState.clearSave();
          refreshTrainerBar();
          openOnboarding();
        };
      }
      menuModal.classList.add("open");
    }

    if (newGameBtn) newGameBtn.onclick = openNewGameConfirmModal;

    // Startup check: if no save exists, launch Generation + Starter selection!
    const existing = global.GameState.loadSave();
    if (existing) {
      refreshTrainerBar();
      const lead = existing.party[0];
      hooks.showPokemon(lead.id, lead.shiny, { silent: true });
    } else {
      openOnboarding();
    }

    return { openOnboarding, refreshTrainerBar, triggerWildEncounter };
  }

  global.GameOnboarding = { initGameUI };
})(window);
