#!/usr/bin/env python3 -I
"""Wild Pokemon (kind, chance, levels, time of day) and items of the routes against Serebii's Pokearth pages: python3 -I serebii.py FOLDER
FOLDER: kanto_1st_route1.html and so on. Lists every difference; the ROM settles them (tests/emu)."""
import html, json, re, sys
from collections import Counter
from pathlib import Path
SITE = Path(__file__).resolve().parents[2] / 'site'
fold = lambda s: re.sub('[^a-z0-9]', '', s.lower().replace('é', 'e').replace('♂', 'm').replace('♀', 'f'))
GAMES = {'Red': ('red', 'gen1', 'rb'), 'Blue / Pokémon Green': ('blue', 'gen1', 'rb'), 'Yellow': ('yellow', 'gen1', 'y'), 'Gold': ('gold', 'gen2', 'gs'), 'Silver': ('silver', 'gen2', 'gs'), 'Crystal': ('crystal', 'gen2', 'c')}
KIND = {'Standard Walking': 'g', 'Surfing': 's', 'Fishing - Old Rod': 0, 'Fishing - Good Rod': 1, 'Fishing - Super Rod': 2, 'Old Rod': 0, 'Good Rod': 1, 'Super Rod': 2, 'Rock Smash': 'rock', 'Headbutt - Special Trees': None, 'Swarm': None}
D = {f: json.loads((SITE / g / 'data' / (f + '.json')).read_text()) for _, g, f in GAMES.values()}; n = Counter(); bad = []
def text(p):
    s = re.sub(r'<script.*?</script>|<style.*?</style>', '', p.read_text(encoding='latin1'), flags=re.S); s = re.sub(r'<(td|tr|table|br|h\d)[^>]*>', '\n', s)
    return [l.strip() for l in html.unescape(re.sub(r'<[^>]+>', '', s)).splitlines() if l.strip()]
def rows(v, i=None):
    """the site's table: name -> [chance, low, high]"""
    out = {}
    for q in v: a = [int(x) for x in re.findall(r'\d+', str(q[2]))]; o = out.setdefault(fold(q[0]), [0, 99, 0]); o[0] += q[1]; o[1] = min(o[1], a[0]); o[2] = max(o[2], a[-1])
    return out
for p in sorted(Path(sys.argv[1]).glob('*.html')):
    h = re.match(r'(kanto|johto)_(1st|2nd)_route(\d+)', p.name)
    if not h: continue
    t = text(p); route = f'Route {h[3]}'; kind = game = None; time = 0; i = 0; two = h[2] == '2nd'
    if len(t) < 50: continue
    end = next((j for j, q in enumerate(t) if q == 'Trainers' and t[j + 1:j + 2] == ['Anchors']), len(t))
    while i < end - 1:
        q = t[i]; i += 1
        if q in KIND and i < end and t[i].startswith('Pokémon '): kind = KIND[q]; heading = q; time = 0; continue
        if q.startswith('Headbutt') or 'warm' in q or q.startswith(('Gift', 'Interact', 'Fixed', 'Static', 'Trade')): kind = None; continue
        if q.startswith('Pokémon ') and q[8:] in GAMES: game = GAMES[q[8:]]; time = None; continue
        if q == 'Pokémon Blue (Jp.)': game = None; continue
        if q in ('Morning', 'Day', 'Night'): time = ('Morning', 'Day', 'Night').index(q); continue
        k = i - 1; names = []
        while k < end and not re.match(r'\d+%$', t[k]): names.append(t[k]); k += 1
        c = len(names)
        if kind is None or game is None or not c or c > 12 or t[k + c:k + 2 * c] != ['Level'] * c: continue
        pc, lv = t[k:k + c], t[k + 2 * c:k + 3 * c]; i = k + 3 * c; ver, gen, f = game
        ms = [m for m in D[f]['maps'].values() if m['n'] in (route, route + ' North')]
        theirs = {}
        for a, b, l in zip(names, pc, lv): x = [int(y) for y in re.findall(r'\d+', l)]; o = theirs.setdefault(fold(a), [0, 99, 0]); o[0] += int(b[:-1]); o[1] = min(o[1], x[0]); o[2] = max(o[2], x[-1])
        for tt in ([time] if time is not None else [0, 2] if two else [0]):
            res = []
            for m in ms:
                e = m['e'].get(ver, {})
                if gen == 'gen1': v = e['g'][1] if kind == 'g' else e['s'][1] if kind == 's' else [[a, b, l] for a, b, l, *_ in D[f]['rods'][('old', 'good')[kind]]] if kind in (0, 1) else e.get('r', [])
                elif kind == 'g': v = (e.get('g') or [[0, []]] * 3)[tt][1]
                elif kind == 's': v = (e.get('s') or [0, []])[1]
                elif kind == 'rock': v = (e.get('rock') or [[]])[0]
                else: v = (e.get('r') or [[[], []]] * 3)[kind][1 if tt == 2 else 0]
                res.append(rows(v))
            n[ver] += 1; same = lambda r: r.keys() == theirs.keys() and all(abs(r[a][0] - theirs[a][0]) <= 1.6 and r[a][1:] == theirs[a][1:] for a in r)
            if not any(map(same, res)):
                r = res[0] if res else {}; d = {a: (r.get(a), theirs.get(a)) for a in {*r, *theirs} if not (a in r and a in theirs and abs(r[a][0] - theirs[a][0]) <= 1.6 and r[a][1:] == theirs[a][1:])}
                bad.append((ver, route, heading, ('morning', 'day', 'night')[tt] if two else '', '(site, Serebii)', d))
    j = max((j for j in range(len(t) - 2) if t[j] == 'Items' and t[j + 1] == 'Item'), default=None)
    if j is not None:
        k = j + 3; theirs = Counter()
        while k + 1 < len(t) and not t[k].startswith('Pokémon of the Week'): theirs[fold(re.sub(r' - .*| [x×]\d+$', '', t[k]))] += 1; k += 2
        f = 'gs' if two else 'rb'; ours = Counter()
        for ff in (('gs', 'c') if two else ('rb', 'y')):
            c = Counter()
            for m in D[ff]['maps'].values():
                if m['n'] == route: [c.update([fold(re.sub(r'^(TM\d+|HM\d+) .*', r'\1', re.sub(r'^\d+ ', '', q[2])))]) for q in m['vi'] + m['hi']]; [c.update([fold(re.sub(r'^(TM\d+|HM\d+) .*', r'\1', q[3]))]) for q in m.get('xt', []) if q[0] in ('item', 'tree')]
            ours |= c
        n['items'] += 1
        if ours - theirs or theirs - ours: bad.append(('Gen 2' if two else 'Gen 1', route, 'items', 'only site', dict(ours - theirs), 'only Serebii', dict(theirs - ours)))
for b in bad: print('DIFF', *b)
print(dict(n), len(bad), 'different')
