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
    const mainMuteBtn = document.getElementById("mainMuteBtn");
    const arPartyBtn = document.getElementById("arPartyBtn");
    const arBagBtn = document.getElementById("arBagBtn");
    const arShopBtn = document.getElementById("arShopBtn");
    const arDexBtn = document.getElementById("arDexBtn");
    const arMuteBtn = document.getElementById("arMuteBtn");
    const myStarterBtn = document.getElementById("myStarterBtn");
    const newGameBtn = document.getElementById("newGameBtn");
    const arWildBtn = document.getElementById("arWild");

    const menuModal = document.getElementById("menuModal");
    const menuModalTitle = document.getElementById("menuModalTitle");
    const menuModalBody = document.getElementById("menuModalBody");
    const closeMenuModalBtn = document.getElementById("closeMenuModalBtn");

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
        ? `${lead.shiny ? "✨ " : ""}${lead.name} Nv.${lead.level} (${lead.hp}/${lead.maxHp} HP)`
        : "—";
      const moneyTxt = global.GameItems.formatMoney(save.money || 0);
      const ballsHtml = `<img class="px-ico" src="assets/ui/icon-pokeball.png?v=4" alt="">${save.bag.pokeball || 0}`;
      if (tbMoney) tbMoney.textContent = moneyTxt;
      tbBalls.innerHTML = ballsHtml;
      if (arMoney) arMoney.textContent = moneyTxt;
      if (arBalls) arBalls.innerHTML = ballsHtml;
    }

    async function triggerWildEncounter() {
      const wild = await global.GameState.rollWildPokemon();
      if (!wild) {
        openOnboarding();
        return;
      }
      if (hooks.startWildBattle) {
        await hooks.startWildBattle(wild);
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
      menuModalTitle.textContent = `Usar ${it.name} · Elegí Pokémon`;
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
      menuModalTitle.textContent = `Mochila · ${global.GameItems.formatMoney(save.money || 0)}`;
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
      menuModalTitle.textContent = `Tienda Pokémon · ${global.GameItems.formatMoney(save.money || 0)}`;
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
            <b>${it.name} · ${global.GameItems.formatMoney(it.price)}</b>
            <small>${it.desc} ${alreadyOwned ? "(Ya lo tenés)" : `(Tienes: ${owned})`}</small>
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

    function openPartyModal() {
      const save = global.GameState.loadSave();
      if (!save) return;
      menuModalTitle.textContent = `Tu Equipo (${save.party.length}/6)`;
      menuModalBody.innerHTML = "";

      const healAllRow = document.createElement("div");
      healAllRow.className = "menu-actions";
      const healBtn = document.createElement("button");
      healBtn.type = "button";
      healBtn.className = "on";
      healBtn.textContent = "🏥 Curar equipo (Centro Pokémon)";
      healBtn.onclick = () => {
        global.GameState.healParty();
        refreshTrainerBar();
        openPartyModal();
      };
      healAllRow.appendChild(healBtn);
      menuModalBody.appendChild(healAllRow);

      save.party.forEach((mon, idx) => {
        const ratio = Math.max(0, Math.min(1, mon.hp / Math.max(1, mon.maxHp)));
        const col = ratio > 0.5 ? "#22c55e" : ratio > 0.2 ? "#f59e0b" : "#ef4444";
        const moveNames = (mon.moves || []).map((m) => (typeof m === "string" ? m : m.name)).join(", ");
        const card = document.createElement("div");
        card.className = "menu-item-card";
        card.innerHTML = `
          <img class="item-ico" src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
          <div class="menu-item-info">
            <b>${mon.shiny ? "✨ " : ""}${mon.name} · Nv.${mon.level}${idx === 0 ? " (Líder)" : ""}${mon.status ? " [" + mon.status + "]" : ""}</b>
            <small>PS ${mon.hp}/${mon.maxHp} · ${moveNames || "Tackle"}</small>
            <div class="party-mini-hp"><div style="width:${(ratio * 100).toFixed(0)}%;background:${col}"></div></div>
          </div>
          <div class="menu-actions"></div>
        `;
        const acts = card.querySelector(".menu-actions");
        if (idx > 0) {
          const leadBtn = document.createElement("button");
          leadBtn.type = "button";
          leadBtn.textContent = "Poner 1°";
          leadBtn.onclick = () => {
            const [picked] = save.party.splice(idx, 1);
            save.party.unshift(picked);
            global.GameState.writeSave(save);
            refreshTrainerBar();
            openPartyModal();
            hooks.showPokemon(picked.id, picked.shiny, { silent: true });
          };
          acts.appendChild(leadBtn);
        }
        if (save.party.length > 1) {
          const boxBtn = document.createElement("button");
          boxBtn.type = "button";
          boxBtn.textContent = "A la PC";
          boxBtn.onclick = () => {
            const ok = global.GameState.depositToBox(idx);
            if (ok) {
              refreshTrainerBar();
              openPartyModal();
              const updated = global.GameState.loadSave();
              if (updated && updated.party[0]) {
                hooks.showPokemon(updated.party[0].id, updated.party[0].shiny, { silent: true });
              }
            }
          };
          acts.appendChild(boxBtn);
        }
        menuModalBody.appendChild(card);
      });

      if (save.box && save.box.length) {
        const title = document.createElement("div");
        title.style.cssText = "margin-top:8px;font-size:12px;color:var(--mut)";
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
          if (save.party.length < 6) {
            const moveBtn = document.createElement("button");
            moveBtn.type = "button";
            moveBtn.textContent = "Al equipo";
            moveBtn.onclick = () => {
              const [picked] = save.box.splice(bIdx, 1);
              save.party.push(picked);
              global.GameState.writeSave(save);
              refreshTrainerBar();
              openPartyModal();
            };
            card.querySelector(".menu-actions").appendChild(moveBtn);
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
      menuModalTitle.textContent = `Pokédex · Vistos ${seen.length} · Atrapados ${caughtSet.size}`;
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

    function toggleMute() {
      if (!global.BattleSFX) return;
      const next = !global.BattleSFX.isMuted();
      global.BattleSFX.setMuted(next);
      const txt = next ? "🔇" : "🔊";
      if (mainMuteBtn) mainMuteBtn.textContent = txt;
      if (arMuteBtn) arMuteBtn.textContent = txt;
    }

    if (closeMenuModalBtn) closeMenuModalBtn.onclick = closeMenuModal;
    if (mainBagBtn) mainBagBtn.onclick = openBagModal;
    if (mainShopBtn) mainShopBtn.onclick = openShopModal;
    if (mainPartyBtn) mainPartyBtn.onclick = openPartyModal;
    if (mainDexBtn) mainDexBtn.onclick = openPokedexModal;
    if (mainMuteBtn) mainMuteBtn.onclick = toggleMute;
    if (arBagBtn) arBagBtn.onclick = openBagModal;
    if (arShopBtn) arShopBtn.onclick = openShopModal;
    if (arPartyBtn) arPartyBtn.onclick = openPartyModal;
    if (arDexBtn) arDexBtn.onclick = openPokedexModal;
    if (arMuteBtn) arMuteBtn.onclick = toggleMute;

    wildBtn.onclick = triggerWildEncounter;
    if (arWildBtn) arWildBtn.onclick = triggerWildEncounter;

    myStarterBtn.onclick = async () => {
      const save = global.GameState.loadSave();
      if (!save || !save.party.length) return openOnboarding();
      const lead = save.party[0];
      await hooks.showPokemon(lead.id, lead.shiny, {
        banner: `Mostrando a tu compañero ${lead.name} (Nv. ${lead.level}).`,
      });
    };

    newGameBtn.onclick = () => {
      const save = global.GameState.loadSave();
      if (!save || confirm("¿Reiniciar tu partida para elegir otra generación e inicial?")) {
        global.GameState.clearSave();
        refreshTrainerBar();
        openOnboarding();
      }
    };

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
