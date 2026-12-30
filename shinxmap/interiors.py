"""Where the interiors stand around the outdoor maps. Works on the finished map files, so it needs no ROM.

    python3 interiors.py          # works the places out again, writes them into site/gen*/data/*.json and .gz
    python3 interiors.py check    # only looks: are the places in the files the ones worked out here?
    python3 interiors.py export PROBLEM.json      # what solve_interiors.py needs: the interiors without a frame, their doors and what is in the way
    python3 interiors.py use BEST.json            # its answer: checked, kept in interiors_places.json and written into the map files

Maps joined by doors or stairs are one block, with a frame around it. The largest block comes first and takes the free place with the
shortest way to its doors. Red/Blue and Gold/Silver are placed first; Yellow and Crystal keep every block they share with them.
Then every interior without a frame goes where interiors_places.json has it: all of them together as near to their doors as they fit
(solve_interiors.py), on one spot in both files of a generation. The framed blocks stay where they are.
In the files: `inn` {map: [x, y]} and `frames` [[x, y, w, h]], in tiles from the corner of the outdoor world, so they can be negative.
Two maps on one spot, or a map inside the frame of another block, stop the build."""
import json
import math
import re
import sys
from pathlib import Path

import numpy as np

# ---------------------------------------------------------------- by hand
# One line per block, named by any of its maps: block, map it stands at, tiles to the right and down from that map's corner (x, y).

# MOVE is the place for changes: the block goes there after everything else is placed, and nothing else moves.
#   ('Celadon Gym', 'Celadon Gym', 0, -3)          three tiles up from where it stood
#   ('Azalea Gym', 'Azalea Mart', 0, -20)          above the mart
MOVE = {1: [], 2: []}

# FIRST is part of the approved layout: placed before all others, which then make room. A change here can shift framed blocks; then the interiors
# without a frame have to be placed again (export, solve_interiors.py, use). Hotel, Diner and Gym only keep room here, their place is in interiors_places.json.
FIRST = {1: [('Celadon Hotel', 'Celadon City', 52, 28),
             ('Celadon Diner', 'Celadon City', 52, 38),
             ('Celadon Gym', 'Celadon City', -13, 28),
             ('Celadon Mart 1F', 'Celadon City', -18, 49),
             ('Silph Co 1F', 'Celadon City', 4, 49)],
         2: []}

# How the maps of a block stand inside it: (map, x, y). Without an entry the maps stand in rows, floor by floor.
INSIDE = {1: [[('Celadon Mart Elevator', 0, 0), ('Celadon Mart 1F', 0, 6), ('Celadon Mart 2F', 0, 16), ('Celadon Mart 3F', 0, 26),
               ('Celadon Mart 4F', 0, 36), ('Celadon Mart 5F', 0, 46), ('Celadon Mart Roof', 0, 56)],
              [('Silph Co 1F', 0, 0), ('Silph Co 2F', 32, 0),
               ('Silph Co 3F', 0, 20), ('Silph Co 4F', 32, 20),
               ('Silph Co 5F', 0, 40), ('Silph Co 6F', 32, 40), ('Silph Co Elevator', 60, 40),
               ('Silph Co 7F', 0, 60), ('Silph Co 8F', 28, 60),
               ('Silph Co 9F', 0, 80), ('Silph Co 10F', 28, 80), ('Silph Co 11F', 46, 80)],
              # as the areas lie in the game: the exits of Center stand opposite those of West, East and North. A rest house stands beside its area (delta)
              [('Safari Zone North', 32, 0), ('Safari Zone North Rest House', 74, 0),
               ('Safari Zone Secret House', 0, 18), ('Safari Zone West Rest House', 10, 18), ('Safari Zone East Rest House', 97, 18),
               ('Safari Zone West', 0, 28), ('Safari Zone Center', 38, 40), ('Safari Zone East', 76, 28),
               ('Safari Zone Gate', 49, 68), ('Safari Zone Center Rest House', 59, 68)]],
          2: [[('Goldenrod Underground', 0, 0), ('Goldenrod Underground Switch Room Entrances', 32, 0), ('Goldenrod Underground Warehouse', 64, 0),
               ('Goldenrod Dept. Store 1F', 0, 38), ('Goldenrod Dept. Store 2F', 18, 38), ('Goldenrod Dept. Store 3F', 36, 38), ('Goldenrod Dept. Store Elevator', 54, 38), ('Goldenrod Dept. Store B1F', 60, 38),
               ('Goldenrod Dept. Store 4F', 0, 48), ('Goldenrod Dept. Store 5F', 18, 48), ('Goldenrod Dept. Store 6F', 36, 48),
               ('Goldenrod Dept. Store Roof', 0, 58)]]}                      # the roof: Crystal only

# Interiors without a frame stand on one spot in both files of a generation, so changing the version moves no house. Only these have a place of
# their own in Crystal: its Ruins of Alph, Dragon's Den and Whirl Islands blocks stand elsewhere and leave room much nearer to their doors.
APART = {1: [], 2: ['Goldenrod Gym', 'Olivine Gym', 'Olivine Port Passage', 'Mahogany Gym', 'Route 32 Ruins of Alph Gate']}

# ---------------------------------------------------------------- the rules
GAP = 2                                                      # tiles between two blocks, and between the maps of one
ROOM = 70                                                    # how far around the outdoor world a place may be looked for
OWN = re.compile(r'Underground Path|Diglett')                # tunnels between two places are no part of the houses at their ends
EVERY = re.compile(r'POKECENTER_2F|TRADE_CENTER|COLOSSEUM|TIME_CAPSULE|MOBILE_(?:TRADE|BATTLE)_ROOM')      # belong to every Pokemon Center at once, so they have no place
SITE = Path(__file__).resolve().parent / 'site'
PLACES = SITE.parent / 'interiors_places.json'                # {generation: {map: [x, y]}}, every interior without a frame. APART: 'map (c)' for Crystal
FILES = [('gen1/data/rb', None, 1), ('gen1/data/y', 'gen1/data/rb', 1), ('gen2/data/gs', None, 2), ('gen2/data/c', 'gen2/data/gs', 2)]


def floor(n):
    q = re.search(r' (B?)(\d+)F', n)
    return (-int(q[2]) if q[1] else int(q[2])) if q else 99 if 'Roof' in n else 0


house = lambda n: re.sub(r' (B?\d+F|Roof|Elevator).*', '', n)
meets = lambda a, b, gap=0: a[0] < b[0] + b[2] + gap and b[0] < a[0] + a[2] + gap and a[1] < b[1] + b[3] + gap and b[1] < a[1] + a[3] + gap


class Layout:
    def __init__(s, d, gen, first=None):
        s.gen, s.m = gen, {int(i): m for i, m in sorted(d['maps'].items(), key=lambda q: int(q[0]))}
        s.key = lambda i: s.m[i]['c'] if gen == 2 else i                    # the same map in another file
        s.size = {i: (m['w'] * 2, m['h'] * 2) for i, m in s.m.items()}; s.by = {m['n']: i for i, m in s.m.items()}
        s.first = first is None; s.other = {i: first.m[j]['n'] for j in first.m for i in s.m if s.key(i) == first.key(j)} if first else {}      # a shared map goes by the name of the first file
        s.at = {int(i): (p[0] * 2, p[1] * 2) for i, p in d['region'].items()}; s.out = set(s.at)
        every = {i for i in s.m if (EVERY.fullmatch(s.m[i]['c']) if gen == 2 else i in (239, 240))}
        s.links = [(i, tuple(k['c'][len(k['c']) >> 1]) if k['c'] else None, t[0], tuple(t[1:3]) if len(t) > 2 and t[1] is not None else None)
                   for i, m in s.m.items() for k in m['m'] if k['k'] != 'edge' for t in k['d'] if t[0] in s.m and t[0] != i and i not in every and t[0] not in every]
        s.W, s.H = (n * 2 + 2 * ROOM for n in d['size']); s.used = np.zeros((s.H, s.W), bool)
        for i in s.out: s.fill((*s.at[i], *s.size[i]))
        s.blocks = s.group([i for i in s.m if i not in s.out and i not in every]); s.done = {}
        if first: s.keep(first)
        s.by_hand(FIRST[gen]); s.rest(); s.auto, s.place = dict(s.done), dict(s.at); s.stored(); s.by_hand(MOVE[gen], True); s.check()

    def fill(s, box):
        x, y, w, h = box; s.used[max(0, y + ROOM - GAP):max(0, y + h + ROOM + GAP), max(0, x + ROOM - GAP):max(0, x + w + ROOM + GAP)] = True

    def group(s, inn):
        root = {i: i for i in inn}

        def find(i):
            while root[i] != i: i = root[i]
            return i
        for a, _, b, _ in s.links:
            if a in root and b in root and not OWN.match(s.m[a]['n']) and not OWN.match(s.m[b]['n']): root[find(a)] = find(b)
        l = {}
        for i in inn: l.setdefault(find(i), []).append(i)
        for g in l.values(): g.sort(key=lambda i: (house(s.m[i]['n']), floor(s.m[i]['n'])))
        return sorted(l.values(), key=lambda g: -s.area(g))

    def area(s, g): return sum((s.size[i][0] + GAP) * (s.size[i][1] + GAP) for i in g)

    def shapes(s, g):
        """the ways the maps of a block can stand: [(w, h, [(map, x, y)])]"""
        for l in INSIDE[s.gen]:
            l = [(s.by[n], x, y) for n, x, y in l if n in s.by]
            if l and l[0][0] in g:
                assert sorted(g) == sorted(q[0] for q in l), f'INSIDE does not name every map of this block: {[s.m[i]["n"] for i in g]}'
                return [(max(x + s.size[i][0] for i, x, _ in l), max(y + s.size[i][1] for i, _, y in l), l)]
        out = {}; widest = max(s.size[i][0] for i in g)
        for f in (.35, .5, .7, .85, 1, 1.15, 1.35, 1.6, 2, 2.6, 3.4, 5) if len(g) > 1 else (1,):
            most = max(widest, s.area(g) ** .5 * f)
            for tall in (False, True):
                x = y = row = w = 0; l = []
                for i in sorted(g, key=lambda i: -s.size[i][1]) if tall else g:
                    a, b = s.size[i]
                    if x and x + a > most: x, y, row = 0, y + row + GAP, 0
                    l.append((i, x, y)); x += a + GAP; row = max(row, b); w = max(w, x - GAP)
                out.setdefault((w, y + row), l)
        least = min(w * h for w, h in out)
        return [(w, h, l) for (w, h), l in out.items() if w * h <= least * 1.35]

    def put(s, g, shape, x, y):
        w, h, l = shape
        for i, a, b in l: s.at[i] = x + a, y + b
        s.done[tuple(sorted(g))] = (x, y, w, h); s.fill((x, y, w, h)); s.blocks = [q for q in s.blocks if q is not g]

    def keep(s, first):
        """what this game shares with the first one stands where it stands there"""
        ids = {first.key(i): i for i in first.m}
        for g in s.blocks:
            old = tuple(sorted(ids.get(s.key(i), -1) for i in g)); box = first.auto.get(old)
            if not box or any(meets(box, (*s.at[o], *s.size[o]), GAP) for o in s.out): continue
            s.put(g, (*box[2:], [(i, first.place[ids[s.key(i)]][0] - box[0], first.place[ids[s.key(i)]][1] - box[1]) for i in g]), *box[:2])

    def by_hand(s, table, move=False):
        if not move: table = [q for q in table if any(s.by.get(q[0]) in g for g in s.blocks)]        # the others are kept already
        for name, to, x, y in table:
            if name not in s.by: continue                    # only in the other file of this generation
            i, o = s.by[name], s.at[s.by[to]]
            if move:
                g = next(g for g in s.done if i in g); bx, by, w, h = s.done[g]; shape = (w, h, [(q, s.at[q][0] - bx, s.at[q][1] - by) for q in g])
            else: g = next(g for g in s.blocks if i in g); shape = s.shapes(g)[0]
            s.put(g, shape, o[0] + x, o[1] + y)

    def called(s, i):
        """its name in interiors_places.json"""
        n = s.other.get(i, s.m[i]['n']); return n if s.first or n not in APART[s.gen] else f'{n} ({FILES[s.gen * 2 - 1][0][-1]})'

    def singles(s): return {g[0]: b for g, b in s.done.items() if len(g) == 1}

    def stored(s):
        """the interiors without a frame, where solve_interiors.py put them"""
        have = places().get(str(s.gen), {}); lack = [s.m[i]['n'] for i in s.singles() if s.called(i) not in have]
        if have and lack: sys.exit(f'interiors.py: {PLACES.name} has no place for {", ".join(lack)}')
        if have:
            for i in s.singles(): x, y = have[s.called(i)]; s.at[i] = x, y; s.done[(i,)] = (x, y, *s.size[i])

    def lines(s, at=None):
        """linesOf() in draw.js, in tiles: [(map, x, y, map, x, y)], one line for the way there and back"""
        at = at or s.at; seen = set(); l = []
        mid = lambda c: tuple(sum(q[n] for q in c) / len(c) + .5 for n in (0, 1))
        for i in s.m:
            if i not in at: continue
            for n, k in enumerate(s.m[i]['m']):
                if k['k'] == 'edge' or not k['c']: continue
                for t in k['d']:
                    o, x, y = (*t, None, None)[:3]
                    if o == i or o not in at or x is None: continue
                    there = [(j, q) for j, q in enumerate(s.m[o]['m']) if q['k'] != 'edge' and [x, y] in [c[:2] for c in q['c']]]
                    back = next((q for q in there if any(d[0] == i for d in q[1]['d'])), there[0] if there else None)
                    key = frozenset(((i, n), (o, back[0]) if back else (o, x, y)))
                    if key not in seen: seen.add(key); l.append((i, *mid(k['c']), o, *mid(back[1]['c'] if back else [(x, y)])))
        return l

    def rest(s):
        """each block goes to the free place with the shortest way to its doors, the largest first, as soon as something it leads to has a place"""
        while s.blocks:
            g = next((g for g in s.blocks if any(a in g and b in s.at and cb or b in g and a in s.at and ca for a, ca, b, cb in s.links)), None)
            assert g, f'nothing leads to {[s.m[i]["n"] for i in s.blocks[0]]}'
            doors = []                                       # (map of the block, its tile or None, tile of the world)
            for a, ca, b, cb in s.links:
                if a in g and b in s.at and cb: doors.append((a, ca, (s.at[b][0] + cb[0], s.at[b][1] + cb[1])))
                if b in g and a in s.at and ca: doors.append((b, cb, (s.at[a][0] + ca[0], s.at[a][1] + ca[1])))
            sums = np.pad(s.used.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0))); best = None
            for shape in s.shapes(g):
                w, h, l = shape; at = {i: (x, y) for i, x, y in l}; ny, nx = s.H - h + 1, s.W - w + 1
                Y, X = np.nonzero(sums[h:, w:] - sums[:ny, w:] - sums[h:, :nx] + sums[:ny, :nx] == 0)
                if not len(X): continue
                far = np.zeros(len(X))
                for i, c, (tx, ty) in doors:
                    cx, cy = c or (s.size[i][0] / 2, s.size[i][1] / 2)
                    far += np.hypot(X - (tx + ROOM - at[i][0] - cx), Y - (ty + ROOM - at[i][1] - cy))
                far = far / len(doors) + .6 * (np.maximum(0, ROOM - X) + np.maximum(0, X + w - s.W + ROOM) + np.maximum(0, ROOM - Y) + np.maximum(0, Y + h - s.H + ROOM))
                n = int(np.argmin(np.round(far, 9)))         # of equally good ones the first
                if best is None or far[n] < best[0] - 1e-9: best = far[n], shape, int(X[n]) - ROOM, int(Y[n]) - ROOM
            assert best, f'no room for {[s.m[i]["n"] for i in g]}'
            s.put(g, *best[1:])

    def check(s):
        name = lambda i: s.m[i]['n']; box = {i: (*s.at[i], *s.size[i]) for i in s.at}; l = sorted(box); bad = []
        bad += [f'{name(a)} and {name(b)} overlap' for n, a in enumerate(l) for b in l[n + 1:] if meets(box[a], box[b])]
        bad += [f'{name(i)} stands in the frame around {name(g[0])}' for g, b in s.done.items() if len(g) > 1 for i in l if i not in g and meets(box[i], b) and not any(meets(box[i], box[q]) for q in g)]
        if bad: sys.exit('\n'.join('interiors.py: ' + q for q in bad))

    def result(s): return dict(inn={str(i): list(s.at[i]) for i in sorted(s.at) if i not in s.out}, frames=[list(b) for g, b in s.done.items() if len(g) > 1])


def places(): return json.loads(PLACES.read_text()) if PLACES.exists() else {}


# ---------------------------------------------------------------- for solve_interiors.py
def label(s, i):
    """how far the name of an interior sticks out on each side, in tiles, at the first step at which it is written in full size (drawNames() in draw.js)"""
    from PIL import ImageFont
    f = label.font = getattr(label, 'font', None) or ImageFont.truetype(str(SITE.parent.parent / 'old-renderer/fonts/SpaceGrotesk.ttf'), 140)
    f.set_variation_by_axes([700]); wide = f.getlength(s.m[i]['n']) / 10 + 8; room = s.size[i][0] * 16; z = next((z for z in range(1, 9) if wide <= room * 1.5 * z), 9)
    return max(0, math.ceil((wide / z - room) / 32))


def problem():
    """per generation: the files, the limits of each (nothing may stand further out than it did), what is in the way, and the interiors with their lines"""
    out = {}; done = {p.stem: l for p, _, l in layouts()}
    for gen, files in ((1, ('rb', 'y')), (2, ('gs', 'c'))):
        g = out[str(gen)] = dict(files=list(files), gap=GAP, bounds=[], walls=[], names=[], items=[]); items = {}
        for v, f in enumerate(files):
            s = done[f]; own = s.singles(); b = [(*s.place[i], *s.size[i]) for i in s.place]; frames = [q for k, q in s.done.items() if len(k) > 1]
            g['bounds'].append([min(q[0] for q in b), min(q[1] for q in b), max(q[0] + q[2] for q in b), max(q[1] + q[3] for q in b)])
            g['walls'].append([[*s.at[i], *s.size[i]] for i in sorted(s.out)] + [list(q) for q in frames])
            g['names'].append([[s.at[i][0] - label(s, i), s.at[i][1], s.size[i][0] + 2 * label(s, i), 2] for i in sorted(s.at) if i not in own and i not in s.out])
            for i in own:
                q = items.setdefault(s.called(i), dict(name=s.called(i), size=list(s.size[i]), label=label(s, i), files=[], lines=[], was=list(s.place[i])))
                assert q['size'] == list(s.size[i]); q['files'].append(v); q['label'] = max(q['label'], label(s, i))
            for a, x, y, b, u, w in s.lines():               # to a door that stays: [file, warp x, y, door x, y in the world]; to another one of these: [file, warp x, y, its name, warp x, y]
                if a in own and b in own: items[s.called(a)]['lines'].append([v, x, y, s.called(b), u, w]); continue
                if b in own: a, x, y, b, u, w = b, u, w, a, x, y
                if a in own: items[s.called(a)]['lines'].append([v, x, y, s.at[b][0] + u, s.at[b][1] + w])
        g['items'] = [items[n] for n in sorted(items)]
    return out


def faults(places):
    """what is wrong with an answer: the padding, the room for the names, the limits, a name too many or missing"""
    bad = []
    for gen, g in problem().items():
        got = places.get(gen, {}); want = {q['name'] for q in g['items']}
        if set(got) != want: bad.append(f'generation {gen}: not the interiors without a frame: {sorted(set(got) ^ want)}'); continue
        if not all(isinstance(n, int) for q in got.values() for n in q): bad.append(f'generation {gen}: places are whole tiles'); continue
        for v, f in enumerate(g['files']):
            l = [(q['name'], (*got[q['name']], *q['size']), (got[q['name']][0] - q['label'], got[q['name']][1], q['size'][0] + 2 * q['label'], 2)) for q in g['items'] if v in q['files']]; x0, y0, x1, y1 = g['bounds'][v]
            for n, (a, box, tag) in enumerate(l):
                if box[0] < x0 or box[1] < y0 or box[0] + box[2] > x1 or box[1] + box[3] > y1: bad.append(f'{f}: {a} stands outside the limits')
                if any(meets(box, w, GAP) for w in g['walls'][v]): bad.append(f'{f}: {a} is too near to an outdoor map or a frame')
                if any(meets(tag, w) for w in g['names'][v]): bad.append(f'{f}: the name of {a} covers one inside a frame')
                bad += [f'{f}: {a} and {b} are too near' for b, q, _ in l[n + 1:] if meets(box, q, GAP)] + [f'{f}: the names of {a} and {b} meet' for b, _, q in l[n + 1:] if meets(tag, q)]
    return bad


def use(path):
    best = {gen: g['places'] for gen, g in json.loads(Path(path).read_text()).items()}; bad = faults(best)
    if bad: sys.exit('\n'.join('interiors.py: ' + q for q in bad))
    PLACES.write_text('{\n' + ',\n'.join(f'"{gen}": {{\n' + ',\n'.join(f'{json.dumps(n, ensure_ascii=False)}: {json.dumps(best[gen][n])}' for n in sorted(best[gen])) + '}' for gen in sorted(best)) + '\n}\n')


def layouts():
    done = {}; names = {g: {m['n'] for f, _, gen in FILES if gen == g for m in json.loads((SITE / f'{f}.json').read_text())['maps'].values()} for g in (1, 2)}
    lost = [n for t in (FIRST, MOVE) for g in t for q in t[g] for n in q[:2] if n not in names[g]] + [q[0] for g in INSIDE for l in INSIDE[g] for q in l if q[0] not in names[g]]
    if lost: sys.exit(f'interiors.py: no map is named {", ".join(lost)}')
    for f, first, gen in FILES:
        p = SITE / f'{f}.json'; d = json.loads(p.read_text()); done[f] = Layout(d, gen, done.get(first)); yield p, d, done[f]


def beside(d, base, block, gone, door):
    """(inn, frames) of a Japanese file d: as in the US file base, with one framed block more: block, its maps from left to right or from the top down, stands on the free place nearest to the door (map, x, y), and nothing else moves. gone: the maps that lose their old place"""
    from types import SimpleNamespace as New
    s = New(m={int(i): m for i, m in d['maps'].items()}); s.size = {i: (m['w'] * 2, m['h'] * 2) for i, m in s.m.items()}
    out = {int(i): (p[0] * 2, p[1] * 2) for i, p in d['region'].items()}; inn = {int(i): tuple(p) for i, p in base['inn'].items() if int(i) not in gone}; frames = [tuple(b) for b in base['frames']]
    walls = [(*p, *s.size[i]) for i, p in {**out, **inn}.items()] + frames; tag = lambda i, x, y: (x - label(s, i), y, s.size[i][0] + 2 * label(s, i), 2); names = [tag(i, *p) for i, p in inn.items()]
    x0, y0, x1, y1 = min(q[0] for q in walls), min(q[1] for q in walls), max(q[0] + q[2] for q in walls), max(q[1] + q[3] for q in walls); best = None
    for across in (True, False):
        l, x, y = [], 0, 0
        for i in block: l.append((i, x, y)); x, y = (x + s.size[i][0] + GAP, 0) if across else (0, y + s.size[i][1] + GAP)
        w, h = max(x + s.size[i][0] for i, x, _ in l), max(y + s.size[i][1] for i, _, y in l)
        for X in range(x0, x1 - w + 1):
            for Y in range(y0, y1 - h + 1):
                far = math.hypot(X + w / 2 - out[door[0]][0] - door[1], Y + h / 2 - out[door[0]][1] - door[2])
                if best and far >= best[0] - 1e-9 or any(meets((X, Y, w, h), q, GAP) for q in walls) or any(meets(tag(i, X + x, Y + y), n) for i, x, y in l for n in names) or any(meets((X, Y, w, h), n) for n in names): continue
                best = far, X, Y, w, h, l
    assert best, 'no room'; _, X, Y, w, h, l = best; inn |= {i: (X + x, Y + y) for i, x, y in l}
    return {str(i): list(inn[i]) for i in sorted(inn)}, [list(b) for b in frames] + [[X, Y, w, h]]


def write():
    """works the places out and puts them into the map files; pack.py has to follow"""
    for p, d, l in layouts():
        r = l.result(); same = all(d.get(k) == v for k, v in r.items())
        if not same: p.write_text(json.dumps({**d, **r}, separators=(',', ':'), ensure_ascii=False))
        print(p.name, len(r['inn']), 'interiors,', len(r['frames']), 'frames', '' if same else '(written)')


if __name__ == '__main__':
    if sys.argv[1:] == ['check']:
        old = [p.name for p, d, l in layouts() if any(d.get(k) != v for k, v in l.result().items())]
        print('\n'.join(f'{n} is out of date: run interiors.py' for n in old) or 'every interior stands where it was worked out'); sys.exit(bool(old))
    if sys.argv[1:2] == ['export'] and len(sys.argv) == 3: Path(sys.argv[2]).write_text(json.dumps(problem(), ensure_ascii=False)); sys.exit()
    if sys.argv[1:2] == ['use'] and len(sys.argv) == 3: use(sys.argv[2])
    elif sys.argv[1:]: sys.exit(__doc__)
    write()
    from pack import pack
    pack(*SITE.glob('gen*/data/*.json'))
