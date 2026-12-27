#!/usr/bin/env python3
"""Can the player fish there: rods.py red|blue|yellow|gold|silver|crystal; exit 1 on a difference.
On every map with a fishing table or water, stand on every tile of land the flood fill reaches, look all four ways and let the game's own check answer
(IsNextTileShoreOrWater, FishFunction.TryFish). The page has to show fishing exactly where one of them says yes. ONLY='Route 4$' limits the maps."""
import sys
ver = sys.argv[1]; sys.argv[1:] = [ver]; G1 = ver in ('red', 'blue', 'yellow')
if G1: import gen1 as T
else: import gen2 as T
sys.path.insert(0, str(T.HERE))
E = T.E; bad = n = 0
if G1:
    from extract import Game; from gen1_reach import Walk; import wild_data
    g = Game(ver); W = Walk(g); seen = W.flood(); key = lambda m: m; table = lambda m: g.has_water(m) or (wild_data.SUPER_ROD_BY_MAP_ID_Y if ver == 'yellow' else wild_data.SUPER_ROD_BY_MAP_ID).get(m)
    wet = lambda m, p: g.cell(m, *p) == 0x14
else:
    from gsc_build import Build; from gsc_reach import Walk
    g = Build(ver); W = Walk(g); seen = W.flood(g.exits()); key = lambda m: T.MAPS[m]['c']; table = lambda m: g.maps[key(m)]['fish'] and any(g.perm(g.coll(key(m), x, y)) == 1 for x in range(g.maps[key(m)]['w'] * 2) for y in range(g.maps[key(m)]['h'] * 2))
    wet = lambda m, p: g.perm(g.coll(key(m), *p)) == 1
tiles = {}
for m, p in seen: tiles.setdefault(m, []).append(tuple(p))
for m, mp in T.DO.items():
    e = mp['e'].get(ver, {}); page = bool(mp.get('water') or any(e.get('r') or [])) if G1 else bool(e.get('r')); land = sorted(p for p in tiles.get(key(m), []) if not wet(m, p))
    if not (page or table(m)): continue
    if page: land = [p for p in land if any(W.wets(key(m), p))] + land      # those the build counts on come first: one yes is enough
    yes = None; last = None
    if not G1 and land: T.enter(m, *land[0])
    for p in land:
        if G1: E.enter(m, *p)
        else:
            E.put('wPlayerMapX', p[0] + 4); E.put('wPlayerMapY', p[1] + 4); E.put('wPlayerState', 0); assert E.call('GetMovementPermissions')
        for d in (0, 4, 8, 12):
            n += 1
            if G1: E.M[E.W['wSpritePlayerStateData1FacingDirection']] = d; assert E.call('_GetTileAndCoordsInFrontOfPlayer', irq=False); assert E.call('IsNextTileShoreOrWater', irq=False); hit = bool(E.r.F & 0x10) == (ver == 'yellow')      # Yellow turned the carry round
            else: E.put('wPlayerDirection', d); E.randoms(255); assert E.call('FishFunction.TryFish'); hit = E.r.A != 3
            if hit: yes = (p, {0: 'down', 4: 'up', 8: 'left', 12: 'right'}[d]); break
        if yes: break
    good = bool(yes) == page; bad += not good
    print(ver, 'ok  ' if good else 'DIFF', mp['n'], '| page:', 'fishing' if page else 'none', '| game:', yes or f'nowhere, {len(land)} tiles', flush=True)
print(ver, n, 'looks', bad, 'different'); sys.exit(bool(bad))
