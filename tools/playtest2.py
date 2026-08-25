#!/usr/bin/env python3
"""Scenario shots: blockers, machine panel, specials, win + lose modals."""

from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8141/'
errors = []

def swap_loop(pg, max_swaps=40, until_over=True):
    """Drive real drags from engine-chosen moves until the scene ends."""
    for _ in range(max_swaps):
        state = pg.evaluate('''(() => {
          const s = window.SC?.scene; if (!s) return {gone: true};
          if (s.over) return {over: true};
          if (s.busy) return {busy: true};
          const mv = s.board.findAllMoves();
          if (!mv.length) return {busy: true};
          const pick = mv[Math.floor(Math.random() * mv.length)];
          const r = s.canvas.getBoundingClientRect();
          const sc = r.width / s.canvas.width;
          const a = s.cellXY(pick[0].x, pick[0].y), b2 = s.cellXY(pick[1].x, pick[1].y);
          return { ax: r.left + a.px * sc, ay: r.top + a.py * sc,
                   bx: r.left + b2.px * sc, by: r.top + b2.py * sc };
        })()''')
        if state.get('gone') or state.get('over'):
            return state
        if state.get('busy'):
            pg.wait_for_timeout(400)
            continue
        pg.mouse.move(state['ax'], state['ay'])
        pg.mouse.down()
        pg.mouse.move(state['bx'], state['by'], steps=4)
        pg.mouse.up()
        pg.wait_for_timeout(1100)
    return {}

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # --- goo level ---
    pg.goto(BASE + '?level=3'); pg.wait_for_timeout(2000)
    pg.screenshot(path='refs/shots/10-goo.png')

    # --- machine level ---
    pg.goto(BASE + '?level=4'); pg.wait_for_timeout(2000)
    pg.screenshot(path='refs/shots/11-machine.png')

    # --- junk level ---
    pg.goto(BASE + '?level=8'); pg.wait_for_timeout(2000)
    pg.screenshot(path='refs/shots/12-junk.png')

    # --- holes level ---
    pg.goto(BASE + '?level=9'); pg.wait_for_timeout(2000)
    pg.screenshot(path='refs/shots/13-holes.png')

    # --- pushka level: force a pushka onto the board for the shot ---
    pg.goto(BASE + '?level=5'); pg.wait_for_timeout(2000)
    pg.evaluate('''(() => {
      const s = window.SC.scene;
      s.board.at(3, 2).piece = { color: -1, special: null, pushka: true };
      s.board.pushkasSpawned++;
      s.syncVisuals();
    })()''')
    pg.wait_for_timeout(300)
    pg.screenshot(path='refs/shots/14-pushka.png')

    # --- specials showcase: inject one of each ---
    pg.goto(BASE + '?level=2'); pg.wait_for_timeout(2000)
    pg.evaluate('''(() => {
      const s = window.SC.scene, B = s.board;
      B.at(1, 3).piece = { color: 2, special: 'stripeH' };
      B.at(3, 3).piece = { color: 1, special: 'stripeV' };
      B.at(5, 3).piece = { color: 4, special: 'wrap' };
      B.at(7, 3).piece = { color: 0, special: 'bomb' };
      s.syncVisuals();
    })()''')
    pg.wait_for_timeout(700)
    pg.screenshot(path='refs/shots/15-specials.png')

    # --- win flow on level 1 (real drags until Sweet Finish + win modal) ---
    pg.goto(BASE + '?level=1'); pg.wait_for_timeout(2000)
    swap_loop(pg, 30)
    pg.wait_for_timeout(2600)
    pg.screenshot(path='refs/shots/16-win.png')

    # --- lose flow: 2 moves left, impossible score target ---
    pg.goto(BASE + '?level=2'); pg.wait_for_timeout(2000)
    pg.evaluate('(() => { const s = window.SC.scene; s.movesLeft = 2; s.pushHud(); })()')
    swap_loop(pg, 6)
    pg.wait_for_timeout(1500)
    pg.screenshot(path='refs/shots/17-lose.png')

    print('console errors:', errors if errors else 'none')
    b.close()
