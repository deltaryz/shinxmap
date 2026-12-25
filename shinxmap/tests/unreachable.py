#!/usr/bin/env python3
"""Acceptance 1, evidence. For every ROM map id the site does not reach, search the ROM itself for any way in.

Looks at all warps, connections, elevator tables, hole tables and scripts of ALL ids, including the unreached ones.
"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from extract import Game, LAST_MAP
bad = 0
for ver in ('blue', 'red', 'yellow'):
    g = Game(ver); into = {}
    for m, M in g.maps.items():
        for w in M['warps']:
            if w[2] != LAST_MAP and m not in g.lift: into.setdefault(w[2], set()).add(g.const[m])
        for _d, t, _o in M['conns']: into.setdefault(t, set()).add(g.const[m])
        for t, _i in g.lift.get(m, []): into.setdefault(t, set()).add(g.const[m])
    src = {f.name: f.read_text() for f in (g.src / 'scripts').glob('*.asm')}
    fly = (g.src / 'data/maps/special_warps.asm').read_text()
    print(f'== {ver}')
    for m in sorted(g.const):
        if m in g.reached: continue
        n = g.const[m]
        refs = [f for f, t in src.items() if re.search(rf'\b{n}\b', t)] + (['special_warps'] if re.search(rf'\b{n}\b', fly) else [])
        ways = into.get(m, set())
        if m in g.unused:
            why = 'id marked UNUSED_MAP with size 0x0'
            size = re.search(rf'map_const\s+{n},\s*(\d+),\s*(\d+)', (g.src / 'constants/map_constants.asm').read_text()).groups()
            good = size == ('0', '0')
        else:
            why = f'finished map, leftover duplicate of {n.replace("_COPY", "")}'; good = n.endswith('_COPY')
        if n == 'UNUSED_MAP_ED': why += '; it is the placeholder in the Silph Co Elevator doors, which the elevator script overwrites on entry'
        good = good and not ways and not refs; bad += not good
        print(f"{'ok ' if good else 'BAD'} ${m:02X} {n}: {why}; warps/connections/elevators in: {len(ways)}; scripts or fly/dungeon tables naming it: {refs or 0}")
sys.exit(bool(bad))
