#!/usr/bin/env python3
"""Evidence for every Gen 2 map the site leaves out: every line of the decomp's maps, engine and data that names it, minus lines in maps that are left out too."""
import json, re, sys
from pathlib import Path
H = Path(__file__).resolve().parent.parent; rep = json.loads((H / 'build_report.json').read_text())['gen2']; bad = 0
for v, repo in (('gs', 'pokegold'), ('c', 'pokecrystal')):
    R = H.parent / 'gsc' / repo; out = rep[v]['unreached']; lab = {b: a for a, b in re.findall(r'map_attributes (\w+), (\w+),', (R / 'data/maps/attributes.asm').read_text())}; gone = {f'{lab[m]}.asm' for m in out}
    for m in out:
        hits = [(f.relative_to(R), l.strip()) for d in ('maps', 'engine', 'data', 'mobile', 'home') if (R / d).exists() for f in (R / d).rglob('*.asm') if f.name not in gone for l in f.read_text().splitlines() if re.search(rf'\b{m}\b', l.split(';')[0])]
        ways = [h for h in hits if re.search(r'warp|elevfloor|connection|warpfacing|warpcheck|spawn|db GROUP|map_id', h[1]) and 'map_attributes' not in h[1]]
        shut = {(d[0], d[1], d[2]): d[4] for d in rep[v]['dormant'] if d[3] == m and not d[4].startswith('opens')}; why = []
        for h in list(ways):
            k = re.search(r'warp_event\s+(\d+),\s*(\d+)', h[1]); src = next((b for b, a in lab.items() if a == h[0].stem), None)
            if k and (src, k[1], k[2]) in shut: ways.remove(h); why.append(f"{src} {k[1]},{k[2]} names it, but that square is {'a wall' if shut[src, k[1], k[2]] == '7' else 'plain floor'}, not a door")
            elif 'pnp_places' in str(h[0]): ways.remove(h); why.append('only a place name for a radio show')
        print('ok  ' if not ways else 'LOOK', v, m, '; '.join(why) or 'nothing leads there', *(f'\n       {a}: {b}' for a, b in ways)); bad += bool(ways)
print('PASS' if not bad else 'FAIL', bad, 'left-out maps have a possible way in'); sys.exit(bool(bad))
