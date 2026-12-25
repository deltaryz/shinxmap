#!/usr/bin/env python3
"""
Pokemon Red ROM-based map renderer.

Reads map layouts, block definitions, and tile graphics directly from the
ROM binary. No emulator needed. Outputs:
  - PNG image of the full map (pixel art from ROM tile graphics)
  - PNG side-by-side comparison (pixel art + unicode)
  - JSON with all tile data, collision info, and unicode text
  - Unicode text preview to console

Usage:
  python3 render_map.py                     # List all available maps
  python3 render_map.py "Pallet Town"       # Render by name
  python3 render_map.py 0                   # Render by map ID
  python3 render_map.py "Pallet Town" --json-only   # JSON output only
  python3 render_map.py --all               # Render all maps (careful: 248 maps!)

Both the standalone renderer and play.py read from tile_dictionary.json
as the single source of truth for tile-to-unicode mappings.
"""

import argparse
import json
import struct
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# === Paths ===
ROM_PATH = Path(__file__).resolve().parent.parent / "pokemon_red.gb"
DICT_PATH = Path(__file__).parent / "map_tile_dictionary.json"
OUTPUT_DIR = Path(__file__).parent / "maps"
COMPARISON_DIR = Path(__file__).parent / "comparisons"

# === ROM Constants ===

# Tileset header table: 24 entries, 12 bytes each
# Format per entry:
#   byte 0:    bank number (shared for block defs and tile gfx)
#   bytes 1-2: pointer to block definitions (little-endian)
#   bytes 3-4: pointer to tile graphics (little-endian)
#   bytes 5-6: pointer to collision tile IDs (little-endian)
#   byte 7:    counter tile count (3 = has counter, 0 = none)
#   byte 8:    grass tile ID (0xFF = no grass in this tileset)
#   byte 9:    animation type
#   bytes 10-11: padding
TILESET_HEADER_OFFSET = 0xC7BE
TILESET_HEADER_SIZE = 12
NUM_TILESETS = 24

# Map header lookup tables
# MapHeaderBanks: 1 byte per map (bank number for the map header)
# MapHeaderPointers: 2 bytes per map (pointer within that bank)
MAP_HEADER_BANKS = 0xC23D
MAP_HEADER_POINTERS = 0x01AE
NUM_MAPS = 248

# Per-version ROM configs (offsets differ between Red/Blue and Yellow)
ROM_CONFIGS = {
    "red": {
        "TILESET_HEADER_OFFSET": 0xC7BE,
        "MAP_HEADER_BANKS":      0xC23D,
        "MAP_HEADER_POINTERS":   0x01AE,
        "NUM_MAPS":              248,
        # Hidden item table addresses (Red/Blue format):
        #   HiddenItemCoords: [map_id, y, x] * N, 0xFF
        #   HiddenEventMaps:  [map_id] * N, 0xFF  then [ptr] * N (separate pointer table)
        "HIDDEN_ITEM_COORDS":    0x0766B8,
        "HIDDEN_EVENT_MAPS":     0x046A40,
        "HIDDEN_EVENT_BANK":     0x046A40 // 0x4000,
        "HIDDEN_EVENT_FORMAT":   "rb",   # Red/Blue: separate map list + pointer table
    },
    "blue": {
        # Blue ROM is structurally identical to Red but some tables are offset by 1 byte.
        # Uses same pokered decomp; HiddenEventMaps is same address as Red.
        "TILESET_HEADER_OFFSET": 0xC7BE,
        "MAP_HEADER_BANKS":      0xC23D,
        "MAP_HEADER_POINTERS":   0x01AE,
        "NUM_MAPS":              248,
        "HIDDEN_ITEM_COORDS":    0x0766B9,  # 1 byte after Red's 0x0766B8
        "HIDDEN_EVENT_MAPS":     0x046A40,  # same as Red
        "HIDDEN_EVENT_BANK":     0x046A40 // 0x4000,
        "HIDDEN_EVENT_FORMAT":   "rb",
    },
    "yellow": {
        "TILESET_HEADER_OFFSET": 0x0C558,
        "MAP_HEADER_BANKS":      0xFC3E4,
        "MAP_HEADER_POINTERS":   0xFC1F2,
        "NUM_MAPS":              249,
        # Hidden item table addresses (Yellow format):
        #   HiddenItemCoords: [map_id, y, x] * N, 0xFF
        #   HiddenEventMaps:  [map_id, ptr_lo, ptr_hi] * N, 0xFF  (inline pointers, 3-byte stride)
        "HIDDEN_ITEM_COORDS":    0x075FAA,
        "HIDDEN_EVENT_MAPS":     0x0F268D,
        "HIDDEN_EVENT_BANK":     0x0F268D // 0x4000,
        "HIDDEN_EVENT_FORMAT":   "yellow",  # Yellow: inline map_id+ptr pairs
    },
}

# Tile/block constants
TILES_PER_TILESET = 192     # 0x00-0xBF
TILE_SIZE_BYTES = 16        # 8x8 pixels, 2bpp = 16 bytes
TILE_PX = 8                 # pixels per screen tile
BLOCK_SIZE = 16             # 4x4 screen tiles per block = 16 tile IDs
BLOCK_TILES_W = 4           # screen tiles wide per block
BLOCK_TILES_H = 4           # screen tiles tall per block
GAME_TILES_PER_BLOCK = 2    # game tiles per block dimension (block = 2x2 game tiles)

# GB palette (approximate grayscale)
PALETTE = [(255, 255, 255), (170, 170, 170), (85, 85, 85), (0, 0, 0)]

# Tileset ID -> dictionary name mapping
TILESET_NAMES = {
    0: "Overworld", 1: "RedsHouse", 2: "Mart_Pokecenter",
    3: "Forest", 4: "RedsHouse", 5: "Dojo_Gym",
    6: "Mart_Pokecenter", 7: "Dojo_Gym", 8: "House",
    9: "ForestGate_Museum_Gate", 10: "Underground",
    11: "Dojo_Gym", 12: "Dojo_Gym", 13: "Ship",
    14: "ShipPort", 15: "Cemetery", 16: "Interior",
    17: "Cavern", 18: "Lobby", 19: "Mansion",
    20: "Lab", 21: "Club", 22: "Facility", 23: "Plateau",
}

# Map ID -> human-readable name (imported from game_data.py)
from game_data import MAP_NAMES

# === Hidden Item Tables (Red/Blue ROM only) ===
# HiddenItemCoords: 3-byte entries (map_id, y, x), terminated by 0xFF
# Source: pokered data/events/hidden_item_coords.asm, engine/events/hidden_items.asm
HIDDEN_ITEM_COORDS_ADDR = 0x0766B8   # Red/Blue ROM absolute address
HIDDEN_EVENT_MAPS_ADDR  = 0x046A40   # Red/Blue ROM absolute address
HIDDEN_EVENTS_DATA_BANK = 0x046A40 // 0x4000  # Bank 17

import re as _re


def _load_item_names():
    """Load item ID -> name from pokered constants.
    Handles both `const` items and `add_tm`/`add_hm` macros.
    TM01 starts at 0xC9, HM01 starts at 0xC4."""
    item_names = {}
    val = 0
    for candidate in [
        Path(__file__).resolve().parent.parent / "pokered" / "constants" / "item_constants.asm",
        Path(__file__).resolve().parent.parent / "pokered_ref" / "item_constants.asm",
    ]:
        if not candidate.exists():
            continue
        with open(candidate) as f:
            for line in f:
                if _re.search(r'\bconst_def\b', line):
                    val = 0
                    continue
                m = _re.match(r'\s*const\s+(\w+)', line)
                if m:
                    item_names[val] = m.group(1)
                    val += 1
                    continue
                # HM items: add_hm MOVENAME ; $XX
                m_hm = _re.match(r'\s*add_hm\s+(\w+)\s*;\s*\$([0-9A-Fa-f]{2})', line)
                if m_hm:
                    item_id = int(m_hm.group(2), 16)
                    hm_num = item_id - 0xC4 + 1
                    friendly = m_hm.group(1).replace('_', ' ').title()
                    item_names[item_id] = f"HM{hm_num:02d} {friendly}"
                    continue
                # TM items: add_tm MOVENAME ; $XX
                m_tm = _re.match(r'\s*add_tm\s+(\w+)\s*;\s*\$([0-9A-Fa-f]{2})', line)
                if m_tm:
                    item_id = int(m_tm.group(2), 16)
                    tm_num = item_id - 0xC9 + 1
                    friendly = m_tm.group(1).replace('_', ' ').title()
                    item_names[item_id] = f"TM{tm_num:02d} {friendly}"
        break
    return item_names


def get_hidden_items_for_map(rom, map_id, cfg=None):
    """Return list of (y, x, item_name) for hidden items in this map.
    Supports Red/Blue and Yellow via cfg. Defaults to Red/Blue if cfg is None."""
    if cfg is None:
        cfg = ROM_CONFIGS["red"]
    item_names = _load_item_names()

    # Collect hidden item coords for this map
    coords = []
    pos = cfg["HIDDEN_ITEM_COORDS"]
    while pos + 3 <= len(rom) and rom[pos] != 0xFF:
        m, y, x = rom[pos], rom[pos+1], rom[pos+2]
        if m == map_id:
            coords.append((y, x))
        pos += 3
    if not coords:
        return []

    data_bank = cfg["HIDDEN_EVENT_BANK"]
    fmt = cfg["HIDDEN_EVENT_FORMAT"]
    hem_pos = cfg["HIDDEN_EVENT_MAPS"]

    event_items = {}
    if fmt == "rb":
        # Red/Blue: separate map list then pointer table
        maps_in_order = []
        pos2 = hem_pos
        while pos2 < len(rom) and rom[pos2] != 0xFF:
            maps_in_order.append(rom[pos2])
            pos2 += 1
        pos2 += 1  # skip terminator
        if map_id not in maps_in_order:
            return [(y, x, "???") for y, x in coords]
        map_idx = maps_in_order.index(map_id)
        ptr = struct.unpack_from("<H", rom, pos2 + map_idx * 2)[0]
        abs_addr = bank_addr(data_bank, ptr)
        ep = abs_addr
        while ep + 6 <= len(rom) and rom[ep] != 0xFF:
            ey, ex, arg = rom[ep], rom[ep+1], rom[ep+2]
            event_items[(ey, ex)] = item_names.get(arg, f"ITEM_{arg:02X}")
            ep += 6
    else:
        # Yellow: inline [map_id, ptr_lo, ptr_hi] 3-byte entries
        pos2 = hem_pos
        found = False
        while pos2 + 3 <= len(rom) and rom[pos2] != 0xFF:
            mid = rom[pos2]
            ptr = struct.unpack_from("<H", rom, pos2+1)[0]
            if mid == map_id:
                abs_addr = bank_addr(data_bank, ptr)
                ep = abs_addr
                while ep + 6 <= len(rom) and rom[ep] != 0xFF:
                    ey, ex, arg = rom[ep], rom[ep+1], rom[ep+2]
                    event_items[(ey, ex)] = item_names.get(arg, f"ITEM_{arg:02X}")
                    ep += 6
                found = True
                break
            pos2 += 3
        if not found:
            return [(y, x, "???") for y, x in coords]

    return [(y, x, event_items.get((y, x), "???")) for y, x in coords]



def get_visible_items_for_map(rom, map_id, cfg=None):
    """Return list of (y, x, item_name) for visible item balls in this map.
    These are SPRITE_POKE_BALL object_events — the pokeball sprites players walk up to.
    Supports Red/Blue and Yellow via cfg (same map header format for both).
    """
    if cfg is None:
        cfg = ROM_CONFIGS["red"]
    item_names = _load_item_names()

    banks_off = cfg["MAP_HEADER_BANKS"]
    ptrs_off  = cfg["MAP_HEADER_POINTERS"]
    bank      = rom[banks_off + map_id]
    ptr       = struct.unpack_from("<H", rom, ptrs_off + map_id * 2)[0]
    hdr_addr  = bank_addr(bank, ptr)

    # Skip to object pointer: 10 bytes of fixed header + 11 bytes per connection
    conn_byte = rom[hdr_addr + 9]
    num_conns = bin(conn_byte).count('1')
    obj_ptr   = struct.unpack_from("<H", rom, hdr_addr + 10 + num_conns * 11)[0]
    obj_addr  = bank_addr(bank, obj_ptr)

    p = obj_addr + 1  # skip border block

    # Skip warps (4 bytes each)
    num_warps = rom[p]; p += 1
    p += num_warps * 4

    # Skip signs/bg_events (3 bytes each)
    num_signs = rom[p]; p += 1
    p += num_signs * 3

    # Parse object_events
    num_objects = rom[p]; p += 1

    SPRITE_POKE_BALL = 0x3d
    ITEM_FLAG  = 0x80
    TRAINER_FLAG = 0x40
    items = []
    for _ in range(num_objects):
        sprite    = rom[p]
        y         = rom[p + 1] - 4
        x         = rom[p + 2] - 4
        text_byte = rom[p + 5]
        is_item    = bool(text_byte & ITEM_FLAG)
        is_trainer = bool(text_byte & TRAINER_FLAG)
        if is_item:
            item_id = rom[p + 6]
            # All visible item pickups use ITEM_FLAG regardless of sprite ID
            # (Yellow uses 0x47 for SPRITE_POKE_BALL vs 0x3d in R/B)
            items.append((y, x, item_names.get(item_id, f"ITEM_{item_id:02X}")))
            p += 7
        elif is_trainer:
            p += 8
        else:
            p += 6
    return items



def get_trainers_for_map(rom, map_id, cfg=None):
    """Return list of (y, x, movement, direction, view_tiles) for trainer object events.

    Object event binary format (from macros/scripts/maps.asm object_event macro):
      byte 0: sprite_id
      byte 1: y + 4
      byte 2: x + 4
      byte 3: movement type  (WALK=0xFE, STAY=0xFF)
      byte 4: direction/range (DOWN=0xD0, UP=0xD1, LEFT=0xD2, RIGHT=0xD3,
                                NONE=0xFF, UP_DOWN=0x01, LEFT_RIGHT=0x02, ANY_DIR=0x00)
      byte 5: TRAINER_FLAG(0x40) | text_id  (for trainers)
      byte 6: trainer class id
      byte 7: trainer number

    View range is read from the trainer header in ROM:
      - Map header at hdr_addr+5: in-bank TextPointers ptr (2 bytes LE)
      - TextPointers[(text_id-1)*2]: in-bank ptr to trainer text script
      - Script: TX_START_ASM(0x08), ld hl(0x21), lo, hi -> trainer header addr
      - Trainer header byte 1: view_range << 4 (tiles * 16 pixels)
      - view_tiles = rom[trainer_hdr + 1] >> 4

    Map header layout (hdr_addr offsets):
      +0: tileset, +1: height, +2: width
      +3-4: Blocks ptr, +5-6: TextPointers ptr, +7-8: Script ptr
      +9: connections byte, +10: object ptr start (+ 11 bytes per connection)

    Same binary format in Red, Blue, and Yellow (identical map header / script structure).
    """
    if cfg is None:
        cfg = ROM_CONFIGS["red"]

    banks_off = cfg["MAP_HEADER_BANKS"]
    ptrs_off  = cfg["MAP_HEADER_POINTERS"]
    bank      = rom[banks_off + map_id]
    ptr       = struct.unpack_from("<H", rom, ptrs_off + map_id * 2)[0]
    hdr_addr  = bank_addr(bank, ptr)

    # TextPointers in-bank ptr is at hdr_addr+5 (same bank as map header)
    text_ptr_in_bank = struct.unpack_from("<H", rom, hdr_addr + 5)[0]
    text_ptr_abs = bank_addr(bank, text_ptr_in_bank)

    # Skip to object pointer
    conn_byte = rom[hdr_addr + 9]
    num_conns = bin(conn_byte).count('1')
    obj_ptr   = struct.unpack_from("<H", rom, hdr_addr + 10 + num_conns * 11)[0]
    obj_addr  = bank_addr(bank, obj_ptr)

    p = obj_addr + 1  # skip border block
    num_warps = rom[p]; p += 1
    p += num_warps * 4
    num_signs = rom[p]; p += 1
    p += num_signs * 3
    num_objects = rom[p]; p += 1

    ITEM_FLAG    = 0x80
    TRAINER_FLAG = 0x40
    TX_START_ASM = 0x08  # text_asm opcode (constants/text_constants.asm)
    trainers = []

    for _ in range(num_objects):
        movement  = rom[p + 3]  # WALK=0xFE, STAY=0xFF
        direction = rom[p + 4]  # DOWN=0xD0, UP=0xD1, LEFT=0xD2, RIGHT=0xD3, NONE=0xFF
        text_byte = rom[p + 5]
        y         = rom[p + 1] - 4
        x         = rom[p + 2] - 4
        is_item    = bool(text_byte & ITEM_FLAG)
        is_trainer = bool(text_byte & TRAINER_FLAG) and not is_item

        if is_item:
            p += 7
        elif is_trainer:
            text_id = text_byte & ~TRAINER_FLAG  # strip flag, get 1-indexed text pointer id

            # Read view range from trainer header via text pointer chain
            view_tiles = 3  # default fallback
            try:
                tp_off = text_ptr_abs + (text_id - 1) * 2
                script_in_bank = struct.unpack_from("<H", rom, tp_off)[0]
                script_abs = bank_addr(bank, script_in_bank)
                # Script: TX_START_ASM(0x08), then ld hl(0x21) lo hi -> trainer header addr
                if rom[script_abs] == TX_START_ASM and rom[script_abs + 1] == 0x21:
                    hdr_in_bank = struct.unpack_from("<H", rom, script_abs + 2)[0]
                    hdr_abs = bank_addr(bank, hdr_in_bank)
                    view_tiles = rom[hdr_abs + 1] >> 4  # stored as view_range << 4
            except Exception:
                pass

            trainer_class_id = rom[p + 6] - 200  # OPP_* value: subtract OPP_ID_OFFSET(200) to get 1-indexed class id
            trainer_num      = rom[p + 7]   # byte 7: trainer number (1-indexed)
            trainers.append((y, x, movement, direction, view_tiles, trainer_class_id, trainer_num))
            p += 8
        else:
            p += 6

    return trainers


# === ROM Reading Utilities ===

def detect_rom_version(rom_bytes):
    """Detect Gen 1 ROM version from the game title in the ROM header.

    GB ROM header title is at 0x134, up to 15 bytes, null-padded.
    Returns 'red', 'blue', or 'yellow'.
    Raises ValueError if the ROM is unrecognized.
    """
    title = rom_bytes[0x134:0x143].decode('ascii', errors='replace').rstrip('\x00').upper().strip()
    if 'YELLOW' in title:
        return 'yellow'
    elif 'RED' in title:
        return 'red'
    elif 'BLUE' in title:
        return 'blue'
    else:
        raise ValueError(f"Unrecognized Gen 1 ROM title: {repr(title)}")

def read_rom():
    """Read the entire ROM into memory."""
    with open(ROM_PATH, "rb") as f:
        return f.read()


def bank_addr(bank, ptr):
    """Convert bank:pointer to absolute ROM address."""
    if bank == 0:
        return ptr
    return bank * 0x4000 + (ptr - 0x4000)


# === Tileset Data ===

def get_tileset_header(rom, tileset_id, cfg=None):
    """Read a tileset header from ROM. Returns dict with addresses.

    Tileset header layout (12 bytes):
      byte 0:    bank
      bytes 1-2: block definitions pointer
      bytes 3-4: tile graphics pointer
      bytes 5-6: collision tile IDs pointer
      bytes 7-9: counter tiles (3 bytes)
      byte 10:   grass tile ID (0xFF = none)
      byte 11:   animation type
    """
    ts_offset = cfg["TILESET_HEADER_OFFSET"] if cfg else TILESET_HEADER_OFFSET
    hdr = ts_offset + tileset_id * TILESET_HEADER_SIZE
    bank = rom[hdr]
    block_def_ptr = struct.unpack_from("<H", rom, hdr + 1)[0]
    gfx_ptr = struct.unpack_from("<H", rom, hdr + 3)[0]
    coll_ptr = struct.unpack_from("<H", rom, hdr + 5)[0]
    grass_tile = rom[hdr + 10]  # byte 10, NOT byte 8 (which is counter tile 2)
    return {
        "bank": bank,
        "block_defs_addr": bank_addr(bank, block_def_ptr),
        "gfx_addr": bank_addr(bank, gfx_ptr),
        "collision_addr": coll_ptr,  # collision is in bank 0
        "grass_tile": grass_tile if grass_tile != 0xFF else None,
    }


def get_collision_tiles(rom, tileset_id):
    """Get set of walkable tile IDs for a tileset.
    Collision data is a list of tile IDs terminated by 0xFF."""
    hdr = get_tileset_header(rom, tileset_id)
    addr = hdr["collision_addr"]
    walkable = set()
    for i in range(256):
        tile = rom[addr + i]
        if tile == 0xFF:
            break
        walkable.add(tile)
    return walkable


def get_block_definition(rom, tileset_header, block_id):
    """Read a single block definition (4x4 screen tile IDs).
    Returns a 4x4 list of tile IDs."""
    addr = tileset_header["block_defs_addr"] + block_id * BLOCK_SIZE
    tiles = []
    for row in range(BLOCK_TILES_H):
        row_tiles = []
        for col in range(BLOCK_TILES_W):
            row_tiles.append(rom[addr + row * BLOCK_TILES_W + col])
        tiles.append(row_tiles)
    return tiles


# === Map Data ===

def get_map_header(rom, map_id, cfg=None):
    """Read a map header from ROM. Returns dict with map properties."""
    banks_off = cfg["MAP_HEADER_BANKS"] if cfg else MAP_HEADER_BANKS
    ptrs_off  = cfg["MAP_HEADER_POINTERS"] if cfg else MAP_HEADER_POINTERS
    bank = rom[banks_off + map_id]
    ptr = struct.unpack_from("<H", rom, ptrs_off + map_id * 2)[0]
    addr = bank_addr(bank, ptr)

    tileset_id = rom[addr]
    height = rom[addr + 1]   # in blocks
    width = rom[addr + 2]    # in blocks
    block_data_ptr = struct.unpack_from("<H", rom, addr + 3)[0]
    block_data_addr = bank_addr(bank, block_data_ptr)

    return {
        "map_id": map_id,
        "name": MAP_NAMES.get(map_id, f"Map {map_id}"),
        "tileset_id": tileset_id,
        "tileset_name": TILESET_NAMES.get(tileset_id, f"Tileset_{tileset_id}"),
        "width_blocks": width,
        "height_blocks": height,
        "width_game_tiles": width * GAME_TILES_PER_BLOCK,
        "height_game_tiles": height * GAME_TILES_PER_BLOCK,
        "width_screen_tiles": width * BLOCK_TILES_W,
        "height_screen_tiles": height * BLOCK_TILES_H,
        "block_data_addr": block_data_addr,
    }


def get_map_blocks(rom, map_header):
    """Read the block grid for a map. Returns 2D list of block IDs."""
    addr = map_header["block_data_addr"]
    w = map_header["width_blocks"]
    h = map_header["height_blocks"]
    grid = []
    for row in range(h):
        row_blocks = []
        for col in range(w):
            row_blocks.append(rom[addr + row * w + col])
        grid.append(row_blocks)
    return grid


def expand_blocks_to_screen_tiles(rom, map_header, block_grid, tileset_header):
    """Expand a block grid into the full screen-tile grid.
    Each block is 4x4 screen tiles, so a WxH block grid becomes (W*4)x(H*4) screen tiles."""
    h_blocks = map_header["height_blocks"]
    w_blocks = map_header["width_blocks"]
    h_tiles = h_blocks * BLOCK_TILES_H
    w_tiles = w_blocks * BLOCK_TILES_W

    tile_grid = [[0] * w_tiles for _ in range(h_tiles)]

    for br in range(h_blocks):
        for bc in range(w_blocks):
            block_id = block_grid[br][bc]
            block_def = get_block_definition(rom, tileset_header, block_id)
            for tr in range(BLOCK_TILES_H):
                for tc in range(BLOCK_TILES_W):
                    tile_grid[br * BLOCK_TILES_H + tr][bc * BLOCK_TILES_W + tc] = block_def[tr][tc]

    return tile_grid


# === Map Tile Resolution ===

def collapse_to_game_tiles(screen_tile_grid, tileset_name, tile_dict):
    """Resolve screen-tile grid to map-tile grid.
    Each 2x2 group of sub-tiles = 1 map tile.
    Looks up the (TL,TR,BL,BR) sub-tile combo in the map-tile dictionary
    to get the single character for that map tile."""
    ts_data = tile_dict.get(tileset_name, {})
    h = len(screen_tile_grid)
    w = len(screen_tile_grid[0]) if h > 0 else 0

    game_h = h // 2
    game_w = w // 2
    result = []

    for gr in range(game_h):
        row = []
        for gc in range(game_w):
            tl = screen_tile_grid[gr * 2][gc * 2]
            tr = screen_tile_grid[gr * 2][gc * 2 + 1]
            bl = screen_tile_grid[gr * 2 + 1][gc * 2]
            br = screen_tile_grid[gr * 2 + 1][gc * 2 + 1]
            key = f"(0x{tl:02X},0x{tr:02X},0x{bl:02X},0x{br:02X})"
            entry = ts_data.get(key, {})
            char = entry.get("char", "?")
            name = entry.get("name", "")
            walkable = entry.get("walkable", False)
            row.append({
                "tile_id": tl,  # keep TL as reference ID
                "char": char,
                "name": name,
                "walkable": walkable,
            })
        result.append(row)

    return result


# === Rendering ===

def decode_tile_to_image(rom, addr):
    """Decode a 2bpp 8x8 tile into a PIL Image."""
    img = Image.new("RGB", (TILE_PX, TILE_PX))
    for row in range(8):
        lo = rom[addr + row * 2]
        hi = rom[addr + row * 2 + 1]
        for bit in range(7, -1, -1):
            pixel = ((hi >> bit) & 1) << 1 | ((lo >> bit) & 1)
            img.putpixel((7 - bit, row), PALETTE[pixel])
    return img


def render_map_pixel(rom, map_header, screen_tile_grid, tileset_header, scale=2):
    """Render the full map as a pixel-art PNG from ROM tile graphics."""
    h = len(screen_tile_grid)
    w = len(screen_tile_grid[0])
    img = Image.new("RGB", (w * TILE_PX * scale, h * TILE_PX * scale), (40, 40, 40))

    # Cache decoded tiles
    tile_cache = {}
    gfx_addr = tileset_header["gfx_addr"]

    for r in range(h):
        for c in range(w):
            tile_id = screen_tile_grid[r][c]
            if tile_id not in tile_cache:
                tile_addr = gfx_addr + tile_id * TILE_SIZE_BYTES
                tile_img = decode_tile_to_image(rom, tile_addr)
                if scale > 1:
                    tile_img = tile_img.resize(
                        (TILE_PX * scale, TILE_PX * scale), Image.NEAREST
                    )
                tile_cache[tile_id] = tile_img
            img.paste(tile_cache[tile_id], (c * TILE_PX * scale, r * TILE_PX * scale))

    return img


def render_unicode_image(game_tile_grid, label="", font_size=16):
    """Render the unicode game-tile grid as a PNG image."""
    try:
        font = ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", font_size
        )
    except Exception:
        font = ImageFont.load_default()

    lines = []
    for row in game_tile_grid:
        lines.append("".join(t["char"] for t in row))

    line_height = font_size + 4
    padding = 12

    # Measure text width
    dummy = Image.new("RGB", (1, 1))
    draw = ImageDraw.Draw(dummy)
    max_w = max(
        (draw.textbbox((0, 0), line, font=font)[2] for line in lines), default=100
    )

    text_h = line_height * len(lines)
    img = Image.new(
        "RGB",
        (max_w + padding * 2, text_h + padding * 2),
        (25, 25, 35),
    )
    draw = ImageDraw.Draw(img)
    y = padding
    for line in lines:
        draw.text((padding, y), line, font=font, fill=(180, 240, 180))
        y += line_height

    return img


def make_comparison(pixel_img, unicode_img, label, output_path):
    """Create a side-by-side comparison: pixel art + unicode render."""
    try:
        label_font = ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18
        )
    except Exception:
        label_font = ImageFont.load_default()

    # Scale to same height
    target_h = max(pixel_img.height, unicode_img.height, 300)

    pw = int(pixel_img.width * target_h / pixel_img.height)
    pixel_scaled = pixel_img.resize((pw, target_h), Image.NEAREST)

    uw = int(unicode_img.width * target_h / unicode_img.height)
    unicode_scaled = unicode_img.resize((uw, target_h), Image.NEAREST)

    gap = 20
    hdr_h = 40
    total_w = pw + gap + uw
    combined = Image.new("RGB", (total_w, target_h + hdr_h), (15, 15, 20))
    draw = ImageDraw.Draw(combined)

    draw.text((10, 10), label, font=label_font, fill=(255, 255, 255))

    # Sub-labels
    try:
        sub_font = ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14
        )
    except Exception:
        sub_font = label_font
    draw.text((pw // 2 - 30, 10), "Pixel Art", font=sub_font, fill=(200, 200, 255))
    draw.text(
        (pw + gap + uw // 2 - 25, 10), "Unicode", font=sub_font, fill=(180, 240, 180)
    )

    combined.paste(pixel_scaled, (0, hdr_h))
    combined.paste(unicode_scaled, (pw + gap, hdr_h))
    combined.save(str(output_path))
    return output_path


# === JSON Export ===

def export_map_json(map_header, game_tile_grid, output_path):
    """Export map data as JSON with all fields."""
    # Build unicode text lines
    unicode_lines = []
    for row in game_tile_grid:
        unicode_lines.append("".join(t["char"] for t in row))

    data = {
        "map_id": map_header["map_id"],
        "name": map_header["name"],
        "tileset_id": map_header["tileset_id"],
        "tileset_name": map_header["tileset_name"],
        "width": map_header["width_game_tiles"],
        "height": map_header["height_game_tiles"],
        "unicode_text": unicode_lines,
        "tiles": [],
    }

    for r, row in enumerate(game_tile_grid):
        for c, tile in enumerate(row):
            data["tiles"].append({
                "x": c,
                "y": r,
                "id": tile["tile_id"],
                "char": tile["char"],
                "name": tile["name"],
                "walkable": tile["walkable"],
            })

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return output_path


# === Main ===

def list_maps(rom, cfg=None):
    """Print all available maps."""
    num_maps  = cfg["NUM_MAPS"] if cfg else NUM_MAPS
    banks_off = cfg["MAP_HEADER_BANKS"] if cfg else MAP_HEADER_BANKS
    print(f"{'ID':>4}  {'Name':<30}  {'Tileset':<25}  {'Size (game tiles)'}")
    print("-" * 90)
    for map_id in range(num_maps):
        bank = rom[banks_off + map_id]
        if bank == 0:
            continue
        try:
            mh = get_map_header(rom, map_id, cfg=cfg)
            if mh["width_blocks"] == 0 or mh["height_blocks"] == 0:
                continue
            ts_name = mh["tileset_name"]
            size = f"{mh['width_game_tiles']}x{mh['height_game_tiles']}"
            print(f"{map_id:>4}  {mh['name']:<30}  {ts_name:<25}  {size}")
        except Exception:
            continue


def render_map(rom, map_id, tile_dict, json_only=False, pixel_scale=2, cfg=None):
    """Render a single map. Returns paths to generated files."""
    OUTPUT_DIR.mkdir(exist_ok=True)
    COMPARISON_DIR.mkdir(exist_ok=True)

    mh = get_map_header(rom, map_id, cfg=cfg)
    ts_header = get_tileset_header(rom, mh["tileset_id"], cfg=cfg)
    ts_name = mh["tileset_name"]
    map_name = mh["name"]
    safe_name = map_name.lower().replace(" ", "_").replace("'", "").replace("/", "_")

    print(f"Rendering: {map_name} (ID {map_id})")
    print(f"  Tileset: {ts_name} (ID {mh['tileset_id']})")
    print(f"  Size: {mh['width_blocks']}x{mh['height_blocks']} blocks "
          f"= {mh['width_game_tiles']}x{mh['height_game_tiles']} game tiles")

    # 1. Read block grid
    block_grid = get_map_blocks(rom, mh)

    # 2. Expand to screen tiles
    screen_tiles = expand_blocks_to_screen_tiles(rom, mh, block_grid, ts_header)

    # 3. Collapse to game tiles (1 char per game tile)
    game_tiles = collapse_to_game_tiles(screen_tiles, ts_name, tile_dict)

    # 4. Print unicode preview
    print(f"\n  Unicode preview ({mh['width_game_tiles']}x{mh['height_game_tiles']}):")
    for row in game_tiles:
        line = "".join(t["char"] for t in row)
        print(f"    {line}")

    # 5. Export JSON (always)
    json_path = OUTPUT_DIR / f"{safe_name}.json"
    export_map_json(mh, game_tiles, json_path)
    print(f"\n  JSON: {json_path}")

    if json_only:
        return {"json": json_path}

    # 6. Render pixel art PNG
    pixel_img = render_map_pixel(rom, mh, screen_tiles, ts_header, scale=pixel_scale)
    pixel_path = COMPARISON_DIR / f"rom_{safe_name}_pixels.png"
    pixel_img.save(str(pixel_path))
    print(f"  Pixel PNG: {pixel_path}")

    # 7. Render unicode PNG
    unicode_img = render_unicode_image(game_tiles, label=map_name)

    # 8. Side-by-side comparison
    label = f"{map_name} - {ts_name} [{mh['width_game_tiles']}x{mh['height_game_tiles']}]"
    comparison_path = COMPARISON_DIR / f"rom_{safe_name}.png"
    make_comparison(pixel_img, unicode_img, label, comparison_path)
    print(f"  Comparison: {comparison_path}")

    return {
        "json": json_path,
        "pixel": pixel_path,
        "comparison": comparison_path,
    }


def find_map_by_name(rom, name, cfg=None):
    """Find a map ID by name (case-insensitive partial match)."""
    name_lower = name.lower()
    matches = []
    for map_id, map_name in MAP_NAMES.items():
        if map_name.lower() == name_lower:
            return map_id  # exact match
        if name_lower in map_name.lower():
            matches.append((map_id, map_name))
    if len(matches) == 1:
        return matches[0][0]
    if len(matches) > 1:
        print(f"Multiple matches for '{name}':")
        for mid, mname in matches:
            print(f"  {mid}: {mname}")
        print("Use the map ID number for an exact match.")
        sys.exit(1)
    return None


def main():
    parser = argparse.ArgumentParser(description="Pokemon Red ROM-based map renderer")
    parser.add_argument("map", nargs="?", help="Map name or ID number")
    parser.add_argument("--list", action="store_true", help="List all maps")
    parser.add_argument("--all", action="store_true", help="Render all maps")
    parser.add_argument("--json-only", action="store_true", help="JSON output only (no PNGs)")
    parser.add_argument("--scale", type=int, default=2, help="Pixel art scale (default: 2)")
    args = parser.parse_args()

    rom = read_rom()
    with open(DICT_PATH, encoding="utf-8") as f:
        tile_dict = json.load(f)

    if args.list or (args.map is None and not args.all):
        list_maps(rom)
        return

    if args.all:
        rendered = 0
        for map_id in range(NUM_MAPS):
            bank = rom[MAP_HEADER_BANKS + map_id]
            if bank == 0:
                continue
            try:
                mh = get_map_header(rom, map_id)
                if mh["width_blocks"] == 0 or mh["height_blocks"] == 0:
                    continue
                render_map(rom, map_id, tile_dict, json_only=args.json_only, pixel_scale=args.scale)
                rendered += 1
                print()
            except Exception as e:
                print(f"  Error on map {map_id}: {e}")
        print(f"Rendered {rendered} maps.")
        return

    # Single map
    try:
        map_id = int(args.map)
    except ValueError:
        map_id = find_map_by_name(rom, args.map)
        if map_id is None:
            print(f"No map found matching '{args.map}'")
            sys.exit(1)

    render_map(rom, map_id, tile_dict, json_only=args.json_only, pixel_scale=args.scale)


if __name__ == "__main__":
    main()
