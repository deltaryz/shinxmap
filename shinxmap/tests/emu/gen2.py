#!/usr/bin/env python3
"""Second audit, Gen 2: the running game answers, the site's JSON is compared with it.
gen2.py gold|silver|crystal PART ... (none: all parts); exit 1 on a difference. What each part does stands at its function.
Needs pyboy in ../.tools/pylib (or on PYTHONPATH), the ROMs and sym/."""
import json, os, re, sys, time
from collections import Counter, defaultdict
from emu2 import Emu, HERE
from common import fold
from rom2 import Rom2
ver = sys.argv[1]; E = Emu(ver); R, M, r = Rom2(ver), E.M, E.r                   # Rom2: names and numbers only (maps, items, moves, species)
D = json.loads((HERE / f"site/gen2/data/{'c' if E.crystal else 'gs'}.json").read_text()); MAPS = {int(k): m for k, m in D['maps'].items()}
ID, g_, n_ = {}, 0, 0                                        # map constant -> (group, number)
for h in re.finditer(r'^\s*(newgroup|map_const)\s+(\w+)', (R.src / 'constants/map_constants.asm').read_text(), re.M):
    if h[1] == 'newgroup': g_ += 1; n_ = 0
    else: n_ += 1; ID[h[2]] = (g_, n_)
DO = {m: q for m, q in MAPS.items() if re.search(os.environ.get('ONLY', ''), q['n'])}      # ONLY='Route 3|Mt Moon': just these maps, to try something
mine = lambda t: t.get('v', ver) == ver
bad, done, notes = [], Counter(), []
def eq(kind, where, rom, site, n=1):
    done[kind] += n
    if rom != site: bad.append((kind, where, 'GAME', rom, 'SITE', site))
def ok(kind, where, cond, what='', n=1):
    done[kind] += n
    if not cond: bad.append((kind, where, what))
DEX = {k: v for k, v in D['dex'].items()}
FLAG = {'e': ('wEventFlags', 256), 't': ('wFruitTreeFlags', 4), 'n': ('wTradeFlags', 1)}
def flags(): return {f'{k}{q * 8 + i}' for k, (n, l) in FLAG.items() for q, b in enumerate(E.bytes(n, l)) for i in range(8) if b >> i & 1}
def setkey(k, on=True):
    if k[0] in FLAG and k[1:].isdigit(): n = FLAG[k[0]][0]; i = int(k[1:]); v = E.get(n, i // 8); E.put(n, v | 1 << i % 8 if on else v & ~(1 << i % 8) & 255, i // 8)
def bag():
    """item name -> number, over all four pockets"""
    c = Counter()
    for n in ('wNumItems', 'wNumBalls'):
        for i in range(E.get(n)): c[R.item(E.get(n, 1 + 2 * i))] += E.get(n, 2 + 2 * i)
    for i in range(E.get('wNumKeyItems')): c[R.item(E.get('wNumKeyItems', 1 + i))] += 1
    t = [i for i in range(191, 256) if R.item(i).startswith(('TM', 'HM')) and i not in (195, 220)]
    for j, i in enumerate(t[:57]): c[R.item(i)] += E.get('wTMsHMs', j)
    return +c
HEAD = lambda m: R.header[MAPS[m]['c']]
def cell(m, x, y):
    """collision byte of a tile, from the tileset's own table"""
    h = HEAD(m)
    if not (0 <= x < h['w'] * 2 and 0 <= y < h['h'] * 2): return None
    t = R.sym['Tilesets'] + 15 * h['tileset']; return R.rom[R.far(t + 6) + 4 * h['blocks'][y // 2 * h['w'] + x // 2] + y % 2 * 2 + x % 2]
def spot(m, x=None, y=None):
    """a tile to stand on and the way to look; next to x,y if given (behind a counter too)"""
    h = HEAD(m); W = {tuple(q[:2]) for q in h['warp']} | {(o['x'], o['y']) for o in h['obj']}; f = lambda a, b: cell(m, a, b) in (0, 1, 0x14, 0x18, 0x10, 0x48, 0x60, 0x23, 0x70) and (a, b) not in W
    if x is None: return next(((a, b, 0) for b in range(h['h'] * 2) for a in range(h['w'] * 2) if f(a, b)), (4, 4, 0))
    L = [(x, y + 1, 4), (x - 1, y, 12), (x + 1, y, 8), (x, y - 1, 0), (x, y + 2, 4), (x - 2, y, 12), (x + 2, y, 8)]
    return next((q for q in L if f(*q[:2])), L[0])
def enter(m, x, y, **k): E.enter(*ID[MAPS[m]['c']], x, y, **k)
name = lambda m: MAPS[m]['n']
def mash(i, keys=('a',)):
    if i % 6 == 0: E.pb.button(keys[i // 6 % len(keys)], 3)
def table(slots, total, wide=None):
    by = defaultdict(lambda: [0, 999, 0])
    for (sp, lv), n in slots.items(): t = by[sp]; t[0] += n; t[1] = min(t[1], lv); t[2] = max(t[2], lv + (wide or 0))
    return {k: (round(100 * n / total, 1), str(a) if a == b else f'{a}-{b}') for k, (n, a, b) in by.items()}
ours = lambda l: {DEX[q[0]]: (round(float(q[1]), 1), str(q[2])) for q in l or []}
def prepare():
    """a L100 Mewtwo with Surf, fast text, no battle scenes: the state every check starts from"""
    E.put('wCurPartyLevel', 100); s = 'wCurPartySpecies'; E.put(s, 150); E.put('wMonType', 0)
    script(bytes([CMD['givepoke'], 150, 100, 0, 0, CMD['end']])); 
    for i in range(500):
        mash(i, ('b',)); E.tick()
    assert E.get('wPartyCount') == 1, 'party'
    for i in range(4): E.put('wPartyMon1Moves', 57 if not i else 0, i); E.put('wPartyMon1PP', 63 if not i else 0, i)
    E.put('wOptions', E.get('wOptions') & 0x3F & ~7 | 0x81); E.base = E.save()
CMD = {n.replace('_command', ''): i for i, n in enumerate(re.findall(r'^\s*const (\w+)_command', (R.src / 'macros/scripts/events.asm').read_text(), re.M))}
def script(b):
    """let the overworld run a script of our own; it lies in unused ROM bytes"""
    at = 0x78
    for i, v in enumerate(b): M[0, at + i] = v
    E.put('wScriptBank', 0); E.put('wScriptPos', at); E.put('wScriptPos', 0, 1); E.put('wScriptMode', 1); E.put('wScriptRunning', 255)
prepare()
LAND, WET = 0x18, 0x29


def wild():
    """TryWildEncounter on every map, in grass and on water, morning, day and night, with and without a swarm: the largest random number that gives a battle, all 100 values that pick the slot, and every level surfing adds"""
    def once(st, t, tile, *rnd):
        E.put('wTimeOfDay', t); E.put('wPlayerTileCollision', tile); E.randoms(*rnd); assert E.call('TryWildEncounter', frames=5), 'TryWildEncounter does not end'
        return (E.get('wTempWildMonSpecies'), E.get('wCurPartyLevel')) if r.F & 0x80 else None
    def ask(st, t, tile):
        water = tile == WET; E.load(st)
        roll = lambda v, s, l=0: once(st, t, tile, *((v, s, l) if water else (v, 255, s)))
        if not roll(0, 0): return 0, {}
        lo, hi = 0, 255
        while lo < hi:
            k = (lo + hi + 1) // 2; lo, hi = (k, hi) if roll(k, 0) else (lo, k - 1)
        slots = Counter(roll(0, s) for s in range(100)); add = 0
        if water: first = {q for q in slots}; add = {roll(0, 0, l)[1] for l in (0, 88, 89, 90, 164, 166, 168, 215, 217, 219, 241, 243, 245, 255)}; add = max(add) - min(add)
        return round((lo + 1) / 2.56, 1), table(slots, 100, add)
    for m, mp in DO.items():
        x, y, _ = spot(m); enter(m, x, y); E.put('wUnlockedUnowns', 15); st = E.save(); g = mp['e'].get(ver, {})
        for sw in (False, True):
            gk, sk = ('sg', 'ss') if sw else ('g', 's')
            if sw:
                if not (g.get('sg') or g.get('ss')): 
                    if m % 7: continue                       # a map without a swarm: a sample, it has to stay as it is
                    gk, sk = 'g', 's'
                G, N = ID[mp['c']]
                if E.crystal:
                    for q in ('wDunsparceMapGroup', 'wYanmaMapGroup'): E.load(st); 
                    E.put('wSwarmFlags', 0xFF); [E.put(q, v, i) for q in ('wDunsparceMapGroup', 'wYanmaMapGroup') for i, v in enumerate((G, N))]
                else: E.load(st); E.put('wSwarmMapGroup', G); E.put('wSwarmMapNumber', N)
                st = E.save()
            G = g.get(gk) or (g.get('g') if sw else None)
            for t in range(3):
                if 'unown' in str(G).lower(): notes.append(('Unown map', name(m))) if t == 0 else 0
                rom = ask(st, t, LAND); w = G[t] if G else [0, []]; eq('wild', (name(m), 'swarm' if sw else '', ('morning', 'day', 'night')[t]), rom, (w[0], ours(w[1])), 1 + 3 * len(w[1]))
            w = g.get(sk) or (g.get('s') if sw else None) or [0, []]; eq('wild', (name(m), 'swarm' if sw else '', 'surf'), ask(st, 0, WET), (w[0], ours(w[1])), 1 + 3 * len(w[1]))
    if True:
        E.load(E.base); st = E.save(); c = Counter(); g = next(mp['e'][ver]['bug'] for mp in MAPS.values() if mp['e'].get(ver, {}).get('bug')); lv = defaultdict(set)
        for v in range(256):
            for l in (0, 1, 2, 3, 5, 7, 9, 11, 13, 17, 100, 200, 255):
                E.load(st); E.randoms(v, l, 0)
                if not E.call('ChooseWildEncounter_BugContest', frames=3): continue
                if l == 0 and E.used <= 2: c[E.get('wTempWildMonSpecies')] += 1
                if E.used <= 2: lv[E.get('wTempWildMonSpecies')].add(E.get('wCurPartyLevel'))
        n = sum(c.values()); eq('wild', ('Bug-Catching Contest', n), {k: (round(100 * q / n, 1), min(lv[k]), max(lv[k])) for k, q in c.items()}, {k: (p, int(l.split('-')[0]), int(l.split('-')[-1])) for k, (p, l) in ours(g[1] if isinstance(g[0], (int, float)) else g).items()}, 30)


def fish():
    """the game's Fish with the group of every map, each rod, by day and by night, with and without a swarm, all 256 values"""
    for m, mp in DO.items():
        x, y, _ = spot(m); enter(m, x, y); st = E.save(); g = mp['e'].get(ver, {}); assert E.call('GetFishingGroup'); grp = r.A
        if grp != HEAD(m)['fish']: bad.append(('fish', name(m), 'group'))
        water = any(cell(m, a, b) in (0x29, 0x21) for a in range(mp['w'] * 2) for b in range(mp['h'] * 2))
        if not grp: ok('fish', (name(m), 'no group'), not g.get('r'), g.get('r')); continue
        if not g.get('r'):
            if water: notes.append(('water with a fishing group, no fish on the page', name(m), grp))
            continue
        for sw in (0, 1, 2):
            tab = g['r']
            if sw:
                E.load(st); E.put('wDailyFlags1', 4); E.put('wFishingSwarmFlag', sw); swst = E.save()
                if fish.swarm.get((grp, sw)) is False: continue
            for rod in range(3):
                for night in (0, 1):
                    c = Counter(); E.load(swst if sw else st); E.put('wTimeOfDay', 2 * night)
                    for v in range(256):
                        E.randoms(0, v); assert E.call('Fish', frames=3, D=grp, E=rod); c[r.D, r.E] += 1
                    rom = table(c, 256)
                    if sw and rod == 0 and night == 0:
                        fish.swarm[grp, sw] = rom != ours(tab[0][0])
                        if not fish.swarm[grp, sw]: break
                        if g.get('sr'): tab = g['sr']
                        else: bad.append(('fish', name(m), 'a swarm changes the fish here, the page does not say so', sw, rom))
                    eq('fish', (name(m), 'swarm' * bool(sw), ('old', 'good', 'super')[rod], ('day', 'night')[night]), rom, ours(tab[rod][night]), 3 * len(rom))
                if sw and not fish.swarm.get((grp, sw)): break
fish.swarm = {}


def trees():
    """headbutt and Rock Smash on every map: TreeMonEncounter with each of the three scores and RockMonEncounter, all values of Random"""
    b, a = E.sym['GetTreeScore']
    for i, v in enumerate((0x3E, 0, 0xC9)): M[b, a + i] = v
    chance = {}
    for m, mp in DO.items():
        x, y, _ = spot(m); enter(m, x, y); st = E.save(); g = mp['e'].get(ver, {})
        def run(label, first):
            """first: the value for the chance of a bite; then all values for the slot"""
            c = Counter()
            E.load(st)
            for v in range(256):
                E.randoms(first, v, 0); assert E.call(label, frames=4)
                if E.used == 2: c[E.get('wTempWildMonSpecies'), E.get('wCurPartyLevel')] += 1
            return c
        got = {}
        for score in range(3):
            M[b, a + 1] = score; E.load(st); E.randoms(0, 0); E.call('TreeMonEncounter', frames=4)
            if not E.get('wTempWildMonSpecies'): continue
            c = run('TreeMonEncounter', 0); got[score] = table(c, sum(c.values()))
            if score not in chance: chance[score] = sum(1 for v in range(250) if (E.load(st), E.randoms(v, 0), E.call('TreeMonEncounter', frames=4), E.get('wTempWildMonSpecies'))[3]) / 2.5
        t = g.get('tree')
        if got and not t: notes.append(('headbutt table without trees on the page', name(m), len(mp.get('hb', []))))
        elif t: ok('trees', (name(m), 'which score reads which list'), len(got) == 3, got); [eq('trees', (name(m), ('bad', 'good', 'rare')[s]), got.get(s), {k: (float(p), l) for k, (p, l) in ours(t[1 if s == 2 else 0]).items()}, 3 * len(t[1 if s == 2 else 0])) for s in range(3)]
        E.load(st); E.randoms(0, 0); E.call('RockMonEncounter', frames=4); rock = {}
        if E.get('wTempWildMonSpecies'): c = run('RockMonEncounter', 0); rock = table(c, sum(c.values()))
        if rock and not g.get('rock'): notes.append(('Rock Smash table, nothing on the page', name(m)))
        elif g.get('rock'): eq('trees', (name(m), 'Rock Smash'), rock, {k: (float(p), l) for k, (p, l) in ours(g['rock']).items()}, 6)
    notes.append(('chance of a Pokemon by score', chance))


BATTLE = {}
def watch():
    """once a trainer's party is there: write it down and shorten the rest of the fight"""
    if 'team' in BATTLE or E.get('wBattleMode') != 2 or not E.get('wOTPartyCount') or not E.get('wEnemyMonHP') + E.get('wEnemyMonHP', 1): return
    BATTLE['team'] = [(q[0], q[31], [R.moves[v] for v in q[2:6] if v], R.item(q[1]) if q[1] else '') for q in (E.bytes('wOTPartyMon1Species', 48, 48 * i) for i in range(E.get('wOTPartyCount')))]; BATTLE['cls'] = E.get('wOtherTrainerClass')
    E.put('wOTPartyCount', 1); E.put('wEnemyMonHP', 0); E.put('wEnemyMonHP', 1, 1); E.put('wOTPartyMon1HP', 0); E.put('wOTPartyMon1HP', 1, 1)
def fight(until, limit=9000, start=900):
    was = flags(); calm = 0
    for i in range(limit):
        mash(i); E.tick(); watch()
        if 'team' in BATTLE and E.get('wBattleMode') == 0:
            calm += 1
            if calm > 900 or calm > 60 and calm % 30 == 0 and until in flags() - was: break
        if 'team' not in BATTLE and i > start and E.get('wBattleMode') == 0: break
    return flags() ^ was
NUM = {fold(R.mon[i]): i for i in range(1, 252)}
teams = lambda t: [t['p']] + [q['p'] for q in t.get('re', [])]
same = lambda rom, p: [(*q[:2], [fold(v) for v in q[2]], fold(q[3])) for q in rom] == [(DEX.get(q[0]) or NUM[fold(q[0])], q[1], [fold(v) for v in q[2]], fold(q[3]) if len(q) > 3 else '') for q in p]
def trainers():
    """walk up to every trainer, press A, read the party the game built, win, and see which flags the win set"""
    EXTRA = {}
    for m, mp in DO.items():
        for t in [t for t in mp['tr'] if mine(t)]:
            where = (name(m), (t['x'], t['y']), t['c'], t.get('n'), t['k'])
            if t['k'][0] != 'e': notes.append(('no flag, not played here', where)); continue
            BATTLE.clear(); x, y, d = spot(m, t['x'], t['y'])
            enter(m, x, y, setup=lambda: [setkey(q['k'], q is not t) for q in mp['tr']]); E.put('wPlayerDirection', d); diff = fight(t['k'])
            if 'team' not in BATTLE:                          # there only at some hour or point of the story: look for it
                res = seek(m, (t['x'], t['y']), lambda a, b: (watch(), 'team' in BATTLE)[1], base=lambda: (scene(mp['c']), setkey(t['k'], False)), when=((1, 12), (1, 22)), limit=45, frames=600); notes.append(('found like this', where, res))
                if res: diff = fight(t['k'])
                else: ok('trainers', where, False, 'no battle by talking'); continue
            eq('trainers', where + ('class',), fold(R.classes[BATTLE['cls']]), fold(t['c']))
            ok('trainers', where + ('team',), any(same(BATTLE['team'], p) for p in teams(t)), (BATTLE['team'], teams(t)), 1 + sum(2 + len(p[2]) for p in t['p'])); ok('trainers', where + ('flag',), t['k'] in diff, sorted(diff))
            if diff - {t['k']}: notes.append(('also changed', where, sorted(diff - {t['k']})))
            EXTRA.setdefault(m, set()).update(diff)
    for m, mp in DO.items():
        for k, (g, tx) in mp.get('mi', {}).items():
            if tx.startswith('No battle after beating') and '1F' not in name(m) and '2F' not in name(m): ok('trainers a Leader ends', (name(m), k), k in EXTRA.get(m, ()), 'not set by the Leader')


def sight():
    """stand 1 to 7 tiles in front of every trainer who looks one way: does he start his script"""
    for m, mp in DO.items():
        h = HEAD(m)
        for t in [t for t in mp['tr'] if mine(t)]:
            where = (name(m), (t['x'], t['y']), t['k'], t['f'], t['s'])
            if len(t['f'] or '') != 1 or not t['s']: continue
            dx, dy = {'S': (0, 1), 'N': (0, -1), 'W': (-1, 0), 'E': (1, 0)}[t['f']]; sees = []
            for d in range(1, 7):
                x, y = t['x'] + dx * d, t['y'] + dy * d
                if not (0 <= x < h['w'] * 2 and 0 <= y < h['h'] * 2): break
                E.put('wSeenTrainerDistance', 0); enter(m, x, y, setup=lambda: ([setkey(q['k'], q is not t) for q in mp['tr']], E.put('wSeenTrainerDistance', 0)))
                for _ in range(12): E.tick()
                sees.append(E.get('wSeenTrainerDistance') == d and E.get('wScriptRunning') != 0)
            n = sum(sees); eq('sight', where + (sees,), n if sees == [True] * n + [False] * (len(sees) - n) else 'gaps', min(t['s'], len(sees)), len(sees))


SCENE = {re.sub('[^a-z0-9]', '', n[1:-7].lower()): n for n in E.sym if n[0] == 'w' and n.endswith('SceneID')}
def scene(c):
    """what waits for the first visit is over: the last scene of the map"""
    n = SCENE.get(re.sub('[^a-z0-9]', '', c.lower()))
    if n: E.put(n, 2)
SIDES = ((0, 1, 4), (-1, 0, 12), (1, 0, 8), (0, -1, 0))
def press(m, x, y, frames=260, setup=None, before=None, side=None):
    a, b, d = side or spot(m, x, y); enter(m, a, b, setup=setup); E.put('wPlayerDirection', d)
    if before: before()
    was, had = flags(), bag()
    for j in range(frames): mash(j); E.tick()
    return +(bag() - had), sorted(flags() ^ was)


def items():
    """take every item ball by pressing A: what lands in the bag, which bit is set, and that the ball stays away"""
    for m, mp in DO.items():
        for q, k in zip(mp['vi'], mp['vk']):
            if len(q) > 3 and q[3] and q[3] != ver: continue
            for side in (None, *((q[0] + a, q[1] + b, d) for a, b, d in SIDES)):          # an event of the map can be waiting on one side
                if side and (cell(m, *side[:2]) is None or side[:2] in {w[:2] for w in HEAD(m)['warp']}): continue
                got, ch = press(m, *q[:2], frames=260 if not side else 500, setup=lambda: (setkey(k, False), [setkey(t['k']) for t in mp['tr']], side and scene(mp['c'])), side=side)
                if side and k in ch and len(ch) > 1: notes.append(('an event of the map ran too', name(m), q, ch)); ch = [k]
                if ch == [k]: break
            eq('items', (name(m), q, k), ([fold(i) for i in got], ch), ([fold(q[2])], [k]), 3)


def rock(q):
    for i in range(1, 13):
        if E.get('wObjectStructs', 40 * i) and (E.get('wObjectStructs', 40 * i + 16) - 4, E.get('wObjectStructs', 40 * i + 17) - 4) == tuple(q[:2]): E.put('wObjectStructs', 0, 40 * i)


def hidden():
    """press A in front of every hidden item, from every side. A rock on top is taken away first, as Rock Smash does"""
    for m, mp in DO.items():
        for q, k in zip(mp['hi'], mp['hk']):
            if len(q) > 3 and q[3] and q[3] != ver: continue
            res = []
            for dx, dy, d in SIDES:
                a, b = q[0] + dx, q[1] + dy
                if cell(m, a, b) is None or (a, b) in {w[:2] for w in HEAD(m)['warp']}: continue
                enter(m, a, b, setup=lambda: ([setkey(t['k']) for t in mp['tr']], scene(mp['c']))); setkey(k, False); E.put('wPlayerDirection', d); was, had = flags(), bag(); rock(q)
                for j in range(260): mash(j); E.tick()
                res.append(([fold(i) for i in +(bag() - had)], sorted(flags() ^ was)))
                if res[-1] == ([fold(q[2])], [k]): break
            ok('hidden', (name(m), q, k), ([fold(q[2])], [k]) in res, res, 3)


def warps():
    """on every warp tile, the game's own GetDestinationWarpNumber and CopyWarpData, then the map change: where the player lands"""
    NAMEOF = {v: k for k, v in ID.items()}; IDX = {mp['c']: m for m, mp in MAPS.items()}
    for m, mp in DO.items():
        for w in mp['m']:
            if w['k'] not in ('warp', 'hole'): continue
            to = {tuple(d[:3]) for d in w['d']}
            for c in w['c']:
                for later in (False, True):                  # a new game; where a first visit's scene is in the way, after it
                    if one_warp(m, mp, w, c, to, IDX, NAMEOF, later): break

def one_warp(m, mp, w, c, to, IDX, NAMEOF, later):
    enter(m, *c, setup=lambda: (later and scene(mp['c']), [setkey(t['k']) for t in mp['tr']])); st = E.save(); E.put('wPlayerMapX', c[0] + 4); E.put('wPlayerMapY', c[1] + 4); E.put('wPlayerTileCollision', cell(m, *c)); assert E.call('GetDestinationWarpNumber')      # put on a door, the player has walked out of it by now
    if not r.F & 0x10:                              # a door that is shut in a new game: the tile is no door yet, the way behind it is there
        notes.append(('shut in a new game', name(m), c)); E.put('wPlayerTileCollision', 0x71); assert E.call('GetDestinationWarpNumber')
    if not r.F & 0x10: ok('warps', (name(m), c, w['k']), False, 'no warp here'); return True
    C, B = r.C, r.B
    back = ID[MAPS[w['d'][0][0]]['c']]; E.call('CopyWarpData', B=B, C=C); nx = [E.get('wNextWarp'), E.get('wNextMapGroup'), E.get('wNextMapNumber')]
    if w['k'] == 'warp' and len(w['d']) > 1: notes.append(('leads back to where the player came from, not judged', name(m), c)); return True
    E.load(st); E.put('wNextWarp', nx[0]); E.put('wNextMapGroup', nx[1]); E.put('wNextMapNumber', nx[2]); E.put('hMapEntryMethod', 0xF5); E.put('wMapStatus', 1); land = None
    for i in range(400):
        E.tick()
        if i > 8 and E.get('wMapStatus') == 2: land = (IDX.get(NAMEOF[E.get('wMapGroup'), E.get('wMapGroup', 1)]), E.get('wXCoord'), E.get('wYCoord')); break
    if not land and not later: return False
    if len(w['c']) > 1 and land and land not in to and any(land[0] == d[0] and abs(land[1] - d[1]) + abs(land[2] - d[2]) <= 1 for d in to): notes.append(('second tile of a wide door, lands beside the tile named', name(m), c, land)); to = {land}
    ok('warps', (name(m), c, w['k']), land in to, (land, sorted(to)), 3)
    return True


def edges():
    """walk over the edge at every mark"""
    IDX = {ID[mp['c']]: m for m, mp in MAPS.items()}
    for m, mp in DO.items():
        for w in mp['m']:
            if w['k'] != 'edge' or w.get('n'): continue
            for c, to in zip(w['c'], w['d']):
                wet = cell(m, *c) in (0x29, 0x21); enter(m, *c, setup=lambda: [setkey(t['k']) for t in mp['tr']])
                if wet: E.put('wPlayerState', 4)
                d = {'N': 'up', 'S': 'down', 'W': 'left', 'E': 'right'}[w['dir']]; E.pb.button_press(d); g = ID[mp['c']]
                for j in range(90):
                    E.tick()
                    if (E.get('wMapGroup'), E.get('wMapGroup', 1)) != g: break
                E.pb.button_release(d); E.tick(4)
                if name(m) == 'Route 17' and w['dir'] == 'N' and E.get('wXCoord') == c[0]: continue      # Cycling Road: the slope takes the player back over the edge at once
                eq('edges', (name(m), w['dir'], c, 'water' * wet), (IDX.get((E.get('wMapGroup'), E.get('wMapGroup', 1))), E.get('wXCoord'), E.get('wYCoord')), tuple(to[:3]), 3)


def shops():
    """talk to every clerk and read the list the game opens, with GetItemPrice's numbers"""
    got = {}; E.hook('OpenMartDialog', lambda: got.setdefault('de', (r.C, r.D << 8 | r.E)))
    for m, mp in DO.items():
        for s in mp.get('sh', []):
            if not mine(s) or s['t'] != 'Clerk': notes.append(('shop of another kind', name(m), s['t'])); continue
            got.clear(); press(m, *s['at'], frames=400)
            want = [fold(q[0]) for q in s['l']]; now = lambda *_: 'de' in got and [fold(R.item(i)) for i in E.bytes('wCurMartItems', len(want))] == want
            if not now():
                res = seek(m, s['at'], now, when=((1, 12), (1, 22), (1, 5)), limit=60, base=got.clear, frames=300); notes.append(('shop opens like this', name(m), s.get('w'), [q[3] for q in s['l'] if len(q) > 3 and q[3]], res))
                if not res: ok('shops', (name(m), s['at'], s.get('w')), False, 'never this list'); continue
            l = [E.get('wCurMartItems', i) for i in range(16)]; l = l[:l.index(255)] if 255 in l else l
            price = lambda i: R.w(R.sym['ItemAttributes'] + (i - 1) * 7); eq('shops', (name(m), s['at'], s.get('w'), got['de']), [[fold(R.item(i)), price(i)] for i in l], [[fold(q[0]), q[1]] for q in s['l']], 2 * len(l))


# ---- things that hang on the story: which flags does the game want
SRC = {fold(f.stem): f for f in (R.src / 'maps').glob('*.asm')}
ENG = {n: i for i, n in enumerate(re.findall(r'^\s*const (ENGINE_\w+)', (R.src / 'constants/engine_flags.asm').read_text(), re.M))}
def engine(n, on=True):
    p = R.sym['EngineFlags'] + 3 * ENG[n]; a, bit = R.w(p), R.rom[p + 2]; q = (1, a) if a >= 0xD000 else a; M[q] = M[q] | bit if on else M[q] & ~bit & 255
def conditions(m):
    """every flag the map's own script reads or an object of the map hangs on, as (name, set it, clear it)"""
    t = SRC[fold(MAPS[m]['c'])].read_text() if fold(MAPS[m]['c']) in SRC else ''; out = []
    for n in dict.fromkeys(re.findall(r'\b(EVENT_\w+|ENGINE_\w+)', t)):
        if n in R.event: out.append((n, lambda i=R.event[n]: setkey(f'e{i}'), lambda i=R.event[n]: setkey(f'e{i}', False)))
        elif n in ENG: out.append((n, lambda n=n: engine(n), lambda n=n: engine(n, False)))
    return out
def clock(day=1, hour=12): E.put('wStartDay', day); E.put('wStartHour', hour); E.put('wCurDay', day)
def state(): n = E.get('wPartyCount'); return bag(), n, [(E.get('wPartyMon1Species', 48 * i), E.get('wPartyMon1Level', 48 * i)) for i in range(n)], flags(), int.from_bytes(E.bytes('wCoins', 2), 'big')
def seek(m, at, good, base=lambda: None, when=((1, 12),), frames=420, limit=60, keys=('a',), flute=False):
    """press A at a place under ever more changed conditions until good(before, after) holds: (what was changed, time) or None"""
    C = conditions(m); every = [q[0] for q in C]
    def tries():
        yield 'a new game', ()
        yield 'every flag of the map set', tuple((q, 1) for q in C)
        yield 'every flag of the map cleared', tuple((q, 0) for q in C)
        for q in C: yield 'set ' + q[0], ((q, 1),)
        for q in C: yield 'clear ' + q[0], ((q, 0),)
        for q in C: yield 'all set but ' + q[0], tuple((p, 1) for p in C if p is not q)
        for i, q in enumerate(C):
            for p in C[i + 1:]: yield f'set {q[0]}, {p[0]}', ((q, 1), (p, 1))
            for p in C:
                if p is not q: yield f'set {q[0]}, clear {p[0]}', ((q, 1), (p, 0))
    p = spot(m, *at)
    for j, (say, l) in enumerate(tries()):
        if j > limit: return None
        for w in when:
            enter(m, *p[:2], setup=lambda: (clock(*w), [setkey(t['k']) for t in MAPS[m]['tr']], [c[1] if on else c[2] for c, on in l] and [(c[1] if on else c[2])() for c, on in l], base())); E.put('wPlayerDirection', p[2]); was = state()
            for i in range(frames):
                if flute: E.put('wMapMusic', FLUTE)
                mash(i, keys); E.tick()
                if i % 30 == 29 and good(was, state()): return say, w
    return None


def talk():
    """gifts: press A where the page says, under changed story flags, until the item is in the bag; the flag that goes with it, the time of day, and what the game wanted"""
    for m, mp in DO.items():
        week = {w.get('k'): w for w in mp.get('wk') or []}
        for q, k in zip(mp.get('xt') or [], mp.get('xk') or []):
            if len(q) > 4 and q[4] != ver: continue
            kind, x, y, n = q[:4]; h = re.match(r'(\d+) Coins', n); cd = mp.get('cd', {}).get(k); days = week[k]['d'] if k in week else [1]; when = [(d, 12) for d in days] + ([(1, 22), (1, 6)] if not k in week else [])
            good = (lambda a, b: b[4] - a[4] == int(h[1])) if h else (lambda a, b: any(fold(i) == fold(n) for i in +(b[0] - a[0])) and (not re.fullmatch(r'[et]\d+', k) or k in b[3] ^ a[3]))
            res = seek(m, (x, y), good, base=lambda: (E.put('wNumKeyItems', 1), E.put('wNumKeyItems', R.items.index('COIN CASE'), 1), E.put('wNumKeyItems', 255, 2)) if h else setkey(k, False) if k[0] in 'et' and k[1:].isdigit() else None, when=when, limit=40, frames=1500)
            ok('talk', (name(m), q, k), res is not None, 'the game never gave it here', 3)
            print('  talk', name(m), n, k, res[0] if res else 'NOT GIVEN', flush=True)      # hours for a whole game: say how far it is
            if res: notes.append(('gift', name(m), n, k, res[0], f'hour {res[1][1]}' if res[1][1] != 12 else '', cd or ''))
            if res and cd: ok('talk', (name(m), n, cd), (res[1][1] == 22) == ('night' in cd.lower() and 'day or' not in cd.lower()), res)
            if k in week and res:                              # the other days nothing
                other = [d for d in range(7) if d not in days]; got = seek(m, (x, y), good, when=[(d, 12) for d in other], limit=2); ok('weekday', (name(m), n, k), got is None, got, 6)


ITEMNO = {n.upper(): i for i, n in enumerate(R.items) if n}; FLUTE = 0x40
def mons():
    """Pokemon that are given, stand there or are traded: species, level, what comes with them, the flag, and gone or not after the battle"""
    for m, mp in DO.items():
        for q in mp.get('pm', []):
            if not mine(q): continue
            sp = DEX.get(q['n'], 0); k = q['k']; where = (name(m), q['n'], q['l'], k)
            if q.get('h') == 'Floor trap':
                enter(m, q['x'], q['y'] - 1, setup=lambda: setkey(k, False)); E.pb.button_press('down'); got = None; was = flags()
                for i in range(500):
                    if i == 20: E.pb.button_release('down')
                    if i > 40: mash(i)
                    E.tick()
                    if E.get('wBattleMode') == 1 and E.get('wEnemyMonSpecies'): got = E.get('wEnemyMonSpecies'), E.get('wEnemyMonLevel'); break
                for i in range(3000):                          # to the end of the battle: the flag is set behind it
                    if E.get('wBattleMode') and i % 4 == 0 and E.get('wEnemyMonHP') + E.get('wEnemyMonHP', 1): E.put('wEnemyMonHP', 0); E.put('wEnemyMonHP', 1, 1)
                    mash(i); E.tick()
                    if k in flags(): break
                eq('mons', where, (got, k in flags()), ((sp, q['l']), True), 3); continue
            if q['t'] == 'gift':
                want = (lambda a, b: b[1] > a[1] and (b[2][-1] == (sp, q['l']) or b[2][-1][1] == q['l'] and q['n'] in ('Odd Egg', 'Togepi')))
                day = [(1, 12), (1, 22)]
            else: want = lambda a, b: E.get('wBattleMode') == 1 and (E.get('wEnemyMonSpecies'), E.get('wEnemyMonLevel')) == (sp, q['l']); day = [(5, 12)] if 'Friday' in q.get('h', '') else [(1, 12)]
            
            def base():                                      # the things people and Pokemon wait for in the bag, the Poke Flute on the radio
                scene(mp['c'])
                if k[0] == 'e': setkey(k, False)
                for i, n in enumerate(('SQUIRTBOTTLE', 'RAINBOW WING', 'SILVER WING', 'CLEAR BELL')):
                    if n in ITEMNO: c = E.get('wNumKeyItems'); E.put('wNumKeyItems', ITEMNO[n], c + 1); E.put('wNumKeyItems', 255, c + 2); E.put('wNumKeyItems', c + 1)
            res = seek(m, (q['x'], q['y'] + (q['n'] == 'Snorlax')), want, base=base, when=day, limit=40, frames=1500, flute=q['n'] == 'Snorlax')
            ok('mons', where, res is not None, 'not met or got here', 3)
            if res: notes.append(('Pokemon', *where, q.get('h', ''), res[0]))


def trades():
    """each trade with the Pokemon the page names in front of the party: what comes back"""
    for m, mp in DO.items():
        for q in mp.get('td', []):
            if not mine(q): continue
            res = None; want, sex = (q['want'].split(' ') + [''])[:2]
            for dv in (0xFFFF, 0x0000, 0x7777):               # the DVs decide the gender
                def setup():
                    E.put('wPartySpecies', DEX[want]); E.put('wPartyMon1Species', DEX[want]); E.put('wPartyMon1Level', 37); E.put('wPartyMon1DVs', dv >> 8); E.put('wPartyMon1DVs', dv & 255, 1)
                a, b, d = spot(m, q['x'], q['y']); enter(m, a, b, setup=setup); E.put('wPlayerDirection', d); was = flags()
                for i in range(6000):
                    mash(i); E.tick()
                    if q['k'] in flags() - was and E.get('wPartyMon1Species') == DEX[q['get']] and i % 60 == 0: break
                if E.get('wPartyMon1Species') == DEX[q['get']]: res = dv; break
            ok('trades', (name(m), q['want'], q['get']), res is not None, 'no trade', 2)
            if res is None: continue
            if sex: ok('trades', (name(m), q['want'], 'gender'), sex == ('\u2640' if res == 0 else '\u2642'), res)
            dvs = E.bytes('wPartyMon1DVs', 2); f = ' '.join(q['f']); D4 = [dvs[0] >> 4, dvs[0] & 15, dvs[1] >> 4, dvs[1] & 15]; hp = sum((v & 1) << 3 - i for i, v in enumerate(D4)); ot = R.rom and ''.join(chr(v - 0x80 + 65) if 0x80 <= v < 0x9A else '' for v in E.bytes('wPartyMonOTs', 11)[:next((i for i, v in enumerate(E.bytes('wPartyMonOTs', 11)) if v == 0x50), 11)])
            nick = ''.join(chr(v - 0x80 + 65) if 0x80 <= v < 0x9A else chr(v - 0xA0 + 97) if 0xA0 <= v < 0xBA else '?' for v in E.bytes('wPartyMonNicknames', 11)[:next((i for i, v in enumerate(E.bytes('wPartyMonNicknames', 11)) if v == 0x50), 11)]); item = R.item(E.get('wPartyMon1Item')) if E.get('wPartyMon1Item') else ''
            ok('trades', (name(m), q['get'], 'level kept'), E.get('wPartyMon1Level') == 37 and 'Same level' in f, E.get('wPartyMon1Level'))
            ok('trades', (name(m), q['get'], 'details'), fold(nick) == fold(q['nick']) and f"DVs: HP {hp}, Attack {D4[0]}, Defense {D4[1]}, Speed {D4[2]}, Special {D4[3]}" in f and f"OT {ot}, ID {int.from_bytes(E.bytes('wPartyMon1ID', 2), 'big'):05d}" in f and (not item or fold('Holds ' + item) in fold(f)), (nick, hp, D4, ot, int.from_bytes(E.bytes('wPartyMon1ID', 2), 'big'), item, q['nick'], q['f']), 5)
            notes.append(('trade', name(m), q['want'], 'wants', {0xFFFF: 'any or male', 0: 'female', 0x7777: 'other'}[res], q['f']))


PARTS = dict(wild=wild, fish=fish, trees=trees, trainers=trainers, sight=sight, items=items, hidden=hidden, warps=warps, edges=edges, shops=shops, talk=talk, mons=mons, trades=trades)
if __name__ == '__main__':
    for p in sys.argv[2:] or PARTS:
        t = time.time(); PARTS[p](); print(ver, p, f'{time.time() - t:.0f} s', flush=True)
    print(ver, dict(done), len(bad), 'different')
    for b in bad: print('  DIFF', *b)
    for n in notes: print('  note', *n)
    sys.exit(bool(bad))
