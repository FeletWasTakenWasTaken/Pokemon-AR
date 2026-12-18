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

  function makeGlowTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0.0, "rgba(255,255,255,1)");
    g.addColorStop(0.42, "rgba(255,255,255,0.98)");
    g.addColorStop(0.68, "rgba(210,242,255,0.72)");
    g.addColorStop(0.88, "rgba(180,230,255,0.22)");
    g.addColorStop(1.0, "rgba(180,230,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeRayTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 16;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 8, 64, 8);
    g.addColorStop(0.0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.5, "rgba(224,248,255,0.75)");
    g.addColorStop(1.0, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 5);
    x.lineTo(64, 1);
    x.lineTo(64, 15);
    x.lineTo(0, 11);
    x.closePath();
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeRockCanvas() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      "....oooooo......",
      "..ooLLLLddoo....",
      ".oLLLLLLddddo...",
      ".oLLMMMMdddddo..",
      "oLMMMMMMddddddo.",
      "oMMMMMMMddKKddo.",
      "oMMddMMMddKKddo.",
      "oMdddddddKKKKdo.",
      ".oddddddKKKKKdo.",
      ".odddKKKKKKKKo..",
      "..oKKKKKKKddo...",
      "...ooooooooo....",
    ];
    const pal = { o: "#291c12", L: "#d6b894", M: "#a68460", d: "#78583c", K: "#4f3825" };
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length; col++) {
        const ch = rows[r][col];
        if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(col, r + 2, 1, 1); }
      }
    }
    return c;
  }

  function makeSlashCanvas() {
    const c = document.createElement("canvas");
    c.width = 32; c.height = 32;
    const x = c.getContext("2d");
    x.strokeStyle = "rgba(255,255,255,0.45)";
    x.lineWidth = 6;
    x.lineCap = "round";
    x.beginPath(); x.moveTo(4, 28); x.quadraticCurveTo(14, 14, 28, 4); x.stroke();
    x.strokeStyle = "#ffffff";
    x.lineWidth = 2.6;
    x.beginPath(); x.moveTo(4, 28); x.quadraticCurveTo(14, 14, 28, 4); x.stroke();
    return c;
  }

  function makeFangCanvas(isTop) {
    const c = document.createElement("canvas");
    c.width = 32; c.height = 16;
    const x = c.getContext("2d");
    const drawTooth = (cx, h) => {
      x.fillStyle = "#111827";
      x.beginPath();
      if (isTop) { x.moveTo(cx - 5, 0); x.lineTo(cx + 5, 0); x.lineTo(cx, h + 1); }
      else { x.moveTo(cx - 5, 16); x.lineTo(cx + 5, 16); x.lineTo(cx, 15 - h); }
      x.closePath(); x.fill();
      x.fillStyle = "#f8fafc";
      x.beginPath();
      if (isTop) { x.moveTo(cx - 3.2, 1); x.lineTo(cx + 3.2, 1); x.lineTo(cx, h - 1); }
      else { x.moveTo(cx - 3.2, 15); x.lineTo(cx + 3.2, 15); x.lineTo(cx, 17 - h); }
      x.closePath(); x.fill();
    };
    drawTooth(6, 13);
    drawTooth(16, 10);
    drawTooth(26, 13);
    return c;
  }

  function makeBoltCanvas() {
    const c = document.createElement("canvas");
    c.width = 24; c.height = 48;
    const x = c.getContext("2d");
    x.strokeStyle = "#ca8a04";
    x.lineWidth = 6;
    x.lineJoin = "miter";
    x.beginPath();
    x.moveTo(15, 1); x.lineTo(6, 18); x.lineTo(14, 20); x.lineTo(5, 36); x.lineTo(13, 37); x.lineTo(9, 47);
    x.stroke();
    x.strokeStyle = "#fef08a";
    x.lineWidth = 3;
    x.stroke();
    x.strokeStyle = "#ffffff";
    x.lineWidth = 1.4;
    x.stroke();
    return c;
  }

  function makeFlameCanvas() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      ".......r........",
      "......rrr.......",
      ".....rrOrr......",
      "....rrOOrr......",
      "...rrOOYOr......",
      "...rOOYYOr......",
      "..rrOYYYYrr.....",
      "..rOOYWWYOr.....",
      "..rOOYWWYOr.....",
      "..rOOYYYYOr.....",
      "...rOOOOOr......",
      "....rrrrr.......",
    ];
    const pal = { r: "#ef4444", O: "#f97316", Y: "#facc15", W: "#fef9c3" };
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length; col++) {
        const ch = rows[r][col];
        if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(col, r + 2, 1, 1); }
      }
    }
    return c;
  }

  const MOVE_VFX_GROUPS = {
    drain: new Set(["absorb", "mega-drain", "giga-drain", "leech-life", "drain-punch", "draining-kiss", "horn-leech", "dream-eater", "parabolic-charge", "oblivion-wing"]),
    rollout: new Set(["rollout", "ice-ball"]),
    rockfall: new Set(["rock-throw", "rock-slide", "rock-blast", "rock-tomb", "stone-edge", "power-gem", "ancient-power", "smack-down", "head-smash", "stealth-rock", "rock-wrecker"]),
    slash: new Set(["scratch", "slash", "cut", "fury-swipes", "metal-claw", "shadow-claw", "night-slash", "x-scissor", "leaf-blade", "psycho-cut", "air-slash", "dragon-claw", "razor-shell", "cross-poison", "crush-claw", "false-swipe", "aerial-ace", "fury-cutter", "razor-leaf"]),
    bite: new Set(["bite", "crunch", "fire-fang", "ice-fang", "thunder-fang", "poison-fang", "psychic-fangs", "hyper-fang", "super-fang", "bug-bite"]),
    lightning: new Set(["thunder-shock", "thunderbolt", "thunder", "spark", "discharge", "wild-charge", "volt-tackle", "charge-beam", "shock-wave", "thunder-wave", "nuzzle", "zing-zap", "electroweb"]),
    quake: new Set(["earthquake", "magnitude", "bulldoze", "earth-power", "mud-shot", "mud-slap", "mud-bomb", "sand-tomb", "dig", "fissure", "stomping-tantrum", "high-horsepower", "rock-smash"]),
    wind: new Set(["gust", "wing-attack", "air-cutter", "hurricane", "twister", "razor-wind", "whirlwind", "leaf-storm", "petal-blizzard", "icy-wind", "blizzard", "powder-snow", "silver-wind", "ominous-wind"]),
    fire: new Set(["ember", "flamethrower", "fire-blast", "flame-charge", "flame-wheel", "fire-spin", "incinerate", "heat-wave", "lava-plume", "will-o-wisp", "flare-blitz", "blaze-kick", "fire-punch"]),
  };

  function classifyMoveVfx(move) {
    if (!move) return "physical";
    const slug = String(move.slug || "").toLowerCase();
    if (move.drain > 0 || MOVE_VFX_GROUPS.drain.has(slug)) return "drain";
    if (MOVE_VFX_GROUPS.rollout.has(slug)) return "rollout";
    if (MOVE_VFX_GROUPS.rockfall.has(slug)) return "rockfall";
    if (MOVE_VFX_GROUPS.slash.has(slug)) return "slash";
    if (MOVE_VFX_GROUPS.bite.has(slug)) return "bite";
    if (MOVE_VFX_GROUPS.lightning.has(slug)) return "lightning";
    if (MOVE_VFX_GROUPS.quake.has(slug)) return "quake";
    if (MOVE_VFX_GROUPS.wind.has(slug)) return "wind";
    if (MOVE_VFX_GROUPS.fire.has(slug)) return "fire";
    return move.cat || "physical";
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
    let upTex = null, downTex = null, orbTex = null, starTex = null, glowTex = null, rayTex = null;
    let rockTex = null, slashTex = null, fangTopTex = null, fangBotTex = null, boltTex = null, flameTex = null;
    let subFrontTex = null, subBackTex = null, wildSubMesh = null, allySubMesh = null;
    let starDataUrl = null, rockDataUrl = null, boltDataUrl = null, flameDataUrl = null;
    let ballSheetImg = null;
    let ballSheetReady = false;
    const pendingBallClones = [];
    const active3D = [];

    // Gen 4 (DPPt/HGSS) 28-Poké-Ball × 32-frame spritesheet (normalized UVs: works at any resolution)
    const BALL_SHEET_URL = "assets/ui/pokeballs-sheet.png?v=4";
    const BALL_SHEET_COLS = 28;
    const BALL_SHEET_ROWS = 32;

    // Eagerly preload the spritesheet at startup so the very first throw/capture is instant & visible
    const _preloadBallSheet = new Image();
    _preloadBallSheet.crossOrigin = "anonymous";
    _preloadBallSheet.onload = () => {
      ballSheetImg = _preloadBallSheet;
      ballSheetReady = true;
      for (const t of pendingBallClones) {
        t.image = _preloadBallSheet;
        t.needsUpdate = true;
      }
      pendingBallClones.length = 0;
    };
    _preloadBallSheet.src = BALL_SHEET_URL;
    const BALL_COLS = {
      pokeball: 0, greatball: 1, ultraball: 2, masterball: 3,
      premierball: 4, cherishball: 5, luxuryball: 6, nestball: 7,
      netball: 8, diveball: 9, repeatball: 10, timerball: 11,
      safariball: 12, quickball: 13, duskball: 14, healball: 15,
      beastball: 16, gsball: 17, fastball: 18, lureball: 19,
      levelball: 20, heavyball: 21, loveball: 22, friendball: 23,
      moonball: 24, parkball: 25, sportball: 26, dreamball: 27,
    };

    function getBallCol(ballId) {
      const key = String(ballId || "pokeball").toLowerCase().replace(/[\s_-]+/g, "");
      return BALL_COLS[key] !== undefined ? BALL_COLS[key] : 0;
    }

    function setBallSheetRow3D(item, row) {
      if (!item || !item.sheetTex) return;
      const r = Math.max(0, Math.min(BALL_SHEET_ROWS - 1, Math.floor(row)));
      if (item.sheetRow === r) return;
      item.sheetRow = r;
      item.sheetTex.offset.set(
        item.ballCol / BALL_SHEET_COLS,
        (BALL_SHEET_ROWS - 1 - r) / BALL_SHEET_ROWS
      );
    }

    function setSheetFrame2D(el, col, row) {
      if (!el) return;
      const c = Math.max(0, Math.min(BALL_SHEET_COLS - 1, col));
      const r = Math.max(0, Math.min(BALL_SHEET_ROWS - 1, Math.floor(row)));
      const xPct = (c / (BALL_SHEET_COLS - 1)) * 100;
      const yPct = (r / (BALL_SHEET_ROWS - 1)) * 100;
      el.style.backgroundPosition = `${xPct}% ${yPct}%`;
    }

    function animateSheet2D(el, col, startRow, endRow, durMs, loop = false) {
      if (!el) return () => {};
      const count = Math.max(1, endRow - startRow + 1);
      let stopped = false;
      const t0 = performance.now();
      const tick = (now) => {
        if (stopped || !el.isConnected) return;
        const elapsed = now - t0;
        let idx;
        if (loop) {
          idx = Math.floor((elapsed / Math.max(1, durMs)) * count) % count;
        } else {
          const p = Math.min(0.9999, elapsed / Math.max(1, durMs));
          idx = Math.floor(p * count);
        }
        setSheetFrame2D(el, col, startRow + idx);
        if (loop || elapsed < durMs) requestAnimationFrame(tick);
      };
      setSheetFrame2D(el, col, startRow);
      requestAnimationFrame(tick);
      return () => { stopped = true; };
    }

    const state = {
      jump: { active: false, who: "player", t: 0, dur: 0.72, missSide: 0 },
      wildTint:   { color: [1, 1, 1], amt: 0, t: 0, dur: 0.78 },
      playerTint: { color: [1, 1, 1], amt: 0, t: 0, dur: 0.78 },
      wildFaint:   { active: false, t: 0, dur: 0.55, done: false },
      playerFaint: { active: false, t: 0, dur: 0.55, done: false },
      playerRecall: { active: false, t: 0, dur: 0.34, done: false },
      wildCapture: { active: false, hidden: false, t: 0, dur: 0.32 },
      allyEvo: { active: false, flash: 0, liftY: 0, centerY: 0.35, glowScale: 0, glowOpacity: 0 },
      wildSub: { active: false, amt: 0 },
      playerSub: { active: false, amt: 0 },
    };

    function getStarDataUrl() {
      if (!starDataUrl) starDataUrl = makeStarCanvas().toDataURL();
      return starDataUrl;
    }
    function getRockDataUrl() {
      if (!rockDataUrl) rockDataUrl = makeRockCanvas().toDataURL();
      return rockDataUrl;
    }
    function getBoltDataUrl() {
      if (!boltDataUrl) boltDataUrl = makeBoltCanvas().toDataURL();
      return boltDataUrl;
    }
    function getFlameDataUrl() {
      if (!flameDataUrl) flameDataUrl = makeFlameCanvas().toDataURL();
      return flameDataUrl;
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
        glowTex = makeGlowTexture();
        rayTex = makeRayTexture();
        const mkPxTex = (cv) => {
          const t = new THREE.CanvasTexture(cv);
          t.magFilter = t.minFilter = THREE.NearestFilter;
          t.generateMipmaps = false;
          return t;
        };
        rockTex = mkPxTex(makeRockCanvas());
        slashTex = new THREE.CanvasTexture(makeSlashCanvas());
        slashTex.magFilter = slashTex.minFilter = THREE.LinearFilter;
        slashTex.generateMipmaps = false;
        fangTopTex = mkPxTex(makeFangCanvas(true));
        fangBotTex = mkPxTex(makeFangCanvas(false));
        boltTex = mkPxTex(makeBoltCanvas());
        flameTex = mkPxTex(makeFlameCanvas());
        starTex = mkPxTex(makeStarCanvas());
        const loader = new THREE.TextureLoader();
        subFrontTex = loader.load("assets/ui/substitute-front.png?v=1");
        subFrontTex.magFilter = subFrontTex.minFilter = THREE.NearestFilter;
        subFrontTex.generateMipmaps = false;
        subBackTex = loader.load("assets/ui/substitute-back.png?v=1");
        subBackTex.magFilter = subBackTex.minFilter = THREE.NearestFilter;
        subBackTex.generateMipmaps = false;
        const mkSubMesh = (tex) => {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(0.40, 0.40).translate(0, 0.20, 0),
            new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
          );
          m.visible = false;
          m.renderOrder = 4;
          fxGrp.add(m);
          return m;
        };
        wildSubMesh = mkSubMesh(subFrontTex);
        allySubMesh = mkSubMesh(subBackTex);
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

    function setSubstitute(who, active) {
      const slot = who === "wild" ? state.wildSub : state.playerSub;
      slot.active = Boolean(active);
      const groundEl = who === "wild" ? env.wildGroundEl : env.allyGroundEl;
      if (groundEl) groundEl.classList.toggle("has-sub", slot.active);
    }

    function triggerRoll2D(who, missed) {
      const el = who === "player" ? env.allySpriteEl : env.wildSpriteEl;
      if (!el) return;
      const cls = missed
        ? (who === "player" ? "roll-ally-miss" : "roll-wild-miss")
        : (who === "player" ? "roll-ally" : "roll-wild");
      el.classList.remove("roll-ally", "roll-wild", "roll-ally-miss", "roll-wild-miss");
      void el.offsetWidth;
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 720);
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

    function easeOutBack(t) {
      const x = Math.max(0, Math.min(1, t));
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }

    function spawnBall3D(fromPos, toPos, mode, ballId = "pokeball") {
      if (!ensure3D()) return null;
      const col = getBallCol(ballId);
      const tex = new THREE.Texture(ballSheetReady ? ballSheetImg : undefined);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.repeat.set(1 / BALL_SHEET_COLS, 1 / BALL_SHEET_ROWS);
      tex.offset.set(col / BALL_SHEET_COLS, (BALL_SHEET_ROWS - 1) / BALL_SHEET_ROWS);
      if (ballSheetReady) {
        tex.needsUpdate = true;
      } else {
        pendingBallClones.push(tex);
      }
      // 14px ball inside 64px cell (~22%): 0.48m plane yields ~0.105m Poké Ball + full DPPt particle halo
      const geo = new THREE.PlaneGeometry(0.48, 0.48);
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const lightCol = env.getLightColor ? env.getLightColor() : null;
      if (lightCol) mat.color.copy(lightCol);
      const m = new THREE.Mesh(geo, mat);
      m.rotation.order = "YXZ"; // Exact same upright billboard perspective as Pokémon sprites
      m.renderOrder = 6;
      m.position.copy(fromPos);
      const camPos = env.getCamPos ? env.getCamPos() : null;
      if (camPos) {
        m.rotation.set(0, Math.atan2(camPos.x - fromPos.x, camPos.z - fromPos.z), 0);
      }
      fxGrp.add(m);
      const item = {
        kind: mode, // "ball-throw" | "ball-return" | "ball-capture"
        obj: m, mats: [mat], geos: [geo],
        sheetTex: tex, ballCol: col, sheetRow: 0,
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
      if (item.sheetTex) item.sheetTex.dispose();
      if (item.mats) item.mats.forEach((m) => m.dispose());
      if (item.geos) item.geos.forEach((g) => g.dispose());
    }

    // Animación completa de captura salvaje: vuelo → absorbe en blanco → 1..3 sacudidas → 3 estrellas doradas (o escape)
    async function playWildCapture({ ballId = "pokeball", shakes = 3, caught = false, onShake } = {}) {
      const inAR = env.isInAR();
      const wildGrp = env.getWildGrp();
      const camPos = env.getCamPos ? env.getCamPos() : null;
      const col = getBallCol(ballId);
      if (global.BattleSFX) global.BattleSFX.ballThrow();

      let ball3D = null;
      let ball2D = null;
      let stopSheet2D = null;
      let targetGround = null;

      if (inAR && wildGrp) {
        targetGround = wildGrp.position.clone().add(new THREE.Vector3(0, 0.08, 0));
        const from = camPos
          ? new THREE.Vector3(camPos.x, camPos.y - 0.25, camPos.z)
          : targetGround.clone().add(new THREE.Vector3(0, 0.4, 1.3));
        ball3D = spawnBall3D(from, targetGround, "ball-capture", ballId);
      } else if (env.stageEl) {
        ball2D = document.createElement("div");
        ball2D.className = "vfx-cap-ball-2d vfx-ball-sheet-2d fly";
        env.stageEl.appendChild(ball2D);
        stopSheet2D = animateSheet2D(ball2D, col, 0, 3, 240, true);
      }

      // 1. Vuelo de la Poké Ball hasta el Pokémon salvaje (~0.52 s, frames 0..3)
      await new Promise((r) => setTimeout(r, 520));

      // 2. Destello blanco y absorción del Pokémon salvaje dentro de la bola (~0.56 s, frames 4..14)
      if (ball3D) { ball3D.capPhase = "drop"; ball3D.capPhaseT = 0; }
      if (ball2D) {
        if (stopSheet2D) stopSheet2D();
        stopSheet2D = animateSheet2D(ball2D, col, 4, 14, 540, false);
      }
      state.wildCapture = { active: true, hidden: false, t: 0, dur: 0.34 };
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
      await new Promise((r) => setTimeout(r, 220));

      // 3. Sacudidas (1..3): izquierda -> derecha -> izquierda con easing backOut y botón iluminado (frames 15..19)
      const totalShakes = Math.max(1, Math.min(3, shakes || 1));
      for (let i = 1; i <= totalShakes; i++) {
        const isLeft = i % 2 === 1;
        if (global.BattleSFX) global.BattleSFX.ballShake();
        if (typeof onShake === "function") onShake(i);
        if (ball3D) {
          ball3D.capPhase = "shake";
          ball3D.capPhaseT = 0;
          ball3D.capShakeDir = isLeft ? 1 : -1;
        }
        if (ball2D) {
          if (stopSheet2D) stopSheet2D();
          stopSheet2D = animateSheet2D(ball2D, col, 15, 19, 640, false);
          ball2D.classList.remove("shake", "shake-left", "shake-right");
          void ball2D.offsetWidth;
          ball2D.classList.add(isLeft ? "shake-left" : "shake-right");
        }
        await new Promise((r) => setTimeout(r, 820));
      }

      // 4. Resultado: ¡Capturado (frames 27..31 + 3 estrellas doradas)! o ¡Se escapó (frames 20..26)!
      if (caught) {
        if (global.BattleSFX) global.BattleSFX.caught();
        if (ball3D && targetGround) {
          ball3D.capPhase = "caught";
          ball3D.capPhaseT = 0;
          spawnCaptureStars3D(targetGround, camPos);
        }
        if (ball2D) {
          if (stopSheet2D) stopSheet2D();
          stopSheet2D = animateSheet2D(ball2D, col, 27, 31, 680, false);
          ball2D.classList.remove("shake", "shake-left", "shake-right");
          ball2D.classList.add("caught");
          spawnCaptureStars2D(ball2D);
        }
        await new Promise((r) => setTimeout(r, 980));
        if (stopSheet2D) stopSheet2D();
        if (ball3D) dispose3DItem(ball3D);
        if (ball2D) ball2D.remove();
      } else {
        // Ball breaks open (frames 20..26) before wild Pokémon reappears
        if (ball3D) {
          ball3D.capPhase = "break";
          ball3D.capPhaseT = 0;
        }
        if (ball2D) {
          if (stopSheet2D) stopSheet2D();
          ball2D.classList.remove("shake", "shake-left", "shake-right");
          stopSheet2D = animateSheet2D(ball2D, col, 20, 26, 360, false);
        }
        await new Promise((r) => setTimeout(r, 160));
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
        await new Promise((r) => setTimeout(r, 220));
        if (stopSheet2D) stopSheet2D();
        if (ball3D) dispose3DItem(ball3D);
        if (ball2D) ball2D.remove();
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    function spawnBall2D(mode, ballId = "pokeball") {
      const stage = env.stageEl;
      if (!stage) return;
      const col = getBallCol(ballId);
      const el = document.createElement("div");
      el.className = mode === "ball-throw"
        ? "vfx-ball-2d vfx-ball-sheet-2d throw"
        : "vfx-ball-2d vfx-ball-sheet-2d return";
      stage.appendChild(el);
      let stop = animateSheet2D(el, col, 0, 3, 240, true);
      if (mode === "ball-throw") {
        setTimeout(() => {
          if (stop) stop();
          if (el.isConnected) stop = animateSheet2D(el, col, 4, 14, 680, false);
        }, 620);
      }
      setTimeout(() => {
        if (stop) stop();
        el.remove();
      }, mode === "ball-throw" ? 1380 : 650);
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

    // Animación cinemática de evolución (~6.4s, skippable al tocar la pantalla):
    // 1) Te mira → 2) Se vuelve blanco → 3) Emite luz que cubre todo el sprite →
    // 4) Se eleva (si no flota) y salen rayos de luz (cambio oculto de sprite) →
    // 5) Toda la luz desaparece de golpe + partículas rodean al evolucionado suspendido →
    // 6) Cuando se desvanecen las partículas, cae al piso con el polvo de siempre.
    async function playEvolution({
      isFloating = false,
      spriteHeightM = 0.7,
      facePlayer,
      loadEvolved,
      triggerLandingDrop,
      bindXRSkip,
    } = {}) {
      const inAR = env.isInAR();
      const allyGrp = env.getAllyGrp();
      const stage = env.stageEl;
      const allyWrap = env.allySpriteEl;
      const allyImg = env.allyImg;
      const liftTargetM = isFloating ? 0 : Math.max(0.28, Math.min(0.55, spriteHeightM * 0.55));
      const liftTargetPx = isFloating ? 0 : 54;
      const centerY = Math.max(0.24, spriteHeightM * 0.52);

      let skipped = false;
      let evolvedLoaded = false;
      let evoLoadPromise = null;
      let waitResolve = null;
      const evo3DItems = [];
      const evo2DEls = [];

      const ensureEvolvedLoaded = () => {
        if (!evoLoadPromise && typeof loadEvolved === "function") {
          evoLoadPromise = Promise.resolve(loadEvolved()).then(() => {
            evolvedLoaded = true;
          });
        }
        return evoLoadPromise || Promise.resolve();
      };

      const clearEvoLight = () => {
        for (let i = evo3DItems.length - 1; i >= 0; i--) {
          const it = evo3DItems[i];
          if (it.kind === "evo-glow" || it.kind === "evo-ray") {
            dispose3DItem(it);
            evo3DItems.splice(i, 1);
          }
        }
        for (let i = evo2DEls.length - 1; i >= 0; i--) {
          const el = evo2DEls[i];
          if (el.dataset.evoPart === "light") {
            el.remove();
            evo2DEls.splice(i, 1);
          }
        }
      };

      const clearAllEvoFx = () => {
        for (const it of evo3DItems) dispose3DItem(it);
        evo3DItems.length = 0;
        for (const el of evo2DEls) el.remove();
        evo2DEls.length = 0;
      };

      const onSkip = () => {
        if (skipped) return;
        skipped = true;
        if (waitResolve) {
          const r = waitResolve;
          waitResolve = null;
          r();
        }
      };

      let unbindXR = null;
      const armTimer = setTimeout(() => {
        window.addEventListener("pointerdown", onSkip, { passive: true });
        if (typeof bindXRSkip === "function") unbindXR = bindXRSkip(onSkip);
      }, 260);

      const cleanupListeners = () => {
        clearTimeout(armTimer);
        window.removeEventListener("pointerdown", onSkip);
        if (typeof unbindXR === "function") { unbindXR(); unbindXR = null; }
      };

      const sleepSkippable = (ms) => {
        if (skipped) return Promise.resolve();
        return new Promise((resolve) => {
          const id = setTimeout(() => {
            if (waitResolve === done) waitResolve = null;
            resolve();
          }, ms);
          const done = () => {
            clearTimeout(id);
            resolve();
          };
          waitResolve = done;
        });
      };

      const animateOver = (ms, stepFn) => {
        if (skipped) { stepFn(1); return Promise.resolve(); }
        return new Promise((resolve) => {
          const t0 = performance.now();
          let rafId = 0;
          const finish = () => {
            cancelAnimationFrame(rafId);
            if (waitResolve === finish) waitResolve = null;
            stepFn(1);
            resolve();
          };
          waitResolve = finish;
          const tick = (now) => {
            if (skipped) return finish();
            const u = Math.min(1, (now - t0) / ms);
            stepFn(u);
            if (u >= 1) return finish();
            rafId = requestAnimationFrame(tick);
          };
          rafId = requestAnimationFrame(tick);
        });
      };

      // Helpers 2D para luz, rayos y partículas de evolución
      let glow2D = null;
      const set2DLiftAndFlash = (liftPx, flashAmt) => {
        if (inAR) return;
        if (allyImg) {
          allyImg.style.transform = liftPx ? `translateY(${-liftPx.toFixed(1)}px)` : "";
          allyImg.style.filter = flashAmt > 0.02
            ? `brightness(${(1 + flashAmt * 5).toFixed(2)}) saturate(${(1 - flashAmt).toFixed(2)})`
            : "url(#tint)";
        }
        if (glow2D) {
          glow2D.style.transform = `translate(-50%, calc(-50% - ${liftPx.toFixed(1)}px)) scale(${glow2D.dataset.sc || 1})`;
        }
      };

      const spawnEvoGlow3D = () => {
        if (!inAR || !allyGrp || !ensure3D()) return null;
        const baseSz = Math.max(0.85, spriteHeightM * 1.9);
        const geo = new THREE.PlaneGeometry(baseSz, baseSz);
        const mat = new THREE.MeshBasicMaterial({
          map: glowTex, color: 0xffffff, transparent: true, opacity: 0,
          depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 8;
        m.position.set(allyGrp.position.x, allyGrp.position.y + centerY, allyGrp.position.z);
        fxGrp.add(m);
        const it = { kind: "evo-glow", obj: m, mats: [mat], geos: [geo], age: 0, life: 99 };
        active3D.push(it);
        evo3DItems.push(it);
        return it;
      };

      const spawnEvoRays = () => {
        if (inAR && allyGrp && ensure3D()) {
          const rayLen = Math.max(0.75, spriteHeightM * 1.65);
          const rayW = Math.max(0.14, spriteHeightM * 0.24);
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.2;
            const geo = new THREE.PlaneGeometry(rayLen, rayW).translate(rayLen * 0.5, 0, 0);
            const mat = new THREE.MeshBasicMaterial({
              map: rayTex, color: i % 2 === 0 ? 0xffffff : 0xbef2ff,
              transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
            });
            const m = new THREE.Mesh(geo, mat);
            m.rotation.order = "YXZ";
            m.renderOrder = 7;
            fxGrp.add(m);
            const it = {
              kind: "evo-ray", obj: m, mats: [mat], geos: [geo],
              baseAng: ang, spin: (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.35),
              age: 0, life: 99,
            };
            active3D.push(it);
            evo3DItems.push(it);
          }
        } else if (allyWrap) {
          for (let i = 0; i < 12; i++) {
            const r = document.createElement("span");
            r.className = "vfx-evo-ray-2d";
            r.dataset.evoPart = "light";
            r.style.setProperty("--ang", Math.round((i / 12) * 360) + "deg");
            r.style.animationDelay = (i * 55) + "ms";
            allyWrap.appendChild(r);
            evo2DEls.push(r);
          }
        }
      };

      const spawnEvoSparkles = () => {
        if (inAR && allyGrp && ensure3D()) {
          const rad = Math.max(0.22, spriteHeightM * 0.45);
          for (let i = 0; i < 22; i++) {
            const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.35;
            const yOff = centerY + state.allyEvo.liftY + (Math.random() - 0.5) * spriteHeightM * 0.85;
            const sz = 0.065 + Math.random() * 0.055;
            const geo = new THREE.PlaneGeometry(sz, sz);
            const mat = new THREE.MeshBasicMaterial({
              map: orbTex, color: i % 3 === 0 ? 0xfef08a : (i % 2 === 0 ? 0xffffff : 0xbae6fd),
              transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
            });
            const m = new THREE.Mesh(geo, mat);
            m.renderOrder = 8;
            m.position.set(
              allyGrp.position.x + Math.cos(ang) * rad * (0.5 + Math.random() * 0.6),
              allyGrp.position.y + yOff,
              allyGrp.position.z + Math.sin(ang) * rad * (0.5 + Math.random() * 0.6)
            );
            fxGrp.add(m);
            const it = {
              kind: "evo-spark", obj: m, mats: [mat], geos: [geo],
              vx: Math.cos(ang) * (0.14 + Math.random() * 0.16),
              vy: 0.06 + Math.random() * 0.14,
              vz: Math.sin(ang) * (0.14 + Math.random() * 0.16),
              age: 0, life: 1.05 + Math.random() * 0.25,
            };
            active3D.push(it);
            evo3DItems.push(it);
          }
        } else if (allyWrap) {
          for (let i = 0; i < 20; i++) {
            const ang = (i / 20) * Math.PI * 2 + Math.random() * 0.3;
            const dist = 36 + Math.random() * 44;
            const sp = document.createElement("span");
            sp.className = "vfx-evo-spark-2d";
            sp.dataset.evoPart = "spark";
            sp.style.setProperty("--sx", Math.round(Math.cos(ang) * dist) + "px");
            sp.style.setProperty("--sy", Math.round(Math.sin(ang) * dist - liftTargetPx) + "px");
            sp.style.top = (42 - liftTargetPx * 0.35) + "%";
            sp.style.background = i % 3 === 0 ? "#fef08a" : (i % 2 === 0 ? "#ffffff" : "#bae6fd");
            allyWrap.appendChild(sp);
            evo2DEls.push(sp);
          }
        }
      };

      state.allyEvo = { active: true, flash: 0, liftY: 0, centerY, glowScale: 0.1, glowOpacity: 0 };

      try {
        // 1. El Pokémon te mira (~0.7s)
        if (typeof facePlayer === "function") await facePlayer(true);
        await sleepSkippable(700);

        // 2. Se pone blanco (~0.8s)
        if (!skipped) {
          await animateOver(800, (u) => {
            state.allyEvo.flash = u;
            set2DLiftAndFlash(0, u);
          });
        }

        // 3. Empieza a emitir luz que cubre todo su sprite (~1.1s)
        if (!skipped) {
          spawnEvoGlow3D();
          if (!inAR && allyWrap) {
            glow2D = document.createElement("div");
            glow2D.className = "vfx-evo-glow-2d";
            glow2D.dataset.evoPart = "light";
            glow2D.dataset.sc = "0.2";
            allyWrap.appendChild(glow2D);
            evo2DEls.push(glow2D);
          }
          await animateOver(1100, (u) => {
            const ease = u * u * (3 - 2 * u);
            state.allyEvo.glowScale = 0.2 + ease * 1.15;
            state.allyEvo.glowOpacity = Math.min(1, ease * 1.1);
            if (glow2D) {
              glow2D.dataset.sc = (0.25 + ease * 1.15).toFixed(3);
              glow2D.style.opacity = String(Math.min(1, ease * 1.1));
              set2DLiftAndFlash(0, 1);
            }
          });
        }

        // 4. Se eleva (si no flota) y salen rayos de luz (~2.1s); a mitad de camino cambia el sprite oculto por la luz
        if (!skipped) {
          spawnEvoRays();
          let swapped = false;
          await animateOver(2100, (u) => {
            const ease = 1 - Math.pow(1 - u, 2);
            state.allyEvo.liftY = liftTargetM * ease;
            const pulse = 1.32 + Math.sin(u * Math.PI * 6) * 0.08;
            state.allyEvo.glowScale = pulse;
            state.allyEvo.glowOpacity = 1;
            if (glow2D) glow2D.dataset.sc = pulse.toFixed(3);
            set2DLiftAndFlash(liftTargetPx * ease, 1);
            if (!swapped && u >= 0.45) {
              swapped = true;
              ensureEvolvedLoaded();
            }
          });
        }

        // Asegurar que el sprite evolucionado esté listo antes de apagar la luz
        await ensureEvolvedLoaded();

        if (!skipped) {
          // 5. Toda la luz desaparece de golpe + pequeñas partículas rodean al evolucionado suspendido (~1.15s)
          clearEvoLight();
          state.allyEvo.glowOpacity = 0;
          spawnEvoSparkles();
          if (global.BattleSFX) global.BattleSFX.levelUp();

          await animateOver(320, (u) => {
            const fl = 1 - u;
            state.allyEvo.flash = fl;
            set2DLiftAndFlash(liftTargetPx, fl);
          });
          // Queda suspendido en el aire hasta que las partículas se desvanecen
          await sleepSkippable(830);
        }

        // 6. Cae al piso con las mismas partículas de polvo de siempre (si no flota)
        clearAllEvoFx();
        state.allyEvo = { active: false, flash: 0, liftY: 0, centerY, glowScale: 0, glowOpacity: 0 };

        if (!isFloating) {
          if (inAR) {
            if (typeof triggerLandingDrop === "function") triggerLandingDrop(skipped ? Math.min(0.28, liftTargetM) : liftTargetM);
            await new Promise((r) => setTimeout(r, skipped ? 280 : 620));
          } else if (allyImg) {
            allyImg.style.transition = "transform 0.34s cubic-bezier(.55,.06,.68,.19)";
            allyImg.style.transform = "translateY(0px)";
            allyImg.style.filter = "url(#tint)";
            await new Promise((r) => setTimeout(r, 340));
            allyImg.style.transition = "";
            if (allyWrap) {
              allyWrap.classList.add("evo-land-squash");
              setTimeout(() => allyWrap.classList.remove("evo-land-squash"), 240);
            }
          }
        } else if (!inAR && allyImg) {
          allyImg.style.transform = "";
          allyImg.style.filter = "url(#tint)";
        }
      } finally {
        cleanupListeners();
        clearAllEvoFx();
        state.allyEvo = { active: false, flash: 0, liftY: 0, centerY, glowScale: 0, glowOpacity: 0 };
        if (!inAR && allyImg) {
          allyImg.style.transition = "";
          allyImg.style.transform = "";
          allyImg.style.filter = "url(#tint)";
        }
        if (typeof facePlayer === "function") await facePlayer(false);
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

    function missOffsetVec(fromPos, toPos, missSide, dist = 1.0) {
      const out = toPos.clone();
      if (!missSide) return out;
      const dx = toPos.x - fromPos.x, dz = toPos.z - fromPos.z;
      const len = Math.hypot(dx, dz) || 1;
      out.x += (-dz / len) * dist * missSide;
      out.z += (dx / len) * dist * missSide;
      return out;
    }

    function spawnRockfall3D(fromPos, toPos, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 1.0);
      for (let i = 0; i < 6; i++) {
        const sz = 0.16 + Math.random() * 0.11;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: rockTex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 6;
        const ox = (Math.random() - 0.5) * 0.42;
        const oz = (Math.random() - 0.5) * 0.42;
        m.position.set(target.x + ox, target.y + 1.25 + Math.random() * 0.35, target.z + oz);
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "rock-fall", obj: m, mats: [mat], geos: [geo],
          groundY: target.y + 0.06, vy: 0, spin: (Math.random() < 0.5 ? 1 : -1) * (4 + Math.random() * 4),
          age: -i * 0.075, life: 0.62,
        });
      }
    }

    function spawnRockfall2D(targetWho, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      const url = getRockDataUrl();
      for (let i = 0; i < 6; i++) {
        const el = document.createElement("img");
        el.src = url;
        el.className = "vfx-rock-2d";
        el.style.left = (22 + i * 11 + (missSide ? missSide * 65 : 0)) + "%";
        el.style.animationDelay = (i * 65) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 980);
      }
    }

    function spawnSlash3D(fromPos, toPos, colorHex, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 0.9);
      for (let i = 0; i < 3; i++) {
        const geo = new THREE.PlaneGeometry(0.55, 0.55);
        const mat = new THREE.MeshBasicMaterial({
          map: slashTex, color: i === 1 ? "#ffffff" : colorHex,
          transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 7;
        m.position.set(target.x + (i - 1) * 0.08, target.y + 0.34 + (i - 1) * 0.06, target.z);
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "slash-cut", obj: m, mats: [mat], geos: [geo],
          ang: -0.35 + (i % 2) * 0.7,
          age: -i * 0.08, life: 0.34,
        });
      }
    }

    function spawnSlash2D(targetWho, colorHex, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      for (let i = 0; i < 3; i++) {
        const el = document.createElement("span");
        el.className = "vfx-slash-2d";
        el.style.left = (50 + (i - 1) * 14 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.top = (42 + (i - 1) * 10) + "%";
        el.style.setProperty("--sl-col", i === 1 ? "#ffffff" : colorHex);
        el.style.setProperty("--sl-ang", (i % 2 === 0 ? -38 : 38) + "deg");
        el.style.animationDelay = (i * 80) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 580);
      }
    }

    function spawnBite3D(fromPos, toPos, colorHex, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 0.9);
      for (const isTop of [true, false]) {
        const geo = new THREE.PlaneGeometry(0.42, 0.22);
        const mat = new THREE.MeshBasicMaterial({
          map: isTop ? fangTopTex : fangBotTex, color: colorHex,
          transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 7;
        m.position.set(target.x, target.y + (isTop ? 0.62 : 0.08), target.z);
        fxGrp.add(m);
        active3D.push({
          kind: "fang-snap", obj: m, mats: [mat], geos: [geo],
          startY: target.y + (isTop ? 0.62 : 0.08),
          endY: target.y + (isTop ? 0.40 : 0.26),
          age: 0, life: 0.46,
        });
      }
    }

    function spawnBite2D(targetWho, colorHex, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      for (const side of ["top", "bot"]) {
        const el = document.createElement("span");
        el.className = "vfx-fang-2d " + side;
        el.style.left = (50 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.setProperty("--fg-col", colorHex);
        host.appendChild(el);
        setTimeout(() => el.remove(), 540);
      }
    }

    function spawnLightning3D(fromPos, toPos, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 1.0);
      for (let i = 0; i < 3; i++) {
        const geo = new THREE.PlaneGeometry(0.32, 1.05);
        const mat = new THREE.MeshBasicMaterial({
          map: boltTex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 7;
        m.position.set(target.x + (i - 1) * 0.14, target.y + 0.56, target.z);
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "bolt-strike", obj: m, mats: [mat], geos: [geo],
          age: -i * 0.11, life: 0.28,
        });
      }
    }

    function spawnLightning2D(targetWho, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      const url = getBoltDataUrl();
      for (let i = 0; i < 3; i++) {
        const el = document.createElement("img");
        el.src = url;
        el.className = "vfx-bolt-2d";
        el.style.left = (42 + i * 10 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.animationDelay = (i * 100) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 540);
      }
    }

    function spawnQuake3D(fromPos, toPos, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 1.0);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const r = 0.12 + Math.random() * 0.24;
        const sz = 0.11 + Math.random() * 0.09;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: rockTex, color: i % 2 === 0 ? "#d97706" : "#a16207",
          transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 6;
        m.position.set(target.x + Math.cos(ang) * r, target.y + 0.04, target.z + Math.sin(ang) * r);
        fxGrp.add(m);
        active3D.push({
          kind: "quake-chunk", obj: m, mats: [mat], geos: [geo],
          vx: Math.cos(ang) * (0.28 + Math.random() * 0.25),
          vy: 1.15 + Math.random() * 0.65,
          vz: Math.sin(ang) * (0.28 + Math.random() * 0.25),
          age: -Math.random() * 0.14, life: 0.68,
        });
      }
    }

    function spawnQuake2D(targetWho, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      const url = getRockDataUrl();
      host.classList.add("vfx-shake-2d");
      setTimeout(() => host.classList.remove("vfx-shake-2d"), 520);
      for (let i = 0; i < 8; i++) {
        const el = document.createElement("img");
        el.src = url;
        el.className = "vfx-quake-2d";
        el.style.left = (16 + i * 10 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.setProperty("--qx", Math.round((Math.random() - 0.5) * 60) + "px");
        el.style.setProperty("--qy", Math.round(-45 - Math.random() * 45) + "px");
        el.style.animationDelay = (i * 35) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 750);
      }
    }

    function spawnWind3D(fromPos, toPos, colors, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 1.0);
      for (let i = 0; i < 18; i++) {
        const sz = 0.09 + Math.random() * 0.07;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: orbTex, color: i % 2 === 0 ? colors[0] : colors[1],
          transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 6;
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "wind-vortex", obj: m, mats: [mat], geos: [geo],
          center: target.clone(), baseAng: (i / 18) * Math.PI * 2,
          rad: 0.16 + Math.random() * 0.22,
          age: -(i / 18) * 0.3, life: 0.65,
        });
      }
    }

    function spawnWind2D(targetWho, colors, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      for (let i = 0; i < 14; i++) {
        const el = document.createElement("span");
        el.className = "vfx-wind-2d";
        el.style.background = i % 2 === 0 ? colors[0] : colors[1];
        el.style.left = (25 + (i % 5) * 12 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.animationDelay = (i * 40) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 860);
      }
    }

    function spawnFlames3D(fromPos, toPos, missSide = 0) {
      if (!ensure3D()) return;
      const target = missOffsetVec(fromPos, toPos, missSide, 1.0);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const r = 0.08 + Math.random() * 0.24;
        const sz = 0.14 + Math.random() * 0.10;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: flameTex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 6;
        m.position.set(target.x + Math.cos(ang) * r, target.y + 0.06 + Math.random() * 0.2, target.z + Math.sin(ang) * r);
        m.visible = false;
        fxGrp.add(m);
        active3D.push({
          kind: "flame-rise", obj: m, mats: [mat], geos: [geo],
          vy: 0.48 + Math.random() * 0.32,
          age: -i * 0.04, life: 0.56,
        });
      }
    }

    function spawnFlames2D(targetWho, missSide = 0) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      const url = getFlameDataUrl();
      for (let i = 0; i < 10; i++) {
        const el = document.createElement("img");
        el.src = url;
        el.className = "vfx-flame-2d";
        el.style.left = (15 + i * 8 + (missSide ? missSide * 60 : 0)) + "%";
        el.style.animationDelay = (i * 45) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 820);
      }
    }

    async function playMove({ who, move, hit, damage, eff = 1 }) {
      const foeWho = who === "player" ? "wild" : "player";
      const inAR = env.isInAR();
      const wildGrp = env.getWildGrp();
      const allyGrp = env.getAllyGrp();
      const missSide = hit ? 0 : (Math.random() < 0.5 ? 1 : -1);
      const kind = classifyMoveVfx(move);
      const colors = getBeamColors(move.type);
      const fromPos = (inAR && wildGrp && allyGrp) ? (who === "player" ? allyGrp.position : wildGrp.position) : null;
      const toPos = (inAR && wildGrp && allyGrp) ? (who === "player" ? wildGrp.position : allyGrp.position) : null;

      const playImpactSfx = () => {
        if (!global.BattleSFX) return;
        if (!hit) { global.BattleSFX.miss(); return; }
        if (damage > 0) {
          if (eff >= 2) global.BattleSFX.superHit();
          else if (eff <= 0.5) global.BattleSFX.weakHit();
          else global.BattleSFX.hit();
        }
      };

      if (kind === "drain") {
        // Rayo de partículas en sentido opuesto: drena energía DEL rival HACIA el atacante
        const drainCols = move.type === "fairy" ? ["#ec4899", "#fbcfe8"] : ["#22c55e", "#bbf7d0"];
        if (fromPos && toPos) {
          spawnParticleBeam3D(toPos, fromPos, drainCols, missSide);
        } else {
          spawnParticleBeam2D(foeWho, drainCols, missSide);
        }
        await new Promise((r) => setTimeout(r, 340));
        playImpactSfx();
        if (hit && damage > 0) {
          setTint(foeWho, drainCols[0], 0.42, 0.55);
          setTint(who, "#4ade80", 0.36, 0.65);
        }
        await new Promise((r) => setTimeout(r, 560));
      } else if (kind === "rollout") {
        // Desenrollar: el Pokémon rueda rodando hacia el rival (o pasa de largo a un costado si falla)
        state.jump = { active: true, who, t: 0, dur: 0.68, missSide, spin: true };
        if (!inAR) triggerRoll2D(who, !hit);
        await new Promise((r) => setTimeout(r, 350));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#d97706", 0.50, 0.36);
        await new Promise((r) => setTimeout(r, 350));
      } else if (kind === "rockfall") {
        if (fromPos && toPos) spawnRockfall3D(fromPos, toPos, missSide);
        else spawnRockfall2D(foeWho, missSide);
        await new Promise((r) => setTimeout(r, 380));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#a16207", 0.50, 0.42);
        await new Promise((r) => setTimeout(r, 480));
      } else if (kind === "slash") {
        if (fromPos && toPos) spawnSlash3D(fromPos, toPos, colors[0], missSide);
        else spawnSlash2D(foeWho, colors[0], missSide);
        await new Promise((r) => setTimeout(r, 240));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#ffffff", 0.62, 0.32);
        await new Promise((r) => setTimeout(r, 380));
      } else if (kind === "bite") {
        const fangCol = move.type === "normal" || move.type === "dark" ? "#f8fafc" : colors[1];
        if (fromPos && toPos) spawnBite3D(fromPos, toPos, fangCol, missSide);
        else spawnBite2D(foeWho, fangCol, missSide);
        await new Promise((r) => setTimeout(r, 220));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, colors[0], 0.48, 0.36);
        await new Promise((r) => setTimeout(r, 380));
      } else if (kind === "lightning") {
        if (fromPos && toPos) spawnLightning3D(fromPos, toPos, missSide);
        else spawnLightning2D(foeWho, missSide);
        await new Promise((r) => setTimeout(r, 260));
        playImpactSfx();
        if (hit) setTint(foeWho, "#facc15", 0.62, 0.52);
        await new Promise((r) => setTimeout(r, 420));
      } else if (kind === "quake") {
        if (fromPos && toPos) spawnQuake3D(fromPos, toPos, missSide);
        else spawnQuake2D(foeWho, missSide);
        await new Promise((r) => setTimeout(r, 300));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#b45309", 0.46, 0.48);
        await new Promise((r) => setTimeout(r, 460));
      } else if (kind === "wind") {
        if (fromPos && toPos) spawnWind3D(fromPos, toPos, colors, missSide);
        else spawnWind2D(foeWho, colors, missSide);
        await new Promise((r) => setTimeout(r, 320));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, colors[1], 0.42, 0.52);
        await new Promise((r) => setTimeout(r, 460));
      } else if (kind === "fire") {
        if (fromPos && toPos) {
          spawnParticleBeam3D(fromPos, toPos, colors, missSide);
          spawnFlames3D(fromPos, toPos, missSide);
        } else {
          spawnParticleBeam2D(who, colors, missSide);
          spawnFlames2D(foeWho, missSide);
        }
        await new Promise((r) => setTimeout(r, 320));
        playImpactSfx();
        if (hit) setTint(foeWho, "#ef4444", 0.52, 0.68);
        await new Promise((r) => setTimeout(r, 520));
      } else if (move.cat === "physical") {
        state.jump = { active: true, who, t: 0, dur: 0.72, missSide };
        if (!inAR) triggerPhysical2D(who, !hit);
        await new Promise((r) => setTimeout(r, 380));
        playImpactSfx();
        if (hit && damage > 0) setTint(foeWho, "#ffffff", 0.65, 0.32);
        await new Promise((r) => setTimeout(r, 380));
      } else if (move.cat === "special") {
        if (fromPos && toPos) {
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
      let wildJumpRotZ = 0;
      let allyJumpRotZ = 0;
      if (state.jump.active) {
        state.jump.t += dt;
        const u = Math.min(1, state.jump.t / state.jump.dur);
        const strike = u < 0.52 ? u / 0.52 : (1 - u) / 0.48;
        const arcY = state.jump.spin ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.14 : Math.sin(u * Math.PI) * 0.42;
        const rotZ = state.jump.spin ? (state.jump.who === "player" ? -u * Math.PI * 4 : u * Math.PI * 4) : 0;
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
          if (state.jump.who === "player") { allyJumpOffset = [dx, arcY, dz]; allyJumpRotZ = rotZ; }
          else { wildJumpOffset = [dx, arcY, dz]; wildJumpRotZ = rotZ; }
        }
        if (u >= 1) state.jump.active = false;
      }

      // Peluche Sustituto 3D + retroceso suave del Pokémon detrás del muñeco
      state.wildSub.amt += ((state.wildSub.active ? 1 : 0) - state.wildSub.amt) * Math.min(1, dt * 10);
      state.playerSub.amt += ((state.playerSub.active ? 1 : 0) - state.playerSub.amt) * Math.min(1, dt * 10);
      let wildSubOffset = [0, 0, 0];
      let allySubOffset = [0, 0, 0];
      if (wildGrp && allyGrp) {
        const bx = wildGrp.position.x - allyGrp.position.x;
        const bz = wildGrp.position.z - allyGrp.position.z;
        const bLen = Math.hypot(bx, bz) || 1;
        const ux = bx / bLen, uz = bz / bLen; // de aliado hacia salvaje
        if (state.wildSub.amt > 0.01) {
          wildSubOffset = [ux * 0.52 * state.wildSub.amt, 0, uz * 0.52 * state.wildSub.amt];
        }
        if (state.playerSub.amt > 0.01) {
          allySubOffset = [-ux * 0.52 * state.playerSub.amt, 0, -uz * 0.52 * state.playerSub.amt];
        }
        if (wildSubMesh) {
          const vis = state.wildSub.amt > 0.02 && wildGrp.visible;
          wildSubMesh.visible = vis;
          if (vis) {
            wildSubMesh.position.copy(wildGrp.position);
            const sc = Math.max(0.01, state.wildSub.amt);
            wildSubMesh.scale.set(sc, sc, 1);
            if (camPos) wildSubMesh.rotation.y = Math.atan2(camPos.x - wildSubMesh.position.x, camPos.z - wildSubMesh.position.z);
          }
        }
        if (allySubMesh) {
          const vis = state.playerSub.amt > 0.02 && allyGrp.visible;
          allySubMesh.visible = vis;
          if (vis) {
            allySubMesh.position.copy(allyGrp.position);
            const sc = Math.max(0.01, state.playerSub.amt);
            allySubMesh.scale.set(sc, sc, 1);
            if (camPos) allySubMesh.rotation.y = Math.atan2(camPos.x - allySubMesh.position.x, camPos.z - allySubMesh.position.z);
          }
        }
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
          if (it.sheetTex) it.sheetTex.dispose();
          it.mats.forEach((m) => m.dispose());
          it.geos.forEach((g) => g.dispose());
          active3D.splice(i, 1);
          continue;
        }
        const u = it.age / it.life;
        const lightCol = env.getLightColor ? env.getLightColor() : null;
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
          // 0..0.48: arco parabólico (frames 0..3); 0.48..1.0: apertura + partículas DPPt (frames 4..14)
          if (u < 0.48) {
            const p = u / 0.48;
            it.obj.position.lerpVectors(it.start, it.end, p);
            it.obj.position.y += Math.sin(p * Math.PI) * 0.42;
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, Math.floor(p * 8) % 4);
          } else {
            const p = (u - 0.48) / 0.52;
            it.obj.position.copy(it.end);
            it.obj.position.y += Math.abs(Math.sin(p * Math.PI * 2.5)) * 0.035;
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, 4 + Math.min(10, Math.floor(p * 11)));
            if (p > 0.85) it.mats[0].opacity = (1 - (p - 0.85) / 0.15);
          }
          it.obj.rotation.x = 0;
          if (lightCol) it.mats[0].color.copy(lightCol);
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "ball-return") {
          it.obj.position.lerpVectors(it.start, it.end, u);
          it.obj.position.y += Math.sin(u * Math.PI) * 0.28;
          it.obj.rotation.x = 0;
          it.obj.rotation.z = 0;
          setBallSheetRow3D(it, Math.floor(u * 8) % 4);
          it.mats[0].opacity = u > 0.75 ? (1 - (u - 0.75) / 0.25) : 1;
          if (lightCol) it.mats[0].color.copy(lightCol);
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "ball-capture") {
          it.capPhaseT += dt;
          it.obj.rotation.x = 0;
          if (it.capPhase === "fly") {
            const p = Math.min(1, it.capPhaseT / 0.50);
            const impactPos = it.end.clone().add(new THREE.Vector3(0, 0.34, 0));
            it.obj.position.lerpVectors(it.start, impactPos, p);
            it.obj.position.y += Math.sin(p * Math.PI) * 0.46;
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, Math.floor((it.capPhaseT / 0.24) * 4) % 4);
          } else if (it.capPhase === "drop") {
            const p = Math.min(1, it.capPhaseT / 0.46);
            const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 0.14;
            it.obj.position.set(it.end.x, it.end.y + (1 - p) * 0.32 + bounce, it.end.z);
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, 4 + Math.min(10, Math.floor((it.capPhaseT / 0.52) * 11)));
          } else if (it.capPhase === "shake") {
            // Wiggle with backOut easing + lit central button frames (15..19)
            const p = Math.min(1, it.capPhaseT / 0.78);
            const dir = it.capShakeDir || 1; // +1 = left, -1 = right
            let angle = 0;
            let lift = 0;
            if (p < 0.46) {
              const e = easeOutBack(p / 0.46);
              angle = 0.50 * dir * e;
              lift = Math.sin((p / 0.46) * Math.PI) * 0.025;
            } else if (p < 0.84) {
              const e = easeOutBack((p - 0.46) / 0.38);
              angle = 0.50 * dir * (1 - e);
            } else {
              angle = 0;
            }
            it.obj.position.copy(it.end);
            it.obj.position.y += lift;
            it.obj.rotation.z = angle;
            setBallSheetRow3D(it, 15 + Math.min(4, Math.floor((it.capPhaseT / 0.66) * 5)));
          } else if (it.capPhase === "break") {
            // Breaking open on catch failure (frames 20..26)
            const p = Math.min(1, it.capPhaseT / 0.36);
            it.obj.position.copy(it.end);
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, 20 + Math.min(6, Math.floor(p * 7)));
            it.mats[0].opacity = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
          } else if (it.capPhase === "caught") {
            // Successful catch (frames 27..31)
            const p = Math.min(1, it.capPhaseT / 0.68);
            it.obj.position.copy(it.end);
            it.obj.rotation.z = 0;
            setBallSheetRow3D(it, 27 + Math.min(4, Math.floor(p * 5)));
          }
          if (lightCol) {
            if (it.capPhase === "caught") {
              it.mats[0].color.setRGB(lightCol.r * 0.72, lightCol.g * 0.74, lightCol.b * 0.78);
            } else {
              it.mats[0].color.copy(lightCol);
            }
          } else if (it.capPhase === "caught") {
            it.mats[0].color.setHex(0xb8c2cc);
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
        } else if (it.kind === "evo-glow") {
          if (allyGrp) {
            it.obj.position.set(allyGrp.position.x, allyGrp.position.y + state.allyEvo.centerY + state.allyEvo.liftY, allyGrp.position.z);
          }
          const gsc = state.allyEvo.glowScale || 0.01;
          it.obj.scale.set(gsc, gsc, 1);
          it.mats[0].opacity = state.allyEvo.glowOpacity;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "evo-ray") {
          if (allyGrp) {
            it.obj.position.set(allyGrp.position.x, allyGrp.position.y + state.allyEvo.centerY + state.allyEvo.liftY, allyGrp.position.z);
          }
          it.obj.rotation.z = it.baseAng + it.age * it.spin;
          const pulse = 0.8 + Math.sin(it.age * 7 + it.baseAng) * 0.25;
          it.obj.scale.set(pulse, 0.85 + pulse * 0.25, 1);
          it.mats[0].opacity = Math.min(0.95, it.age * 3);
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "evo-spark") {
          it.obj.position.x += it.vx * dt;
          it.obj.position.y += it.vy * dt;
          it.obj.position.z += it.vz * dt;
          const sc = 1.15 - u * 0.7;
          it.obj.scale.set(sc, sc, 1);
          it.mats[0].opacity = Math.max(0, (1 - u) * 0.95);
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        } else if (it.kind === "rock-fall") {
          it.vy += 8.2 * dt;
          it.obj.position.y = Math.max(it.groundY, it.obj.position.y - it.vy * dt);
          it.obj.rotation.z += it.spin * dt;
          it.mats[0].opacity = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "slash-cut") {
          const sc = 0.55 + u * 0.85;
          it.obj.scale.set(sc, sc, 1);
          it.obj.rotation.z = it.ang;
          it.mats[0].opacity = u < 0.25 ? u / 0.25 : Math.max(0, 1 - (u - 0.25) / 0.75);
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "fang-snap") {
          const p = Math.min(1, u / 0.55);
          it.obj.position.y = it.startY + (it.endY - it.startY) * (p * p);
          it.mats[0].opacity = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "bolt-strike") {
          it.mats[0].opacity = u < 0.55 ? 1 : Math.max(0, 1 - (u - 0.55) / 0.45);
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "quake-chunk") {
          it.obj.position.x += it.vx * dt;
          it.obj.position.y = Math.max(0.02, it.obj.position.y + it.vy * dt);
          it.obj.position.z += it.vz * dt;
          it.vy -= 4.2 * dt;
          it.obj.rotation.z += dt * 5;
          it.mats[0].opacity = u > 0.68 ? Math.max(0, 1 - (u - 0.68) / 0.32) : 1;
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "wind-vortex") {
          const ang = it.baseAng + u * Math.PI * 5;
          const r = it.rad * (0.6 + u * 0.7);
          it.obj.position.set(it.center.x + Math.cos(ang) * r, it.center.y + 0.08 + u * 0.75, it.center.z + Math.sin(ang) * r);
          it.mats[0].opacity = u < 0.2 ? u * 4.5 : Math.max(0, (1 - u) * 1.1);
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        } else if (it.kind === "flame-rise") {
          it.obj.position.y += it.vy * dt;
          const sc = 0.8 + Math.sin(u * Math.PI) * 0.55;
          it.obj.scale.set(sc, sc, 1);
          it.mats[0].opacity = u > 0.6 ? Math.max(0, 1 - (u - 0.6) / 0.4) : 0.95;
          if (camPos) it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
        }
      }

      // Compute faint clip & recall/capture/evolution states
      let wildClipY = 0, allyClipY = 0, allyRecallScale = 1, allyRecallFlash = 0;
      let wildCaptureScale = 1, wildCaptureFlash = 0;
      const allyEvoLiftY = state.allyEvo.active ? state.allyEvo.liftY : 0;
      const allyEvoFlash = state.allyEvo.active ? state.allyEvo.flash : 0;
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
        wildJumpRotZ, allyJumpRotZ,
        wildSubOffset, allySubOffset,
        wildClipY, allyClipY,
        allyRecallScale, allyRecallFlash,
        wildCaptureScale, wildCaptureFlash,
        allyEvoLiftY, allyEvoFlash,
      };
    }

    function playPartnerBallThrow(fromPos, toPos, ballId = "pokeball") {
      if (global.BattleSFX) global.BattleSFX.ballThrow();
      return spawnBall3D(fromPos, toPos, "ball-throw", ballId);
    }

    function playPartnerBallReturn(fromPos, toPos, ballId = "pokeball") {
      if (global.BattleSFX) global.BattleSFX.ballThrow();
      return spawnBall3D(fromPos, toPos, "ball-return", ballId);
    }

    return {
      playMove, playFaint, playRecall, playSendOut, playWildCapture, playEvolution,
      playPartnerBallThrow, playPartnerBallReturn,
      setSubstitute, resetSpriteFx, update3D, getBeamColors,
    };
  }

  global.BattleVFX = { createBattleVFX, getBeamColors, TYPE_BEAM_COLORS };
})(window);
