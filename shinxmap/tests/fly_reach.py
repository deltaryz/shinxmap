#!/usr/bin/env python3
"""Can the player get to every Trainer Fly tile, and to the tile he steps from? Uses the flood fill of gen1_reach.py."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from extract import Game
from gen1_reach import STEP, Walk
from gen1_track import fly_tiles
bad = 0
for v in ('red', 'yellow'):
    g = Game(v); seen = Walk(g).flood(); n = 0
    for m in sorted(g.reached):
        for i, (x, y), d, _ in fly_tiles(g, m)[0]:
            n += 1; ok = (m, (x, y)) in seen and (m, (x - STEP[d][0], y - STEP[d][1])) in seen; bad += not ok
            if not ok: print('FAIL', v, g.name(m), i, (x, y), d)
    print(v, len({m for m, _ in seen}), 'maps', len(seen), 'tiles reached,', n, 'fly tiles')
print('FAIL' if bad else 'PASS every fly tile can be reached'); sys.exit(bool(bad))
