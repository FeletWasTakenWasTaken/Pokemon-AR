/**
 * Pokémon GO–Style AR Poké Ball Throw & Capture System (Branch: Wild).
 * Opens a touch overlay with a draggable Poké Ball at the bottom of the screen:
 * - Drag & flick upward to throw a real 3D Gen 4 animated Poké Ball at roaming wild Pokémon.
 * - Uses full Gen 4 32-frame spritesheet (throw 0-3, absorb 4-14, lit-button backOut shakes 15-19,
 *   break-open 20-26, caught 27-31 + 3 golden stars) with AR ambient lighting & upright billboard perspective.
 */
(function (global) {
  "use strict";

  const BALL_SHEET_URL = "assets/ui/pokeballs-sheet.png?v=4";
  const SHEET_COLS = 28;
  const SHEET_ROWS = 32;
  const BALL_OPTIONS = [
    { id: "pokeball",  label: "Poké",  col: 0 },
    { id: "greatball", label: "Great", col: 1 },
    { id: "ultraball", label: "Ultra", col: 2 },
  ];

  function easeOutBack(t) {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function makeStarTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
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
      ".oooo......oooo.",
      "................",
      "................",
    ];
    const pal = { o: "#78350f", Y: "#facc15", W: "#fef9c3" };
    for (let r = 0; r < 16; r++) {
      for (let col = 0; col < 16; col++) {
        const ch = rows[r][col];
        if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(col, r, 1, 1); }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function createARBallThrowController(env) {
    let active = false;
    let selectedBallId = "pokeball";
    let sheetImg = null;
    let sheetReady = false;
    let starTex = null;
    const pendingTex = [];
    const stars3D = [];

    // Active 3D thrown ball state (only 1 active throw/capture at a time)
    let activeThrow = null;
    let overlayCleanup = null;

    // Eagerly preload Gen 4 Poké Ball spritesheet
    const _img = new Image();
    _img.crossOrigin = "anonymous";
    _img.onload = () => {
      sheetImg = _img;
      sheetReady = true;
      for (const t of pendingTex) {
        t.image = _img;
        t.needsUpdate = true;
      }
      pendingTex.length = 0;
    };
    _img.src = BALL_SHEET_URL;

    function getBallCount(ballId) {
      const save = global.GameState && global.GameState.loadSave();
      return (save && save.bag && save.bag[ballId]) || 0;
    }

    function consumeOneBall(ballId) {
      if (!global.GameState) return false;
      const save = global.GameState.loadSave();
      if (!save || !save.bag || (save.bag[ballId] || 0) <= 0) return false;
      save.bag[ballId] -= 1;
      global.GameState.writeSave(save);
      if (env.onInventoryChanged) env.onInventoryChanged();
      return true;
    }

    function pickAvailableBall() {
      if (getBallCount(selectedBallId) > 0) return selectedBallId;
      for (const opt of BALL_OPTIONS) {
        if (getBallCount(opt.id) > 0) {
          selectedBallId = opt.id;
          return selectedBallId;
        }
      }
      return null;
    }

    function getBallCol(ballId) {
      const found = BALL_OPTIONS.find((b) => b.id === ballId);
      return found ? found.col : 0;
    }

    function setRow3D(tb, row) {
      if (!tb || !tb.tex) return;
      const r = Math.max(0, Math.min(SHEET_ROWS - 1, Math.floor(row)));
      if (tb.sheetRow === r) return;
      tb.sheetRow = r;
      tb.tex.offset.set(tb.col / SHEET_COLS, (SHEET_ROWS - 1 - r) / SHEET_ROWS);
    }

    function spawnStars3D(originPos, camPos) {
      const sc3 = env.getScene();
      if (!sc3) return;
      if (!starTex) starTex = makeStarTexture();
      let rx = 1, rz = 0;
      if (camPos) {
        const dx = originPos.x - camPos.x;
        const dz = originPos.z - camPos.z;
        const len = Math.hypot(dx, dz) || 1;
        rx = -dz / len;
        rz = dx / len;
      }
      const specs = [
        { side: -0.34, vy: 0.75, delay: 0.00, sz: 0.14 },
        { side:  0.00, vy: 0.94, delay: 0.05, sz: 0.16 },
        { side:  0.34, vy: 0.75, delay: 0.10, sz: 0.14 },
      ];
      for (const sp of specs) {
        const geo = new THREE.PlaneGeometry(sp.sz, sp.sz);
        const mat = new THREE.MeshBasicMaterial({
          map: starTex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 8;
        m.position.set(originPos.x, originPos.y + 0.09, originPos.z);
        m.visible = false;
        sc3.add(m);
        stars3D.push({
          obj: m, geo, mat,
          vx: rx * sp.side, vy: sp.vy, vz: rz * sp.side,
          age: -sp.delay, life: 0.95,
        });
      }
    }

    function disposeActiveThrow() {
      if (!activeThrow) return;
      const sc3 = env.getScene();
      if (sc3 && activeThrow.mesh) sc3.remove(activeThrow.mesh);
      if (activeThrow.geo) activeThrow.geo.dispose();
      if (activeThrow.mat) activeThrow.mat.dispose();
      if (activeThrow.tex) activeThrow.tex.dispose();
      activeThrow = null;
    }

    function setDockBallVisible(vis) {
      const layer = env.layerEl;
      if (!layer) return;
      const wrap = layer.querySelector("#arGoBallWrap");
      if (wrap) wrap.style.visibility = vis ? "visible" : "hidden";
    }

    function refreshOverlayUI() {
      const layer = env.layerEl;
      if (!layer || !active) return;
      const avail = pickAvailableBall();
      const pills = layer.querySelectorAll(".go-ball-opt");
      pills.forEach((btn) => {
        const id = btn.dataset.ball;
        const cnt = getBallCount(id);
        btn.classList.toggle("on", id === selectedBallId);
        btn.disabled = cnt <= 0;
        const opt = BALL_OPTIONS.find((b) => b.id === id);
        btn.textContent = `${opt ? opt.label : id} ×${cnt}`;
      });
      const ballEl = layer.querySelector("#arGoBallSprite");
      if (ballEl) {
        const col = getBallCol(selectedBallId);
        const xPct = (col / (SHEET_COLS - 1)) * 100;
        ballEl.style.backgroundPosition = `${xPct}% 0%`;
        ballEl.style.opacity = avail ? "1" : "0.35";
      }
      const hintEl = layer.querySelector("#arGoHint");
      if (hintEl) {
        hintEl.textContent = avail
          ? "🎯 Drag & flick the Poké Ball at a wild Pokémon!"
          : "No Poké Balls left! Buy more at the Shop.";
      }
    }

    function launchBall3D(releaseNormX, releaseNormY, flickVx, flickVy) {
      const sc3 = env.getScene();
      const viewerPos = env.getCamPos ? env.getCamPos() : null;
      const xrCam = env.getXRCam ? env.getXRCam() : null;
      const wildRoam = env.getWildRoam ? env.getWildRoam() : null;
      if (!sc3 || !viewerPos || !xrCam) return false;

      const ballId = pickAvailableBall();
      if (!ballId) {
        env.toast("You have no Poké Balls left! Visit the Shop to buy more.");
        return false;
      }
      if (!consumeOneBall(ballId)) return false;

      const col = getBallCol(ballId);
      const tex = new THREE.Texture(sheetReady ? sheetImg : undefined);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.repeat.set(1 / SHEET_COLS, 1 / SHEET_ROWS);
      tex.offset.set(col / SHEET_COLS, (SHEET_ROWS - 1) / SHEET_ROWS);
      if (sheetReady) tex.needsUpdate = true;
      else pendingTex.push(tex);

      const geo = new THREE.PlaneGeometry(0.48, 0.48);
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const lightCol = env.getLightColor ? env.getLightColor() : null;
      if (lightCol) mat.color.copy(lightCol);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.order = "YXZ";
      mesh.renderOrder = 7;

      // Compute camera basis vectors
      const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(xrCam.quaternion).normalize();
      const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(xrCam.quaternion).normalize();
      const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(xrCam.quaternion).normalize();

      // Start position: lower center in front of the phone camera
      const startPos = new THREE.Vector3(viewerPos.x, viewerPos.y, viewerPos.z)
        .addScaledVector(camFwd, 0.45)
        .addScaledVector(camUp, -0.22)
        .addScaledVector(camRight, (releaseNormX - 0.5) * 0.25);
      mesh.position.copy(startPos);
      sc3.add(mesh);

      // Compute throw direction & speed from flick velocity
      const upSpeedNorm = Math.max(0.25, Math.min(1.6, (-flickVy) / Math.max(420, window.innerHeight * 0.95)));
      const sideBias = Math.max(-0.55, Math.min(0.55, (flickVx / Math.max(360, window.innerWidth)) * 0.55 + (releaseNormX - 0.5) * 0.65));

      const horizDir = new THREE.Vector3(camFwd.x, 0, camFwd.z);
      if (horizDir.lengthSq() < 1e-4) horizDir.set(0, 0, -1);
      horizDir.normalize();
      const horizRight = new THREE.Vector3(-horizDir.z, 0, horizDir.x);

      const launchDir = horizDir.clone().addScaledVector(horizRight, sideBias).normalize();
      const targetRange = 1.65 + upSpeedNorm * 2.55; // ~2.2 m to 5.5 m
      const gravity = 6.2;
      let flightTime = Math.max(0.42, Math.min(0.88, targetRange / 4.8));

      // Smart Pokémon GO–style aim assist: if a wild roamer is near the flick aim line on screen, guide arc cleanly toward it
      let aimTargetPos = null;
      if (wildRoam && typeof wildRoam.getRoamers === "function") {
        const roamers = wildRoam.getRoamers();
        const aimScreenX = Math.max(0.08, Math.min(0.92, releaseNormX + sideBias * 0.35));
        let bestR = null;
        let bestScore = 999;
        for (const r of roamers) {
          if (r.capturing || !r.lastScreen || !r.lastScreen.inFront) continue;
          if (r.lastDist > 5.8) continue;
          const sdx = Math.abs(r.lastScreen.x - aimScreenX);
          const sdy = Math.abs(r.lastScreen.y - 0.52);
          const score = Math.hypot(sdx, sdy * 0.65);
          if (sdx < 0.22 && score < 0.28 && score < bestScore) {
            bestScore = score;
            bestR = r;
          }
        }
        if (bestR) {
          aimTargetPos = new THREE.Vector3(
            bestR.grp.position.x,
            bestR.grp.position.y + Math.max(0.24, bestR.monH * 0.5),
            bestR.grp.position.z
          );
          const distToTarget = startPos.distanceTo(aimTargetPos);
          flightTime = Math.max(0.36, Math.min(0.75, distToTarget / 4.9));
        }
      }

      const vel = new THREE.Vector3();
      if (aimTargetPos) {
        vel.x = (aimTargetPos.x - startPos.x) / flightTime;
        vel.z = (aimTargetPos.z - startPos.z) / flightTime;
        vel.y = (aimTargetPos.y - startPos.y + 0.5 * gravity * flightTime * flightTime) / flightTime;
      } else {
        const floorY = env.getFloorY ? env.getFloorY() : (viewerPos.y - 1.3);
        const landPos = new THREE.Vector3(
          startPos.x + launchDir.x * targetRange,
          floorY + 0.06,
          startPos.z + launchDir.z * targetRange
        );
        vel.x = (landPos.x - startPos.x) / flightTime;
        vel.z = (landPos.z - startPos.z) / flightTime;
        vel.y = (landPos.y - startPos.y + 0.5 * gravity * flightTime * flightTime) / flightTime;
      }

      if (global.BattleSFX) global.BattleSFX.ballThrow();
      setDockBallVisible(false);
      refreshOverlayUI();

      activeThrow = {
        phase: "fly", // "fly" | "absorb" | "shake" | "caught" | "break" | "miss"
        phaseT: 0,
        ballId,
        col,
        sheetRow: 0,
        mesh, geo, mat, tex,
        vel,
        gravity,
        roamer: null,
        groundPos: null,
        outcome: null,
        shakeIdx: 0,
        totalShakes: 1,
      };
      return true;
    }

    function open() {
      const layer = env.layerEl;
      if (!layer) return;
      if (!pickAvailableBall()) {
        env.toast("You have no Poké Balls left! Buy more at the Shop.");
        return;
      }
      active = true;
      layer.hidden = false;
      layer.innerHTML = `
        <div class="go-top-stack">
          <div class="go-top-bar">
            <span id="arGoHint">🎯 Drag & flick the Poké Ball at a wild Pokémon!</span>
          </div>
          <div class="go-ball-bar">
            ${BALL_OPTIONS.map((b) => `<button type="button" class="go-ball-opt" data-ball="${b.id}">${b.label}</button>`).join("")}
          </div>
        </div>
        <div id="arGoBallWrap" class="go-ball-wrap">
          <div id="arGoBallRing" class="go-ball-ring"></div>
          <div id="arGoBallSprite" class="go-ball-sprite"></div>
        </div>
        <button type="button" id="arGoCloseBtn" class="go-close-br" aria-label="Close Throw Mode">✕</button>
      `;

      layer.querySelectorAll("button").forEach((b) =>
        b.addEventListener("beforexrselect", (e) => e.preventDefault())
      );
      const stopXR = (e) => e.preventDefault();
      layer.addEventListener("beforexrselect", stopXR);

      const closeBtn = layer.querySelector("#arGoCloseBtn");
      if (closeBtn) closeBtn.onclick = (e) => { e.stopPropagation(); close(); };

      layer.querySelectorAll(".go-ball-opt").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          if (activeThrow) return;
          selectedBallId = btn.dataset.ball;
          refreshOverlayUI();
        };
      });

      const ballWrap = layer.querySelector("#arGoBallWrap");
      let dragging = false;
      let startX = 0, startY = 0;
      let trail = []; // [{ x, y, t }]

      const resetDockPos = () => {
        if (!ballWrap) return;
        ballWrap.style.transition = "transform 0.22s cubic-bezier(.22,1.25,.36,1)";
        ballWrap.style.transform = "translate(-50%, 0) scale(1)";
        ballWrap.classList.remove("dragging");
      };

      const onDown = (ev) => {
        if (activeThrow) return;
        if (ev.target && ev.target.closest && ev.target.closest("button")) return;
        // Start drag when touching near the bottom Poké Ball dock
        const br = ballWrap.getBoundingClientRect();
        const cx = br.left + br.width * 0.5;
        const cy = br.top + br.height * 0.5;
        if (Math.hypot(ev.clientX - cx, ev.clientY - cy) > 95) return;

        ev.preventDefault();
        dragging = true;
        startX = ev.clientX;
        startY = ev.clientY;
        trail = [{ x: ev.clientX, y: ev.clientY, t: performance.now() }];
        ballWrap.style.transition = "none";
        ballWrap.classList.add("dragging");
        try { layer.setPointerCapture(ev.pointerId); } catch (_) {}
      };

      const onMove = (ev) => {
        if (!dragging) return;
        ev.preventDefault();
        const now = performance.now();
        trail.push({ x: ev.clientX, y: ev.clientY, t: now });
        while (trail.length > 8 && now - trail[0].t > 130) trail.shift();
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const sc = Math.max(0.76, 1 - Math.max(0, -dy) / 900);
        ballWrap.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), ${dy.toFixed(1)}px) scale(${sc.toFixed(3)})`;
      };

      const onUp = (ev) => {
        if (!dragging) return;
        dragging = false;
        try { layer.releasePointerCapture(ev.pointerId); } catch (_) {}
        const now = performance.now();
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const ref = trail[0] || { x: startX, y: startY, t: now - 50 };
        const dtSec = Math.max(0.025, (now - ref.t) / 1000);
        const vx = (ev.clientX - ref.x) / dtSec;
        const vy = (ev.clientY - ref.y) / dtSec;

        resetDockPos();

        // Trigger throw if flicked upward fast enough OR dragged significantly upward
        if ((dy < -42 && vy < -200) || dy < -115) {
          const normX = Math.max(0.05, Math.min(0.95, ev.clientX / Math.max(1, window.innerWidth)));
          const normY = Math.max(0.05, Math.min(0.95, ev.clientY / Math.max(1, window.innerHeight)));
          launchBall3D(normX, normY, vx, Math.min(vy, -360));
        }
      };

      layer.addEventListener("pointerdown", onDown, { passive: false });
      layer.addEventListener("pointermove", onMove, { passive: false });
      layer.addEventListener("pointerup", onUp);
      layer.addEventListener("pointercancel", onUp);

      overlayCleanup = () => {
        layer.removeEventListener("beforexrselect", stopXR);
        layer.removeEventListener("pointerdown", onDown);
        layer.removeEventListener("pointermove", onMove);
        layer.removeEventListener("pointerup", onUp);
        layer.removeEventListener("pointercancel", onUp);
      };

      refreshOverlayUI();
      if (env.onStateChange) env.onStateChange(true);
    }

    function close() {
      active = false;
      if (typeof overlayCleanup === "function") {
        overlayCleanup();
        overlayCleanup = null;
      }
      if (env.layerEl) {
        env.layerEl.hidden = true;
        env.layerEl.innerHTML = "";
      }
      // If a roamer was locked mid-capture when force-closed, unlock it
      if (activeThrow && activeThrow.roamer && env.getWildRoam) {
        env.getWildRoam().setRoamerCapturing(activeThrow.roamer, false);
      }
      disposeActiveThrow();
      if (env.onStateChange) env.onStateChange(false);
    }

    function toggle() {
      if (active) close();
      else open();
    }

    function update(dt, viewerPos, lightColor, floorY) {
      const sc3 = env.getScene();
      const wildRoam = env.getWildRoam ? env.getWildRoam() : null;

      // Update 3D capture stars
      for (let i = stars3D.length - 1; i >= 0; i--) {
        const s = stars3D[i];
        s.age += dt;
        if (s.age < 0) { s.obj.visible = false; continue; }
        s.obj.visible = true;
        if (s.age >= s.life) {
          if (sc3) sc3.remove(s.obj);
          s.geo.dispose(); s.mat.dispose();
          stars3D.splice(i, 1);
          continue;
        }
        const u = s.age / s.life;
        s.obj.position.x += s.vx * dt;
        s.obj.position.y += s.vy * dt;
        s.obj.position.z += s.vz * dt;
        s.vy -= 1.25 * dt;
        s.obj.rotation.z += dt * 4.5;
        const sc = u < 0.25 ? 0.5 + (u / 0.25) * 0.7 : 1.2 - (u - 0.25) * 0.6;
        s.obj.scale.set(sc, sc, 1);
        s.mat.opacity = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
        if (viewerPos) {
          s.obj.rotation.y = Math.atan2(viewerPos.x - s.obj.position.x, viewerPos.z - s.obj.position.z);
        }
      }

      if (!activeThrow) return;
      const tb = activeThrow;
      tb.phaseT += dt;
      tb.mesh.rotation.x = 0;

      if (lightColor) {
        if (tb.phase === "caught") {
          tb.mat.color.setRGB(lightColor.r * 0.74, lightColor.g * 0.76, lightColor.b * 0.80);
        } else {
          tb.mat.color.copy(lightColor);
        }
      }
      if (viewerPos) {
        tb.mesh.rotation.y = Math.atan2(viewerPos.x - tb.mesh.position.x, viewerPos.z - tb.mesh.position.z);
      }

      if (tb.phase === "fly") {
        tb.vel.y -= tb.gravity * dt;
        tb.mesh.position.x += tb.vel.x * dt;
        tb.mesh.position.y += tb.vel.y * dt;
        tb.mesh.position.z += tb.vel.z * dt;
        tb.mesh.rotation.z = 0;
        setRow3D(tb, Math.floor((tb.phaseT / 0.22) * 4) % 4);

        // Check collision with every roaming wild Pokémon
        if (wildRoam && typeof wildRoam.getRoamers === "function") {
          for (const r of wildRoam.getRoamers()) {
            if (r.capturing) continue;
            const bodyY = r.grp.position.y + Math.max(0.24, r.monH * 0.5);
            const dx = tb.mesh.position.x - r.grp.position.x;
            const dy = tb.mesh.position.y - bodyY;
            const dz = tb.mesh.position.z - r.grp.position.z;
            const hitRad = Math.max(0.38, Math.max(r.monW, r.monH) * 0.62);
            if (Math.hypot(dx, dy, dz) <= hitRad) {
              // Direct hit! Lock roamer & start Gen 4 catch sequence
              tb.roamer = r;
              tb.groundPos = new THREE.Vector3(r.grp.position.x, r.grp.position.y + 0.08, r.grp.position.z);
              wildRoam.setRoamerCapturing(r, true);
              // Sleeping roaming Pokémon already have SLP 2x catch bonus!
              if (r.temperament === "sleeping" && !r.wildMon.status) {
                r.wildMon.status = "SLP";
              }
              tb.outcome = global.BattleEngine
                ? global.BattleEngine.tryCatch(r.wildMon, tb.ballId)
                : { caught: Math.random() < 0.5, shakes: 3 };
              tb.totalShakes = Math.max(1, Math.min(3, tb.outcome.shakes || 1));
              tb.shakeIdx = 0;
              tb.phase = "absorb";
              tb.phaseT = 0;
              return;
            }
          }
        }

        // Missed: hit the floor or flew too long
        const fY = Number.isFinite(floorY) ? floorY : 0;
        if (tb.mesh.position.y <= fY + 0.07 || tb.phaseT > 1.8) {
          tb.mesh.position.y = fY + 0.07;
          tb.phase = "miss";
          tb.phaseT = 0;
          env.toast("Missed! Flick the Poké Ball toward a wild Pokémon.");
        }
      } else if (tb.phase === "absorb") {
        // Frames 4..14: opening + DPPt absorption + bounce onto ground (0.56 s)
        const dur = 0.56;
        const p = Math.min(1, tb.phaseT / dur);
        const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 0.14;
        tb.mesh.position.set(tb.groundPos.x, tb.groundPos.y + (1 - p) * 0.30 + bounce, tb.groundPos.z);
        tb.mesh.rotation.z = 0;
        setRow3D(tb, 4 + Math.min(10, Math.floor(p * 11)));
        if (tb.roamer && wildRoam) {
          if (p < 0.65) {
            wildRoam.setRoamerVisual(tb.roamer, Math.max(0.05, 1 - p / 0.65), true);
          } else {
            wildRoam.setRoamerVisual(tb.roamer, 0.01, false);
          }
        }
        if (p >= 1) {
          tb.phase = "shake";
          tb.phaseT = 0;
          tb.shakeIdx = 1;
          if (global.BattleSFX) global.BattleSFX.ballShake();
        }
      } else if (tb.phase === "shake") {
        // 1..3 shakes (820 ms each): left -> right -> left with backOut easing + lit button frames (15..19)
        const dur = 0.82;
        const p = Math.min(1, tb.phaseT / dur);
        const dir = tb.shakeIdx % 2 === 1 ? 1 : -1;
        let angle = 0;
        let lift = 0;
        if (p < 0.46) {
          const e = easeOutBack(p / 0.46);
          angle = 0.50 * dir * e;
          lift = Math.sin((p / 0.46) * Math.PI) * 0.025;
        } else if (p < 0.84) {
          const e = easeOutBack((p - 0.46) / 0.38);
          angle = 0.50 * dir * (1 - e);
        }
        tb.mesh.position.copy(tb.groundPos);
        tb.mesh.position.y += lift;
        tb.mesh.rotation.z = angle;
        setRow3D(tb, 15 + Math.min(4, Math.floor((tb.phaseT / 0.66) * 5)));

        if (tb.phaseT >= dur) {
          if (tb.shakeIdx < tb.totalShakes) {
            tb.shakeIdx++;
            tb.phaseT = 0;
            if (global.BattleSFX) global.BattleSFX.ballShake();
          } else if (tb.outcome && tb.outcome.caught) {
            tb.phase = "caught";
            tb.phaseT = 0;
            if (global.BattleSFX) global.BattleSFX.caught();
            spawnStars3D(tb.groundPos, viewerPos);
            if (tb.roamer) {
              const caughtMon = tb.roamer.wildMon;
              if (global.GameState) global.GameState.addCaughtPokemon(caughtMon);
              if (wildRoam) wildRoam.removeRoamer(tb.roamer);
              tb.roamer = null;
              if (env.onInventoryChanged) env.onInventoryChanged();
              env.toast(`✨ Gotcha! ${caughtMon.name} (Lv.${caughtMon.level}) was caught!`);
            }
          } else {
            tb.phase = "break";
            tb.phaseT = 0;
            if (tb.roamer) {
              env.toast(`Oh no! ${tb.roamer.wildMon.name} broke free!`);
            }
          }
        }
      } else if (tb.phase === "caught") {
        // Frames 27..31 (0.98 s)
        const p = Math.min(1, tb.phaseT / 0.68);
        tb.mesh.position.copy(tb.groundPos);
        tb.mesh.rotation.z = 0;
        setRow3D(tb, 27 + Math.min(4, Math.floor(p * 5)));
        if (tb.phaseT >= 0.98) {
          disposeActiveThrow();
          if (active) {
            if (!pickAvailableBall()) {
              env.toast("Out of Poké Balls! Closing throw mode.");
              close();
            } else {
              setDockBallVisible(true);
              refreshOverlayUI();
            }
          }
        }
      } else if (tb.phase === "break") {
        // Frames 20..26 (0.38 s) -> Pokémon pops back out
        const p = Math.min(1, tb.phaseT / 0.36);
        tb.mesh.position.copy(tb.groundPos);
        tb.mesh.rotation.z = 0;
        setRow3D(tb, 20 + Math.min(6, Math.floor(p * 7)));
        tb.mat.opacity = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
        if (tb.phaseT >= 0.16 && tb.roamer && wildRoam) {
          wildRoam.setRoamerCapturing(tb.roamer, false);
          tb.roamer = null;
        }
        if (tb.phaseT >= 0.38) {
          disposeActiveThrow();
          if (active) {
            if (!pickAvailableBall()) {
              env.toast("Out of Poké Balls! Closing throw mode.");
              close();
            } else {
              setDockBallVisible(true);
              refreshOverlayUI();
            }
          }
        }
      } else if (tb.phase === "miss") {
        const p = Math.min(1, tb.phaseT / 0.55);
        const hop = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 0.08;
        tb.mesh.position.y = (Number.isFinite(floorY) ? floorY : 0) + 0.07 + hop;
        tb.mesh.rotation.z = 0;
        tb.mat.opacity = Math.max(0, 1 - p);
        if (p >= 1) {
          disposeActiveThrow();
          if (active) {
            if (!pickAvailableBall()) {
              env.toast("Out of Poké Balls! Closing throw mode.");
              close();
            } else {
              setDockBallVisible(true);
              refreshOverlayUI();
            }
          }
        }
      }
    }

    function clear() {
      close();
      const sc3 = env.getScene();
      while (stars3D.length) {
        const s = stars3D.pop();
        if (sc3) sc3.remove(s.obj);
        s.geo.dispose();
        s.mat.dispose();
      }
    }

    return {
      open,
      close,
      toggle,
      update,
      clear,
      isActive: () => active,
      isThrowing: () => Boolean(activeThrow),
    };
  }

  global.ARBallThrow = { createARBallThrowController };
})(window);
