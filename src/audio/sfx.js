/**
 * Zero-dependency Web Audio API retro SFX synthesizer for Pokemon-AR.
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "pkar:audio:v1";
  let ctx = null;
  let sfxVol = 0.8;
  let musicVol = 0.6;
  let muted = false;

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") {
      if (typeof saved.sfxVol === "number") sfxVol = Math.max(0, Math.min(1, saved.sfxVol));
      if (typeof saved.musicVol === "number") musicVol = Math.max(0, Math.min(1, saved.musicVol));
      if (typeof saved.muted === "boolean") muted = saved.muted;
    }
  } catch (_) {}

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sfxVol, musicVol, muted }));
    } catch (_) {}
  }

  function getCtx() {
    if (muted || sfxVol <= 0.001) return null;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = "square", vol = 0.08, delay = 0, slideTo = null) {
    const ac = getCtx();
    if (!ac) return;
    const effVol = Math.max(0.0002, vol * sfxVol);
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(effVol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const SFX = {
    hit()        { tone(180, 0.12, "sawtooth", 0.1, 0, 70); },
    superHit()   { tone(320, 0.10, "square", 0.1, 0, 120); tone(520, 0.14, "sawtooth", 0.1, 0.06, 160); },
    weakHit()    { tone(130, 0.11, "triangle", 0.08, 0, 90); },
    miss()       { tone(260, 0.14, "sine", 0.06, 0, 140); },
    buff()       { tone(330, 0.08, "triangle", 0.08, 0); tone(440, 0.08, "triangle", 0.08, 0.07); tone(587, 0.12, "triangle", 0.09, 0.14); },
    debuff()     { tone(440, 0.08, "triangle", 0.08, 0); tone(330, 0.08, "triangle", 0.08, 0.07); tone(220, 0.14, "triangle", 0.09, 0.14); },
    ballThrow()  { tone(380, 0.18, "sine", 0.07, 0, 720); },
    ballShake()  { tone(240, 0.07, "square", 0.06, 0, 310); tone(200, 0.07, "square", 0.05, 0.08); },
    caught()     {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i === 3 ? 0.35 : 0.11, "square", 0.08, i * 0.11));
    },
    levelUp()    {
      [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, i === 3 ? 0.3 : 0.09, "triangle", 0.09, i * 0.09));
    },
    faint()      { tone(300, 0.38, "sawtooth", 0.08, 0, 65); },
    evolve()     {
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => tone(f, 0.14, "square", 0.08, i * 0.12));
    },
    setMuted(v)      { muted = Boolean(v); persist(); },
    isMuted()        { return muted || sfxVol <= 0.001; },
    setSfxVolume(v)  { sfxVol = Math.max(0, Math.min(1, Number(v) || 0)); muted = sfxVol <= 0.001; persist(); },
    getSfxVolume()   { return muted ? 0 : sfxVol; },
    setMusicVolume(v){ musicVol = Math.max(0, Math.min(1, Number(v) || 0)); persist(); },
    getMusicVolume() { return musicVol; },
  };

  global.BattleSFX = SFX;
})(window);
