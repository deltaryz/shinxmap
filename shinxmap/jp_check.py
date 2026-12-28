"""Proof of the Japanese data, for jp.py: python3 jp.py check and python3 jp.py revs. Reads jp_src/, writes nothing.

check   every table the page shows is put together again from the disassembly and looked for in the ROM, byte for byte (tables()); what the map files take from code rests on lines
        that are the same as in the US disassembly, apart from the list below (code()); the files in site/ are what jp.py writes now
revs    the whole export from each earlier revision of the ROMs against the last one"""
import base64, gzip, json, re, subprocess, tempfile
from collections import Counter

import jp, jp2_check, extract, mechanics as M
from extract import ROOT
from gen1_track import consts

n, bad = Counter(), []
def ok(q, *what):
    n['checks'] += 1
    if not q: bad.append(what); print('WRONG', *what)


num = lambda x: int(x[1:], 16) if x[0] == '$' else int(x)


class Asm:
    """bytes of the data lines of one version: db, dw is left out, the macros of its data files"""

    def __init__(s, src):
        s.v = {}
        for f in ('move', 'move_effect', 'type', 'pokemon', 'item', 'pokedex', 'pokemon_data', 'script'):
            v = 0
            for l in (src / f'constants/{f}_constants.asm').read_text().splitlines():
                h = re.match(r'\s*(const_def|const_next|const_skip|const)\b\s*(\$?\w*)', l.split(';')[0])
                if not h: continue
                if h[1] == 'const': s.v[h[2]] = v; v += 1
                elif h[1] == 'const_skip': v += num(h[2]) if h[2] else 1
                else: v = num(h[2]) if h[2] else 0
        for f, m in (('map_constants', 'map_const'), ('trainer_constants', 'trainer_const')): s.v |= {k: i for i, k in enumerate(re.findall(rf'^\s*{m}\s+(\w+)', (src / f'constants/{f}.asm').read_text(), re.M))}
        t = (src / 'constants/item_constants.asm').read_text(); s.v |= {f'HM_{k}': 0xC4 + i for i, k in enumerate(re.findall(r'^\s*add_hm (\w+)', t, re.M))} | {f'TM_{k}': 0xC9 + i for i, k in enumerate(re.findall(r'^\s*add_tm (\w+)', t, re.M))}
        s.char = {c: int(v, 16) for c, v in re.findall(r'^\s*charmap\s+"([^"]+)",\s*\$(\w\w)', (src / 'constants/charmap.asm').read_text(), re.M)}
        s.v |= {k: num(a) for k, a in re.findall(r'^\s*DEF (\w+)\s+EQU\s+(\$?\w+)\s*(?:;.*)?$', '\n'.join(p.read_text() for p in sorted((src / 'constants').glob('*.asm'))), re.M) if re.fullmatch(r'\$[0-9a-fA-F]+|\d+', a)}
    def one(s, x):
        x = x.strip()
        if x.startswith('"'): return s.name(x[1:-1])
        return bytes([(num(x) if re.fullmatch(r'\$[0-9a-fA-F]+|-?\d+', x) else s.v[x]) & 255])
    def name(s, t):
        out = b''
        while t: k = next(k for k in sorted(s.char, key=len, reverse=True) if t.startswith(k)); out += bytes([s.char[k]]); t = t[len(k):]
        return out
    def db(s, l): return b''.join(s.one(x) for x in l.split(','))
    def body(s, text):
        out = b''
        for l in text.splitlines():
            l = l.split(';')[0].strip(); h = re.match(r'(\w+)\s*(.*)', l)
            if not h: continue
            k, a = h[1], h[2]
            if k == 'db': out += s.db(a)
            elif k in ('def_grass_wildmons', 'def_water_wildmons'): out += s.db(a)
            elif k == 'bcd3': out += bytes.fromhex(f'{int(a):06}')
            elif k == 'bcd2': out += bytes.fromhex(f'{int(a):04}')
        return out


def tables(ver):
    src, p = extract.SOURCES[ver]; rom = p.read_bytes(); a = Asm(src); rd = lambda f: (src / f).read_text(); yellow = ver.startswith('yellow'); us = ROOT / ('gsc/gen1/pokeyellow' if yellow else 'gsc/gen1/pokered')
    word = lambda q: rom[q] | rom[q + 1] << 8; far = lambda q, w: q // 0x4000 * 0x4000 + w - 0x4000
    def once(blob, what):
        i = rom.find(blob); ok(len(blob) > 2 and i >= 0, ver, what); n['bytes'] += len(blob); return i
    def blocks(text): l = re.split(r'^(\w+)::?[^\n]*\n', text, flags=re.M); return dict(zip(l[1::2], l[2::2]))
    # wild Pokemon: every map's block, reached through the table of pointers
    data = {}
    for f in sorted((src / 'data/wild/maps').glob('*.asm')):
        for k, t in blocks(f.read_text()).items(): data[k] = a.body(t)
    names = re.findall(r'^\s*dw (\w+)', rd('data/wild/grass_water.asm'), re.M)
    i = names.index('Route1WildMons'); p = 0x4000 + rom.find(data['Route1WildMons']) % 0x4000; heads = [h.start() - 2 * i for h in re.finditer(re.escape(p.to_bytes(2, 'little')), rom)]; good = [q for q in heads if q > 0 and all(0x4000 <= word(q + 2 * j) < 0x8000 and rom[far(q, word(q + 2 * j)):][:len(data[k])] == data[k] for j, k in enumerate(names))]
    ok(len(good) == 1 and len(names) >= 248, ver, 'the table of wild tables', good, len(names)); n['bytes'] += sum(map(len, data.values()))
    t = rd('data/wild/super_rod.asm')
    if yellow: once(a.body(t), 'Super Rod')
    else:
        g = dict(re.findall(r'^\.(\w+):\n((?:\s+db.*\n?)+)', t, re.M)); rows = re.findall(r'^\s*dbw\s+(\w+),\s*\.(\w+)', t, re.M); where = {k: once(a.body(v), f'Super Rod {k}') for k, v in g.items()}
        once(b''.join(a.one(m) + (0x4000 + where[k] % 0x4000).to_bytes(2, 'little') for m, k in rows), 'Super Rod maps')
    once(a.body(blocks(rd('data/wild/good_rod.asm'))['GoodRodMons']), 'Good Rod'); once(bytes([1, a.v['MAGIKARP'], 5]), 'Old Rod')
    # trainers, Pokemon, moves
    t = blocks(rd('data/trainers/parties.asm')); order = re.findall(r'^\s*dw (\w+)', t['TrainerDataPointers'], re.M); i = once(b''.join(a.body(t[k]) for k in t if k != 'TrainerDataPointers'), 'teams')
    ptr = [0x4000 + i % 0x4000 + sum(len(a.body(t[q])) for q in list(t)[1:list(t).index(k)]) for k in order]; once(b''.join(p.to_bytes(2, 'little') for p in ptr), 'the table of teams')
    t = blocks(rd('data/pokemon/evos_moves.asm'))
    for k, v in t.items():
        if k != 'EvosMovesPointerTable' and len(a.body(v)) > 3: once(a.body(v), k)
    for f in sorted((src / 'data/pokemon/base_stats').glob('*.asm')): t = f.read_text().split('INCBIN'); once(a.body(t[0]), f.stem); once(a.body(t[1].split('tmhm')[0].split('\n', 1)[1]), f.stem + ' first moves')
    mv = re.findall(r'^\tmove (\w+),\s*(\w+),\s*(\d+), (\w+),\s*(\d+),\s*(\d+)', rd('data/moves/moves.asm'), re.M); ok(len(mv) == 165, ver, 'moves'); once(b''.join(bytes([a.v[m], a.v[e], int(p), a.v[t], int(c) * 255 // 100, int(q)]) for m, e, p, t, c, q in mv), 'moves')
    # shops, prizes, trades
    once(a.body(rd('data/items/prices.asm')), 'prices'); tm = [int(x) for x in re.findall(r'nybble (\d+)', rd('data/items/tm_prices.asm'))]; once(bytes(x << 4 | y for x, y in zip(tm[::2], tm[1::2])), 'prices of TMs')
    for l in re.findall(r'^\s*script_mart (.*)', rd('data/items/marts.asm'), re.M): w = l.split(','); once(bytes([0xFE, len(w)]) + a.db(l) + b'\xff', 'shop ' + l[:30])
    once(b''.join(a.one(k) + bytes.fromhex(f'{int(p):06}') for k, p in re.findall(r'^\s*vend_item (\w+),\s*(\d+)', rd('data/items/vending_prices.asm'), re.M)), 'vending machines')
    t = blocks(rd('data/events/prizes.asm')); once(b''.join(a.body(v) for k, v in t.items() if k.startswith('PrizeMenu')), 'prizes'); once(a.body(rd('data/events/prize_mon_levels.asm')), 'levels of the prizes')
    w = int(re.search(r'table_width 3 \+ NAME_LENGTH - (\d)', rd('data/events/trades.asm'))[1]); once(b''.join(a.one(x) + a.one(y) + a.one(z) + (a.name(q) + b'\x50' * 5)[:6 - w] for x, y, z, q in re.findall(r'^\s*npctrade (\w+),\s*(\w+),\s*(\w+),\s*"([^"]+)"', rd('data/events/trades.asm'), re.M)), 'trades')
    # pictures, names
    red = (ROOT / f'pokemon_{"yellow" if yellow else "red"}.gb').read_bytes(); sym = gzip.open(M.HERE / f'sym/{"yellow" if yellow else "red"}.sym.gz', 'rt').read()
    for k in ('BoulderSprite', 'PokeBallSprite', 'FossilSprite', 'OldAmberSprite'): b, q = re.search(rf'^(\w+):(\w+) {k}$', sym, re.M).groups(); o = int(b, 16) * 0x4000 + int(q, 16) - 0x4000; once(red[o:o + 64], 'picture ' + k)
    for f, m in (('map_constants', 'map_const'), ('trainer_constants', 'trainer_const')): x, y = (re.findall(rf'^\s*{m}\s+(\w+)', (q / f'constants/{f}.asm').read_text(), re.M) for q in (src, us)); ok(x == y, ver, f, 'in another order')
    for f in ('pokemon_constants', 'item_constants', 'move_constants', 'event_constants', 'toggle_constants'):
        x, y = (consts(type('G', (), {'src': q})(), f + '.asm') for q in (src, us)); ok(x == y, ver, f, {k: (x.get(k), y.get(k)) for k in x.keys() | y.keys() if x.get(k) != y.get(k)})


# ---- code: the lines with a number, a constant or a flag, without text, jumps, labels and the layout of the screen
TEXT = re.compile(r'(text|line|cont|para|done|prompt|page|text_\w+|sound_\w+|next|INCLUDE|INCBIN|dname|li|tx_pre\w*)\b')
JUMP = re.compile(r'(jr|jp|ret|reti|call|rst|farcall|callfar|farjp|jpfar|homecall|push|pop|dw|dw_const|dba|EXPORT|object_const_def|def_\w+|homejp\w*|IF|ELSE|ENDC)\b')
def facts(root, folder):
    out = {}
    for p in sorted((root / folder).rglob('*.asm')):
        c = out.setdefault(re.sub(r'_\d$', '', p.relative_to(root).as_posix()[:-4]), Counter())
        for l in p.read_text().splitlines():
            l = re.sub(r'\s+', ' ', l.split(';')[0]).strip()
            l = re.sub(r'MIDDLE_AGED_MAN1$', 'MIDDLE_AGED_MAN', l)
            if not l or l.startswith('const_export') or TEXT.match(l) or '"' in l or "'" in l or JUMP.match(l) or re.match(r'\.?\w+:*$', l): continue
            l = re.sub(r'^(trainer \w+, \d+), .*', r'\1', l); l = re.sub(r'^battlemon (\w+), .*', r'trainer \1, 0', l)
            if re.match(r'(hl|de|bc|ld)coord|ld (hl|de|bc), \.?[A-Z]\w*(\.\w+)*$', l) or 'wMenuItemToSwap' in l: continue
            c[re.sub(r'\s*([+\-*])\s*', r'\1', l).replace('ldh ', 'ld ')] += 1
    return out


# what differs and was read: nothing on the page follows from it, or it is on the page. (US, Japan)
SEEN = {'scripts/CeladonMartRoof': 'width of the menu', 'scripts/CinnabarGym': 'a byte no longer used', 'scripts/FightingDojo': 'name of a text', 'scripts/GameCorner': 'how money is printed', 'scripts/OaksLab': 'Oak rates the Pokedex once two species are owned, without asking for the Pokedex itself',
        'scripts/PewterNidoranHouse': 'a cry', 'scripts/SSAnneCaptainsRoom': 'which way he looks', 'scripts/SafariZoneGate': 'the same with one jump more', 'scripts/PalletTown': 'a byte for the scene with Oak', 'scripts/SummerBeachHouse': 'how the score is printed', 'scripts/VermilionDock': 'which buttons are held off'}
def code(ver):
    src = extract.SOURCES[ver][0]; us = ROOT / ('gsc/gen1/pokeyellow' if ver.startswith('yellow') else 'gsc/gen1/pokered'); d = {}
    for f in ('scripts', 'data/maps/objects'):
        x, y = facts(us, f), facts(src, f); n[f] += len(y); d |= {k: (x.get(k, Counter()) - y.get(k, Counter()), y.get(k, Counter()) - x.get(k, Counter())) for k in x.keys() | y.keys() if x.get(k) != y.get(k)}
    for k, (a, b) in d.items(): ok(k in SEEN or k.startswith('data/maps/objects'), ver, k, dict(a), dict(b))
    objects = {k.split('/')[-1] for k in d if k.startswith('data/maps/objects')}      # those are read from the ROM. The tiles in mechanics.py are written by hand: no map of theirs may be among them
    for m in objects: print('  ', ver, 'other objects:', m, *(dict(q) for q in d['data/maps/objects/' + m]))


def main():
    out, saves, comp = jp.full()
    for v in jp.VERS: tables(v); code(v)
    if jp2_check.main(): bad.append(('Gold, Silver and Crystal, see above',))
    two = jp2_check.jp2.full(); out, saves = {**out, **two[0]}, {**saves, **two[1]}; comp = {k: v and {**v, **two[2][k]} or two[2][k] for k, v in comp.items()}
    for l in jp.write(True): ok(False, l)
    with tempfile.NamedTemporaryFile('w', suffix='.json') as f:      # and what the page's own code makes of the files
        f.write(json.dumps(dict(maps=jp.plain(out), saves=jp.plain(saves), comp=jp.plain(comp)))); f.flush()
        r = subprocess.run(['node', str(jp.HERE / 'tests/jp_same.js'), f.name], capture_output=True, text=True); ok(r.returncode == 0, 'the page reads the files otherwise', (r.stdout + r.stderr)[-600:])
    print(dict(n)); print('\n'.join(map(str, bad)) or f'all {n["checks"]} checks passed'); return bool(bad)


def revs():
    def seen(out):
        """without the tiles no block of a map uses: the 94th and later ones are the bytes that happen to follow the picture of a tileset"""
        for d in out[0].values():
            used = {}
            for m in d['maps'].values(): used.setdefault(str(m['t']), set()).update(base64.b64decode(m['b']))
            for i, t in d['tilesets'].items():
                b, g = base64.b64decode(t['b']), base64.b64decode(t['g']); t['g'] = [g[n * 16:n * 16 + 16] for n in sorted({n for k in used.get(str(i), []) for n in b[k * 16:k * 16 + 16]})]
        return out
    last = seen(jp.full()); d = 0
    for ver, (_, _, top, *_) in jp.VERS.items():
        for r in range(top):
            now = seen(jp.full({ver: r})); same = now == last; d += not same; print(ver, f'1.{r}', 'shows the same as' if same else 'DIFFERS from', f'1.{top}')
    return bool(jp2_check.revs()) or bool(d)
