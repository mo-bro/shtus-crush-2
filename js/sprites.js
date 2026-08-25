/* Asset loading with procedural canvas fallbacks so the game is fully
   playable before/without generated art. */

const FILES = {
  candy0: 'assets/candy-crown.webp',
  candy1: 'assets/candy-thankee.webp',
  candy2: 'assets/candy-mint.webp',
  candy3: 'assets/candy-apple.webp',
  candy4: 'assets/candy-grape.webp',
  candy5: 'assets/candy-honey.webp',
  bomb: 'assets/candy-bomb.webp',
  goo: 'assets/goo.webp',
  junk: 'assets/junk.webp',
  pushka: 'assets/pushka.webp',
  machine: 'assets/machine.webp',
  machineHappy: 'assets/machine-happy.webp',
  logo: 'assets/logo.webp',
  bgGame: 'assets/bg-factory.webp',
  bgMap: 'assets/bg-map.webp',
  bgTitle: 'assets/bg-title.webp',
  workers: 'assets/workers.webp',
};

export const CANDY_TINTS = ['#FFD21C', '#2F55D4', '#E8302A', '#37B34A', '#8E44AD', '#F5820B'];

export const sprites = { ready: false, images: {} };

export function loadSprites(onProgress) {
  const names = Object.keys(FILES);
  let done = 0;
  const tasks = names.map((name) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { sprites.images[name] = img; done++; onProgress?.(done / names.length); resolve(); };
    img.onerror = () => { sprites.images[name] = makeFallback(name); done++; onProgress?.(done / names.length); resolve(); };
    img.src = FILES[name];
  }));
  return Promise.all(tasks).then(() => { sprites.ready = true; });
}

export function img(name) { return sprites.images[name]; }
export function candyImg(color) { return sprites.images['candy' + color]; }

/* ---- procedural fallbacks (simple glossy shapes) ---- */
function makeFallback(name) {
  const c = document.createElement('canvas');
  const S = name.startsWith('bg') ? 640 : 256;
  c.width = c.height = S;
  if (name === 'bgGame' || name === 'bgTitle') { c.width = 1280; c.height = 720; }
  if (name === 'bgMap') { c.width = 720; c.height = 1280; }
  const g = c.getContext('2d');
  if (name.startsWith('candy') || name === 'bomb') {
    const idx = name === 'bomb' ? -1 : +name.slice(5);
    const color = idx < 0 ? '#4A2C12' : CANDY_TINTS[idx];
    const r = S * 0.38;
    g.fillStyle = color;
    g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fill();
    const hl = g.createRadialGradient(S * 0.38, S * 0.34, 4, S * 0.38, S * 0.34, r);
    hl.addColorStop(0, 'rgba(255,255,255,.9)'); hl.addColorStop(0.35, 'rgba(255,255,255,.15)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl;
    g.beginPath(); g.arc(S / 2, S / 2, r, 0, Math.PI * 2); g.fill();
    if (idx < 0) { // sprinkle dots for bomb
      for (let i = 0; i < 40; i++) {
        g.fillStyle = CANDY_TINTS[i % 6];
        const a = Math.random() * Math.PI * 2, rr = Math.random() * r * 0.85;
        g.beginPath(); g.arc(S / 2 + Math.cos(a) * rr, S / 2 + Math.sin(a) * rr, S * 0.03, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (name === 'goo') {
    g.fillStyle = 'rgba(140,120,170,.85)';
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2); g.fill();
  } else if (name === 'junk') {
    g.fillStyle = '#8a5a2b'; g.fillRect(S * 0.1, S * 0.1, S * 0.8, S * 0.8);
    g.strokeStyle = '#5d3a17'; g.lineWidth = S * 0.04;
    g.strokeRect(S * 0.1, S * 0.1, S * 0.8, S * 0.8);
    g.beginPath(); g.moveTo(S * 0.1, S * 0.1); g.lineTo(S * 0.9, S * 0.9); g.moveTo(S * 0.9, S * 0.1); g.lineTo(S * 0.1, S * 0.9); g.stroke();
  } else if (name === 'pushka') {
    g.fillStyle = '#c98c3f'; g.fillRect(S * 0.15, S * 0.3, S * 0.7, S * 0.55);
    g.fillStyle = '#a76f2d'; g.fillRect(S * 0.15, S * 0.2, S * 0.7, S * 0.14);
    g.fillStyle = '#333'; g.fillRect(S * 0.38, S * 0.24, S * 0.24, S * 0.05);
  } else if (name === 'machine' || name === 'machineHappy') {
    g.fillStyle = '#2e8b98'; g.fillRect(S * 0.2, S * 0.1, S * 0.6, S * 0.8);
    g.fillStyle = '#123'; g.fillRect(S * 0.28, S * 0.25, S * 0.44, S * 0.4);
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(S * 0.38, S * 0.2, S * 0.05, 0, Math.PI * 2); g.arc(S * 0.62, S * 0.2, S * 0.05, 0, Math.PI * 2); g.fill();
  } else if (name === 'logo') {
    g.fillStyle = '#FFE81C'; g.font = `bold ${S * 0.22}px sans-serif`; g.textAlign = 'center';
    g.fillText('SHTUS', S / 2, S * 0.45); g.fillText('CRUSH', S / 2, S * 0.7);
  } else if (name.startsWith('bg')) {
    const grad = g.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0, '#2a1440'); grad.addColorStop(1, '#16224A');
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
  } else if (name === 'workers') {
    g.fillStyle = '#FFE81C';
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2); g.fill();
  }
  const out = new Image();
  out.src = c.toDataURL();
  return out;
}
