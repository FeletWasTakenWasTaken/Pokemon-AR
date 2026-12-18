/**
 * Open-World AR Roaming Wild Pokémon System (Branch: Wild).
 * Spawns live animated wild Pokémon on the detected AR floor with 3 temperaments:
 * - peaceful: wanders occasionally, never initiates battle unless you tap/engage it first.
 * - aggressive: emits expanding red danger pulses on the floor; alerts ("!") and charges
 *   into battle when you enter its vision range.
 * - sleeping: more common at night, breathes gently with floating "Zzz" particles;
 *   starts battle already in SLP status for easier capture.
 */
(function (global) {
  "use strict";

  const MAX_ROAMERS = 3;
  const SPAWN_MIN_M = 1.65;
  const SPAWN_MAX_M = 4.3;
  const DESPAWN_DIST_M = 8.5;
  const TAP_RANGE_M = 4.5;
  const AGGRO_CONE_DIST_M = 2.25;
  const AGGRO_CLOSE_DIST_M = 1.25;
  const AGGRO_COS_HALF = Math.cos((62 * Math.PI) / 180);
  const FOV_COS_HALF = Math.cos((38 * Math.PI) / 180); // Natural FOV cone in front of camera
  const WALL_CLEARANCE_M = 0.45;

  function makeShadowTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.62)");
    g.addColorStop(0.6, "rgba(0,0,0,0.36)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeBadgeTexture(text, bg, fg, border) {
    const c = document.createElement("canvas");
    c.width = 96; c.height = 96;
    const x = c.getContext("2d");
    x.fillStyle = border || "#0f172a";
    x.beginPath();
    x.arc(48, 48, 36, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = bg || "#ef4444";
    x.beginPath();
    x.arc(48, 48, 30, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = fg || "#ffffff";
    x.font = "bold 46px monospace";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(text, 48, 51);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeZzzTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d");
    x.font = "bold 44px monospace";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.lineWidth = 7;
    x.strokeStyle = "#0f172a";
    x.strokeText("Z", 32, 34);
    x.fillStyle = "#93c5fd";
    x.fillText("Z", 32, 34);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeGrassBladeTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      "................",
      ".......L........",
      "......LG........",
      "......GG....L...",
      "..L...GG...LG...",
      "..LG..GD...GG...",
      "..GG..GD..GGD...",
      "...GG.GD..GD....",
      "...GGDGD.GGD....",
      "....GGDDGGD.....",
      "....DDDDGGD.....",
      ".....DDDDD......",
      ".....DDDDD......",
      "......DDD.......",
      "................",
      "................",
    ];
    const pal = { L: "#86efac", G: "#22c55e", D: "#15803d" };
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

  function makeGrassLeafTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      "................",
      "................",
      "..........LL....",
      "........LLGG....",
      ".......LGGGG....",
      "......LGGGD.....",
      ".....LGGGD......",
      "....LGGGD.......",
      "....GGDD........",
      "...GGDD.........",
      "...GDD..........",
      "..DD............",
      "..D.............",
      "................",
      "................",
      "................",
    ];
    const pal = { L: "#bbf7d0", G: "#4ade80", D: "#166534" };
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

  function createWildRoamController(env) {
    let shdTex = null;
    let alertTex = null;
    let zzzTex = null;
    let grassBladeTex = null;
    let grassLeafTex = null;
    const roamers = [];
    const particles = [];
    let spawning = false;
    let spawnCooldown = 1.6;
    let paused = false;

    function ensureSharedTextures() {
      if (!shdTex) shdTex = makeShadowTexture();
      if (!alertTex) alertTex = makeBadgeTexture("!", "#dc2626", "#ffffff", "#fef2f2");
      if (!zzzTex) zzzTex = makeZzzTexture();
      if (!grassBladeTex) grassBladeTex = makeGrassBladeTexture();
      if (!grassLeafTex) grassLeafTex = makeGrassLeafTexture();
    }

    function disposeRoamer(r) {
      const sc3 = env.getScene();
      if (r.grp && sc3) sc3.remove(r.grp);
      if (r.sheetTex) r.sheetTex.dispose();
      if (r.grp) {
        r.grp.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material !== r.sharedMat) {
            o.material.dispose();
          }
        });
      }
    }

    function clear() {
      while (roamers.length) disposeRoamer(roamers.pop());
      const sc3 = env.getScene();
      while (particles.length) {
        const p = particles.pop();
        if (sc3 && p.mesh) sc3.remove(p.mesh);
        if (p.geo) p.geo.dispose();
        if (p.mat) p.mat.dispose();
      }
      spawning = false;
      spawnCooldown = 1.6;
    }

    function setPaused(v) {
      paused = Boolean(v);
      for (const r of roamers) {
        if (r.grp) r.grp.visible = !paused;
      }
      for (const p of particles) {
        if (p.mesh) p.mesh.visible = !paused;
      }
    }

    function removeRoamer(target) {
      const idx = roamers.indexOf(target);
      if (idx >= 0) {
        roamers.splice(idx, 1);
        disposeRoamer(target);
      }
    }

    function spawnZzz(origin, monH) {
      const sc3 = env.getScene();
      if (!sc3 || !zzzTex) return;
      const geo = new THREE.PlaneGeometry(0.14, 0.14);
      const mat = new THREE.MeshBasicMaterial({
        map: zzzTex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 7;
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.14,
        origin.y + monH + 0.08,
        origin.z + (Math.random() - 0.5) * 0.14
      );
      sc3.add(mesh);
      particles.push({
        kind: "zzz",
        mesh, geo, mat,
        vx: (Math.random() - 0.5) * 0.10,
        vy: 0.24 + Math.random() * 0.08,
        vz: (Math.random() - 0.5) * 0.10,
        gravity: 0,
        spin: 0,
        age: 0, life: 1.55,
      });
    }

    function spawnGrassBurst(origin, monW = 0.5, monH = 0.6, lightColor = null) {
      const sc3 = env.getScene();
      if (!sc3 || !grassBladeTex || !grassLeafTex) return;
      const spreadR = Math.max(0.18, Math.min(0.42, monW * 0.55));
      const count = 16;
      for (let i = 0; i < count; i++) {
        const isLeaf = i % 2 === 0;
        const sz = (isLeaf ? 0.12 : 0.16) * (0.8 + Math.random() * 0.45);
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: isLeaf ? grassLeafTex : grassBladeTex,
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        if (lightColor) mat.color.copy(lightColor);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.order = "YXZ";
        mesh.renderOrder = 6;
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const r0 = spreadR * (0.35 + Math.random() * 0.65);
        mesh.position.set(
          origin.x + Math.cos(ang) * r0,
          origin.y + 0.04 + Math.random() * Math.min(0.22, monH * 0.35),
          origin.z + Math.sin(ang) * r0
        );
        mesh.rotation.z = (Math.random() - 0.5) * 0.9;
        sc3.add(mesh);
        const outSpd = isLeaf ? (0.45 + Math.random() * 0.55) : (0.28 + Math.random() * 0.38);
        particles.push({
          kind: "grass",
          mesh, geo, mat,
          vx: Math.cos(ang) * outSpd,
          vy: isLeaf ? (0.95 + Math.random() * 0.65) : (0.65 + Math.random() * 0.45),
          vz: Math.sin(ang) * outSpd,
          gravity: isLeaf ? 2.15 : 2.95,
          floorY: origin.y + 0.02,
          spin: (Math.random() - 0.5) * (isLeaf ? 7.5 : 4.2),
          age: -Math.random() * 0.07,
          life: isLeaf ? (0.95 + Math.random() * 0.38) : (0.78 + Math.random() * 0.30),
        });
      }
    }

    function projectToScreen(wx, wy, wz, xrCam) {
      if (!xrCam) return null;
      const v = new THREE.Vector3(wx, wy, wz).project(xrCam);
      return {
        x: (v.x + 1) * 0.5,
        y: (1 - v.y) * 0.5,
        ndcZ: v.z,
        inFront: v.z > -1 && v.z < 1,
      };
    }

    function safeDepthMeters(depthInfo, u, v) {
      if (!depthInfo || typeof depthInfo.getDepthInMeters !== "function") return null;
      if (u < 0.02 || u > 0.98 || v < 0.02 || v > 0.98) return null;
      try {
        const d = depthInfo.getDepthInMeters(u, v);
        return Number.isFinite(d) && d > 0.05 && d < 15.0 ? d : null;
      } catch (_) {
        return null;
      }
    }

    /**
     * Pre-spawn spatial interrogation checklist ("questions") before any wild Pokémon can appear:
     * Q1 (inFOV):            Am I clearly inside the player's current camera FOV?
     * Q2 (safeDistance):     Am I at a natural distance and clear of partner & other wild Pokémon?
     * Q3 (onValidFloor):     Am I standing on a real confirmed horizontal floor surface?
     * Q4 (notOnOrNearWall):  Am I away from walls and with no wall between me and the player?
     * Q5 (noObjectInFront):  Is my line-of-sight free of closer physical objects in the depth map?
     * Q6 (notWallInDepth):   Is the air above my spawn point open (not a vertical wall in depth)?
     */
    function runSpawnQuestions(cand, ctx) {
      const { viewerPos, viewerFwd, floorY, xrCam, depthInfo, partnerPos } = ctx;
      const x = cand.x;
      const z = cand.z;
      const y = floorY;

      // Q2: Natural distance & spacing
      const dx = x - viewerPos.x;
      const dz = z - viewerPos.z;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist < SPAWN_MIN_M || horizDist > SPAWN_MAX_M) {
        return { ok: false, failed: "safeDistance" };
      }
      if (partnerPos && Math.hypot(x - partnerPos.x, z - partnerPos.z) < 1.25) {
        return { ok: false, failed: "safeDistance" };
      }
      for (const r of roamers) {
        if (Math.hypot(x - r.grp.position.x, z - r.grp.position.z) < 1.25) {
          return { ok: false, failed: "safeDistance" };
        }
      }

      // Q1: Strictly inside player's current FOV (forward cone + projected screen bounds)
      if (viewerFwd) {
        const fLen = Math.hypot(viewerFwd.x, viewerFwd.z);
        if (fLen > 0.05) {
          const dot = ((dx * viewerFwd.x + dz * viewerFwd.z) / (horizDist * fLen));
          if (dot < FOV_COS_HALF) {
            return { ok: false, failed: "inFOV" };
          }
        }
      }
      const pFoot = projectToScreen(x, y, z, xrCam);
      const pMid  = projectToScreen(x, y + 0.34, z, xrCam);
      const pTop  = projectToScreen(x, y + 0.68, z, xrCam);
      if (xrCam) {
        if (!pFoot || !pFoot.inFront || !pMid || !pMid.inFront) {
          return { ok: false, failed: "inFOV" };
        }
        if (
          pFoot.x < 0.12 || pFoot.x > 0.88 ||
          pFoot.y < 0.16 || pFoot.y > 0.86 ||
          pMid.x  < 0.10 || pMid.x  > 0.90 ||
          pMid.y  < 0.12 || pMid.y  > 0.86
        ) {
          return { ok: false, failed: "inFOV" };
        }
      }

      // Q3 & Q4: Real horizontal floor + not on/near a vertical wall + no wall blocking line of sight
      if (env.floorMap) {
        if (!env.floorMap.isPointOnValidFloor(x, z)) {
          return { ok: false, failed: "onValidFloor" };
        }
        if (env.floorMap.isNearWall && env.floorMap.isNearWall(x, z, WALL_CLEARANCE_M)) {
          return { ok: false, failed: "notOnOrNearWall" };
        }
        if (env.floorMap.isWallBetween && env.floorMap.isWallBetween(viewerPos.x, viewerPos.z, x, z)) {
          return { ok: false, failed: "notOnOrNearWall" };
        }
        // Clear footprint check around the base (prevents wedging into corners)
        if (env.floorMap.isNearWall) {
          const rFoot = 0.28;
          if (
            env.floorMap.isNearWall(x + rFoot, z, 0.22) ||
            env.floorMap.isNearWall(x - rFoot, z, 0.22) ||
            env.floorMap.isNearWall(x, z + rFoot, 0.22) ||
            env.floorMap.isNearWall(x, z - rFoot, 0.22)
          ) {
            return { ok: false, failed: "notOnOrNearWall" };
          }
        }
      }

      // Q5 & Q6: Real-time WebXR Depth checks ("Is there an object in front of me?" & "Am I on a wall?")
      if (depthInfo && pFoot && pMid) {
        const expectedFootDist = Math.hypot(dx, y - viewerPos.y, dz);
        const expectedMidDist  = Math.hypot(dx, (y + 0.34) - viewerPos.y, dz);
        const expectedTopDist  = Math.hypot(dx, (y + 0.68) - viewerPos.y, dz);

        // Q5: Check 5 points across the Pokémon's silhouette for closer occluding objects
        const samplePts = [
          [pMid.x, pMid.y, expectedMidDist],
          [pMid.x - 0.045, pMid.y, expectedMidDist],
          [pMid.x + 0.045, pMid.y, expectedMidDist],
          [pFoot.x, Math.min(0.95, pFoot.y - 0.02), expectedFootDist],
          [pTop ? pTop.x : pMid.x, pTop ? pTop.y : Math.max(0.05, pMid.y - 0.06), expectedTopDist],
        ];
        let blockedCount = 0;
        for (const [u, v, expD] of samplePts) {
          const d = safeDepthMeters(depthInfo, u, v);
          if (d !== null && d < expD - 0.30) {
            blockedCount++;
          }
        }
        if (blockedCount >= 2) {
          return { ok: false, failed: "noObjectInFront" };
        }

        // Q6: Vertical wall profile check — on open floor, air above the feet is farther than the floor;
        // on a vertical wall/furniture face, mid & top depths stay as close as the feet.
        const dFoot = safeDepthMeters(depthInfo, pFoot.x, pFoot.y);
        const dMid  = safeDepthMeters(depthInfo, pMid.x, pMid.y);
        const dTop  = pTop ? safeDepthMeters(depthInfo, pTop.x, pTop.y) : null;
        if (dFoot !== null && dFoot < expectedFootDist - 0.35) {
          return { ok: false, failed: "noObjectInFront" };
        }
        if (dMid !== null && dTop !== null) {
          const midHitsWall = Math.abs(dMid - expectedMidDist) < 0.22 || dMid < expectedMidDist;
          const topHitsWall = Math.abs(dTop - expectedTopDist) < 0.22 || dTop < expectedTopDist;
          if (midHitsWall && topHitsWall && Math.abs(dTop - dMid) < 0.18) {
            return { ok: false, failed: "notWallInDepth" };
          }
        }
      }

      return { ok: true, pos: new THREE.Vector3(x, y, z) };
    }

    function pickSpawnPosition(viewerPos, viewerFwd, floorY, xrCam, depthInfo) {
      const partnerPos = env.getPartnerPos ? env.getPartnerPos() : null;
      const ctx = { viewerPos, viewerFwd, floorY, xrCam, depthInfo, partnerPos };
      const candidates = [];

      // 1. Gather real confirmed horizontal floor candidates from floorMap
      if (env.floorMap && typeof env.floorMap.getFloorCandidates === "function") {
        const floorCands = env.floorMap.getFloorCandidates();
        for (const pt of floorCands) candidates.push(pt);
      }

      // 2. Also sample a few forward FOV floor points (validated strictly by runSpawnQuestions!)
      if (viewerFwd) {
        const baseAng = Math.atan2(viewerFwd.x, viewerFwd.z);
        for (let i = 0; i < 10; i++) {
          const ang = baseAng + (Math.random() - 0.5) * (Math.PI * 0.38); // within ±34° FOV
          const dist = SPAWN_MIN_M + Math.random() * (SPAWN_MAX_M - SPAWN_MIN_M);
          candidates.push({
            x: viewerPos.x + Math.sin(ang) * dist,
            z: viewerPos.z + Math.cos(ang) * dist,
            y: floorY,
            source: "fov-probe",
          });
        }
      }

      // Shuffle so natural spawns vary across the visible floor in FOV
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidates[i];
        candidates[i] = candidates[j];
        candidates[j] = tmp;
      }

      for (const cand of candidates) {
        const check = runSpawnQuestions(cand, ctx);
        if (check.ok) return check.pos;
      }
      return null;
    }

    async function spawnOne(viewerPos, viewerFwd, floorY, forcedOpts = {}, xrCam = null, depthInfo = null, lightColor = null) {
      if (spawning || paused) return null;
      const sc3 = env.getScene();
      if (!sc3 || !global.GameState || !viewerPos) return null;
      const pos = pickSpawnPosition(viewerPos, viewerFwd, floorY, xrCam, depthInfo);
      if (!pos) {
        // No valid unobstructed floor spot in current FOV — retry quickly once user looks at open floor
        spawnCooldown = 1.8;
        return null;
      }
      spawning = true;
      try {
        ensureSharedTextures();
        const wildMon = await global.GameState.rollWildPokemon(forcedOpts);
        if (!wildMon || paused) return null;

        const sheet = await env.loadWildSheet(wildMon);
        if (!sheet || !sheet.tex || paused) {
          if (sheet && sheet.tex) sheet.tex.dispose();
          return null;
        }

        const grp = new THREE.Group();
        grp.position.copy(pos);

        // Compute normalized real-world height using measured opaque sprite bounds (prevents tiny Gen 6-8 or gigantic dragons)
        const fw = Math.max(1, sheet.fw || 64);
        const fh = Math.max(1, sheet.fh || 64);
        const b = sheet.bounds || { contentW: fw, contentH: fh, bottomPad: 0 };
        const contentH = Math.max(8, b.contentH || fh);
        const contentW = Math.max(8, b.contentW || fw);
        const meterUnit = Number.isFinite(sheet.meterUnit) && sheet.meterUnit > 0 ? sheet.meterUnit : 1;
        // Soft natural variation: clamp visible height between 0.34 m and 0.92 m
        const targetH = Math.max(0.34, Math.min(0.92, (wildMon.heightMeters || 0.65) * 0.95)) * meterUnit;
        let metersPerPx = targetH / contentH;
        // Also cap visible width so ultra-wide sprites never look giant
        const maxVisW = 1.15 * meterUnit;
        if (contentW * metersPerPx > maxVisW) {
          metersPerPx = maxVisW / contentW;
        }
        const w = fw * metersPerPx;
        const h = fh * metersPerPx;
        const visW = contentW * metersPerPx;
        const visH = contentH * metersPerPx;
        const footOffset = -(b.bottomPad || 0) * metersPerPx;
        const baseY = h * 0.5 + footOffset;

        const sprGeo = new THREE.PlaneGeometry(w, h);
        const sprMat = new THREE.MeshBasicMaterial({
          map: sheet.tex,
          transparent: true,
          alphaTest: 0.35,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        const sprMesh = new THREE.Mesh(sprGeo, sprMat);
        sprMesh.position.y = baseY;
        sprMesh.renderOrder = 4;
        grp.add(sprMesh);

        // Ground shadow sized to actual visible width
        const shdGeo = new THREE.PlaneGeometry(visW * 0.9, visW * 0.54);
        shdGeo.rotateX(-Math.PI / 2);
        const shdMat = new THREE.MeshBasicMaterial({
          map: shdTex, transparent: true, opacity: 0.52, depthWrite: false,
        });
        const shdMesh = new THREE.Mesh(shdGeo, shdMat);
        shdMesh.position.y = 0.004;
        shdMesh.renderOrder = 1;
        grp.add(shdMesh);

        // Aggressive Pokémon: two staggered expanding red danger pulse rings on the floor!
        const pulses = [];
        let alertMesh = null;
        if (wildMon.temperament === "aggressive") {
          for (let i = 0; i < 2; i++) {
            const rGeo = new THREE.RingGeometry(0.16, 0.21, 32);
            rGeo.rotateX(-Math.PI / 2);
            const rMat = new THREE.MeshBasicMaterial({
              color: 0xef4444, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide,
            });
            const rMesh = new THREE.Mesh(rGeo, rMat);
            rMesh.position.y = 0.009 + i * 0.001;
            rMesh.renderOrder = 2;
            grp.add(rMesh);
            pulses.push({ mesh: rMesh, mat: rMat, phase: i * 0.5 });
          }
          const aGeo = new THREE.PlaneGeometry(0.24, 0.24);
          const aMat = new THREE.MeshBasicMaterial({
            map: alertTex, transparent: true, opacity: 0.98, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
          });
          alertMesh = new THREE.Mesh(aGeo, aMat);
          alertMesh.position.set(0, visH + 0.20, 0);
          alertMesh.visible = false;
          alertMesh.renderOrder = 8;
          grp.add(alertMesh);
        }

        sc3.add(grp);
        // Burst grass blades & leaves around the newly spawned wild Pokémon!
        spawnGrassBurst(pos, visW, visH, lightColor);
        const roamer = {
          wildMon,
          temperament: wildMon.temperament || "peaceful",
          grp,
          sprMesh,
          sprMat,
          shdMesh,
          sheetTex: sheet.tex,
          frames: sheet.frames || 1,
          durs: sheet.durs || [100],
          frameIdx: 0,
          frameAcc: 0,
          monH: visH,
          monW: visW,
          baseY,
          pulses,
          alertMesh,
          facingAngle: Math.random() * Math.PI * 2,
          age: 0,
          spawnAnimT: 0.42, // Pop-out hop from grass burst
          maxAge: 62 + Math.random() * 25,
          idleT: 2.0 + Math.random() * 3.5,
          move: null, // { from, to, t, dur, hops }
          alertState: null, // { t, dur, from, to }
          zzzCooldown: 0.5 + Math.random() * 0.8,
          lastDist: 99,
          lastScreen: { x: 0.5, y: 0.5, inFront: false },
        };
        roamers.push(roamer);
        return roamer;
      } catch (e) {
        return null;
      } finally {
        spawning = false;
      }
    }

    function updateFrameUV(r, dt) {
      if (r.frames <= 1) return;
      r.frameAcc += dt * 1000;
      const dur = r.durs[r.frameIdx] || 100;
      if (r.frameAcc >= dur) {
        r.frameAcc %= dur;
        r.frameIdx = (r.frameIdx + 1) % r.frames;
        r.sheetTex.offset.x = r.frameIdx / r.frames;
      }
    }

    function update(dt, viewerPos, viewerFwd, lightColor, xrCam, floorY, depthInfo = null) {
      if (paused || !viewerPos) return { count: roamers.length, nearestAlert: null };

      // 1. Update floating Zzz & grass burst particles
      const sc3 = env.getScene();
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age < 0) {
          p.mesh.visible = false;
          continue;
        }
        p.mesh.visible = true;
        if (p.age >= p.life) {
          if (sc3) sc3.remove(p.mesh);
          p.geo.dispose(); p.mat.dispose();
          particles.splice(i, 1);
          continue;
        }
        const u = p.age / p.life;
        if (p.kind === "grass") {
          p.vy -= (p.gravity || 2.6) * dt;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y = Math.max(p.floorY || 0, p.mesh.position.y + p.vy * dt);
          p.mesh.position.z += p.vz * dt;
          p.mesh.rotation.z += (p.spin || 0) * dt;
          const sc = u < 0.2 ? (0.45 + (u / 0.2) * 0.75) : (1.2 - (u - 0.2) * 0.55);
          p.mesh.scale.set(sc, sc, 1);
          p.mat.opacity = u > 0.55 ? Math.max(0, 1 - (u - 0.55) / 0.45) : 0.98;
          if (lightColor) p.mat.color.copy(lightColor);
        } else {
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mat.opacity = Math.max(0, 1 - u);
          const s = 0.75 + u * 0.55;
          p.mesh.scale.set(s, s, 1);
        }
        p.mesh.rotation.y = Math.atan2(viewerPos.x - p.mesh.position.x, viewerPos.z - p.mesh.position.z);
      }

      // 2. Spawn new roaming Pokémon periodically inside player's FOV after passing all spatial checks
      spawnCooldown -= dt;
      if (spawnCooldown <= 0 && roamers.length < MAX_ROAMERS && !spawning) {
        spawnCooldown = 5.5 + Math.random() * 4.0;
        spawnOne(viewerPos, viewerFwd, floorY, {}, xrCam, depthInfo, lightColor);
      }

      let nearestAggroDist = 99;
      let aggroTriggered = null;

      // 3. Update each roaming Pokémon
      for (let i = roamers.length - 1; i >= 0; i--) {
        const r = roamers[i];
        r.age += dt;
        updateFrameUV(r, dt);
        if (lightColor) r.sprMat.color.copy(lightColor);

        const pos = r.grp.position;
        const dx = viewerPos.x - pos.x;
        const dz = viewerPos.z - pos.z;
        const dist = Math.hypot(dx, dz);
        r.lastDist = dist;

        // Despawn if expired or too far away (unless mid-charge or mid-capture)
        if (!r.alertState && !r.capturing && (dist > DESPAWN_DIST_M || r.age > r.maxAge)) {
          removeRoamer(r);
          continue;
        }

        // Billboard sprite toward viewer
        const toCamYaw = Math.atan2(dx, dz);
        r.sprMesh.rotation.y = toCamYaw;
        if (r.alertMesh) r.alertMesh.rotation.y = toCamYaw;

        // Project to screen for tap hit-test
        if (xrCam) {
          const wp = new THREE.Vector3(pos.x, pos.y + r.monH * 0.5, pos.z);
          wp.project(xrCam);
          r.lastScreen = {
            x: (wp.x + 1) * 0.5,
            y: (1 - wp.y) * 0.5,
            inFront: wp.z > -1 && wp.z < 1,
          };
        }

        // Temperament-specific behavior (with grass pop-out entrance during first 0.42s)
        if (r.capturing) {
          // Frozen in place while Pokémon GO–style Poké Ball capture animation runs
          continue;
        } else if (r.spawnAnimT > 0) {
          r.spawnAnimT = Math.max(0, r.spawnAnimT - dt);
          const p = 1 - r.spawnAnimT / 0.42;
          const sc = p < 0.72 ? (0.25 + (p / 0.72) * 0.85) : (1.10 - ((p - 0.72) / 0.28) * 0.10);
          const hop = Math.sin(p * Math.PI) * 0.18;
          r.sprMesh.scale.set(sc, sc, 1);
          r.sprMesh.position.y = r.baseY + hop;
          if (r.shdMesh) r.shdMesh.scale.set(sc, 1, sc);
        } else if (r.temperament === "sleeping") {
          // Gentle slow breathing squash/stretch + floating Zzz
          const breath = Math.sin(r.age * 2.2);
          r.sprMesh.scale.set(1 + breath * 0.03, 1 - breath * 0.045, 1);
          r.sprMesh.position.y = r.baseY * (1 - breath * 0.045);
          r.zzzCooldown -= dt;
          if (r.zzzCooldown <= 0) {
            r.zzzCooldown = 1.25 + Math.random() * 0.65;
            spawnZzz(pos, r.monH);
          }
        } else if (r.temperament === "aggressive") {
          if (dist < nearestAggroDist) nearestAggroDist = dist;
          // Expanding red danger pulses on the floor
          for (const p of r.pulses) {
            p.phase = (p.phase + dt * 0.72) % 1;
            const sc = 0.7 + p.phase * 3.8;
            p.mesh.scale.set(sc, sc, 1);
            p.mat.opacity = Math.max(0, (1 - p.phase) * 0.85);
          }

          if (r.alertState) {
            // Charging toward the player!
            r.alertState.t += dt;
            const k = Math.min(1, r.alertState.t / r.alertState.dur);
            pos.lerpVectors(r.alertState.from, r.alertState.to, k);
            const hop = Math.abs(Math.sin(k * Math.PI * 3)) * 0.16;
            r.sprMesh.position.y = r.baseY + hop;
            if (r.alertMesh) {
              r.alertMesh.visible = true;
              r.alertMesh.position.y = r.monH + 0.24 + Math.sin(r.alertState.t * 22) * 0.03;
            }
            if (k >= 1 && !aggroTriggered) {
              aggroTriggered = r;
            }
          } else {
            // Check vision range (cone in front OR close proximity)
            const fx = Math.sin(r.facingAngle);
            const fz = Math.cos(r.facingAngle);
            const invD = 1 / Math.max(0.001, dist);
            const dot = fx * (dx * invD) + fz * (dz * invD);
            const spotted = dist <= AGGRO_CLOSE_DIST_M || (dist <= AGGRO_CONE_DIST_M && dot >= AGGRO_COS_HALF);
            if (spotted) {
              // Lock on and charge!
              const stopDist = Math.max(0.95, dist - 0.85);
              const chargeTo = new THREE.Vector3(
                viewerPos.x - (dx * invD) * stopDist,
                pos.y,
                viewerPos.z - (dz * invD) * stopDist
              );
              r.alertState = { t: 0, dur: 0.65, from: pos.clone(), to: chargeTo };
              r.move = null;
              if (r.alertMesh) r.alertMesh.visible = true;
              if (global.BattleSFX) global.BattleSFX.weakHit();
            } else {
              updateWander(r, dt, viewerPos);
            }
          }
        } else {
          // Peaceful: calm occasional wandering
          updateWander(r, dt, viewerPos);
        }
      }

      // If an aggressive Pokémon finished charging, engage battle!
      if (aggroTriggered) {
        const mon = aggroTriggered.wildMon;
        const engagePos = aggroTriggered.grp.position.clone();
        removeRoamer(aggroTriggered);
        if (env.onAggroBattle) env.onAggroBattle(mon, engagePos);
      }

      return {
        count: roamers.length,
        aggroNearby: nearestAggroDist <= AGGRO_CONE_DIST_M + 0.9,
        nearestAggroDist,
      };
    }

    function updateWander(r, dt, viewerPos) {
      if (r.move) {
        r.move.t += dt;
        const k = Math.min(1, r.move.t / r.move.dur);
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        r.grp.position.lerpVectors(r.move.from, r.move.to, ease);
        const hop = Math.abs(Math.sin(k * Math.PI * r.move.hops)) * 0.11;
        r.sprMesh.position.y = r.baseY + hop;
        if (k >= 1) {
          r.sprMesh.position.y = r.baseY;
          r.move = null;
          r.idleT = 3.5 + Math.random() * 4.5;
        }
      } else {
        r.idleT -= dt;
        if (r.idleT <= 0) {
          let picked = null;
          for (let attempt = 0; attempt < 6; attempt++) {
            const ang = Math.random() * Math.PI * 2;
            const step = 0.55 + Math.random() * 0.95;
            const nx = r.grp.position.x + Math.sin(ang) * step;
            const nz = r.grp.position.z + Math.cos(ang) * step;
            const nextDist = Math.hypot(nx - viewerPos.x, nz - viewerPos.z);
            if (nextDist < 1.35 || nextDist > 5.0) continue;
            if (env.floorMap) {
              const mx = (r.grp.position.x + nx) * 0.5;
              const mz = (r.grp.position.z + nz) * 0.5;
              if (
                !env.floorMap.isPointOnValidFloor(nx, nz) ||
                !env.floorMap.isPointOnValidFloor(mx, mz) ||
                (env.floorMap.isNearWall && env.floorMap.isNearWall(nx, nz, 0.38))
              ) {
                continue;
              }
            }
            picked = { ang, step, nx, nz };
            break;
          }
          if (picked) {
            r.facingAngle = picked.ang;
            r.move = {
              from: r.grp.position.clone(),
              to: new THREE.Vector3(picked.nx, r.grp.position.y, picked.nz),
              t: 0,
              dur: 0.8 + picked.step * 0.65,
              hops: Math.max(2, Math.round(picked.step * 2.5)),
            };
          } else {
            r.facingAngle = Math.atan2(viewerPos.x - r.grp.position.x, viewerPos.z - r.grp.position.z);
            r.idleT = 2.5;
          }
        }
      }
    }

    function tryTap(opts = {}) {
      if (paused || !roamers.length) return { handled: false };
      let best = null;
      let bestScore = 999;
      for (const r of roamers) {
        if (!r.lastScreen.inFront || r.capturing) continue;
        const sx = opts.screenX !== undefined ? opts.screenX : 0.5;
        const sy = opts.screenY !== undefined ? opts.screenY : 0.5;
        const screenDist = Math.hypot(r.lastScreen.x - sx, r.lastScreen.y - sy);
        if (screenDist < 0.24 && screenDist < bestScore) {
          bestScore = screenDist;
          best = r;
        }
      }
      if (!best) return { handled: false };
      if (best.lastDist > TAP_RANGE_M) {
        return { handled: true, tooFar: true, dist: best.lastDist, wildMon: best.wildMon };
      }
      const mon = best.wildMon;
      const pos = best.grp.position.clone();
      const temperament = best.temperament;
      removeRoamer(best);
      return { handled: true, triggered: true, wildMon: mon, pos, temperament };
    }

    function setRoamerCapturing(r, capturing) {
      if (!r) return;
      r.capturing = Boolean(capturing);
      if (r.capturing) {
        r.move = null;
        r.alertState = null;
        if (r.alertMesh) r.alertMesh.visible = false;
      } else {
        if (r.grp) r.grp.visible = true;
        if (r.sprMesh) {
          r.sprMesh.visible = true;
          r.sprMesh.scale.set(1, 1, 1);
          r.sprMesh.position.y = r.baseY;
        }
        if (r.shdMesh) {
          r.shdMesh.visible = true;
          r.shdMesh.scale.set(1, 1, 1);
        }
      }
    }

    function setRoamerVisual(r, scale, visible = true) {
      if (!r || !r.sprMesh) return;
      r.sprMesh.visible = visible;
      if (r.shdMesh) r.shdMesh.visible = visible;
      if (visible) {
        const s = Math.max(0.01, scale);
        r.sprMesh.scale.set(s, s, 1);
        if (r.shdMesh) r.shdMesh.scale.set(s, 1, s);
      }
    }

    return {
      update,
      tryTap,
      spawnOne,
      runSpawnQuestions,
      setPaused,
      clear,
      getRoamers: () => roamers,
      setRoamerCapturing,
      setRoamerVisual,
      removeRoamer,
      getCount: () => roamers.length,
    };
  }

  global.ARWildRoam = { createWildRoamController };
})(window);
