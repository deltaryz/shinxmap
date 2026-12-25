#!/usr/bin/env python3
"""
Render a Gen 1 map PNG with encounter tables for all three ROMs alongside it.

Usage:
  python3 map_encounters.py "Route 1"
  python3 map_encounters.py "Viridian Forest" --scale 3
  python3 map_encounters.py --list

Output: comparisons/rom_<name>_encounters.png
"""

import sys
import argparse
import json
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR   = Path(__file__).resolve().parent
ROOT         = SCRIPT_DIR.parent               # ROMs, pokered/ and pokeyellow/ are in the repo root
ROM_FONT     = SCRIPT_DIR / "rom_font.png"       # 128x64, mode 1 (pokered source)
ROM_FONT_EX  = SCRIPT_DIR / "rom_font_extra.png" # 128x16, mode L (pokered source)

POKERED_MAPS_DIR  = ROOT / "pokered/maps"
POKEYELLOW_MAPS_DIR = ROOT / "pokeyellow/maps"

def _blk_hash(path):
    try:
        return hashlib.md5(path.read_bytes()).hexdigest()
    except Exception:
        return None

# Maps where blk files technically differ but the difference is cosmetically invisible
LAYOUT_SAME_EXCEPTIONS = {"Route4"}

def maps_differ_rb_yellow(map_name):
    """Return True if the R/B and Yellow .blk files for this map differ."""
    if map_name in LAYOUT_SAME_EXCEPTIONS:
        return False
    fname = map_name.replace(" ", "") + ".blk"
    rb_hash = _blk_hash(POKERED_MAPS_DIR / fname)
    y_hash = _blk_hash(POKEYELLOW_MAPS_DIR / fname)
    if rb_hash is None or y_hash is None:
        return False
    return rb_hash != y_hash

sys.path.insert(0, str(SCRIPT_DIR))

from old_map_render import (
    read_rom, find_map_by_name,
    get_map_header, get_tileset_header,
    expand_blocks_to_screen_tiles, get_map_blocks,
    render_map_pixel, DICT_PATH, COMPARISON_DIR,
    ROM_CONFIGS, get_hidden_items_for_map, get_visible_items_for_map, get_trainers_for_map, detect_rom_version,
)
try:
    from trainer_reader import get_trainer_class_name, get_trainer_party
    TRAINER_READER_OK = True
except Exception:
    TRAINER_READER_OK = False

from encounter_reader import (
    load_pokemon_names, load_catch_rates,
    find_encounter_tables, summarize_table,
    ROUTES, ROM_FILES,
)
from wild_data import (
    WILD_BY_MAP_ID, WILD_BY_MAP_ID_Y,
    SUPER_ROD_BY_MAP_ID, SUPER_ROD_BY_MAP_ID_Y,
    OLD_ROD, GOOD_ROD, summarize_pairs,
)
from game_data import YELLOW_ONLY_MAPS

PANEL_BG  = (20, 20, 30)
PANEL_FG  = (220, 220, 220)
HDR_FG    = (255, 220, 60)
C_SPECIES = (140, 200, 255)
C_PCT     = (180, 255, 180)
C_LEVEL   = (255, 180, 140)
C_CATCH   = (200, 180, 255)
DIVIDER   = (60, 60, 80)
NO_FG     = (160, 100, 100)

VER_COLORS = {
    "red":    (255, 110, 110),
    "blue":   (110, 160, 255),
    "yellow": (255, 220, 60),
}
SEC_FG    = (255, 255, 255)   # section header text
C_ROD     = (180, 255, 220)   # fishing species color

LINE_H = 26
PAD    = 12
COL_W  = [148, 44, 72, 56]

# ── SGB Palette data ──────────────────────────────────────────────────────────
# From pokered data/sgb/sgb_palettes.asm
# Colors are 5-bit RGB (0-31), 4 colors per palette (GB pixel 0=lightest → 3=darkest)

def _c(r, g, b):
    """Convert 5-bit SGB RGB to 8-bit."""
    return (round(r * 255 / 31), round(g * 255 / 31), round(b * 255 / 31))

SGB_PALETTES = {
    "PAL_ROUTE":    [_c(31,29,31), _c(21,28,11), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_PALLET":   [_c(31,29,31), _c(25,28,27), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_VIRIDIAN": [_c(31,29,31), _c(17,26, 3), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_PEWTER":   [_c(31,29,31), _c(23,25,16), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_CERULEAN": [_c(31,29,31), _c(17,20,30), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_LAVENDER": [_c(31,29,31), _c(27,20,27), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_VERMILION":[_c(31,29,31), _c(30,18, 0), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_CELADON":  [_c(31,29,31), _c(16,30,22), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_FUCHSIA":  [_c(31,29,31), _c(31,15,22), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_CINNABAR": [_c(31,29,31), _c(26,10, 6), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_INDIGO":   [_c(31,29,31), _c(22,14,24), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_SAFFRON":  [_c(31,29,31), _c(27,27, 3), _c(20,26,31), _c( 3, 2, 2)],
    "PAL_CAVE":     [_c(31,29,31), _c(21,14, 9), _c(18,24,22), _c( 3, 2, 2)],
    "PAL_GRAYMON":  [_c(31,29,31), _c(26,21,22), _c(15,15,18), _c( 3, 2, 2)],
}

# Town map IDs (from pokered constants/map_constants.asm)
_TOWN_PAL = {
    0x00: "PAL_PALLET",
    0x01: "PAL_VIRIDIAN",
    0x02: "PAL_PEWTER",
    0x03: "PAL_CERULEAN",
    0x04: "PAL_LAVENDER",
    0x05: "PAL_VERMILION",
    0x06: "PAL_CELADON",
    0x07: "PAL_FUCHSIA",
    0x08: "PAL_CINNABAR",
    0x09: "PAL_INDIGO",
    0x0A: "PAL_SAFFRON",
    # Interior maps: inherit palette from parent outdoor map (wLastMap logic)
    # SS Anne (0x5F-0x68) -> parent: Vermilion City (0x05)
    0x5F: "PAL_VERMILION",  # SS Anne 1F
    0x60: "PAL_VERMILION",  # SS Anne 2F
    0x61: "PAL_VERMILION",  # SS Anne 3F
    0x62: "PAL_VERMILION",  # SS Anne B1F
    0x63: "PAL_VERMILION",  # SS Anne Bow
    0x64: "PAL_VERMILION",  # SS Anne Kitchen
    0x65: "PAL_VERMILION",  # SS Anne Captain's Room
    0x66: "PAL_VERMILION",  # SS Anne 1F Rooms
    0x67: "PAL_VERMILION",  # SS Anne 2F Rooms
    0x68: "PAL_VERMILION",  # SS Anne B1F Rooms
}
_NUM_CITY_MAPS = 0x0B  # map IDs 0x00-0x0A are towns
_TILESET_CAVERN   = 17
_TILESET_CEMETERY = 15


def get_sgb_palette_name(map_id, tileset_id):
    """Return the SGB palette name for a given map/tileset combo."""
    if tileset_id == _TILESET_CEMETERY:
        return "PAL_GRAYMON"
    if tileset_id == _TILESET_CAVERN:
        return "PAL_CAVE"
    return _TOWN_PAL.get(map_id, "PAL_ROUTE")


def apply_sgb_palette(img, palette_name):
    """
    Remap a grayscale GB image to SGB colors.
    Input image uses GB grayscale: 255=white(color0), 170=lgray(1), 85=dgray(2), 0=black(3).
    """
    palette = SGB_PALETTES.get(palette_name, SGB_PALETTES["PAL_ROUTE"])
    arr = np.array(img.convert("RGB"))
    result = np.zeros_like(arr)
    for gray_val, color in zip([255, 170, 85, 0], palette):
        mask = arr[:, :, 0] == gray_val
        result[mask] = color
    return Image.fromarray(result.astype(np.uint8), "RGB")


# ── ROM font tile extraction ──────────────────────────────────────────────────
# Charmap codes:
#   font.png covers 0x80-0xFF (letters, numbers, punctuation)
#     tile_index = charmap_code - 0x80
#   font_extra.png covers 0x60-0x7F (box borders, special chars)
#     tile_index = charmap_code - 0x60
#   Box borders: ┌=0x79 ─=0x7A ┐=0x7B │=0x7C └=0x7D ┘=0x7E
TILE_SZ = 8  # native GB tile size

# Title bar colors (white box, black text — classic Pokemon Red dialog)
BOX_BG    = (255, 255, 255)
BOX_FG    = (  0,   0,   0)
BOX_OUTER = (  0,   0,   0)


def _extract_tile(font_path, tile_idx, scale, is_font_main):
    """Extract a single 8x8 tile from a font PNG and scale it up."""
    img = Image.open(font_path)
    arr = np.array(img)
    col = tile_idx % 16
    row = tile_idx // 16
    x, y = col * TILE_SZ, row * TILE_SZ
    patch = arr[y:y + TILE_SZ, x:x + TILE_SZ]

    if is_font_main:
        # mode 1: False=dark pixel (letter), True=light (background)
        gray = np.where(patch, 255, 0).astype(np.uint8)
    else:
        # mode L: 0=dark, 255=light
        gray = patch.astype(np.uint8)

    rgb = np.zeros((TILE_SZ, TILE_SZ, 3), dtype=np.uint8)
    dark = gray < 128
    rgb[dark]  = BOX_FG
    rgb[~dark] = BOX_BG

    tile_img = Image.fromarray(rgb, 'RGB')
    if scale != 1:
        tile_img = tile_img.resize((TILE_SZ * scale, TILE_SZ * scale), Image.NEAREST)
    return tile_img


def get_letter_tile(char, scale=2):
    """Get a scaled tile for an ASCII character using the ROM font."""
    c = char.upper()
    if 'A' <= c <= 'Z':
        code = 0x80 + (ord(c) - ord('A'))
    elif '0' <= c <= '9':
        code = 0xF6 + (ord(c) - ord('0'))
    elif c == ' ':
        return Image.new('RGB', (TILE_SZ * scale, TILE_SZ * scale), BOX_BG)
    elif c == "'":
        code = 0x70
    elif c == '.':
        code = 0xE8
    elif c == '(':
        code = 0x9A
    elif c == ')':
        code = 0x9B
    elif c == '/':
        code = 0xF3
    elif c == '-':
        code = 0xE3
    else:
        return Image.new('RGB', (TILE_SZ * scale, TILE_SZ * scale), BOX_BG)
    tile_idx = code - 0x80
    if tile_idx < 0 or tile_idx > 127 or not ROM_FONT.exists():
        return Image.new('RGB', (TILE_SZ * scale, TILE_SZ * scale), BOX_BG)
    return _extract_tile(ROM_FONT, tile_idx, scale, is_font_main=True)


def get_border_tile(char_code, scale=2):
    """Get a scaled tile for a box border character."""
    tile_idx = char_code - 0x60
    if tile_idx < 0 or tile_idx > 31 or not ROM_FONT_EX.exists():
        return Image.new('RGB', (TILE_SZ * scale, TILE_SZ * scale), BOX_BG)
    return _extract_tile(ROM_FONT_EX, tile_idx, scale, is_font_main=False)



def render_trainer_table(trainer_data_by_version, canvas_w):
    """
    Render a trainer party table panel.
    trainer_data_by_version: list of (version_label, trainers_list)
      where trainers_list = list of {'class_name': str, 'party': [{species,level,moves}]}
    Returns a PIL Image.
    """
    from PIL import ImageDraw as _ID
    PAD_ = 12
    LINE_ = 22
    SMALL_ = 18

    # Compute content height
    # Find the version with the most content for height calculation
    def _content_lines(tlist):
        n = 0
        for t in tlist:
            n += 1  # trainer class header
            for p in t['party']:
                n += 1  # species line
                if p['moves']:
                    n += 1  # moves line
            n += 1  # spacer
        return n

    max_lines = max((_content_lines(tl) for _, tl in trainer_data_by_version), default=0)
    h = PAD_ * 2 + LINE_ + 8 + max_lines * SMALL_ + PAD_
    h = max(h, 60)

    img = Image.new("RGB", (canvas_w, h), PANEL_BG)
    draw = _ID.Draw(img)
    fn_hdr   = get_font(16, bold=True)
    fn_name  = get_font(15, bold=True)
    fn_body  = get_font(14)
    fn_moves = get_font(13)

    # Section header
    y = PAD_
    draw.text((PAD_, y), "TRAINERS", font=fn_hdr, fill=HDR_FG)
    y += LINE_ + 4
    draw.line([(PAD_, y), (canvas_w - PAD_, y)], fill=DIVIDER)
    y += 8

    num_versions = len(trainer_data_by_version)
    col_w = (canvas_w - PAD_ * 2) // max(num_versions, 1)

    for vi, (ver_label, tlist) in enumerate(trainer_data_by_version):
        cx = PAD_ + vi * col_w
        cy = y
        if num_versions > 1:
            draw.text((cx, cy), ver_label, font=fn_body, fill=(160, 160, 180))
            cy += SMALL_ + 2

        if not tlist:
            draw.text((cx, cy), "(none)", font=fn_body, fill=NO_FG)
            continue

        for t in tlist:
            # Trainer class header
            draw.text((cx, cy), t['class_name'], font=fn_name, fill=(255, 200, 80))
            cy += SMALL_ + 1
            for p in t['party']:
                sp_str = f"  {p['species']:<12s} L{p['level']}"
                draw.text((cx, cy), sp_str, font=fn_body, fill=PANEL_FG)
                cy += SMALL_
                if p['moves']:
                    mv_str = "    " + "  ".join(p['moves'])
                    draw.text((cx, cy), mv_str, font=fn_moves, fill=(160, 200, 160))
                    cy += SMALL_
            cy += 4  # small gap between trainers

    return img

def render_title_bar(map_name, total_width, scale=3, subtitle=None):
    """
    Render a Pokemon Red-style title bar using actual ROM font/border tiles.
    Without subtitle: 3 tile rows (top border, text row, bottom border).
    With subtitle: 4 tile rows (top border, name row, subtitle row, bottom border).
    """
    tp = TILE_SZ * scale
    # Without subtitle: 5 rows (border, empty, title, empty, border)
    # With subtitle: 4 rows (border, title, subtitle, border)
    n_rows = 4 if subtitle else 5
    text_row = 1 if subtitle else 2
    bar_h = tp * n_rows

    bar = Image.new('RGB', (total_width, bar_h), BOX_OUTER)
    n_tiles_w = total_width // tp
    remainder = total_width - n_tiles_w * tp

    def paste_row(y_tile, left_code, fill_code, right_code):
        left  = get_border_tile(left_code,  scale)
        fill  = get_border_tile(fill_code,  scale)
        right = get_border_tile(right_code, scale)
        bar.paste(left,  (0, y_tile * tp))
        for i in range(1, n_tiles_w - 1):
            bar.paste(fill, (i * tp, y_tile * tp))
        bar.paste(right, ((n_tiles_w - 1) * tp, y_tile * tp))
        if remainder > 0:
            strip = fill.crop((0, 0, remainder, tp))
            bar.paste(strip, (n_tiles_w * tp, y_tile * tp))

    bottom_row = n_rows - 1
    paste_row(0, 0x79, 0x7A, 0x7B)          # top border
    paste_row(bottom_row, 0x7D, 0x7A, 0x7E) # bottom border

    # Fill interior rows with white background + vertical borders
    vert = get_border_tile(0x7C, scale)
    for row in range(1, bottom_row):
        bg_fill = Image.new('RGB', (total_width, tp), BOX_BG)
        bar.paste(bg_fill, (0, row * tp))
        bar.paste(vert, (0, row * tp))
        bar.paste(vert, ((n_tiles_w - 1) * tp, row * tp))

    # Centered map name
    text = map_name.upper()
    letter_tiles = [get_letter_tile(c, scale) for c in text]
    text_w = len(letter_tiles) * tp
    text_x = (total_width - text_w) // 2
    for i, t in enumerate(letter_tiles):
        bar.paste(t, (text_x + i * tp, text_row * tp))

    # Subtitle (row 2) using ROM font at half scale, centered
    if subtitle:
        sub_scale = max(2, scale - 1)
        sub_tp = TILE_SZ * sub_scale
        sub_tiles = [get_letter_tile(c, sub_scale) for c in subtitle.upper()]
        sub_w = len(sub_tiles) * sub_tp
        sub_x = (total_width - sub_w) // 2
        sub_y = 2 * tp + (tp - sub_tp) // 2
        for i, t in enumerate(sub_tiles):
            bar.paste(t, (sub_x + i * sub_tp, sub_y))

    return bar


# ── Panel rendering ───────────────────────────────────────────────────────────

def get_font(size, bold=False):
    try:
        path = (
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf" if bold
            else "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
        )
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def _draw_version_section(draw, x0, y, panel_w, version, entries, enc_rate, fn_norm, fn_small):
    color = VER_COLORS.get(version, PANEL_FG)
    draw.text((x0, y), f"── {version.upper()}  enc.rate: {enc_rate} ──", font=fn_small, fill=color)
    y += LINE_H

    if not entries:
        draw.text((x0, y), "  (no data)", font=fn_norm, fill=NO_FG)
        return y + LINE_H

    x = x0
    for label, w, c in zip(["Species", "%", "Levels", "Catch"], COL_W, [ROD_HDR_FG, C_PCT, C_LEVEL, C_CATCH]):
        draw.text((x, y), label, font=fn_small, fill=c)
        x += w
    y += LINE_H - 5
    draw.line([(x0, y), (panel_w - PAD, y)], fill=DIVIDER)
    y += 5

    for e in entries:
        name  = e["name"].replace("_", " ").title()
        catch = str(e["catch"]) if e["catch"] is not None else "?"
        x = x0
        for val, w, c in zip([name, f"{e['pct']}%", e["level_str"], catch], COL_W, [C_SPECIES, C_PCT, C_LEVEL, C_CATCH]):
            draw.text((x, y), val, font=fn_norm, fill=c)
            x += w
        y += LINE_H

    return y


def panel_content_height(all_versions, fishing_sections=None):
    h = PAD + LINE_H + 8 + 10
    for _, entries, _ in all_versions:
        h += LINE_H + (LINE_H - 5) + 5 + max(1, len(entries)) * LINE_H + 10
    if fishing_sections:
        h += LINE_H + 6  # section divider
        for label, entries in fishing_sections:
            h += LINE_H + max(1, len(entries)) * LINE_H + 6
    return h + PAD


def _draw_section_divider(draw, x0, y, panel_w, title, fn_small):
    """Draw a bold section header divider (e.g., GRASS / SURF / FISHING)."""
    draw.line([(x0, y + 8), (panel_w - PAD, y + 8)], fill=DIVIDER)
    # Measure text width to clear space in the middle
    bbox = draw.textbbox((0, 0), title, font=fn_small)
    tw = bbox[2] - bbox[0]
    tx = x0 + 8
    draw.rectangle([tx - 3, y, tx + tw + 3, y + LINE_H - 2], fill=PANEL_BG)
    draw.text((tx, y), title, font=fn_small, fill=SEC_FG)
    return y + LINE_H + 4


def _draw_fishing_section(draw, x0, y, panel_w, label, entries, catch_rates_red,
                           pokemon_names, fn_norm, fn_small):
    """Draw a single fishing rod section (no version split - same in all versions)."""
    draw.text((x0, y), label, font=fn_small, fill=C_ROD)
    y += LINE_H - 4
    if not entries:
        draw.text((x0, y), "  (no data)", font=fn_norm, fill=NO_FG)
        return y + LINE_H + 4
    name_to_idx = {v: k for k, v in pokemon_names.items() if v}
    for e in entries:
        catch = None
        sp_idx = name_to_idx.get(e['name'])
        if sp_idx is not None:
            catch = catch_rates_red.get(sp_idx)
        name_disp = e['name'].replace('_', ' ').title()
        catch_str = str(catch) if catch is not None else '?'
        draw.text((x0, y), name_disp, font=fn_norm, fill=C_SPECIES)
        draw.text((x0 + COL_W[0], y), e['level_str'], font=fn_norm, fill=C_LEVEL)
        draw.text((x0 + COL_W[0] + COL_W[2], y), catch_str, font=fn_norm, fill=C_CATCH)
        y += LINE_H
    return y + 4


def render_encounter_panel(route_name, all_versions, map_height,
                           fishing_sections=None, pokemon_names=None, catch_rates_red=None):
    panel_h = max(map_height, panel_content_height(all_versions, fishing_sections))
    panel_w = PAD * 2 + sum(COL_W)
    img  = Image.new("RGB", (panel_w, panel_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    fn_bold  = get_font(17, bold=True)
    fn_norm  = get_font(16)
    fn_small = get_font(14)

    y = PAD
    draw.text((PAD, y), route_name, font=fn_bold, fill=HDR_FG)
    y += LINE_H + 4
    draw.line([(PAD, y), (panel_w - PAD, y)], fill=DIVIDER)
    y += 10

    if any(entries for _, entries, _ in all_versions):
        y = _draw_section_divider(draw, PAD, y, panel_w, "GRASS", fn_small)
    for version, entries, enc_rate in all_versions:
        y = _draw_version_section(draw, PAD, y, panel_w, version, entries, enc_rate, fn_norm, fn_small)
        y += 10

    if fishing_sections:
        y = _draw_section_divider(draw, PAD, y, panel_w, "WATER / FISHING", fn_small)
        for label, entries in fishing_sections:
            y = _draw_fishing_section(draw, PAD, y, panel_w, label, entries,
                                       catch_rates_red or {}, pokemon_names or {},
                                       fn_norm, fn_small)

    return img


def render_no_data_panel(route_name, reason, height):
    panel_w = PAD * 2 + sum(COL_W)
    img = Image.new("RGB", (panel_w, height), PANEL_BG)
    draw = ImageDraw.Draw(img)
    draw.text((PAD, PAD), route_name, font=get_font(17, bold=True), fill=HDR_FG)
    draw.text((PAD, PAD + 30), reason, font=get_font(16), fill=NO_FG)
    return img


def render_grass_panel(route_name, all_versions, height):
    """Render only the grass encounter panel (left column in wide layout)."""
    content_h = PAD + LINE_H + 8 + 10
    for _, entries, _ in all_versions:
        content_h += LINE_H + (LINE_H - 5) + 5 + max(1, len(entries)) * LINE_H + 10
    content_h += PAD
    panel_h = max(height, content_h)
    panel_w = PAD * 2 + sum(COL_W)
    img  = Image.new("RGB", (panel_w, panel_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    fn_bold  = get_font(17, bold=True)
    fn_norm  = get_font(16)
    fn_small = get_font(14)
    y = PAD
    draw.text((PAD, y), route_name, font=fn_bold, fill=HDR_FG)
    y += LINE_H + 4
    draw.line([(PAD, y), (panel_w - PAD, y)], fill=DIVIDER)
    y += 10
    if any(entries for _, entries, _ in all_versions):
        y = _draw_section_divider(draw, PAD, y, panel_w, "GRASS", fn_small)
    for version, entries, enc_rate in all_versions:
        y = _draw_version_section(draw, PAD, y, panel_w, version, entries, enc_rate, fn_norm, fn_small)
        y += 10
    return img


def render_fishing_panel(fishing_sections, pokemon_names, catch_rates_red, height):
    """Render only the water/fishing panel (right column in wide layout)."""
    content_h = PAD + LINE_H + 6
    for label, entries in fishing_sections:
        content_h += LINE_H + max(1, len(entries)) * LINE_H + 6
    content_h += PAD
    panel_h = max(height, content_h)
    panel_w = PAD * 2 + sum(COL_W)
    img  = Image.new("RGB", (panel_w, panel_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    fn_norm  = get_font(16)
    fn_small = get_font(14)
    y = PAD
    y = _draw_section_divider(draw, PAD, y, panel_w, "WATER / FISHING", fn_small)
    for label, entries in fishing_sections:
        y = _draw_fishing_section(draw, PAD, y, panel_w, label, entries,
                                   catch_rates_red, pokemon_names, fn_norm, fn_small)
    return img


def get_encounters_for_route(found_route, versions=("red", "blue", "yellow")):
    spec    = ROUTES[found_route]
    pnames  = load_pokemon_names()
    results = []

    for version in versions:
        if version not in ROM_FILES or not ROM_FILES[version].exists():
            results.append((version, [], 0))
            continue
        with open(ROM_FILES[version], "rb") as f:
            enc_rom = f.read()
        crates  = load_catch_rates(enc_rom)
        matches = find_encounter_tables(enc_rom, spec["anchors"], pnames, spec.get("exclusive", False))
        if matches:
            upper = [m for m in matches if m[0] >= 0xC000]
            _, enc_rate, slots = upper[0] if upper else matches[0]
            entries = summarize_table(slots, pnames, crates)
            print(f"  {version.upper()}: {len(entries)} species, enc.rate {enc_rate}")
        else:
            entries, enc_rate = [], 0
            print(f"  {version.upper()}: no table found")
        results.append((version, entries, enc_rate))

    return results



CELL_PAD   = 8
CELL_DIV   = (50, 50, 70)
ROD_HDR_FG = (200, 200, 200)


def _ra(font, text, col_start, col_w):
    """Right-align text within a column."""
    bb = font.getbbox(str(text))
    tw = (bb[2] - bb[0]) if bb else 0
    return col_start + col_w - tw


def _cell_grass(version, entries, enc_rate, cell_w, fn_norm, fn_small):
    ROW_HDR_BG = (40, 40, 58)
    HDR_H      = 4 + 14 + 4
    INNER_PAD  = 8
    n_rows     = max(1, len(entries))
    body_h     = INNER_PAD + LINE_H + (LINE_H - 5) + 5 + n_rows * LINE_H + CELL_PAD
    cell_h     = HDR_H + body_h
    img  = Image.new("RGB", (cell_w, cell_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([(0, 0), (cell_w, HDR_H)], fill=ROW_HDR_BG)
    hdr = "Grass"
    bb  = fn_small.getbbox(hdr)
    draw.text((CELL_PAD, (HDR_H - (bb[3]-bb[1])) // 2 - bb[1]), hdr, font=fn_small, fill=(220, 220, 220))
    y = HDR_H + INNER_PAD
    if not entries:
        draw.text((CELL_PAD, y), "  (no data)", font=fn_norm, fill=NO_FG)
        return img
    col_x = [CELL_PAD, CELL_PAD + COL_W[0], CELL_PAD + COL_W[0] + COL_W[1], CELL_PAD + COL_W[0] + COL_W[1] + COL_W[2]]
    # Column headers: Species left, rest right-aligned
    draw.text((col_x[0], y), f"Rate: {enc_rate}", font=fn_small, fill=ROD_HDR_FG)
    draw.text((_ra(fn_small, "%",      col_x[1], COL_W[1]), y), "%",      font=fn_small, fill=C_PCT)
    draw.text((_ra(fn_small, "Levels", col_x[2], COL_W[2]), y), "Levels", font=fn_small, fill=C_LEVEL)
    draw.text((_ra(fn_small, "Catch",  col_x[3], COL_W[3]), y), "Catch",  font=fn_small, fill=C_CATCH)
    y += LINE_H - 5
    draw.line([(CELL_PAD, y), (cell_w - CELL_PAD, y)], fill=DIVIDER)
    y += 5
    for e in entries:
        name  = e["name"].replace("_", " ").title()
        catch = str(e["catch"]) if e["catch"] is not None else "?"
        pct   = f"{e['pct']}%"
        draw.text((col_x[0], y), name,  font=fn_norm, fill=C_SPECIES)
        draw.text((_ra(fn_norm, pct,   col_x[1], COL_W[1]), y), pct,           font=fn_norm, fill=C_PCT)
        draw.text((_ra(fn_norm, e["level_str"], col_x[2], COL_W[2]), y), e["level_str"], font=fn_norm, fill=C_LEVEL)
        draw.text((_ra(fn_norm, catch, col_x[3], COL_W[3]), y), catch, font=fn_norm, fill=C_CATCH)
        y += LINE_H
    return img


def _cell_fishing(version, sr_entries, pokemon_names, catch_rates, cell_w, fn_norm, fn_small, map_exists=True):
    name_to_idx = {v: k for k, v in pokemon_names.items() if v}

    def rod_height(pairs):
        return (LINE_H - 4) + max(1, len(pairs)) * LINE_H

    ROW_HDR_BG = (40, 40, 58)
    HDR_H      = 4 + 14 + 4
    INNER_PAD  = 8
    COL_HDR_H  = (LINE_H - 5) + 5
    cell_h = (HDR_H + INNER_PAD + COL_HDR_H
              + rod_height(OLD_ROD)
              + rod_height(GOOD_ROD)
              + rod_height(sr_entries)
              + CELL_PAD)
    img  = Image.new("RGB", (cell_w, cell_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([(0, 0), (cell_w, HDR_H)], fill=ROW_HDR_BG)
    bb = fn_small.getbbox("Fishing")
    draw.text((CELL_PAD, (HDR_H - (bb[3]-bb[1])) // 2 - bb[1]), "Fishing", font=fn_small, fill=(220, 220, 220))
    y = HDR_H + INNER_PAD
    col_x = [CELL_PAD, CELL_PAD + COL_W[0], CELL_PAD + COL_W[0] + COL_W[1], CELL_PAD + COL_W[0] + COL_W[1] + COL_W[2]]
    # Column headers: blank Species, rest right-aligned
    draw.text((_ra(fn_small, "%",      col_x[1], COL_W[1]), y), "%",      font=fn_small, fill=C_PCT)
    draw.text((_ra(fn_small, "Levels", col_x[2], COL_W[2]), y), "Levels", font=fn_small, fill=C_LEVEL)
    draw.text((_ra(fn_small, "Catch",  col_x[3], COL_W[3]), y), "Catch",  font=fn_small, fill=C_CATCH)
    y += LINE_H - 5
    draw.line([(CELL_PAD, y), (cell_w - CELL_PAD, y)], fill=DIVIDER)
    y += 5

    def draw_rod(label, pairs_entries):
        nonlocal y
        draw.text((CELL_PAD, y), label, font=fn_small, fill=ROD_HDR_FG)
        _bb = fn_small.getbbox(label)
        _tw = _bb[2] - _bb[0] if _bb else 0
        _uy = y + (_bb[3] - _bb[1]) + 1 if _bb else y + 14
        draw.line([(CELL_PAD, _uy), (CELL_PAD + _tw, _uy)], fill=ROD_HDR_FG)
        y += LINE_H - 4
        if not pairs_entries:
            draw.text((CELL_PAD, y), "  (none)", font=fn_norm, fill=NO_FG)
            y += LINE_H
            return
        for e in pairs_entries:
            sp_idx = name_to_idx.get(e["name"])
            catch  = catch_rates.get(sp_idx) if sp_idx else None
            pct    = f"{e['pct']}%"
            cs     = str(catch) if catch else "?"
            draw.text((col_x[0], y), e["name"].replace("_", " ").title(), font=fn_norm, fill=C_SPECIES)
            draw.text((_ra(fn_norm, pct,           col_x[1], COL_W[1]), y), pct,           font=fn_norm, fill=C_PCT)
            draw.text((_ra(fn_norm, e["level_str"],col_x[2], COL_W[2]), y), e["level_str"], font=fn_norm, fill=C_LEVEL)
            draw.text((_ra(fn_norm, cs,             col_x[3], COL_W[3]), y), cs,            font=fn_norm, fill=C_CATCH)
            y += LINE_H

    draw_rod("Old Rod",   summarize_pairs(OLD_ROD) if map_exists else [])
    draw_rod("Good Rod",  summarize_pairs(GOOD_ROD) if map_exists else [])
    draw_rod("Super Rod", sr_entries)
    return img


def _cell_surf(version, surf_entries, surf_rate, cell_w, fn_norm, fn_small):
    n_rows     = max(1, len(surf_entries))
    ROW_HDR_BG = (40, 40, 58)
    HDR_H      = 4 + 14 + 4
    INNER_PAD  = 8
    body_h     = INNER_PAD + (LINE_H - 5) + 5 + n_rows * LINE_H + CELL_PAD
    cell_h     = HDR_H + body_h
    img  = Image.new("RGB", (cell_w, cell_h), PANEL_BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([(0, 0), (cell_w, HDR_H)], fill=ROW_HDR_BG)
    hdr = "Surf"
    bb  = fn_small.getbbox(hdr)
    draw.text((CELL_PAD, (HDR_H - (bb[3]-bb[1])) // 2 - bb[1]), hdr, font=fn_small, fill=(220, 220, 220))
    y = HDR_H + INNER_PAD
    if not surf_entries:
        draw.text((CELL_PAD, y), "  (no surf)", font=fn_norm, fill=NO_FG)
        return img
    col_x = [CELL_PAD, CELL_PAD + COL_W[0], CELL_PAD + COL_W[0] + COL_W[1], CELL_PAD + COL_W[0] + COL_W[1] + COL_W[2]]
    rate_lbl = f"Rate: {surf_rate}" if surf_rate > 0 else ""
    draw.text((col_x[0], y), rate_lbl, font=fn_small, fill=ROD_HDR_FG)
    draw.text((_ra(fn_small, "%",      col_x[1], COL_W[1]), y), "%",      font=fn_small, fill=C_PCT)
    draw.text((_ra(fn_small, "Levels", col_x[2], COL_W[2]), y), "Levels", font=fn_small, fill=C_LEVEL)
    draw.text((_ra(fn_small, "Catch",  col_x[3], COL_W[3]), y), "Catch",  font=fn_small, fill=C_CATCH)
    y += LINE_H - 5
    draw.line([(CELL_PAD, y), (cell_w - CELL_PAD, y)], fill=DIVIDER)
    y += 5
    for e in surf_entries:
        name = e["name"].replace("_", " ").title()
        pct  = f"{e['pct']}%"
        draw.text((col_x[0], y), name, font=fn_norm, fill=C_SPECIES)
        draw.text((_ra(fn_norm, pct,           col_x[1], COL_W[1]), y), pct,           font=fn_norm, fill=C_PCT)
        draw.text((_ra(fn_norm, e["level_str"],col_x[2], COL_W[2]), y), e["level_str"], font=fn_norm, fill=C_LEVEL)
        draw.text((_ra(fn_norm, "?",            col_x[3], COL_W[3]), y), "?",           font=fn_norm, fill=C_CATCH)
        y += LINE_H
    return img


def _cell_trainers(version, tlist, cell_w, fn_norm, fn_small):
    """Trainer cell for one version column in the encounter grid."""
    ROW_HDR_BG = (40, 40, 58)
    HDR_H      = 4 + 14 + 4
    INNER_PAD  = 8
    LH_TRAINER = LINE_H       # trainer class name line height
    LH_PARTY   = LINE_H - 2   # party member line height
    LH_MOVES   = LINE_H - 4   # moves line height
    MOVE_GAP   = 8             # space after move list
    SEP_TOP    = 3             # space above separator line
    SEP_BOT    = 9             # space below separator line
    TRAIL_GAP  = 2             # gap after last trainer
    C_TRAINER  = (255, 200, 80)
    C_MOVES    = (160, 200, 160)
    fn_moves   = get_font(13)

    # Compute body height (pre-scan for moves)
    body_h = INNER_PAD
    if not tlist:
        body_h += LINE_H
    else:
        for j, t in enumerate(tlist):
            body_h += LH_TRAINER
            for p in t['party']:
                body_h += LH_PARTY
                if p.get('moves'):
                    body_h += ((len(p['moves']) + 1) // 2) * LH_MOVES
                    body_h += MOVE_GAP
            if j < len(tlist) - 1:
                body_h += SEP_TOP + 1 + SEP_BOT
            else:
                body_h += TRAIL_GAP
    body_h += CELL_PAD

    cell_h = HDR_H + body_h
    img  = Image.new("RGB", (cell_w, cell_h), PANEL_BG)
    draw = ImageDraw.Draw(img)

    draw.rectangle([(0, 0), (cell_w, HDR_H)], fill=ROW_HDR_BG)
    hdr = "Trainers"
    bb  = fn_small.getbbox(hdr)
    draw.text((CELL_PAD, (HDR_H - (bb[3] - bb[1])) // 2 - bb[1]), hdr, font=fn_small, fill=(220, 220, 220))

    y = HDR_H + INNER_PAD
    if not tlist:
        draw.text((CELL_PAD, y), "  (none)", font=fn_norm, fill=NO_FG)
        return img

    for i, t in enumerate(tlist):
        label = f"#{t['id']}  {t['class_name']}"
        draw.text((CELL_PAD, y), label, font=fn_small, fill=C_TRAINER)
        y += LH_TRAINER
        for p in t['party']:
            sp_str = f"  {p['species']:<10s} L{p['level']}"
            draw.text((CELL_PAD, y), sp_str, font=fn_small, fill=PANEL_FG)
            y += LH_PARTY
            if p.get('moves'):
                col1_x = CELL_PAD + 8
                col2_x = cell_w // 2
                for mi in range(0, len(p['moves']), 2):
                    pair = p['moves'][mi:mi+2]
                    draw.text((col1_x, y), pair[0], font=fn_moves, fill=C_MOVES)
                    if len(pair) == 2:
                        draw.text((col2_x, y), pair[1], font=fn_moves, fill=C_MOVES)
                    y += LH_MOVES
                y += MOVE_GAP
        if i < len(tlist) - 1:
            y += SEP_TOP
            draw.line([(CELL_PAD, y), (cell_w - CELL_PAD, y)], fill=DIVIDER)
            y += 1 + SEP_BOT
        else:
            y += TRAIL_GAP

    return img


    """Single row of 3 colored version header cells."""
    VER_BG = {
        'red':    (130, 25, 25),
        'blue':   (25, 50, 140),
        'yellow': (110, 85, 0),
    }
    HDR_H = CELL_PAD + LINE_H + CELL_PAD
    cells = []
    for v in ['red', 'blue', 'yellow']:
        cell = Image.new("RGB", (cell_w, HDR_H), VER_BG[v])
        draw = ImageDraw.Draw(cell)
        label = v.upper()
        bbox = fn_norm.getbbox(label)
        tw = (bbox[2] - bbox[0]) if bbox else 0
        draw.text(((cell_w - tw) // 2, CELL_PAD), label, font=fn_norm, fill=(255, 255, 255))
        cells.append(cell)
    return cells


def _render_column_headers(cell_w, fn_bold):
    """Single row of 3 colored version header cells with bold text."""
    VER_BG = {
        'red':    (130, 25, 25),
        'blue':   (25, 50, 140),
        'yellow': (110, 85, 0),
    }
    HDR_H = CELL_PAD + LINE_H + CELL_PAD
    cells = []
    for v in ['red', 'blue', 'yellow']:
        cell = Image.new("RGB", (cell_w, HDR_H), VER_BG[v])
        draw = ImageDraw.Draw(cell)
        label = v.upper()
        bbox = fn_bold.getbbox(label)
        tw = (bbox[2] - bbox[0]) if bbox else 0
        th = (bbox[3] - bbox[1]) if bbox else LINE_H
        draw.text(((cell_w - tw) // 2, (HDR_H - th) // 2 - bbox[1]), label, font=fn_bold, fill=(255, 255, 255))
        cells.append(cell)
    return cells


def render_encounter_grid(map_id, all_versions, pokemon_names, catch_rates_red, trainers_by_ver=None):
    """3-column x 3-row (+ Trainers): Red|Blue|Yellow  x  Grass|Fishing|Surf|Trainers"""
    cell_w   = CELL_PAD * 2 + sum(COL_W)
    fn_norm  = get_font(16)
    fn_small = get_font(14)

    is_yellow_only = map_id in YELLOW_ONLY_MAPS
    wild_rb = WILD_BY_MAP_ID.get(map_id, {}) if not is_yellow_only else {}
    wild_y  = WILD_BY_MAP_ID_Y.get(map_id, {})
    sr_rb   = SUPER_ROD_BY_MAP_ID.get(map_id, []) if not is_yellow_only else []
    sr_y    = SUPER_ROD_BY_MAP_ID_Y.get(map_id, [])

    # Build name→catch_rate lookup
    name_to_idx = {v.upper(): k for k, v in pokemon_names.items() if v}
    def with_catch(entries):
        for e in entries:
            idx = name_to_idx.get(e['name'])
            e['catch'] = catch_rates_red.get(idx) if idx else None
        return entries

    # Use ASM data for grass (more accurate than binary ROM scan)
    ver_grass = {
        'red':    (with_catch(summarize_pairs(wild_rb.get('grass',   []))), wild_rb.get('grass_rate',   0)),
        'blue':   (with_catch(summarize_pairs(wild_rb.get('grass_b', []))), wild_rb.get('grass_rate_b', 0)),
        'yellow': (with_catch(summarize_pairs(wild_y.get('grass',    []))), wild_y.get('grass_rate',    0)),
    }

    surf_by_ver = {
        'red':    (wild_rb.get('water_rate',   0), wild_rb.get('water',   [])),
        'blue':   (wild_rb.get('water_rate_b', 0), wild_rb.get('water_b', [])),
        'yellow': (wild_y.get('water_rate',    0), wild_y.get('water',    [])),
    }
    sr_by_ver = {
        'red':    summarize_pairs(sr_rb),
        'blue':   summarize_pairs(sr_rb),
        'yellow': summarize_pairs(sr_y, yellow_sr=True),
    }

    versions = ['red', 'blue', 'yellow']

    def equalize(cells):
        max_h = max(c.height for c in cells)
        result = []
        for c in cells:
            if c.height < max_h:
                tmp = Image.new("RGB", (c.width, max_h), PANEL_BG)
                tmp.paste(c, (0, 0))
                result.append(tmp)
            else:
                result.append(c)
        return result

    fn_bold  = get_font(16, bold=True)
    row_hdr = _render_column_headers(cell_w, fn_bold)
    row1 = equalize([_cell_grass(v, *ver_grass[v], cell_w, fn_norm, fn_small) for v in versions])
    row2 = equalize([_cell_fishing(v, sr_by_ver[v], pokemon_names, catch_rates_red, cell_w, fn_norm, fn_small, map_exists=(not is_yellow_only or v == 'yellow')) for v in versions])
    row3 = equalize([_cell_surf(v,
                                summarize_pairs(surf_by_ver[v][1]) if surf_by_ver[v][0] > 0 else [],
                                surf_by_ver[v][0], cell_w, fn_norm, fn_small) for v in versions])

    row4 = equalize([_cell_trainers(v, (trainers_by_ver or {}).get(v, []), cell_w, fn_norm, fn_small) for v in versions])
    all_rows = [row_hdr, row1, row2, row3, row4]
    total_w = cell_w * 3
    total_h = sum(row[0].height for row in all_rows)
    grid = Image.new("RGB", (total_w, total_h), (8, 8, 12))
    draw = ImageDraw.Draw(grid)
    y_off = 0
    for row in all_rows:
        for i, cell in enumerate(row):
            grid.paste(cell, (i * cell_w, y_off))
        y_off += row[0].height
        if y_off < total_h:
            draw.line([(0, y_off - 1), (total_w, y_off - 1)], fill=CELL_DIV)
    for col in [cell_w, cell_w * 2]:
        draw.line([(col - 1, 0), (col - 1, total_h)], fill=CELL_DIV)
    return grid


def _build_fishing_sections(map_id, pokemon_names):
    """
    Build list of (label, entries) tuples for surf + fishing rod sections.
    Shows R/B and Yellow separately when data differs.
    Returns empty list if this map has no water encounters.
    """
    wild    = WILD_BY_MAP_ID.get(map_id, {})
    wild_y  = WILD_BY_MAP_ID_Y.get(map_id, {})
    sr      = SUPER_ROD_BY_MAP_ID.get(map_id)
    sr_y    = SUPER_ROD_BY_MAP_ID_Y.get(map_id)

    has_water = (wild.get('water_rate', 0) > 0 or wild_y.get('water_rate', 0) > 0
                 or sr is not None or sr_y is not None)
    if not has_water:
        return []

    sections = []

    # Surf: show R/B and Yellow, split when they differ
    rb_rate = wild.get('water_rate', 0)
    y_rate  = wild_y.get('water_rate', 0)
    rb_surf = summarize_pairs(wild.get('water', []))  if rb_rate > 0 else []
    y_surf  = summarize_pairs(wild_y.get('water', [])) if y_rate  > 0 else []

    if rb_surf or y_surf:
        if rb_surf == y_surf:
            sections.append((f"Surf  (rate: {rb_rate})", rb_surf))
        else:
            if rb_surf:
                sections.append((f"Surf  R/B  (rate: {rb_rate})", rb_surf))
            if y_surf:
                sections.append((f"Surf  YEL  (rate: {y_rate})", y_surf))

    # Old Rod and Good Rod identical in all versions
    sections.append(("Old Rod  (all versions)", summarize_pairs(OLD_ROD)))
    sections.append(("Good Rod  (all versions)", summarize_pairs(GOOD_ROD)))

    # Super Rod: show R/B and Yellow separately when different
    if sr and sr_y and sr == sr_y:
        sections.append(("Super Rod  (all versions)", summarize_pairs(sr)))
    else:
        if sr:
            sections.append(("Super Rod  R/B", summarize_pairs(sr)))
        if sr_y:
            sections.append(("Super Rod  YEL", summarize_pairs(sr_y, yellow_sr=True)))

    return sections


def overlay_hidden_items(pixel_img, hidden_items, pixel_scale):
    """Draw red outlined boxes on hidden item tile positions (game tile coords)."""
    if not hidden_items:
        return pixel_img
    img = pixel_img.copy()
    draw = ImageDraw.Draw(img)
    ts = 16 * pixel_scale  # 1 game tile = 16px at scale 1
    fn = get_font(max(10, pixel_scale * 9))
    RED_OUTLINE = (255, 50, 50)
    LABEL_BG = (160, 10, 10)
    LABEL_FG = (255, 255, 255)
    for gy, gx, item_name in hidden_items:
        px, py = gx * ts, gy * ts
        for t in range(3):
            draw.rectangle([(px+t, py+t), (px+ts-1-t, py+ts-1-t)], outline=RED_OUTLINE)
        label = item_name.replace("_", " ").title() if item_name.replace("_","").isupper() else item_name
        try:
            bx, by, bx2, by2 = fn.getbbox(label)
            lw, lh = bx2 - bx, by2 - by
        except Exception:
            bx, by, lw, lh = 0, 0, len(label)*8, 14
        # lx_anchor/ly_top = top-left of ink area
        lx_anchor = max(0, min(px + (ts - lw)//2, img.width - lw - 6))
        ly_top = py - lh - 6
        if ly_top < 0:
            ly_top = py + ts + 2
        draw.rectangle([(lx_anchor-4, ly_top-2), (lx_anchor+lw+4, ly_top+lh+2)], fill=LABEL_BG)
        draw.text((lx_anchor - bx, ly_top - by), label, font=fn, fill=LABEL_FG)
    return img


def overlay_visible_items(pixel_img, visible_items, pixel_scale):
    """Draw blue outlined boxes on visible item ball positions (game tile coords)."""
    if not visible_items:
        return pixel_img
    img = pixel_img.copy()
    draw = ImageDraw.Draw(img)
    ts = 16 * pixel_scale
    fn = get_font(max(10, pixel_scale * 9))
    BLUE_OUTLINE = (80, 140, 255)
    LABEL_BG = (20, 60, 160)
    LABEL_FG = (255, 255, 255)
    for gy, gx, item_name in visible_items:
        px, py = gx * ts, gy * ts
        for t in range(3):
            draw.rectangle([(px+t, py+t), (px+ts-1-t, py+ts-1-t)], outline=BLUE_OUTLINE)
        label = item_name.replace("_", " ").title() if item_name.replace("_","").isupper() else item_name
        try:
            bx, by, bx2, by2 = fn.getbbox(label)
            lw, lh = bx2 - bx, by2 - by
        except Exception:
            bx, by, lw, lh = 0, 0, len(label)*8, 14
        lx_anchor = max(0, min(px + (ts - lw)//2, img.width - lw - 6))
        ly_top = py - lh - 6
        if ly_top < 0:
            ly_top = py + ts + 2
        draw.rectangle([(lx_anchor-4, ly_top-2), (lx_anchor+lw+4, ly_top+lh+2)], fill=LABEL_BG)
        draw.text((lx_anchor - bx, ly_top - by), label, font=fn, fill=LABEL_FG)
    return img



def overlay_trainers(pixel_img, trainers, pixel_scale):
    """Draw trainer position markers and movement-aware line-of-sight on a pixel map image.

    Direction constants (constants/map_object_constants.asm):
      DOWN=0xD0, UP=0xD1, LEFT=0xD2, RIGHT=0xD3
      NONE=0xFF, UP_DOWN=0x01, LEFT_RIGHT=0x02, ANY_DIR=0x00
    Movement constants: WALK=0xFE, STAY=0xFF

    LOS behavior by movement+direction:
      STAY + cardinal (D0-D3): single-direction LOS beam
      STAY + NONE (0xFF) or ANY_DIR (0x00): + shaped LOS in all 4 directions
      STAY + UP_DOWN (0x01): bidirectional LOS up + down
      STAY + LEFT_RIGHT (0x02): bidirectional LOS left + right
      WALK + LEFT_RIGHT: horizontal patrol zone + LOS beam from each end
      WALK + UP_DOWN: vertical patrol zone + LOS beam from each end
    """
    if not trainers:
        return pixel_img
    img = pixel_img.copy()
    draw = ImageDraw.Draw(img, 'RGBA')
    ts = pixel_scale * 16  # pixels per game tile: TILE_PX(8) * 2 screen_tiles_per_game_tile * scale

    TRAINER_COLOR  = (255, 120,   0, 230)
    PATROL_FILL    = (255, 100,  40,  60)  # lighter for patrol zone tiles
    PATROL_OUTLINE = (220,  50,   0, 150)
    LOS_FILL       = (255, 100,   0,  80)
    LOS_OUTLINE    = (220,  50,   0, 220)

    # Cardinal direction -> (dy, dx)
    DIR_DELTAS = {
        0xD0: ( 1,  0),  # DOWN
        0xD1: (-1,  0),  # UP
        0xD2: ( 0, -1),  # LEFT
        0xD3: ( 0,  1),  # RIGHT
    }

    STAY       = 0xFF
    WALK       = 0xFE
    NONE_DIR   = 0xFF
    ANY_DIR    = 0x00
    UP_DOWN    = 0x01
    LEFT_RIGHT = 0x02

    # Gen 1 engine walk range constant
    WALK_RANGE = 3

    def _draw_los_tile(lx, ly):
        if 0 <= lx < img.width and 0 <= ly < img.height:
            draw.rectangle([(lx + 1, ly + 1), (lx + ts - 2, ly + ts - 2)],
                           fill=LOS_FILL, outline=LOS_OUTLINE, width=3)

    def _draw_patrol_tile(lx, ly):
        if 0 <= lx < img.width and 0 <= ly < img.height:
            draw.rectangle([(lx + 1, ly + 1), (lx + ts - 2, ly + ts - 2)],
                           fill=PATROL_FILL, outline=PATROL_OUTLINE, width=3)

    def _draw_arrow(mx, my, direction, ts):
        tip = max(4, ts // 3)
        if direction == 0xD0:   # DOWN
            pts = [(mx, my + tip), (mx - tip, my - tip // 2), (mx + tip, my - tip // 2)]
        elif direction == 0xD1: # UP
            pts = [(mx, my - tip), (mx - tip, my + tip // 2), (mx + tip, my + tip // 2)]
        elif direction == 0xD2: # LEFT
            pts = [(mx - tip, my), (mx + tip // 2, my - tip), (mx + tip // 2, my + tip)]
        else:                   # RIGHT (0xD3)
            pts = [(mx + tip, my), (mx - tip // 2, my - tip), (mx - tip // 2, my + tip)]
        draw.polygon(pts, fill=(255, 255, 255, 220))

    def _beam(x, y, dy, dx, length):
        """Yield pixel (lx, ly) for `length` tiles from (x,y) in direction (dy,dx)."""
        for t in range(1, length + 1):
            yield (x + dx * t) * ts, (y + dy * t) * ts

    for tid, (y, x, movement, direction, view_tiles, *_extra) in enumerate(trainers, 1):
        px = x * ts
        py = y * ts
        mx = px + ts // 2
        my = py + ts // 2

        if movement == STAY:
            if direction in DIR_DELTAS:
                # Single-direction LOS beam
                for lx, ly in _beam(x, y, *DIR_DELTAS[direction], view_tiles):
                    _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                _draw_arrow(mx, my, direction, ts)
                _fn_tid = get_font(max(11, int(ts * 0.7)), bold=True)
                _tid_s = str(tid)
                _bb = _fn_tid.getbbox(_tid_s)
                _tw, _th = _bb[2] - _bb[0], _bb[3] - _bb[1]
                _tx = mx - _tw // 2 - _bb[0]
                _ty = my - _th // 2 - _bb[1]
                for _ox, _oy in ((-2,-2),(-1,-2),(0,-2),(1,-2),(2,-2),(-2,-1),(2,-1),(-2,0),(2,0),(-2,1),(2,1),(-2,2),(-1,2),(0,2),(1,2),(2,2),(-1,-1),(1,-1),(-1,1),(1,1),(-1,0),(1,0),(0,-1),(0,1)):
                    draw.text((_tx + _ox, _ty + _oy), _tid_s, font=_fn_tid, fill=(0, 0, 0))
                draw.text((_tx, _ty), _tid_s, font=_fn_tid, fill=(255, 255, 255))

            elif direction in (NONE_DIR, ANY_DIR):
                # Rotating trainer: + shaped LOS in all 4 directions
                for dd in DIR_DELTAS.values():
                    for lx, ly in _beam(x, y, *dd, view_tiles):
                        _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                # Draw + symbol on trainer tile
                hw = max(2, ts // 6)
                draw.rectangle([(mx-hw, my-ts//3), (mx+hw, my+ts//3)], fill=(255,255,255,200))
                draw.rectangle([(mx-ts//3, my-hw), (mx+ts//3, my+hw)], fill=(255,255,255,200))

            elif direction == UP_DOWN:
                # Bidirectional: up + down
                for dd in (DIR_DELTAS[0xD1], DIR_DELTAS[0xD0]):
                    for lx, ly in _beam(x, y, *dd, view_tiles):
                        _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                hw = max(2, ts // 6)
                draw.rectangle([(mx-hw, my-ts//3), (mx+hw, my+ts//3)], fill=(255,255,255,200))

            elif direction == LEFT_RIGHT:
                # Bidirectional: left + right
                for dd in (DIR_DELTAS[0xD2], DIR_DELTAS[0xD3]):
                    for lx, ly in _beam(x, y, *dd, view_tiles):
                        _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                hw = max(2, ts // 6)
                draw.rectangle([(mx-ts//3, my-hw), (mx+ts//3, my+hw)], fill=(255,255,255,200))

            else:
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)

        elif movement == WALK:
            if direction == LEFT_RIGHT:
                # Horizontal patrol zone
                for t in range(-WALK_RANGE, WALK_RANGE + 1):
                    if t != 0:
                        _draw_patrol_tile((x + t) * ts, y * ts)
                # LOS from each patrol end
                for lx, ly in _beam(x - WALK_RANGE, y,  0, -1, view_tiles):
                    _draw_los_tile(lx, ly)
                for lx, ly in _beam(x + WALK_RANGE, y,  0,  1, view_tiles):
                    _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                hw = max(2, ts // 6)
                draw.rectangle([(mx-ts//3, my-hw), (mx+ts//3, my+hw)], fill=(255,255,255,200))

            elif direction == UP_DOWN:
                # Vertical patrol zone
                for t in range(-WALK_RANGE, WALK_RANGE + 1):
                    if t != 0:
                        _draw_patrol_tile(x * ts, (y + t) * ts)
                # LOS from each patrol end
                for lx, ly in _beam(x, y - WALK_RANGE, -1,  0, view_tiles):
                    _draw_los_tile(lx, ly)
                for lx, ly in _beam(x, y + WALK_RANGE,  1,  0, view_tiles):
                    _draw_los_tile(lx, ly)
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)
                hw = max(2, ts // 6)
                draw.rectangle([(mx-hw, my-ts//3), (mx+hw, my+ts//3)], fill=(255,255,255,200))

            else:
                draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                               fill=TRAINER_COLOR, outline=LOS_OUTLINE)

        else:
            draw.rectangle([(px+1, py+1), (px+ts-2, py+ts-2)],
                           fill=TRAINER_COLOR, outline=LOS_OUTLINE)

    return img

def make_map_encounter_image(map_name, pixel_scale=4, rom_version="red"):
    cfg = ROM_CONFIGS.get(rom_version, ROM_CONFIGS["red"])
    rom = read_rom()
    with open(DICT_PATH) as f:
        json.load(f)

    map_id = find_map_by_name(rom, map_name, cfg=cfg)
    if map_id is None:
        print(f"Map not found: '{map_name}'")
        sys.exit(1)

    mh        = get_map_header(rom, map_id, cfg=cfg)
    ts_header = get_tileset_header(rom, mh["tileset_id"], cfg=cfg)
    blocks    = get_map_blocks(rom, mh)
    screen    = expand_blocks_to_screen_tiles(rom, mh, blocks, ts_header)
    pixel_img = render_map_pixel(rom, mh, screen, ts_header, scale=pixel_scale)
    print(f"Map: {mh['name']} ({mh['width_game_tiles']}x{mh['height_game_tiles']})")

    # Apply SGB palette to the map image
    pal_name = get_sgb_palette_name(map_id, mh["tileset_id"])
    pixel_img = apply_sgb_palette(pixel_img, pal_name)
    print(f"Palette: {pal_name}")

    # Overlay hidden item locations (Red/Blue and Yellow — each has its own table)
    if rom_version in ("red", "blue", "yellow"):
        visible_items = get_visible_items_for_map(rom, map_id, cfg=cfg)
        if visible_items:
            print(f"  Visible items: {[(y, x, n) for y, x, n in visible_items]}")
            pixel_img = overlay_visible_items(pixel_img, visible_items, pixel_scale)
        hidden_items = get_hidden_items_for_map(rom, map_id, cfg=cfg)
        if hidden_items:
            print(f"  Hidden items: {[(y, x, n) for y, x, n in hidden_items]}")
            pixel_img = overlay_hidden_items(pixel_img, hidden_items, pixel_scale)
        trainers = get_trainers_for_map(rom, map_id, cfg=cfg)
        if trainers:
            dirs = {0xD0:'DOWN',0xD1:'UP',0xD2:'LEFT',0xD3:'RIGHT'}.get
            print(f"  Trainers: {[(y, x, dirs(d,'?'), v) for y,x,m,d,v,ci,tn in trainers]}")
            pixel_img = overlay_trainers(pixel_img, trainers, pixel_scale)


    route_name  = mh["name"]
    found_route = None

    if route_name in ROUTES:
        found_route = route_name
    else:
        # Sort by length desc to prefer longer matches (Route 12 before Route 1)
        for r in sorted(ROUTES, key=len, reverse=True):
            rn_lo = route_name.lower()
            r_lo  = r.lower()
            # Require word-boundary match: route name must match as a complete token
            import re as _re
            if _re.search(r'\b' + _re.escape(r_lo) + r'\b', rn_lo):
                found_route = r
                break
            elif rn_lo == r_lo:
                found_route = r
                break

    # Load names and catch rates from Red ROM
    pnames = load_pokemon_names()
    cr_red = {}
    if ROM_FILES.get('red') and ROM_FILES['red'].exists():
        with open(ROM_FILES['red'], 'rb') as f2:
            cr_red = load_catch_rates(f2.read())

    # Print encounter summary from ASM data (no binary string-search)
    from wild_data import WILD_BY_MAP_ID, WILD_BY_MAP_ID_Y, summarize_pairs as _sp
    for ver, wb in [('RED', WILD_BY_MAP_ID.get(map_id, {})), ('BLUE', WILD_BY_MAP_ID.get(map_id, {})), ('YELLOW', WILD_BY_MAP_ID_Y.get(map_id, {}))]:
        gkey = 'grass_b' if ver == 'BLUE' else 'grass'
        g = wb.get(gkey, [])
        rate = wb.get('grass_rate_b' if ver == 'BLUE' else 'grass_rate', 0)
        if g:
            print(f"  {ver}: {len(set(e[1] for e in g))} species, enc.rate {rate}")
        else:
            print(f"  {ver}: no grass data")

    # Build trainer data per version for the grid row
    trainers_by_ver = None
    if TRAINER_READER_OK and trainers:
        from trainer_reader import get_trainer_class_name as _gcn, get_trainer_party as _gtp
        trainers_by_ver = {}
        for v in ('red', 'blue', 'yellow'):
            tlist = []
            for idx, (ty, tx, tm, td, tv, ci, tn) in enumerate(trainers, 1):
                cname = _gcn(ci, v)
                party = _gtp(ci, tn, v)
                tlist.append({'id': idx, 'class_name': cname, 'party': party})
            trainers_by_ver[v] = tlist

    # Build 3-column x 4-row encounter grid using ASM-sourced data
    grid = render_encounter_grid(map_id, [], pnames, cr_red, trainers_by_ver=trainers_by_ver)
    # Use max(map_width, grid_width) as canvas — never downscale the grid
    map_w    = pixel_img.width
    canvas_w = max(map_w, grid.width)
    # Scale grid up to canvas width if needed
    if grid.width != canvas_w:
        scale_ratio = canvas_w / grid.width
        grid = grid.resize((canvas_w, int(grid.height * scale_ratio)), Image.NEAREST)
    # Scale map up to canvas width if narrower (no black bars)
    if map_w < canvas_w:
        scale_ratio = canvas_w / map_w
        pixel_img = pixel_img.resize((canvas_w, int(pixel_img.height * scale_ratio)), Image.NEAREST)

    combined = Image.new("RGB", (canvas_w, pixel_img.height + grid.height), (10, 10, 10))
    combined.paste(pixel_img, (0, 0))
    combined.paste(grid, (0, pixel_img.height))

    rb_differs = maps_differ_rb_yellow(mh["name"].replace(" ", ""))
    if rom_version == "yellow":
        subtitle = "( YELLOW )" if rb_differs else None
    else:
        subtitle = "( RED/BLUE )" if rb_differs else None
    title_scale = max(2, min(6, canvas_w // 180))
    title_bar = render_title_bar(mh["name"], canvas_w, scale=title_scale, subtitle=subtitle)
    final_h   = title_bar.height + combined.height
    final     = Image.new("RGB", (canvas_w, final_h), (10, 10, 10))
    final.paste(title_bar, (0, 0))
    final.paste(combined,  (0, title_bar.height))

    COMPARISON_DIR.mkdir(exist_ok=True)
    safe     = mh["name"].lower().replace(" ", "_").replace("'", "").replace("/", "_")
    out_path = COMPARISON_DIR / f"rom_{safe}_encounters.png"
    final.save(str(out_path))
    print(f"Saved: {out_path}")
    return out_path


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("map_name", nargs="?", help="Map/route name")
    p.add_argument("--scale", type=int, default=4)
    p.add_argument("--list", action="store_true")
    p.add_argument("--yellow", action="store_true", help="Use Yellow ROM (shortcut for --rom pokemon_yellow.gb)")
    p.add_argument("--rom", type=str, default=None, help="Path to any Gen 1 ROM; version auto-detected from header")
    args = p.parse_args()

    if args.list:
        print("Maps with encounter data:")
        for r in sorted(ROUTES): print(f"  {r}")
        return

    if not args.map_name:
        p.print_help()
        sys.exit(1)

    import old_map_render as _rm

    # Determine ROM path and version
    if args.rom:
        rom_path = Path(args.rom)
    elif args.yellow:
        rom_path = ROOT / "pokemon_yellow.gb"
    else:
        rom_path = ROOT / "pokemon_red.gb"

    _rm.ROM_PATH = rom_path
    with open(rom_path, "rb") as f:
        rom_bytes = f.read()
    detected = detect_rom_version(rom_bytes)
    rom_version = detected  # red, blue, or yellow — all have their own config now
    print(f"ROM: {rom_path.name} → detected as {detected!r} (using {rom_version!r} config)")

    make_map_encounter_image(args.map_name, pixel_scale=args.scale, rom_version=rom_version)


if __name__ == "__main__":
    main()
