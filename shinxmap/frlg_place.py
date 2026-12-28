"""Where the interiors of FireRed stand around its outdoor maps: the blocks, frames and rules of interiors.py, the solver of solve_interiors.py, for site/gen3/frlg.

    python3 frlg_place.py                          # works the places out again, writes them into site/gen3/frlg/data/frlg.json and .gz
    python3 frlg_place.py check                    # only looks: are the places in the file the ones worked out here?
    python3 frlg_place.py export PROBLEM.json      # for solve_interiors.py
    python3 frlg_place.py use BEST.json            # its answer: checked, kept in frlg_places.json and written into the map file

Kanto and the Sevii square are two problems, each inside limits of its own, so an interior of the islands never stands in Kanto. The outdoor maps never move.
Ferries and the way home after the credits are no lines for the solver (FAR): the harbors stand at the doors of their islands.
Nearly every Pokemon Center here is a house of two floors, so blocks of two maps are not left where they first found room, as in Gen 1 and 2: they stand
side by side in their frame and go through the solver as one piece, under the name of the first map. In frlg.json a map counts in tiles, in Gen 1 and 2 in blocks of 2 x 2."""
import json, re, sys
from pathlib import Path

import numpy as np

import interiors as I
from frlg_exits import FAR, LINK

DATA = I.SITE / 'gen3/frlg/data/frlg.json'; PLACES = Path(__file__).resolve().parent / 'frlg_places.json'      # {part: {map: [x, y]}}
PARTS = ('kanto', 'sevii'); BORDER = 426                     # the first column of tiles that belongs to the Sevii square
for t in (I.MOVE, I.FIRST, I.INSIDE, I.APART): t[3] = []


class Part(I.Layout):
    """the interiors of Kanto or of the Sevii Islands. Everything else is in the way"""
    def __init__(s, d, part, stored=True):
        s.gen, s.part, s.m = 3, part, {int(i): m for i, m in sorted(d['maps'].items(), key=lambda q: int(q[0]))}
        s.size = {i: (m['cut'][2:] if 'cut' in m else (m['w'], m['h'])) for i, m in s.m.items()}; s.size = {i: tuple(q) for i, q in s.size.items()}
        s.by = {m['n']: i for i, m in s.m.items()}; s.first, s.other = True, {}
        s.at = {int(i): tuple(p) for i, p in d['region'].items()}; s.out = set(s.at); link = {i for i, m in s.m.items() if 'MAP_' + m['c'] in LINK}
        s.links = [(i, s.middle(i, k['c']) if k['c'] else None, t[0], s.shift(t[0], t[1:3])) for i, m in s.m.items() for k in m['m'] if k['k'] != 'edge' and k.get('n') not in FAR for t in k['d'] if t[0] != i and i not in link and t[0] not in link]
        s.W, s.H = (n + 2 * I.ROOM for n in d['size']); s.used = np.zeros((s.H, s.W), bool)
        for i in s.out: s.fill((*s.at[i], *s.size[i]))
        blocks = s.group([i for i in s.m if i not in s.out and i not in link]); s.done = {}; mine = {tuple(g): s.home(g) for g in blocks}; assert set(mine.values()) <= {*PARTS}
        s.blocks = [g for g in blocks if mine[tuple(g)] == part]
        a, b = (0, I.ROOM + BORDER) if part == 'kanto' else (I.ROOM + BORDER, s.W); s.used[:, :a] = s.used[:, b:] = True
        if part == 'kanto': s.used[:, b - I.GAP:] = True      # two tiles across the border too
        s.rest(); s.place = dict(s.at)
        if stored:
            have = places().get(part, {})
            for g, (_, _, w, h) in s.loose().items():
                if have: x, y = have[s.name(g)]; s.done[g] = (x, y, w, h); s.at.update({i: (x + a, y) for i, a in s.row(g)})
        s.check()

    def shift(s, i, c): q = s.m[i].get('cut', (0, 0)); return c[0] - q[0], c[1] - q[1]      # of Saffron City a part is shown
    def middle(s, i, c): return s.shift(i, c[len(c) >> 1])

    def home(s, g):
        """the side of the outdoor map the block is entered from"""
        near, seen = [i for i in g], set(g)
        while near:
            to = [b if a in near else a for a, _, b, _ in s.links if (a in near) != (b in near)]; out = {PARTS[s.at[i][0] >= BORDER] for i in to if i in s.out}
            doors = [s.m[i]['up'][0] for i in g if 'up' in s.m[i]]
            if doors: return PARTS[s.at[doors[0]][0] >= BORDER]
            if len(out) == 1: return out.pop()
            near = [i for i in to if i not in seen]; seen |= set(near)

    def loose(s): return {g: b for g, b in s.done.items() if len(g) < 3}      # what the solver places
    def row(s, g): l = sorted(g, key=lambda i: (I.floor(s.m[i]['n']) < 0, abs(I.floor(s.m[i]['n'])), i)); return [(i, sum(s.size[q][0] + I.GAP for q in l[:n])) for n, i in enumerate(l)]      # its maps from left to right
    def name(s, g): return s.m[s.row(g)[0][0]]['n']
    def shapes(s, g): return super().shapes(g) if len(g) > 2 else [(sum(s.size[i][0] + I.GAP for i in g) - I.GAP, max(s.size[i][1] for i in g), [(i, x, 0) for i, x in s.row(g)])]

    def lines(s, at=None):
        at = at or s.at; seen, l = set(), []
        def mid(i, c): x, y = s.shift(i, (0, 0)); return sum(q[0] for q in c) / len(c) + .5 + x, sum(q[1] for q in c) / len(c) + .5 + y
        for i in s.m:
            for n, k in enumerate(s.m[i]['m']) if i in at else ():
                if k['k'] == 'edge' or not k['c'] or k.get('n') in FAR: continue
                for o, x, y in k['d']:
                    if o == i or o not in at: continue
                    there = [(j, q) for j, q in enumerate(s.m[o]['m']) if q['k'] != 'edge' and q.get('n') not in FAR and [x, y] in q['c']]; back = next((q for q in there if any(d[0] == i for d in q[1]['d'])), there[0] if there else None)
                    key = frozenset(((i, n), (o, back[0]) if back else (o, x, y)))
                    if key not in seen: seen.add(key); l.append((i, *mid(i, k['c']), o, *mid(o, back[1]['c'] if back else [(x, y)])))
        return l


def places(): return json.loads(PLACES.read_text()) if PLACES.exists() else {}
def layouts(d, stored=True): return {p: Part(d, p, stored) for p in PARTS}


def problem(d):
    """as problem() in interiors.py, one entry per part"""
    out = {}
    for part, s in layouts(d, False).items():
        own = {i: g for g in s.loose() for i in g}; off = {i: x for g in s.loose() for i, x in s.row(g)}; b = [(*s.at[i], *s.size[i]) for i in s.at if part == PARTS[s.at[i][0] >= BORDER]]; frames = [q for k, q in s.done.items() if len(k) > 2]
        x0, y0, x1, y1 = min(q[0] for q in b), min(q[1] for q in b), max(q[0] + q[2] for q in b), max(q[1] + q[3] for q in b)
        g = out[part] = dict(files=['frlg'], gap=I.GAP, bounds=[[x0 if part == 'kanto' else max(x0, BORDER), y0, min(x1, BORDER - I.GAP) if part == 'kanto' else x1, y1]],
                             walls=[[[*s.at[i], *s.size[i]] for i in sorted(s.out)] + [list(q) for q in frames]], names=[[[s.at[i][0] - I.label(s, i), s.at[i][1], s.size[i][0] + 2 * I.label(s, i), 2] for i in sorted(s.at) if i not in own and i not in s.out]], items=[])
        items = {q: dict(name=s.name(q), size=[w, h], label=max(I.label(s, i) for i in q), files=[0], lines=[], was=[x, y]) for q, (x, y, w, h) in s.loose().items()}
        for a, x, y, b, u, w in s.lines():
            if own.get(a, 0) == own.get(b, 1): continue
            if a in own and b in own: items[own[a]]['lines'].append([0, x + off[a], y, s.name(own[b]), u + off[b], w]); continue
            if b in own: a, x, y, b, u, w = b, u, w, a, x, y
            if a in own: items[own[a]]['lines'].append([0, x + off[a], y, s.at[b][0] + u, s.at[b][1] + w])
        g['items'] = sorted(items.values(), key=lambda q: q['name'])
    return out


def faults(d, best):
    was = I.problem; I.problem = lambda: problem(d)
    try: return I.faults(best)
    finally: I.problem = was


def result(d):
    inn, frames, boxes = {}, [], []
    for s in layouts(d).values(): r = s.result(); inn.update(r['inn']); frames += r['frames']; boxes += [(s.m[i]['n'], (*s.at[i], *s.size[i])) for i in s.at if i not in s.out or s.part == 'kanto']
    bad = [f'{a} and {b} overlap' for n, (a, p) in enumerate(boxes) for b, q in boxes[n + 1:] if I.meets(p, q)]; assert not bad, bad
    return dict(inn=dict(sorted(inn.items(), key=lambda q: int(q[0]))), frames=frames)


def write(d, path=DATA):
    from frlg_build import save
    d.update(result(d)); save(d, path)


if __name__ == '__main__':
    how, d = sys.argv[1:], json.loads(DATA.read_text())
    if how[:1] == ['export']: Path(how[1]).write_text(json.dumps(problem(d)))
    elif how[:1] == ['use']:
        best = {p: g['places'] for p, g in json.loads(Path(how[1]).read_text()).items()}; bad = faults(d, best)
        if bad: sys.exit('\n'.join('frlg_place.py: ' + q for q in bad))
        PLACES.write_text('{\n' + ',\n'.join(f'"{p}": {{\n' + ',\n'.join(f'{json.dumps(n, ensure_ascii=False)}: {json.dumps(best[p][n])}' for n in sorted(best[p])) + '}' for p in PARTS) + '\n}\n'); write(d)
    elif how == ['check']: r = result(d); same = all(r[k] == d[k] for k in r); print('same' if same else 'DIFFERENT'); sys.exit(not same)
    elif how: sys.exit(__doc__)
    else: write(d)
