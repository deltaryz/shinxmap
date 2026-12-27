#!/usr/bin/env python3
"""What becomes of a Pokemon that stands on a map when its battle ends: ends.py red|blue|yellow|gold|silver|crystal [NAME ...]; exit 1 when the page says something else.
Each one is met three times: won, lost up to the blackout, and run from. Then the map is loaded again from what the game has kept, and the test looks whether it is still there.
The page has to say: gone every time "One battle only, disappears after"; there after a loss, gone after a win and after running "One battle only, unless lost"
("One battle each" for the floor traps); gone only after a win "Gone once caught or beaten". Where the game lets nobody run, running does not count."""
import sys
ver, only = sys.argv[1], [q.lower() for q in sys.argv[2:]]; G1 = ver in ('red', 'blue', 'yellow'); sys.argv[1:] = [ver]
if G1: import gen1 as T
else: import gen2 as T
E = T.E; HOW = ('win', 'lose', 'run'); bad = n = 0
mode, hp, foe = ('wIsInBattle', 'wBattleMonHP', 'wEnemyMonHP') if G1 else ('wBattleMode', 'wBattleMonHP', 'wEnemyMonHP')
def low(*names):
    """1 HP left"""
    for w in names: E.put(w, 0); E.get(w, 1) > 1 and E.put(w, 1, 1)
def finish(how, limit=9000):
    """from the start of the battle to well after its end; False when it does not end, None when the game never let the player out of it"""
    calm = 0; lost = left = False
    for j in range(limit):
        b = E.get(mode); lost |= G1 and b == 255
        if b in (1, 2) and not lost:
            calm = 0
            if j % 4 == 0 and E.get(foe) + E.get(foe, 1):
                if how == 'win': low(foe)
                elif how == 'lose':
                    if E.get(hp) + E.get(hp, 1): low(hp, 'wPartyMon1HP')
                    for z in range(4): E.put('wEnemyMonMoves', 129, z)      # Swift never misses
                    E.put('wBattleMonMoves', 150)                          # Splash
            if how != 'run': T.mash(j)
            elif j % 17 == 0: E.pb.button(('b', 'b', 'down', 'right', 'a')[j // 17 % 5], 5)      # an odd, slow beat: a quick one can fall into step with the menu and miss RUN for ever
        else: calm += 1; left = True; T.mash(j, ('b',))                    # B: an A could talk to the one who is still there
        E.tick()
        if calm > 1500: return True
    return False if left else None
def meet1(m, q):
    for kind in (0, 1, 2, 3, 4):
        E.enter(m, *T.spot(m, q['x'], q['y']), setup=lambda: (T.ready(kind, q['k'], T.MAPS[m]), T.setkey(q['k'], False)), ready=False); E.settle()
        if q.get('h') == 'Pok\u00e9 Flute': T.setkey('e1166' if m == 23 else 'e1224')
        else: d = {(0, -1): 'up', (0, 1): 'down', (1, 0): 'right', (-1, 0): 'left'}.get((q['x'] - E.get('wXCoord'), q['y'] - E.get('wYCoord')), 'up'); E.pb.button_press(d); E.tick(12); E.pb.button_release(d); E.tick(10)
        for j in range(1500):
            T.mash(j); E.tick()
            if E.get('wIsInBattle') == 1 and E.get(foe) + E.get(foe, 1): return T.R.dex[E.get('wEnemyMonSpecies2')], E.get('wEnemyMonLevel')
def meet2(m, q):
    k = q['k']; c = T.MAPS[m]['c']; hit = lambda *_: E.get('wBattleMode') == 1 and (E.get('wEnemyMonSpecies'), E.get('wEnemyMonLevel')) == (T.DEX[q['n']], q['l'])
    def bring():
        if k[0] == 'e': T.setkey(k, False)
        for n in ('SQUIRTBOTTLE', 'RAINBOW WING', 'SILVER WING', 'CLEAR BELL', 'GS BALL'):
            if n in T.ITEMNO: i = E.get('wNumKeyItems'); E.put('wNumKeyItems', T.ITEMNO[n], i + 1); E.put('wNumKeyItems', 255, i + 2); E.put('wNumKeyItems', i + 1)
    if q.get('h') == 'Floor trap' or q['n'] == 'Suicune':
        if q['n'] == 'Suicune': d = T.HEAD(m)['warp'][0]; T.enter(m, d[0], d[1], setup=bring)          # the first scene of the map: he comes
        else: T.enter(m, q['x'], q['y'] - 1, setup=bring); E.pb.button_press('down')
        for i in range(3000):
            if i == 20: E.pb.button_release('down')
            if i > 40: T.mash(i)
            E.tick()
            if hit() and E.get(foe) + E.get(foe, 1): return True
        return False
    def base():
        T.scene(c); bring()
        if q['n'] == 'Celebi': T.setkey(f"e{T.R.event['EVENT_FOREST_IS_RESTLESS']}")
    return T.seek(m, (q['x'], q['y'] + (q['n'] == 'Snorlax')), hit, base=base, when=[(5, 12)] if 'Friday' in q.get('h', '') else [(1, 12)], limit=40, frames=2400, flute=q['n'] == 'Snorlax') is not None
def objects():
    """tiles with somebody on them"""
    if G1: return set(T.sprites().values())
    return {(E.get('wObjectStructs', 40 * i + 16) - 4, E.get('wObjectStructs', 40 * i + 17) - 4) for i in range(1, 13) if E.get('wObjectStructs', 40 * i)}
def hidden1(m, q):
    """the bit that takes the sprite off the map, by the game's own list"""
    i = next(i for i, o in enumerate(T.R.header[m]['objs'], 1) if (o['x'], o['y']) == (q['x'], q['y'])); p = T.R.sym['ToggleableObjectStates']; j = 0
    while T.R.rom[p] != 255:
        if (T.R.rom[p], T.R.rom[p + 1]) == (m, i): return f'o{j}' in T.flags()
        p += 3; j += 1
def after(m, q):
    """is it there when the player comes back"""
    kept = E.base; E.base = E.save(); fl = T.flags()
    try:
        if G1: return not hidden1(m, q)
        if q.get('h') == 'Floor trap' or q['k'][0] == 'x' and q['n'] != 'Celebi': return q['k'] not in fl
        if q['n'] == 'Celebi': return f"e{T.R.event['EVENT_FOREST_IS_RESTLESS']}" in fl and T.ITEMNO['GS BALL'] in E.bytes('wNumKeyItems', 26, 1)      # both are needed to start it
        if q['n'] == 'Suicune': return q['k'] not in fl
        T.enter(m, *T.spot(m, q['x'], q['y'])[:2]); E.tick(30); return (q['x'], q['y']) in objects()
    finally: E.base = kept
def verdict(r):
    if r['win'] is not False: return None
    if r['lose'] is False: return 'One battle only, disappears after' if not r['run'] else None
    return 'Gone once caught or beaten' if r['run'] else 'One battle only, unless lost'
for m, mp in T.MAPS.items():
    for q in mp.get('pm', []):
        if q['t'] != 'wild' or not T.mine(q) or 'every week' in q.get('h', '') or only and q['n'].lower() not in only: continue
        r = {}; says = mp.get('mi', {}).get(q['k'], [0, ''])[1]
        for how in HOW:
            met = (meet1 if G1 else meet2)(m, q)
            if not met or G1 and met != (T.D['dex'][q['n']], q['l']): r[how] = 'not met'; continue
            done = finish(how, 9000 if how != 'run' else 4500)
            r[how] = after(m, q) if done else None if how == 'run' and done is None and E.get(hp) + E.get(hp, 1) else 'no end'      # None: RUN again and again, and still the same battle
        if r.get('run') is None and 'run' in r: v = verdict({**r, 'run': False})
        else: v = verdict(r) if not any(isinstance(z, str) for z in r.values()) else None
        n += 1; good = v == says.replace('One battle each', 'One battle only') and v is not None; bad += not good
        say = {True: 'still there', False: 'gone', None: 'cannot run'}; print(ver, 'ok  ' if good else 'DIFF', mp['n'], q['n'], q['l'], (q['x'], q['y']), {h: say.get(z, z) for h, z in r.items()}, '| page:', says, '| game:', v, flush=True)
print(ver, n, 'Pokemon', bad, 'different'); sys.exit(bool(bad))
