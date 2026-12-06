/**
 * Battle Move VFX Engine (works in both 3D WebXR AR and 2D Stage).
 * - Physical: parabolic jump & strike toward defender (~0.72s)
 * - Special: multi-particle dual-color energy stream + impact burst + type tint (~0.90s)
 * - Buff: rising pixel arrows (↑) + light red tint (~0.95s)
 * - Debuff: falling pixel arrows (↓) + light blue tint (~0.95s)
 */
(function (global) {
  "use strict";

  const TYPE_BEAM_COLORS = {
    fire:     ["#ef4444", "#fb923c"],
    water:    ["#2563eb", "#38bdf8"],
    flying:   ["#94a3b8", "#bae6fd"],
    ground:   ["#92400e", "#d97706"],
    grass:    ["#16a34a", "#86efac"],
    electric: ["#eab308", "#fef08a"],
    ice:      ["#06b6d4", "#e0f2fe"],
    psychic:  ["#db2777", "#f9a8d4"],
    ghost:    ["#4338ca", "#a78bfa"],
    poison:   ["#9333ea", "#d8b4fe"],
    rock:     ["#a16207", "#fde68a"],
    bug:      ["#65a30d", "#bef264"],
    fighting: ["#b91c1c", "#f97316"],
    dark:     ["#334155", "#7e22ce"],
    dragon:   ["#4f46e5", "#22d3ee"],
    steel:    ["#64748b", "#e2e8f0"],
    fairy:    ["#ec4899", "#fbcfe8"],
    normal:   ["#e5e7eb", "#9ca3af"],
  };

  function getBeamColors(type) {
    return TYPE_BEAM_COLORS[String(type || "normal").toLowerCase()] || TYPE_BEAM_COLORS.normal;
  }

  function makeArrowTexture(up, colorHex) {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    x.clearRect(0, 0, 16, 16);
    x.fillStyle = "#111";
    const drawShape = (ox, oy) => {
      if (up) {
        x.fillRect(7 + ox, 2 + oy, 2, 12);
        x.fillRect(5 + ox, 4 + oy, 6, 2);
        x.fillRect(3 + ox, 6 + oy, 10, 2);
      } else {
        x.fillRect(7 + ox, 2 + oy, 2, 12);
        x.fillRect(5 + ox, 10 + oy, 6, 2);
        x.fillRect(3 + ox, 8 + oy, 10, 2);
      }
    };
    drawShape(-1, 0); drawShape(1, 0); drawShape(0, -1); drawShape(0, 1);
    x.fillStyle = colorHex;
    drawShape(0, 0);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeOrbTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    x.clearRect(0, 0, 16, 16);
    const fillCircle = (r, col) => {
      x.fillStyle = col;
      for (let py = 0; py < 16; py++) {
        for (let px = 0; px < 16; px++) {
          const dx = px - 7.5, dy = py - 7.5;
          if (dx * dx + dy * dy <= r * r) x.fillRect(px, py, 1, 1);
        }
      }
    };
    fillCircle(6.8, "rgba(255,255,255,0.45)");
    fillCircle(4.8, "rgba(255,255,255,0.85)");
    fillCircle(2.6, "#ffffff");
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeStarCanvas() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    x.clearRect(0, 0, 16, 16);
    // Estrella dorada pixel-art estilo Pokémon Gen 5 (16x16)
    const rows = [
      ".......oo.......",
      "......oYYo......",
      "......oYYo......",
      ".....oYWWYo.....",
      ".ooooYWWWWYoooo.",
      "oYYYYWWWWWWYYYYo",
      ".oYYYWWWWWWYYYo.",
      "..oYYWWWWWWYYo..",
      "...oYWWWWWWYo...",
      "...oYYWWWWYYo...",
      "..oYYYYooYYYYo..",
      "..oYYYo..oYYYo..",
      ".oYYYo....oYYYo.",
      ".oYYo......oYYo.",
      "..oo........oo..",
      "................",
    ];
    const pal = { o: "#78350f", Y: "#facc15", W: "#fef9c3" };
    for (let r = 0; r < 16; r++) {
      for (let col = 0; col < 16; col++) {
        const ch = rows[r][col];
        if (pal[ch]) {
          x.fillStyle = pal[ch];
          x.fillRect(col, r, 1, 1);
        }
      }
    }
    return c;
  }

  function createBattleVFX(env) {
    let fxGrp = null;
    let upTex = null, downTex = null, orbTex = null, starTex = null;
    let starDataUrl = null;
    const ballTextures = {};
    const active3D = [];

    const BALL_ICONS = {
      pokeball: "assets/ui/icon-pokeball.png?v=3",
      greatball: "assets/ui/icon-greatball.png?v=3",
      ultraball: "assets/ui/icon-ultraball.png?v=3",
    };

    const state = {
      jump: { active: false, who: "player", t: 0, dur: 0.72, missSide: 0 },
      wildTint:   { color: [1, 1, 1], amt: 0, t: 0, dur: 0.78 },
      playerTint: { color: [1, 1, 1], amt: 0, t: 0, dur: 0.78 },
      wildFaint:   { active: false, t: 0, dur: 0.55, done: false },
      playerFaint: { active: false, t: 0, dur: 0.55, done: false },
      playerRecall: { active: false, t: 0, dur: 0.34, done: false },
      wildCapture: { active: false, hidden: false, t: 0, dur: 0.32 },
    };

    function getStarDataUrl() {
      if (!starDataUrl) starDataUrl = makeStarCanvas().toDataURL();
      return starDataUrl;
    }

    function hexToRgb01(hex) {
      const n = parseInt(hex.replace("#", ""), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }

    function ensure3D() {
      const sc3 = env.getScene();
      if (!sc3) return false;
      if (!fxGrp) {
        fxGrp = new THREE.Group();
        sc3.add(fxGrp);
      }
      if (!upTex) {
        upTex = makeArrowTexture(true, "#ff4d4d");
        downTex = makeArrowTexture(false, "#38bdf8");
        orbTex = makeOrbTexture();
        starTex = new THREE.CanvasTexture(makeStarCanvas());
        starTex.magFilter = starTex.minFilter = THREE.NearestFilter;
        starTex.generateMipmaps = false;
        const loader = new THREE.TextureLoader();
        for (const [k, url] of Object.entries(BALL_ICONS)) {
          const t = loader.load(url);
          t.magFilter = t.minFilter = THREE.NearestFilter;
          t.generateMipmaps = false;
          ballTextures[k] = t;
        }
      }
      return true;
    }

    function setTint(targetWho, hex, strength, dur) {
      const slot = targetWho === "wild" ? state.wildTint : state.playerTint;
      slot.color = hexToRgb01(hex);
      slot.amt = strength;
      slot.t = 0;
      slot.dur = dur;

      const imgEl = targetWho === "wild" ? env.wildImg : env.allyImg;
      if (imgEl) {
        imgEl.style.filter = `url(#tint) drop-shadow(0 0 10px ${hex})`;
        setTimeout(() => {
          imgEl.style.filter = "url(#tint)";
        }, Math.round(dur * 1000));
      }
    }

    // Rayo formado por 28 partículas energéticas bicolores que viajan en ráfaga (si falla, se desvía ~1 m a un costado)
    function spawnParticleBeam3D(fromPos, toPos, colors, missSide = 0) {
      if (!ensure3D()) return;
      const start = fromPos.clone().add(new THREE.Vector3(0, 0.35, 0));
      const end = toPos.clone().add(new THREE.Vector3(0, 0.35, 0));
      if (missSide) {
        const dx = end.x - start.x, dz = end.z - start.z;
        const len = Math.hypot(dx, dz) || 1;
        // Vector perpendicular en el plano XZ -> desviamos ~1.05 m a un costado
        end.x += (-dz / len) * 1.05 * missSide;
        end.z += (dx / len) * 1.05 * missSide;
        end.y += 0.12;
      }
      const count = 28;
      for (let i = 0; i < count; i++) {
        const colHex = i % 2 === 0 ? colors[0] : colors[1];
        const sz = (i % 3 === 0 ? 0.14 : 0.095) * (0.85 + Math.random() * 0.4);
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: orbTex, color: colHex, transparent: true, opacity: 0.95,
          depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 5;
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "beam-part", obj: m, mats: [mat], geos: [geo],
          start: start.clone(), end: end.clone(),
          swirlAng: Math.random() * Math.PI * 2,
          swirlRad: 0.03 + Math.random() * 0.075,
          age: -(i / count) * 0.42,
          life: 0.48 + Math.random() * 0.14,
        });
      }
    }

    function spawnArrows3D(anchorPos, isBuff) {
      if (!ensure3D()) return;
      const tex = isBuff ? upTex : downTex;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + Math.random() * 0.35;
        const r = 0.16 + Math.random() * 0.16;
        const geo = new THREE.PlaneGeometry(0.12, 0.12);
        const mat = new THREE.MeshBasicMaterial({
          map: tex, transparent: true, opacity: 0.95,
          depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 5;
        const y0 = isBuff ? 0.06 + Math.random() * 0.18 : 0.62 + Math.random() * 0.22;
        m.position.set(anchorPos.x + Math.cos(ang) * r, anchorPos.y + y0, anchorPos.z + Math.sin(ang) * r);
        fxGrp.add(m);
        active3D.push({
          kind: "arrow", obj: m, mats: [mat], geos: [geo],
          vy: isBuff ? 0.58 : -0.58,
          age: -i * 0.055, life: 0.88,
        });
      }
    }

    function spawnParticleBeam2D(who, colors, missSide = 0) {
      const stage = env.stageEl;
      if (!stage) return;
      const fromEl = who === "player" ? env.allySpriteEl : env.wildSpriteEl;
      const toEl = who === "player" ? env.wildSpriteEl : env.allySpriteEl;
      if (!fromEl || !toEl) return;
      const sr = stage.getBoundingClientRect();
      const fr = fromEl.getBoundingClientRect();
      const tr = toEl.getBoundingClientRect();
      const x1 = fr.left + fr.width / 2 - sr.left;
      const y1 = fr.top + fr.height * 0.45 - sr.top;
      const x2 = tr.left + tr.width / 2 - sr.left + (missSide ? missSide * 130 : 0);
      const y2 = tr.top + tr.height * 0.45 - sr.top + (missSide ? -45 : 0);

      const count = 24;
      for (let i = 0; i < count; i++) {
        const p = document.createElement("span");
        p.className = "vfx-orb-2d";
        const col = i % 2 === 0 ? colors[0] : colors[1];
        const sz = i % 3 === 0 ? 15 : 10;
        const jx = (Math.random() - 0.5) * 26;
        const jy = (Math.random() - 0.5) * 26;
        p.style.width = sz + "px";
        p.style.height = sz + "px";
        p.style.left = x1 + "px";
        p.style.top = y1 + "px";
        p.style.background = col;
        p.style.boxShadow = `0 0 8px ${col}`;
        p.style.setProperty("--dx", (x2 - x1 + jx) + "px");
        p.style.setProperty("--dy", (y2 - y1 + jy) + "px");
        p.style.animationDelay = Math.round((i / count) * 380) + "ms";
        stage.appendChild(p);
        setTimeout(() => p.remove(), 980);
      }
    }

    function spawnArrows2D(targetWho, isBuff) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      for (let i = 0; i < 8; i++) {
        const el = document.createElement("span");
        el.className = isBuff ? "vfx-arrow-2d up" : "vfx-arrow-2d down";
        el.textContent = isBuff ? "▲" : "▼";
        el.style.left = (10 + i * 11) + "%";
        el.style.animationDelay = (i * 65) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 1100);
      }
    }

    function triggerPhysical2D(who, missed) {
      const el = who === "player" ? env.allySpriteEl : env.wildSpriteEl;
      if (!el) return;
      const cls = missed
        ? (who === "player" ? "jump-ally-miss" : "jump-wild-miss")
        : (who === "player" ? "jump-ally" : "jump-wild");
      el.classList.remove("jump-ally", "jump-wild", "jump-ally-miss", "jump-wild-miss");
      void el.offsetWidth;
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 740);
    }

    function resetSpriteFx(who) {
      if (who === "wild") {
        state.wildFaint = { active: false, t: 0, dur: 0.55, done: false };
        state.wildCapture = { active: false, hidden: false, t: 0, dur: 0.32 };
        if (env.wildImg) {
          env.wildImg.style.transition = "";
          env.wildImg.style.clipPath = "";
          env.wildImg.style.transform = "";
          env.wildImg.style.opacity = "";
          env.wildImg.style.filter = "url(#tint)";
        }
      } else {
        state.playerFaint = { active: false, t: 0, dur: 0.55, done: false };
        state.playerRecall = { active: false, t: 0, dur: 0.34, done: false };
        if (env.allyImg) {
          env.allyImg.style.transition = "";
          env.allyImg.style.clipPath = "";
          env.allyImg.style.transform = "";
          env.allyImg.style.opacity = "";
          env.allyImg.style.filter = "url(#tint)";
        }
      }
    }

    async function playFaint(who) {
      if (global.BattleSFX) global.BattleSFX.faint();
      const slot = who === "wild" ? state.wildFaint : state.playerFaint;
      slot.active = true; slot.t = 0; slot.dur = 0.55; slot.done = false;
      const imgEl = who === "wild" ? env.wildImg : env.allyImg;
      if (imgEl && !env.isInAR()) {
        imgEl.style.transition = "transform 0.52s ease-in, clip-path 0.52s ease-in";
        imgEl.style.clipPath = "inset(0 0 100% 0)";
        imgEl.style.transform = "translateY(100%)";
      }
      await new Promise((r) => setTimeout(r, 580));
      slot.done = true;
      if (imgEl && !env.isInAR()) {
        imgEl.style.transition = "";
      }
    }

    function spawnBall3D(fromPos, toPos, mode, ballId = "pokeball") {
      if (!ensure3D()) return null;
      const tex = ballTextures[ballId] || ballTextures.pokeball;
      const geo = new THREE.PlaneGeometry(0.14, 0.14);
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.order = "YXZ"; // Primero mira al jugador en Y, luego gira/agita plano en Z sin distorsión de perspectiva
      m.renderOrder = 6;
      m.position.copy(fromPos);
      fxGrp.add(m);
      const item = {
        kind: mode, // "ball-throw" | "ball-return" | "ball-capture"
        obj: m, mats: [mat], geos: [geo],
        start: fromPos.clone(), end: toPos.clone(),
        age: 0, life: mode === "ball-throw" ? 1.35 : (mode === "ball-capture" ? 99 : 0.62),
        capPhase: "fly", capPhaseT: 0, capShakeDir: 1,
      };
      active3D.push(item);
      return item;
    }

    function spawnCaptureStars3D(originPos, camPos) {
      if (!ensure3D()) return;
      // Vector "derecha" perpendicular a la vista de la cámara para que las 3 estrellas salgan en abanico izq/centro/der
      let rx = 1, rz = 0;
      if (camPos) {
        const dx = originPos.x - camPos.x;
        const dz = originPos.z - camPos.z;
        const len = Math.hypot(dx, dz) || 1;
        rx = -dz / len;
        rz = dx / len;
      }
      const specs = [
        { side: -0.34, vy: 0.72, delay: 0.00, sz: 0.13 },
        { side:  0.00, vy: 0.92, delay: 0.05, sz: 0.15 },
        { side:  0.34, vy: 0.72, delay: 0.10, sz: 0.13 },
      ];
      for (const sp of specs) {
        const geo = new THREE.PlaneGeometry(sp.sz, sp.sz);
        const mat = new THREE.MeshBasicMaterial({
          map: starTex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 7;
        m.position.set(originPos.x, originPos.y + 0.08, originPos.z);
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "cap-star",
          obj: m, mats: [mat], geos: [geo],
          vx: rx * sp.side, vy: sp.vy, vz: rz * sp.side,
          age: -sp.delay, life: 0.95,
        });
      }
    }

    function spawnCaptureStars2D(anchorEl) {
      const stage = env.stageEl;
      if (!stage) return;
      const sr = stage.getBoundingClientRect();
      const ar = anchorEl ? anchorEl.getBoundingClientRect() : null;
      const cx = ar ? (ar.left + ar.width / 2 - sr.left) : (sr.width * 0.72);
      const cy = ar ? (ar.top + ar.height * 0.35 - sr.top) : (sr.height * 0.36);
      const url = getStarDataUrl();
      const dirs = [
        { cls: "left", dx: -44, dy: -54, delay: 0 },
        { cls: "center", dx: 0, dy: -72, delay: 60 },
        { cls: "right", dx: 44, dy: -54, delay: 120 },
      ];
      for (const d of dirs) {
        const star = document.createElement("img");
        star.src = url;
        star.className = "vfx-cap-star-2d";
        star.style.left = (cx - 12) + "px";
        star.style.top = (cy - 12) + "px";
        star.style.setProperty("--sx", d.dx + "px");
        star.style.setProperty("--sy", d.dy + "px");
        star.style.animationDelay = d.delay + "ms";
        stage.appendChild(star);
        setTimeout(() => star.remove(), 1100);
      }
    }

    function dispose3DItem(item) {
      if (!item) return;
      const idx = active3D.indexOf(item);
      if (idx !== -1) active3D.splice(idx, 1);
      if (fxGrp && item.obj) fxGrp.remove(item.obj);
      if (item.mats) item.mats.forEach((m) => m.dispose());
      if (item.geos) item.geos.forEach((g) => g.dispose());
    }

    // Animación completa de captura salvaje: vuelo → absorbe en blanco → 1..3 sacudidas → 3 estrellas doradas (o escape)
    async function playWildCapture({ ballId = "pokeball", shakes = 3, caught = false, onShake } = {}) {
      const inAR = env.isInAR();
      const wildGrp = env.getWildGrp();
      const camPos = env.getCamPos ? env.getCamPos() : null;
      const iconUrl = BALL_ICONS[ballId] || BALL_ICONS.pokeball;
      if (global.BattleSFX) global.BattleSFX.ballThrow();

      let ball3D = null;
      let ball2D = null;
      let targetGround = null;

      if (inAR && wildGrp) {
        targetGround = wildGrp.position.clone().add(new THREE.Vector3(0, 0.08, 0));
        const from = camPos
          ? new THREE.Vector3(camPos.x, camPos.y - 0.25, camPos.z)
          : targetGround.clone().add(new THREE.Vector3(0, 0.4, 1.3));
        ball3D = spawnBall3D(from, targetGround, "ball-capture", ballId);
      } else if (env.stageEl) {
        ball2D = document.createElement("img");
        ball2D.src = iconUrl;
        ball2D.className = "vfx-cap-ball-2d fly";
        env.stageEl.appendChild(ball2D);
      }

      // 1. Vuelo de la Poké Ball hasta el Pokémon salvaje
      await new Promise((r) => setTimeout(r, 560));

      // 2. Destello blanco y absorción del Pokémon salvaje dentro de la bola
      if (ball3D) { ball3D.capPhase = "drop"; ball3D.capPhaseT = 0; }
      state.wildCapture = { active: true, hidden: false, t: 0, dur: 0.32 };
      if (!inAR && env.wildImg) {
        env.wildImg.style.transition = "transform 0.30s ease-in, filter 0.14s";
        env.wildImg.style.filter = "brightness(4) saturate(0)";
        env.wildImg.style.transform = "scale(0.05)";
      }
      await new Promise((r) => setTimeout(r, 340));
      state.wildCapture.hidden = true;
      if (!inAR && env.wildImg) {
        env.wildImg.style.opacity = "0";
      }
      if (ball2D) {
        ball2D.classList.remove("fly");
        ball2D.classList.add("landed");
      }
      await new Promise((r) => setTimeout(r, 260));

      // 3. Sacudidas (1..3)
      const totalShakes = Math.max(1, Math.min(3, shakes || 1));
      for (let i = 1; i <= totalShakes; i++) {
        if (global.BattleSFX) global.BattleSFX.ballShake();
        if (typeof onShake === "function") onShake(i);
        if (ball3D) {
          ball3D.capPhase = "shake";
          ball3D.capPhaseT = 0;
          ball3D.capShakeDir = i % 2 === 1 ? 1 : -1;
        }
        if (ball2D) {
          ball2D.classList.remove("shake");
          void ball2D.offsetWidth;
          ball2D.classList.add("shake");
        }
        await new Promise((r) => setTimeout(r, 700));
      }

      // 4. Resultado: ¡Capturado (3 estrellas doradas)! o ¡Se escapó!
      if (caught) {
        if (global.BattleSFX) global.BattleSFX.caught();
        if (ball3D && targetGround) {
          ball3D.capPhase = "caught";
          ball3D.mats[0].color.setHex(0xb8c2cc); // Click oscuro clásico al cerrar la captura
          spawnCaptureStars3D(targetGround, camPos);
        }
        if (ball2D) {
          ball2D.classList.remove("shake");
          ball2D.classList.add("caught");
          spawnCaptureStars2D(ball2D);
        }
        await new Promise((r) => setTimeout(r, 1150));
        if (ball3D) dispose3DItem(ball3D);
        if (ball2D) ball2D.remove();
      } else {
        if (ball3D) dispose3DItem(ball3D);
        if (ball2D) ball2D.remove();
        state.wildCapture = { active: false, hidden: false, t: 0, dur: 0.32 };
        if (!inAR && env.wildImg) {
          env.wildImg.style.transition = "transform 0.28s ease-out, opacity 0.2s";
          env.wildImg.style.opacity = "1";
          env.wildImg.style.transform = "scale(1)";
          env.wildImg.style.filter = "brightness(3) saturate(0)";
          setTimeout(() => {
            if (env.wildImg) {
              env.wildImg.style.filter = "url(#tint)";
              env.wildImg.style.transition = "";
            }
          }, 260);
        }
        setTint("wild", "#ffffff", 0.85, 0.30);
        await new Promise((r) => setTimeout(r, 340));
      }
    }

    function spawnBall2D(mode) {
      const stage = env.stageEl;
      if (!stage) return;
      const el = document.createElement("img");
      el.src = "assets/ui/icon-pokeball.png?v=3";
      el.className = mode === "ball-throw" ? "vfx-ball-2d throw" : "vfx-ball-2d return";
      stage.appendChild(el);
      setTimeout(() => el.remove(), mode === "ball-throw" ? 1380 : 650);
    }

    // Retirar Pokémon: se vuelve blanco, se encoge y sale la Poké Ball de vuelta al jugador
    async function playRecall() {
      const inAR = env.isInAR();
      const allyGrp = env.getAllyGrp();
      const camPos = env.getCamPos ? env.getCamPos() : null;
      state.playerRecall = { active: true, t: 0, dur: 0.36, done: false };
      if (!inAR && env.allyImg) {
        env.allyImg.style.transition = "transform 0.34s ease-in, filter 0.15s";
        env.allyImg.style.filter = "brightness(4) saturate(0)";
        env.allyImg.style.transform = "scale(0.05)";
      }
      await new Promise((r) => setTimeout(r, 360));
      state.playerRecall.done = true;
      if (inAR && allyGrp) {
        const from = allyGrp.position.clone().add(new THREE.Vector3(0, 0.2, 0));
        const to = camPos
          ? new THREE.Vector3(camPos.x, camPos.y - 0.25, camPos.z)
          : from.clone().add(new THREE.Vector3(0, 0.3, 1.2));
        spawnBall3D(from, to, "ball-return");
      } else {
        spawnBall2D("ball-return");
      }
      await new Promise((r) => setTimeout(r, 640));
      if (!inAR && env.allyImg) {
        env.allyImg.style.transition = "";
        env.allyImg.style.opacity = "0";
      }
    }

    // Enviar Pokémon: lanza Poké Ball → se agita → destello → libera sprite
    async function playSendOut(onRelease) {
      if (global.BattleSFX) global.BattleSFX.ballThrow();
      const inAR = env.isInAR();
      const allyGrp = env.getAllyGrp();
      const camPos = env.getCamPos ? env.getCamPos() : null;
      if (inAR && allyGrp) {
        const to = allyGrp.position.clone().add(new THREE.Vector3(0, 0.08, 0));
        const from = camPos
          ? new THREE.Vector3(camPos.x, camPos.y - 0.25, camPos.z)
          : to.clone().add(new THREE.Vector3(0, 0.4, 1.1));
        spawnBall3D(from, to, "ball-throw");
      } else {
        spawnBall2D("ball-throw");
      }
      // Espera vuelo + agitación extendida de la Poké Ball antes de liberar al Pokémon
      await new Promise((r) => setTimeout(r, 1300));
      resetSpriteFx("player");
      if (typeof onRelease === "function") onRelease();
      setTint("player", "#ffffff", 0.75, 0.28);
    }

    async function playMove({ who, move, hit, damage, eff = 1 }) {
      const foeWho = who === "player" ? "wild" : "player";
      const inAR = env.isInAR();
      const wildGrp = env.getWildGrp();
      const allyGrp = env.getAllyGrp();
      const missSide = hit ? 0 : (Math.random() < 0.5 ? 1 : -1);

      const playImpactSfx = () => {
        if (!global.BattleSFX) return;
        if (!hit) { global.BattleSFX.miss(); return; }
        if (damage > 0) {
          if (eff >= 2) global.BattleSFX.superHit();
          else if (eff <= 0.5) global.BattleSFX.weakHit();
          else global.BattleSFX.hit();
        }
      };

      if (move.cat === "physical") {
        state.jump = { active: true, who, t: 0, dur: 0.72, missSide };
        if (!inAR) triggerPhysical2D(who, !hit);
        await new Promise((r) => setTimeout(r, 380));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#ffffff", 0.65, 0.32);
        await new Promise((r) => setTimeout(r, 380));
      } else if (move.cat === "special") {
        const colors = getBeamColors(move.type);
        if (inAR && wildGrp && allyGrp) {
          const fromPos = who === "player" ? allyGrp.position : wildGrp.position;
          const toPos = who === "player" ? wildGrp.position : allyGrp.position;
          spawnParticleBeam3D(fromPos, toPos, colors, missSide);
        } else {
          spawnParticleBeam2D(who, colors, missSide);
        }
        await new Promise((r) => setTimeout(r, 340));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, colors[0], 0.44, 0.78);
        await new Promise((r) => setTimeout(r, 560));
      } else if (move.statEffect && hit) {
        const isBuff = move.statEffect.delta > 0;
        if (global.BattleSFX) {
          if (isBuff) global.BattleSFX.buff();
          else global.BattleSFX.debuff();
        }
        const targetWho = move.statEffect.target === "self" ? who : foeWho;
        const tintHex = isBuff ? "#ef4444" : "#3b82f6";
        if (inAR && wildGrp && allyGrp) {
          const pos = targetWho === "wild" ? wildGrp.position : allyGrp.position;
          spawnArrows3D(pos, isBuff);
        } else {
          spawnArrows2D(targetWho, isBuff);
        }
        setTint(targetWho, tintHex, 0.38, 0.92);
        await new Promise((r) => setTimeout(r, 780));
      } else if (move.statusEffect && hit) {
        if (global.BattleSFX) global.BattleSFX.debuff();
        const stCol = { PAR: "#facc15", BRN: "#f97316", PSN: "#a855f7", SLP: "#94a3b8" }[move.statusEffect.status] || "#e5e7eb";
        setTint(foeWho, stCol, 0.55, 0.72);
        await new Promise((r) => setTimeout(r, 640));
      } else if (!hit) {
        if (global.BattleSFX) global.BattleSFX.miss();
      }
    }

    function update3D(dt, camPos, wildGrp, allyGrp, wildSpr, allySpr) {
      let wildJumpOffset = [0, 0, 0];
      let allyJumpOffset = [0, 0, 0];
      if (state.jump.active) {
        state.jump.t += dt;
        const u = Math.min(1, state.jump.t / state.jump.dur);
        const strike = u < 0.52 ? u / 0.52 : (1 - u) / 0.48;
        const arcY = Math.sin(u * Math.PI) * 0.42;
        if (wildGrp && allyGrp) {
          const from = state.jump.who === "player" ? allyGrp.position : wildGrp.position;
          const to = state.jump.who === "player" ? wildGrp.position : allyGrp.position;
          let dx = (to.x - from.x) * 0.74 * strike;
          let dz = (to.z - from.z) * 0.74 * strike;
          if (state.jump.missSide) {
            const len = Math.hypot(to.x - from.x, to.z - from.z) || 1;
            const px = -(to.z - from.z) / len;
            const pz = (to.x - from.x) / len;
            dx += px * 0.85 * state.jump.missSide * strike;
            dz += pz * 0.85 * state.jump.missSide * strike;
          }
          if (state.jump.who === "player") allyJumpOffset = [dx, arcY, dz];
          else wildJumpOffset = [dx, arcY, dz];
        }
        if (u >= 1) state.jump.active = false;
      }

      const applyTint = (slot, sprMesh) => {
        if (!sprMesh || !sprMesh.material || !sprMesh.material.uniforms) return;
        const u = sprMesh.material.uniforms;
        if (slot.amt > 0) {
          slot.t += dt;
          const p = Math.min(1, slot.t / slot.dur);
          const fade = Math.sin((1 - p) * Math.PI * 0.5);
          u.uTintColor.value.setRGB(slot.color[0], slot.color[1], slot.color[2]);
          u.uTintAmt.value = slot.amt * fade;
          if (p >= 1) slot.amt = 0;
        } else {
          u.uTintAmt.value = 0;
        }
      };
      applyTint(state.wildTint, wildSpr);
      applyTint(state.playerTint, allySpr);

      for (let i = active3D.length - 1; i >= 0; i--) {
        const it = active3D[i];
        it.age += dt;
        if (it.age < 0) { it.obj.visible = false; continue; }
        it.obj.visible = true;
        if (it.age >= it.life) {
          if (fxGrp) fxGrp.remove(it.obj);
          it.mats.forEach((m) => m.dispose());
          it.geos.forEach((g) => g.dispose());
          active3D.splice(i, 1);
          continue;
        }
        const u = it.age / it.life;
        if (it.kind === "beam-part") {
          it.obj.position.lerpVectors(it.start, it.end, Math.min(1, u * 1.15));
          const envRad = Math.sin(u * Math.PI) * it.swirlRad;
          const ang = it.swirlAng + u * 9;
          it.obj.position.x += Math.cos(ang) * envRad;
          it.obj.position.y += Math.sin(ang) * envRad;
          const sc = u > 0.78 ? 1 + (u - 0.78) * 3.2 : 0.7 + u * 0.5;
          it.obj.scale.set(sc, sc, 1);
          it.mats[0].opacity = u > 0.75 ? (1 - (u - 0.75) / 0.25) * 0.95 : 0.95;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "arrow") {
          it.obj.position.y += it.vy * dt;
          it.mats[0].opacity = (1 - u) * 0.95;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "ball-throw") {
          // 0..0.48: arco parabólico desde el jugador al piso; 0.48..1.0: se agita antes de abrirse
          if (u < 0.48) {
            const p = u / 0.48;
            it.obj.position.lerpVectors(it.start, it.end, p);
            it.obj.position.y += Math.sin(p * Math.PI) * 0.42;
            it.obj.rotation.z = p * Math.PI * 2;
          } else {
            const p = (u - 0.48) / 0.52;
            it.obj.position.copy(it.end);
            it.obj.position.y += Math.abs(Math.sin(p * Math.PI * 3)) * 0.04;
            it.obj.rotation.z = Math.sin(p * Math.PI * 5) * 0.45;
            if (p > 0.8) it.mats[0].opacity = (1 - (p - 0.8) / 0.2);
          }
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "ball-return") {
          it.obj.position.lerpVectors(it.start, it.end, u);
          it.obj.position.y += Math.sin(u * Math.PI) * 0.28;
          it.obj.rotation.z = -u * Math.PI * 3;
          it.mats[0].opacity = u > 0.75 ? (1 - (u - 0.75) / 0.25) : 1;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "ball-capture") {
          it.capPhaseT += dt;
          if (it.capPhase === "fly") {
            const p = Math.min(1, it.capPhaseT / 0.54);
            const impactPos = it.end.clone().add(new THREE.Vector3(0, 0.34, 0));
            it.obj.position.lerpVectors(it.start, impactPos, p);
            it.obj.position.y += Math.sin(p * Math.PI) * 0.46;
            it.obj.rotation.z = p * Math.PI * 2.5;
          } else if (it.capPhase === "drop") {
            const p = Math.min(1, it.capPhaseT / 0.45);
            const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 0.14;
            it.obj.position.set(it.end.x, it.end.y + (1 - p) * 0.32 + bounce, it.end.z);
            it.obj.rotation.z = 0;
          } else if (it.capPhase === "shake") {
            const p = Math.min(1, it.capPhaseT / 0.56);
            it.obj.position.copy(it.end);
            it.obj.position.y += Math.sin(p * Math.PI) * 0.03;
            it.obj.rotation.z = Math.sin(p * Math.PI * 2) * 0.52 * (it.capShakeDir || 1);
          } else if (it.capPhase === "caught") {
            it.obj.position.copy(it.end);
            it.obj.rotation.z = 0;
          }
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "cap-star") {
          it.obj.position.x += it.vx * dt;
          it.obj.position.y += it.vy * dt;
          it.obj.position.z += it.vz * dt;
          it.vy -= 1.25 * dt; // gravedad suave para arco clásico de las 3 estrellas
          it.obj.rotation.z += dt * 4.5;
          const sc = u < 0.25 ? 0.5 + (u / 0.25) * 0.7 : 1.2 - (u - 0.25) * 0.6;
          it.obj.scale.set(sc, sc, 1);
          it.mats[0].opacity = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        }
      }

      // Compute faint clip & recall/capture shrink/flash states
      let wildClipY = 0, allyClipY = 0, allyRecallScale = 1, allyRecallFlash = 0;
      let wildCaptureScale = 1, wildCaptureFlash = 0;
      if (state.wildFaint.active) {
        state.wildFaint.t = Math.min(state.wildFaint.dur, state.wildFaint.t + dt);
        wildClipY = state.wildFaint.t / state.wildFaint.dur;
      }
      if (state.playerFaint.active) {
        state.playerFaint.t = Math.min(state.playerFaint.dur, state.playerFaint.t + dt);
        allyClipY = state.playerFaint.t / state.playerFaint.dur;
      }
      if (state.playerRecall.active) {
        state.playerRecall.t = Math.min(state.playerRecall.dur, state.playerRecall.t + dt);
        const rU = state.playerRecall.t / state.playerRecall.dur;
        allyRecallScale = Math.max(0.01, 1 - rU);
        allyRecallFlash = 1;
      }
      if (state.wildCapture.active) {
        state.wildCapture.t = Math.min(state.wildCapture.dur, state.wildCapture.t + dt);
        const cU = state.wildCapture.t / state.wildCapture.dur;
        wildCaptureScale = state.wildCapture.hidden ? 0.001 : Math.max(0.01, 1 - cU);
        wildCaptureFlash = 1;
      }

      return {
        wildJumpOffset, allyJumpOffset,
        wildClipY, allyClipY,
        allyRecallScale, allyRecallFlash,
        wildCaptureScale, wildCaptureFlash,
      };
    }

    return { playMove, playFaint, playRecall, playSendOut, playWildCapture, resetSpriteFx, update3D, getBeamColors };
  }

  global.BattleVFX = { createBattleVFX, getBeamColors, TYPE_BEAM_COLORS };
})(window);
