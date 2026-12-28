"""The Japanese games as versions of the same pipeline: red-jp, green, blue-jp, yellow-jp here, gold-jp and silver-jp in jp2.py. Sources: jp_src/ in the repo root (Narishma's disassemblies, delta's own ROMs), never part of the site.

    python3 jp.py              # writes rg.json (Red and Green), bj.json (Blue), yj.json (Yellow) into site/gen1/data, as differences to rb.json and y.json, gsj.json (Gold and Silver) into site/gen2/data, to gs.json; after build.py
    python3 jp.py check        # writes nothing: every table on the page against the bytes of the ROM, then the files against a new build
    python3 jp.py revs         # what the earlier revisions of the ROMs have different in anything the page shows

The disassembly is read as text, nothing of it is run. Its IF DEF lines are settled for one version and revision in a temporary copy, so the readers written for the US games read it unchanged.
Addresses are found in the ROM by the shape of a table and have to be unique: there is no symbol file for these games. Shown is the last revision (Red and Green 1.1, Yellow 1.3)."""
import atexit, hashlib, json, re, shutil, sys, tempfile
from pathlib import Path

import numpy as np

import extract
from extract import A, R, W, ROOT
import gen1_track
import trainer_reader as T

HERE = Path(__file__).resolve().parent
SRC = ROOT / 'jp_src'
ROM = lambda n, r: SRC / 'roms' / f'Pocket Monsters - {n} (Japan){f" (Rev {r})" if r else ""} (SGB Enhanced).gb'
# version: folder, name of the ROM, last revision, title, its checksum (what the Game Boy Color goes by), defined symbols
VERS = {'red-jp': ('pokegreen', 'Aka', 1, b'POKEMON RED', 0x14, '_RED'), 'green': ('pokegreen', 'Midori', 1, b'POKEMON GREEN', 0xAA, '_GREEN'),
        'blue-jp': ('pokeblue', 'Ao', 0, b'POKEMON BLUE', 0x61, '_BLUE'), 'yellow-jp': ('pokeyellow-jp', 'Pikachu', 3, b'POKEMON YELLOW', 0x15, '_YELLOW')}
FILES = {'rg': ('rb', ('red-jp', 'green')), 'bj': ('rb', ('blue-jp',)), 'yj': ('y', ('yellow-jp',))}      # data file -> the US file it is stored against, its games
US = {'red-jp': 'red', 'green': 'blue', 'blue-jp': 'blue', 'yellow-jp': 'yellow'}      # whose reader fits
SHA = {}                                                    # file name -> sha1, from the disassemblies
for f in ('pokegreen', 'pokeblue', 'pokeyellow-jp'):
    if (SRC / f).is_dir(): SHA.update({h: n for h, n in re.findall(r'^(\w{40}) \*?(\S+)', (SRC / f / 'roms.sha1').read_text(), re.M)})


def settle(text, defs):
    """IF DEF(...) for the symbols of a version and revision; other conditions (inside macros) stay as they are"""
    out, st = [], []                                         # st: [settled here?, this branch on, one was on already]
    truth = lambda c: any(d in defs for d in re.findall(r'DEF ?\((_(?:RED|GREEN|BLUE|YELLOW|REV\d|\w+_VC))\)', c))
    for l in text.splitlines(keepends=True):
        h = re.match(r'\s*(IF|ELIF|ELSE|ENDC)\b(.*)', l, re.I); h = h and [0, h[1].upper(), h[2]]
        if h and h[1] == 'IF':
            mine = bool(re.match(r'\s*DEF ?\(_(RED|GREEN|BLUE|YELLOW|REV\d|\w+_VC)\)', h[2])); on = truth(h[2]) if mine else True; st.append([mine, on, on])
            if mine: continue
        elif h and st and st[-1][0]:
            if h[1] == 'ENDC': st.pop()
            else: on = not st[-1][2] and (h[1] == 'ELSE' or truth(h[2])); st[-1][1:] = [on, st[-1][2] or on]
            continue
        elif h and h[1] == 'ENDC': st.pop()
        if all(q[1] for q in st): out.append(l)
    assert not st, text[:200]; return ''.join(out)


def tree(ver, rev):
    """the settled copy: only what the readers open"""
    folder, _, _, _, _, sym = VERS[ver]; top = Path(tempfile.mkdtemp(prefix='shinx-jp-')); atexit.register(shutil.rmtree, top, True); to = top / folder
    for d in ('constants', 'data', 'scripts', 'engine', 'home', 'ram', 'gfx/tilesets'):
        for p in (SRC / folder / d).rglob('*'):
            if p.suffix not in ('.asm', '.bst'): continue
            q = to / p.relative_to(SRC / folder); q.parent.mkdir(parents=True, exist_ok=True); q.write_text(settle(p.read_text(), {sym, f'_REV{rev}'}) if p.suffix == '.asm' else p.read_text())
    return to


word = lambda rom, p: rom[p] | rom[p + 1] << 8


def only1(l, what): l = list(l); assert len(l) == 1, (what, len(l), l[:4]); return l[0]
def spot(rom, blob, what): return only1([m.start() for m in re.finditer(b'(?=' + re.escape(bytes(blob)) + b')', rom)], what)


def addresses(rom, src, yellow):
    """where the tables are: found by their shape, no address is written down here"""
    txt = (src / 'constants/map_constants.asm').read_text(); dims = [(int(h), int(w)) for w, h in re.findall(r'^\s*map_const\s+\w+,\s*(\d+),\s*(\d+)', txt, re.M)]; n = len(dims); ids = {c: i for i, c in enumerate(re.findall(r'^\s*map_const\s+(\w+)', txt, re.M))}
    known = [i for i, d in enumerate(dims) if d != (0, 0)]; assert known[0] == 0
    top = len(rom) // 0x4000; a = np.frombuffer(rom, np.uint8)
    def runs(ok, step):                                      # where this holds for every map
        at = np.arange(len(ok) - step * n)
        for i in known: at = at[ok[at + step * i]]
        return at.tolist()
    ptrs = [p - 1 for p in runs((a >= 0x40) & (a < 0x80), 2) if p]; banks = [b for b in runs((a > 0) & (a < top), 1)]
    heads = {(q // 0x4000, q % 0x4000 + (0x4000 if q >= 0x4000 else 0)) for q in (m.start() for m in re.finditer(re.escape(bytes((0, *dims[0]))), rom, re.S))}      # Pallet Town first: tileset 0 and its size
    ptrs = [p for p in ptrs if any(word(rom, p) == h[1] for h in heads)]; banks = [b for b in banks if any(rom[b] == h[0] for h in heads)]
    def fits(p, b):
        for i in known:
            q = R.bank_addr(rom[b + i], word(rom, p + 2 * i))
            if q + 3 > len(rom) or rom[q] >= 25 or (rom[q + 1], rom[q + 2]) != dims[i]: return False
        return True
    P, B = only1([(p, b) for p in ptrs for b in banks if fits(p, b)], 'map headers')
    us = 'yellow' if yellow else 'red'; kinds = 25 if yellow else 24; own = extract.SOURCES[us][1].read_bytes()[R.ROM_CONFIGS[us]['TILESET_HEADER_OFFSET']:]      # counters, grass and what moves are those of the US game, the pointers are not
    ts = only1([p for p in range(len(rom) - kinds * 12) if rom[p + 7:p + 12] == own[7:12] and all(rom[p + i * 12 + 7:][:5] == own[i * 12 + 7:][:5] and 0 < rom[p + i * 12] < top for i in range(kinds))], 'tileset headers')
    coords = bytes(v for m, x, y in re.findall(r'^\s*hidden_item\s+(\w+),\s*(\d+),\s*(\d+)', (src / 'data/events/hidden_item_coords.asm').read_text(), re.M) for v in (ids[m], int(y), int(x)))
    ev = (src / 'data/events/hidden_events.asm').read_text(); table = ev.split('HiddenEventMaps')[1]
    if yellow: l = [ids[m] for m in re.findall(r'^\s*(?:hidden_event_map|dbw)\s+(\w+)', table, re.M)]; where = only1([p for p in range(len(rom) - 3 * len(l)) if rom[p] == l[0] and all(rom[p + 3 * i] == m and 0x40 <= rom[p + 3 * i + 2] < 0x80 for i, m in enumerate(l)) and rom[p + 3 * len(l)] == 255], 'hidden events')
    else: l = [ids[m] for m in re.findall(r'^\s*(?:hidden_event_map|db)\s+([A-Z]\w+)', table, re.M) if m in ids]; where = spot(rom, l + [255], 'hidden events')
    return {'TILESET_HEADER_OFFSET': ts, 'MAP_HEADER_BANKS': B, 'MAP_HEADER_POINTERS': P, 'NUM_MAPS': n, 'HIDDEN_ITEM_COORDS': spot(rom, coords + b'\xff', 'hidden items'), 'HIDDEN_EVENT_MAPS': where, 'HIDDEN_EVENT_BANK': where // 0x4000, 'HIDDEN_EVENT_FORMAT': 'yellow' if yellow else 'rb', 'SOURCE': src}


def flags(rom, src, cfg):
    """wEventFlags, from the first trainer of Viridian Forest: his header names byte and bit of his flag"""
    g = type('G', (), {'src': src})(); n = gen1_track.consts(g, 'event_constants.asm')['EVENT_BEAT_VIRIDIAN_FOREST_TRAINER_0']; m = re.findall(r'^\s*map_const\s+(\w+)', (src / 'constants/map_constants.asm').read_text(), re.M).index('VIRIDIAN_FOREST')
    bank = rom[cfg['MAP_HEADER_BANKS'] + m]; q = R.bank_addr(bank, word(rom, cfg['MAP_HEADER_POINTERS'] + 2 * m)); text = R.bank_addr(bank, word(rom, q + 5)); i = 0
    while True:                                              # the first text that loads a trainer header: text_asm, ld hl
        p = R.bank_addr(bank, word(rom, text + 2 * i)); i += 1
        if rom[p] == 8 and rom[p + 1] == 0x21: h = R.bank_addr(bank, word(rom, p + 2)); assert (n - rom[h]) % 8 == 0; return word(rom, h + 2) - (n - rom[h]) // 8


def ready(rev=None):
    """makes the versions known to the readers. rev: {version: revision}, else the last one"""
    for ver, (folder, name, last, title, _, _) in VERS.items():
        r = (rev or {}).get(ver, last); p = ROM(name, r); rom = p.read_bytes(); src = tree(ver, r)
        assert hashlib.sha1(rom).hexdigest() in SHA and rom[0x134:0x143].startswith(title) and rom[0x14C] == r, p.name
        cfg = addresses(rom, src, ver.startswith('yellow')); cfg['EVENT_FLAGS'] = flags(rom, src, cfg); cfg['NICKS'] = NICKS
        t = '\n'.join(p.read_text() for p in sorted((src / 'engine/events').glob('*.asm'))); evo = 'InGameTrade_CheckForTradeEvo:' in t; cfg['TRADE_EVO'] = evo; assert evo == (ver not in ('red-jp', 'green'))
        if evo: assert re.search(r"cp 'ゴ'\n\tret nz\n" if ver == 'blue-jp' else r'cp MACHOKE\n\tjr z, .tradeEvo\n\tcp HAUNTER', t)      # ゴースト (Haunter), ゴローン (Graveler), ゴーリキー (Machoke)
        extract.SOURCES[ver] = (src, p); R.ROM_CONFIGS[ver] = cfg; T.REPO_DIRS[ver] = src


names = T._load_trainer_names
T._load_trainer_names = lambda ver: names(US.get(ver, ver))      # the classes in English; their order is compared in check


# ---- what is read in another way --------------------------------------------------
# the nicknames of traded Pokemon in letters: names of that spelling as they are written, the rest by sound
NICKS = dict(zip('テリー バリバリ パウーン おしょう なめぞう まさこ おマル リンダ チャッピー ロダン まさる どうらく アッカ ぎゅうた ゴーすけ さぶろう オスカル ロモたん ぐりお マイム ベタぼう つんつん ごんすけ セザンヌ リッキー'.split(),
                 'TERRY BARIBARI PAUUN OSHOU NAMEZOU MASAKO OMARU LINDA CHAPPY RODIN MASARU DOURAKU AKKA GYUUTA GOOSUKE SABUROU OSCAR ROMOTAN GURIO MIME BETABOU TSUNTSUN GONSUKE CEZANNE RICKY'.split(), strict=True))


class Game(extract.Game):
    """The hidden items are those of the event table, which the game acts on. The table of their tiles, which gives each its flag, holds other tiles for some in Red and Green"""

    def events(self, func):
        """{map: [(y, x, argument)]} of one function in data/events/hidden_events.asm, each compared with the bytes of the ROM"""
        t = (self.src / 'data/events/hidden_events.asm').read_text(); rom, bank, at = self.rom, self.cfg['HIDDEN_EVENT_BANK'], self.cfg['HIDDEN_EVENT_MAPS']; out, addr = {}, set()
        if self.yellow: rows = [(rom[p], word(rom, p + 1)) for p in range(at, at + 3 * 256, 3)]; rows = rows[:next(i for i, r in enumerate(rows) if r[0] == 255)]
        else: n = rom.index(255, at) - at; rows = [(rom[at + i], word(rom, at + n + 1 + 2 * i)) for i in range(n)]
        labels = re.findall(r'^\s*(?:hidden_event_map|dbw)\s+(\w+)', t, re.M); assert [self.ids[m] for m in labels] == [r[0] for r in rows]
        blocks = dict(re.findall(r'^\s*hidden_events_for\s+(\w+)\n(.*?)^\s*db -1', t, re.M | re.S))
        for name, (m, p) in zip(labels, rows):
            p = R.bank_addr(bank, p); l = re.findall(r'^\s*hidden_\w+\s+(\d+),\s*(\d+),\s*(\w+)', blocks[name], re.M)
            for x, y, f in l:
                assert (rom[p], rom[p + 1]) == (int(y), int(x)), (self.ver, name, x, y)
                if f == func: out.setdefault(m, []).append((rom[p], rom[p + 1], rom[p + 2])); addr.add(rom[p + 3:p + 6])
                p += 6
            assert rom[p] == 255, (self.ver, name)
        assert len(addr) == 1, addr; return out

    def hidden_items(self, m):
        if not hasattr(self, 'hid'): self.hid = self.events('HiddenItems')
        name = R._load_item_names(); mine = [(y, x, name[a]) for y, x, a in self.hid.get(m, [])]; table = extract.Game.hidden_items(self, m)
        assert self.ver in ('red-jp', 'green') or sorted(mine) == sorted(table), (self.ver, m, mine, table)
        return [q for q in table if q in mine] + [q for q in mine if q not in table]      # in the order of the US file


class Keys(gen1_track.Keys):
    """Red and Green: FindHiddenItemOrCoinsIndex starts at 0, not at -1, and returns the end mark, 255, for a tile that is not in the table. Flag 255 lies past the flags, in the top bit of wFossilItem.
    Six items share it, so the game does not keep which was taken: they get a key without a flag. All can be had: choosing a fossil in the lab on Cinnabar Island writes that byte anew, even when the player then says no"""

    def __init__(self, g):
        super().__init__(g); t = (g.src / 'engine/events/hidden_items.asm').read_text().split('FindHiddenItemOrCoinsIndex:')[1]
        self.pairs, self.own = [], 'ld c, 0\n.loop\n' in t; assert self.own == (g.ver in ('red-jp', 'green')) and (self.own or 'ld c, -1\n.loop\n\tinc c' in t)
        if self.own:                                         # c counts a row only when it gets past it by the map or by the line: a row of the same map and line but another column is not counted
            for rows in (self.hidden, self.coins):
                l = [*rows]
                for m, y, x in l: rows[m, y, x] = self.count(l, m, y, x)
            assert len(set(self.hidden.values())) == len(self.hidden)
            self.pairs = [[q for q in self.coins if self.coins[q] == i] for i in sorted({*self.coins.values()}) if [*self.coins.values()].count(i) > 1]; assert len(self.pairs) == 3 and all(len(p) == 2 for p in self.pairs)      # two coins on one flag: the first taken takes the other away

    def count(self, rows, m, y, x):
        c = 0
        for q in rows:
            if q == (m, y, x): return c
            if q[:2] != (m, y): c += 1
        return 255

    def buried(self, m, x, y):
        if any((m, y, x) in p for p in self.pairs): return f'x:{self.g.const[m]}:hidden:COINS_{x}_{y}'
        if (m, y, x) in self.hidden or (m, y, x) in self.coins: return super().buried(m, x, y)
        assert self.own; name = next(q[2] for q in self.g.hidden_items(m) if q[:2] == (y, x)); return f'x:{self.g.const[m]}:hidden:{name}'


def wild(src, yellow):
    """(grass and water, Super Rod) by map, through the readers of the US games"""
    s = '_Y' if yellow else ''; new = {'MAPS_DIR' + s: src / 'data/wild/maps', 'GW_FILE' + s: src / 'data/wild/grass_water.asm', 'SR_FILE' + s: src / 'data/wild/super_rod.asm', 'MC_FILE': src / 'constants/map_constants.asm'}; old = {k: getattr(W, k) for k in new}
    for k, v in new.items(): setattr(W, k, v)
    a, b, c, d = W._build()
    for k, v in old.items(): setattr(W, k, v)
    return (b, d) if yellow else (a, c)


hexc = lambda c: '%02x%02x%02x' % tuple(A._c(*c))
def palettes(ver):
    """the map palettes of the Super Game Boy, read in the disassembly and found in the ROM"""
    src, rom = extract.SOURCES[ver]; t = (src / 'data/sgb/sgb_palettes.asm').read_text(); pal = {n: [tuple(int(v) for v in c.split(',')) for c in re.findall(r'(\d+,\s*\d+,\s*\d+)', l)] for l, n in re.findall(r'^\s*RGB\s+([\d,\s]+);\s*(PAL_\w+)', t, re.M)}
    assert all(len(p) == 4 for p in pal.values()) and len(pal) > 25; spot(rom.read_bytes(), b''.join((r | g << 5 | b << 10).to_bytes(2, 'little') for p in pal.values() for r, g, b in p), 'palettes'); return {k: [hexc(c) for c in p] for k, p in pal.items()}


# What a Game Boy Color paints an old cartridge with goes by the sum over its title (SameBoy BootROMs/cgb_boot.asm, commit ea667ad79aa28409f034b1fd6da7304e1844750d): TitleChecksums, PalettePerChecksum, PaletteCombinations, Palettes.
# $14 -> 13 (map Palettes[4]) and $61 with E as fourth letter -> 11 (28) are Red and Blue as in the US; $AA -> 14 (3, 4, 29): Green; $15 -> 3 (24, 24, 24): Yellow, which knows nothing of the Game Boy Color in Japan
GBC = {'red-jp': ('RED', None), 'green': ('GREEN', [0x7FFF, 0x1BEF, 0x6180, 0x0000]), 'blue-jp': ('BLUE', None), 'yellow-jp': ('YELLOW', [0x7FFF, 0x03FF, 0x001F, 0x0000])}
rgb5 = lambda v: hexc((v & 31, v >> 5 & 31, v >> 10 & 31))


def moving(key):
    """for anim.py: the code that moves water and flowers, the picture of the flower for each counter 0 to 3, the headers of the tilesets"""
    got = []
    for ver in FILES[key][1]:
        rom = extract.SOURCES[ver][1].read_bytes(); p = only1([h.start() for h in re.finditer(rb'\xfe\x14\xd8\xfe\x15\x28', rom[:0x4000])], 'moving tiles'); code = rom[p:p + 100]
        two, four = re.search(rb'\xe6\x01\x21(..)\x28.\x21(..)\x11', code, re.S), re.search(rb'\xe6\x03\xfe\x02\x21(..)\x38.\x21(..)\x28.\x21(..)\x11', code, re.S); assert bool(two) != bool(four) and bool(two) == (key == 'rg')
        a = [int.from_bytes(q, 'little') for q in (two or four).groups()]; pic = [rom[q:q + 16] for q in a]; flowers = [pic[0], pic[1]] * 2 if two else [pic[i] for i in (0, 0, 1, 2)]; 
        got.append((code[:a[0] - p], flowers, rom[R.ROM_CONFIGS[ver]['TILESET_HEADER_OFFSET']:][:12 * (25 if key == 'yj' else 24)]))
    assert all(q[1] == got[0][1] and q[2][11::12] == got[0][2][11::12] for q in got); return got[0]


# ---- the files --------------------------------------------------------------------
GONE = object()
def diff(a, b):
    """what makes b out of a: {'~': {key: ...}, '-': [keys that go]} for an object,  {'@': {place: ...}} for a list of the same length, {'-': [what goes], '+': [what comes at the end]} for a list of names, else the new value"""
    if a == b: return GONE
    if isinstance(a, dict) and isinstance(b, dict):
        new = {k: v if (v := diff(a[k], b[k]) if k in a else b[k]) is not GONE else GONE for k in b}; new = {k: v for k, v in new.items() if v is not GONE}; less = [k for k in a if k not in b]
        p = {**({'~': new} if new else {}), **({'-': less} if less else {})}
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b) > 1: p = {'@': {str(i): v for i, (x, y) in enumerate(zip(a, b)) if (v := diff(x, y)) is not GONE}}
    elif isinstance(a, list) and isinstance(b, list) and all(isinstance(q, str) for q in a + b): p = {**({'-': l} if (l := [q for q in a if q not in b]) else {}), **({'+': l} if (l := [q for q in b if q not in a]) else {})}
    else: return b
    return p if patch(a, p) == b and len(text(p)) < len(text(b)) else b


def patch(a, p):
    """apply(), as in site/shared/data.js"""
    if isinstance(a, list) and isinstance(p, dict) and p.keys() & {'-', '+'}: return [q for q in a if q not in p.get('-', [])] + p.get('+', [])
    if isinstance(p, dict) and p.keys() & {'~', '-'}: return {**{k: v for k, v in a.items() if k not in p.get('-', [])}, **{k: patch(a.get(k), v) for k, v in p.get('~', {}).items()}}
    if isinstance(p, dict) and '@' in p: return [patch(v, p['@'][str(i)]) if str(i) in p['@'] else v for i, v in enumerate(a)]
    return p


text = lambda d: json.dumps(d, ensure_ascii=False, separators=(',', ':'))
plain = lambda d: json.loads(json.dumps(d))                 # numbers as keys become text, as in the file


def renamed(d, to):
    """the US file with the names of the Japanese games in place of its own: e of the maps, v of shops, Pokemon and choices, the gifts only one game has"""
    d = json.loads(json.dumps(d)); new = {a: b for b, a in to.items()}
    for m in d['maps'].values():
        m['e'] = {b: m['e'][a] for b, a in to.items()}
        for x in m.get('xt') or []:
            if len(x) > 4: x[4] = new.get(x[4], x[4])
    for q in [q for m in d['maps'].values() for q in m.get('sh', []) + m.get('pm', [])] + d['ch']:
        if 'v' in q: q['v'] = new.get(q['v'], q['v'])
    return d


def full(rev=None):
    """{key: the whole map file} of the Japanese games, and what goes with it"""
    import build as B, mechanics as M, anim, save_build as S, comp_build as C, interiors
    ready(rev); B.Game = Game; B.report = {k: {} if k in ('fly', 'fly_no', 'more') else [] for k in ('out_of_reach', 'dormant_warps', 'edges_without_crossing', 'fly', 'fly_no', 'more')}; B.roms = {v: extract.SOURCES[v][1].read_bytes() for v in VERS}
    for v in VERS: B.report['fly'][v], B.report['fly_no'][v] = [], []; B.WILD[v] = (*wild(extract.SOURCES[v][0], v.startswith('yellow')), '')
    pal = {v: palettes(v) for v in VERS}; out = {}; site = {f: json.loads((B.SITE / f'data/{f}.json').read_text()) for f in ('rb', 'y')}
    for key, (us, vers) in FILES.items():
        ver = vers[-1]; g = Game(ver); base = site[us]; sgb = dict(pal[vers[0]])
        if key == 'rg': same(Game('red-jp'), g); sgb |= {k + '@green': v for k, v in pal['green'].items()}
        gbc = {GBC[v][0]: [rgb5(c) for c in GBC[v][1]] if GBC[v][1] else site['rb']['palettes']['gbc'][GBC[v][0]] for v in vers}
        d = plain(B.export(key, g, list(vers), dict(sgb=sgb, gbc={'RED': gbc.get('RED', []), **gbc}, map=GBC[ver][0]), False, Keys))
        if 'red-jp' not in vers: del d['palettes']['gbc']['RED']; d['palettes']['sgb'].pop('RED', None)
        assert d['maps'].keys() == base['maps'].keys() and d['region'] == base['region'] and d['size'] == base['size'] and all(all(m[k] == base['maps'][i][k] for k in ('n', 'w', 'h', 'up', 't')) for i, m in d['maps'].items()), key
        d['inn'], d['frames'] = base['inn'], base['frames']      # the same maps with the same doors stand where those of the US games stand
        assert all([[k['k'], k['c'], k['d']] for k in m['m']] == [[k['k'], k['c'], k['d']] for k in base['maps'][i]['m']] for i, m in d['maps'].items() if not m['n'].startswith('Cerulean Cave')), key
        d['an'] = anim.gen1(key, d['tilesets']); src = extract.SOURCES[ver][0]
        M.FILES[key] = (1, None, src, vers); M.PICS[key] = M.PICS[us]; pics = M.put(key, d); d = plain(d)
        assert 'Coins' not in d['nm']
        if any(re.search(r'\bCoins\b', s or '') for m in d['maps'].values() for _, s in (m.get('mi') or {}).values()): d['nm'].append('Coins')      # Red and Green: "Choose one: 10 Coins or 20 Coins". mentioned() leaves Coins out, the US games have them in no such line
        out[key] = d
    saves, left = {}, {}; S.MADE = out
    for key, (us, vers) in FILES.items(): q, rep, left[key] = S.whole(S.gen1, key, extract.SOURCES[vers[-1]][0]); saves[key] = plain(q)
    comp = plain(C.work(out, saves, plain(left), None, {k: ('gen1', extract.SOURCES[v[0]][0], v) for k, (_, v) in FILES.items()}, (tuple(VERS),)))
    return out, saves, comp


def same(r, g):
    """Red and Green in one file: the same maps, doors, items and trainers"""
    import build as B
    assert r.maps.keys() == g.maps.keys()
    for m in g.maps:
        assert all(r.maps[m][k] == g.maps[m][k] for k in ('w', 'h', 'tsid', 'tiles', 'warps', 'conns')) and r.hidden_items(m) == g.hidden_items(m) and r.trainer_headers(m) == g.trainer_headers(m) and B.trainers(r, m) == B.trainers(g, m), m
        assert R.get_visible_items_for_map(r.rom, m, cfg=r.cfg) == R.get_visible_items_for_map(g.rom, m, cfg=g.cfg), m


def lined(us, d):
    """the lists of keys in the order the US file has them, new ones at the end: nothing goes by their order, and the difference stays small"""
    if isinstance(d, dict): return {k: lined(us[k], v) if isinstance(us, dict) and k in us else v for k, v in d.items()}
    return [q for q in us if q in d] + [q for q in d if q not in us] if isinstance(d, list) and isinstance(us, list) and all(isinstance(q, str) for q in d + us) else d


def files():
    """{path in site/: text}"""
    import tips, jp2
    out, saves, comp = full(); out2, saves2, comp2, _ = jp2.full(); all_ = {**FILES, **jp2.FILES}; us_of = {**US, **{v: v[:-3] for v in jp2.VERS}}
    shared = lambda f: json.loads((HERE / f'site/shared/{f}.json').read_text()); us, C = shared('saves'), shared('comp'); made = {}; more = {'saves': {}, 'comp': {}}; saves |= saves2
    assert comp2.keys() == comp.keys(); comp = {k: v and {**v, **comp2[k]} or comp2[k] for k, v in comp.items()}
    for key, (base, vers) in all_.items():
        gen = 1 if key in FILES else 2; d = {**out, **out2}[key]; to = {v: us_of[v] for v in vers}; b = renamed(json.loads((HERE / f'site/gen{gen}/data/{base}.json').read_text()), to); head = {'of': base, 'as': to}
        if gen == 1:
            gbc = head['gbc'] = GBC[vers[-1]][0]; assert {m['gbc'] for m in d['maps'].values()} == {gbc}
            for m in b['maps'].values(): m['gbc'] = gbc
        p = diff(b, d); assert patch(b, p) == d; made[f'gen{gen}/data/{key}.json'] = text({**head, 'd': p})
        s = lined(us[base], saves[key]); p = diff(us[base], s); assert p is GONE or patch(us[base], p) == s; more['saves'][key] = {'of': base, **({} if p is GONE else {'d': p})}
    for k, v in comp.items():                                # dex: the names, the same. from: how a species that stands on no map is had, for those only these games need
        if k == 'dex': assert not v; continue
        if k == 'from': assert all(C[k]['1'].get(n, q) == q for n, q in v['1'].items()) and all(C[k]['2'].get(n) == q for n, q in v['2'].items()); more['comp'][k] = {n: q for n, q in v['1'].items() if n not in C[k]['1']}; continue
        of = {f: b for f, (b, _) in all_.items()} if k in ('f', 'nv') else us_of; more['comp'][k] = {}
        for g, q in v.items(): q = lined(C[k][of[g]], q); p = diff(C[k][of[g]], q); more['comp'][k][g] = {'of': of[g], **({} if p is GONE else {'d': p})}; assert p is GONE or patch(C[k][of[g]], p) == q
    more['tips'] = {1: tips.japanese([extract.SOURCES[v][0] for v in VERS], out.values(), {g: comp['no'][g] for g in VERS}), 2: tips.japanese2(out2.values(), {g: comp['no'][g] for g in jp2.VERS})}; made['shared/jp.json'] = text(more); return made


def write(check=False):
    from pack import pack
    bad = []
    for path, t in files().items():
        p = HERE / 'site' / path
        if check: bad += [] if p.is_file() and p.read_text() == t else [f'{path} is not what jp.py writes']
        else: p.write_text(t); pack(p); print(path, len(t), 'bytes,', p.with_name(p.name + '.gz').stat().st_size, 'packed')
    return bad


if __name__ == '__main__':
    if sys.argv[1:] == ['check']: import jp_check; sys.exit(jp_check.main())
    if sys.argv[1:] == ['revs']: import jp_check; sys.exit(jp_check.revs())
    if sys.argv[1:]: sys.exit(__doc__)
    write()
