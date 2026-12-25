#!/usr/bin/env python3
"""Region pixels vs an independent decode: decomp PNG tilesets, .blk, metatiles, tilepal text and RGB text. No ROM, no builder code. usage: pixels2.py gs|c dir"""
import re, sys
from pathlib import Path
import numpy as np
from PIL import Image
ver, out = sys.argv[1], Path(sys.argv[2]); R = Path(__file__).resolve().parents[2] / 'gsc' / ('pokecrystal' if ver == 'c' else 'pokegold')
rd = lambda f: re.sub(r';.*', '', (R / f).read_text())
rgb = lambda f: [[tuple(int(v) << 3 | int(v) >> 2 for v in t.split(',')) for t in re.findall(r'\d+,\s*\d+,\s*\d+', l)] for l in rd(f).splitlines() if 'RGB' in l]
bg, roofpal = rgb('gfx/tilesets/bg_tiles.pal'), rgb('gfx/tilesets/roofs.pal')
row = re.findall(r'db ([^\n]+)', rd('data/maps/environment_colors.asm').split('.OutdoorColors:')[1])[1]; day = [int(x.strip()[1:], 16) for x in row.split(',')]
group, G, size = {}, 0, {}
for l in rd('constants/map_constants.asm').split('const_def', 1)[1].splitlines():
    h = re.match(r'\s*newgroup', l); k = re.match(r'\s*map_const (\w+),\s*(\d+),\s*(\d+)', l)
    if h: G += 1
    if k: group[k[1]] = G; size[k[1]] = int(k[2]), int(k[3])
name = {b: a for a, b in re.findall(r'map_attributes (\w+), (\w+),', rd('data/maps/attributes.asm'))}
info = {a: (t, e, p) for a, t, e, p in re.findall(r'^\s*map (\w+), TILESET_(\w+), (\w+),.*?(PALETTE_\w+)', rd('data/maps/maps.asm'), re.M)}
blk, pend = {}, []
for l in rd('data/maps/blocks.asm').splitlines():
    h = re.match(r'(\w+)_Blocks:', l); k = re.search(r'INCBIN "([^"]+)"', l)
    if h: pend.append(h[1])
    if k: blk.update({p: k[1] for p in pend}); pend = []
roofs = [int(x) if x == '-1' else ['NEW_BARK', 'VIOLET', 'AZALEA', 'OLIVINE', 'GOLDENROD'].index(x[5:]) for x in re.findall(r'^\s*db (-1|ROOF_\w+)', rd('data/maps/roofs.asm'), re.M)]
tiles = lambda f: (lambda a: [a[y:y + 8, x:x + 8] for y in range(0, a.shape[0], 8) for x in range(0, a.shape[1], 8)])(3 - np.array(Image.open(R / f).convert('L')) // 85)
P = ['GRAY', 'RED', 'GREEN', 'WATER', 'YELLOW', 'BROWN', 'ROOF', 'TEXT']; bad = px = n = 0
for c, a in name.items():
    if a not in info or info[a][1] not in ('TOWN', 'ROUTE') or info[a][2] not in ('PALETTE_AUTO', 'PALETTE_DAY') or not (out / f'{c}.png').exists(): continue
    ts = info[a][0].lower(); t = tiles(f'gfx/tilesets/{ts}.png'); g = group[c]; r = roofs[g]
    if r >= 0 and ts in ('johto', 'johto_modern', 'battle_tower_outside'): t[10:19] = tiles(f"gfx/tilesets/roofs/{['new_bark', 'violet', 'azalea', 'olivine', 'goldenrod'][r]}.png")[:9]
    pm = {0: [], 1: []}
    for b, q in re.findall(r'tilepal (\d), ([\w, ]+)', rd(f'gfx/tilesets/{ts}_palette_map.asm')): pm[int(b)] += [P.index(z.strip()) for z in q.split(',')]
    pal = [list(bg[i]) if len(bg[0]) == 4 else [z for w in bg[i * 4:i * 4 + 4] for z in w] for i in day]; rp = roofpal[g * 2] if len(roofpal[0]) == 2 else [roofpal[g * 4][0], roofpal[g * 4 + 1][0]]; pal[6][1:3] = rp
    mt = (R / f'data/tilesets/{ts}_metatiles.bin').read_bytes(); B = (R / blk[a]).read_bytes(); w, h = size[c]; im = np.zeros((h * 32, w * 32, 3), 'u1')
    for by in range(h):
        for bx in range(w):
            for i, q in enumerate(mt[B[by * w + bx] * 16:][:16]):
                hi = q >= 128; T = t[q - 128 + 96 if hi else q]; p = np.array(pal[pm[hi][q & 127]], 'u1'); y, x = by * 32 + i // 4 * 8, bx * 32 + i % 4 * 8; im[y:y + 8, x:x + 8] = p[T]
    got = np.array(Image.open(out / f'{c}.png').convert('RGB')); d = int((got != im).any(2).sum()) if got.shape == im.shape else im[..., 0].size; n += 1; px += im[..., 0].size; bad += d
    if d: print('  differs', c, ts, d, got.shape, im.shape)
print('PASS' if n and not bad else 'FAIL', ver, n, 'outdoor maps,', px, 'pixels,', bad, 'differ'); sys.exit(bool(bad) or not n)
