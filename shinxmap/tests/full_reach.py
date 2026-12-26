#!/usr/bin/env python3
"""Full Completion Mode off = everything one cartridge and one save can do: python3 tests/full_reach.py

For every game and every way to choose (starter, fossil, dojo, the one Eevee of Gen 1, which Pokemon gets a stone that comes once): the species one save ends up with, by wild
Pokemon, prizes, gifts, trades with the game's own people, evolution without a link cable and, in Gen 2, eggs. That set has to hold exactly one species of every goal, so the total
is the most a save can have and every way reaches it. Seen: the same with what trainers, the rival and (Gen 1, read from the ROMs) the Pokedex entries on signs and the PC show;
its total is the fewest any way to choose shows, and every way reaches it. How often a stone can be had is counted here from the scripts. Also: nothing in the list needs another cartridge or an event,
and the full list lacks nothing the off list has. Reads site/ and the decompilations; shares no code with rules.py and comp_build.py."""
import gzip
import itertools
import json
import re
import sys
from pathlib import Path

X = Path(__file__).resolve().parents[1]; S = X / 'site'; R = X.parent; bad = 0
SRC = {'rb': 'pokered', 'y': 'pokeyellow', 'gs': 'gsc/pokegold', 'c': 'gsc/pokecrystal'}; GAMES = {'red': 'rb', 'blue': 'rb', 'yellow': 'y', 'gold': 'gs', 'silver': 'gs', 'crystal': 'c'}
TOTAL = {'red': (124, 213), 'blue': (124, 213), 'yellow': (129, 218), 'gold': (199, 305), 'silver': (199, 305), 'crystal': (206, 355)}      # species, items
SEEN = {'red': 145, 'blue': 145, 'yellow': 146, 'gold': 236, 'silver': 235, 'crystal': 238}
WAYS = {'red': 3 * 2 * 2 * 3, 'blue': 3 * 2 * 2 * 3, 'yellow': 2 * 2 * 3, 'gold': 3 * 2 * 4 * 3 * 2, 'silver': 3 * 2 * 4 * 3 * 2, 'crystal': 3}
MANY = 999; STONES = ('FIRE_STONE', 'WATER_STONE', 'LEAF_STONE', 'THUNDER_STONE', 'MOON_STONE', 'SUN_STONE')
ALONE = {'c': {'e832', 'x:AZALEA_TOWN:item:GS_BALL', 'x:ILEX_FOREST:static:CELEBI', 'x:GOLDENROD_POKECENTER_1F:item:EON_MAIL', 'x:GOLDENROD_POKECENTER_1F:item:REVIVE'}}      # no English cartridge by itself


def ok(c, what, more=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', what, more)


comp, saves = (json.loads((S / f'shared/{f}.json').read_text()) for f in ('comp', 'saves'))
fold = lambda s: re.sub('[^a-z0-9]', '', re.sub('_([MF])$', r'\1', s).lower().replace('♀', 'f').replace('♂', 'm')); NUM = {fold(n): i + 1 for i, n in enumerate(comp['dex'])}
num = lambda n: NUM.get(fold(n)) or NUM[fold(re.sub(' ?[♀♂]$', '', n))]      # a trade may ask for one sex


def evos(f):
    p = R / SRC[f] / 'data/pokemon'; t = next(q for q in (p / 'evos_moves.asm', p / 'evos_attacks.asm') if q.exists()).read_text(); out = []
    for name, body in re.findall(r'^(\w+?)Evos(?:Moves|Attacks):\n(.*?)(?=^\w+:|\Z)', t, re.M | re.S):
        out += [(NUM[fold(name)], way, what.replace('THUNDERSTONE', 'THUNDER_STONE'), NUM[fold(to)]) for way, what, to in re.findall(r'^\s*db (EVOLVE_\w+), *(-?\w+),.*?(\w+)[ \t]*(?:;.*)?$', body, re.M)]
    assert len(out) > 60, len(out); return out


def supply(f):
    """stone -> how many one save can have. Every line of the source that names a stone is either known not to hand one out, or counted here"""
    src = R / SRC[f]; n = dict.fromkeys(STONES, 0); odd = []
    quiet = r'constants/|data/items/(?:names|attributes|descriptions|use_party|key_items|prices|mystery_gift_items)\.asm|data/pokemon/evos_|engine/items/|engine/events/unown_walls\.asm|engine/phone/|data/maps/toggleable_objects\.asm|data/tilesets|text/'      # Mystery Gift takes a second player
    for p in sorted(src.rglob('*.asm')):
        at = str(p.relative_to(src)); t = p.read_text(errors='replace')
        if re.match(quiet, at) or 'STONE' not in t: continue
        for h in re.finditer(r'^[^;\n]*\b(FIRE_STONE|WATER_STONE|LEAF_STONE|THUNDER_?STONE|MOON_STONE|SUN_STONE)\b[^\n]*', t, re.M):
            s = h[1].replace('THUNDERSTONE', 'THUNDER_STONE'); l = h[0].strip(); rest = t[h.end():].split('\n\n')[0]
            if at == 'data/items/marts.asm': k = len(re.findall(rf'\b{h[1]}\b', l)) and MANY      # sold; the others of the same line are added below
            elif re.match(r'object_event .*SPRITE_POKE_BALL.*, MOON_STONE$|hidden_event .*HiddenItems, MOON_STONE$|itemball MOON_STONE$', l): k = 1
            elif l.startswith('hiddenitem MOON_STONE'): k = MANY if re.search(r'^\tclearevent ' + l.split()[-1], t, re.M) else 1      # Mt Moon Square: back every week
            elif at.startswith('data/pokemon/base_stats/'): k = MANY                       # wild Clefairy hold one
            elif at == 'data/items/mom_phone.asm': k = 1
            elif l.startswith('verbosegiveitem'):
                k = MANY if at in ('engine/events/std_scripts.asm', 'maps/Route36NationalParkGate.asm') else None      # first prize of the Bug-Catching Contest, three times a week
                if k is None:
                    flag = re.search(r'\tclearflag (ENGINE_\w+)', rest); once = re.search(r'\tsetevent (EVENT_\w+)', rest)
                    if flag:                                  # on the phone: the call sets the flag again, whether a stone was given before or not
                        call = [q.read_text() for q in src.glob('engine/phone/scripts/*.asm') if f'setflag {flag[1]}' in q.read_text()]; assert len(call) == 1, flag[1]
                        after = re.search(rf'checkevent {once[1]}\n\tiftrue (\.\w+)\n', call[0])[1]; body = re.search(rf'PhoneCallerScript:.*?^{re.escape(after)}:\n(.*?)\n\n', call[0], re.M | re.S)[1]
                        jump = re.search(r'PhoneScript_Random11\n\tifequal 0, (\w+)', body)[1]; assert re.search(rf'^{jump}:\n\tsetflag {flag[1]}$', call[0], re.M) and f'checkevent {once[1]}' not in t, once[1]; k = MANY
                    else: k = 1; assert once and f'clearevent {once[1]}' not in ''.join(q.read_text() for q in src.glob('maps/*.asm')), (at, l)
            elif l.startswith(('getitemname', 'const_export', 'dw_const', 'toggle_object', 'const ')) or 'TEXT_' in l and 'object_event' not in l: continue
            else: odd.append((at, l)); continue
            n[s] = min(MANY, n[s] + k)
            if at == 'data/items/marts.asm':
                for q in STONES:
                    if re.search(rf'\b{q}\b', l): n[q] = MANY
    assert not odd, odd; return n


def barren(f):
    """what lays no egg, by the egg groups"""
    out = {NUM[fold(p.stem)] for p in (R / SRC[f] / 'data/pokemon/base_stats').glob('*.asm') if 'EGG_NONE, EGG_NONE' in p.read_text()}; assert {144, 201, 172, 31, 243} <= out and 132 not in out, out; return out


def dexed(game):
    """Gen 1: {symbol: species} for every place that opens the Pokedex, which sets the seen flag. From the ROM: ld a, species; (jr); call DisplayPokedex"""
    rom = (R / f'pokemon_{game}.gb').read_bytes(); sym = [(int(b, 16), int(a, 16), n) for b, a, n in re.findall(r'^(\w+):(\w+) (\S+)$', gzip.open(X / f"sym/{'yellow' if game == 'yellow' else 'red'}.sym.gz", 'rt').read(), re.M)]; at = {n: (b, a) for b, a, n in sym}
    flat = lambda n: at[n][0] * 0x4000 + at[n][1] % 0x4000; order = flat('PokedexOrder'); name = lambda i: rom[order + i - 1]; call = bytes([0xCD, *at['DisplayPokedex'][1].to_bytes(2, 'little')]); out = {}; o = rom.find(call)
    seen = at['wPokedexSeen'][1].to_bytes(2, 'little'); assert bytes([6, 1, 0x21]) + seen in rom[flat('_DisplayPokedex'):flat('_DisplayPokedex') + 0x60]
    while o >= 0:
        who = max((q[1], q[2]) for q in sym if q[0] == o // 0x4000 and q[1] <= 0x4000 + o % 0x4000)[1].split('.')[0]; out[who] = {name(rom[o - 1])} if rom[o - 2] == 0x3E else set()
        for j in range(o - 40, o):
            if rom[j] == 0xFE and rom[j + 2] == 0x28 and j + 4 + rom[j + 3] == o: out[who].add(name(rom[j + 1]))      # cp species; jr z to the call
            if rom[j] == 0x3E and rom[j + 2] == 0x18 and j + 4 + rom[j + 3] == o: out[who].add(name(rom[j + 1]))      # ld a, species; jr to the call
        o = rom.find(call, o + 1)
    return out


def foe(f):
    """Gen 2: the player's starter -> the rival's first, from the script of their first battle"""
    t = (R / SRC[f] / 'maps/CherrygroveCity.asm').read_text().split('CherrygroveRivalSceneNorth:')[1]; load = r'loadtrainer RIVAL1, RIVAL1_1_(\w+)'
    out = {NUM[fold(n)]: NUM[fold(re.search(load, t.split(f'.{l}:')[1])[1])] for n, l in re.findall(r'checkevent EVENT_GOT_(\w+?)_FROM_ELM\n\tiftrue \.(\w+)', t)[:2]}
    out[({152, 155, 158} - set(out)).pop()] = NUM[fold(re.search(load, t)[1])]; assert sorted(out) == sorted(out.values()) == [152, 155, 158], out; return out


for game, f in GAMES.items():
    d = json.loads((S / ('gen1' if f in ('rb', 'y') else 'gen2') / 'data' / f'{f}.json').read_text()); E = evos(f); M = list(d['maps'].values()); mine = lambda l: [q for q in l or [] if q.get('v') in (None, game)]; nv = set(d.get('nv', [])); eggs = f in ('gs', 'c')
    again = set()                                            # as many as one likes: grass, water, trees, prizes

    def walk(v):
        if isinstance(v, str): again.add(num(v))
        elif isinstance(v, list) and len(v) > 1 and isinstance(v[0], str) and isinstance(v[1], (int, float)): again.add(num(v[0]))
        elif isinstance(v, (list, dict)):
            for q in v.values() if isinstance(v, dict) else v: walk(q)
    for m in M: walk((m.get('e') or {}).get(game)); again |= {num(l[0]) for s in mine(m.get('sh')) for l in s['l'] if len(l) > 2 and l[2]}
    if 'rods' in d and any(m.get('water') for m in M): walk(d['rods'])
    pm = [p for m in M for p in mine(m.get('pm'))]; wild = again | {num(p['n']) for p in pm if p['t'] == 'wild' and p['k'] not in nv}; trades = [t for m in M for t in m.get('td') or []]
    sets = mine(d['ch']); keyed = {k: (i, j) for i, c in enumerate(sets) for j, o in enumerate(c['o']) for k in o['k']}; counted = [i for i, c in enumerate(sets) if c['o'][0]['d'] and not c.get('e')]
    own, one = comp['own'][game], comp['one'][game]; goals = [[i] for i in own if not any(i in l for l in one)] + one
    if game == 'yellow': assert 25 not in wild; E = [e for e in E if e[0] != 25]              # the starter refuses the stone
    E = [e for e in E if e[1] != 'EVOLVE_TRADE']; stones = supply(f); none = barren(f) if eggs else set(); parent = {b: a for a, *_, b in E}

    def grow(got, use):
        """all that comes of it. use(a, stone, b): may a become b with this stone"""
        got = set(got)
        while True:
            new = {b for a, way, what, b in E if a in got and (way != 'EVOLVE_ITEM' or use(a, what, b))} | {num(q) for t in trades if num(t['want']) in got for q in (t['get'], t.get('evo')) if q}
            if eggs and 132 in got:                          # with a Ditto: the first stage of its family
                for a in got - none:
                    while a in parent: a = parent[a]
                    new.add(a)
            if new <= got: return got
            got |= new
    lone = {num(p['n']) for p in pm if p['t'] == 'gift' and not p.get('sp') and p['k'] not in keyed}; first = lambda pick: wild | lone | {sets[i]['o'][j]['d'][0] for i, j in pick.items()}
    full = grow(first({i: 0 for i in counted}), lambda *_: True); steady = grow(again, lambda *_: True) if not eggs else full; stuck = {t['want'] for t in trades if num(t['want']) not in steady}
    # what a stone or a Pokemon that comes once can be used for
    limits = []
    for s in STONES:
        l = [b for a, way, what, b in E if what == s and a in full and b not in wild]
        if stones[s] < len(l): assert stones[s] == 1, (s, stones[s]); limits.append(l)
    fork = {a for a, *_ in E if a not in steady and a in full and len([1 for e in E if e[0] == a]) > 1}      # one of its kind, no eggs, several ways to evolve
    for a in fork: assert all(e[1] == 'EVOLVE_ITEM' for e in E if e[0] == a); limits.append([e[3] for e in E if e[0] == a])
    limited = {b for l in limits for b in l}; assert len(limited) == sum(map(len, limits)); n = 0; short = []; seen = set()
    # what one sees without having it
    folk = [(m, t) for m in M for t in m['tr']]; team = lambda q: {num(p[0]) for p in q.get('p') or []}; line = lambda i: {i, i + 1, i + 2}; rival, plain = {}, set(); foes = foe(f) if eggs else {}
    for m, t in folk:
        for j, q in enumerate([t, *t.get('re', [])]):
            word = (t.get('th') if j == 0 else q['t']) or ''; own_ = re.match(r'Player chose (\w+)', word)
            if own_: rival.setdefault(num(own_[1]), set()).update(team(q))
            elif t['c'] == 'Rival' and eggs: [rival.setdefault(a, set()).update(team(q)) for a, b in foes.items() if team(q) & line(b)]; assert len([b for b in foes.values() if team(q) & line(b)]) == 1, q
            elif word.startswith('His Eevee is'): plain |= team(q) - {134, 135, 136}
            elif m['n'] == 'Trainer House B1F' and j == 0: assert 'cp CAL2\n\tjr z, .cal2' in (R / SRC[f] / 'engine/battle/read_trainer_party.asm').read_text() and team(q) == {153, 156, 159}      # another player's team
            else: plain |= team(q)
    zoo = {}
    if not eggs:
        q = dexed(game); fossils = q.pop('FuchsiaCityFossilSignText'); q.pop('SilphCo11FPorygonText', None); assert fossils == {138, 140} and q['BillsHousePokemonList'] == {133, 134, 135, 136} and len(q) == 9, q
        plain |= set().union(*q.values()); zoo = {138: {140}, 140: {138}}
    see, two = comp['see'][game], comp['two'][game]; every = set(own) | set(see); part = {i for _, l in two for i in l}; shown, few = set(), []
    for pick in itertools.product(*(range(len(sets[i]['o'])) for i in counted), *limits):
        take = dict(zip(counted, pick)); turn = set(pick[len(counted):]); n += 1; got = grow(first(take), lambda a, s, b: b not in limited or b in turn); seen |= got; first_ = {sets[i]['o'][j]['d'][0] for i, j in take.items()}; saw = got | plain | set().union(*(rival.get(i, set()) | zoo.get(i, set()) for i in first_)); shown |= saw
        few.append(len(every - part) + sum(min(k, len(set(l) & saw)) for k, l in two) if every - part <= saw else -1); room = [len(set(l) & saw) - k for k, l in two]; tight = [min(a, b) for a, b in zip(tight, room)] if n > 1 else room
        short += [(pick, [comp['dex'][i - 1] for i in g], len(set(g) & got)) for g in goals if len(set(g) & got) != 1] + ([(pick, 'not counted', [comp['dex'][i - 1] for i in got - set(own)])] if got - set(own) else [])
        assert len(got) == len(goals) or short, (game, len(got), len(goals))
    ok(not short and n == WAYS[game] and seen == set(own), f'{game}: one save has {len(goals)} species, exactly one of every goal, with each of the {n} ways to choose', short[:4] or f"{len(comp['sp'][game])} species on the maps, {len(own)} with every option")
    ok(len(goals) == TOTAL[game][0], f'{game}: the total of Caught', len(goals))
    ok(set(few) == {SEEN[game]} == {len(every - part) + sum(k for k, _ in two)} and not any(tight) and shown == every and not set(own) & set(see), f'{game}: one save sees {SEEN[game]} species, with each of the {n} ways to choose', (sorted(set(few)), tight, [comp['dex'][i - 1] for i in shown ^ every]))
    print('note', f'{game}: stones in one save', {s: 'any number' if k >= MANY else k for s, k in stones.items()}, 'shared by', [[comp['dex'][b - 1] for b in l] for l in limits])
    marked = sorted(sorted(o['f'][0] for o in c['o']) for c in sets if not c['o'][0]['d']); ok(marked == sorted(map(sorted, limits)), f'{game}: each of these is a choice in the map file', len(marked))
    print('note', f'{game}: only seen', len(see), [comp['dex'][i - 1] for i in see])
    if eggs: ok(all({q for o in c['o'] for q in o['d']} <= grow(wild | lone, lambda *_: False) for c in sets if c.get('e')), f'{game}: everything in the Odd Egg can be bred')
    ok(not stuck, f'{game}: every trade can be done alone, with a Pokemon that can be had again', stuck or len(trades))
    n0 = saves[f]['n']; off = {k for q in n0['i'] for k in q.split('|')}; pairs = [q.split('|') for q in n0['i'] if '|' in q]; ks = set(keyed)
    ok(nv == ALONE.get(f, set()) and not nv & off and not nv & set(n0['t']) and not {151, 251} & set(own), f'{game}: nothing that needs an event or a second cartridge', len(nv))
    ok(all(len({keyed[k][0] for k in q}) == 1 and len(q) == len(sets[keyed[q[0]][0]]['o']) for q in pairs) and not (off - {k for q in pairs for k in q}) & ks and not ks & set(n0['t']), f'{game}: a choice among the items counts once', pairs)
    full = off | {k for l in comp['f'][f].values() for k in l}; ok(set(comp['sp'][game]) <= set(own) <= set(comp['ob'][game]) and set(n0['I'] + n0['xi']) <= full | {q for q in n0['i']}, f'{game}: the full list has everything', f'{len(n0["i"])} items, full {len(full)}')
    more = [k for l in comp['f'][f].values() for k in l if k not in nv]; at = {k for m in M for x, k in [*zip(m['vi'], m.get('vk') or []), *zip(m['hi'], m.get('hk') or []), *((x, k) for x, k in zip(m.get('xt') or [], m.get('xk') or []) if len(x) < 5 or x[4] in (None, game))]}
    ok(set(more) <= at and not set(more) & (off | ks) and len(more) == len(set(more)) and len(n0['i']) + len(more) == TOTAL[game][1] and comp['nv'].get(f, []) == d.get('nv', []), f'{game}: key items, HMs and story items: each on a map of this game, none belongs to a choice or needs an event', f"{len(n0['i'])} + {len(more)} = {len(n0['i']) + len(more)} items")
    ok({k for m in M for k, q in (m.get('mi') or {}).items() if q[0] == 'one'} == ks, f'{game}: every mark "choose one" belongs to a choice', len(ks))
print('FAILED' if bad else 'all passed'); sys.exit(bad > 0)
