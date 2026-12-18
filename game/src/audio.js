// All sound is synthesised with the Web Audio API: no audio files, nothing to load.
// One lazily created AudioContext, unlocked by the first click or key press (browsers
// require a user gesture). Each effect is a tiny envelope over oscillators and noise.

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  // One second of white noise, reused by every percussive effect.
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Call from the first user gesture so later sounds are allowed to play. */
export function unlockAudio() {
  const ac = ensure();
  if (ac && ac.state === 'suspended') ac.resume();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.35;
}

export function isMuted() {
  return muted;
}

function tone({ freq = 440, type = 'sine', at = 0, dur = 0.2, gain = 0.2, slide = 0, curve = 'exp' }) {
  const ac = ensure();
  if (!ac || muted) return;
  const when = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slide !== 0) {
    if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), when + dur);
    else osc.frequency.linearRampToValueAtTime(Math.max(20, freq + slide), when + dur);
  }
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g).connect(master);
  osc.start(when);
  osc.stop(when + dur + 0.05);
}

function noise({ at = 0, dur = 0.2, gain = 0.2, filter = 1800, type = 'bandpass', q = 0.8 }) {
  const ac = ensure();
  if (!ac || muted) return;
  const when = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(filter, when);
  f.frequency.exponentialRampToValueAtTime(Math.max(60, filter * 0.3), when + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(f).connect(g).connect(master);
  src.start(when);
  src.stop(when + dur + 0.05);
}

/** Named effects. Each is short and layered so a duel feels alive without music files. */
export const sfx = {
  click() {
    tone({ freq: 720, type: 'triangle', dur: 0.07, gain: 0.08 });
  },
  hover() {
    tone({ freq: 980, type: 'sine', dur: 0.04, gain: 0.03 });
  },
  draw() {
    noise({ dur: 0.16, gain: 0.12, filter: 3200, type: 'highpass' });
    tone({ freq: 520, type: 'triangle', dur: 0.12, gain: 0.05, slide: 180 });
  },
  shuffle() {
    for (let i = 0; i < 5; i += 1) noise({ at: i * 0.05, dur: 0.08, gain: 0.06, filter: 2600 });
  },
  summon() {
    tone({ freq: 110, type: 'sawtooth', dur: 0.55, gain: 0.12, slide: 240 });
    tone({ freq: 220, type: 'triangle', dur: 0.5, gain: 0.1, slide: 330 });
    noise({ dur: 0.5, gain: 0.1, filter: 900 });
    tone({ freq: 660, type: 'sine', at: 0.12, dur: 0.4, gain: 0.06, slide: 220 });
  },
  ascend() {
    for (let i = 0; i < 5; i += 1) tone({ freq: 330 * 1.25 ** i, type: 'triangle', at: i * 0.09, dur: 0.5, gain: 0.07 });
    noise({ dur: 0.8, gain: 0.08, filter: 4000, type: 'highpass' });
  },
  set() {
    tone({ freq: 300, type: 'sine', dur: 0.18, gain: 0.08, slide: -60 });
    noise({ dur: 0.12, gain: 0.07, filter: 1200 });
  },
  activate() {
    tone({ freq: 440, type: 'triangle', dur: 0.3, gain: 0.09, slide: 220 });
    tone({ freq: 660, type: 'sine', at: 0.08, dur: 0.35, gain: 0.07, slide: 140 });
  },
  attack() {
    noise({ dur: 0.25, gain: 0.2, filter: 900, q: 1.4 });
    tone({ freq: 300, type: 'sawtooth', dur: 0.16, gain: 0.1, slide: -180 });
  },
  impact() {
    tone({ freq: 90, type: 'sawtooth', dur: 0.35, gain: 0.22, slide: -50, curve: 'lin' });
    noise({ dur: 0.3, gain: 0.22, filter: 500 });
  },
  damage() {
    tone({ freq: 180, type: 'square', dur: 0.18, gain: 0.08, slide: -100 });
    noise({ dur: 0.15, gain: 0.08, filter: 700 });
  },
  heal() {
    tone({ freq: 520, type: 'sine', dur: 0.3, gain: 0.07, slide: 260 });
    tone({ freq: 780, type: 'sine', at: 0.1, dur: 0.35, gain: 0.05, slide: 180 });
  },
  trap() {
    noise({ dur: 0.4, gain: 0.16, filter: 2200, type: 'bandpass', q: 2 });
    tone({ freq: 240, type: 'square', at: 0.04, dur: 0.3, gain: 0.07, slide: -120 });
    tone({ freq: 480, type: 'triangle', at: 0.1, dur: 0.25, gain: 0.05, slide: -200 });
  },
  destroy() {
    noise({ dur: 0.35, gain: 0.18, filter: 1400 });
    tone({ freq: 140, type: 'sawtooth', dur: 0.3, gain: 0.1, slide: -80 });
  },
  win() {
    const notes = [392, 494, 587, 784, 988];
    notes.forEach((freq, i) => tone({ freq, type: 'triangle', at: i * 0.13, dur: 0.7, gain: 0.09 }));
    tone({ freq: 196, type: 'sine', at: 0.26, dur: 1.2, gain: 0.08 });
    noise({ at: 0.5, dur: 0.8, gain: 0.05, filter: 5000, type: 'highpass' });
  },
  lose() {
    const notes = [392, 349, 294, 233, 175];
    notes.forEach((freq, i) => tone({ freq, type: 'triangle', at: i * 0.18, dur: 0.8, gain: 0.08 }));
    tone({ freq: 87, type: 'sine', at: 0.4, dur: 1.6, gain: 0.07 });
  },
  turn() {
    tone({ freq: 330, type: 'sine', dur: 0.25, gain: 0.05 });
    tone({ freq: 495, type: 'sine', at: 0.1, dur: 0.3, gain: 0.04 });
  },
};
