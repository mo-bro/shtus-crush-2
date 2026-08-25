/* Headless simulation of every level: random valid swaps + periodic TYH
   bursts, asserting board invariants after every resolution. */

import { Board } from '../js/board.js';
import { LEVELS } from '../js/levels.js';

let failures = 0;

function assert(cond, msg, ctx) {
  if (!cond) {
    failures++;
    console.error(`  ✗ ${msg}`, ctx || '');
  }
}

function checkInvariants(b, label) {
  // every playable cell holds a piece
  for (let y = 0; y < b.rows; y++) {
    for (let x = 0; x < b.cols; x++) {
      const c = b.at(x, y);
      if (!c.hole && c.junk === 0) assert(!!c.piece, `${label}: empty playable cell (${x},${y})`);
      if (c.hole) assert(!c.piece, `${label}: piece inside hole (${x},${y})`);
      if (c.junk > 0) assert(!c.piece, `${label}: piece inside junk (${x},${y})`);
    }
  }
  // board fully resolved: no leftover matches
  assert(b.findRuns().length === 0, `${label}: unresolved runs remain after resolution`);
}

function simLevel(level, seed, maxMoves = 120) {
  const b = new Board(level, seed);
  const rng = (() => { let s = seed * 7 + 3; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })();
  checkInvariants(b, `L${level.id} init(seed ${seed})`);
  let swaps = 0, cleared = 0, bursts = 0;
  for (let i = 0; i < maxMoves; i++) {
    const moves = b.findAllMoves();
    assert(moves.length, `L${level.id}: no move available and no shuffle rescued it`, { i });
    if (!moves.length) break;
    // crude player model: prefer moves involving or below a pushka, else lower-board moves
    let pool = moves.filter(([a, c]) => b.at(a.x, a.y).piece?.pushka || b.at(c.x, c.y).piece?.pushka);
    if (!pool.length && level.pushkas) {
      const cols = new Set();
      for (let y = 0; y < b.rows; y++) for (let x = 0; x < b.cols; x++) if (b.at(x, y).piece?.pushka) cols.add(x);
      pool = moves.filter(([a, c]) => cols.has(a.x) || cols.has(c.x));
    }
    if (!pool.length) pool = moves;
    const mv = pool[Math.floor(rng() * pool.length)];
    const res = b.applySwap(mv[0], mv[1]);
    assert(res.valid, `L${level.id}: selected move was invalid`, mv);
    swaps++;
    for (const ph of res.phases) if (ph.type === 'clear') cleared += ph.cleared.length;
    checkInvariants(b, `L${level.id} after swap ${i}`);
    if (i % 25 === 24) { b.tyhBurst(); bursts++; checkInvariants(b, `L${level.id} after tyhBurst`); }
    if (b.objectiveMet()) break;
  }
  return { swaps, cleared, bursts, score: b.score, met: b.objectiveMet(), progress: b.goalProgress(), pushkas: b.pushkasDone };
}

console.log('Shtus Crush 2 — headless engine test');
for (const level of LEVELS) {
  const results = [];
  for (const seed of [7, 42, 1234]) {
    results.push(simLevel(level, seed));
  }
  const met = results.filter(r => r.met).length;
  const avgScore = Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);
  const avgSwaps = Math.round(results.reduce((s, r) => s + r.swaps, 0) / results.length);
  console.log(`L${String(level.id).padStart(2)} ${level.goal.type.padEnd(7)} | random-play objective met ${met}/3 within 120 swaps | avg score ${avgScore} | avg swaps used ${avgSwaps} | stars(th1) ${level.stars[0]}`);
}

if (failures) {
  console.error(`\n${failures} invariant failure(s)`);
  process.exit(1);
}
console.log('\nAll invariants held across every level and seed. ✓');
