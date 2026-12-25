#!/usr/bin/env python3
"""Headbutt scores from outside the site's own code: headbutt_rom.py OUT.json. Needs pyboy.
Trees: map blocks and collision of the decomps (not the exporter). Scores: GetTreeScore itself, run in the emulator, standing next to
each tree and facing it, for ten Trainer IDs with ten different last digits. tests/headbutt.js compares the site with OUT.json."""
import gzip, json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from gsc_rom import GSC, HERE
from pyboy import PyBoy
IDS = [0, 65531, 12342, 8773, 40004, 65535, 256, 31337, 28, 59999]; assert sorted(i % 10 for i in IDS) == list(range(10))
DIRS = [(0, 1, 0), (0, -1, 4), (-1, 0, 8), (1, 0, 12)]          # step, wPlayerDirection
out = {}
for ver, repo in (('gold', 'pokegold'), ('crystal', 'pokecrystal')):
    src = GSC / repo; S = {}
    for l in gzip.open(HERE / f'sym/{ver}.sym.gz', 'rt'):
        h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\S+)$', l)
        if h: S.setdefault(h[3], (int(h[1], 16), int(h[2], 16)))
    pb = PyBoy(str(GSC / f'pokemon_{ver}.gbc'), window='null', sound_emulated=False); pb.set_emulation_speed(0); pb.tick(900); M = pb.memory; R = pb.register_file
    A = lambda n: S[n][1]
    def put(n, v): M[(S[n][0], A(n)) if 0xD000 <= A(n) < 0xE000 else A(n)] = v
    M[0xFFFF] = 0; M[0xFF70] = 1; stub = 0xC0F0; M[stub] = 0x18; M[stub + 1] = 0xFE           # no interrupts; "jr -2" to come back to
    def score(x, y, face, tid):
        put('wPlayerMapX', x + 4); put('wPlayerMapY', y + 4); put('wPlayerDirection', face); put('wPlayerID', tid >> 8); M[(S['wPlayerID'][0], A('wPlayerID') + 1)] = tid & 255      # + 4: RefreshPlayerCoords
        b, a = S['GetTreeScore']; M[0x2000] = b; put('hROMBank', b); R.SP = 0xC0EE; M[0xC0EE] = stub & 255; M[0xC0EF] = stub >> 8; R.PC = a; pb.tick(1)
        assert R.PC == stub and R.SP == 0xC0F0, (hex(R.PC), hex(R.SP)); return R.A
    # maps from the sources
    con = (src / 'constants/map_constants.asm').read_text(); size = {n: (int(w), int(h)) for n, w, h in re.findall(r'map_const (\w+),\s*(\d+),\s*(\d+)', con)}
    names = re.findall(r'treemon_map (\w+),\s*(\w+)', (src / 'data/wild/treemon_maps.asm').read_text().split('RockMonMaps')[0]); label = {}
    for l, c in re.findall(r'map_attributes (\w+), (\w+)', (src / 'data/maps/attributes.asm').read_text()): label[c] = l
    tset = dict(re.findall(r'map (\w+), (TILESET_\w+)', (src / 'data/maps/maps.asm').read_text())); blk = dict((n, p) for n, p in re.findall(r'(\w+)_Blocks:\s*(?:\w+_Blocks:\s*)*INCBIN "([^"]+)"', (src / 'data/maps/blocks.asm').read_text()))
    solid = (src / 'constants/collision_constants.asm').read_text(); maps = {}
    for c, s in names:
        if s in ('TREEMON_SET_NONE', 'TREEMON_SET_UNUSED'): continue
        l = label[c]; w, h = size[c]; B = (src / blk[l]).read_bytes(); assert len(B) == w * h, l
        T = [[q.strip() for q in r.split(',')] for r in re.findall(r'tilecoll ([^;\n]+)', (src / f"data/tilesets/{tset[l][8:].lower()}_collision.asm").read_text())]
        at = lambda x, y: T[B[y // 2 * w + x // 2]][y % 2 * 2 + x % 2] if 0 <= x < w * 2 and 0 <= y < h * 2 else None
        trees = [(x, y) for y in range(h * 2) for x in range(w * 2) if at(x, y) in ('HEADBUTT_TREE', 'HEADBUTT_TREE_1D', '1D')]
        L = []
        for x, y in trees:
            near = [f for dx, dy, f in DIRS if at(x - dx, y - dy) in ('FLOOR', 'TALL_GRASS', 'LONG_GRASS', '01', 'HOP_DOWN', 'HOP_LEFT', 'HOP_RIGHT', 'HOP_DOWN_LEFT', 'HOP_DOWN_RIGHT', 'GRASS_48', 'CUT_08')]
            face = near[0] if near else 0; dx, dy = next(d[:2] for d in DIRS if d[2] == face)
            L.append([x, y, len(near), [score(x - dx, y - dy, face, i) for i in IDS]])
        maps[c] = dict(trees=L, other=sorted({at(x - dx, y - dy) for x, y in trees for dx, dy, f in DIRS} - {None}))
    pb.stop(False); out[ver] = maps
    print(ver, len(maps), 'maps', sum(len(m['trees']) for m in maps.values()), 'trees,', sum(m[2] > 0 for q in maps.values() for m in q['trees']), 'you can stand next to; scores seen', sorted({s for q in maps.values() for t in q['trees'] for s in t[3]}), 'around trees:', sorted({o for q in maps.values() for o in q['other']}))
Path(sys.argv[1]).write_text(json.dumps(dict(ids=IDS, **out)))
