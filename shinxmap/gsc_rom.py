#!/usr/bin/env python3
"""Gold / Silver / Crystal ROM reader. Label addresses come from sym/*.sym.gz, made by building the
decomps in gsc/ with rgbds 1.0.1; the build output has the same SHA-1 as the ROMs (checked in load)."""
import gzip, hashlib, re
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
GSC = ROOT / 'gsc'
SHA1 = dict(gold='d8b8a3600a465308c9953dfa04f0081c05bdcb94', silver='49b163f7e57702bc939d642a18f591de55d92dae',
            crystal='f4cd194bdee0d04ca4eac29e09b8e4e9d818c133')
# version -> (disassembly, ROM, sha1, symbol file). jp2.py adds the Japanese games
SOURCES = {v: (GSC / ('pokecrystal' if v == 'crystal' else 'pokegold'), GSC / f'pokemon_{v}.gbc', SHA1[v], HERE / f'sym/{v}.sym.gz') for v in SHA1}
US = lambda ver: ver.replace('-jp', '')                     # the US game a Japanese one goes with
s8 = lambda v: v - 256 if v > 127 else v
TOWN, ROUTE, INDOOR, CAVE, ENV5, GATE, DUNGEON = range(1, 8)


def lz(rom, p):
    """Decompress lz3 data, following home/decompress.asm."""
    out = bytearray()
    while rom[p] != 0xFF:
        c = rom[p]; cmd, n = c >> 5, c & 31; p += 1
        if cmd == 7:
            cmd = c >> 2 & 7; n = (c & 3) << 8 | rom[p]; p += 1
        n += 1
        if cmd == 0: out += rom[p:p + n]; p += n
        elif cmd == 1: out += bytes([rom[p]]) * n; p += 1
        elif cmd == 2: out += bytes(rom[p + (i & 1)] for i in range(n)); p += 2
        elif cmd == 3: out += bytes(n)
        else:
            if rom[p] & 0x80: s = len(out) - (rom[p] & 0x7F) - 1; p += 1
            else: s = rom[p] << 8 | rom[p + 1]; p += 2
            for i in range(n):
                if cmd == 5: out.append(int(f'{out[s + i]:08b}'[::-1], 2))
                elif cmd == 6: out.append(out[s - i])
                else: out.append(out[s + i])
    return bytes(out)


class Rom:
    def __init__(self, ver):
        self.ver, self.crystal = ver, US(ver) == 'crystal'; self.src, rom, sha, sym = SOURCES[ver]
        self.rom = rom.read_bytes()
        assert hashlib.sha1(self.rom).hexdigest() == sha
        self.sym, self.at = {}, defaultdict(list)
        for l in (gzip.open(sym, 'rt') if sym.suffix == '.gz' else open(sym)):
            h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\S+)', l)
            if h and int(h[2], 16) < 0x8000:
                b, a = int(h[1], 16), int(h[2], 16)
                o = a if a < 0x4000 else b * 0x4000 + a - 0x4000
                self.sym[h[3]] = o; self.at[o].append(h[3])
        self._constants()
        self.maps = {}
        for (g, n), const in self.const.items():
            self.maps[const] = self._map(g, n, const)

    w = lambda self, o: self.rom[o] | self.rom[o + 1] << 8
    def ptr(self, bank, o): a = self.w(o); return a if a < 0x4000 else bank * 0x4000 + a - 0x4000
    def far(self, o): return self.ptr(self.rom[o], o + 1)

    def _constants(self):
        self.const, self.size, g, n = {}, {}, 0, 0
        for l in (self.src / 'constants/map_constants.asm').read_text().split('const_def', 1)[1].splitlines():
            if re.match(r'\s*newgroup', l): g += 1; n = 0
            h = re.match(r'\s*map_const\s+(\w+),\s*(\d+),\s*(\d+)', l)
            if h: n += 1; self.const[g, n] = h[1]; self.size[h[1]] = int(h[2]), int(h[3])

    def _map(self, g, n, const):
        r = self.rom; base = self.sym['MapGroupPointers']; bank = base // 0x4000
        p = self.ptr(bank, base + (g - 1) * 2) + (n - 1) * 9
        at = self.ptr(r[p], p + 3)
        m = dict(id=const, group=g, num=n, tileset=r[p + 1], env=r[p + 2], landmark=r[p + 5], pal=r[p + 7] & 15, fish=r[p + 8],
                 border=r[at], h=r[at + 1], w=r[at + 2])
        assert (m['w'], m['h']) == self.size[const], const
        blk = self.far(at + 3); m['blocks'] = r[blk:blk + m['w'] * m['h']]
        m['bank'] = r[at + 6]; m['scripts'] = self.ptr(m['bank'], at + 7); ev = self.ptr(m['bank'], at + 9)
        m['label'] = next(s for s in self.at[ev] if s.endswith('_MapEvents'))[:-10]
        fl, p, m['conns'] = r[at + 11], at + 12, []
        for bit, d in ((8, 'N'), (4, 'S'), (2, 'W'), (1, 'E')):
            if fl & bit:
                m['conns'].append((d, self.const[r[p], r[p + 1]], -s8(r[p + 9] if d in 'NS' else r[p + 8]) // 2)); p += 12
        p = ev + 2
        m['warps'] = [(r[p + 2 + i * 5], r[p + 1 + i * 5], r[p + 3 + i * 5], (r[p + 4 + i * 5], r[p + 5 + i * 5])) for i in range(r[p])]
        p += 1 + r[p] * 5
        m['coords'] = [(r[p + 3 + i * 8], r[p + 2 + i * 8], r[p + 1 + i * 8], self.ptr(m['bank'], p + 5 + i * 8)) for i in range(r[p])]
        p += 1 + r[p] * 8
        m['bgs'] = [(r[p + 2 + i * 5], r[p + 1 + i * 5], r[p + 3 + i * 5], self.ptr(m['bank'], p + 4 + i * 5)) for i in range(r[p])]
        p += 1 + r[p] * 5
        m['objs'] = []
        for i in range(r[p]):
            o = p + 1 + i * 13
            m['objs'].append(dict(sprite=r[o], y=r[o + 1] - 4, x=r[o + 2] - 4, move=r[o + 3], ry=r[o + 4] >> 4, rx=r[o + 4] & 15, h1=r[o + 5], h2=r[o + 6],
                                  pal=r[o + 7] >> 4, type=r[o + 7] & 15, sight=r[o + 8], script=self.ptr(m['bank'], o + 9), flag=self.w(o + 11)))
        return m


def layout(rom, start):
    """Place every map joined by edges to start. Returns positions in blocks and any disagreements."""
    pos, todo, bad = {start: (0, 0)}, [start], []
    while todo:
        a = todo.pop(0); x, y = pos[a]; A = rom.maps[a]
        for d, b, o in A['conns']:
            B = rom.maps[b]
            c = {'N': (x + o, y - B['h']), 'S': (x + o, y + A['h']), 'W': (x - B['w'], y + o), 'E': (x + A['w'], y + o)}[d]
            if b not in pos: pos[b] = c; todo.append(b)
            elif pos[b] != c: bad.append((a, d, b, pos[b], c))
    return pos, bad


if __name__ == '__main__':
    import json
    for v in SHA1:
        R = Rom(v); outdoor = [m for m, M in R.maps.items() if M['env'] in (TOWN, ROUTE)]; seen = set()
        print('==', v, len(R.maps), 'maps', len(outdoor), 'outdoor')
        for s in outdoor:
            if s in seen: continue
            pos, bad = layout(R, s); seen |= set(pos)
            x0, y0 = min(p[0] for p in pos.values()), min(p[1] for p in pos.values())
            x1, y1 = max(p[0] + R.maps[m]['w'] for m, p in pos.items()), max(p[1] + R.maps[m]['h'] for m, p in pos.items())
            hit = [(a, b) for a in pos for b in pos if a < b and pos[a][0] < pos[b][0] + R.maps[b]['w'] and pos[b][0] < pos[a][0] + R.maps[a]['w']
                   and pos[a][1] < pos[b][1] + R.maps[b]['h'] and pos[b][1] < pos[a][1] + R.maps[a]['h']]
            print(len(pos), 'maps', (x1 - x0, y1 - y0), 'disagree', bad, 'overlap', hit)
            if v != 'silver': print('  ', {m: (p[0] - x0, p[1] - y0) for m, p in pos.items()} if len(pos) > 1 else list(pos))
