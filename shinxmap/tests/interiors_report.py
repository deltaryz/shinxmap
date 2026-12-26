"""How long the lines of the interiors without a frame are, with the places before solve_interiors.py and now, and pictures of both. No browser.

    python3 tests/interiors_report.py [FOLDER for the pictures]        # numbers in tiles; needs numpy and Pillow"""
import base64
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import interiors as I

Z = 4                                                        # canvas pixels per tile
FONT = str(I.SITE.parent.parent / 'old-renderer/fonts/SpaceGrotesk.ttf')
wide = {}


def width(text, px):
    if text not in wide: f = ImageFont.truetype(FONT, 100); f.set_variation_by_axes([700]); wide[text] = f.getlength(text) / 100
    return wide[text] * px


def lengths(l, at):
    """[(length, map, the place at the other end)], the lines of the interiors that move"""
    own = l.singles(); return [(float(np.hypot(at[a][0] + x - at[b][0] - u, at[a][1] + y - at[b][1] - w)), *((a, b) if a in own else (b, a))) for a, x, y, b, u, w in l.lines(at) if a in own or b in own]


def names(l, at, s):
    """how many names of interiors are written at this scale (canvas pixels per map pixel): drawNames() in draw.js without ticks"""
    used = []; n = 0; town = lambda i: l.m[i]['n'].endswith((' City', ' Town', ' Island', ' Plateau'))
    for i in sorted(at, key=lambda i: (i in l.out and not town(i), i not in l.out, i)):
        inn = i not in l.out; x, y, w, h = (q * 16 * s for q in (*at[i], *l.size[i])); px = 11 if inn and s < 1 else 14; t = width(l.m[i]['n'], px) + 8
        if inn and t > w * 1.5 or px + 5 > h / 2: continue
        c = x + w / 2, y + (px + 5) / 2 if inn else y + (px + 5) / 2 + 6 if h > 90 else y + h / 2
        if any(abs(u[0] - c[0]) < (u[2] + t) / 2 and abs(u[1] - c[1]) < (u[3] + px + 5) / 2 for u in used): continue
        used.append((*c, t, px + 5)); n += inn
    return n


def near(l, i, lines):
    """the shortest its lines can be on average when no other interior without a frame is in the way"""
    x0, y0 = I.ROOM, I.ROOM; w, h = l.size[i]; free = np.ones((l.H, l.W), bool)
    for x, y, a, b in [(*l.at[o], *l.size[o]) for o in l.out] + [q for g, q in l.done.items() if len(g) > 1]: free[max(0, y - h - I.GAP + 1 + y0):y + b + I.GAP + y0, max(0, x - w - I.GAP + 1 + x0):x + a + I.GAP + x0] = False
    Y, X = np.nonzero(free); return np.mean([np.hypot(X - x0 + a - u, Y - y0 + b - v) for a, b, u, v in lines], 0).min() if lines else 0


def picture(d, l, at, box, path):
    x0, y0, x1, y1 = box; img = Image.new('RGB', ((x1 - x0) * Z, (y1 - y0) * Z), '#17111f'); own = l.singles(); ink = ImageDraw.Draw(img, 'RGBA'); shades = {}
    for i, (x, y) in at.items():
        m = l.m[i]; t = d['tilesets'][str(m['t'])] if isinstance(d['tilesets'], dict) else d['tilesets'][m['t']]
        if m['t'] not in shades:
            b, g = (np.frombuffer(base64.b64decode(t[k]), np.uint8) for k in 'bg'); g = np.pad(g, (0, max(0, 4096 - len(g)))); g = g[:len(g) // 16 * 16].reshape(-1, 8, 2)
            px = 3 - (np.unpackbits(g[..., 0:1], 2).astype(int) + 2 * np.unpackbits(g[..., 1:2], 2)).reshape(-1, 8, 8); q = px[b.reshape(-1, 4, 4).astype(int) % len(px)].transpose(0, 1, 3, 2, 4).reshape(-1, 32, 32); shades[m['t']] = q.reshape(-1, 2 * Z, 16 // Z, 2 * Z, 16 // Z).mean((2, 4))
        q = shades[m['t']]; blk = np.frombuffer(base64.b64decode(m['b']), np.uint8).reshape(m['h'], m['w']); pic = q[blk.astype(int) % len(q)].transpose(0, 2, 1, 3).reshape(m['h'] * 2 * Z, -1) / 3; tint = np.array((255, 170, 215) if i in own else (190, 180, 215) if i in l.out else (225, 205, 130))
        img.paste(Image.fromarray((pic[..., None] * tint * (.9 if i in own else .55)).astype(np.uint8)), ((x - x0) * Z, (y - y0) * Z))
    for g, (x, y, w, h) in l.done.items():
        if len(g) > 1: ink.rectangle(((x - x0) * Z - 3, (y - y0) * Z - 3, (x + w - x0) * Z + 2, (y + h - y0) * Z + 2), outline='#ffd23f')
    for i in own: x, y = at[i]; w, h = l.size[i]; ink.rectangle(((x - x0) * Z - 1, (y - y0) * Z - 1, (x + w - x0) * Z, (y + h - y0) * Z), outline='#ff5fa2')
    for a, x, y, b, u, w in l.lines(at):
        if a in own or b in own: ink.line([(at[a][0] + x - x0) * Z, (at[a][1] + y - y0) * Z, (at[b][0] + u - x0) * Z, (at[b][1] + w - y0) * Z], fill='#7dffb0', width=2)
    img.save(path, optimize=True)


if __name__ == '__main__':
    out = Path(sys.argv[1]) if sys.argv[1:] else None
    if out: out.mkdir(parents=True, exist_ok=True)
    for p, d, l in I.layouts():
        old, new = (lengths(l, at) for at in (l.place, l.at)); print(f'\n{p.name}: {len(l.singles())} interiors without a frame, {len(new)} lines, {sum(l.at[i] != l.place[i] for i in l.singles())} moved')
        for what, q in (('before', old), ('after', new)):
            v = np.array([r[0] for r in q]); print(f'  {what:6}  total {v.sum():6.0f}  mean {v.mean():5.1f}  median {np.median(v):5.1f}  95% {np.percentile(v, 95):5.1f}  longest {v.max():5.1f}')
        for what, at in (('before', l.place), ('after', l.at)): b = [(*at[i], at[i][0] + l.size[i][0], at[i][1] + l.size[i][1]) for i in at]; print(f'  {what:6}  names written at 1/2, 1, 2: {[names(l, at, s) for s in (.5, 1, 2)]}  from', tuple(min(q[n] for q in b) for n in (0, 1)), 'to', tuple(max(q[n] for q in b) for n in (2, 3)))
        far = {}; was = {}
        for r in new: far.setdefault(r[1], []).append(r[0])
        for r in old: was.setdefault(r[1], []).append(r[0])
        for i in sorted(far, key=lambda i: -max(far[i]))[:10]:
            mine = [(x, y, l.at[b][0] + u, l.at[b][1] + w) if a == i else (u, w, l.at[a][0] + x, l.at[a][1] + y) for a, x, y, b, u, w in l.lines() if i in (a, b)]
            print(f'    {l.m[i]["n"]} {l.size[i][0]}x{l.size[i][1]}: {", ".join(f"{v:.0f}" for v in far[i])} (before {", ".join(f"{v:.0f}" for v in was.get(i, []))}); mean {np.mean(far[i]):.0f}, {near(l, i, mine):.0f} with no other interior in the way')
        if out:
            b = [min(at[i][n] for at in (l.place, l.at) for i in at) - 4 for n in (0, 1)] + [max(at[i][n] + l.size[i][n] for at in (l.place, l.at) for i in at) + 4 for n in (0, 1)]
            for part, box in ((('kanto', b),) if l.gen == 1 else (('all', b), ('johto', (b[0], b[1], 512, b[3])), ('kanto', (470, b[1], b[2], b[3])))):
                for what, at in (('before', l.place), ('after', l.at)): picture(d, l, at, box, out / f'{p.stem}_{part}_{what}.png')
