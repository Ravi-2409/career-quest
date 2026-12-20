// Tiny synthesized sound effects (no audio files needed)
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = "square", vol = 0.08, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  unlock() { try { ac(); } catch (e) {} },
  toggleMute() { muted = !muted; return muted; },
  jump() { tone(320, 0.18, { slide: 420, vol: 0.05 }); },
  coin() { tone(988, 0.07, { vol: 0.05 }); tone(1319, 0.2, { vol: 0.05, delay: 0.07 }); },
  stomp() { tone(180, 0.15, { type: "triangle", slide: -120, vol: 0.12 }); },
  bump() { tone(140, 0.1, { type: "triangle", vol: 0.12 }); },
  hurt() { tone(400, 0.35, { type: "sawtooth", slide: -300, vol: 0.06 }); },
  fall() { tone(600, 0.6, { type: "triangle", slide: -520, vol: 0.08 }); },
  milestone() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.5 : 0.14, { type: "square", vol: 0.05, delay: i * 0.12 }));
  },
  grow() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.12, { type: "triangle", vol: 0.07, delay: i * 0.08 })); },
  shoot() { tone(900, 0.07, { type: "sawtooth", slide: -500, vol: 0.05 }); },
  powerUp() { [523, 659, 880, 1175].forEach((f, i) => tone(f, 0.1, { type: "square", vol: 0.06, delay: i * 0.06 })); },
};
