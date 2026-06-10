// Lightweight beep using Web Audio + optional vibration. No external assets.
let _ctx = null;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (_ctx) return _ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  _ctx = new Ctx();
  return _ctx;
}

function tone(freq, duration = 0.18, type = "sine", gain = 0.18) {
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = 0;
  osc.connect(g).connect(ctx.destination);
  const t = ctx.currentTime;
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function playRestEnd({ sound = true, vibrate = true } = {}) {
  if (sound) {
    tone(880, 0.14, "sine", 0.22);
    setTimeout(() => tone(1320, 0.18, "sine", 0.22), 130);
  }
  if (vibrate && typeof navigator !== "undefined" && navigator.vibrate) {
    try { navigator.vibrate([120, 60, 180]); } catch (_e) { /* haptics not available */ }
  }
}

export function playSetComplete({ sound = true, vibrate = true } = {}) {
  if (sound) tone(660, 0.1, "triangle", 0.16);
  if (vibrate && typeof navigator !== "undefined" && navigator.vibrate) {
    try { navigator.vibrate(40); } catch (_e) { /* haptics not available */ }
  }
}

// Call once after a user gesture to unlock audio on iOS Safari.
export function primeAudio() {
  const ctx = getCtx();
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
}
