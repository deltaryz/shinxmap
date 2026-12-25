#!/usr/bin/env python3
"""site/gen1/textfont.png and site/gen2/textfont.png: the games' own text font and text box, for the title bar of exported images.

128x72, black on white: the font's 128 tiles ($80 to $ff, 16 per row), then the box: corner, edge, corner, side, corner, corner.
Gen 1 from the two sheets the original tool reads from the ROM, Gen 2 from the decompilation (Gold, Silver and Crystal have the same letters and frame 1)."""
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent; W = HERE.parent
SOURCES = {'gen1': (W / 'old-renderer/rom_font.png', W / 'old-renderer/rom_font_extra.png', [0x79 - 0x60 + i for i in range(6)]),
           'gen2': (W / 'gsc/pokecrystal/gfx/font/font.png', W / 'gsc/pokecrystal/gfx/frames/1.png', range(6))}


def tile(img, i):
    n = img.width // 8; return img.crop((i % n * 8, i // n * 8, i % n * 8 + 8, i // n * 8 + 8))


for gen, (font, box, tiles) in SOURCES.items():
    out = Image.new('1', (128, 72), 1); out.paste(Image.open(font).convert('1', dither=0), (0, 0)); b = Image.open(box).convert('1', dither=0)
    for at, i in enumerate(tiles): out.paste(tile(b, i), (at * 8, 64))
    to = HERE / 'site' / gen / 'textfont.png'; out.save(to, optimize=True); print(to.relative_to(HERE), to.stat().st_size)
