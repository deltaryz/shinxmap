"""What the picture of a save (shared/report.js) needs to know about species, moves and held items, read from the ROMs: site/gen1/data/mon.json and site/gen2/data/mon.json with their .gz, and textfont-jp.png beside textfont.png, the kana of the games' own font.

    python3 -W ignore report_build.py          # writes the files. Needs the ROMs and disassemblies of README.md, "Inputs for a data build"
    python3 -W ignore report_build.py check    # writes nothing: exit 1 when the files are not those of a new build

Every table is found in each of the thirteen ROMs by its shape, and all games of a generation have to agree; where they do not, the build stops.
gen1: {i: [Pokedex number by the number the game uses inside, 0: none], t: [names of types], y: [[types], by Pokedex number - 1], g: [growth], m: [[name, type, power, PP], by move - 1]}
gen2: the same without i, and s: [gender ratio byte], o: [items by number], oc: {number: item, only in Crystal}, sh: {game: [[color 1, color 2] of a shiny one, by number]}, egg: {game: [picture, colors]} (Crystal has its own in spr-c.json), un: {game: [pictures of Unown B to Z]}. A picture is [width, height, pixels] as in sprites_build.py; a game that is missing has what the one in `like` has.
Growth: 0 medium fast, 1 and 2 used by nobody, 3 medium slow, 4 fast, 5 slow."""
import gzip, json, re, sys

import numpy as np
from PIL import Image

import extract      # puts the old tool on sys.path, which gen1_moves.py needs
import jp, jp2, pack
from gen1_moves import show
from gsc_extract import Gsc
from gsc_rom import lz
from sprites_build import D1, DEX, HERE, ROOT, SITE, SRC, cut, like, off, rgb, tiles, word

TYPES = {0: 'Normal', 1: 'Fighting', 2: 'Flying', 3: 'Poison', 4: 'Ground', 5: 'Rock', 7: 'Bug', 8: 'Ghost', 9: 'Steel', 20: 'Fire', 21: 'Water', 22: 'Grass', 23: 'Electric', 24: 'Psychic', 25: 'Ice', 26: 'Dragon', 27: 'Dark'}
ORDER = list(TYPES); T = lambda b: ORDER.index(b)
CURSE = 19      # the type of the move Curse, "???"


def table(rom, n, step, first=1):
    """where n entries of `step` bytes begin, each starting with its own number"""
    a = np.frombuffer(rom, np.uint8); ok = np.arange(len(a) - n * step); ok = ok[a[ok] == first]
    for i in range(1, n): ok = ok[a[ok + i * step] == first + i]
    assert len(ok) == 1, (n, step, len(ok)); return int(ok[0])


def agree(l, what):
    first = next(iter(l.values())); bad = [g for g, v in l.items() if v != first]; assert not bad, f'{what}: {bad} differ'; return first


def rom_of(v):
    if v in D1: return (ROOT / f'pokemon_{v}.gb' if v in ('red', 'blue', 'yellow') else jp.ROM(*jp.VERS[v][1:3])).read_bytes()
    if v == 'crystal-jp': return (SRC / 'roms/crystal-jp.gbc').read_bytes()
    if v.endswith('-jp'): return (SRC / f'roms/{v}-1{jp2.VERS[v][2]}.gbc').read_bytes()
    return (ROOT / f'gsc/pokemon_{v}.gbc').read_bytes()


def gen1():
    text = (ROOT / 'gsc/gen1/pokered/constants/pokemon_constants.asm').read_text().split('NUM_POKEMON_INDEXES')[0]; inside = []
    flat = lambda n: re.sub('[^A-Z]', '', n.upper().replace('\u2642', 'M').replace('\u2640', 'F')); num = {flat(n): i for i, n in enumerate(DEX[:151], 1)}
    for l in text.splitlines():
        h = re.match(r'\s*const(_skip)?\b\s*(\w*)', l)
        if h: inside += [0] * int(h[2] or 1) if h[1] else [num.get(flat(h[2]), 0)]
    assert len(inside) == 191 and sorted(filter(None, inside)) == list(range(1, 152)), len(inside)
    names = re.findall(r'^\s*const\s+(\w+)', (ROOT / 'gsc/gen1/pokered/constants/move_constants.asm').read_text(), re.M)[1:166]; out = {}
    for v in D1:
        rom = rom_of(v); s = table(rom, 150, 28); at = [s + i * 28 for i in range(150)]; order = bytes(inside[1:]); assert rom.count(order) == 1, (v, 'order')
        if v.startswith('yellow'): at.append(s + 150 * 28)
        else: at += [p for p in range(0x4000, 0x8000) if rom[p:p + 6] == bytes([151, 100, 100, 100, 100, 100])]
        assert len(at) == 151; m = table(rom, 165, 6)
        out[v] = {'y': [list(dict.fromkeys(T(b) for b in rom[p + 6:p + 8])) for p in at], 'g': [rom[p + 19] for p in at], 'm': [[show(names[i]), T(rom[p + 3]), rom[p + 2], rom[p + 5]] for i in range(165) for p in (m + i * 6,)]}
    return {'i': inside, 't': list(TYPES.values()), **agree(out, 'Gen 1')}


def symbols(v):
    sym = SRC / f'pokesilver-symbols/poke{v[:-3]}11.sym' if v.endswith('-jp') else HERE / f'sym/{v}.sym.gz'; S = {}
    for l in (gzip.open(sym, 'rt') if sym.suffix == '.gz' else open(sym)):
        h = re.match(r'(\w{2,3}):([4-7]\w{3}) (\w+)$', l)
        if h: S[h[3]] = off(int(h[1], 16), int(h[2], 16))
    return S


def gen2():
    us = {v: Gsc(v) for v in ('gold', 'silver', 'crystal')}; names = {v: g.items[:256] for v, g in us.items()}; moves = agree({v: g.moves for v, g in us.items()}, 'names of moves')
    assert agree({v: g.species[1:] for v, g in us.items()}, 'species') == DEX[:251] and names['gold'] == names['silver']
    clean = lambda l: ['' if re.match(r'Teru|\?|<', n) else re.sub('^[TH]m(?=\\d)', lambda h: h[0].upper(), n) for n in l]; o, c = clean(names['gold']), clean(names['crystal'])
    out, shiny, eggs, unown = {}, {}, {}, {}
    for v in ('gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp'):
        rom = rom_of(v); s = table(rom, 251, 32); m = table(rom, 251, 7); at = [s + i * 32 for i in range(251)]
        out[v] = {'y': [list(dict.fromkeys(T(b) for b in rom[p + 7:p + 9])) for p in at], 'g': [rom[p + 22] for p in at], 's': [rom[p + 13] for p in at],
                  'm': [[moves[i + 1], -1 if rom[p + 3] == CURSE else T(rom[p + 3]), rom[p + 2], rom[p + 5]] for i in range(251) for p in (m + i * 7,)]}
        crystal = v.startswith('crystal'); src = ROOT / ('gsc/pokecrystal' if crystal else 'jp_src/pokesilver' if v.endswith('-jp') else 'gsc/pokegold')
        if v == 'crystal-jp':      # no symbols: found as in sprites_build.py
            p = symbols('crystal')['PokemonPalettes']; b = rom_of('crystal')[p:p + 800]; assert rom.count(b) == 1; S = {'PokemonPalettes': rom.index(b), 'UnownPicPointers': 0x49 * 0x4000}
        else: S = symbols(v)
        col = lambda i, k: rgb(word(rom, S['PokemonPalettes'] + i * 8 + k) & 0x7fff)
        shiny[v] = [[col(i, 4), col(i, 6)] for i in range(1, 252)]
        if not crystal:
            pic = src / 'gfx/pokemon/egg/egg.png'; n = Image.open(pic).size[0] // 8; t = tiles(lz(rom, S['EggPic']), n); assert like(t, pic); eggs[v] = [cut(t), ['ffffff', col(253, 0), col(253, 2), '000000']]
        l = []; fix = (lambda b: b + 0x36) if crystal else (lambda b: {0x13: 0x1f, 0x14: 0x20, 0x1f: 0x2e}.get(b, b))
        for i in range(26):
            q = S['UnownPicPointers'] + i * 6; png = src / f'gfx/pokemon/unown_{chr(97 + i)}/front.png'; n = Image.open(png).size[0] // 8; hit = None
            for b in [fix(rom[q])] if crystal else [fix(rom[q]), *range(1, len(rom) // 0x4000)]:
                try: t = lz(rom, off(b, word(rom, q + 1)))
                except IndexError: continue
                if len(t) >= n * n * 16 and like(tiles(t, n), png): hit = tiles(t, n); break
            assert hit is not None, (v, 'Unown', i); l.append(cut(hit))
        unown[v] = l[1:]
    def once(l):
        kept, same = {}, {}
        for v, q in l.items():
            w = next((k for k in kept if kept[k] == q), None)
            if w: same[v] = w
            else: kept[v] = q
        return kept, same
    res = {'t': list(TYPES.values()), **agree(out, 'Gen 2'), 'o': o, 'oc': {str(i): n for i, n in enumerate(c) if n != o[i]}, 'like': {}}
    for k, l in (('sh', shiny), ('egg', eggs), ('un', unown)): res[k], same = once(l); res['like'][k] = same; print(k, 'kept for', list(res[k]), same)
    return res


def font(folder, v):
    """the 128 letters from $80 on"""
    a = np.asarray(Image.open(SRC / folder / 'gfx/font/font.png').convert('L')) < 128
    rom = rom_of(v); blob = np.packbits(a.reshape(8, 8, 16, 8).transpose(0, 2, 1, 3).reshape(128 * 8, 8), axis=1).tobytes(); assert rom.count(blob) == 1, (v, 'the font is not in the ROM')
    return Image.fromarray(~a).convert('1')


if __name__ == '__main__':
    made = {SITE / f'gen{n}/data/mon.json': json.dumps(f(), ensure_ascii=False, separators=(',', ':')) for n, f in ((1, gen1), (2, gen2))}
    fonts = {SITE / f'gen{n}/textfont-jp.png': font(*q) for n, q in ((1, ('pokegreen', 'green')), (2, ('pokesilver', 'gold-jp')))}
    if sys.argv[1:] == ['check']:
        bad = [q for q, t in made.items() if not q.is_file() or q.read_text() != t] + [q for q, i in fonts.items() if not q.is_file() or not np.array_equal(np.asarray(Image.open(q).convert('1')), np.asarray(i))]
        print('not those of a new build: ' + ', '.join(str(q.relative_to(SITE)) for q in bad) if bad else 'the files are those of a new build'); sys.exit(bool(bad))
    for q, t in made.items(): q.write_text(t); pack.pack(q); print(q.relative_to(HERE), len(t), 'bytes,', q.with_name(q.name + '.gz').stat().st_size, 'packed')
    for q, i in fonts.items(): i.save(q, optimize=True); print(q.relative_to(HERE), q.stat().st_size)
