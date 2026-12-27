#!/usr/bin/env python3
"""Second audit, Gen 1: the running game answers, the site's JSON is compared with it.
gen1.py red|blue|yellow PART ... (none: all parts); exit 1 on a difference. What each part does stands at its function.
Needs pyboy in ../.tools/pylib (or on PYTHONPATH), the ROMs and sym/."""
import json, os, re, sys, time
from collections import Counter, defaultdict
from emu1 import Emu, HERE
from common import LEFT_OUT, fold
ver = sys.argv[1]; E = Emu(ver); R, M, r = E.R, E.M, E.r
D = json.loads((HERE / f"site/gen1/data/{'y' if ver == 'yellow' else 'rb'}.json").read_text()); MAPS = {int(k): m for k, m in D['maps'].items()}
DO = {m: q for m, q in MAPS.items() if re.search(os.environ.get('ONLY', ''), q['n'])}      # ONLY='Route 3|Mt Moon': just these maps, to try something
mine = lambda t: t.get('v', ver) == ver
bad, done, notes = [], Counter(), []
def eq(kind, where, rom, site, n=1):
    done[kind] += n
    if rom != site: bad.append((kind, where, 'GAME', rom, 'SITE', site))
def ok(kind, where, cond, what='', n=1):
    done[kind] += n
    if not cond: bad.append((kind, where, what))
name = lambda m: MAPS[m]['n'] if m in MAPS else R.const[m]
FLAG = {'e': ('wEventFlags', 320), 'o': ('wToggleableObjectFlags', 32), 'h': ('wObtainedHiddenItemsFlags', 14), 'c': ('wObtainedHiddenCoinsFlags', 2)}
def flags(): return {f'{k}{q * 8 + i}' for k, (n, l) in FLAG.items() for q, b in enumerate(E.bytes(n, l)) for i in range(8) if b >> i & 1}
def setkey(k, on=True):
    if k[0] in FLAG and k[1:].isdigit(): i = int(k[1:]); a = E.W[FLAG[k[0]][0]] + i // 8; M[a] = M[a] | 1 << i % 8 if on else M[a] & ~(1 << i % 8) & 255
def bag(): return Counter({R.item(E.get('wNumBagItems', 1 + 2 * i)): E.get('wNumBagItems', 2 + 2 * i) for i in range(E.get('wNumBagItems'))})
def give(item, q=1):
    n = E.get('wNumBagItems'); i = item if isinstance(item, int) else R.items.index(item)
    for j, v in ((1 + 2 * n, i), (2 + 2 * n, q), (3 + 2 * n, 255), (0, n + 1)): E.put('wNumBagItems', v, j)
def prepare():
    """a L100 Mewtwo with Surf, fast text, no battle animations: the state every check starts from"""
    E.put('wCurPartySpecies', R.dex.index(150)); E.put('wCurEnemyLevel', 100); E.put('wMonDataLocation', 0x80); E.go('AddPartyMon', {}, E.adr('OverworldLoop')[1]); E.tick(30); assert E.get('wPartyCount') == 1
    for i in range(4): E.put('wPartyMon1Moves', 57 if not i else 0, i); E.put('wPartyMon1PP', 63 if not i else 0, i)
    E.put('wOptions', 0xC1); ver == 'yellow' and E.put('wRivalStarter', 1); E.base = E.save()
prepare()
LOOP = E.adr('OverworldLoop')[1]; STAY = {208: (0, 1), 209: (0, -1), 210: (-1, 0), 211: (1, 0)}
def mash(i, keys=('a',)):
    if i % 6 == 0: E.pb.button(keys[i // 6 % len(keys)], 3)
def sprites(): a = E.W['wSprite01StateData2MapY']; return {i + 1: (M[a + 16 * i + 1] - 4, M[a + 16 * i] - 4) for i in range(E.get('wNumSprites'))}
def at(x, y): return next((i for i, p in sprites().items() if p == (x, y)), None)
def spot(m, x=None, y=None):
    """a tile to stand on, next to x,y if given"""
    h = R.header[m]; W = {q[:2] for q in h['warps']} | {(o['x'], o['y']) for o in h['objs']}; f = lambda a, b: R.cell(m, a, b) in h['walk'] and (a, b) not in W
    for a, b in ((x, y + 1), (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 2)) if x is not None else ():
        if f(a, b): return a, b
    return next(((a, b) for b in range(h['h'] * 2) for a in range(h['w'] * 2) if f(a, b)), (2, 2))
def talk(idx): M[E.W['hTextID']] = idx; E.go('DisplayTextID', {}, LOOP)
def beaten(mp, but=None):
    for t in mp['tr']:
        if mine(t) and t is not but and t['k'][0] == 'e': setkey(t['k'])
def table(slots, total):
    by = defaultdict(lambda: [0, 999, 0])
    for (sp, lv), n in slots.items(): t = by[R.dex[sp]]; t[0] += n; t[1] = min(t[1], lv); t[2] = max(t[2], lv)
    return {k: (round(100 * n / total, 1), str(a) if a == b else f'{a}-{b}') for k, (n, a, b) in by.items()}


def wild():
    """TryDoWildEncounter on every map: on grass, on water and on the bare floor, the largest random number that gives a battle and all 256 values of the one that picks the slot"""
    A = E.W['wTileMap'] + 9 * 20; add, sub = E.W['hRandomAdd'], E.W['hRandomSub']
    for m in [m for m in R.header if m in DO or m not in MAPS and not os.environ.get('ONLY')]:
        E.enter(m, *spot(m))
        if m not in MAPS:
            if E.get('wGrassRate') or E.get('wWaterRate'): notes.append(('wild table on a map the site leaves out', R.const[m]))
            continue
        g = MAPS[m].get('e', {}).get(ver, {}); plain = E.save(); floor, grass = M[A + 8], E.get('wGrassTile'); got = {}
        inside = m >= 0x25 and E.get('wCurMapTileset') != 3
        for kind, tile in (('g', grass), ('s', 0x14), ('floor', floor)):
            if tile == 255 or kind == 'floor' and floor in (grass, 0x14): continue
            E.load(plain)
            def once(a, s):
                M[A + 8] = M[A + 9] = tile; M[add] = a; M[sub] = s; assert E.call('TryDoWildEncounter', irq=False, frames=4), (name(m), kind, a, s)
                return (E.get('wCurPartySpecies'), E.get('wCurEnemyLevel')) if r.F & 0x80 else None
            if not once(0, 0): got[kind] = (0, {}); continue
            lo, hi = 0, 255
            while lo < hi:
                k = (lo + hi + 1) // 2; lo, hi = (k, hi) if once(k, 0) else (lo, k - 1)
            got[kind] = (lo + 1, table(Counter(once(0, s) for s in range(256)), 256))
        for kind in 'gs':
            rate, l = g.get(kind) or [0, []]
            eq('wild', (name(m), kind), got.get(kind) or (got.get('floor') if kind == 'g' and inside else None) or (0, {}), (rate, {D['dex'][q[0]]: (q[1], q[2]) for q in l}), 1 + 3 * len(l))
        if 'floor' in got: eq('wild', (name(m), 'bare floor'), got['floor'][0], (g.get('g') or [0])[0] if inside else 0)


def rods():
    """the code of the three rods with every value of Random: what is on the line"""
    b, a = E.adr('Random')
    for i, v in enumerate((0xF0, E.W['hRandomAdd'] & 255, 0xC9)): M[b, a + i] = v           # Random returns the byte we choose; a value the game refuses never comes back
    got = {}; E.hook('RodResponse', lambda: got.setdefault('v', (r.A, r.C, r.B))); first = True
    for m in DO:
        E.enter(m, *spot(m)); st = E.save(); c = Counter()
        for v in range(256):
            M[E.W['hRandomAdd']] = v
            back = E.call('ReadSuperRodData', frames=2, irq=False)
            c['again' if not back else ((1, r.E, r.D) if r.E else 0) if ver == 'yellow' else (r.E, r.C, r.B) if r.E == 1 else r.E] += 1       # Yellow: kind and level in de
        bite = {k[1:]: n for k, n in c.items() if isinstance(k, tuple)}; l = MAPS[m].get('e', {}).get(ver, {}).get('r', [])
        if name(m) in LEFT_OUT[ver]['fishing']: ok('rods', (name(m), 'left out'), not l and not MAPS[m]['water'], l); continue      # nobody can stand at that water: rods.py
        eq('rods', (name(m), 'super'), table(bite, sum(bite.values())), {D['dex'][q[0]]: (q[1], q[2]) for q in l}, 1 + 3 * len(l))
        if first:
            first = False
            for rod, label in (('old', 'ItemUseOldRod'), ('good', 'ItemUseGoodRod')):
                c = Counter()
                for v in range(256):
                    E.load(st); got.clear(); M[0xFFFF] = 0; M[E.W['hRandomAdd']] = v; E.go(label); r.PC = E.adr(label)[1] + 6       # behind FishingInit (call, jp c), which wants water in front
                    for _ in range(3):
                        E.tick()
                        if got: break
                    c[got.get('v')] += 1
                bite = {k[1:]: n for k, n in c.items() if k and k[0] == 1}
                eq('rods', rod, table(bite, sum(bite.values())), {D['dex'][q[0]]: (q[1], q[2]) for q in D['rods'][rod]}, 6); notes.append((rod + ' rod over all 256 values', {str(k): n for k, n in c.items()}))


BATTLE = {}
def on_party():
    if 'team' in BATTLE or E.get('wIsInBattle') == 1: return
    a = E.W['wEnemyMons']; raw = [bytes(M[a + 44 * i:a + 44 * i + 44]) for i in range(E.get('wEnemyPartyCount'))]
    BATTLE.update(cls=E.get('wTrainerClass'), no=E.get('wTrainerNo'), team=[(R.dex[q[0]], q[33], [R.moves[v] for v in q[8:12] if v]) for q in raw], lone=E.get('wGymLeaderNo'), at=(E.get('wXCoord'), E.get('wYCoord')))
    E.put('wEnemyPartyCount', 1); E.put('wEnemyPartySpecies', 255, 1); M[a + 1] = 0; M[a + 2] = 1       # the rest of the fight is short
def fight(until, limit=9000):
    """press A until the battle is over and the flag is there; every flag that changed"""
    was = flags(); seen = calm = 0
    for i in range(limit):
        mash(i); E.tick()
        if 'team' in BATTLE and E.get('wIsInBattle') == 2: seen = 1
        if seen and E.get('wIsInBattle') == 0:
            calm += 1
            if calm > 900 or calm > 60 and calm % 20 == 0 and until in flags() - was: break
        if not seen and i > 1500: break
    return flags() ^ was
NUM = {fold(R.mon[i]): R.dex[i] for i in range(1, 191) if R.dex[i]}
teams = lambda t: [t['p'], *(q['p'] for q in t.get('re', []))]
same = lambda rom, p: [(d, l, [fold(v) for v in mv]) for d, l, mv in rom] == [(NUM[fold(n)], l, [fold(v) for v in mv]) for n, l, mv in p]
EXTRA = {}
def judge(m, t, diff, how):
    where = (name(m), (t['x'], t['y']), t['c'], t['k'], how); n = 1 + sum(2 + len(p[2]) for p in t['p']); BATTLED[m, t['k']] = 1
    eq('trainers', where + ('class',), fold(R.classes[BATTLE['cls']]).rstrip('0123456789'), fold(t['c']).rstrip('0123456789'))
    ok('trainers', where + ('team',), any(same(BATTLE['team'], p) for p in teams(t)), (BATTLE['team'], teams(t)), n)
    ok('trainers', where + ('flag',), t['k'] in diff, sorted(diff)); EXTRA[m, t['k']] = diff - {t['k']}
    if EXTRA[m, t['k']]: notes.append(('also set', where, sorted(EXTRA[m, t['k']])))
# they come to the player or wait for a step on a certain tile: the map's script starts them, not a talk. Their teams, classes and flags are compared by tests/audit/gen1.py
BATTLED = {}
SCRIPTED = {'e152', 'e1317', 'e1318', 'e35', 'o113' if ver != 'yellow' else 'o115', 'e2305', 'e1856', 'e1935'} | ({'e1402', 'e273', 'e1698', 'e1924', *(f'e{i}' for i in range(667, 673))} if ver == 'yellow' else set())
def trainers():
    """talk to every trainer on his map, let the battle start, read the party the game built, win, and see which flags the win set"""
    E.hook('ReadTrainer.FinishUp', on_party)
    for m, mp in DO.items():
        for t in [t for t in mp['tr'] if mine(t)]:
            BATTLE.clear(); boss = any(tx[1].startswith(('No battle', 'Gone after')) for tx in mp.get('mi', {}).values()) and t['k'] not in mp.get('mi', {})
            E.enter(m, *spot(m, t['x'], t['y']), ready=False)
            if not boss: beaten(mp, t)
            E.settle(); i = at(t['x'], t['y']); where = (name(m), (t['x'], t['y']), t['c'], t['k'])
            if i is None: i = next((j for j, o in enumerate(R.header[m]['objs'], 1) if (o['x'], o['y']) == (t['x'], t['y']) and j in sprites()), None)      # he walks about
            if i is None: ok('trainers', where, False, 'no sprite there'); continue
            if t['k'] == 'o70': E.pb.button_press('up'); E.tick(12); E.pb.button_release('up'); E.tick(10)      # by the button: after a jump into the text the map's script never lets him walk off, and that sets his flag
            else: talk(i)
            diff = fight(t['k'])
            if 'team' not in BATTLE and t['k'] in SCRIPTED: notes.append(('starts by script, not by talking', *where)); continue
            if 'team' not in BATTLE: ok('trainers', where, False, 'no battle by talking'); continue
            judge(m, t, diff, 'talk')
    for m, mp in DO.items():
        for k, (g, tx) in mp.get('mi', {}).items():
            if tx.startswith('No battle after beating'): ok('trainers a Leader ends', (name(m), k), any(k in v for (a, _), v in EXTRA.items() if a == m), 'not set by the Leader')


def sight():
    """stand 1 to 7 tiles in front of every trainer who looks one way: does the map's script call EngageMapTrainer for him"""
    hit = []; E.hook('EngageMapTrainer', lambda: hit.append(E.get('wSpriteIndex')))
    for m, mp in DO.items():
        h = R.header[m]
        for t in [t for t in mp['tr'] if mine(t)]:
            where = (name(m), (t['x'], t['y']), t['k'], t['dr'], t['s'])
            if t['dr'] not in STAY: ok('sight', where, not t['s'], 'no direction'); continue
            dx, dy = STAY[t['dr']]
            for others in (True, False):                     # with the others beaten first; a Leader's own flag can switch the map's script off, then without
                sees = []
                for d in range(1, 8):
                    x, y = t['x'] + dx * d, t['y'] + dy * d
                    if not (0 <= x < h['w'] * 2 and 0 <= y < h['h'] * 2): break
                    E.enter(m, x, y, ready=False)
                    if others: beaten(mp, t)
                    hit.clear()
                    if m == 28: E.pb.button_press('b')       # Route 17 pulls the player down unless a button is held
                    E.settle()
                    for _ in range(34):
                        if hit: break
                        E.tick()
                    E.pb.button_release('b'); i = at(t['x'], t['y']); sees.append(i is not None and i in hit)
                if any(sees) or not t['s']: break
            n = sum(sees); eq('sight', where + (sees,), n if sees == [True] * n + [False] * (len(sees) - n) else 'gaps', min(t['s'] or 0, len(sees), 3 if dy > 0 else 4 if dx > 0 else 9), len(sees))     # past the top or the left of the screen he sees nobody; draw.js draws it so


def items():
    """take every item ball through its own text: what lands in the bag, which bit is set, and that the ball stays away when the map loads again"""
    for m, mp in DO.items():
        for q, k in zip(mp['vi'], mp['vk']):
            if len(q) > 3 and q[3] != ver or q[2] == 'NO_ITEM': continue      # NO_ITEM: the Town Map on Blue's table, not shown by the page
            where = (name(m), q, k); p = spot(m, *q[:2]); E.enter(m, *p, ready=False)
            if k in flags(): notes.append(('hidden until something happens', where))
            E.enter(m, *p, setup=lambda: setkey(k, False), ready=False); beaten(mp); E.settle(); i = at(*q[:2])
            if i is None: ok('items', where, False, 'no sprite'); continue
            was, b = flags(), bag(); talk(i)
            for j in range(200):
                if j % 6 or k not in flags() ^ was: mash(j)      # once taken no more A: the next ball may lie right behind it
                E.tick()
            eq('items', where, [[fold(x) for x in (bag() - b)], sorted(flags() ^ was)], [[fold(q[2])], [k]], 3)
            now = E.bytes('wToggleableObjectFlags', 32); E.enter(m, *p, setup=lambda: [E.put('wToggleableObjectFlags', v, i) for i, v in enumerate(now)]); ok('items', where + ('stays away',), M[0xC102 + 16 * i] == 255, 'still drawn')


def hidden():
    """press A in front of every hidden item, from each side the player can stand on, with a Coin Case in the bag"""
    for m, mp in DO.items():
        for q, k in zip(mp['hi'], mp['hk']):
            if len(q) > 3 and q[3] != ver: continue
            got, h = [], R.header[m]
            for d, dx, dy in (('up', 0, 1), ('down', 0, -1), ('left', 1, 0), ('right', -1, 0), ('up', 0, 0)):
                x, y = q[0] + dx, q[1] + dy
                if not (0 <= x < h['w'] * 2 and 0 <= y < h['h'] * 2) or (x, y) in {w[:2] for w in h['warps']}: continue
                E.enter(m, x, y, ready=False); give('COIN CASE'); beaten(mp); E.settle()
                if m == 28: E.enter(m, x, y, ready=False); E.pb.button_press('b'); E.settle()      # Route 17, see sight()
                M[E.W['wSpritePlayerStateData1FacingDirection']] = {'down': 0, 'up': 4, 'left': 8, 'right': 12}[d]
                was, b, c = flags(), bag(), E.bytes('wPlayerCoins', 2)
                for j in range(260): mash(j); E.tick()
                a = [fold(i) for i in bag() - b]; c2 = E.bytes('wPlayerCoins', 2); E.pb.button_release('b')
                if c2 != c: a.append(f'{int(c2.hex()) - int(c.hex())}coins')
                got.append((a, sorted(flags() ^ was)))
            done['hidden'] += 3
            if ([fold(q[2])], [k]) not in got: bad.append(('hidden', name(m), q, k, got))


def warps():
    """stand on every warp and let CheckWarpsCollision take it: the map and tile the player lands on"""
    seen = []; b, a = E.adr('LoadDestinationWarpPosition')
    while M[b, a] != 0xC9: a += 1
    E.hook((b, a), lambda: seen.append((E.get('wCurMap'), E.get('wXCoord'), E.get('wYCoord'))))      # before the step out of the door
    for m, mp in DO.items():
        for w in mp['m']:
            if w['k'] != 'warp': continue
            to = {tuple(d[:3]) for d in w['d']}; outs = sorted({d[0] for d in w['d'] if d[0] < 0x25}) or [None]
            for c in w['c']:
                got = set()
                for last in outs:
                    E.enter(m, *c, last=last); seen.clear(); E.go('CheckWarpsCollision')
                    for j in range(200):
                        E.tick()
                        if seen: break
                    got |= set(seen[:1]) or {None}
                near = lambda q: q and any(q[0] == d[0] and abs(q[1] - d[1]) + abs(q[2] - d[2]) <= 1 for d in to)
                if len(w['c']) > 1 and not got <= to and all(near(q) for q in got): notes.append(('second tile of a wide door, lands beside the tile named', name(m), c, sorted(got))); got = to      # the page names one tile per door
                ok('warps', (name(m), c, w.get('n', '')), got <= to, (sorted(got), sorted(to)), 3)


def edges():
    """walk over the edge of the map at every mark"""
    for m, mp in DO.items():
        for w in mp['m']:
            if w['k'] != 'edge' or w.get('n'): continue                   # with a note: fenced off, the way leads through a gate house
            d = {'N': 'up', 'S': 'down', 'W': 'left', 'E': 'right'}[w['dir']]
            for c, to in zip(w['c'], w['d']):
                E.enter(m, *c, setup=lambda: [setkey(k) for k in ('e0', 'e37', 'e57', 'e1312')]); beaten(mp); wet = R.cell(m, *c) == 0x14
                if wet: E.put('wWalkBikeSurfState', 2)
                E.pb.button_press(d)
                for j in range(60):
                    E.tick()
                    if E.get('wCurMap') != m: break
                E.pb.button_release(d); eq('edges', (name(m), w['dir'], c, 'water' if wet else ''), (E.get('wCurMap'), E.get('wXCoord'), E.get('wYCoord')), tuple(to[:3]), 3) if not (to[0] == 28 and E.get('wCurMap') == 28 and E.get('wXCoord') == to[1]) else ok('edges', '', True, n=3)      # Route 17 pulls the player down at once


def shops():
    """talk to every clerk: the list the game opens and GetItemPrice for each line"""
    got = {}; E.hook('DisplayPokemartDialogue_', lambda: got.setdefault('l', E.bytes('wItemList', 16)))
    for m, mp in DO.items():
        for s in mp.get('sh', []):
            if not mine(s) or s['t'] != 'Clerk': continue
            E.enter(m, *spot(m, *s['at']), setup=lambda: [setkey(k) for k in ('e57', 'e56', 'e37')]); got.clear(); talk(at(*s['at']))
            for j in range(120): mash(j); E.tick()
            if 'l' not in got: ok('shops', (name(m), s['at']), False, 'no list'); continue
            rom = []
            for it in got['l'][1:1 + got['l'][0]]:
                E.put('wCurItem', it); E.put('wListMenuID', 2); assert E.call('GetItemPrice', irq=False); rom.append([fold(R.item(it)), int(E.bytes('hItemPrice', 3).hex())])
            eq('shops', (name(m), s['at']), rom, [[fold(q[0]), q[1]] for q in s['l']], 2 * len(rom))


KEYS = ('COIN CASE', 'BIKE VOUCHER', 'GOLD TEETH', 'S.S.TICKET', 'SECRET KEY', 'CARD KEY', 'POKe FLUTE', 'FRESH WATER', 'SODA POP', 'LEMONADE', 'POKe DOLL')
REVIVING = R.event['EVENT_LAB_STILL_REVIVING_FOSSIL']
def ready(kind, k, mp, extra=(), without=()):
    """a player who meets every condition: all species caught, money, coins, the things people ask for; kind 1: every other event has happened too"""
    for i in range(19): E.put('wPokedexOwned', 255 if i < 18 else 127, i); E.put('wPokedexSeen', 255 if i < 18 else 127, i)
    for i, v in enumerate((0x99, 0x99, 0x99)): E.put('wPlayerMoney', v, i)
    E.put('wPlayerCoins', 0x10); E.put('wPlayerCoins', 0, 1); E.put('wNumBagItems', 0); E.put('wNumBagItems', 255, 1)
    names = {fold(R.item(i)): i for i in range(1, 100) if R.item(i)}
    for q in (*KEYS, *extra):
        if fold(q) in names and q not in without: give(names[fold(q)])
    if kind in (1, 2):
        for i in range(320): E.put('wEventFlags', 255, i)
        for n in ('EVENT_IN_SAFARI_ZONE', 'EVENT_SAFARI_GAME_OVER'): setkey(f"e{R.event[n]}", False)
    if kind == 2: E.put('wObtainedBadges', 255); E.put('wBeatGymFlags', 255)
    E.put('wRepelRemainingSteps', 200)
    beaten(mp)
    if k and k[0] in FLAG: setkey(k, False)
    if kind == 3:                                            # a beginner: one species owned, no Poke Balls, the rival on Route 22 beaten
        for i in range(19): E.put('wPokedexOwned', 0, i)
        E.put('wPokedexOwned', 1); E.put('wNumBagItems', 0); E.put('wNumBagItems', 255, 1)
        for n in ('EVENT_GOT_STARTER', 'EVENT_GOT_POKEDEX', 'EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE', 'EVENT_FOLLOWED_OAK_INTO_LAB', 'EVENT_FOLLOWED_OAK_INTO_LAB_2', 'EVENT_OAK_ASKED_TO_CHOOSE_MON', 'EVENT_BATTLED_RIVAL_IN_OAKS_LAB', 'EVENT_OAK_GOT_PARCEL'): setkey(f"e{R.event[n]}")
    if kind == 4: setkey(f"e{R.event['EVENT_GOT_STARTER']}", False); setkey(f"e{R.event['EVENT_OAK_ASKED_TO_CHOOSE_MON']}")      # in the lab, about to choose
    if ver == 'yellow': E.put('wPikachuHappiness', 255)
def person(m, x, y):
    """the text of the object the map puts there, also when it walks about"""
    return next((o['tid'] for o in R.header[m]['objs'] if (o['x'], o['y']) == (x, y)), None)
def got_it(k): return k in flags() if k[0] in FLAG else bool(E.get('wStatusFlags1') >> int(k[1:]) & 1) if k[0] == 's' and k[1:].isdigit() and int(k[1:]) < 8 else None
def talk_():
    """go to everyone the page says hands something over, press A through the talk: the item in the bag (or the coins) and the flag of its checkbox"""
    for m, mp in DO.items():
        for q, k in zip(mp.get('xt', []), mp.get('xk', [])):
            if q[0] != 'item' or len(q) > 4 and q[4] and q[4] != ver: continue
            where = (name(m), q[3], k); boss = next((t for t in mp['tr'] if (t['x'], t['y']) == (q[1], q[2]) and mine(t)), None); seen = []
            for kind in (0, 1, 2, 3):
                drink = {'TM13': ('SODA POP', 'LEMONADE'), 'TM48': ('FRESH WATER', 'LEMONADE'), 'TM49': ('FRESH WATER', 'SODA POP')}.get(q[3][:4], ()) if 'Roof' in name(m) else ('BIKE VOUCHER',) if q[3] == 'Bike Voucher' else ()       # the girl on the roof takes the first drink of the bag
                for keys in (('a',),):
                    E.enter(m, *spot(m, q[1], q[2]), setup=lambda: ready(kind, k, mp, without=drink), ready=False)
                    if boss: setkey(boss['k'], False)
                    E.settle(); i = person(m, q[1], q[2]); had = bag(); coins = E.bytes('wPlayerCoins', 2)
                    if i is None: seen.append('nobody there'); continue
                    BATTLE.clear(); talk(i)
                    if boss: fight(k, 5000)
                    else:
                        for j in range(2600):
                            mash(j, keys); E.tick()
                            if j > 200 and j % 60 == 0 and got_it(k) and (bag() != had or E.bytes('wPlayerCoins', 2) != coins): break
                    new = [fold(re.sub(r'^(TM|HM) ?(\d+)$', r'\1\2', x)) for x in (bag() - had)]; bcd = lambda b: int(b.hex()) if b.hex().isdigit() else -1; paid = bcd(E.bytes('wPlayerCoins', 2)) - bcd(coins); seen.append((new, paid, got_it(k)))
                    want = q[3]; h = re.match(r'(\d+) Coins', want); good = got_it(k) and (paid == int(h[1]) if h else any(x and (fold(want).startswith(x) or x in fold(want)) for x in new))
                    if good: break
                if seen[-1] != 'nobody there' and good: break
            else: good = False
            ok('talk', where, good, seen, 2)


def mons():
    """standing Pokemon: win and the flag is set and it is gone, lose and it is still there; gifts: kind, level and flag"""
    for m, mp in DO.items():
        for q in mp.get('pm', []):
            if not mine(q): continue
            where = (name(m), q['n'], q['l'], q['k'], q['t']); res = {}
            if q['k'] == 's51' or q['n'] == 'MAROWAK': notes.append(('starts by itself, not by talking; see tests/audit', *where)); continue
            old = {'OMANYTE': 'HELIX FOSSIL', 'KABUTO': 'DOME FOSSIL', 'AERODACTYL': 'OLD AMBER'}.get(q['n'])
            for how in ('win', 'lose') if q['t'] != 'gift' else ('take',):
                for kind in (0, 1, 2, 3, 4):
                    E.enter(m, *spot(m, q['x'], q['y']), setup=lambda: (ready(kind, q['k'], mp, (old,) if old else ()), setkey(q['k'], False), old and [setkey(f'e{REVIVING + d}', False) for d in (-1, 0, 1)]), ready=False)
                    E.settle(); i = person(m, q['x'], q['y']); n0 = E.get('wPartyCount'); met = None; calm = 0; lost = 0
                    if i is None: continue
                    if old:                                  # hand the fossil over, take a walk, come back
                        talk(i)
                        for j in range(1800): mash(j); E.tick()
                        setkey(f'e{REVIVING}', False)
                    if q.get('h') == 'Poké Flute': setkey('e1166' if m == 23 else 'e1224')
                    elif q['t'] == 'gift': talk(i)
                    else:                                    # by the button: a jump into the text would skip the step of the map's script
                        d = {(0, -1): 'up', (0, 1): 'down', (1, 0): 'right', (-1, 0): 'left'}.get((q['x'] - E.get('wXCoord'), q['y'] - E.get('wYCoord')), 'up'); E.pb.button_press(d); E.tick(12); E.pb.button_release(d); E.tick(10)
                    for j in range(4200):
                        mash(j); E.tick(); b = E.get('wIsInBattle'); lost |= b == 255
                        if b == 1:
                            calm = 0
                            if met is None and E.get('wEnemyMonHP') + E.get('wEnemyMonHP', 1): met = (R.dex[E.get('wEnemyMonSpecies2')], E.get('wEnemyMonLevel')); w = 'wEnemyMon' if how == 'win' else 'wBattleMon'
                            if met and j % 4 == 0:
                                if how == 'win': E.put('wEnemyMonHP', 0); E.get('wEnemyMonHP', 1) > 1 and E.put('wEnemyMonHP', 1, 1)
                                elif not lost:
                                    for w, v in (('wBattleMonHP', 0), ('wPartyMon1HP', 0)): E.put(w, v)
                                    if E.get('wBattleMonHP', 1) > 1: E.put('wBattleMonHP', 1, 1); E.put('wPartyMon1HP', 1, 1)
                                    for z in range(4): E.put('wEnemyMonMoves', 129, z)       # Swift
                                    E.put('wBattleMonMoves', 150)
                        elif met: calm += 1
                        if calm > 900: break
                        if q['t'] == 'gift' and j > 600 and E.get('wPartyCount') > n0 and E.get('wPartyMon1Level', 44 * n0) == q['l'] and (got_it(q['k']) is not False): break
                    if q['t'] == 'gift':
                        c = E.get('wPartyCount'); res[how] = c > n0 and (R.dex[E.get('wPartyMon1Species', 44 * (c - 1))], E.get('wPartyMon1Level', 44 * (c - 1)), got_it(q['k']))
                        if res[how]: break
                    elif met: res[how] = (*met, q['k'] in flags(), 'lost' if lost else ''); break
            no = D['dex'][q['n']]
            if q['t'] == 'gift': ok('mons', where, res.get('take') and res['take'][:2] == (no, q['l']) and (res['take'][2] is not False), res, 3)
            else: ok('mons', where, res.get('win') == (no, q['l'], True, ''), res, 3); notes.append(('after a lost battle the flag of', *where, 'is', res.get('lose', (0, 0, '?', '?'))[2:]))


def trades():
    """each trade with the Pokemon the page names: what comes back, its name and level"""
    for m, mp in DO.items():
        for q in mp.get('td', []):
            if not mine(q): continue
            want, get = R.dex.index(D['dex'].get(q['want']) or NUM[fold(q['want'])]), D['dex'].get(q['get']) or NUM[fold(q['get'])]
            E.enter(m, *spot(m, q['x'], q['y']), setup=lambda: (E.put('wPartySpecies', want), E.put('wPartyMon1Species', want), E.put('wPartyMon1Level', 37)), ready=False); E.settle(); i = person(m, q['x'], q['y'])
            if i is None: ok('trades', (name(m), q['want'], q['get']), False, 'nobody there'); continue
            talk(i)
            for j in range(4500):
                mash(j); E.tick()
                if j % 100 == 0 and R.dex[E.get('wPartyMon1Species')] == get and E.get('wPartyMon1Species') != want and j > 2500: break
            nick = ''.join(chr(v - 0x80 + 65) if 0x80 <= v < 0x9A else '' for v in E.bytes('wPartyMonNicks', 11)[:next((i for i, v in enumerate(E.bytes('wPartyMonNicks', 11)) if v == 0x50), 11)])
            eq('trades', (name(m), q['want']), (R.dex[E.get('wPartyMon1Species')], fold(nick), E.get('wPartyMon1Level')), (get, fold(q['nick']), 37), 3)


PARTS = dict(wild=wild, rods=rods, trainers=trainers, sight=sight, items=items, hidden=hidden, warps=warps, edges=edges, shops=shops, talk=talk_, mons=mons, trades=trades)
if __name__ == '__main__':
    for p in sys.argv[2:] or PARTS:
        t = time.time(); PARTS[p](); print(ver, p, f'{time.time() - t:.0f} s', flush=True)
    print(ver, dict(done), len(bad), 'different')
    for b in bad: print('  DIFF', *b)
    for n in notes: print('  note', *n)
    sys.exit(bool(bad))
