"""The moving tiles, as the games move them: water, flowers and whatever else a tileset's list holds.

    python3 anim.py            # write `an` into the four map files, from the ROMs; build.py calls it too
    python3 anim.py check      # only compare, exit 1 on a difference

`an` of a map file: {tileset number: {n, g, w, p}}. n: frames after which it starts over, at 59.7275 a second. g: pictures of 16 bytes.
w: [frame, tile, picture, picture on a Game Boy Color when that is another one], from this frame on. p: [frame, color], the color (0 to 2) of the
water palette that stands in for its color 0 from then on, Game Boy Color only. Frame 0 is the tileset as it lies in the ROM. A write that changes nothing is left out.
Every counter starts at 0, as after switching the game on. Proof against the ROMs' own code: tests/anim.js."""
import base64, gzip, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parent
b64 = lambda b: base64.b64encode(bytes(b)).decode()
WATER = 3                                                   # PAL_BG_WATER; the same in site/shared/anim.js
rol = lambda v: (v << 1 | v >> 7) & 255
ror = lambda v: (v >> 1 | v << 7) & 255


def pack(n, writes, water, gfx):
    """writes: {frame: [(tile, bytes, bytes on a Game Boy Color)]} of one round; water: [(frame, color)]"""
    pics, w = [], []
    pic = lambda b: pics.index(b) if b in pics else pics.append(b) or len(pics) - 1
    flat = [(f, *q) for f in sorted(writes) for q in writes[f]]
    for t in dict.fromkeys(q[1] for q in flat):
        mine = [q for q in flat if q[1] == t]; raw = gfx(t)
        if raw is None: continue                            # no map has this tile
        for i, (f, _, a, c) in enumerate(mine):
            if (a, c) == mine[i - 1][2:] and (i or (a, c) == (raw, raw)): continue
            w.append([f, t, pic(a)] + ([pic(c)] if c != a else []))
    p = [[f, c] for i, (f, c) in enumerate(water) if c != water[i - 1][1] or not i and c]
    return dict(n=n, g=b64(b''.join(pics)), w=sorted(w), **(dict(p=p) if p else {})) if w or p else None


def picture(ts):
    g = base64.b64decode(ts['g']); return lambda t: g[t * 16:][:16] if t * 16 < len(g) else None


# ---- Red, Blue, Yellow: UpdateMovingBgTiles in home/vcopy.asm ----
def moving(key):
    """(code of UpdateMovingBgTiles, the flower of each counter 0 to 3, the tilesets' headers)"""
    if key not in ('rb', 'y'): import jp; return jp.moving(key)      # no symbol files for the Japanese games
    ver = dict(rb='red', y='yellow')[key]; rom = (ROOT / f'pokemon_{ver}.gb').read_bytes()
    sym = {l.split()[1]: l.split()[0].split(':') for l in gzip.open(HERE / f'sym/{ver}.sym.gz', 'rt') if len(l.split()) == 2}
    at = lambda s: (lambda b, a: a if a < 0x4000 else (b - 1) * 0x4000 + a)(*(int(v, 16) for v in sym[s]))
    code = rom[at('UpdateMovingBgTiles'):at('FlowerTile1')]; flowers = [rom[at(f'FlowerTile{i}'):][:16] for i in (1, 2, 3)]
    head = rom[at('Tilesets'):][:12 * (25 if key == 'y' else 24)]
    if key == 'rb':
        blue = (ROOT / 'pokemon_blue.gb').read_bytes(); assert all(q in blue for q in (b''.join(flowers), code[-40:])), 'Blue moves its tiles in another way'
        import extract; assert bytes(head[11::12]) == blue[extract.R.ROM_CONFIGS['blue']['TILESET_HEADER_OFFSET']:][:288][11::12], 'Blue moves other tilesets'
    return code, [flowers[i] for i in (0, 0, 1, 2)], head


def gen1(key, tilesets):
    code, flowers, head = moving(key)
    wait, both = (q[0] for q in re.search(rb'\xfe(.)\xd8\xfe(.)\x28', code, re.S).groups()); assert both == wait + 1      # cp 20, ret c, cp 21, jr z: frames from one water to the next, one more with flowers
    water, flower = (int.from_bytes(re.search(q, code, re.S)[1], 'little') - 0x9000 >> 4 for q in (rb'\x21(..)\x0e\x10', rb'\x11(..)\x0e\x10'))
    out = {}
    for k in tilesets:
        kind = head[int(k) * 12 + 11]; assert kind < 3
        if not kind: continue
        gfx = picture(tilesets[k]); step = wait if kind == 1 else both; tile, writes = gfx(water), {}
        for i in range(1, 9):                               # the counter goes 1 to 7, 0: right while it is below 4, else left
            c = i & 7
            if tile: tile = bytes(map(rol if c & 4 else ror, tile)); writes[step * i - (kind - 1)] = [(water, tile, tile)]
            if kind == 2: q = flowers[c & 3]; writes[step * i] = [(flower, q, q)]
        assert tile == gfx(water); out[k] = pack(step * 8, writes, [], gfx)
    return {k: v for k, v in out.items() if v}


# ---- Gold, Silver, Crystal: the lists of engine/tilesets/tileset_anims.asm ----
FUNCTIONS = '''AnimateWaterTile AnimateFountainTile AnimateFlowerTile AnimateWhirlpoolTile AnimateTowerPillarTile AnimateLavaBubbleTile1 AnimateLavaBubbleTile2
    ForestTreeLeftAnimation ForestTreeRightAnimation ForestTreeLeftAnimation2 ForestTreeRightAnimation2 AnimateWaterPalette FlickeringCaveEntrancePalette
    ReadTileToAnimBuffer WriteTileFromAnimBuffer ScrollTileRightLeft ScrollTileDown StandingTileFrame8 StandingTileFrame WaitTileAnimation DoneTileAnimation'''.split()


def commands(g, ts):
    """[(function, parameter)] up to DoneTileAnimation; a function not listed above stops the build"""
    bank = g.sym['_AnimateTileset'] // 0x4000; name = {g.sym[n]: n for n in FUNCTIONS if n in g.sym}; p, out = g.ptr(bank, g.sym['Tilesets'] + ts * 15 + 9), []
    while not out or out[-1][0] != 'DoneTileAnimation': out.append((name[g.ptr(bank, p + 2)], g.w(p))); p += 4
    return out


def one(g, ts, gfx):
    S, r, l = g.sym, g.rom, commands(g, ts); bank = S['_AnimateTileset'] // 0x4000; far = lambda a: g.ptr(bank, a); here = lambda p: bank * 0x4000 + p - 0x4000
    at = lambda a, i=0: r[a + i * 16:][:16]; tile = lambda a: a - 0x9000 >> 4; vram, buf, src, timer, writes, water = {}, None, None, 0, {}, []
    c = r[S['AnimateWaterPalette']:][:24]; assert (c[c.index(0x3E) + 1] & 63) == WATER * 8, 'the water palette'      # ld a, BGPI_AUTOINC palette PAL_BG_WATER color 0
    for f in range(1, 8 * len(l) + 1):                      # every counter fits into 8 steps of the timer
        fn, p = l[(f - 1) % len(l)]; t = timer & 7
        def put(n, a, c=None): vram[n] = a; writes.setdefault(f, []).append((n, a, c or a))
        if fn == 'AnimateWaterTile': put(tile(p), at(S['AnimateWaterTile.WaterTileFrames'], t >> 1))
        elif fn == 'AnimateFountainTile': put(tile(p), at(far(S['AnimateFountainTile.FountainTileFramePointers'] + t * 2)))
        elif fn == 'AnimateFlowerTile': a = S['AnimateFlowerTile.FlowerTileFrames']; put(3, at(a, t & 2), at(a, (t & 2) + 1))
        elif fn == 'AnimateLavaBubbleTile1': put(0x5B, at(S['LavaBubbleTileFrames'], (t >> 1) + 2 & 3))
        elif fn == 'AnimateLavaBubbleTile2': put(0x38, at(S['LavaBubbleTileFrames'], t >> 1))
        elif fn == 'AnimateWhirlpoolTile': put(tile(g.w(here(p))), at(far(here(p) + 2), t & 3))
        elif fn == 'AnimateTowerPillarTile': put(tile(g.w(here(p))), at(far(here(p) + 2) + r[S['AnimateTowerPillarTile.TowerPillarTileFrameOffsets'] + t]))
        elif fn.startswith('ForestTree'): side = 'Left' if 'Left' in fn else 'Right'; put(dict(Left=0x0C, Right=0x0F)[side], at(S[f'ForestTree{side}Frames']))      # they only shake while Celebi is about in Ilex Forest (wCelebiEvent), else it is always the first picture
        elif fn == 'ReadTileToAnimBuffer': src = tile(p); buf = vram.get(src) or gfx(src)
        elif fn == 'WriteTileFromAnimBuffer':
            assert tile(p) == src
            if buf: put(src, buf)
        elif fn == 'ScrollTileRightLeft': timer += 1; buf = buf and bytes(map(rol if timer & 4 else ror, buf))
        elif fn == 'ScrollTileDown': buf = buf and buf[14:] + buf[:14]
        elif fn in ('StandingTileFrame8', 'StandingTileFrame'): timer += 1
        elif fn == 'AnimateWaterPalette':
            if not t & 1: water.append((f, (0, 1, 2, 1)[t >> 1]))
        else: assert fn in ('WaitTileAnimation', 'DoneTileAnimation', 'FlickeringCaveEntrancePalette')      # the last one only in a dark cave without Flash, and the maps show those lit
    assert timer % 8 == 0
    return pack(8 * len(l), writes, water, gfx)


def gen2(key, tilesets):
    from gsc_rom import Rom
    out = None
    for v in dict(gs=('gold', 'silver'), gsj=('gold-jp', 'silver-jp'), c=('crystal',), cj=('crystal-jp',))[key]:
        g, mine = Rom(v), {}
        for k in tilesets:                                  # 1r2 is tileset 1 with the roofs of group 2: the same list, and no moving tile is a roof
            n = k.split('r')[0]; a = one(g, int(n), picture(tilesets[k])); assert mine.get(n, a) == a, k; mine[n] = a
        mine = {k: v for k, v in mine.items() if v}; assert out in (None, mine), 'Silver differs from Gold'; out = mine
    return out


def write(check=False):
    import pack as gz
    bad = 0
    for path, make in (('gen1/data/rb', gen1), ('gen1/data/y', gen1), ('gen2/data/gs', gen2), ('gen2/data/c', gen2)):
        p = HERE / f'site/{path}.json'; d = json.loads(p.read_text()); an = make(p.stem, d['tilesets'])
        if check:
            if d.get('an') != an: bad += 1; print(f'{path}.json: `an` is not what the ROM gives')
            continue
        d['an'] = an; p.write_text(json.dumps(d, separators=(',', ':'), ensure_ascii=False)); gz.pack(p)
        print(path, len(json.dumps(an)), 'bytes', {k: (a['n'], sorted({'%02x' % w[1] for w in a['w']}), 'colors' if 'p' in a else '') for k, a in an.items()})
    return bad


if __name__ == '__main__': sys.exit(bool(write(sys.argv[1:] == ['check'])))
