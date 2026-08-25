/* Audio: ElevenLabs-generated SFX + voiceover clips in assets/audio/, with
   the original synthesized WebAudio effects as automatic fallback for any
   clip that fails to load. Context starts lazily on first user gesture. */

let ctx = null, master = null, voiceGain = null, muted = false;
let currentVoice = null;

const FILES = {
  pop: 'pop', swap: 'swap', bad: 'bad', special: 'special', stripe: 'stripe',
  wrap: 'wrap', bomb: 'bomb', goo: 'goo', junk: 'junk', pushka: 'pushka',
  meter: 'meter', win: 'win', lose: 'lose', machine: 'machine',
  shuffle: 'shuffle', click: 'click', tyh: 'tyh', star: 'star',
  'vo-yummy': 'vo-yummy', 'vo-delicious': 'vo-delicious', 'vo-amazing': 'vo-amazing',
  'vo-geshmak': 'vo-geshmak', 'vo-gevaldig': 'vo-gevaldig', 'vo-tyh': 'vo-tyh',
  'vo-sweet': 'vo-sweet',
};
const raw = {};      // name -> ArrayBuffer (fetched, awaiting decode)
const buffers = {};  // name -> AudioBuffer

export function loadAudio() {
  for (const name of Object.keys(FILES)) {
    fetch(`assets/audio/${FILES[name]}.mp3`)
      .then(r => (r.ok ? r.arrayBuffer() : null))
      .then(ab => { if (ab) { raw[name] = ab; decodeOne(name); } })
      .catch(() => { /* synth fallback covers it */ });
  }
}

function decodeOne(name) {
  if (!ctx || !raw[name]) return;
  const ab = raw[name];
  delete raw[name];
  ctx.decodeAudioData(ab).then(b => { buffers[name] = b; }).catch(() => {});
}

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
    voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.0;
    voiceGain.connect(master);
    for (const name of Object.keys(raw)) decodeOne(name);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.6; }
export function isMuted() { return muted; }
export function primeAudio() { ac(); }

function jitter(f, cents = 40) { return f * Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200); }

/* Play a loaded clip; returns false if not available (caller falls back). */
function play(name, { vol = 0.8, rate = 1, cents = 0, voice = false } = {}) {
  const a = ac();
  const buf = buffers[name];
  if (!buf) return false;
  const src = a.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = cents ? jitter(rate, cents) : rate;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(g);
  if (voice) {
    if (currentVoice) { try { currentVoice.stop(); } catch { /* already ended */ } }
    currentVoice = src;
    g.connect(voiceGain);
  } else {
    g.connect(master);
  }
  src.start();
  return true;
}

/* ---------------- synth fallbacks (original engine) ---------------- */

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

const SCALE = [261.63, 277.18, 329.63, 349.23, 392.0, 415.3, 466.16, 523.25];

/* ---------------- public sfx ---------------- */

export const sfx = {
  click() {
    if (!play('click', { vol: 0.55, cents: 30 })) tone({ freq: 700, dur: 0.06, type: 'triangle', vol: 0.25 });
  },
  swap() {
    if (!play('swap', { vol: 0.5, cents: 40 })) noise({ dur: 0.09, vol: 0.18, freq: 900, sweepTo: 2200 });
  },
  badSwap() {
    if (!play('bad', { vol: 0.55 })) tone({ freq: 220, dur: 0.12, type: 'triangle', vol: 0.25, sweep: -60 });
  },
  pop(cascade = 1) {
    const rate = Math.min(1.6, 1 + (cascade - 1) * 0.07);
    if (!play('pop', { vol: 0.75, rate, cents: 35 })) {
      const f = 330 * Math.pow(1.12, Math.min(cascade - 1, 8));
      tone({ freq: f, dur: 0.12, type: 'triangle', vol: 0.4 });
      tone({ freq: f * 2, dur: 0.08, type: 'sine', vol: 0.15 });
    }
  },
  specialBorn() {
    if (!play('special', { vol: 0.7 })) {
      tone({ freq: 523, dur: 0.18, type: 'triangle', vol: 0.35 });
      tone({ freq: 784, dur: 0.22, type: 'triangle', vol: 0.3, delay: 0.06 });
    }
  },
  stripe() {
    if (!play('stripe', { vol: 0.7, cents: 30 })) noise({ dur: 0.28, vol: 0.4, freq: 600, sweepTo: 3600, q: 2 });
  },
  wrapBlast() {
    if (!play('wrap', { vol: 0.8 })) {
      noise({ dur: 0.3, vol: 0.5, freq: 250, sweepTo: 90, q: 0.8 });
      tone({ freq: 130, dur: 0.25, type: 'sine', vol: 0.5, sweep: -50 });
    }
  },
  bomb() {
    if (!play('bomb', { vol: 0.85 })) {
      noise({ dur: 0.5, vol: 0.55, freq: 400, sweepTo: 80 });
      tone({ freq: 90, dur: 0.45, type: 'sine', vol: 0.6, sweep: -40 });
    }
  },
  goo() {
    if (!play('goo', { vol: 0.65, cents: 50 })) noise({ dur: 0.16, vol: 0.35, freq: 300, sweepTo: 150, q: 0.7 });
  },
  junk() {
    if (!play('junk', { vol: 0.7, cents: 40 })) {
      noise({ dur: 0.12, vol: 0.4, freq: 1800, q: 0.6 });
      tone({ freq: 160, dur: 0.1, type: 'square', vol: 0.15 });
    }
  },
  pushka() {
    if (!play('pushka', { vol: 0.85 })) {
      [0, 4, 7].forEach((s, i) => tone({ freq: SCALE[s % SCALE.length] * 2, dur: 0.22, type: 'triangle', vol: 0.3, delay: i * 0.07 }));
    }
  },
  meterFull() {
    if (!play('meter', { vol: 0.75 })) {
      [0, 2, 4, 7].forEach((s, i) => tone({ freq: SCALE[s] * 2, dur: 0.15, type: 'sine', vol: 0.25, delay: i * 0.05 }));
    }
  },
  tyh() {
    if (!play('tyh', { vol: 0.85 })) {
      [0, 2, 4, 5, 7].forEach((s, i) => tone({ freq: SCALE[s] * 2, dur: 0.3, type: 'triangle', vol: 0.32, delay: i * 0.08 }));
    }
  },
  win() {
    if (!play('win', { vol: 0.85 })) {
      [0, 2, 4, 7, 7, 4, 7].forEach((s, i) => tone({ freq: SCALE[s] * 2, dur: 0.28, type: 'triangle', vol: 0.35, delay: i * 0.12 }));
    }
  },
  lose() {
    if (!play('lose', { vol: 0.65 })) {
      [4, 5, 7].forEach((s, i) => tone({ freq: SCALE[s], dur: 0.3, type: 'triangle', vol: 0.28, delay: i * 0.14 }));
    }
  },
  machineDown() {
    if (!play('machine', { vol: 0.85 })) {
      tone({ freq: 500, dur: 0.5, type: 'sawtooth', vol: 0.2, sweep: -430 });
      tone({ freq: SCALE[7] * 2, dur: 0.4, type: 'triangle', vol: 0.3, delay: 0.55 });
    }
  },
  shuffle() {
    if (!play('shuffle', { vol: 0.6 })) noise({ dur: 0.35, vol: 0.25, freq: 1400, sweepTo: 500, q: 0.8 });
  },
  star(i = 0) {
    if (!play('star', { vol: 0.75, rate: 1 + i * 0.12 })) {
      tone({ freq: SCALE[[0, 4, 7][i % 3]] * 4, dur: 0.3, type: 'sine', vol: 0.35 });
    }
  },
  /* Voiceover exclamations (Charlie). One at a time — a new line cuts the old. */
  voice(name) {
    play('vo-' + name, { vol: 1.0, voice: true });
  },
};
