"""FireRed's maps by name: what each is called on the page, and which are left out. Used by frlg_build.py.

    python3 frlg_maps.py POKEFIRERED      # prints every map with its name, then what is left out and why

Outdoor maps take the name of the game. Interiors are named as in Gen 1 and 2: the town, then the house; floors and rooms at the end."""
import json, re, sys
from pathlib import Path

# ---------------------------------------------------------------- left out: {id: why}
OUT = {
    'MAP_PROTOTYPE_SEVII_ISLE_6': 'unfinished, one tile, no exit', 'MAP_PROTOTYPE_SEVII_ISLE_7': 'unfinished, one tile, no exit',
    'MAP_PROTOTYPE_SEVII_ISLE_8': 'unfinished, nothing leads there', 'MAP_PROTOTYPE_SEVII_ISLE_9': 'unfinished, nothing leads there',
    'MAP_ROUTE6_UNUSED_HOUSE': 'nothing leads there', 'MAP_ROUTE19_UNUSED_HOUSE': 'nothing leads there', 'MAP_ROUTE23_UNUSED_HOUSE': 'nothing leads there', 'MAP_SEVEN_ISLAND_UNUSED_HOUSE': 'nothing leads there',
    'MAP_RECORD_CORNER': 'left over from Ruby and Sapphire: its script is empty, nothing leads there',
    'MAP_SAFFRON_CITY_CONNECTION': 'the part of Saffron City the routes border on: a cut of Saffron City on the overworld, not a map of its own'}

# ---------------------------------------------------------------- names
SPLIT = {'MAP_ROUTE21_NORTH': 'Route 21 North', 'MAP_ROUTE21_SOUTH': 'Route 21 South', **{f'MAP_SAFARI_ZONE_{z.upper()}': f'Safari Zone {z}' for z in ('Center', 'East', 'North', 'West')}, 'MAP_MT_EMBER_EXTERIOR': 'Mt Ember'}      # outdoors, where the game has one name for several maps. "Mt" without a point, as in Gen 1 and 2
TOWNS = {'PalletTown': 'Pallet', 'ViridianCity': 'Viridian', 'PewterCity': 'Pewter', 'CeruleanCity': 'Cerulean', 'LavenderTown': 'Lavender', 'VermilionCity': 'Vermilion', 'CeladonCity': 'Celadon', 'FuchsiaCity': 'Fuchsia', 'CinnabarIsland': 'Cinnabar', 'SaffronCity': 'Saffron',
         'IndigoPlateau': 'Indigo Plateau', **{n + 'Island': n + ' Island' for n in ('One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven')}}
# whole names, before the rules below
NAMES = {
    'PalletTown_PlayersHouse': "Player's House", 'PalletTown_RivalsHouse': "Blue's House", 'PalletTown_ProfessorOaksLab': "Oak's Lab",
    'ViridianCity_House': 'Viridian Nickname House', 'ViridianCity_School': 'Viridian School House',
    'PewterCity_Museum': 'Museum', 'PewterCity_House1': 'Pewter Nidoran House', 'PewterCity_House2': 'Pewter Speech House',
    'CeruleanCity_House1': 'Cerulean Badge House', 'CeruleanCity_House2': 'Cerulean Trashed House', 'CeruleanCity_House3': 'Cerulean Trade House', 'CeruleanCity_House4': 'Cerulean Wonder News House', 'CeruleanCity_House5': 'Cerulean Berry Powder House', 'CeruleanCity_BikeShop': 'Bike Shop',
    'LavenderTown_VolunteerPokemonHouse': "Mr Fuji's House", 'LavenderTown_House1': 'Lavender Cubone House', 'LavenderTown_House2': "Name Rater's House",
    'VermilionCity_House1': 'Vermilion Old Rod House', 'VermilionCity_House2': 'Vermilion Trade House', 'VermilionCity_House3': 'Vermilion Pidgey House', 'VermilionCity_PokemonFanClub': 'Pokémon Fan Club',
    'CeladonCity_DepartmentStore': 'Celadon Mart', 'CeladonCity_Condominiums': 'Celadon Mansion', 'CeladonCity_Condominiums_RoofRoom': 'Celadon Mansion Roof House', 'CeladonCity_GameCorner': 'Game Corner', 'CeladonCity_GameCorner_PrizeRoom': 'Game Corner Prize Room', 'CeladonCity_Restaurant': 'Celadon Diner', 'CeladonCity_House1': 'Celadon Chief House', 'CeladonCity_Hotel': 'Celadon Hotel',
    'FuchsiaCity_SafariZone_Entrance': 'Safari Zone Gate', 'FuchsiaCity_SafariZone_Office': 'Safari Zone Office', 'FuchsiaCity_House1': "Fuchsia Bill's Grandpa's House", 'FuchsiaCity_WardensHouse': "Warden's House", 'FuchsiaCity_House2': 'Fuchsia Good Rod House', 'FuchsiaCity_House3': "Move Deleter's House",
    'CinnabarIsland_PokemonLab_Entrance': 'Cinnabar Lab', 'CinnabarIsland_PokemonLab_Lounge': 'Cinnabar Lab Trade Room', 'CinnabarIsland_PokemonLab_ResearchRoom': 'Cinnabar Lab Research Room', 'CinnabarIsland_PokemonLab_ExperimentRoom': 'Cinnabar Lab Fossil Room',
    'SaffronCity_CopycatsHouse': "Copycat's House", 'SaffronCity_Dojo': 'Fighting Dojo', 'SaffronCity_House': 'Saffron Pidgey House', 'SaffronCity_MrPsychicsHouse': "Mr Psychic's House", 'SaffronCity_PokemonTrainerFanClub': 'Trainer Fan Club',
    'Route2_ViridianForest_SouthEntrance': 'Viridian Forest South Gate', 'Route2_ViridianForest_NorthEntrance': 'Viridian Forest North Gate', 'Route2_House': 'Route 2 Trade House', 'Route2_EastBuilding': 'Route 2 Gate', 'Route5_PokemonDayCare': 'Route 5 Daycare',
    'Route12_FishingHouse': 'Route 12 Super Rod House', 'Route16_House': 'Route 16 Fly House', 'Route25_SeaCottage': "Bill's House",
    'PokemonLeague_LoreleisRoom': "Lorelei's Room", 'PokemonLeague_BrunosRoom': "Bruno's Room", 'PokemonLeague_AgathasRoom': "Agatha's Room", 'PokemonLeague_LancesRoom': "Lance's Room", 'PokemonLeague_ChampionsRoom': "Champion's Room", 'PokemonLeague_HallOfFame': 'Hall of Fame',
    'DiglettsCave_NorthEntrance': "Diglett's Cave Route 2", 'DiglettsCave_B1F': "Diglett's Cave", 'DiglettsCave_SouthEntrance': "Diglett's Cave Route 11",
    'UndergroundPath_NorthEntrance': 'Underground Path Route 5', 'UndergroundPath_SouthEntrance': 'Underground Path Route 6', 'UndergroundPath_WestEntrance': 'Underground Path Route 7', 'UndergroundPath_EastEntrance': 'Underground Path Route 8', 'UndergroundPath_NorthSouthTunnel': 'Underground Path N-S', 'UndergroundPath_EastWestTunnel': 'Underground Path W-E',
    'SSAnne_Exterior': 'Vermilion Dock', 'SSAnne_Deck': 'SS Anne Bow', 'SSAnne_CaptainsOffice': "SS Anne Captain's Room", 'SafariZone_SecretHouse': 'Safari Zone Secret House',
    'OneIsland_House1': 'One Island Volcano House', 'OneIsland_House2': 'One Island Speech House', 'OneIsland_KindleRoad_EmberSpa': 'Ember Spa',
    'TwoIsland_House': "Move Maniac's House", 'TwoIsland_JoyfulGameCorner': 'Joyful Game Corner', 'TwoIsland_CapeBrink_House': 'Cape Brink Ultimate Move House',
    'ThreeIsland_House1': "Lostelle's House", 'ThreeIsland_House2': 'Three Island Spoon House', 'ThreeIsland_House3': 'Three Island Quiet House', 'ThreeIsland_House4': 'Three Island Ghost Speech House', 'ThreeIsland_House5': "Three Island Lostelle's Friend House", 'ThreeIsland_DunsparceTunnel': 'Dunsparce Tunnel',
    'FourIsland_PokemonDayCare': 'Four Island Daycare', 'FourIsland_House1': 'Four Island Body Slam House', 'FourIsland_House2': 'Four Island Sticker House', 'FourIsland_LoreleisHouse': "Lorelei's House",
    'FiveIsland_House1': 'Five Island Dinner House', 'FiveIsland_House2': 'Five Island Meadow House', 'FiveIsland_ResortGorgeous_House': "Selphy's House", 'FiveIsland_RocketWarehouse': 'Rocket Warehouse',
    'SixIsland_House': 'Six Island Speech House', 'SixIsland_WaterPath_House1': 'Water Path Heracross House', 'SixIsland_WaterPath_House2': 'Water Path Height House', 'SixIsland_AlteringCave': 'Altering Cave',
    'SevenIsland_House_Room1': 'Seven Island Battle House', 'SevenIsland_House_Room2': 'Seven Island Battle House Arena', 'SevenIsland_SevaultCanyon_House': 'Chansey Dance House', 'SevenIsland_SevaultCanyon_TanobyKey': 'Tanoby Key',
    'BattleColosseum_2P': 'Colosseum 2P', 'BattleColosseum_4P': 'Colosseum 4P', 'TradeCenter': 'Trade Center', 'UnionRoom': 'Union Room'}
# the words of what is left, longest first
WORDS = [('FiveIsland_LostCave', 'Lost Cave'), ('FourIsland_IcefallCave', 'Icefall Cave'), ('SixIsland_DottedHole', 'Dotted Hole'), ('SevenIsland_TanobyRuins_', ''), ('MtMoon', 'Mt Moon'), ('SSAnne', 'SS Anne'), ('SilphCo', 'Silph Co'), ('PokemonCenter', 'Pokémon Center'), ('PokemonMansion', 'Pokémon Mansion'), ('PokemonTower', 'Pokémon Tower')]


def named(n):
    """a map of the decompilation by its name there"""
    if n in NAMES: return NAMES[n]
    head, _, end = n.rpartition('_')
    if head in NAMES and re.fullmatch(r'B?\d+F|Roof|Elevator|Room\d+', end): return f'{NAMES[head]} {end}'
    q = re.fullmatch(r'(Route\d+)_\w+Entrance(_\dF)?', n)
    if q: return f'{q[1][:5]} {q[1][5:]} Gate' + (q[2] or '').replace('_', ' ')
    for a, b in WORDS: n = n.replace(a, b)
    for a, b in TOWNS.items(): n = re.sub(f'^{a}(?=_)', b, n)
    n = re.sub(r'_Corridor$', '', n).replace('_', ' ')
    return re.sub(r'(?<=[a-z])(?=[A-Z]|\d)|(?<=\dF)(?= ?Rooms?)', ' ', n).replace('  ', ' ')


def names(M, called):
    """{id: name}. called: what the game writes on its own map, for the outdoor ones"""
    def one(k):
        m = M[k]
        if k in SPLIT: return SPLIT[k]
        return called[m['region_map_section']].title() if outdoors(m) else named(m['name'])
    out = {k: one(k) for k in M if k not in OUT}; twice = sorted({n for n in out.values() if list(out.values()).count(n) > 1}); assert not twice, f'two maps with one name: {twice}'
    return out


outdoors = lambda m: m['map_type'] in ('MAP_TYPE_TOWN', 'MAP_TYPE_ROUTE')


if __name__ == '__main__':
    src = Path(sys.argv[1]); M = {m['id']: m for m in (json.loads(p.read_text()) for p in sorted((src / 'data/maps').glob('*/map.json')))}
    called = {s['id']: s.get('name') for s in json.loads((src / 'src/data/region_map/region_map_sections.json').read_text())['map_sections']}
    for k, n in names(M, called).items(): print(f'{k[4:]:55} {n}')
    print(); [print(f'{k[4:]:55} left out: {w}') for k, w in OUT.items()]
