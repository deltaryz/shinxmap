"""Gen 2 progress keys. Each names a bit in the save: e<n> wEventFlags, t<n> wFruitTreeFlags (reset every day), n<n> wTradeFlags.
Things the game keeps no flag for (vending machines, prizes, weekly gifts) get x:<map>:<kind>:<what> and are listed in the build report."""
import re


def event_ids(g):
    if hasattr(g, '_ev'): return g._ev
    out, v = {}, 0
    for l in (g.src / 'constants/event_flags.asm').read_text().splitlines():
        l = l.split(';')[0]; h = re.match(r'\s*(const_def|const_next|const_skip|const)\b\s*(\S*)', l)
        if not h: continue
        if h[1] == 'const': out[h[2]] = v; v += 1
        elif h[1] == 'const_skip': v += int(h[2] or 1)
        elif h[1] == 'const_next': v = int(h[2])
        else: v = 0
    g._ev = out; g._evname = {i: n for n, i in out.items()}
    return out


TEMP = re.compile(r'EVENT_(TEMPORARY|INITIALIZED|DECO)|_MOVE_TUTOR')
STOP = re.compile(r'(end|endall|endcallback|sjump|farsjump|jumpstd|jumptext\w*)\b')


def following(lines, i):
    """setevent names reached after line i without leaving the straight path (failed gives jump away, so skip those jumps)"""
    out, seen = [], set()
    while i < len(lines) and i not in seen:
        seen.add(i); l = lines[i]
        h = re.match(r'setevent (\w+)', l)
        if h and not TEMP.search(h[1]): out.append(h[1])
        j = re.match(r'sjump (\.?\w+)', l)
        if j:
            t = [k for k, q in enumerate(lines) if re.match(re.escape(j[1]) + r':?$', q)]
            t = [k for k in t if k > i] or t
            if not t: break
            i = t[0]; continue
        if STOP.match(l): break
        i += 1
    return out


def flagkey(g, n): event_ids(g); return f'e{n}' if n in g._evname else None


# flags set before the gift or battle, or kept by the object that disappears; read by eye in both decomps
SET_BEFORE = {('ELMS_LAB', 'CYNDAQUIL'): 'GOT_CYNDAQUIL_FROM_ELM', ('ELMS_LAB', 'TOTODILE'): 'GOT_TOTODILE_FROM_ELM', ('ELMS_LAB', 'CHIKORITA'): 'GOT_CHIKORITA_FROM_ELM',
              ('TIN_TOWER_ROOF', 'HO_OH'): 'FOUGHT_HO_OH', ('WHIRL_ISLAND_LUGIA_CHAMBER', 'LUGIA'): 'FOUGHT_LUGIA', ('RADIO_TOWER_5F', 'BASEMENT_KEY'): 'BEAT_ROCKET_EXECUTIVEM_3',
              ('RADIO_TOWER_2F', 'BLUE_CARD'): 'MET_BUENA', ('CIANWOOD_CITY', 'MYSTICALMAN'): 'FOUGHT_EUSINE'}
OBJECT = {('LAKE_OF_RAGE', 'GYARADOS'), ('LAKE_OF_RAGE', 'RED_SCALE'), ('TEAM_ROCKET_BASE_B2F', 'ELECTRODE'), ('DRAGONS_DEN_B1F', 'DRAGON_FANG')}
NONE = {('AZALEA_TOWN', 'GS_BALL')}                          # the setevent after it is about someone else


def special(g, m, t, what, o):
    ev = event_ids(g)
    if (m, what) in SET_BEFORE:
        n = 'EVENT_' + SET_BEFORE[m, what]; assert re.search(rf'^setevent {n}$', t, re.M), (m, what); return f'e{ev[n]}'
    if (m, what) in OBJECT: k = flagkey(g, o['flag']); assert k, (m, what); return k
    if (m, what) in NONE: return f'x:{m}:item:{what}'
    h = m == 'TEAM_ROCKET_BASE_B1F' and re.search(r'setevent (EVENT_(?:SECURITY_CAMERA|EXPLODING_TRAP)_\d+)', t)
    return f'e{ev[h[1]]}' if h else None


def fightkey(g, m, t, team, o):
    L, name = t.split('\n'), {v: k for k, v in g.trid.items()}[team]
    k = special(g, m, t, name[0], o)
    if k: return k
    i = next(i for i, l in enumerate(L) if re.match(rf'loadtrainer\s+{name[0]},\s*{name[1]}\b', l))
    f = [e for e in following(L, i + 1) if '_BEAT_' in e]
    return f'e{event_ids(g)[f[0]]}' if f else f'x:{m}:battle:{name[0]}'


def giftkey(g, m, t, at, what, o, kind):
    k = special(g, m, t, what, o)
    if k: return k
    L = t.split('\n'); i = t[:at].count('\n')
    f = [e for e in following(L, i + 1) if '_BEAT_' not in e]
    return f'e{event_ids(g)[f[0]]}' if f else f'x:{m}:{kind}:{what}'
