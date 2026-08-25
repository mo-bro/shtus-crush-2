/* Boot, screen routing, map, HUD and modal wiring. */

import { LEVELS } from './levels.js';
import { loadSprites, img } from './sprites.js';
import { GameScene } from './game.js';
import { save } from './save.js';
import { sfx, setMuted, isMuted, primeAudio, loadAudio } from './audio.js';

const $ = (id) => document.getElementById(id);

let scene = null;
let currentLevel = null;

/* Node positions as % of the map image, bottom (level 1) to top (15).
   Tuned to the painted winding path in assets/bg-map.webp. */
/* The map world stacks two copies of the art (second mirrored) like Candy
   Crush episodes: levels 1-15 on the lower stretch, 16-24 on the upper. */
const MAP_NODES = [
  // lower stretch (world y = 50..100)
  [48, 97.5], [58, 95], [66, 92.5], [69, 89.8], [62, 87.3],
  [52, 85], [43, 82.8], [39.5, 80.5], [39, 78.3], [42, 76],
  [48, 73.8], [55, 71.8], [53, 69.8], [48, 67.8], [46.5, 65.3],
  // upper stretch, mirrored art (world y = 0..50)
  [52, 47.5], [34, 42.5], [38, 37.3], [57, 32.8], [61, 28.3],
  [52, 23.8], [47, 19.8], [53.5, 15.3], [49.5, 11.8],
];

/* ---------------- screens ---------------- */
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
  $(id).classList.remove('hidden');
}

function showModal({ art, title, text, stars, machine, buttons }) {
  $('modal-art').innerHTML = '';
  if (art) {
    const image = document.createElement('img');
    image.src = art;
    $('modal-art').appendChild(image);
  }
  $('modal-title').textContent = title || '';
  $('modal-text').innerHTML = text || '';
  const starsEl = $('modal-stars');
  if (stars != null) {
    starsEl.classList.remove('hidden');
    [...starsEl.children].forEach((sp, i) => {
      sp.classList.remove('lit');
      sp.textContent = '★';
      if (i < stars) {
        setTimeout(() => { sp.classList.add('lit'); sfx.star(i); }, 350 + i * 380);
      }
    });
  } else starsEl.classList.add('hidden');
  const mEl = $('modal-machine');
  if (machine) {
    mEl.classList.remove('hidden');
    $('modal-machine-img').src = machine.img;
    $('modal-machine-quote').textContent = machine.quote;
  } else mEl.classList.add('hidden');
  const btns = $('modal-buttons');
  btns.innerHTML = '';
  for (const b of buttons) {
    const el = document.createElement('button');
    el.className = b.primary ? 'big-btn' : 'ghost-btn';
    el.textContent = b.label;
    el.onclick = () => { sfx.click(); hideModal(); b.action(); };
    btns.appendChild(el);
  }
  $('modal-shade').classList.remove('hidden');
}
function hideModal() { $('modal-shade').classList.add('hidden'); }

/* ---------------- map ---------------- */
function buildMap() {
  const wrap = $('map-nodes');
  wrap.innerHTML = '';
  const unlocked = save.maxUnlocked(LEVELS.length);
  $('total-stars').textContent = save.totalStars();
  LEVELS.forEach((lvl, i) => {
    const node = document.createElement('button');
    node.className = 'map-node';
    const [x, y] = MAP_NODES[i] || [50, 90 - i * 4];
    node.style.left = x + '%';
    node.style.top = y + '%';
    node.textContent = lvl.id;
    const stars = save.starsFor(lvl.id);
    if (lvl.id > unlocked) {
      node.classList.add('locked');
      node.textContent = '🔒';
    } else {
      if (lvl.id === unlocked && stars === 0) node.classList.add('current');
      if (stars > 0) {
        const s = document.createElement('div');
        s.className = 'node-stars';
        s.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        node.appendChild(s);
      }
      node.onclick = () => { sfx.click(); openLevelIntro(lvl); };
    }
    wrap.appendChild(node);
  });
  // scroll so the current level is visible
  requestAnimationFrame(() => {
    const world = $('map-world');
    const [, y] = MAP_NODES[Math.min(unlocked, LEVELS.length) - 1] || [50, 90];
    const target = (y / 100) * world.offsetHeight - $('map-viewport').clientHeight * 0.55;
    $('map-viewport').scrollTop = Math.max(0, target);
  });
}

function goalText(lvl) {
  switch (lvl.goal.type) {
    case 'score': return `Score ${lvl.goal.score.toLocaleString()} points`;
    case 'goo': return 'Clear all the shtus goo';
    case 'pushka': return `Deliver ${lvl.pushkas.total} tzedakah pushka${lvl.pushkas.total > 1 ? 's' : ''}`;
    case 'machine': return `Power down ${lvl.machine.name} the SHTUS machine`;
    default: return '';
  }
}

function openLevelIntro(lvl) {
  showModal({
    title: `Level ${lvl.id} — ${lvl.name}`,
    text: `${lvl.intro}<br><br><b>Goal:</b> ${goalText(lvl)} <br><b>Moves:</b> ${lvl.moves}`,
    machine: lvl.machine ? { img: 'assets/machine.webp', quote: `“${lvl.machine.quote}”` } : null,
    buttons: [
      { label: 'LET\'S GO!', primary: true, action: () => startLevel(lvl) },
      { label: 'Back', action: () => {} },
    ],
  });
}

/* ---------------- game ---------------- */
function startLevel(lvl) {
  currentLevel = lvl;
  window.SC = window.SC || {};
  show('screen-game');
  $('hud-level').textContent = `LEVEL ${lvl.id}`;
  const mp = $('machine-panel');
  if (lvl.machine) {
    mp.classList.remove('hidden');
    $('machine-img').src = 'assets/machine.webp';
    $('machine-img').classList.remove('down');
    $('machine-bubble').classList.remove('happy');
    $('machine-bubble').textContent = `“${lvl.machine.quote}”`;
    $('machine-name').textContent = lvl.machine.name.toUpperCase();
  } else mp.classList.add('hidden');

  scene?.destroy();
  scene = window.SC.scene = new GameScene(lvl, $('board'), {
    onHud: updateHud,
    onMachineDown: () => {
      $('machine-img').src = 'assets/machine-happy.webp';
      $('machine-img').classList.add('down');
      const b = $('machine-bubble');
      b.classList.add('happy');
      b.textContent = `“${lvl.machine.flip}”`;
    },
    onEnd: (result) => onLevelEnd(lvl, result),
  });
}

function updateHud(h) {
  $('moves-num').textContent = h.moves;
  $('moves-num').classList.toggle('low', h.moves <= 5);
  $('hud-score').textContent = h.score.toLocaleString();
  $('hud-goal-text').textContent = goalText(currentLevel);
  const pct = h.progress.total ? Math.round((h.progress.done / h.progress.total) * 100) : 0;
  $('goal-fill').style.width = Math.min(100, pct) + '%';
  const th = h.starThresholds;
  const sPct = Math.min(100, (h.score / th[2]) * 100);
  $('score-fill').style.width = sPct + '%';
  const pins = document.querySelectorAll('.star-pin');
  pins.forEach((pin, i) => pin.classList.toggle('lit', h.score >= th[i]));
  // star pins sit at threshold positions relative to 3-star score
  pins[0].style.left = (th[0] / th[2]) * 100 + '%';
  pins[1].style.left = (th[1] / th[2]) * 100 + '%';
  pins[2].style.left = '97%';
  $('tyh-fill').style.width = Math.round(h.meter * 100) + '%';
  $('btn-tyh').classList.toggle('ready', h.meterReady);
}

const WIN_LINES = [
  'The factory is sweeter already!',
  'Look at all that light!',
  'Geshmak! The shtus never stood a chance.',
  'Every match made this place brighter!',
];
const TRY_LINES = [
  'So close! Every try counts — that\'s the whole idea.',
  'Almost had it! The sweets are ready when you are.',
  'No worries — the factory believes in you. Another go?',
];

function onLevelEnd(lvl, result) {
  if (result.win) {
    save.recordResult(lvl.id, result.stars, result.score);
    const isLast = lvl.id === LEVELS.length;
    const nextLvl = LEVELS.find(l => l.id === lvl.id + 1);
    showModal({
      art: 'assets/workers.webp',
      title: 'Level Clear!',
      stars: result.stars,
      text: `${WIN_LINES[Math.floor(Math.random() * WIN_LINES.length)]}<br><b>${result.score.toLocaleString()}</b> points` +
        (lvl.machine ? `<br><br>${lvl.machine.name} is happily napping. “${lvl.machine.flip}”` : '') +
        (isLast ? '<br><br>🎉 <b>You cleared every level — the whole factory is shtus-free! THANK YOU HASHEM!</b>' : ''),
      buttons: [
        ...(nextLvl ? [{ label: 'NEXT LEVEL', primary: true, action: () => openLevelIntro(nextLvl) }] : []),
        { label: 'Replay', action: () => startLevel(lvl) },
        { label: 'Map', action: goMap },
      ],
    });
  } else {
    showModal({
      title: 'Almost!',
      text: TRY_LINES[Math.floor(Math.random() * TRY_LINES.length)],
      buttons: [
        { label: 'TRY AGAIN', primary: true, action: () => startLevel(lvl) },
        { label: 'Map', action: goMap },
      ],
    });
  }
}

function goMap() {
  scene?.destroy();
  scene = null;
  buildMap();
  show('screen-map');
}

/* ---------------- boot ---------------- */
function syncMuteButtons() {
  const icon = isMuted() ? '🔇' : '🔊';
  $('btn-mute').textContent = icon;
  $('btn-mute-map').textContent = icon;
}

async function boot() {
  loadAudio(); // fetches clips in the background; synth covers any gaps
  await loadSprites((p) => { $('load-fill').style.width = Math.round(p * 100) + '%'; });
  $('title-bg').src = img('bgTitle').src;
  $('title-logo').src = img('logo').src;
  $('map-bg').src = img('bgMap').src;
  $('map-bg2').src = img('bgMap').src;
  $('map-logo').src = img('logo').src;
  $('game-bg').src = img('bgGame').src;
  $('loader').remove();

  setMuted(save.muted);
  syncMuteButtons();

  $('btn-play').onclick = () => { primeAudio(); sfx.click(); goMap(); };
  $('btn-quit').onclick = () => { sfx.click(); goMap(); };
  $('btn-tyh').onclick = () => scene?.fireTyh();
  const toggleMute = () => { setMuted(!isMuted()); save.muted = isMuted(); syncMuteButtons(); };
  $('btn-mute').onclick = toggleMute;
  $('btn-mute-map').onclick = toggleMute;

  // dev: direct level entry
  const qs = new URLSearchParams(location.search);
  const jump = +qs.get('level');
  if (jump && LEVELS.find(l => l.id === jump)) {
    primeAudio();
    startLevel(LEVELS.find(l => l.id === jump));
  }
}

boot();
