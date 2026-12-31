"""site/shared/saves.json: which progress keys a save file can answer, per view. Run after build.py; needs only site/*/data and the decomps.

  k     keys a set bit in the save proves           need  extra conditions: another key, b<offset>=<value> or b<offset>>=<value>
  hof   keys proved by the Hall of Fame (the Elite Four's own flags are cleared after every run)
  maps  Gen 2: "group.number" -> map constant
  is    keys proved by a value instead of a bit: the Red and Blue starter; Crystal's rematches (r2:<key> ...), see again()
  s<n> is a bit counted from wStatusFlags1 (Gen 1's rods, the drink of the Saffron guards)
  alt   {key: [[keys], ...]} all of one group ticked count as the key itself (altOn() in mech.js)
  lab   Gen 1: {gave, room, of} for the Pokemon from the three fossils, proved by an item that is gone, see lab() here and revived() in sav.js
  or    {key: [flags]} one set bit proves the key too: an open door proves its Card Key
  no    {key: flag} proved by a bit that is off: on from the start of the game, cleared by the event. Both from mechanics.py
  n     the lists behind the numbers in the menu:  i, t  items and trainers a player can tick on the site
        e     events, on the site and after an import alike
        I, T  after an import: everything the save can prove ("a|b": either one)   xi, xt  no dependable flag: counted only when ticked

Keys left out, because their bit does not mean "done": see SKIP. Everything else on the maps without a flag is x:... or t<n>."""
import gzip
import json
import re
from pathlib import Path

from pack import pack

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SITE = HERE / 'site'


def consts(p):
    out, v = {}, 0
    num = lambda s: int(s.replace('$', '0x'), 0) if s else 1
    for l in p.read_text().splitlines():
        h = re.match(r'\s*(const_def|const_next|const_skip|const)\b\s*(\S*)', l.split(';')[0])
        if not h: continue
        if h[1] == 'const': out[h[2]] = v; v += 1
        elif h[1] == 'const_skip': v += num(h[2])
        elif h[1] == 'const_next': v = num(h[2])
        else: v = 0
    return out


MADE = {}                                                   # key -> map file that is not stored as such: the Japanese games (jp.py)
def read(gen, key): return MADE.get(key) or json.loads((SITE / gen / 'data' / f'{key}.json').read_text())


def view(gen, key):
    keys = []
    for m in read(gen, key)['maps'].values():
        vi = [k for i, k in zip(m['vi'], m.get('vk') or []) if i[2] != 'NO_ITEM']      # Blue's House: Daisy and the map on the table are people to the game
        keys += vi + (m.get('hk') or []) + (m.get('xk') or []) + [t.get('k') for t in m['tr'] + m.get('pm', []) + m.get('td', [])]
        keys += [q['k'] for f in ('lk', 'ev') for q in m.get(f, []) if q.get('k')]      # locks and events (mechanics.py)
    return sorted({k for k in keys if k}, key=lambda k: (k[0], int(k[1:]) if k[1:].isdigit() else 0, k))


def things(gen, key):
    """[(key, item, where it comes from, map)], [(key, name, map)]"""
    items, trainers = {}, {}
    for m in read(gen, key)['maps'].values():
        for a, b in (('vi', 'vk'), ('hi', 'hk')):
            for x, k in zip(m[a], m.get(b) or []):
                if x[2] != 'NO_ITEM': items.setdefault(k, (x[2], a, m['n']))
        for x, k in zip(m.get('xt') or [], m.get('xk') or []):
            if x[0] != 'tree': items.setdefault(k, (str(x[3]), x[0], m['n']))
        for t in m['tr']: trainers.setdefault(t.get('k'), (f"{t['c']} {t.get('n') or ''}".strip(), m['n']))
        for t in m.get('pm', []) + m.get('td', []): assert t['k'] not in items and t['k'] not in trainers            # Pokemon count under Seen and Caught
    return items, trainers


def tally(items, trainers, tell, hof, why, only_ticked=(), never=()):
    """why(key, name, kind) -> None when a player should tick it, else (reason, counted after an import)"""
    n = dict(i=[], t=[], I=[], T=[], xi=[], xt=[]); out = []
    for k, (name, kind, at) in items.items():
        r = why(k, name, kind)
        if r is None: n['i'].append(k)
        else: out.append(dict(key=k, name=name, map=at, reason=r[0], after_import='yes' if r[1] and k in tell and k not in only_ticked else 'only when ticked' if r[1] else 'no'))
        if r is None or r[1]: (n['I'] if k in tell and k not in only_ticked else n['xi']).append(k)
    for k, (name, at) in trainers.items():
        if k in never: out.append(dict(key=k, name=name, map=at, reason=never[k], after_import='no')); continue
        n['t'].append(k); ok = k in tell or k in hof; n['T' if ok else 'xt'].append(k)
        if not ok: out.append(dict(key=k, name=name, map=at, reason='trainer without a dependable flag; counts before an import', after_import='only when ticked'))
    return n, out


GYM1 = ('EVENT_GOT_TM34', 'EVENT_GOT_TM11', 'EVENT_GOT_TM24', 'EVENT_GOT_TM21', 'EVENT_GOT_TM06', 'EVENT_GOT_TM46', 'EVENT_GOT_TM38', 'EVENT_GOT_TM27')
CONST = {"Oak's Parcel": 'OAKS_PARCEL', 'S.S. Ticket': 'S_S_TICKET', 'Exp.All': 'EXP_ALL', 'Pok\u00e9 Flute': 'POKE_FLUTE'}


def lab(g, ev, keys):
    """The lab on Cinnabar Island clears its flags when it hands a Pokemon over. But a fossil that was given and is gone can only have become one: checked here in the scripts"""
    read = lambda f: re.sub(r'[ \t]*;.*', '', (g.src / f).read_text()); const = lambda f, n: only(re.findall(rf'^\s*const {n}\s*; \$(\w\w)', (g.src / f).read_text(), re.M))
    def only(l): assert len(l) == 1, l; return l[0]
    pocket = dict((b, a) for a, b in re.findall(r'dbit (\w+)\s*; (\w+)', (g.src / 'data/items/key_items.asm').read_text())); of = {}
    for item, mon, dex in (('DOME_FOSSIL', 'KABUTO', 140), ('HELIX_FOSSIL', 'OMANYTE', 138), ('OLD_AMBER', 'AERODACTYL', 142)):      # the pair of Mt Moon first
        k = f'x:CINNABAR_LAB_FOSSIL_ROOM:gift:{mon}'; assert k in keys and pocket[item] == 'TRUE', item      # a key item: no toss, no sale
        t = only([q for q in map(lambda p: read(p.relative_to(g.src)), sorted((g.src / 'scripts').glob('*.asm'))) if f'SetEvent EVENT_GOT_{item}\n' in q])
        assert re.search(rf'lb bc, {item}, 1\n\s*call GiveItem\n\s*j[rp] nc, \S+\n(?:(?!SetEvent|GiveItem)[\s\S])*SetEvent EVENT_GOT_{item}\n', t), item      # the flag only with the item
        of[k] = [f"e{ev['EVENT_GOT_' + item]}", int(const('constants/item_constants.asm', item), 16), int(const('constants/pokemon_constants.asm', mon), 16), dex]
    t = read('scripts/CinnabarLabFossilRoom.asm'); assert re.search(r'call GivePokemon\n\s*jr nc, \.done\n\s*ResetEvents EVENT_GAVE_FOSSIL_TO_LAB,', t)      # no room: the lab keeps it
    room = re.findall(r'^\s*map_const\s+(\w+)', (g.src / 'constants/map_constants.asm').read_text(), re.M).index('CINNABAR_LAB_FOSSIL_ROOM')
    return {'gave': f"e{ev['EVENT_GAVE_FOSSIL_TO_LAB']}", 'room': room, 'of': of}


def gen1(key, src):
    import gen1_track
    class G: pass
    g = G(); g.src = ROOT / src
    ev, tg = gen1_track.consts(g, 'event_constants.asm'), gen1_track.consts(g, 'toggle_constants.asm')
    keys = view('gen1', key); e, o = (lambda n: f'e{ev[n]}'), (lambda n: f'o{tg[n]}')
    # hidden from the start, shown by a script, hidden again when taken: the bit alone says nothing
    need = {o('TOGGLE_ROCKET_HIDEOUT_B4F_ITEM_4'): [e('EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI')], o('TOGGLE_ROCKET_HIDEOUT_B4F_ITEM_5'): [e('EVENT_ROCKET_DROPPED_LIFT_KEY')],
            o('TOGGLE_SS_ANNE_2F_RIVAL'): [f'b{0x25A3 + 0xD665 - 0xD2F7}=4']}                            # wSSAnne2FCurScript == SCRIPT_SSANNE2F_NOOP
    states = re.findall(r'toggle_object_state\s+\S+,\s*(\w+)', (g.src / 'data/maps/toggleable_objects.asm').read_text())
    off = {k for k in keys if k[0] == 'o' and states[int(k[1:])] == 'OFF'}; assert off == set(need), (key, off ^ set(need))
    hof = [e(f'EVENT_BEAT_{r}_ROOM_TRAINER_0') for r in ('LORELEIS', 'BRUNOS', 'AGATHAS', 'LANCES')] + [e('EVENT_BEAT_CHAMPION_RIVAL')]
    skip = {k: 'Elite Four: cleared after every run, taken from the Hall of Fame instead' for k in hof}; assert set(skip) <= set(keys)
    fossils = lab(g, ev, keys); skip |= {k: 'no flag, but the fossil is gone' if k in fossils['of'] else 'no flag' for k in keys if k[0] == 'x'}
    ball = [] if key in ('y', 'yj') else ['CHARMANDER', 'SQUIRTLE', 'BULBASAUR']; ids = dict(re.findall(r'^\s*const (\w+)\s*; \$(\w\w)', (g.src / 'constants/pokemon_constants.asm').read_text(), re.M))
    starter = {f'x:OAKS_LAB:gift:{n}': [f'b{0x29C3}={int(ids[n], 16)}'] for n in ball}; assert set(starter) <= set(keys)            # wPlayerStarter
    pocket = {b for a, b in re.findall(r'dbit (\w+)\s*; (\w+)', (g.src / 'data/items/key_items.asm').read_text()) if a == 'TRUE'}; gym = {e(n) for n in GYM1}
    def why(k, name, kind):
        if re.match(r'HM\d\d', name): return ('HM', True)
        if CONST.get(name, name.upper().replace(' ', '_')) in pocket - {'DOME_FOSSIL', 'HELIX_FOSSIL'}: return ('key item', True)      # the choice in Mt Moon counts as an item
        if k in gym: return ('handed over by the Gym Leader after the battle', True)
    items, trainers = things('gen1', key); tell = set(keys) - set(skip)
    n, out = tally(items, trainers, tell, hof, why)
    dome, helix = e('EVENT_GOT_DOME_FOSSIL'), e('EVENT_GOT_HELIX_FOSSIL')
    for l in (n['i'], n['I']): l.remove(helix); l[l.index(dome)] = f'{dome}|{helix}'            # you get one of the two
    for c in read('gen1', key)['ch']:                          # so with two hidden coins on one flag; a save tells of neither
        k = [q for o in c['o'] for q in o['k'] if ':hidden:' in q]
        if k:
            for l in (n['i'], n['xi']): l[l.index(k[0])] = '|'.join(k); l.remove(k[1])
    return {'k': [k for k in keys if k not in skip], 'need': need, 'hof': hof, 'is': starter, 'lab': fossils, 'n': n}, skip, out


RESETS = {'MOUNT_MOON_SQUARE_HIDDEN_MOON_STONE': 'comes back every week'}


ONCE = {'x:MR_POKEMONS_HOUSE:item:EXP_SHARE'}                    # one time, but the game keeps no flag
SCENE = {'x:ELMS_LAB:item:POTION': "handed over by Elm's aide at the door", 'x:ELMS_LAB:item:POKE_BALL': "handed over by Elm's aide at the door"}
GYM = {f'GOT_TM{n}' for n in ('31_MUD_SLAP', '49_FURY_CUTTER', '45_ATTRACT', '30_SHADOW_BALL', '01_DYNAMICPUNCH', '23_IRON_TAIL', '16_ICY_WIND', '24_DRAGONBREATH', '19_GIGA_DRAIN', '06_TOXIC')}


def item_names(src):
    """names of everything in the Key Items pocket"""
    names = re.findall(r'^\s*li "([^"]*)"', (src / 'data/items/names.asm').read_text(), re.M); pocket = re.findall(r'^\s*item_attribute .*?,\s*(KEY_ITEM|ITEM|BALL|TM_HM),', (src / 'data/items/attributes.asm').read_text(), re.M)
    out = {n.replace('#', 'POKé').upper().replace(' ', '') for n, q in zip(names, pocket) if q == 'KEY_ITEM'} - {'?', 'TERU-SAMA'}
    assert {'BICYCLE', 'GSBALL' if 'crystal' in src.name else 'SILVERWING', 'SQUIRTBOTTLE'} <= out, out; return out


def again(src, key):
    """Crystal counts the won phone battles per trainer: 1 after the first team again, 2 after the next one ... so n proves teams 2 to n.
    The last team leaves the count alone, and Gold and Silver keep no count: those stay with the player.
    The places are those of the English save, also for the Japanese game: site/shared/sav.js knows where its save has them."""
    maps = read('gen2', key)['maps'].values(); out = {}
    syms = {n: int(a, 16) for a, n in re.findall(r'^\S+:(\w{4}) (w\w+)$', gzip.open(HERE / 'sym/crystal.sym.gz', 'rt').read(), re.M)}
    found = [t for m in maps for t in m['tr'] if any(q['t'] == 'Phone rematch' for q in t.get('re', []))]
    for t in found:
        w = f"w{t['n'].title()}FightCount"; f = [x for x in (p.read_text() for p in sorted(src.glob('maps/*.asm'))) if f'readmem {w}' in x]; assert len(f) == 1, w
        b = f[0][f[0].index(f'readmem {w}'):]; b = b[:re.search(r'^\w+:', b, re.M).start()]
        fights = re.findall(r'^\.LoadFight(\d):\n\tloadtrainer \w+, (\w+)\n\tstartbattle\n\treloadmapafterbattle\n((?:\tloadmem \w+, \d+\n)?)', b, re.M)
        assert [int(q[0]) for q in fights] == list(range(len(t['re']) + 1)) and re.findall(r'loadmem (\w+), (\d+)', b) == [(w, str(i + 1)) for i in range(len(t['re']))], w
        assert [int(q) for q in re.findall(r'ifequal (\d), \.(?:Load)?Fight\1', b)] == list(range(len(t['re']), -1, -1)), w
        off = 0x2009 + syms[w] - syms['wPlayerData']; assert syms['wPlayerData'] < syms[w] < syms['wPlayerDataEnd']
        for i in range(2, len(t['re']) + 1): out[f"r{i}:{t['k']}"] = [f'b{off}>={i}']
    assert len(found) == 24, len(found); return out


def gen2(key, src):
    src = ROOT / 'gsc' / src; ev = consts(src / 'constants/event_flags.asm'); inv = {f'e{i}': n for n, i in ev.items()}
    keys = view('gen2', key); cleared = {}
    for f in (*src.glob('maps/*.asm'), *src.glob('engine/**/*.asm')):
        for n in re.findall(r'^\s*clearevent (\w+)', f.read_text(), re.M): cleared.setdefault(n, set()).add(f.stem)
    init = set(re.findall(r'setevent (\w+)', re.split(r'InitializeEventsScript:+', (src / 'engine/events/std_scripts.asm').read_text())[1].split('endcallback')[0]))
    need, hof, skip = {}, [], {}
    for k in keys:
        n = inv.get(k)
        if k[0] in 'xt': skip[k] = 'no flag' if k[0] == 'x' else 'grows back every day'
        elif n == 'EVENT_FOUND_MACHINE_PART_IN_CERULEAN_GYM': need[k] = [f'e{ev["EVENT_MET_MANAGER_AT_POWER_PLANT"]}']     # set at the start of the game, cleared when the part goes missing
        elif n in cleared or n in init:
            if re.match(r'EVENT_BEAT_(ELITE_4|CHAMPION)_', n): hof.append(k); skip[k] = 'Elite Four'
            elif cleared.get(n, set()) <= {'OlivinePort', 'VermilionPort'} and n not in init: skip[k] = 'rematch on every S.S. Aqua trip'
            elif n[6:] in RESETS: skip[k] = RESETS[n[6:]]
            else: raise AssertionError((key, k, n, cleared.get(n), n in init))
    assert len(hof) == 5
    groups, g, m = {}, 0, 0
    for l in (src / 'constants/map_constants.asm').read_text().split('const_def', 1)[1].splitlines():
        h = re.match(r'\s*(newgroup|map_const)\s+(\w+)', l)
        if h and h[1] == 'newgroup': g += 1; m = 0
        elif h: m += 1; groups[f'{g}.{m}'] = h[2]
    items, trainers = things('gen2', key); tell = set(keys) - set(skip); names = item_names(src)
    def why(k, name, kind):
        if k in skip and k[0] == 'e': return (skip[k], False)
        if re.match(r'HM\d\d', name): return ('HM', True)
        if name.upper().replace(' ', '') in names: return ('key item', True)
        if k in SCENE: return (SCENE[k], True)
        if inv.get(k, '')[6:] in GYM: return ('handed over by the Gym Leader after the battle', True)
        if inv.get(k) == 'EVENT_GOT_METAL_COAT_FROM_GRANDPA_ON_SS_AQUA': return ('handed over in the S.S. Aqua scene', True)
        if k[0] == 'x' and k not in ONCE: return ('shop, prize, or can be had again', False)
    ball = {f'e{ev[n]}' for n in ['EVENT_GOT_GS_BALL_FROM_GOLDENROD_POKEMON_CENTER'] if n in ev}
    n, out = tally(items, trainers, tell, hof, why, only_ticked=ball, never={'x:TRAINER_HOUSE_B1F:battle:CAL': 'one battle every day'})
    return {'k': [k for k in keys if k not in skip], 'need': need, 'hof': hof, 'is': again(src, key) if key in ('c', 'cj') else {}, 'maps': groups, 'n': n}, skip, out


def whole(f, key, src):
    import mechanics
    out, rep, left = f(key, src); more = mechanics.make(key, read(f'gen{mechanics.FILES[key][0]}', key)); out['n']['e'] = [q['k'] for i in more.d['maps'] for q in more.out.get(i, {}).get('ev', [])]
    return out | {'or': more.proof, 'no': more.cleared, 'alt': more.alt}, rep, left


def main():
    import sys
    sys.path.insert(0, str(HERE)); sys.path.insert(0, str(ROOT / 'old-renderer'))
    out, rep, left = {}, {}, {}
    for key, f, src in (('rb', gen1, 'pokered'), ('y', gen1, 'pokeyellow'), ('gs', gen2, 'pokegold'), ('c', gen2, 'pokecrystal')):
        out[key], rep[key], left[key] = whole(f, key, src); n = out[key]['n']
        why = {}
        for k, w in rep[key].items(): why.setdefault(w, []).append(k)
        print(key, len(out[key]['k']), 'keys,', len(out[key]['need']), 'with a condition; left out:', {w: len(l) for w, l in why.items()}); print('   on the site: items', len(n['i']), 'trainers', len(n['t']), '| after an import: items', len(n['I']), 'trainers', len(n['T']), '| only when ticked:', n['xi'], len(n['xt']))
        assert not any(len(l) != len(set(l)) for l in n.values())
    (SITE / 'shared/saves.json').write_text(json.dumps(out, separators=(',', ':'))); pack(SITE / 'shared/saves.json')
    (HERE / 'saves_report.json').write_text(json.dumps({'not_from_a_save': rep, 'left_out_of_the_count': left}, indent=1))


if __name__ == '__main__': main()
