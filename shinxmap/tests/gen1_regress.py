#!/usr/bin/env python3
"""Gen 1 data against regionmap v1.1.0: only the requested changes may differ. 2.0: Yellow's palettes and special movesets. 2.1.0: the places of map edge
markers. 2.3.0: standing Pokemon moved from the trainers (tr) to the overworld Pokemon (pm); every rival has all his teams.
2.4.34 (tests/audit): moves, indoor Super Game Boy colors of Red and Blue, coins on the Game Corner's floor, Jessie & James, wording of ways by script. Prints every changed team and edge."""
import json, sys
from pathlib import Path
H = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(H / 'tests/audit')); from common import LEFT_OUT; bad = []; EXTRA = ('k', 'fl', 'th', 're')
for k in ('rb', 'y'):
    a, b = (json.loads((p / f'{k}.json').read_text()) for p in (H.parent / 'regionmap/site/data', H / 'site/gen1/data')); n = moved = rivals = 0; pals = set()
    for t in a:
        if t not in ('maps', 'palettes') and a[t] != b[t]: bad.append((k, t))
    for s in ('gray', 'green', 'gbc') + (('sgb',) if k == 'rb' else ()):
        if any(a['palettes'][s].get(q, v) != v for q, v in b['palettes'][s].items()): bad.append((k, 'palette', s))
    if a['maps'].keys() != b['maps'].keys(): bad.append((k, 'maps'))
    for m, A in a['maps'].items():
        B = b['maps'][m]
        for f in A:
            if A[f] == B[f]: continue
            if f in ('e', 'water') and B['n'] in LEFT_OUT[{'rb': 'red', 'y': 'yellow'}[k]]['fishing'] and not B['water'] and {v: {**e, 'r': []} for v, e in A['e'].items()} == B['e']: continue      # 2.8.1: nobody can fish there
            if f == 'sgb': pals.add((A[f], B[f])); continue
            if f == 'hi' and A['n'] == 'Game Corner' and B[f][:len(A[f])] == A[f] and all(x[2].endswith(' Coins') for x in B[f][len(A[f]):]): continue
            if f == 'hi' and A['n'] == 'Safari Zone Gate' and len(A[f]) == 1 and not B[f]: continue          # past the edge of the map, audit 2
            if f == 'n': print(k, A['n'], 'is called', B['n']); continue          # 2.4.35 to 2.5
            if f == 'vi' and [[*x[:2], x[2].replace('-', ' ')] for x in B[f]] == A[f]: continue
            if f == 'm' and [{**x, 'n': 0} for x in A[f]] == [{**x, 'n': 0} for x in B[f]]: continue
            if f == 'm' and len(A[f]) == len(B[f]) and all(x == y or x['k'] == y['k'] == 'edge' and {**x, 'c': 0, 'd': x['d'][0][0]} == {**{q: v for q, v in y.items() if q != 'n'}, 'c': 0, 'd': y['d'][0][0]} for x, y in zip(A[f], B[f])):
                for x, y in zip(A[f], B[f]):
                    if x != y: print(k, A['n'], y['dir'], 'edge', x['c'][0], '->', y['c'][0])
                continue
            if f != 'tr': bad.append((k, m, f)); continue
            pm = {(p['x'], p['y'], p['n'], p['l']) for p in B.get('pm', [])}; trainers = []
            for x in A[f]:
                if not x.get('w'): trainers.append(x); continue
                moved += 1
                if (x['x'], x['y'], *x['w']) not in pm: bad.append((k, m, 'standing Pokemon lost', x))
            left = list(B[f])
            for x in trainers:
                y = next((y for y in left if (y['x'], y['y']) == (x['x'], x['y']) and y['c'].rstrip('123') == x['c'].rstrip('123')), None)
                if y is None: bad.append((k, m, 'trainer lost', x)); continue
                left.remove(y); rival = x['c'].startswith('RIVAL')
                strip = lambda t: {**{q: v for q, v in t.items() if q not in EXTRA + (('c', 'p') if rival else ())}, **({} if rival else {'p': [p[:2] for p in t.get('p', [])]})}
                if strip(x) != strip(y): bad.append((k, m, 'trainer', x, y))
                if rival:
                    rivals += 1; teams = [[p[:2] for p in q] for q in [y['p']] + [r['p'] for r in y.get('re', [])]]
                    if m == '96':                                 # S.S. Anne: v1.1.0 showed the level 5 team from Oak's Lab
                        if x['p'][0][1] != 5 or any(len(q) != 4 or min(l for _, l in q) < 16 for q in teams): bad.append((k, m, 'rival team', teams))
                    elif x.get('p') and [p[:2] for p in x['p']] not in teams: bad.append((k, m, 'rival team', x))
                elif x.get('p') != y.get('p'): n += 1; print(k, A['n'], x['c'], '|', '; '.join(f'{p[0]}: {", ".join(p[2])} -> {", ".join(q[2])}' for p, q in zip(x['p'], y['p']) if p != q))
            for y in left:
                if k == 'y' and y.get('n') == 'Jessie & James': continue
                rivals += 1
                if y['c'] != 'RIVAL': bad.append((k, m, 'new trainer', y))
    print('==', k, n, 'teams changed;', moved, 'standing Pokemon moved;', rivals, 'rival battles; SGB remaps:', sorted(pals))
print('FAIL' if bad else 'PASS only the requested changes differ', bad[:5]); sys.exit(bool(bad))
