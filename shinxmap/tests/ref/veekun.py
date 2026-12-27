#!/usr/bin/env python3 -I
"""Wild Pokemon of the site against the veekun/PokeAPI table, which other people read out of the ROMs with their own tools.
python3 -I veekun.py FOLDER     FOLDER: encounters.csv and the other lists from github.com/PokeAPI/pokeapi data/v2/csv
Species exactly, levels exactly, chance within 1.5 points (veekun rounds). Lists the differences; the ROM settles them (tests/emu)."""
import csv, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'audit')); from common import LEFT_OUT
SITE = Path(__file__).resolve().parents[2] / 'site'; P = Path(sys.argv[1]); R = lambda f: list(csv.DictReader(open(P / (f + '.csv'))))
fold = lambda s: re.sub('[^a-z0-9]', '', s.lower().replace('é', 'e').replace('♂', 'm').replace('♀', 'f'))
loc = {r['id']: r['identifier'] for r in R('locations')}; area = {r['id']: (loc[r['location_id']], r['identifier']) for r in R('location_areas')}
meth = {r['id']: r['identifier'] for r in R('encounter_methods')}; slot = {r['id']: r for r in R('encounter_slots')}; cv = {r['id']: r['identifier'] for r in R('encounter_condition_values')}; cond = defaultdict(set)
need = {r['id'] for r in R('encounters') if int(r['version_id']) <= 6}
for r in R('encounter_condition_value_map'):
    if r['encounter_id'] in need: cond[r['encounter_id']].add(cv[r['encounter_condition_value_id']])
SAME = {  # veekun's place -> the site's maps, where the names do not say it
    'mtsilver': {'outside': ['Mt Silver Outside'], '1f': ['Silver Cave Room 1'], '2f': ['Silver Cave Room 2'], 'top': ['Silver Cave Room 3']},
    'mtmortar': {'1f': ['Mt Mortar 1F Outside'], 'lowercave': ['Mt Mortar 1F Inside'], 'uppercave': ['Mt Mortar 2F Inside'], 'b1f': ['Mt Mortar B1F']},
    'mtmoon': {'1f': ['Mt Moon 1F', 'Mt Moon'], 'b1f': ['Mt Moon B1F'], 'b2f': ['Mt Moon B2F']}, 'slowpokewell': {'1f': ['Slowpoke Well B1F'], 'b1f': ['Slowpoke Well B2F']},
    'ruinsofalph': {'outside': ['Ruins of Alph Outside'], 'interiora': ['Ruins of Alph Inner Chamber']}, 'belltower': {f'{i}f': [f'Tin Tower {i}F'] for i in range(2, 10)},
    'whirlislands': {'1f': ['Whirl Island NE', 'Whirl Island NW', 'Whirl Island SE', 'Whirl Island SW'], 'b1f': ['Whirl Island B1F'], 'b2f': ['Whirl Island B2F'], 'b3f': ['Whirl Island Lugia Chamber']},
    'kantosafarizone': {'area1east': ['Safari Zone East'], 'area2north': ['Safari Zone North'], 'area3west': ['Safari Zone West'], 'middle': ['Safari Zone Center']},
    'kantovictoryroad1': {'1f': ['Victory Road']}, 'kantovictoryroad2': {f'{i}f': [f'Victory Road {i}F'] for i in (1, 2, 3)}, 'kantoroute2': {'southtowardsviridiancity': ['Route 2']}, 'kantopowerplant': {'': ['Power Plant']},
    'darkcave': {'violetcityentrance': ['Dark Cave Violet Entrance'], 'blackthorncityentrance': ['Dark Cave Blackthorn Entrance']}, 'dragonsden': {'': ["Dragon's Den B1F"]}, 'rocktunnel': {'b2f': ['Rock Tunnel B1F'], 'b1f': ['Rock Tunnel 1F']},
    'vermilioncity': {'ssannedock': ['Vermilion Dock', 'Vermilion Port']}, 'azaleatown': {'area': ['Azalea Town']}, 'icepath': {'1f': ['Ice Path 1F'], 'b1f': ['Ice Path B1F'], 'b2f': ['Ice Path B2F Mahogany Side', 'Ice Path B2F Blackthorn Side'], 'b3f': ['Ice Path B3F']}}
GEN = {1: ('red', 'gen1', 'rb'), 2: ('blue', 'gen1', 'rb'), 3: ('yellow', 'gen1', 'y'), 4: ('gold', 'gen2', 'gs'), 5: ('silver', 'gen2', 'gs'), 6: ('crystal', 'gen2', 'c')}
V = defaultdict(lambda: defaultdict(list))
for e in R('encounters'):
    v = int(e['version_id'])
    if v <= 6: s = slot[e['encounter_slot_id']]; V[v][area[e['location_area_id']], meth[s['encounter_method_id']], frozenset(cond[e['id']])].append((int(e['pokemon_id']), int(e['min_level']), int(e['max_level']), int(s['rarity'] or 0)))
def add(rows):
    out = {}
    for d, a, b, p in rows: q = out.setdefault(d, [0, a, b]); q[0] += p; q[1] = min(q[1], a); q[2] = max(q[2], b)
    return out
lv = lambda s: [int(x) for x in (str(s).split('-') * 2)[:2]] if '-' not in str(s) else [int(x) for x in str(s).split('-')]
n = Counter(); bad = []; skipped = Counter()
for v, (ver, gen, f) in GEN.items():
    D = json.loads((SITE / gen / 'data' / (f + '.json')).read_text()); dex = {fold(k): i for k, i in D['dex'].items()}; maps = {fold(m['n']): m for m in D['maps'].values()}
    ours = lambda l: {dex[fold(q[0])]: [q[1], *lv(q[2])] for q in l}; seen = set()
    for (pl, how, co), rows in V[v].items():
        if how not in ('walk', 'surf', 'rock-smash') and not how.endswith('rod') and not how.startswith('headbutt'): skipped['gifts, trades, statics: see tests/emu'] += 1; continue
        L, a = fold(pl[0]), fold(pl[1]); names = SAME.get(L, {}).get(a) or SAME.get('kanto' + L, {}).get(a)
        if rocktunnel := (L == 'rocktunnel' and gen == 'gen2'): names = [{'1f': 'Rock Tunnel 1F', 'b1f': 'Rock Tunnel B1F'}[a]]
        if not names:
            t = re.sub('^(kanto|johto)(sea)?', '', L) + a; names = [q['n'] for q in D['maps'].values() if fold(q['n']) in (t, t + 'north')]
        ms = [maps[fold(q)] for q in names if fold(q) in maps]
        if not ms: skipped[ver + ' ' + '/'.join(pl)] += 1; continue
        time = next((i for i, t in enumerate(('time-morning', 'time-day', 'time-night')) if t in co), None); swarm = 'swarm-yes' in co
        for m in ms:
            e = m['e'].get(ver, {})
            if gen == 'gen1': g = {'walk': e.get('g', [0, []])[1], 'surf': e.get('s', [0, []])[1], 'super-rod': e.get('r', []), 'old-rod': D['rods']['old'] if m.get('water') else None, 'good-rod': D['rods']['good'] if m.get('water') else None}.get(how)
            elif how == 'walk':
                if 'bug-catching-contest-yes' in co: g = (e.get('bug') or [0, []]); g = g[1] if len(g) == 2 and isinstance(g[1], list) and g[1] and isinstance(g[1][0], list) else g
                else: t = e.get('sg') if swarm else e.get('g'); g = t and t[time if time is not None else 0][1]
            elif how == 'surf': g = (e.get('ss') if swarm else e.get('s') or [0, None])[1] if e.get('s') else None
            elif how.endswith('rod'): t = e.get('sr') if swarm else e.get('r'); i = ('old-rod', 'good-rod', 'super-rod').index(how); g = t and t[i][1 if time == 2 else 0]
            elif how.startswith('headbutt') or how == 'rock-smash': g = 'later'
            else: continue
            if g == 'later': skipped[how] += 1; continue
            w = (ver, m['n'], how, '+'.join(sorted(co))); n[ver] += 1
            if not g and m['n'] in LEFT_OUT[ver]['fishing'] and how.endswith('rod'): skipped['fishing nobody can reach'] += 1; continue
            if not g: bad.append((*w, 'veekun has', add(rows), 'site nothing')); continue
            a_, b_ = add(rows), ours(g)
            if set(a_) != set(b_) or any(a_[d][1:] != b_[d][1:] or abs(a_[d][0] - b_[d][0]) > 1.5 for d in a_): bad.append((*w, 'veekun', {d: q for d, q in a_.items() if b_.get(d) != q}, 'site', {d: q for d, q in b_.items() if a_.get(d) != q}))
print('tables compared', dict(n), 'not matched', dict(skipped)); print(len(bad), 'different')
for b in bad: print(*b)
