"""site/shared/comp.json: what the completion pane needs and no map holds. Run after save_build.py.

  dex   the 251 species names, National Dex order
  sp    game -> dex numbers with a checkbox on some map of that game (monsOf() in store.js; tests/comp.js compares them)
  ob    game -> dex numbers one can have in that game without trading from another version: sp, their evolutions, in Gen 2 also eggs
  no    game -> {i, t}: items and trainers that stand on a map of another game of the same page and not here: [name, map, [games], how many when more than one]
  f     file -> {hm, key, out}: the items a map-only count leaves out, by category. out: handed over in the story
  off   game -> [item, map]: what the shared file of Gold and Silver has on a map, but this game does not (checkver in the two scripts)
  say   file -> key -> [name, map id]: hand-outs without a checkbox on a map (Gen 1)"""
import collections
import json
import re
from pathlib import Path

import save_build as S

FILES = {'rb': ('gen1', 'pokered', ('red', 'blue')), 'y': ('gen1', 'pokeyellow', ('yellow',)), 'gs': ('gen2', 'gsc/pokegold', ('gold', 'silver')), 'c': ('gen2', 'gsc/pokecrystal', ('crystal',))}
PAGE = (('red', 'blue', 'yellow'), ('gold', 'silver', 'crystal'))
OFF = {'gold': [['Rainbow Wing', 'PEWTER_CITY'], ['Silver Wing', 'RADIO_TOWER_5F']], 'silver': [['Silver Wing', 'PEWTER_CITY'], ['Rainbow Wing', 'RADIO_TOWER_5F']]}
KEY_NAME = {"Oak's Parcel": 'OAKS_PARCEL', 'S.S. Ticket': 'S_S_TICKET', 'Exp.All': 'EXP_ALL'}
ROOM = {'TOGGLE_CERULEAN_ROCKET': 'CERULEAN_CITY', 's3': 'VERMILION_OLD_ROD_HOUSE', 's4': 'FUCHSIA_GOOD_ROD_HOUSE', 's5': 'ROUTE_12_SUPER_ROD_HOUSE'}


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
        if p['t'] != 'battle': out.update(dex.get(n) for n in p.get('sp') or [p['n']])
    for t in m.get('td') or []: out.update((dex.get(t['get']), dex.get(t.get('evo'))))
    for s in here(m.get('sh')): out.update(dex.get(l[0]) for l in s['l'] if len(l) > 2 and l[2])
    return out - {None}, wild - {None}


def evolutions(src, names):
    """dex number -> dex numbers it becomes"""
    f = next(p for p in (src / 'data/pokemon/evos_moves.asm', src / 'data/pokemon/evos_attacks.asm') if p.exists()); out = {}; at = None
    fold = lambda s: re.sub('[^a-z0-9]', '', s.lower().replace('♀', 'f').replace('♂', 'm')); num = {fold(n): i + 1 for i, n in enumerate(names)}
    for l in f.read_text().splitlines():
        if h := re.match(r'(\w+?)Evos(?:Moves|Attacks):', l): at = num.get(fold(h[1]))
        elif h := re.match(r'\s*db EVOLVE_\w+,.*?(\w+)\s*(?:;.*)?$', l): assert at, l; out.setdefault(at, []).append(num[fold(h[1])])
    return out


def reach(sp, evo, eggs):
    out = set(sp)
    if eggs:
        for a, b in [(a, b) for a, l in evo.items() for b in l]: evo.setdefault(-b, []).append(a)      # down to the baby: an egg of any of the family
    todo = list(out)
    while todo:
        n = todo.pop()
        for q in evo.get(n, []) + (evo.get(-n, []) if eggs else []):
            if q > 0 and q not in out: out.add(q); todo.append(q)
    return out


def main():
    D = {f: data(f) for f in FILES}; saves = json.loads((S.SITE / 'shared/saves.json').read_text()); left = json.loads((S.HERE / 'saves_report.json').read_text())['left_out_of_the_count']
    names = [n for n, _ in sorted(D['gs']['dex'].items(), key=lambda q: q[1])]; assert len(names) == 251
    out = {'dex': names, 'sp': {}, 'ob': {}, 'no': {}, 'off': OFF, 'f': {}, 'say': {}}
    for f, (gen, src, games) in FILES.items():
        for g in games:
            q = [mons(D[f], m, g) for m in D[f]['maps'].values()]; sp = set().union(*(a for a, _ in q)); evo = evolutions(S.ROOT / src, names[:151] if gen == 'gen1' else names)
            if g == 'yellow': assert 25 not in set().union(*(b for _, b in q)); evo.pop(25)      # the starter refuses the Thunder Stone, and there is no wild Pikachu
            out['sp'][g] = sorted(sp); out['ob'][g] = sorted(reach(sp, evo, gen == 'gen2'))
        # the items a save adds to the count, in three categories
        n = saves[f]['n']; extra = [k for k in dict.fromkeys(n['I'] + n['xi']) if k not in set(n['i'])]; why = {q['key']: q for q in left[f]}
        cat = {'hm': [], 'key': [], 'out': []}; say = {}
        if gen == 'gen1':
            import gen1_track
            class G: src = S.ROOT / FILES[f][1]
            ev, tg = gen1_track.consts(G, 'event_constants.asm'), gen1_track.consts(G, 'toggle_constants.asm')
            pocket = {b for a, b in re.findall(r'dbit (\w+)\s*; (\w+)', (G.src / 'data/items/key_items.asm').read_text()) if a == 'TRUE'}
            ids = {n: i for i, n in enumerate(re.findall(r'^\s*map_const (\w+)', (G.src / 'constants/map_constants.asm').read_text(), re.M))}
            head = {p.stem: re.search(r'map_header \w+, (\w+)', p.read_text())[1] for p in (G.src / 'data/maps/headers').glob('*.asm')}
            for e in S.GIFTS:
                p = [p.stem for p in (G.src / 'scripts').glob('*.asm') if re.search(rf'SetEvent {e}\b', p.read_text())]; assert len(p) == 1, (e, p); say[f'e{ev[e]}'] = head[re.sub(r'_\d$', '', p[0])]
            say[f"o{tg['TOGGLE_CERULEAN_ROCKET']}"] = ROOM['TOGGLE_CERULEAN_ROCKET']; say |= {k: ROOM[k] for k in ('s3', 's4', 's5')}
            say = {k: [re.sub(r' \((?:Route 1|Nugget Bridge)\)$', '', why[k]['name']), ids[c]] for k, c in say.items()}
            for k, (_, i) in say.items(): assert str(i) in D[f]['maps'], (k, i)
        for k in extra:
            name, reason = (say.get(k) or [why[k]['name']])[0], why[k]['reason']
            const = KEY_NAME.get(name, name.upper().replace(' ', '_'))
            kind = 'hm' if re.match(r'HM\d\d', name) else 'key' if reason == 'key item' or gen == 'gen1' and const in pocket else 'out'
            cat[kind].append(k)
        if gen == 'gen1': assert set(say) == set(saves[f]['gift']); out['say'][f] = say
        out['f'][f] = cat; assert sorted(sum(cat.values(), n['i'])) == sorted({*n['I'], *n['xi'], *n['i']})
    # placed in another game of the page and not here
    for page in PAGE:
        file = {g: f for f, q in FILES.items() for g in q[2]}; place = {'i': {}, 't': {}}; label = {}
        for g in page:
            d = D[file[g]]; i, t = collections.Counter(), collections.Counter()
            for m in d['maps'].values():
                at = m.get('c', m['n']); label[at] = m['n']
                # Kurt makes the same balls in all three games, c.json has none of them (verbosegiveitemvar)
                for n in [x[2] for x in m['vi'] + m['hi']] + [x[3] for x in m.get('xt') or [] if x[0] != 'tree']:
                    if n != 'NO_ITEM' and at != 'KURTS_HOUSE' and [n, at] not in OFF.get(g, []): i[n, at] += 1
                folk = [' '.join(filter(None, (q['c'], q.get('n')))) for q in m['tr']]
                for n in set(folk) if page[0] == 'gold' else folk: t[n, at] += 1                       # Gen 2 trainers have names, and twins stand there twice
            place['i'][g], place['t'][g] = i, t
        for g in page:
            out['no'][g] = {}
            for k in 'it':
                rows = {}
                for o in page:
                    for (n, at), c in (place[k][o] - place[k][g]).items():
                        if k == 't' and page[0] == 'gold' and any(q[0] == n for q in place[k][g]): continue      # the same trainer on another map
                        rows.setdefault((n, at, c), []).append(o)
                out['no'][g][k] = [[n, label[at], l] + ([c] if c > 1 else []) for (n, at, c), l in sorted(rows.items(), key=lambda q: (label[q[0][1]], q[0][0]))]
    (S.SITE / 'shared/comp.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    for g in out['sp']: top = 151 if g in PAGE[0] else 251; print(g, len(out['sp'][g]), 'on maps,', 'not to be had:', [names[i - 1] for i in range(1, top + 1) if i not in set(out['ob'][g])], {k: len(v) for k, v in out['no'][g].items()})
    for f, q in out['f'].items(): print(f, {k: len(v) for k, v in q.items()})


if __name__ == '__main__': main()
