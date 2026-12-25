#!/usr/bin/env python3
"""Every map edge marker of both generations: on a tile the player can reach, over a border he can really cross, the same on both sides.
Markers with a note: the border is really closed over its whole length, and the place the note names really is the way: with it the player gets
from one map to the other without a third outdoor map, without it he does not."""
import json, sys
from collections import deque
from pathlib import Path
H = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(H))
import gen1_reach, gsc_build, gsc_reach
from extract import Game
from gsc_build import Build
OPP = dict(N='S', S='N', E='W', W='E'); STEP = dict(N=(0, -1), S=(0, 1), W=(-1, 0), E=(1, 0)); bad = 0


def noted(W, seen, flood, doors, i, t, d, names, inside, size):
    """i, t: maps in the generator's own numbering; names: maps the note names; inside: every map that is not outdoors"""
    w, h = size; rim = [(x, y) for x in range(w) for y in range(h) if not (0 <= x + STEP[d][0] < w and 0 <= y + STEP[d][1] < h)]
    start = [q for q in doors(i) if q in seen]; near = flood(start, {i, t}); over = [p for p in rim if (i, p) in near and (n := W.beside(i, p, d)) and n[0] == t and n in seen and W.crosses(i, p, d, *n)]
    lands = lambda only: any(m == t for m, _ in flood(start, only))
    return bool(names) and not over and lands(inside | {i, t}) and not lands((inside - names) | {i, t})


for v, f, ver in (('rb', 'gen1', 'red'), ('y', 'gen1', 'yellow'), ('gs', 'gen2', 'gold'), ('c', 'gen2', 'crystal')):
    data = json.loads((H / f'site/{f}/data/{v}.json').read_text()); maps, region = data['maps'], data['region']; n = notes = 0
    if f == 'gen1': g = Game(ver); W = gen1_reach.Walk(g); seen = W.flood(); key = int; LINK = {g.ids['TRADE_CENTER'], g.ids['COLOSSEUM']}; flood = lambda s, o: W.flood(s, o); doors = lambda a: [(a, tuple(q[:2])) for q in g.maps[a]['warps']]
    else: g = Build(ver); W = gsc_reach.Walk(g); ex = g.exits(); seen = W.flood(ex); key = lambda i: maps[str(i)]['c']; LINK = gsc_build.LINK | {'POKECENTER_2F'}; flood = lambda s, o: W.flood(ex, s, o); doors = lambda a: [(a, tuple(r['c'])) for r in ex[a] if r['c']]
    for i, m in maps.items():
        for e in m['m']:
            if e['k'] != 'edge': continue
            t, x, y = e['d'][0]; a, b, d = tuple(e['c'][0]), (x, y), e['dir']
            twin = [q for q in maps[str(t)]['m'] if q['k'] == 'edge' and q['dir'] == OPP[d] and str(q['d'][0][0]) == str(i)]
            ok = len(twin) == 1 and tuple(twin[0]['c'][0]) == b and tuple(twin[0]['d'][0][1:]) == a and ('n' in twin[0]) == ('n' in e) and W.beside(key(i), a, d) == (key(t), b)
            if 'n' in e:
                notes += 1; named = {q for q, M in maps.items() if M['n'] in e['n'].split('through ')[1].split(' and ')}; own = {key(q) for q in named}; ok = ok and len(named) >= 1
                inside = {key(q) for q, M in maps.items() if 'rx' not in M and q not in region} - LINK; ok = ok and noted(W, seen, flood, doors, key(i), key(t), d, own, inside, (m['w'] * 2, m['h'] * 2))
            else: ok = ok and (key(i), a) in seen and (key(t), b) in seen and (W.crosses(key(i), a, d, key(t), b) or W.crosses(key(t), b, OPP[d], key(i), a))
            n += 1; bad += not ok
            if not ok: print('FAIL', v, m['n'], d, a, b)
    print(v, n, 'edges,', notes, 'with a note')
print('FAIL' if bad else 'PASS every edge marker is on the way across'); sys.exit(bool(bad))
