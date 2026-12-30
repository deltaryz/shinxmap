#!/usr/bin/env python3
"""type_icons.py FOLDER: site/shared/types.png, the type icons of Pokemon Emerald's summary screen, 32 x 14 each, under each other in the order of KINDS in report.js.
FOLDER holds graphics/types of https://github.com/pret/pokeemerald: a PNG per type (only its indices count) and move_types_1.pal to move_types_3.pal."""
import pathlib, sys
from PIL import Image
# the palette of each type: sMoveTypeToOamPaletteNum in src/pokemon_summary_screen.c, 13 to 15 there
ICONS = (('normal', 1), ('fire', 1), ('water', 2), ('grass', 3), ('electric', 1), ('ice', 2), ('fight', 1), ('poison', 2), ('ground', 1), ('flying', 2), ('psychic', 2), ('bug', 3), ('rock', 1), ('ghost', 2), ('dragon', 3), ('dark', 1), ('steel', 1))
level = lambda v: round(255 * max(0, (v / 255 - .2) / .8) ** 1.5)      # more contrast than on the GBA, so the text stands out (delta)
src = pathlib.Path(sys.argv[1]); pal = {n: [tuple(map(int, l.split())) for l in (src / f'move_types_{n}.pal').read_text().splitlines()[3:] if l.strip()] for n in (1, 2, 3)}
sheet = Image.new('RGBA', (32, 14 * len(ICONS)))
for i, (name, p) in enumerate(ICONS):
    icon = Image.open(src / f'{name}.png'); assert icon.mode == 'P' and icon.size == (32, 16), name
    for y in range(16):
        for x in range(32):
            v = icon.getpixel((x, y)); assert v == 0 or 0 < y < 15, name      # color 0 is see-through; the first and the last row are empty
            if v: sheet.putpixel((x, y - 1 + 14 * i), (*map(level, pal[p][v]), 255))
sheet.save(pathlib.Path(__file__).parent / 'site/shared/types.png', optimize=True)
