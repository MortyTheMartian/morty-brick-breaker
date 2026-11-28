// Tiny synthesized sound effects using the Web Audio API (no audio files).
// The AudioContext is only created after a user gesture, as browsers require.

const STORAGE_KEY = 'morty-brick-breaker.muted';
const VOLUME = 0.22;

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

try {
  muted = localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  // storage can be blocked inside iframes
}

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
  try {
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function ready() {
  return ctx && !muted && ctx.state === 'running';
}

function tone(freq, { to = null, dur = 0.1, type = 'square', vol = 0.3, delay = 0 } = {}) {
  if (!ready()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function noise({ dur = 0.2, vol = 0.3, delay = 0, freq = 1200 } = {}) {
  if (!ready()) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq, t0);
  filter.frequency.exponentialRampToValueAtTime(120, t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

const NOTE = { C4: 261.63, E4: 329.63, G4: 392.0, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, B5: 987.77, C6: 1046.5, E6: 1318.5, G6: 1568 };

export const sfx = {
  paddle() { tone(330, { dur: 0.07, vol: 0.25 }); },
  wall() { tone(200, { dur: 0.04, vol: 0.12, type: 'triangle' }); },
  brick(row = 0) { tone(880 - row * 25, { dur: 0.06, vol: 0.18 }); },
  crack() { tone(320, { to: 180, dur: 0.09, type: 'sawtooth', vol: 0.15 }); noise({ dur: 0.05, vol: 0.12, freq: 3000 }); },
  steel() { tone(1500, { dur: 0.1, type: 'triangle', vol: 0.18 }); tone(2250, { dur: 0.07, type: 'triangle', vol: 0.1 }); },
  launch() { tone(440, { to: 880, dur: 0.09, vol: 0.18 }); },
  explosion() { noise({ dur: 0.45, vol: 0.4, freq: 1800 }); },
  pop() { noise({ dur: 0.25, vol: 0.18, freq: 2500 }); },
  ui() { tone(660, { dur: 0.05, vol: 0.15, type: 'triangle' }); },
  powerUp() {
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(f, { dur: 0.1, delay: i * 0.05, vol: 0.18, type: 'triangle' }));
  },
  powerDown() { tone(420, { to: 120, dur: 0.35, type: 'sawtooth', vol: 0.16 }); },
  lifeLost() {
    [440, 349, 277, 196].forEach((f, i) => tone(f, { dur: 0.16, delay: i * 0.13, type: 'triangle', vol: 0.28 }));
  },
  gameOver() {
    [392, 330, 262, 196, 131].forEach((f, i) => tone(f, { dur: 0.28, delay: i * 0.22, type: 'triangle', vol: 0.28 }));
  },
  levelComplete() {
    const seq = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6];
    seq.forEach((f, i) => tone(f, { dur: 0.14, delay: i * 0.1, vol: 0.2 }));
    [NOTE.C5, NOTE.G5, NOTE.C6].forEach((f) => tone(f, { dur: 0.6, delay: 0.55, type: 'triangle', vol: 0.18 }));
  },
  victory() {
    const t = 0.15;
    const melody = [
      [NOTE.G4, 1], [NOTE.C5, 1], [NOTE.E5, 1], [NOTE.G5, 2], [NOTE.E5, 1], [NOTE.G5, 3],
      [NOTE.A4, 1], [NOTE.D5, 1], [NOTE.F5, 1], [NOTE.A5, 2], [NOTE.F5, 1], [NOTE.A5, 3],
      [NOTE.B5, 1], [NOTE.B5, 1], [NOTE.B5, 1], [NOTE.C6, 6],
    ];
    let at = 0;
    for (const [f, len] of melody) {
      tone(f, { dur: len * t * 0.95, delay: at, vol: 0.2 });
      tone(f / 2, { dur: len * t * 0.95, delay: at, vol: 0.1, type: 'triangle' });
      at += len * t;
    }
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f) => tone(f, { dur: 1.4, delay: at - 6 * t, type: 'triangle', vol: 0.14 }));
  },
};
