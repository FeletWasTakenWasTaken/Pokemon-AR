/**
 * Battle Move VFX Engine (works in both 3D WebXR AR and 2D Stage).
 * - Physical: parabolic jump & strike toward defender
 * - Special: dual-color type-themed energy beam + light type tint on defender
 * - Buff: rising pixel arrows (↑) + light red tint
 * - Debuff: falling pixel arrows (↓) + light blue tint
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

  function createBattleVFX(env) {
    let fxGrp = null;
    let upTex = null, downTex = null;
    const active3D = [];

    const state = {
      // Physical jump animation state (0..1)
      jump: { active: false, who: "player", t: 0, dur: 0.42 },
      // Tint state for wild & player sprites (used in AR shader)
      wildTint:   { color: [1, 1, 1], amt: 0, t: 0, dur: 0.5 },
      playerTint: { color: [1, 1, 1], amt: 0, t: 0, dur: 0.5 },
    };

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
      }
      return true;
    }

    function setTint(targetWho, hex, strength, dur) {
      const slot = targetWho === "wild" ? state.wildTint : state.playerTint;
      slot.color = hexToRgb01(hex);
      slot.amt = strength;
      slot.t = 0;
      slot.dur = dur;

      // 2D tint feedback
      const imgEl = targetWho === "wild" ? env.wildImg : env.allyImg;
      if (imgEl) {
        imgEl.style.filter = `url(#tint) drop-shadow(0 0 8px ${hex})`;
        imgEl.style.boxShadow = "none";
        setTimeout(() => {
          imgEl.style.filter = "url(#tint)";
        }, Math.round(dur * 1000));
      }
    }

    function spawnBeam3D(fromPos, toPos, colors) {
      if (!ensure3D()) return;
      const start = fromPos.clone().add(new THREE.Vector3(0, 0.35, 0));
      const end = toPos.clone().add(new THREE.Vector3(0, 0.35, 0));
      const dir = end.clone().sub(start);
      const len = Math.max(0.2, dir.length());
      const mid = start.clone().add(end).multiplyScalar(0.5);

      const outerGeo = new THREE.CylinderGeometry(0.055, 0.055, len, 8, 1, true);
      const outerMat = new THREE.MeshBasicMaterial({
        color: colors[0], transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide,
      });
      const innerGeo = new THREE.CylinderGeometry(0.026, 0.026, len, 8, 1, true);
      const innerMat = new THREE.MeshBasicMaterial({
        color: colors[1], transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide,
      });
      const beam = new THREE.Group();
      beam.add(new THREE.Mesh(outerGeo, outerMat), new THREE.Mesh(innerGeo, innerMat));
      beam.position.copy(mid);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      beam.renderOrder = 5;
      fxGrp.add(beam);
      active3D.push({ kind: "beam", obj: beam, mats: [outerMat, innerMat], geos: [outerGeo, innerGeo], age: 0, life: 0.44 });
    }

    function spawnArrows3D(anchorPos, isBuff) {
      if (!ensure3D()) return;
      const tex = isBuff ? upTex : downTex;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const r = 0.16 + Math.random() * 0.14;
        const geo = new THREE.PlaneGeometry(0.11, 0.11);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
        const m = new THREE.Mesh(geo, mat);
        m.renderOrder = 5;
        const y0 = isBuff ? 0.08 + Math.random() * 0.15 : 0.55 + Math.random() * 0.2;
        m.position.set(anchorPos.x + Math.cos(ang) * r, anchorPos.y + y0, anchorPos.z + Math.sin(ang) * r);
        fxGrp.add(m);
        active3D.push({
          kind: "arrow", obj: m, mats: [mat], geos: [geo],
          vy: isBuff ? 0.65 : -0.65,
          age: -i * 0.04, life: 0.62,
        });
      }
    }

    function spawnBeam2D(who, colors) {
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
      const x2 = tr.left + tr.width / 2 - sr.left;
      const y2 = tr.top + tr.height * 0.45 - sr.top;
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;

      const beam = document.createElement("div");
      beam.className = "vfx-beam-2d";
      beam.style.left = x1 + "px";
      beam.style.top = y1 + "px";
      beam.style.width = dist + "px";
      beam.style.transform = `translateY(-50%) rotate(${ang}deg)`;
      beam.style.background = `linear-gradient(180deg, ${colors[0]} 0%, ${colors[1]} 50%, ${colors[0]} 100%)`;
      beam.style.boxShadow = `0 0 14px ${colors[0]}, 0 0 6px ${colors[1]}`;
      stage.appendChild(beam);
      setTimeout(() => beam.remove(), 440);
    }

    function spawnArrows2D(targetWho, isBuff) {
      const host = targetWho === "wild" ? env.wildSpriteEl : env.allySpriteEl;
      if (!host) return;
      for (let i = 0; i < 6; i++) {
        const el = document.createElement("span");
        el.className = isBuff ? "vfx-arrow-2d up" : "vfx-arrow-2d down";
        el.textContent = isBuff ? "▲" : "▼";
        el.style.left = (15 + (i * 14)) + "%";
        el.style.animationDelay = (i * 55) + "ms";
        host.appendChild(el);
        setTimeout(() => el.remove(), 760);
      }
    }

    function triggerPhysical2D(who) {
      const el = who === "player" ? env.allySpriteEl : env.wildSpriteEl;
      if (!el) return;
      const cls = who === "player" ? "jump-ally" : "jump-wild";
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      setTimeout(() => el.classList.remove(cls), 440);
    }

    async function playMove({ who, move, hit, damage }) {
      const foeWho = who === "player" ? "wild" : "player";
      const inAR = env.isInAR();
      const wildGrp = env.getWildGrp();
      const allyGrp = env.getAllyGrp();

      if (move.cat === "physical") {
        // Salto parabólico y golpe
        state.jump = { active: true, who, t: 0, dur: 0.42 };
        if (!inAR) triggerPhysical2D(who);
        await new Promise((r) => setTimeout(r, 220));
        if (hit && damage > 0) setTint(foeWho, "#ffffff", 0.65, 0.22);
        await new Promise((r) => setTimeout(r, 220));
      } else if (move.cat === "special") {
        // Rayo bicolor del tipo del movimiento + tinte suave al defensor
        const colors = getBeamColors(move.type);
        if (inAR && wildGrp && allyGrp) {
          const fromPos = who === "player" ? allyGrp.position : wildGrp.position;
          const toPos = who === "player" ? wildGrp.position : allyGrp.position;
          spawnBeam3D(fromPos, toPos, colors);
        } else {
          spawnBeam2D(who, colors);
        }
        await new Promise((r) => setTimeout(r, 140));
        if (hit && damage > 0) setTint(foeWho, colors[0], 0.42, 0.52);
        await new Promise((r) => setTimeout(r, 320));
      } else if (move.statEffect) {
        // Buff (flechas arriba + rojo) o Debuff (flechas abajo + azul)
        const isBuff = move.statEffect.delta > 0;
        const targetWho = move.statEffect.target === "self" ? who : foeWho;
        const tintHex = isBuff ? "#ef4444" : "#3b82f6";
        if (inAR && wildGrp && allyGrp) {
          const pos = targetWho === "wild" ? wildGrp.position : allyGrp.position;
          spawnArrows3D(pos, isBuff);
        } else {
          spawnArrows2D(targetWho, isBuff);
        }
        setTint(targetWho, tintHex, 0.36, 0.65);
        await new Promise((r) => setTimeout(r, 460));
      }
    }

    function update3D(dt, camPos, wildGrp, allyGrp, wildSpr, allySpr) {
      // 1. Update physical jump offset (world-space vector from attacker toward defender)
      let wildJumpOffset = [0, 0, 0];
      let allyJumpOffset = [0, 0, 0];
      if (state.jump.active) {
        state.jump.t += dt;
        const u = Math.min(1, state.jump.t / state.jump.dur);
        const strike = u < 0.55 ? u / 0.55 : (1 - u) / 0.45;
        const arcY = Math.sin(u * Math.PI) * 0.38;
        if (wildGrp && allyGrp) {
          const from = state.jump.who === "player" ? allyGrp.position : wildGrp.position;
          const to = state.jump.who === "player" ? wildGrp.position : allyGrp.position;
          const dx = (to.x - from.x) * 0.72 * strike;
          const dz = (to.z - from.z) * 0.72 * strike;
          if (state.jump.who === "player") allyJumpOffset = [dx, arcY, dz];
          else wildJumpOffset = [dx, arcY, dz];
        }
        if (u >= 1) state.jump.active = false;
      }

      // 2. Update sprite tints (type / buff / debuff / impact)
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

      // 3. Update 3D beams & arrows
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
        if (it.kind === "beam") {
          const pulse = 1 + Math.sin(u * Math.PI * 6) * 0.18;
          const fade = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
          it.obj.scale.set(pulse, 1, pulse);
          it.mats[0].opacity = 0.78 * fade;
          it.mats[1].opacity = 0.95 * fade;
        } else if (it.kind === "arrow") {
          it.obj.position.y += it.vy * dt;
          it.mats[0].opacity = (1 - u) * 0.95;
          if (camPos) {
            it.obj.rotation.y = Math.atan2(camPos.x - it.obj.position.x, camPos.z - it.obj.position.z);
          }
        }
      }

      return { wildJumpOffset, allyJumpOffset };
    }

    return { playMove, update3D, getBeamColors };
  }

  global.BattleVFX = { createBattleVFX, getBeamColors, TYPE_BEAM_COLORS };
})(window);
