#!/usr/bin/env python3
"""Compare site/gen2/data/{gs,c,gsj,cj}.json with the Gold, Silver and Crystal ROMs of both regions, each ROM by itself. python3 tests/audit/gen2.py [all]; exit 1 on differences"""
import base64
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import HERE, LEFT_OUT, Report, fold, load
from rom2 import Rom2

R = Report(); SHOW = 10**6 if 'all' in sys.argv else 8
MART_LINK = {'POKECENTER_2F', 'TRADE_CENTER', 'COLOSSEUM', 'TIME_CAPSULE', 'MOBILE_TRADE_ROOM', 'MOBILE_BATTLE_ROOM'}


# ---- wild Pokemon
def table(g, rows):
    """rows (chance, species, level or (low, high)) summed per species, as the page does"""
    p, lv = defaultdict(float), defaultdict(set)
    for c, s, l in rows: p[s] += c; lv[s] |= set(l if isinstance(l, tuple) else (l,))
    return {fold(g.mon[s]): (round(p[s], 1), f'{min(lv[s])}-{max(lv[s])}' if len(lv[s]) > 1 else str(min(lv[s])), g.rom[g.sym['BaseData'] + (s - 1) * 32 + 9]) for s in p}
def site(rows): return {fold(n): (p, lv, c) for n, p, lv, c in rows}
def near(a, b): return a.keys() == b.keys() and all(abs(a[k][0] - b[k][0]) < .11 and a[k][1:] == b[k][1:] for k in a)
def cells(d): return sum(3 for _ in d) or 1


def encounters(g):
    """{map: the same fields as the site}"""
    r, S, out = g.rom, g.sym, defaultdict(dict); pct = lambda b: round(b * 100 / 256, 1)
    P = [(r[S['GrassMonProbTable'] + i * 2] - (r[S['GrassMonProbTable'] + i * 2 - 2] if i else 0)) for i in range(7)]; W = [(r[S['WaterMonProbTable'] + i * 2] - (r[S['WaterMonProbTable'] + i * 2 - 2] if i else 0)) for i in range(3)]
    for f, labels in (('g', ('JohtoGrassWildMons', 'KantoGrassWildMons')), ('sg', ('SwarmGrassWildMons',))):
        for l in labels:
            p = S[l]
            while r[p] != 0xFF: out[g.num[r[p], r[p + 1]]][f] = [(pct(r[p + 2 + t]), table(g, [(P[i], r[p + 6 + t * 14 + i * 2], r[p + 5 + t * 14 + i * 2]) for i in range(7)])) for t in range(3)]; p += 47
    for f, labels in (('s', ('JohtoWaterWildMons', 'KantoWaterWildMons')), ('ss', ('SwarmWaterWildMons',))):
        for l in labels:
            p = S[l]
            while r[p] != 0xFF: out[g.num[r[p], r[p + 1]]][f] = (pct(r[p + 2]), table(g, [(W[i], r[p + 4 + i * 2], (r[p + 3 + i * 2], r[p + 3 + i * 2] + 4)) for i in range(3)])); p += 9
    def fish(n):
        q = S['FishGroups'] + (n - 1) * 7; res = []
        for rod in range(3):
            both = []
            for t in (0, 1):
                p, last, rows = g.ptr(q + 1 + rod * 2), -1, []
                while 1:
                    s, l = r[p + 1], r[p + 2]
                    if not s: z = S['TimeFishGroups'] + l * 4 + t * 2; s, l = r[z], r[z + 1]
                    rows.append(((r[p] - last) * 100 / 256, s, l)); last = r[p]
                    if last == 255: break
                    p += 3
                both.append(table(g, rows))
            res.append(both)
        return res
    for m, M in g.header.items():
        if M['fish']:
            out[m]['r'] = fish(M['fish'])
            if M['fish'] in (11, 12): out[m]['sr'] = fish(M['fish'] - 5)                                   # GetFishGroupIndex: the swarm turns 11 into 6, 12 into 7
    for f, l in (('tree', 'TreeMonMaps'), ('rock', 'RockMonMaps')):
        p = S[l]
        while r[p] != 0xFF:
            if 0 < r[p + 2] < r[S['GetTreeMons'] + 1]:                                                      # 'cp n' in GetTreeMons: Gold and Silver ignore the last two sets
                q = g.ptr(S['TreeMons'] + r[p + 2] * 2); two = []
                for _ in range(2 if f == 'tree' else 1):
                    rows = []
                    while r[q] != 0xFF: rows.append((r[q], r[q + 1], r[q + 2])); q += 3
                    q += 1; two.append(table(g, rows))
                out[g.num[r[p], r[p + 1]]][f] = two if f == 'tree' else two[0]
            p += 3
    p, rows = S['ContestMons'], []
    while r[p] != 0xFF: rows.append((r[p], r[p + 1], (r[p + 2], r[p + 3]))); p += 4
    out['NATIONAL_PARK_BUG_CONTEST']['bug'] = table(g, rows); p = S['RoamMaps']
    while r[p] != 0xFF: out[g.num[r[p], r[p + 1]]]['roam'] = [g.num[r[p + 3 + 2 * i], r[p + 4 + 2 * i]] for i in range(r[p + 2])]; p += 4 + 2 * r[p + 2]
    return out


NAME = dict(g='wild land', sg='swarms', s='wild water', ss='swarms', r='fishing', sr='fishing swarms', tree='headbutt', rock='rock smash', bug='bug contest', roam='roamers')


def wild(g, d, gm, data):
    rom = encounters(g); left = []
    for m, E in rom.items():
        if m not in d: left.append((m, sorted(E))) if set(E) - {'r'} else None
    for m, M in d.items():
        E, e = rom.get(m, {}), M['e'][gm]
        for f in sorted(set(E) | set(e)):
            k = NAME[f]
            if M['n'] in LEFT_OUT[gm.replace('-jp', '')].get({'r': 'fishing', 'sr': 'fishing', 'rock': 'rock smash', 'tree': 'headbutt'}.get(f), ()): R.eq(gm, k, M['n'] + ' left out', True, f in E and f not in e); continue      # nobody can use it
            if f == 'r' and f not in e:
                if water(g, m): R.bad.append((gm, k, M['n'], 'fish group, water', 'nothing'))
                continue
            if f == 'sr' and f not in e and 'r' not in e: continue
            if f not in E or f not in e: R.eq(gm, k, M['n'] + ' ' + f, f in E and 'listed', f in e and 'listed'); continue
            a, b = E[f], e[f]
            if f == 'roam': names = [g.mon[s] for s in ((243, 244) if g.crystal else (243, 244, 245))]; R.eq(gm, k, M['n'], [fold(n) for n in names], [fold(n) for n in b], len(names)); R.eq(gm, k, M['n'] + ' next maps', sorted(a), sorted(data['maps'][str(t)]['c'] for t in data['roam'][M['id']]), len(a)); continue
            pairs = [((x[0], x[1]), (y[0], site(y[1]))) for x, y in zip(a, b)] if f in ('g', 'sg') else [((a[0], a[1]), (b[0], site(b[1])))] if f in ('s', 'ss') else [((0, x), (0, site(y))) for p, q in zip(a, b) for x, y in zip(p, q)] if f in ('r', 'sr') else \
                    [((0, x), (0, site(y))) for x, y in zip(a, b)] if f == 'tree' else [((0, a), (0, site(b if f == 'bug' else b[0])))]
            for i, (x, y) in enumerate(pairs):
                R.ok(gm, k, 1 + 4 * len(x[1]))
                if abs(x[0] - y[0]) > .11 or not near(x[1], y[1]): R.bad.append((gm, k, f"{M['n']} {f}{i}", x, y))
    if left: R.note(gm, 'wild', f'tables for maps the site has not: {left}')


def coll(g, m, x, y):
    M = g.header[m]; t = g.sym['Tilesets'] + M['tileset'] * 15; return g.rom[g.at(g.rom[t + 6], g.w(t + 7)) + M['blocks'][y // 2 * M['w'] + x // 2] * 4 + y % 2 * 2 + x % 2]
def perm(g, c): return g.rom[g.sym['CollisionPermissionTable'] + c] & 15
def water(g, m): return any(perm(g, coll(g, m, x, y)) == 1 for y in range(g.header[m]['h'] * 2) for x in range(g.header[m]['w'] * 2))


# ---- scripts: every fact a map's people, signs, squares and scenes can reach
GIVE = {'giveitem', 'verbosegiveitem', 'verbosegiveitemvar'}


def facts(g, m):
    """[dict(k kind, a arguments, x, y, who, o object, c checks, p address, f events set after it)]"""
    out = []
    for who, x, y, o, p, c in g.roots(m):
        L = g.walk(p, c); val = {}
        for q in L:
            n, v = q['n'], q['v']
            if n in GIVE | {'loadtrainer', 'loadwildmon', 'givepoke', 'giveegg', 'trade', 'fruittree', 'pokemart', 'special', 'jumpstd', 'callstd', 'swarm', 'setevent', 'clearevent', 'disappear', 'givecoins', 'takecoins', 'checkcoins', 'takemoney', 'elevator', 'variablesprite', 'halloffame', 'callasm', 'warp', 'warpfacing', 'setflag', 'addcellnum'}:
                out.append(dict(k=n, a=v, x=x, y=y, who=who, o=o, c=q['c'], p=q['p'], f=g.after(q['p']) if n in GIVE | {'givepoke', 'giveegg', 'loadtrainer', 'loadwildmon', 'trade'} else []))
    return out


FACE = {6: 'S', 7: 'N', 8: 'W', 9: 'E', 4: 'NS', 5: 'WE'}
def team(g, c, i): n, p = g.party(c, i); return fold(n), tuple((fold(g.mon[s]), lv, tuple(fold(g.moves[x]) for x in mv), fold(g.items[it]) if it else '') for s, lv, mv, it in p)
def shown(r): return fold(r.get('n', '?').replace('?', '')), tuple((fold(q[0]), q[1], tuple(fold(x) for x in q[2]), fold(q[3]) if len(q) > 3 and q[3] else '') for q in r['p'])


def trainers(g, d, gm, F):
    for m, M in d.items():
        H = g.header[m]; mine = {(o['x'], o['y'], f"e{g.w(o['script'])}"): o for o in H['obj'] if o['type'] == 2 and g.rom[o['script'] + 2]}; got = {(t['x'], t['y'], t['k']): t for t in M['tr'] if t.get('v') in (None, gm)}
        for k, o in mine.items():
            c, i = g.rom[o['script'] + 2], g.rom[o['script'] + 3]
            if o['script'] < 0x4000: R.note(gm, 'trainers', f'{m} {k}: an object without a script of its own (ObjectEvent)'); continue
            t = got.get(k); R.ok(gm, 'trainers: place, flag', 3)
            if not t: R.bad.append((gm, 'trainers: place, flag', M['n'], (*k, g.classes[c], g.party(c, i)[0]), 'missing')); continue
            R.eq(gm, 'trainers: class, name', M['n'], (fold(g.classes[c]), team(g, c, i)[0].replace('pkmn', '')), (fold(t['c']), shown(t)[0]), 2); R.eq(gm, 'trainers: sight, facing', f"{M['n']} {t['c']} {t.get('n')}", (o['sight'], FACE.get(o['move'], 'SNWE')), (t['s'], t['f']), 2)
            a, b = team(g, c, i)[1], shown(t)[1]; R.eq(gm, 'trainers: Pokemon, levels, moves', f"{M['n']} {t['c']} {t.get('n')}", a, b, sum(2 + len(x[2]) for x in a))
        # battles from scripts, a trainer's own rematches among them: the same set of teams on the map
        fight = defaultdict(list)
        for q in F[m]:
            if q['k'] == 'loadtrainer': fight[tuple(q['a'])].append(q)
        own = {(g.rom[o['script'] + 2], g.rom[o['script'] + 3]) for o in mine.values()}
        a = Counter({(fold(g.classes[c]), *team(g, c, i)): 1 for c, i in set(fight) - own if c < len(g.classes)}); b = Counter({(fold(t['c']), *shown(t)): 1 for t in M['tr'] for t in [dict(t, c=t['c'])] + [dict(z, c=z['c']) for z in t.get('re', [])]})
        for c, i in own: b.pop((fold(g.classes[c]), *team(g, c, i)), None)
        for x in a: R.ok(gm, 'battles from scripts and rematches', 1 + sum(2 + len(z[2]) for z in x[2]))
        if a != b: R.bad.append((gm, 'battles from scripts and rematches', M['n'], [(x[0], x[1], [z[:2] for z in x[2]]) for x in a - b], [(x[0], x[1], [z[:2] for z in x[2]]) for x in b - a]))
        for (x, y, k), t in got.items():
            if (x, y, k) in mine: continue
            who = [(q['x'], q['y'], q['who'], [g.events.get(e) for e in q['f']]) for q in F[m] if q['k'] == 'loadtrainer' and fold(g.classes[q['a'][0]]) == fold(t['c'])]
            R.ok(gm, 'battles from scripts: flag'); fl = {f'e{e}' for q in F[m] if q['k'] == 'loadtrainer' for e in q['f']}
            if k[0] == 'e' and k not in fl and k not in {f"e{e}" for q in F[m] if q['k'] == 'setevent' for e in q['a']}: R.bad.append((gm, 'battles from scripts: flag', M['n'], who, (t['c'], t.get('n'), k, g.events.get(int(k[1:])))))


# in a script of the map, and rightly not a gift of its own on the page
NOT_GIFT = {('LAKE_OF_RAGE', 'redscale'): "in the line below Gyarados", ('BATTLE_TOWER_1F', 'terusama'): 'the number of an item in memory: five of a random vitamin', ('DAY_CARE', 'eggticket'): 'with a Mobile Adapter only, for an egg the service sent: left out (delta)'}


def items(g, d, gm, F):
    for m, M in d.items():
        coin = {(q['x'], q['y'], q['a'][0]) for q in F[m] if q['k'] == 'givecoins' and not any(x[0] == 'checkmoney' for x in q['c'])}; have = {(x[1], x[2], int(x[3].split()[0])) for x in M['xt'] if x[3].endswith(' Coins')}
        if coin or have: R.eq(gm, 'coins handed over', M['n'], sorted(coin), sorted(have), 3 * len(coin))
        H = g.header[m]; a = {(o['x'], o['y'], f"e{o['flag']}", fold(g.item(g.rom[o['script']])) + (f"x{g.rom[o['script'] + 1]}" if g.rom[o['script'] + 1] > 1 else '')) for o in H['obj'] if o['type'] == 1}
        b = {(x[0], x[1], k, fold(x[2])) for x, k in zip(M['vi'], M['vk'])}
        for x in a: R.ok(gm, 'item balls', 4)
        if a != b: R.bad.append((gm, 'item balls', M['n'], sorted(a - b), sorted(b - a)))
        a = {(o['x'], o['y'], f"e{g.w(o['script'])}", fold(g.item(g.rom[o['script'] + 2]))) for o in H['bg'] if o['kind'] == 7}; b = {(x[0], x[1], k, fold(x[2])) for x, k in zip(M['hi'], M['hk'])}
        for x in a: R.ok(gm, 'hidden items', 4)
        if a != b: R.bad.append((gm, 'hidden items', M['n'], sorted(a - b), sorted(b - a)))
        a = {(q['x'], q['y'], f"t{q['a'][0] - 1}", fold(g.item(g.rom[g.sym['FruitTreeItems'] + q['a'][0] - 1]))) for q in F[m] if q['k'] == 'fruittree'}; b = {(x[1], x[2], k, fold(x[3])) for x, k in zip(M['xt'], M['xk']) if x[0] == 'tree'}
        for x in a: R.ok(gm, 'fruit trees', 4)
        if a != b: R.bad.append((gm, 'fruit trees', M['n'], sorted(a - b), sorted(b - a)))
        # handed over: what, and whether the page's flag is one the script sets after it
        a = {}
        for q in F[m]:
            if q['k'] in GIVE and q['a'][0] and not any(x[0] == 'moved' or x[0] == 'checkver' and x[-1] != gm.startswith('silver') for x in q['c']): a.setdefault(fold(g.item(q['a'][0])), []).append(q)
        sold = {fold(l[0]) for s in M.get('sh', []) for l in s['l']}; b = {fold(x[3]): k for x, k in zip(M['xt'], M['xk']) if x[0] == 'item' and not x[3].endswith(' Coins') and (len(x) < 5 or x[4] == gm)}; spot = {fold(x[3]): (x[1], x[2]) for x in M['xt'] if x[0] == 'item'}
        for n in a.keys() | b.keys():
            if n in sold and n not in b: continue
            R.ok(gm, 'items handed over', 2)
            if n in a and n not in b and (m, n) in NOT_GIFT: R.note(gm, 'not a gift on the page', (M['n'], n, NOT_GIFT[m, n])); continue
            if n not in a or n not in b: R.bad.append((gm, 'items handed over', M['n'], n in a and (n, a[n][0]['who'], a[n][0]['x'], a[n][0]['y'], [g.events.get(e, e) for e in a[n][0]['f']]), n in b and (n, b[n]))); continue
            at = {(q['x'], q['y']) for q in a[n]}; R.ok(gm, 'items handed over')
            if spot[n] not in at: R.note(gm, 'handed over: place to look at', (M['n'], n, spot[n], sorted(at, key=str)))
            k = b[n]; sets = {f'e{e}' for q in a[n] for e in q['f']}
            if k[0] == 'e' and k not in sets: R.note(gm, 'handed over: flag to look at', f"{M['n']} {n} site {k} {g.events.get(int(k[1:]))}; the script sets {[g.events.get(e, e) for q in a[n] for e in q['f']]}")
            if k[0] == 'x' and sets: R.note(gm, 'handed over: no flag on the page', f"{M['n']} {n}; the script sets {sorted({g.events.get(e, e) for q in a[n] for e in q['f']})}")


# ---- shops, prizes, trades, Pokemon handed over or standing there, healers
def price(g, i): return g.w(g.sym['ItemAttributes'] + (i - 1) * 7)
def mart(g, i): p = g.ptr(g.sym['Marts'] + i * 2); return sorted((fold(g.item(x)), price(g, x)) for x in g.rom[p + 1:p + 1 + g.rom[p]])
def pairs(g, l, n): p = g.sym[l]; return sorted((fold(g.item(g.rom[p + 1 + i * 3])), g.w(p + 2 + i * 3)) for i in range(n or g.rom[p]))


def shops(g, d, gm, F):
    r = g.rom
    for m, M in d.items():
        rom, sh = {}, [s for s in M.get('sh', []) if s.get('v') in (None, gm)]; week = [w for w in M.get('wk', []) if w.get('l')]
        for q in F[m]:
            if q['k'] == 'pokemart':
                t, i = q['a']; l = pairs(g, 'BargainShopData', 0) if t == 2 else None if t == 4 else mart(g, i); at = (q['x'], q['y'])
                if t == 4: rom['roof 1'] = (at, pairs(g, 'RooftopSaleMart1', 0)); rom['roof 2'] = (at, pairs(g, 'RooftopSaleMart2', 0))
                else: rom.setdefault((t, i), (at, l)); 
        site = [(tuple(s['at']), sorted((fold(l[0]), l[1]) for l in s['l'])) for s in sh] + [(tuple(w['at']), sorted((fold(l[0]), l[1]) for l in w['l'])) for w in week]
        big = max((len(v[1]) for v in rom.values()), default=0)
        for k, (at, l) in rom.items():
            R.ok(gm, 'shops', 2 * len(l) + 2)
            if m == 'GOLDENROD_DEPT_STORE_5F':                                             # four lists, one per state of two flags; the page has the full one
                if not any(set(l) <= set(z) and len(z) == big and a == at for a, z in site): R.bad.append((gm, 'shops', (M['n'], k, at), l, site))
            elif not any(l == z and (a == at or at in [(q['x'], q['y']) for q in F[m] if q['k'] == 'pokemart' and tuple(q['a']) == k]) for a, z in site): R.bad.append((gm, 'shops', (M['n'], k, at), l, site))
        left = [z for z in site if z[1] not in [v[1] for v in rom.values()]]
        # coins and money by script: price checked right before the thing is handed over
        got = defaultdict(set)
        for q in F[m]:
            if q['k'] in GIVE | {'givepoke', 'givecoins'}:
                for c in q['c']:
                    if c[0] in ('checkcoins', 'checkmoney', 'takemoney'):
                        n = int(c[1]) if c[0] == 'checkcoins' else int.from_bytes(bytes(eval(c[2])), 'big'); w = fold(g.item(q['a'][0])) if q['k'] in GIVE else (fold(g.mon[q['a'][0]]), q['a'][1]) if q['k'] == 'givepoke' else f"{q['a'][0]}coins"
                        got[w].add((n, q['x'], q['y']))
        for at, l in left:
            s = next(s for s in sh + week if tuple(s['at']) == at and sorted((fold(x[0]), x[1]) for x in s['l']) == l)
            if s['t'] == 'Vending machine': R.eq(gm, 'prizes, machines, sellers', (M['n'], 'tiles of the machines'), sorted({a[1:] for x in s['l'] for a in got[fold(x[0])]}), sorted(tuple(a) for a in [s['at'], *s.get('also', [])]))
            for x in s['l']:
                w = (fold(x[0]), x[2]) if len(x) > 2 and x[2] and s['t'] == 'Prizes' else fold(x[0]); R.ok(gm, 'prizes, machines, sellers', 3 if isinstance(w, tuple) else 2)
                if not any(a[0] == x[1] and (a[1:] == at or s['t'] == 'Vending machine') for a in got.get(w, ())):
                    if m == 'RADIO_TOWER_2F': p = g.sym['BuenaPrizeItems']; L = {fold(g.item(r[p + 2 * i])): r[p + 2 * i + 1] for i in range(9)}; 
                    else: L = {}
                    if L.get(w) != x[1]: R.bad.append((gm, 'prizes, machines, sellers', (M['n'], s['t'], at), sorted(got.get(w, [])), x))
        sold = {(fold(x[0]), x[2]) if len(x) > 2 and x[2] and s['t'] == 'Prizes' else fold(x[0]) for s in sh for x in s['l']}
        for w, z in got.items():
            if w not in sold and w not in {fold(x[3]) for x in M['xt']}: R.note(gm, 'paid for by script, not a shop on the page', (M['n'], w, sorted(z)))


def pokemon(g, d, gm, F):
    r = g.rom; seen = set()
    for m, M in d.items():
        here = [q for q in F[m] if q['k'] in ('givepoke', 'giveegg', 'loadwildmon') and not any(c[0] in ('checkcoins', 'moved') for c in q['c'])]
        a = {(('wild' if q['k'] == 'loadwildmon' else 'gift'), fold(g.mon[q['a'][0]]), q['a'][1]): q for q in here if not (not g.crystal and any(c[0] == 'checkver' and c[1] != gm.startswith('silver') for c in q['c']))}
        pm = [p for p in M.get('pm', []) if p.get('v') in (None, gm)]; b = {(p['t'], fold(p['n']), p['l']) for p in pm}
        if m == 'ROUTE_29': a = {k: v for k, v in a.items() if ('scene', 1) not in v['c'] and v['who'] != 'square'}                                   # the catching lesson, not a battle of the player
        for q in F[m]:                                       # given in machine code: species, level and item stand there as ld a, n
            n = g.special[q['a'][0]] if q['k'] == 'special' else ''
            if n.startswith('GiveShuckle'): p = g.sym['GiveShuckle']; z = r[p:p + 120]; lv = z.index(b'\x3e\xd5'); a['gift', 'shuckle', next(z[i + 1] for i in range(lv + 2, 60) if z[i] == 0x3E)] = q; R.eq(gm, 'overworld and gift Pokemon', 'Shuckle holds a Berry', True, any(z[i] in (0x3E, 0x36) and fold(g.item(z[i + 1])) == 'berry' for i in range(110)))
            if n.startswith('GiveOddEgg') and g.jp: R.note(gm, 'Odd Egg', (M['n'], 'for an Egg Ticket, which the Day Care gives with a Mobile Adapter only: left out')); continue
            if n.startswith('GiveOddEgg'):
                p = g.sym['OddEggs']; size = 59; a['gift', 'oddegg', r[p + 31]] = q; sp = [t for t in M['pm'] if t['n'] == 'Odd Egg'][0]['sp']; R.eq(gm, 'overworld and gift Pokemon', 'Odd Egg, species', sorted({fold(g.mon[r[p + i * size]]) for i in range(14)}), sorted(fold(x) for x in sp), 14)
        for x in a: R.ok(gm, 'overworld and gift Pokemon', 5)
        x, y = set(a) - b, b - set(a)
        if x or y: R.bad.append((gm, 'overworld and gift Pokemon', M['n'], [(k, a[k]['who'], a[k]['x'], a[k]['y'], a[k]['c'][-3:]) for k in x], sorted(y)))
        for p in pm:
            q = [q for q in here if fold(g.mon[q['a'][0]]) == fold(p['n'])]
            if not q: continue
            if not any((z['x'], z['y']) == (p['x'], p['y']) for z in q): R.note(gm, 'Pokemon: place to look at', (M['n'], p['n'], (p['x'], p['y']), [(z['who'], z['x'], z['y']) for z in q]))
            fl = {f'e{e}' for z in q for e in z['f']} | {f"e{z['o']['flag']}" for z in q if z['o']}
            if p['k'] not in fl: R.note(gm, 'Pokemon: flag to look at', (M['n'], p['n'], p['k'], g.events.get(int(p['k'][1:])) if p['k'][0] == 'e' else '', sorted({g.events.get(int(e[1:]), e) for e in fl})))
        for q in F[m]:
            if q['k'] == 'trade':
                i = q['a'][0]; S = g.trade; p = g.sym['NPCTrades'] + i * S['size']
                if (m, i) in seen: continue
                seen.add((m, i)); a = (q['x'], q['y'], f'n{i}', fold(g.mon[r[p + 1]]) + ('f' if r[p + S['sex']] == 2 else 'm' if r[p + S['sex']] == 1 else ''), fold(g.mon[r[p + 2]]), g.nick(p + 3)); t = next((t for t in M.get('td', []) if t['k'] == f'n{i}'), None)
                D = p + S['dv']; dv = [r[D] >> 4, r[D] & 15, r[D + 1] >> 4, r[D + 1] & 15]; txt = [f"DVs: HP {sum((v & 1) << 3 - j for j, v in enumerate(dv))}, Attack {dv[0]}, Defense {dv[1]}, Speed {dv[2]}, Special {dv[3]}", f'OT {g.nick(p + S['ot'])}, ID {g.w(p + S['id']):05}', 'Holds ' + g.item(r[p + S['item']])]
                R.eq(gm, 'trades', M['n'], (a, [fold(x) for x in txt]), t and ((t['x'], t['y'], t['k'], fold(t['want']), fold(t['get']), t['nick']), [fold(x) for x in t['f'][1:]]), 13)
        heal = {(q['x'], q['y']) for q in F[m] if q['k'] == 'special' and 'HealParty' in g.special[q['a'][0]]}; site = {tuple(h) for h in M.get('hl', [])}
        for h in site: R.ok(gm, 'healers', 1)
        if heal != site: (R.bad.append((gm, 'healers', M['n'], sorted(heal - site, key=str), sorted(site - heal))) if site - heal else R.note(gm, 'heals and is not marked', (M['n'], [(q['who'], q['x'], q['y'], [str(g.events.get(int(c[1])) if c[0] == 'checkevent' else c) + ('' if c[-1] else ' not set') for c in q['c']][-3:]) for q in F[m] if q['k'] == 'special' and 'HealParty' in g.special[q['a'][0]]])))
    R.eq(gm, 'trades', 'used', sorted({i for _, i in seen}), sorted(int(t['k'][1:]) for M in d.values() for t in M.get('td', [])))


# ---- doors, edges, drawing
def usable(c): return c >> 4 == 7 or c in (0x60, 0x68)


def doors(g, d, gm, F):
    ids = {M['id']: m for m, M in d.items()}; lift = {}
    for m in d:
        for q in F[m]:
            if q['k'] == 'elevator': p = g.at(q['p'] // 0x4000, q['a'][0]); lift[m] = {(g.num[g.rom[p + 3 + 4 * i], g.rom[p + 4 + 4 * i]], g.rom[p + 2 + 4 * i]) for i in range(g.rom[p])}
    for m, M in d.items():
        H = g.header[m]; mk = {tuple(c): k for k in M['m'] if k['k'] in ('warp', 'hole', 'lift') for c in k['c']}; used = set()
        for i, (x, y, n, t) in enumerate(H['warp']):
            c = coll(g, m, x, y); k = mk.get((x, y)); used.add((x, y))
            if not k:
                if usable(c) and t in d: R.note(gm, 'warp without a marker', (M['n'], (x, y), hex(c), t, n))
                continue
            R.ok(gm, 'doors, stairs, lifts, holes', 4)
            if not usable(c) and k.get('n') != 'Opens during the story': R.bad.append((gm, 'doors, stairs, lifts, holes', (M['n'], (x, y)), hex(c), 'a way in'))
            if (c in (0x60, 0x68)) != (k['k'] == 'hole'): R.bad.append((gm, 'doors, stairs, lifts, holes', (M['n'], (x, y)), hex(c), k['k']))
            to = {(ids[str(q[0])], q[1], q[2]) for q in k['d']}
            if m in lift: R.eq(gm, 'doors, stairs, lifts, holes', (M['n'], 'lift'), {(a, *g.header[a]['warp'][w - 1][:2]) for a, w in lift[m]}, to); continue
            if n == 255: want = {(a, X, Y) for a in d for X, Y, N, T in g.header[a]['warp'] if T == m and N == i + 1}; ok = {a[0] for a in to} == {a[0] for a in want} and to <= want
            else: w = g.header[t]['warp']; e = (t, *w[n - 1][:2]) if n <= len(w) else (t, None, None); want = {e}; ok = any(a[0] == t and (e[1] is None or abs(a[1] - e[1]) + abs(a[2] - e[2]) <= len(k['c']) - 1) for a in to) and len(to) == 1
            if not ok: R.bad.append((gm, 'doors, stairs, lifts, holes', (M['n'], (x, y)), sorted(want, key=str), sorted(to, key=str)))
        for c in set(mk) - used: R.bad.append((gm, 'doors, stairs, lifts, holes', (M['n'], c), 'no warp', mk[c]))
        E = [k for k in M['m'] if k['k'] == 'edge']; R.eq(gm, 'map edges', (M['n'], 'which'), sorted((D, t) for D, t, *_ in H['conn']), sorted((k['dir'], ids[str(k['d'][0][0])]) for k in E), len(H['conn']) + 1)
        for k in E:
            D, t, yy, xx = next(c for c in H['conn'] if c[0] == k['dir']); T = g.header[t]; (x, y), (X, Y) = k['c'][0], k['d'][0][1:]; s = lambda v: v - 256 if v > 127 else v; R.ok(gm, 'map edges', 2)
            if ((x, X) if D in 'WE' else (y, Y)) != dict(N=(0, T['h'] * 2 - 1), S=(H['h'] * 2 - 1, 0), W=(0, T['w'] * 2 - 1), E=(H['w'] * 2 - 1, 0))[D] or (Y - y - s(yy) if D in 'WE' else X - x - s(xx)): R.bad.append((gm, 'map edges', (M['n'], D, (x, y)), (t, yy, xx), (X, Y)))
        # taken along by a script
        a = {(g.num.get((q['a'][-3] & 255, q['a'][-3] >> 8)), *q['a'][-2:]) for q in F[m] if q['k'] in ('warp', 'warpfacing')} - {(None, 0, 0)}; b = {(ids[str(q[0])], *q[1:]) for k in M['m'] if k['k'] == 'script' for q in k['d']}
        for _ in b: R.ok(gm, 'taken along by a script', 3)
        if a != b: (R.bad if b - a and not {x[0] for x in b - a} <= {'ROUTE_36_NATIONAL_PARK_GATE', 'GOLDENROD_MAGNET_TRAIN_STATION', 'SAFFRON_MAGNET_TRAIN_STATION'} else R.notes).append((gm, 'taken along by a script', M['n'], sorted(a - b), sorted(b - a)) if b - a and not {x[0] for x in b - a} <= {'ROUTE_36_NATIONAL_PARK_GATE', 'GOLDENROD_MAGNET_TRAIN_STATION', 'SAFFRON_MAGNET_TRAIN_STATION'} else (gm, 'taken along by a script', (M['n'], 'ROM', sorted(a - b), 'site', sorted(b - a))))


def lz(r, p):
    out = bytearray()
    while r[p] != 0xFF:
        k, n = r[p] >> 5, r[p] & 31
        if k == 7: k, n = r[p] >> 2 & 7, (r[p] & 3) << 8 | r[p + 1]; p += 1
        p += 1; n += 1
        if k == 0: out += r[p:p + n]; p += n
        elif k == 1: out += r[p:p + 1] * n; p += 1
        elif k == 2: out += (r[p:p + 2] * n)[:n]; p += 2
        elif k == 3: out += bytes(n)
        else:
            if r[p] > 127: q = len(out) - (r[p] & 127) - 1; p += 1
            else: q = r[p] << 8 | r[p + 1]; p += 2
            for i in range(n): b = out[q - i if k == 6 else q + i]; out.append(int(f'{b:08b}'[::-1], 2) if k == 5 else b)
    return bytes(out)


SPECIAL = {'TILESET_POKECOM_CENTER': 'PokeComPalette', 'TILESET_BATTLE_TOWER_INSIDE': 'BattleTowerInsidePalette', 'TILESET_HOUSE': 'HousePalette', 'TILESET_RADIO_TOWER': 'RadioTowerPalette'}


def drawing(g, d, gm, data):
    r, S = g.rom, g.sym; col = lambda p: tuple(round((g.w(p) >> s & 31) * 255 / 31) for s in (0, 5, 10)); same = lambda h, c: all(abs(int(h[i * 2:i * 2 + 2], 16) - c[i]) <= 8 for i in range(3)); P = data['palettes']
    from rom1 import consts
    ts = {i: n for n, i in consts(g.src / 'constants/tileset_constants.asm').items() if n.startswith('TILESET_')}; pre = consts(g.src / 'constants/scgb_constants.asm'); done = set()
    for m, M in d.items():
        H = g.header[m]; R.eq(gm, 'map size, blocks', M['n'], (H['w'], H['h'], H['blocks']), (M['w'], M['h'], base64.b64decode(M['b'])), 2 + len(H['blocks']))
        night = H['pal'] in (2, 4); t = {0: 1, 1: 1, 2: 2, 3: 0, 4: 2}[H['pal']]; R.eq(gm, 'palettes', (M['n'], 'always night, dark'), (night, H['pal'] == 4), (M['nite'], bool(M.get('dark'))), 2)
        env = H['env']; q = g.ptr(S['EnvironmentColorsPointers'] + env * 2) + t * 8; a = [col(S['TilesetBGPalette'] + r[q + i] * 8 + j * 2) for i in range(8) for j in range(4)]; name = ts[H['tileset']]
        if g.crystal and name in SPECIAL: a = [col(S[SPECIAL[name]] + i * 2) for i in range(32)]
        elif g.crystal and name == 'TILESET_ICE_PATH' and env != 3: a = [col(S['IcePathPalette'] + i * 2) for i in range(32)]
        elif g.crystal and name == 'TILESET_MANSION': a = None
        if a and env in (1, 2): a[25:27] = [col(S['RoofPals'] + H_group(g, m) * 8 + (4 if t == 2 else 0) + j * 2) for j in (0, 1)]
        if a: R.ok(gm, 'palettes', 32); b = P['gbc'][M['gbc']]; bad = [i for i in range(32) if not same(b[i], a[i])]; R.bad.append((gm, 'palettes', (M['n'], 'GBC', bad), [a[i] for i in bad][:4], [b[i] for i in bad][:4])) if bad else None
        i = pre['PREDEFPAL_NITE'] if t == 2 else {2: pre['PREDEFPAL_ROUTES'], 4: pre['PREDEFPAL_DUNGEONS'], 7: pre['PREDEFPAL_DUNGEONS'], 5: pre['PREDEFPAL_VERMILION'], 6: pre['PREDEFPAL_PEWTER']}.get(env, r[S['MapGroupRoofSGBPalInds'] + H_group(g, m)])
        a = [col(S['PredefPals'] + i * 8 + j * 2) for j in ((1, 2, 2, 3) if t == 2 else range(4))]; R.ok(gm, 'palettes', 4); b = P['sgb'][M['sgb']]
        if not all(map(same, b, a)): R.bad.append((gm, 'palettes', (M['n'], 'SGB'), a, b))
        if M['t'] in done: continue
        done.add(M['t']); T = data['tilesets'][M['t']]; t = S['Tilesets'] + H['tileset'] * 15; gfx = bytearray(lz(r, g.at(r[t], g.w(t + 1)))); meta = g.at(r[t + 3], g.w(t + 4)); n = r[S['MapGroupRoofs'] + H_group(g, m)]
        if 'r' in M['t']: gfx[0xA0:0xA0 + 144] = r[S['Roofs'] + n * 144:][:144]
        b, x = base64.b64decode(T['b']), base64.b64decode(T['g']); R.eq(gm, 'tiles', M['t'], (True, True), (bytes(v if v < 0x80 else v - 0x20 for v in r[meta:meta + len(b)]) == b, bytes(gfx[:len(x)]).ljust(len(x), b'\0') == x), len(b) + len(x))
    for n, i in data['dex'].items(): R.eq(gm, 'dex numbers', n, i, next(s for s in range(1, 252) if fold(g.mon[s]) == fold(n)))
    ty = {i: n for n, i in consts(g.src / 'constants/type_constants.asm').items()}
    for n, (st, tp) in data['st'].items(): s = data['dex'][n]; p = S['BaseData'] + (s - 1) * 32; R.eq(gm, 'base stats', n, (list(r[p + 1:p + 7]), list(dict.fromkeys(ty[x].replace('_TYPE', '').title() for x in r[p + 7:p + 9]))), (st, tp), 8)
def H_group(g, m): return g.maps[m][0]


# ---- what a later event takes away
START = 'PLAYERS_HOUSE_2F'                                    # InitializeEventsScript: hides what comes later
KEEP = {'EVENT_BEAT_ROCKET_GRUNTM_1': 'he is the event', 'EVENT_GOT_CHARCOAL_IN_CHARCOAL_KILN': 'comes back', 'EVENT_BEAT_SAGE_KOJI': 'he opens the way to Suicune', 'EVENT_RECEIVED_CARD_KEY': 'needed for the event', 'EVENT_BEAT_ROCKET_EXECUTIVEF_2': 'story',
        'EVENT_RIVAL_BURNED_TOWER': 'story', 'EVENT_BEAT_CHAMPION_LANCE': 'the battle itself starts from the squares before him'}


def missable(g, d, gm, F):
    setby = defaultdict(set)
    for m in g.maps:
        for q in F.get(m) or facts(g, m):
            if q['k'] == 'setevent': setby[q['a'][0]].add((m, q['x'], q['y']))
            if q['k'] == 'disappear' and 2 <= q['a'][0] < len(g.header[m]['obj']) + 2: setby[g.header[m]['obj'][q['a'][0] - 2]['flag']].add((m, q['x'], q['y']))
    for m, M in d.items():
        mi = M.get('mi', {}); want = {}
        for o in g.header[m]['obj']:
            if o['type'] == 2 and o['script'] >= 0x4000: e = g.w(o['script']); gone = o['flag'] != 0xFFFF and {z for z in setby[o['flag']] if z[0] != START}; beat = {z for z in setby[e] if z[1:] != (o['x'], o['y'])}
            elif o['type'] == 0:
                e = next((q['f'][0] for q in F[m] if q['k'] == 'loadtrainer' and q['o'] is o and q['f']), None)
                if e is None: continue
                gone = set(); beat = {z for z in setby[e] if z != (m, o['x'], o['y'])}
            else: continue
            name = g.events.get(e, ''); flag = g.events.get(o['flag'], '')
            if name in KEEP or flag.startswith('EVENT_FAST_SHIP_PASSENGERS_') and flag.endswith('BOUND'): continue                      # the two crossings alternate
            if gone or beat: want[f'e{e}'] = (name, sorted(gone or beat, key=str)[:2])
        site = {k for k, v in mi.items() if v[0] == 'gone' and any(t['k'] == k for t in M['tr'])} - {k for k in mi if k[0] == 'x' or 'SECURITY_CAMERA' in g.events.get(int(k[1:]), '') or g.events.get(int(k[1:])) == 'EVENT_FOUGHT_EUSINE'}
        for k in want: R.ok(gm, 'trainers one can miss', 2)
        for k in sorted(want.keys() ^ site): R.bad.append((gm, 'trainers one can miss', M['n'], want.get(k, 'stays'), mi.get(k, 'no mark')))
        # standing Pokemon: does the object go in every ending of the battle, and before the player blacks out?
        for p in M.get('pm', []):
            if p['t'] != 'wild' or p['k'] not in mi or p.get('v') not in (None, gm) or p.get('h') == 'Floor trap': continue
            q = next(q for q in F[m] if q['k'] == 'loadwildmon' and fold(g.mon[q['a'][0]]) == fold(p['n'])); L = g.walk(q['p']); go = {'win': 0, 'lose': 0, 'run': 0}
            for i, end in enumerate(go):                      # 0 won or caught, 1 lost, 2 ran: follow the one path of each ending
                a, n, var = q['p'], 0, None; seen = set()
                while a not in seen and n < 80:
                    seen.add(a); n += 1; z = g.read(a); c, v, a2 = z; bank = a // 0x4000
                    if c == 'startbattle': var = i
                    if c == 'disappear' or c == 'setevent' and f"e{v[0]}" == p['k']: go[end] = 1
                    if c == 'reloadmapafterbattle' and i == 1 or c in ('end', 'jumptext', 'checkevent') and var is not None: break
                    if c == 'ifequal' and var is not None: a2 = g.at(bank, v[1]) if var == v[0] else a2
                    elif c in ('iftrue', 'iffalse') and var is not None: a2 = g.at(bank, v[0]) if (var > 0) == (c == 'iftrue') else a2
                    elif c == 'sjump': a2 = g.at(bank, v[0])
                    a = a2
            if p['n'] == 'Celebi' and b'\x32' + g.event['EVENT_FOREST_IS_RESTLESS'].to_bytes(2, 'little') in g.rom[q['p'] - 80:q['p']]: go = dict.fromkeys(go, 1)      # nobody stands there: clearevent before the battle ends it for good
            t = 'Disappears after the battle, win or lose' if all(go.values()) else 'Disappears when defeated or caught' if go['win'] else 'stays'      # in these games one cannot run from the others, or they stay when one does
            R.eq(gm, 'overworld Pokemon that go', (M['n'], p['n']), t, mi[p['k']][1], 3)


# ---- what is there at some times of day only
def times(g, d, gm, F):
    """hours of the people on a tile, and the time the script asks for on every way to the gift or the battle; 1 morning, 2 day, 4 night"""
    SAY = {1: 'Morning only', 2: 'Day only', 4: 'Night only', 6: 'Day or night only', 5: 'Morning or night only', 3: 'Morning or day only'}
    for m, M in d.items():
        cd = M.get('cd', {}); H = g.header[m]; wk = {w.get('k') for w in M.get('wk', [])}
        there = [(t['x'], t['y'], t['k'], 'loadtrainer', None) for t in M['tr']] + [(x[1], x[2], k, 'give', fold(x[3])) for x, k in zip(M['xt'], M['xk']) if x[0] == 'item']
        for x, y, k, what, it in there:
            obs = [o for o in H['obj'] if (o['x'], o['y']) == (x, y)]; ok = 0
            if not obs or k in wk: continue
            for o in obs:
                h = 7 if o['hours'] == (255, 255) else o['hours'][1] if o['hours'][0] == 255 else None
                if h is None: R.note(gm, 'hours of an object', (M['n'], o['hours'])); h = 7
                ways = [q for q in F[m] if q['o'] is o and (q['k'] == 'loadtrainer' if it is None else q['k'] == 'givecoins' and it.endswith('coins') or q['k'] in GIVE and q['a'][0] and fold(g.item(q['a'][0])) == it)]
                if not ways: ok |= h
                for q in ways:
                    t = h
                    for c in q['c']:
                        if c[0] == 'checktime': t &= int(c[1]) if c[-1] else 7 ^ int(c[1])
                    ok |= t
            said = cd.get(k); said = said if said in SAY.values() else None
            R.eq(gm, 'times of day', (M['n'], k, it), SAY.get(ok), said)


# ---- weekdays
def weekdays(g, d, gm):
    for m, M in d.items():
        rows = [w for w in M.get('wk', []) if not w['t'].startswith('Phone rematch')]; on = defaultdict(set); times = defaultdict(set); used = False; at = defaultdict(set)
        for who, x, y, o, p, c in g.roots(m):
            all_ = g.walk(p, c)
            if not any(q['n'] == 'readvar' and g.vars.get(q['v'][0]) == 'VAR_WEEKDAY' for q in all_): continue
            used = True
            for day in range(7):
                for q in g.walk(p, c, day): on[q['p']].add(day)
            for q in all_:
                if q['n'] == 'checktime': times[p].add(q['v'][0])
        sets = {frozenset(v) for v in on.values() if len(v) < 7}; sets |= {frozenset(range(7)) - s for s in sets}
        for w in rows:
            if w['t'] == 'New Lucky Number': R.note(gm, 'weekday not in a map script', (M['n'], w['t'])); continue
            R.ok(gm, 'weekday rows', 1 + len(w['d']))
            rest = frozenset(range(7)) - set(w['d'])
            if frozenset(w['d']) not in sets and not any(x | y == rest and not x & y for x in sets for y in sets): R.bad      # checked in two steps: neither these days nor those.append((gm, 'weekday rows', (M['n'], w['t']), [sorted(s) for s in sets], w['d']))
        have = {frozenset(w['d']) for w in rows}
        if used and not rows: R.note(gm, 'weekday script without a row', (M['n'], [sorted(s) for s in sets if len(s) < 4]))
        elif used: R.note(gm, 'weekday sets without a row', (M['n'], [sorted(s) for s in sets if len(s) < 4 and s not in have and not any(s < h for h in have)])) if [s for s in sets if len(s) < 4 and s not in have and not any(s < h for h in have)] else None
    # phone calls that end in a rematch on one weekday
    r = g.rom; p = g.sym['PhoneContacts']; rom = set(); T = {1: 'morning', 2: 'day', 4: 'night'}
    for i in range(40):
        q = p + i * 12; c, n = r[q], r[q + 1]
        if not c or c > 67 or (r[q + 2], r[q + 3]) not in g.num: continue
        for z in g.walk(g.far(q + 5)):
            if z['n'] == 'setflag' and 'READY_FOR_REMATCH' in g.flags.get(z['v'][0], ''):
                wd = [x[3] for x in z['c'] if x[0] == 'readvar' and g.vars.get(int(x[1])) == 'VAR_WEEKDAY' and (x[2] == 'notequal') != x[-1]]; tm = [int(x[1]) for x in z['c'] if x[0] == 'checktime' and x[-1]]
                if wd: rom.add((g.num[r[q + 2], r[q + 3]], fold(g.classes[c]) + fold(g.party(c, n)[0]), wd[-1], T.get(tm[-1]) if tm else None))
    site = {(m, fold(w['t'].split(': ')[1]), w['d'][0], w.get('w')) for m, M in d.items() for w in M.get('wk', []) if w['t'].startswith('Phone rematch')}
    R.eq(gm, 'phone rematch days', 'all', sorted(rom - site), sorted(site - rom), 4 * len(rom))


def whole(game):
    """the Japanese file holds the differences only: put together by the page's own code"""
    return json.loads(subprocess.run(['node', '-e', f"process.stdout.write(JSON.stringify(require({json.dumps(str(HERE / 'tests/tables.js'))}).whole({json.dumps(game)})))"], capture_output=True, text=True, check=True).stdout)


ROOMS = {'crystal-jp': ('GOLDENROD_POKECENTER_1F', 'POKECOM_CENTER_ADMIN_OFFICE_MOBILE')}      # two maps of the ROM on one page: hall, office


def apart(g, d, hall, office):
    """the page as the two maps it shows, each with its own doors: those of the ROM's list. What leads from one tile of the page to another leads to the other map"""
    M = d[hall]; assert office not in d and any(q[0] == int(M['id']) for k in M['m'] for q in k['d']); own = {(x, y) for x, y, *_ in g.header[office]['warp']}; both = own & {(x, y) for x, y, *_ in g.header[hall]['warp']}; assert not both
    O = {**M, 'n': M['n'] + ', office', 'id': 'office', 'c': office, **{k: {} if isinstance(v, dict) else [] for k, v in M.items() if k in ('xt', 'xk', 'sv', 'hl', 'cd', 'mi', 'pm', 'td', 'sh', 'wk', 'tr', 'vi', 'vk', 'hi', 'hk')}, 'm': []}; rest = []
    for k in M['m']:
        inner = [q[0] == int(M['id']) for q in k['d']]; mine = [tuple(c) in own for c in k['c']]; assert all(mine) or not any(mine)
        if all(mine): O['m'].append(k)
        else: rest.append({**k, 'd': [['office', *q[1:]] if i else q for q, i in zip(k['d'], inner)]})
    d[hall] = {**M, 'm': rest}; d[office] = O


def main():
    for key, games in (('gs', ('gold', 'silver')), ('c', ('crystal',)), ('gsj', ('gold-jp', 'silver-jp')), ('cj', ('crystal-jp',))):
        if key in ('gsj', 'cj') and not (HERE.parent / 'jp_src/roms').is_dir(): print('jp_src/ is not here: the Japanese games are left out'); continue
        data = whole(games[0]) if key in ('gsj', 'cj') else load(f'gen2/data/{key}.json'); d = {}
        for i, M in data['maps'].items(): M['id'] = i; d[M['c']] = M
        for gm in games:
            if gm in ROOMS: apart(Rom2(gm), d, *ROOMS[gm])
        for gm in games:
            g = Rom2(gm); wild(g, d, gm, data); F = {m: facts(g, m) for m in d}; trainers(g, d, gm, F); items(g, d, gm, F); shops(g, d, gm, F); pokemon(g, d, gm, F); doors(g, d, gm, F); drawing(g, d, gm, data); missable(g, d, gm, F); times(g, d, gm, F); weekdays(g, d, gm)
            R.note(gm, 'maps', 'in the ROM and not on the site: ' + ' '.join(m for m in g.maps if m not in d))
    return R.show(SHOW)


if __name__ == '__main__': sys.exit(1 if main() else 0)
