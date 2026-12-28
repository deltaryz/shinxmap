"""Locks, events, obstacles, services, prerequisites and the callers of swarms. Works on the finished map files, after build.py.

    python3 mechanics.py          # writes them into site/gen*/data/*.json and .gz
    python3 mechanics.py check    # only looks: are the files what this script would write?
    python3 mechanics.py list     # the lists, one line each

Everything is named by hand below; the flags, sprites and palettes come from the decompilations and ROMs. tests/mechanics_check.py compares it with the ROMs.
On a map, in tiles (b is a box: x, y, width, height):
  lk  locks         {t: what opens it, b, k: key of its checkbox, sw: 1 for a switch}. Without k the game keeps no lasting flag
  ev  events        {t: what was done, n: what that changes, k, at: [x, y]}
  ob  obstacles     {t: 'boulder', 'rock', 'switch' or 'barrier', at or b, n: number of a pair, from: the floor it falls from}
  sv  services      {t: who, n: what, c: [tiles], h: 1 for a healer, w: until when, d: weekdays, h0: hours, x: a condition}
  pr  prerequisites [[what is wrong here, item]] or ['', item, rest of the sentence]          sw  who calls about the swarm
  pi  pictures      [[x, y, 'ball', 'fossil' or 'amber', key]] of gifts and Pokemon that lie on the map. A visible item (vi) is always a ball and not listed
  mi  the missable marks of an event, and of the items lost with it, are added to those of the build
On the file: alt {key: [[keys], ...]}, any group complete ticks it too; spr: the pictures, in Gen 2 with their colors by day and at night, c for boulders and rocks, b for balls; nm: the names in sentences (tips.py), with those of these lists. Run tips.py last.
For save_build.py (not in the map files): PROOF, flags that prove another key; CLEARED, keys proved by a flag that is off."""
import base64
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SITE = HERE / 'site'
FILES = {'rb': (1, 'gen1/data/rb.json', 'pokered', ('red', 'blue')), 'y': (1, 'gen1/data/y.json', 'pokeyellow', ('yellow',)),
         'gs': (2, 'gen2/data/gs.json', 'pokegold', ('gold', 'silver')), 'c': (2, 'gen2/data/c.json', 'pokecrystal', ('crystal',))}
FIELDS = ('lk', 'ev', 'ob', 'sv', 'pr', 'sw', 'pi')
# what the game draws for things that are no visible item (vi, always a Poke Ball): map -> [(picture, tile)]. The key is that of the gift or Pokemon there
POWER = [('ball', q) for q in ((9, 20), (32, 18), (21, 25), (25, 18), (23, 34), (26, 28), (21, 14), (37, 32))]
PICS1 = {'Mt Moon B2F': [('fossil', (12, 6)), ('fossil', (13, 6))], 'Museum 1F': [('amber', (16, 2))], 'Power Plant': POWER, 'Celadon Mansion Roof House': [('ball', (4, 3))], 'Fighting Dojo': [('ball', (4, 1)), ('ball', (5, 1))]}
PICS = {'rb': {**PICS1, "Oak's Lab": [('ball', (x, 3)) for x in (6, 7, 8)]}, 'y': PICS1}
PICS['gs'] = PICS['c'] = {'ELMS_LAB': [('ball', (x, 3)) for x in (6, 7, 8)], 'DRAGONS_DEN_B1F': [('ball', (35, 16))]}
LEADERS1 = [('Pewter Gym', 'BROCK'), ('Cerulean Gym', 'MISTY'), ('Vermilion Gym', 'LT.SURGE'), ('Celadon Gym', 'ERIKA'), ('Fuchsia Gym', 'KOGA'), ('Saffron Gym', 'SABRINA'), ('Cinnabar Gym', 'BLAINE'), ('Viridian Gym', 'GIOVANNI')]
BADGES1 = ['Boulder', 'Cascade', 'Thunder', 'Rainbow', 'Soul', 'Marsh', 'Volcano', 'Earth']
JOHTO = ['FALKNER', 'BUGSY', 'WHITNEY', 'MORTY', 'JASMINE', 'CHUCK', 'PRYCE', 'CLAIR']


def tables(key):
    """names -> keys"""
    sys.path[:0] = [p for p in (str(HERE), str(ROOT / 'old-renderer')) if p not in sys.path]
    gen, _, src, _ = FILES[key]
    if gen == 1:
        import gen1_track
        class G: pass
        g = G(); g.src = ROOT / src
        ev, tg = gen1_track.consts(g, 'event_constants.asm'), gen1_track.consts(g, 'toggle_constants.asm')
        return (lambda n: f'e{ev["EVENT_" + n]}'), (lambda n: f'o{tg["TOGGLE_" + n]}')
    from save_build import consts
    ev = consts(ROOT / 'gsc' / src / 'constants/event_flags.asm')
    return (lambda n: f'e{ev["EVENT_" + n]}'), None


class Sheet:
    def __init__(s, key, d):
        s.key, s.d, s.e, (s.gen, _, s.src, _) = key, d, None, FILES[key]
        s.e, s.o = tables(key); s.out, s.alt, s.proof, s.cleared, s.flags, s.miss = {}, {}, {}, {}, [], {}
        s.by = {(m['c'] if s.gen == 2 else m['n']): i for i, m in d['maps'].items()}

    def add(s, at, field, row): assert at in s.by, at; s.out.setdefault(s.by[at], {}).setdefault(field, []).append(row)
    def raw(s, at): return s.d['maps'][s.by[at]]

    def held(s, name, at):
        """the key of an item that has a checkbox already"""
        m = s.raw(at); l = [k for a, b, i in (('vi', 'vk', 2), ('hi', 'hk', 2), ('xt', 'xk', 3)) for q, k in zip(m.get(a) or [], m.get(b) or []) if q[i] == name]
        assert len(l) == 1, (at, name, l); return l[0]

    def beaten(s, at, x, y):
        l = [t['k'] for t in s.raw(at)['tr'] if (t['x'], t['y']) == (x, y)]; assert len(l) == 1, (at, x, y, l); return l[0]

    def leader(s, at, name): return next(t['k'] for t in s.raw(at)['tr'] if name in (t['c'].upper(), (t.get('n') or '').upper()))

    def lock(s, at, b, t, k=None, flag=None, alt=None, switch=False):
        """flag: the name of the game's own flag for the open lock. With a key of its own item it proves that one; without one it is the key"""
        if flag:
            f = s.e(flag) if isinstance(flag, str) else flag[0]; s.flags.append((at, t, f, 'lock'))
            if k is None: k = f
            elif f != k: l = s.proof.setdefault(k, []); l.append(f) if f not in l else None
        if alt: s.alt[k] = alt
        s.add(at, 'lk', {'t': t, 'b': [*b, 1, 1] if len(b) == 2 else list(b), **({'k': k} if k else {}), **({'sw': 1} if switch else {})})

    def lost(s, at, name, line):
        """the same mark on an item that goes with such an event"""
        s.miss[s.held(name, at)] = (s.by[at], line)

    def event(s, at, xy, t, n, flag=None, k=None, off=None, alt=None, miss=None):
        """off: the flag is on from the start of the game and cleared by the event. miss: the line of its missable mark, only for one that can be lost for good"""
        if off: k = f'x:{at}:event:{k}'; s.cleared[k] = s.e(off); s.flags.append((at, t, s.e(off), 'cleared'))
        elif flag: k = s.e(flag); s.flags.append((at, t, k, 'event'))
        if alt: s.alt[k] = alt
        if miss: s.miss[k] = (s.by[at], miss)
        s.add(at, 'ev', {'t': t, 'n': n, 'k': k, 'at': list(xy)})

    def things(s, kind, at, l, **more):
        for xy in l: s.add(at, 'ob', {'t': kind, 'at': list(xy), **more})
    def pair(s, at, n, switch, barrier): q = {'n': n} if n else {}; s.add(at, 'ob', {'t': 'switch', 'at': list(switch), **q}); s.add(at, 'ob', {'t': 'barrier', 'b': [*barrier, 2, 2], **q})
    def serve(s, at, t, n, *c, **more): s.add(at, 'sv', {'t': t, 'n': n, 'c': [list(q) for q in c], **more})


# ---------------------------------------------------------------- Red, Blue, Yellow
SILPH = {2: [(4, 4), (4, 10)], 3: [(8, 8), (16, 8)], 4: [(4, 12), (12, 8)], 5: [(6, 4), (6, 12), (14, 10)], 6: [(4, 12)], 7: [(10, 6), (20, 4), (20, 12)],
         8: [(6, 8)], 9: [(2, 8), (18, 4), (18, 10), (10, 12)], 10: [(10, 8)], 11: [(6, 12)]}
MANSION = {'1F': ([(16, 6), (20, 16), (26, 26)], [(24, 12)], [(2, 5)]), '2F': ([(18, 8), (6, 22)], [(8, 4)], [(2, 11)]),
           '3F': ([(14, 10)], [(14, 4)], [(10, 5)]), 'B1F': ([(8, 6), (16, 16)], [(26, 16), (12, 22)], [(20, 3), (18, 25)])}      # closed while the switches are off, while they are on; the switches
GATES = [(18, 6), (12, 6), (12, 12), (6, 16), (4, 12), (4, 6)]                                      # Cinnabar Gym 1 to 6
ROUTE23 = [(136, 6, 4, 1), (119, 1, 18, 2), (105, 10, 6, 3), (96, 8, 6, 4), (85, 4, 10, 5), (56, 6, 8, 6), (35, 0, 8, 7)]      # y, first tile, width, badge


def gen1(s):
    e, ye = s.e, s.key in ('y', 'yj'); door = lambda q: (*q, 2, 2)
    card, ticket, bike, secret, lift = s.held('CARD_KEY', 'Silph Co 5F'), s.held('S.S. Ticket', "Bill's House"), s.held('Bicycle', 'Bike Shop'), s.held('SECRET_KEY', 'Pokémon Mansion B1F'), s.held('LIFT_KEY', 'Rocket Hideout B4F')
    lead = [s.leader(*q) for q in LEADERS1]
    # ---- locks
    for n, l in SILPH.items():
        for i, q in enumerate(l): s.lock(f'Silph Co {n}F', door(q), 'Card Key', card, f'SILPH_CO_{n}_UNLOCKED_DOOR{i + 1 if len(l) > 1 else ""}')
    for f, (off, on, sw) in MANSION.items():
        for q in off: s.lock(f'Pokémon Mansion {f}', door(q), 'Switch on')
        for q in on: s.lock(f'Pokémon Mansion {f}', door(q), 'Switch off')
        for q in sw: s.lock(f'Pokémon Mansion {f}', q, 'Switch', switch=True)
    first = int(e('BEAT_CINNABAR_GYM_TRAINER_0')[1:])
    for i, q in enumerate(GATES, 1): s.lock('Cinnabar Gym', door(q), f'Quiz {i} or its trainer', flag=f'CINNABAR_GYM_GATE{i}_UNLOCKED', alt=[[f'e{first + i}']])
    s.lock('Rocket Hideout B1F', door((24, 16)), 'Beat Rocket #5', s.beaten('Rocket Hideout B1F', 28, 18))
    five = s.raw('Rocket Hideout B1F')['tr'][4]; assert (five['x'], five['y']) == (28, 18)
    if not ye:                                                  # Yellow has no such door: Jessie and James wait there
        two = s.raw('Rocket Hideout B4F')['tr'][1:3]; assert [(t['x'], t['y']) for t in two] == [(23, 12), (26, 12)]
        s.lock('Rocket Hideout B4F', door((24, 10)), 'Beat Rockets #2 and #3', flag='ROCKET_HIDEOUT_4_DOOR_UNLOCKED', alt=[[t['k'] for t in two]])
    s.lock('Vermilion Gym', door((4, 4)), 'Two switches in the trash cans', flag='2ND_LOCK_OPENED')
    s.lock('Game Corner', door((16, 4)), 'Switch behind the poster', flag='FOUND_ROCKET_HIDEOUT')
    s.lock('Rocket Hideout Elevator', (1, 1), 'Lift Key', lift)
    for y, x, w, b in ROUTE23: s.lock('Route 23', (x, y, w, 1), BADGES1[b] + ' Badge', flag=f'PASSED_{BADGES1[b].upper()}BADGE_CHECK', alt=[[lead[b]]])
    s.lock('Route 22 Gate', (4, 2, 2, 1), 'Boulder Badge', lead[0])
    s.lock('Viridian City', (32, 8), 'Badges 1-7 obtained', flag='VIRIDIAN_GYM_OPEN', alt=[lead[:7]])
    s.lock('Viridian City', (19, 9), 'Pokédex', flag='GOT_POKEDEX')
    s.lock('Pewter City', (35, 17, 3, 3), 'Beat Brock', lead[0])
    for m, b in (('Route 5 Gate', (3, 3, 2, 1)), ('Route 6 Gate', (3, 2, 2, 1)), ('Route 7 Gate', (3, 3, 1, 2)), ('Route 8 Gate', (2, 3, 1, 2))): s.lock(m, b, 'Fresh Water, Soda Pop or Lemonade', flag=('s6',))
    for m, y in (('Route 16 Gate 1F', 7), ('Route 18 Gate 1F', 3)): s.lock(m, (4, y, 1, 4), 'Bicycle', bike)
    s.lock('Cinnabar Island', (18, 4), 'Secret Key', secret)
    s.lock('Vermilion City', (18, 30), 'S.S. Ticket', ticket)
    s.lock('Cerulean City', (27, 12), 'S.S. Ticket', ticket)
    champ = next(t['k'] for t in s.raw("Champion's Room")['tr']); s.lock('Cerulean City', (4, 12), 'Hall of Fame', flag=(s.o('CERULEAN_CAVE_GUY'),), alt=[[champ]])
    s.lock('Saffron City', (18, 22), 'Rescue Mr. Fuji', flag='RESCUED_MR_FUJI')
    # ---- events
    s.event("Oak's Lab", (5, 2), "Oak's Parcel delivered", 'Viridian Mart opens for business', 'OAK_GOT_PARCEL')
    s.event('Mt Moon B2F', (12, 8), 'Super Nerd beaten', 'One of the two fossils can be taken', 'BEAT_MT_MOON_EXIT_SUPER_NERD')
    s.event("Bill's House", (6, 5), 'Bill turned back into a human', 'Bill gives the S.S. Ticket', 'USED_CELL_SEPARATOR_ON_BILL')
    s.event('Vermilion Dock', (14, 2), 'S.S. Anne has left', 'Trainers and items on board are gone', 'SS_ANNE_LEFT')
    n = [(t['x'], t['y']) for t in s.raw('Rocket Hideout B4F')['tr']].index((11, 2)) + 1
    s.event('Rocket Hideout B4F', (11, 2), f'Rocket #{n} beaten' if ye else f'Rocket #{n} talked to after the battle', 'Lift Key lies on the floor', 'ROCKET_DROPPED_LIFT_KEY')
    s.event('Rocket Hideout B4F', (25, 3), 'Giovanni beaten', 'Silph Scope lies on the floor', 'BEAT_ROCKET_HIDEOUT_GIOVANNI')
    s.event('Fighting Dojo', (5, 3), 'Karate Master beaten', 'Hitmonlee or Hitmonchan can be taken', 'BEAT_KARATE_MASTER')
    s.event('Silph Co 11F', (6, 9), 'Giovanni beaten', 'President gives the Master Ball, Team Rocket leaves Silph Co and Saffron City', 'BEAT_SILPH_CO_GIOVANNI')
    if ye: s.event('Vermilion Gym', (5, 1), 'Lt. Surge beaten', 'Officer Jenny gives Squirtle in Vermilion City', 'BEAT_LT_SURGE')
    # ---- obstacles
    b = lambda at, l, **q: s.things('boulder', at, l, **q)
    b('Victory Road 1F', [(5, 15), (14, 2), (2, 10)]); b('Victory Road 2F', [(4, 14), (5, 5)]); b('Victory Road 2F', [(23, 16)], **{'from': '3F'}); b('Victory Road 3F', [(22, 3), (13, 12), (24, 10), (22, 15)])
    b("Warden's House", [(8, 4)]); b('Seafoam Islands 1F', [(18, 10), (26, 7)]); b('Seafoam Islands B1F', [(17, 6), (22, 6)], **{'from': '1F'}); b('Seafoam Islands B2F', [(18, 6), (23, 6)], **{'from': 'B1F'})
    b('Seafoam Islands B3F', [(5, 14), (3, 15), (8, 14), (9, 14)]); b('Seafoam Islands B3F', [(18, 6), (19, 6)], **{'from': 'B2F'}); b('Seafoam Islands B4F', [(4, 15), (5, 15)], **{'from': 'B3F'})
    s.pair('Victory Road 1F', None, (17, 13), (8, 12)); s.pair('Victory Road 2F', 1, (1, 16), (6, 8)); s.pair('Victory Road 2F', 2, (9, 16), (22, 14)); s.pair('Victory Road 3F', None, (3, 5), (6, 10))
    # ---- services, prerequisites
    s.serve("Oak's Lab", 'Prof. Oak', 'Rates the Pokédex', (5, 2))
    s.serve('Celadon Mansion 3F', 'Game Designer', 'Diploma for 150 owned Pokémon, Mew not needed', (2, 3))
    s.serve('Daycare', 'Day Care Man', 'Raises one Pokémon', (2, 3)); s.serve("Name Rater's House", 'Name Rater', 'Changes nicknames', (5, 3))
    for q in ('1F', 'B1F'): s.add(f'Rock Tunnel {q}', 'pr', ['Dark', 'Flash'])
    for q in range(3, 8): s.add(f'Pokémon Tower {q}F', 'pr', ['Ghosts', 'Silph Scope'])
    s.add('Game Corner', 'pr', ['', 'Coin Case', ' needed to obtain any Coins or play any games.'])
    healers(s, {"Red's House 1F": ('Mom', {}), 'Pokémon Tower 5F': ('Purified zone', {}), 'Silph Co 9F': ('Silph Co nurse', {'w': 'until Giovanni is beaten'})})


# ---------------------------------------------------------------- Gold, Silver, Crystal
UNDER = [[(16, 6, 2, 2)], [(10, 6, 2, 2)], [(2, 6, 2, 2)], [(2, 10, 2, 2)], [(10, 10, 2, 2)], [(16, 10, 2, 2)], [(12, 6, 2, 4)], [(6, 6, 2, 4)], [(12, 10, 2, 4)], [(6, 10, 2, 4)], [(18, 10, 2, 4)]]
BOULDERS = {'BLACKTHORN_GYM_2F': [(8, 2), (2, 3), (6, 16), (3, 3), (6, 1), (8, 14)], 'CIANWOOD_GYM': [(5, 1), (3, 7), (4, 7), (5, 7)], 'ICE_PATH_B1F': [(11, 7), (7, 8), (8, 9), (17, 7)],
            'MOUNT_MORTAR_1F_INSIDE': [(21, 43)], 'MOUNT_MORTAR_B1F': [(9, 10)], 'SLOWPOKE_WELL_B1F': [(3, 2)], 'UNION_CAVE_B1F': [(7, 10)], 'WHIRL_ISLAND_B1F': [(23, 26)]}
ROCKS = {'DARK_CAVE_VIOLET_ENTRANCE': [(16, 14), (27, 6), (7, 14), (36, 31)], 'ICE_PATH_B3F': [(6, 6)], 'MOUNT_MOON_SQUARE': [(7, 7)]}
ROCKS_IN = {'gs': {'BURNED_TOWER_1F': [(4, 3), (16, 13)], 'CIANWOOD_CITY': [(8, 16), (11, 15), (6, 24), (5, 29), (10, 27), (7, 17)], 'ROUTE_40': [(12, 8), (11, 7), (13, 6)]},
            'c': {'BURNED_TOWER_1F': [(15, 4)], 'CIANWOOD_CITY': [(8, 16), (9, 17), (4, 25), (5, 29), (10, 27), (4, 19)], 'ROUTE_40': [(7, 11), (6, 9), (7, 8)]}}
UNOWN = [('KABUTO', 'Kabuto', 'A - K', 'Escape Rope', None), ('OMANYTE', 'Omanyte', 'L - R', 'Water Stone', None), ('AERODACTYL', 'Aerodactyl', 'S - W', 'Flash', None), ('HO_OH', 'Ho-Oh', 'X - Z', 'Ho-Oh first in the party', None)]
CALLERS = {'DARK_CAVE_VIOLET_ENTRANCE': 'Anthony', 'ROUTE_35': 'Arnie', 'ROUTE_32': 'Ralph'}
CALLERS_GS = {'ROUTE_38': 'Chad', 'ROUTE_44': 'Wilton', 'MOUNT_MORTAR_1F_OUTSIDE': 'Parry'}

MAIL = "Gone once Kenya's mail is lost"


def gen2(s):
    e, cr = s.e, s.key in ('c', 'cj'); door = lambda x, y: (x, y, 2, 2)
    gyms = dict(FALKNER='VIOLET', BUGSY='AZALEA', WHITNEY='GOLDENROD', MORTY='ECRUTEAK', JASMINE='OLIVINE', CHUCK='CIANWOOD', PRYCE='MAHOGANY', CLAIR='BLACKTHORN')
    lead = {n: s.leader(g + ('_GYM_1F' if n == 'CLAIR' else '_GYM'), n) for n, g in gyms.items()}
    ticket, bike, clair = s.held('S.S.Ticket', 'ELMS_LAB'), s.held('Bicycle', 'GOLDENROD_BIKE_SHOP'), lead['CLAIR']
    # ---- locks
    room = 'GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES'
    for i, l in enumerate(UNDER, 1): s.lock(room, l[0], 'Switches')
    for i, q in enumerate([(16, 1), (10, 1), (2, 1)], 1): s.lock(room, q, f'Switch {i}', switch=True)
    s.lock(room, (20, 11), 'Emergency switch', switch=True)
    s.lock('GOLDENROD_UNDERGROUND', door(18, 6), 'Basement Key', s.held('Basement Key', 'RADIO_TOWER_5F'), 'USED_BASEMENT_KEY')
    s.lock('RADIO_TOWER_3F', (14, 2, 2, 4), 'Card Key', s.held('Card Key', 'GOLDENROD_UNDERGROUND_WAREHOUSE'), 'USED_THE_CARD_KEY_IN_THE_RADIO_TOWER')
    s.lock('TEAM_ROCKET_BASE_B2F', door(14, 12), 'Password from Murkrow', flag='OPENED_DOOR_TO_ROCKET_HIDEOUT_TRANSMITTER')
    s.lock('TEAM_ROCKET_BASE_B3F', door(10, 8), 'Two passwords from Rockets', flag='OPENED_DOOR_TO_GIOVANNIS_OFFICE')
    egg = e('GOT_TOGEPI_EGG_FROM_ELMS_AIDE'); s.lock('ROUTE_32', (18, 8), "Zephyr Badge and the egg from Elm's aide", egg)
    s.lock('ECRUTEAK_TIN_TOWER_ENTRANCE', (4, 7, 2, 1), 'Fog Badge', lead['MORTY'])
    s.lock('VICTORY_ROAD_GATE', (10, 11), 'All eight Johto badges', 'x:VICTORY_ROAD_GATE:lock:BADGES', alt=[[lead[n] for n in JOHTO]])
    s.lock('VICTORY_ROAD_GATE', (7, 5), 'All 16 badges, then Oak in Pallet Town', flag='OPENED_MT_SILVER')
    s.lock('VICTORY_ROAD_GATE', (12, 5), 'Snorlax in Vermilion City', flag='FOUGHT_SNORLAX')
    for m in ('ROUTE_16_GATE', 'ROUTE_17_ROUTE_18_GATE'): s.lock(m, (5, 4, 1, 2), 'Bicycle', bike)
    s.lock('OLIVINE_PORT', (7, 15), 'S.S.Ticket', ticket); s.lock('VERMILION_PORT', (7, 11), 'S.S.Ticket', ticket)
    s.lock('BLACKTHORN_CITY', (20, 2), 'Beat Clair', clair, 'BLACKTHORN_CITY_GRAMPS_BLOCKS_DRAGONS_DEN')
    s.lock('ROUTE_19', (4, 6, 10, 6), 'Go to Route 20 first', flag='CINNABAR_ROCKS_CLEARED')
    s.lock('MAHOGANY_TOWN', (19, 8, 1, 2), 'Seven Johto badges', flag='MAHOGANY_TOWN_POKEFAN_M_BLOCKS_EAST')
    if cr:
        s.lock('WISE_TRIOS_ROOM', (7, 4), 'Clear Bell', s.held('Clear Bell', 'RADIO_TOWER_5F'), 'KOJI_ALLOWS_YOU_PASSAGE_TO_TIN_TOWER')
        for c, n, letters, how, _ in UNOWN: s.lock(f'RUINS_OF_ALPH_{c}_CHAMBER', door(4, 0), how, flag=f'WALL_OPENED_IN_{c}_CHAMBER')
    # ---- events
    for c, n, letters, how, _ in UNOWN: s.event(f'RUINS_OF_ALPH_{c}_CHAMBER', (3, 2), f'{n} puzzle complete', f'Allows encounters with Unown {letters}', f'SOLVED_{c}_PUZZLE')
    s.event('ELMS_LAB', (5, 2), 'Mystery Egg given to Elm', 'Cherrygrove Mart sells Poké Balls', 'GAVE_MYSTERY_EGG_TO_ELM')
    s.event('VIOLET_GYM', (5, 1), 'Falkner beaten', "Elm's aide gives the Togepi Egg in Violet City", 'BEAT_FALKNER')
    s.event('SLOWPOKE_WELL_B1F', (5, 2), 'Team Rocket driven out of the well', 'Kurt makes Poké Balls from apricorns', 'CLEARED_SLOWPOKE_WELL')
    s.event('ILEX_FOREST', (5, 28), "Farfetch'd brought back", 'Charcoal maker gives HM01 Cut', 'HERDED_FARFETCHD')
    s.event('GOLDENROD_GYM', (8, 3), 'Whitney beaten', 'Flower Shop gives the Squirtbottle', 'BEAT_WHITNEY')
    s.event('ROUTE_36', (35, 9), 'Sudowoodo beaten or caught', 'TM08 Rock Smash from a man on this route', 'FOUGHT_SUDOWOODO')
    s.event('ROUTE_31', next((q[1], q[2]) for q in s.raw('ROUTE_31')['xt'] if 'Nightmare' in q[3] or 'TM50' in q[3]), 'Mail delivered with Kenya', 'HP Up from the guard in the gate south of Route 35', 'GAVE_KENYA', miss=MAIL)      # the man reads the text itself, and it cannot be typed again: its line break comes after 15 letters, a typed one after 16. TM50 and the HP Up go with it
    s.lost('ROUTE_31', 'TM50 Nightmare', MAIL); s.lost('ROUTE_35_GOLDENROD_GATE', 'HP Up', MAIL)
    s.event('BURNED_TOWER_B1F', (10, 4) if cr else (8, 4), 'Beasts released', 'Raikou and Entei roam Johto' if cr else 'Raikou, Entei and Suicune roam Johto', 'RELEASED_THE_BEASTS')
    s.event('DANCE_THEATER', (6, 2), 'All five Kimono Girls beaten', 'HM03 Surf from the gentleman', k='x:DANCE_THEATER:event:KIMONO_GIRLS', alt=[[e(f'BEAT_KIMONO_GIRL_{n}') for n in ('NAOKO', 'SAYO', 'ZUKI', 'KUNI', 'MIKI')]])
    s.event('ECRUTEAK_POKECENTER_1F', (7, 6), 'Bill met', 'Bill gives Eevee in Goldenrod City', k='BILL', off='MET_BILL')
    s.event('ROUTE_39_BARN', (3, 3), 'Miltank fed until healthy', 'MooMoo Milk for sale in the farmhouse', 'HEALED_MOOMOO')
    s.event('OLIVINE_LIGHTHOUSE_6F', (8, 8), 'Jasmine asked for medicine', 'Secretpotion from the pharmacy in Cianwood City', 'JASMINE_EXPLAINED_AMPHYS_SICKNESS')
    s.event('OLIVINE_LIGHTHOUSE_6F', (9, 8), 'Ampharos cured', 'Jasmine is back in Olivine Gym', 'JASMINE_RETURNED_TO_GYM')
    s.event('CIANWOOD_GYM', (4, 1), 'Chuck beaten', 'HM02 Fly from his wife outside', 'BEAT_CHUCK')
    s.event('TEAM_ROCKET_BASE_B2F', (17, 6), 'Radio transmitter stopped', 'Trainers at the Lake of Rage, Mahogany Gym opens', 'CLEARED_ROCKET_HIDEOUT')
    s.event('RADIO_TOWER_5F', (13, 5), 'Team Rocket driven out of the tower', 'Mahogany Mart and Blackthorn Gym open, gifts on 3F and 4F', 'CLEARED_RADIO_TOWER')
    s.event('HALL_OF_FAME', (4, 12), 'Elite Four beaten', 'S.S.Ticket from Elm' + (', move tutor in Goldenrod City' if cr else ''), 'BEAT_ELITE_FOUR')
    s.event('VERMILION_PORT', (7, 17), 'First trip on the S.S. Aqua', 'Other trainers on board from now on', 'FAST_SHIP_FIRST_TIME')
    s.event('POWER_PLANT', (14, 10), 'Manager talked to', 'Machine Part hidden in Cerulean Gym', 'MET_MANAGER_AT_POWER_PLANT')
    s.event('POWER_PLANT', (14, 10), 'Machine Part returned', 'Magnet Train runs, Lavender Radio Tower gives the EXPN Card', 'RETURNED_MACHINE_PART')
    s.event('CERULEAN_GYM', (4, 10), 'Rocket met', 'Rocket to battle on Route 24', 'MET_ROCKET_GRUNT_AT_CERULEAN_GYM')
    s.event('ROUTE_25', (46, 9), 'Misty met', 'Misty and her trainers are in Cerulean Gym', k='MISTY', off='TRAINERS_IN_CERULEAN_GYM')
    s.event('COPYCATS_HOUSE_2F', (4, 3), 'Copycat asked for her doll', 'Lost Item from the Fan Club in Vermilion City', 'MET_COPYCAT_FOUND_OUT_ABOUT_LOST_ITEM')
    s.event('MOUNT_MOON', (7, 3), 'Rival beaten', "Rival in Dragon's Den and at Indigo Plateau", 'BEAT_RIVAL_IN_MT_MOON')
    s.event('CINNABAR_ISLAND', (9, 6), 'Blue talked to', 'Blue is in Viridian Gym', k='BLUE', off='VIRIDIAN_GYM_BLUE')
    # ---- obstacles
    for l, kind in ((BOULDERS, 'boulder'), ({'BURNED_TOWER_B1F': [(17, 8) if cr else (17, 4)]}, 'boulder'), (ROCKS, 'rock'), (ROCKS_IN[s.key], 'rock')):
        for at, q in l.items(): s.things(kind, at, q)
    s.things('boulder', 'ICE_PATH_B2F_MAHOGANY_SIDE', [(11, 3), (4, 7), (3, 12), (12, 13)], **{'from': 'B1F'})
    # ---- services, prerequisites, swarms
    s.serve('DAY_CARE', 'Day Care Man', 'Raises one Pokémon', (2, 3)); s.serve('DAY_CARE', 'Day Care Lady', 'Raises one Pokémon', (5, 3))
    for at, q in (('GOLDENROD_NAME_RATER', (2, 4)), ('LAVENDER_NAME_RATER', (2, 3))): s.serve(at, 'Name Rater', 'Changes nicknames', q)
    s.serve('MOVE_DELETERS_HOUSE', 'Move Deleter', 'Makes a Pokémon forget a move, HMs too', (2, 3)); s.serve('GOLDENROD_HAPPINESS_RATER', 'Happiness Rater', 'First Pokémon in the party', (2, 4))
    s.serve('BLUES_HOUSE', 'Daisy', 'Grooming, raises happiness', (2, 3), h0='15:00 to 15:59'); s.serve('CIANWOOD_PHOTO_STUDIO', 'Photo Studio', 'Prints a Pokémon with the Game Boy Printer', (2, 3))
    s.serve('KURTS_HOUSE', 'Kurt', 'Makes Poké Balls from Apricorns, ready the next day', (3, 2), x='After Team Rocket is driven out of Slowpoke Well')
    s.serve('PLAYERS_HOUSE_1F', 'Mom', 'Saves money and buys items with it', (7, 4 if cr else 3), x='After the Mystery Egg is given to Prof. Elm')
    s.serve('OAKS_LAB', 'Prof. Oak', 'Rates the Pokédex', (4, 2), x='After all 16 badges')
    s.serve('CELADON_MANSION_3F', 'Game Designer', 'Diploma for 249 owned Pokémon, Mew and Celebi not needed', (3, 6))
    s.serve('TRAINER_HOUSE_B1F', 'Trainer House', 'One battle a day against Cal', (7, 1))
    s.serve('RADIO_TOWER_1F', 'Lucky Number Show', 'New number every Friday, prizes if it matches the ID number of a Pokémon', (8, 6))
    s.serve('ROUTE_35_NATIONAL_PARK_GATE', 'Bug-Catching Contest', 'One Pokémon, 20 Park Balls, 20 minutes, once a day', (2, 1), d=[2, 4, 6])
    s.serve('ROUTE_36_NATIONAL_PARK_GATE', 'Bug-Catching Contest', 'One Pokémon, 20 Park Balls, 20 minutes, once a day', (0, 3), d=[2, 4, 6])
    s.serve('LAKE_OF_RAGE_MAGIKARP_HOUSE', 'Fishing Guru', 'Measures Magikarp, prize for a new record', (2, 3), x='After Team Rocket is driven out of Mahogany Town')
    s.serve('GOLDENROD_UNDERGROUND', 'Older haircut brother', '¥500', (7, 14), d=[2, 4, 6]); s.serve('GOLDENROD_UNDERGROUND', 'Younger haircut brother', '¥300', (7, 15), d=[0, 3, 5])
    if cr:
        if s.key == 'c': s.serve('BATTLE_TOWER_1F', 'Battle Tower', '7 battles in a row with 3 Pokémon, prize is 5 of HP Up, Protein, Iron, Carbos or Calcium', (7, 6))      # in Japan its door opens with the Mobile Adapter only
        s.serve('RADIO_TOWER_2F', "Buena's Password", '1 point a night for the right password, Blue Card needed', (14, 5), h0='18:00 to 23:59')
        s.serve('POKE_SEERS_HOUSE', 'Poké Seer', 'Tells where and when a Pokémon was caught', (2, 3))
        s.serve('GOLDENROD_CITY', 'Move tutor', 'Flamethrower, Thunderbolt or Ice Beam, 4000 coins', (12, 22), d=[3, 6], x='After the Hall of Fame, with the Coin Case')
    for m in s.d['maps'].values():
        if m.get('dark'): s.add(m['c'], 'pr', ['Dark', 'Flash'])
        if m['c'] in ('GOLDENROD_GAME_CORNER', 'CELADON_GAME_CORNER'): s.add(m['c'], 'pr', ['', 'Coin Case', ' needed to obtain any Coins or play any games.'])
    for at, who in {**CALLERS, **({} if cr else CALLERS_GS)}.items(): s.out.setdefault(s.by[at], {})['sw'] = who
    assert {i for i, m in s.d['maps'].items() if any(k in q for q in m['e'].values() for k in ('sg', 'ss', 'sr'))} == {i for i, q in s.out.items() if 'sw' in q}
    healers(s, {'ROUTE_26_HEAL_HOUSE': ('Teacher', {}), 'ELMS_LAB': ('Healing machine', {}), 'FAST_SHIP_CABINS_SW_SSW_NW': ('Bed', {})})


def healers(s, names):
    """The healers of the map files (hl) lead the list of their map"""
    for i, m in s.d['maps'].items():
        if not m.get('hl'): continue
        t, more = names.pop(m['c'] if s.gen == 2 else m['n'], ('Nurse', {})); assert more.get('w') == m.get('hw'), m['n']
        s.out.setdefault(i, {}).setdefault('sv', []).insert(0, {'t': t, 'n': 'Heals', 'c': m['hl'], 'h': 1, **more})
    assert not names, names


# ---------------------------------------------------------------- pictures: 16 x 16 pixels, two bits each, 0 is clear
def picture(rom, o):
    px = []
    for y in range(16):
        for t in (y // 8 * 2, y // 8 * 2 + 1): a, b = rom[o + t * 16 + y % 8 * 2], rom[o + t * 16 + y % 8 * 2 + 1]; px += [a >> 7 - x & 1 | (b >> 7 - x & 1) << 1 for x in range(8)]
    assert set(px) > {0, 3}; return base64.b64encode(bytes(px[i] << 6 | px[i + 1] << 4 | px[i + 2] << 2 | px[i + 3] for i in range(0, 256, 4))).decode()


def sprites(key):
    from gsc_rom import Rom
    import gzip
    rgb = lambda w: '#' + ''.join(f'{(w >> i & 31) * 255 // 31:02x}' for i in (0, 5, 10))
    if FILES[key][0] == 1:
        ver = {'yj': 'yellow'}.get(key) or (FILES[key][3][0] if key in ('rb', 'y') else 'red'); rom = (ROOT / f'pokemon_{ver}.gb').read_bytes()      # the pictures of the Japanese games are the same (jp.py)
        sym = gzip.open(HERE / f'sym/{ver}.sym.gz', 'rt').read(); at = lambda n: (lambda b, a: int(b, 16) * 0x4000 + int(a, 16) - 0x4000)(*re.search(rf'^(\w+):(\w+) {n}$', sym, re.M).groups())
        return {k: picture(rom, at(n)) for k, n in (('boulder', 'BoulderSprite'), ('ball', 'PokeBallSprite'), ('fossil', 'FossilSprite'), ('amber', 'OldAmberSprite'))}      # its colors are those of the map: 1 the lightest, 2 the next, 3 black (OBP0 is $d0)
    r = Rom(FILES[key][3][0]); pal = r.sym['MapObjectPals']; out = {k: picture(r.rom, r.sym[n]) for k, n in (('boulder', 'BoulderSpriteGFX'), ('rock', 'RockSpriteGFX'), ('ball', 'PokeBallSpriteGFX'))}
    PAL_OW_RED, PAL_OW_ROCK, DAY, SIZE = 0, 7, 1, 8                                                       # palette 7 of each time of day: morning, day, night, dark
    return {**out, **{f: [[rgb(r.w(pal + (t * 8 + p) * SIZE + i * 2)) for i in (1, 2, 3)] for t in (DAY, 2)] for f, p in (('c', PAL_OW_ROCK), ('b', PAL_OW_RED))}}


def make(key, d):
    s = Sheet(key, d); gen1(s) if s.gen == 1 else gen2(s)
    for at, l in PICS[key].items():
        m = s.raw(at); here = [(p['x'], p['y'], p['k']) for p in m.get('pm') or []] + [(i[1], i[2], k) for i, k in zip(m.get('xt') or [], m.get('xk') or [])]
        for kind, (x, y) in l: s.add(at, 'pi', [x, y, kind, s.held('Old Amber', at) if kind == 'amber' else next(k for a, b, k in here if (a, b) == (x, y))])      # the amber lies on the table, the scientist beside it hands it over
    locks, events = ({r['k'] for q in s.out.values() for r in q.get(f, []) if r.get('k')} for f in ('lk', 'ev')); assert not locks & events, locks & events
    assert not set(s.alt) & {k for g in s.alt.values() for l in g for k in l}                 # one step, never a chain
    return s


def put(key, d):
    """the lists and the pictures into one map file"""
    from tips import mentioned
    s = make(key, d)
    for i, m in d['maps'].items():
        old = {q['k'] for q in m.get('ev', [])} - {k for f in ('vk', 'hk', 'xk') for k in m.get(f) or []} - {t['k'] for f in ('tr', 'pm', 'td') for t in m.get(f) or []}; mine = {k: ['gone', t] for k, (at, t) in s.miss.items() if at == i}
        for f in FIELDS: m.pop(f, None)
        if mine or old & set(m.get('mi') or {}): m['mi'] = {**{k: q for k, q in (m.get('mi') or {}).items() if k not in old and k not in mine}, **mine}
        m.update({f: s.out[i][f] for f in FIELDS if f in s.out.get(i, {})})
        if m.get('wk'):                                     # who is a service now is not listed under the weekdays as well
            m['wk'] = [w for w in m['wk'] if not ('haircut brother' in w['t'] or w['t'].startswith('Move tutor: ') or w['t'] in ('Bug-Catching Contest', 'New Lucky Number'))]
            if not m['wk']: del m['wk'], m['wkr']
    d['alt'] = s.alt; d['spr'] = sprites(key); d['nm'] = mentioned(d, FILES[key][0]); return s


def write(check=False):
    from pack import pack
    bad = []
    for key, (gen, path, _, _) in FILES.items():
        p = SITE / path; was = p.read_text(); d = json.loads(was); put(key, d); now = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
        if now != was: bad.append(path); None if check else (p.write_text(now), pack(p))
    return bad


GAMES = {'rb': 'Red, Blue', 'y': 'Yellow', 'gs': 'Gold, Silver', 'c': 'Crystal'}
MISSED = ['All events of a game can be done in one save, together with everything that counts while Full Completion Mode is off, and none shuts out another. Some close other things (S.S. Anne leaves, Team Rocket leaves Silph Co): what is closed has the missable mark and has to be done before.',
          '"Can it be missed": can its flag become impossible to set for good. No game clears one of these flags after the event, or sets one again that counts when cleared. `tests/mechanics_check.py` looks for that, `node tests/complete.js` ticks everything and expects 100%.', '',
          "Kenya, Gold, Silver and Crystal: the man on Route 31 takes any Pokémon whose mail has the guard's text (`CheckPokeMail`). The guard gives it once. The text is lost when the mail is put into the Pack or deleted in the PC, or goes with a traded Pokémon. The player cannot write it again: its line break comes after 15 letters, that of a written mail after 16. TM50 Nightmare and the HP Up are lost with it, so the event stays, and all three have the mark."]
def notes():
    """notes/events.md: every event with the flag it is read from"""
    rows = {}
    for key, (gen, path, src, _) in FILES.items():
        d = json.loads((SITE / path).read_text()); s = make(key, d)
        if gen == 1:
            import gen1_track
            g = type('G', (), {'src': ROOT / src})(); names = gen1_track.consts(g, 'event_constants.asm')
        else:
            from save_build import consts
            names = consts(ROOT / 'gsc' / src / 'constants/event_flags.asm')
        names = {n: k for k, n in names.items()}; say = lambda k: f'`{names[int(k[1:])]}` ({int(k[1:])})'
        for i, q in s.out.items():
            for e in q.get('ev', []):
                k = e['k']; flag = f'{say(s.cleared[k])}, on from the start, cleared by it' if k in s.cleared else ' and '.join(map(say, s.alt[k][0])) if k in s.alt else say(k)
                rows.setdefault((gen, d['maps'][i]['n'], e['t'], e['n'], flag, 'yes: ' + s.miss[k][1][0].lower() + s.miss[k][1][1:] if k in s.miss else 'no'), []).append(GAMES[key])
    out = ['# Events', '', 'Something that makes something else appear, change or become available. Written by `python3 mechanics.py events` from the lists in `mechanics.py`; `tests/mechanics_check.py` looks up each flag in the ROMs. The save import reads the flag named here (number in brackets).', '', *MISSED, '']
    for gen, name in ((1, 'Red, Blue, Yellow'), (2, 'Gold, Silver, Crystal')):
        l = [(*k[1:], ', '.join(v)) for k, v in rows.items() if k[0] == gen]
        out += [f'## {name}', '', '| Map | Event | What it changes | Flag | Can it be missed | Games |', '| --- | --- | --- | --- | --- | --- |', *('| ' + ' | '.join(q) + ' |' for q in l), '']
    (HERE / 'notes/events.md').write_text('\n'.join(out))


if __name__ == '__main__':
    if sys.argv[1:] == ['events']: notes()
    elif sys.argv[1:] == ['list']:
        for key, (_, path, _, _) in FILES.items():
            d = json.loads((SITE / path).read_text()); s = make(key, d)
            for i, q in s.out.items(): [print(key, d['maps'][i]['n'], f, json.dumps(r, ensure_ascii=False)) for f in FIELDS for r in (q.get(f, []) if f != 'sw' else [q.get(f)]) if r]
    else:
        l = write(sys.argv[1:] == ['check']); print('\n'.join(l) or 'nothing to change'); sys.exit(sys.argv[1:] == ['check'] and bool(l))
