/**
 * AR Companion Interaction System (Branch: Wild).
 * Tap your placed Pokémon in AR to open an interaction menu:
 * - Follow Mode (continuous hop/fly following as you walk)
 * - Talk (floating friendship emoji bubble + mood text)
 * - Pet (3D heart particles + friendship boost; structured so future hand-tracking can call petPokemon() directly)
 * - Forage / Pickup (for species like Zigzagoon, Poochyena, Bidoof, Lillipup, Meowth, etc.: roams the room and finds an item!)
 */
(function (global) {
  "use strict";

  const FORAGER_SLUGS = new Set([
    "zigzagoon", "linoone", "obstagoon",
    "meowth", "persian", "perrserker",
    "lillipup", "herdier", "stoutland",
    "poochyena", "mightyena",
    "bidoof", "bibarel",
    "sentret", "furret",
    "rattata", "raticate",
    "buneary", "lopunny",
    "pachirisu", "bunnelby", "diggersby",
    "skwovet", "greedent",
    "yamper", "boltund",
    "nickit", "thievul",
    "teddiursa", "ursaring",
    "phanpy", "donphan",
    "aipom", "ambipom",
    "munchlax", "snorlax",
    "pikachu", "raichu", "eevee",
    "growlithe", "vulpix", "shinx", "riolu",
  ]);

  const FORAGE_LOOT = [
    { type: "item", id: "potion",      weight: 30, label: "una Poción" },
    { type: "item", id: "pokeball",    weight: 28, label: "una Poké Ball" },
    { type: "item", id: "superpotion", weight: 14, label: "una Superpoción" },
    { type: "item", id: "fullheal",    weight: 12, label: "una Cura Total" },
    { type: "item", id: "greatball",   weight: 10, label: "una Super Ball" },
    { type: "money", amount: 180,      weight: 6,  label: "180 ₽ tirados en el piso" },
  ];

  function canForage(mon) {
    if (!mon) return false;
    const s = String(mon.slug || mon.id || "").toLowerCase().replace(/-galar|-alola/g, "");
    return FORAGER_SLUGS.has(s);
  }

  function pickLoot() {
    const total = FORAGE_LOOT.reduce((a, b) => a + b.weight, 0);
    let r = Math.random() * total;
    for (const it of FORAGE_LOOT) {
      r -= it.weight;
      if (r <= 0) return it;
    }
    return FORAGE_LOOT[0];
  }

  function friendshipMood(val) {
    const f = typeof val === "number" ? val : 70;
    if (f >= 230) return { emoji: "💖", text: "¡Te adora con todo su corazón!" };
    if (f >= 180) return { emoji: "💛", text: "¡Confía muchísimo en vos!" };
    if (f >= 120) return { emoji: "😊", text: "¡Le encanta acompañarte!" };
    if (f >= 60)  return { emoji: "🙂", text: "¡Parece contento de estar con vos!" };
    return { emoji: "😐", text: "Te observa con curiosidad…" };
  }

  function makeHeartTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      "................",
      "..ooo....ooo....",
      ".oPPPo..oPPPo...",
      "oPWWPPooPPPPPo..",
      "oPWPPPPPPPPPPo..",
      "oPPPPPPPPPPPPo..",
      ".oPPPPPPPPPPo...",
      "..oPPPPPPPPo....",
      "...oPPPPPPo.....",
      "....oPPPPo......",
      ".....oPPo.......",
      "......oo........",
    ];
    const pal = { o: "#7f1d1d", P: "#f43f5e", W: "#fecdd3" };
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length; col++) {
        const ch = rows[r][col];
        if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(col, r + 2, 1, 1); }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeBubbleTexture(emoji) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const x = c.getContext("2d");
    // Burbuja blanca estilo Pixel/Gen 5 con borde oscuro
    x.fillStyle = "#0f172a";
    x.beginPath();
    x.roundRect(14, 14, 100, 82, 22);
    x.fill();
    x.fillStyle = "#f8fafc";
    x.beginPath();
    x.roundRect(20, 20, 88, 70, 16);
    x.fill();
    // Triangulito inferior
    x.fillStyle = "#0f172a";
    x.beginPath(); x.moveTo(52, 92); x.lineTo(76, 92); x.lineTo(64, 114); x.closePath(); x.fill();
    x.fillStyle = "#f8fafc";
    x.beginPath(); x.moveTo(56, 88); x.lineTo(72, 88); x.lineTo(64, 106); x.closePath(); x.fill();
    // Emoji centrado
    x.font = "46px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(emoji, 64, 56);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function createCompanionController(env) {
    let heartTex = null;
    const fxList = [];
    let followContinuous = false;
    let menuOpen = false;
    let lastPetAt = 0;
    let lastForageAt = 0;
    let forageState = null; // { waypoints: Vec3[], idx: 0, waitT: 0, mon }
    let happyHopT = 0;
    let followCheckT = 0;
    let lastWalkPos = null;
    let walkDistAccum = 0;
    const WALK_METERS_PER_TICK = 8.0;
    const WALK_FRIENDSHIP_GAIN = 2;
    let lastProj = { x: 0.5, y: 0.5, inFront: false };

    function ensureTex() {
      if (!heartTex) heartTex = makeHeartTexture();
    }

    function spawnHearts3D(anchorPos, hM = 0.7) {
      const sc3 = env.getScene();
      if (!sc3 || !anchorPos) return;
      ensureTex();
      for (let i = 0; i < 6; i++) {
        const sz = 0.08 + Math.random() * 0.04;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: heartTex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 7;
        const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        m.position.set(
          anchorPos.x + Math.cos(ang) * (0.12 + Math.random() * 0.14),
          anchorPos.y + hM * 0.55 + Math.random() * 0.18,
          anchorPos.z + Math.sin(ang) * (0.12 + Math.random() * 0.14)
        );
        sc3.add(m);
        fxList.push({
          kind: "heart", m, geo, mat,
          vx: Math.cos(ang) * 0.08, vy: 0.34 + Math.random() * 0.18, vz: Math.sin(ang) * 0.08,
          age: -i * 0.06, life: 1.05,
        });
      }
    }

    function spawnBubble3D(anchorPos, emoji, hM = 0.7, life = 2.2) {
      const sc3 = env.getScene();
      if (!sc3 || !anchorPos) return;
      // Quitar burbuja anterior si hay
      for (let i = fxList.length - 1; i >= 0; i--) {
        if (fxList[i].kind === "bubble") {
          sc3.remove(fxList[i].m);
          fxList[i].geo.dispose();
          if (fxList[i].mat.map) fxList[i].mat.map.dispose();
          fxList[i].mat.dispose();
          fxList.splice(i, 1);
        }
      }
      const tex = makeBubbleTexture(emoji);
      const geo = new THREE.PlaneGeometry(0.28, 0.28);
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 8;
      m.position.set(anchorPos.x, anchorPos.y + Math.max(0.45, hM) + 0.22, anchorPos.z);
      sc3.add(m);
      fxList.push({ kind: "bubble", m, geo, mat, age: 0, life, hM });
    }

    function getLeadMon() {
      const save = global.GameState && global.GameState.loadSave();
      return (save && save.party && save.party[0]) || null;
    }

    function closeMenu() {
      menuOpen = false;
      const el = env.menuEl;
      if (el) el.hidden = true;
    }

    function openMenu() {
      const mon = getLeadMon();
      const el = env.menuEl;
      if (!mon || !el) return;
      menuOpen = true;
      const fr = typeof mon.friendship === "number" ? mon.friendship : 70;
      const mood = friendshipMood(fr);
      const forager = canForage(mon);
      const isSearching = Boolean(forageState);

      el.innerHTML = `
        <div class="pet-head">
          <span><b>${mon.shiny ? "✨ " : ""}${mon.name}</b> · ${mood.emoji} Amistad ${fr}/255</span>
          <button type="button" id="petCloseBtn" class="pet-x">✕</button>
        </div>
        <div class="pet-btns">
          <button type="button" id="petFollowBtn" class="${followContinuous ? "on" : ""}">🐾 Seguir: ${followContinuous ? "ON" : "OFF"}</button>
          <button type="button" id="petTalkBtn">💬 Hablar</button>
          <button type="button" id="petCaressBtn">✋ Acariciar</button>
          ${env.onStartHandPet ? `<button type="button" id="petHandBtn">🤚 Mano IRL</button>` : ""}
          ${forager ? `<button type="button" id="petForageBtn" ${isSearching ? "disabled" : ""}>🔍 ${isSearching ? "Buscando…" : "Buscar"}</button>` : ""}
        </div>
      `;
      el.hidden = false;
      el.querySelectorAll("button").forEach((b) =>
        b.addEventListener("beforexrselect", (e) => e.preventDefault())
      );

      const closeBtn = el.querySelector("#petCloseBtn");
      if (closeBtn) closeBtn.onclick = closeMenu;

      const fBtn = el.querySelector("#petFollowBtn");
      if (fBtn) {
        fBtn.onclick = () => {
          followContinuous = !followContinuous;
          if (followContinuous) forageState = null;
          env.toast(followContinuous ? `🐾 ${mon.name} ahora te seguirá a donde camines.` : `${mon.name} esperará en su lugar.`);
          openMenu();
        };
      }

      const tBtn = el.querySelector("#petTalkBtn");
      if (tBtn) {
        tBtn.onclick = () => {
          talkToPokemon();
          closeMenu();
        };
      }

      const cBtn = el.querySelector("#petCaressBtn");
      if (cBtn) {
        cBtn.onclick = () => {
          petPokemon();
          openMenu();
        };
      }

      const hBtn = el.querySelector("#petHandBtn");
      if (hBtn && env.onStartHandPet) {
        hBtn.onclick = () => {
          closeMenu();
          env.onStartHandPet();
        };
      }

      const sBtn = el.querySelector("#petForageBtn");
      if (sBtn) {
        sBtn.onclick = () => {
          startForage();
          closeMenu();
        };
      }
    }

    function talkToPokemon() {
      const mon = getLeadMon();
      const grp = env.getMonGrp();
      if (!mon || !grp) return;
      const fr = typeof mon.friendship === "number" ? mon.friendship : 70;
      const mood = friendshipMood(fr);
      happyHopT = 0.45;
      if (global.BattleSFX) global.BattleSFX.ballShake();
      spawnBubble3D(grp.position, mood.emoji, env.getMonHeight(), 2.4);
      env.toast(`${mood.emoji} ${mon.name}: ${mood.text} (Amistad ${fr}/255)`);
    }

    // API pública limpia para llamar tanto desde el botón "Acariciar" como en el futuro desde gestos de mano (hand-tracking)
    function petPokemon() {
      const mon = getLeadMon();
      const grp = env.getMonGrp();
      if (!mon || !grp) return false;
      const now = performance.now();
      happyHopT = 0.55;
      spawnHearts3D(grp.position, env.getMonHeight());
      if (global.BattleSFX) global.BattleSFX.buff();
      if (now - lastPetAt >= 8000) {
        lastPetAt = now;
        const nextFr = global.GameState.addFriendship(mon.uid, 6);
        spawnBubble3D(grp.position, "❤️", env.getMonHeight(), 1.8);
        env.toast(`❤️ Acariciaste a ${mon.name}. ¡Subió su amistad a ${nextFr}/255!`);
      } else {
        spawnBubble3D(grp.position, "😊", env.getMonHeight(), 1.6);
        env.toast(`😊 ¡A ${mon.name} le encantan las caricias!`);
      }
      return true;
    }

    function startForage() {
      const mon = getLeadMon();
      const grp = env.getMonGrp();
      const camPos = env.getCamPos();
      if (!mon || !grp || !camPos || !canForage(mon)) return false;
      const now = performance.now();
      if (now - lastForageAt < 25000) {
        const rem = Math.ceil((25000 - (now - lastForageAt)) / 1000);
        env.toast(`${mon.name} está descansando un poco… podrá buscar de nuevo en ${rem}s.`);
        return false;
      }
      lastForageAt = now;
      followContinuous = false;
      const floorY = grp.position.y;
      const waypoints = [];
      for (let i = 0; i < 3; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 1.1 + Math.random() * 1.6;
        waypoints.push(new THREE.Vector3(camPos.x + Math.cos(ang) * r, floorY, camPos.z + Math.sin(ang) * r));
      }
      forageState = { waypoints, idx: 0, waitT: 0.15, mon };
      spawnBubble3D(grp.position, "🔍", env.getMonHeight(), 1.5);
      env.toast(`🔍 ¡${mon.name} empezó a olfatear la habitación buscando objetos!`);
      return true;
    }

    function tryTapPokemon() {
      const grp = env.getMonGrp();
      if (!grp || !grp.visible) return false;
      if (lastProj.inFront && Math.hypot(lastProj.x - 0.5, lastProj.y - 0.5) < 0.30) {
        if (menuOpen) closeMenu();
        else openMenu();
        return true;
      }
      return false;
    }

    function update(dt, camPos, cam3, inBattle) {
      const sc3 = env.getScene();
      const grp = env.getMonGrp();

      // Actualizar partículas 3D (corazones + burbuja de emoji)
      for (let i = fxList.length - 1; i >= 0; i--) {
        const it = fxList[i];
        it.age += dt;
        if (it.age < 0) { it.m.visible = false; continue; }
        it.m.visible = true;
        if (it.age >= it.life) {
          if (sc3) sc3.remove(it.m);
          it.geo.dispose();
          if (it.kind === "bubble" && it.mat.map) it.mat.map.dispose();
          it.mat.dispose();
          fxList.splice(i, 1);
          continue;
        }
        const u = it.age / it.life;
        if (it.kind === "heart") {
          it.m.position.x += it.vx * dt;
          it.m.position.y += it.vy * dt;
          it.m.position.z += it.vz * dt;
          it.mat.opacity = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
        } else if (it.kind === "bubble" && grp) {
          const bob = Math.sin(it.age * 5) * 0.025;
          it.m.position.set(grp.position.x, grp.position.y + Math.max(0.45, it.hM) + 0.22 + bob, grp.position.z);
          it.mat.opacity = u > 0.8 ? Math.max(0, 1 - (u - 0.8) / 0.2) : 1;
        }
        if (camPos) it.m.rotation.y = Math.atan2(camPos.x - it.m.position.x, camPos.z - it.m.position.z);
      }

      let happyHopY = 0;
      if (happyHopT > 0) {
        happyHopT = Math.max(0, happyHopT - dt);
        happyHopY = Math.abs(Math.sin((happyHopT / 0.45) * Math.PI * 2)) * 0.14;
      }

      if (inBattle || !grp || !grp.visible || !camPos) {
        if (menuOpen) closeMenu();
        return { happyHopY: 0 };
      }

      // Proyectar centro del Pokémon a pantalla para detectar toque directo
      if (cam3) {
        const hM = env.getMonHeight();
        const proj = new THREE.Vector3(grp.position.x, grp.position.y + hM * 0.5, grp.position.z);
        proj.project(cam3);
        lastProj = {
          x: (proj.x + 1) * 0.5,
          y: (1 - proj.y) * 0.5,
          inFront: proj.z >= -1 && proj.z <= 1,
        };
      }

      // 1. Modo Buscar (Forage): recorre 3 puntos de la habitación y vuelve con un objeto
      if (forageState && !env.isMoving()) {
        forageState.waitT -= dt;
        if (forageState.waitT <= 0) {
          if (forageState.idx < forageState.waypoints.length) {
            const wp = forageState.waypoints[forageState.idx++];
            env.moveTo(wp);
            forageState.waitT = 0.55;
            spawnBubble3D(grp.position, "❓", env.getMonHeight(), 0.9);
          } else {
            // ¡Encontró un objeto!
            const mon = forageState.mon;
            forageState = null;
            const loot = pickLoot();
            if (loot.type === "item") {
              global.GameState.addBagItem(loot.id, 1);
            } else {
              global.GameState.addMoney(loot.amount);
            }
            if (env.onInventoryChanged) env.onInventoryChanged();
            if (global.BattleSFX) global.BattleSFX.levelUp();
            happyHopT = 0.6;
            spawnBubble3D(grp.position, "✨", env.getMonHeight(), 2.4);
            env.toast(`✨ ¡${mon.name} encontró ${loot.label}!`);
            // Vuelve cerca tuyo
            const dx = grp.position.x - camPos.x, dz = grp.position.z - camPos.z;
            const dl = Math.hypot(dx, dz) || 1;
            if (dl > 1.3) {
              env.moveTo(new THREE.Vector3(camPos.x + (dx / dl) * 1.0, grp.position.y, camPos.z + (dz / dl) * 1.0));
            }
          }
        }
      }

      // 2. Modo Seguirte continuo: si caminás más de 1.5 m lejos, viene saltando/volando hacia vos
      // y suma amistad pasiva (+2 cada 8 metros reales caminados)
      if (followContinuous && !forageState) {
        if (lastWalkPos) {
          const step = Math.hypot(camPos.x - lastWalkPos.x, camPos.z - lastWalkPos.z);
          // Filtro anti-jitter SLAM: solo cuenta pasos reales entre 8 cm y 1.5 m
          if (step >= 0.08 && step <= 1.5) {
            walkDistAccum += step;
            lastWalkPos.set(camPos.x, camPos.y, camPos.z);
            if (walkDistAccum >= WALK_METERS_PER_TICK) {
              walkDistAccum -= WALK_METERS_PER_TICK;
              const mon = getLeadMon();
              if (mon && (mon.friendship || 70) < 255) {
                const nextFr = global.GameState.addFriendship(mon.uid, WALK_FRIENDSHIP_GAIN);
                spawnHearts3D(grp.position, env.getMonHeight());
                env.toast(`❤️ A ${mon.name} le encanta caminar con vos (+${WALK_FRIENDSHIP_GAIN} amistad · ${nextFr}/255)`);
              }
            }
          } else if (step > 1.5) {
            lastWalkPos.set(camPos.x, camPos.y, camPos.z);
          }
        } else {
          lastWalkPos = new THREE.Vector3(camPos.x, camPos.y, camPos.z);
        }

        if (!env.isMoving()) {
          followCheckT -= dt;
          if (followCheckT <= 0) {
            followCheckT = 0.35;
            const dx = grp.position.x - camPos.x, dz = grp.position.z - camPos.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 1.55) {
              const nx = dx / dist, nz = dz / dist;
              const dest = new THREE.Vector3(camPos.x + nx * 1.0, grp.position.y, camPos.z + nz * 1.0);
              env.moveTo(dest);
            }
          }
        }
      } else {
        lastWalkPos = null;
      }

      return { happyHopY };
    }

    function clear() {
      closeMenu();
      followContinuous = false;
      forageState = null;
      lastWalkPos = null;
      walkDistAccum = 0;
      const sc3 = env.getScene();
      for (const it of fxList) {
        if (sc3) sc3.remove(it.m);
        it.geo.dispose();
        if (it.kind === "bubble" && it.mat.map) it.mat.map.dispose();
        it.mat.dispose();
      }
      fxList.length = 0;
    }

    return {
      tryTapPokemon,
      openMenu,
      closeMenu,
      talkToPokemon,
      petPokemon,
      startForage,
      update,
      clear,
      isMenuOpen: () => menuOpen,
      getLastProj: () => lastProj,
      canForage,
      friendshipMood,
    };
  }

  global.ARCompanion = { createCompanionController, canForage, friendshipMood };
})(window);
