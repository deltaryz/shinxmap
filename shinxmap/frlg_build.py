"""site/gen3/frlg/data/frlg.json: the maps of FireRed, tiles and exits only. Tiles, blocks and palettes come from the ROM, maps, connections, warps and the order of the layouts from pokefirered.

    python3 frlg_build.py ROM POKEFIRERED SEVII OUT      # ROM: FireRed (USA) 1.0. POKEFIRERED: the whole decompilation. SEVII: places of the island groups, in tiles
    python3 frlg_build.py ROM POKEFIRERED SEVII OUT check      # writes nothing, exit 1 when OUT differs
    python3 frlg_build.py ROM POKEFIRERED SEVII OUT report      # writes nothing: what is left out, warps without a marker, borders without a way across

Names: frlg_maps.py. Exits: frlg_exits.py. Maps with two states: frlg_states.py. Places of the interiors: frlg_place.py, frlg_places.json.

The format is in notes/details.md, "FireRed and LeafGreen". The ROM never goes into the site. Drawing: site/gen3/frlg/frlg.js, proof: tests/gen3_pixels.js"""
import base64, gzip, json, struct, sys
from pathlib import Path

import frlg_exits
import frlg_maps
import frlg_states

EDGE = 4                                                    # tiles of air around everything
KANTO = (EDGE, EDGE + 25); SEVII_AT = (KANTO[0] + 522, KANTO[1] + 64)      # the Sevii square stands 14 tiles off the last interior of Kanto (Pokemon Tower)
FOREST = (KANTO[0] + 26, KANTO[1] - 25)                     # Viridian Forest is 10 tiles too wide for the place beside Route 2 that it has in Gen 1: north-west of Pewter City, its gates below it
SAFARI = {'NORTH': (KANTO[0] + 292, KANTO[1] + 332), 'WEST': (KANTO[0] + 242, KANTO[1] + 362), 'CENTER': (KANTO[0] + 295, KANTO[1] + 374), 'EAST': (KANTO[0] + 351, KANTO[1] + 362)}      # as on the Gen 1 page: below Route 15, the exits of Center opposite those of the others
FAKE, REAL = 'MAP_SAFFRON_CITY_CONNECTION', 'MAP_SAFFRON_CITY'      # the routes lead to a part of the city with no events; the whole one does not fit between them
ODD = ('MAP_ROUTE6', FAKE)                                   # says 0, the way back says 12. The way back fits what stands around it
CUT = (10, 7)                                               # where that part begins in the whole one
b64 = lambda b: base64.b64encode(bytes(b)).decode()

# what src/tileset_anims.c runs, by the routine a tileset names: the frames after which it starts over, then (first tile, tiles, one step in so many frames, frame of the first, table of pictures, steps)
MOVES = {0x8070155: (640, (508, 4, 16, 2, 0x3a7660, 5), (416, 48, 16, 1, 0x3aa654, 8), (464, 18, 8, 0, 0x3ab874, 8)),      # flowers; water, currents and shores of land; shores of sand
         0x80701d9: (120, (744, 8, 12, 0, 0x3abdb4, 5)),    # Celadon City, the fountain
         0x8070251: (160, (976, 8, 10, 0, 0x3ac1e8, 4)),    # Silph Co, the fountain
         0x80702b5: (256, (896, 8, 16, 0, 0x3ac5f8, 4)),    # Mt. Ember, steam
         0x807031d: (240, (880, 7, 2, 0, 0x3ac7c8, 2)),     # Vermilion Gym, the doors with a current
         0x8070381: (256, (739, 4, 16, 0, 0x3ac950, 4))}    # Celadon Gym, flowers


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
        """{g: tiles, 32 bytes each, two pixels to a byte, the left one in the low half; m: blocks, 8 words each: the lower layer, then the upper; p: its own palettes, 16 colors each; l: the layer type of each block, 2 bits: 0 normal, 1 covered, 2 split; an, ag: moves()}"""
        second = self.d[o + 1]; g = self.ptr(o + 4); m, end = self.ptr(o + 12), self.ptr(o + 20); n = (end - m) // 16      # what a block does lies right behind the blocks
        assert (end - m) % 16 == 0 and (0 < n <= 384 if second else n == 640), n; first, count = (7, 6) if second else (0, 7); p = self.ptr(o + 8) + 32 * first
        a = self.ptr(o + 20); kind = [self.u32(a + 4 * i) >> 29 & 3 for i in range(n)]; assert 3 not in kind      # which layers a block uses, four to a byte
        return {'g': b64(self.lz77(g) if self.d[o] else self.d[g:g + (12288 if second else 20480)]), 'm': b64(self.d[m:end]), 'p': b64(self.d[p:p + 32 * count]), 'l': b64(sum(k << 2 * j for j, k in enumerate(kind[i:i + 4])) for i in range(0, n, 4)), **self.moves(self.u32(o + 16))}

    def moves(self, routine):
        """{an: [first tile, tiles, every, first, [the picture of each step]], ag: the pictures of the first, then of the next}"""
        if not routine: return {}
        n, *l = MOVES[routine]; an, ag = [], b''
        for tile, tiles, every, first, table, steps in l:
            assert n % (every * steps) == 0 and first < every, routine; at = [self.ptr(table + 4 * i) for i in range(steps)]; pics = list(dict.fromkeys(at)); an.append([tile, tiles, every, first, [pics.index(p) for p in at]]); ag += b''.join(self.d[p:p + 32 * tiles] for p in pics)
        return {'an': an, 'ag': b64(ag)}


def build(rom, src, sevii, report=None):
    R = Rom(rom); src = Path(src); read = lambda p: json.loads(Path(p).read_text())
    A = R.layouts([q.get('id') for q in read(src / 'data/layouts/layouts.json')['layouts']]); M = {m['id']: m for m in map(read, sorted((src / 'data/maps').glob('*/map.json')))}
    called = {s['id']: s.get('name') for s in read(src / 'src/data/region_map/region_map_sections.json')['map_sections']}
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
    put('MAP_PALLET_TOWN', *KANTO); put('MAP_VIRIDIAN_FOREST', *FOREST)
    for z, q in SAFARI.items(): put('MAP_SAFARI_ZONE_' + z, *q)
    for a, (x, y) in read(sevii).items(): put(a, SEVII_AT[0] + x, SEVII_AT[1] + y)
    boxes = [(k, *p, *size(k)) for k, p in place.items()]
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]: assert not (a[1] < b[1] + b[3] and b[1] < a[1] + a[3] and a[2] < b[2] + b[4] and b[2] < a[2] + a[4]), (a[0], b[0])

    (W, H), (w, h), whole, part = size(REAL), size(FAKE), blocks(REAL), blocks(FAKE)      # the part is not stored: the page cuts it out
    assert sets(REAL) == sets(FAKE) and all(part[y * w + x] & 0x3ff == whole[(y + CUT[1]) * W + x + CUT[0]] & 0x3ff for y in range(h) for x in range(w)); place[REAL] = place.pop(FAKE)

    town = lambda k: M[k]['map_type'] == 'MAP_TYPE_TOWN'; names = frlg_maps.names(M, called); outdoor = {k for k in names if frlg_maps.outdoors(M[k])}; assert set(place) == outdoor, set(place) ^ outdoor
    order = sorted(names, key=lambda k: (k not in place, not town(k), k)); used = sorted({t for k in order for t in sets(k)}); S = frlg_states.States(R, src, M, A); states = {k: S.looks(k) for k in order}; used += sorted({t for l in states.values() for t in l[-1][3]} - {*used}); number = {k: i for i, k in enumerate(order)}; maps, first = {}, {}
    out, found = frlg_exits.exits(R, src, M, A, order, names, number); par = frlg_exits.parents(out, outdoor, number)
    for k, l in states.items():
        if len(l) > 1: S.mark(k, out[k], l, frlg_exits.SETS_OFF)
    if report is not None: report.update(found, left=[(M[k]['name'], w) for k, w in frlg_maps.OUT.items()], names=names)
    for i, k in enumerate(order):
        w, h = size(k); l = states[k]; look = tuple(l[0][2]); same = first.setdefault((w, h, tuple(sets(k)), look), i)      # rooms that look alike are stored once
        maps[i] = {'c': k[4:], 'n': names[k], **({'town': True} if town(k) else {}), 'w': w, 'h': h, 't': [used.index(t) for t in sets(k)], 'b': b64(struct.pack('<%dH' % (w * h), *look)) if same == i else same, 'm': out[k], **({'up': par[k]} if k in par else {})}
        if k == REAL: maps[i]['cut'] = [*CUT, *size(FAKE)]
        if len(l) > 1: d = S.differ(l); maps[i]['alt'] = {'b': b64(struct.pack('<%dH' % len(d), *d)), **({'t': [used.index(t) for t in l[1][3]]} if l[1][3] != l[0][3] else {})}      # the other state: only the blocks that differ
    d = {'key': 'frlg', 'size': [max(b[1] + b[3] for b in boxes) + EDGE, max(b[2] + b[4] for b in boxes) + EDGE], 'region': {str(i): place[k] for i, k in enumerate(order) if k in place}, 'maps': maps, 'tilesets': [R.tileset(t) for t in used]}
    from frlg_place import result
    d = json.loads(json.dumps(d)); d.update(result(d)); return d


def save(d, out):
    text = pack(d); out = Path(out); out.parent.mkdir(parents=True, exist_ok=True); out.write_bytes(text); out.with_name(out.name + '.gz').write_bytes(gzip.compress(text, 9, mtime=0))      # as pack.py does


pack = lambda d: json.dumps(d, separators=(',', ':'), ensure_ascii=False).encode()


if __name__ == '__main__':
    if len(sys.argv) not in (5, 6): sys.exit(__doc__)
    how, found = sys.argv[5:], {}; d = build(*sys.argv[1:4], found); out = Path(sys.argv[4]); z = out.with_name(out.name + '.gz')
    if how == ['report']:
        for title, l in (('left out', [f'{n}: {w}' for n, w in found['left']]), ('no way across, the mark names the house between', found['fenced']), ('markers nobody can get to', found['unreached']), ('maps nobody can get to', [n for k, n in found['names'].items() if k not in found['maps']]), ('warps on tiles that set none off, no marker', found['dormant'])): print(f'{len(l)} {title}'); [print('   ', q) for q in l]
        sys.exit()
    if how == ['check']: text = pack(d); same = out.is_file() and out.read_bytes() == text and z.is_file() and gzip.decompress(z.read_bytes()) == text; print('same' if same else 'DIFFERENT'); sys.exit(not same)
    if how: sys.exit(__doc__)
    save(d, out); print(len(d['maps']), 'maps,', len(d['region']), 'outdoors,', sum(len(m['m']) for m in d['maps'].values()), 'exits,', sum('alt' in m for m in d['maps'].values()), 'maps with two states,', len(d['tilesets']), 'tilesets,', '%d x %d tiles outdoors,' % tuple(d['size']), out.stat().st_size, 'bytes,', z.stat().st_size, 'gzipped')
