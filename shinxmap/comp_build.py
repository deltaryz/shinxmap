"""site/shared/comp.json: what the completion pane needs and no map holds. Run after save_build.py.

  dex   the 251 species names, National Dex order
  sp    game -> dex numbers with a checkbox on some map of that game (monsOf() in store.js; tests/comp.js compares them)
  own   game -> dex numbers one save can have by itself: sp, what they evolve into without a link cable, in Gen 2 also eggs. Every option of a choice is in it
  one   game -> [[dex numbers]]: of these a save can have one, so they count once while Full Completion Mode is off (ch in rules.py). A starter's three stages are three such lists
  see   game -> dex numbers one save can see and not have: trainers show them (shown() in rules.py)
  two   game -> [[how many, [dex numbers]]]: of these Seen counts so many, as every way to choose shows no fewer. The stages of `one` that every way shows in full are not here
  by    game -> {dex number: [what, map]}: what shows a species of a choice where no trainer does
  ob    game -> dex numbers one can have in that game without another version: own and what evolves when traded
  from  generation -> {dex number: [from, words, item]}: how a species that stands on no map is had. Words null: it hatches from an egg of `from`
  nv    file -> keys no single cartridge gives (rules.py): only counted in Full Completion Mode
  no    game -> {i, t}: items and trainers that stand on a map of another game of the same page and not here: [name, map, [games], how many when more than one]
  f     file -> {hm, key, out}: the items that are categories of their own. out: handed over in the story"""
import collections
import json
import re
from pathlib import Path

from pack import pack

import rules
import save_build as S

FILES = {'rb': ('gen1', 'pokered', ('red', 'blue')), 'y': ('gen1', 'pokeyellow', ('yellow',)), 'gs': ('gen2', 'gsc/pokegold', ('gold', 'silver')), 'c': ('gen2', 'gsc/pokecrystal', ('crystal',))}
PAGE = (('red', 'blue', 'yellow'), ('gold', 'silver', 'crystal'))


def data(f): return json.loads((S.SITE / FILES[f][0] / 'data' / f'{f}.json').read_text())


def mons(d, m, game):
    """the dex numbers monsOf(m) in store.js finds"""
    out, dex = set(), d['dex']

    def walk(v):
        if isinstance(v, list):
            if len(v) > 2 and isinstance(v[0], str) and isinstance(v[1], (int, float)): out.add(dex.get(v[0]))
            else:
                for q in v: walk(q)
        elif isinstance(v, dict):
            for k, q in v.items(): out.update(dex.get(n) for n in q) if k == 'roam' else walk(q)
    here = lambda l: [q for q in l or [] if q.get('v') in (None, game)]
    walk(m['e'].get(game) if m.get('e') else None)
    wild = set(out)
    if m.get('water') and 'rods' in d: walk(d['rods'])
    for p in here(m.get('pm')):
        if p['t'] != 'battle' and p['k'] not in d.get('nv', []): out.update(dex.get(n) for n in p.get('sp') or [p['n']])
    for t in m.get('td') or []: out.update((dex.get(t['get']), dex.get(t.get('evo'))))
    for s in here(m.get('sh')): out.update(dex.get(l[0]) for l in s['l'] if len(l) > 2 and l[2])
    return out - {None}, wild - {None}


def reach(sp, evo, eggs):
    """evo: number -> numbers. eggs: also back down to the baby"""
    out = set(sp)
    if eggs:
        for a, b in [(a, b) for a, l in evo.items() for b in l]: evo.setdefault(-b, []).append(a)      # down to the baby: an egg of any of the family
    todo = list(out)
    while todo:
        n = todo.pop()
        for q in evo.get(n, []) + (evo.get(-n, []) if eggs else []):
            if q > 0 and q not in out: out.add(q); todo.append(q)
    return out


ITEM = {'THUNDER_STONE': 'Thunderstone', 'THUNDERSTONE': 'Thunderstone', 'KINGS_ROCK': "King's Rock", 'UP_GRADE': 'Up-Grade'}


def origins(src, gen):
    """dex number -> [from, words, item], from the evolution tables"""
    num = rules.numbers(src); fold = rules.fold; f = next(p for p in (src / 'data/pokemon/evos_moves.asm', src / 'data/pokemon/evos_attacks.asm') if p.exists()); at, out = None, {}
    item = lambda i: ITEM.get(i) or i.replace('_', ' ').title()
    if gen == 'gen2': happy = re.search(r'^DEF HAPPINESS_TO_EVOLVE\s+EQU (\d+)', (src / 'constants/pokemon_data_constants.asm').read_text(), re.M)[1]
    for l in f.read_text().splitlines():
        if h := re.match(r'(\w+?)Evos(?:Moves|Attacks):', l): at = num.get(fold(h[1])); continue
        h = re.match(r'\s*db EVOLVE_(\w+), *([^;]*?)\s*(?:;.*)?$', l)
        if not h: continue
        *a, to = re.split(r', *', h[2]); to = num[fold(to)]; assert to not in out, l
        if h[1] == 'LEVEL': q = [f'at level {a[0]}']
        elif h[1] == 'ITEM': q = ['with', item(a[0])]
        elif h[1] == 'TRADE': q = ['when traded'] if a[0] in ('1', '-1') else ['when traded with', item(a[0])]
        elif h[1] == 'HAPPINESS': q = [f'at happiness {happy}' + {'TR_ANYTIME': '', 'TR_MORNDAY': ' by day', 'TR_NITE': ' at night'}[a[0]]]
        else: assert h[1] == 'STAT', l; q = [f'at level {a[0]}, Attack ' + {'ATK_LT_DEF': 'below', 'ATK_GT_DEF': 'above', 'ATK_EQ_DEF': 'equal to'}[a[1]] + ' Defense']
        out[to] = [at, *q]
    if gen == 'gen2':                                        # the babies: nothing evolves into them
        for to, q in list(out.items()):
            if q[0] not in out: out[q[0]] = [to, None]
    return out


def work(D, saves, left, names, FILES=FILES, PAGE=PAGE):
    """D: the map files, saves: saves.json, left: the list of saves_report.json"""
    out = {'dex': names, 'sp': {}, 'own': {}, 'one': {}, 'see': {}, 'two': {}, 'by': {}, 'ob': {}, 'from': {}, 'nv': {}, 'no': {}, 'f': {}}
    for f, (gen, src, games) in FILES.items():
        if D[f].get('nv'): out['nv'][f] = D[f]['nv']
        fixed, by = rules.shown(D[f], int(gen[-1]), S.ROOT / src)
        if gen[-1] not in out['from']: out['from'][gen[-1]] = origins(S.ROOT / src, gen)
        for g in games:
            q = [mons(D[f], m, g) for m in D[f]['maps'].values()]; sp = set().union(*(a for a, _ in q)); E = rules.evolutions(S.ROOT / src, rules.numbers(S.ROOT / src)); evo = {a: [b for _, b in l] for a, l in E.items()}; level = {a: [b for w, b in l if w != 'EVOLVE_TRADE'] for a, l in E.items()}
            if g.startswith('yellow'): assert 25 not in set().union(*(b for _, b in q)); evo.pop(25); level.pop(25)      # the starter refuses the Thunder Stone, and there is no wild Pikachu
            out['sp'][g] = sorted(sp); out['own'][g] = sorted(reach(sp, level, gen == 'gen2'))
            out['one'][g] = [sorted(l) for c in D[f]['ch'] if not c.get('e') and c.get('v') in (None, g) for l in zip(*(o['d'] + o['f'] for o in c['o']), strict=True)]; assert all(set(l) <= set(out['own'][g]) for l in out['one'][g]) and len(sum(out['one'][g], [])) == len(set(sum(out['one'][g], []))); out['ob'][g] = sorted(reach(sp, evo, gen == 'gen2'))
        for g in games:
            own = set(out['own'][g]); assert set().union(*by.values()) <= own | fixed; out['see'][g] = sorted(fixed - own); out['two'][g] = []
            for c in D[f]['ch']:
                if c.get('e') or c.get('v') not in (None, g): continue
                for l in zip(*(o['d'] + o['f'] for o in c['o']), strict=True):
                    n = min(len(set(l) & {*o['d'], *o['f'], *o['s']}) for o in c['o'])
                    if n < len(l): out['two'][g].append([n, sorted(l)])
            assert all(n > 0 and sorted(l) in out['one'][g] for n, l in out['two'][g])
            num = rules.numbers(S.ROOT / src); out['by'][g] = {} if gen == 'gen2' else {num[n.lower()]: q for q, l in ((['PC', "Bill's House"], rules.BILLS_PC[1:]), (['Zoo sign', 'Fuchsia City'], ('OMANYTE', 'KABUTO'))) for n in l}
        # the items a save adds to the count, in three categories
        n = saves[f]['n']; extra = [k for k in dict.fromkeys(n['I'] + n['xi']) if k not in set(n['i'])]; why = {q['key']: q for q in left[f]}
        cat = {'hm': [], 'key': [], 'out': []}
        for k in extra:
            name, reason = why[k]['name'], why[k]['reason']; kind = 'hm' if re.match(r'HM\d\d', name) else 'key' if reason == 'key item' else 'out'
            cat[kind].append(k)
        out['f'][f] = cat; assert sorted(sum(cat.values(), n['i'])) == sorted({*n['I'], *n['xi'], *n['i']})
    for page in PAGE: n = next(gen[-1] for gen, _, games in FILES.values() if page[0] in games); need = set().union(*(set(out['ob'][g]) - set(out['sp'][g]) for g in page)); out['from'][n] = {i: q for i, q in sorted(out['from'][n].items()) if i in need}
    # placed in another game of the page and not here
    for page in PAGE:
        file = {g: f for f, q in FILES.items() for g in q[2]}; place = {'i': {}, 't': {}}; label = {}
        for g in page:
            d = D[file[g]]; i, t = collections.Counter(), collections.Counter()
            for m in d['maps'].values():
                at = m.get('c', m['n']); label[at] = m['n']
                for n in [x[2] for x in m['vi'] + m['hi']] + [x[3] for x in m.get('xt') or [] if x[0] != 'tree' and (len(x) < 5 or x[4] == g)]:
                    if n != 'NO_ITEM': i[n, at] += 1
                folk = [' '.join(filter(None, (q['c'], q.get('n')))) for q in m['tr']]
                for n in set(folk) if page[0].startswith('gold') else folk: t[n, at] += 1                       # Gen 2 trainers have names, and twins stand there twice
            place['i'][g], place['t'][g] = i, t
        for g in page:
            out['no'][g] = {}
            for k in 'it':
                rows = {}
                for o in page:
                    for (n, at), c in (place[k][o] - place[k][g]).items():
                        if k == 't' and page[0].startswith('gold') and any(q[0] == n for q in place[k][g]): continue      # the same trainer on another map
                        rows.setdefault((n, at, c), []).append(o)
                out['no'][g][k] = [[n, label[at], l] + ([c] if c > 1 else []) for (n, at, c), l in sorted(rows.items(), key=lambda q: (label[q[0][1]], q[0][0]))]
    return out


def main():
    D = {f: data(f) for f in FILES}; saves = json.loads((S.SITE / 'shared/saves.json').read_text()); left = json.loads((S.HERE / 'saves_report.json').read_text())['left_out_of_the_count']
    names = [n for n, _ in sorted(D['gs']['dex'].items(), key=lambda q: q[1])]; assert len(names) == 251; out = work(D, saves, left, names)
    (S.SITE / 'shared/comp.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False)); pack(S.SITE / 'shared/comp.json')
    for g in out['sp']: top = 151 if g in PAGE[0] else 251; print(g, len(out['sp'][g]), 'on maps,', len(out['own'][g]) - sum(len(l) - 1 for l in out['one'][g]), 'in one save, seen', len(out['own'][g]) + len(out['see'][g]) - sum(len(l) - n for n, l in out['two'][g]), out['two'][g], out['one'][g], 'not to be had:', [names[i - 1] for i in range(1, top + 1) if i not in set(out['ob'][g])], {k: len(v) for k, v in out['no'][g].items()})
    for f, q in out['f'].items(): print(f, {k: len(v) for k, v in q.items()})


if __name__ == '__main__': main()
