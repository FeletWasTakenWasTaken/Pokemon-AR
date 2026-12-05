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

  function spriteThumbUrl(id) {
    return "Sprites/" + id + ".gif";
  }

  // Normaliza la altura visual visible (descontando márgenes transparentes de sprites 96×96)
  // manteniendo la animación GIF intacta
  function normalizePreviewSize(imgEl, targetPx) {
    try {
      const w = imgEl.naturalWidth, h = imgEl.naturalHeight;
      if (!w || !h) return;
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const cx = cv.getContext("2d", { willReadFrequently: true });
      cx.drawImage(imgEl, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data;
      let minY = h, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 20) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxY < minY) return;
      const opaqueH = Math.max(1, maxY - minY + 1);
      const bottomPad = Math.max(0, h - 1 - maxY);
      const scale = targetPx / opaqueH;
      imgEl.style.height = Math.round(h * scale) + "px";
      imgEl.style.width = "auto";
      imgEl.style.maxHeight = "none";
      imgEl.style.marginBottom = -Math.round(bottomPad * scale) + "px";
    } catch (_) {
      // Si el sprite vino de un origen sin CORS, dejamos un tamaño fijo razonable
      imgEl.style.height = targetPx + "px";
      imgEl.style.width = "auto";
    }
  }

  function attachSpriteFallback(imgEl, id, targetPx) {
    const chain = [
      "Sprites/" + id + ".png",
      "https://play.pokemonshowdown.com/sprites/gen5ani/" + id + ".gif",
      "https://play.pokemonshowdown.com/sprites/gen5/" + id + ".png",
    ];
    let step = 0;
    imgEl.onload = () => normalizePreviewSize(imgEl, targetPx);
    imgEl.onerror = () => {
      if (step < chain.length) {
        imgEl.src = chain[step++];
      } else {
        imgEl.onerror = null;
      }
    };
    if (imgEl.complete && imgEl.naturalWidth) normalizePreviewSize(imgEl, targetPx);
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
    const tbBalls = document.getElementById("tbBalls");
    const wildBtn = document.getElementById("wildBtn");
    const myStarterBtn = document.getElementById("myStarterBtn");
    const newGameBtn = document.getElementById("newGameBtn");
    const arWildBtn = document.getElementById("arWild");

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
              `<div class="gen-mini-wrap"><img class="gen-mini" data-id="${s.id}" src="${spriteThumbUrl(s.id)}" alt="${s.name}"></div>`
          )
          .join("");

        card.innerHTML = `
          <div class="gen-head"><span class="gen-pill">GEN ${reg.roman}</span><b>${reg.name}</b></div>
          <div class="gen-games">${reg.games}</div>
          <div class="gen-minis">${spritesHtml}</div>
          <div class="gen-route">${reg.routeName}</div>
        `;
        card.querySelectorAll("img.gen-mini").forEach((im) =>
          attachSpriteFallback(im, im.dataset.id, 44)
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
          <div class="starter-img-wrap"><img src="${spriteThumbUrl(st.id)}" alt="${st.name}"></div>
          <div class="starter-name">${st.name}</div>
          <span class="type-pill" style="background:${tInfo.bg}">${tInfo.label}</span>
          <div class="starter-meta" data-meta="${st.id}">Cargando datos…</div>
        `;
        attachSpriteFallback(card.querySelector("img"), st.id, 66);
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
      tbBalls.textContent = `● ${save.bag.pokeball}`;
    }

    async function triggerWildEncounter() {
      const wild = await global.GameState.rollWildPokemon();
      if (!wild) {
        openOnboarding();
        return;
      }
      const shinyTxt = wild.shiny ? "✨ ¡SHINY! " : "";
      await hooks.showPokemon(wild.id, wild.shiny, {
        banner: `${shinyTxt}¡Un ${wild.name} salvaje (Nv. ${wild.level}) apareció en ${wild.routeName}!`,
      });
    }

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
