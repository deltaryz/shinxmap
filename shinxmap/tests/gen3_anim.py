"""FireRed's moving tiles and layers: site/gen3/frlg/data/frlg.json against what the game's own code does, frame by frame. A small Thumb interpreter runs InitTilesetAnimations,
UpdateTilesetAnimations and TransferTilesetAnimsBuffer out of the ROM and carries out their copies to video memory. Shares nothing with frlg_build.py or the page.

    python3 tests/gen3_anim.py ROM POKEFIRERED OUT      # OUT.json and OUT.bin: every picture of every block that moves, for tests/gen3_anim.js

POKEFIRERED: src/tileset_anims.c and the pictures beside its tilesets, a second witness for frames, order and timing. Exit 1 when anything differs."""
import json, math, re, struct, sys
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True

rom, src, out = sys.argv[1:4]; R = Path(rom).read_bytes(); src = Path(src); D = json.loads((Path(__file__).resolve().parent.parent / 'site/gen3/frlg/data/frlg.json').read_text())
u16 = lambda o: struct.unpack_from('<H', R, o)[0]; u32 = lambda o: struct.unpack_from('<I', R, o)[0]; at = lambda o: u32(o) & 0x1ffffff
bad = []
def ok(c, text, x=''): print(('PASS ' if c else 'FAIL ') + text + (f'  [{x}]' if x != '' else ''), flush=True); bad.append(text) if not c else None


class Thumb:
    """the processor of the GBA in Thumb mode, memory included; a DMA by channel 3 is carried out at once"""
    M = 0xffffffff

    def __init__(self): self.r = [0] * 16; self.mem = {2: bytearray(0x40000), 3: bytearray(0x8000), 4: bytearray(0x400), 6: bytearray(0x18000), 8: R}; self.n = self.z = self.c = self.v = 0; self.dma = []

    def at(self, a): k = a >> 24; k = 8 if k == 9 else k; return self.mem[k], a & (0x1ffffff if k == 8 else len(self.mem[k]) - 1 if k in (2, 3, 4) else 0x1ffff)
    def load(self, a, n): m, o = self.at(a); assert not a % n, hex(a); return int.from_bytes(m[o:o + n], 'little')
    def store(self, a, v, n):
        m, o = self.at(a); assert not a % n and m is not R, hex(a); m[o:o + n] = (v & (1 << 8 * n) - 1).to_bytes(n, 'little')
        if a == 0x40000dc and v >> 31: s, d, c = (self.load(0x40000d4 + 4 * i, 4) for i in range(3)); k = (c & 0xffff) * 2; assert c >> 16 == 0x8000; m, o = self.at(s); self.dma.append((s, d, k)); q, p = self.at(d); q[p:p + k] = m[o:o + k]; m = self.mem[4]; m[0xdf] &= 0x7f

    def nz(self, v): v &= self.M; self.n = v >> 31; self.z = v == 0; return v
    def add(self, a, b, c=0): t = a + b + c; v = self.nz(t); self.c = t >> 32; self.v = (~(a ^ b) & (a ^ v)) >> 31 & 1; return v
    def sub(self, a, b, c=1): return self.add(a, b ^ self.M, c)
    def shift(self, op, v, n, imm=False):
        if imm and n == 0 and op: n = 32
        if n:
            if op == 0: self.c = v >> 32 - n & 1 if n <= 32 else 0; v = v << n
            elif op == 1: self.c = v >> n - 1 & 1; v >>= n
            elif op == 2: s = v - (1 << 32) if v >> 31 else v; self.c = s >> min(n, 32) - 1 & 1; v = s >> min(n, 32)
            else: n &= 31; v = (v >> n | v << 32 - n) & self.M; self.c = v >> 31
        return self.nz(v)
    def when(self, c): n, z, C, v = bool(self.n), bool(self.z), bool(self.c), bool(self.v); return [z, not z, C, not C, n, not n, v, not v, C and not z, not C or z, n == v, n != v, not z and n == v, z or n != v][c]

    def call(self, f, *args):
        r = self.r; r[:len(args)] = args; r[13] = 0x3007f00; r[14] = 1; pc = f & ~1; steps = 0
        while pc:
            i = u16(pc - 0x8000000); steps += 1; assert steps < 100000; go = pc + 2; r[15] = pc + 4; a, b, k = i & 7, i >> 3 & 7, i >> 6 & 31; top = i >> 12
            if i >> 11 == 3: q = i >> 6 & 7; q = q if i & 0x400 else r[q]; r[a] = self.sub(r[b], q) if i & 0x200 else self.add(r[b], q)
            elif top < 2: r[a] = self.shift(i >> 11, r[b], k, True)
            elif top < 4:
                d, v, op = i >> 8 & 7, i & 255, i >> 11 & 3
                if op == 0: r[d] = self.nz(v)
                elif op == 1: self.sub(r[d], v)
                else: r[d] = self.add(r[d], v) if op == 2 else self.sub(r[d], v)
            elif i >> 10 == 16:
                op, x, y = i >> 6 & 15, r[a], r[b]
                if op in (2, 3, 4, 7): r[a] = self.shift({2: 0, 3: 1, 4: 2, 7: 3}[op], x, y & 255)
                elif op == 5: r[a] = self.add(x, y, self.c)
                elif op == 6: r[a] = self.sub(x, y, self.c)
                elif op == 9: r[a] = self.sub(0, y)
                elif op == 10: self.sub(x, y)
                elif op == 11: self.add(x, y)
                else:
                    v = self.nz({0: x & y, 1: x ^ y, 8: x & y, 12: x | y, 13: x * y, 14: x & ~y, 15: ~y}[op])
                    if op != 8: r[a] = v
            elif i >> 10 == 17:
                op, d, s = i >> 8 & 3, a | i >> 4 & 8, i >> 3 & 15
                if op == 3: assert r[s] & 1 or r[s] == 0, 'to ARM'; go = r[s] & ~1
                elif op == 1: self.sub(r[d], r[s])
                else:
                    r[d] = r[s] if op else (r[d] + r[s]) & self.M
                    if d == 15: go = r[15] & ~1
            elif i >> 11 == 9: r[i >> 8 & 7] = self.load((pc + 4 & ~3) + (i & 255) * 4, 4)
            elif top == 5:
                p, op = r[b] + r[i >> 6 & 7] & self.M, i >> 9 & 7
                if op < 3: self.store(p, r[a], (4, 2, 1)[op])
                else: n = (1, 4, 2, 1, 2)[op - 3]; v = self.load(p, n); r[a] = (v ^ 1 << 8 * n - 1) - (1 << 8 * n - 1) & self.M if op in (3, 7) else v
            elif top in (6, 7, 8):
                n = {6: 4, 7: 1, 8: 2}[top]; p = r[b] + k * n & self.M
                if i & 0x800: r[a] = self.load(p, n)
                else: self.store(p, r[a], n)
            elif top == 9:
                p = r[13] + (i & 255) * 4
                if i & 0x800: r[i >> 8 & 7] = self.load(p, 4)
                else: self.store(p, r[i >> 8 & 7], 4)
            elif top == 10: r[i >> 8 & 7] = (r[13] if i & 0x800 else pc + 4 & ~3) + (i & 255) * 4
            elif i >> 8 == 0xb0: r[13] += (i & 127) * 4 * (-1 if i & 128 else 1)
            elif i >> 9 == 0x5a:
                l = [q for q in range(8) if i >> q & 1] + ([14] if i & 256 else []); r[13] -= 4 * len(l)
                for j, q in enumerate(l): self.store(r[13] + 4 * j, r[q], 4)
            elif i >> 9 == 0x5e:
                for q in [q for q in range(8) if i >> q & 1]: r[q] = self.load(r[13], 4); r[13] += 4
                if i & 256: go = self.load(r[13], 4) & ~1; r[13] += 4
            elif top == 12:
                d = i >> 8 & 7
                for q in [q for q in range(8) if i >> q & 1]:
                    if i & 0x800: r[q] = self.load(r[d], 4)
                    else: self.store(r[d], r[q], 4)
                    r[d] += 4
            elif i >> 8 == 0xdf:                            # the BIOS: CpuSet and CpuFastSet
                op, s, d, k = i & 255, *r[:3]; assert op in (11, 12), op; n = 4 if op == 12 or k >> 26 & 1 else 2
                for j in range(k & 0x1fffff): self.store(d + j * n, self.load(s if k >> 24 & 1 else s + j * n, n), n)
            elif top == 13:
                if self.when(i >> 8 & 15): go = pc + 4 + ((i & 255) - (i & 128) * 2) * 2
            elif i >> 11 == 28: go = pc + 4 + ((i & 2047) - (i & 1024) * 2) * 2
            elif i >> 11 == 30: r[14] = pc + 4 + ((i & 2047) - (i & 1024) * 2) * 4096 & self.M
            elif i >> 11 == 31: go = r[14] + (i & 2047) * 2 & ~1; r[14] = pc + 2 | 1
            else: raise ValueError(f'{i:04x} at {pc:x}')
            pc = go
        return r[0]


INIT, UPDATE, COPY, HEADER = 0x806ff9d, 0x806ffbd, 0x806ff55, 0x2036dfc
def play(layout, frames):
    """[the copies of each frame: (from, to, bytes)] on a map with this layout, from the frame it is loaded in"""
    T = Thumb(); T.store(HEADER, layout | 0x8000000, 4); T.call(INIT); l = []
    for _ in range(frames): T.dma = []; T.call(UPDATE); T.call(COPY); l.append(T.dma)
    return l


# maps, by the game's own table
TABLE = 0x3526a8; G = json.loads((src / 'data/maps/map_groups.json').read_text()); ids = {q['name']: q['id'][4:] for q in (json.loads(p.read_text()) for p in (src / 'data/maps').glob('*/map.json'))}
head = {ids[name]: at(at(TABLE + 4 * g) + 4 * n) for g, group in enumerate(G['group_order']) for n, name in enumerate(G[group])}; M = D['maps']
lay = {m['c']: at(head[m['c']]) for m in M.values()}; pair = lambda c: (at(lay[c] + 16), at(lay[c] + 20)); of = {}
for m in M.values(): of.setdefault(pair(m['c']), []).append(m['c'])
runs = {}
for (a, b), l in of.items(): runs.setdefault((u32(a + 16), u32(b + 16)), lay[l[0]])
RAM = 0x6000000; N = 2 * 1920 + 9; done = {k: play(L, N) for k, L in runs.items()}; none = done.get((0, 0))
ok(none is None or not any(none), 'a map without moving tilesets copies nothing'); print('     pairs of routines that run:', ', '.join(f'{a:x}+{b:x}' for a, b in runs))

# ---- 1: the source: when, what, where, and the pictures of the repository
C = (src / 'src/tileset_anims.c').read_text(); from PIL import Image; RULES = (src / 'graphics_file_rules.mk').read_text()
def picture(name):
    f = re.search(r'\b%s\[\] = INCBIN_U16\("([^"]+)\.4bpp"\)' % name, C).group(1); im = Image.open(src / (f + '.png')); q = np.array(im); assert im.mode == 'P', im.mode; h, w = q.shape
    q = (q & 15).reshape(h // 8, 8, w // 8, 8).transpose(0, 2, 1, 3).reshape(-1, 64); b = (q[:, ::2] | q[:, 1::2] << 4).astype(np.uint8).tobytes(); n = re.search(re.escape(f.split('tilesets/')[1]) + r'\.4bpp:.*\n.*-num_tiles (\d+)', RULES); return b[:int(n.group(1)) * 32] if n else b
def source(name):
    body = re.search(r'void TilesetAnim_%s\(u16 timer\)\n{(.*?)\n}' % name, C, re.S).group(1); top = int(re.search(r'InitTilesetAnim_%s\(void\).*?CounterMax = (\d+)' % name, C, re.S).group(1)); l = []
    for every, start, q, by in re.findall(r'timer % (\d+) == (\d+)\)\s+QueueAnimTiles_(\w+)\(timer / (\d+)\)', body):
        assert every == by; f = re.search(r'void QueueAnimTiles_%s\(u16 timer\)\n{(.*?)\n}' % q, C, re.S).group(1); to, n = (int(re.search(p, f).group(1)) for p in (r'TILE_OFFSET_4BPP\((\d+)\)', r'(\d+) \* TILE_SIZE_4BPP')); table = re.search(r'\*const sTilesetAnims_%s\[\] = {(.*?)};' % q, C, re.S).group(1)
        l.append((int(every), int(start), to, n, [picture(p) for p in re.findall(r'\w+', table)]))
    return top, l
wrong, looked, short = [], {}, 0; codes = sorted({q for k in runs for q in k if q}); names = dict(zip(codes, re.findall(r'void InitTilesetAnim_(\w+)\(void\)', C)))      # the routine of a tileset -> its name in the source: both in the same order
for (a, b), frames in done.items():
    now = [(source(names[q]), i) for i, q in enumerate((a, b)) if q]
    for f, got in enumerate(frames, 1):
        want = [(RAM + to * 32, n * 32, pics[f % top // every % len(pics)][:n * 32]) for (top, l), _ in now for every, start, to, n, pics in l if f % top % every == start]
        have = [(d, n, R[s & 0x1ffffff:(s & 0x1ffffff) + n]) for s, d, n in got]
        # the last picture of the water has 47 tiles and 48 are copied: the game takes the table behind it for the last one. No map shows that tile
        want.sort(); have.sort(); short += sum(len(w[2]) < w[1] for w in want); have = [(d, n, b[:len(w[2])]) for (d, n, b), w in zip(have, want)] if len(have) == len(want) else have
        if want != have: wrong.append((f'{a:x}+{b:x}', f))
    for q in (a, b):
        if q: looked[names[q]] = 1
ok(not wrong and len(looked) == 6, f'the ROM does in {N} frames what tileset_anims.c says, with the pictures of the repository', wrong[:3] or ', '.join(looked) + f'; {short} copies longer than their picture')

# ---- 2: the page's data
import base64
raw = lambda s: base64.b64decode(s); where = {}; wrong = []; moving = set()
for m in M.values():
    for t, a in zip(m['t'], pair(m['c'])): assert where.setdefault(t, a) == a
for t, a in where.items():
    T = D['tilesets'][t]; cb = u32(a + 16); assert bool(cb) == ('an' in T), t
    if not cb: continue
    moving.add(t); first = not R[a + 1]; k = next(k for k in done if k[0 if first else 1] == cb); g = raw(T['ag']); at0 = [0]
    for q in T['an']: at0.append(at0[-1] + (max(q[4]) + 1) * q[1])
    if at0[-1] * 32 != len(g): wrong.append((t, 'pictures left over'))
    lo, hi = (0, 640) if first else (640, 1024)
    for f, got in enumerate(done[k], 1):
        want = sorted((d, R[s & 0x1ffffff:(s & 0x1ffffff) + n]) for s, d, n in got if lo <= (d - RAM) // 32 < hi); have = []
        for (tile, n, every, start, order), o in zip(T['an'], at0):
            if f % every == start: p = order[f // every % len(order)]; have.append((RAM + tile * 32, g[(o + p * n) * 32:(o + (p + 1) * n) * 32]))
        if want != sorted(have): wrong.append((t, f)); break
ok(not wrong and len(moving) == 6, f'data: the 6 moving tilesets do the same in each of {N} frames', wrong[:4] or ', '.join(f"{names[u32(where[t] + 16)]}: {len(D['tilesets'][t]['an'])}" for t in sorted(moving)))
wrong, total, kinds = [], 0, [0] * 4
for t, a in where.items():
    n = (at(a + 20) - at(a + 12)) // 16; l = raw(D['tilesets'][t]['l']); total += n
    for i in range(n):
        v = u32(at(a + 20) + 4 * i) >> 29 & 3; kinds[v] += 1
        if l[i >> 2] >> 2 * (i & 3) & 3 != v: wrong.append((t, i))
ok(not wrong and not kinds[3], f'data: the layer type of all {total} blocks of {len(where)} tilesets', wrong[:5] or 'normal %d, covered %d, split %d' % tuple(kinds[:3]))

# ---- 3: pictures of every block that moves, from the ROM's video memory after each frame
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
nib = lambda b: np.stack([np.frombuffer(bytes(b), np.uint8) & 15, np.frombuffer(bytes(b), np.uint8) >> 4], -1).reshape(-1, 8, 8)
second = {m['c']: np.frombuffer(base64.b64decode(m['alt']['b']), np.uint16)[1::2] & 1023 for m in M.values() if 'alt' in m and 't' not in m['alt']}      # maps with two states: blocks that are not in the layout. That they are the right ones: gen3_states.py
added = lambda l: [second[c] for c in l if c in second]
raws = {}; blob, index, still, go, pics = bytearray(), {}, [], [], 0
for (a, b), l in of.items():
    for t, n in ((a, 640), (b, 384)):
        if t not in raws: raws[t] = (unpack(at(t + 4)) if R[t] else R[at(t + 4):at(t + 4) + n * 32]).ljust(n * 32, b'\0')[:n * 32]
    vram = nib(raws[a] + raws[b]).copy(); color = np.zeros((16, 16), np.uint32)
    for p in range(13):
        for c in range(16): v = u16(at((a if p < 7 else b) + 8) + 32 * p + 2 * c); q = [(q << 3 | q >> 2) for q in (v & 31, v >> 5 & 31, v >> 10 & 31)]; color[p, c] = 0xff000000 | q[2] << 16 | q[1] << 8 | q[0]
    grid = {c: np.frombuffer(R, np.uint16, u32(lay[c]) * u32(lay[c] + 4), at(lay[c] + 12)) & 1023 for c in l}; used = np.unique(np.concatenate([*grid.values(), *added(l)])); word = {int(m): [u16((at(a + 12) + 16 * m if m < 640 else at(b + 12) + 16 * (m - 640)) + 2 * q) for q in range(8)] for m in map(int, used)}
    frames = done[u32(a + 16), u32(b + 16)]; hot = {(d - RAM) // 32 + i for got in frames[:1930] for _, d, n in got for i in range(n // 32)}; look = {m: w for m, w in word.items() if any(e & 1023 in hot for e in w)}
    def layer(w, qs):
        pic = np.zeros((16, 16), np.uint32); 
        for q in qs:
            e = w[q]; t = vram[e & 1023]; t = t[:, ::-1] if e & 1024 else t; t = t[::-1] if e & 2048 else t; y, x = (q >> 1 & 1) * 8, (q & 1) * 8; s = pic[y:y + 8, x:x + 8]; s[t > 0] = color[e >> 12][t[t > 0]]
        return pic
    draw = lambda w: (lambda p: np.where(p == 0, color[0, 0], p))(layer(w, range(8)))
    have, seq, prev = {m: [] for m in look}, {m: [] for m in look}, {}
    needs = {m: {e & 1023 for e in w} for m, w in look.items()}
    for f in range(N + 1):
        new = set()
        for s, d, n in frames[f - 1] if f else []: i = (d - RAM) // 32; vram[i:i + n // 32] = nib(R[s & 0x1ffffff:(s & 0x1ffffff) + n]); new |= set(range(i, i + n // 32))
        for m, w in look.items():
            if f and not needs[m] & new: continue
            p = draw(w).tobytes(); 
            if p not in have[m]: have[m].append(p)
            i = have[m].index(p)
            if not seq[m] or seq[m][-1][1] != i: seq[m].append((f, i))
    alive = {m for m in look if len(have[m]) > 1}; key = '%x,%x' % (a, b); index[key] = {}
    for m in sorted(alive): index[key][m] = [len(blob) // 1024, len(have[m]), seq[m]]; blob += b''.join(have[m]); pics += len(have[m])
    for c in l: (go if set(map(int, np.unique(grid[c]))) & alive else still).append(c)
ok(len(go) + len(still) == len(M) == 415, f'{len(go)} maps have something that moves, {len(still)} have nothing', f'{sum(len(v) for v in index.values())} moving blocks in {sum(1 for v in index.values() if v)} pairs of tilesets, {pics} pictures')
outdoor = {m['c'] for i, m in M.items() if i in D['region']}; print(f'     outdoors {len(outdoor & set(go))} of {len(outdoor)} move, indoors {len(set(go) - outdoor)} of {len(M) - len(outdoor)}')
print('     indoors: ' + ', '.join(sorted(m['n'] for m in M.values() if m['c'] in set(go) - outdoor))); print('     outdoors, still: ' + (', '.join(sorted(m['n'] for m in M.values() if m['c'] in outdoor - set(go))) or 'none'))

# ---- 4: what a sprite has under it and over it, for all blocks of the maps: the layers as DrawMetatile() of field_camera.c hands them to the three backgrounds
over = {}
for (a, b), l in of.items():
    color = [[u16(at((a if p < 7 else b) + 8) + 32 * p + 2 * c) for c in range(16)] for p in range(13)]; vram = nib(raws[a] + raws[b]); used = {int(q) & 1023 for c in l for q in np.unique(np.frombuffer(R, np.uint16, u32(lay[c]) * u32(lay[c] + 4), at(lay[c] + 12)))} | {int(q) for v in added(l) for q in v}; d = over['%x,%x' % (a, b)] = {}
    for m in used:
        kind = u32(at((a if m < 640 else b) + 20) + 4 * (m if m < 640 else m - 640)) >> 29 & 3
        if kind == 1: continue                              # covered: both layers lie under a sprite
        bits = np.zeros((16, 16), bool)
        for q in range(4): e = u16((at(a + 12) + 16 * m if m < 640 else at(b + 12) + 16 * (m - 640)) + 8 + 2 * q); t = vram[e & 1023]; t = t[:, ::-1] if e & 1024 else t; t = t[::-1] if e & 2048 else t; bits[(q >> 1) * 8:(q >> 1) * 8 + 8, (q & 1) * 8:(q & 1) * 8 + 8] = t > 0
        if bits.any(): d[m] = np.packbits(bits).tobytes().hex()
Path(out + '.json').write_text(json.dumps({'frames': N, 'pair': {c: '%x,%x' % pair(c) for c in lay}, 'blocks': index, 'moves': go, 'over': over})); Path(out + '.bin').write_bytes(blob); print(f'     {len(blob)} bytes of pictures')
sys.exit(bool(bad))
