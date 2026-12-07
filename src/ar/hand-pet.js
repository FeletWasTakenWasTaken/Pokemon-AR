/**
 * Lightweight 60 FPS IRL Hand-Petting via WebXR Depth API (Branch: Wild).
 * Zero ML / zero frame drops: simply checks if a real-world object (your hand!)
 * appears in front of the Pokémon's head in the ARCore depth buffer.
 *
 * Self-contained: delete this file and its <script> tag to remove completely.
 */
(function (global) {
  "use strict";

  function createHandPetController(env) {
    let active = false;
    let overHeadSec = 0;
    let lastTriggerAt = 0;
    let lastHudTxt = "";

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

    function start() {
      if (active) return;
      if (!env.hasDepth || !env.hasDepth()) {
        env.toast("Tu dispositivo no activó ARCore Depth (oclusión). Usá el botón clásico Acariciar.");
        return;
      }
      active = true;
      overHeadSec = 0;
      setHud("🤚 Poné tu mano frente a la cabeza de tu Pokémon para acariciarlo");
    }

    function stop() {
      active = false;
      overHeadSec = 0;
      setHud("");
    }

    /**
     * Ultra-liviano (~0.02 ms por frame): muestrea 5 puntos sobre la cabeza del Pokémon
     * usando depthInfo.getDepthInMeters(u, v) nativo de WebXR.
     */
    function update(dt, depthInfo, headProj, monDist) {
      if (!active) return;
      if (!depthInfo || typeof depthInfo.getDepthInMeters !== "function") {
        setHud("🤚 Esperando mapa de profundidad AR…");
        return;
      }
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

      // Muestrear 5 puntos alrededor de la cabeza del Pokémon en coordenadas normalizadas (0..1)
      const offsets = [
        [0, 0],
        [-0.045, 0],
        [0.045, 0],
        [0, -0.04],
        [0, 0.04],
      ];
      let occludedHits = 0;
      for (const [ox, oy] of offsets) {
        const u = headProj.x + ox;
        const v = headProj.y + oy;
        if (u < 0.02 || u > 0.98 || v < 0.02 || v > 0.98) continue;
        try {
          const d = depthInfo.getDepthInMeters(u, v);
          // Objeto real (tu mano) claramente delante del Pokémon (al menos 12 cm más cerca que el sprite)
          if (d > 0.12 && d < monDist - 0.12) {
            occludedHits++;
          }
        } catch (_) {}
      }

      const now = performance.now();
      if (occludedHits >= 2) {
        overHeadSec += dt;
        setHud("💖 ¡Acariciando! Seguí moviendo tu mano sobre su cabeza…");
        if (overHeadSec >= 0.45 && now - lastTriggerAt >= 1800) {
          lastTriggerAt = now;
          overHeadSec = 0;
          if (typeof env.onPetDetected === "function") env.onPetDetected();
        }
      } else {
        overHeadSec = Math.max(0, overHeadSec - dt * 2.5);
        setHud("🤚 Pasá tu mano frente a la cabeza de tu Pokémon");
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
