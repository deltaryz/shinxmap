#!/usr/bin/env python3
"""Acceptance 2. Compares what the page rendered (tests/dump.js) with area_overview.py's own functions, for every map."""
import json, os, re, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from extract import A, R, W, ROOT, Game
OUT = Path(os.environ.get('PARITY_DIR', Path(tempfile.gettempdir()) / 'parity')); fails = 0


def ok(c, m, x=''):
    global fails; fails += not c; print('PASS' if c else 'FAIL', m, x)


def pixels():
    ref = np.array(Image.open(ROOT / 'comparisons/overworld_blue.png').convert('RGB')); left = np.ones(ref.shape[:2], bool); bad = n = 0
    for f in sorted(OUT.glob('map_*.png')):
        _m, i, x, y = f.stem.split('_'); x, y = int(x), int(y)
        a = np.array(Image.open(f).convert('RGB')); r = ref[y:y + a.shape[0], x:x + a.shape[1]]
        bad += int((a != r).any(2).sum()) if a.shape == r.shape else a.shape[0] * a.shape[1]; left[y:y + a.shape[0], x:x + a.shape[1]] = False; n += a.shape[0] * a.shape[1]
    ok(ref.shape[:2] == (5760, 5440), 'region size', ref.shape); ok(bad == 0 and n > 5e6, f'region pixels in SGB / RB: {n} compared, {bad} differ')
    ok((ref[left] == (24, 24, 28)).all(), 'everything outside the maps is empty background in the reference')


sp = lambda n: {'NIDORAN_M': 'Nidoran\u2642', 'NIDORAN_F': 'Nidoran\u2640', 'MR_MIME': 'Mr. Mime', 'FARFETCHD': "Farfetch'd"}.get(n, n.replace('_', ' ').title())
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.replace('\u00e9', 'e').lower())
names = A.load_pokemon_names(); idx = {v: k for k, v in names.items() if v}


def data():
    n = dict(maps=0, wild=0, items=0, trainers=0, mons=0, beams=0, nobeam=[], catch=set())
    for ver, vs in (('rb', ('red', 'blue')), ('y', ('yellow',))):
        page = json.loads((OUT / f'{ver}.json').read_text()); bad = []
        tool_cr = A.load_catch_rates((ROOT / 'pokemon_red.gb').read_bytes())
        for v in vs:
            rom = (ROOT / f'pokemon_{v}.gb').read_bytes(); cfg = R.ROM_CONFIGS[v]; cr = A.load_catch_rates(rom); g = Game(v)
            rows = lambda ps, **k: [[sp(e['name']), f"{e['pct']:.1f}%", 'Lv ' + e['level_str'].replace('-', '\u2013'), f"catch {cr[idx[e['name']]]}"] for e in W.summarize_pairs(ps, **k)]
            for m, P in page.items():
                m = int(m); n['maps'] += 1
                def same(a, b, what):
                    if a != b: bad.append((v, P['title'], what, a, b))
                w = (W.WILD_BY_MAP_ID_Y if v == 'yellow' else W.WILD_BY_MAP_ID).get(m, {}); s = '_b' if v == 'blue' else ''
                sr = (W.SUPER_ROD_BY_MAP_ID_Y if v == 'yellow' else W.SUPER_ROD_BY_MAP_ID).get(m, [])
                for sec, ps, rate in (('grass', w.get('grass' + s, []), w.get('grass_rate' + s, 0)), ('surf', w.get('water' + s, []) if w.get('water_rate' + s, 0) else [], w.get('water_rate' + s, 0)), ('rod', sr, 0)):
                    want = rows(ps, yellow_sr=v == 'yellow' and sec == 'rod'); got = P[sec].get(v, ['', []])
                    same(got[1], want, sec); n['wild'] += len(want)
                    if want and rate: same(got[0], f'rate {rate}', sec + ' rate')
                    for e in W.summarize_pairs(ps, yellow_sr=v == 'yellow' and sec == 'rod'):
                        if tool_cr[idx[e['name']]] != cr[idx[e['name']]]: n['catch'].add((v, P['title'], e['name'], cr[idx[e['name']]], tool_cr[idx[e['name']]]))
                if P['fish']: same(P['old'], [rows(W.OLD_ROD), rows(W.GOOD_ROD)], 'old/good rod')
                elif sr: bad.append((v, P['title'], 'super rod hidden'))
                for sec, fn in (('items', A.get_visible_items_for_map), ('hidden', A.get_hidden_items_for_map)):
                    want = [[f'{x},{y}', norm(t)] for y, x, t in fn(rom, m, cfg=cfg)]; same([[a, norm(b)] for a, b in P[sec]], want, sec); n['items'] += len(want)
                T = A.get_trainers_for_map(rom, m, cfg=cfg); same(len(P['tr']), len(T), 'trainer count')
                for i, (q, t, z, hdr) in enumerate(zip(P['tr'], T, P['beams'], g.trainer_headers(m)), 1):
                    y, x, mv, dr, view, c, num = t; n['trainers'] += 1
                    same((q['at'], q['id']), (f'{x},{y}', str(i)), 'trainer place')
                    party = [[f"{p['species']} L{p['level']}", p['moves']] for p in A.get_trainer_party(c, num, v)]
                    same(q['name'], A.get_trainer_class_name(c, v) if c > 0 else f'{sp(names[c + 200])} L{num}', 'trainer class'); same(q['party'], party, 'party'); n['mons'] += len(party)
                    # beams: the tool's own rule (view tiles from each facing, 3-tile patrol), minus trainers with no header
                    D = {0xD0: (0, 1), 0xD1: (0, -1), 0xD2: (-1, 0), 0xD3: (1, 0)}
                    ds = [D[dr]] if dr in D else [D[0xD1], D[0xD0]] if dr == 1 else [D[0xD2], D[0xD3]] if dr == 2 else list(D.values()); off = 3 if mv == 0xFE and dr in (1, 2) else 0
                    want = sorted([x + a * (off + k), y + b * (off + k)] for a, b in ds for k in range(1, view + 1)) if hdr is not None else []
                    same(sorted(z['beam']), want, 'beam'); n['beams'] += bool(want)
                    if hdr is None and c > 0: n['nobeam'].append((v, P['title'], q['name']))
        ok(not bad, f'{ver}: page equals area_overview functions on {len(page)} maps', bad[:4])
    print(f"compared: {n['maps']} map/version pairs, {n['wild']} wild rows, {n['items']} items, {n['trainers']} trainers, {n['mons']} party members, {n['beams']} trainers with beams")
    for v in ('blue', 'yellow'): print(f'no beam ({v}):', ', '.join(f'{a} {b}' for q, a, b in n['nobeam'] if q == v))
    print("catch rates taken from Yellow's own ROM, not Red's (page, tool):", sorted(n['catch']))


{'pixels': pixels, 'data': data}[sys.argv[1]](); sys.exit(bool(fails))
