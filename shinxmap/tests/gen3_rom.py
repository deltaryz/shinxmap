"""FireRed's maps read from the ROM a second time, by a program that shares nothing with frlg_build.py: map headers, warps and connections by the game's own table of maps, pixels drawn tile by tile.

    python3 tests/gen3_rom.py ROM POKEFIRERED OUT.json      # compares site/gen3/frlg/data/frlg.json with the ROM; OUT.json: a hash of the pixels of each map, for tests/gen3_pixels.js

POKEFIRERED only gives the names of the maps, in the order of that table (data/maps/map_groups.json). Exit 1 when anything differs."""
import hashlib, json, struct, sys
from pathlib import Path
import numpy as np

rom, src, out = sys.argv[1:4]; R = Path(rom).read_bytes(); D = json.loads((Path(__file__).resolve().parent.parent / 'site/gen3/frlg/data/frlg.json').read_text())
u16 = lambda o: struct.unpack_from('<H', R, o)[0]; u32 = lambda o: struct.unpack_from('<I', R, o)[0]; s32 = lambda o: struct.unpack_from('<i', R, o)[0]; at = lambda o: u32(o) & 0x1ffffff
bad = []
def ok(c, text, x=''): print(('PASS ' if c else 'FAIL ') + text + (f'  [{x}]' if x != '' else '')); bad.append(text) if not c else None

# gMapGroups: pointers to the lists of headers. The place is known; Pallet Town, group 3 map 0, has to be 24 x 20
TABLE = 0x3526a8; G = json.loads((Path(src) / 'data/maps/map_groups.json').read_text()); head, idof = {}, {}
ids = {json.loads(p.read_text())['name']: json.loads(p.read_text())['id'][4:] for p in (Path(src) / 'data/maps').glob('*/map.json')}
for g, group in enumerate(G['group_order']):
    for n, name in enumerate(G[group]): head[ids[name]] = at(at(TABLE + 4 * g) + 4 * n); idof[g, n] = ids[name]
pal = at(head['PALLET_TOWN']); ok((u32(pal), u32(pal + 4)) == (24, 20), 'the table of maps is where it should be')

def unpack(o):
    n = u32(o) >> 8; o += 4; d = bytearray()
    while len(d) < n:
        flags = R[o]; o += 1
        for bit in range(8):
            if len(d) >= n: break
            if flags & 0x80 >> bit:
                back = (R[o] & 15) << 8 | R[o + 1]
                for _ in range((R[o] >> 4) + 3): d.append(d[-back - 1])
                o += 2
            else: d.append(R[o]); o += 1
    return bytes(d[:n])
seen = {}
def blocks(a, b):
    """the picture of every block of a pair of tilesets: [n, 16, 16, 3]"""
    if (a, b) in seen: return seen[a, b]
    size = {a: 640 * 32, b: 384 * 32}; raw = {t: (unpack(at(t + 4)) if R[t] else R[at(t + 4):at(t + 4) + size[t]]).ljust(size[t], b'\0') for t in (a, b)}
    px = np.frombuffer(raw[a] + raw[b], np.uint8); px = np.stack([px & 15, px >> 4], -1).reshape(-1, 8, 8)
    color = np.zeros((16, 16, 3), np.uint8)
    for p in range(13):
        for c in range(16): v = u16(at((a if p < 7 else b) + 8) + 32 * p + 2 * c); color[p, c] = [(q << 3 | q >> 2) for q in (v & 31, v >> 5 & 31, v >> 10 & 31)]
    n = 640 + (at(b + 20) - at(b + 12)) // 16; pic = np.empty((n, 16, 16, 3), np.uint8); pic[:] = color[0, 0]
    for m in range(n):
        base = at(a + 12) + 16 * m if m < 640 else at(b + 12) + 16 * (m - 640)
        for q in range(8):
            e = u16(base + 2 * q); t = px[e & 1023]
            if e & 1024: t = t[:, ::-1]
            if e & 2048: t = t[::-1]
            y, x = (q >> 1 & 1) * 8, (q & 1) * 8; spot = pic[m, y:y + 8, x:x + 8]; spot[t > 0] = color[e >> 12][t[t > 0]]
    seen[a, b] = pic; return pic

hashes, wrong, warps, ends, holes = {}, [], 0, 0, 0; M = D['maps']; num = {m['c']: int(i) for i, m in M.items()}; SETS_OFF = {0x60, 0x61, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x6b, 0x71, 0x62, 0x63, 0x64, 0x65, 0x6c, 0x6d, 0x6e, 0x6f}
spots = lambda c: [struct.unpack_from('<hhBBBB', R, at(at(head[c] + 4) + 8) + 8 * i) for i in range(R[at(head[c] + 4) + 1])]
total = 0
for c, i in num.items():
    m = M[str(i)]; L = at(head[c]); w, h = u32(L), u32(L + 4); a, b = at(L + 16), at(L + 20); g = np.frombuffer(R, np.uint16, w * h, at(L + 12)).reshape(h, w)
    if (w, h) != (m['w'], m['h']): wrong.append(f'{c} is {w} x {h}')
    pic = blocks(a, b)[g & 1023].transpose(0, 2, 1, 3, 4).reshape(h * 16, w * 16, 3); hashes[c] = hashlib.sha256(pic.tobytes()).hexdigest(); total += w * h
    does = lambda x, y: u32(at((a if g[y, x] & 1023 < 640 else b) + 20) + 4 * int(g[y, x] & 1023 if g[y, x] & 1023 < 640 else (g[y, x] & 1023) - 640)) & 0x1ff
    mine = [(k, tuple(t)) for k in m['m'] if k['k'] != 'edge' for t in k['c']]; tiles = set()
    for x, y, z, to, n, group in spots(c):
        tiles.add((x, y)); warps += 1
        if does(x, y) not in SETS_OFF: continue
        k = [k for k, t in mine if t == (x, y)]
        if not k: wrong.append(f'{c} {x},{y}: a working warp without an exit'); continue
        ends += 1; holes += does(x, y) == 0x66
        if (group, n) == (127, 127): continue                # to wherever the player came from
        t = idof[group, n]; q = spots(t)[to]; goal = [d for d in k[0]['d'] if d[0] == num[t]]
        near = k[0]['c'] and any((abs(d[1] - q[0]) + abs(d[2] - q[1])) <= len(k[0]['c']) for d in goal)      # tiles of one doorway go by the first of them
        if not near: wrong.append(f'{c} {x},{y}: leads to {t} {q[:2]}, the page says {k[0]["d"]}')
        if (does(x, y) == 0x66) != (k[0]['k'] == 'hole'): wrong.append(f'{c} {x},{y}: a hole or not')
    for k, t in mine:
        if k['k'] in ('warp', 'lift') and t not in tiles: wrong.append(f'{c} {t}: an exit where the ROM has no warp')
    # map edges
    edge = head['SAFFRON_CITY_CONNECTION' if c == 'SAFFRON_CITY' else c] + 12; o = at(edge) if u32(edge) else 0      # the city's borders are those of the part the routes lead to
    sides = [struct.unpack_from('<BxxxiBB', R, at(o + 4) + 12 * i) for i in range(u32(o))] if o else []
    want = sorted((' SNWE'[s[0]], idof[s[2], s[3]].replace('SAFFRON_CITY_CONNECTION', 'SAFFRON_CITY')) for s in sides if 'PROTOTYPE' not in idof[s[2], s[3]]); have = sorted((k['dir'], M[str(k['d'][0][0])]['c']) for k in m['m'] if k['k'] == 'edge')
    if want != have: wrong.append(f'{c}: connects to {want}, the page says {have}')
ok(not wrong, 'every map has its size, its working warps with their ends, and its neighbors as in the ROM', '; '.join(wrong[:8]) or f'{len(num)} maps, {total} tiles, {warps} warps, {ends} of them work, {holes} are holes')
lost = sorted(set(head) - set(num)); print(f'{len(lost)} maps of the ROM are not on the page: {", ".join(lost)}')
ok(len(head) == 425 and len(num) == 415, 'of 425 maps 415 are on the page')
Path(out).write_text(json.dumps(hashes)); sys.exit(bool(bad))
