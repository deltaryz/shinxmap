#!/usr/bin/env python3
"""ball_icons.py FOLDER: site/shared/balls.png, the balls of the option "Show per-ball catch rates", 20 x 18 each, side by side in the order of ICONS (as SHEET in balls.js).
FOLDER holds em_*.png with em_*.pal, the bag icons of https://github.com/pret/pokeemerald (graphics/items; only the indices of the PNG count, 0 is see-through), and hgss_*.png, those of HeartGold and SoulSilver from https://github.com/PokeAPI/sprites.
A ball is 18 x 18 with a clear column at each side, so nothing of its neighbour shows; the knobs of the Heavy Ball reach into these two."""
import pathlib, sys
from PIL import Image
ICONS = ('em_poke', 'em_great', 'em_ultra', 'em_safari', 'hgss_fast', 'hgss_heavy', 'hgss_lure')
level = lambda v: round(255 * max(0, (v / 255 - .12) / .88) ** 1.3)      # more contrast than in the games (delta)
src = pathlib.Path(sys.argv[1]); sheet = Image.new('RGBA', (20 * len(ICONS), 18))
for n, name in enumerate(ICONS):
    icon = Image.open(src / f'{name}.png')
    if name.startswith('em_'):
        assert icon.mode == 'P', name; pal = [tuple(map(int, l.split())) for l in (src / f'{name}.pal').read_text().splitlines()[3:] if l.strip()]
        at = {(x, y): pal[v] for y in range(icon.height) for x in range(icon.width) if (v := icon.getpixel((x, y)))}
    else: rgba = icon.convert('RGBA'); at = {(x, y): p[:3] for y in range(icon.height) for x in range(icon.width) if (p := rgba.getpixel((x, y)))[3]}
    x0, y0 = icon.width // 2 - 10, min(y for _, y in at); assert all(0 <= x - x0 < 20 and 0 <= y - y0 < 18 for x, y in at), name
    if 'heavy' not in name: assert all(1 <= x - x0 < 19 for x, _ in at), name
    for (x, y), p in at.items(): sheet.putpixel((n * 20 + x - x0, y - y0), (*map(level, p), 255))
sheet.save(pathlib.Path(__file__).parent / 'site/shared/balls.png', optimize=True)
