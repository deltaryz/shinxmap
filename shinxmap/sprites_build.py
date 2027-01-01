"""The front pictures of all Pokemon, read from the ROMs: site/gen1/data/spr-*.json and site/gen2/data/spr-*.json with their .gz, for shared/sprites.js.

    python3 sprites_build.py                 # writes the files. Needs the ROMs and disassemblies of README.md, "Inputs for a data build"
    python3 sprites_build.py check           # writes nothing: exit 1 when the files are not those of a new build
    python3 sprites_build.py sheet FOLDER    # one picture for each game and scheme on a dark ground, to look at

Every picture is unpacked from the ROM as the game does it and laid beside the PNG of the disassembly; for the Japanese Crystal beside the one of the US game.
A file: {n: [names by number, letters only, m and f for the signs], p: {set: [[width, height, pixels], ...] by number}: cut to what can be seen, 4 pixels a byte, the first one highest, base64. The first set is whole, another one is {number: picture}, only what differs,
 g: {game: {p: set, c: {scheme: [[4 colors], ...]}, i: [which of these, by number]}}}. Crystal has the Egg behind the last number, for the Odd Egg.
Color 0 around a drawing is the background; sprites.js clears it from the edges, white inside stays. But for the gaps the outline closes, as inside Mankey's arms: sprite_holes.json, picked by delta one by one, a pixel in each. Their numbers (y * width + x) are the fourth of a picture. Its fifth are the pixels under "keep": there the outline is open, and without them the white behind would be cleared from the edge, as in Rapidash's tail.
Its sixth is there only where no flood from any pixels gives what delta cleared ("masks", from gaps_sync.py): one bit a pixel, row by row, the highest first, 1 is clear, base64. Then the fourth and fifth do not count.
The palettes are those of the battle screen: MonsterPalettes with SuperPalettes, in the US Yellow also CGBBasePalettes; PokemonPalettes between white and black in Gen 2. A scheme that is missing in c has one palette for everything: Gray and GB, and a Game Boy Color with a game that knows nothing of it (`gbc` of the map file)."""
import base64, gzip, hashlib, json, re, sys
from pathlib import Path

import numpy as np
from PIL import Image

import jp, jp2, pack
from gsc_rom import SHA1, lz

HERE = Path(__file__).resolve().parent; ROOT = HERE.parent; SITE = HERE / 'site'; SRC = ROOT / 'jp_src'
DEX = json.loads((SITE / 'shared/comp.json').read_text())['dex']
flat = lambda n: re.sub('[^a-z0-9]', '', n.lower().replace('\u2642', 'm').replace('\u2640', 'f'))      # as sprKey() in sprites.js
rgb = lambda v: '%02x%02x%02x' % tuple((v >> s & 31) << 3 | (v >> s & 31) >> 2 for s in (0, 5, 10))
word = lambda b, p: b[p] | b[p + 1] << 8
off = lambda bank, a: bank * 0x4000 + a - 0x4000
only1 = lambda l, what: l[0] if len(l) == 1 else sys.exit(f'{what}: {len(l)} places')


def unpack1(rom, p):
    """home/uncompress.asm: two layers of bits, runs of zeros, each row then the changes from pixel to pixel. -> array of 0 to 3, or None when there is no picture here"""
    w, h = rom[p] >> 4, rom[p] & 15
    if not (w == h and 5 <= w <= 7): return None
    bits = np.unpackbits(np.frombuffer(rom[p + 1:p + 2000], np.uint8)).tolist(); at = 0; H, W = h * 8, w * 8
    def bit():
        nonlocal at; at += 1; return bits[at - 1]
    try:
        first = bit(); raw = {}; mode = 0
        for k in (first, 1 - first):
            if raw: mode = 0 if not bit() else 1 + bit()
            out, zeros = [], not bit()
            while len(out) < W * H // 2:
                if zeros:
                    n = 0
                    while bit(): n += 1
                    v = 0
                    for _ in range(n + 1): v = v << 1 | bit()
                    out += [0] * (v + (2 << n) - 1); zeros = False
                else:
                    v = bit() << 1 | bit()
                    if v: out.append(v)
                    else: zeros = True
            if len(out) != W * H // 2: return None
            a = np.array(out, np.uint8).reshape(W // 2, H); raw[k] = np.stack([a >> 1, a & 1], 1).reshape(W, H).T      # pairs of pixels, column by column
    except IndexError: return None
    plain = lambda a: np.bitwise_xor.accumulate(a, axis=1)
    a, b = raw[first], raw[1 - first]; a = plain(a)
    if mode != 1: b = plain(b)
    if mode: b = b ^ a
    low, high = (a, b) if first == 0 else (b, a); return high << 1 | low


def tiles(b, n):
    """n x n tiles of 2 bits, column by column"""
    a = np.unpackbits(np.frombuffer(b[:n * n * 16], np.uint8)).reshape(n * n, 8, 2, 8); t = a[:, :, 1] << 1 | a[:, :, 0]
    return t.reshape(n, n, 8, 8).transpose(1, 2, 0, 3).reshape(n * 8, n * 8)


def cut(a):
    y, x = np.nonzero(a); a = a[y.min():y.max() + 1, x.min():x.max() + 1]; f = a.flatten(); f = np.append(f, np.zeros(-len(f) % 4, np.uint8)).reshape(-1, 4)
    return [a.shape[1], a.shape[0], base64.b64encode((f[:, 0] << 6 | f[:, 1] << 4 | f[:, 2] << 2 | f[:, 3]).tobytes()).decode()]


HOLES = json.loads((HERE / 'sprite_holes.json').read_text())


def holes(sets, names):
    """the picked gaps into the pictures of each set. Each must be white, with an outline all around, and named once"""
    for s, pics in sets.items():
        for n, spots in HOLES.get(s, {}).items():
            i = names.index(n); w, h, b = pics[i]; a = np.unpackbits(np.frombuffer(base64.b64decode(b), np.uint8)); a = (a[::2] << 1 | a[1::2])[:w * h]; done = set()
            for x, y in spots:
                k = y * w + x; assert a[k] == 0 and k not in done, (s, n, x, y); todo = [k]
                while todo:
                    q = todo.pop()
                    if a[q] or q in done: continue
                    assert 0 < q % w < w - 1 and 0 < q // w < h - 1, (s, n, x, y, 'open to the edge'); done.add(q); todo += [q - 1, q + 1, q - w, q + w]
            pics[i] = [w, h, b, [y * w + x for x, y in spots]]
        for n, spots in HOLES['keep'].get(s, {}).items():
            i = names.index(n); w, h, b, *more = pics[i]; pics[i] = [w, h, b, more[0] if more else [], [y * w + x for x, y in spots]]
        for n, m in HOLES.get('masks', {}).get(s, {}).items():
            if '0' in m: i = names.index(n); w, h, b, *more = pics[i]; assert m['0'][:2] == [w, h], (s, n, 'mask of another size'); pics[i] = [w, h, b, *(more + [[], []])[:2], m['0'][2]]


def gray(p): return 3 - np.asarray(Image.open(p).convert('L')) // 85


def like(a, p):
    """is it the PNG of the disassembly, the first picture of it? Its colors are the game's own, so each has to stand for one of the four"""
    im = Image.open(p).convert('RGB'); c = np.asarray(im).astype(int)[:a.shape[0]]; c = c[:, :, 0] << 16 | c[:, :, 1] << 8 | c[:, :, 2]
    return c.shape == a.shape and len(set(zip(a.flatten().tolist(), c.flatten().tolist()))) == len(set(a.flatten().tolist())) == len(set(c.flatten().tolist()))


# ---- Gen 1 ---------------------------------------------------------------------------
D1 = {'red': 'gsc/gen1/pokered', 'blue': 'gsc/gen1/pokered', 'yellow': 'gsc/gen1/pokeyellow', 'red-jp': 'jp_src/pokegreen', 'green': 'jp_src/pokegreen', 'blue-jp': 'jp_src/pokeblue', 'yellow-jp': 'jp_src/pokeyellow-jp'}
FILES1 = {'spr-rb': ('red', 'blue', 'blue-jp'), 'spr-rg': ('red-jp', 'green'), 'spr-y': ('yellow', 'yellow-jp')}


def gen1(ver):
    src = ROOT / D1[ver]; rom = (ROOT / f'pokemon_{ver}.gb' if ver in ('red', 'blue', 'yellow') else jp.ROM(*jp.VERS[ver][1:3])).read_bytes()
    assert hashlib.sha1(rom).hexdigest() in (src / 'roms.sha1').read_text(), ver
    a = np.frombuffer(rom, np.uint8); ok = np.arange(len(a) - 150 * 28); ok = ok[a[ok] == 1]
    for i in range(1, 150): ok = ok[a[ok + i * 28] == i + 1]
    stats = [only1(ok.tolist(), 'base stats') + i * 28 for i in range(150)]
    if ver.startswith('yellow'): stats.append(stats[0] + 150 * 28); assert rom[stats[150]] == 151
    else: m = [p for p in range(0x4000, 0x8000) if rom[p:p + 6] == bytes([151, 100, 100, 100, 100, 100])]; stats.append(only1(m, 'Mew'))
    pics = []
    for n, s in zip(DEX, stats):
        want = gray(src / 'gfx/pokemon/front' / (n.lower().replace('\u2642', 'm').replace('\u2640', 'f').replace(' ', '').replace("'", '') + '.png'))
        got = [q for q in (unpack1(rom, off(b, word(rom, s + 11))) for b in range(1, len(rom) // 0x4000)) if q is not None and q.shape == want.shape and (q == want).all()]; assert got and rom[s + 10] == want.shape[0] // 8 * 17, (ver, n); pics.append(cut(want))
    pal = re.findall(r'^\s*db (PAL_\w+)', (src / 'data/pokemon/palettes.asm').read_text(), re.M)[1:]; assert len(pal) == 151
    text = jp.settle((src / 'data/sgb/sgb_palettes.asm').read_text(), {{'green': '_GREEN'}.get(ver, '_' + ver.split('-')[0].upper())})
    def table(label):
        l = re.findall(r'^\s*RGB\s+([\d,\s]+);\s*(PAL_\w+)', text.split(label + ':')[1].split('assert_table_length')[0], re.M); v = {k: [int(x) for x in re.findall(r'\d+', q)] for q, k in l}
        c = [[q[i] | q[i + 1] << 5 | q[i + 2] << 10 for i in range(0, 12, 3)] for q in v.values()]; blob = b''.join(x.to_bytes(2, 'little') for q in c for x in q); assert rom.count(blob) == 1, (ver, label); return dict(zip(v, c)), rom.index(blob)
    schemes = {'sgb': table('SuperPalettes')[0]}
    if ver == 'yellow': schemes['gbc'] = table('CGBBasePalettes')[0]
    order = list(schemes['sgb']); assert bytes(order.index(p) for p in pal) in rom, 'MonsterPalettes'
    used = sorted(set(pal), key=order.index); return pics, {k: [[rgb(v) for v in c[p]] for p in used] for k, c in schemes.items()}, [used.index(p) for p in pal]


# ---- Gen 2 ---------------------------------------------------------------------------
OWN = ('Jynx',)      # the Japanese Crystal: no PNG to lay it beside
FILES2 = {'spr-g': ('gold', 'gold-jp'), 'spr-s': ('silver', 'silver-jp'), 'spr-c': ('crystal', 'crystal-jp')}


def symbols(v):
    """offset in the ROM of every label in switchable banks. gen 2; also for report_build.py"""
    sym = SRC / f'pokesilver-symbols/poke{v[:-3]}11.sym' if v in ('gold-jp', 'silver-jp') else HERE / f'sym/{v}.sym.gz'; S = {}
    for l in (gzip.open(sym, 'rt') if sym.suffix == '.gz' else open(sym)):
        h = re.match(r'(\w{2,3}):([4-7]\w{3}) (\w+)$', l)
        if h: S[h[3]] = off(int(h[1], 16), int(h[2], 16))
    return S


def gen2(ver, base=None):
    name, j = ver.split('-')[0], ver.endswith('-jp'); crystal = name == 'crystal'; cj = ver == 'crystal-jp'
    if j: _, file, r = jp2.VERS[ver]; p = SRC / 'roms' / ('crystal-jp.gbc' if cj else f'{file}-jp-1{r}.gbc')
    else: p = ROOT / f'gsc/pokemon_{ver}.gbc'
    rom = p.read_bytes(); src = ROOT / ('gsc/pokecrystal' if crystal else 'jp_src/pokesilver' if j else 'gsc/pokegold')
    if cj: from crystal_sym import SHA as sha
    else: sha = SHA1[ver] if not j else re.search(rf'^(\w{{40}}) \*?poke{name}11\.gbc$', (src / 'roms.sha1').read_text(), re.M)[1]
    assert hashlib.sha1(rom).hexdigest() == sha, ver
    S = symbols(ver)
    if cj:                                                   # no symbols for these three: the palettes are found as they are in the US game, the tables of pictures lie in the same places. Every picture is compared below
        t = next(int(l[:2], 16) * 0x4000 + int(l[3:7], 16) - 0x4000 for l in gzip.open(HERE / 'sym/crystal.sym.gz', 'rt') if l.endswith(' PokemonPalettes\n')); b = (ROOT / 'gsc/pokemon_crystal.gbc').read_bytes()[t:t + 100 * 8]; assert rom.count(b) == 1; S['PokemonPalettes'] = rom.index(b)      # a hundred of them: Jynx has other colors in Japan
        S['PokemonPicPointers'], S['UnownPicPointers'] = 0x48 * 0x4000, 0x49 * 0x4000
    fix = (lambda b: b + 0x36) if crystal else (lambda b: {0x13: 0x1f, 0x14: 0x20, 0x1f: 0x2e}.get(b, b))      # FixPicBank
    pics, cols = [], []
    for i, n in [*enumerate(DEX, 1), *([(253, 'Egg')] if crystal else [])]:      # the Odd Egg is the only one a page names
        q = S['UnownPicPointers'] if n == 'Unown' else S['PokemonPicPointers'] + (i - 1) * 6
        folder = src / 'gfx/pokemon' / {'Unown': 'unown_a', 'Mr. Mime': 'mr__mime', 'Nidoran\u2642': 'nidoran_m', 'Nidoran\u2640': 'nidoran_f', "Farfetch'd": 'farfetch_d', 'Ho-Oh': 'ho_oh'}.get(n, n.lower().rstrip('.'))
        png = next(f for f in (folder / f'front_{name}.png', folder / 'front.png') if f.is_file()); size = Image.open(png).size[0] // 8
        if n != 'Egg': assert rom[S['BaseData'] + (i - 1) * 32 + 17] == size * 17, (ver, n, 'size')
        banks = [fix(rom[q])] if crystal else range(1, len(rom) // 0x4000); hit = None
        for b in banks:
            try: t = lz(rom, off(b, word(rom, q + 1)))
            except IndexError: continue
            if len(t) >= size * size * 16 and (like(tiles(t, size), png) or cj and n in OWN): hit = tiles(t, size); break
        assert hit is not None, (ver, n, png); pics.append(cut(hit)); c = S['PokemonPalettes'] + i * 8; cols.append(['ffffff', rgb(word(rom, c) & 0x7fff), rgb(word(rom, c + 2) & 0x7fff), '000000'])
    keep = []; at = []
    for c in cols:
        if c not in keep: keep.append(c)
        at.append(keep.index(c))
    return pics, {'gbc': keep, **({} if crystal else {'sgb': keep})}, at


def build(only=None):
    """only: names of files, all without it"""
    out = {}
    for gen, files, read in ((1, FILES1, gen1), (2, FILES2, gen2)):
        for f, vers in files.items():
            if only is not None and f not in only: continue
            sets, games = {}, {}
            for v in vers:
                pics, c, at = read(v); first = next(iter(sets.values()), None); own = {i: p for i, p in enumerate(pics) if first and first[i] != p}
                if not first: sets[v] = pics
                elif own: sets[v] = own
                if c.get('gbc') is c.get('sgb') and 'gbc' in c: c = {'all': c['gbc']}      # Gold and Silver: the same on both
                same = next((g for g in games.values() if g['c'] == c and g['i'] == at), None)
                games[v] = {'p': v if v in sets else next(iter(sets)), 'c': c, 'i': at} if not same or v in sets and same['p'] != v else same; print(f, v, 'own pictures:', len(pics) if sets.get(v) is pics else [DEX[i] if i < len(DEX) else 'Egg' for i in own])
            names = [flat(n) for n in [*DEX[:151 if gen == 1 else 251], *(['Egg'] if f == 'spr-c' else [])]]; first = games[vers[0]]; holes(sets, names)
            for v in vers[1:]:
                g = games[v]; games[v] = {k: q for k, q in g.items() if first[k] != q}      # what is not there is that of the first game
            out[SITE / f'gen{gen}/data/{f}.json'] = json.dumps({'n': names, 'p': {k: q for k, q in sets.items()}, 'g': games}, separators=(',', ':'))
    return out


def sheet(folder):
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True)
    for f in sorted(SITE.glob('gen*/data/spr-*.json')):
        d = json.loads(f.read_text()); base = next(iter(d['g'].values())); first = next(iter(d['p'].values()))
        for v, g in d['g'].items():
            g = {**base, **g}; own = d['p'][g['p']]
            for s, cols in g['c'].items():
                W = 21; im = Image.new('RGB', (W * 58, -(-len(first) // W) * 58), (18, 60, 60))
                for i in range(len(first)):
                    w, h, b, *more = own[i] if isinstance(own, list) else own.get(str(i), first[i]); q = np.frombuffer(base64.b64decode(b), np.uint8); a = np.stack([q >> 6, q >> 4 & 3, q >> 2 & 3, q & 3], 1).flatten()[:w * h].reshape(h, w)
                    out = np.pad(a == 0, 1, constant_values=True); seen = np.zeros_like(out); seen[0] = True
                    for k in more[0] if more else (): seen[k // w + 1, k % w + 1] = True
                    for k in more[1] if len(more) > 1 else (): out[k // w + 1, k % w + 1] = False
                    while True:
                        n = seen.copy(); n[1:] |= seen[:-1]; n[:-1] |= seen[1:]; n[:, 1:] |= seen[:, :-1]; n[:, :-1] |= seen[:, 1:]; n &= out
                        if (n == seen).all(): break
                        seen = n
                    if len(more) > 2: seen[1:-1, 1:-1] = np.unpackbits(np.frombuffer(base64.b64decode(more[2]), np.uint8))[:w * h].reshape(h, w)
                    c = np.array([[int(x[k:k + 2], 16) for k in (0, 2, 4)] for x in cols[g['i'][i]]], np.uint8)[a]; m = Image.fromarray((~seen[1:-1, 1:-1] * 255).astype(np.uint8)); im.paste(Image.fromarray(c), (i % W * 58 + 1 + (56 - w) // 2, i // W * 58 + 1 + (56 - h) // 2), m)
                im.save(folder / f'{f.stem}-{v}-{s}.png')


if __name__ == '__main__':
    if sys.argv[1:2] == ['sheet']: sheet(sys.argv[2]); sys.exit()
    made = build()
    if sys.argv[1:] == ['check']:
        bad = [p.name for p, t in made.items() if not p.is_file() or p.read_text() != t]; print('not those of a new build: ' + ', '.join(bad) if bad else 'the files are those of a new build'); sys.exit(bool(bad))
    for p, t in made.items(): p.write_text(t); pack.pack(p); print(p.relative_to(HERE), len(t), 'bytes,', p.with_name(p.name + '.gz').stat().st_size, 'packed')
