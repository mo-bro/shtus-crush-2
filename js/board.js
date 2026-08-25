/* Shtus Crush 2 — pure match-3 engine. No DOM: usable from the game and from
   headless Node tests. All randomness flows through the injected rng. */

export const COLORS = 6; // 0..5 -> crown, thankee, mint, apple, grape, honey
export const SPECIAL = { STRIPE_H: 'stripeH', STRIPE_V: 'stripeV', WRAP: 'wrap', BOMB: 'bomb' };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Board {
  constructor(level, seed = 1) {
    this.level = level;
    this.rng = mulberry32(seed);
    this.cols = level.cols;
    this.rows = level.rows;
    this.colorCount = level.colors ?? 5;
    this.score = 0;
    this.collected = {};          // colorIndex -> count (machine levels)
    this.pushkasDone = 0;
    this.pushkasSpawned = 0;
    this.pendingWrap = [];        // wrapped candies waiting for 2nd blast
    this.cells = [];
    for (let y = 0; y < this.rows; y++) {
      const row = [];
      for (let x = 0; x < this.cols; x++) {
        const key = `${x},${y}`;
        row.push({
          hole: (level.holes || []).some(([hx, hy]) => hx === x && hy === y),
          goo: (level.goo || []).find(([gx, gy]) => gx === x && gy === y)?.[2] ?? 0,
          junk: (level.junk || []).find(([jx, jy]) => jx === x && jy === y)?.[2] ?? 0,
          piece: null,
        });
        void key;
      }
      this.cells.push(row);
    }
    this.fillInitial();
  }

  at(x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return null;
    return this.cells[y][x];
  }
  playable(x, y) {
    const c = this.at(x, y);
    return c && !c.hole && c.junk === 0;
  }
  randColor() { return Math.floor(this.rng() * this.colorCount); }

  fillInitial() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.playable(x, y)) continue;
        let color, guard = 0;
        do {
          color = this.randColor();
          guard++;
        } while (guard < 50 && this.wouldMatchAt(x, y, color));
        this.cells[y][x].piece = { color, special: null };
      }
    }
    if (!this.hasMoves()) this.shuffle();
  }

  wouldMatchAt(x, y, color) {
    const c = (xx, yy) => this.at(xx, yy)?.piece?.color;
    return (c(x - 1, y) === color && c(x - 2, y) === color) ||
           (c(x, y - 1) === color && c(x, y - 2) === color);
  }

  /* ---------------- move detection ---------------- */

  swappable(x, y) {
    const c = this.at(x, y);
    return !!(c && !c.hole && c.junk === 0 && c.piece);
  }

  validSwap(a, b) {
    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    if (dx + dy !== 1) return false;
    if (!this.swappable(a.x, a.y) || !this.swappable(b.x, b.y)) return false;
    const pa = this.at(a.x, a.y).piece, pb = this.at(b.x, b.y).piece;
    if (pa.pushka && pb.pushka) return false;
    if (!pa.pushka && !pb.pushka) {
      if (pa.special === SPECIAL.BOMB || pb.special === SPECIAL.BOMB) return true;
      if (pa.special && pb.special) return true;
    }
    this.rawSwap(a, b);
    const ok = this.findRuns().length > 0;
    this.rawSwap(a, b);
    return ok;
  }

  rawSwap(a, b) {
    const ca = this.cells[a.y][a.x], cb = this.cells[b.y][b.x];
    [ca.piece, cb.piece] = [cb.piece, ca.piece];
  }

  hasMoves() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.swappable(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const b = { x: x + dx, y: y + dy };
          if (this.swappable(b.x, b.y) && this.validSwap({ x, y }, b)) return true;
        }
      }
    }
    return false;
  }

  findFirstMove() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.swappable(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const b = { x: x + dx, y: y + dy };
          if (this.swappable(b.x, b.y) && this.validSwap({ x, y }, b)) return [{ x, y }, b];
        }
      }
    }
    return null;
  }

  findAllMoves() {
    const out = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!this.swappable(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const b = { x: x + dx, y: y + dy };
          if (this.swappable(b.x, b.y) && this.validSwap({ x, y }, b)) out.push([{ x, y }, b]);
        }
      }
    }
    return out;
  }

  shuffle() {
    // Reshuffle normal pieces until at least one move exists (keeps specials in place).
    const spots = [], pieces = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      const c = this.at(x, y);
      if (c.piece && !c.piece.pushka && !c.hole && c.junk === 0) { spots.push([x, y]); pieces.push(c.piece); }
    }
    let guard = 0;
    do {
      for (let i = pieces.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
      }
      spots.forEach(([x, y], i) => { this.cells[y][x].piece = pieces[i]; });
      guard++;
    } while (guard < 60 && (!this.hasMoves() || this.findRuns().length > 0));
    return true;
  }

  /* ---------------- run / match detection ---------------- */

  findRuns() {
    const runs = [];
    for (let y = 0; y < this.rows; y++) {
      let x = 0;
      while (x < this.cols) {
        const p = this.playable(x, y) && this.at(x, y).piece;
        if (!p || p.pushka) { x++; continue; }
        let len = 1;
        while (x + len < this.cols) {
          const q = this.playable(x + len, y) && this.at(x + len, y).piece;
          if (!q || q.pushka || q.color !== p.color) break;
          len++;
        }
        if (len >= 3) runs.push({ dir: 'h', x, y, len, color: p.color });
        x += len;
      }
    }
    for (let x = 0; x < this.cols; x++) {
      let y = 0;
      while (y < this.rows) {
        const p = this.playable(x, y) && this.at(x, y).piece;
        if (!p || p.pushka) { y++; continue; }
        let len = 1;
        while (y + len < this.rows) {
          const q = this.playable(x, y + len) && this.at(x, y + len).piece;
          if (!q || q.pushka || q.color !== p.color) break;
          len++;
        }
        if (len >= 3) runs.push({ dir: 'v', x, y, len, color: p.color });
        y += len;
      }
    }
    return runs;
  }

  /* ---------------- swap + full resolution ----------------
     Returns { valid, phases } where each phase describes one animation beat. */

  applySwap(a, b) {
    if (!this.validSwap(a, b)) return { valid: false, phases: [] };
    const pa = this.at(a.x, a.y).piece, pb = this.at(b.x, b.y).piece;
    const phases = [{ type: 'swap', a, b }];

    // special+special / bomb combos trigger on the swap itself
    const combo = this.comboFor(pa, pb);
    this.rawSwap(a, b);
    if (combo) {
      const clear = new Set();
      const activations = [];
      this.runCombo(combo, a, b, clear, activations);
      phases.push(...this.resolveFrom(clear, activations, [], 1));
    } else {
      phases.push(...this.resolveMatches({ swapped: [a, b] }));
    }
    return { valid: true, phases };
  }

  comboFor(pa, pb) {
    if (pa.pushka || pb.pushka) return null;
    const s = (p) => p.special;
    if (s(pa) === SPECIAL.BOMB && s(pb) === SPECIAL.BOMB) return 'bomb+bomb';
    if (s(pa) === SPECIAL.BOMB || s(pb) === SPECIAL.BOMB) {
      const other = s(pa) === SPECIAL.BOMB ? pb : pa;
      if (other.special === SPECIAL.WRAP) return 'bomb+wrap';
      if (other.special === SPECIAL.STRIPE_H || other.special === SPECIAL.STRIPE_V) return 'bomb+stripe';
      return 'bomb+color';
    }
    if (s(pa) && s(pb)) {
      const both = [s(pa), s(pb)].sort().join('+');
      if (both === 'wrap+wrap') return 'wrap+wrap';
      if (both.includes('wrap')) return 'stripe+wrap';
      return 'stripe+stripe';
    }
    return null;
  }

  runCombo(combo, a, b, clear, activations) {
    const pB = this.at(b.x, b.y).piece; // piece the player moved (pa) now at b
    const pA = this.at(a.x, a.y).piece;
    const bombAt = pB?.special === SPECIAL.BOMB ? { p: pB, x: b.x, y: b.y, o: pA, ox: a.x, oy: a.y }
                 : { p: pA, x: a.x, y: a.y, o: pB, ox: b.x, oy: b.y };
    switch (combo) {
      case 'bomb+bomb': {
        activations.push({ type: 'boardWipe', x: b.x, y: b.y });
        for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
          if (this.at(x, y).piece) clear.add(`${x},${y}`);
        }
        break;
      }
      case 'bomb+stripe': {
        const color = bombAt.o.color;
        clear.add(`${bombAt.x},${bombAt.y}`);
        activations.push({ type: 'convertStripes', color });
        for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
          const p = this.at(x, y).piece;
          if (p && !p.special && !p.pushka && p.color === color) {
            p.special = this.rng() < 0.5 ? SPECIAL.STRIPE_H : SPECIAL.STRIPE_V;
            clear.add(`${x},${y}`);
          }
        }
        clear.add(`${bombAt.ox},${bombAt.oy}`);
        break;
      }
      case 'bomb+wrap': {
        const color = bombAt.o.color;
        clear.add(`${bombAt.x},${bombAt.y}`);
        clear.add(`${bombAt.ox},${bombAt.oy}`);
        activations.push({ type: 'colorBlast', color, x: bombAt.x, y: bombAt.y });
        for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
          const p = this.at(x, y).piece;
          if (p && !p.pushka && p.color === color) {
            clear.add(`${x},${y}`);
            for (const [dx, dy] of DIRS) if (this.at(x + dx, y + dy)?.piece) clear.add(`${x + dx},${y + dy}`);
          }
        }
        break;
      }
      case 'bomb+color': {
        const color = bombAt.o.color;
        clear.add(`${bombAt.x},${bombAt.y}`);
        activations.push({ type: 'colorClear', color, x: bombAt.x, y: bombAt.y });
        for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
          const p = this.at(x, y).piece;
          if (p && !p.pushka && p.color === color) clear.add(`${x},${y}`);
        }
        break;
      }
      case 'stripe+stripe': {
        activations.push({ type: 'cross', x: b.x, y: b.y });
        clear.add(`${a.x},${a.y}`);
        for (let x = 0; x < this.cols; x++) if (this.at(x, b.y).piece) clear.add(`${x},${b.y}`);
        for (let y = 0; y < this.rows; y++) if (this.at(b.x, y).piece) clear.add(`${b.x},${y}`);
        break;
      }
      case 'stripe+wrap': {
        activations.push({ type: 'megaCross', x: b.x, y: b.y });
        for (let yy = b.y - 1; yy <= b.y + 1; yy++) for (let x = 0; x < this.cols; x++) {
          if (this.at(x, yy)?.piece) clear.add(`${x},${yy}`);
        }
        for (let xx = b.x - 1; xx <= b.x + 1; xx++) for (let y = 0; y < this.rows; y++) {
          if (this.at(xx, y)?.piece) clear.add(`${xx},${y}`);
        }
        clear.add(`${a.x},${a.y}`);
        break;
      }
      case 'wrap+wrap': {
        activations.push({ type: 'doubleWrap', x: b.x, y: b.y });
        for (let yy = b.y - 2; yy <= b.y + 2; yy++) for (let xx = b.x - 2; xx <= b.x + 2; xx++) {
          if (this.at(xx, yy)?.piece) clear.add(`${xx},${yy}`);
        }
        clear.add(`${a.x},${a.y}`);
        break;
      }
    }
  }

  /* Resolve all matches, cascades, gravity. `origin.swapped` biases where
     special candies are born. */
  resolveMatches(origin = {}, cascade = 1) {
    const runs = this.findRuns();
    if (!runs.length) return [];
    const clear = new Set();
    const activations = [];
    const specialsCreated = this.planSpecials(runs, origin.swapped || []);
    for (const r of runs) {
      for (let i = 0; i < r.len; i++) {
        const x = r.dir === 'h' ? r.x + i : r.x;
        const y = r.dir === 'h' ? r.y : r.y + i;
        clear.add(`${x},${y}`);
      }
    }
    for (const s of specialsCreated) clear.delete(`${s.x},${s.y}`);
    return this.resolveFrom(clear, activations, specialsCreated, cascade);
  }

  planSpecials(runs, swapped) {
    const out = [];
    const used = new Set();
    // intersections -> wrapped
    const hRuns = runs.filter(r => r.dir === 'h'), vRuns = runs.filter(r => r.dir === 'v');
    for (const h of hRuns) {
      for (const v of vRuns) {
        if (h.color !== v.color) continue;
        if (v.x >= h.x && v.x < h.x + h.len && h.y >= v.y && h.y < v.y + v.len) {
          const key = `${v.x},${h.y}`;
          if (!used.has(key)) { used.add(key); out.push({ x: v.x, y: h.y, special: SPECIAL.WRAP, color: h.color }); }
          h.consumed = v.consumed = true;
        }
      }
    }
    for (const r of runs) {
      if (r.consumed || r.len < 4) continue;
      // prefer birthing at the swapped cell if it's inside this run
      let bx = r.dir === 'h' ? r.x + Math.floor(r.len / 2) : r.x;
      let by = r.dir === 'h' ? r.y : r.y + Math.floor(r.len / 2);
      for (const s of swapped) {
        const inRun = r.dir === 'h'
          ? (s.y === r.y && s.x >= r.x && s.x < r.x + r.len)
          : (s.x === r.x && s.y >= r.y && s.y < r.y + r.len);
        if (inRun) { bx = s.x; by = s.y; break; }
      }
      const key = `${bx},${by}`;
      if (used.has(key)) continue;
      used.add(key);
      if (r.len >= 5) out.push({ x: bx, y: by, special: SPECIAL.BOMB, color: r.color });
      else out.push({ x: bx, y: by, special: r.dir === 'h' ? SPECIAL.STRIPE_V : SPECIAL.STRIPE_H, color: r.color });
    }
    return out;
  }

  /* Expand chained specials inside `clear`, apply damage, then gravity+spawn,
     then cascade. Returns animation phases. */
  resolveFrom(clear, activations, specialsCreated, cascade) {
    const phases = [];
    // chain-activate specials caught in the blast
    let changed = true;
    while (changed) {
      changed = false;
      for (const key of [...clear]) {
        const [x, y] = key.split(',').map(Number);
        const p = this.at(x, y)?.piece;
        if (!p || !p.special || p.chained) continue;
        p.chained = true;
        if (p.special === SPECIAL.STRIPE_H) {
          activations.push({ type: 'rowClear', x, y });
          for (let xx = 0; xx < this.cols; xx++) if (this.at(xx, y).piece) { if (!clear.has(`${xx},${y}`)) { clear.add(`${xx},${y}`); changed = true; } }
        } else if (p.special === SPECIAL.STRIPE_V) {
          activations.push({ type: 'colClear', x, y });
          for (let yy = 0; yy < this.rows; yy++) if (this.at(x, yy).piece) { if (!clear.has(`${x},${yy}`)) { clear.add(`${x},${yy}`); changed = true; } }
        } else if (p.special === SPECIAL.WRAP) {
          activations.push({ type: 'wrapBlast', x, y });
          for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
            if (this.at(xx, yy)?.piece && !clear.has(`${xx},${yy}`)) { clear.add(`${xx},${yy}`); changed = true; }
          }
          this.pendingWrap.push({ color: p.color });
        } else if (p.special === SPECIAL.BOMB) {
          // bomb popped by a blast: clears most common color
          const counts = {};
          for (let yy = 0; yy < this.rows; yy++) for (let xx = 0; xx < this.cols; xx++) {
            const q = this.at(xx, yy).piece;
            if (q && !q.special && !q.pushka) counts[q.color] = (counts[q.color] || 0) + 1;
          }
          const best = Object.entries(counts).sort((a, b2) => b2[1] - a[1])[0];
          if (best) {
            const color = +best[0];
            activations.push({ type: 'colorClear', color, x, y });
            for (let yy = 0; yy < this.rows; yy++) for (let xx = 0; xx < this.cols; xx++) {
              const q = this.at(xx, yy).piece;
              if (q && !q.pushka && q.color === color && !clear.has(`${xx},${yy}`)) { clear.add(`${xx},${yy}`); changed = true; }
            }
          }
        }
      }
    }

    // apply clears: pieces, goo, junk-adjacency, scoring, collection
    const cleared = [], gooCleared = [], junkHit = [];
    const junkDamaged = new Set();
    for (const key of clear) {
      const [x, y] = key.split(',').map(Number);
      const cell = this.at(x, y);
      if (!cell || !cell.piece) continue;
      const p = cell.piece;
      if (p.pushka) continue; // pushkas are immune to blasts — they ride through

      cleared.push({ x, y, color: p.color, special: p.special });
      this.collected[p.color] = (this.collected[p.color] || 0) + 1;
      this.score += 20 * cascade;
      cell.piece = null;
      if (cell.goo > 0) { cell.goo--; gooCleared.push({ x, y, left: cell.goo }); this.score += 40 * cascade; }
      for (const [dx, dy] of DIRS) {
        const n = this.at(x + dx, y + dy);
        const nk = `${x + dx},${y + dy}`;
        if (n && n.junk > 0 && !junkDamaged.has(nk)) {
          junkDamaged.add(nk);
          n.junk--;
          junkHit.push({ x: x + dx, y: y + dy, left: n.junk });
          this.score += 60 * cascade;
        }
      }
    }
    for (const s of specialsCreated) {
      const cell = this.at(s.x, s.y);
      if (cell.piece) { cell.piece.special = s.special; cell.piece.color = s.color; }
      this.score += 60;
      // creating a special still counts the underlying candies & clears goo there
      if (cell.goo > 0) { cell.goo--; gooCleared.push({ x: s.x, y: s.y, left: cell.goo }); this.score += 40 * cascade; }
    }

    if (cleared.length || specialsCreated.length) {
      phases.push({ type: 'clear', cascade, cleared, gooCleared, junkHit, specialsCreated, activations, score: this.score });
    }

    // gravity + spawn
    const { falls, spawns, pushkaOut, events } = this.settle();
    this.defuseCascades(cascade);
    if (events.length) {
      phases.push({ type: 'fall', falls, spawns, pushkaOut, events, score: this.score });
    }

    // second blast for wrapped candies
    if (this.pendingWrap.length) this.pendingWrap = []; // (single blast keeps pacing snappy; double blast was tested and felt slow)

    // cascade
    const next = this.findRuns();
    if (next.length) phases.push(...this.resolveMatches({ swapped: [] }, cascade + 1));
    else if (!this.hasMoves()) {
      this.shuffle();
      phases.push({ type: 'shuffle' });
    }
    return phases;
  }

  /* Gravity with diagonal slip (Candy-Crush-style), then top spawn.
     `events` preserves exact interleaving order so the renderer can replay
     piece identity correctly (a spawn can reuse a cell a fall vacated). */
  settle() {
    const falls = [], spawns = [], pushkaOut = [], events = [];
    // only this settle's spawns count as "fresh" for cascade defusing
    for (const row of this.cells) for (const c of row) if (c.piece) delete c.piece.fresh;
    const wantPushka = this.level.pushkas &&
      this.pushkasSpawned < this.level.pushkas.total;

    let moved = true;
    while (moved) {
      moved = false;
      // bottom-up straight falls
      for (let y = this.rows - 1; y >= 0; y--) {
        for (let x = 0; x < this.cols; x++) {
          const cell = this.at(x, y);
          if (cell.hole || cell.junk > 0 || cell.piece) continue;
          const above = this.at(x, y - 1);
          if (above && !above.hole && above.junk === 0 && above.piece) {
            cell.piece = above.piece; above.piece = null;
            falls.push({ fromX: x, fromY: y - 1, toX: x, toY: y });
            events.push({ t: 'fall', fromX: x, fromY: y - 1, toX: x, toY: y });
            moved = true;
          }
        }
      }
      if (moved) continue;
      // diagonal slip for cells starved by holes/junk
      for (let y = this.rows - 1; y >= 0 && !moved; y--) {
        for (let x = 0; x < this.cols && !moved; x++) {
          const cell = this.at(x, y);
          if (cell.hole || cell.junk > 0 || cell.piece) continue;
          const blockedAbove = y === 0 || this.at(x, y - 1)?.hole || (this.at(x, y - 1)?.junk > 0);
          if (!blockedAbove) continue;
          for (const dx of [-1, 1]) {
            const diag = this.at(x + dx, y - 1);
            if (diag && !diag.hole && diag.junk === 0 && diag.piece) {
              cell.piece = diag.piece; diag.piece = null;
              falls.push({ fromX: x + dx, fromY: y - 1, toX: x, toY: y });
              events.push({ t: 'fall', fromX: x + dx, fromY: y - 1, toX: x, toY: y });
              moved = true; break;
            }
          }
        }
      }
      if (moved) continue;
      // spawn at exposed top cells, plus "vents": segment tops under a hole
      // that no diagonal slip could ever feed (e.g. under a donut's hole)
      for (let x = 0; x < this.cols; x++) {
        let topY = 0;
        while (topY < this.rows && (this.at(x, topY).hole || this.at(x, topY).junk > 0)) topY++;
        if (topY >= this.rows) continue;
        let spawnY = -1;
        for (let y = topY; y < this.rows; y++) {
          const c = this.at(x, y);
          if (c.hole || c.junk > 0 || c.piece) continue;
          if (y === topY) { spawnY = y; break; }
          if (!this.at(x, y - 1)?.hole) continue;
          const fedL = this.at(x - 1, y - 1) && !this.at(x - 1, y - 1).hole;
          const fedR = this.at(x + 1, y - 1) && !this.at(x + 1, y - 1).hole;
          if (!fedL && !fedR) { spawnY = y; break; }
        }
        if (spawnY < 0) continue;
        const isColumnTop = spawnY === topY;
        const cell = this.at(x, spawnY);
        let piece;
        if (isColumnTop && wantPushka &&
            this.pushkasSpawned - this.pushkasDone < (this.level.pushkas.concurrent ?? 2) &&
            this.pushkasSpawned < this.level.pushkas.total && this.rng() < 0.5) {
          piece = { color: -1, special: null, pushka: true };
          this.pushkasSpawned++;
        } else {
          piece = { color: this.randColor(), special: null, fresh: true };
        }
        cell.piece = piece;
        // live references (not copies): defuseCascades may recolor a fresh
        // spawn before the renderer builds its visual from this event
        spawns.push({ x, y: spawnY, piece });
        events.push({ t: 'spawn', x, y: spawnY, piece });
        moved = true;
      }
      // pushka exit at bottom row of its column
      for (let x = 0; x < this.cols; x++) {
        let botY = this.rows - 1;
        while (botY >= 0 && (this.at(x, botY).hole || this.at(x, botY).junk > 0)) botY--;
        if (botY < 0) continue;
        const cell = this.at(x, botY);
        if (cell.piece?.pushka) {
          cell.piece = null;
          this.pushkasDone++;
          this.score += 500;
          pushkaOut.push({ x, y: botY });
          events.push({ t: 'exit', x, y: botY });
          moved = true;
        }
      }
    }
    return { falls, spawns, pushkaOut, events };
  }

  /* Cascade damper: chains come from random refills matching by luck.
     After each settle, runs that exist only because of freshly spawned
     candies get (probabilistically, harder with depth) one fresh candy
     recolored to a safe color before the player ever sees it. Runs formed
     purely by surviving candies sliding together are never touched, and
     neither is anything the player matched deliberately. */
  defuseCascades(cascade) {
    const runs = this.findRuns();
    if (!runs.length) return;
    // gentle on the first echoes, firm past three deep
    const p = cascade === 1 ? 0.25 : cascade === 2 ? 0.45 : cascade === 3 ? 0.7 : 0.9;
    for (const r of runs) {
      const fresh = [];
      for (let i = 0; i < r.len; i++) {
        const x = r.dir === 'h' ? r.x + i : r.x;
        const y = r.dir === 'h' ? r.y : r.y + i;
        if (this.at(x, y).piece?.fresh) fresh.push({ x, y });
      }
      if (!fresh.length || this.rng() >= p) continue;
      const pick = fresh[Math.floor(this.rng() * fresh.length)];
      const safe = this.safeColorAt(pick.x, pick.y);
      if (safe != null) this.at(pick.x, pick.y).piece.color = safe;
    }
  }

  /* A color that forms no run of 3 through (x,y), or null if none exists. */
  safeColorAt(x, y) {
    const order = [...Array(this.colorCount).keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const sameRun = (c, dx, dy) => {
      let n = 0;
      let xx = x + dx, yy = y + dy;
      while (this.playable(xx, yy) && this.at(xx, yy).piece &&
             !this.at(xx, yy).piece.pushka && this.at(xx, yy).piece.color === c) {
        n++; xx += dx; yy += dy;
      }
      return n;
    };
    for (const c of order) {
      const h = 1 + sameRun(c, -1, 0) + sameRun(c, 1, 0);
      const v = 1 + sameRun(c, 0, -1) + sameRun(c, 0, 1);
      if (h < 3 && v < 3) return c;
    }
    return null;
  }

  /* Gratitude burst: the player taps the full TYH meter. Joyful, generous:
     clears up to 6 goo layers and pops up to 5 random candies. */
  tyhBurst() {
    const gooCells = [], pieceCells = [];
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      const c = this.at(x, y);
      if (c.goo > 0) gooCells.push({ x, y });
      if (c.piece && !c.piece.pushka && !c.piece.special) pieceCells.push({ x, y });
    }
    const pick = (arr, n) => {
      const out = [];
      while (arr.length && out.length < n) out.push(arr.splice(Math.floor(this.rng() * arr.length), 1)[0]);
      return out;
    };
    const clear = new Set();
    for (const { x, y } of pick(pieceCells, 5)) clear.add(`${x},${y}`);
    const bonusGoo = pick(gooCells, 6);
    for (const { x, y } of bonusGoo) {
      const c = this.at(x, y);
      if (c.goo > 0) c.goo--;
    }
    const phases = this.resolveFrom(clear, [{ type: 'tyhBurst' }], [], 1);
    if (bonusGoo.length) {
      const first = phases.find(p => p.type === 'clear');
      const entries = bonusGoo.map(({ x, y }) => ({ x, y, left: this.at(x, y).goo }));
      if (first) first.gooCleared.push(...entries);
      else phases.unshift({ type: 'clear', cascade: 1, cleared: [], gooCleared: entries, junkHit: [], specialsCreated: [], activations: [{ type: 'tyhBurst' }], score: this.score });
    }
    return phases;
  }

  /* -------- objective queries -------- */
  gooLeft() {
    let n = 0;
    for (const row of this.cells) for (const c of row) n += c.goo;
    return n;
  }
  junkLeft() {
    let n = 0;
    for (const row of this.cells) for (const c of row) n += c.junk;
    return n;
  }
  objectiveMet() {
    const L = this.level;
    switch (L.goal.type) {
      case 'score': return this.score >= L.goal.score;
      case 'goo': return this.gooLeft() === 0;
      case 'pushka': return this.pushkasDone >= L.pushkas.total;
      case 'machine':
        return Object.entries(L.goal.collect).every(([color, n]) => (this.collected[color] || 0) >= n);
      default: return false;
    }
  }
  goalProgress() {
    const L = this.level;
    switch (L.goal.type) {
      case 'score': return { done: Math.min(this.score, L.goal.score), total: L.goal.score };
      case 'goo': {
        const total = (L.goo || []).reduce((s, g) => s + (g[2] ?? 1), 0);
        return { done: total - this.gooLeft(), total };
      }
      case 'pushka': return { done: this.pushkasDone, total: L.pushkas.total };
      case 'machine': {
        const total = Object.values(L.goal.collect).reduce((a, b) => a + b, 0);
        const done = Object.entries(L.goal.collect).reduce((s, [c, n]) => s + Math.min(this.collected[c] || 0, n), 0);
        return { done, total };
      }
      default: return { done: 0, total: 1 };
    }
  }
}
