"""The lists of mechanics.py against the bytes of the six ROMs: python3 tests/mechanics_check.py     exit 1 when something is off.
The decompilations are only used for names (labels, numbers of flags); every coordinate, block and flag is looked for in the ROM itself."""
import gzip, json, re, sys
from collections import Counter
from pathlib import Path
HERE = Path(__file__).resolve().parents[1]; ROOT = HERE.parent
sys.path[:0] = [str(HERE), str(ROOT / 'old-renderer')]
import mechanics as M
from gsc_rom import Rom
bad, n = [], Counter()
def ok(q, *what):
    n['checks'] += 1
    if not q: bad.append(what)
low = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('é', 'e'))


class One:                                                      # Gen 1
    def __init__(s, ver):
        s.rom = (ROOT / f'pokemon_{ver}.gb').read_bytes(); s.sym, s.ram = {}, {}
        for l in gzip.open(HERE / f'sym/{"red" if ver == "blue" else ver}.sym.gz', 'rt'):
            q = re.match(r'(\w+):(\w+) (\S+)', l)
            if q: b, a = int(q[1], 16), int(q[2], 16); (s.sym if a < 0x8000 else s.ram).setdefault(q[3], a if a < 0x4000 else b * 0x4000 + a - 0x4000 if a < 0x8000 else a)
        if ver == 'blue':                                       # no symbols of its own: some labels are a byte later than in Red. Each is moved to where Red's bytes are
            red = (ROOT / 'pokemon_red.gb').read_bytes()
            for l, o in list(s.sym.items()):
                if l.endswith('_Object') and s.rom[o:o + 12] != red[o:o + 12]: s.sym[l] = next(o + i for i in (1, -1, 2, -2) if s.rom[o + i:o + i + 12] == red[o:o + 12])
        s.order = sorted((o, l) for l, o in s.sym.items() if '.' not in l)
    def objects(s, label):
        r, p = s.rom, s.sym[label + '_Object'] + 1; p += 1 + r[p] * 4; p += 1 + r[p] * 3; k = r[p]; p += 1; out = []
        for _ in range(k): out.append((r[p + 2] - 4, r[p + 1] - 4, r[p])); p += 6 + (2 if r[p + 5] & 0x40 else 1 if r[p + 5] & 0x80 else 0)
        return out
    def script(s, label):                                       # the bytes of a map's own script: to the next map's
        a = s.sym[label + '_Script']; own = [o for o, l in s.order if l.startswith(label) and o >= a and o // 0x4000 == a // 0x4000]
        end = next((o for o, l in s.order if o > own[-1]), a); more = [s.rom[s.sym[l]:s.sym[l] + 0x200] for l in s.sym if l == label + 'DefaultScript']
        return s.rom[a:max(end, own[-1] + 64)] + b''.join(more)
    def flag(s, k): v = int(k[1:]); a = s.ram['wEventFlags'] + v // 8; return a, v % 8
    def sets(s, k):                                             # ld hl, address + set bit, [hl], up to five bytes later when several are set
        a, b = s.flag(k); at = bytes([0x21, a & 255, a >> 8]); op = bytes([0xCB, 0xC6 + 8 * b]); i, l = s.rom.find(at), []
        while i >= 0:
            if op in s.rom[i + 3:i + 9]: l.append(i)
            i = s.rom.find(at, i + 1)
        return l


LABEL = {"Oak's Lab": 'OaksLab', "Bill's House": 'BillsHouse', "Warden's House": 'WardensHouse', "Name Rater's House": 'NameRatersHouse', 'Daycare': 'Daycare'}
PIC1 = {'red': {0x3D: 'ball', 0x3E: 'fossil', 0x45: 'amber'}, 'yellow': {0x47: 'ball', 0x48: 'fossil', 0x4F: 'amber'}}; PIC1['blue'] = PIC1['red']
LABEL1 = {'ball': 'PokeBallSprite', 'fossil': 'FossilSprite', 'amber': 'OldAmberSprite'}
BOULDER1 = {'red': 0x3F, 'blue': 0x3F, 'yellow': 0x49}         # the number of the sprite in each ROM
ZOO = [('fuchsiacity', (6, 5), 'fossil'), ('fuchsiacity', (25, 6), 'ball')]
SPARE = {'red': ZOO, 'blue': ZOO, 'yellow': [*ZOO, ('ceruleancity', (28, 26), 'ball'), ('oakslab', (7, 3), 'ball')]}      # to look at, not to take: the zoo, and in Yellow a ball in Cerulean and the Eevee the rival grabs
def one(key, ver):
    g, d = One(ver), json.loads((HERE / 'site' / M.FILES[key][1]).read_text()); s = M.make(key, d)
    names = {low(l[:-7]): l[:-7] for l in g.sym if l.endswith('_Object')}
    lab = lambda m: LABEL.get(m) or names[low(m.replace('Pokémon Center', 'Pokecenter'))]
    doors = 0; boulders = {}
    for i, q in s.out.items():
        m = d['maps'][i]; name = m['n']
        for l in q.get('lk', []):
            x, y, w, h = l['b']; code = g.script(lab(name)) if (w, h) == (2, 2) else b''
            if (w, h) == (2, 2):
                doors += 1; pair = bytes([1, x // 2, y // 2])           # ld bc, y << 8 | x
                if name == 'Cinnabar Gym': o = g.sym['CinnabarGymGateCoords']; ok(bytes([x // 2, y // 2]) in [g.rom[o + 4 * j:o + 4 * j + 2] for j in range(6)], ver, name, l)
                elif name.startswith('Pokémon Mansion'): ok(pair in g.script(lab(name)), ver, name, l)
                else: ok(pair in code, ver, name, l)
        for o in q.get('ob', []):
            if o['t'] == 'boulder': boulders.setdefault(name, set()).add(tuple(o['at']))
            elif o['t'] == 'barrier': ok(bytes([1, o['b'][0] // 2, o['b'][1] // 2]) in g.script(lab(name)), ver, name, o)
            else: x, y = o['at']; near = g.script(lab(name)); ok(bytes([y, x]) in near, ver, name, o)
        for v in q.get('sv', []):
            if v['t'] in ('Purified zone',): ok(all(bytes([y, x]) in g.rom[g.sym['PokemonTower5FDefaultScript']:g.sym['PokemonTower5FDefaultScript'] + 0x80] for x, y in v['c']), ver, name, v); continue
            ok(tuple(v['c'][0]) in {o[:2] for o in g.objects(lab(name))}, ver, name, v)
    got = {}
    for lb in names.values():
        l = {o[:2] for o in g.objects(lb) if o[2] == BOULDER1[ver]}
        if l: got[low(lb)] = l
    ok({low(k): v for k, v in boulders.items()} == got, ver, 'boulders', boulders, got)
    # what lies on the maps: every object with one of these sprites, its picture and its place
    want, seen, spare = {}, {}, []
    for i, m in d['maps'].items():
        l = {(q[0], q[1]): 'ball' for q in m['vi'] if q[2] != 'NO_ITEM'} | {(x, y): kind for x, y, kind, _ in m.get('pi', [])}
        if l: want[low(lab(m['n']))] = l
    for lb in names.values():
        l = {o[:2]: PIC1[ver][o[2]] for o in g.objects(lb) if o[2] in PIC1[ver]}
        if l: seen[low(lb)] = l
    for at, l in seen.items(): spare += [(at, q, k) for q, k in l.items() if want.get(at, {}).get(q) != k]
    ok(all(seen.get(at, {}).get(q) == k for at, l in want.items() for q, k in l.items()), ver, 'items on the map', [(at, q, k) for at, l in want.items() for q, k in l.items() if seen.get(at, {}).get(q) != k])
    ok(sorted(spare) == sorted(SPARE[ver]), ver, 'balls the site has nothing for', spare); n[f'{ver} pictures'] = sum(map(len, want.values()))
    for num, kind in PIC1[ver].items():                         # the game's own table of sprites leads to the picture
        o = g.sym['SpriteSheetPointerTable'] + (num - 1) * 4; a = g.sym[LABEL1[kind]]; ok(g.rom[o + 3] == a // 0x4000 and g.rom[o] | g.rom[o + 1] << 8 == 0x4000 + a % 0x4000 and M.picture(g.rom, a) == d['spr'][kind], ver, 'picture', kind)
    # people and lines that stop the player: (map, tiles, how the ROM names them)
    def coords(label, l): o = g.sym[label]; ok(all(any(g.rom[o + 2 * j:o + 2 * j + 2] == bytes([y, x]) for j in range(8)) for x, y in l), ver, label, l)
    box = lambda m, t: next(l['b'] for l in s.out[s.by[m]]['lk'] if l['t'] == t); tiles = lambda b: [(x, y) for y in range(b[1], b[1] + b[3]) for x in range(b[0], b[0] + b[2])]
    for m, t in [('Route 22 Gate', 'Boulder Badge')] + [(f'Route {r} Gate', 'Fresh Water, Soda Pop or Lemonade') for r in (5, 6, 7, 8)] + [('Route 16 Gate 1F', 'Bicycle'), ('Route 18 Gate 1F', 'Bicycle')]:
        code = g.script(lab(m)); ok(all(bytes([y, x]) in code for x, y in tiles(box(m, t))), ver, m, tiles(box(m, t)))
    o = g.sym['Route23GuardsYCoords']; ok(list(g.rom[o:o + 8]) == sorted(q[0] for q in M.ROUTE23) + [255], ver, 'Route 23')
    code = g.script('ViridianCity')
    for x, y in ((32, 8), (19, 9)): ok(re.search(bytes([0xFE, y]) + b'.{1,2}\xfa..' + bytes([0xFE, x]), code, re.S), ver, 'Viridian City', x, y)
    ok(re.search(bytes([0xFE, 4]) + b'.{1,2}\xfa..' + bytes([0xFE, 18]), g.script('CinnabarIsland'), re.S), ver, 'Cinnabar Island')
    ok(bytes([30, 18]) in g.script('VermilionCity'), ver, 'Vermilion City'); ok(all(bytes([y, x]) in g.script('PewterCity') for x, y in ((35, 17), (36, 17), (37, 18), (37, 19))), ver, 'Pewter City')
    for m, xy in (('SaffronCity', (18, 22)), ('CeruleanCity', (4, 12)), ('CeruleanCity', (27, 12))): ok(xy in {q[:2] for q in g.objects(m)}, ver, m, xy)
    # flags
    trainer = {t['k'] for m in d['maps'].values() for t in m['tr']}
    for at, t, f, kind in s.flags:
        n[kind] += 1
        if f[0] == 'o': ok(re.search(bytes([0x3E, int(f[1:]), 0xEA]) + b'..\x3e.\xcd', g.rom, re.S), ver, at, t, f); continue
        if f[0] == 's': a = g.ram['wStatusFlags1']; ok(bytes([0x21, a & 255, a >> 8, 0xCB, 0xC6 + 8 * int(f[1:])]) in g.rom, ver, at, t, f); continue
        if g.sets(f): continue
        a, b = g.flag(f); byte = bytes([a & 255, a >> 8])        # set through a table or by its number: Route 23, the gates of Cinnabar Gym, trainers, the doors of Silph Co
        near = {'Route 23': ('Route23', bytes([0x21]) + byte), 'Cinnabar Gym': ('CinnabarGymGateFlagAction', None)}.get(at)
        if near and near[1] is None: o = g.sym['CinnabarGymGateFlagAction']; a0 = g.ram['wEventFlags'] + int(s.e('CINNABAR_GYM_GATE0_UNLOCKED')[1:]) // 8; ok(g.rom[o:o + 3] == bytes([0x21, a0 & 255, a0 >> 8]) and a - a0 in (0, 1), ver, at, t, f)
        elif near: a0 = g.ram['wEventFlags'] + int(s.e('PASSED_CASCADEBADGE_CHECK')[1:]) // 8; ok(bytes([0x21, a0 & 255, a0 >> 8]) in g.script('Route23') and a - a0 in (0, 1), ver, at, t, f)
        elif at.startswith('Silph Co') and kind == 'lock': ok(byte in g.script(lab(at)), ver, at, t, f)
        elif at == 'Vermilion Dock': c = g.script('VermilionDock'); i = c.find(bytes([0x21]) + byte); ok(0 <= i < c.find(bytes([0xCB, 0xC6 + 8 * b])), ver, at, t, f)      # the address is loaded once and used again
        else: ok(f in trainer or (bytes([0xEA]) + byte in g.rom), ver, at, t, f)
    n[f'{ver} doors'] = doors; stays1(key, ver, g, s)
    return s


def stays1(key, ver, g, s):
    """Gen 1: nothing puts out the flag of an event. In the ROM: the address loaded into hl, then res; in the scripts: every Reset macro, ranges too"""
    import gen1_track
    class G: pass
    q = G(); q.src = ROOT / M.FILES[key][2]; names = gen1_track.consts(q, 'event_constants.asm'); names = {k: v for k, v in names.items() if isinstance(v, int)}; gone = set()
    t = (q.src / 'constants/event_constants.asm').read_text()
    for l in re.findall(r'^\s*(?:ResetEvent\w*|CheckAndResetEvent\w*)\s+(.*?)\s*(?:;.*)?$', '\n'.join(p.read_text() for p in q.src.glob('scripts/*.asm')), re.M):
        w = re.findall(r'\b(?:EVENT|INDIGO)_\w+', l); assert w, l
        if 'INDIGO_PLATEAU_EVENTS_START' in w: gone |= set(range(names['EVENT_BEAT_LORELEIS_ROOM_TRAINER_0'] - 8, names['EVENT_BEAT_CHAMPION_RIVAL'] + 8))      # the rooms of the Elite Four; the constants are labels beside them
        else: gone |= {names[x] for x in w}
    assert 'INDIGO_PLATEAU_EVENTS_START' in t and len(gone) > 30, len(gone)
    for at, name, f, kind in s.flags:
        if kind != 'event': continue
        n['stays'] += 1; v = int(f[1:]); a, b = g.flag(f); i = g.rom.find(bytes([0x21, a & 255, a >> 8])); ok(v not in gone, ver, at, name, f, 'reset in a script')
        while i >= 0: ok(bytes([0xCB, 0x86 + 8 * b]) not in g.rom[i + 3:i + 67], ver, at, name, f, 'res at', hex(i)); i = g.rom.find(bytes([0x21, a & 255, a >> 8]), i + 1)


def stays2(key, ver, r, s, d, cmd):
    """Gen 2: no script clears the flag of an event, or sets again one that counts when cleared; and no person or thing that comes and goes carries it, for appear clears and disappear sets"""
    src = '\n'.join(p.read_text() for p in r.src.rglob('*.asm')); names = {f'e{v}': k for k, v in __import__('save_build').consts(r.src / 'constants/event_flags.asm').items()}
    for f in [q for l in s.alt.values() for g in l for q in g if names.get(q, '').startswith('EVENT_BEAT_KIMONO')]: s.flags.append(('DANCE_THEATER', names[f], f, 'event'))
    a = r.sym['InitializeEventsScript']; start = range(a, a + 0x600)
    for at, name, f, kind in s.flags:
        if kind not in ('event', 'cleared'): continue
        n['stays'] += 1; v = int(f[1:]); back = 'clearevent' if kind == 'event' else 'setevent'; where = src.count(f'{back} {names[f]}\n'); ok(where == (kind == 'cleared'), ver, at, name, back, where)
        ok(not re.search(rf'^\s*ld de, {names[f]}\b', src, re.M) or at.startswith('RUINS'), ver, at, name, 'touched by the engine')
        for bank in {m['bank'] for m in r.maps.values()} | {a // 0x4000}:
            for h in re.finditer(re.escape(bytes([cmd[back], v & 255, v >> 8])), r.rom[bank * 0x4000:bank * 0x4000 + 0x4000]): ok(kind == 'cleared' and bank * 0x4000 + h.start() in start, ver, at, name, back, 'in the ROM at', hex(bank * 0x4000 + h.start()))
        for m in r.src.glob('maps/*.asm'):
            t = m.read_text(); obj = re.findall(r'^\s*object_event .*?,\s*(\S+)\s*$', t, re.M); ids = re.findall(r'^\tconst (\w+)', t.split('_MapScripts:')[0], re.M)
            for i, o in enumerate(obj):
                if o == names[f]: ok(kind == 'cleared' and (i >= len(ids) or not re.search(rf'^\s*(?:dis)?appear {ids[i]}\b', t, re.M)), ver, at, name, 'carried by', m.stem, i)
    # Kenya: the text the man on Route 31 compares has its line break where the player cannot put one
    want = re.search(r'ReceivedSpearowMailText:\n\tdb\s+"(.*?)"\n\tnext "(.*?)@"', src); line = int(re.search(r'DEF MAIL_LINE_LENGTH\s+EQU \$(\w+)', src)[1], 16); char = lambda c: 0x7F if c == ' ' else 0x80 + ord(c) - 65 if c.isupper() else 0xA0 + ord(c) - 97; raw = lambda q: bytes(map(char, q))
    at = s.by['ROUTE_31']; lost = [k for k, (i, _) in s.miss.items()]; ok(len(want[1]) == 15 and line == 16 and r.rom.count(raw(want[1]) + b'\x4e' + raw(want[2]) + b'\x50') == 2, ver, 'the mail of Kenya', want.groups(), line)
    want2 = {s.e('GAVE_KENYA'): at, s.e('GOT_TM50_NIGHTMARE'): at, s.e('GOT_HP_UP_FROM_RANDY'): s.by['ROUTE_35_GOLDENROD_GATE']}; ok({k: i for k, (i, _) in s.miss.items()} == want2 and all(d['maps'][i]['mi'].get(k) == ['gone', "Gone once Kenya's mail is lost"] for k, i in want2.items()), ver, 'the marks of the mail', lost)
    items = set(json.loads((HERE / 'site/shared/saves.json').read_text())[key]['n']['i']); ok({s.e('GOT_TM50_NIGHTMARE'), s.e('GOT_HP_UP_FROM_RANDY')} <= items, ver, 'what is lost with it counts')


def two(key, ver, s, d):
    r = Rom(ver); rom = r.rom; want = {k: {} for k in ('boulder', 'rock')}
    text = lambda at: (lambda b: rom[b * 0x4000:b * 0x4000 + 0x4000])(r.maps[at]['bank'])
    cmd = {q[0]: int(q[1], 16) for q in re.findall(r'^\tconst (\w+)_command\s+; \$(\w+)', (r.src / 'macros/scripts/events.asm').read_text(), re.M)}
    for i, q in s.out.items():
        at = d['maps'][i]['c']; m = r.maps[at]; objs = {(o['x'], o['y']) for o in m['objs']}; co = {tuple(c[:2]) for c in m['coords']}; bg = {tuple(b[:2]) for b in m['bgs']}
        for l in q.get('lk', []):
            x, y, w, h = l['b']; cells = {(a, b) for a in range(x, x + w) for b in range(y, y + h)}
            if at == 'ROUTE_19': ok(all(re.search(bytes([cmd['changeblock'], a, b, 0x7A]), text(at), re.S) for a, b in ((6, 6), (8, 6), (10, 6), (12, 8), (4, 8), (10, 10))), ver, at, l); continue
            if l.get('sw'): ok((x, y) in bg, ver, at, l); continue
            if w == 2 and h >= 2:
                for dy in range(0, h, 2): ok(re.search(bytes([cmd['changeblock'], x, y + dy]), text(at), re.S), ver, at, l)
                continue
            ok(cells <= co or cells & objs, ver, at, l, sorted(co), sorted(objs))
        for o in q.get('ob', []): want[o['t']].setdefault(at, set()).add(tuple(o['at']))
        for v in q.get('sv', []): ok(any(tuple(c) in objs | bg for c in v['c']), ver, at, v)
        for v in q.get('ev', []): x, y = v['at']; ok(tuple(v['at']) in objs | bg | co or v['t'].startswith('Hall'), ver, at, v)
    for kind in want:
        got = {}
        for at, m in r.maps.items():
            l = {(o['x'], o['y']) for o in m['objs'] if o['sprite'] == NUM[kind]}
            if l: got[at] = l
        ok(got == want[kind], ver, kind, {k: (got.get(k), want[kind].get(k)) for k in {*got, *want[kind]} if got.get(k) != want[kind].get(k)})
    own = {}; got = {at: {(o['x'], o['y']) for o in m['objs'] if o['sprite'] == BALL} for at, m in r.maps.items()}
    for m in d['maps'].values(): own[m['c']] = {(q[0], q[1]) for q in m['vi'] if q[2] != 'NO_ITEM'} | {(q[0], q[1]) for q in m.get('pi', [])}; ok(all(q[2] == 'ball' for q in m.get('pi', [])), ver, m['c'], 'pictures')
    ok({at: l for at, l in got.items() if l} == {at: l for at, l in own.items() if l}, ver, 'items on the map', {at: (l, own.get(at)) for at, l in got.items() if l != own.get(at, set())}); n[f'{ver} pictures'] = sum(map(len, own.values()))
    ok(all(o['pal'] in (0, 8) for m in r.maps.values() for o in m['objs'] if o['sprite'] == BALL), ver, 'balls with a color of their own')
    o = r.sym['OverworldSprites'] + (BALL - 1) * 6; a = r.sym['PokeBallSpriteGFX']; ok(r.w(o) == 0x4000 + a % 0x4000 and rom[o + 3] == a // 0x4000 and rom[o + 5] == 0 and M.picture(rom, a) == d['spr']['ball'], ver, 'picture and palette of the ball', rom[o:o + 6].hex())
    wild = {t['k'] for m in d['maps'].values() for t in m['tr']}
    for at, t, f, kind in s.flags:
        n[kind] += 1; v = int(f[1:]); op = 'clearevent' if kind == 'cleared' else 'setevent'; pat = bytes([cmd[op], v & 255, v >> 8])
        wall = bytes([0x11, v & 255, v >> 8, 6, 1, 0xCD])        # ld de, flag; ld b, SET_FLAG; call EventFlagAction
        ok(pat in rom or at.startswith('RUINS') and wall in rom or f in wild or any(o.get('flag') == v for m in r.maps.values() for o in m['objs']), ver, at, t, f, op)
        if kind == 'cleared': ok(bytes([cmd['setevent'], v & 255, v >> 8]) in rom[r.sym['InitializeEventsScript']:r.sym['InitializeEventsScript'] + 0x600], ver, t, 'on from the start')
    for at in r.maps:                                           # dark maps are what the site calls dark
        ok(at not in s.by or bool(s.out.get(s.by[at], {}).get('pr')) == (r.maps[at]['pal'] & 7 == 4), ver, at, 'dark', r.maps[at]['pal'])
    n[f'{ver} doors'] = sum(1 for q in s.out.values() for l in q.get('lk', []) if l['b'][2] == 2 and l['b'][3] >= 2); stays2(key, ver, r, s, d, cmd)


BALL = 0x54; NUM = {'rock': 0x59, 'boulder': 0x5A}                         # the sprite numbers in the ROMs


if __name__ == '__main__':
    for key, (gen, path, _, vers) in M.FILES.items():
        for ver in vers:
            if gen == 1: one(key, ver)
            else: d = json.loads((HERE / 'site' / path).read_text()); two(key, ver, M.make(key, d), d)
    print(dict(n)); [print('BAD', *b) for b in bad]; print('OK' if not bad else f'{len(bad)} wrong'); sys.exit(bool(bad))
