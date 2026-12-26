#!/usr/bin/env python3
"""Wherever the page has fishing, surfing, grass, trees or rocks there is a tile for it a player can get to: python3 tests/water_reach.py
Fishing: standing on land (not surfing) in front of water. Flood fill of gen1_reach.py and gsc_reach.py, which rest on the collision data of the ROM."""
import json, sys
from pathlib import Path
H = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(H)); bad = []; n = 0
import gen1_reach, gsc_reach
from extract import Game
from gsc_build import Build
KEEP = {('gen1', 'Route 4'), ('gen1', 'Cerulean Cave 2F'), ('gen1', 'Route 14'), ('gen1', 'Route 16'), ('gen1', 'SS Anne Bow'), ('gen1', 'Silph Co 1F')} | {('gen2', n) for n in ('Cerulean City', 'Goldenrod City', 'National Park', 'National Park (Bug Contest)', 'Route 4', 'Route 14', 'Route 16', 'Route 18', 'Whirl Island SE', 'Slowpoke Well B1F')}      # tables of the ROM without a place to use them; on the page until delta decides (notes/audit-2.md)
STEP = ((0, 1), (0, -1), (-1, 0), (1, 0))
rocks = lambda g, m: 'SmashableRock' if any('SMASHABLE_ROCK' in l or 'SPRITE_ROCK,' in l for q in g.asm[m].values() for l in q) else ''
for f, ver in (('gen1/data/rb', 'red'), ('gen1/data/y', 'yellow'), ('gen2/data/gs', 'gold'), ('gen2/data/c', 'crystal')):
    D = json.loads((H / f'site/{f}.json').read_text())['maps']; two = 'gen2' in f
    if two: g = Build(ver); W = gsc_reach.Walk(g); seen = W.flood(g.exits()); wet = lambda m, p: g.coll(m, *p) is not None and g.perm(g.coll(m, *p)) == 1; key = lambda i: D[i]['c']
    else: g = Game(ver); W = gen1_reach.Walk(g); seen = W.flood(); wet = lambda m, p: g.cell(m, *p) == 0x14 and g.maps[m]['tsid'] in W.water; key = int
    tiles = {}
    for m, p in seen: tiles.setdefault(m, set()).add(tuple(p))
    for i, M in D.items():
        m = key(i); T = tiles.get(m, set()); land = {p for p in T if not wet(m, p)}; water = T - land; shore = {p for p in land if any(wet(m, (p[0] + a, p[1] + b)) for a, b in STEP)}
        for v, e in M['e'].items():
            fish = any(e['r']) if e.get('r') else False; surf = e.get('s') and e['s'][0] and e['s'][1]
            if fish or not two and M.get('water'): n += 1; shore or bad.append((v, M['n'], 'fishing, nowhere to stand in front of water', 'water at all' if any(wet(m, (x, y)) for x in range(M['w'] * 2) for y in range(M['h'] * 2)) else 'no water'))
            if surf: n += 1; water or bad.append((v, M['n'], 'surfing, no water in reach'))
            if two:
                if e.get('tree') and 'hb' in M: n += 1; M['hb'] or bad.append((v, M['n'], 'Headbutt, no tree'))
        if two and shore and not any(e.get('r') for e in M['e'].values()): print('  note: water in reach without fishing on the page', ver, M['n'])
        if two and any(e.get('rock') for e in M['e'].values()):
            n += 1
            if 'SmashableRock' not in rocks(g, m): bad.append((ver, M['n'], 'Rock Smash, no rock'))
known = [b for b in bad if (('gen2' if b[0] in ('gold', 'silver', 'crystal') else 'gen1'), b[1]) in KEEP]; new = [b for b in bad if b not in known]
for b in known: print('known', *b)
for b in new: print('DIFF', *b)
print(n, 'tables', len(known), 'known', len(new), 'different'); sys.exit(bool(new))
