/* GameScene — renders one level on a canvas, plays board phases as
   animations, handles input, reports HUD state + result via callbacks. */

import { Board, SPECIAL } from './board.js';
import { FX } from './fx.js';
import { sfx } from './audio.js';
import { candyImg, img, CANDY_TINTS } from './sprites.js';

const CELL = 100;
const PAD = 10;
const TYH_METER_TARGET = 34; // candies cleared to fill the gratitude meter

const EASE = {
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inCubic: (t) => t * t * t,
  outBounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

export class GameScene {
  constructor(level, canvas, callbacks) {
    this.level = level;
    this.cb = callbacks; // { onHud, onEnd, onMachineDown }
    this.board = new Board(level, Math.floor(Math.random() * 1e9));
    this.movesLeft = level.moves;
    this.fx = new FX();
    this.canvas = canvas;
    canvas.width = level.cols * CELL + PAD * 2;
    canvas.height = level.rows * CELL + PAD * 2;
    this.g = canvas.getContext('2d');
    this.pieces = new Map();   // "x,y" -> visual {px, py, scale, alpha, piece}
    this.syncVisuals();
    this.queue = [];           // animation steps
    this.busy = false;
    this.over = false;
    this.finaleDone = false;
    this.selected = null;
    this.dragStart = null;
    this.hintAt = 0;
    this.hintCells = null;
    this.lastInput = performance.now();
    this.meter = 0;
    this.meterReady = false;
    this.time = 0;
    this.machineFlipped = false;
    this.bindInput();
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.tick(t));
    this.pushHud();
    this.playEntrance();
  }

  /* Sweets cascade in from above at level start. */
  playEntrance() {
    this.busy = true;
    let maxDur = 0;
    for (const [key, v] of this.pieces) {
      const [x, y] = key.split(',').map(Number);
      const targetY = v.py;
      const drop = (this.board.rows - y + 2) * CELL;
      v.py = targetY - drop;
      const delay = x * 0.045 + Math.random() * 0.05;
      const fall = 0.4 + (drop / (this.board.rows * CELL)) * 0.25;
      const total = delay + fall;
      maxDur = Math.max(maxDur, total);
      this.tween(total, (u) => {
        const k = Math.max(0, (u * total - delay) / fall);
        v.py = targetY - drop * (1 - EASE.outBounce(Math.min(1, k)));
      });
    }
    this.tween(maxDur + 0.05, () => {}, () => { this.busy = false; });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.unbindInput();
  }

  /* ---------- coordinates ---------- */
  cellXY(x, y) { return { px: PAD + x * CELL + CELL / 2, py: PAD + y * CELL + CELL / 2 }; }
  pointToCell(e) {
    const r = this.canvas.getBoundingClientRect();
    const sx = this.canvas.width / r.width, sy = this.canvas.height / r.height;
    const px = (e.clientX - r.left) * sx, py = (e.clientY - r.top) * sy;
    const x = Math.floor((px - PAD) / CELL), y = Math.floor((py - PAD) / CELL);
    if (x < 0 || y < 0 || x >= this.board.cols || y >= this.board.rows) return null;
    return { x, y, px, py };
  }

  syncVisuals() {
    this.pieces.clear();
    for (let y = 0; y < this.board.rows; y++) {
      for (let x = 0; x < this.board.cols; x++) {
        const c = this.board.at(x, y);
        if (c.piece) {
          const { px, py } = this.cellXY(x, y);
          this.pieces.set(`${x},${y}`, { px, py, scale: 1, alpha: 1, piece: { ...c.piece } });
        }
      }
    }
  }

  /* ---------- input ---------- */
  bindInput() {
    this.onDown = (e) => {
      if (this.busy || this.over) return;
      const c = this.pointToCell(e);
      if (!c) return;
      this.lastInput = performance.now();
      this.hintCells = null;
      if (!this.board.swappable(c.x, c.y)) return;
      this.dragStart = c;
      if (this.selected && Math.abs(this.selected.x - c.x) + Math.abs(this.selected.y - c.y) === 1) {
        this.trySwap(this.selected, c);
        this.selected = null;
        this.dragStart = null;
      } else {
        this.selected = { x: c.x, y: c.y };
        sfx.click();
      }
    };
    this.onMove = (e) => {
      if (!this.dragStart || this.busy || this.over) return;
      const r = this.canvas.getBoundingClientRect();
      const sx = this.canvas.width / r.width;
      const dx = (e.clientX - r.left) * sx - this.dragStart.px;
      const dy = (e.clientY - r.top) * sx - this.dragStart.py;
      if (Math.abs(dx) < CELL * 0.35 && Math.abs(dy) < CELL * 0.35) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      const to = { x: this.dragStart.x + dir[0], y: this.dragStart.y + dir[1] };
      const from = { x: this.dragStart.x, y: this.dragStart.y };
      this.dragStart = null;
      this.selected = null;
      this.trySwap(from, to);
    };
    this.onUp = () => { this.dragStart = null; };
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
  }
  unbindInput() {
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
  }

  trySwap(a, b) {
    if (!this.board.at(b.x, b.y) || this.board.at(b.x, b.y).hole) return;
    const res = this.board.applySwap(a, b);
    if (!res.valid) {
      sfx.badSwap();
      this.animateReject(a, b);
      return;
    }
    this.movesLeft--;
    this.enqueuePhases(res.phases);
    this.pushHud();
  }

  /* ---------- phase playback ---------- */
  enqueuePhases(phases) {
    for (const ph of phases) this.queue.push(ph);
    if (!this.busy) this.nextPhase();
  }

  nextPhase() {
    const ph = this.queue.shift();
    if (!ph) {
      this.busy = false;
      this.syncVisuals();
      this.checkEnd();
      return;
    }
    this.busy = true;
    switch (ph.type) {
      case 'swap': this.playSwap(ph, false); break;
      case 'clear': this.playClear(ph); break;
      case 'fall': this.playFall(ph); break;
      case 'shuffle': this.playShuffle(); break;
      case '_done':
        this.busy = false;
        this.syncVisuals();
        ph.fn();
        break;
      default: this.nextPhase();
    }
  }

  animateReject(a, b) {
    const ka = `${a.x},${a.y}`, kb = `${b.x},${b.y}`;
    const va = this.pieces.get(ka), vb = this.pieces.get(kb);
    if (!va || !vb) return;
    const A = this.cellXY(a.x, a.y), B = this.cellXY(b.x, b.y);
    this.busy = true;
    this.tween(0.32, (t) => {
      const k = t < 0.5 ? EASE.outCubic(t * 2) * 0.45 : EASE.outCubic(2 - t * 2) * 0.45;
      va.px = A.px + (B.px - A.px) * k; va.py = A.py + (B.py - A.py) * k;
      vb.px = B.px + (A.px - B.px) * k; vb.py = B.py + (A.py - B.py) * k;
    }, () => { this.busy = false; this.syncVisuals(); });
  }

  playSwap(ph) {
    const { a, b } = ph;
    const va = this.pieces.get(`${a.x},${a.y}`), vb = this.pieces.get(`${b.x},${b.y}`);
    const A = this.cellXY(a.x, a.y), B = this.cellXY(b.x, b.y);
    sfx.swap();
    this.tween(0.18, (t) => {
      const k = EASE.outCubic(t);
      if (va) { va.px = A.px + (B.px - A.px) * k; va.py = A.py + (B.py - A.py) * k; }
      if (vb) { vb.px = B.px + (A.px - B.px) * k; vb.py = B.py + (A.py - B.py) * k; }
    }, () => {
      // swap visual map entries to match board state
      if (va && vb) {
        this.pieces.set(`${a.x},${a.y}`, vb);
        this.pieces.set(`${b.x},${b.y}`, va);
      }
      this.nextPhase();
    });
  }

  playClear(ph) {
    const dur = 0.3;
    sfx.pop(ph.cascade);
    if (ph.cascade >= 2) {
      const words = ['Yummy!', 'Delicious!', 'Amazing!', 'Geshmak!', 'Gevaldig!'];
      const keys = ['yummy', 'delicious', 'amazing', 'geshmak', 'gevaldig'];
      const idx = Math.min(ph.cascade - 2, words.length - 1);
      this.fx.floatText(this.canvas.width / 2, this.canvas.height * 0.3,
        words[idx], { size: 52, color: '#FFE81C', life: 1.1 });
      // double-chains cheer most of the time; deeper chains always
      if (idx > 0 || Math.random() < 0.6) sfx.voice(keys[idx]);
    }
    for (const act of ph.activations || []) this.playActivation(act);
    for (const cl of ph.cleared) {
      const v = this.pieces.get(`${cl.x},${cl.y}`);
      const { px, py } = this.cellXY(cl.x, cl.y);
      const tint = cl.color >= 0 ? CANDY_TINTS[cl.color] : '#FFD700';
      this.fx.burst(px, py, tint, 8);
      if (v) v.dying = true;
      this.meterAdd(1);
    }
    for (const gc of ph.gooCleared || []) {
      const { px, py } = this.cellXY(gc.x, gc.y);
      this.fx.burst(px, py, 'rgba(160,140,190,0.9)', 6, 180);
      sfx.goo();
    }
    for (const jh of ph.junkHit || []) {
      const { px, py } = this.cellXY(jh.x, jh.y);
      this.fx.burst(px, py, '#B08040', 8, 220);
      sfx.junk();
      if (jh.left === 0) this.fx.floatText(px, py, 'Crack!', { size: 24, color: '#FFD9A0' });
    }
    for (const s of ph.specialsCreated || []) {
      const { px, py } = this.cellXY(s.x, s.y);
      this.fx.burst(px, py, '#FFFFFF', 14, 300, 0.7);
      sfx.specialBorn();
    }
    this.tween(dur, (t) => {
      for (const cl of ph.cleared) {
        const v = this.pieces.get(`${cl.x},${cl.y}`);
        if (v) { v.scale = 1 + 0.25 * Math.sin(t * Math.PI); v.alpha = 1 - EASE.inCubic(t); }
      }
    }, () => {
      for (const cl of ph.cleared) this.pieces.delete(`${cl.x},${cl.y}`);
      for (const s of ph.specialsCreated || []) {
        const key = `${s.x},${s.y}`;
        const v = this.pieces.get(key);
        const cell = this.board.at(s.x, s.y);
        if (v && cell.piece) { v.piece = { ...cell.piece }; v.scale = 1.25; }
      }
      this.pushHud();
      this.nextPhase();
    });
  }

  playActivation(act) {
    switch (act.type) {
      case 'rowClear': case 'colClear': case 'cross': case 'megaCross': {
        sfx.stripe();
        this.fx.kick(4);
        const { px, py } = this.cellXY(act.x, act.y);
        if (act.type !== 'colClear') this.fx.sparkleTrail(PAD, py, this.canvas.width - PAD, py, '#FFFFFF', 24);
        if (act.type !== 'rowClear') this.fx.sparkleTrail(px, PAD, px, this.canvas.height - PAD, '#FFFFFF', 24);
        break;
      }
      case 'wrapBlast': case 'doubleWrap': {
        sfx.wrapBlast();
        this.fx.kick(6);
        const { px, py } = this.cellXY(act.x, act.y);
        this.fx.burst(px, py, '#FFE81C', 26, 420, 0.7, 9);
        break;
      }
      case 'colorClear': case 'colorBlast': case 'convertStripes': {
        sfx.bomb();
        this.fx.kick(9);
        const tint = act.color != null ? CANDY_TINTS[act.color] : '#FFFFFF';
        for (let i = 0; i < 3; i++) {
          this.fx.burst(this.canvas.width / 2, this.canvas.height / 2, tint, 20, 500, 0.9, 10);
        }
        break;
      }
      case 'boardWipe': {
        sfx.bomb(); sfx.bomb();
        this.fx.kick(14);
        this.fx.confetti(this.canvas.width, this.canvas.height, 60);
        break;
      }
      case 'tyhBurst': {
        sfx.tyh();
        sfx.voice('tyh');
        this.fx.confetti(this.canvas.width, this.canvas.height, 50);
        this.fx.floatText(this.canvas.width / 2, this.canvas.height * 0.4, 'THANK YOU HASHEM!',
          { size: 44, color: '#FFE81C', life: 1.4 });
        break;
      }
    }
  }

  playFall(ph) {
    // Replay ordered gravity events so piece identity survives cells being
    // vacated and re-used within the same settle. Each visual gets one
    // consolidated start -> final tween.
    const key = (x, y) => `${x},${y}`;
    const starts = new Map(), ends = new Map();
    const colSpawn = {};
    let pushkaExit = false;
    for (const e of ph.events || []) {
      if (e.t === 'fall') {
        const v = this.pieces.get(key(e.fromX, e.fromY));
        if (!v) continue;
        this.pieces.delete(key(e.fromX, e.fromY));
        this.pieces.set(key(e.toX, e.toY), v);
        if (!starts.has(v)) starts.set(v, this.cellXY(e.fromX, e.fromY));
        ends.set(v, this.cellXY(e.toX, e.toY));
      } else if (e.t === 'spawn') {
        colSpawn[e.x] = (colSpawn[e.x] || 0) + 1;
        const target = this.cellXY(e.x, e.y);
        const startY = PAD - (colSpawn[e.x] - 0.4) * CELL;
        const v = { px: target.px, py: startY, scale: 1, alpha: 1, piece: { ...e.piece } };
        this.pieces.set(key(e.x, e.y), v);
        starts.set(v, { px: target.px, py: startY });
        ends.set(v, target);
      } else if (e.t === 'exit') {
        const { px, py } = this.cellXY(e.x, e.y);
        pushkaExit = true;
        this.fx.burst(px, py + CELL / 2, '#FFD700', 20, 320, 0.9);
        this.fx.floatText(px, py, 'Tzedakah!', { size: 30, color: '#FFD700', life: 1.2 });
        this.pieces.delete(key(e.x, e.y));
      }
    }
    if (pushkaExit) sfx.pushka();
    if (!ends.size) { this.pushHud(); this.nextPhase(); return; }
    let maxDur = 0;
    for (const [v, end] of ends) {
      const start = starts.get(v) || end;
      const dist = Math.abs(end.py - start.py) + Math.abs(end.px - start.px);
      const dur = Math.min(0.55, 0.14 + (dist / CELL) * 0.06);
      maxDur = Math.max(maxDur, dur);
      const { px: ax, py: ay } = start;
      const { px: bx, py: by } = end;
      this.tween(dur, (t) => {
        const k = EASE.outBounce(t);
        v.px = ax + (bx - ax) * k;
        v.py = ay + (by - ay) * k;
      });
    }
    this.tween(maxDur, () => {}, () => { this.pushHud(); this.nextPhase(); });
  }

  playShuffle() {
    sfx.shuffle();
    this.fx.floatText(this.canvas.width / 2, this.canvas.height / 2, 'Fresh sweets!', { size: 36, color: '#FFF6DC', life: 1 });
    this.tween(0.25, (t) => {
      for (const v of this.pieces.values()) v.alpha = 1 - t;
    }, () => {
      this.syncVisuals();
      for (const v of this.pieces.values()) v.alpha = 0;
      this.tween(0.25, (t) => {
        for (const v of this.pieces.values()) v.alpha = t;
      }, () => this.nextPhase());
    });
  }

  /* ---------- gratitude meter ---------- */
  meterAdd(n) {
    if (this.meterReady) return;
    this.meter = Math.min(TYH_METER_TARGET, this.meter + n);
    if (this.meter >= TYH_METER_TARGET) {
      this.meterReady = true;
      sfx.meterFull();
    }
  }
  fireTyh() {
    if (!this.meterReady || this.busy || this.over) return;
    this.meterReady = false;
    this.meter = 0;
    const phases = this.board.tyhBurst();
    this.enqueuePhases(phases);
    this.pushHud();
  }

  /* ---------- end conditions ---------- */
  checkEnd() {
    if (this.over) return;
    const met = this.board.objectiveMet();
    if (met && this.level.goal.type === 'machine' && !this.machineFlipped) {
      this.machineFlipped = true;
      sfx.machineDown();
      this.cb.onMachineDown?.();
    }
    if (met) {
      if (!this.finaleDone && this.movesLeft > 0) { this.playFinale(); return; }
      this.finish(true);
      return;
    }
    if (this.movesLeft <= 0) {
      this.finish(false);
      return;
    }
  }

  /* Remaining moves become striped fireworks — the Sweet Finish. */
  playFinale() {
    this.finaleDone = true;
    this.over = true; // lock input; we drive the board directly
    const shots = Math.min(this.movesLeft, 7);
    this.fx.floatText(this.canvas.width / 2, this.canvas.height * 0.35, 'SWEET FINISH!', { size: 54, color: '#FFE81C', life: 1.5 });
    sfx.voice('sweet');
    let fired = 0;
    const fireNext = () => {
      if (fired >= shots) { this.over = false; this.finish(true); return; }
      fired++;
      const candidates = [];
      for (let y = 0; y < this.board.rows; y++) for (let x = 0; x < this.board.cols; x++) {
        const p = this.board.at(x, y).piece;
        if (p && !p.special && !p.pushka) candidates.push({ x, y });
      }
      if (!candidates.length) { this.over = false; this.finish(true); return; }
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const piece = this.board.at(pick.x, pick.y).piece;
      piece.special = Math.random() < 0.5 ? SPECIAL.STRIPE_H : SPECIAL.STRIPE_V;
      const v = this.pieces.get(`${pick.x},${pick.y}`);
      if (v) v.piece = { ...piece };
      const clear = new Set([`${pick.x},${pick.y}`]);
      const phases = this.board.resolveFrom(clear, [], [], 1);
      this.movesLeft--;
      this.pushHud();
      this.enqueuePhasesWith(phases, fireNext);
    };
    fireNext();
  }

  enqueuePhasesWith(phases, done) {
    for (const ph of phases) this.queue.push(ph);
    this.queue.push({ type: '_done', fn: done });
    if (!this.busy) this.nextPhase();
  }

  finish(win) {
    this.over = true;
    const stars = win ? this.starsEarned() : 0;
    if (win) { sfx.win(); this.fx.confetti(this.canvas.width, this.canvas.height, 120); }
    else sfx.lose();
    setTimeout(() => this.cb.onEnd?.({ win, stars, score: this.board.score }), win ? 900 : 500);
  }
  starsEarned() {
    const s = this.board.score, th = this.level.stars;
    return s >= th[2] ? 3 : s >= th[1] ? 2 : 1;
  }

  pushHud() {
    this.cb.onHud?.({
      moves: this.movesLeft,
      score: this.board.score,
      progress: this.board.goalProgress(),
      meter: this.meter / TYH_METER_TARGET,
      meterReady: this.meterReady,
      stars: this.starsEarned(),
      starThresholds: this.level.stars,
      collected: { ...this.board.collected },
    });
  }

  /* ---------- tween/loop ---------- */
  tween(dur, step, done) {
    this.activeTweens = this.activeTweens || [];
    this.activeTweens.push({ t: 0, dur, step, done });
  }

  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (this.activeTweens?.length) {
      for (const tw of [...this.activeTweens]) {
        tw.t += dt;
        const k = Math.min(1, tw.t / tw.dur);
        tw.step(k);
        if (k >= 1) {
          this.activeTweens.splice(this.activeTweens.indexOf(tw), 1);
          tw.done?.();
        }
      }
    }
    this.fx.update(dt);
    // idle hint
    if (!this.busy && !this.over && now - this.lastInput > 4500 && !this.hintCells) {
      const mv = this.board.findFirstMove();
      if (mv) { this.hintCells = mv; this.hintAt = now; }
    }
    this.draw();
    this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  /* ---------- drawing ---------- */
  draw() {
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.fx.shake > 0) {
      g.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake);
    }
    // cell backboards + goo + junk
    for (let y = 0; y < this.board.rows; y++) {
      for (let x = 0; x < this.board.cols; x++) {
        const c = this.board.at(x, y);
        if (c.hole) continue;
        const px = PAD + x * CELL, py = PAD + y * CELL;
        g.fillStyle = (x + y) % 2 === 0 ? 'rgba(18,28,66,0.72)' : 'rgba(28,40,88,0.72)';
        roundRect(g, px + 2, py + 2, CELL - 4, CELL - 4, 16);
        g.fill();
        if (c.goo > 0) {
          const gooIm = img('goo');
          g.save();
          // jelly-filled cell: solid lavender base so goo reads through candy
          g.fillStyle = c.goo >= 2 ? 'rgba(110,86,152,0.95)' : 'rgba(138,114,178,0.88)';
          roundRect(g, px + 2, py + 2, CELL - 4, CELL - 4, 16);
          g.fill();
          const over = CELL * 0.14; // splat overhangs into the cell gaps
          g.globalAlpha = c.goo >= 2 ? 1 : 0.85;
          g.drawImage(gooIm, px - over / 2, py - over / 2, CELL + over, CELL + over);
          if (c.goo >= 2) {
            g.translate(px + CELL / 2, py + CELL / 2);
            g.rotate(Math.PI);
            g.globalAlpha = 0.75;
            g.drawImage(gooIm, -CELL / 2 - over / 2, -CELL / 2 - over / 2, CELL + over, CELL + over);
          }
          g.restore();
        }
        if (c.junk > 0) {
          g.drawImage(img('junk'), px + 3, py + 3, CELL - 6, CELL - 6);
          if (c.junk >= 2) {
            g.fillStyle = 'rgba(255,232,28,0.95)';
            g.font = '700 24px "Baloo 2", sans-serif';
            g.textAlign = 'center';
            g.fillText('×2', px + CELL - 20, py + 26);
          }
        }
      }
    }
    // selection highlight
    if (this.selected) {
      const { x, y } = this.selected;
      const px = PAD + x * CELL, py = PAD + y * CELL;
      g.strokeStyle = '#FFE81C';
      g.lineWidth = 5;
      roundRect(g, px + 3, py + 3, CELL - 6, CELL - 6, 16);
      g.stroke();
    }
    // hint pulse
    if (this.hintCells) {
      const k = 0.5 + 0.5 * Math.sin(this.time * 5);
      g.strokeStyle = `rgba(255,246,220,${0.3 + 0.5 * k})`;
      g.lineWidth = 4;
      for (const cpos of this.hintCells) {
        const px = PAD + cpos.x * CELL, py = PAD + cpos.y * CELL;
        roundRect(g, px + 4, py + 4, CELL - 8, CELL - 8, 16);
        g.stroke();
      }
    }
    // pieces
    for (const [key, v] of this.pieces) {
      void key;
      this.drawPiece(g, v);
    }
    this.fx.draw(g);
    g.restore();
  }

  drawPiece(g, v) {
    const p = v.piece;
    if (!p) return;
    const size = CELL * 0.92 * (v.scale ?? 1);
    g.save();
    g.globalAlpha = v.alpha ?? 1;
    g.translate(v.px, v.py);
    if (p.pushka) {
      const im = img('pushka');
      g.drawImage(im, -size / 2, -size / 2, size, size);
      g.font = `800 ${CELL * 0.2}px "Baloo 2", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 4; g.strokeStyle = 'rgba(60,35,10,0.9)';
      g.strokeText('צדקה', 0, CELL * 0.13);
      g.fillStyle = '#FFF0C8';
      g.fillText('צדקה', 0, CELL * 0.13);
      g.restore();
      return;
    }
    if (p.special === SPECIAL.BOMB) {
      g.rotate(Math.sin(this.time * 2) * 0.12);
      const glow = 0.6 + 0.4 * Math.sin(this.time * 4);
      g.shadowColor = `rgba(255,232,28,${glow})`;
      g.shadowBlur = 24;
      g.drawImage(img('bomb'), -size / 2, -size / 2, size, size);
      g.restore();
      return;
    }
    const im = candyImg(p.color);
    if (p.special === SPECIAL.WRAP) {
      const pulse = 1 + 0.06 * Math.sin(this.time * 6);
      const glow = 0.5 + 0.5 * Math.sin(this.time * 6);
      g.shadowColor = `rgba(255,255,255,${glow})`;
      g.shadowBlur = 20;
      g.drawImage(im, -size / 2 * pulse, -size / 2 * pulse, size * pulse, size * pulse);
      g.shadowBlur = 0;
      // wrapper corner folds
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = 5;
      const r = size * 0.46;
      g.setLineDash([10, 8]);
      g.lineDashOffset = -this.time * 40;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.restore();
      return;
    }
    if (p.special === SPECIAL.STRIPE_H || p.special === SPECIAL.STRIPE_V) {
      const glow = 0.45 + 0.35 * Math.sin(this.time * 5);
      g.shadowColor = `rgba(255,255,255,${glow})`;
      g.shadowBlur = 16;
    }
    g.drawImage(im, -size / 2, -size / 2, size, size);
    g.shadowBlur = 0;
    if (p.special === SPECIAL.STRIPE_H || p.special === SPECIAL.STRIPE_V) {
      g.save();
      // clip to candy area, draw glossy stripes
      g.beginPath();
      g.arc(0, 0, size * 0.4, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      const bar = size * 0.13;
      for (let i = -1; i <= 1; i++) {
        if (p.special === SPECIAL.STRIPE_H) {
          roundRect(g, -size / 2, i * size * 0.26 - bar / 2, size, bar, bar / 2);
        } else {
          roundRect(g, i * size * 0.26 - bar / 2, -size / 2, bar, size, bar / 2);
        }
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
