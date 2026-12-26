#!/usr/bin/env python3
"""Shops, prizes, trades, gifts, healers, missable marks and rematches of 2.3.0 against the decompilations' own tables. Parses the asm text on its own, no import
from the builder. build_report.json is only used for the evidence behind the marks: every entry must name a script that exists."""
import gzip, json, re, sys
from collections import Counter
from pathlib import Path
H = Path(__file__).resolve().parent.parent; ROOT = H.parent; bad = []; n = Counter()
MV = {'PSYCHICM': 'PSYCHIC', 'BLACKBELTI': 'BLACKBELT'}


def key(s):
    s = re.sub(r'[^A-Z0-9]', '', re.sub(r'^((TM|HM)(_|\d\d ))', '', s).upper().replace('\u2642', 'M').replace('\u2640', 'F').replace('\u00c9', 'E')); return MV.get(s, s)


def check(c, what, *x):
    n[what] += 1
    if not c: bad.append((what, *x))


def asm(p, ver):
    on = [True]
    for l in p.read_text().splitlines():
        l = l.split(';')[0].rstrip(); h = re.match(r'\s*(IF|ELIF|ELSE|ENDC)\b\s*(?:DEF\((\w+)\))?', l)
        if h:
            v = (h[2] or '').strip('_').lower() == ver; k = h[1]
            if k == 'IF': on.append(v)
            elif k == 'ENDC': on.pop()
            else: on[-1] = v if k == 'ELIF' else not on[-1]
        elif all(on) and l.strip(): yield l.strip()


def site(g, v): return json.loads((H / f'site/gen{g}/data/{v}.json').read_text())


def goods(q): return tuple((key(x[0]), x[1], *([x[2]] if len(x) > 2 and x[2] else [])) for x in q['l'])


def compare(what, have, want):
    a, b = Counter(have), Counter(want); check(a == b, what, 'only on the site', list((a - b))[:3], 'only in the game', list((b - a))[:3]); n[what + ', rows'] += len(want)


def sym(name, repo): return re.search(rf' {name}$', gzip.open(H / 'sym' / (repo[4:] + '.sym.gz'), 'rt').read(), re.M)      # the home folder is not in our copy of the decompilation; the label is in its symbol file


def labels(p, ver):
    lab, cur = {}, None
    for l in asm(p, ver): h = re.match(r'(\w+):', l); cur = h[1] if h else cur; lab.setdefault(cur, []).append(l)
    return lab


# ---------- Gen 1 ----------
for v, repo, vers in (('rb', 'pokered', ('red', 'blue')), ('y', 'pokeyellow', ('yellow',))):
    R, D = ROOT / repo, site(1, v); M = D['maps'].values(); sh = [(m, q) for m in M for q in m.get('sh', [])]
    order = [i for l in asm(R / 'constants/item_constants.asm', vers[0]) for i in re.findall(r'^\s*const (\w+)', l)]; order = order[order.index('MASTER_BALL'):]
    price = {i: int(re.findall(r'bcd3 (\d+)', l)[0]) for i, l in zip(order, [l for l in asm(R / 'data/items/prices.asm', vers[0]) if l.startswith('bcd3')])}
    tms = re.findall(r'^\tadd_tm (\w+) *;', (R / 'constants/item_constants.asm').read_text(), re.M); nyb = [int(x) for l in asm(R / 'data/items/tm_prices.asm', vers[0]) if l.startswith('nybble ') for x in re.findall(r'\d+', l)]
    check(len(tms) == 50 and len(nyb) >= 50, 'TM price table', v); price.update({'TM_' + t: c * 1000 for t, c in zip(tms, nyb)})
    text = (R / 'data/items/marts.asm').read_text(); marts = [tuple((key(i.strip()), price[i.strip()]) for i in l.split(',')) for a, u, l in re.findall(r'^(\w+)::(.*)\n\tscript_mart (.+)$', text, re.M) if 'unreferenced' not in u]
    compare(f'{v} marts', [goods(q) for m, q in sh if q['t'] == 'Clerk'], marts)
    vend = tuple((key(a), int(b)) for a, b in re.findall(r'vend_item (\w+),\s*(\d+)', (R / 'data/items/vending_prices.asm').read_text())); compare(f'{v} vending', [goods(q) for m, q in sh if q['t'] == 'Vending machine'], [vend])
    coin = [q for m, q in sh if q['t'] == 'Coins']; t = (R / 'scripts/GameCorner.asm').read_text(); check(len(coin) == 1 and coin[0]['l'][0][:2] == ['50 Coins', 1000] and re.search(r'ld a, \$10\n\s*ldh \[hMoney \+ 1\], a', t) and re.search(r'ld a, \$50\n\s*ldh \[hCoins \+ 1\], a', t), f'{v} coins', coin)
    for ver in vers:
        lab = labels(R / 'data/events/prizes.asm', ver); want = []
        level = {a: int(b) for l in asm(R / 'data/events/prize_mon_levels.asm', ver) for a, b in re.findall(r'^db (\w+),\s*(\d+)', l)}
        for a, b in re.findall(r'dw (\w+Entries),\s*(\w+Cost)', '\n'.join(lab['PrizeDifferentMenuPtrs'])):
            e = [l[3:] for l in lab[a] if re.match(r'db \w', l)]; c = [int(l.split()[1]) for l in lab[b] if l.startswith('bcd2')]; assert len(e) == len(c) == 3
            want.append(tuple((key(i), k, *([level[i]] if i in level else [])) for i, k in zip(e, c)))
        compare(f'{ver} prizes', [goods(q) for m, q in sh if q['t'] == 'Prizes' and q.get('v', ver) == ver], want)
    rows = [[x.strip().strip('"') for x in l[9:].split(',')] for l in asm(R / 'data/events/trades.asm', vers[0]) if l.startswith('npctrade ')]; ids = re.findall(r'const (TRADE_FOR_\w+)', (R / 'constants/script_constants.asm').read_text()); assert len(rows) == len(ids) == 10
    used = {i for f in (R / 'scripts').glob('*.asm') for i in re.findall(r'(?:ld a, |xor a ; )(TRADE_FOR_\w+)', f.read_text())}
    compare(f'{v} trades', [(key(t['want']), key(t['get']), t['nick'], t['k']) for m in M for t in m.get('td', [])], [(key(r[0]), key(r[1]), r[3], f'n{i}') for i, r in enumerate(rows) if ids[i] in used])
    nurse = {f.stem for f in (R / 'scripts').glob('*.asm') if 'script_pokecenter_nurse' in f.read_text()}; heal = sum(bool(m.get('hl')) for m in M); check(heal >= len(nurse) > 9, f'{v} Pokemon Centers have a healer', heal, len(nurse)); n[f'{v} healers, maps'] += heal
    say = '\n'.join(f.read_text() for f in (R / 'scripts').glob('*.asm')); have = {(key(p['n']), p['l']) for m in M for p in m.get('pm', [])}
    for a, l in re.findall(r'lb bc, ([A-Z]\w+), (\d+)\n(?:.*\n){0,3}?\s*call GivePokemon', say): check((key(a), int(l)) in have, f'{v} gift Pokemon', a, l)

# ---------- Gen 2 ----------
for v, repo, vers in (('gs', 'pokegold', ('gold', 'silver')), ('c', 'pokecrystal', ('crystal',))):
    R, D = ROOT / 'gsc' / repo, site(2, v); M = {m['c']: m for m in D['maps'].values()}; sh = [(c, q) for c, m in M.items() for q in m.get('sh', [])]; ver = vers[0]
    price = {a: int(b.replace('$', '0x'), 0) for a, b in re.findall(r'^; (\w+)\n\titem_attribute (\S+),', (R / 'data/items/attributes.asm').read_text(), re.M)}
    price.update({'TM_' + t: price[f'TM{i:02d}'] for i, t in enumerate(re.findall(r'^\tadd_tm (\w+)', (R / 'constants/item_constants.asm').read_text(), re.M), 1)})
    lab = labels(R / 'data/items/marts.asm', ver); marts = {a: tuple((key(i), price[i]) for i in re.findall(r'^db ([A-Z]\w+)$', '\n'.join(b), re.M)) for a, b in lab.items() if a and a != 'Marts'}
    order = re.findall(r'dw (\w+)', '\n'.join(lab['Marts'])); const = re.findall(r'const (MART_\w+)', (R / 'constants/mart_constants.asm').read_text()); assert len(order) == len(const) >= 33, (len(order), len(const))
    label = dict((b, a) for a, b in re.findall(r'^\s*map_attributes (\w+), (\w+),', (R / 'data/maps/attributes.asm').read_text(), re.M)); want = Counter()       # which list each map's script opens
    for c in M:
        t = (R / f'maps/{label[c]}.asm').read_text()
        for kind, a in set(re.findall(r'^\tpokemart (MARTTYPE_\w+), (\w+)', t, re.M)):
            if kind == 'MARTTYPE_BARGAIN' or a == 'MART_UNDERGROUND': check(M[c].get('wk') and 'sh' not in M[c], f'{v} weekday shops stay in the weekday section', c); continue
            if kind != 'MARTTYPE_ROOFTOP': want[c, marts[order[const.index(a)]]] += 1
    five = 'GOLDENROD_DEPT_STORE_5F'; full = marts['MartGoldenrod5F4']; w = [x for x in want if x[0] == five]; check(len(w) == 4 and all(set(x[1]) <= set(full) for x in w), f'{v} Goldenrod 5F: four lists in one', w); [want.pop(x) for x in w]; want[five, tuple(sorted(full))] = 1
    note = {key(x[0]): x[3] if len(x) > 3 else None for c, q in sh if c == five and q['t'] == 'Clerk' for x in q['l']}; always = {i for i, _ in marts['MartGoldenrod5F1']}; check({i for i in note if note[i]} == set(note) - always, f'{v} Goldenrod 5F: the conditional lines say so', note)
    compare(f'{v} marts', [(c, tuple(sorted(goods(q))) if c == five else goods(q)) for c, q in sh if q['t'] == 'Clerk'], list(want.elements()))
    for c in M:                                              # prizes and vending machines: cost and action of every script
        t = '\n'.join(asm(R / f'maps/{label[c]}.asm', ver)); mine = [q for d, q in sh if d == c]; kinds = [q['t'] for q in mine]
        if 'checkcoins' in t and re.search(r'givepoke|giveitem TM_', t):
            for w in vers:
                tv = '\n'.join(asm(R / f'maps/{label[c]}.asm', w)); defs = {a: int(b) for a, b in re.findall(r'DEF (\w+)\s*EQU\s*(\d+)', tv)}; got = set()
                tv = re.sub(r'^\.(?:%s)_?\w*:\n(?:(?!\.|\w+:).*\n)*' % {'gold': 'Silver', 'silver': 'Gold'}.get(w, 'None'), '', tv, flags=re.M)          # one ROM, the script asks which version runs
                for part in re.split(r'\n(?=checkcoins )', tv)[1:]:
                    a = part.split('\n')[0].split()[1]; g = re.search(r'^(?:giveitem (\w+)|givepoke (\w+), (\w+))', part, re.M)
                    if g: got.add((key(g[1] or g[2]), int(a) if a.isdigit() else defs[a], *([int(g[3])] if g[3] else [])))
                shown = {x for q in mine if q['t'] == 'Prizes' and q.get('v', w) == w for x in goods(q)}; check(got == shown and len(got) == 6, f'{v} prizes', c, w, got ^ shown); n[f'{v} prizes, rows'] += len(shown)
        elif 'Prizes' in kinds: check(any(q.get('c') == 'points' for q in mine) and 'BUENA' in t.upper(), f'{v} other prizes', c)
        if 'givecoins' in t: check([x[:2] for q in mine if q['t'] == 'Coins' for x in q['l']] == [['50 Coins', 1000], ['500 Coins', 10000]], f'{v} coins', c)
        if re.search(r'^giveitem FRESH_WATER', t, re.M):
            dm = {a: int(b) for a, b in re.findall(r'DEF (\w+)\s*EQU\s*(\d+)', t)}; got = {(key(b), dm.get(a) or int(a)) for part in re.split(r'\n(?=checkmoney )', t)[1:] for a, b in re.findall(r'^checkmoney YOUR_MONEY, (\w+)\n(?:.*\n)*?giveitem (\w+)', part)}; check(got == {x for q in mine if q['t'] == 'Vending machine' for x in goods(q)} and len(got) == 3, f'{v} vending', c, got)
    if v == 'c':
        t = (R / 'data/items/buena_prizes.asm').read_text(); pz = tuple((key(a), int(b)) for a, b in re.findall(r'db (\w+),\s*(\d+)', t)); compare('c Blue Card prizes', [goods(q) for c, q in sh if q.get('c') == 'points'], [pz])
        t = (R / 'data/items/rooftop_sale.asm').read_text(); roof = [tuple((key(a), int(b)) for a, b in re.findall(r'dbw (\w+),\s*(\d+)', p)) for p in re.split(r'\n\w+:', '\n' + t)]; compare('c rooftop sale', [goods(q) for c, q in sh if q['t'] == 'Rooftop sale'], [r for r in roof if r])
    rows = [[x.strip().strip('"') for x in l[9:].split(',')] for l in asm(R / 'data/events/npc_trades.asm', ver) if l.startswith('npctrade ')]; tid = re.findall(r'const (NPC_TRADE_\w+)', (R / 'constants/npc_trade_constants.asm').read_text()); have = []
    for c, m in M.items():
        for t in m.get('td', []):
            f = ' '.join(t['f']); i = int(t['k'][1:]); q = rows[i]; have.append((c, tid[i])); d = [int(z[1:], 16) for z in q[4:6]]; dv = [d[0] >> 4, d[0] & 15, d[1] >> 4, d[1] & 15]; hp = sum((z & 1) << 3 - j for j, z in enumerate(dv))
            check((key(t['want'].split(' ')[0]), key(t['get']), t['nick']) == (key(q[1]), key(q[2]), q[3]), f'{v} trade species and nickname', c, t, q)
            check('HP {}, Attack {}, Defense {}, Speed {}, Special {}'.format(hp, *dv) in f and f'OT {q[8]}, ID {int(q[7]):05d}' in f and key(q[6]) in key(f), f'{v} trade DVs, OT, ID, item', c, f, q); check(('\u2640' in t['want']) == (q[9] == 'TRADE_GENDER_FEMALE'), f'{v} trade gender', c, t['want'])
    compare(f'{v} trades', have, {(c, i) for c in M for i in re.findall(r'^\ttrade (\w+)', (R / f'maps/{label[c]}.asm').read_text(), re.M)})
    ph = 0                                                   # rematches: first battle, then the script's own order
    for c, m in M.items():
        t = (R / f'maps/{label[c]}.asm').read_text()
        for x in m['tr']:
            l = [q for q in x.get('re', []) if q['t'] == 'Phone rematch']
            if not l: continue
            ph += 1; N = x['n'].upper(); teams = re.findall(rf'^(?:\.LoadFight\d:\n\t|\tiftrue \.LoadFight1\n\t)loadtrainer \w+, ({N}\d)', t, re.M); first = re.search(rf'\ttrainer \w+, ({N}\d),', t)[1]; check(len(teams) == len(l) + 1 and teams[0] == first, f'{v} rematch teams, the first battle is the first of them', c, N, teams, first)
            lv = [max(p[1] for p in q['p']) for q in [x, *l]]; check(lv == sorted(lv), f'{v} rematch order', c, N, lv)
    check(ph == {'gs': 28, 'c': 24}[v] and not any(q['t'] == 'Other team' and x.get('n') != 'Cal' for m in M.values() for x in m['tr'] for q in x.get('re', [])), f'{v} phone trainers', ph); n[f'{v} phone trainers, rows'] += ph
    jump = {c for c in M if 'jumpstd PokecenterNurseScript' in (R / f'maps/{label[c]}.asm').read_text()}; heal = sum(bool(m.get('hl')) for m in M.values()); check(all(M[c].get('hl') for c in jump) and len(jump) > 15, f'{v} Pokemon Centers have a healer', len(jump)); n[f'{v} healers, maps'] += heal
    odd = [q for m in M.values() for q in m.get('pm', []) if q['n'] == 'Celebi']; check(not odd if v == 'gs' else len(odd) == 1 and odd[0]['l'] == 30, f'{v} Celebi', odd)
    check(not any(q['n'] == 'Rattata' for q in M['ROUTE_29'].get('pm', [])), f'{v} no Rattata on Route 29')

# ---------- evidence ----------
rep = json.loads((H / 'build_report.json').read_text())
for v, g, repo, r in (('rb', 1, 'pokered', rep['more']['rb']), ('y', 1, 'pokeyellow', rep['more']['y']), ('gs', 2, 'gsc/pokegold', rep['gen2']['gs']['more']), ('c', 2, 'gsc/pokecrystal', rep['gen2']['c']['more'])):
    M = list(site(g, v)['maps'].values()); ev = {e['k'] for m in M for e in m.get('ev', [])} - {k for m in M for k in [*(m.get('vk') or []), *(m.get('hk') or []), *(m.get('xk') or []), *[t.get('k') for t in m['tr'] + m.get('pm', []) + m.get('td', [])]]}      # marks of events: mechanics_check.py
    ev |= {k for m in M for k, q in m.get('mi', {}).items() if q[1] in {m2['mi'][k2][1] for m2 in M for k2 in ev & set(m2.get('mi', {}))}}      # and of what is lost with one
    marks = sum(len(set(m.get('mi', {})) - ev) for m in M) + sum('mi' in q for m in M for q in m.get('sh', [])); rows = {(e[0], e[1], e[2] if e[1] == 'shop' else '') for e in r['missable']}; check(marks == len(rows), f'{v} every mark has its evidence', marks, len(rows))       # two trainers can share one flag; n[f'{v} missable marks, rows'] += marks
    names = ''.join(q.read_text() for q in (ROOT / repo / 'constants').glob('*.asm'))
    for e in r['missable']:
        fs = re.findall(r'(?:scripts|maps|engine|data|home)/[\w/]+\.asm', e[5]); check(e[3] in ('gone', 'one') and e[4] and fs and all((ROOT / repo / f).is_file() or f == 'home/trainers.asm' and sym('EndTrainerBattle', repo) for f in fs), f'{v} evidence names a script', e)
        for flag in re.findall(r'\b((?:EVENT|ENGINE|TOGGLE|BIT|SCRIPT|SCENE)_\w+)', e[5]): check(flag in names or any(flag in (ROOT / repo / f).read_text() for f in fs), f'{v} evidence names a real flag', flag, fs)
    own = {k for m in M for k in [*(m.get('vk') or []), *(m.get('hk') or []), *(m.get('xk') or []), *[t.get('k') for t in m['tr'] + m.get('pm', []) + m.get('td', [])]]}; check(all(k in own | ev for m in M for k in m.get('mi', {})), f'{v} marks belong to something on the map')
for k, c in n.items(): print(f'{c:6d} {k}')
print('FAIL' if bad else 'PASS', len(bad), 'mismatches'); [print('  ', str(b)[:700]) for b in bad[:40]]; sys.exit(bool(bad))
