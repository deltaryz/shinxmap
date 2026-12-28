#!/usr/bin/env python3
"""A save ticked to the end in an older build stays ticked in this one: python3 tests/carry.py OLD_SITE

Compares the lists behind the counts: no key is lost, no key is counted twice, and what an old full save lacks is named and has to be in NEW."""
import json
import sys
from pathlib import Path

NOW = Path(__file__).resolve().parents[1] / 'site'; OLD = Path(sys.argv[1]); bad = 0
NEW = {'gs': {'18 Coins'}, 'c': {'18 Coins'}}                 # things the site did not have in 2.4.34; a later OLD_SITE has them already

GONE = {'rb': {'c11', 'h16'}, 'y': {'c11', 'h53'}}               # nobody can pick these up, so they left the lists (audit 2); a tick stored under them does no harm


def ok(c, what, more=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', what, more)


def read(site, f):
    d = json.loads((site / ('gen1' if f in ('rb', 'y') else 'gen2') / 'data' / f'{f}.json').read_text()); n = json.loads((site / 'shared/saves.json').read_text())[f]; c = json.loads((site / 'shared/comp.json').read_text())
    at = {}                                                  # key -> [(name, map id)]
    for i, m in d['maps'].items():
        for x, k in [*zip(m['vi'], m['vk']), *zip(m['hi'], m['hk'])]: at.setdefault(k, []).append((x[2], i))
        for x, k in zip(m.get('xt', []), m.get('xk', [])): at.setdefault(k, []).append((x[3], i))
        for t in m['tr'] + m.get('pm', []) + m.get('td', []): at.setdefault(t['k'], []).append(('', i))
    return at, n, c['f'][f], c.get('say', {}).get(f, {})


for f in ('rb', 'y', 'gs', 'c'):
    (a, an, af, say), (b, bn, bf, _) = read(OLD, f), read(NOW, f); flat = lambda l: [k for q in l for k in q.split('|')]
    for l in (an['n']['i'], an['k']): l[:] = [k for k in l if k not in GONE.get(f, ())]
    a = {k: v for k, v in a.items() if k not in GONE.get(f, ())}
    full = lambda n, f: list(dict.fromkeys(n['n']['i'] + f['key'] + f['hm'] + f['out'])); old, new = set(flat(full(an, af))), set(flat(full(bn, bf)))
    more = {b[k][0][0] for k in new - old}; ok(not old - new and more <= NEW.get(f, set()), f'{f}: everything an older version counted has its key', f'{len(full(an, af))} -> {len(full(bn, bf))} {sorted(more)}')
    ok(set(an['n']['t']) == set(bn['n']['t']), f'{f}: the same trainers', len(bn['n']['t']))
    ok(not set(an['n']['i']) - set(bn['n']['i']), f'{f}: map-only leaves nothing out that it counted', f"{len(an['n']['i'])} -> {len(bn['n']['i'])}")
    every = bn['n']['i'] + bf['key'] + bf['hm'] + bf['out']; ok(len(every) == len(set(every)), f'{f}: nothing is counted twice')
    ok(not set(a) - set(b), f'{f}: every checkbox of the maps is still there', len(b)); ok(all(k in b for k in new), f'{f}: everything counted has a checkbox on a map')
    ok(set(an['k'] + an.get('gift', [])) <= set(bn['k']) and all(an[q] == bn[q] for q in ('need', 'hof', 'is')), f'{f}: a save file proves what it proved', len(set(bn['k']) - set(an['k'] + an.get('gift', []))))
    ok(all(b[k][0][1] == str(m) and b[k][0][0] == n.split(' (')[0] for k, (n, m) in say.items()), f'{f}: what only the pane had stands on the map the pane named', len(say))
print('FAILED' if bad else 'all passed'); sys.exit(bad > 0)
