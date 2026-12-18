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
    { type: "item", id: "potion",      weight: 30, label: "a Potion" },
    { type: "item", id: "pokeball",    weight: 28, label: "a Poké Ball" },
    { type: "item", id: "superpotion", weight: 14, label: "a Super Potion" },
    { type: "item", id: "fullheal",    weight: 12, label: "a Full Heal" },
    { type: "item", id: "greatball",   weight: 10, label: "a Great Ball" },
    { type: "money", amount: 180,      weight: 6,  label: "$180 on the floor" },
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
    if (f >= 230) return { emoji: "💖", text: "It adores you with all its heart!" };
    if (f >= 180) return { emoji: "💛", text: "It trusts you completely!" };
    if (f >= 120) return { emoji: "😊", text: "It loves traveling with you!" };
    if (f >= 60)  return { emoji: "🙂", text: "It looks happy to be with you!" };
    return { emoji: "😐", text: "It watches you curiously…" };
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
      if (!save || !save.party || !save.party.length) return null;
      return save.party.find((p) => (p.hp ?? 1) > 0) || save.party[0];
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
      const frPct = Math.max(0, Math.min(100, Math.round((fr / 255) * 100)));
      const forager = canForage(mon);
      const isSearching = Boolean(forageState);

      el.innerHTML = `
        <div class="pet-head">
          <div class="pet-head-spr">
            <img src="Sprites/${mon.shiny ? "Shiny/" : ""}${mon.id}.gif" alt="${mon.name}" onerror="this.onerror=null;this.src='Sprites/${mon.id}.png'">
          </div>
          <div class="pet-head-meta">
            <div class="pet-head-top">
              <b>${mon.shiny ? "✨ " : ""}${mon.name}</b>
              <span style="font-size:10px;color:var(--mut)">Lv.${mon.level}</span>
            </div>
            <div class="pet-fr-row">
              <svg class="ui-ico"><use href="#ico-heart"/></svg>
              <div class="pet-fr-track"><div class="pet-fr-fill" style="width:${frPct}%"></div></div>
              <span>${fr}/255</span>
            </div>
          </div>
          <button type="button" id="petCloseBtn" class="pet-x" aria-label="Close">✕</button>
        </div>
        <div class="pet-btns">
          <button type="button" id="petFollowBtn" class="${followContinuous ? "on" : ""}"><svg class="ui-ico"><use href="#ico-follow"/></svg>Follow ${followContinuous ? "ON" : "OFF"}</button>
          <button type="button" id="petTalkBtn"><svg class="ui-ico"><use href="#ico-talk"/></svg>Talk</button>
          <button type="button" id="petCaressBtn"><svg class="ui-ico"><use href="#ico-pet"/></svg>Pet</button>
          ${env.onStartHandPet && env.canUseHandIRL && env.canUseHandIRL() ? `<button type="button" id="petHandBtn"><svg class="ui-ico"><use href="#ico-pet"/></svg>Hand IRL</button>` : ""}
          ${forager ? `<button type="button" id="petForageBtn" ${isSearching ? "disabled" : ""}><svg class="ui-ico"><use href="#ico-search"/></svg>${isSearching ? "Searching…" : "Forage"}</button>` : ""}
          ${env.onRecallToBall ? `<button type="button" id="petRecallBtn"><svg class="ui-ico"><use href="#ico-pokeball"/></svg>Recall</button>` : ""}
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
          env.toast(followContinuous ? `🐾 ${mon.name} will now follow you as you walk.` : `${mon.name} will wait here.`);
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
          closeMenu();
          startTouchPetMode();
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

      const rBtn = el.querySelector("#petRecallBtn");
      if (rBtn && env.onRecallToBall) {
        rBtn.onclick = () => {
          closeMenu();
          env.onRecallToBall();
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
      env.toast(`${mood.emoji} ${mon.name}: ${mood.text} (Friendship ${fr}/255)`);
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
        env.toast(`❤️ You petted ${mon.name}! Friendship rose to ${nextFr}/255!`);
      } else {
        spawnBubble3D(grp.position, "😊", env.getMonHeight(), 1.6);
        env.toast(`😊 ${mon.name} loves being petted!`);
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
        env.toast(`${mon.name} is resting… it can forage again in ${rem}s.`);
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
      env.toast(`🔍 ${mon.name} started sniffing around for items!`);
      return true;
    }

    function tryTapPokemon(tapRay) {
      const grp = env.getMonGrp();
      if (!grp || !grp.visible) return false;
      const camPos = env.getCamPos ? env.getCamPos() : null;
      const box = env.getMonVisBox ? env.getMonVisBox() : null;
      const visW = box && box.w > 0 ? box.w : Math.max(0.22, env.getMonHeight() * 0.85);
      const visH = box && box.h > 0 ? box.h : Math.max(0.22, env.getMonHeight());
      const baseY = box && Number.isFinite(box.baseY) ? box.baseY : grp.position.y;
      const cx = grp.position.x + (box && Number.isFinite(box.offX) ? box.offX : 0);
      const cy = baseY + visH * 0.5;
      const cz = grp.position.z;

      let hit = false;
      if (tapRay && tapRay.origin && tapRay.dir && camPos) {
        // Exact 3D ray intersection against the sprite's vertical billboard quad (exact opaque width & height)
        const nx = camPos.x - cx;
        const nz = camPos.z - cz;
        const nLen = Math.hypot(nx, nz) || 1;
        const fnx = nx / nLen, fnz = nz / nLen;
        // Billboard horizontal right axis perpendicular to facing normal in XZ
        const rx = fnz, rz = -fnx;
        const denom = tapRay.dir.x * fnx + tapRay.dir.z * fnz;
        if (Math.abs(denom) > 1e-4) {
          const t = ((cx - tapRay.origin.x) * fnx + (cz - tapRay.origin.z) * fnz) / denom;
          if (t > 0.05 && t < 12.0) {
            const hx = tapRay.origin.x + tapRay.dir.x * t - cx;
            const hy = tapRay.origin.y + tapRay.dir.y * t - cy;
            const hz = tapRay.origin.z + tapRay.dir.z * t - cz;
            const localX = hx * rx + hz * rz;
            if (Math.abs(localX) <= visW * 0.5 && Math.abs(hy) <= visH * 0.5) {
              hit = true;
            }
          }
        }
      } else if (lastProj.inFront && lastProj.halfW > 0 && lastProj.halfH > 0) {
        const tx = tapRay && Number.isFinite(tapRay.screenX) ? tapRay.screenX : 0.5;
        const ty = tapRay && Number.isFinite(tapRay.screenY) ? tapRay.screenY : 0.5;
        hit = Math.abs(tx - lastProj.x) <= lastProj.halfW && Math.abs(ty - lastProj.y) <= lastProj.halfH;
      }

      if (hit) {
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

      // Proyectar centro y caja exacta del sprite del Pokémon a pantalla
      if (cam3) {
        const box = env.getMonVisBox ? env.getMonVisBox() : null;
        const visW = box && box.w > 0 ? box.w : Math.max(0.22, env.getMonHeight() * 0.85);
        const visH = box && box.h > 0 ? box.h : Math.max(0.22, env.getMonHeight());
        const baseY = box && Number.isFinite(box.baseY) ? box.baseY : grp.position.y;
        const cx = grp.position.x + (box && Number.isFinite(box.offX) ? box.offX : 0);
        const cy = baseY + visH * 0.5;
        const cz = grp.position.z;
        const proj = new THREE.Vector3(cx, cy, cz).project(cam3);
        const inFront = proj.z >= -1 && proj.z <= 1;
        let halfW = 0.08, halfH = 0.10;
        if (inFront) {
          const nx = camPos.x - cx, nz = camPos.z - cz;
          const nLen = Math.hypot(nx, nz) || 1;
          const rx = (nz / nLen) * (visW * 0.5);
          const rz = -(nx / nLen) * (visW * 0.5);
          const pRight = new THREE.Vector3(cx + rx, cy, cz + rz).project(cam3);
          const pTop = new THREE.Vector3(cx, cy + visH * 0.5, cz).project(cam3);
          halfW = Math.max(0.02, Math.abs((pRight.x - proj.x) * 0.5));
          halfH = Math.max(0.02, Math.abs((pTop.y - proj.y) * 0.5));
        }
        lastProj = {
          x: (proj.x + 1) * 0.5,
          y: (1 - proj.y) * 0.5,
          halfW,
          halfH,
          inFront,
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
            env.toast(`✨ ${mon.name} found ${loot.label}!`);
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
                env.toast(`❤️ ${mon.name} loves walking with you (+${WALK_FRIENDSHIP_GAIN} Friendship · ${nextFr}/255)`);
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

    // Modo Acariciar en pantalla estilo Pokémon-Amie / Poké Recreo (arrastrar la mano sobre el Pokémon)
    let touchPetActive = false;
    let touchPetCleanup = null;

    function stopTouchPetMode() {
      touchPetActive = false;
      if (typeof touchPetCleanup === "function") {
        touchPetCleanup();
        touchPetCleanup = null;
      }
      if (env.petLayerEl) {
        env.petLayerEl.hidden = true;
        env.petLayerEl.innerHTML = "";
      }
    }

    function startTouchPetMode() {
      const layer = env.petLayerEl;
      const mon = getLeadMon();
      if (!layer || !mon) {
        petPokemon();
        return;
      }
      stopTouchPetMode();
      touchPetActive = true;
      layer.hidden = false;
      layer.innerHTML = `
        <div class="pet-hud-bar">
          <span>✋ Drag your hand over <b>${mon.name}</b> to pet it</span>
          <button type="button" id="petModeDoneBtn" class="pet-x">✕ Listo</button>
        </div>
        <div id="petHandCursor" class="pet-hand-cursor" aria-hidden="true">✋</div>
      `;

      const doneBtn = layer.querySelector("#petModeDoneBtn");
      const cursor = layer.querySelector("#petHandCursor");
      if (doneBtn) {
        doneBtn.addEventListener("beforexrselect", (e) => e.preventDefault());
        doneBtn.onclick = (e) => { e.stopPropagation(); stopTouchPetMode(); };
      }

      // Posicionar mano inicialmente cerca del centro / Pokémon
      const initX = (lastProj.inFront ? lastProj.x : 0.5) * window.innerWidth;
      const initY = (lastProj.inFront ? lastProj.y : 0.5) * window.innerHeight;
      cursor.style.left = initX + "px";
      cursor.style.top = initY + "px";

      let dragging = false;
      let prevX = 0, prevY = 0;
      let strokePx = 0;
      let lastMiniHeartAt = 0;
      let lastRewardAt = 0;

      const spawnMiniHeart2D = (x, y) => {
        const h = document.createElement("span");
        h.className = "pet-heart-2d";
        h.textContent = "💗";
        h.style.left = (x + (Math.random() - 0.5) * 28) + "px";
        h.style.top = (y - 14) + "px";
        layer.appendChild(h);
        setTimeout(() => h.remove(), 820);
      };

      const isOverPokemon = (cx, cy) => {
        if (!lastProj.inFront) return false;
        const px = lastProj.x * window.innerWidth;
        const py = lastProj.y * window.innerHeight;
        const hw = Math.max(36, (lastProj.halfW || 0.12) * window.innerWidth * 1.15);
        const hh = Math.max(36, (lastProj.halfH || 0.12) * window.innerHeight * 1.15);
        return Math.abs(cx - px) <= hw && Math.abs(cy - py) <= hh;
      };

      const onDown = (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest("#petModeDoneBtn")) return;
        ev.preventDefault();
        dragging = true;
        prevX = ev.clientX;
        prevY = ev.clientY;
        cursor.classList.add("rubbing");
        cursor.style.left = ev.clientX + "px";
        cursor.style.top = ev.clientY + "px";
        try { layer.setPointerCapture(ev.pointerId); } catch (_) {}
      };

      const onMove = (ev) => {
        if (!dragging) return;
        ev.preventDefault();
        const cx = ev.clientX, cy = ev.clientY;
        const dx = cx - prevX, dy = cy - prevY;
        const dist = Math.hypot(dx, dy);
        prevX = cx; prevY = cy;

        const tilt = Math.max(-22, Math.min(22, dx * 1.4));
        cursor.style.left = cx + "px";
        cursor.style.top = cy + "px";
        cursor.style.transform = `translate(-50%, -50%) rotate(${tilt.toFixed(1)}deg) scale(1.08)`;

        if (isOverPokemon(cx, cy) && dist > 1.5) {
          strokePx += dist;
          happyHopT = Math.max(happyHopT, 0.22);
          const now = performance.now();
          if (now - lastMiniHeartAt > 240) {
            lastMiniHeartAt = now;
            spawnMiniHeart2D(cx, cy);
          }
          if (strokePx >= 190 && now - lastRewardAt >= 1600) {
            strokePx = 0;
            lastRewardAt = now;
            petPokemon();
          }
        }
      };

      const onUp = (ev) => {
        dragging = false;
        cursor.classList.remove("rubbing");
        cursor.style.transform = "translate(-50%, -50%)";
        try { layer.releasePointerCapture(ev.pointerId); } catch (_) {}
      };

      layer.addEventListener("pointerdown", onDown, { passive: false });
      layer.addEventListener("pointermove", onMove, { passive: false });
      layer.addEventListener("pointerup", onUp);
      layer.addEventListener("pointercancel", onUp);

      touchPetCleanup = () => {
        layer.removeEventListener("pointerdown", onDown);
        layer.removeEventListener("pointermove", onMove);
        layer.removeEventListener("pointerup", onUp);
        layer.removeEventListener("pointercancel", onUp);
      };
    }

    function clear() {
      closeMenu();
      stopTouchPetMode();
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
      startTouchPetMode,
      stopTouchPetMode,
      isTouchPetActive: () => touchPetActive,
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
