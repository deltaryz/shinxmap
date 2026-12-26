#!/usr/bin/env python3 -I
"""Items, wild Pokemon and trainers of the site against Bulbapedia's location pages. python3 -I bulba.py PAGES.json [items|wild|trainers]
PAGES.json: {title: wikitext}. The wiki is written by hand and mixes versions: a difference is a question, tests/emu settles it."""
import json, re, sys
from collections import Counter, defaultdict
from pathlib import Path
SITE = Path(__file__).resolve().parents[2] / 'site'; PAGES = json.load(open(sys.argv[1])); PARTS = sys.argv[2:] or ['items', 'wild', 'trainers']
fold = lambda s: re.sub('[^a-z0-9]', '', s.lower().replace('é', 'e').replace('♂', 'm').replace('♀', 'f'))
VER = {'red': ('gen1', 'rb', 'R'), 'blue': ('gen1', 'rb', 'B'), 'yellow': ('gen1', 'y', 'Y'), 'gold': ('gen2', 'gs', 'G'), 'silver': ('gen2', 'gs', 'S'), 'crystal': ('gen2', 'c', 'C')}
KEY = [('Mt Mortar', 'Mt. Mortar'), ('Mt Silver', 'Mt. Silver'), ('Silver Cave', 'Mt. Silver Cave'), ('Mt Moon Square|Mt Moon Gift', 'Mt. Moon Square'), ('Mt Moon', 'Mt. Moon'), ('Tin Tower|Wise Trio', 'Bell Tower'), ('Slowpoke Well', 'Slowpoke Well'), ('Union Cave', 'Union Cave'), ('Whirl Island', 'Whirl Islands'), ('Ruins of Alph', 'Ruins of Alph'),
       ('Ilex Forest', 'Ilex Forest'), ('National Park', 'National Park'), ('Burned Tower', 'Burned Tower'), ('Sprout Tower', 'Sprout Tower'), ('Olivine Lighthouse', 'Glitter Lighthouse'), ('Ice Path', 'Ice Path'), ("Dragon's Den|Dragon Shrine", "Dragon's Den"), ('Dark Cave', 'Dark Cave'), ('Tohjo', 'Tohjo Falls'), ('Team Rocket Base', 'Team Rocket HQ'), ('Radio Tower', 'Goldenrod Radio Tower'),
       ('Goldenrod Dept', 'Goldenrod Department Store'), ('Goldenrod Underground', 'Goldenrod Tunnel'), ('Fast Ship', 'S.S. Aqua'), ('Rock Tunnel', 'Rock Tunnel'), ('Power Plant', 'Kanto Power Plant'), ('Victory Road', 'Kanto Victory Road'), ('Pokémon Tower', 'Pokémon Tower'), ('Seafoam', 'Seafoam Islands'), ('Mansion [123B]', 'Pokémon Mansion'), ("Diglett", "Diglett's Cave"), ('Safari Zone', 'Kanto Safari Zone'),
       ('Cerulean Cave', 'Cerulean Cave'), ('SS Anne', 'S.S. Anne'), ('Silph Co', 'Silph Co.'), ('Rocket Hideout', 'Rocket Hideout'), ('Game Corner$', 'Rocket Game Corner'), ('Celadon Mart|Celadon Dept', 'Celadon Department Store'), ('Lake of Rage', 'Lake of Rage'), ('Viridian Forest', 'Viridian Forest'), ('Indigo Plateau|.s Room$|Hall of Fame', 'Indigo Plateau'), ('Vermilion Dock', 'Vermilion Harbor'), ('Fighting Dojo', 'Fighting Dojo')]
find = {fold(t): t for t in PAGES}
def page(D, i, gen):
    m = D['maps'][i]; n = m['n']
    for q, t in KEY:
        if re.search(q, n) and not (t == 'Rocket Game Corner' and gen == 'gen2'):
            f = [x for x in PAGES if fold(x).startswith(fold(t))]
            if f: return f[0] if t not in PAGES else t
    top = D['maps'].get(str(m['up'][0]), m) if m.get('up') else m; n = re.sub(' (North|South)$', '', top['n'])
    for t in (n, 'Kanto ' + n, 'Johto ' + n, re.sub('Route', 'Sea Route', n)):
        if fold(t) in find: return find[fold(t)]
    return find.get(fold('Kanto ' + n)) or None
def split(l):
    """arguments of a template line, inner templates and links kept whole"""
    out, depth, cur = [], 0, ''
    for c in re.findall(r'\{\{|\}\}|\[\[|\]\]|.', l[2:]):
        if c in ('{{', '[['): depth += 1
        elif c in ('}}', ']]'):
            depth -= 1
            if depth < 0: break
        if c == '|' and not depth: out.append(cur); cur = ''
        else: cur += c
    return out + [cur]
def items(ver, D, gen, letter):
    ours, theirs, text = defaultdict(Counter), defaultdict(Counter), {}
    for i, m in D['maps'].items():
        p = page(D, i, gen)
        for l, ks in ((m['vi'], m['vk']), (m['hi'], m['hk']), ([[q[1], q[2], q[3], *(q[4:5] or [None])] for q in m.get('xt', []) or []], m.get('xk') or [])):
            for q in l:
                if len(q) > 3 and q[3] and q[3] != ver or q[2] == 'NO_ITEM': continue
                n = q[2]; n = re.sub(r'^(\d+) ', '', n) if not n.endswith('Coins') else 'Coin'; h = re.match('(TM|HM)(\\d+)', n); ours[p][fold(h[0]) if h else fold(n)] += 1
    for t, w in PAGES.items():
        w = re.sub(r'<!--.*?-->', '', w, flags=re.S)
        for l in w.splitlines():
            if not re.match(r'\{\{[Ii]temlist\|', l): continue
            a = split(l); pos = [x for x in a if not re.match(r'^\w+=', x)]; kw = dict(x.split('=', 1) for x in a if re.match(r'^\w+=', x))
            if kw.get(letter) != 'yes': continue
            shown = kw.get('display', pos[1] if len(pos) > 1 else ''); h = re.search(r'\{\{(TM|HM)\|(\d+)', shown); mult = re.search(r'[×x] ?(\d+)', shown + ' ' + l); n = f'{h[1]}{h[2]}' if h else re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', pos[1] if len(pos) > 1 and pos[1] != 'none' else shown)
            n = re.sub(r' (I|II|III|IV|V)$', '', n); theirs[t][fold(re.sub(r'[×x] ?\d+', '', n))] += 1; text.setdefault((t, fold(n)), l[:230])
    same = {'whtapricorn': 'whiteapricorn', 'bluapricorn': 'blueapricorn', 'blkapricorn': 'blackapricorn', 'pnkapricorn': 'pinkapricorn', 'grnapricorn': 'greenapricorn', 'ylwapricorn': 'yellowapricorn', 'expshare': 'expall', 'parlyzheal': 'paralyzeheal', 'xspecial': 'xspatk', 'elixer': 'elixir', 'maxelixer': 'maxelixir', 'brightpowder': 'brightpowder', 'guardspec': 'guardspec', 'xdefend': 'xdefense', 'itemfinder': 'dowsingmachine', 'thunderstone': 'thunderstone', 'expall': 'expall', 'secretpotion': 'secretpotion', 'fossil': 'fossil', 'nevermeltice': 'nevermeltice'}
    norm = lambda c: Counter({same.get(k, k): 0 for k in ()}) + sum((Counter({same.get(k, k): v}) for k, v in c.items()), Counter())
    bad = 0
    for t in sorted({*ours, *theirs} - {None}):
        a, b = norm(ours[t]), norm(theirs[t]); 
        if a == b: continue
        bad += 1; print('items', ver, t, '| only on the site or more often:', dict(a - b), '| only in the wiki or more often:', dict(b - a))
    A, B = norm(sum(ours.values(), Counter())), norm(sum(theirs.values(), Counter())); print('items', ver, 'WHOLE GAME, whatever the page: only on the site', dict(sorted((A - B).items())), '| only in the wiki', dict(sorted((B - A).items())))
    print('items', ver, 'things on the site', sum(sum(c.values()) for c in ours.values()), 'pages', len(ours), 'different', bad, 'maps without a page', sum(ours[None].values()), dict(ours[None]) if ours[None] else '')
def wild(ver, D, gen, letter):
    dex = {fold(k): i for k, i in D['dex'].items()}; col = 3 + 'RBY'.find(letter) if gen == 'gen1' else 3 + 'GSC'.find(letter); T = 'Catch/entry1' if gen == 'gen1' else 'Catch/entry2'; ours, theirs = defaultdict(set), defaultdict(set)
    kinds = {'g': 'land', 's': 'surf', 'sg': 'land', 'ss': 'surf', 'tree': 'headbutt', 'rock': 'rocksmash', 'bug': 'bug'}
    def walk(v):
        if isinstance(v, list):
            if v and isinstance(v[0], str) and len(v) > 2: yield v
            else:
                for q in v: yield from walk(q)
    for i, m in D['maps'].items():
        p = page(D, i, gen); e = m['e'].get(ver, {})
        for k, kind in kinds.items():
            for q in walk(e.get(k, [])): ours[p, kind].add((dex[fold(q[0])], *([int(x) for x in str(q[2]).split('-')] * 2)[:2]))
        for r in ('r', 'sr'):
            for j, rod in enumerate(e.get(r, [])) if gen == 'gen2' else [(2, e.get('r', []))]:
                for q in walk(rod): ours[p, ('old', 'good', 'super')[j] + 'rod'].add((dex[fold(q[0])], *([int(x) for x in str(q[2]).split('-')] * 2)[:2]))
    for t, w in PAGES.items():
        for l in w.splitlines():
            if not l.lower().startswith('{{' + T.lower() + '|'): continue
            a = split(l)
            if len(a) < 8 or a[col].strip().lower() != 'yes' or not a[1].isdigit(): continue
            loc = fold(re.sub(r'\{\{.*?\|', '', a[6])); lv = [int(x) for x in re.findall(r'\d+', a[7])]
            kind = 'surf' if 'surf' in loc else 'headbutt' if 'headbutt' in loc else 'rocksmash' if 'rocksmash' in loc else 'oldrod' if 'old' in loc else 'goodrod' if 'good' in loc else 'superrod' if 'super' in loc else 'land' if loc in ('grass', 'cave', 'building', 'tallgrass', 'walking', 'pokemontower', 'kantosafarizone') or 'grass' in loc or 'cave' in loc else loc
            if lv: theirs[t, kind].add((int(a[1]), min(lv), max(lv)))
    n = bad = 0
    for t, kind in sorted({k for k in theirs if any(k[0] == q[0] for q in ours)} | {k for k in ours if k[0]}):
        if kind not in ('land', 'surf', 'headbutt', 'rocksmash', 'oldrod', 'goodrod', 'superrod'): continue
        if gen == 'gen1' and kind in ('oldrod', 'goodrod'): continue
        a, b = {q[0] for q in ours[t, kind]}, {q[0] for q in theirs[t, kind]}; n += len(a | b)
        la, lb = ({d: (min(x[1] for x in S if x[0] == d), max(x[2] for x in S if x[0] == d)) for d in {x[0] for x in S}} for S in (ours[t, kind], theirs[t, kind])); lev = {d: (la[d], lb[d]) for d in a & b if la[d] != lb[d]}
        if a != b or lev: bad += 1; print('wild', ver, t, kind, '| only site', sorted(a - b), '| only wiki', sorted(b - a), '| levels (site, wiki)', lev)
    print('wild', ver, 'species compared', n, 'tables different', bad)
def trainers(ver, D, gen, letter):
    dex = {fold(k): i for k, i in D['dex'].items()}; pool = defaultdict(Counter); names = defaultdict(set)
    for i, m in D['maps'].items():
        for t in m['tr']:
            if t.get('v', ver) != ver: continue
            for p in [t['p']] + [q['p'] for q in t.get('re', [])]: names[page(D, i, gen)].add((fold(t.get('n') or ''), tuple((fold(q[0]), q[1]) for q in p)))
    theirs = defaultdict(list)
    for t, w in PAGES.items():
        sec = ''
        for l in w.splitlines():
            if l.startswith('='): sec = l
            if not re.match(r'\{\{[Tt]rainerentry', l): continue
            a = split(l); a = [x for x in a if not re.match(r'^\w+=', x)]
            pic = a[1] if len(a) > 1 else ''; ok = {'red': 'RB', 'blue': 'RB', 'yellow': ' Y ', 'gold': 'GS', 'silver': 'GS', 'crystal': 'GS|C '}[ver]
            if not re.search(r'Spr (%s)' % ({'red': 'RB|RG', 'blue': 'RB|RG', 'yellow': 'Y'}.get(ver, 'GS|C')), pic): continue
            mark = re.findall(r'\{\{sup/\d\|(\w+)\}\}', l)
            if mark and not any(letter in x for x in mark): continue
            try: k = int(a[5]); party = tuple((fold(re.sub(r'\{\{.*?\}\}', '', a[7 + 5 * j - (0)])), int(re.sub(r'\D', '', a[9 + 5 * j]))) for j in range(k))
            except (ValueError, IndexError): continue
            theirs[t].append((fold(re.sub(r'\{\{.*?\}\}|\[\[|\]\]', '', a[3])), party, l[:200]))
    n = 0; miss = []
    for t, l in theirs.items():
        mine = names.get(t, set()); every = {q[1] for s in names.values() for q in s}
        for who, party, line in l:
            n += 1
            if party not in {q[1] for q in mine}: miss.append((t, who, party, 'on another page' if party in every else ''))
    print('trainers', ver, 'wiki teams', n, 'not on the site at that place', len(miss)); [print('  ', ver, *q) for q in miss]
for ver, (gen, f, letter) in VER.items():
    D = json.loads((SITE / gen / 'data' / (f + '.json')).read_text())
    for p in PARTS: globals()[p](ver, D, gen, letter)
