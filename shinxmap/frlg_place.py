"""Where the interiors of FireRed stand around its outdoor maps, for site/gen3/frlg.

    python3 frlg_place.py                          # works the places out again, writes them into site/gen3/frlg/data/frlg.json and .gz
    python3 frlg_place.py check                    # only looks: are the places in the file the ones worked out here?
    python3 frlg_place.py export PROBLEM.json      # the Sevii Islands, for solve_interiors.py
    python3 frlg_place.py use BEST.json            # its answer, or the one of frlg_mirror.py: checked, kept in frlg_places.json and written into the map file

Kanto stands as on the Gen 1 page (delta, 12-31). The outdoor maps of FireRed are those of Red and Blue, 1.2 times as wide and 1 / .9 times as high, so every interior has a place there that
corresponds to its own on that page. INSIDE: how the maps of a block stand, with the order and direction of Gen 1. BIG: where the large blocks stand, by hand; frlg_mirror.py finds the places of
the others around them, as near to those of Gen 1 as they fit. FireRed's houses are larger, so not each of them can have its own: frlg_mirror.py report.
The Sevii Islands are not in Gen 1: they are packed by solve_interiors.py, near their doors, in limits of their own, and move as one piece when BORDER moves.
Blocks of two maps without an entry stand side by side in their frame, under the name of the first map. In frlg.json a map counts in tiles, in Gen 1 and 2 in blocks of 2 x 2."""
import json, sys
from pathlib import Path

import numpy as np

import interiors as I
from frlg_exits import FAR, LINK

DATA = I.SITE / 'gen3/frlg/data/frlg.json'; PLACES = Path(__file__).resolve().parent / 'frlg_places.json'      # {part: {block: [x, y]}}; 'sevii frames': each map of its large blocks; 'kanto below': Pokemon Centers whose floors stand below each other
PARTS = ('kanto', 'sevii'); BORDER = 524                     # the first column of tiles that belongs to the Sevii square. Its places in frlg_places.json count from here
for t in (I.MOVE, I.FIRST, I.INSIDE, I.APART): t[3] = []


def column(*names): return [[n] for n in names]
def grid(names, wide): return [names[i:i + wide] for i in range(0, len(names), wide)]


# ---------------------------------------------------------------- by hand: the blocks of Kanto as Gen 1 has them
# rows of maps from the top down, two tiles apart; or (map, x, y) for each. A map of the overworld in a block (the areas of the Safari Zone, Viridian Forest) stays where frlg_build.py has it: the block follows it
ROOMS = lambda f, n: [f'SS Anne {f} Room {i + 1}' for i in range(n)]
INSIDE = [
    [["Lance's Room"], ["Agatha's Room", "Bruno's Room"], ['Indigo Plateau Pokémon Center 1F', "Lorelei's Room"], ["Champion's Room", 'Hall of Fame', 'Indigo Plateau Pokémon Center 2F']],
    column('Victory Road 1F', 'Victory Road 2F', 'Victory Road 3F'),
    [['Mt Moon B2F', 'Mt Moon 1F'], ['Mt Moon B1F']],
    [('Rocket Hideout B3F', 0, 0), ('Rocket Hideout B2F', 26, 0), ('Rocket Hideout B1F', 60, 0), ('Rocket Hideout B4F', 0, 29), ('Game Corner', 26, 29), ('Rocket Hideout Elevator', 46, 29)],
    [['Celadon Mansion 1F', 'Celadon Mansion 2F', 'Celadon Mansion 3F', 'Celadon Mansion Roof', 'Celadon Mansion Roof House']],
    [['Cerulean Cave B1F', 'Cerulean Cave 1F', 'Cerulean Cave 2F']],
    column('Celadon Mart Elevator', 'Celadon Mart 1F', 'Celadon Mart 2F', 'Celadon Mart 3F', 'Celadon Mart 4F', 'Celadon Mart 5F', 'Celadon Mart Roof'),
    [('Silph Co 1F', 0, 0), ('Silph Co 2F', 38, 0), ('Silph Co 3F', 0, 24), ('Silph Co 4F', 38, 24), ('Silph Co 5F', 0, 48), ('Silph Co 6F', 38, 48), ('Silph Co Elevator', 71, 48),
     ('Silph Co 7F', 0, 72), ('Silph Co 8F', 33, 72), ('Silph Co 9F', 0, 93), ('Silph Co 10F', 33, 93), ('Silph Co 11F', 52, 93)],
    column('Rock Tunnel B1F', 'Rock Tunnel 1F'),
    [['SS Anne B1F'], *grid(ROOMS('B1F', 5), 3), ['SS Anne 1F'], *grid(ROOMS('1F', 7), 4), ['SS Anne 2F'], *grid(ROOMS('2F', 6), 3), ['SS Anne 3F'], ['SS Anne Bow', "SS Anne Captain's Room"], ['SS Anne Kitchen'], ['Vermilion Dock']],
    column("Mr Fuji's House", *(f'Pokémon Tower {i}F' for i in range(1, 8))),
    column('Seafoam Islands B4F', 'Seafoam Islands B3F', 'Seafoam Islands B2F', 'Seafoam Islands B1F', 'Seafoam Islands 1F'),
    [('Pokémon Mansion B1F', 0, 0), ('Pokémon Mansion 1F', 40, 0), ('Pokémon Mansion 2F', 0, 37), ('Pokémon Mansion 3F', 40, 37)],
    [['Cinnabar Lab', 'Cinnabar Lab Fossil Room', 'Cinnabar Lab Research Room', 'Cinnabar Lab Trade Room']],
    [('Safari Zone North', 50, 0), ('Safari Zone North Rest House', 109, 0), ('Safari Zone Secret House', 0, 17), ('Safari Zone West Rest House', 15, 17), ('Safari Zone East Rest House', 149, 17),
     ('Safari Zone West', 0, 30), ('Safari Zone Center', 53, 42), ('Safari Zone East', 109, 30), ('Safari Zone Gate', 74, 80), ('Safari Zone Center Rest House', 85, 80)],
    [('Viridian Forest', 0, 0), ('Viridian Forest North Gate', 0, 71), ('Viridian Forest South Gate', 22, 71)],
    column('Museum 1F', 'Museum 2F'), column("Player's House 1F", "Player's House 2F"), column('Route 11 Gate 1F', 'Route 11 Gate 2F'), column('Route 12 Gate 1F', 'Route 12 Gate 2F')]

# the large blocks, in tiles from the corner of Pallet Town and all that hangs on it (KANTO in frlg_build.py): Indigo Plateau stands at 0, 10
BIG = {"Lance's Room": (-45, 0), 'Victory Road 1F': (-53, 83), 'Mt Moon B2F': (82, -34), 'Rocket Hideout B3F': (182, -32), 'Celadon Mansion 1F': (182, 25), 'Cerulean Cave B1F': (138, 95), 'Power Plant': (333, 72),
       'Celadon Mart Elevator': (158, 184), 'Silph Co 1F': (180, 175), 'Rock Tunnel B1F': (410, -12), 'SS Anne B1F': (410, 72), "Mr Fuji's House": (482, 118), "Diglett's Cave": (-42, 216),
       'Seafoam Islands B4F': (92, 251), 'Pokémon Mansion B1F': (-20, 329), 'Cinnabar Lab': (62, 402),
       'Underground Path N-S': (292, 242), 'Underground Path W-E': (302, 261)}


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
        s.blocks = [g for g in blocks if mine[tuple(g)] == part]; have = places().get(part, {}) if stored else {}
        if part == 'kanto': s.mirror(have)
        else:
            s.used[:, :I.ROOM + BORDER] = True; kept = places().get('sevii frames', {})
            for g in list(s.blocks):                         # the large blocks stand where they stood when this side was packed. Without that part of the file they look for a place again
                if len(g) > 2 and kept: l = [(i, *kept[s.m[i]['n']]) for i in g]; x0, y0 = min(q[1] for q in l), min(q[2] for q in l); s.put(g, s.wide([(i, x - x0, y - y0) for i, x, y in l]), x0 + BORDER, y0)
            s.rest()
            for g, (_, _, w, h) in s.loose().items():
                if have: x, y = have[s.name(g)]; s.done[g] = (x + BORDER, y, w, h); s.at.update({i: (x + BORDER + a, y) for i, a in s.row(g)})
        if part != 'kanto' or have: s.place = dict(s.at); s.check()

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

    # ---------------------------------------- Kanto
    def mirror(s, have):
        """every block of Kanto: self.piece {name: (w, h, [(map, x, y)])}, and where it stands, from frlg_places.json"""
        s.piece, left, by, below = {}, {i for g in s.blocks for i in g}, {i: g for g in s.blocks for i in g}, set(places().get('kanto below', []))
        for l in INSIDE:
            if isinstance(l[0], list):
                y, q = 0, []
                for row in l:
                    x = 0
                    for n in row: q.append((n, x, y)); x += s.size[s.by[n]][0] + I.GAP
                    y += max(s.size[s.by[n]][1] for n in row) + I.GAP
                l = q
            l = [(s.by[n], x, y) for n, x, y in l]; inn = {i for i, _, _ in l} - s.out; assert inn <= left and all(set(by[i]) <= inn for i in inn), f'INSIDE does not name every map of this block: {[s.m[i]["n"] for i in inn]}'
            left -= inn; s.piece[s.m[l[0][0]]['n']] = s.wide(l)
        for g in s.blocks:
            if set(g) <= left: n = s.name(g); s.piece[n] = s.wide(s.under(g) if n in below else [(i, x, 0) for i, x in s.row(g)]); left -= set(g)
        assert not left; s.blocks = []
        for n, (w, h, l) in s.piece.items():
            fixed = {(s.at[i][0] - x, s.at[i][1] - y) for i, x, y in l if i in s.out}
            if fixed: assert len(fixed) == 1, f'the outdoor maps in the block of {n} stand another way than in INSIDE'
            at = fixed.pop() if fixed else have.get(n)
            if at: s.stand(n, *at)
        if have: assert set(have) == set(s.piece) - s.tied(), f'frlg_places.json has other blocks: {sorted(set(have) ^ (set(s.piece) - s.tied()))}'

    def under(s, g): l = [i for i, _ in s.row(g)]; return [(i, 0, sum(s.size[q][1] + I.GAP for q in l[:n])) for n, i in enumerate(l)]      # its maps from the top down
    def wide(s, l): return max(x + s.size[i][0] for i, x, _ in l), max(y + s.size[i][1] for i, _, y in l), l
    def tied(s): return {n for n, (_, _, l) in s.piece.items() if any(i in s.out for i, _, _ in l)}
    def stand(s, n, x, y): w, h, l = s.piece[n]; s.done[tuple(i for i, _, _ in l)] = (x, y, w, h); s.at.update({i: (x + a, y + b) for i, a, b in l})

    def wrong(s):
        """what is wrong with the places of Kanto: the padding, the room for the names"""
        box = {s.m[g[0]]['n']: (g, b) for g, b in s.done.items()}; own = {i: n for n, (g, _) in box.items() for i in g}; bad = [f'{n} has no place' for n in set(s.piece) - set(box)]; l = sorted(box)
        tag = {i: (s.at[i][0] - I.label(s, i), s.at[i][1], s.size[i][0] + 2 * I.label(s, i), 2) for i in own if i not in s.out}; t = sorted(tag)
        for k, a in enumerate(l):
            bad += [f'{a} and {b} are too near' for b in l[k + 1:] if I.meets(box[a][1], box[b][1], I.GAP)] + [f'{a} and {s.m[i]["n"]} are too near' for i in s.out if own.get(i) != a and I.meets(box[a][1], (*s.at[i], *s.size[i]), I.GAP)]
            if box[a][1][0] + box[a][1][2] > BORDER - I.GAP: bad.append(f'{a} stands on the side of the Sevii Islands')
        return bad + [f'the names of {s.m[a]["n"]} and {s.m[b]["n"]} meet' for k, a in enumerate(t) for b in t[k + 1:] if own[a] != own[b] and I.meets(tag[a], tag[b])]

    # ---------------------------------------- the Sevii Islands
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
    """as problem() in interiors.py, for the Sevii Islands. x counts from BORDER. Limits: nothing may stand further out than it does now, or than where it would first find room"""
    s = Part(d, 'sevii', False); own = {i: g for g in s.loose() for i in g}; off = {i: x for g in s.loose() for i, x in s.row(g)}; b = [(*at[i], *s.size[i]) for at in (s.at, Part(d, 'sevii').at) for i in at if at[i][0] >= BORDER]; frames = [q for k, q in s.done.items() if len(k) > 2]
    x0, y0, x1, y1 = min(q[0] for q in b), min(q[1] for q in b), max(q[0] + q[2] for q in b), max(q[1] + q[3] for q in b); left = lambda q: [q[0] - BORDER, *q[1:]]
    g = dict(files=['frlg'], gap=I.GAP, bounds=[left([max(x0, BORDER), y0, x1 - BORDER, y1])], walls=[[left([*s.at[i], *s.size[i]]) for i in sorted(s.out)] + [left(q) for q in frames]],
             names=[[left([s.at[i][0] - I.label(s, i), s.at[i][1], s.size[i][0] + 2 * I.label(s, i), 2]) for i in sorted(s.at) if i not in own and i not in s.out]], items=[])
    items = {q: dict(name=s.name(q), size=[w, h], label=max(I.label(s, i) for i in q), files=[0], lines=[], was=[x - BORDER, y]) for q, (x, y, w, h) in s.loose().items()}
    for a, x, y, b, u, w in s.lines():
        if own.get(a, 0) == own.get(b, 1): continue
        if a in own and b in own: items[own[a]]['lines'].append([0, x + off[a], y, s.name(own[b]), u + off[b], w]); continue
        if b in own: a, x, y, b, u, w = b, u, w, a, x, y
        if a in own: items[own[a]]['lines'].append([0, x + off[a], y, s.at[b][0] + u - BORDER, s.at[b][1] + w])
    g['items'] = sorted(items.values(), key=lambda q: q['name']); return {'sevii': g}


def faults(d, best):
    was = I.problem; I.problem = lambda: problem(d)
    try: return I.faults(best)
    finally: I.problem = was


def result(d):
    inn, frames, boxes, bad = {}, [], [], []
    for s in layouts(d).values():
        r = s.result(); inn.update(r['inn']); frames += r['frames']; boxes += [(s.m[i]['n'], (*s.at[i], *s.size[i])) for i in s.at if i not in s.out or s.part == 'kanto']
        if s.part == 'kanto': bad += s.wrong()
    bad += [f'{a} and {b} overlap' for n, (a, p) in enumerate(boxes) for b, q in boxes[n + 1:] if I.meets(p, q)]; assert not bad, '\n'.join(bad)
    return dict(inn=dict(sorted(inn.items(), key=lambda q: int(q[0]))), frames=frames)


def write(d, path=DATA):
    from frlg_build import save
    d.update(result(d)); save(d, path)


if __name__ == '__main__':
    how, d = sys.argv[1:], json.loads(DATA.read_text())
    if how[:1] == ['export']: Path(how[1]).write_text(json.dumps(problem(d)))
    elif how[:1] == ['use']:
        new = json.loads(Path(how[1]).read_text()); best = {p: g['places'] for p, g in new.items()}; best.update({'kanto below': g['below'] for g in new.values() if 'below' in g}); bad = faults(d, best) if 'sevii' in best else []
        if bad: sys.exit('\n'.join('frlg_place.py: ' + q for q in bad))
        was = PLACES.read_text(); best = {**places(), **best}; q = lambda v: json.dumps(v, ensure_ascii=False)
        PLACES.write_text('{\n' + ',\n'.join(f'"{p}": ' + ('{\n' + ',\n'.join(f'{q(n)}: {q(v[n])}' for n in sorted(v)) + '}' if isinstance(v, dict) else q(v)) for p, v in best.items()) + '\n}\n')
        try: write(d)
        except AssertionError as e: PLACES.write_text(was); sys.exit(f'frlg_place.py: {e}')
    elif how == ['check']: r = result(d); same = all(r[k] == d[k] for k in r); print('same' if same else 'DIFFERENT'); sys.exit(not same)
    elif how: sys.exit(__doc__)
    else: write(d)
