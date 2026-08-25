#!/usr/bin/env python3
"""Build optimized runtime WebP derivatives from generation masters.
Usage: /tmp/imgenv/bin/python tools/build-assets.py
Masters live in refs/gen (opaque) and refs/gen/cut (transparent cutouts);
runtime files go to assets/. Trims cutouts to their alpha bbox with padding
so sprites fill their board cells consistently."""

from PIL import Image
import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN = os.path.join(ROOT, 'refs', 'gen')
CUT = os.path.join(GEN, 'cut')
OUT = os.path.join(ROOT, 'assets')
os.makedirs(OUT, exist_ok=True)

def trim_alpha(im, pad_frac=0.04, square=True):
    a = im.getchannel('A')
    bbox = a.getbbox()
    if not bbox:
        raise ValueError('empty alpha')
    im = im.crop(bbox)
    w, h = im.size
    pad = int(max(w, h) * pad_frac)
    if square:
        side = max(w, h) + pad * 2
        canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        canvas.paste(im, ((side - w) // 2, (side - h) // 2), im)
        return canvas
    canvas = Image.new('RGBA', (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad), im)
    return canvas

def sprite(src, dst, size, square=True, pad=0.04):
    im = Image.open(src).convert('RGBA')
    im = trim_alpha(im, pad, square)
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=90, method=6)
    print(f'{os.path.basename(dst):24} {im.size[0]}x{im.size[1]} {os.path.getsize(dst)//1024}KB')

def background(src, dst, max_w, quality=82):
    im = Image.open(src).convert('RGB')
    if im.width > max_w:
        im = im.resize((max_w, int(im.height * max_w / im.width)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=quality, method=6)
    print(f'{os.path.basename(dst):24} {im.size[0]}x{im.size[1]} {os.path.getsize(dst)//1024}KB')

# candies — uniform square trim so they read the same size on the board
for name, out in [('crown', 'candy-crown'), ('thankee', 'candy-thankee'), ('mint', 'candy-mint'),
                  ('apple', 'candy-apple'), ('grape', 'candy-grape'), ('honey', 'candy-honey'),
                  ('bomb', 'candy-bomb')]:
    sprite(os.path.join(CUT, f'{name}.png'), os.path.join(OUT, f'{out}.webp'), 256)

sprite(os.path.join(CUT, 'pushka.png'), os.path.join(OUT, 'pushka.webp'), 256)
sprite(os.path.join(CUT, 'junk.png'), os.path.join(OUT, 'junk.webp'), 256)
for name in ('machine', 'machine-happy'):
    sprite(os.path.join(CUT, f'{name}.png'), os.path.join(OUT, f'{name}.webp'), 512, square=False)
sprite(os.path.join(CUT, 'logo.png'), os.path.join(OUT, 'logo.webp'), 1024, square=False, pad=0.02)

for opt in (('goo.png', 'goo.webp', 256), ('workers.png', 'workers.webp', 800)):
    src = os.path.join(CUT, opt[0])
    if os.path.exists(src):
        sprite(src, os.path.join(OUT, opt[1]), opt[2], square=(opt[0] == 'goo.png'))
    else:
        print(f'skip {opt[0]} (not downloaded yet)')

background(os.path.join(GEN, '10-bg.png'), os.path.join(OUT, 'bg-factory.webp'), 1920)
background(os.path.join(GEN, '11-map.png'), os.path.join(OUT, 'bg-map.webp'), 1080)
background(os.path.join(GEN, '25-title.png'), os.path.join(OUT, 'bg-title.webp'), 1920)
print('done')
