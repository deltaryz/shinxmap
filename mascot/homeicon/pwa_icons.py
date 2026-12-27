"""The icons of the web app (site/manifest.json), all from delta's home screen icon: appicon.png is shared/icon-180d.png five times larger, 15 px for one pixel of the art.

    python3 mascot/homeicon/pwa_icons.py OUT_FOLDER [SHEET.png]

icon-192.png and icon-512.png: the icon at 3 and 8 px for one pixel, its lilac rim 2 pixels wider on each side, since 60 pixels of art have to fill 64.
icon-maskable-512.png: the same scene without the frame, continued to the edges, 8 px for one pixel; all of the mascot is inside the circle of 80% that no launcher cuts into."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

H = Path(__file__).resolve().parent; out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
src = Image.open(H / 'appicon.png').convert('RGB'); N = 64


def wider(im, left, right, at):
    """`left` more columns at x = at, `right` more at the same distance from the right end: the bevel on the outer edge stays there"""
    w, h = im.size; o = Image.new('RGB', (w + left + right, h)); b = w - at
    o.paste(im.crop((0, 0, at, h)), (0, 0)); o.paste(im.crop((at, 0, at + 1, h)).resize((left, h)), (at, 0)); o.paste(im.crop((at, 0, b, h)), (at + left, 0))
    o.paste(im.crop((b, 0, b + 1, h)).resize((right, h)), (b + left, 0)); o.paste(im.crop((b, 0, w, h)), (b + left + right, 0)); return o


flip = lambda im: im.transpose(Image.Transpose.TRANSPOSE)
# the art's pixels begin at 15 n - 5: 35 more in front puts them on 15 n
big = flip(wider(flip(wider(src, 35, 25, 14)), 35, 25, 14)); assert big.size == (960, 960)
for px in (3, 8): big.resize((N * px, N * px), Image.Resampling.BOX).save(out / f'icon-{N * px}.png', optimize=True)

# ---- the scene behind the mascot. Every tile is 8 pixels, so what the frame, the mascot or a shadow hides is taken from the same place of another tile: the brightest one is the one without a shadow
star = Image.open(H / 'icon-900d.png').convert('RGB'); lum = lambda c: c[0] * 3 + c[1] * 6 + c[2]
other = lambda c: c[0] > 200 and c[0] > c[2] + 90 or c[2] > c[1] + 12      # the star, the lilac rim
def cell(x, y):
    c = star.getpixel((x * 15 + 2, y * 15 + 2)); return (0, 0, 0) if other(c) or not (4 <= x < 56 and 4 <= y < 56) else c
def best(cells): return max((cell(x, y) for x, y in cells), key=lum)
WATER, DOT = star.getpixel((600, 830)), star.getpixel((737, 677)); scene = Image.new('RGB', (N, N)); GRASS, ROAD, SHORE, POOL = 15, 23, 31, 39      # first column of the road and of the water, first row of the bank and of the water
for Y in range(N):
    for X in range(N):
        x, y = X - 2, Y - 2                              # the icon's own pixels
        if y < 8: c = best([(x % 8 + k, q) for k in (0, 8) for q in range(24 + y % 8, 56, 8) if x % 8 + k < GRASS])      # the row of bushes above the fence is the one on the left
        elif y < 26: c = best([(q, y) for q in range(x % 8, 60, 8)])
        elif x < GRASS: c = best([(x % 8 + k, q) for k in (0, 8) for q in range(26 + (y - 26) % 8, 56, 8) if x % 8 + k < GRASS])
        elif x < ROAD: c = best([(x, q) for q in range(40 + (y - 40) % 8, 56, 8)])
        elif y < SHORE: c = best([(q, y) for q in range(x % 8, 60, 8) if q >= ROAD])
        elif y < POOL: c = best([(q, y) for q in range(x % 8, 60, 8) if q >= 38])
        else: c = DOT if (x * x * 7 + y * 13 + x * y * 5) % 61 == 0 else WATER
        if (y < 8 or x < GRASS and y >= 26) and c[1] < c[0] + 12: c = scene.getpixel((X - 1, Y))      # only green there
        scene.putpixel((X, Y), c)
main = [c for n, c in scene.getcolors(4096) if n >= 24] + [DOT]      # what is left of a shadow becomes the color it lies on
near = lambda c: min(main, key=lambda q: sum((a - b) ** 2 for a, b in zip(q, c)))
scene.putdata([near(c) for c in scene.get_flattened_data()])
m = Image.open(H.parent / 'mascot.png').convert('RGBA'); px = 8; S = N * px
# the smallest circle around the mascot has its middle at (20.5, 22) and a radius of 25.4 pixels; the safe one has 25.6
at = (32 - 20.5, 32 - 22); at = (round(at[0] * px), round(at[1] * px)); fig = m.resize((44 * px, 44 * px), Image.Resampling.NEAREST)
o = scene.resize((S, S), Image.Resampling.NEAREST); o = o.point([int(v * .78) for v in range(256)] * 3)
shade = Image.new('L', (S, S), 0); shade.paste(150, (at[0] + 8, at[1] + 10), fig.getchannel('A')); o.paste((12, 8, 24), (0, 0), shade.filter(ImageFilter.GaussianBlur(11)))
o.paste(fig, at, fig); o.save(out / 'icon-maskable-512.png', optimize=True)
A = Image.new('L', (S, S), 0); A.paste(fig.getchannel('A'), at)
assert all((x + .5 - S / 2) ** 2 + (y + .5 - S / 2) ** 2 <= (S * .4) ** 2 for y in range(S) for x in range(S) if A.getpixel((x, y))), 'the mascot leaves the safe circle'

if len(sys.argv) > 2:                                    # all side by side, and what a phone makes of them
    L = [('icon-180d (now)', H.parent.parent / 'shinxmap/site/shared/icon-180d.png'), ('icon-192', out / 'icon-192.png'), ('icon-512', out / 'icon-512.png'), ('icon-maskable-512', out / 'icon-maskable-512.png')]
    from PIL import ImageFont
    f = ImageFont.load_default(20); ims = [Image.open(p).convert('RGB') for _, p in L]; W = 30 + sum(i.width + 30 for i in ims) + 542; s = Image.new('RGB', (W, 600), (27, 16, 38)); d = ImageDraw.Draw(s); x = 30
    for (n, _), i in zip(L, ims): s.paste(i, (x, 56)); d.text((x, 20), n, font=f, fill='white'); x += i.width + 30
    s.paste(ims[-1], (x, 56)); d.text((x, 20), 'maskable: safe circle, round mask', font=f, fill='white')
    d.ellipse((x, 56, x + 511, 567), outline='white', width=2); d.ellipse((x + 51, 107, x + 460, 516), outline=(255, 90, 160), width=3); s.save(sys.argv[2])
