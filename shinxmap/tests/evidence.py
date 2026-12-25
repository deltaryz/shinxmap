#!/usr/bin/env python3
"""Writes notes/evidence-2.3.0.md from build_report.json: shops, trades, Pokemon, healers and every missable mark with the script that proves it."""
import json
from collections import Counter
from pathlib import Path
H = Path(__file__).resolve().parent.parent; R = json.loads((H / 'build_report.json').read_text()); out = ['# What 2.3.0 shows and why', '', 'Made by `tests/evidence.py` from `build_report.json`. Paths are inside the named decompilation. `gone`: lost for good. `one`: choose one of several.', '']
esc = lambda s: str(s).replace('|', '/')
for v, title, r in (('rb', 'Red and Blue (pokered)', R['more']['rb']), ('y', 'Yellow (pokeyellow)', R['more']['y']), ('gs', 'Gold and Silver (pokegold)', R['gen2']['gs']['more']), ('c', 'Crystal (pokecrystal)', R['gen2']['c']['more'])):
    out += [f'## {title}', '', f"### Missable: {len(r['missable'])}", '', '| Map | What | Kind | Line on the page | Evidence |', '|---|---|---|---|---|']; group = {}
    for m, k, w, kind, text, proof in r['missable']: group.setdefault((m, kind, text, proof), []).append(w)
    out += [f"| {m} | {esc(', '.join(a if n == 1 else f'{a} x{n}' for a, n in Counter(w).items()))} | {kind} | {esc(t)} | {esc(p)} |" for (m, kind, t, p), w in group.items()]
    out += ['', '### Looked at, not missable', ''] + [f"- {m} {w} (`{k}`): {why}" for m, k, w, why in r['not_missable']]
    out += ['', f"### Healers: {len(r['healers'])} maps", ''] + [f"- {m} at {', '.join(str(tuple(p)) for p in at)}: {s}" for m, s, at in r['healers']] + ['', 'Heals that are not healers:', ''] + [f"- {' - '.join(map(str, q))}" for q in r['not_healers']]
    out += ['', f"### Shops and prizes: {len(r['shops'])}", ''] + [f"- {' - '.join(map(str, q))}" for q in r['shops']] + [f"- elsewhere: {' - '.join(map(str, q))}" for q in r.get('shops_elsewhere', [])]
    out += ['', f"### Trades: {len(r['trades'])}", ''] + [f"- {' - '.join(map(str, q))}" for q in r['trades']] + [f"- not used by any map: {q}" for q in r.get('trades_unused', [])]
    out += ['', f"### Gift and overworld Pokemon: {len(r['pokemon'])}", ''] + [f"- {m}: {n} L{l}, {t} (`{k}`)" for m, t, n, l, k in r['pokemon']] + [f"- left out: {' - '.join(map(str, q))}" for q in r.get('pokemon_left_out', []) + r.get('scripted_battles_left_out', [])] + ['']
(H / 'notes').mkdir(exist_ok=True); (H / 'notes/evidence-2.3.0.md').write_text('\n'.join(out) + '\n'); print(len(out), 'lines')
