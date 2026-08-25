/* Shtus Crush 2 — all level data. Pure data + tiny helpers, no game logic.
   Coordinates are [x, y] with (0,0) top-left. goo entries: [x, y, layers].
   junk entries: [x, y, hp]. */

function rect(x0, y0, x1, y1, layers = 1) {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y, layers]);
  return out;
}

/* String-art board shapes: '#' cell, '.' hole, 'g'/'G' goo 1/2 layers,
   'j'/'J' junk 1/2 hp. Returns {cols, rows, holes, goo, junk}. */
function shape(rows) {
  const holes = [], goo = [], junk = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') holes.push([x, y]);
    else if (ch === 'g') goo.push([x, y, 1]);
    else if (ch === 'G') goo.push([x, y, 2]);
    else if (ch === 'j') junk.push([x, y, 1]);
    else if (ch === 'J') junk.push([x, y, 2]);
  }));
  return { cols: rows[0].length, rows: rows.length, holes, goo, junk };
}

export const MACHINES = [
  { name: 'Kvetchy', quote: "YOU'LL NEVER WIN", flip: 'HASHEM LOVES YOU!' },
  { name: 'Grumbles', quote: 'YOU MAKE NO DIFFERENCE', flip: 'YOU LIGHT UP THE WORLD!' },
  { name: 'Static', quote: 'NOTHING YOU DO MATTERS', flip: 'EVERY MITZVAH COUNTS!' },
  { name: 'Fizzle', quote: 'WHY EVEN TRY?', flip: 'EVERY TRY COUNTS!' },
  { name: 'Klutz', quote: "IT'S ALL TOO HARD", flip: "YOU'VE GOT THIS!" },
];

export const LEVELS = [
  { // 1 — learn to swap
    id: 1, name: 'Factory Floor', cols: 7, rows: 7, colors: 4, moves: 23,
    goal: { type: 'score', score: 2800 }, stars: [2800, 4300, 6300],
    intro: 'Swap two sweets to match 3 or more. Sweetness clears shtus!',
  },
  { // 2 — bigger board, 5 colors, first specials
    id: 2, name: 'Gumball Gallery', cols: 8, rows: 8, colors: 5, moves: 25,
    goal: { type: 'score', score: 5300 }, stars: [5300, 8100, 11300],
    intro: 'Match 4 in a row to make a striped rocket sweet!',
  },
  { // 3 — shtus goo intro
    id: 3, name: 'Spilled Shtus', cols: 8, rows: 8, colors: 5, moves: 26,
    goal: { type: 'goo' }, goo: rect(2, 5, 5, 7, 1),
    stars: [3500, 6000, 9200],
    intro: 'The machines spilled shtus goo! Match sweets on top of it to clear it away.',
  },
  { // 4 — machine intro
    id: 4, name: 'Meet Kvetchy', cols: 8, rows: 8, colors: 5, moves: 29,
    goal: { type: 'machine', collect: { 0: 24, 1: 24 } }, machine: MACHINES[0],
    stars: [4300, 7200, 10800],
    intro: 'Kvetchy the SHTUS machine runs on kvetching! Collect crowns and Thankee gummies to power it down.',
  },
  { // 5 — pushka intro
    id: 5, name: 'Tzedakah Time', cols: 8, rows: 8, colors: 5, moves: 32,
    goal: { type: 'pushka' }, pushkas: { total: 2, concurrent: 1 },
    stars: [3500, 5800, 9200],
    intro: 'Pushkas! Clear sweets underneath to bring each tzedakah box down to the chute.',
  },
  { // 6 — thick goo
    id: 6, name: 'Double Goo', cols: 8, rows: 8, colors: 5, moves: 28,
    goal: { type: 'goo' }, goo: [...rect(1, 1, 6, 2, 2), ...rect(2, 4, 5, 5, 1)],
    stars: [4800, 8100, 12100],
    intro: 'Thick shtus needs two matches. Keep at it — it always comes off!',
  },
  { // 7 — machine, three colors
    id: 7, name: 'Grumbles Grumbles', cols: 9, rows: 9, colors: 5, moves: 33,
    goal: { type: 'machine', collect: { 2: 30, 3: 30, 4: 24 } }, machine: MACHINES[1],
    stars: [6000, 9800, 14400],
    intro: 'Grumbles is grumbling nonsense. Mints, apples and grapes shut it right down!',
  },
  { // 8 — junk crates intro
    id: 8, name: 'Junk in the Works', cols: 8, rows: 8, colors: 5, moves: 26,
    goal: { type: 'goo' },
    goo: rect(3, 3, 4, 4, 1),
    junk: [[2, 3, 1], [5, 3, 1], [2, 4, 1], [5, 4, 1]],
    stars: [4100, 6900, 10900],
    intro: 'Junk crates block the way. Pop sweets next to a crate to knock it open!',
  },
  { // 9 — shaped board
    id: 9, name: 'The Chocolate Falls', cols: 9, rows: 9, colors: 5, moves: 30,
    goal: { type: 'score', score: 11300 },
    holes: [[0, 0], [1, 0], [7, 0], [8, 0], [0, 1], [8, 1], [4, 4], [0, 7], [8, 7], [0, 8], [1, 8], [7, 8], [8, 8]],
    stars: [11300, 16300, 22500],
    intro: 'Mind the gaps — sweets slide around them like the chocolate river.',
  },
  { // 10 — goo + junk
    id: 10, name: 'Sticky Situation', cols: 9, rows: 9, colors: 5, moves: 34,
    goal: { type: 'goo' },
    goo: [...rect(0, 6, 8, 8, 1), ...rect(3, 7, 5, 8, 2)],
    junk: [[1, 5, 1], [4, 5, 2], [7, 5, 1]],
    stars: [6000, 9900, 15000],
    intro: 'Goo behind junk! Crack the crates, then sweep the floor sparkling clean.',
  },
  { // 11 — pushka + goo
    id: 11, name: 'Special Delivery', cols: 9, rows: 9, colors: 5, moves: 40,
    goal: { type: 'pushka' }, pushkas: { total: 3, concurrent: 2 },
    goo: rect(2, 6, 6, 7, 1),
    stars: [5300, 8700, 13200],
    intro: 'Three pushkas to deliver — tzedakah gets through no matter how sticky the floor!',
  },
  { // 12 — machine + junk
    id: 12, name: 'Static Noise', cols: 9, rows: 9, colors: 6, moves: 35,
    goal: { type: 'machine', collect: { 0: 26, 4: 26, 5: 26 } }, machine: MACHINES[2],
    junk: [[0, 4, 1], [8, 4, 1], [4, 0, 2], [4, 8, 2]],
    stars: [6700, 11000, 16800],
    intro: 'Static is broadcasting nonsense on every channel. A new honey sweet joins the mix!',
  },
  { // 13 — cross of goo
    id: 13, name: 'Goo Junction', cols: 9, rows: 9, colors: 6, moves: 42,
    goal: { type: 'goo' },
    goo: [...rect(0, 4, 8, 4, 2), ...rect(4, 0, 4, 8, 2)],
    holes: [[0, 0], [8, 0], [0, 8], [8, 8]],
    stars: [7400, 12100, 18400],
    intro: 'A whole junction of thick shtus. Striped sweets cut right through it!',
  },
  { // 14 — big delivery
    id: 14, name: 'Pushka Parade', cols: 9, rows: 9, colors: 6, moves: 48,
    goal: { type: 'pushka' }, pushkas: { total: 4, concurrent: 2 },
    junk: [[2, 6, 1], [6, 6, 1], [4, 3, 2]],
    stars: [6900, 11500, 17300],
    intro: 'A whole parade of pushkas! Keep the columns clear and let tzedakah roll.',
  },
  { // 15 — finale
    id: 15, name: 'The Great Shutdown', cols: 9, rows: 9, colors: 6, moves: 44,
    goal: { type: 'machine', collect: { 0: 36, 1: 36, 2: 30, 3: 30 } }, machine: MACHINES[3],
    goo: rect(3, 3, 5, 5, 2),
    junk: [[0, 0, 2], [8, 0, 2], [0, 8, 2], [8, 8, 2]],
    stars: [9600, 16200, 24000],
    intro: "Fizzle's the biggest kvetcher of all. Fill the factory with sweetness and shut the shtus down for good!",
  },
  { // 16 — diamond board
    id: 16, name: 'Diamond District', colors: 5, moves: 28,
    ...shape([
      '....#....',
      '...###...',
      '..#####..',
      '.#######.',
      '#########',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ]),
    goal: { type: 'score', score: 7500 }, stars: [7500, 11500, 16500],
    intro: 'A sparkling diamond floor! Sweets slide around the edges — watch how they tumble.',
  },
  { // 17 — donut ring
    id: 17, name: 'The Great Donut', colors: 5, moves: 34,
    ...shape([
      '.#######.',
      '#########',
      '##.....##',
      '#g.....g#',
      '#g.....g#',
      '##.....##',
      '#ggggggg#',
      '.#######.',
    ]),
    goal: { type: 'goo' },
    stars: [5200, 8600, 13000],
    intro: 'Shtus dripped all around the giant donut! Sweep the whole ring clean.',
  },
  { // 18 — hourglass
    id: 18, name: 'Taffy Hourglass', colors: 6, moves: 36,
    ...shape([
      '#########',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
      '...###...',
      '..#####..',
      '.#######.',
      '#########',
    ]),
    goal: { type: 'machine', collect: { 1: 26, 3: 26, 5: 22 } }, machine: MACHINES[4],
    stars: [6700, 11000, 16500],
    intro: 'Klutz jammed the taffy hourglass! Everything funnels through the middle — plan around the pinch.',
  },
  { // 19 — plus / chute
    id: 19, name: 'The Big Chute', colors: 5, moves: 42,
    ...shape([
      '...###...',
      '...###...',
      '...###...',
      '#########',
      '#########',
      '#########',
      '...###...',
      '...###...',
      '...###...',
    ]),
    goal: { type: 'pushka' }, pushkas: { total: 3, concurrent: 2 },
    stars: [5500, 9000, 13500],
    intro: 'Pushkas ride the big chute! Guide them down the center — the side shelves are short-drop shortcuts.',
  },
  { // 20 — heart
    id: 20, name: 'Heart of the Factory', colors: 6, moves: 38,
    ...shape([
      '.##...##.',
      '#########',
      '#ggggggg#',
      '#ggggggg#',
      '.#######.',
      '..#####..',
      '...###...',
      '....#....',
    ]),
    goal: { type: 'goo' },
    stars: [6200, 10200, 15400],
    intro: 'The factory has a big sweet heart — but shtus got all over it. Polish it until it shines!',
  },
  { // 21 — staircase
    id: 21, name: 'The Gumdrop Stairs', colors: 6, moves: 34,
    ...shape([
      '####.....',
      '#####....',
      '######...',
      '.######..',
      '..######.',
      '...######',
      '....#####',
      '.....####',
    ]),
    goal: { type: 'score', score: 9500 }, stars: [9500, 14500, 20500],
    intro: 'Up the gumdrop stairs! Sweets cascade down the steps in surprising ways.',
  },
  { // 22 — twin towers
    id: 22, name: 'Kvetchy Returns', colors: 6, moves: 40,
    ...shape([
      '###...###',
      '###...###',
      '###...###',
      '###j.j###',
      '#########',
      '#########',
      '###j.j###',
      '###...###',
      '###...###',
    ]),
    goal: { type: 'machine', collect: { 0: 28, 2: 28, 4: 24 } }, machine: MACHINES[0],
    stars: [7200, 11800, 17800],
    intro: "Kvetchy's back — and hiding between the twin towers! Only the bridge connects them.",
  },
  { // 23 — zigzag river
    id: 23, name: 'Zigzag River', colors: 6, moves: 46,
    ...shape([
      '#####....',
      '#GGGG....',
      '.#####...',
      '..#GGG#..',
      '...#####.',
      '....#GGG#',
      '....#####',
      '...#####.',
      '..#####..',
    ]),
    goal: { type: 'goo' },
    stars: [8000, 13200, 19800],
    intro: 'Thick shtus is flowing down the zigzag river! Scrub every bend — twice.',
  },
  { // 24 — grand finale diamond
    id: 24, name: 'The Machine Convention', colors: 6, moves: 52,
    ...shape([
      '..#####..',
      '.#######.',
      '#########',
      '###GGG###',
      '#j#GGG#j#',
      '###GGG###',
      '#########',
      '.#######.',
      '..#####..',
    ]),
    goal: { type: 'machine', collect: { 0: 32, 1: 32, 4: 28, 5: 28 } }, machine: MACHINES[1],
    stars: [11000, 18000, 26000],
    intro: 'Every machine sent its kvetchiest nonsense to the big convention. Fill the hall with sweetness and send them all to sleep!',
  },
];

/* Piece colors: 0 crown (yellow), 1 thankee (blue), 2 mint (red),
   3 apple (green), 4 grape (purple), 5 honey (orange). */
export const COLOR_NAMES = ['Crown Pop', 'Thankee Gummy', 'Mint Swirl', 'Apple Drop', 'Grape Cluster', 'Honey Drop'];
