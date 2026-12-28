"""Every way from one map of FireRed to another, for frlg_build.py. Maps, warps and connections come from pokefirered, what a tile does comes from the ROM.

A warp works only on a tile that sets it off (field_control_avatar.c); the others are landings or the sides of a door mat and get no marker.
What scripts do is listed here by hand (SCRIPTS and below) and checked against the scripts: a warp in them that is not listed stops the build."""
import re
from collections import defaultdict, deque

STEP = dict(S=(0, 1), N=(0, -1), W=(-1, 0), E=(1, 0)); OPP = dict(N='S', S='N', E='W', W='E'); DIR = dict(up='N', down='S', left='W', right='E')
FALL = 0x66
# behaviors that set off a warp: stepping on it, or walking on in one direction (arrows and stairs)
SETS_OFF = {0x60, 0x61, FALL, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x71} | {0x62, 0x63, 0x64, 0x65, 0x6C, 0x6D, 0x6E, 0x6F}
SHUT = {0x30: 'E', 0x31: 'W', 0x32: 'N', 0x33: 'S', 0x34: 'NE', 0x35: 'NW', 0x36: 'SE', 0x37: 'SW'}; LEDGE = {0x38: 'E', 0x39: 'W', 0x3A: 'N', 0x3B: 'S'}
WATER = {0x10, 0x11, 0x12, 0x13, 0x15, 0x1A, 0x1B, 0x50, 0x51, 0x52, 0x53}
FAKE, REAL, CUT = 'MAP_SAFFRON_CITY_CONNECTION', 'MAP_SAFFRON_CITY', (10, 7)      # the routes border on a part of the city that begins at CUT in the whole one
ODD = {('MAP_ROUTE6', FAKE): -12}                            # the decompilation says 0 one way and 12 the other. The one that fits what stands around it

# ---------------------------------------------------------------- by hand
STORY, OPENS = 'Taken there by the story', 'Opens during the story'
# warps on tiles that only a script or another layout makes a door: {map: [(warp, note, layout or None)]}
OPENED = {'FIVE_ISLAND_MEADOW': [(0, OPENS, None)], 'MT_EMBER_EXTERIOR': [(5, OPENS, None)], 'SIX_ISLAND_RUIN_VALLEY': [(0, OPENS, None)],
          'POKEMON_LEAGUE_LORELEIS_ROOM': [(1, OPENS, None)], 'POKEMON_LEAGUE_BRUNOS_ROOM': [(1, OPENS, None)], 'POKEMON_LEAGUE_AGATHAS_ROOM': [(1, OPENS, None)], 'POKEMON_LEAGUE_LANCES_ROOM': [(1, OPENS, None)],
          'THREE_ISLAND_DUNSPARCE_TUNNEL': [(1, OPENS, 'LAYOUT_THREE_ISLAND_DUNSPARCE_TUNNEL_DUG_OUT')], 'SEVEN_ISLAND_HOUSE_ROOM1': [(1, 'Opens for an e-Reader battle', 'LAYOUT_SEVEN_ISLAND_HOUSE_ROOM1_DOOR_OPEN')]}
NOTED = {('CELADON_CITY_GAME_CORNER', 3): OPENS}             # open in the ROM's layout, shut by a script until the poster is touched
CABLE, SAIL, BILL, HOME = 'Cable Club, needs a linked game', 'Seagallop Ferry', ('Bill, to One Island', 'Bill, back to Cinnabar Island'), 'Start point after the credits'; FAR = {SAIL, *BILL, HOME}      # journeys: no reason to stand near the other end
# (map, tiles, [(map, x, y)], note): what a script does, at the tile where it starts. No tile: it can happen anywhere on the map
SCRIPTS = [
    ('PALLET_TOWN', [(12, 1), (13, 1)], [('PALLET_TOWN_PROFESSOR_OAKS_LAB', 6, 12)], STORY),
    ('SSANNE_EXTERIOR', [], [('VERMILION_CITY', 23, 34)], 'When the S.S. Anne leaves'),
    ('POKEMON_TOWER_7F', [(11, 4)], [('LAVENDER_TOWN_VOLUNTEER_POKEMON_HOUSE', 4, 7)], 'Mr. Fuji, to his house'),
    ('SEAFOAM_ISLANDS_B3F', [], [('SEAFOAM_ISLANDS_B4F', 27, 21)], 'Swept away by the current'),
    ('CINNABAR_ISLAND_POKEMON_CENTER_1F', [], [('CINNABAR_ISLAND', 14, 11)], STORY),
    ('CINNABAR_ISLAND', [(21, 7)], [('ONE_ISLAND_HARBOR', 8, 5)], BILL[0]), ('ONE_ISLAND_POKEMON_CENTER_1F', [(14, 6)], [('CINNABAR_ISLAND', 21, 7)], BILL[1]),
    ('ONE_ISLAND_HARBOR', [], [('ONE_ISLAND', 12, 18)], STORY), ('ONE_ISLAND', [], [('ONE_ISLAND_POKEMON_CENTER_1F', 9, 9)], STORY),
    ('THREE_ISLAND_BERRY_FOREST', [(4, 8)], [('TWO_ISLAND_JOYFUL_GAME_CORNER', 6, 6)], 'Lostelle, to her father'),
    ('FIVE_ISLAND_LOST_CAVE_ROOM10', [(5, 5)], [('FIVE_ISLAND_RESORT_GORGEOUS', 39, 10)], 'Selphy, to her house'),
    ('POKEMON_LEAGUE_HALL_OF_FAME', [(5, 5)], [('PALLET_TOWN', 6, 8)], HOME)]
SAFARI = [f'SAFARI_ZONE_{n}' for n in ('CENTER', 'EAST', 'NORTH', 'WEST', 'CENTER_REST_HOUSE', 'EAST_REST_HOUSE', 'NORTH_REST_HOUSE', 'WEST_REST_HOUSE', 'SECRET_HOUSE')]
TOWER = [f'TRAINER_TOWER_{n}F' for n in range(1, 9)]
HARBORS = [f'{n}_ISLAND_HARBOR' for n in ('ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN')]; EVENT = ['NAVEL_ROCK_HARBOR', 'BIRTH_ISLAND_HARBOR']      # seagallop.c. From the event islands the ferry only goes back
ICE = [(8, 3), (10, 5), (15, 5), (8, 9), (9, 9), (16, 9), (8, 10), (9, 10), (8, 14)]      # field_tasks.c, sIcefallCaveIceCoords: thin ice, two steps and it breaks. You land on the same tile below
LINK = ('MAP_UNION_ROOM', 'MAP_TRADE_CENTER', 'MAP_BATTLE_COLOSSEUM_2P', 'MAP_BATTLE_COLOSSEUM_4P')      # belong to every Pokemon Center at once
# warps in scripts that are no way of their own: the map's warp already leads there
SAME = {('FUCHSIA_CITY_SAFARI_ZONE_ENTRANCE', 'SAFARI_ZONE_CENTER'), ('POKEMON_LEAGUE_CHAMPIONS_ROOM', 'POKEMON_LEAGUE_HALL_OF_FAME'), ('SEVEN_ISLAND_HOUSE_ROOM1', 'SEVEN_ISLAND_HOUSE_ROOM2'), ('SEVEN_ISLAND_HOUSE_ROOM2', 'SEVEN_ISLAND_HOUSE_ROOM1'), ('FOUR_ISLAND_ICEFALL_CAVE_1F', 'FOUR_ISLAND_ICEFALL_CAVE_B1F'), ('TRAINER_TOWER_ELEVATOR', 'TRAINER_TOWER_LOBBY')}


class World:
    """the maps as the ROM has them: tiles, warps, and what a player can walk on"""
    def __init__(s, R, src, M, A, keep):
        s.R, s.src, s.M, s.A, s.keep = R, src, M, A, keep; s.size, s.words, s.bank = {}, {}, {}
        for k in [*keep, FAKE]: s.size[k], s.words[k], s.bank[k] = s.layout(M[k]['layout'])
        s.warps = {k: [(w['x'], w['y'], w['dest_map'], w['dest_warp_id']) for w in M[k]['warp_events'] or []] for k in keep}; s.scripts = {k: (src / 'data/maps' / M[k]['name'] / 'scripts.inc').read_text() for k in keep}
        s.opened = defaultdict(set)                          # tiles that a script makes free
        for k, t in s.scripts.items():
            for x, y in re.findall(r'^\s*setmetatile (\d+), (\d+), \w+, 0', t, re.M): s.opened[k].add((int(x), int(y)))
        for k in ('LORELEIS', 'BRUNOS', 'AGATHAS'): s.opened[f'MAP_POKEMON_LEAGUE_{k}_ROOM'] |= {(6, 11), (6, 12)}      # a script walks the player in from the door that shut behind him
        for k in keep:
            if k.endswith('_POKEMON_CENTER_2F'): s.opened[k] |= {(5, 3), (9, 3)}      # the counter, cable_club.inc
            for _, _, of in OPENED.get(k[4:], ()):
                if of: (w, h), l, _ = s.layout(of); s.opened[k] |= {(x, y) for y in range(h) for x in range(w) if not l[y * w + x] & 0xc00 and s.words[k][y * w + x] & 0xc00}
        shared = lambda f: re.findall(r'^\s*setmetatile (\d+), (\d+), \w+, 0', (src / 'data/scripts' / f).read_text(), re.M)
        for f, maps in (('pokemon_league.inc', ('LORELEIS', 'BRUNOS', 'AGATHAS', 'LANCES')), ('pokemon_mansion.inc', None), ('silphco_doors.inc', None)):
            if maps: [s.opened[f'MAP_POKEMON_LEAGUE_{m}_ROOM'].update((int(x), int(y)) for x, y in shared(f) if (y in '45') == (m == 'LANCES')) for m in maps]; continue
            label = None
            for l in (src / 'data/scripts' / f).read_text().split('\n'):
                q = re.match(r'(\w+)::', l); label = q[1] if q else label; q = re.match(r'\s*setmetatile (\d+), (\d+),', l); n = label and re.search(r'(B?\d+)F', label)
                if q and n: s.opened[('MAP_SILPH_CO_' if 'silph' in f else 'MAP_POKEMON_MANSION_') + n[1] + 'F'].add((int(q[1]), int(q[2])))      # a door that can be opened, whichever way the script changes it

    def layout(s, name):
        R, at = s.R, s.A[name]; w, h = R.u32(at), R.u32(at + 4); return (w, h), [R.u16(R.ptr(at + 12) + 2 * i) for i in range(w * h)], [R.ptr(R.ptr(at + 16) + 20), R.ptr(R.ptr(at + 20) + 20)]

    def behavior(s, k, x, y, of=None):
        (w, h), l, bank = of or (s.size[k], s.words[k], s.bank[k])
        if not (0 <= x < w and 0 <= y < h): return None
        b = l[y * w + x] & 0x3ff; return s.R.u32(bank[b >= 640] + 4 * (b - 640 * (b >= 640))) & 0x1ff

    def height(s, k, x, y): return s.words[k][y * s.size[k][0] + x] >> 12
    def free(s, k, x, y): return not s.words[k][y * s.size[k][0] + x] & 0xc00 or (x, y) in s.opened[k]

    def works(s, k, i):
        x, y, *_ = s.warps[k][i]; return s.behavior(k, x, y) in SETS_OFF

    def beside(s, k, x, y, way):
        """the tile one step that way, over map edges"""
        x += STEP[way][0]; y += STEP[way][1]; w, h = s.size[k]
        if 0 <= x < w and 0 <= y < h: return k, x, y
        for c in s.M[k].get('connections') or []:
            t, o = c['map'], c['offset']
            if DIR[c['direction']] != way or t not in s.size or k == REAL: continue
            if (k, t) in ODD: o = ODD[k, t]
            W, H = s.size[t]; q = {'N': (x - o, H - 1), 'S': (x - o, 0), 'W': (W - 1, y - o), 'E': (0, y - o)}[way]
            if 0 <= q[0] < W and 0 <= q[1] < H: return (REAL, q[0] + CUT[0], q[1] + CUT[1]) if t == FAKE else (t, *q)
        return None

    def step(s, k, x, y, z, way, enter):
        """[(map, x, y, height)] one step that way from a tile, height z: walking, surfing, jumping off a ledge"""
        n = s.beside(k, x, y, way)
        if not n: return []
        b = s.behavior(*n); here = s.behavior(k, x, y)
        if LEDGE.get(b) == way: f = s.beside(*n, way); return [(*f, s.height(*f))] if f and s.free(*f) else []
        if way in SHUT.get(here, '') or OPP[way] in SHUT.get(b, ''): return []
        if (n in enter) and (b not in (0x69,) or way == 'N'): return [(*n, s.height(*n))]
        if not s.free(*n): return []
        to = s.height(*n)
        if (n[1], n[2]) in s.opened[n[0]] or (x, y) in s.opened[k]: return [(*n, to)]
        if z in (0, to) or to in (0, 15): return [(*n, z if to == 15 else to)]
        return [(*n, to)] if b in WATER and z == 3 or here in WATER and to == 3 else []      # onto the water and back to land

    def flood(s, exits, start, only=None):
        """{(map, x, y): steps} of every tile a player can get to. exits: {map: [(tile or None, map, x, y)]}"""
        out, enter, anywhere = defaultdict(list), set(), defaultdict(list)
        for k, l in exits.items():
            for c, t, x, y in l:
                if c is None: anywhere[k].append((t, x, y))
                else: out[(k, *c)].append((t, x, y)); enter.add((k, *c))
        seen, steps, todo, maps = set(), {}, deque(), set()

        def add(k, x, y, z, n):
            if (k, x, y, z) in seen or only and k not in only: return
            seen.add((k, x, y, z)); steps.setdefault((k, x, y), n); todo.append((k, x, y, z, n))
        for q in start: add(*q, s.height(*q), 0)
        while todo:
            k, x, y, z, n = todo.popleft()
            if k not in maps:
                maps.add(k)
                for t in anywhere[k]: add(*t, s.height(*t), n + 1)
            for t in out.get((k, x, y), ()): add(*t, s.height(*t), n + 1)
            for way in STEP:
                for q in s.step(k, x, y, z, way, enter): add(*q, n + 1)
        return steps


def exits(R, src, M, A, keep, names, number):
    """({map: [exits]}, report). number: {id: number of the map in the file}"""
    W = World(R, src, M, A, keep); full = lambda n: 'MAP_' + n; report = dict(dormant=[], fenced=[], unreached=[], tiles=0); raw = {k: [] for k in keep}
    land = lambda k, i: W.warps[k][int(i)][:2]

    # elevators and rooms that lead back to wherever you came from
    floors = {k: [(q[0], int(q[1]), int(q[2])) for q in re.findall(r'setdynamicwarp (MAP_\w+), (?:255, )?(\d+), (\d+)', W.scripts[k])] for k in keep}
    centers = [k for k in keep if k.endswith('_POKEMON_CENTER_2F')]
    def back(k):                                             # out of a room of the Cable Club: SetCableClubWarp keeps the tile below the door the player went in by
        door = {'MAP_UNION_ROOM': (5, 1)}.get(k, (9, 1)); return [(c, *door) for c in centers]
    for k in keep:
        opened = {i: (note, of) for i, note, of in OPENED.get(k[4:], ())}
        for i, (x, y, to, j) in enumerate(W.warps[k]):
            note = NOTED.get((k[4:], i))
            if not W.works(k, i):
                if i not in opened: report['dormant'].append(f'{names[k]} ({x},{y}) to {names.get(to, to)}'); continue
                note, of = opened[i]
                if of: assert W.behavior(k, x, y, W.layout(of)) in SETS_OFF, (k, i)
                else:
                    called = re.search(r'setmetatile %d, %d, (METATILE_\w+), [01]' % (x, y), W.scripts[k] + (src / 'data/scripts/pokemon_league.inc').read_text())[1]; n = int(re.search(called + r'\s+0x(\w+)', (src / 'include/constants/metatile_labels.h').read_text())[1], 16)
                    assert R.u32(W.bank[k][n >= 640] + 4 * (n - 640 * (n >= 640))) & 0x1ff in SETS_OFF, (k, i)
            if to == 'MAP_DYNAMIC': d = floors[k] or back(k); assert d, k
            else: d = [(to, *land(to, j))]
            hole = W.behavior(k, x, y) == FALL; raw[k].append(dict(k='hole' if hole else 'lift' if floors[k] else 'warp', c=[(x, y)], d=d, **({'n': note} if note else {'n': 'Back to the Pokémon Center you came from'} if to == 'MAP_DYNAMIC' and not floors[k] else {})))

    # the Cable Club: the attendant leads through the door to one of three rooms, the warp behind it is the Trade Center's
    for k in centers:
        for r in raw[k]:
            if r['d'][0][0] == 'MAP_TRADE_CENTER': r.update(k='script', n=CABLE, d=[r['d'][0], ('MAP_BATTLE_COLOSSEUM_2P', 6, 8), ('MAP_BATTLE_COLOSSEUM_4P', 5, 8)])
            elif r['d'][0][0] == 'MAP_UNION_ROOM': r.update(k='script', n='Needs the Wireless Adapter')
    # scripts
    listed = set()
    def script(a, c, d, note, kind='script'): raw[full(a)].append(dict(k=kind, c=[tuple(q) for q in c], d=[(full(t), x, y) for t, x, y in d], n=note)); listed.update((a, t) for t, *_ in d)
    for a, c, d, note in SCRIPTS: script(a, c, d, note)
    boat = {t: (int(x, 16), int(y, 16)) for t, x, y in re.findall(r'= \{MAP\(MAP_(\w+)\),\s*(0x\w+), (0x\w+)\}', (src / 'src/seagallop.c').read_text())}; assert boat == {'VERMILION_CITY': (23, 32), 'CINNABAR_ISLAND': (21, 7), **{h: (8, 5) for h in HARBORS + EVENT}}, boat
    for a in SAFARI: script(a, [], [('FUCHSIA_CITY_SAFARI_ZONE_ENTRANCE', 4, 1)], 'When the steps or Safari Balls run out')
    for a in TOWER: script(a, [], [('TRAINER_TOWER_LOBBY', 9, 7)], 'When you give up or lose')
    script('VERMILION_CITY', [(23, 32)], [(h, 8, 5) for h in HARBORS + EVENT], SAIL)
    for h in HARBORS + EVENT: script(h, [(8, 5)], [('VERMILION_CITY', 23, 32), *[(o, 8, 5) for o in HARBORS if h in HARBORS and o != h]], SAIL)
    for x, y in ICE: raw['MAP_FOUR_ISLAND_ICEFALL_CAVE_1F'].append(dict(k='hole', c=[(x, y)], d=[('MAP_FOUR_ISLAND_ICEFALL_CAVE_B1F', x, y)], n='Thin ice'))
    for k in keep:                                           # nothing forgotten
        for t in re.findall(r'^\s*warp\w* MAP_(\w+)', W.scripts[k], re.M): assert (k[4:], t) in listed | SAME, (k, t)

    # neighboring tiles of one doorway are one marker
    out = {k: [] for k in keep}
    for k, l in raw.items():
        for r in l:
            for o in out[k]:
                if r['c'] and o['k'] == r['k'] and o.get('n') == r.get('n') and {d[0] for d in o['d']} == {d[0] for d in r['d']} and (r['k'] != 'hole' or r.get('n') != 'Thin ice') and any(abs(a - r['c'][0][0]) + abs(b - r['c'][0][1]) == 1 for a, b in o['c']): o['c'] += r['c']; break
            else: out[k].append(dict(r, c=list(r['c'])))

    # where a player can get to
    ways = {k: [(c, *d) for r in raw[k] for c in (r['c'] or [None]) for d in r['d']] for k in keep}; tiles = W.flood(ways, [('MAP_PALLET_TOWN_PLAYERS_HOUSE_2F', 6, 6)]); report['tiles'] = len(tiles); report['maps'] = {k for k, *_ in tiles}
    for k in keep:
        for r in list(out[k]):
            if r['c'] and not any((k, *c) in tiles for c in r['c']): report['unreached'].append(f"{names[k]} {r['c']} to {names[r['d'][0][0]]}")
    for k in keep: out[k] += edges(W, k, out, tiles, names, report)
    for k, l in out.items():
        for r in l:
            seen, d = set(), []
            for t, x, y in r['d']:
                if t not in seen: seen.add(t); d.append([number[t], x, y])
            r['d'] = d; r['c'] = [list(c) for c in r['c']]
            if r.get('n') in FAR: r['far'] = 1
    return out, report


def edges(W, m, out, tiles, names, report):
    """the map edges of m, as edge_markers() in build.py: on the crossing with the shortest walk between the doors of both maps, then the widest"""
    M, l = W.M, []; mine = lambda k, x, y: (REAL, x + CUT[0], y + CUT[1]) if k == FAKE else (k, x, y); me = FAKE if m == REAL else m
    for c in M[me].get('connections') or []:
        t, way, o = c['map'], DIR[c['direction']], ODD.get((me, c['map']), c['offset'])
        if t == REAL: t = FAKE
        if t not in W.size: continue
        (w, h), (tw, th) = W.size[me], W.size[t]; ns = way in 'NS'; lo, hi = max(0, o), min(w if ns else h, o + (tw if ns else th))
        cells = {'N': lambda i: ((i, 0), (i - o, th - 1)), 'S': lambda i: ((i, h - 1), (i - o, 0)), 'W': lambda i: ((0, i), (tw - 1, i - o)), 'E': lambda i: ((w - 1, i), (0, i - o))}[way]
        a_ = lambda i: mine(me, *cells(i)[0]); b_ = lambda i: mine(t, *cells(i)[1]); real = b_(lo)[0]; best = None
        cost = {}
        for a in (m, real):
            doors = []
            for A in ({a}, {a, *[q['map'] for q in M[a].get('connections') or [] if q['map'] in W.size]} - {m, real} | {a}):      # a route without doors: from those of the maps next to it
                doors = [(b, *q) for b in A if b in out for r in out[b] if r['k'] != 'edge' for q in r['c'] if (b, *q) in tiles]
                if doors: break
            if doors: f = W.flood({}, doors, {m, real} | A); cost = {q: cost.get(q, 0) + f[q] for q in f if not cost or q in cost}
        for ok in (cost, dict.fromkeys(tiles, 0)):
            for wet in (False, True):
                runs, run = [], []
                for i in range(lo, hi + 1):
                    if i < hi and a_(i) in ok and b_(i) in ok and a_(i) in tiles and b_(i) in tiles and (wet or W.behavior(*a_(i)) not in WATER and W.behavior(*b_(i)) not in WATER) and (b_(i) in [q[:3] for q in W.step(*a_(i), W.height(*a_(i)), way, ())] or a_(i) in [q[:3] for q in W.step(*b_(i), W.height(*b_(i)), OPP[way], ())]): run.append(i)
                    elif run: runs.append(run); run = []
                if runs: best = min(runs, key=lambda r: (min(ok[a_(i)] + ok[b_(i)] for i in r), -len(r))); break
            if best: break
        note = {}
        if not best:                                         # fenced off all along: the way is a house at the border, the mark stands where the road meets it
            gate = [k for k in out if k not in (m, real) and {m, real} <= {d[0] for r in out[k] if r['k'] == 'warp' for d in r['d']}]; assert len(gate) == 1, (m, real, gate)
            spots = [i for r in out[gate[0]] if r['k'] == 'warp' for d in r['d'] if d[0] == m for i in [(d[1] - (CUT[0] if m == REAL else 0)) if ns else (d[2] - (CUT[1] if m == REAL else 0))]] + [i for r in out[gate[0]] if r['k'] == 'warp' for d in r['d'] if d[0] == real for i in [(d[1] - (CUT[0] if real == REAL else 0) + o) if ns else (d[2] - (CUT[1] if real == REAL else 0) + o)]]
            i = min(max(lo, sorted(spots)[len(spots) // 2]), hi - 1); (_, ax, ay), (_, bx, by) = a_(i), b_(i); dx, dy = STEP[way]
            taken = {tuple(q[:2]) for r in out[m] if r['k'] != 'edge' for q in r['c']} | {(x - bx + ax + dx, y - by + ay + dy) for r in out[real] if r['k'] != 'edge' for x, y in r['c']}      # beside the doors of both maps that stand on the border
            free = lambda j: all((a_(j)[1] + e * dx, a_(j)[2] + e * dy) not in taken for e in (0, 1)); best = [min((j for j in range(lo, hi) if free(j)), key=lambda j: (abs(j - i), j))]; note = dict(n='Through ' + re.sub(r' 1F$', '', names[gate[0]])); report['fenced'].append(f'{names[m]} {way} {names[real]}: {note["n"]}')
        i = best[len(best) // 2]; a, b = a_(i), b_(i); l.append(dict(k='edge', dir=way, c=[a[1:]], d=[b], **note))
    return l


def parents(out, outdoor, number):
    """{map: [outdoor map, x, y]}: the door an interior is entered by, as in build.py. Not by ferry, falls or the story while there is a door"""
    par = {}; key = {n: k for k, n in number.items()}
    for kinds in (('warp', 'lift'), ('warp', 'lift', 'hole', 'script')):
        todo = deque([(k, None) for k in out if k in outdoor] + list(par.items()))
        while todo:
            m, p = todo.popleft()
            for r in out[m]:
                if r['k'] not in kinds or not r['c'] or m in LINK or r.get('n') == SAIL: continue
                for t, *_ in r['d']:
                    t = key[t]
                    if t in outdoor or t in par or t in LINK: continue
                    par[t] = p or [number[m], *r['c'][0]]; todo.append((t, par[t]))
    return par
