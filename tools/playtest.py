#!/usr/bin/env python3
"""Visual playtest driver: clicks through title -> map -> level, performs a
swap on the canvas, screenshots every state into refs/shots/.
Usage: /tmp/imgenv/bin/python tools/playtest.py [level]"""

import sys
from playwright.sync_api import sync_playwright

LEVEL = sys.argv[1] if len(sys.argv) > 1 else None
BASE = 'http://localhost:8141/'

errors = []

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True)
    pg = b.new_page(viewport={'width': 1280, 'height': 800})
    pg.on('console', lambda m: errors.append(m.text) if m.type in ('error',) else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))

    if LEVEL:
        pg.goto(BASE + f'?level={LEVEL}')
        pg.wait_for_timeout(2200)
        pg.screenshot(path=f'refs/shots/lvl{LEVEL}-board.png')
    else:
        pg.goto(BASE)
        pg.wait_for_timeout(2200)
        pg.screenshot(path='refs/shots/01-title.png')
        pg.click('#btn-play')
        pg.wait_for_timeout(900)
        pg.screenshot(path='refs/shots/02-map.png')
        # open first unlocked level
        pg.click('.map-node.current, .map-node:not(.locked)')
        pg.wait_for_timeout(700)
        pg.screenshot(path='refs/shots/03-intro.png')
        pg.click('#modal-buttons .big-btn')
        pg.wait_for_timeout(900)
        pg.screenshot(path='refs/shots/04-board.png')
        # perform the first available move via engine hint drag
        move = pg.evaluate('''(() => {
          const s = window.SC?.scene; if (!s) return null;
          const mv = s.board.findFirstMove(); if (!mv) return null;
          const r = s.canvas.getBoundingClientRect();
          const sc = r.width / s.canvas.width;
          const a = s.cellXY(mv[0].x, mv[0].y), b2 = s.cellXY(mv[1].x, mv[1].y);
          return { ax: r.left + a.px * sc, ay: r.top + a.py * sc,
                   bx: r.left + b2.px * sc, by: r.top + b2.py * sc };
        })()''')
        if move:
            pg.mouse.move(move['ax'], move['ay'])
            pg.mouse.down()
            pg.mouse.move(move['bx'], move['by'], steps=6)
            pg.mouse.up()
            pg.wait_for_timeout(500)
            pg.screenshot(path='refs/shots/05-after-swap.png')
            pg.wait_for_timeout(1600)
            pg.screenshot(path='refs/shots/06-settled.png')
        else:
            errors.append('playtest: no scene or no move found')

    print('console errors:', errors if errors else 'none')
    b.close()
