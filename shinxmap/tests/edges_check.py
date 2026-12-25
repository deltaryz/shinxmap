#!/usr/bin/env python3
"""Every map edge marker of both generations: on a tile the player can reach, over a border he can really cross, the same on both sides.
Markers with a note (no way across) are only counted."""
import json, sys
from collections import deque
from pathlib import Path
H = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(H))
import gen1_reach, gsc_reach
from extract import Game
from gsc_build import Build
OPP = dict(N='S', S='N', E='W', W='E'); bad = 0
for v, f, ver in (('rb', 'gen1', 'red'), ('y', 'gen1', 'yellow'), ('gs', 'gen2', 'gold'), ('c', 'gen2', 'crystal')):
    maps = json.loads((H / f'site/{f}/data/{v}.json').read_text())['maps']; n = notes = 0
    if f == 'gen1': g = Game(ver); W = gen1_reach.Walk(g); seen = W.flood(); key = int
    else: g = Build(ver); W = gsc_reach.Walk(g); seen = W.flood(g.exits()); key = lambda i: maps[str(i)]['c']
    for i, m in maps.items():
        for e in m['m']:
            if e['k'] != 'edge': continue
            t, x, y = e['d'][0]; a, b, d = tuple(e['c'][0]), (x, y), e['dir']
            twin = [q for q in maps[str(t)]['m'] if q['k'] == 'edge' and q['dir'] == OPP[d] and str(q['d'][0][0]) == str(i)]
            ok = len(twin) == 1 and tuple(twin[0]['c'][0]) == b and tuple(twin[0]['d'][0][1:]) == a and ('n' in twin[0]) == ('n' in e) and W.beside(key(i), a, d) == (key(t), b)
            if 'n' in e: notes += 1
            else: ok = ok and (key(i), a) in seen and (key(t), b) in seen and (W.crosses(key(i), a, d, key(t), b) or W.crosses(key(t), b, OPP[d], key(i), a))
            n += 1; bad += not ok
            if not ok: print('FAIL', v, m['n'], d, a, b)
    print(v, n, 'edges,', notes, 'with a note')
print('FAIL' if bad else 'PASS every edge marker is on the way across'); sys.exit(bool(bad))
