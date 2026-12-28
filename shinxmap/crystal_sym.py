"""The symbol file of the Japanese Crystal, sym/crystal-jp.sym.gz: no disassembly of that game has one, so it is made here from delta's ROM and the symbols of the US game.

    python3 crystal_sym.py            # write it; prints where the scripts part
    python3 crystal_sym.py check      # only compare, exit 1 on a difference

A place gets the name of the US game when it is the same thing: a table with the same bytes that stands in the ROM once (SAME), a list of pointers that lead to the same bytes (LISTS), a tile set or special by its number, and the scripts by walking both games side by side
from the same person, sign, square, scene and callback, command by command. Where one goes its own way the walk ends; the page reads those maps from another text (OWN in jp2.py), whose labels are laid on the ROM by lay(). jp2_check.py proves the result."""
import gzip, hashlib, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'tests/audit'))
from rom2 import ROOT, Rom2

ROM = ROOT / 'jp_src/roms/crystal-jp.gbc'; SHA = '95127b901bbce2407daf43cce9f45d4c27ef635d'; OUT = HERE / 'sym/crystal-jp.sym.gz'
# label: bytes that have to be the same. All of it is compared by jp2_check.py; here enough to find it
SAME = dict(Moves=1757, ItemAttributes=1785, CollisionPermissionTable=256, MapGroupRoofs=27, Roofs=720, TilesetBGPalette=320, RoofPals=216, PredefPals=512, MapGroupRoofSGBPalInds=27, MapObjectPals=64, TilesetJohtoPalMap=112, PokeComPalette=64, BattleTowerInsidePalette=64, IcePathPalette=64, HousePalette=64, RadioTowerPalette=64,
            RoamMaps=95, ContestMons=45, FruitTreeItems=30, TMHMMoves=57, BaseData=17, GrassMonProbTable=14, WaterMonProbTable=6, TimeFishGroups=88, JohtoGrassWildMons=47, KantoGrassWildMons=47, SwarmGrassWildMons=47, JohtoWaterWildMons=9, KantoWaterWildMons=9, TreeMonMaps=30, RockMonMaps=12,
            RooftopSaleMart1=16, RooftopSaleMart2=16, BuenaPrizeItems=18, BargainShopData=16, HappinessChanges=54, ApricornBalls=14, BoulderSpriteGFX=64, RockSpriteGFX=64, PokeBallSpriteGFX=64, LavaBubbleTileFrames=64, ForestTreeLeftFrames=32, ForestTreeRightFrames=16, SpawnPoints=16)
SAME |= {'AnimateWaterTile.WaterTileFrames': 64, 'AnimateFlowerTile.FlowerTileFrames': 64, 'AnimateTowerPillarTile.TowerPillarTileFrameOffsets': 8}
# lists of pointers in one bank: how many, from one to the next, where in it, bytes to compare at the end of each
LISTS = dict(EvosAttacksPointers=(251, 2, 0, 3), Marts=(34, 2, 0, 3), TreeMons=(8, 2, 0, 6), FishGroups=(13, 7, 1, 6), EnvironmentColorsPointers=(8, 2, 0, 20)); LISTS['AnimateFountainTile.FountainTileFramePointers'] = (8, 2, 0, 16)
FIXED = dict(MapGroupPointers=0x94000, StdScripts=0xBC000, SpecialsPointers=0xC029)      # the same place in both


def spots(b, r, lo=0, hi=None):
    out = []; p = r.find(b, lo, hi or len(r))
    while p >= 0: out.append(p); p = r.find(b, p + 1, hi or len(r))
    return out


def tables(u):
    J = ROM.read_bytes(); assert hashlib.sha1(J).hexdigest() == SHA; U, S, N = u.rom, u.sym, {}
    for k, n in SAME.items():
        l = spots(U[S[k]:][:n], J); l = [p for p in l if p // 0x4000 == S[k] // 0x4000] if len(l) > 1 else l
        assert len(l) == 1, (k, list(map(hex, l))); N[k] = l[0]
    w = lambda r, p: r[p] | r[p + 1] << 8; here = lambda p, a: a if a < 0x4000 else p // 0x4000 * 0x4000 + a - 0x4000; far = lambda r, p: here(r[p] * 0x4000, w(r, p + 1))
    for k, (n, step, off, z) in LISTS.items():
        b = S[k] // 0x4000 * 0x4000; want = [U[here(b, w(U, S[k] + step * i + off)):][:z] for i in range(n)]
        l = [p for p in range(b, b + 0x4000 - n * step) if all(0x4000 <= w(J, p + step * i + off) < 0x8000 and J[here(b, w(J, p + step * i + off)):][:z] == want[i] for i in range(n))]
        assert len(l) == 1, (k, l); N[k] = l[0]
        if step == 2:                                       # and the names of what it points to
            for i in range(n):
                for q in u.name[here(b, w(U, S[k] + 2 * i))]: N.setdefault(q, here(b, w(J, N[k] + 2 * i)))
    for k, p in FIXED.items(): N[k] = p; assert S[k] == p, k
    # single ones, each by what it is
    b = S['Tilesets']; l = [p for p in range(b // 0x4000 * 0x4000, (b // 0x4000 + 1) * 0x4000 - 33 * 15) if all(J[p + 15 * i + 3] < 128 and J[far(J, p + 15 * i + 3):][:64] == U[far(U, b + 15 * i + 3):][:64] for i in range(33))]; assert len(l) == 1, l; N['Tilesets'] = l[0]
    p = S['PhoneContacts']; l = [q for q in range(p // 0x4000 * 0x4000, (p // 0x4000 + 1) * 0x4000 - 37 * 12) if all(J[q + 12 * i + k] == U[p + 12 * i + k] for i in range(37) for k in (0, 1, 2, 3, 4, 8))]; assert len(l) == 1, l; N['PhoneContacts'] = l[0]
    p = N['SwarmGrassWildMons']
    while J[p] != 255: p += 47
    N['SwarmWaterWildMons'] = p + 1; assert J[p + 1] == U[S['SwarmWaterWildMons']] == 255
    N['GetTreeMons'] = N['TreeMons'] - (S['TreeMons'] - S['GetTreeMons']); assert J[N['GetTreeMons']:][:10] == U[S['GetTreeMons']:][:10]
    N['MansionPalette2'] = N['MansionPalette1'] = next(p for p in spots(U[S['MansionPalette1']:][:64], J) if p // 0x4000 == S['MansionPalette1'] // 0x4000); N['MansionPalette2'] += S['MansionPalette2'] - S['MansionPalette1']; assert J[N['MansionPalette2']:][:8] == U[S['MansionPalette2']:][:8]
    p = U.index(255, u.group(1)); team = U[U.index(0x50, u.group(1)):p + 1]; a, = spots(team, J); b = a // 0x4000 * 0x4000      # Falkner's team after his name
    l = [p for p in range(b, b + 0x4000 - 134) if 0 < a - here(b, w(J, p)) < 8 and w(J, p + 2) > w(J, p)]; assert len(l) == 1, l; N['TrainerGroups'] = l[0]
    give = lambda r, p, z: [r[p + z * i + k] for i in range(7) for k in (0, 1, 2)]; b = S['NPCTrades'] // 0x4000 * 0x4000; l = [p for p in range(b, b + 0x3F00) if give(J, p, 16) == give(U, S['NPCTrades'], 32)]; assert len(l) == 1, l; N['NPCTrades'] = l[0]
    for i in range(len(u.std)):
        for q in u.name[far(U, S['StdScripts'] + 3 * i)]: N.setdefault(q, far(J, FIXED['StdScripts'] + 3 * i))
    for i in range(max(u.special) + 1):
        for q in u.name[far(U, S['SpecialsPointers'] + 3 * i)]: N.setdefault(q, far(J, FIXED['SpecialsPointers'] + 3 * i))
        for q in u.name[S['SpecialsPointers'] + 3 * i]: N.setdefault(q, FIXED['SpecialsPointers'] + 3 * i)
    # what moves on the tiles: the routines, by their places in the lists of the tile sets
    bank = S['_AnimateTileset'] // 0x4000 * 0x4000; N['_AnimateTileset'], = spots(U[S['_AnimateTileset'] + 12:][:12], J, bank, bank + 0x4000); N['_AnimateTileset'] -= 12
    for i in range(33):
        p, q = here(bank, w(U, S['Tilesets'] + 15 * i + 9)), here(bank, w(J, N['Tilesets'] + 15 * i + 9))
        for _ in range(40):
            assert w(U, p) == w(J, q) or w(U, p) not in range(0x8000, 0xA000), i; a, c = here(bank, w(U, p + 2)), here(bank, w(J, q + 2))
            for n in u.name[a]: assert N.setdefault(n, c) == c, n
            if any(n == 'DoneTileAnimation' for n in u.name[a]): break
            p += 4; q += 4
        else: raise AssertionError(i)
    return N


def lines(N): return [f'{p // 0x4000:02x}:{p if p < 0x4000 else p % 0x4000 + 0x4000:04x} {k}\n' for k, p in sorted(N.items(), key=lambda q: (q[1], q[0]))]


# commands whose argument leads to more script, and which one it is
GO = {'scall': 0, 'sjump': 0, 'iftrue': 0, 'iffalse': 0, 'ifequal': 1, 'ifnotequal': 1, 'ifgreater': 1, 'ifless': 1, 'sdefer': 0}
FAR = {'farscall', 'farsjump'}
LAST = {'end', 'endall', 'endcallback', 'sjump', 'farsjump', 'jumpstd', 'jumptext', 'jumptextfaceplayer', 'farjumptext', 'fruittree', 'describedecoration', 'memjump', 'reloadend', 'halloffame', 'credits', 'stopandsjump'}


ALIKE = {'farwritetext': 'writetext', 'farjumptext': 'jumptext', 'getlandmarkname': 'getstring', 'gettrainerclassname': 'getstring'}
MOBILE = 160                                                # special CheckMobileAdapterStatusSpecial: is a Mobile Adapter there
def meet(u, j, a, b):
    """where both go on together: the US game asks something more (a prize in the Pokedex, a button), or the Japanese one asks for the Mobile Adapter, and without one goes on like the US game"""
    y = j.read(b)
    if y and y[0] == 'special' and y[1] == [MOBILE]:
        n, v, z = j.read(y[2]); assert n in ('iftrue', 'iffalse'), hex(b); return a, z if n == 'iftrue' else j.at(b // 0x4000, v[0])
    for g, p, q, mine in ((u, a, y, 1), (j, b, u.read(a), 0)):
        for _ in range(2):
            x = g.read(p)
            if not x or x[0] not in ('setval', 'special', 'waitbutton'): break
            p = x[2]; x = g.read(p)
            if x and q and ALIKE.get(x[0], x[0]) == ALIKE.get(q[0], q[0]): return (p, b) if mine else (a, p)


def pair(u, j, roots, N, apart):
    """walks the same script in both; N takes the names, apart what is another one: [(name of the place, US command, Japanese command)]"""
    todo, seen = list(roots), set()
    while todo:
        a, b = todo.pop()
        if (a, b) in seen: continue
        seen.add((a, b))
        for n in u.name[a]: N.setdefault(n, b)
        x, y = (g.read(p) if p < len(g.rom) else None for g, p in ((u, a), (j, b)))
        if not x or not y or ALIKE.get(x[0], x[0]) != ALIKE.get(y[0], y[0]):
            if x and y and (more := meet(u, j, a, b)): todo.append(more); apart.append(('goes on', u.name.get(a), hex(a), hex(b), x[:2], y[:2])); continue
            apart.append((u.name.get(a), hex(a), hex(b), x and x[:2], y and y[:2])); continue
        n, v, z = x
        if n in GO: i = GO[n]; todo.append((u.at(a // 0x4000, v[i]), j.at(b // 0x4000, y[1][i])))
        if n in FAR: p, q = v[0], y[1][0]; todo.append((u.at(p[0], p[1] | p[2] << 8), j.at(q[0], q[1] | q[2] << 8)))
        if n not in LAST: todo.append((z, y[2]))
    return seen


def roots(u, j, m, N):
    """the pairs of scripts of a map with the same people, signs and squares in both; the names of its tables"""
    a, b = u.header[m], j.header[m]; out = []
    for k in ('scene',): out += list(zip(a[k], b[k])) if len(a[k]) == len(b[k]) else []
    if len(a['call']) == len(b['call']): out += [(x[1], y[1]) for x, y in zip(a['call'], b['call'])]
    for k in ('coord', 'bg', 'obj'):
        for x, y in zip(a[k], b[k]) if len(a[k]) == len(b[k]) else ():
            p, q = x['script'], y['script']; kind = x.get('kind', x.get('type'))
            for n in u.name[p]: N.setdefault(n, q)
            if k == 'coord' or k == 'bg' and kind < 5 or k == 'obj' and kind == 0: out.append((p, q))
            elif k == 'bg' and kind < 7: out.append((u.ptr(p + 2), j.ptr(q + 2)))
            elif k == 'obj' and kind == 2 and p >= 0x4000: out.append((u.ptr(p + 10), j.ptr(q + 10)))
    return out


def make(say=None):
    u = Rom2('crystal'); N = tables(u); j = Rom2('crystal-jp', lines(N)); apart = []; r = []; own = []
    for i in range(len(u.std)): r.append((u.std[i], j.std[i]))
    p, q = u.sym['PhoneContacts'], j.sym['PhoneContacts']
    for i in range(37):
        for o in (5, 9):
            if u.rom[p + 12 * i + o] and j.rom[q + 12 * i + o]: r.append((u.far(p + 12 * i + o), j.far(q + 12 * i + o)))
    for m, (g, n) in u.maps.items():
        for x, y in zip((7, 9), ('scripts', 'events')):
            a, b = ((lambda e: k.at(k.header[m]['bank'], k.w(e + x)))(k.at(k.rom[k.header[m]['at']], k.w(k.header[m]['at'] + 3))) for k in (u, j))
            for l in u.name[a]: N[l] = b
        r += roots(u, j, m, N)
        if any(len(u.header[m][k]) != len(j.header[m][k]) for k in ('scene', 'call', 'coord', 'bg', 'obj')): own.append(m)
    pair(u, j, r, N, apart)
    if say is not None: say += [own, apart]
    from jp2 import OWN, lay
    for m in OWN: lay(j, m, N)
    return N


def memory():
    """{name: address} in the memory of the Japanese game: what the same instructions there load and store. Of a name no instruction tells, the shift its neighbours on both sides share. For tests/emu/jp_saves2.py"""
    U, J = (ROOT / 'gsc/pokemon_crystal.gbc').read_bytes(), ROM.read_bytes(); S = {n: int(a, 16) for a, n in re.findall(r'^\S+:(\w{4}) (w\w+)$', gzip.open(HERE / 'sym/crystal.sym.gz', 'rt').read(), re.M) if 0xC000 <= int(a, 16) < 0xE000}
    votes = {}; known = set(S.values()); assert hashlib.sha1(J).hexdigest() == SHA
    for bank in range(128):
        u, j = U[bank * 0x4000:][:0x4000], J[bank * 0x4000:][:0x4000]
        for h in re.finditer(rb'(?=[\x21\x01\x11\xfa\xea](.[\xc0-\xdf]))', u, re.S):
            a, p = int.from_bytes(h[1], 'little'), h.start()
            if a not in known or p < 5: continue
            for before, after in ((5, 3), (3, 5), (4, 2), (2, 4)):
                l = {q[1] for q in re.finditer(re.escape(u[p - before:p + 1]) + rb'(.[\xc0-\xdf])' + re.escape(u[p + 3:p + 3 + after]), j, re.S)}
                if len(l) == 1: v = votes.setdefault(a, {}); b = int.from_bytes(l.pop(), 'little'); v[b] = v.get(b, 0) + 1; break
    # what lies between two names moves with them: the row of shifts that contradicts the fewest instructions, where each change of shift costs as much as four of them
    order, out, total = sorted(votes), {}, {}
    for a in order:
        for b, w in votes[a].items(): total[b - a] = total.get(b - a, 0) + w
    states = [s for s, w in total.items() if w > 3]; cost = dict.fromkeys(states, 0); back = []
    for a in order:
        low = min(states, key=cost.get); come = {s: s if cost[s] <= cost[low] + 4 else low for s in states}; all_ = sum(votes[a].values())
        cost = {s: min(cost[s], cost[low] + 4) + all_ - votes[a].get(a + s, 0) for s in states}; back.append(come)
    s = min(states, key=cost.get); sure = {}
    for a, come in zip(reversed(order), reversed(back)): sure[a] = s; s = come[s]
    for n, a in S.items():
        lo, hi = max((q for q in order if q <= a), default=None), min((q for q in order if q >= a), default=None)
        if lo is not None and (hi is None or sure[lo] == sure[hi]): out[n] = a + sure[lo]
    out['wPartyMonOTs'] = out['wPartyMons'] + 6 * 48; out['wPartyMonNicknames'] = out['wPartyMonOTs'] + 6 * 6      # after six Pokemon of 48 bytes, names of 6
    out |= {n: out[n.replace('Mon2', 'Mon1')] + 7 for n in S if n.startswith('wRoamMon2') and n.replace('Mon2', 'Mon1') in out}; return out


def main(check):
    say = []; now = ''.join(lines(make(say))); print('other people, signs or scenes:', say[0]); [print('  another script', *q) for q in say[1]]
    if check: return OUT.is_file() and gzip.open(OUT, 'rt').read() == now or print('sym/crystal-jp.sym.gz is not what the ROM gives') or 1
    OUT.write_bytes(gzip.compress(now.encode(), 9, mtime=0)); print(now.count('\n'), 'names')


if __name__ == '__main__': sys.exit(0 if main(sys.argv[1:] == ['check']) in (None, True) else 1)
