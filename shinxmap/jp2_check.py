"""Proof of the Japanese Gold, Silver and Crystal, run by jp.py check and jp.py revs, or alone: python3 jp2_check.py [revs]. Reads jp_src/, writes nothing.

What the page shows is compared with the bytes of the ROMs by tests/audit/gen2.py, which shares no code with the generator. Here is what that cannot see, always against the US game of the same name:
tables   the same bytes in both ROMs where the page has the same (SAME), and what differs in the others is what the page shows as different
scripts  every script a person, sign, square, scene, callback, phone call or standard routine can reach: the same commands with the same numbers, apart from text and SCRIPTS
code     the lines of the disassembly with a number, a constant or a flag, apart from SEEN
revs     the whole export from revision 1.0 of the ROMs against 1.1 (Crystal has one)
Crystal has no disassembly of its own: the maps in OWN (jp2.py) are read from pokecrystal-mobile, so own() lays every command of that text beside the ROM; and routines() looks for the machine code of the US game in the Japanese ROM, all but the addresses in it"""
import gzip, re, sys
from collections import Counter
from pathlib import Path

import jp2, gsc_rom
from gsc_rom import ROOT

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'tests/audit'))
from rom2 import Rom2, consts

n, bad = Counter(), []
def ok(q, *what):
    n['checks'] += 1
    if not q: bad.append(what); print('WRONG', *what)


# label, bytes. Moves: effect, power, type, accuracy, PP, chance. Items: price, held effect, parameter, flags, pocket, menus
SAME = {'Moves': 251 * 7, 'ItemAttributes': 255 * 7, 'BaseData': 251 * 32, 'TMHMMoves': 57, 'GrassMonProbTable': 14, 'WaterMonProbTable': 6, 'TimeFishGroups': 88, 'TypeMatchups': 332, 'FruitTreeItems': 30, 'CollisionPermissionTable': 256, 'MapGroupRoofs': 27,
        'EnvironmentColors': 0, 'TilesetBGPalette': 40 * 8, 'RoofPals': 27 * 8, 'PredefPals': 64 * 8, 'MapGroupRoofSGBPalInds': 27, 'RoamMaps': 95, 'ContestMons': 45, 'MomItems_1': 0, 'KurtsApricorn': 0, 'ApricornBalls': 14, 'SwarmGrassWildMons': 0, 'SwarmWaterWildMons': 0, 'TreeMonMaps': 0, 'RockMonMaps': 0,
        'JohtoWaterWildMons': 0, 'KantoWaterWildMons': 0, 'HappinessChanges': 54, 'EvosAttacksPointers': 0, 'RooftopSaleMart1': 0, 'RooftopSaleMart2': 0, 'BargainShopData': 0, 'SpriteMovementData': 0, 'HappinessData_OlderHaircutBrother': 9, 'HappinessData_YoungerHaircutBrother': 9, 'WonderTradeData': 0}


def end(g, o): return next(q for q in sorted(g.name) if q > o)


def tables(us, jp):
    a, b = us.sym, jp.sym
    for k, size in SAME.items():
        if k not in a or k not in b or k == 'EvosAttacksPointers': continue
        l = size or min(end(us, a[k]) - a[k], end(jp, b[k]) - b[k]); x, y = us.rom[a[k]:a[k] + l], jp.rom[b[k]:b[k] + l]; n['bytes'] += l
        if k == 'BaseData': x, y = (b''.join(q[i:i + 17] + q[i + 22:i + 32] for i in range(0, l, 32)) for q in (x, y))      # 17 to 21: size of the picture and four addresses nobody reads
        ok(x == y, jp.ver, 'other bytes in', k, [i for i in range(min(len(x), len(y))) if x[i] != y[i]][:8]); n['tables'] += 1
    for s in range(1, 252):                                  # evolutions and moves by level
        p, q = us.ptr(a['EvosAttacksPointers'] + 2 * s - 2), jp.ptr(b['EvosAttacksPointers'] + 2 * s - 2); z = us.rom.index(0, us.rom.index(0, p) + 1) + 1 - p; ok(us.rom[p:p + z] == jp.rom[q:q + z], jp.ver, 'moves of', us.mon[s]); n['bytes'] += z
    for i in range(us.rom[a['FishGroups']:a['FishGroups']].count(0) or 13):      # the pointers move, what they show does not
        for r in range(3):
            p, q = us.ptr(a['FishGroups'] + 7 * i + 1 + 2 * r), jp.ptr(b['FishGroups'] + 7 * i + 1 + 2 * r); z = 0
            while us.rom[p + z] != 255: z += 3
            ok(us.rom[p:p + z + 3] == jp.rom[q:q + z + 3] and us.rom[a['FishGroups'] + 7 * i] == jp.rom[b['FishGroups'] + 7 * i], jp.ver, 'fishing group', i)
    # the maps: header, doors, squares, signs, people, blocks, collision
    ok(us.maps == jp.maps and us.event.keys() ^ jp.event.keys() == (set() if us.crystal else RENAMED) and list(us.event.values()) == list(jp.event.values()) and us.flags == jp.flags and us.vars == jp.vars, jp.ver, 'constants', sorted(us.event.keys() ^ jp.event.keys()))
    other = MAPS if us.crystal else {}; found = {}
    for m in us.maps:
        x, y = us.header[m], jp.header[m]; mine = lambda l: [{q: v for q, v in o.items() if q != 'script'} for o in l]
        now = [k for k in ('tileset', 'env', 'landmark', 'music', 'pal', 'fish', 'h', 'w', 'blocks', 'conn', 'warp') if x[k] != y[k]] + [k for k in ('coord', 'bg', 'obj') if mine(x[k]) != mine(y[k])]; n['checks'] += 13
        if now: found[m] = ' '.join(now)
    for m in sorted(other.keys() | found.keys()): ok(other.get(m) == found.get(m), jp.ver, m, found.get(m), other.get(m))
    for m in us.maps:
        x, y = us.header[m], jp.header[m]
        if m in other: n['maps'] += 1; continue
        ok(len(x['scene']) == len(y['scene']) and [q[0] for q in x['call']] == [q[0] for q in y['call']], jp.ver, m, 'scenes'); n['maps'] += 1
    kinds = max(h['tileset'] for h in jp.header.values()) + 1      # Crystal: 33 to 36, the word rooms, are not there
    for i in range(kinds):
        t, u = a['Tilesets'] + 15 * i, b['Tilesets'] + 15 * i; used = sorted({c for h in us.header.values() if h['tileset'] == i for c in h['blocks']} & {c for h in jp.header.values() if h['tileset'] == i for c in h['blocks']})      # the blocks both use; what only one uses is compared with the page (tests/audit/gen2.py)
        for k, size in ((3, 16), (6, 4)): p, q = us.at(us.rom[t + k], us.w(t + k + 1)), jp.at(jp.rom[u + k], jp.w(u + k + 1)); ok(all(us.rom[p + c * size:p + c * size + size] == jp.rom[q + c * size:q + c * size + size] for c in used), jp.ver, 'tileset', i, 'blocks' if k == 3 else 'collision')
        # what moves on it: the same steps, by the names of their routines
        p, q = us.at(us.name_bank('_AnimateTileset'), us.w(t + 9)), jp.at(jp.name_bank('_AnimateTileset'), jp.w(u + 9)); steps = [[], []]
        for g, at, l in ((us, p, steps[0]), (jp, q, steps[1])):
            while len(l) < 40:
                f = g.at(at // 0x4000, g.w(at + 2)); names = set(g.name[f]); arg = g.w(at); l.append((names, arg if 0x8000 <= arg < 0xA000 else 0)); at += 4
                if 'DoneTileAnimation' in names: break
        ok(len(steps[0]) == len(steps[1]) and all(x[0] & y[0] and x[1] == y[1] for x, y in zip(*steps)), jp.ver, 'moving tiles of tileset', i, [(sorted(x[0]), sorted(y[0])) for x, y in zip(*steps) if not (x[0] & y[0] and x[1] == y[1])][:2])
    grass(us, jp)


# two of the flags have another name in the Japanese disassembly: the same numbers
RENAMED = {f'EVENT_SWITCH_{i}' for i in range(4, 15)} | {f'EVENT_DOOR_{i}_OPEN' for i in range(1, 12)} | {f'EVENT_LAKE_OF_RAGE_{i}_ON_STANDBY' for i in ('ELIXIR', 'ETHER')}
# every slot of the grass that is another one: (map, US, Japan). On Routes 26 and 27 some also change places. Phanpy, Donphan, Teddiursa and Ursaring apart (SWAP)
GRASS = {('ROUTE_10_NORTH', 'QUAGSIRE', 'RATICATE'), ('ROUTE_13', 'QUAGSIRE', 'HOPPIP'), ('ROUTE_14', 'QUAGSIRE', 'SKIPLOOM'), ('ROUTE_15', 'QUAGSIRE', 'HOPPIP'), ('ROUTE_26', 'QUAGSIRE', 'RATICATE'), ('ROUTE_26', 'RATICATE', 'DODUO'), ('ROUTE_26', 'QUAGSIRE', 'ARBOK'), ('ROUTE_26', 'QUAGSIRE', 'DODRIO'), ('ROUTE_27', 'QUAGSIRE', 'RATICATE'), ('ROUTE_27', 'DODUO', 'RATICATE'), ('ROUTE_27', 'QUAGSIRE', 'DODUO'), ('ROUTE_26', 'DODRIO', 'RATICATE'), ('ROUTE_26', 'RATICATE', 'DODRIO'), ('ROUTE_26', 'ARBOK', 'RATICATE'), ('ROUTE_26', 'RATICATE', 'ARBOK'), ('ROUTE_27', 'RATICATE', 'DODUO'), ('ROUTE_32', 'WOOPER', 'ZUBAT'), ('ROUTE_46', 'JIGGLYPUFF', 'RATTATA')}
def grass(us, jp):
    got = set()
    for l in ('JohtoGrassWildMons', 'KantoGrassWildMons'):
        p, q = us.sym[l], jp.sym[l]
        while us.rom[p] != 255:
            m = us.num[us.rom[p], us.rom[p + 1]]; ok(us.rom[p:p + 5] == jp.rom[q:q + 5], jp.ver, m, 'rates')
            for i in range(21):
                x, y = us.rom[p + 5 + 2 * i:][:2], jp.rom[q + 5 + 2 * i:][:2]; n['bytes'] += 2
                if x != y: got.add((m, us.mon[x[1]], us.mon[y[1]]))
            p += 47; q += 47
        ok(jp.rom[q] == 255, jp.ver, l)
    if us.crystal: ok(not got, jp.ver, 'grass', sorted(got)); return
    swap = {g for g in got if {g[1], g[2]} in ({'PHANPY', 'TEDDIURSA'}, {'DONPHAN', 'URSARING'})}; rest = got - swap
    ok(rest <= GRASS, jp.ver, 'other slots in the grass', sorted(rest - GRASS)); ok({g[0] for g in swap} == SWAP and all((g[1] in ('PHANPY', 'DONPHAN')) == (jp.ver == 'silver-jp') for g in swap), jp.ver, 'Phanpy and Teddiursa', sorted(swap)); print('  ', jp.ver, 'grass:', len(rest), 'other slots by map and species,', len(swap), 'of Phanpy, Donphan, Teddiursa and Ursaring')
SWAP = {'ROUTE_45', 'ROUTE_28', 'SILVER_CAVE_OUTSIDE', 'SILVER_CAVE_ROOM_1', 'SILVER_CAVE_ROOM_2', 'SILVER_CAVE_ROOM_3', 'SILVER_CAVE_ITEM_ROOMS', 'VICTORY_ROAD'}


# commands that show something only, and those whose argument is an address
SHOW = {'getlandmarkname', 'gettrainerclassname', 'getstring', 'writetext', 'farwritetext', 'repeattext', 'opentext', 'closetext', 'waitbutton', 'promptbutton', 'refreshscreen', 'loadmenu', 'closewindow', 'pokepic', 'closepokepic', 'getmonname', 'getitemname', 'getcurlandmarkname', 'gettrainername', 'getstring', 'getname', 'getnum', 'getcoins', 'getmoney', 'jumptext', 'jumptextfaceplayer', 'farjumptext', 'trainertext', 'playsound', 'cry', 'verticalmenu', '_2dmenu', 'winlosstext', 'pause', 'waitsfx', 'special_'}
# scripts that are another one, read by eye: (map or place, what)
SCRIPTS = {'PLAYERS_HOUSE_1F': 'Mom does not ask about daylight saving time', 'NEW_BARK_TOWN': 'the man who asks for the time is not there', 'MAHOGANY_TOWN': 'a movement in a text', 'GOLDENROD_GAME_CORNER': 'the Pokedex is not looked up before a prize', 'CELADON_GAME_CORNER_PRIZE_ROOM': 'the Pokedex is not looked up before a prize',
           'ROUTE_35_NATIONAL_PARK_GATE': 'a scene set twice', 'ROUTE_36_NATIONAL_PARK_GATE': 'a scene set twice'}


# Crystal: maps with something else in the header or the lists of doors, signs and people: what. The page shows the ROM's own of each (tests/audit/gen2.py)
MAPS = {'GOLDENROD_POKECENTER_1F': 'tileset music h w blocks warp coord bg obj', 'GOLDENROD_CITY': 'blocks warp bg obj', 'POKECENTER_2F': 'blocks warp', 'POKECOM_CENTER_ADMIN_OFFICE_MOBILE': 'music', 'BATTLE_TOWER_OUTSIDE': 'bg', 'ROUTE_40': 'obj', **{f'RUINS_OF_ALPH_{c}_WORD_ROOM': 'tileset blocks' for c in ('KABUTO', 'OMANYTE', 'AERODACTYL', 'HO_OH')},
        **{f'{c}_POKECENTER_2F_BETA': 'blocks' for c in 'CELADON CERULEAN CINNABAR FUCHSIA LAVENDER PEWTER ROUTE_10 SAFFRON VERMILION VIRIDIAN'.split()}}      # the last ten: no door leads there
ASKS = 'another line with a Mobile Adapter'
SCRIPTS_C = {**{m: ASKS for m in ('OLIVINE_CITY', 'RUINS_OF_ALPH_RESEARCH_CENTER', 'VIOLET_POKECENTER_1F', 'CIANWOOD_POKECENTER_1F', 'ROUTE_40', 'ROUTE_40_BATTLE_TOWER_GATE')}, 'ROUTE_45': 'Camper Quentin battles only with a Mobile Adapter: on the page', 'GOLDENROD_GAME_CORNER': SCRIPTS['GOLDENROD_GAME_CORNER'], 'CELADON_GAME_CORNER_PRIZE_ROOM': SCRIPTS['CELADON_GAME_CORNER_PRIZE_ROOM'], 'PLAYERS_HOUSE_1F': SCRIPTS['PLAYERS_HOUSE_1F'],
             **{f'{m}_MAGNET_TRAIN_STATION': 'a pause' for m in ('GOLDENROD', 'SAFFRON')}, **{m: 'the menu closes at another height' for m in ('WILLS_ROOM', 'KOGAS_ROOM', 'BRUNOS_ROOM', 'KARENS_ROOM', 'LANCES_ROOM')}, 'POKECENTER_2F': 'the player turns the other way after a trade: the rooms stand one step apart', 'BATTLE_TOWER_ELEVATOR': 'a movement without its end'}


def walk(g, root):
    """the commands in the order they are reached, what they say about the game only: names in place of the addresses of routines"""
    out = Counter()
    for q in g.walk(root):
        k, v = q['n'], list(q['v'])
        if k in SHOW or k in ('end', 'sjump', 'scall', 'farscall', 'farsjump', 'iftrue', 'iffalse', 'callstd', 'jumpstd', 'endcallback', 'applymovement', 'applymovementlasttalked', 'sdefer', 'memcall', 'memjump', 'callasm', 'memcallasm', 'stopandsjump', 'elevator', 'changemapblocks', 'writecmdqueue', 'faceplayer', 'faceobject', 'earthquake', 'showemote', 'reloadmappart', '_'):
            if k in ('callstd', 'jumpstd'): out[k, v[0]] += 1
            elif k in ('callasm', 'memcallasm') and v: out[k] += 1
            continue
        if k in ('ifequal', 'ifnotequal', 'ifgreater', 'ifless'): v = v[:1]
        if k == 'special': v = [g.special[v[0]]]
        if k == 'givepoke': v = v[:4]                         # after them: the addresses of nickname and Trainer
        if k in ('givepokemail', 'checkpokemail'): v = []       # the address of the letter: Kenya's (below)
        if k in ('readmem', 'writemem', 'loadmem', 'addval_'): v = v[1:]      # an address in memory
        if k in ('loadtrainer', 'trainerflagaction'): pass
        out[(k, *map(str, v))] += 1
    return out


def scripts(us, jp):
    known = SCRIPTS_C if us.crystal else SCRIPTS; roots = [(m, a, b) for m in us.maps if not (us.crystal and m in jp2.OWN) for a, b in zip(us.roots(m), jp.roots(m), strict=True)]
    seen = {}
    for m, a, b in roots:
        if a[0] == 'trainer' and us.header[m]['obj'][a[3]['i'] - 2]['script'] < 0x4000: continue      # an object without a script of its own (ObjectEvent): what lies there is no trainer
        x, y = walk(us, a[4]), walk(jp, b[4]); n['scripts'] += 1; n['commands'] += sum(x.values())
        if set(x) != set(y): seen.setdefault(m, []).append((a[:3], sorted(set(x) - set(y), key=str)[:6], sorted(set(y) - set(x), key=str)[:6]))
    for m, l in seen.items(): ok(m in known, jp.ver, m, l[:3])
    ok(set(known) >= set(seen), jp.ver, 'scripts')
    ok(len(us.std) == len(jp.std), jp.ver, 'standard scripts')
    for i, (a, b) in enumerate(zip(us.std, jp.std)): x, y = walk(us, a), walk(jp, b); ok(set(x) == set(y), jp.ver, 'standard script', i, sorted(set(x) ^ set(y), key=str)[:6])
    p, q = us.sym['PhoneContacts'], jp.sym['PhoneContacts']
    for i in range(37):
        x, y = us.rom[p + 12 * i:][:12], jp.rom[q + 12 * i:][:12]; ok(all(x[k] == y[k] for k in (0, 1, 2, 3, 4, 8)), jp.ver, 'phone', i)
        for o in (5, 9):
            if us.rom[p + 12 * i + o] and us.far(p + 12 * i + o) in us.name: u, v = walk(us, us.far(p + 12 * i + o)), walk(jp, jp.far(q + 12 * i + o)); ok(set(u) == set(v), jp.ver, 'phone script', i, o, sorted(set(u) ^ set(v), key=str)[:6]); n['scripts'] += 1


# ---- code: the lines with a number, a constant or a flag, without text, jumps, labels, menus and the layout of the screen
TEXT = re.compile(r'(text|line|cont|para|done|prompt|page|text_\w+|sound_\w+|next|next1|scrl|INCLUDE|INCBIN|dname|li|vc_\w+|table_width|assert\w*|SECTION|MACRO|ENDM|list_start|menu_coords|dbsprite|writetext|bcd|push[co]|charmap|newcharmap|setcharmap)\b')
JUMP = re.compile(r'(jr|jp|ret|reti|call|rst|farcall|callfar|farjp|jpfar|homecall|predef|push|pop|dw|dba|ds|EXPORT|def_\w+|IF|ELSE|ENDC|DEF|\w*coord|ldcoord\w*|inc|dec|end|nop|rept|endr|for|shift)\b', re.I)
def facts(p):
    c, t = Counter(), re.sub(r'^\s*IF DEF\(_DEBUG\)\n.*?^\s*ENDC$', '', p.read_text(errors='replace'), flags=re.M | re.S) if p.is_file() else ''
    for l in t.splitlines():
        l = re.sub(r'\s+', ' ', l.split(';')[0]).strip()
        if not l or TEXT.match(l) or '"' in l or "'" in l or JUMP.match(l) or re.match(r'\.?[\w.\\@]+:*$', l): continue
        if re.match(r'ld (hl|de|bc), \.?[A-Za-z]\w*(\.\w+)*$', l) or re.search(r'SCREEN_|TEXTBOX_|TILEMAP|PRINTNUM|BUTTON_F|B_PAD_|vTiles|NAME_LENGTH|BANK\(|lb bc', l) or not re.search(r'\d|[A-Z]{3}', l): continue
        c[l.replace('ldh ', 'ld ').replace('OVERHEAD_F', 'IN_GRASS_F').replace('OBJ_FLAGS2_7_F', 'UNDER_TILES_F').replace('NUM_BOXES_JP', 'NUM_BOXES')] += 1
    return c


FOLDERS = ('engine/events', 'engine/overworld', 'engine/phone', 'engine/battle', 'engine/items', 'engine/pokemon', 'engine/tilesets', 'engine/rtc', 'data/events', 'data/items', 'data/moves', 'data/maps', 'data/wild', 'data/battle', 'data/types', 'data/phone', 'data/collision', 'data/growth_rates')
# what differs and was read: nothing on the page follows from it, or it is on the page. File: why
SEEN = {'engine/events/magikarp': 'lengths are millimetres, not feet and inches', 'engine/events/mom': 'the menu of the bank', 'engine/overworld/decorations': 'width of the menu', 'engine/battle/core': 'the layout of the screen, the bars; Lake of Rage Magikarp the same', 'engine/battle/effect_commands': 'Encore does not end when the last PP is used up by Struggle', 'engine/battle/anim_hp_bar': 'the bar',
        'engine/battle/battle_transition': 'the picture', 'engine/battle/trainer_huds': 'the picture', 'engine/battle/menu': 'the menu', 'engine/items/item_effects': 'the Heavy Ball reads the weight in 0.1 kg, not in pounds: the same steps', 'engine/items/pack': 'the bag on the screen', 'engine/items/tmhm': 'the list on the screen',
        'engine/events/bug_contest/display_stats': 'the layout of the screen', 'engine/events/bug_contest/judging': 'length of a name', 'engine/events/catch_tutorial': 'the buttons of the lesson, in the other a file of their own', 'engine/events/catch_tutorial_input': 'the same', 'engine/overworld/cmd_queue': 'a command no map uses', 'engine/overworld/landmarks': 'length of a name', 'engine/phone/phone': 'the layout of the screen', 'engine/tilesets/tileset_anims': 'a byte at the end',
        'data/wild/johto_grass': 'on the page', 'data/wild/kanto_grass': 'on the page', 'data/events/special_pointers': 'daylight saving time', 'data/events/npc_trades': 'the names are shorter'}
def code(us=ROOT / 'gsc/pokegold', jp=jp2.SRC / 'pokesilver'):
    left = Counter()
    for d in FOLDERS:
        for f in sorted({p.relative_to(r).as_posix() for r in (us, jp) for p in (r / d).rglob('*.asm')}):
            x, y = facts(us / f), facts(jp / f); n['files of code'] += 1; n['lines of code'] += sum(x.values()); left[f[:-4]] = 0
            if x != y: left[f[:-4]] = 1; k = f[:-4]; ok(k in SEEN or k.startswith(('engine/pokemon/', 'engine/rtc/')) and k not in ('engine/pokemon/breeding', 'engine/pokemon/evolve'), k, dict(x - y), dict(y - x))
    for k in SEEN: ok(left.get(k) == 1, 'nothing differs any more in', k)
    for f, rows in WEIGHT.items(): t = (jp / f).read_text(); ok(all(r in t for r in rows), f, 'reads otherwise')


# the lines the page rests on where a file differs
WEIGHT = {'engine/items/item_effects.asm': ['HeavyBallMultiplier:'], 'engine/battle/core.asm': ['cp GROUP_LAKE_OF_RAGE\n\tjr z, .Happiness', 'cp HIGH(1024)'], 'engine/events/magikarp.asm': ['CalcMagikarpLength:']}


# ---- Crystal: the text of the maps in OWN, command by command, and the machine code
GO = {'scall', 'sjump', 'iftrue', 'iffalse', 'ifequal', 'ifnotequal', 'ifgreater', 'ifless'}
def own(g):
    """every command after every label of those scripts, with its numbers, events, items, species and labels"""
    C = {}
    for f in ('event_flags', 'engine_flags', 'item_constants', 'pokemon_constants', 'script_constants', 'map_object_constants', 'trainer_constants', 'move_constants', 'music_constants', 'sfx_constants', 'sprite_data_constants'):
        p = g.src / f'constants/{f}.asm'
        if p.is_file(): C |= {k: v for k, v in consts(p).items() if k not in C}
    names = {c for c, _ in g.cmd}; number = {k: i for i, k in g.special.items()}; std = {k: i for i, p in enumerate(g.std) for k in g.name[p]}; full = lambda p: p if p < 0x4000 else p % 0x4000 + 0x4000
    for m, f in jp2.OWN.items():
        t = jp2.own(f); lab = None; at = None; place, first = {}, False
        for l in t.split('\n'):
            h = re.match(r'(\.?\w+):?:?$', l.strip()) if not l.startswith('\t') else None
            if h:
                name = h[1] if h[1][0] != '.' else f'{lab}{h[1]}'; lab = lab if h[1][0] == '.' else h[1]
                q = place.get(name, g.sym.get(name)); first = q is None; at = at if first else q; continue
            w = l.split()
            if at is None or not w: continue
            if w[0] not in names: at = None; continue         # a text, a movement, a menu, a list: the next label says where it goes on
            z = g.read(at); a = [q.strip() for q in l.split(None, 1)[1].split(',')] if len(w) > 1 else []; 
            if first and (not z or z[0] != w[0]): n['labels nothing leads to'] += 1; at = None; continue
            first = False; ok(z and (z[0] == w[0] or {z[0], w[0]} <= SHOW | {'reanchormap'}), g.ver, m, 'command', lab, l.strip(), z and z[:2])
            if not z: at = None; continue
            n['commands of maps that differ'] += 1
            for q, v in zip(a, z[1]):
                want = int(q[1:], 16) if re.fullmatch(r'\$[0-9a-fA-F]+', q) else int(q) if q.isdigit() else C.get(q)
                k = q if q[0] != '.' else f'{lab}{q}'
                if w[0] == 'special': want = number.get(q)
                elif w[0] in ('jumpstd', 'callstd'): want = std.get(q)
                elif want is None and k in g.sym: want = full(g.sym[k])
                elif want is None and re.fullmatch(r'\w*\.\w+|[A-Z][a-z]\w*', k) and isinstance(v, int) and v >= 0x4000 and w[0] in GO: place[k] = g.at(at // 0x4000, v)
                if want is not None and isinstance(v, int): ok(want == v, g.ver, m, 'argument', l.strip(), want, v); n['arguments of maps that differ'] += 1
            at = z[2]


LONG = {0x01, 0x11, 0x21, 0x31, 0x08, 0xC2, 0xC3, 0xC4, 0xCA, 0xCC, 0xCD, 0xD2, 0xD4, 0xDA, 0xDC, 0xEA, 0xFA}; HOP = {0x18, 0x20, 0x28, 0x30, 0x38}; TWO = {0x06, 0x0E, 0x16, 0x1E, 0x26, 0x2E, 0x36, 0x3E, 0x10, 0xC6, 0xCE, 0xD6, 0xDE, 0xE6, 0xEE, 0xF6, 0xFE, 0xE0, 0xF0, 0xE8, 0xF8, 0xCB} | HOP
# what the page says about chances, breeding, evolving, roaming, rods, trees, prizes and days rests on these files: every routine in them, but for those that were read
CODE = ['engine/overworld/wildmons', 'engine/overworld/time', 'engine/overworld/tile_events', 'engine/overworld/spawn_points', 'engine/overworld/warp_connection', 'engine/events/treemons', 'engine/events/fish', 'engine/events/daycare', 'engine/events/kurt', 'engine/events/fruit_trees', 'engine/events/specials', 'engine/events/happiness_egg', 'engine/events/haircut',
        'engine/events/lucky_number', 'engine/events/magikarp', 'engine/events/bug_contest/contest_2', 'engine/events/bug_contest/caught_mon', 'engine/events/bug_contest/judging', 'engine/events/celebi', 'engine/events/unown_walls', 'engine/events/mom_phone', 'engine/events/npc_trade', 'engine/events/overworld', 'engine/events/repel', 'engine/events/poisonstep',
        'engine/pokemon/breeding', 'engine/pokemon/evolve', 'engine/pokemon/move_mon_wo_mail', 'engine/pokemon/experience', 'engine/pokemon/caught_data', 'engine/pokemon/health', 'engine/items/item_effects', 'engine/items/mart', 'engine/battle/read_trainer_party', 'engine/battle/read_trainer_attributes', 'engine/battle/read_trainer_dvs', 'engine/battle/core', 'engine/battle/effect_commands']
READ = {k: why for why, l in {
    'the same steps; addresses, a text or a list of places stand in what is compared': 'BallMultiplierFunctionTable BattleCommand_Charge BattleCommand_CriticalText BattleCommand_StatDownMessage BattleCommand_StatUpMessage BattleCommand_TimeBasedHealContinue BattleCommand_TrapTarget BlueCardEffect BugContest_SetCaughtContestMon CheckBadge CheckCoinsAndCoinCase CheckMagikarpLength CoinCaseEffect ContestJudging_SecondPlaceText ContestJudging_ThirdPlaceText CutFunction DayCareAskDepositPokemon DayCareManOutside DayCareMonCompatibilityText DayCareMonPrintEmptyString DoPoisonStep DummyPredef3A_DummyFunction EscapeRopeOrDig FieldMoveFailed FinishGettingOffBike FishFunction FlyFunction GetMartDialogGroup GetMysteryGiftItem HandleWeather HatchEggs HeadbuttFromMenuScript IncompleteCopyNameFunction ItemEffects Kurt_PrintTextHowMany Kurt_PrintTextWhichApricorn MagikarpHouseSign MartTypeDialogs MomTriesToBuySomething Mom_GetScriptPointer OpenBox PokeFluteEffect PrintDayCareText RandomUnseenWildMon RockSmashFromMenuScript Script_CutFromMenu Script_FishCastRod Script_GetOffBike Script_GetOffBike_Register Script_GetOnBike Script_GetOnBike_Register Script_GotABite Script_NotEvenANibble Script_NotEvenANibble2 Script_NotEvenANibble_FallThrough Script_StrengthFromMenu Script_UseFlash Script_WaterfallFromMenu Script_WhirlpoolFromMenu Softboiled_MilkDrinkFunction StandardMart StatusHealer_Jumptable StrengthFunction SurfFunction TeleportFunction Text_GotchaMonWasCaught TradeTexts TradedForText TrainerTypes UsedSurfScript WhirlpoolFunction WinTrainerBattle WithdrawMonText _CheckBattleScene',
    'names of 5 letters': 'DayCare_InitBreeding DoNPCTrade GetTradeAttr GetTradeMonNames CheckTradeGender NameRival LoadContestantName',
    'a box holds 30, and there are nine': 'PokeBallEffect CheckPartyFullAfterContest CheckForLuckyNumberWinners',
    'millimetres, tenths of a kilogram': 'CalcMagikarpLength Magikarp_LoadFeetInchesChars PrintMagikarpLength HeavyBallMultiplier HeavyBall_GetDexEntryBank',
    'the layout of the screen': 'BattleMenu HandleScreens DrawEnemyHUD PrintPlayerHUD MoveInfoBox MoveSelectionScreen Kurt_SelectApricorn Kurt_SelectQuantity MenuHeader_Buy MenuHeader_BuySell SellMenu Diploma LoadMapTimeOfDay _DisplayUnownWords_CopyWord _DisplayUnownWords_FillAttr',
    'the Pokedex is not looked up before a prize': 'GameCornerPrizeMonCheckDex',
    'battles with a friend, and which Pokemon a Trainer sends out next': 'AddLastLinkBattleToLinkRecord DisplayLinkBattleResult ReadAndPrintLinkBattleRecord CheckPayDay ScoreMonTypeMatchups'}.items() for k in l.split()}
SHOWN = re.compile(r'(text|line|cont|para|done|prompt|text_\w+|db ["\']|dw|dba|menu_\w+|INCBIN)\b')
def routines(src=ROOT / 'gsc/pokecrystal'):
    U, J = (ROOT / p for p in ('gsc/pokemon_crystal.gbc', 'jp_src/roms/crystal-jp.gbc')); U, J = U.read_bytes(), J.read_bytes(); at = {}
    for b, a, k in re.findall(r'^(\w+):(\w{4}) (\S+)$', gzip.open(HERE / 'sym/crystal.sym.gz', 'rt').read(), re.M):
        b, a = int(b, 16), int(a, 16)
        if a < 0x8000 and '.' not in k: at[k] = a if a < 0x4000 else b * 0x4000 + a - 0x4000
    places = sorted(set(at.values())); after = dict(zip(places, places[1:])); lost = set()
    for f in CODE:
        t = (src / f'{f}.asm').read_text()
        for k, body in re.findall(r'^(\w+):+[^\n]*\n(.*?)(?=^\w+:|\Z)', t, re.M | re.S):
            if k not in at or SHOWN.match(body.strip()) or re.match(r'(jumptext|opentext|callasm|reloadmappart|special|farwritetext|writetext)', body.strip()): continue      # text, menus, lists and scripts
            p, e, pat = at[k], min(after[at[k]], (at[k] // 0x4000 + 1) * 0x4000), b''
            while p < e: c = U[p]; z = 3 if c in LONG else 2 if c in TWO else 1; pat += re.escape(U[p:p + (1 if c in LONG or c in HOP else z)]) + (b'..' if c in LONG else b'.' if c in HOP else b''); p += z
            b = at[k] // 0x4000 * 0x4000; n['routines'] += 1; n['bytes of routines'] += e - at[k]
            if not re.search(pat, J[b:b + 0x4000], re.S) and not re.search(pat, J, re.S): lost.add(k)
    ok(lost == set(READ), 'crystal-jp', 'other code', sorted(lost - set(READ)), 'the same again', sorted(set(READ) - lost))


def main():
    jp2.ready()
    for v in jp2.VERS: us, jp = Rom2(gsc_rom.US(v)), Rom2(v); tables(us, jp); scripts(us, jp)
    own(jp); routines(); code(); print('Japanese Gold, Silver and Crystal:', dict(n)); print('\n'.join(map(str, bad)) or f'all {n["checks"]} checks passed'); return bool(bad)


def revs():
    last, d = jp2.full()[:3], 0
    for ver in ('gold-jp', 'silver-jp'): now = jp2.full({ver: 0})[:3]; same = now == last; d += not same; print(ver, '1.0', 'shows the same as' if same else 'DIFFERS from', '1.1')
    return bool(d)


if __name__ == '__main__': sys.exit(revs() if sys.argv[1:] == ['revs'] else main())
