"""site/gen3/frlg/data/frlg.json: the outdoor maps of FireRed, tiles only. Tiles, blocks and palettes come from the ROM, map names, connections and the order of the layouts from pokefirered.

    python3 frlg_build.py ROM POKEFIRERED SEVII OUT      # ROM: FireRed (USA) 1.0. POKEFIRERED: a folder with data/ and region_map/. SEVII: places of the island groups, in tiles
    python3 frlg_build.py ROM POKEFIRERED SEVII OUT check      # writes nothing, exit 1 when OUT differs

The format is in notes/details.md, "FireRed and LeafGreen". The ROM never goes into the site. Drawing: site/gen3/frlg/frlg.js, proof: tests/gen3_pixels.js"""
import base64, gzip, json, struct, sys
from pathlib import Path

EDGE = 4                                                    # tiles of air around everything
KANTO = (EDGE, EDGE + 15); SEVII_AT = (KANTO[0] + 424, EDGE + 13)
FOREST = (KANTO[0] + 45, KANTO[1] - 13)                     # Viridian Forest is 6 tiles too wide for its place beside Route 2
SAFARI = (KANTO[0] + 244, KANTO[1] + 334)                   # the four areas in a row, 4 tiles apart
FAKE, REAL = 'MAP_SAFFRON_CITY_CONNECTION', 'MAP_SAFFRON_CITY'      # the routes lead to a part of the city with no events; the whole one does not fit between them
ODD = ('MAP_ROUTE6', FAKE)                                   # says 0, the way back says 12. The way back fits what stands around it
CUT = (10, 7)                                               # where that part begins in the whole one
SPLIT = {'MAP_ROUTE21_NORTH': 'North', 'MAP_ROUTE21_SOUTH': 'South', **{f'MAP_SAFARI_ZONE_{z.upper()}': z for z in ('Center', 'East', 'North', 'West')}}      # maps the game gives one name
b64 = lambda b: base64.b64encode(bytes(b)).decode()


class Rom:
    def __init__(self, path):
        self.d = Path(path).read_bytes(); assert self.d[0xac:0xb0] == b'BPRE' and self.d[0xbc] == 0, 'not FireRed (USA) 1.0'

    def u16(self, o): return struct.unpack_from('<H', self.d, o)[0]
    def u32(self, o): return struct.unpack_from('<I', self.d, o)[0]
    def ptr(self, o): v = self.u32(o) - 0x08000000; assert 0 <= v < len(self.d), hex(o); return v

    def lz77(self, o):
        assert self.d[o] == 0x10; n = self.u32(o) >> 8; o += 4; out = bytearray()
        while len(out) < n:
            flags = self.d[o]; o += 1
            for b in range(7, -1, -1):
                if len(out) >= n: break
                if flags >> b & 1:
                    x = self.d[o] << 8 | self.d[o + 1]; o += 2
                    for _ in range((x >> 12) + 3): out.append(out[-(x & 0xfff) - 1])
                else: out.append(self.d[o]); o += 1
        return bytes(out[:n])

    def layouts(self, ids):
        """name of a layout -> its offset: the table is found by two layouts whose offsets are known"""
        a, b = ids.index('LAYOUT_VIRIDIAN_CITY'), ids.index('LAYOUT_THREE_ISLAND_BERRY_FOREST'); mark = struct.pack('<I', 0x0833a7a8); i = self.d.find(mark)
        while i >= 0 and self.u32(i - 4 * (b - a)) != 0x082de3e4: i = self.d.find(mark, i + 1)
        assert i >= 0, 'no table of layouts'; return {n: self.ptr(i - 4 * (b - k)) for k, n in enumerate(ids) if n}

    def tileset(self, o):
        """{g: tiles, 32 bytes each, two pixels to a byte, the left one in the low half; m: blocks, 8 words each: the lower layer, then the upper; p: its own palettes, 16 colors each}"""
        second = self.d[o + 1]; g = self.ptr(o + 4); m, end = self.ptr(o + 12), self.ptr(o + 20); n = (end - m) // 16      # what a block does lies right behind the blocks
        assert (end - m) % 16 == 0 and (0 < n <= 384 if second else n == 640), n; first, count = (7, 6) if second else (0, 7); p = self.ptr(o + 8) + 32 * first
        return {'g': b64(self.lz77(g) if self.d[o] else self.d[g:g + (12288 if second else 20480)]), 'm': b64(self.d[m:end]), 'p': b64(self.d[p:p + 32 * count])}


def build(rom, src, sevii):
    R = Rom(rom); src = Path(src); read = lambda p: json.loads(Path(p).read_text())
    A = R.layouts([q.get('id') for q in read(src / 'data/layouts/layouts.json')['layouts']]); M = {m['id']: m for m in map(read, sorted((src / 'data/maps').glob('*/map.json')))}
    called = {s['id']: s.get('name') for s in read(src / 'region_map/region_map_sections.json')['map_sections']}
    at = lambda m: A[M[m]['layout']]; size = lambda m: (R.u32(at(m)), R.u32(at(m) + 4)); sets = lambda m: [R.ptr(at(m) + 16), R.ptr(at(m) + 20)]
    blocks = lambda m: struct.unpack_from('<%dH' % (size(m)[0] * size(m)[1]), R.d, R.ptr(at(m) + 12))

    place = {}
    def put(start, x, y):                                   # a map and all it is connected to; x, y: the corner of the box around them
        P, todo = {start: (0, 0)}, [start]
        while todo:
            a = todo.pop(0); w, h = size(a)
            for c in M[a].get('connections') or []:
                t = c['map']
                if t == REAL or 'PROTOTYPE' in t: continue
                W, H = size(t); o = c['offset']; dx, dy = {'up': (o, -H), 'down': (o, h), 'left': (-W, o), 'right': (w, o)}[c['direction']]; q = (P[a][0] + dx, P[a][1] + dy)
                if t in P: assert P[t] == q or (a, t) == ODD, (a, t)
                else: P[t] = q; todo.append(t)
        x0, y0 = (min(p[i] for p in P.values()) for i in (0, 1)); place.update({k: (x + p[0] - x0, y + p[1] - y0) for k, p in P.items()})
    put('MAP_PALLET_TOWN', *KANTO); put('MAP_VIRIDIAN_FOREST', *FOREST); x, y = SAFARI
    for z in ('NORTH', 'CENTER', 'EAST', 'WEST'): put('MAP_SAFARI_ZONE_' + z, x, y); x += size('MAP_SAFARI_ZONE_' + z)[0] + 4
    for a, (x, y) in read(sevii).items(): put(a, SEVII_AT[0] + x, SEVII_AT[1] + y)
    boxes = [(k, *p, *size(k)) for k, p in place.items()]
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]: assert not (a[1] < b[1] + b[3] and b[1] < a[1] + a[3] and a[2] < b[2] + b[4] and b[2] < a[2] + a[4]), (a[0], b[0])

    (W, H), (w, h), whole, part = size(REAL), size(FAKE), blocks(REAL), blocks(FAKE)      # the part is not stored: the page cuts it out
    assert sets(REAL) == sets(FAKE) and all(part[y * w + x] & 0x3ff == whole[(y + CUT[1]) * W + x + CUT[0]] & 0x3ff for y in range(h) for x in range(w)); place[REAL] = place.pop(FAKE)

    town = lambda k: M[k]['map_type'] == 'MAP_TYPE_TOWN'; name = lambda k: ' '.join([called[M[k]['region_map_section']].title(), *([SPLIT[k]] if k in SPLIT else [])])
    order = sorted(place, key=lambda k: (not town(k), k)); used = sorted({t for k in order for t in sets(k)}); maps = {}
    for i, k in enumerate(order):
        w, h = size(k); maps[i] = {'c': k[4:], 'n': name(k), **({'town': True} if town(k) else {}), 'w': w, 'h': h, 't': [used.index(t) for t in sets(k)], 'b': b64(struct.pack('<%dH' % (w * h), *blocks(k)))}
        if k == REAL: maps[i]['cut'] = [*CUT, *size(FAKE)]
    names = [m['n'] for m in maps.values()]; assert len(set(names)) == len(names), 'two maps with one name'
    return {'key': 'frlg', 'size': [max(b[1] + b[3] for b in boxes) + EDGE, max(b[2] + b[4] for b in boxes) + EDGE], 'region': {i: place[k] for i, k in enumerate(order)}, 'maps': maps, 'tilesets': [R.tileset(t) for t in used]}


if __name__ == '__main__':
    if len(sys.argv) not in (5, 6): sys.exit(__doc__)
    text = json.dumps(build(*sys.argv[1:4]), separators=(',', ':')).encode(); out = Path(sys.argv[4]); z = out.with_name(out.name + '.gz')
    if sys.argv[5:] == ['check']: same = out.is_file() and out.read_bytes() == text and z.is_file() and gzip.decompress(z.read_bytes()) == text; print('same' if same else 'DIFFERENT'); sys.exit(not same)
    out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(text); z.write_bytes(gzip.compress(text, 9, mtime=0)); d = json.loads(text)      # as pack.py does
    print(len(d['maps']), 'maps,', len(d['tilesets']), 'tilesets,', '%d x %d tiles,' % tuple(d['size']), out.stat().st_size, 'bytes,', z.stat().st_size, 'gzipped')
