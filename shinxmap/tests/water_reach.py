#!/usr/bin/env python3
"""The page lists encounters exactly where a player can meet them: python3 tests/water_reach.py
Fishing: standing on land in front of water (or what the game takes for it), on this map, the next one or the border. Surfing: water in reach. Grass and cave floor,
headbutt trees and rocks: a tile in reach. Flood fill of gen1_reach.py and gsc_reach.py, which rest on the collision data of the ROM; tests/emu/rods.py asks the running games."""
import json, sys
from pathlib import Path
H = Path(__file__).resolve().parents[1]; sys.path[:0] = [str(H), str(H / 'tests/audit')]; bad = []; known = []; n = 0
import gen1_reach, gsc_reach
from common import LEFT_OUT
from extract import Game
from gsc_build import Build
import wild_data as W1
KEEP = set()      # (game, map, kind): found and waiting for a decision
STEP = ((0, 1), (0, -1), (-1, 0), (1, 0)); GRASS2 = (0x08, 0x14, 0x18, 0x28, 0x48, 0x49, 0x4A, 0x4B, 0x4C); ICE = (0x23, 0x2B)      # CheckGrassCollision, CheckIceTile
def ok(good, *what):
    global n; n += 1
    if not good: (known if what[:3] in KEEP else bad).append(what)
for f, ver in (('gen1/data/rb', 'red'), ('gen1/data/rb', 'blue'), ('gen1/data/y', 'yellow'), ('gen2/data/gs', 'gold'), ('gen2/data/gs', 'silver'), ('gen2/data/c', 'crystal')):
    D = json.loads((H / f'site/{f}.json').read_text())['maps']; two = 'gen2' in f; tiles = {}; out = {'fishing': set(), 'rock smash': set(), 'headbutt': set()}
    if two: g = Build(ver); W = gsc_reach.Walk(g); seen = W.flood(g.exits()); rom = g.wild()
    else: g = Game(ver); W = gen1_reach.Walk(g); seen = W.flood(); sup = W1.SUPER_ROD_BY_MAP_ID_Y if ver == 'yellow' else W1.SUPER_ROD_BY_MAP_ID
    for m, p in seen: tiles.setdefault(m, set()).add(tuple(p))
    for i, M in D.items():
        m = M['c'] if two else int(i); T = tiles.get(m, set()); e = M['e'].get(ver, {}); name = M['n']; at = (lambda p: g.coll(m, *p)) if two else (lambda p: g.cell(m, *p))
        wet = (lambda p: g.perm(at(p)) == 1) if two else (lambda p: at(p) == 0x14); water = {p for p in T if wet(p)}; land = T - water; can = W.fishing(m, {(m, p) for p in land})
        inside = [(x, y) for y in range(M['h'] * 2) for x in range(M['w'] * 2)]
        table = g.maps[m]['fish'] and any(map(wet, inside)) if two else g.has_water(m) or sup.get(m)
        page = bool(e.get('r') or e.get('sr')) if two else bool(M['water'] or e['r'])
        ok(page == bool(table and can), ver, name, 'fishing', 'page' if page else 'not on the page', 'a place to fish' if can else 'nowhere to cast a rod from')
        if table and not page: out['fishing'].add(name)
        for k in ('s', 'ss'):
            if e.get(k) and e[k][0]: ok(any(at(p) == 0x29 or M.get('cave') for p in water) if two else water, ver, name, 'surfing', 'no water in reach')
        if two:
            rate = e.get('sg') or e.get('g') and any(q[0] for q in e['g']); ground = any((M['cave'] or at(p) in GRASS2) and at(p) not in ICE for p in land)
            if 'tree' in rom.get(m, {}):
                r = W.trees(m, {(m, p) for p in T}); ok(r == ('tree' in e), ver, name, 'headbutt', 'tree in reach' if r else 'no tree')
                if 'tree' not in e: out['headbutt'].add(name)
                else: [ok(any((x + a, y + b) in T for a, b in STEP), ver, name, 'marked tree', (x, y), 'out of reach') for x, y in M['hb']]
            if 'rock' in rom.get(m, {}):
                r = bool(W.rocks(m, {(m, p) for p in T})); ok(r == ('rock' in e), ver, name, 'rock smash', 'rock in reach' if r else 'no rock')
                if 'rock' not in e: out['rock smash'].add(name)
        else:
            t = g.maps[m]; gt = t['ts']['grass_tile']; rate = e['g'][0]; ground = any(t['tiles'][y * 2 + 1][x * 2 + 1] == gt or m >= 0x25 and t['tsid'] != 3 for x, y in land)
        if rate: ok(ground, ver, name, 'grass or floor', 'no tile in reach')
    for k, v in out.items(): ok(v == LEFT_OUT[ver].get(k, set()), ver, 'the list of what is left out', k, sorted(v ^ LEFT_OUT[ver].get(k, set())))
    print(ver, 'left out:', {k: sorted(v) for k, v in out.items() if v})
for b in known: print('known', *b)
for b in bad: print('DIFF', *b)
print(n, 'checks', len(known), 'known', len(bad), 'different'); sys.exit(bool(bad))
