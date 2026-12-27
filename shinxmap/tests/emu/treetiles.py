#!/usr/bin/env python3
"""Is there a tree for Headbutt: treetiles.py gold|silver|crystal; exit 1 on a difference.
On every map with a headbutt table, stand on every tile the flood fill reaches, on land or on water, look all four ways and let the game's own check answer
(GetFacingTileCoord, CheckHeadbuttTreeTile, as in TryHeadbuttFromMenu). The page has to show the table exactly where one of them says yes. ONLY='Route 45' limits the maps."""
import sys
ver = sys.argv[1]; sys.argv[1:] = [ver]
import gen2 as T
sys.path.insert(0, str(T.HERE))
from gsc_build import Build; from gsc_reach import Walk
E = T.E; bad = n = 0; g = Build(ver); W = Walk(g); seen = W.flood(g.exits()); wild = g.wild(); tiles = {}
for m, p in seen: tiles.setdefault(m, []).append(tuple(p))
for m, mp in T.DO.items():
    c = mp['c']; page = 'tree' in mp['e'].get(ver, {})
    if not page and 'tree' not in wild.get(c, {}): continue
    L = sorted(tiles.get(c, [])); near = {(x + a, y + b) for x, y in mp.get('hb', []) for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0))}
    L.sort(key=lambda p: p not in near); yes = None; T.enter(m, *L[0])                  # beside a tree of the page first: one yes is enough
    for x, y in L:
        E.put('wPlayerMapX', x + 4); E.put('wPlayerMapY', y + 4); assert E.call('GetMovementPermissions')
        for d in (0, 4, 8, 12):
            n += 1; E.put('wPlayerDirection', d); assert E.call('GetFacingTileCoord'); assert E.call('CheckHeadbuttTreeTile', A=E.r.A)
            if E.r.F & 0x80: yes = ((x, y), {0: 'down', 4: 'up', 8: 'left', 12: 'right'}[d]); break
        if yes: break
    good = bool(yes) == page; bad += not good
    print(ver, 'ok  ' if good else 'DIFF', mp['n'], '| page:', 'headbutt' if page else 'none', '| game:', yes or f'no tree, {len(L)} tiles', flush=True)
print(ver, n, 'looks', bad, 'different'); sys.exit(bool(bad))
