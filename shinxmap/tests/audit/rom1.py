"""Red, Blue and Yellow read straight from the ROM, for the data audit. Shares no code with the exporters: only the symbol list
(sym/*.sym.gz, addresses) and the constant names of the decompilation (ids to words) come from outside the ROM."""
import gzip
import re
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parents[2]
ROOT = HERE.parent
CH = {0x7F: ' ', 0xE0: "'", 0xE3: '-', 0xE6: '?', 0xE7: '!', 0xE8: '.', 0xEF: '♂', 0xF5: '♀', 0xBA: 'é', 0xBB: "'d", 0xBC: "'l", 0xBD: "'s", 0xBE: "'t", 0xBF: "'v", 0xE1: 'Pk', 0xE2: 'Mn', 0xE4: "'r", 0xE5: "'m", 0xF4: ',', 0xF3: '/',
      0x9A: '(', 0x9B: ')', 0x9C: ':', 0x5D: 'TRAINER', **{0x80 + i: chr(65 + i) for i in range(26)}, **{0xA0 + i: chr(97 + i) for i in range(26)}, **{0xF6 + i: str(i) for i in range(10)}}
s8 = lambda v: v - 256 if v > 127 else v
bcd = lambda b: int(bytes(b).hex())
LEN = [1, 3, 1, 1, 1, 1, 2, 1, 3, 1, 1, 1, 1, 1, 2, 1] + [2, 3, 1, 1, 1, 1, 2, 1] * 6 + [1] * 128 + \
      [1, 1, 3, 3, 3, 1, 2, 1, 1, 1, 3, 2, 3, 3, 2, 1, 1, 1, 3, 1, 3, 1, 2, 1, 1, 1, 3, 1, 3, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 1, 3, 1, 1, 1, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 1, 3, 1, 1, 1, 2, 1]
for _p in (0x18, 0x28, 0x38): LEN[_p:_p + 8] = [2, 1, 1, 1, 1, 1, 2, 1]
assert len(LEN) == 256


def consts(path, words=('const',)):
    """{name: number} of a const_def list"""
    out, v = {}, 0
    for l in path.read_text().splitlines():
        l = l.split(';')[0]
        h = re.match(r'\s*(const_def|const_next|const_skip|' + '|'.join(words) + r')\b\s*(.*?)\s*$', l)
        if not h: continue
        k, a = h.groups(); n = eval(re.sub(r'\$([0-9a-fA-F]+)', r'0x\1', a)) if re.fullmatch(r'[\d$][\da-fA-F$ +*-]*', a) else None
        if k == 'const_def': v = n or 0
        elif k == 'const_next': v = n
        elif k == 'const_skip': v += n or 1
        elif a: out.setdefault(a.split(',')[0].split()[0], v); v += 1
    return out


class Rom1:
    def __init__(self, ver):
        self.ver, self.yellow = ver, ver == 'yellow'
        self.rom = (ROOT / f'pokemon_{ver}.gb').read_bytes()
        self.src = ROOT / 'gsc/gen1' / ('pokeyellow' if self.yellow else 'pokered')
        self.sym, self.ram, self.name = {}, {}, defaultdict(list)
        for l in gzip.open(HERE / f"sym/{'yellow' if self.yellow else 'red'}.sym.gz", 'rt'):      # Blue has the same layout, see probe()
            h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\S+)', l)
            if h:
                b, a = int(h[1], 16), int(h[2], 16)
                if a < 0x8000: self.sym[h[3]] = o = a if a < 0x4000 else b * 0x4000 + a - 0x4000; self.name[o].append(h[3])
                else: self.ram[h[3]] = a
        if ver == 'blue': self._relocate()
        S, r = self.sym, self.rom
        self.maps = {n: i for i, n in enumerate(re.findall(r'^\s*map_const\s+(\w+)', (self.src / 'constants/map_constants.asm').read_text(), re.M))}
        self.const = {i: n for n, i in self.maps.items()}
        self.event = consts(self.src / 'constants/event_constants.asm'); self.events = {i: n for n, i in reversed(self.event.items())}
        self.mon = [''] + [self.text(S['MonsterNames'] + i * 10, 10) for i in range(190)]
        self.moves = [''] + self.strings(S['MoveNames'], 165); self.items = [''] + self.strings(S['ItemNames'], 97); self.classes = [''] + self.strings(S['TrainerNames'], 47)
        self.dex = [0] + list(r[S['PokedexOrder']:S['PokedexOrder'] + 190])
        self.tmmove = list(r[S['TechnicalMachines']:][:55])
        self.header = {m: self._map(m) for m in self.const if not self.const[m].startswith('UNUSED')}

    def _relocate(self):
        """the symbol list is Red's. Blue is the same program, moved by a few bytes in some banks: each label goes where the following 24 bytes agree best"""
        a, b = (ROOT / 'pokemon_red.gb').read_bytes(), self.rom; self.moved = {}
        score = lambda o, k: sum(x == y for x, y in zip(a[o:o + 24], b[o + k:o + k + 24]))
        for n, o in self.sym.items():
            k = max((0, 1, -1, 2, -2, 3, -3), key=lambda k: score(o, k))
            if k and score(o, k) > score(o, 0) + 4: self.moved[n] = k
        for n, k in self.moved.items(): self.name[self.sym[n]].remove(n); self.sym[n] += k; self.name[self.sym[n]].append(n)
        self.name = defaultdict(list, {o: l for o, l in self.name.items() if l})

    # ---- bytes
    def w(self, o): return self.rom[o] | self.rom[o + 1] << 8
    def ptr(self, bank, o): return self.at(bank, self.w(o))
    def at(self, bank, a): return a if a < 0x4000 else bank * 0x4000 + a - 0x4000
    def text(self, p, n=40):
        out = ''
        for b in self.rom[p:p + n]:
            if b == 0x50: break
            out += CH.get(b, f'<{b:02x}>')
        return out
    def strings(self, p, n):
        out = []
        for _ in range(n): out.append(self.text(p)); p = self.rom.index(0x50, p) + 1
        return out
    def item(self, i):
        if i >= 0xC9: return f'TM{i - 0xC8:02} {self.moves[self.tmmove[i - 0xC9]]}'
        if i >= 0xC4: return f'HM{i - 0xC3:02} {self.moves[self.tmmove[i - 0xC4 + 50]]}'
        return self.items[i] if i < len(self.items) else f'item {i}'

    # ---- maps
    def _map(self, m):
        r, S = self.rom, self.sym; bank = r[S['MapHeaderBanks'] + m]; h = self.at(bank, self.w(S['MapHeaderPointers'] + m * 2))
        M = dict(bank=bank, tileset=r[h], h=r[h + 1], w=r[h + 2], texts=self.ptr(bank, h + 5), script=self.ptr(bank, h + 7), conns=[], objs=[], signs=[], warps=[])
        blk = self.ptr(bank, h + 3); M['blocks'] = r[blk:blk + M['w'] * M['h']]; flags, p = r[h + 9], h + 10
        for bit, d in ((8, 'N'), (4, 'S'), (2, 'W'), (1, 'E')):
            if flags & bit: M['conns'].append((d, r[p], s8(r[p + 7]), s8(r[p + 8]))); p += 11      # target, y and x alignment
        o = self.ptr(bank, p); M['border'] = r[o]; p = o + 2
        for _ in range(r[o + 1]): M['warps'].append((r[p + 1], r[p], r[p + 3], r[p + 2])); p += 4      # x, y, map, warp
        n = r[p]; p += 1
        for _ in range(n): M['signs'].append((r[p + 1], r[p], r[p + 2])); p += 3
        n = r[p]; p += 1
        for i in range(n):
            t = r[p + 5]; q = dict(i=i + 1, sprite=r[p], y=r[p + 1] - 4, x=r[p + 2] - 4, mv=r[p + 3], dr=r[p + 4], tid=t & 63, kind='trainer' if t & 64 else 'item' if t & 128 else 'npc', off=p)
            if t & 64: q['cls'], q['num'] = r[p + 6], r[p + 7]; p += 8
            elif t & 128: q['item'] = r[p + 6]; p += 7
            else: p += 6
            M['objs'].append(q)
        ts = S['Tilesets'] + M['tileset'] * 12; b = r[ts]; M['bst'], M['gfx'], M['coll'] = self.ptr(b, ts + 1), self.ptr(b, ts + 3), self.w(ts + 5); M['grass'] = r[ts + 10]
        M['walk'] = set(r[M['coll']:r.index(0xFF, M['coll'])])
        return M
    def textptr(self, m, tid): M = self.header[m]; return self.ptr(M['bank'], M['texts'] + (tid - 1) * 2)
    def cell(self, m, x, y):
        M = self.header[m]
        if not (0 <= x < M['w'] * 2 and 0 <= y < M['h'] * 2): return None
        return self.rom[M['bst'] + M['blocks'][y // 2 * M['w'] + x // 2] * 16 + (y % 2 * 2 + 1) * 4 + x % 2 * 2]

    # ---- wild Pokemon
    def base(self, sp):
        d = self.dex[sp]
        return self.sym['MewBaseStats'] if d == 151 and 'MewBaseStats' in self.sym else self.sym['BaseStats'] + (d - 1) * 28
    def catch(self, sp): return self.rom[self.base(sp) + 8]
    def wild(self, m):
        """(grass rate, [(species, level)]), (water rate, [...])"""
        p = self.ptr(self.sym['WildDataPointers'] // 0x4000, self.sym['WildDataPointers'] + m * 2); out = []
        for _ in 'gw':
            n = self.rom[p]; p += 1; l = []
            if n: l = [(self.rom[p + i * 2 + 1], self.rom[p + i * 2]) for i in range(10)]; p += 20
            out.append((n, l))
        return out
    def slots(self):
        """chance of each of the ten slots out of 256, from the code's table"""
        p = self.rom.index(bytes([50, 0, 101, 2, 140, 4])); c = [self.rom[p + i * 2] for i in range(10)]; assert c[-1] == 255
        return [a - b for a, b in zip(c, [-1] + c)]
    def super_rod(self, m):
        """[(species, level, percent)]"""
        r = self.rom
        if self.yellow:
            p = self.sym['SuperRodFishingSlots']; cut = [r[i + 1] for i in range(p - 0x40, p) if r[i] == 0xFE and r[i + 2] == 0x38]; assert cut == [0x66, 0xB2, 0xE5], cut
            while r[p] != 0xFF:
                if r[p] == m: return [(r[p + 1 + i * 2], r[p + 2 + i * 2], (b - a) / 2.56) for i, (a, b) in enumerate(zip([0] + cut, cut + [256]))]
                p += 9
            return []
        p = self.sym['SuperRodData']
        while r[p] != 0xFF:
            if r[p] == m: g = self.ptr(self.sym['SuperRodData'] // 0x4000, p + 1); n = r[g]; return [(r[g + 2 + i * 2], r[g + 1 + i * 2], 100 / n) for i in range(n)]
            p += 3
        return []
    def good_rod(self): g = self.sym['GoodRodMons']; return [(self.rom[g + 1 + i * 2], self.rom[g + i * 2], 50) for i in range(2)]
    def old_rod(self): p = self.rom.index(bytes([0x01, 0x85, 0x05, 0x3E, 0x01])); return [(self.rom[p + 1], self.rom[p + 2], 100)]      # lb bc, 5, MAGIKARP

    # ---- trainers
    def known(self, sp, lv):
        """moves of a new Pokemon: AddPartyMon copies the four of the base data, WriteMonMoves adds what it learns up to its level, skips what it knows, drops the first when full"""
        b = self.base(sp); mv = list(self.rom[b + 15:b + 19]); t = self.sym['EvosMovesPointerTable']; p = self.ptr(t // 0x4000, t + (sp - 1) * 2)
        while self.rom[p]: p += 1
        p += 1
        while self.rom[p] and self.rom[p] <= lv:
            m = self.rom[p + 1]; p += 2
            if m in mv: continue
            if 0 in mv: mv[mv.index(0)] = m
            else: mv = mv[1:] + [m]
        return mv
    def party(self, cls, num, lone=0):
        """[[species, level, moves]]; lone: wGymLeaderNo when the battle starts"""
        r, S = self.rom, self.sym; t = S['TrainerDataPointers']; p = self.ptr(t // 0x4000, t + (cls - 1) * 2)
        for _ in range(num - 1): p = r.index(0, p) + 1
        out = []; special = r[p] == 0xFF
        if special:
            p += 1
            while r[p]: out.append([r[p + 1], r[p], self.known(r[p + 1], r[p])]); p += 2
        else:
            lv = r[p]; p += 1
            while r[p]: out.append([r[p], lv, self.known(r[p], lv)]); p += 1
        if self.yellow:                                      # both kinds of party go through .AddAdditionalMoveData
            q = S['SpecialTrainerMoves']
            while r[q] != 0xFF:
                hit = (r[q], r[q + 1]) == (cls, num); q += 2
                while r[q]:
                    if hit: out[r[q] - 1][2][r[q + 1] - 1] = r[q + 2]
                    q += 3
                q += 1
        elif special:
            if lone: q = S['LoneMoves'] + (lone - 1) * 2; out[r[q]][2][2] = r[q + 1]
            else:
                q = S['TeamMoves']; done = False
                while r[q] != 0xFF:
                    if r[q] == cls: out[4][2][2] = r[q + 1]; done = True
                    q += 2
                if not done and cls == 43: out[0][2][2] = 143; out[5][2][2] = {3: 72, 6: 126, 9: 59}[self.dex[out[5][0]]]      # .ChampionRival in ReadTrainer: Sky Attack, then Mega Drain, Fire Blast or Blizzard by starter
        return out

    # ---- code
    def walk(self, start, bank, deep=True, limit=6000):
        """follow the code from start through every branch and every call inside its own bank: (address, opcode, operand, registers known from plain loads)"""
        r, todo, seen, out = self.rom, [(start, {})], set(), []
        while todo and len(out) < limit:
            p, reg = todo.pop(); reg = dict(reg)
            while p not in seen and 0 <= p < len(r):
                seen.add(p); op = r[p]; n = 2 if op == 0xCB else LEN[op]; v = r[p + 1] if n == 2 else self.w(p + 1) if n == 3 else None; out.append((p, op, v, dict(reg))); q = p + n
                if op in (0x3E, 0x06, 0x0E): reg['abc'[(0x3E, 0x06, 0x0E).index(op)]] = v
                elif op == 0x01: reg['b'], reg['c'] = v >> 8, v & 255
                elif op == 0x11: reg['de'] = v
                elif op == 0x21: reg['hl'] = v
                elif op in (0x23, 0x22, 0x2A) and 'hl' in reg:
                    reg['hl'] += 1
                    if op == 0x2A: reg.pop('a', 0)
                elif op == 0xAF: reg['a'] = 0
                elif op == 0x3D and 'a' in reg: reg['a'] = reg['a'] - 1 & 255
                elif op == 0x3C and 'a' in reg: reg['a'] = reg['a'] + 1 & 255
                elif op in (0x47, 0x4F):
                    x = 'b' if op == 0x47 else 'c'; reg.pop(x, 0)
                    if 'a' in reg: reg[x] = reg['a']
                elif op in (0xFA, 0xF0, 0x7E, 0x78, 0x79, 0xF1) or 0x80 <= op < 0xB8 and op not in (0xAF, 0xA7, 0xB7): reg.pop('a', 0)
                elif op in (0xE1, 0x19, 0x09): reg.pop('hl', 0)
                elif op == 0xC1: reg.pop('b', 0); reg.pop('c', 0)
                here = lambda a: self.at(bank, a) if 0x4000 <= a < 0x8000 else None
                if op in (0x18, 0x20, 0x28, 0x30, 0x38):
                    t = p + 2 + s8(v)
                    if op == 0x18: p = t; continue
                    todo.append((t, dict(reg)))
                elif op in (0xC2, 0xCA, 0xD2, 0xDA, 0xC3):
                    t = here(v)
                    if op == 0xC3:
                        if t is None: break
                        p = t; continue
                    if t: todo.append((t, dict(reg)))
                elif op in (0xC4, 0xCC, 0xCD, 0xD4, 0xDC):
                    t = here(v)
                    if t and deep: todo.append((t, dict(reg)))
                    for k in ('a', 'b', 'c', 'hl', 'de'): reg.pop(k, 0)
                elif op in (0xC9, 0xD9, 0xE9): break
                p = q
        return out
    def predef(self, a): p = self.sym['PredefPointers'] + a * 3; return self.at(self.rom[p], self.w(p + 1))
    def facts(self, start, bank, deep=True):
        """what a piece of script does: {kind: [(..., ROM address)]}"""
        S, R, out = self.sym, self.ram, defaultdict(list); ev = R['wEventFlags']; tog = trade = None
        for p, op, v, reg in sorted(self.walk(start, bank, deep), key=lambda q: q[0]):
            if op in (0xCD, 0xC3, 0xCA, 0xC2, 0xC4, 0xCC):
                if v == S['GiveItem']: out['item'].append((reg.get('b'), reg.get('c'), p))
                elif v == S['GivePokemon']: out['mon'].append((reg.get('b'), reg.get('c'), p))
                elif v == S['Predef'] and 'a' in reg:
                    t = self.predef(reg['a'])
                    if t == S['HideObject']: out['hide'].append((tog, p))
                    elif t == S['ShowObject']: out['show'].append((tog, p))
                    elif t == S['HealParty']: out['heal'].append((p,))
                    elif t == S['DoInGameTradeDialogue']: out['trade'].append((trade, p))
            elif op == 0xEA:
                a = reg.get('a')
                if v == R['wToggleableObjectIndex']: tog = a
                elif v == R['wWhichTrade']: trade = a
                for k, n in (('opp', 'wCurOpponent'), ('team', 'wTrainerNo'), ('lone', 'wGymLeaderNo'), ('level', 'wCurEnemyLevel')):
                    if v == R[n]: out[k].append((a, p))
            elif op == 0xCB and v & 7 == 6 and v >= 0x40 and 'hl' in reg:
                a, k, b = reg['hl'], ('', 'test', 'reset', 'set')[v >> 6], v >> 3 & 7
                out[k if ev <= a < ev + 320 else k + 'ram'].append(((a - ev) * 8 + b if ev <= a < ev + 320 else (a, b), p))
        return out


def probe(a, b):
    """banks in which two ROMs differ: {bank: (bytes, first, last)}"""
    out = {}
    for n in range(64):
        x, y = a.rom[n * 0x4000:][:0x4000], b.rom[n * 0x4000:][:0x4000]; d = [i for i in range(0x4000) if x[i] != y[i]]
        if d: out[n] = (len(d), d[0], d[-1])
    return out


if __name__ == '__main__':
    r, b, y = Rom1('red'), Rom1('blue'), Rom1('yellow'); print('banks that differ, Red and Blue:', probe(r, b))
    for g in (r, b, y): print(g.ver, len(g.header), g.slots(), g.mon[1:4], g.moves[1:4], g.item(0xC9), g.item(0xC4), g.classes[1:], g.old_rod(), g.good_rod())
    print(r.items[1:]); print(b.wild(12), b.super_rod(0), y.super_rod(0), r.catch(0x99), [r.moves[i] for i in r.known(166, 16)])
