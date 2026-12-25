#!/usr/bin/env python3
"""
Pokemon Red ROM data lookups - species names, move names, item names, map names.
Reads directly from ROM binary using known addresses.
"""

# Pokemon Red character encoding (text bytes -> ASCII)
CHAR_TABLE = {
    0x80: 'A', 0x81: 'B', 0x82: 'C', 0x83: 'D', 0x84: 'E',
    0x85: 'F', 0x86: 'G', 0x87: 'H', 0x88: 'I', 0x89: 'J',
    0x8A: 'K', 0x8B: 'L', 0x8C: 'M', 0x8D: 'N', 0x8E: 'O',
    0x8F: 'P', 0x90: 'Q', 0x91: 'R', 0x92: 'S', 0x93: 'T',
    0x94: 'U', 0x95: 'V', 0x96: 'W', 0x97: 'X', 0x98: 'Y',
    0x99: 'Z', 0xA0: 'a', 0xA1: 'b', 0xA2: 'c', 0xA3: 'd',
    0xA4: 'e', 0xA5: 'f', 0xA6: 'g', 0xA7: 'h', 0xA8: 'i',
    0xA9: 'j', 0xAA: 'k', 0xAB: 'l', 0xAC: 'm', 0xAD: 'n',
    0xAE: 'o', 0xAF: 'p', 0xB0: 'q', 0xB1: 'r', 0xB2: 's',
    0xB3: 't', 0xB4: 'u', 0xB5: 'v', 0xB6: 'w', 0xB7: 'x',
    0xB8: 'y', 0xB9: 'z', 0x50: '', 0x7F: ' ',
    0xE8: "'", 0xE3: '-', 0xF4: ',', 0xF6: '!', 0xF7: '.',
    0xBA: '(', 0xBB: ')', 0xE6: '?',
    0xE1: 'PK', 0xE2: 'MN', 0xEF: '(M)', 0xF5: '(F)',
}

# Map ID -> human-readable name
# Source: pokered disassembly constants/map_constants.asm (pret/pokered)
MAP_NAMES = {
    0: 'Pallet Town', 1: 'Viridian City', 2: 'Pewter City', 3: 'Cerulean City',
    4: 'Lavender Town', 5: 'Vermilion City', 6: 'Celadon City', 7: 'Fuchsia City',
    8: 'Cinnabar Island', 9: 'Indigo Plateau', 10: 'Saffron City',
    12: 'Route 1', 13: 'Route 2', 14: 'Route 3', 15: 'Route 4',
    16: 'Route 5', 17: 'Route 6', 18: 'Route 7', 19: 'Route 8',
    20: 'Route 9', 21: 'Route 10', 22: 'Route 11', 23: 'Route 12',
    24: 'Route 13', 25: 'Route 14', 26: 'Route 15', 27: 'Route 16',
    28: 'Route 17', 29: 'Route 18', 30: 'Route 19', 31: 'Route 20',
    32: 'Route 21', 33: 'Route 22', 34: 'Route 23', 35: 'Route 24',
    36: 'Route 25',
    37: "Red's House 1F", 38: "Red's House 2F",
    39: "Blue's House", 40: "Oak's Lab",
    41: 'Viridian Pokecenter', 42: 'Viridian Mart',
    43: 'Viridian School House', 44: 'Viridian Nickname House',
    45: 'Viridian Gym',
    46: "Diglett's Cave Route 2", 47: 'Viridian Forest North Gate',
    48: 'Route 2 Trade House', 49: 'Route 2 Gate',
    50: 'Viridian Forest South Gate', 51: 'Viridian Forest',
    52: 'Museum 1F', 53: 'Museum 2F',
    54: 'Pewter Gym', 55: 'Pewter Nidoran House',
    56: 'Pewter Mart', 57: 'Pewter Speech House', 58: 'Pewter Pokecenter',
    59: 'Mt Moon 1F', 60: 'Mt Moon B1F', 61: 'Mt Moon B2F',
    62: 'Cerulean Trashed House', 63: 'Cerulean Trade House',
    64: 'Cerulean Pokecenter', 65: 'Cerulean Gym', 66: 'Bike Shop',
    67: 'Cerulean Mart', 68: 'Mt Moon Pokecenter',
    69: 'Cerulean Trashed House Copy',
    70: 'Route 5 Gate', 71: 'Underground Path Route 5',
    72: 'Daycare', 73: 'Route 6 Gate',
    74: 'Underground Path Route 6', 75: 'Underground Path Route 6 Copy',
    76: 'Route 7 Gate', 77: 'Underground Path Route 7',
    78: 'Underground Path Route 7 Copy', 79: 'Route 8 Gate',
    80: 'Underground Path Route 8', 81: 'Rock Tunnel Pokecenter',
    82: 'Rock Tunnel 1F', 83: 'Power Plant',
    84: 'Route 11 Gate 1F', 85: "Diglett's Cave Route 11",
    86: 'Route 11 Gate 2F', 87: 'Route 12 Gate 1F',
    88: "Bill's House",
    89: 'Vermilion Pokecenter', 90: 'Pokemon Fan Club',
    91: 'Vermilion Mart', 92: 'Vermilion Gym',
    93: 'Vermilion Pidgey House', 94: 'Vermilion Dock',
    95: 'SS Anne 1F', 96: 'SS Anne 2F', 97: 'SS Anne 3F',
    98: 'SS Anne B1F', 99: 'SS Anne Bow',
    100: 'SS Anne Kitchen', 101: "SS Anne Captain's Room",
    102: 'SS Anne 1F Rooms', 103: 'SS Anne 2F Rooms',
    104: 'SS Anne B1F Rooms',
    108: 'Victory Road 1F',
    113: "Lance's Room",
    118: 'Hall of Fame',
    119: 'Underground Path N-S', 120: "Champion's Room",
    121: 'Underground Path W-E',
    122: 'Celadon Mart 1F', 123: 'Celadon Mart 2F', 124: 'Celadon Mart 3F',
    125: 'Celadon Mart 4F', 126: 'Celadon Mart Roof', 127: 'Celadon Mart Elevator',
    128: 'Celadon Mansion 1F', 129: 'Celadon Mansion 2F',
    130: 'Celadon Mansion 3F', 131: 'Celadon Mansion Roof',
    132: 'Celadon Mansion Roof House',
    133: 'Celadon Pokecenter', 134: 'Celadon Gym',
    135: 'Game Corner', 136: 'Celadon Mart 5F',
    137: 'Game Corner Prize Room', 138: 'Celadon Diner',
    139: 'Celadon Chief House', 140: 'Celadon Hotel',
    141: 'Lavender Pokecenter',
    142: 'Pokemon Tower 1F', 143: 'Pokemon Tower 2F',
    144: 'Pokemon Tower 3F', 145: 'Pokemon Tower 4F',
    146: 'Pokemon Tower 5F', 147: 'Pokemon Tower 6F',
    148: 'Pokemon Tower 7F',
    149: "Mr Fuji's House", 150: 'Lavender Mart', 151: 'Lavender Cubone House',
    152: 'Fuchsia Mart', 153: "Fuchsia Bill's Grandpa's House",
    154: 'Fuchsia Pokecenter', 155: "Warden's House",
    156: 'Safari Zone Gate', 157: 'Fuchsia Gym', 158: 'Fuchsia Meeting Room',
    159: 'Seafoam Islands B1F', 160: 'Seafoam Islands B2F',
    161: 'Seafoam Islands B3F', 162: 'Seafoam Islands B4F',
    163: 'Vermilion Old Rod House', 164: 'Fuchsia Good Rod House',
    165: 'Pokemon Mansion 1F', 166: 'Cinnabar Gym',
    167: 'Cinnabar Lab', 168: 'Cinnabar Lab Trade Room',
    169: 'Cinnabar Lab Metronome Room', 170: 'Cinnabar Lab Fossil Room',
    171: 'Cinnabar Pokecenter', 172: 'Cinnabar Mart', 173: 'Cinnabar Mart Copy',
    174: 'Indigo Plateau Lobby',
    175: "Copycat's House 1F", 176: "Copycat's House 2F",
    177: 'Fighting Dojo', 178: 'Saffron Gym',
    179: 'Saffron Pidgey House', 180: 'Saffron Mart',
    181: 'Silph Co 1F', 182: 'Saffron Pokecenter',
    183: "Mr Psychic's House",
    184: 'Route 15 Gate 1F', 185: 'Route 15 Gate 2F',
    186: 'Route 16 Gate 1F', 187: 'Route 16 Gate 2F',
    188: 'Route 16 Fly House', 189: 'Route 12 Super Rod House',
    190: 'Route 18 Gate 1F', 191: 'Route 18 Gate 2F',
    192: 'Seafoam Islands 1F', 193: 'Route 22 Gate',
    194: 'Victory Road 2F', 195: 'Route 12 Gate 2F',
    196: 'Vermilion Trade House', 197: "Diglett's Cave",
    198: 'Victory Road 3F',
    199: 'Rocket Hideout B1F', 200: 'Rocket Hideout B2F',
    201: 'Rocket Hideout B3F', 202: 'Rocket Hideout B4F',
    203: 'Rocket Hideout Elevator',
    207: 'Silph Co 2F', 208: 'Silph Co 3F', 209: 'Silph Co 4F',
    210: 'Silph Co 5F', 211: 'Silph Co 6F', 212: 'Silph Co 7F',
    213: 'Silph Co 8F',
    214: 'Pokemon Mansion 2F', 215: 'Pokemon Mansion 3F',
    216: 'Pokemon Mansion B1F',
    217: 'Safari Zone East', 218: 'Safari Zone North',
    219: 'Safari Zone West', 220: 'Safari Zone Center',
    221: 'Safari Zone Center Rest House', 222: 'Safari Zone Secret House',
    223: 'Safari Zone West Rest House', 224: 'Safari Zone East Rest House',
    225: 'Safari Zone North Rest House',
    226: 'Cerulean Cave 2F', 227: 'Cerulean Cave B1F', 228: 'Cerulean Cave 1F',
    229: "Name Rater's House", 230: 'Cerulean Badge House',
    232: 'Rock Tunnel B1F',
    233: 'Silph Co 9F', 234: 'Silph Co 10F', 235: 'Silph Co 11F',
    236: 'Silph Co Elevator',
    239: 'Trade Center', 240: 'Colosseum',
    245: "Lorelei's Room", 246: "Bruno's Room", 247: "Agatha's Room",
    248: "Summer Beach House",
}

# Map IDs that only exist in Yellow (not present in Red/Blue ROMs)
YELLOW_ONLY_MAPS = {248}  # Summer Beach House



class GameData:
    """Reads Pokemon/move/item names from ROM binary."""

    def __init__(self, rom_path):
        with open(rom_path, 'rb') as f:
            self.rom = f.read()
        self._pokemon_names = {}
        self._move_names = {}
        self._item_names = {}
        self._load_pokemon_names()
        self._load_move_names()
        self._load_item_names()

    def _rom_string(self, addr, max_len=20):
        s = ''
        for i in range(max_len):
            b = self.rom[addr + i]
            if b == 0x50:
                break
            s += CHAR_TABLE.get(b, '?')
        return s

    def _load_pokemon_names(self):
        """Pokemon names at 0x1C21E, 10 bytes each, 190 entries.
        Name list is 0-indexed but species IDs in party data are 1-indexed,
        so we store with key = list_index + 1 to match party species bytes."""
        for i in range(190):
            self._pokemon_names[i + 1] = self._rom_string(0x1C21E + i * 10, 10)

    def _load_move_names(self):
        """Move names at 0xB0000, variable length, 0x50-terminated. 1-indexed."""
        addr = 0xB0000
        for i in range(165):
            self._move_names[i + 1] = self._rom_string(addr)
            while self.rom[addr] != 0x50:
                addr += 1
            addr += 1

    def _load_item_names(self):
        """Item names at 0x472B, variable length. 1-indexed. Plus HMs/TMs."""
        addr = 0x472B
        for i in range(83):
            self._item_names[i + 1] = self._rom_string(addr)
            while self.rom[addr] != 0x50:
                addr += 1
            addr += 1
        # HMs and TMs
        for i in range(5):
            self._item_names[0xC4 + i] = f'HM{i+1:02d}'
        for i in range(50):
            self._item_names[0xC9 + i] = f'TM{i+1:02d}'

    def pokemon_name(self, internal_id):
        return self._pokemon_names.get(internal_id, f'???({internal_id:#x})')

    def move_name(self, move_id):
        if move_id == 0:
            return '-'
        return self._move_names.get(move_id, f'???({move_id:#x})')

    def item_name(self, item_id):
        return self._item_names.get(item_id, f'???({item_id:#x})')

    def map_name(self, map_id):
        return MAP_NAMES.get(map_id, f'Map {map_id}')


def read_wram_string(memory, addr, max_len=11):
    """Read a Pokemon text string from WRAM."""
    chars = []
    for i in range(max_len):
        b = memory[addr + i]
        if b == 0x50:
            break
        chars.append(CHAR_TABLE.get(b, '?'))
    return ''.join(chars)


def read_bcd(memory, addr, num_bytes):
    """Read a BCD-encoded number from WRAM."""
    value = 0
    for i in range(num_bytes):
        b = memory[addr + i]
        value = value * 100 + (b >> 4) * 10 + (b & 0x0F)
    return value


def read_game_state(memory, game_data):
    """Read full game state from emulator WRAM. Returns a dict."""
    state = {}

    # Player name (0xD158, 11 bytes max)
    state['player_name'] = read_wram_string(memory, 0xD158)

    # Money (0xD347, 3 bytes BCD)
    state['money'] = read_bcd(memory, 0xD347, 3)

    # Badges (0xD356, 1 byte bitfield)
    badge_byte = memory[0xD356]
    badge_names = ['Boulder', 'Cascade', 'Thunder', 'Rainbow',
                   'Soul', 'Marsh', 'Volcano', 'Earth']
    state['badges'] = [badge_names[i] for i in range(8) if badge_byte & (1 << i)]

    # Current map (0xD35E)
    map_id = memory[0xD35E]
    state['map_id'] = map_id
    state['map_name'] = game_data.map_name(map_id)

    # Bag items (0xD31D = count, 0xD31E = item pairs)
    item_count = memory[0xD31D]
    items = []
    for i in range(item_count):
        item_id = memory[0xD31E + i * 2]
        item_qty = memory[0xD31E + i * 2 + 1]
        if item_id == 0xFF:  # end of list marker
            break
        items.append({
            'name': game_data.item_name(item_id),
            'id': item_id,
            'quantity': item_qty,
        })
    state['bag'] = items

    # Party (0xD163 = count, 0xD164 = species list, 0xD16B = mon data, 44 bytes each)
    party_count = memory[0xD163]
    party = []
    for i in range(min(party_count, 6)):
        base = 0xD16B + i * 44
        species_id = memory[base]
        cur_hp = (memory[base + 1] << 8) | memory[base + 2]
        level = memory[base + 33]
        max_hp = (memory[base + 34] << 8) | memory[base + 35]
        atk = (memory[base + 36] << 8) | memory[base + 37]
        defense = (memory[base + 38] << 8) | memory[base + 39]
        speed = (memory[base + 40] << 8) | memory[base + 41]
        special = (memory[base + 42] << 8) | memory[base + 43]
        moves = []
        for j in range(4):
            mid = memory[base + 8 + j]
            if mid != 0:
                moves.append(game_data.move_name(mid))

        nickname = read_wram_string(memory, 0xD2B5 + i * 11)

        party.append({
            'species': game_data.pokemon_name(species_id),
            'nickname': nickname,
            'level': level,
            'hp': f'{cur_hp}/{max_hp}',
            'stats': {'atk': atk, 'def': defense, 'spd': speed, 'spc': special},
            'moves': moves,
        })
    state['party'] = party

    return state


def read_battle_state(memory, game_data):
    """Read battle state from WRAM. Returns None if not in battle, else a dict."""
    is_in_battle = memory[0xD057]
    if is_in_battle == 0:
        return None

    battle = {}
    battle['type'] = 'wild' if is_in_battle == 1 else 'trainer'

    # Player's active battle mon (wBattleMon struct at 0xD014)
    player_species = memory[0xD014]
    player_hp = (memory[0xD015] << 8) | memory[0xD016]
    player_level = memory[0xD022]
    player_max_hp = (memory[0xD023] << 8) | memory[0xD024]
    battle['player_mon'] = {
        'species': game_data.pokemon_name(player_species),
        'level': player_level,
        'hp': player_hp,
        'max_hp': player_max_hp,
    }

    # Enemy's active battle mon (wEnemyMon struct at 0xCFE5)
    enemy_species = memory[0xCFE5]
    enemy_hp = (memory[0xCFE6] << 8) | memory[0xCFE7]
    enemy_level = memory[0xCFF3]
    enemy_max_hp = (memory[0xCFF4] << 8) | memory[0xCFF5]
    battle['enemy_mon'] = {
        'species': game_data.pokemon_name(enemy_species),
        'level': enemy_level,
        'hp': enemy_hp,
        'max_hp': enemy_max_hp,
    }

    # Count enemy's non-fainted pokemon (including current one)
    # wEnemyPartyCount at 0xD89C, enemy party mon data at 0xD8A4 (44 bytes each)
    enemy_party_count = memory[0xD89C]
    enemy_alive = 0
    for i in range(min(enemy_party_count, 6)):
        base = 0xD8A4 + i * 44
        mon_hp = (memory[base + 1] << 8) | memory[base + 2]
        if mon_hp > 0:
            enemy_alive += 1
    battle['enemy_alive'] = enemy_alive

    return battle


def format_battle_state(battle):
    """Format battle state as readable plaintext."""
    if battle is None:
        return ""
    lines = []
    lines.append("=== BATTLE ===")
    lines.append(f"Type: {battle['type'].upper()}")
    p = battle['player_mon']
    lines.append(f"Your {p['species']} Lv{p['level']}  HP: {p['hp']}/{p['max_hp']}")
    e = battle['enemy_mon']
    lines.append(f"Enemy {e['species']} Lv{e['level']}  HP: {e['hp']}/{e['max_hp']}")
    if battle['type'] == 'trainer':
        lines.append(f"Including this one, enemy has {battle['enemy_alive']} pokemon ready for battle")
    return '\n'.join(lines)


def format_game_state(state):
    """Format game state dict as readable plaintext."""
    lines = []
    lines.append(f"=== GAME STATE ===")
    lines.append(f"Player: {state['player_name']}")
    lines.append(f"Money: ${state['money']:,}")
    lines.append(f"Badges ({len(state['badges'])}/8): {', '.join(state['badges']) if state['badges'] else 'None'}")
    lines.append(f"Map: {state['map_name']}")
    lines.append("")

    if state['bag']:
        lines.append(f"BAG ({len(state['bag'])} items):")
        for item in state['bag']:
            lines.append(f"  {item['name']} x{item['quantity']}")
    else:
        lines.append("BAG: Empty")
    lines.append("")

    if state['party']:
        lines.append(f"PARTY ({len(state['party'])}/6):")
        for i, mon in enumerate(state['party']):
            name_str = mon['species']
            if mon['nickname'] != mon['species']:
                name_str = f"{mon['nickname']} ({mon['species']})"
            lines.append(f"  [{i+1}] {name_str} Lv{mon['level']}  HP: {mon['hp']}")
            s = mon['stats']
            lines.append(f"      ATK:{s['atk']} DEF:{s['def']} SPD:{s['spd']} SPC:{s['spc']}")
            lines.append(f"      Moves: {', '.join(mon['moves']) if mon['moves'] else 'None'}")
    else:
        lines.append("PARTY: Empty")

    return '\n'.join(lines)
