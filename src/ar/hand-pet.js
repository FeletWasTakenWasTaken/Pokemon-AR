/**
 * Lightweight 60 FPS IRL Hand-Petting (Branch: Wild).
 * - With ARCore Depth (`depth-sensing`): checks if your hand is physically in front of the Pokémon's head.
 * - Without Depth sensor: runs INSIDE the fresh WebXR `camera-access` frame (zero expired texture bugs!)
 *   using a tiny 16×12 motion + coverage detector over the center view when you wave your hand over the Pokémon.
 *
 * Self-contained: delete this file and its <script> tag to remove completely.
 */
(function (global) {
  "use strict";

  const SIM_W = 16;
  const SIM_H = 12;

  function createHandPetController(env) {
    let active = false;
    let overHeadSec = 0;
    let lastTriggerAt = 0;
    let lastHudTxt = "";

    // Buffer diminuto (16×12 = 192 píxeles) leído SOLO en el frame fresco de camera-access
    let simRT = null;
    let simBuf = null;
    let prevLuma = null;
    let waveEnergy = 0;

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
        env.toast("Tu dispositivo no habilitó cámara/profundidad WebXR. Usá el botón Acariciar.");
        return;
      }
      active = true;
      overHeadSec = 0;
      waveEnergy = 0;
      prevLuma = null;
      const modeLbl = hasDepth ? "Depth" : "Movimiento";
      setHud(`🤚 (${modeLbl}) Pasá tu mano frente al Pokémon y movela para acariciarlo`);
    }

    function stop() {
      active = false;
      overHeadSec = 0;
      waveEnergy = 0;
      prevLuma = null;
      setHud("");
    }

    // Llamado en el frame EXACTO donde camTex está fresco (dentro de sampleXRCamera)
    function onFreshCameraFrame(R, camSc, camCam, headProj, monDist) {
      if (!active) return;
      if (env.hasDepth && env.hasDepth()) return; // Si hay Depth nativo, usa updateDepth
      if (!headProj || !headProj.inFront || monDist > 2.4) {
        prevLuma = null;
        waveEnergy = 0;
        setHud(monDist > 2.4 ? `🤚 Acercate un poco (${monDist.toFixed(1)} m)` : "🤚 Apuntá a tu Pokémon");
        return;
      }

      ensureSimBuffers();
      if (!simRT || !simBuf || !R || !camSc || !camCam) return;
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
        return;
      }

      // Medir movimiento en la zona central (funciona sin importar rotación de cámara ni tono de piel)
      const curLuma = new Float32Array(SIM_W * SIM_H);
      let diffSum = 0;
      let count = 0;
      for (let y = 2; y < SIM_H - 2; y++) {
        for (let x = 3; x < SIM_W - 3; x++) {
          const i = y * SIM_W + x;
          const o = i * 4;
          const l = 0.299 * simBuf[o] + 0.587 * simBuf[o + 1] + 0.114 * simBuf[o + 2];
          curLuma[i] = l;
          if (prevLuma) diffSum += Math.abs(l - prevLuma[i]);
          count++;
        }
      }
      prevLuma = curLuma;
      const avgDiff = count ? diffSum / count : 0;

      const now = performance.now();
      // Movimiento claro de mano pasando por el centro (umbral 14..90 en luminancia 0..255)
      if (avgDiff >= 14) {
        waveEnergy += Math.min(2.0, avgDiff / 18);
        setHud("💖 ¡Acariciando! Seguí moviendo la mano…");
        if (waveEnergy >= 2.6 && now - lastTriggerAt >= 1800) {
          lastTriggerAt = now;
          waveEnergy = 0;
          if (typeof env.onPetDetected === "function") env.onPetDetected();
        }
      } else {
        waveEnergy = Math.max(0, waveEnergy - 0.65);
        setHud("🤚 Mantené quieto el celular y mové tu mano frente al Pokémon");
      }
    }

    function updateDepth(dt, depthInfo, headProj, monDist) {
      if (!active || !depthInfo || typeof depthInfo.getDepthInMeters !== "function") return;
      if (!headProj || !headProj.inFront) {
        overHeadSec = Math.max(0, overHeadSec - dt * 2);
        setHud("🤚 Apuntá a tu Pokémon para acariciarlo");
        return;
      }
      if (monDist > 2.3) {
        overHeadSec = 0;
        setHud(`🤚 Acercate un poco más (${monDist.toFixed(1)} m) para acariciarlo`);
        return;
      }
      const offsets = [[0, 0], [-0.045, 0], [0.045, 0], [0, -0.04], [0, 0.04]];
      let hits = 0;
      for (const [ox, oy] of offsets) {
        const u = headProj.x + ox, v = headProj.y + oy;
        if (u < 0.02 || u > 0.98 || v < 0.02 || v > 0.98) continue;
        try {
          const d = depthInfo.getDepthInMeters(u, v);
          if (d > 0.12 && d < monDist - 0.12) hits++;
        } catch (_) {}
      }
      const now = performance.now();
      if (hits >= 2) {
        overHeadSec += dt;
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
      onFreshCameraFrame,
      updateDepth,
      isActive: () => active,
    };
  }

  global.ARHandPet = { createHandPetController };
})(window);
