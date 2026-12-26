#!/usr/bin/env python3
"""A picture of each new sign on a real map, at phone and desktop size, into notes/mechanics_png/: python3 tests/signs.py
The map and everything over it come from the site's own scripts (signs.js), so no browser is needed; matplotlib turns the shapes into pixels."""
import json, re, subprocess, tempfile
from pathlib import Path
import matplotlib; matplotlib.use('agg')
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from matplotlib.backends.backend_agg import RendererAgg
from matplotlib.path import Path as Shape
from matplotlib.transforms import Affine2D
from PIL import Image

HERE = Path(__file__).resolve().parent; OUT = HERE.parent / 'notes/mechanics_png'; FONT = HERE.parents[1] / 'old-renderer/fonts/SpaceGrotesk.ttf'


def shape(d, seen={}):
    if d not in seen:
        pen = RecordingPen(); parse_path(d, pen); at, code = [], []
        for k, a in pen.value:
            if k == 'closePath': at.append((0, 0)); code.append(Shape.CLOSEPOLY); continue
            if k == 'endPath': continue
            if k == 'qCurveTo': assert len(a) == 2
            at += a; code += [{'moveTo': Shape.MOVETO, 'lineTo': Shape.LINETO, 'qCurveTo': Shape.CURVE3, 'curveTo': Shape.CURVE4}[k]] * len(a)
        seen[d] = Shape(at, code)
    return seen[d]


def color(c, a):
    if c.startswith('rgba'): r, g, b, q = map(float, re.findall(r'[\d.]+', c)); return r / 255, g / 255, b / 255, q * a
    return matplotlib.colors.to_rgba(c, a)


def over(shapes, w, h):
    r = RendererAgg(w, h, 72)
    for q in shapes:
        s, x, y, up = [*q['m'], 0][:4]; g = r.new_gc(); t = Affine2D().scale(s * 2, s * (2 if up else -2)).translate(x * 2, h - y * 2)      # two pixels for one of the page; y counts from below
        g.set_antialiased(not q.get('crisp')); g.set_capstyle({'butt': 'butt', 'round': 'round'}[q['cap']]); g.set_joinstyle(q['join']); col = color(q['fill'] or q['line'], q['a']); g.set_foreground(col, isRGBA=True); g.set_alpha(col[3]); g.set_linewidth(0 if q['fill'] else q['w'] * s * 2)
        r.draw_path(g, shape(q['d']), t, col if q['fill'] else None)
    return Image.frombytes('RGBA', (w, h), bytes(r.buffer_rgba()))


OUT.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    t = Path(t); widths = {}
    for w in (600, 700):
        f = instantiateVariableFont(TTFont(FONT), {'wght': w}); g, z = f.getGlyphSet(), 1000 / f['head'].unitsPerEm; widths[w] = {}; assert z == 1
        for c, n in f.getBestCmap().items(): p = SVGPathPen(g); g[n].draw(p); widths[w][chr(c)] = [g[n].width, p.getCommands()]
    (t / 'widths.json').write_text(json.dumps(widths)); subprocess.run(['node', HERE / 'signs.js', t / 'widths.json', t], check=True)
    for q in json.loads((t / 'shots.json').read_text()):
        w, h, z = q['w'] * 2, q['h'] * 2, q['s'] * 2; m = Image.frombytes('RGB', (q['pw'], q['ph']), (t / (q['name'] + '.rgb')).read_bytes())
        base = Image.new('RGB', (w, h), '#1b1026'); base.paste(m.resize((round(q['pw'] * z), round(q['ph'] * z)), Image.NEAREST), (round(-q['x'] * z), round(-q['y'] * z)))
        top = over(json.loads((t / (q['name'] + '.json')).read_text()), w, h)
        base.paste(top, (0, 0), top); base.quantize(255, dither=Image.Dither.NONE).save(OUT / (q['name'] + '.png'), optimize=True); print(q['name'], q['game'], q['map'], base.size)
