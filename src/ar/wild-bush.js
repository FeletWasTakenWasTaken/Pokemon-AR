/**
 * Open-World AR Wild Bush Encounter System (Branch: Wild).
 * Spawns a rustling 3D grass bush 2–3 meters away on the detected floor with
 * the hidden wild Pokémon's dark silhouette peeking out. The player must
 * physically walk close (<= 1.75 m) and tap the bush to trigger the battle.
 */
(function (global) {
  "use strict";

  const TRIGGER_DIST_M = 3.6;
  const MIN_SPAWN_M = 2.0;
  const MAX_SPAWN_M = 3.0;

  function makeLeafTexture() {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 16;
    const x = c.getContext("2d");
    const rows = [
      ".........oo.....",
      ".......ooLLo....",
      "......oLLLLo....",
      ".....oLLMMo.....",
      "....oLLMMo......",
      "...oLMMddo......",
      "..oMMdddo.......",
      "..odddoo........",
      ".oo..o..........",
    ];
    const pal = { o: "#0b3b0e", L: "#4ade80", M: "#22c55e", d: "#15803d" };
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length; col++) {
        const ch = rows[r][col];
        if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(col, r + 3, 1, 1); }
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  function makeShadowTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.65)");
    g.addColorStop(0.6, "rgba(0,0,0,0.4)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeSilhouetteMaterial(tex) {
    return new THREE.ShaderMaterial({
      uniforms: {
        tMap: { value: tex },
        uOpacity: { value: 0.88 },
      },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader: `
        uniform sampler2D tMap;
        uniform float uOpacity;
        varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tMap, vUv);
          if(c.a < 0.45) discard;
          gl_FragColor = vec4(0.05, 0.09, 0.08, uOpacity);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  function bearingArrow(camForward, toBushX, toBushZ) {
    if (!camForward) return "↑";
    const fx = camForward.x, fz = camForward.z;
    const fl = Math.hypot(fx, fz) || 1;
    const bl = Math.hypot(toBushX, toBushZ) || 1;
    const nfx = fx / fl, nfz = fz / fl;
    const nbx = toBushX / bl, nbz = toBushZ / bl;
    const dot = nfx * nbx + nfz * nbz;
    const cross = nfx * nbz - nfz * nbx; // >0 right, <0 left
    const ang = Math.atan2(cross, dot); // -PI..PI, 0 = straight ahead
    const deg = (ang * 180) / Math.PI;
    if (deg >= -25 && deg <= 25) return "↑";
    if (deg > 25 && deg <= 70) return "↗";
    if (deg > 70 && deg <= 115) return "→";
    if (deg > 115 && deg <= 155) return "↘";
    if (deg < -25 && deg >= -70) return "↖";
    if (deg < -70 && deg >= -115) return "←";
    if (deg < -115 && deg >= -155) return "↙";
    return "↓";
  }

  function createWildBushController(env) {
    let bushTex = null, leafTex = null, shdTex = null;
    let bushGrp = null;
    let frontMesh = null, backMesh = null, silMesh = null, silMat = null, shdMesh = null;
    let wildMon = null;
    let active = false;
    let shakeT = 0, shakeDur = 0.52, nextShakeIn = 0.35;
    let lastDist = 99;
    let lastScreen = { x: 0.5, y: 0.5, inFront: false };
    const leaves = [];

    function ensureTextures() {
      if (!bushTex) {
        bushTex = new THREE.TextureLoader().load("assets/ui/wild-bush.png?v=1");
        bushTex.magFilter = bushTex.minFilter = THREE.NearestFilter;
        bushTex.generateMipmaps = false;
        leafTex = makeLeafTexture();
        shdTex = makeShadowTexture();
      }
    }

    function spawnLeaves(origin, count = 4) {
      const sc3 = env.getScene();
      if (!sc3 || !leafTex) return;
      for (let i = 0; i < count; i++) {
        const sz = 0.075 + Math.random() * 0.055;
        const geo = new THREE.PlaneGeometry(sz, sz);
        const mat = new THREE.MeshBasicMaterial({
          map: leafTex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
        });
        const m = new THREE.Mesh(geo, mat);
        m.rotation.order = "YXZ";
        m.renderOrder = 6;
        const ang = Math.random() * Math.PI * 2;
        m.position.set(
          origin.x + (Math.random() - 0.5) * 0.45,
          origin.y + 0.16 + Math.random() * 0.22,
          origin.z + (Math.random() - 0.5) * 0.45
        );
        sc3.add(m);
        leaves.push({
          m, geo, mat,
          vx: Math.cos(ang) * (0.28 + Math.random() * 0.35),
          vy: 0.65 + Math.random() * 0.55,
          vz: Math.sin(ang) * (0.28 + Math.random() * 0.35),
          spin: (Math.random() < 0.5 ? 1 : -1) * (4 + Math.random() * 5),
          age: 0, life: 0.85 + Math.random() * 0.35,
        });
      }
    }

    function clearBushOnly() {
      const sc3 = env.getScene();
      if (bushGrp && sc3) {
        sc3.remove(bushGrp);
        bushGrp.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            if (o.material === silMat && o.material.uniforms && o.material.uniforms.tMap.value) {
              o.material.uniforms.tMap.value.dispose();
            }
            o.material.dispose();
          }
        });
      }
      bushGrp = null; frontMesh = null; backMesh = null; silMesh = null; silMat = null; shdMesh = null;
      wildMon = null;
      active = false;
    }

    function clear() {
      clearBushOnly();
      const sc3 = env.getScene();
      for (const lv of leaves) {
        if (sc3) sc3.remove(lv.m);
        lv.geo.dispose();
        lv.mat.dispose();
      }
      leaves.length = 0;
    }

    function triggerShake(burstCount = 4) {
      shakeT = shakeDur;
      nextShakeIn = 2.1 + Math.random() * 1.5;
      if (bushGrp) spawnLeaves(bushGrp.position, burstCount);
    }

    async function spawn({ mon, spriteSrc, floorY, playerPos, partnerPos }) {
      const sc3 = env.getScene();
      if (!sc3 || !playerPos) return false;
      clearBushOnly();
      ensureTextures();

      let bx, bz, by = floorY;
      if (env.floorMap) {
        const avoid = partnerPos ? [partnerPos] : [];
        const found = env.floorMap.pickSpawnPoint({
          viewerPos: playerPos,
          minDist: 1.45,
          maxDist: 3.4,
          avoidPositions: avoid,
          minSeparation: 1.0,
        });
        if (!found) return { ok: false, reason: "no_floor" };
        bx = found.pos.x;
        by = found.pos.y;
        bz = found.pos.z;
      } else {
        const ang = Math.random() * Math.PI * 2;
        const dist = MIN_SPAWN_M + Math.random() * (MAX_SPAWN_M - MIN_SPAWN_M);
        bx = playerPos.x + Math.cos(ang) * dist;
        bz = playerPos.z + Math.sin(ang) * dist;
      }

      wildMon = mon;

      bushGrp = new THREE.Group();
      bushGrp.position.set(bx, by, bz);

      // Sombra en el suelo
      const shdGeo = new THREE.PlaneGeometry(0.95, 0.55);
      shdGeo.rotateX(-Math.PI / 2);
      shdMesh = new THREE.Mesh(shdGeo, new THREE.MeshBasicMaterial({ map: shdTex, transparent: true, depthWrite: false, opacity: 0.72 }));
      shdMesh.position.y = 0.004;
      shdMesh.renderOrder = 2;
      bushGrp.add(shdMesh);

      // Contenedor billboard (solo gira en Y hacia la cámara)
      const bb = new THREE.Group();
      bb.name = "bb";
      bushGrp.add(bb);

      // Capa trasera del arbusto (un poco más oscura para dar profundidad)
      const backGeo = new THREE.PlaneGeometry(0.94, 0.43).translate(0, 0.215, 0);
      backMesh = new THREE.Mesh(
        backGeo,
        new THREE.MeshBasicMaterial({ map: bushTex, color: 0x8fb890, transparent: true, alphaTest: 0.4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      );
      backMesh.position.z = -0.06;
      backMesh.renderOrder = 3;
      bb.add(backMesh);

      // Silueta oscura del Pokémon oculto dentro del arbusto
      const silGeo = new THREE.PlaneGeometry(0.46, 0.46).translate(0, 0.23, 0);
      const silTex = new THREE.TextureLoader().load(spriteSrc, (t) => {
        t.magFilter = t.minFilter = THREE.NearestFilter;
        t.generateMipmaps = false;
        if (t.image && t.image.width && t.image.height && silMesh) {
          const asp = t.image.width / t.image.height;
          const targetH = Math.max(0.32, Math.min(0.52, (mon.heightMeters || 0.6) * 0.68));
          silMesh.scale.set(targetH * asp / 0.46, targetH / 0.46, 1);
        }
      });
      silMat = makeSilhouetteMaterial(silTex);
      silMesh = new THREE.Mesh(silGeo, silMat);
      silMesh.position.set(0, 0.05, -0.02);
      silMesh.renderOrder = 4;
      bb.add(silMesh);

      // Capa delantera del arbusto (tapa la parte baja de la silueta)
      const frontGeo = new THREE.PlaneGeometry(0.98, 0.44).translate(0, 0.22, 0);
      frontMesh = new THREE.Mesh(
        frontGeo,
        new THREE.MeshBasicMaterial({ map: bushTex, color: 0xffffff, transparent: true, alphaTest: 0.4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      );
      frontMesh.position.z = 0.04;
      frontMesh.renderOrder = 5;
      bb.add(frontMesh);

      sc3.add(bushGrp);
      active = true;
      lastDist = dist;
      triggerShake(5);
      return true;
    }

    function update(dt, camPos, camForward, lightColor, cam3) {
      const sc3 = env.getScene();
      // Actualizar hojas cayendo (incluso justo después de tocar el arbusto)
      for (let i = leaves.length - 1; i >= 0; i--) {
        const lv = leaves[i];
        lv.age += dt;
        if (lv.age >= lv.life) {
          if (sc3) sc3.remove(lv.m);
          lv.geo.dispose();
          lv.mat.dispose();
          leaves.splice(i, 1);
          continue;
        }
        const u = lv.age / lv.life;
        lv.m.position.x += lv.vx * dt;
        lv.m.position.y = Math.max(bushGrp ? bushGrp.position.y + 0.01 : 0.01, lv.m.position.y + lv.vy * dt);
        lv.m.position.z += lv.vz * dt;
        lv.vy -= 1.8 * dt;
        lv.m.rotation.z += lv.spin * dt;
        lv.mat.opacity = Math.max(0, (1 - u) * 0.95);
        if (camPos) lv.m.rotation.y = Math.atan2(camPos.x - lv.m.position.x, camPos.z - lv.m.position.z);
      }

      if (!active || !bushGrp || !camPos) {
        return { active: false, dist: 99, inRange: false, arrow: "↑" };
      }

      // Orientar arbusto hacia el jugador (solo Y)
      const bb = bushGrp.getObjectByName("bb");
      if (bb) {
        bb.rotation.y = Math.atan2(camPos.x - bushGrp.position.x, camPos.z - bushGrp.position.z);
      }

      // Iluminación ambiental real de la cámara AR
      if (lightColor && frontMesh && backMesh) {
        frontMesh.material.color.copy(lightColor);
        backMesh.material.color.setRGB(lightColor.r * 0.78, lightColor.g * 0.84, lightColor.b * 0.78);
      }

      // Sacudida periódica del arbusto y asomo de la silueta
      nextShakeIn -= dt;
      if (nextShakeIn <= 0) {
        triggerShake(4);
      }
      if (shakeT > 0) {
        shakeT = Math.max(0, shakeT - dt);
        const p = 1 - shakeT / shakeDur;
        const wiggle = Math.sin(p * Math.PI * 6) * (1 - p) * 0.14;
        const sq = Math.sin(p * Math.PI * 3) * (1 - p) * 0.08;
        if (frontMesh) { frontMesh.rotation.z = wiggle; frontMesh.scale.set(1 + sq, 1 - sq * 0.6, 1); }
        if (backMesh) { backMesh.rotation.z = -wiggle * 0.7; }
        if (silMesh) { silMesh.position.y = 0.05 + Math.sin(p * Math.PI) * 0.07; }
      } else {
        if (frontMesh) { frontMesh.rotation.z = 0; frontMesh.scale.set(1, 1, 1); }
        if (backMesh) { backMesh.rotation.z = 0; }
        if (silMesh) { silMesh.position.y = 0.05; }
      }

      const dx = bushGrp.position.x - camPos.x;
      const dz = bushGrp.position.z - camPos.z;
      lastDist = Math.hypot(dx, dz);
      const arrow = bearingArrow(camForward, dx, dz);

      // Proyectar centro del arbusto a pantalla (0..1) para detectar toque
      if (cam3) {
        const proj = new THREE.Vector3(bushGrp.position.x, bushGrp.position.y + 0.26, bushGrp.position.z);
        proj.project(cam3);
        lastScreen = {
          x: (proj.x + 1) * 0.5,
          y: (1 - proj.y) * 0.5,
          inFront: proj.z >= -1 && proj.z <= 1,
        };
      }

      return {
        active: true,
        dist: lastDist,
        inRange: lastDist <= TRIGGER_DIST_M,
        arrow,
        screenPos: lastScreen,
      };
    }

    function tryTap({ clientX, clientY, isXRSelect = false } = {}) {
      if (!active || !bushGrp || !wildMon) return { handled: false };

      let hit = false;
      if (isXRSelect) {
        // En WebXR select (toque directo en la vista AR): si el arbusto está en pantalla / al frente
        hit = lastScreen.inFront && Math.hypot(lastScreen.x - 0.5, lastScreen.y - 0.5) < 0.48;
      } else if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
        const sx = lastScreen.x * window.innerWidth;
        const sy = lastScreen.y * window.innerHeight;
        hit = lastScreen.inFront && Math.hypot(clientX - sx, clientY - sy) < 120;
      }

      if (!hit) return { handled: false };

      if (lastDist > TRIGGER_DIST_M) {
        triggerShake(3);
        return { handled: true, tooFar: true, dist: lastDist };
      }

      const pos = bushGrp.position.clone();
      const mon = wildMon;
      spawnLeaves(pos, 12);
      clearBushOnly();
      return { handled: true, triggered: true, wildMon: mon, bushPos: pos };
    }

    return {
      spawn,
      update,
      tryTap,
      clear,
      isActive: () => active,
      TRIGGER_DIST_M,
    };
  }

  global.ARWildBush = { createWildBushController, TRIGGER_DIST_M };
})(window);
