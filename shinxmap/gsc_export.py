"""Write site/gen2/data/gs.json and c.json. Same JSON shape as Gen 1 plus: per-tile palettes, times of day, more encounter kinds."""
import base64, json, re
from collections import defaultdict, deque
from gsc_build import Build, LINK, walk
from gsc_place import place
from gsc_rom import TOWN, CAVE, DUNGEON, GATE, US
from gsc_track import flagkey, fightkey, giftkey
from gsc_week import RADIO, weekdays
from gsc_reach import OPP, Walk
from gsc_more import More
from gsc_track import event_ids
from rules import add as add_rules
from tips import mentioned

b64 = lambda b: base64.b64encode(bytes(b)).decode()
FACE = {6: 'S', 7: 'N', 8: 'W', 9: 'E', 4: 'NS', 5: 'WE'}
WORDS = dict(Pokecenter='Pok\u00e9mon Center', Poke='Pok\u00e9', Mount='Mt', Lav='Lavender', Dept='Dept.')
FIX = {'POKECOM_CENTER_ADMIN_OFFICE_MOBILE': 'Communication Center Admin Office', 'POKEMON_FAN_CLUB': 'Pok\u00e9mon Fan Club', 'ROUTE_10_NORTH': 'Route 10 North', 'ROUTE_10_SOUTH': 'Route 10 South', 'POKECENTER_2F': 'Pok\u00e9mon Center 2F', 'SILVER_CAVE_OUTSIDE': 'Mt Silver Outside', 'NATIONAL_PARK_BUG_CONTEST': 'National Park (Bug Contest)',
       'LAV_RADIO_TOWER_1F': 'Lavender Radio Tower 1F', 'MR_POKEMONS_HOUSE': "Mr. Pok\u00e9mon's House", 'MR_FUJIS_HOUSE': "Mr. Fuji's House", 'MR_PSYCHICS_HOUSE': "Mr. Psychic's House", 'EARLS_POKEMON_ACADEMY': "Earl's Pok\u00e9mon Academy"}
POSS = {'PLAYERS', 'ELMS', 'REDS', 'BLUES', 'OAKS', 'KURTS', 'BILLS', 'MANIAS', 'WILLS', 'KOGAS', 'BRUNOS', 'KARENS', 'LANCES', 'COPYCATS', 'TIMS', 'KYLES', 'EMYS', 'SEERS', 'DIGLETTS', 'DRAGONS', 'DELETERS', 'NEIGHBORS', 'WARDENS', 'GENTS', 'FAMILYS', 'SISTERS', 'TRIOS'}


def mapname(c):
    if c in FIX: return FIX[c]
    out = []
    for w in c.split('_'):
        if w in POSS: w = w[:-1].capitalize() + "'s"
        elif re.fullmatch(r'B?\d+F|N[EW]|S[EW]|SSW|NNW|NNE|SSE', w): pass
        else: w = w.capitalize()
        out.append(WORDS.get(w, w))
    return re.sub(r'\b(Of|And)\b', lambda h: h[0].lower(), ' '.join(out)).replace('Ho Oh', 'Ho-Oh')


def gate_way(g, m, t, ex, outdoors):
    """maps from m to t through doors only, without setting foot on another outdoor map: [m, gate, ..., t] or None"""
    before, todo = {m: None}, deque([m])
    while todo and t not in before:
        a = todo.popleft()
        for r in ex[a]:
            if r['c']: [(before.__setitem__(d[0], a), todo.append(d[0])) for d in r['d'] if d[0] not in before and d[0] not in LINK and (d[0] == t or d[0] not in outdoors)]
    if t not in before: return None
    way = [t]
    while way[0] != m: way.insert(0, before[way[0]])
    return way


def edges(g, m, ex, walk, tiles, outdoors):
    M, out = g.maps[m], []
    for d, t, o in M['conns']:
        T, o2, ns = g.maps[t], o * 2, d in 'NS'
        lo, hi = max(0, o2), min(M['w' if ns else 'h'] * 2, o2 + T['w' if ns else 'h'] * 2)
        cell = {'N': lambda i: ((i, 0), (i - o2, T['h'] * 2 - 1)), 'S': lambda i: ((i, M['h'] * 2 - 1), (i - o2, 0)),
                'W': lambda i: ((0, i), (T['w'] * 2 - 1, i - o2)), 'E': lambda i: ((M['w'] * 2 - 1, i), (0, i - o2))}[d]
        best = []; path = walk.path(m, t, ex, tiles)
        for ok in (path, dict.fromkeys(tiles, 0)):          # only tiles a player can get to, on both sides; first from these two maps
            for allow in ((0,), (0, 1)):                    # land first, then water
                run = []; runs = []
                for i in range(lo, hi + 1):
                    a, b = cell(i)
                    if i < hi and (m, a) in ok and (t, b) in ok and g.perm(g.coll(m, *a)) in allow and g.perm(g.coll(t, *b)) in allow and (walk.crosses(m, a, d, t, b) or walk.crosses(t, b, OPP[d], m, a)): run.append(i)
                    elif run: runs.append(run); run = []
                if runs: best = min(runs, key=lambda r: (min(ok[m, cell(i)[0]] + ok[t, cell(i)[1]] for i in r), -len(r))); break    # shortest walk, then widest
            if best: break
        note = {}
        if not best:                                         # fenced off: the way across is a gate house (or Ilex Forest). The mark goes where the road meets the border
            way = gate_way(g, m, t, ex, outdoors); assert way, (m, t)
            door = lambda a, z: next(r['c'] for r in ex[a] if r['c'] and z in [q[0] for q in r['d']]); p, q = door(m, way[1]), door(t, way[-2])
            best = [min(range(lo, hi), key=lambda i: abs(cell(i)[0][0] - p[0]) + abs(cell(i)[0][1] - p[1]) + abs(cell(i)[1][0] - q[0]) + abs(cell(i)[1][1] - q[1]))]
            mid = [z for z in way[1:-1] if g.maps[z]['env'] != GATE] or way[1:-1]
            note = dict(n='Through ' + ' and '.join(map(mapname, mid)))
        a, b = cell(best[len(best) // 2])
        out.append(dict(k='edge', dir=d, c=[list(a)], d=[[t, *b]], **note))
    return out


def markers(g, m, ex, walk, tiles, outdoors):
    out = []
    for r in ex[m]:
        c = [] if r['c'] is None else [r['c']]
        for o in out:
            if c and o['c'] and o['k'] == r['k'] and o.get('n') == r['n'] and [d[0] for d in o['d']] == [d[0] for d in r['d']] and any(abs(a - c[0][0]) + abs(b - c[0][1]) == 1 for a, b in o['c']):
                o['c'] += c; break
        else:
            q = dict(k=r['k'], c=list(c), d=[list(d) for d in r['d']])
            if r['n']: q['n'] = r['n']
            out.append(q)
    for q in out:
        seen = set(); q['d'] = [d for d in q['d'] if not (d[0] in seen or seen.add(d[0]))]; q['c'] = [list(c) for c in q['c']]
    return out + edges(g, m, ex, walk, tiles, outdoors)


def wing(t, at, vers=('gold', 'silver')):
    """which game hands this wing over: checkver is true in Silver"""
    h = re.search(r'^checkver\niftrue \.(\w+)$', t, re.M); assert h and h.start() < at, t; there = t.index(f'\n.{h[1]}:') if f'\n.{h[1]}:' in t else None
    n = len(re.findall(r'^verbosegiveitem \w+_WING', t[h.start():at], re.M)); assert n < 2 and len(re.findall(r'^verbosegiveitem \w+_WING', t, re.M)) == 2 and (there is None or (n == 1) == (there < at))
    return vers[n]


def people(g, m):
    """Trainers (with rematch teams), item balls, trees, gifts and standing Pokemon."""
    M, tr, vi, extra, vk, xk = g.maps[m], [], [], [], [], []
    def team(c, i):
        n, p = g.party(c, i); return dict(p=p) if n == '?' else dict(n=n, p=p)
    phone = {(q[0], g.party(*q)[0]) for q in PHONE(g)}      # by name: the first battle need not be the team in the phone list (Parry)
    spots = [(o['x'], o['y'], o) for o in M['objs']] + [(x, y, dict(type=9, script=a)) for x, y, _s, a in M['coords']]
    done, gifts = set(), set()
    # signs and counters, then scenes that name the person on the map they move: only for what no person's own script already covers
    spots += [(x, y, dict(type=9, script=a, late=1)) for x, y, k, a in M['bgs'] if k != 7]
    raw = (g.src / f"maps/{M['label']}.asm").read_text(); who = re.findall(r'^\tconst (\w+)', raw.split('_MapScripts:')[0], re.M); B = g.asm[m]
    for b in B:
        if f'{b}: ; unreferenced' in raw or not re.search(r'^(loadtrainer|loadwildmon|givepoke|giveegg|(verbose)?giveitem|verbosegiveitemvar|givecoins)\b', '\n'.join(B[b]), re.M): continue
        k = next((who.index(z) for l in B[b] for z in re.findall(r'\w+', l) if z in who), None)
        if k is not None: q = M['objs'][k]; spots.append((q['x'], q['y'], dict(type=9, script=None, text='\n'.join(B[b]), move=q['move'], late=1)))
    shown = set()                                            # battles already on the map
    for x, y, o in spots:
        if o['type'] == 2 and 'ObjectEvent' in g.at.get(o['script'], []): continue
        if o['type'] == 1:
            vk.append(flagkey(g, o['flag']) or f"x:{m}:ball:{x},{y}"); vi.append([x, y, g.item(g.rom[o['script']]) + (f" x{g.rom[o['script'] + 1]}" if g.rom[o['script'] + 1] > 1 else '')]); continue
        dirs = FACE.get(o.get('move'), 'SNWE')
        t = o.get('text') or g.script(m, o['script'])
        if o['type'] == 2:
            c, i = g.rom[o['script'] + 2], g.rom[o['script'] + 3]
            r = dict(x=x, y=y, f=dirs, s=o['sight'], c=g.classes[c], **team(c, i), k=flagkey(g, g.w(o['script'])))
        elif o['type'] in (0, 9):
            r = None
        fights = []
        for a, b in re.findall(r'^loadtrainer\s+(\w+),\s*(\w+)', t, re.M):
            if (a, b) in g.trid and g.trid[a, b] not in fights and not (o.get('late') and g.trid[a, b] in shown): fights.append(g.trid[a, b])
        shown |= set(fights)
        if r is None and fights:
            if o['script'] in done and not o.get('text'): fights = []
            else: done.add(o['script']); c, i = fights.pop(0); r = dict(x=x, y=y, f=dirs, s=None, c=g.classes[c], **team(c, i), k=fightkey(g, m, t, (c, i), o))
        elif r: fights = [f for f in fights if f != (c, i)]
        if r:
            if fights: r['re'] = [dict(t='Phone rematch' if o['type'] == 2 and (c, r.get('n')) in phone else 'Depends on your starter' if g.classes[a] == 'Rival' else 'The second grunt' if o['type'] == 9 and m == 'TEAM_ROCKET_BASE_B1F' else 'Other team', c=g.classes[a], **team(a, b)) for a, b in fights]
            tr.append(r)
        for f in re.findall(r'^fruittree\s+FRUITTREE_(\w+)', t, re.M):
            c = re.findall(r'const FRUITTREE_(\w+)', (g.src / 'constants/script_constants.asm').read_text())
            xk.append(f't{c.index(f)}'); extra.append(['tree', x, y, g.item(g.rom[g.sym['FruitTreeItems'] + c.index(f)])])
        for h in re.finditer(r'^(givepoke|giveegg|loadwildmon|giveitem|verbosegiveitem|verbosegiveitemvar|givecoins|trade)\s+(.+)', t, re.M):
            k, a = h.groups()
            q = [z.strip() for z in a.split(',')]
            if k in ('givepoke', 'giveegg', 'loadwildmon'):
                lv = 5 if q[1] == 'EGG_LEVEL' else int(q[1]); e = [{'loadwildmon': 'static', 'givepoke': 'gift', 'giveegg': 'egg'}[k], x, y, g.mon(q[0]), lv]
            elif k == 'trade':
                n = [z for z in re.findall(r'const (NPC_TRADE_\w+)', (g.src / 'constants/npc_trade_constants.asm').read_text())].index(q[0]); p = g.trade(n)
                e = ['trade', x, y, g.species[g.rom[p + 2]], g.species[g.rom[p + 1]]]
            elif k == 'givecoins': e = ['item', x, y, f'{q[0]} Coins']
            elif q[0] in g.itemid and g.itemid[q[0]]: e = ['item', x, y, g.item(q[0])] + ([wing(t, h.start(), PAIR(g))] if q[0].endswith('_WING') and 'checkver' in t else [])
            else: continue
            if k == 'loadwildmon' and 'checkver' in t: e.append(tuple(v.capitalize() for v in PAIR(g))[len(re.findall('^loadwildmon', t[:t.index(k + ' ' + a)], re.M))])
            gk = (e[0], *e[3:])                              # several standing Electrode are several; one gift told by two people or squares is one
            if (gk if o['type'] == 9 or e[0] == 'item' else (x, y, *gk)) not in gifts: gifts |= {gk, (x, y, *gk)}; extra.append(e); xk.append(f'n{n}' if k == 'trade' else giftkey(g, m, t, h.start(), q[0], o, e[0]))
    hk = [flagkey(g, g.w(a)) for x, y, k, a in M['bgs'] if k == 7]
    hi = [[x, y, g.item(g.rom[a + 2])] for x, y, k, a in M['bgs'] if k == 7]
    return tr, vi, hi, extra, vk, hk, xk


PAIR = lambda g: tuple(v + g.ver[len(US(g.ver)):] for v in ('gold', 'silver'))      # the two games of one ROM file


def PHONE(g):
    if not hasattr(g, '_ph'):
        t = (g.src / 'data/phone/phone_contacts.asm').read_text()
        g._ph = [g.trid[a, b] for a, b in re.findall(r"^\s*phone\s+(\w+),\s*(\w+),", t, re.M) if a != "TRAINER_NONE"]
    return g._ph


def headbutt(g, m):
    """tree tiles you can stand next to (collision $15 and $1d)"""
    M = g.maps[m]
    return [[x, y] for y in range(M['h'] * 2) for x in range(M['w'] * 2) if g.coll(m, x, y) in (0x15, 0x1D) and any(g.perm(g.coll(m, x + a, y + b)) in (0, 1) for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)))]


def roam(g):
    p, out = g.sym['RoamMaps'], {}
    while g.rom[p] != 0xFF:
        n = g.rom[p + 2]; out[g.const[g.rom[p], g.rom[p + 1]]] = [g.const[g.rom[p + 3 + i * 2], g.rom[p + 4 + i * 2]] for i in range(n)]; p += 4 + n * 2
    return out


def encounters(g, W, rm, m):
    e = {k: v for k, v in W.get(m, {}).items()}; M = g.maps[m]
    wet = any(g.perm(g.coll(m, x, y)) == 1 for y in range(M['h'] * 2) for x in range(M['w'] * 2))
    if M['fish'] and wet:
        e['r'] = g.fish(M['fish'])
        if M['fish'] in (11, 12): e['sr'] = g.fish({11: 6, 12: 7}[M['fish']])
    if m == 'NATIONAL_PARK_BUG_CONTEST':
        p, rows = g.sym['ContestMons'], []
        while g.rom[p] != 0xFF: rows.append([g.species[g.rom[p + 1]], g.rom[p], f'{g.rom[p + 2]}-{g.rom[p + 3]}', g.rom[g.sym['BaseData'] + (g.rom[p + 1] - 1) * 32 + 9]]); p += 4
        e['bug'] = rows
    if m in rm: e['roam'] = ['Raikou', 'Entei'] + ([] if g.crystal else ['Suicune'])
    return e


def unreachable(m, e, walk, tiles, out):
    """tables of the ROM nobody can use are left out (delta, 2.8.1): fishing without a tile to cast a rod from, Rock Smash without a rock, Headbutt without a tree"""
    for ks, there in ((('r', 'sr'), walk.fishing), (('rock',), walk.rocks), (('tree',), walk.trees)):
        if any(k in e for k in ks) and not there(m, tiles): out.append(dict(maps=mapname(m), games=[walk.g.ver], what={'rock': 'Rock Smash', 'tree': 'Headbutt'}.get(ks[0], 'fishing'), table={k: e.pop(k) for k in ks if k in e}))
    return e


def export(key, vers, path, report):
    gs = [Build(v) for v in vers]; g = gs[0]; ex = g.exits(); pos, size, inset, bad, over = place(g); assert not over
    seen = walk(g, ex, pos); rm = roam(g); assert len(rm) == 16
    if len(gs) > 1:                                          # one drawing, two columns: prove everything drawn is identical
        h = gs[1]; assert roam(h) == rm and h.exits() == ex
        for m in g.maps:
            for k in ('blocks', 'tileset', 'env', 'pal', 'conns', 'warps', 'group'): assert g.maps[m][k] == h.maps[m][k], (m, k)
            assert people(g, m) == people(h, m), ('people', m)
            assert g.tiles(m)[:2] == h.tiles(m)[:2] and g.gbc(m) == h.gbc(m) and g.sgb(m) == h.sgb(m), m
    week, wlog = weekdays(g, lambda m: people(g, m)); assert all(m in seen for m in week)
    if len(gs) > 1: assert weekdays(gs[1], lambda m: people(gs[1], m))[0] == week
    ppl = {m: people(g, m) for m in g.maps}; X = More(g, ppl.get)
    if len(gs) > 1: y = More(gs[1], lambda m: people(gs[1], m)); assert (y.data, y.drop, y.stats) == (X.data, X.drop, X.stats)      # shops, trades and gifts are the same; prizes that differ say so themselves
    wild = {x.ver: x.wild() for x in gs}; outdoors = {m for m in pos}
    ids = {m: i for i, m in enumerate(g.order(sorted(seen, key=lambda m: (m not in pos, g.maps[m]['env'] != TOWN, m))))}
    # each: maps and exits of the two versions are proved equal above, their tables are not
    par, todo = {}, deque((m, None) for m in pos); W2 = Walk(g); tiles = W2.flood(ex); each = {x.ver: Walk(x) if x is not g else W2 for x in gs}; gone = []; mk = {m: markers(g, m, ex, W2, tiles, outdoors) for m in seen}
    while todo:
        m, p = todo.popleft()
        for k in mk[m]:
            for t, *_ in k['d']:
                if t in pos or t in par or not k['c'] or m in LINK or k['k'] == 'script' and m in LINK: continue
                par[t] = p or [m, *k['c'][0]]; todo.append((t, par[t]))
    out = dict(key=key, size=size, region={}, maps={}, tilesets={}, palettes=dict(gray={'ALL': ['ffffff', 'aaaaaa', '555555', '000000']}, green={'ALL': ['9bbc0f', '8bac0f', '306230', '0f380f']}, sgb={}, gbc={}),
               vers=vers, roam={ids[m]: [ids[t] for t in v] for m, v in rm.items()}, dex={n: i for i, n in g.species.items() if 1 <= i <= 251} if isinstance(g.species, dict) else {n: i for i, n in enumerate(g.species) if 1 <= i <= 251}, inset={ids[m]: ids[h] for m, h in inset.items()}, crystal=g.crystal)
    for s in ('gray', 'green'): out['palettes'][s]['NITE'] = [out['palettes'][s]['ALL'][i] for i in (1, 2, 2, 3)]
    pals = {}; used = defaultdict(set)
    def pal(kind, v):
        k = pals.setdefault((kind, tuple(v)), f'{kind[0]}{len(pals)}'); out['palettes'][kind][k] = v; return k
    for m, i in ids.items():
        M = g.maps[m]; tk, gfx, pm = g.tiles(m); used[tk, gfx, pm, M['tileset']].update(M['blocks'])
        tr, vi, hi, xt, vk, hk, xk = ppl[m]; q = [dict(k, d=[[ids[d[0]], *d[1:]] for d in k['d']]) for k in mk[m]]
        o = dict(n=mapname(m), c=m, w=M['w'], h=M['h'], t=tk, b=b64(M['blocks']), sgb=pal('sgb', g.sgb(m)), gbc=pal('gbc', g.gbc(m)), nite=g.time(m) == 2, m=q, vi=vi, hi=hi, xt=xt, vk=vk, hk=hk, xk=xk, tr=tr,
                 e={x.ver: unreachable(m, encounters(x, wild[x.ver], rm, m), each[x.ver], tiles, gone) for x in gs}, cave=M['env'] in (CAVE, DUNGEON))
        if M['pal'] == 4: o['dark'] = True
        if any('tree' in o['e'][v] for v in vers) and (hb := headbutt(g, m)):
            for x in gs[1:]: assert headbutt(x, m) == hb
            o['hb'] = hb
        if m in week: o['wk'] = [{**w, 'to': [ids[w['to'][0]], *w['to'][1:]]} if 'to' in w else w for w in week[m]]; o['wkr'] = m in RADIO
        if m in par: o['up'] = [ids[par[m][0]], *par[m][1:]]
        if m in pos: out['region'][i] = pos[m]
        if M['env'] == TOWN: o['town'] = True
        out['maps'][i] = X.finish(m, o)
    out['st'] = X.stats
    assert len({o['n'] for o in out['maps'].values()}) == len(ids), sorted(o['n'] for o in out['maps'].values())
    for (tk, gfx, pm, ts), bl in used.items():
        n = max(bl) + 1; meta = g.far(g.sym['Tilesets'] + ts * 15 + 3); blk = g.rom[meta:meta + n * 16]
        fix = lambda t: t if t < 0x80 else t - 0x20         # tiles $80 up sit in VRAM bank 1, stored after the first $60
        top = max(map(fix, blk)) + 1
        out['tilesets'][tk] = dict(b=b64(map(fix, blk)), g=b64(gfx[:top * 16].ljust(top * 16, b'\0')), p=b64(g.rom[pm + (t >> 1)] >> (4 * (t & 1)) & 7 for t in blk))
    add_rules(out, 2, g.src, event_ids(g)); out['nm'] = mentioned(out, 2)
    if path is None: return out                              # jp2.py stores only what differs
    path.parent.mkdir(parents=True, exist_ok=True); path.write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    report[key] = dict(maps=len(ids), out_of_reach=gone, bytes=path.stat().st_size, unreached=[m for m in g.maps if m not in seen], dormant=[list(map(str, d)) for d in g.dormant], insets=inset, joins_off=bad, size=size, tiles_reached=len(tiles), maps_without_a_reached_tile=sorted(seen - {m for m, _ in tiles}), weekday=wlog, headbutt_trees=sum(len(o.get('hb', [])) for o in out['maps'].values()),
                       more=X.log,
                       no_flag=sorted({k for o in out['maps'].values() for k in o['vk'] + o['hk'] + o['xk'] + [t['k'] for t in o['tr'] + o.get('pm', []) + o.get('td', [])] if k[0] == 'x'}))
    return out


if __name__ == '__main__':
    from gsc_rom import HERE
    rep = {}
    for k, v in (('gs', ['gold', 'silver']), ('c', ['crystal'])):
        o = export(k, v, HERE / f'site/gen2/data/{k}.json', rep); T = [t for m in o['maps'].values() for t in m['tr']]
        print(k, rep[k]['maps'], rep[k]['bytes'], 'trainers', len(T), 'with rematch', sum('re' in t for t in T), 'balls', sum(len(m['vi']) for m in o['maps'].values()), 'hidden', sum(len(m['hi']) for m in o['maps'].values()), 'extra', sum(len(m['xt']) for m in o['maps'].values()), 'pals', {a: len(b) for a, b in o['palettes'].items()}, 'tilesets', len(o['tilesets']))
        print(sorted(m['n'] for m in o['maps'].values())[:400:9]); print([m['xt'] for m in o['maps'].values() if m['xt']][:12]); print(T[0], [t for t in T if 're' in t][0])
