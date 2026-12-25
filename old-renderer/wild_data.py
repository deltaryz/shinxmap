#!/usr/bin/env python3
"""
Gen 1 wild encounter data parsed directly from pokered disassembly.

Provides:
  WILD_BY_MAP_ID[map_id]  -> {grass_rate, grass, water_rate, water,
                               grass_blue, water_blue}
  SUPER_ROD_BY_MAP_ID[map_id] -> [(level, species), ...]
  GOOD_ROD  = [(10, 'GOLDEEN'), (10, 'POLIWAG')]
  OLD_ROD   = [(5, 'MAGIKARP')]

Grass/water encounters are parsed for Red (default) and Blue (version diff).
Yellow has different data not covered by pokered - use anchor scan for yellow.

Data source: /tmp/pokered disassembly
"""

import re
from pathlib import Path

POKERED     = Path(__file__).resolve().parent.parent / 'pokered'
POKEYELLOW  = Path(__file__).resolve().parent.parent / 'pokeyellow'
MAPS_DIR    = POKERED / 'data/wild/maps'
MAPS_DIR_Y  = POKEYELLOW / 'data/wild/maps'
GW_FILE     = POKERED / 'data/wild/grass_water.asm'
GW_FILE_Y   = POKEYELLOW / 'data/wild/grass_water.asm'
SR_FILE     = POKERED / 'data/wild/super_rod.asm'
SR_FILE_Y   = POKEYELLOW / 'data/wild/super_rod.asm'
MC_FILE     = POKERED / 'constants/map_constants.asm'

# ── Constants ─────────────────────────────────────────────────────────────────

OLD_ROD   = [(5, 'MAGIKARP')]
GOOD_ROD  = [(10, 'GOLDEEN'), (10, 'POLIWAG')]

# ── Parsers ───────────────────────────────────────────────────────────────────

def _resolve_version(text, version='_RED'):
    other = '_BLUE' if version == '_RED' else '_RED'
    text = re.sub(r'IF DEF\(' + other + r'\).*?ENDC', '', text, flags=re.DOTALL)
    text = re.sub(r'IF DEF\(' + version + r'\)(.*?)ENDC', r'\1', text, flags=re.DOTALL)
    return text

def _parse_wild_section(text, tag):
    m = re.search(
        r'def_' + tag + r'_wildmons\s+(\d+)[^\n]*\n(.*?)end_' + tag + r'_wildmons',
        text, re.DOTALL)
    if not m:
        return 0, []
    rate = int(m.group(1))
    pairs = [(int(l), s) for l, s in re.findall(r'db\s+(\d+),\s*(\w+)', m.group(2))]
    return rate, pairs

def _parse_map_file(path):
    raw = path.read_text()
    red  = _resolve_version(raw, '_RED')
    blue = _resolve_version(raw, '_BLUE')
    gr, gmons   = _parse_wild_section(red,  'grass')
    wr, wmons   = _parse_wild_section(red,  'water')
    gb, gbmons  = _parse_wild_section(blue, 'grass')
    wb, wbmons  = _parse_wild_section(blue, 'water')
    return {
        'grass_rate':  gr, 'grass':  gmons,
        'water_rate':  wr, 'water':  wmons,
        'grass_rate_b': gb, 'grass_b': gbmons,
        'water_rate_b': wb, 'water_b': wbmons,
    }

def _parse_pointer_table():
    """map_id -> ASM label name"""
    text = GW_FILE.read_text()
    entries = re.findall(r'dw\s+(\w+)', text)
    return {i: label for i, label in enumerate(entries)}

def _parse_label_data():
    """label_name -> encounter data dict"""
    result = {}
    for f in MAPS_DIR.glob('*.asm'):
        text = f.read_text()
        m = re.match(r'^(\w+):', text)
        if m:
            result[m.group(1)] = _parse_map_file(f)
    return result

def _parse_map_constants():
    """map_constant_name -> map_id"""
    text = MC_FILE.read_text()
    entries = re.findall(
        r'map_const\s+(\w+),\s*\d+,\s*\d+\s*;\s*\$([0-9A-Fa-f]+)', text)
    return {name: int(hex_id, 16) for name, hex_id in entries}

def _parse_super_rod():
    """map_constant_name -> [(level, species), ...]"""
    text = SR_FILE.read_text()
    map_entries = re.findall(r'dbw\s+(\w+),\s*\.(\w+)', text)
    groups = {}
    for m in re.finditer(
            r'\.(\w+):\s*\n\s*db\s+(\d+)\s*\n((?:\s*db\s+\d+,\s*\w+\s*\n?)+)', text):
        gname, pairs_text = m.group(1), m.group(3)
        groups[gname] = [(int(l), s)
                         for l, s in re.findall(r'db\s+(\d+),\s*(\w+)', pairs_text)]
    return {mc: groups.get(grp, []) for mc, grp in map_entries}

def _parse_super_rod_yellow():
    """Yellow super_rod.asm: flat format db MAP, SP1, L1, SP2, L2, SP3, L3, SP4, L4"""
    if not SR_FILE_Y.exists():
        return {}
    text = SR_FILE_Y.read_text()
    pat = r'db\s+(\w+),\s*(\w+),\s*(\d+),\s*(\w+),\s*(\d+),\s*(\w+),\s*(\d+),\s*(\w+),\s*(\d+)'
    entries = re.findall(pat, text)
    result = {}
    for e in entries:
        mc = e[0]
        # Yellow format: species then level (opposite of R/B)
        pairs = [(int(e[i+2]), e[i+1]) for i in range(0, 8, 2)]
        result[mc] = pairs
    return result


def _parse_label_data_yellow():
    """Parse Yellow map files - no IF DEF version conditionals."""
    if not MAPS_DIR_Y.exists():
        return {}
    result = {}
    for f in MAPS_DIR_Y.glob('*.asm'):
        text = f.read_text()
        m = re.match(r'^(\w+):', text)
        if m:
            gr, gmons = _parse_wild_section(text, 'grass')
            wr, wmons = _parse_wild_section(text, 'water')
            result[m.group(1)] = {
                'grass_rate': gr, 'grass': gmons,
                'water_rate': wr, 'water': wmons,
            }
    return result


# ── Build lookup tables ───────────────────────────────────────────────────────

def _build():
    ptrs       = _parse_pointer_table()
    label_data = _parse_label_data()
    mc_to_id   = _parse_map_constants()
    sr_by_mc   = _parse_super_rod()
    sr_y_by_mc = _parse_super_rod_yellow()
    label_y    = _parse_label_data_yellow()

    # Yellow pointer table
    ptrs_y = {}
    if GW_FILE_Y.exists():
        entries_y = re.findall(r'dw\s+(\w+)', GW_FILE_Y.read_text())
        ptrs_y = {i: lbl for i, lbl in enumerate(entries_y)}

    # map_id -> grass/water (R/B)
    wild = {}
    for map_id, label in ptrs.items():
        if label in label_data:
            wild[map_id] = label_data[label]

    # map_id -> grass/water (Yellow)
    wild_y = {}
    for map_id, label in ptrs_y.items():
        if label in label_y:
            wild_y[map_id] = label_y[label]

    # map_id -> super rod (R/B)
    sr_by_id = {mc_to_id[mc]: mons
                for mc, mons in sr_by_mc.items()
                if mc in mc_to_id}

    # map_id -> super rod (Yellow)
    sr_y_by_id = {mc_to_id[mc]: mons
                  for mc, mons in sr_y_by_mc.items()
                  if mc in mc_to_id}

    return wild, wild_y, sr_by_id, sr_y_by_id

WILD_BY_MAP_ID, WILD_BY_MAP_ID_Y, SUPER_ROD_BY_MAP_ID, SUPER_ROD_BY_MAP_ID_Y = _build()


# ── Helper: summarize raw pair list into display entries ─────────────────────

# Gen 1 encounter slot weights from data/wild/probabilities.asm
# Slots 0-9 in order, weights sum to 256
_SLOT_WEIGHTS = [51, 51, 39, 25, 25, 25, 13, 13, 11, 3]
# Yellow SR slot weights from GenerateRandomFishingEncounter:
# cp $66 (102), cp $B2 (178), cp $E5 (229) thresholds -> 4 slots
_SR_YELLOW_WEIGHTS = [102, 76, 51, 27]  # sum=256

def summarize_pairs(pairs, yellow_sr=False):
    """
    Collapse [(level, species), ...] into per-species stats.
    Returns list of {name, pct, level_str} dicts sorted by pct desc.

    For grass/water (10 slots): uses Gen 1 slot weights from probabilities.asm.
    For Yellow SR (4 slots, yellow_sr=True): uses GenerateRandomFishingEncounter weights.
    For other fishing (variable count): equal weight per slot.
    """
    total = len(pairs)
    if total == 0:
        return []

    if total == 10:
        weights = _SLOT_WEIGHTS
    elif yellow_sr and total == 4:
        weights = _SR_YELLOW_WEIGHTS
    else:
        weights = [1] * total
    total_weight = sum(weights)

    species_weight = {}
    species_levels = {}
    for i, (level, species) in enumerate(pairs):
        w = weights[i]
        species_weight[species] = species_weight.get(species, 0) + w
        species_levels.setdefault(species, set()).add(level)

    result = []
    for sp, w in sorted(species_weight.items(), key=lambda x: -x[1]):
        lvls = sorted(species_levels[sp])
        level_str = str(lvls[0]) if len(lvls) == 1 else f'{min(lvls)}-{max(lvls)}'
        pct = round(w / total_weight * 100, 1)
        result.append({'name': sp, 'pct': pct, 'level_str': level_str})
    return result


if __name__ == '__main__':
    print(f"Wild R/B: {len(WILD_BY_MAP_ID)} maps, Yellow: {len(WILD_BY_MAP_ID_Y)} maps")
    print(f"Super Rod R/B: {len(SUPER_ROD_BY_MAP_ID)}, Yellow: {len(SUPER_ROD_BY_MAP_ID_Y)}")
    # Show a few
    for mid in [12, 32, 33, 30]:
        d = WILD_BY_MAP_ID.get(mid, {})
        sr = SUPER_ROD_BY_MAP_ID.get(mid, [])
        print(f"\nmap_id={mid}: grass_rate={d.get('grass_rate',0)} water_rate={d.get('water_rate',0)}")
        if sr:
            print(f"  super_rod: {sr}")
