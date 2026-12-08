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
  const SPAWN_MIN_M = 2.0;
  const SPAWN_MAX_M = 4.3;
  const DESPAWN_DIST_M = 8.5;
  const TAP_RANGE_M = 4.5;
  const AGGRO_CONE_DIST_M = 2.25;
  const AGGRO_CLOSE_DIST_M = 1.25;
  const AGGRO_COS_HALF = Math.cos((62 * Math.PI) / 180);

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

  function createWildRoamController(env) {
    let shdTex = null;
    let alertTex = null;
    let zzzTex = null;
    const roamers = [];
    const particles = [];
    let spawning = false;
    let spawnCooldown = 1.6;
    let paused = false;

    function ensureSharedTextures() {
      if (!shdTex) shdTex = makeShadowTexture();
      if (!alertTex) alertTex = makeBadgeTexture("!", "#dc2626", "#ffffff", "#fef2f2");
      if (!zzzTex) zzzTex = makeZzzTexture();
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
        mesh, geo, mat,
        vx: (Math.random() - 0.5) * 0.10,
        vy: 0.24 + Math.random() * 0.08,
        vz: (Math.random() - 0.5) * 0.10,
        age: 0, life: 1.55,
      });
    }

    function pickSpawnPosition(viewerPos, viewerFwd, floorY) {
      const partnerPos = env.getPartnerPos ? env.getPartnerPos() : null;
      // Strict horizontal floor-map mode: only spawn on real detected floor points (never walls!)
      if (env.floorMap) {
        const avoid = [];
        if (partnerPos) avoid.push(partnerPos);
        for (const r of roamers) avoid.push(r.grp.position);
        const found = env.floorMap.pickSpawnPoint({
          viewerPos,
          minDist: 1.45,
          maxDist: SPAWN_MAX_M,
          avoidPositions: avoid,
          minSeparation: 1.25,
        });
        return found ? found.pos : null;
      }

      const baseAng = viewerFwd ? Math.atan2(viewerFwd.x, viewerFwd.z) : 0;
      for (let attempt = 0; attempt < 12; attempt++) {
        const spread = attempt < 6 ? (Math.random() - 0.5) * Math.PI * 1.15 : (Math.random() - 0.5) * Math.PI * 2;
        const ang = baseAng + spread;
        const dist = SPAWN_MIN_M + Math.random() * (SPAWN_MAX_M - SPAWN_MIN_M);
        const x = viewerPos.x + Math.sin(ang) * dist;
        const z = viewerPos.z + Math.cos(ang) * dist;
        let ok = true;
        if (partnerPos && Math.hypot(x - partnerPos.x, z - partnerPos.z) < 1.35) ok = false;
        for (const r of roamers) {
          if (Math.hypot(x - r.grp.position.x, z - r.grp.position.z) < 1.35) { ok = false; break; }
        }
        if (ok) return new THREE.Vector3(x, floorY, z);
      }
      return new THREE.Vector3(viewerPos.x + Math.sin(baseAng) * 2.8, floorY, viewerPos.z + Math.cos(baseAng) * 2.8);
    }

    async function spawnOne(viewerPos, viewerFwd, floorY, forcedOpts = {}) {
      if (spawning || paused) return null;
      const sc3 = env.getScene();
      if (!sc3 || !global.GameState || !viewerPos) return null;
      const pos = pickSpawnPosition(viewerPos, viewerFwd, floorY);
      if (!pos) {
        // Not enough scanned horizontal floor yet — retry quickly once user looks around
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

    function update(dt, viewerPos, viewerFwd, lightColor, xrCam, floorY) {
      if (paused || !viewerPos) return { count: roamers.length, nearestAlert: null };

      // 1. Update floating Zzz particles
      const sc3 = env.getScene();
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          if (sc3) sc3.remove(p.mesh);
          p.geo.dispose(); p.mat.dispose();
          particles.splice(i, 1);
          continue;
        }
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mat.opacity = Math.max(0, 1 - p.age / p.life);
        const s = 0.75 + (p.age / p.life) * 0.55;
        p.mesh.scale.set(s, s, 1);
        p.mesh.rotation.y = Math.atan2(viewerPos.x - p.mesh.position.x, viewerPos.z - p.mesh.position.z);
      }

      // 2. Spawn new roaming Pokémon periodically up to MAX_ROAMERS
      spawnCooldown -= dt;
      if (spawnCooldown <= 0 && roamers.length < MAX_ROAMERS && !spawning) {
        spawnCooldown = 5.5 + Math.random() * 4.0;
        spawnOne(viewerPos, viewerFwd, floorY);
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

        // Despawn if expired or too far away (unless mid-charge)
        if (!r.alertState && (dist > DESPAWN_DIST_M || r.age > r.maxAge)) {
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

        // Temperament-specific behavior
        if (r.temperament === "sleeping") {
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
              if (!env.floorMap.isPointOnValidFloor(nx, nz) || !env.floorMap.isPointOnValidFloor(mx, mz)) {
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
        if (!r.lastScreen.inFront) continue;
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

    return {
      update,
      tryTap,
      spawnOne,
      setPaused,
      clear,
      getCount: () => roamers.length,
    };
  }

  global.ARWildRoam = { createWildRoamController };
})(window);
