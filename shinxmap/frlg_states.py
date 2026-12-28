"""Maps of FireRed that have two states: a door shut or open, a barrier, a current. For frlg_build.py. The first state is that of a new game, the other the one after everything on that map has happened.

    python3 frlg_states.py POKEFIRERED      # every map with two states and what changes, then what is left out and why

A state is a layout of the ROM with the scripts put over it that the game runs when the map is loaded (MAP_SCRIPT_ON_LOAD, ON_TRANSITION). Which ones is listed here by hand;
every script that sets a block has to be named, in STATES or in MOMENTS, or the build stops. The proof, from the bytes of the scripts in the ROM: tests/gen3_states.py"""
import re, struct, sys
from collections import defaultdict
from pathlib import Path

SILPH = {2: 2, 3: 2, 4: 2, 5: 3, 6: 1, 7: 3, 8: 1, 9: 4, 10: 1, 11: 1}      # floor: doors
doors = lambda how, f, n: [f'EventScript_{how}{f}FDoor{i if n > 1 else ""}' for i in range(1, n + 1)]
LEAGUE = 'PokemonLeague_EventScript_'; own = lambda name, *l: [f'{name}_EventScript_{q}' for q in l]

# map: (what changes, scripts of the first state, scripts of the second, layout of the second or None: the same,
#       scripts that turn the first into the second (or back) while the player looks on)
STATES = {
    'VIRIDIAN_CITY_MART': ('The questionnaire on the counter is there once you have the Pokédex', own('ViridianCity_Mart', 'HideQuestionnaire'), [], None, []),
    'VERMILION_CITY_GYM': ("The beams before Lt. Surge go out when both switches are found", [], own('VermilionCity_Gym', 'SetBeamsOff'), None, own('VermilionCity_Gym', 'SetBeamsOn')),
    'CELADON_CITY_GAME_CORNER': ('The switch behind the poster opens the stairs to the Rocket Hideout', own('CeladonCity_GameCorner', 'HideRocketHideout'), [], None, own('CeladonCity_GameCorner', 'OpenRocketHideout')),
    'ROCKET_HIDEOUT_B1F': ('The barrier goes when the Grunt beside it is beaten', own('RocketHideout_B1F', 'SetBarrier'), [], None, own('RocketHideout_B1F', 'RemoveBarrier')),
    'ROCKET_HIDEOUT_B4F': ("The barrier before Giovanni goes when both Grunts are beaten", own('RocketHideout_B4F', 'SetBarrier'), [], None, own('RocketHideout_B4F', 'RemoveBarrier')),
    **{f'SILPH_CO_{f}F': (f'{("The door opens", "Both doors open", "All three doors open", "All four doors open")[n - 1]} with the Card Key', doors('Close', f, n), [], None, doors('Open', f, n)) for f, n in SILPH.items()},
    'SEAFOAM_ISLANDS_B3F': ('Two boulders stop the current', [], [], 'LAYOUT_SEAFOAM_ISLANDS_B3F_CURRENT_STOPPED', []),
    'SEAFOAM_ISLANDS_B4F': ('Two boulders stop the current', [], own('SeafoamIslands_B4F', 'SetCalmWaterNearStairs'), 'LAYOUT_SEAFOAM_ISLANDS_B4F_CURRENT_STOPPED', []),
    'POKEMON_MANSION_1F': ('The switch in the statue: three barriers open, one closes, the statue has red eyes', [], ['PokemonMansion_EventScript_PressSwitch_1F'], None, ['PokemonMansion_EventScript_ResetSwitch_1F']),
    'POKEMON_MANSION_2F': ('The switch in the statue: two barriers open, one closes, the statue has red eyes', [], ['PokemonMansion_EventScript_PressSwitch_2F'], None, ['PokemonMansion_EventScript_ResetSwitch_2F']),
    'POKEMON_MANSION_3F': ('The switch in the statue: one barrier opens, one closes, the statue has red eyes', [], ['PokemonMansion_EventScript_PressSwitch_3F'], None, ['PokemonMansion_EventScript_ResetSwitch_3F']),
    'POKEMON_MANSION_B1F': ('The switch in the statues: two barriers open, two close, both statues have red eyes', [], ['PokemonMansion_EventScript_PressSwitch_B1F'], None, ['PokemonMansion_EventScript_ResetSwitch_B1F']),
    'CINNABAR_ISLAND_GYM': ('All six quiz doors open', [], own('CinnabarIsland_Gym', *[f'OpenDoor{i}' for i in range(1, 7)]), None, []),
    'VICTORY_ROAD_1F': ('The boulder on the switch removes the rock barrier', own('VictoryRoad_1F', 'SetRockBarrier'), [], None, own('VictoryRoad_1F', 'FloorSwitch')),
    'VICTORY_ROAD_2F': ('Boulders on the two switches remove both rock barriers', own('VictoryRoad_2F', 'SetRockBarrier1', 'SetRockBarrier2'), [], None, own('VictoryRoad_2F', 'FloorSwitch1', 'FloorSwitch2')),
    'VICTORY_ROAD_3F': ('The boulder on the switch removes the rock barrier', own('VictoryRoad_3F', 'SetRockBarrier'), [], None, own('VictoryRoad_3F', 'FloorSwitch')),
    **{f'POKEMON_LEAGUE_{n}_ROOM': (f'The way in shuts behind you, the door onward opens when {w} is beaten', [], [LEAGUE + 'SetDoorOpen', LEAGUE + 'CloseEntry'], None, []) for n, w in (('LORELEIS', 'Lorelei'), ('BRUNOS', 'Bruno'), ('AGATHAS', 'Agatha'))},
    'POKEMON_LEAGUE_LANCES_ROOM': ('The way in shuts behind you, the door onward opens when Lance is beaten', [], [*own('PokemonLeague_LancesRoom', 'SetEntryClosed'), LEAGUE + 'SetDoorOpenLance'], None, [LEAGUE + 'OpenDoorLance']),
    'ONE_ISLAND_POKEMON_CENTER_1F': ('The Ruby and the Sapphire are in the Network Machine and it runs', [], own('OneIsland_PokemonCenter_1F', 'SetRubyMetatile', 'SetSapphireMetatile', 'SetNetworkMachineOn'), None, []),
    'MT_EMBER_EXTERIOR': ('The cave to the Ruby Path is dug open', [], own('MtEmber_Exterior', 'OpenCave'), None, []),
    'THREE_ISLAND_DUNSPARCE_TUNNEL': ('The tunnel is dug through to Three Isle Port (National Dex)', [], [], 'LAYOUT_THREE_ISLAND_DUNSPARCE_TUNNEL_DUG_OUT', []),
    'FIVE_ISLAND_MEADOW': ('Both passwords open the door of the Rocket Warehouse. The door looks the same, only the exit comes', [], own('FiveIsland_Meadow', 'SetWarehouseDoorUnlocked'), None, []),
    'FIVE_ISLAND_ROCKET_WAREHOUSE': ('Two arrow tiles near the entrance point up once the Admin is beaten, so that you get in again', [], own('FiveIsland_RocketWarehouse', 'SetArrowsForReEntry'), None, []),
    'SIX_ISLAND_RUIN_VALLEY': ('Cut opens the door of the Dotted Hole', [], own('SixIsland_RuinValley', 'OpenDottedHoleDoor'), None, []),
    'SEVEN_ISLAND_HOUSE_ROOM1': ('The door to the battle room is open while an e-Reader trainer visits', [], [], 'LAYOUT_SEVEN_ISLAND_HOUSE_ROOM1_DOOR_OPEN', []),
    **{f'TRAINER_TOWER_{f}F': ('The room for double battles instead of single ones', [], [], f'LAYOUT_TRAINER_TOWER_{f}F_DOUBLES', []) for f in range(1, 9)}}
ONLY = {('SEAFOAM_ISLANDS_B3F', 'Swept away by the current'): 0}      # exits without a tile of their own that exist in one state only

# what sets blocks and is no state of a map: (where, why). Scripts by their names, C by function
MOMENTS = {
    ('VermilionCity_Gym_EventScript_SetOneBeamOff',): ('Vermilion Gym, one beam half out', 'between the first switch and the second. A wrong can or leaving the Gym puts it back'),
    ('TrainerTower_Lobby_OpenCounterBarrier', 'TrainerTower_Lobby_EventScript_ExitElevator'): ('Trainer Tower Lobby, the counter', 'open while you walk out of the elevator, then it shuts'),
    tuple(f'CableClub_EventScript_{h}{w}Barrier' for w in ('UnionRoom', 'DirectCorner') for h in ('Open', 'Close')): ('every Pokémon Center 2F, the two counters', 'open while the attendant lets you through'),
    ('CableClub_EventScript_OpenGameCornerBarrier', 'CableClub_EventScript_CloseGameCornerBarrier'): ('Joyful Game Corner, the counter', 'open while the attendant lets you through'),
    ('SetIcefallCaveCrackedIceMetatiles', 'IcefallCaveIcePerStepCallback'): ('Icefall Cave 1F, nine tiles of thin ice', 'crack under your feet, break at the second step and are whole again when you come back'),
    ('InitTrainerTowerFloor',): ('Trainer Tower 1F to 8F, the room for knockout battles', 'a third version beside single and double battles; the button has two. The roof in place of a floor only comes with e-Reader cards'),
    ('SetCutGrassMetatileAt',): ('tall grass, Cut', 'grows back when you leave the map'),
    ('PcTurnOnUpdateMetatileId', 'AnimatePcTurnOff'): ('every PC, the screen', 'on while you use it'),
    ('Task_AnimateElevatorWindowView',): ('elevators, the window', 'moves during the ride'),
    ('SetEscalatorMetatile',): ('every Pokémon Center, the escalator', 'moves during the ride'),
    ('Task_DrawTeleporterHousing', 'Task_DrawTeleporterCable'): ("Bill's House, the teleporter", 'lights up while Bill changes back'),
    ('DrawDoorMetatileAt',): ('house doors', 'drawn on the screen only, while someone goes through'),
    ('CutMoveOpenDottedHoleDoor',): ('Ruin Valley, the door of the Dotted Hole', 'the same block as in the state above, at the moment of the Cut'),
    ('SetCrackedFloorHoleMetatile', 'UpdateAshFieldEffect_Step1'): ('cracked floors and ash of Ruby and Sapphire', 'no map of FireRed has them')}
CUTS = re.compile(r'\s*setmetatile\s+(\d+),\s*(\d+),\s*(METATILE_\w+),\s*([01])\s*$')
flat = lambda l: [(v & 0xf3ff, v & 0xc00 > 0) for v in l]      # a script blocks a tile with 3, a layout often with 1: the same to the player
LOW, HIGH = 0x0fff, 0xf000                                   # setmetatile leaves the height alone (MapGridSetMetatileIdAt)


def scripts(src):
    """{name of a script: [(x, y, block with its collision)]}, all that set a block, and {name: the map it stands in, None for a shared one}"""
    ids = {n: int(v, 16) for n, v in re.findall(r'(METATILE_\w+)\s+0x(\w+)', (src / 'include/constants/metatile_labels.h').read_text())}; out, where, lines = defaultdict(list), {}, 0
    for f in [*sorted(src.glob('data/maps/*/scripts.inc')), *sorted(src.glob('data/scripts/*.inc'))]:
        name = None
        for l in f.read_text().split('\n'):
            q = re.match(r'(\w+)::?', l); name = q[1] if q else name
            if not re.match(r'\s*setmetatile\s', l): continue
            q = CUTS.match(l); assert q and name, (f, l); out[name].append((int(q[1]), int(q[2]), ids[q[3]] | (0xc00 if q[4] == '1' else 0))); where[name] = f.parent.name if f.name == 'scripts.inc' else None; lines += 1
    return dict(out), where


class States:
    def __init__(s, R, src, M, A):
        s.R, s.M, s.A = R, M, A; s.set, where = scripts(src); named = [n for q in STATES.values() for l in (q[1], q[2], q[4]) for n in l] + [n for k in MOMENTS for n in k]
        assert not set(s.set) - set(named), f'a script sets blocks and is not listed: {sorted(set(s.set) - set(named))}'
        listed = [l for k in M for l in re.findall(r'setmaplayoutindex (\w+)', (src / 'data/maps' / M[k]['name'] / 'scripts.inc').read_text())]; assert set(listed) == {q[3] for k, q in STATES.items() if q[3] and 'TOWER' not in k}, listed
        for k, q in STATES.items():
            for n in (*q[1], *q[2], *q[4]): assert where[n] in (None, M['MAP_' + k]['name']), (k, n)
            a, b = s.looks('MAP_' + k); assert a != b, k
            if q[4]: assert flat(s.over(a, q[4])) == flat(b[2]) or flat(s.over(b, q[4])) in (flat(a[2]), flat(b[2])), k      # what the player sees change is what is there when the map is loaded again

    def layout(s, name):
        """(width, height, words, [tileset, tileset])"""
        R, a = s.R, s.A[name]; w, h = R.u32(a), R.u32(a + 4); return w, h, list(struct.unpack_from('<%dH' % (w * h), R.d, R.ptr(a + 12))), [R.ptr(a + 16), R.ptr(a + 20)]

    def over(s, look, names):
        w, h, l, _ = look; l = list(l)
        for n in names:
            for x, y, v in s.set[n]: assert x < w and y < h; l[y * w + x] = l[y * w + x] & HIGH | v & LOW
        return l

    def looks(s, k):
        """the states of a map, as layout(): one, or two"""
        first = s.layout(s.M[k]['layout']); q = STATES.get(k[4:])
        if not q: return [first]
        other = s.layout(q[3]) if q[3] else first; assert first[:2] == other[:2], k
        return [(*first[:2], s.over(first, q[1]), first[3]), (*other[:2], s.over(other, q[2]), other[3])]

    def differ(s, looks):
        """the blocks of the second state that are others: [index, word, index, word ...]"""
        return [v for i, (a, b) in enumerate(zip(looks[0][2], looks[1][2])) if a != b for v in (i, b)]

    def mark(s, k, exits, looks, sets_off):
        """an exit that works in one state only gets on: 0 or 1. It does when its tile sets off a warp there"""
        for r in exits:
            if (k[4:], r.get('n')) in ONLY: r['on'] = ONLY[k[4:], r['n']]; continue
            if r['k'] not in ('warp', 'lift') and not (r['k'] == 'hole' and 'n' not in r): continue
            works = [{s.behavior(q, *c) in sets_off for c in r['c']} for q in looks]; assert all(len(q) == 1 for q in works) and {True} in works, (k, r)
            if works[0] != works[1]: r['on'] = int(True in works[1])

    def behavior(s, look, x, y):
        w, _, l, sets = look; b = l[y * w + x] & 0x3ff; return s.R.u32(s.R.ptr(sets[b >= 640] + 20) + 4 * (b - 640 * (b >= 640))) & 0x1ff


if __name__ == '__main__':
    import json
    from frlg_maps import names
    src = Path(sys.argv[1]); M = {m['id']: m for m in (json.loads(p.read_text()) for p in sorted((src / 'data/maps').glob('*/map.json')))}; called = {s['id']: s.get('name') for s in json.loads((src / 'src/data/region_map/region_map_sections.json').read_text())['map_sections']}; N = names(M, called)
    print(f'{len(STATES)} maps with two states'); [print(f'    {N["MAP_" + k]}: {q[0]}') for k, q in STATES.items()]
    print(f'\n{len(MOMENTS)} changes that are no state of a map, no button'); [print(f'    {a}: {b}') for a, b in MOMENTS.values()]
