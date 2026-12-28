"""Reads Gold, Silver and Crystal for the data audit. Shares nothing with gsc_*.py: tables are found by symbol, map scripts are read as bytecode.

walk(address) follows a script through every branch and call and returns the commands it can reach, each with the checks on the shortest way there."""
import gzip
import re
from collections import defaultdict, deque

from rom1 import HERE, ROOT, consts

SIZE = {'db': 1, 'dw': 2, 'dba': 3, 'map_id': 2, 'bigdt': 3}
END = {'fruittree', 'describedecoration', 'memjump', 'end', 'endall', 'endcallback', 'reloadend', 'jumptext', 'jumptextfaceplayer', 'farjumptext', 'halloffame', 'credits', 'stopandsjump'}
TEST = {'checkevent', 'checkflag', 'checkver', 'readvar', 'readmem', 'checkitem', 'checktime', 'checkpoke', 'checkcoins', 'checkmoney', 'yesorno', 'special', 'callasm', 'giveitem', 'verbosegiveitem', 'verbosegiveitemvar', 'givepoke', 'giveegg',
        'checkcellnum', 'askforphonenumber', 'checkscene', 'checkmapscene', 'random', 'takeitem', 'takecoins', 'trade', 'checkjustbattled', 'setval', 'startbattle', 'reloadmapafterbattle', 'checkpokemail', 'xycompare', 'verticalmenu', '_2dmenu', 'checkphonecall'}


def commands(src):
    """[(name, [argument sizes])] in table order, from the macros that assemble them"""
    t = (src / 'macros/scripts/events.asm').read_text(); out = []
    for name, body in re.findall(r'const (\w+)_command\b[^\n]*\n(.*?)(?=\n\tconst |\Z)', t, re.S):
        body = body.split(f'db {name}_command', 1)[1]; args = []
        for l in body.splitlines()[1:]:
            h = re.match(r'\s*(\w+)', l)
            if not h: continue
            if h[1] in SIZE: args += [SIZE[h[1]]] * (l.split(';')[0].count(',') + 1 if h[1] in ('db', 'dw') else 1)
            else: break
        out.append((name, args))
    return out


# the names of the Japanese trades by their bytes, and how the page writes them
KANA = {bytes.fromhex(k): v for k, v in {'b7dec6b8': 'KINNIKU', '948486': 'NAOKI', '1ba61ba6': 'BURUBURU', '89ab8f': 'KONTA', '1ad8e3': 'BILLY', '08ab': 'GEN', '13ab1389': 'DONDOKO', '9e8a89': 'MISAKO', '8588808b': 'KAKEASHI', '12ab0b': 'DENJI', '42ac90e3': 'PUCCHII', '86a49e': 'KIYOMI', '13d88c': 'DORIS', '43e3a6': 'PAUL', 'c3c2cfd9': 'TETSUMARU', 'a1d884': 'MORIO'}.items()}


class Rom2:
    def __init__(self, ver, sym=None):
        us = ver.replace('-jp', ''); self.ver, self.crystal, self.jp = ver, us == 'crystal', ver != us; self.src = ROOT / ('gsc/pokecrystal' if self.crystal else 'jp_src/pokesilver' if self.jp else 'gsc/pokegold')      # -jp: the last revision, 1.1; Crystal has one, and the names of the US game (crystal_sym.py)
        r = self.rom = (ROOT / (f'jp_src/roms/{us}-jp{"" if self.crystal else "-11"}.gbc' if self.jp else f'gsc/pokemon_{ver}.gbc')).read_bytes(); self.sym, self.name = {}, defaultdict(list)
        for l in sym or (open(ROOT / f'jp_src/pokesilver-symbols/poke{us}11.sym') if self.jp and not self.crystal else gzip.open(HERE / f'sym/{ver}.sym.gz', 'rt')):
            h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\S+)', l)
            if h and int(h[2], 16) < 0x8000: b, a = int(h[1], 16), int(h[2], 16); o = a if a < 0x4000 else b * 0x4000 + a - 0x4000; self.sym[h[3]] = o; self.name[o].append(h[3])
        S = self.sym; g = n = 0; self.maps, self.num = {}, {}
        for l in (self.src / 'constants/map_constants.asm').read_text().split('const_def', 1)[1].splitlines():
            if re.match(r'\s*newgroup', l): g += 1; n = 0
            elif h := re.match(r'\s*map_const\s+(\w+)', l): n += 1; self.num[g, n] = h[1]; self.maps[h[1]] = (g, n)
        self.event = consts(self.src / 'constants/event_flags.asm'); self.events = {i: n for n, i in reversed(self.event.items())}
        self.flags = {i: n for n, i in consts(self.src / 'constants/engine_flags.asm').items()}; self.vars = {i: n for n, i in consts(self.src / 'constants/script_constants.asm').items() if n.startswith('VAR_')}
        self.en = Rom2(us) if self.jp else None
        if self.jp: self.mon, self.items, self.moves, self.classes = self.en.mon, self.en.items, self.en.moves, self.en.classes      # by number: the page has the US names
        else: self.mon = [''] + [self.text(S['PokemonNames'] + i * 10, 10) for i in range(251)]; self.items = [''] + self.strings(S['ItemNames'], 255); self.moves = [''] + self.strings(S['MoveNames'], 251); self.classes = [''] + self.strings(S['TrainerClassNames'], 67 if self.crystal else 66)
        # the Japanese Crystal has every command of the US one but farjumptext: the script table is one shorter there
        self.tmmove = list(r[S['TMHMMoves']:][:57]); self.cmd = [c for c in commands(self.src) if not (self.jp and self.crystal and c[0] == 'farjumptext')]; self.header = {m: self._map(m) for m in self.maps}
        self.std = [self.far(S['StdScripts'] + 3 * i) for i in range(len(re.findall(r'^\s+add_stdscript', (self.src / 'engine/events/std_scripts.asm').read_text(), re.M)))]
        q = S['SpecialsPointers']; self.special = defaultdict(lambda: '?', {(o - q) // 3: n[:-7] for n, o in S.items() if n.endswith('Special') and 0 <= o - q < 3 * 256 and (o - q) % 3 == 0})

    # ---- a trade: where its fields are. The Japanese games have names of 5 letters
    @property
    def trade(self): return dict(size=16, dv=7, item=9, id=10, ot=12, sex=15) if self.jp else dict(size=32, dv=14, item=16, id=17, ot=19, sex=30)
    def nick(self, p):
        if not self.jp: return self.text(p, 11)
        return KANA[bytes(self.rom[p:p + (3 if (p - self.sym['NPCTrades']) % 16 == 12 else 4)]).split(b'\x50')[0]]

    # ---- bytes
    def w(self, p): return self.rom[p] | self.rom[p + 1] << 8
    def at(self, bank, a): return a if a < 0x4000 else bank * 0x4000 + a - 0x4000
    def ptr(self, p, bank=None): return self.at(p // 0x4000 if bank is None else bank, self.w(p))
    def name_bank(self, n): return self.sym[n] // 0x4000
    def far(self, p): return self.at(self.rom[p], self.w(p + 1))
    def text(self, p, n=40):
        out = ''
        for c in self.rom[p:p + n]:
            if c == 0x50: break
            out += chr(c - 0x80 + 65) if 0x80 <= c < 0x9A else chr(c - 0xA0 + 97) if 0xA0 <= c < 0xBA else chr(c - 0xF6 + 48) if c >= 0xF6 else {0x7F: ' ', 0x54: 'POKé', 0xE0: "'", 0xE3: '-', 0xE8: '.', 0xEA: 'é', 0xEF: '♂', 0xF5: '♀', 0xD0: "'d", 0xD1: "'l", 0xD2: "'m", 0xD3: "'r", 0xD4: "'s", 0xD5: "'t", 0xD6: "'v", 0xE9: '&', 0x4A: 'PKMN', 0x5E: 'ROCKET', 0x53: 'RIVAL'}.get(c, '?')
        return out
    def strings(self, p, n):
        out = []
        for _ in range(n): out.append(self.text(p)); p = self.rom.index(0x50, p) + 1
        return out
    def item(self, i):
        n = self.items[i]
        if h := re.fullmatch(r'(TM|HM)(\d\d)', n): return f"{n} {self.moves[self.tmmove[int(h[2]) - 1 + (50 if h[1] == 'HM' else 0)]]}"
        return n

    # ---- maps
    def _map(self, m):
        r, (g, n) = self.rom, self.maps[m]; p = self.ptr(self.ptr(self.sym['MapGroupPointers'] + (g - 1) * 2) - 0, None) if 0 else self.ptr(self.sym['MapGroupPointers'] + (g - 1) * 2) + (n - 1) * 9
        a = self.at(r[p], self.w(p + 3)); M = dict(at=p, tileset=r[p + 1], env=r[p + 2], landmark=r[p + 5], music=r[p + 6], pal=r[p + 7] & 15, fish=r[p + 8], h=r[a + 1], w=r[a + 2], bank=r[a + 6])
        q = self.at(r[a + 3], self.w(a + 4)); M['blocks'] = r[q:q + M['h'] * M['w']]; M['conn'] = []; p = a + 12
        for bit, d in ((8, 'N'), (4, 'S'), (2, 'W'), (1, 'E')):
            if r[a + 11] & bit: M['conn'].append((d, self.num[r[p], r[p + 1]], r[p + 8], r[p + 9])); p += 12
        b = M['bank']; p = self.at(b, self.w(a + 7)); M['scene'] = [self.ptr(p + 1 + 4 * i) for i in range(r[p])]; p += 1 + 4 * r[p]; M['call'] = [(r[p + 1 + 3 * i], self.ptr(p + 2 + 3 * i)) for i in range(r[p])]
        p = self.at(b, self.w(a + 9)) + 2; M['warp'] = [(r[q + 1], r[q], r[q + 2], self.num.get((r[q + 3], r[q + 4]))) for q in range(p + 1, p + 1 + 5 * r[p], 5)]; p += 1 + 5 * r[p]
        M['coord'] = [dict(x=r[q + 2], y=r[q + 1], scene=r[q], script=self.ptr(q + 4)) for q in range(p + 1, p + 1 + 8 * r[p], 8)]; p += 1 + 8 * r[p]
        M['bg'] = [dict(x=r[q + 1], y=r[q], kind=r[q + 2], script=self.ptr(q + 3)) for q in range(p + 1, p + 1 + 5 * r[p], 5)]; p += 1 + 5 * r[p]
        M['obj'] = [dict(i=i + 2, sprite=r[q], y=r[q + 1] - 4, x=r[q + 2] - 4, move=r[q + 3], hours=(r[q + 5], r[q + 6]), type=r[q + 7] & 15, sight=r[q + 8], script=self.ptr(q + 9), flag=self.w(q + 11)) for i, q in enumerate(range(p + 1, p + 1 + 13 * r[p], 13))]
        return M

    # ---- parties, moves
    def group(self, c): return self.ptr(self.sym['TrainerGroups'] + (c - 1) * 2)
    def known(self, s, lv):
        r = self.rom; p = self.ptr(self.sym['EvosAttacksPointers'] + (s - 1) * 2); out = []
        while r[p]: p += 4 if r[p] == 5 else 3
        p += 1
        while r[p] and r[p] <= lv:
            if r[p + 1] not in out: out = (out + [r[p + 1]])[-4:]
            p += 2
        return out
    def party(self, c, i):
        p, r = self.group(c), self.rom
        for _ in range(i - 1): p = r.index(0xFF, p) + 1
        name = self.en.party(c, i)[0] if self.jp else self.text(p, 12); p = r.index(0x50, p) + 1; t = r[p]; p += 1; out = []
        while r[p] != 0xFF:
            lv, s = r[p], r[p + 1]; p += 2; it = 0
            if t & 2: it = r[p]; p += 1
            if t & 1: mv = [x for x in r[p:p + 4] if x]; p += 4
            else: mv = self.known(s, lv)
            out.append((s, lv, mv, it))
        return name, out

    # ---- scripts
    def read(self, p):
        if self.rom[p] >= len(self.cmd): return None
        n, a = self.cmd[self.rom[p]]; q = p + 1; v = []
        for s in a: v.append(self.rom[q] if s == 1 else self.w(q) if s == 2 else tuple(self.rom[q:q + 3])); q += s
        if n == 'givepoke' and v[3]: v += [self.w(q), self.w(q + 2)]; q += 4
        return n, v, q
    def walk(self, root, conds=(), day=None):
        """[dict(n command, v arguments, p address, c checks on the way)]; day: as on that weekday (0 Sunday)"""
        out, seen, todo = [], set(), deque([(root, (), None, tuple(conds))]); self.edge = {}
        while todo:
            p, st, last, c = todo.popleft()
            if (p, st, last) in seen: continue
            seen.add((p, st, last)); z = self.read(p)
            if not z: out.append(dict(n='?', v=[self.rom[p]], p=p, c=c)); continue
            n, v, q = z; b = p // 0x4000; go = lambda a, l=last, s=st, k=(): todo.append((a, s, l, c + k)); here = lambda a: self.at(b, a)
            if not any(o['p'] == p for o in out): out.append(dict(n=n, v=v, p=p, c=c))
            if n in TEST: last = (n, *map(str, v))
            nx = []; t = (last,) if last else (('?',),); wd = day is not None and last and last[0] == 'readvar' and self.vars.get(int(last[1])) == 'VAR_WEEKDAY'
            if wd and n in ('ifequal', 'ifnotequal'): todo.append((here(v[1]) if (v[0] == day) == (n == 'ifequal') else q, st, last, c)); continue
            if n in ('iftrue', 'iffalse'): nx = [(here(v[0]), last, st, ((*t[0], n == 'iftrue'),)), (q, last, st, ((*t[0], n != 'iftrue'),))]
            elif n in ('ifequal', 'ifnotequal', 'ifgreater', 'ifless'): nx = [(here(v[1]), last, st, ((*t[0], n[2:], v[0], True),)), (q, last, st, ((*t[0], n[2:], v[0], False),))]
            elif n == 'scall': nx = [(here(v[0]), last, st + (q,), ())]
            elif n == 'farscall': a = self.at(v[0][0], v[0][1] | v[0][2] << 8); nx = [(a, last, st + (q,), ())]
            elif n == 'callstd': nx = [(self.std[v[0]], last, st + (q,), ())]
            elif n == 'sjump': nx = [(here(v[0]), last, st, ())]
            elif n == 'farsjump': nx = [(self.at(v[0][0], v[0][1] | v[0][2] << 8), last, st, ())]
            elif n == 'jumpstd': nx = [(self.std[v[0]], last, st, ())]
            elif n == 'memcall': nx = [(q, last, st, ())]
            elif n in END: nx = [(st[-1], last, st[:-1], ())] if st and n in ('end', 'endcallback', 'jumptext', 'jumptextfaceplayer', 'farjumptext') else []
            elif n in ('sdefer',): nx = [(here(v[0]), None, (), ()), (q, last, st, ())]
            elif n in ('warp', 'warpfacing') and v[-3:] != [0, 0, 0]: nx = [(q, last, st, (('moved', self.num.get((v[-3] & 255, v[-3] >> 8))),))]      # from here on the player stands on another map
            else: nx = [(q, last, st, ())]
            self.edge.setdefault(p, []).extend(x[0] for x in nx if x[0] not in self.edge.get(p, []))
            for a, l, s, k in nx: todo.append((a, s, l, c + k))
        return out
    def after(self, p, n=60):
        """events set on the straight way on from a command that worked: a gift's 'no room' jump is not taken, others are"""
        out = []; q = self.read(p)[2]; b = p // 0x4000; good = True; st = []; seen = set()
        while n and q not in seen:
            seen.add(q); n -= 1; z = self.read(q)
            if not z: break
            c, v, nx = z
            if c == 'setevent': out.append(v[0])
            if c in ('sjump',): q = self.at(b, v[0]); continue
            if c == 'iftrue' and good: q = self.at(b, v[0]); good = False; continue
            if c == 'scall': st.append(nx); q = self.at(b, v[0]); continue
            if c in END or c in ('jumpstd', 'farsjump'):
                if st and c == 'end': q = st.pop(); continue
                break
            if c not in ('writetext', 'opentext', 'closetext', 'waitbutton', 'iffalse', 'promptbutton'): good = False if c in TEST else good
            q = nx
        return out
    def roots(self, m):
        """[(what, x, y, object or None, script address, checks)] of a map: people, trainers, signs, squares, scenes, callbacks"""
        M, out = self.header[m], []
        for o in M['obj']:
            if o['type'] == 0: out.append(('person', o['x'], o['y'], o, o['script'], ()))
            elif o['type'] == 2: out.append(('trainer', o['x'], o['y'], o, self.ptr(o['script'] + 10), ()))
        for b in M['bg']:
            if b['kind'] < 5: out.append(('sign', b['x'], b['y'], None, b['script'], ()))
            elif b['kind'] < 7: out.append(('sign', b['x'], b['y'], None, self.ptr(b['script'] + 2), (('checkevent', str(self.w(b['script'])), b['kind'] == 5),)))
        for c in M['coord']: out.append(('square', c['x'], c['y'], None, c['script'], (('scene', c['scene']),)))
        for i, s in enumerate(M['scene']): out.append(('scene', None, None, None, s, (('scene', i),)))
        for t, s in M['call']: out.append(('callback', None, None, None, s, ()))
        return out


if __name__ == '__main__':
    for v in ('gold', 'silver', 'crystal'):
        g = Rom2(v); bad = 0; n = 0
        for i, (a, b) in enumerate(g.cmd): pass
        for m in g.maps:
            for k, x, y, o, p, c in g.roots(m):
                for q in g.walk(p, c): n += 1; bad += q['n'] == '?'
        print(v, len(g.maps), len(g.cmd), len(g.std), len(g.special), 'commands reached', n, 'not a command', bad, g.items[1:4], g.classes[-2:], g.mon[-1], g.party(1, 1), g.item(191))
