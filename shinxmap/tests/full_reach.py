#!/usr/bin/env python3
"""Full Completion Mode off = 100% with one cartridge and one save: python3 tests/full_reach.py

For every game and every combination of choices: which species can be had (wild, prizes, gifts, trades with the game's own people, evolution without a link cable,
eggs in Gen 2), and is every goal of the off list met? Also: nothing in the list needs another cartridge or an event, and the full list lacks nothing the off list has.
Reads site/ and the decompilations' evolution tables; shares no code with rules.py."""
import itertools
import json
import re
import sys
from pathlib import Path

X = Path(__file__).resolve().parents[1]; S = X / 'site'; R = X.parent; bad = 0
SRC = {'rb': 'pokered', 'y': 'pokeyellow', 'gs': 'gsc/pokegold', 'c': 'gsc/pokecrystal'}; GAMES = {'red': 'rb', 'blue': 'rb', 'yellow': 'y', 'gold': 'gs', 'silver': 'gs', 'crystal': 'c'}
CHOICES = {'red': 3 * 2 * 2, 'blue': 3 * 2 * 2, 'yellow': 2 * 2, 'gold': 3, 'silver': 3, 'crystal': 3 * 6}
ALONE = {'c': {'e832', 'x:AZALEA_TOWN:item:GS_BALL', 'x:ILEX_FOREST:static:CELEBI', 'x:GOLDENROD_POKECENTER_1F:item:EON_MAIL', 'x:GOLDENROD_POKECENTER_1F:item:REVIVE'}}      # no English cartridge by itself


def ok(c, what, more=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', what, more)


comp, saves = (json.loads((S / f'shared/{f}.json').read_text()) for f in ('comp', 'saves'))
fold = lambda s: re.sub('[^a-z0-9]', '', re.sub('_([MF])$', r'\1', s).lower().replace('♀', 'f').replace('♂', 'm')); NUM = {fold(n): i + 1 for i, n in enumerate(comp['dex'])}
num = lambda n: NUM.get(fold(n)) or NUM[fold(re.sub(' ?[♀♂]$', '', n))]      # a trade may ask for one sex


def evos(f):
    p = R / SRC[f] / 'data/pokemon'; t = next(q for q in (p / 'evos_moves.asm', p / 'evos_attacks.asm') if q.exists()).read_text(); out = []
    for name, body in re.findall(r'^(\w+?)Evos(?:Moves|Attacks):\n(.*?)(?=^\w+:|\Z)', t, re.M | re.S):
        out += [(NUM[fold(name)], way, NUM[fold(to)]) for way, to in re.findall(r'^\s*db (EVOLVE_\w+),.*?(\w+)[ \t]*(?:;.*)?$', body, re.M)]
    assert len(out) > 60, len(out); return out


for game, f in GAMES.items():
    d = json.loads((S / ('gen1' if f in ('rb', 'y') else 'gen2') / 'data' / f'{f}.json').read_text()); E = evos(f); M = list(d['maps'].values()); mine = lambda l: [q for q in l or [] if q.get('v') in (None, game)]; nv = set(d.get('nv', []))
    wild = set()

    def walk(v):
        if isinstance(v, str): wild.add(num(v))
        elif isinstance(v, list) and len(v) > 1 and isinstance(v[0], str) and isinstance(v[1], (int, float)): wild.add(num(v[0]))
        elif isinstance(v, (list, dict)):
            for q in v.values() if isinstance(v, dict) else v: walk(q)
    for m in M: walk((m.get('e') or {}).get(game)); wild |= {num(l[0]) for s in mine(m.get('sh')) for l in s['l'] if len(l) > 2 and l[2]}
    if 'rods' in d and any(m.get('water') for m in M): walk(d['rods'])
    pm = [p for m in M for p in mine(m.get('pm'))]; wild |= {num(p['n']) for p in pm if p['t'] == 'wild' and p['k'] not in nv}; trades = [t for m in M for t in m.get('td') or []]
    sets = d['ch']; keyed = {k: (i, j) for i, c in enumerate(sets) for j, o in enumerate(c['o']) for k in o['k']}; counted = [i for i, c in enumerate(sets) if any(o['d'] for o in c['o'])]; n = 0; short = []; alone = []; stuck = set()
    goals = [[i] for i in comp['sp'][game] if not any(i in l for l in comp['one'][game])] + comp['one'][game]
    for pick in itertools.product(*(range(len(sets[i]['o'])) for i in counted)):
        take = dict(zip(counted, pick)); n += 1
        got = wild | {num(p['n']) for p in pm if p['t'] == 'gift' and not p.get('sp') and (p['k'] not in keyed or take[keyed[p['k']][0]] == keyed[p['k']][1])} | {sets[i]['o'][j]['d'][0] for i, j in take.items() if sets[i].get('e')}
        while True:
            new = {b for a, way, b in E if a in got and way != 'EVOLVE_TRADE' and not (game == 'yellow' and a == 25)} | {num(q) for t in trades if num(t['want']) in got for q in (t['get'], t.get('evo')) if q}
            if new <= got: break
            got |= new
        breed = set(got); solo = set(got)                     # solo: everything one save can have, with evolving and, in Gen 2, eggs
        if f in ('gs', 'c'):
            while more := ({b for a, way, b in E if a in solo and way != 'EVOLVE_TRADE'} | {a for a, _, b in E if b in solo}) - solo: solo |= more
        for c in sets:
            if not any(o['d'] for o in c['o']): solo -= {q for o in c['o'][1:] for q in o['f']}      # the one Eevee of Gen 1 becomes one of three
        alone.append(len(solo))
        if f in ('gs', 'c'):
            while add := {a for a, _, b in E if b in breed} - breed: breed |= add
        short += [(pick, [comp['dex'][i - 1] for i in g]) for g in goals if not set(g) & got]; stuck |= {t['want'] for t in trades if num(t['want']) not in got}
        for i, j in take.items():                            # what a choice locks out is really out, and what an egg may give can be bred
            rest = {q for r, o in enumerate(sets[i]['o']) if r != j for q in o['d'] + o['f']}
            short += [(pick, 'not bred', comp['dex'][q - 1]) for q in rest - breed] if sets[i].get('e') else [(pick, 'also without the choice', comp['dex'][q - 1]) for q in rest & breed]
    ok(not short and n == CHOICES[game], f'{game}: every goal of Seen and Caught is met with each of the {n} combinations of choices', short[:6] or f"{len(goals)} goals, {len(comp['sp'][game])} species")
    print('note', f'{game}: one save can have {min(alone)} species by catching, evolving and breeding; Seen and Caught ask for the {len(goals)} the maps give')
    ok(not stuck, f'{game}: every trade can be done alone', stuck or len(trades))
    n0 = saves[f]['n']; off = {k for q in n0['i'] for k in q.split('|')}; one = [q.split('|') for q in n0['i'] if '|' in q]; ks = set(keyed)
    ok(nv == ALONE.get(f, set()) and not nv & off and not nv & set(n0['t']) and not {151, 251} & set(comp['sp'][game]), f'{game}: nothing that needs an event or a second cartridge', len(nv))
    ok(all(len({keyed[k][0] for k in q}) == 1 and len(q) == len(sets[keyed[q[0]][0]]['o']) for q in one) and not (off - {k for q in one for k in q}) & ks and not ks & set(n0['t']), f'{game}: a choice among the items counts once', one)
    full = off | {k for l in comp['f'][f].values() for k in l}; ok(set(comp['sp'][game]) <= set(range(1, 252)) and set(n0['I'] + n0['xi']) <= full | {q for q in n0['i']}, f'{game}: the full list has everything', f'{len(n0["i"])} items, full {len(full)}')
    ok({k for m in M for k, q in (m.get('mi') or {}).items() if q[0] == 'one'} == ks, f'{game}: every mark "choose one" belongs to a choice', len(ks))
print('FAILED' if bad else 'all passed'); sys.exit(bad > 0)
