"""The two states of FireRed's maps against the ROM, by a program that shares nothing with frlg_states.py. It reads the scripts of every map as bytes and runs the ones the game runs when a map is loaded
(ON_TRANSITION, then ON_LOAD), once with the flags of a new game and then with every answer their questions can get. So it knows every picture a map can have when it is loaded, not only the listed ones.

    python3 tests/gen3_states.py ROM POKEFIRERED OUT.json      # compares site/gen3/frlg/data/frlg.json with the ROM; OUT.json: a hash of the pixels of each state, for tests/gen3_states.js

From POKEFIRERED come only names: the maps, the commands with the length of their arguments, the layouts in the order of their table, the specials, and where the C code sets blocks. Exit 1 when anything differs."""
import base64, hashlib, json, re, struct, sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np

rom, src, out = sys.argv[1:4]; R = Path(rom).read_bytes(); src = Path(src); D = json.loads((Path(__file__).resolve().parent.parent / 'site/gen3/frlg/data/frlg.json').read_text())
u16 = lambda o: struct.unpack_from('<H', R, o)[0]; u32 = lambda o: struct.unpack_from('<I', R, o)[0]; at = lambda o: u32(o) & 0x1ffffff; inside = lambda v: 0x08000000 <= v < 0x08000000 + len(R)
bad = []
def ok(c, text, x=''): print(('PASS ' if c else 'FAIL ') + text + (f'  [{x}]' if x != '' else '')); bad.append(text) if not c else None

# ---------- names and tables
G = json.loads((src / 'data/maps/map_groups.json').read_text()); ids = {q['name']: q['id'][4:] for q in (json.loads(p.read_text()) for p in (src / 'data/maps').glob('*/map.json'))}
head = {ids[name]: at(at(0x3526a8 + 4 * g) + 4 * n) for g, group in enumerate(G['group_order']) for n, name in enumerate(G[group])}
names = [q.get('id') for q in json.loads((src / 'data/layouts/layouts.json').read_text())['layouts']]; first = u16(head['PALLET_TOWN'] + 18); mark = struct.pack('<I', u32(head['PALLET_TOWN']))
LAYOUTS = next(o for o in (m.start() - 4 * (first - 1) for m in re.finditer(re.escape(mark), R)) if all(u32(o + 4 * (u16(h + 18) - 1)) == u32(h) for h in head.values())); layout = lambda n: at(LAYOUTS + 4 * (n - 1))      # every map's number of a layout leads to its layout
M = {m['c']: m for m in D['maps'].values()}
SPECIAL = re.findall(r'^\tdef_special (\w+)', (src / 'data/specials.inc').read_text(), re.M)

# commands: opcode -> (name, lengths of the arguments), from the macros. The ones with conditions by hand
size = {}
for name, body in re.findall(r'\.macro (\w+)(.*?)\.endm', (src / 'asm/macros/event.inc').read_text(), re.S):
    l = [q.split('@')[0].strip() for q in body.split('\n')]; l = [q for q in l if re.match(r'\.(byte|2byte|4byte|if)|map |formatwarp |stringvar ', q)]
    if not l or not re.match(r'\.byte 0x', l[0]) or any(q.startswith('.if') for q in l): continue
    code = int(re.match(r'\.byte (0x\w+)', l[0])[1], 16); size.setdefault(code, (name, [n for q in l[1:] for n in ([2] if q.startswith('map ') else [1] if q.startswith('stringvar') else [2, 1, 2, 2] if q.startswith('formatwarp') else [{'.byte': 1, '.2byte': 2, '.4byte': 4}[q.split()[0]]] * len(q.split(',')))]))
size.update({0x4f: ('applymovement', [2, 4]), 0x50: ('applymovementat', [2, 4, 2]), 0x51: ('waitmovement', [2]), 0x52: ('waitmovementat', [2, 2]), 0x53: ('removeobject', [2]), 0x54: ('removeobjectat', [2, 2]), 0x55: ('addobject', [2]), 0x56: ('addobjectat', [2, 2])})
BATTLE = {0: 2, 1: 3, 2: 3, 3: 1, 4: 3, 5: 2, 6: 4, 7: 3, 8: 4, 9: 2}; EVENT = {1: 2, 2: 2, 6: 3, 8: 3}      # texts and scripts behind a battle; which of them is a script
COMMANDS = 0x15f9b4; count = next(i for i in range(256) if not inside(u32(COMMANDS + 4 * i)))      # gScriptCmdTable
JUMPS = {'goto': 0, 'call': 0, 'goto_if': 1, 'call_if': 1}


def command(o):
    """(name, [arguments], where the next one starts)"""
    c = R[o]; o += 1; assert c < count, f'{o - 1:x}: no command {c:x}'
    if c == 0x5c: t = R[o]; n = BATTLE[t]; return 'trainerbattle', [t, u16(o + 1), *[u32(o + 5 + 4 * i) for i in range(n)]], o + 5 + 4 * n
    assert c in size, f'{o - 1:x}: length of command {c:x} unknown'; name, l = size[c]; a = []
    for n in l: a.append(R[o] if n == 1 else u16(o) if n == 2 else u32(o)); o += n
    return name, a, o


def mapscripts(h):
    """[(type, script)], tables of (variable, value, script) opened"""
    o, l = at(h + 8), []
    while R[o]:
        kind, p = R[o], struct.unpack_from('<I', R, o + 1)[0] & 0x1ffffff; o += 5
        if kind in (2, 4):
            while u16(p): l.append((kind, struct.unpack_from('<I', R, p + 4)[0] & 0x1ffffff, u16(p))); p += 8
        else: l.append((kind, p, None))
    return l


def entries(c):
    """every script of a map that something on it starts: people, tiles one steps on, signs"""
    e = at(head[c] + 4); l = []
    for i in range(R[e]): p = u32(at(e + 4) + 24 * i + 16); l.append(p)
    for i in range(R[e + 2]): l.append(u32(at(e + 12) + 16 * i + 12))
    for i in range(R[e + 3]):
        o = at(e + 16) + 12 * i
        if R[o + 5] < 5: l.append(u32(o + 8))                # not hidden items and secret bases
    return [p & 0x1ffffff for p in l if inside(p)]


constants = defaultdict(set)
def walk(o):
    """every command a script can come to, by jumps and calls alike: {offset: (name, arguments)}"""
    found, todo = {}, [o]
    while todo:
        o = todo.pop()
        while o not in found:
            name, a, n = command(o); found[o] = (name, a)
            if name in JUMPS: todo.append(a[JUMPS[name]] & 0x1ffffff)
            if name == 'trainerbattle' and a[0] in EVENT: todo.append(a[2 + EVENT[a[0]]] & 0x1ffffff)
            if name in ('end', 'return', 'goto', 'gotostd', 'trywondercardscript', 'returnram', 'endram', 'gotoram'): break
            o = n
    return found


# ---------- a map being loaded
RUN = next(m.start() for m in re.finditer(rb'(?:\x29[\x00-\xff]{2}){40,}', R)); start = set()      # EventScript_ResetAllMapFlags: what a new game sets, by its long row of setflag
o = RUN
while True:
    name, a, o = command(o)
    if name == 'end': break
    assert name in ('setflag', 'setvar', 'clearflag', 'call'), name
    if name == 'setflag': start.add(a[0])


class Load:
    """runs scripts. ask(kind, number, values) answers what the scripts do not know themselves"""
    def __init__(s, c, ask): s.c, s.ask, s.flags, s.vars, s.layout, s.cells, s.eq = c, ask, {}, {}, None, [], None
    def flag(s, n): return s.flags[n] if n in s.flags else s.ask('flag', n, (0, 1))
    def var(s, n):
        if n < 0x4000: return n                              # a plain number
        return s.vars[n] if n in s.vars else s.ask('var', n, sorted({0} | {v + d for v in constants[n] for d in (-1, 0, 1) if v + d >= 0}))
    def run(s, o):
        back, n = [], 0
        while True:
            n += 1; assert n < 5000; here = o; name, a, o = command(o)
            if name in ('goto_if', 'call_if', 'goto', 'call'):
                if name.endswith('_if'):
                    c = a.pop(0); x, y = s.eq; yes = [x < y, x == y, x > y, x <= y, x >= y, x != y][c]
                    if not yes: continue
                if name.startswith('call'): back.append(o)
                o = a[0] & 0x1ffffff
            elif name == 'end': return
            elif name == 'return':
                if not back: return
                o = back.pop()
            elif name == 'setvar': s.vars[a[0]] = a[1]
            elif name == 'addvar': s.vars[a[0]] = s.var(a[0]) + a[1]
            elif name in ('copyvar', 'setorcopyvar'): s.vars[a[0]] = s.var(a[1])
            elif name in ('compare_var_to_value', 'compare_var_to_var'): s.eq = (s.var(a[0]), a[1] if name.endswith('value') else s.var(a[1]))
            elif name == 'checkflag': s.eq = (s.flag(a[0]), 1)
            elif name == 'checktrainerflag': s.eq = (s.ask('trainer', a[0], (0, 1)), 1)
            elif name == 'setflag': s.flags[a[0]] = 1
            elif name == 'clearflag': s.flags[a[0]] = 0
            elif name == 'getplayerxy': s.vars.pop(a[0], None); s.vars.pop(a[1], None)      # anywhere: asked for
            elif name == 'specialvar': s.vars[a[0]] = s.ask('special', a[1], sorted({0, 1} | {v for v in constants[a[0]]}))
            elif name == 'special':
                if SPECIAL[a[0]] == 'ValidateEReaderTrainer': s.vars[0x800d] = s.ask('special', a[0], (0, 1))
            elif name == 'setmetatile': reached.add(here); s.cells.append((s.var(a[0]), s.var(a[1]), a[2], a[3]))
            elif name == 'setmaplayoutindex': s.layout = a[0]
    def load(s):
        for kind in (3, 1):                                  # ON_TRANSITION comes before the blocks are read, ON_LOAD after
            for k, p, _ in mapscripts(head[s.c]):
                if k == kind: s.run(p)
        return s.look()
    def look(s):
        L = layout(s.layout or u16(head[s.c] + 18)); w, h = u32(L), u32(L + 4); g = np.frombuffer(R, np.uint16, w * h, at(L + 12)).copy()
        for x, y, b, shut in s.cells: assert x < w and y < h, (s.c, x, y); g[y * w + x] = g[y * w + x] & 0xf000 | b & 0x3ff | (0xc00 if shut else 0)
        return (w, h, at(L + 16), at(L + 20), g.tobytes())


def fresh(kind, n, values):
    """the answers of a new game: no trainer beaten, no National Pokedex, no e-Reader trainer"""
    return int(n in start) if kind == 'flag' else int(SPECIAL[n] == 'ValidateEReaderTrainer') if kind == 'special' else 0


reached = set()
def outcomes(c):
    """every look a map can be loaded with: {look: [answers]}"""
    todo, seen = [()], {}
    while todo:
        given = todo.pop(); had, more = {}, []
        def ask(kind, n, values):
            if (kind, n) in had: return had[kind, n]
            i = len(had); v = given[i] if i < len(given) else values[0]
            if i >= len(given): more.append((i, values))
            had[kind, n] = v; return v
        look = Load(c, ask).load(); seen.setdefault(look, []).append(dict(had)); done = tuple(had.values())
        for i, values in more: todo += [done[:i] + (v,) for v in values[1:]]
        assert len(seen) < 5000, c
    return seen


# ---------- 1: every script of every map
steps, cells, users, layouts = Counter(), defaultdict(set), defaultdict(set), {}; LIVE = defaultdict(set); total = 0; opens = defaultdict(set)
for c in head:
    if not u32(head[c] + 8): continue
    for kind, p in [(k, p) for k, p, _ in mapscripts(head[c])] + [(0, p) for p in entries(c)]:
        for o, (name, a) in walk(p).items():
            steps[o] += 1
            if name == 'compare_var_to_value': constants[a[0]].add(a[1])
            if name == 'setmetatile': cells[o].add(c); opens[c].add(p) if kind not in (1, 3) else None
            if name == 'setmaplayoutindex': layouts[o] = (c, a[0])
text = [l for f in [*src.glob('data/maps/*/scripts.inc'), *src.glob('data/scripts/*.inc')] for l in f.read_text().split('\n')]; n1, n2 = (sum(bool(re.match(rf'\s*{w}\s', l)) for l in text) for w in ('setmetatile', 'setmaplayoutindex'))
unread = [o for o in {m.start() for m in re.finditer(rb'\xa2[\x00-\x7f]\x00[\x00-\x7f]\x00[\x00-\xff][\x00-\x03][\x00\x01]\x00\xa2', R)} if o not in cells and 0x160000 < o < 0x1c0000]
ok(len(cells) == n1 and len(layouts) == n2 and not unread, f'{len(steps)} script commands of {len(head)} maps read from the ROM: every place that sets a block or a layout is found', f'{len(cells)} setmetatile and {len(layouts)} setmaplayoutindex, the source has {n1} and {n2}')

# ---------- 2: the looks of every map
way = Load('ROUTE20', fresh); way.load(); start |= {n for n, v in way.flags.items() if v}      # the only way to the Seafoam Islands: its script takes the boulders off their lower floors
def page(m):
    b = M_of(m['b']); one = (m['w'], m['h'], m['t'], np.frombuffer(b, np.uint16)); l = [one]
    if 'alt' in m: d = np.frombuffer(base64.b64decode(m['alt']['b']), np.uint16).reshape(-1, 2); g = one[3].copy(); g[d[:, 0]] = d[:, 1]; l.append((m['w'], m['h'], m['alt'].get('t', m['t']), g))
    return l
M_of = lambda b: base64.b64decode(D['maps'][str(b)]['b'] if isinstance(b, int) else b)
def pair(o): return (o[2], o[3])
sets, wrong = {}, []                                         # number of a tileset on the page -> its place in the ROM
def equal(c, mine, look):
    w, h, t, g = mine; same = (w, h) == look[:2] and all(sets.setdefault(n, o) == o for n, o in zip(t, pair(look))) and g.tobytes() == look[4]
    return same
MOMENT = {'TRAINER_TOWER_LOBBY': 'the counter, open while one walks out of the elevator', 'VERMILION_CITY_GYM': 'one beam half out', 'TWO_ISLAND_JOYFUL_GAME_CORNER': 'the counter, open'}      # and the Pokemon Centers, below
TOWER = [f'TRAINER_TOWER_{f}F' for f in range(1, 9)]
one, two, many, total, bigger, extra = [], [], {}, 0, [], {}
for c, m in M.items():
    looks = page(m); new = Load(c, fresh).load(); every = outcomes(c); total += sum(map(len, every.values())); others = [q for q in every if q != new]; assert new in every, c
    if not equal(c, looks[0], new): wrong.append(f'{c}: the first look is not that of a new game')
    if c in TOWER: assert not others; two.append(c); continue      # by the C code, below
    if len(looks) == 1:
        if others and c not in MOMENT and not c.endswith('POKEMON_CENTER_2F'): wrong.append(f'{c}: {len(others)} other looks in the ROM, none on the page')
        elif others: extra[c] = len(others)
        one.append(c); continue
    two.append(c); hit = [q for q in others if equal(c, looks[1], q)]
    if len(hit) != 1: wrong.append(f'{c}: the second look is none the ROM has'); continue
    last = np.frombuffer(hit[0][4], np.uint16); base = np.frombuffer(new[4], np.uint16); many[c] = len(others)
    for q in others:                                         # it holds everything that can change: no other look changes a block that the second leaves as it was
        g = np.frombuffer(q[4], np.uint16)
        if ((g != base) & (last == base)).any(): wrong.append(f'{c}: a change is missing in the second look, {every[q][0]}')
ok(not wrong, f'{len(M)} maps loaded by the ROM\'s scripts with every answer to their questions, {total} times: the first look is that of a new game, the second one the ROM has, with all that can change', '; '.join(wrong[:6]) or f'{len(two)} maps have two, {sum(v > 1 for v in many.values())} of them more in between (some doors open, some shut)')
centers = [c for c in extra if c.endswith('POKEMON_CENTER_2F')]; print(f'     loaded with another look for a moment, no second state on the page: {len(centers)} Pokemon Centers 2F, the counters; ' + ', '.join(f'{c}: {MOMENT[c]}' for c in extra if c in MOMENT))

# ---------- 3: what scripts change while the player looks on: each script that can set a block, run with every answer
wrong, n, between = [], 0, set()
def live(p):
    """every (x, y, block, shut) a script can set. It follows both ways of each question it cannot answer from the variables set on the way, and does not remember which way it took: that finds too much rather than too little"""
    todo, seen, sets = [(p, (), (), None)], set(), set()     # where, the way back, variables with a number, the last comparison
    while todo:
        q = todo.pop()
        if q in seen: continue
        seen.add(q); assert len(seen) < 300000; o, back, known, eq = q; here = o; name, a, o = command(o); v = dict(known); val = lambda n: n if n < 0x4000 else v.get(n); on = True
        if name in JUMPS:
            to = a[JUMPS[name]] & 0x1ffffff; yes = no = name.endswith('_if')
            if not yes: yes = True
            elif eq: x, y = eq; yes = [x < y, x == y, x > y, x <= y, x >= y, x != y][a[0]]; no = not yes
            if yes: todo.append((to, back + (o,) if name.startswith('call') else back, known, eq)); assert len(back) < 20
            on = no
        elif name == 'trainerbattle': todo += [(a[2 + EVENT[a[0]]] & 0x1ffffff, (), known, None)] if a[0] in EVENT else []
        elif name in ('end', 'gotostd', 'returnram', 'endram', 'gotoram', 'gotonative', 'trywondercardscript'): on = False
        elif name == 'return': on = False; todo += [(back[-1], back[:-1], known, eq)] if back else []
        elif name == 'setvar': v[a[0]] = a[1]
        elif name in ('copyvar', 'setorcopyvar'): v[a[0]] = val(a[1])
        elif name in ('addvar', 'subvar'): v[a[0]] = None if val(a[0]) is None else val(a[0]) + a[1] * (1 if name == 'addvar' else -1)
        elif name in ('compare_var_to_value', 'compare_var_to_var'): x, y = val(a[0]), a[1] if name.endswith('value') else val(a[1]); eq = None if x is None or y is None else (x, y)
        elif name in ('checkflag', 'checktrainerflag'): eq = None
        elif name == 'setmetatile': reached.add(here); sets.add(tuple(a))
        elif name in ('specialvar', 'random', 'getplayerxy'): [v.pop(n, None) for n in (*a, 0x800d)]
        else: v.pop(0x800d, None)                            # most others may leave an answer there
        if on: todo.append((o, back, tuple(sorted((k, x) for k, x in v.items() if x is not None)), eq))
    return sets
for c, l in opens.items():
    there = {k for p in l for k in live(p)}
    if c not in M: continue
    looks = page(M[c]); w, h = looks[0][:2]; n += len(there)
    for x, y, b, shut in there:
        if x >= w or y >= h or not any(b & 0x3ff == int(q[3][y * w + x]) & 0x3ff and bool(shut) == bool(int(q[3][y * w + x]) & 0xc00) for q in looks): (between.add(c) if c in MOMENT or c.endswith('POKEMON_CENTER_2F') else wrong.append(f'{c} {x},{y} {b:x}'))
ok(not wrong, 'what a switch, a beaten trainer or a key changes on the spot is a block of one of the two looks', '; '.join(wrong[:12]) or f'{n} blocks; only for a moment something else in {len(between)} maps: 2F of the Pokemon Centers, ' + ', '.join(sorted(c for c in between if c in MOMENT)))
ok(reached == set(cells), '  and with that every setmetatile of the ROM has been run at least once', f'{len(reached)} of {len(cells)}' + ''.join(f' {o:x} {sorted(cells[o])[:3]}' for o in sorted(set(cells) - reached)[:8]))

# ---------- 4: the C code. A call in Thumb: two halfwords
def calls(to):
    l = []
    for o in range(0x1000, 0x160000, 2):
        a, b = u16(o), u16(o + 2)
        if a >> 11 == 0x1e and b >> 11 == 0x1f:
            d = (a & 0x7ff) << 12 | (b & 0x7ff) << 1
            if d & 0x400000: d -= 0x800000
            if o + 4 + d == to: l.append(o)
    return l
def target(o): a, b = u16(o), u16(o + 2); d = (a & 0x7ff) << 12 | (b & 0x7ff) << 1; return o + 4 + (d - 0x800000 if d & 0x400000 else d)
def body(name):                                              # calls of a function in the source, without itself
    l = Counter()
    for f in sorted((src / 'src').glob('*.c')):
        inn = None
        for q in f.read_text().split('\n'):
            d = re.match(r'(?:static )?[\w ]+[ *](\w+)\(.*\)?\s*$', q); inn = d[1] if d and not q.endswith(';') else inn
            if name + '(' in q and inn != name: l[inn] += 1
    return l
hole = R.find(bytes.fromhex('1f201f21')); door = target(hole + 4); number = R[hole - 4] << 2 if R[hole - 3] == 0x22 and u16(hole - 2) == 0x92 else None      # CutMoveOpenDottedHoleDoor: r2 = the block / 4, r2 <<= 2, r0 = r1 = 31: 24 and the border of 7
want = {'SetMetatileIdAt': body('MapGridSetMetatileIdAt'), 'Layout': body('SetCurrentMapLayout')}; have = calls(door); cmd = lambda n: (u32(COMMANDS + 4 * n) & 0x1fffffe)
setlayout = next(t for t in (target(o) for o in range(cmd(0xa7), cmd(0xa7) + 40, 2) if u16(o) >> 11 == 0x1e and u16(o + 2) >> 11 == 0x1f) if len(calls(t)) == sum(want['Layout'].values()))
ok(len(have) == sum(want['SetMetatileIdAt'].values()), 'MapGridSetMetatileIdAt has as many callers in the ROM as in the source, so none is missing from this list', f'{len(have)}: ' + ', '.join(f'{k} {v}' for k, v in want['SetMetatileIdAt'].items()))
print('     SetCurrentMapLayout: ' + ', '.join(f'{k} {v}' for k, v in want['Layout'].items()))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from frlg_states import MOMENTS                              # only the names, to see that each caller has its line
told = {n for k in MOMENTS for n in k} | {'ScrCmd_setmetatile'}; missing = set(want['SetMetatileIdAt']) - told; ok(not missing and set(want['Layout']) == {'InitTrainerTowerFloor', 'ScrCmd_setmaplayoutindex'}, '  and each has a line in frlg_states.py', sorted(missing) or '')
ruin = page(M['SIX_ISLAND_RUIN_VALLEY'])[1]; ok(number is not None and int(ruin[3][24 * ruin[0] + 24]) & 0x3ff == number & 0x3ff, 'the door Cut opens in Ruin Valley is the block of its second look', hex(number or 0))
num = lambda n: names.index(n) + 1; table = struct.pack('<24H', *[num(f'LAYOUT_{c}{k}') for c in TOWER for k in ('', '_DOUBLES', '_KNOCKOUT')]); where = R.find(table)
def as_look(n): L = layout(n); w, h = u32(L), u32(L + 4); return (w, h, at(L + 16), at(L + 20), R[at(L + 12):at(L + 12) + 2 * w * h])
ok(where > 0 and all(equal(c, page(M[c])[i], as_look(u16(where + 6 * f + 2 * i))) for f, c in enumerate(TOWER) for i in (0, 1)), 'Trainer Tower: the table of rooms in the ROM, single and double battles on all eight floors', hex(where))
rooms = {c: [as_look(u16(where + 6 * f + 2 * i))[4] for i in range(3)] for f, c in enumerate(TOWER)}; far = [[int(((np.frombuffer(q[i], np.uint16) ^ np.frombuffer(q[0], np.uint16)) & 0x3ff > 0).sum()) for i in (1, 2)] for q in rooms.values()]
print(f'     its third room, for knockout battles, is not on the page. Blocks unlike the first room on floors 1 to 8, double and knockout: {far}')

# ---------- 5: exits that are there in one look only
SETS_OFF = {0x60, 0x61, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x6b, 0x71, 0x62, 0x63, 0x64, 0x65, 0x6c, 0x6d, 0x6e, 0x6f}; wrong, n = [], []
def does(look, x, y): w, _, t, g = look; b = int(g[y * w + x]) & 0x3ff; return u32(at(sets[t[b >= 640]] + 20) + 4 * (b - 640 * (b >= 640))) & 0x1ff
for c, m in M.items():
    looks = page(m); spots = {struct.unpack_from('<hh', R, at(at(head[c] + 4) + 8) + 8 * i) for i in range(R[at(head[c] + 4) + 1])}
    for k in m['m']:
        if 'on' in k: n.append(f"{m['n']} {k['on']}")
        if 'on' in k and len(looks) == 1: wrong.append(c)
        for i, q in enumerate(looks):
            for x, y in k['c'] if k['k'] in ('warp', 'lift') else (): there = k.get('on', i) == i; wrong += [f'{c} {x},{y} look {i}'] if (does(q, x, y) in SETS_OFF) != there and (x, y) in spots else []
    for i, q in enumerate(looks):
        for x, y in spots:
            if len(looks) == 2 and does(q, x, y) in SETS_OFF and not any([x, y] in k['c'] for k in m['m'] if k.get('on', i) == i): wrong.append(f'{c} {x},{y}: works in look {i}, no exit')
ok(not wrong, f'{len(n)} exits are there in one look only, each where its tile sets off a warp; all others in both', '; '.join(wrong[:6]) or ', '.join(n))

# ---------- pixels, for the page
seen = {}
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
def blocks(a, b):
    if (a, b) in seen: return seen[a, b]
    size = {a: 640 * 32, b: 384 * 32}; raw = {t: (unpack(at(t + 4)) if R[t] else R[at(t + 4):at(t + 4) + size[t]]).ljust(size[t], b'\0') for t in (a, b)}; px = np.frombuffer(raw[a] + raw[b], np.uint8); px = np.stack([px & 15, px >> 4], -1).reshape(-1, 8, 8); color = np.zeros((16, 16, 3), np.uint8)
    for p in range(13):
        for c in range(16): v = u16(at((a if p < 7 else b) + 8) + 32 * p + 2 * c); color[p, c] = [q << 3 | q >> 2 for q in (v & 31, v >> 5 & 31, v >> 10 & 31)]
    n = 640 + (at(b + 20) - at(b + 12)) // 16; pic = np.empty((n, 16, 16, 3), np.uint8); pic[:] = color[0, 0]
    for m in range(n):
        base = at(a + 12) + 16 * m if m < 640 else at(b + 12) + 16 * (m - 640)
        for q in range(8):
            e = u16(base + 2 * q); t = px[e & 1023]; t = t[:, ::-1] if e & 1024 else t; t = t[::-1] if e & 2048 else t; y, x = (q >> 1 & 1) * 8, (q & 1) * 8; spot = pic[m, y:y + 8, x:x + 8]; spot[t > 0] = color[e >> 12][t[t > 0]]
    seen[a, b] = pic; return pic
def draw(q): w, h, a, b, g = q; g = np.frombuffer(g, np.uint16).reshape(h, w); return hashlib.sha256(blocks(a, b)[g & 1023].transpose(0, 2, 1, 3, 4).reshape(h * 16, w * 16, 3).tobytes()).hexdigest()
res = {}
for c in two:
    new = Load(c, fresh).load(); alt = as_look(u16(where + 6 * TOWER.index(c) + 2)) if c in TOWER else next(q for q in outcomes(c) if q != new and equal(c, page(M[c])[1], q))
    res[c] = {'looks': [draw(new), draw(alt)], 'layout': draw(as_look(u16(head[c] + 18)))}
twin = [c for c, q in res.items() if len(set(q['looks'])) == 1]; ok(twin == ['FIVE_ISLAND_MEADOW'], 'the two looks of each map are two pictures, but for the warehouse door of Five Isle Meadow: locked and open it looks the same, only the exit comes', twin); was = [c for c, q in res.items() if q['layout'] != q['looks'][0]]
ok(all(res[c]['layout'] in res[c]['looks'] for c in res), f"one of the two is always the bare layout of the ROM, which the page showed until 2.15.0: on {len(was)} maps it is the second", ', '.join(was))
Path(out).write_text(json.dumps(res)); sys.exit(bool(bad))
