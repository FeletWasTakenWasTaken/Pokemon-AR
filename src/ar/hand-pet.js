/**
 * Experimental Self-Contained IRL Hand-Petting Module for WebXR AR (Branch: Wild).
 * Completely isolated: to remove this feature, simply delete this file and its <script> tag.
 *
 * Uses WebXR `camera-access` texture downsampled to 160×120 at ~7 FPS + MediaPipe HandLandmarker
 * (lazy-loaded from CDN only when activated) to detect petting strokes over your AR Pokémon.
 */
(function (global) {
  "use strict";

  const VISION_ESM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  const WASM_ROOT  = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
  const MODEL_URL  = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

  const FRAME_W = 160;
  const FRAME_H = 120;
  const SAMPLE_MS = 140; // ~7 FPS: liviano para móviles

  function createHandPetController(env) {
    let active = false;
    let loading = false;
    let landmarker = null;
    let rt = null;
    let buf = null;
    let cv = null;
    let cx = null;
    let imgData = null;
    let lastSampleAt = 0;

    // Estado del gesto de caricia
    let lastHx = null, lastHy = null;
    let strokeAccum = 0;
    let lastDirX = 0;
    let reversals = 0;
    let lastTriggerAt = 0;

    function setHud(text, showClose = true) {
      const el = env.hudEl;
      if (!el) return;
      if (!text) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      el.innerHTML = `<span>${text}</span>${showClose ? '<button type="button" id="handPetStopBtn" class="pet-x">✕</button>' : ""}`;
      const stopBtn = el.querySelector("#handPetStopBtn");
      if (stopBtn) {
        stopBtn.addEventListener("beforexrselect", (e) => e.preventDefault());
        stopBtn.onclick = () => stop();
      }
    }

    function resetStroke() {
      lastHx = null;
      lastHy = null;
      strokeAccum = 0;
      lastDirX = 0;
      reversals = 0;
    }

    function ensureBuffers() {
      if (!rt) {
        rt = new THREE.WebGLRenderTarget(FRAME_W, FRAME_H, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: false,
          stencilBuffer: false,
        });
        buf = new Uint8Array(FRAME_W * FRAME_H * 4);
        cv = document.createElement("canvas");
        cv.width = FRAME_W;
        cv.height = FRAME_H;
        cx = cv.getContext("2d", { willReadFrequently: true });
        imgData = cx.createImageData(FRAME_W, FRAME_H);
      }
    }

    async function loadLandmarker() {
      if (landmarker) return landmarker;
      loading = true;
      setHud("🤚 Cargando detector de mano…");
      try {
        const mod = await import(VISION_ESM);
        const vision = await mod.FilesetResolver.forVisionTasks(WASM_ROOT);
        try {
          landmarker = await mod.HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
            runningMode: "IMAGE",
            numHands: 1,
            minHandDetectionConfidence: 0.45,
            minHandPresenceConfidence: 0.45,
          });
        } catch (_) {
          // Fallback a CPU si el celular no soporta delegado GPU en WebGL/WASM
          landmarker = await mod.HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
            runningMode: "IMAGE",
            numHands: 1,
            minHandDetectionConfidence: 0.45,
            minHandPresenceConfidence: 0.45,
          });
        }
        return landmarker;
      } finally {
        loading = false;
      }
    }

    async function start() {
      if (active || loading) return;
      if (!env.canAccessCamera || !env.canAccessCamera()) {
        env.toast("Tu navegador no habilitó acceso a la cámara WebXR para detectar la mano. Usá el botón Acariciar.");
        return;
      }
      active = true;
      resetStroke();
      try {
        await loadLandmarker();
        if (!active) return; // El usuario cerró mientras cargaba
        ensureBuffers();
        setHud("🤚 Acercá tu mano sobre tu Pokémon y movela para acariciarlo");
      } catch (e) {
        active = false;
        setHud("");
        env.toast("No se pudo cargar el detector de mano (revisá conexión). Usá el botón Acariciar.");
      }
    }

    function stop() {
      active = false;
      resetStroke();
      setHud("");
    }

    /**
     * Llamado desde onFrame() solo cuando active === true.
     * Captura 160×120 desde la textura de cámara WebXR y evalúa gesto de caricia sobre el Pokémon.
     */
    function update(R, camThreeTex, camSc, camCam, monProj, distToMon) {
      if (!active || loading || !landmarker || !rt || !R || !camThreeTex || !camSc || !camCam) return;
      const now = performance.now();
      if (now - lastSampleAt < SAMPLE_MS) return;
      lastSampleAt = now;

      // Capturar frame WebXR 160x120 (flip Y de WebGL a Canvas 2D)
      const prevXr = R.xr.enabled;
      const prevRt = R.getRenderTarget();
      try {
        R.xr.enabled = false;
        R.setRenderTarget(rt);
        R.render(camSc, camCam);
        R.readRenderTargetPixels(rt, 0, 0, FRAME_W, FRAME_H, buf);
        R.setRenderTarget(prevRt);
        R.xr.enabled = prevXr;
      } catch (_) {
        R.setRenderTarget(prevRt);
        R.xr.enabled = prevXr;
        return;
      }

      const dst = imgData.data;
      const rowBytes = FRAME_W * 4;
      for (let y = 0; y < FRAME_H; y++) {
        const srcRow = (FRAME_H - 1 - y) * rowBytes;
        const dstRow = y * rowBytes;
        dst.set(buf.subarray(srcRow, srcRow + rowBytes), dstRow);
      }
      cx.putImageData(imgData, 0, 0);

      let res = null;
      try {
        res = landmarker.detect(cv);
      } catch (_) {
        return;
      }

      const hand = res && res.landmarks && res.landmarks[0];
      if (!hand || !hand.length) {
        resetStroke();
        setHud("🤚 Mostrá tu mano sobre tu Pokémon para acariciarlo");
        return;
      }

      // Centro de la palma + punta de dedos índice/medio
      const idxs = [0, 5, 8, 9, 12, 13, 17];
      let hx = 0, hy = 0;
      for (const k of idxs) {
        hx += hand[k].x;
        hy += hand[k].y;
      }
      hx /= idxs.length;
      hy /= idxs.length;

      if (!monProj || !monProj.inFront) {
        resetStroke();
        setHud("✋ Mano detectada · Apuntá a tu Pokémon");
        return;
      }
      if (distToMon > 2.4) {
        resetStroke();
        setHud(`✋ Mano detectada · Acercate un poco (${distToMon.toFixed(1)} m)`);
        return;
      }

      const dScreen = Math.hypot(hx - monProj.x, hy - monProj.y);
      if (dScreen > 0.28) {
        resetStroke();
        setHud("✋ Mano detectada · Movela justo sobre tu Pokémon");
        return;
      }

      // La mano está sobre el Pokémon: medir movimiento de caricia (ida y vuelta)
      setHud("💖 ¡Acariciando! Mové la mano suave de un lado al otro…");
      if (lastHx !== null) {
        const dx = hx - lastHx;
        const dy = hy - lastHy;
        const step = Math.hypot(dx, dy);
        if (step > 0.015 && step < 0.35) {
          strokeAccum += step;
          if (Math.abs(dx) > 0.025) {
            const dir = dx > 0 ? 1 : -1;
            if (lastDirX && dir !== lastDirX) reversals++;
            lastDirX = dir;
          }
        }
      }
      lastHx = hx;
      lastHy = hy;

      if ((strokeAccum >= 0.22 || reversals >= 1) && now - lastTriggerAt >= 1800) {
        lastTriggerAt = now;
        strokeAccum = 0;
        reversals = 0;
        if (typeof env.onPetDetected === "function") env.onPetDetected();
      }
    }

    return {
      start,
      stop,
      toggle() { if (active) stop(); else start(); },
      update,
      isActive: () => active,
    };
  }

  global.ARHandPet = { createHandPetController };
})(window);
