// Tiny synthesized sound effects (no audio files needed)
let ctx = null;
let muted = false;
let masterVolume = 1;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = "square", vol = 0.08, slide = 0, delay = 0 } = {}) {
  if (muted || masterVolume <= 0) return;
  const a = ac();
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol * masterVolume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// ---- Background "spider tune" — a short, catchy loop that plays nonstop ----
const BEAT = 0.2;
const MELODY = [ // E5 E5 G5 E5 | D5 D5 F#5 D5 | C5 C5 E5 C5 | B4 D5 E5 B4
  659.25, 659.25, 783.99, 659.25,
  587.33, 587.33, 739.99, 587.33,
  523.25, 523.25, 659.25, 523.25,
  493.88, 587.33, 659.25, 493.88,
];
const BASS = [ // E3 . G3 . | D3 . F3 . | C3 . E3 . | B2 . D3 .
  164.81, 0, 196.0, 0,
  146.83, 0, 174.61, 0,
  130.81, 0, 164.81, 0,
  123.47, 0, 146.83, 0,
];
let musicOn = false;
let musicTimer = null;

function scheduleMusic() {
  if (!musicOn) return;
  MELODY.forEach((freq, i) => { if (freq) tone(freq, BEAT * 0.85, { type: "square", vol: 0.035, delay: i * BEAT }); });
  BASS.forEach((freq, i) => { if (freq) tone(freq, BEAT * 0.9, { type: "triangle", vol: 0.045, delay: i * BEAT }); });
  musicTimer = setTimeout(scheduleMusic, MELODY.length * BEAT * 1000);
}

export const sfx = {
  unlock() { try { ac(); } catch (e) {} },
  toggleMute() { muted = !muted; return muted; },
  setVolume(v) { masterVolume = Math.max(0, Math.min(1, v)); },
  getVolume() { return masterVolume; },
  startMusic() { if (musicOn) return; musicOn = true; scheduleMusic(); },
  stopMusic() { musicOn = false; if (musicTimer) clearTimeout(musicTimer); },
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
