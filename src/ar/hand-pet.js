/**
 * Lightweight 60 FPS IRL Hand-Petting (Branch: Wild).
 * Supports TWO zero-ML modes (zero framerate drops!):
 * 1. Native Depth API (`depthInfo.getDepthInMeters`) on devices with ARCore Depth.
 * 2. Simulated RGB mode (tiny 24×18 GPU downsample + YCbCr skin-tone & motion check
 *    over the Pokémon's head) for phones without hardware depth sensors!
 *
 * Self-contained: delete this file and its <script> tag to remove completely.
 */
(function (global) {
  "use strict";

  const SIM_W = 24;
  const SIM_H = 18;
  const SIM_SAMPLE_MS = 90; // ~11 FPS sobre solo 432 píxeles = 0 impacto en FPS

  function isSkinPixel(r, g, b) {
    // Filtro YCbCr estándar para tonos de piel humana bajo iluminación variada
    const y  =  0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    return y > 45 && cb >= 75 && cb <= 130 && cr >= 131 && cr <= 178;
  }

  function createHandPetController(env) {
    let active = false;
    let overHeadSec = 0;
    let lastTriggerAt = 0;
    let lastHudTxt = "";

    // Recursos ultra chicos (24×18) para el modo simulado sin sensor Depth
    let simRT = null;
    let simBuf = null;
    let prevHeadLuma = null;
    let lastSimAt = 0;

    function setHud(text, showClose = true) {
      const el = env.hudEl;
      if (!el) return;
      if (!text) {
        el.hidden = true;
        lastHudTxt = "";
        return;
      }
      if (text === lastHudTxt && !el.hidden) return;
      lastHudTxt = text;
      el.hidden = false;
      el.innerHTML = `<span>${text}</span>${showClose ? '<button type="button" id="handPetStopBtn" class="pet-x">✕</button>' : ""}`;
      const stopBtn = el.querySelector("#handPetStopBtn");
      if (stopBtn) {
        stopBtn.addEventListener("beforexrselect", (e) => e.preventDefault());
        stopBtn.onclick = () => stop();
      }
    }

    function ensureSimBuffers() {
      if (!simRT && typeof THREE !== "undefined") {
        simRT = new THREE.WebGLRenderTarget(SIM_W, SIM_H, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: false,
          stencilBuffer: false,
        });
        simBuf = new Uint8Array(SIM_W * SIM_H * 4);
      }
    }

    function start() {
      if (active) return;
      const hasDepth = env.hasDepth && env.hasDepth();
      const hasCam = env.hasCamera && env.hasCamera();
      if (!hasDepth && !hasCam) {
        env.toast("Tu navegador no habilitó ni Depth ni cámara WebXR. Usá el botón clásico Acariciar.");
        return;
      }
      active = true;
      overHeadSec = 0;
      prevHeadLuma = null;
      const modeLbl = hasDepth ? "Depth" : "Simulado";
      setHud(`🤚 (${modeLbl}) Pasá tu mano frente a la cabeza de tu Pokémon`);
    }

    function stop() {
      active = false;
      overHeadSec = 0;
      prevHeadLuma = null;
      setHud("");
    }

    function detectViaDepth(depthInfo, headProj, monDist) {
      const offsets = [
        [0, 0], [-0.045, 0], [0.045, 0], [0, -0.04], [0, 0.04],
      ];
      let hits = 0;
      for (const [ox, oy] of offsets) {
        const u = headProj.x + ox;
        const v = headProj.y + oy;
        if (u < 0.02 || u > 0.98 || v < 0.02 || v > 0.98) continue;
        try {
          const d = depthInfo.getDepthInMeters(u, v);
          if (d > 0.12 && d < monDist - 0.12) hits++;
        } catch (_) {}
      }
      return hits >= 2;
    }

    function detectViaSimulatedCam(R, camSc, camCam, headProj) {
      ensureSimBuffers();
      if (!simRT || !simBuf || !R || !camSc || !camCam) return false;
      const prevXr = R.xr.enabled;
      const prevRt = R.getRenderTarget();
      try {
        R.xr.enabled = false;
        R.setRenderTarget(simRT);
        R.render(camSc, camCam);
        R.readRenderTargetPixels(simRT, 0, 0, SIM_W, SIM_H, simBuf);
        R.setRenderTarget(prevRt);
        R.xr.enabled = prevXr;
      } catch (_) {
        R.setRenderTarget(prevRt);
        R.xr.enabled = prevXr;
        return false;
      }

      // Muestrear ventana 5×5 alrededor de la cabeza proyectada (WebGL y=0 es abajo -> invertimos headProj.y)
      const cx = Math.max(2, Math.min(SIM_W - 3, Math.round(headProj.x * (SIM_W - 1))));
      const cy = Math.max(2, Math.min(SIM_H - 3, Math.round((1 - headProj.y) * (SIM_H - 1))));
      let skinCount = 0;
      let motionSum = 0;
      let total = 0;
      const curLuma = new Float32Array(25);
      let k = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const idx = ((cy + dy) * SIM_W + (cx + dx)) * 4;
          const r = simBuf[idx], g = simBuf[idx + 1], b = simBuf[idx + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          curLuma[k] = luma;
          if (prevHeadLuma) motionSum += Math.abs(luma - prevHeadLuma[k]);
          if (isSkinPixel(r, g, b)) skinCount++;
          total++;
          k++;
        }
      }
      prevHeadLuma = curLuma;
      const avgMotion = total ? motionSum / total : 0;
      // Detecta mano si hay píxeles de piel sobre la cabeza (>= 28%) O movimiento fuerte + algo de piel (>= 12%)
      const skinRatio = skinCount / Math.max(1, total);
      return skinRatio >= 0.28 || (skinRatio >= 0.12 && avgMotion >= 10);
    }

    function update(dt, { depthInfo, R, camSc, camCam, headProj, monDist }) {
      if (!active) return;
      if (!headProj || !headProj.inFront) {
        overHeadSec = Math.max(0, overHeadSec - dt * 2);
        prevHeadLuma = null;
        setHud("🤚 Apuntá a tu Pokémon para acariciarlo");
        return;
      }
      if (monDist > 2.3) {
        overHeadSec = 0;
        setHud(`🤚 Acercate un poco más (${monDist.toFixed(1)} m) para acariciarlo`);
        return;
      }

      const now = performance.now();
      let handPresent = false;
      if (depthInfo && typeof depthInfo.getDepthInMeters === "function") {
        handPresent = detectViaDepth(depthInfo, headProj, monDist);
      } else {
        if (now - lastSimAt < SIM_SAMPLE_MS) return;
        lastSimAt = now;
        handPresent = detectViaSimulatedCam(R, camSc, camCam, headProj);
      }

      if (handPresent) {
        overHeadSec += depthInfo ? dt : (SIM_SAMPLE_MS / 1000);
        setHud("💖 ¡Acariciando! Seguí moviendo tu mano sobre su cabeza…");
        if (overHeadSec >= 0.42 && now - lastTriggerAt >= 1800) {
          lastTriggerAt = now;
          overHeadSec = 0;
          if (typeof env.onPetDetected === "function") env.onPetDetected();
        }
      } else {
        overHeadSec = Math.max(0, overHeadSec - dt * 2.2);
        setHud("🤚 Pasá tu mano frente a la cabeza de tu Pokémon");
      }
    }

    return {
      start,
      stop,
      toggle() { if (active) stop(); else start(); },
      update,
      isActive: () => active,
      isSkinPixel,
    };
  }

  global.ARHandPet = { createHandPetController, isSkinPixel };
})(window);
