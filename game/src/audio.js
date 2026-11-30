// Emberwild — audio.js
// WebAudio synth only: no audio files, no network. Every sound is a
// short oscillator / noise burst. Silent until the first user input.

let ctx = null;
let crackleTimer = null;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureAudio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.15, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + dur);
}

function noiseBurst(dur, vol, lowpass) {
  const c = ensureAudio();
  if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = vol || 0.2;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass || 1200;
  src.connect(f).connect(g).connect(c.destination);
  src.start();
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.35, 900); tone(140, 0.08, 'triangle', 0.2, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.18, 990); },
  eat() { tone(320, 0.12, 'sine', 0.2, 220); tone(420, 0.1, 'sine', 0.12, 300); },
  hurt() { tone(110, 0.25, 'sawtooth', 0.25, 55); noiseBurst(0.15, 0.25, 500); },
  growl() { tone(70, 0.7, 'sawtooth', 0.16, 45); tone(55, 0.7, 'square', 0.08, 40); },
  wolfDie() { tone(300, 0.4, 'sawtooth', 0.18, 60); },
  craft() { tone(520, 0.1, 'triangle', 0.18); setTimeout(() => tone(780, 0.14, 'triangle', 0.18), 90); },
  build() { noiseBurst(0.2, 0.3, 700); tone(220, 0.15, 'triangle', 0.15, 330); },
  fire() { noiseBurst(0.3, 0.12, 2500); },
  heal() { tone(520, 0.2, 'sine', 0.15, 780); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.2), i * 160)); },
  gameover() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.18), i * 200)); },
  click() { tone(880, 0.05, 'sine', 0.12); },
};

// Gentle fire crackle while a campfire is on screen: short random pops.
export function crackleTick(nearFire) {
  if (!nearFire) return;
  if (crackleTimer) return;
  crackleTimer = setInterval(() => {
    if (Math.random() < 0.5) noiseBurst(0.05, 0.05, 3000);
  }, 400);
}
