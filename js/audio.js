/* Synthesized WebAudio SFX — no files needed. Started lazily on first
   user gesture. Every one-shot gets slight pitch variation. */

let ctx = null, master = null, muted = false;

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function jitter(f, cents = 40) { return f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200); }

function tone({ freq = 440, dur = 0.15, type = 'sine', vol = 0.5, attack = 0.005, sweep = 0, delay = 0 }) {
  const a = ac();
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(jitter(freq), t0);
  if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(30, jitter(freq) + sweep), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.3, freq = 1200, q = 1, delay = 0, sweepTo = 0 }) {
  const a = ac();
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

/* Freygish-flavored step set for happy phrases. */
const SCALE = [261.63, 277.18, 329.63, 349.23, 392.0, 415.3, 466.16, 523.25];

export const sfx = {
  click() { tone({ freq: 700, dur: 0.06, type: 'triangle', vol: 0.25 }); },
  swap() { noise({ dur: 0.09, vol: 0.18, freq: 900, sweepTo: 2200 }); },
  badSwap() { tone({ freq: 220, dur: 0.12, type: 'triangle', vol: 0.25, sweep: -60 }); },
  pop(cascade = 1) {
    const f = 330 * Math.pow(1.12, Math.min(cascade - 1, 8));
    tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.4 });
    tone({ freq: f * 2, dur: 0.08, type: 'sine', vol: 0.15 });
  },
  specialBorn() {
    tone({ freq: 523, dur: 0.18, type: 'triangle', vol: 0.35 });
    tone({ freq: 784, dur: 0.22, type: 'triangle', vol: 0.3, delay: 0.06 });
  },
  stripe() { noise({ dur: 0.28, vol: 0.4, freq: 600, sweepTo: 3600, q: 2 }); },
  wrapBlast() { noise({ dur: 0.3, vol: 0.5, freq: 250, sweepTo: 90, q: 0.8 }); tone({ freq: 130, dur: 0.25, type: 'sine', vol: 0.5, sweep: -50 }); },
  bomb() {
    noise({ dur: 0.5, vol: 0.55, freq: 400, sweepTo: 80 });
    tone({ freq: 90, dur: 0.45, type: 'sine', vol: 0.6, sweep: -40 });
    for (let i = 0; i < 5; i++) tone({ freq: SCALE[i + 2] * 2, dur: 0.1, type: 'triangle', vol: 0.2, delay: 0.05 * i });
  },
  goo() { noise({ dur: 0.16, vol: 0.35, freq: 300, sweepTo: 150, q: 0.7 }); },
  junk() { noise({ dur: 0.12, vol: 0.4, freq: 1800, q: 0.6 }); tone({ freq: 160, dur: 0.1, type: 'square', vol: 0.15 }); },
  pushka() {
    [0, 4, 7].forEach((s, i) => tone({ freq: SCALE[s % SCALE.length] * 2, dur: 0.22, type: 'triangle', vol: 0.3, delay: i * 0.07 }));
  },
  meterFull() {
    [0, 2, 4, 7].forEach((s, i) => tone({ freq: SCALE[s] * 2, dur: 0.15, type: 'sine', vol: 0.25, delay: i * 0.05 }));
  },
  tyh() {
    [0, 2, 4, 5, 7].forEach((s, i) => {
      tone({ freq: SCALE[s] * 2, dur: 0.3, type: 'triangle', vol: 0.32, delay: i * 0.08 });
      tone({ freq: SCALE[s] * 4, dur: 0.2, type: 'sine', vol: 0.12, delay: i * 0.08 });
    });
    noise({ dur: 0.6, vol: 0.2, freq: 3000, sweepTo: 8000, q: 0.5 });
  },
  win() {
    [0, 2, 4, 7, 7, 4, 7].forEach((s, i) => {
      tone({ freq: SCALE[s] * 2, dur: 0.28, type: 'triangle', vol: 0.35, delay: i * 0.12 });
      tone({ freq: SCALE[s], dur: 0.3, type: 'sine', vol: 0.2, delay: i * 0.12 });
    });
    noise({ dur: 1.0, vol: 0.12, freq: 4000, sweepTo: 9000, q: 0.4, delay: 0.3 });
  },
  lose() {
    // warm, hopeful — never a sad trombone
    [4, 5, 7].forEach((s, i) => tone({ freq: SCALE[s], dur: 0.3, type: 'triangle', vol: 0.28, delay: i * 0.14 }));
  },
  machineDown() {
    tone({ freq: 500, dur: 0.5, type: 'sawtooth', vol: 0.2, sweep: -430 });
    noise({ dur: 0.35, vol: 0.25, freq: 800, sweepTo: 120, delay: 0.25 });
    tone({ freq: SCALE[7] * 2, dur: 0.4, type: 'triangle', vol: 0.3, delay: 0.55 });
  },
  shuffle() { noise({ dur: 0.35, vol: 0.25, freq: 1400, sweepTo: 500, q: 0.8 }); },
  star(i = 0) { tone({ freq: SCALE[[0, 4, 7][i % 3]] * 4, dur: 0.3, type: 'sine', vol: 0.35 }); },
};

export function primeAudio() { ac(); }
