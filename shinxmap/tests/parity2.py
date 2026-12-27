#!/usr/bin/env python3
"""Gen 2 data parity. Parses the decomp's asm text on its own (no import from the builder, no ROM) and compares with the shipped JSON."""
import json, re, sys
from collections import Counter
from pathlib import Path
H = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(H / 'tests/audit')); from common import LEFT_OUT; GSC = H.parent / 'gsc'; bad = []; n = Counter()
key = lambda s: re.sub(r'[^A-Z0-9]', '', s.upper().replace('\u2642', 'M').replace('\u2640', 'F').replace('\u00c9', 'E'))
num = lambda s: int(s.replace('$', '0x'), 0)

def lines(repo, f, ver):
    """asm lines with IF DEF(_GOLD) style blocks resolved"""
    on = [True]
    for l in (GSC / repo / f).read_text().splitlines():
        l = l.split(';')[0].rstrip(); h = re.match(r'\s*(IF|ELIF|ELSE|ENDC)\b\s*(!?)(?:DEF\((\w+)\))?', l, re.I)
        if h:
            v = (h[3] or '').strip('_').lower() == ver; v = v != bool(h[2]); k = h[1].upper()
            if k == 'IF': on.append(v)
            elif k == 'ENDC': on.pop()
            else: on[-1] = v if k == 'ELIF' else not on[-1]
        elif all(on) and l.strip(): yield l.strip()

def grass(repo, f, ver):
    out, cur = {}, None
    for l in lines(repo, f, ver):
        h = re.match(r'(?:def_(?:grass|water)_wildmons|map_id) (\w+)', l)
        if h: cur = out.setdefault(h[1], []); continue
        h = re.match(r'db\s+(\d+), (\w+)$', l)
        if h and cur is not None: cur.append((int(h[1]), h[2]))
    return out

def fold(rows):
    d = {}
    for sp, lv, p in rows: q = d.setdefault(key(sp), [0, []]); q[0] += p; q[1] += lv if isinstance(lv, list) else [lv]
    return {s: (round(p, 1), min(l), max(l)) for s, (p, l) in d.items()}
def shown(rows): return {key(r[0]): (round(r[1], 1), int(r[2].split('-')[0]), int(r[2].split('-')[-1])) for r in rows}
def same(a, b): return a.keys() == b.keys() and all(abs(a[k][0] - b[k][0]) < .25 and a[k][1:] == b[k][1:] for k in a)
def check(c, what, *x):
    n[what] += 1
    if not c: bad.append((what, *x))

for gk, vers in (('gs', ('gold', 'silver')), ('c', ('crystal',))):
    D = json.loads((H / f'site/gen2/data/{gk}.json').read_text()); M = {m['c']: m for m in D['maps'].values()}; id2 = {i: m['c'] for i, m in D['maps'].items()}
    for ver in vers:
        repo = 'pokecrystal' if ver == 'crystal' else 'pokegold'; W = {}
        for f, k in (('johto_grass', 'g'), ('kanto_grass', 'g'), ('swarm_grass', 'sg'), ('johto_water', 's'), ('kanto_water', 's'), ('swarm_water', 'ss')):
            for m, r in grass(repo, f'data/wild/{f}.asm', ver).items(): W[m, k] = r
        for (m, k), r in W.items():
            if m not in M: continue
            e = M[m]['e'][ver].get(k)
            if k in ('g', 'sg'):
                for t in range(3): check(e and same(fold([(s, l, p) for (l, s), p in zip(r[t * 7:t * 7 + 7], (30, 30, 20, 10, 5, 4, 1))]), shown(e[t][1])), 'grass table', ver, m, k, t)
            else: check(e and same(fold([(s, [l, l + 4], p) for (l, s), p in zip(r, (60, 30, 10))]), shown(e[1])), 'surf table', ver, m, k)
        for m, q in M.items():
            for k in ('g', 'sg', 's', 'ss'): check(k not in q['e'][ver] or (m, k) in W, 'no invented table', ver, m, k)
        # headbutt and rock smash
        sets, cur, T = {}, [], []
        for l in lines(repo, 'data/wild/treemons.asm', ver):
            h = re.match(r'(TreeMonSet_\w+):', l)
            if h: cur = cur + [h[1]] if cur and not sets.get(cur[-1]) else [h[1]]; [sets.setdefault(c, []) for c in cur]
            h = re.match(r'dw (TreeMonSet_\w+)', l)
            if h: T.append(h[1])
            h = re.match(r'db\s+(-?\d+)(?:, (\w+),\s*(\d+))?', l)
            if h:
                for c in cur: sets[c].append((h[2], int(h[3]), int(h[1])) if h[2] else None)
        consts = re.findall(r'const (TREEMON_SET_\w+)', (GSC / repo / 'constants/pokemon_data_constants.asm').read_text()); live = consts[1:] if ver == 'crystal' else consts[1:-2]
        sect = None
        for l in lines(repo, 'data/wild/treemon_maps.asm', ver):
            if l.endswith(':'): sect = 'rock' if 'Rock' in l else 'tree'
            h = re.match(r'treemon_map (\w+),\s*(\w+)', l)
            if h and sect == 'rock' and M[h[1]]['n'] in LEFT_OUT[ver]['rock smash']: check('rock' not in M[h[1]]['e'][ver], 'rock table left out', ver, h[1]); continue      # no rock there
            if h and sect == 'tree' and M[h[1]]['n'] in LEFT_OUT[ver]['headbutt']: check('tree' not in M[h[1]]['e'][ver], 'headbutt table left out', ver, h[1]); continue      # not one tree there
            if h:
                e = M[h[1]]['e'][ver].get(sect); tb = sets[T[consts.index(h[2])]] if h[2] in live else []; parts = [[]]
                for x in tb: parts.append([]) if x is None else parts[-1].append(x)
                parts = [p for p in parts if p]; check((not parts and not e) or (e and len(e) == len(parts) and all(same(fold(p), shown(q)) for p, q in zip(parts, e))), sect + ' table', ver, h[1])
    # trainers, items, warps: compared per map with the map script
    repo = 'pokecrystal' if gk == 'c' else 'pokegold'; ver = vers[0]
    parties, cls, cn = {}, None, Counter()
    order = [l.split()[1] for l in lines(repo, 'data/trainers/party_pointers.asm', ver) if l.startswith('dw ')]; cur = None; group = None
    for l in lines(repo, 'data/trainers/parties.asm', ver):
        h = re.match(r'(\w+Group):', l)
        if h: group = order.index(h[1]) if h[1] in order else None; idx = 0; continue
        h = re.match(r'db "([^"]*)@", TRAINERTYPE_(\w+)', l)
        if h and group is not None: idx += 1; cur = parties[group, idx] = (h[1], h[2], []); continue
        h = re.match(r'db\s+(\d+), (\w+)(?:,\s*(.*))?$', l)
        if h and cur: cur[2].append((int(h[1]), h[2], [x.strip() for x in (h[3] or '').split(',') if x.strip()]))
    tid, g, i = {}, -1, 0
    for l in lines(repo, 'constants/trainer_constants.asm', ver):
        h = re.match(r'trainerclass (\w+)', l)
        if h: g += 1; i = 0; gn = h[1]; continue
        h = re.match(r'const (\w+)', l)
        if h and g >= 0: i += 1; tid[gn, h[1]] = g - 1, i
    learn, sp = {}, None
    for l in lines(repo, 'data/pokemon/evos_attacks.asm', ver):
        h = re.match(r'(\w+)EvosAttacks:', l)
        if h: sp = key(h[1]); learn[sp] = []; continue
        h = re.match(r'db (\d+), (\w+)$', l)
        if h and sp: learn[sp].append((int(h[1]), h[2]))
    alias = {'NIDORANF': 'NIDORANF', 'FARFETCHD': 'FARFETCHD'}; mv_alias = {'PSYCHICM': 'PSYCHIC'}
    mk = lambda s: mv_alias.get(key(s), key(s))
    def match(P, party):
        name, kind, mons = P
        if len(mons) != len(party): return False
        for (lv, s, rest), q in zip(mons, party):
            if key(s) != key(q[0]) or lv != q[1]: return False
            item = rest.pop(0) if 'ITEM' in kind and len(rest) in (1, 5) else None
            if item and item != 'NO_ITEM':
                if len(q) < 4 or key(item) != key(q[3]): return False
            if 'MOVES' in kind: want = [mk(x) for x in rest if x != 'NO_MOVE']
            else:
                want = []
                for a, b in learn[key(s)]:
                    if a > lv: break                         # the game stops at the first later level too; Muk's list is out of order
                    if mk(b) not in want: want = (want + [mk(b)])[-4:]
            if want != [mk(x) for x in q[2]]: return False
            if item: rest.insert(0, item)
        return True
    files = {m: re.search(r'(\w+)_MapEvents:', (f.read_text()))[1] for f in [] for m in []}
    attrs = dict((b, a) for a, b in re.findall(r'^\s*map_attributes (\w+), (\w+),', (GSC / repo / 'data/maps/attributes.asm').read_text(), re.M))
    for c, m in M.items():
        L = list(lines(repo, f'maps/{attrs[c]}.asm', ver)); txt = '\n'.join(L)
        raw = (GSC / repo / f'maps/{attrs[c]}.asm').read_text(); txt = re.sub(r'^(?:' + '|'.join(re.findall(r'^(\w+): *; unreferenced', raw, re.M) + ['NoSuchLabel']) + r'):\n(?:(?!\w+:).*\n?)*', '', txt, flags=re.M)
        lab = {}; cur = None
        for l in L:
            h = re.match(r'(\w+):', l)
            if h: cur = h[1]; lab[cur] = []
            elif cur: lab[cur].append(l)
        ob = [[x.strip() for x in l.split(None, 1)[1].split(',')] for l in L if l.startswith('object_event ')]
        have = {}; [have.setdefault((t['x'], t['y']), []).append(t) for t in m['tr']]
        for o in ob:
            x, y, kind, sight, scr = int(o[0]), int(o[1]), o[9], o[10], o[11]
            if kind == 'OBJECTTYPE_TRAINER' and scr != 'ObjectEvent':
                a, b = re.match(r'trainer (\w+), (\w+)', next(l for l in lab[scr] if l.startswith('trainer '))).groups(); ts = have.get((x, y), [])
                check(any(t['s'] == int(sight) and match(parties[tid[a, b]], t['p']) for t in ts), 'trainer party and sight', gk, c, a, b)
            elif kind == 'OBJECTTYPE_ITEMBALL':
                it = re.match(r'itemball (\w+)(?:, (\d+))?', next(l for l in lab[scr] if l.startswith('itemball'))); it, q = it[1], it[2]
                got = [v[2] for v in m['vi'] if v[:2] == [x, y]]; w = key(it.replace('TM_', '').replace('HM_', '')); w = mv_alias.get(w, w)
                check(any(key(z).endswith(w + ('X' + q if q and q != '1' else '')) for z in got), 'item ball', gk, c, it, got)
        check(len(m['vi']) == sum(o[9] == 'OBJECTTYPE_ITEMBALL' for o in ob), 'item ball count', gk, c)
        hid = [[x.strip() for x in l.split(None, 1)[1].split(',')] for l in L if l.startswith('bg_event ') and 'BGEVENT_ITEM' in l]
        check(len(hid) == len(m['hi']), 'hidden item count', gk, c)
        for x, y, _k, s in hid:
            it = re.match(r'hiddenitem (\w+)', lab[s][0])[1]; check(any(v[:2] == [int(x), int(y)] and key(v[2]) == key(it) for v in m['hi']), 'hidden item', gk, c, it)
        # every loadtrainer team on the map is shown somewhere on it
        teams = [t['p'] for t in m['tr']] + [q['p'] for t in m['tr'] for q in t.get('re', [])]
        for a, b in set(re.findall(r'^loadtrainer (\w+), (\w+)', txt, re.M)):
            if (a, b) in tid: check(any(match(parties[tid[a, b]], q) for q in teams), 'scripted battle or rematch', gk, c, a, b)
        for a in set(re.findall(r'^fruittree (\w+)', txt, re.M)): check(sum(z[0] == 'tree' for z in m['xt']) >= 1, 'fruit tree', gk, c, a)
        mons = {(key(p['n']), p['l']) for p in m.get('pm', [])} | {(key(q[0]), q[2]) for s in m.get('sh', []) for q in s['l'] if len(q) > 2 and q[2]}
        for a, l in set(re.findall(r'^(?:loadwildmon|givepoke) (\w+), (\d+)', txt, re.M)):
            if (c, a) == ('ROUTE_29', 'RATTATA'): check((key(a), int(l)) not in mons, 'the catching lesson is not an encounter', gk); continue
            check((key(a), int(l)) in mons, 'gift, prize or overworld Pokemon', gk, c, a, l)
        given = [z[3] for z in m['xt'] if z[0] == 'item'] + [q[0] for s in m.get('sh', []) for q in s['l']] + [p.get('h', '') for p in m.get('pm', [])]
        for it in set(re.findall(r'^(?:verbose)?giveitem (\w+)', txt, re.M)) - {'ITEM_FROM_MEM'}:
            w = key(re.sub('^(TM|HM)_', '', it)); w = {**mv_alias, 'BLACKBELTI': 'BLACKBELT'}.get(w, w); check(any(key(z).endswith(w) for z in given), 'item given by a person or sign', gk, c, it)
        # warps: a marker cell must name the destination the script gives
        wp = {(int(a), int(b)): (d, w) for a, b, d, w in re.findall(r'^warp_event\s+(\d+),\s*(\d+), (\w+), (-?\d+)', txt, re.M)}
        dorm = {(int(d[1]), int(d[2])) for d in json.loads((H / 'build_report.json').read_text())['gen2'][gk]['dormant'] if d[0] == c}; seen = set()
        for k in m['m']:
            if k['k'] in ('warp', 'hole'):
                for z in k['c']:
                    seen.add(tuple(z)); d, w = wp.get(tuple(z), (None, 0)); check(w == '-1' or [id2[str(q[0])] for q in k['d']] == [d], 'warp destination', gk, c, z, d)
            elif k['k'] == 'lift': seen |= {tuple(z) for z in k['c']}
        for z in wp: check(z in seen or z in dorm, 'warp has a marker or a reason', gk, c, z)
        con = re.findall(rf'^\s*map_attributes {attrs[c]},.*\n((?:\s*connection .*\n)*)', (GSC / repo / 'data/maps/attributes.asm').read_text(), re.M)[0]
        check(sorted(re.findall(r'connection \w+, \w+, (\w+)', con)) == sorted(id2[str(k['d'][0][0])] for k in m['m'] if k['k'] == 'edge'), 'map edges', gk, c)
for k, v in n.items(): print(f'{v:6d} {k}')
print('FAIL' if bad else 'PASS', len(bad), 'mismatches of', sum(n.values())); [print('  ', b) for b in bad[:40]]; sys.exit(bool(bad))
