// Procedural WebAudio: every sound is synthesized locally — card swishes,
// hits, blocks, intent alarms and the victory fanfare. No audio files.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  card() { noise(0.14, 0.1); tone(520, 0.12, 'triangle', 0.08, 760); },
  hit() { noise(0.16, 0.2); tone(150, 0.18, 'square', 0.1, 70); },
  block() { tone(320, 0.14, 'triangle', 0.14, 240); tone(640, 0.1, 'sine', 0.08); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.12, 110); },
  coin() { tone(990, 0.09, 'square', 0.06); tone(1320, 0.14, 'square', 0.06, null, 0.07); },
  heal() { tone(523, 0.2, 'sine', 0.1); tone(784, 0.26, 'sine', 0.1, null, 0.1); },
  alarm() { tone(880, 0.12, 'square', 0.07); tone(880, 0.12, 'square', 0.07, null, 0.16); },
  click() { tone(700, 0.05, 'triangle', 0.06); },
  turn() { tone(440, 0.12, 'triangle', 0.09, 587); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, null, i * 0.14));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.13, null, i * 0.18));
  },
};
