#!/usr/bin/env python3
"""Build shinxmap/site/ data and fonts. Usage: python3 build.py   (Gen 1 and Gen 2; needs pillow, numpy, fonttools, brotli)

Writes site/gen1/data/*.json, site/gen2/data/*.json with the places of the interiors (interiors.py) and the moving tiles (anim.py), their .gz copies (pack.py), site/shared/fonts/*.woff2 and build_report.json.
The html, css and js files in site/ are hand-written and left alone.
"""
import base64, json, re, sys
from collections import deque
from extract import (A, R, W, Game, HERE, ROOT, FIRST_INDOOR, NUM_CITY_MAPS)
from gen1_reach import Walk
from gen1_track import Keys, fly_tiles
from gen1_moves import fix_party, tables  # after extract, which puts the old tool on sys.path
from gen1_more import More
from rules import add as add_rules
from tips import mentioned

SITE = HERE / 'site/gen1'
VERSION = '2.17.13'
b64 = lambda b: base64.b64encode(bytes(b)).decode()
hexc = lambda c: '%02x%02x%02x' % tuple(c)
c5 = lambda v: hexc(A._c(v & 31, v >> 5 & 31, v >> 10 & 31))

# ---- GBC palettes -----------------------------------------------------------
# SameBoy BootROMs/cgb_boot.asm (LIJI32/SameBoy, commit ea667ad79aa28409f034b1fd6da7304e1844750d):
#   TitleChecksums $61 with 4th title letter 'E' = POKEMON BLUE -> PalettePerChecksum 11
#   PaletteCombinations 11 = palette_comb 4, 28, 28  (OBJ0, OBJ1, BG)  -> Palettes[28]
#   TitleChecksums $14 = POKEMON RED -> 13 = palette_comb 3, 4, 4 -> Palettes[4]
RED_BG = [0x7FFF, 0x421F, 0x1CF2, 0x0000]
BLUE_BG = [0x7FFF, 0x7E8C, 0x7C00, 0x0000]


def check_boot_rom_lookup(rom):
    title = rom[0x134:0x144]; red = title.startswith(b'POKEMON RED')
    assert sum(title) & 0xFF == 0x14 if red else sum(title) & 0xFF == 0x61 and chr(title[3]) == 'E', 'title checksum'
    assert rom[0x143] & 0x80 == 0, 'must not be CGB-aware'
    assert rom[0x14B] == 0x01 or (rom[0x14B] == 0x33 and rom[0x144:0x146] == b'01'), 'Nintendo licensee'


def yellow_pals(label):
    txt = (ROOT / 'pokeyellow/data/sgb/sgb_palettes.asm').read_text().split(label + ':')[1].split('assert_table_length')[0]
    pal = {}
    for l in txt.splitlines():
        h = re.match(r'\s*RGB\s+([\d,\s]+);\s*(PAL_\w+)', l)
        if h:
            v = [int(n) for n in re.findall(r'\d+', h.group(1))]
            pal[h.group(2)] = [v[i:i + 3] for i in range(0, 12, 3)]
    blob = b''.join((r | g << 5 | b << 10).to_bytes(2, 'little') for p in pal.values() for r, g, b in p)
    assert blob in Game_y.rom, label + ' not found in the Yellow ROM'
    return {k: [hexc(A._c(*c)) for c in p] for k, p in pal.items()}


TOWNS = ['PALLET', 'VIRIDIAN', 'PEWTER', 'CERULEAN', 'LAVENDER', 'VERMILION', 'CELADON', 'FUCHSIA', 'CINNABAR', 'INDIGO', 'SAFFRON']


def overworld_pal(g, m, last):
    """engine/gfx/palettes.asm SetPal_Overworld."""
    c, ts = g.const[m], g.maps[m]['tsid']
    if ts == 15 or c in ('TRADE_CENTER', 'COLOSSEUM'): return 'PAL_GRAYMON'
    if ts == 17: return 'PAL_CAVE'
    if m >= FIRST_INDOOR:
        if c.startswith('CERULEAN_CAVE') or c == 'BRUNOS_ROOM': return 'PAL_CAVE'
        m = 0 if c == 'LORELEIS_ROOM' else last
    return 'PAL_' + TOWNS[m] if m < NUM_CITY_MAPS else 'PAL_ROUTE'


# ---- region layout (same walk as overworld.py) --------------------------------
def layout(g):
    pos, todo = {0: (0, 0)}, deque([0])
    while todo:
        m = todo.popleft(); x, y = pos[m]; h = g.maps[m]['hdr']
        for d, t, o in g.maps[m]['conns']:
            k = g.maps[t]['hdr']; w, hh = k['width_blocks'], k['height_blocks']
            c = {'N': (x + o, y - hh), 'S': (x + o, y + h['height_blocks']),
                 'W': (x - w, y + o), 'E': (x + h['width_blocks'], y + o)}[d]
            if t in pos: assert pos[t] == c, (g.name(m), g.name(t))
            else: pos[t] = c; todo.append(t)
    x0, y0 = min(p[0] for p in pos.values()), min(p[1] for p in pos.values())
    pos = {m: (x - x0, y - y0) for m, (x, y) in pos.items()}
    size = [max(p[i] + g.maps[m]['hdr'][k] for m, p in pos.items()) for i, k in ((0, 'width_blocks'), (1, 'height_blocks'))]
    return pos, size


# ---- markers ------------------------------------------------------------------
def edge_markers(g, m):
    if not hasattr(g, 'walk'): g.walk = Walk(g); g.tiles_reached = g.walk.flood()
    M, out = g.maps[m], []
    for d, t, o in M['conns']:
        T = g.maps[t]; wa, wb = g.walkable(m), g.walkable(t); o2 = o * 2
        ns = d in 'NS'
        lo, hi = max(0, o2), min(M['w'] if ns else M['h'], o2 + (T['w'] if ns else T['h']))
        def cells(i):
            if d == 'N': return (i, 0), (i - o2, T['h'] - 1)
            if d == 'S': return (i, M['h'] - 1), (i - o2, 0)
            if d == 'W': return (0, i), (T['w'] - 1, i - o2)
            return (M['w'] - 1, i), (0, i - o2)
        best, path = None, g.walk.path(m, t, g.tiles_reached)
        for ok in (path, dict.fromkeys(g.tiles_reached, 0)):    # only tiles a player can get to, on both sides; first from these two maps
            for kind in (lambda c, s: c in s, lambda c, s: c in s or c == 0x14):
                run = []; runs = []
                for i in range(lo, hi + 1):
                    a, b = cells(i)
                    if i < hi and (m, a) in ok and (t, b) in ok and kind(g.cell(m, *a), wa) and kind(g.cell(t, *b), wb): run.append(i)
                    elif run: runs.append(run); run = []
                if runs: best = min(runs, key=lambda r: (min(ok[m, cells(i)[0]] + ok[t, cells(i)[1]] for i in r), -len(r))); break    # shortest walk, then widest
            if best: break
        if not best:
            report['edges_without_crossing'].append(f'{g.ver}: {g.name(m)} {d} {g.name(t)}'); best = [(lo + hi) // 2]
            note = dict(n='Through Route 22 Gate')
        else: note = {}
        a, b = cells(best[len(best) // 2])
        out.append(dict(k='edge', dir=d, c=[a], d=[(t, *b)], **note))
    return out


def markers(g, m):
    raw, M = [], g.maps[m]
    for i, (x, y, *_r) in enumerate(M['warps']):
        ds = g.dest[m].get(('w', i))
        if not ds: continue
        if g.warp_trigger(m, i) in (None, 'out of bounds'):
            report['dormant_warps'].append(f"{g.ver}: {g.name(m)} ({x},{y}) -> {g.name(ds[0][0])}"); continue
        raw.append(dict(k='lift' if m in g.lift else 'warp', c=[(x, y)], d=ds))
    # neighbouring tiles of one doorway become one marker
    out = []
    for r in raw:
        for o in out:
            if o['k'] == r['k'] and {d[0] for d in o['d']} == {d[0] for d in r['d']} and \
                    any(abs(a - r['c'][0][0]) + abs(b - r['c'][0][1]) == 1 for a, b in o['c']):
                o['c'] += r['c']; break
        else: out.append(r)
    for i, (x, y, *_r) in enumerate(g.holes.get(m, [])):
        out.append(dict(k='hole', c=[(x, y)], d=g.dest[m][('h', i)]))
    for e in g.extra.get(m, []):
        out.append(dict(k='script', c=[] if e['x'] is None else [(e['x'], e['y'])], d=e['d'], n=e['n']))
    out += edge_markers(g, m)
    for o in out:
        seen, u = set(), []
        for d in o['d']:
            if d[0] not in seen: seen.add(d[0]); u.append(list(d))
        o['d'] = u; o['c'] = [list(c) for c in o['c']]
    return out


def parents(g, mk):
    """Nearest outdoor map for each interior, with the tile you enter by."""
    par, todo = {}, deque()
    for m in g.maps:
        if m < FIRST_INDOOR: todo.append((m, None))
    link = {g.ids['TRADE_CENTER'], g.ids['COLOSSEUM']}
    late = []
    while todo or late:
        m, p = todo.popleft() if todo else late.pop(0)
        if p is not None and par[m] != p: continue
        for k in mk[m]:
            for t, _x, _y in k['d']:
                if t < FIRST_INDOOR or t in par or not k['c'] or m in link: continue
                par[t] = p or [m, *k['c'][0]]
                (late if t in link else todo).append((t, par[t]))
    return par


# ---- encounters, exactly as render_encounter_grid assembles them -----------------
pnames = A.load_pokemon_names()
name_to_idx = {v.upper(): k for k, v in pnames.items() if v}


# version -> (grass and water, Super Rod, ending of the names for the second version of a file). jp.py adds the Japanese games
WILD = {'red': (W.WILD_BY_MAP_ID, W.SUPER_ROD_BY_MAP_ID, ''), 'blue': (W.WILD_BY_MAP_ID, W.SUPER_ROD_BY_MAP_ID, '_b'), 'yellow': (W.WILD_BY_MAP_ID_Y, W.SUPER_ROD_BY_MAP_ID_Y, '')}


def wild(ver, m, crates):
    y = ver.startswith('yellow'); land, rod, s = WILD[ver]
    only_y = m in A.YELLOW_ONLY_MAPS and not y
    w = {} if only_y else land.get(m, {})
    sr = [] if only_y else rod.get(m, [])
    f = lambda ps, **k: [[e['name'], e['pct'], e['level_str'], crates[name_to_idx[e['name']]]] for e in W.summarize_pairs(ps, **k)]
    wr = w.get('water_rate' + s, 0)
    return dict(g=[w.get('grass_rate' + s, 0), f(w.get('grass' + s, []))], s=[wr, f(w.get('water' + s, [])) if wr > 0 else []],
                r=f(sr, yellow_sr=y))


def dry(g, m, o):
    """tables of the ROM nobody can use are left out (delta, 2.8.1): fishing without a tile to cast a rod from"""
    if (o['water'] or any(e['r'] for e in o['e'].values())) and not g.walk.fishing(m, g.tiles_reached):
        report['out_of_reach'].append(dict(maps=o['n'], games=[*o['e']], what='fishing', super_rod={v: e['r'] for v, e in o['e'].items()}, other_rods=o['water']))
        o['water'] = False
        for e in o['e'].values(): e['r'] = []


def trainers(g, m, keys=None):
    out = []
    for t, sight in zip(A.get_trainers_for_map(g.rom, m, cfg=g.cfg), g.trainer_headers(m)):
        y, x, mv, dr, view, cls, num = t
        r = dict(x=x, y=y, mv=mv, dr=dr, s=sight)
        if cls > 0:
            r['c'] = A.get_trainer_class_name(cls, g.ver)
            r['p'] = [[p['species'], p['level'], p['moves']] for p in fix_party(g, m, cls, num, A.get_trainer_party(cls, num, g.ver))]
            assert r['p'], (g.ver, m, t)
        else:                                    # static wild Pokemon stored in the trainer slot
            r['w'] = [pnames[cls + 200], num]; r['s'] = None
        out.append(r)
    if keys:
        for r, k in zip(out, keys.trainers(m), strict=True): r['k'] = k
        ok, no = fly_tiles(g, m)
        for n, p, d, others in ok:
            out[n - 1]['fl'] = [*p, d] + ([others] if others else [])
            report['fly'][g.ver].append([g.name(m), n, out[n - 1]['c'], *p, d, others])
        report['fly_no'][g.ver] += [[g.name(m), n, out[n - 1].get('c', '?'), s, why] for n, s, why in no]
    return out


def dexno(name):
    """national number, from the species list of the Crystal decomp"""
    if not DEX:
        c = re.findall(r'^\s*const ([A-Z_0-9]+)', (ROOT / 'gsc/pokecrystal/constants/pokemon_constants.asm').read_text(), re.M)
        DEX.update({n.replace('_', ''): i for i, n in enumerate(c[:151], 1)}); assert DEX['BULBASAUR'] == 1 and DEX['MEW'] == 151
    return DEX[re.sub('[^A-Z]', '', name.upper().replace('\u2642', 'M').replace('\u2640', 'F'))]


DEX = {}
NAMES = {re.sub('[^A-Z_]', '', n.upper().replace('\u2642', '_M').replace('\u2640', '_F').replace('. ', '_').replace(' ', '_')): n for n in pnames.values() if n}


def items(l): return [[x, y, n.replace('Double Edge', 'Double-Edge')] for y, x, n in l]


def export(key, g, versions, pals=None, write=True, keys=Keys):
    """pals: {'sgb': ..., 'gbc': ...} of a Japanese game, and which key each map has in 'gbc' ('map')"""
    pos, size = layout(g)
    mk = {m: markers(g, m) for m in g.maps if m in g.reached}
    par = parents(g, mk)
    crates = {v: A.load_catch_rates(roms[v]) for v in versions}
    out = dict(key=key, size=size, region={m: p for m, p in sorted(pos.items())}, maps={}, tilesets={},
               rods=dict(old=[[e['name'], e['pct'], e['level_str'], crates[versions[-1]][name_to_idx[e['name']]]] for e in W.summarize_pairs(W.OLD_ROD)],
                         good=[[e['name'], e['pct'], e['level_str'], crates[versions[-1]][name_to_idx[e['name']]]] for e in W.summarize_pairs(W.GOOD_ROD)]))
    used, K = {}, keys(g); X = More(g, K, NAMES, versions); cls = {n: i for i, n in enumerate(tables(g.src, g.rom)[0])}
    party = lambda m, c, n: fix_party(g, m, c, n, A.get_trainer_party(c, n, g.ver))
    for m in mk:
        M, h = g.maps[m], g.maps[m]['hdr']
        flat = [b for r in M['blocks'] for b in r]
        used.setdefault(M['tsid'], set()).update(flat)
        last = par[m][0] if m in par else None
        if last is not None and g.last[m] and last not in g.last[m]:
            last = sorted(g.last[m])[0]
        sgb = overworld_pal(g, m, last)
        out['maps'][m] = dict(n=g.name(m), w=h['width_blocks'], h=h['height_blocks'], t=M['tsid'], b=b64(flat), sgb=sgb,
                              gbc=pals['map'] if pals else overworld_pal(g, m, last) if key == 'y' else 'BLUE', up=par.get(m), m=mk[m],
                              e={v: wild(v, m, crates[v]) for v in versions}, water=g.has_water(m),       # both without fishing where nobody can cast a rod: dry()
                              vi=items(A.get_visible_items_for_map(g.rom, m, cfg=g.cfg)), hi=X.can_find(m, items(g.hidden_items(m)) + X.coins(m)),
                              tr=X.rivals(m, X.statics(m, trainers(g, m, K)), party, cls))
        o = out['maps'][m]; dry(g, m, o); o['vk'] = [K.visible(m, *i[:2]) for i in o['vi']]; o['hk'] = [K.buried(m, *i[:2]) for i in o['hi']]; X.finish(m, o)
    for t, bl in sorted(used.items()):
        ts = R.get_tileset_header(g.rom, t, cfg=g.cfg)
        blk = g.rom[ts['block_defs_addr']:][:(max(bl) + 1) * 16]
        out['tilesets'][t] = dict(b=b64(blk), g=b64(g.rom[ts['gfx_addr']:][:(max(blk) + 1) * 16]))
    pal = dict(gray=dict(ALL=['ffffff', 'aaaaaa', '555555', '000000']), green=dict(ALL=['9bbc0f', '8bac0f', '306230', '0f380f']),
               sgb=pals['sgb'] if pals else yellow_pals('SuperPalettes') if key == 'y' else {k: [hexc(c) for c in v] for k, v in A.SGB_PALETTES.items()},
               gbc=pals['gbc'] if pals else yellow_pals('CGBBasePalettes') if key == 'y' else dict(RED=[c5(c) for c in RED_BG], BLUE=[c5(c) for c in BLUE_BG]))
    for s, f in (('sgb', 'sgb'), ('gbc', 'gbc')):
        need = {M[f] for M in out['maps'].values()} | {'RED'}; need |= {k for k in pal[s] if '@' in k and k.split('@')[0] in need}   # Red uses its own palette on every map (palKey in view.js)
        pal[s] = {k: v for k, v in pal[s].items() if k in need}
    out['palettes'] = pal
    ks = [k for o in out['maps'].values() for k in o['vk'] + o['hk'] + o.get('xk', []) + [t['k'] for t in o['tr'] + o.get('pm', []) + o.get('td', [])]]; assert len(ks) == len(set(ks)), 'two things share a flag'
    seen = {e[0] for o in [*out['maps'].values()] for v in o['e'].values() for l in (v['g'][1], v['s'][1], v['r']) for e in l} | {e[0] for r in out['rods'].values() for e in r} | {p['n'] for o in out['maps'].values() for p in o.get('pm', [])} | {n for o in out['maps'].values() for t in o.get('td', []) for n in (t['get'], t.get('evo')) if n} | {l[0] for o in out['maps'].values() for s in o.get('sh', []) for l in s['l'] if len(l) == 3}
    out['dex'] = {n: dexno(n) for n in sorted(seen)}; out['st'] = X.stats; report['more'][key] = X.log
    got = {(m, k) for m, o in out['maps'].items() for k in o['vk'] + o['hk'] + o.get('xk', []) + [t['k'] for t in o['tr'] + o.get('pm', [])]}; assert all((m, k) in got for m, o in out['maps'].items() for k in [*o.get('mi', {}), *o.get('cd', {})]); assert not [g.const[m] for m, d in X.data.items() if m not in mk and any(d.values())]
    add_rules(out, 1, g.src, K.ev); out['nm'] = mentioned(out, 1)
    if not write: return out
    p = SITE / 'data' / f'{key}.json'; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    report['maps'][key] = len(mk); report['bytes'][key] = p.stat().st_size
    report['unreached'][key] = {m: g.const[m] for m in sorted(g.const) if m not in g.reached}
    return out


def red_equals_blue(r, b):
    """RB mode draws Blue; prove Red has the same maps, warps, items and trainers."""
    assert r.maps.keys() == b.maps.keys()
    for m in b.maps:
        for k in ('w', 'h', 'tsid', 'tiles', 'warps', 'conns'):
            assert r.maps[m][k] == b.maps[m][k], (m, k)
        for fn in (A.get_visible_items_for_map, A.get_hidden_items_for_map, A.get_trainers_for_map):
            assert fn(r.rom, m, cfg=r.cfg) == fn(b.rom, m, cfg=b.cfg), (m, fn)
        assert r.trainer_headers(m) == b.trainer_headers(m)
        assert trainers(r, m) == trainers(b, m)


def fonts():
    from fontTools import subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    (HERE / 'site/shared/fonts').mkdir(parents=True, exist_ok=True)
    for src, axes, dst in (('Inter.ttf', dict(opsz=14, wght=(400, 700)), 'inter'), ('SpaceGrotesk.ttf', dict(wght=(500, 700)), 'grotesk')):
        f = TTFont(ROOT / 'old-renderer/fonts' / src)          # subset first: instancing the full font takes minutes
        s = subset.Subsetter(subset.Options(layout_features=['kern', 'tnum', 'ccmp']))
        s.populate(unicodes=[*range(0x20, 0x7F), 0xA5, 0xE9, 0xD7, 0x2013, 0x2019, 0x2192]); s.subset(f)
        f = instancer.instantiateVariableFont(f, axes)
        f.flavor = 'woff2'; f.save(HERE / 'site/shared/fonts' / f'{dst}.woff2')


if __name__ == '__main__':
    report = dict(version=VERSION, out_of_reach=[], maps={}, bytes={}, unreached={}, more={}, dormant_warps=[], edges_without_crossing=[], fly=dict(blue=[], yellow=[]), fly_no=dict(blue=[], yellow=[]))
    roms = {v: (ROOT / f'pokemon_{v}.gb').read_bytes() for v in ('red', 'blue', 'yellow')}
    Game_r, Game_b, Game_y = Game('red'), Game('blue'), Game('yellow')
    check_boot_rom_lookup(roms['red']); check_boot_rom_lookup(roms['blue'])
    red_equals_blue(Game_r, Game_b)
    export('rb', Game_b, ['red', 'blue']); export('y', Game_y, ['yellow'])
    from gsc_export import export as export2
    report['gen2'] = {}
    for k, v in (('gs', ['gold', 'silver']), ('c', ['crystal'])): export2(k, v, HERE / f'site/gen2/data/{k}.json', report['gen2'])
    import interiors; interiors.write()                      # where they stand around the outdoor maps; two on one spot stop the build
    import anim; anim.write()                                # which tiles move, and when
    import mechanics; mechanics.write()                      # locks, events, obstacles, services, prerequisites
    from pack import pack
    pack(*(HERE / 'site').glob('gen*/data/*.json'))
    if '--no-fonts' not in sys.argv: fonts()
    (HERE / 'build_report.json').write_text(json.dumps(report, indent=1))
    print(json.dumps({k: v for k, v in report.items() if k not in ('unreached', 'gen2', 'more')}, indent=1))
