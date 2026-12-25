#!/usr/bin/env python3
"""
Gen 1 Pokemon ROM Encounter Table Reader
Reads wild encounter data directly from Red/Blue/Yellow .gb ROM files.

Usage:
    python3 encounter_reader.py                          # compare all 3 ROMs, common routes
    python3 encounter_reader.py --route "Route 1"        # specific route, all ROMs
    python3 encounter_reader.py --route "Route 22" --rom red   # specific route + ROM
    python3 encounter_reader.py --all                    # dump ALL encounter tables found
    python3 encounter_reader.py --all --rom yellow       # dump all for specific version
    python3 encounter_reader.py --list                   # list all known route names

ROMs expected at (relative to this script):
    pokemon_red.gb
    pokemon_blue.gb
    pokemon_yellow.gb

Pokemon constants reference (from pokered disassembly):
    pokered_ref/pokemon_constants.asm   -- internal encounter index -> species name

ROM structure notes:
    Encounter tables: [rate(1 byte)] + [10 × (level, internal_index)] = 21 bytes
    Slot weights (out of 256): [51,51,39,25,25,25,13,13,11,3] = [19.9,19.9,15.2,9.8,9.8,9.8,5.1,5.1,4.3,1.2]%
    Base stats table: starts at 0x383DE, 28 bytes/entry, indexed by Pokedex number.
    PokedexOrder table: starts at 0x41024, maps internal index -> Pokedex number.
    (These offsets are the same in Red and Blue; Yellow differs slightly.)
"""

import sys
from collections import Counter
from pathlib import Path

# ── Config ────────────────────────────────────────────────────────────────────

ROOT = Path(__file__).resolve().parent.parent  # ROMs and pokered_ref/ are in the repo root
ROM_FILES = {
    'red':    ROOT / 'pokemon_red.gb',
    'blue':   ROOT / 'pokemon_blue.gb',
    'yellow': ROOT / 'pokemon_yellow.gb',
}
CONSTANTS_FILE = ROOT / 'pokered_ref/pokemon_constants.asm'

# ── Route definitions ─────────────────────────────────────────────────────────
# anchor: species that MUST all appear in the table
# exclusive: if True, ONLY anchor species are allowed (strict match)
# prefer_bank: ROM file offset range to prefer when multiple tables match

ROUTES = {
    'Route 1':          {'anchors': {'PIDGEY', 'RATTATA'},                         'exclusive': True},
    'Route 2':          {'anchors': {'PIDGEY', 'RATTATA', 'WEEDLE'},               'exclusive': False},
    'Route 3':          {'anchors': {'PIDGEY', 'JIGGLYPUFF', 'MANKEY'},            'exclusive': False},
    'Route 4':          {'anchors': {'DROWZEE', 'SPEAROW'},                        'exclusive': False},
    'Route 6':          {'anchors': {'PIDGEY', 'MEOWTH'},                           'exclusive': False},
    'Route 10':         {'anchors': {'VOLTORB', 'MAGNEMITE', 'GEODUDE'},           'exclusive': False},
    'Route 11':         {'anchors': {'EKANS', 'SPEAROW', 'DROWZEE'},               'exclusive': False},
    'Route 12':         {'anchors': {'PIDGEY', 'VENONAT'},                          'exclusive': False},
    'Route 13':         {'anchors': {'PIDGEOTTO', 'DITTO'},                         'exclusive': False},
    'Route 17':         {'anchors': {'DODUO', 'FEAROW', 'RATICATE'},               'exclusive': False},
    'Route 18':         {'anchors': {'DODUO', 'FEAROW', 'RATTATA'},                'exclusive': False},
    'Route 21':         {'anchors': {'RATTATA', 'PIDGEY'},                          'exclusive': False},
    'Route 22':         {'anchors': {'NIDORAN_M', 'NIDORAN_F', 'SPEAROW'},         'exclusive': False},
    'Route 23':         {'anchors': {'FEAROW', 'GOLBAT', 'EKANS'},                 'exclusive': False},
    'Route 24':         {'anchors': {'CATERPIE', 'WEEDLE', 'METAPOD'},             'exclusive': False},
    'Route 25':         {'anchors': {'CATERPIE', 'BELLSPROUT'},                    'exclusive': False},
    'Viridian Forest':  {'anchors': {'CATERPIE', 'METAPOD', 'WEEDLE', 'KAKUNA'},   'exclusive': False},
    'Mt. Moon':         {'anchors': {'ZUBAT', 'CLEFAIRY', 'GEODUDE'},              'exclusive': False},
    'Rock Tunnel':      {'anchors': {'ZUBAT', 'GEODUDE', 'MACHOP', 'ONIX'},        'exclusive': False},
    'Pokemon Tower':    {'anchors': {'GASTLY', 'HAUNTER'},                         'exclusive': False},
    'Safari Zone':      {'anchors': {'KANGASKHAN', 'CHANSEY'},                     'exclusive': False},
    'Seafoam Islands':  {'anchors': {'SEEL', 'SHELLDER', 'ZUBAT'},                 'exclusive': False},
    'Cerulean Cave':    {'anchors': {'PARASECT', 'DITTO', 'RHYDON'},               'exclusive': False},
    'Pokemon Mansion':  {'anchors': {'GRIMER', 'KOFFING', 'RATTATA'},              'exclusive': False},
    'Power Plant':      {'anchors': {'VOLTORB', 'MAGNEMITE', 'ELECTABUZZ'},        'exclusive': False},
    'Victory Road':     {'anchors': {'ONIX', 'MAROWAK', 'VENOMOTH'},               'exclusive': False},
}

# ── Pokemon name loader ───────────────────────────────────────────────────────

def load_pokemon_names() -> dict:
    """
    Load internal encounter index -> species name from pokered constants.
    Returns dict: {internal_index: name_str}
    Internal index 0 = NO_MON, 1 = RHYDON, 3 = NIDORAN_M, etc.
    NOTE: This is NOT Pokedex order. Use get_catch_rates() for Pokedex mapping.
    """
    names = {}
    idx = 0
    with open(CONSTANTS_FILE) as f:
        for line in f:
            line = line.strip()
            if line.startswith('const ') and not line.startswith('const_'):
                name = line.split()[1].rstrip(';').split(';')[0].strip()
                names[idx] = name
                idx += 1
            elif line.startswith('const_skip'):
                names[idx] = None
                idx += 1
    return names

# ── Catch rate loader ─────────────────────────────────────────────────────────

def load_catch_rates(rom: bytes) -> dict:
    """
    Build internal_encounter_index -> catch_rate lookup for a given ROM.

    Uses two ROM tables:
    1. PokedexOrder (offset 0x41024): internal_index -> Pokedex number
    2. BaseStats (offset 0x383DE, 28 bytes/entry): Pokedex number -> stats including catch rate

    Catch rate byte is at offset +8 within each BaseStats entry:
    [dex_num, HP, Atk, Def, Spd, Spc, Type1, Type2, CatchRate, ...]

    These offsets are consistent across Red and Blue.
    Yellow has a different PokedexOrder offset (0x410B1) but same BaseStats offset.
    The function auto-detects Yellow by searching for the PokedexOrder table.
    """
    # Find PokedexOrder table by searching for the known first few bytes:
    # internal 1=RHYDON(dex112), 2=KANGASKHAN(dex115), 3=NIDORAN_M(dex32), 4=CLEFAIRY(dex35), 5=SPEAROW(dex21)
    dex_order_sig = bytes([112, 115, 32, 35, 21])
    dex_order_offset = rom.find(dex_order_sig)
    if dex_order_offset == -1:
        return {}

    # Build internal_index -> dex_number (read 190 entries to cover all indices)
    internal_to_dex = {0: 0}
    for i in range(190):
        internal_to_dex[i + 1] = rom[dex_order_offset + i]

    # Find BaseStats table: search for Bulbasaur entry (dex=1, HP=45, Atk=49, Def=49)
    bulbasaur_sig = bytes([1, 45, 49, 49])
    base_stats_offset = rom.find(bulbasaur_sig)
    if base_stats_offset == -1:
        return {}

    ENTRY_SIZE = 28
    CATCH_RATE_OFFSET = 8  # within entry: dex + 5 stats + 2 types

    # Build dex_number -> catch_rate
    dex_catch = {}
    for dex in range(1, 152):
        offset = base_stats_offset + (dex - 1) * ENTRY_SIZE
        if offset + CATCH_RATE_OFFSET < len(rom) and rom[offset] == dex:
            dex_catch[dex] = rom[offset + CATCH_RATE_OFFSET]

    # Combine: internal_index -> catch_rate
    int_to_catch = {}
    for int_idx, dex in internal_to_dex.items():
        if dex in dex_catch:
            int_to_catch[int_idx] = dex_catch[dex]

    return int_to_catch

# ── Encounter table finder ────────────────────────────────────────────────────

def find_encounter_tables(rom: bytes, anchor_names: set, pokemon_names: dict,
                          exclusive: bool = False) -> list:
    """
    Scan ROM for encounter tables containing all anchor species.

    Table format: [rate (1 byte)] [level, species] × 10
    Valid tables: rate 1-50, levels 1-70, all species in known pokemon index.

    Returns list of (offset, rate, slots) tuples sorted by offset.
    slots = list of (level, internal_index) pairs.
    """
    name_to_idx = {v: k for k, v in pokemon_names.items() if v}
    anchor_indices = {name_to_idx[n] for n in anchor_names if n in name_to_idx}
    if len(anchor_indices) != len(anchor_names):
        missing = anchor_names - set(name_to_idx.keys())
        print(f"  Warning: unknown species {missing}")

    results = []
    for i in range(len(rom) - 21):
        rate = rom[i]
        if rate == 0 or rate > 50:
            continue

        slots = [(rom[i + 1 + j * 2], rom[i + 2 + j * 2]) for j in range(10)]
        levels = [l for l, _ in slots]
        species = [s for _, s in slots]

        if not all(1 <= l <= 70 for l in levels):
            continue
        if not all(s in pokemon_names for s in species):
            continue

        species_set = set(species)
        if not anchor_indices.issubset(species_set):
            continue

        if exclusive:
            non_anchor = species_set - anchor_indices
            if any(pokemon_names.get(s) and not pokemon_names[s].startswith('(') for s in non_anchor):
                continue

        results.append((i, rate, slots))

    return results

# ── Table summarizer ──────────────────────────────────────────────────────────

def summarize_table(slots: list, pokemon_names: dict, catch_rates: dict) -> list:
    """
    Summarize 10 encounter slots into per-species stats.
    Returns list of dicts: {name, pct, level_str, catch_rate}
    """
    species_slots = Counter()
    species_levels = {}

    for level, species in slots:
        name = pokemon_names.get(species) or f'0x{species:02x}'
        species_slots[name] += 1
        if name not in species_levels:
            species_levels[name] = set()
        species_levels[name].add(level)

    entries = []
    for name, count in species_slots.most_common():
        lvls = sorted(species_levels[name])
        level_str = str(lvls[0]) if len(lvls) == 1 else f'{min(lvls)}-{max(lvls)}'
        name_to_idx = {v: k for k, v in pokemon_names.items() if v}
        sp_idx = name_to_idx.get(name)
        catch = catch_rates.get(sp_idx) if sp_idx is not None else None
        entries.append({
            'name': name,
            'pct': count * 10,
            'level_str': level_str,
            'catch': catch,
        })
    return entries

# ── Query functions ───────────────────────────────────────────────────────────

def query_route(route_name: str, rom_filter: str | None,
                pokemon_names: dict, roms: dict) -> None:
    """Print encounter data for a named route across one or all versions."""
    if route_name not in ROUTES:
        print(f"Unknown route: '{route_name}'")
        print(f"Known: {', '.join(ROUTES.keys())}")
        return

    spec = ROUTES[route_name]
    versions = [rom_filter] if rom_filter else ['red', 'blue', 'yellow']

    print(f"\n{'='*55}")
    print(f"  {route_name}")
    print(f"{'='*55}")

    for version in versions:
        if version not in roms:
            print(f"  {version}: ROM not found")
            continue

        rom = roms[version]
        catch_rates = load_catch_rates(rom)
        matches = find_encounter_tables(rom, spec['anchors'], pokemon_names, spec.get('exclusive', False))

        if not matches:
            print(f"\n  {version.upper()}: no table found")
            continue

        # Prefer matches in the upper ROM area (0xC000+) where wild data lives
        upper = [m for m in matches if m[0] >= 0xC000]
        best_offset, best_rate, best_slots = (upper[0] if upper else matches[0])

        entries = summarize_table(best_slots, pokemon_names, catch_rates)
        print(f"\n  {version.upper()}  (ROM offset {hex(best_offset)}, enc.rate {best_rate})")
        print(f"  {'Species':<16} {'Rate':>4}  {'Levels':<10}  Catch")
        print(f"  {'-'*45}")
        for e in entries:
            catch_str = str(e['catch']) if e['catch'] else '?'
            print(f"  {e['name']:<16} {e['pct']:>3}%  {e['level_str']:<10}  {catch_str}")


def dump_all(rom: bytes, version: str, pokemon_names: dict) -> None:
    """Print every valid encounter table found in the ROM."""
    print(f"\n{'='*60}")
    print(f"  ALL ENCOUNTER TABLES: {version.upper()}")
    print(f"{'='*60}")

    catch_rates = load_catch_rates(rom)
    seen = set()
    table_num = 0

    for i in range(0xC000, len(rom) - 21):
        rate = rom[i]
        if rate == 0 or rate > 50 or i in seen:
            continue

        slots = [(rom[i + 1 + j * 2], rom[i + 2 + j * 2]) for j in range(10)]
        levels = [l for l, _ in slots]
        species = [s for _, s in slots]

        if not all(1 <= l <= 70 for l in levels):
            continue
        if not all(s in pokemon_names and pokemon_names[s] for s in species):
            continue

        table_num += 1
        seen.add(i)
        entries = summarize_table(slots, pokemon_names, catch_rates)
        names = [e['name'] for e in entries]
        print(f"\n  Table #{table_num} @ {hex(i)} (rate={rate}): {', '.join(names)}")
        for e in entries:
            print(f"    {e['name']:<16} {e['pct']:>3}%  {e['level_str']}")

# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    args = sys.argv[1:]

    if not CONSTANTS_FILE.exists():
        print(f"ERROR: {CONSTANTS_FILE} not found")
        sys.exit(1)

    pokemon_names = load_pokemon_names()

    roms = {}
    for version, path in ROM_FILES.items():
        if path.exists():
            with open(path, 'rb') as f:
                roms[version] = f.read()

    if not roms:
        print("ERROR: No ROM files found. Place pokemon_red.gb / pokemon_blue.gb / pokemon_yellow.gb here.")
        sys.exit(1)

    if '--list' in args:
        print("Known routes:")
        for name in ROUTES:
            print(f"  {name}")
        return

    # Parse --rom flag
    rom_filter = None
    if '--rom' in args:
        idx = args.index('--rom')
        if idx + 1 < len(args):
            rom_filter = args[idx + 1].lower()

    if '--all' in args:
        targets = [rom_filter] if rom_filter else list(roms.keys())
        for v in targets:
            if v in roms:
                dump_all(roms[v], v, pokemon_names)
        return

    if '--route' in args:
        idx = args.index('--route')
        if idx + 1 < len(args):
            route = args[idx + 1]
            query_route(route, rom_filter, pokemon_names, roms)
            return
        else:
            print("--route requires a route name argument")
            sys.exit(1)

    # Default: show Route 1 and Route 22 for all versions
    for route in ['Route 1', 'Route 22']:
        query_route(route, rom_filter, pokemon_names, roms)


if __name__ == '__main__':
    main()
