#!/usr/bin/env python3
"""Compares everything site/gen1/data/*.json holds with the three ROMs, and lists what the ROMs have and the site does not.
Usage: python3 tests/audit/gen1.py [all]      exit code 1 when anything differs"""
import base64
import bisect
import re
import sys
from collections import Counter, defaultdict

from common import LEFT_OUT, Report, fold, load
from rom1 import Rom1, bcd, consts

R = Report()
WAYS = {(0, 1): 'S', (0, -1): 'N', (-1, 0): 'W', (1, 0): 'E'}
SHOW = 10**6 if 'all' in sys.argv else 8


def summary(rows, crate, name):
    """[(species, level, percent)] as the site lists it: one row per species, most frequent first"""
    d = {}
    for sp, lv, pc in rows: q = d.setdefault(sp, [0, []]); q[0] += pc; q[1].append(lv)
    return {fold(name(s)): (round(p, 1), f'{min(l)}-{max(l)}' if min(l) != max(l) else str(l[0]), crate(s)) for s, (p, l) in d.items()}


def table(l): return {fold(n): (p, lv, c) for n, p, lv, c in l}


def near(a, b): return a.keys() == b.keys() and all(abs(a[k][0] - b[k][0]) < .11 and a[k][1:] == b[k][1:] for k in a)


def wild(g, d, gm):
    name, sl = lambda s: g.mon[s], [n / 2.56 for n in g.slots()]
    for m, M in d.items():
        e = M['e'][gm]; (gr, gl), (wr, wl) = g.wild(m); w = M['n']
        for kind, rate, l, k in (('wild tables, land', gr, gl, 'g'), ('wild tables, water', wr, wl, 's')):
            R.eq(gm, 'encounter rates', (w, k), rate, e[k][0]); a = summary([(s, v, p) for (s, v), p in zip(l, sl)], g.catch, name); b = table(e[k][1])
            R.ok(gm, kind, max(1, 3 * len(a)))
            if not near(a, b): R.bad.append((gm, kind, w, a, b))
        if w in LEFT_OUT[gm]['fishing']:                      # no place to cast a rod from
            R.eq(gm, 'fishing', (w, 'left out'), ([], False), (e['r'], M['water'])); continue
        a, b = summary(g.super_rod(m), g.catch, name), table(e['r']); R.ok(gm, 'fishing', max(1, 3 * len(a)))
        if not near(a, b): R.bad.append((gm, 'fishing', w, a, b))
        ts = M['t']; wet = any(g.cell(m, x, y) == 0x14 for y in range(M['h'] * 2) for x in range(M['w'] * 2))
        if wet != M['water'] and ts in (0, 3, 5, 7, 13, 14, 17, 22, 23): R.bad.append((gm, 'fishing', (w, 'water'), wet, M['water']))
        # a table nobody can use: water rate without water
        if wr and not wet: R.note(gm, 'water table on a map without water', w)
    for m in g.header:
        if m not in d and any(x[0] for x in g.wild(m)): R.note(gm, 'wild table on a map the site leaves out', g.const[m])


def teams(g, p, lone=0): return [(fold(g.mon[s]), lv, tuple(fold(g.moves[x]) for x in mv if x)) for s, lv, mv in p]
def shown(p): return [(fold(s), lv, tuple(fold(x) for x in mv)) for s, lv, mv in p]


LONE = {'PEWTER_GYM': 1, 'CERULEAN_GYM': 2, 'VERMILION_GYM': 3, 'CELADON_GYM': 4, 'FUCHSIA_GYM': 5, 'SAFFRON_GYM': 6, 'CINNABAR_GYM': 7, 'VIRIDIAN_GYM': 8}


def header(g, m, o):
    """(event, sight) of the trainer header a trainer's text loads: ld hl, header / call TalkToTrainer"""
    p = g.textptr(m, o['tid'])
    if g.rom[p] != 8: return None
    b = g.header[m]['bank']
    for a, op, v, reg in sorted(g.walk(p + 1, b, deep=False)):
        if op in (0xCD, 0xC3) and v == g.sym['TalkToTrainer'] and 'hl' in reg:
            h = g.at(b, reg['hl']); return (g.w(h + 2) - g.ram['wEventFlags']) * 8 + g.rom[h], g.rom[h + 1] >> 4
    return None


def trainers(g, d, gm, scripts):
    toggle, seen2 = toggles(g), []
    for m, M in d.items():
        w, H = M['n'], g.header[m]; rest = [dict(t) for t in M['tr']]; pm = list(M.get('pm', [])); f = scripts[m]
        for o in H['objs']:
            if o['kind'] != 'trainer': continue
            h = header(g, m, o); spot = (o['x'], o['y'])
            if o['cls'] <= 200:
                q = [p for p in pm if (p['x'], p['y']) == spot]; R.eq(gm, 'overworld Pokemon', (w, spot), (fold(g.mon[o['cls']]), o['num'], f'e{h[0]}'), (fold(q[0]['n']), q[0]['l'], q[0]['k']) if q else None, 4); continue
            c, n = o['cls'] - 200, o['num']; t = next((t for t in rest if (t['x'], t['y']) == spot and (fold(t['c']) == fold(g.classes[c]) or t['c'] == 'RIVAL')), None)
            if not t: R.bad.append((gm, 'trainers', (w, spot), g.classes[c], None)); continue
            rest.remove(t); R.ok(gm, 'trainers', 5)
            if (t['mv'], t['dr']) != (o['mv'], o['dr']): R.bad.append((gm, 'trainers', (w, spot, 'facing'), (o['mv'], o['dr']), (t['mv'], t['dr'])))
            R.eq(gm, 'sight and flag', (w, spot, t['c']), h[1] if h else None, t['s'])
            if h: R.eq(gm, 'sight and flag', (w, spot, t['c'], 'flag'), f'e{h[0]}', t['k'])
            else:
                k = t['k']; good = k[0] == 'e' and any(x[0] == int(k[1:]) for x in f['set']) or k[0] == 'o' and toggle.get((m, o['i'])) == int(k[1:]); R.ok(gm, 'sight and flag')
                if not good: R.note(gm, 'flag not set next to the battle: a range or another script', f"{w} {t['c']} {k} {g.events.get(int(k[1:])) if k[0] == 'e' else ''}")
            if t['c'] == 'RIVAL': continue
            lone = LONE.get(g.const[m], 0) if any(a == LONE.get(g.const[m]) for a, _ in g.facts(g.textptr(m, o['tid']) + 1, H['bank'])['lone']) else 0
            if g.const[m] in LONE and g.classes[c] in ('BROCK', 'MISTY', 'LT.SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI'): assert lone, (w, t['c'])
            a, b = teams(g, g.party(c, n, lone)), shown(t['p']); R.ok(gm, 'trainer Pokemon and moves', sum(2 + len(x[2]) for x in a))
            for x, y in zip(a, b):
                if x != y: R.bad.append((gm, 'trainer Pokemon and moves', (w, t['c'], spot), x, y))
            if len(a) != len(b): R.bad.append((gm, 'trainer Pokemon and moves', (w, t['c'], spot), a, b))
        # rivals the script starts: opponent class and team number come from the code
        for t in rest + [t for t in M['tr'] if t['c'] == 'RIVAL' and t not in rest]:
            if t.get('n') == 'Jessie & James':                # one battle for the two, started by the script
                c = g.classes.index('ROCKET'); no = {a for a, _ in f['team'] if a and a > 41}; 
                here = [o for o in H['objs'] if (o['x'], o['y']) == (t['x'], t['y'])]; R.eq(gm, 'trainers', (w, 'Jessie & James stand, one team'), (1, 1), (len(here), len(no)), 3); seen2.append(m)
                a, b = teams(g, g.party(c, no.pop())), shown(t['p']); R.eq(gm, 'trainer Pokemon and moves', (w, 'Jessie & James'), a, b, sum(2 + len(x[2]) for x in a)); R.eq(gm, 'sight and flag', (w, 'Jessie & James'), True, any(x[0] == int(t['k'][1:]) for x in f['set'])); continue
            if t['c'] != 'RIVAL': R.bad.append((gm, 'trainers', (w, t['x'], t['y']), None, t['c'])); continue
            here = [o for o in H['objs'] if (o['x'], o['y']) == (t['x'], t['y'])]; R.ok(gm, 'trainers', 2)
            if not here: R.bad.append((gm, 'trainers', (w, t['x'], t['y'], 'rival stands'), None, 'here'))
            cls = {a - 200 for a, _ in f['opp'] if a and a > 200 and g.classes[a - 200].startswith('RIVAL')}
            if not cls: cls = {o['cls'] - 200 for o in here if o['kind'] == 'trainer'}
            if not cls: R.bad.append((gm, 'trainers', (w, 'RIVAL'), 'no battle found', t['k'])); continue
            every = [teams(g, g.party(c, n)) for c in cls for n in range(1, count(g, c) + 1)]
            for p in [t['p']] + [q['p'] for q in t.get('re', [])]:
                R.ok(gm, 'trainer Pokemon and moves', sum(2 + len(x[2]) for x in p))
                if shown(p) not in every: R.bad.append((gm, 'trainer Pokemon and moves', (w, 'RIVAL', p[-1][0]), min(every, key=lambda e: sum(x != y for x, y in zip(e, shown(p))) + 9 * abs(len(e) - len(p))), shown(p)))
            R.note(gm, 'rival teams the code asks for', f"{w}: classes {sorted(cls)}, numbers {sorted({a for a, _ in f['team'] if a is not None})}, site shows {1 + len(t.get('re', []))}: {[[x[0] + str(x[1]) for x in p] for p in [t['p']] + [q['p'] for q in t.get('re', [])]]}")

    if g.yellow: R.eq(gm, 'trainers', 'maps with a battle against Jessie and James', sorted(m for m, f in scripts.items() if any(a == 230 for a, _ in f['opp'])), sorted(seen2))


def count(g, c):
    t = g.sym['TrainerDataPointers']; a = g.ptr(t // 0x4000, t + (c - 1) * 2); b = min([x for x in (g.ptr(t // 0x4000, t + i * 2) for i in range(47)) if x > a] or [a + 60]); return sum(1 for i in range(a, b) if g.rom[i] == 0) or 1


def toggles(g):
    """{(map, object): number in wToggleableObjectFlags}"""
    out, p, i = {}, g.sym['ToggleableObjectStates'], 0
    while g.rom[p] != 0xFF: out.setdefault((g.rom[p], g.rom[p + 1]), i); p += 3; i += 1
    return out


def hidden(g):
    """{map: [(x, y, argument, routine)]}"""
    out, p = {}, g.sym['HiddenEventMaps']
    if 'HiddenEventPointers' in g.sym: maps = [(g.rom[p + i], g.ptr(p // 0x4000, g.sym['HiddenEventPointers'] + i * 2)) for i in range(g.rom.index(0xFF, p) - p)]
    else:
        maps = []
        while g.rom[p] != 0xFF: maps.append((g.rom[p], g.ptr(p // 0x4000, p + 1))); p += 3
    for m, q in maps:
        l = out.setdefault(m, [])
        while g.rom[q] != 0xFF: l.append((g.rom[q + 1], g.rom[q], g.rom[q + 2], g.at(g.rom[q + 3], g.w(q + 4)))); q += 6
    return out


def items(g, d, gm):
    tg, hid = toggles(g), hidden(g); S = g.sym
    order = {k: [tuple(g.rom[p + i * 3:p + i * 3 + 3]) for i in range(120)] for k, p in (('h', S['HiddenItemCoords']), ('c', S['HiddenCoinCoords']))}
    order = {k: l[:next(i for i, q in enumerate(l) if q[0] == 0xFF)] for k, l in order.items()}
    for m, M in d.items():
        w = M['n']; a = sorted((o['x'], o['y'], fold(g.item(o['item'])) if o['item'] else 'noitem', f"o{tg.get((m, o['i']))}") for o in g.header[m]['objs'] if o['kind'] == 'item'); b = sorted((i[0], i[1], fold(i[2]), k) for i, k in zip(M['vi'], M['vk']))
        R.eq(gm, 'items', w, a, b, 4 * len(a))
        a = []
        for i, (x, y, arg, fn) in enumerate(hid.get(m, [])):
            if x >= g.header[m]['w'] * 2 or y >= g.header[m]['h'] * 2 or any(q[:2] == (x, y) for q in hid[m][:i]): continue          # past the edge; or an earlier entry of the tile answers (tests/emu: nothing to pick up)
            if fn == S['HiddenItems']: a.append((x, y, fold(g.item(arg)), f"h{order['h'].index((m, y, x))}" if (m, y, x) in order['h'] else 'no index'))
            elif fn == S['HiddenCoins']: a.append((x, y, f'{ {10: 10, 20: 20, 40: 20}.get(arg - 59, 100)}coins', f"c{order['c'].index((m, y, x))}" if (m, y, x) in order['c'] else 'no index'))
        R.eq(gm, 'hidden items', w, sorted(a), sorted((i[0], i[1], fold(i[2]), k) for i, k in zip(M['hi'], M['hk'])), 4 * len(a))
        for x, y, n, k in a:
            c = g.cell(m, x, y)
    for m, l in hid.items():
        if m not in d and any(f in (S['HiddenItems'], S['HiddenCoins']) for *_, f in l): R.note(gm, 'hidden item on a map the site leaves out', (g.const.get(m), [(x, y, g.item(a)) for x, y, a, f in l if f in (S['HiddenItems'], S['HiddenCoins'])]))
    for m, H in g.header.items():
        if m not in d and any(o['kind'] != 'npc' for o in H['objs']): R.note(gm, 'people or items on a map the site leaves out', g.const[m])


def price(g, i):
    if i >= 0xC4:
        if i < 0xC9: return 0
        b = g.rom[g.sym['TechnicalMachinePrices'] + (i - 0xC9) // 2]; return (b & 15 if (i - 0xC9) & 1 else b >> 4) * 1000
    return bcd(g.rom[g.sym['ItemPrices'] + (i - 1) * 3:][:3])


def shops(g, d, gm, scripts):
    r, S = g.rom, g.sym
    for m, M in d.items():
        w, H = M['n'], g.header[m]; sh = [s for s in M.get('sh', []) if s.get('v') in (None, gm)]; seen = []
        for x, y, tid, at in [(o['x'], o['y'], o['tid'], 'person') for o in H['objs']] + [(x, y, t, 'sign') for x, y, t in H['signs']]:
            p = g.textptr(m, tid); c = r[p]; rows = None
            if c == 0xFE: rows = [(fold(g.item(i)), price(g, i)) for i in r[p + 2:p + 2 + r[p + 1]]]; assert r[p + 2 + r[p + 1]] == 0xFF; cur = None
            elif c == 0xF5: v = S['VendingPrices']; rows = [(fold(g.item(r[v + i * 4])), bcd(r[v + i * 4 + 1:v + i * 4 + 4])) for i in range(3)]; cur = None
            elif c == 0xF7:
                n = tid - 3 if False else [t for *_, t in H['signs']].index(tid); q = S['PrizeDifferentMenuPtrs'] + n * 4; bank = q // 0x4000; e, z = g.ptr(bank, q), g.ptr(bank, q + 2); cur = 'coins'; rows = []; lv = S['PrizeMonLevelDictionary']; L = {r[lv + i * 2]: r[lv + i * 2 + 1] for i in range(6)}
                tms = r[e] >= 0xC4
                for i in range(3): rows.append((fold(g.item(r[e + i])) if tms else fold(g.mon[r[e + i]]), bcd(r[z + i * 2:z + i * 2 + 2])) + (() if tms else (L[r[e + i]],)))
            if rows is None: continue
            s = next((s for s in sh if [x, y] in [s['at'], *s.get('also', [])]), None); seen.append(s); R.eq(gm, 'shops and prizes', (w, x, y), (cur, rows), (s.get('c'), [(fold(l[0]), *l[1:]) for l in s['l']]) if s else None, 2 * len(rows))
        for s in sh:
            if s in seen: continue
            q = r.find(bytes([0xFE, len(s['l'])]) + bytes(next((i for i in range(1, 256) if fold(g.item(i)) == fold(l[0])), 0) for l in s['l']) + b'\xff', 0)
            if s['t'] == 'Clerk' and q > 0: R.eq(gm, 'shops and prizes', (w, s['at'], 'text switched by the script'), [price(g, i) for i in r[q + 2:q + 2 + r[q + 1]]], [l[1] for l in s['l']], 2 * len(s['l'])); continue
            if s['t'] == 'Coins': f = scripts[m]; R.note(gm, 'shop from a script', (w, s['at'], s['l'])); continue
            R.bad.append((gm, 'shops and prizes', (w, s['at']), None, s['l']))
    used = {g.header[m]['texts'] for m in d}


def doors(g, d, gm):
    outdoor = {m for m in d if g.header[m]['tileset'] in (0, 23)}
    for m, M in d.items():
        w, H = M['n'], g.header[m]; W = {(x, y): (t, i) for x, y, t, i in H['warps']}; seen = set()
        for k in M['m']:
            if k['k'] in ('warp', 'lift'):
                for c in map(tuple, k['c']):
                    seen.add(c); R.ok(gm, 'doors, stairs, lifts')
                    if c not in W: R.bad.append((gm, 'doors, stairs, lifts', (w, c), None, k['d'])); continue
                    t, i = W[c]
                    if t == 0xFF or k['k'] == 'lift':
                        for q in k['d']:       # back out: the other map must have a way in here
                            z = g.header[q[0]]['warps']; ok = any((x, y) == tuple(q[1:]) for x, y, *_ in z) and (k['k'] == 'lift' or any(a[2] == m for a in z) or g.const[m] in ('ROUTE_22_GATE', 'POKEMON_FAN_CLUB'))
                            if k['k'] != 'lift' and i < len(z) and (z[i][0], z[i][1]) != tuple(q[1:]): ok = False
                            if not ok: R.note(gm, 'way out to look at', (w, c, 'warp', i, 'site', g.const[q[0]], q[1:], 'there', z[i] if i < len(z) else None))
                    else:
                        z = g.header[t]['warps']; a = [t, *z[i][:2]] if i < len(z) else [t, None, None]
                        if not any(q[0] == a[0] and (a[1] is None or abs(q[1] - a[1]) + abs(q[2] - a[2]) <= len(k['c']) - 1) for q in k['d']): R.bad.append((gm, 'doors, stairs, lifts', (w, c), a, k['d']))      # two tiles of one doorway are one marker
            elif k['k'] == 'edge':
                D, c, q = k['dir'], k['c'][0], k['d'][0]; e = next((e for e in H['conns'] if e[0] == D), None); R.ok(gm, 'map edges')
                if not e: R.bad.append((gm, 'map edges', (w, D), None, q)); continue
                T = g.header[e[1]]; a = [e[1], (T['w'] * 2 - 1 if D == 'W' else 0) if D in 'WE' else c[0] + e[3], (T['h'] * 2 - 1 if D == 'N' else 0) if D in 'NS' else c[1] + e[2]]
                side = {'N': c[1] == 0, 'S': c[1] == H['h'] * 2 - 1, 'W': c[0] == 0, 'E': c[0] == H['w'] * 2 - 1}[D]
                raw = (e[2] & 255, e[3] & 255); want = {'N': T['h'] * 2 - 1 == raw[0], 'S': raw[0] == 0, 'W': T['w'] * 2 - 1 == raw[1], 'E': raw[1] == 0}[D]
                if a != q or not side or not want: R.bad.append((gm, 'map edges', (w, D, c), (a, raw), q))
            elif k['k'] == 'hole': R.ok(gm, 'holes'); holes[gm].append((m, tuple(k['c'][0]), tuple(k['d'][0])))
            else: R.note(gm, 'way by script', (w, k['c'], [d[q[0]]['n'] for q in k['d']], k['n']))
        n = sum(k['k'] == 'edge' for k in M['m']); R.eq(gm, 'map edges', (w, 'how many'), len(H['conns']), n)
        for c in W:
            if c not in seen: R.note(gm, 'warp the site calls unusable', (w, c, g.const.get(W[c][0], W[c][0])))
holes = defaultdict(list)


def fall(g, d, gm):
    """holes: coordinate lists in the scripts, DungeonWarpList for where one lands"""
    p, S, r = g.sym['DungeonWarpList'], g.sym, g.rom; L = []
    while r[p] != 0xFF: L.append((r[p], r[p + 1])); p += 2
    q = S['DungeonWarpData']; land = {k: (r[q + i * 6 + 3], r[q + i * 6 + 2]) for i, k in enumerate(L)}; n = 0
    for m, c, t in holes[gm]:
        ok = [i for (a, i), at in land.items() if a == t[0] and at == t[1:]]
        b = g.header[m]['bank']; blob = bytes((c[1], c[0])); here = r[b * 0x4000:(b + 1) * 0x4000]
        if not ok or blob not in here: R.bad.append((gm, 'holes', (d[m]['n'], c), land, t))
        n += 1
    R.eq(gm, 'holes', 'landing places used', sorted(land), sorted({k for k, at in land.items() for _, _, t in holes[gm] if (t[0], *t[1:]) == (k[0], *at)}), len(land))


def blocks(g, d, gm, data):
    for m, M in d.items():
        H = g.header[m]; R.eq(gm, 'map size, blocks, tileset', M['n'], (H['w'], H['h'], H['tileset'], H['blocks']), (M['w'], M['h'], M['t'], base64.b64decode(M['b'])), 3 + len(H['blocks']))
    for t, T in data['tilesets'].items():
        ts = g.sym['Tilesets'] + int(t) * 12; b = g.rom[ts]; x, y = base64.b64decode(T['b']), base64.b64decode(T['g']); p, q = g.ptr(b, ts + 1), g.ptr(b, ts + 3)
        R.eq(gm, 'map size, blocks, tileset', ('tileset', t), True, g.rom[p:p + len(x)] == x and g.rom[q:q + len(y)] == y, len(x) + len(y))


def palettes(g, d, gm, data):
    """SetPal_Overworld in the ROM's own order"""
    r, S = g.rom, g.sym; f = lambda v: tuple(round(x * 255 / 31) for x in (v & 31, v >> 5 & 31, v >> 10 & 31)); pc = {k: v for k, v in consts(g.src / 'constants/palette_constants.asm').items() if k.startswith('PAL_')}; pal = data['palettes']
    def close(a, b): return all(abs(int(h[i * 2:i * 2 + 2], 16) - c[i]) <= 8 for h, c in zip(a, b) for i in range(3))
    for kind, lab in (('sgb', 'SuperPalettes'), ('gbc', 'CGBBasePalettes')):
        if lab not in S: continue
        for k, v in pal[kind].items():
            if k not in pc: continue
            a = [f(g.w(S[lab] + pc[k] * 8 + i * 2)) for i in range(4)]; R.ok(gm, 'palettes', 4)
            if not close(v, a): R.bad.append((gm, 'palettes', (kind, k), a, v))
    for m, M in d.items():
        if kindless(g, m) and M['up'] is None: continue
        ts, c = M['t'], g.const[m]; last = M['up'][0] if M.get('up') else m
        if ts == 15 or c in ('TRADE_CENTER', 'COLOSSEUM'): a = 'PAL_GRAYMON'
        elif ts == 17: a = 'PAL_CAVE'
        elif m >= 0x25 and (c.startswith('CERULEAN_CAVE') or c == 'BRUNOS_ROOM'): a = 'PAL_CAVE'
        else: q = m if m < 0x25 else 0 if c == 'LORELEIS_ROOM' else last; a = 'PAL_ROUTE' if q >= 11 else [k for k, v in pc.items() if v == q + 1 and k not in ('PAL_ROUTE',)][0]
        R.eq(gm, 'palettes', (M['n'], 'map'), a, M['sgb'])
def kindless(g, m): return False


def scan(g):
    """every place in the ROM that hands something over: [(kind, what, number, label, address)]"""
    out = []; r, S = g.rom, g.sym; names = sorted(g.name)
    import bisect
    lab = lambda p: next(n for n in g.name[names[bisect.bisect_right(names, p) - 1]])
    for fn, k in (('GiveItem', 'item'), ('GivePokemon', 'mon')):
        q = bytes([0xCD, S[fn] & 255, S[fn] >> 8]); p = r.find(q)
        while p >= 0:
            if r[p - 3] == 0x01: out.append((k, r[p - 1], r[p - 2], lab(p), p))
            else: out.append((k, None, r[p - 1] if r[p - 2] == 0x0E else None, lab(p), p))
            p = r.find(q, p + 1)
    return out


def scripts_of(g):
    """facts of every map: its script, and the texts of its people and signs"""
    out = {}
    for m, H in g.header.items():
        f = defaultdict(list); roots = [(H['script'], 'map')]
        ids = [o['tid'] for o in H['objs']] + [t for *_, t in H['signs']]
        head = next((n[:-2] for n in g.name[g.at(H['bank'], g.w(g.sym['MapHeaderPointers'] + m * 2))] if n.endswith('_h')), None); tab = g.sym.get(f'{head}_ScriptPointers')
        if tab:                                              # the jump table of the map script: every entry is code
            end = min(a for a in g.name if a > tab)
            roots += [(q, 'map') for q in (g.ptr(H['bank'], a) for a in range(tab, end - 1, 2)) if q // 0x4000 in (0, H['bank'])]
        for t in range(1, max(ids or [0]) + 1): roots.append((g.textptr(m, t), t))
        for p, who in roots:
            if who == 'map': q = g.facts(p, H['bank'])
            elif g.rom[p] == 8: q = g.facts(p + 1, H['bank'])
            else: continue
            for k, l in q.items(): f[k] += l
        out[m] = f
    return out


# hidden by a script although the site has no mark: the player cannot get past it, or it is not a thing to do
KEEP = {('CERULEAN_CITY', 1): 'the rival blocks the bridge', ('CERULEAN_CITY', 2): 'hidden once he is beaten', ('BILLS_HOUSE', 2): 'Bill, hidden once he has handed over the ticket', ('BLUES_HOUSE', 1): 'Daisy', ('BLUES_HOUSE', 3): 'the map, handed over', ('OAKS_LAB', 1): 'the rival, hidden after his battle',
        ('CELADON_MANSION_ROOF_HOUSE', 2): 'Eevee, hidden once taken', ('ROCKET_HIDEOUT_B4F', 1): 'Giovanni, hidden once beaten', ('GAME_CORNER', 11): 'hidden once beaten', ('ROUTE_22', 2): 'the rival at the end, hidden after his battle',
        ('ROUTE_24', 1): 'he stops the player at the end of the bridge', ('SILPH_CO_7F', 9): 'the rival, hidden after his battle', ('POKEMON_TOWER_2F', 1): 'the rival blocks the way', ('SS_ANNE_2F', 2): 'the rival blocks the way', ('VIRIDIAN_GYM', 1): 'Giovanni, hidden once beaten'}


def missable(g, d, gm):
    """Jessie & James (Silph Co 11F) go from the screen with the rest, but their squares ask only for their own flag: never lost. The two rivals of Route 22 stand on one tile."""
    r, S = g.rom, g.sym; inv = {}; kind = {}; src = {f.stem: f.read_text() for f in (g.src / 'scripts').glob('*.asm')}
    for k, i in toggles(g).items(): inv.setdefault(i, k)
    tg = consts(g.src / 'constants/toggle_constants.asm')
    def add(m, o, why):                                      # every key the site has for this object
        ob = next((q for q in g.header[m]['objs'] if q['i'] == o), None); M = d[m]
        for k in {t['k'] for t in M['tr'] + M.get('pm', []) if ob and t.get('n') != 'Jessie & James' and (g.const[m] != 'ROUTE_22' or t['k'] == f"e{g.event['EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE']}") and (t['x'], t['y']) == (ob['x'], ob['y'])} | {k for x, k in [*zip(M['vi'], M['vk']), *((x[1:], k) for x, k in zip(M.get('xt', []), M.get('xk', [])))] if ob and tuple(x[:2]) == (ob['x'], ob['y'])}: kind.setdefault((m, k), why)
    for h in re.finditer(re.compile(b'\x3e(.)\xea' + g.ram['wToggleableObjectIndex'].to_bytes(2, 'little') + b'\x3e(.)\xcd', re.S), r):
        if g.predef(h[2][0]) != S['HideObject']: continue
        m, o = inv[h[1][0]]
        if (g.const[m], o) not in KEEP and m in d: add(m, o, 'object hidden')
    for M in d.values(): M.setdefault('mi', {})
    for n, m in g.maps.items():
        if m not in d: continue
        M, t = d[m], src.get(re.sub('[^A-Za-z0-9]', '', next((h.stem for h in (g.src / 'data/maps/headers').glob('*.asm') if re.search(rf'map_header \w+, {n},', h.read_text())), '')), '')
        if n.endswith('_GYM') or n == 'FIGHTING_DOJO':
            off = {i for a, b in re.findall(r'SetEventRange (\w+), (\w+)', t) for i in range(g.event[a], g.event[b] + 1)} | {g.event[e] for l in re.findall(r'SetEvents? ([^\n]+)', t) for e in re.findall(r'EVENT_BEAT_\w+', l)}
            for q in M['tr']:
                if int(q['k'][1:]) in off and q['c'] not in ('BROCK', 'MISTY', 'LT.SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI') and not (n == 'FIGHTING_DOJO' and q['k'] == f"e{g.event['EVENT_BEAT_KARATE_MASTER']}"): kind[m, q['k']] = 'gym leader beaten'
        if n.startswith('SS_ANNE_'):
            for k in M['vk'] + M['hk'] + [q['k'] for q in M['tr'] if q['c'] != 'RIVAL']: kind[m, k] = 'the ship leaves'
        if n.startswith('SILPH_CO_'):
            for z in re.findall(r'TOGGLE_SILPH_CO_\w+', src['SilphCo11F'] + src.get('SilphCo11F_2', '')):
                a, o = inv[tg[z]]
                if a == m and not any(q['c'] == 'GIOVANNI' and (q['x'], q['y']) == (z2['x'], z2['y']) for q in M['tr'] for z2 in g.header[m]['objs'] if z2['i'] == o): add(m, o, 'Giovanni beaten')
        for p in M.get('pm', []):
            if p['t'] == 'wild': kind.setdefault((m, p['k']), 'object hidden')
        for k in M['mi']:                                    # one of several, and Oak's Poke Balls
            if M['mi'][k][0] == 'one' or n == 'OAKS_LAB': kind.setdefault((m, k), 'one' if M['mi'][k][0] == 'one' else 'bag')
    a = {(d[m]['n'], k) for m, k in kind}; b = {(M['n'], k) for M in d.values() for k in M['mi']}; R.ok(gm, 'what can be missed', len(a))
    if any((M['n'], 't') in b for M in d.values()) or a != b: R.bad.append((gm, 'what can be missed', 'keys', sorted(a - b), sorted(b - a)))
    say = {'gym leader beaten': '^No battle after beating', 'the ship leaves': '^Gone when the ship leaves', 'Giovanni beaten': '^Gone after beating Giovanni', 'one': 'Choose|Omanyte or Kabuto'}
    for (m, k), w in kind.items():
        if k in d[m]['mi'] and w in say: R.eq(gm, 'what can be missed', (d[m]['n'], k), True, bool(re.search(say[w], d[m]['mi'][k][1])))
    R.eq(gm, 'what can be missed', 'one of several', (0 if g.yellow else 3) + 2 + 2 + 2, sum(v[0] == 'one' for M in d.values() for v in M['mi'].values()))


def healers(g, d, gm):
    """nurses: text byte $FF; everyone else who calls HealParty"""
    for m, M in d.items():
        a = sorted([o['x'], o['y']] for o in g.header[m]['objs'] if g.rom[g.textptr(m, o['tid'])] == 0xFF); b = sorted(M.get('hl', []))
        if a or b and g.const[m] not in ('REDS_HOUSE_1F', 'POKEMON_TOWER_5F', 'SILPH_CO_9F'): R.eq(gm, 'healers', M['n'], a, b, max(1, len(a)))
    i = next(i for i in range(120) if g.predef(i) == g.sym['HealParty']); q = bytes([0x3E, i, 0xCD]) + g.sym['Predef'].to_bytes(2, 'little'); at = [h.start() for h in re.finditer(re.escape(q), g.rom)]
    names = sorted(g.name); lab = sorted(g.name[names[bisect.bisect_right(names, p) - 1]][0].split('.')[0] for p in at); R.eq(gm, 'healers', 'who else calls HealParty', ['OaksLabRivalEndBattleScript', 'PokemonTower5FDefaultScript', 'RedsHouse1FMomHealScript', 'SilphCo9FNurseText'], [l for l in lab if not re.match('CableClub|DisplayPokemonCenter', l)])      # Oak's Lab: once, after the rival


def coins(g, d, gm):
    m = g.maps['GAME_CORNER']; M = d[m]; H = g.header[m]; got = []
    for x, k in zip(M['xt'], M['xk']):
        if x[0] != 'item' or not x[3].endswith(' Coins'): continue
        o = next(o for o in H['objs'] if (o['x'], o['y']) == tuple(x[1:3])); p = g.textptr(m, o['tid']); h = re.search(b'\x3e(.)\xe0' + bytes([g.ram['hCoins'] + 1 & 255]), g.rom[p:p + 160], re.S); R.eq(gm, 'coins handed over', x[3], f"{h[1].hex() if h else '?'} Coins", x[3], 2)


AIDE = {'hm05flash': 10, 'itemfinder': 30, 'expall': 50}
def handed(g, d, gm, scripts):
    """what people hand over: the item, the person and the flag. The label of the code that hands it over names the person's text; Yellow has some of them in other banks as ...Print..."""
    plain = lambda s: fold(re.sub(r'Print|Script|Text|Receive|Give|\..*', '', s)); site = {}
    lead = {'BROCK', 'MISTY', 'LT.SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI'}; rods = {'oldrod': 3, 'goodrod': 4, 'superrod': 5}; rom = {}
    for k, a, n, l, p in scan(g):
        if k == 'item' and a: rom.setdefault(fold(g.item(a)), []).append((l, n, p))
    for m, M in d.items():
        for x, k in zip(M.get('xt', []), M.get('xk', [])):
            if x[3].endswith(' Coins'): continue
            num, it = re.fullmatch(r'(?:(\d) )?(.*)', x[3]).groups(); it = fold(it); it = 'pokeball' if it == 'pokeballs' else it; w = (M['n'], x[3]); o = next((o for o in g.header[m]['objs'] if (o['x'], o['y']) == (x[1], x[2])), None); R.ok(gm, 'handed over', 4)
            if not o: R.bad.append((gm, 'handed over', w, 'nobody there', x)); continue
            at = g.textptr(m, o['tid']); who = [plain(n) for n in g.name.get(at, [])]; site[it] = w
            if it in AIDE:                                       # hOaksAideRequirement, hOaksAideRewardItem
                i = next(i for i in range(1, 256) if fold(g.item(i)) == it); b = g.rom[at:at + 120]; f = g.facts(at + 1, g.header[m]['bank'])
                R.eq(gm, 'handed over', w, (True, f"{AIDE[it]} species caught", True), (bytes([0x3E, AIDE[it], 0xE0]) in b and bytes([0x3E, i, 0xE0]) in b, M.get('cd', {}).get(k), k in [f'e{e}' for e, _ in f['set']]), 3); continue
            if it not in rom: R.bad.append((gm, 'handed over', w, 'no GiveItem for it', x)); continue
            l, n, p = rom[it][0]; R.eq(gm, 'handed over', (*w, 'how many'), n, int(num or 1))
            start = g.sym[l.split('.')[0]]; f = g.facts(start + (g.rom[start] == 8), start // 0x4000)
            tr = next((t['c'] for t in M['tr'] if (t['x'], t['y']) == (x[1], x[2])), None)
            same = plain(l) in who or 'GiveDrinkToGirl' in l and (0x4000 + start % 0x4000).to_bytes(2, 'little') in g.rom[at:at + 120] or tr in lead and re.search(r'TM\d\d', l) and g.header[m]['bank'] == p // 0x4000 or l in ('ViridianMartOaksParcelScript', 'OaksLabOak1Text.give_poke_balls')
            if not same and it not in ('nugget',): R.bad.append((gm, 'handed over', w, 'another person', l, g.name.get(at), tr))
            ok = k == f's{rods[it]}' and any(a == g.ram['wStatusFlags1'] and b == rods[it] for (a, b), _ in f['setram']) if it in rods else k[0] == 'o' and it == 'tm28dig' if it == 'tm28dig' else k in [f'e{e}' for e, _ in f['set'] + scripts[m]['set']]
            if not ok: R.bad.append((gm, 'handed over', w, 'another flag', k, f['set'], f['setram']))
    left = set(rom) - set(site); R.eq(gm, 'handed over', 'all of them on the page', [], sorted(left))


def main():
    for key, games in (('rb', ('red', 'blue')), ('y', ('yellow',))):
        data = load(f'gen1/data/{key}.json'); d = {int(k): v for k, v in data['maps'].items()}
        for gm in games:
            g = Rom1(gm); sc = scripts_of(g)
            wild(g, d, gm); trainers(g, d, gm, sc); items(g, d, gm); shops(g, d, gm, sc); doors(g, d, gm); fall(g, d, gm); blocks(g, d, gm, data); palettes(g, d, gm, data); missable(g, d, gm); healers(g, d, gm); coins(g, d, gm); handed(g, d, gm, sc)
            nm = lambda s: g.mon[s]
            for k, l in (('old', g.old_rod()), ('good', g.good_rod())):
                R.ok(gm, 'fishing', 3)
                if not near(summary(l, g.catch, nm), table(data['rods'][k])): R.bad.append((gm, 'fishing', k + ' rod', l, data['rods'][k]))
            for n, i in data['dex'].items(): s = next(s for s in range(1, 191) if fold(g.mon[s]) == fold(n)); R.eq(gm, 'dex numbers', n, g.dex[s], i)
            for n, (st, ty) in data['st'].items(): s = next(s for s in range(1, 191) if fold(g.mon[s]) == fold(n)); R.eq(gm, 'base stats', n, list(g.rom[g.base(s) + 1:][:5]), st, 5)
            t = g.sym['TradeMons']; bn = {f'n{i}': (g.rom[t + i * 14], g.rom[t + i * 14 + 1], g.text(t + i * 14 + 3, 11)) for i in range(10)}; got = [(M, q) for M in d.values() for q in M.get('td', [])]
            for M, q in got: a = bn[q['k']]; R.eq(gm, 'trades', M['n'], (fold(g.mon[a[0]]), fold(g.mon[a[1]]), a[2]), (fold(q['want']), fold(q['get']), q['nick']), 3)
            use = {a for m in d for a, _ in sc[m]['trade']}; R.eq(gm, 'trades', 'used by a map', sorted(x for x in use if x is not None), sorted(int(q['k'][1:]) for _, q in got))
            gifts = [(k, g.item(a) if k == 'item' and a else g.mon[a] if a else '?', n, l, hex(p)) for k, a, n, l, p in scan(g)]
            mon = {(fold(q[1]), q[2]) for q in gifts if q[0] == 'mon'}; many = {q[2] for q in gifts if q[0] == 'mon' and q[1] == '?'}; one = {'bulbasaur', 'charmander', 'squirtle', 'pikachu', 'hitmonlee', 'hitmonchan', 'omanyte', 'kabuto', 'aerodactyl'}
            for M in d.values():
                for p in M.get('pm', []):
                    s, w = fold(p['n']), (M['n'], p['n'], p['l'])
                    if p['t'] == 'gift': R.eq(gm, 'gift Pokemon', w, True, (s, p['l']) in mon or s in one and (p['l'] in many or p['l'] == 5 and M['n'] == "Oak's Lab"), 2)
                    elif p['t'] == 'battle' or s == 'snorlax': i = next(i for i in range(1, 191) if fold(g.mon[i]) == s); a = g.ram['wCurOpponent'].to_bytes(2, 'little'); R.eq(gm, 'overworld Pokemon', w, True, bytes([0x3E, i, 0xEA]) + a + bytes([0x3E, p['l']]) in g.rom, 2)
            R.eq(gm, 'gift Pokemon', 'none missing', sorted(mon - {(a, b) for a, b in mon if a in ('', fold('?'))}), sorted({(fold(p['n']), p['l']) for M in d.values() for p in M.get('pm', []) if p['t'] == 'gift'} & mon), 1)
            R.note(gm, 'handed over in the ROM', '\n    ' + '\n    '.join(map(str, gifts)))
    return R.show(SHOW)


if __name__ == '__main__': sys.exit(1 if main() else 0)
