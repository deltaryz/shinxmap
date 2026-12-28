"""Events, trainers, wild data and warps for Gold / Silver / Crystal. Tables are read from the ROM; script contents
(rematches, gifts, standing Pokemon, scripted warps) from the decomp text, whose build is byte-identical to the ROM."""
import re
from collections import defaultdict
from gsc_rom import Rom, US

TXT = {0xE0: "'", 0xE1: 'Pk', 0xE2: 'Mn', 0xE3: '-', 0xE6: '?', 0xE7: '!', 0xE8: '.', 0xE9: '&', 0xEA: '\u00e9', 0xEF: '\u2642', 0xF5: '\u2640', 0x7F: ' ', 0xF3: '/', 0x54: 'Pok\u00e9',
       0xD0: "'d", 0xD1: "'l", 0xD2: "'m", 0xD3: "'r", 0xD4: "'s", 0xD5: "'t", 0xD6: "'v", 0x4A: 'PkMn'}
TXT.update({0x80 + i: chr(65 + i) for i in range(26)}); TXT.update({0xA0 + i: chr(97 + i) for i in range(26)})
TXT.update({0xF6 + i: str(i) for i in range(10)}); TXT.update({0x9A: '(', 0x9B: ')', 0x9C: ':', 0x9D: ';', 0xF4: ','})
JUMPS = r'(?:scall|sjump|iftrue|iffalse|ifequal|ifnotequal|ifgreater|ifless)\s+(?:[^,;\n]+,\s*)?(\.?\w+)'
NAMES = {'NIDORAN\u2642': 'Nidoran\u2642', 'NIDORAN\u2640': 'Nidoran\u2640', 'HO-OH': 'Ho-Oh', 'MR.MIME': 'Mr. Mime', "FARFETCH'D": "Farfetch'd"}
SPELL = {'Hp Up': 'HP Up', 'Pp Up': 'PP Up', 'Gs Ball': 'GS Ball', 'S.s.ticket': 'S.S. Ticket', 'Przcureberry': 'PRZCureBerry', 'Psncureberry': 'PSNCureBerry', 'Mysteryberry': 'MysteryBerry', 'Miracleberry': 'MiracleBerry',
         'Ragecandybar': 'RageCandyBar', 'Tinymushroom': 'TinyMushroom', 'Slowpoketail': 'SlowpokeTail', 'Portraitmail': 'PortraitMail', 'Litebluemail': 'LiteBlueMail', 'Moomoo Milk': 'MooMoo Milk', 'Poisonpowder': 'PoisonPowder', 'Doubleslap': 'DoubleSlap', 'Sonicboom': 'SonicBoom', 'Bubblebeam': 'BubbleBeam', 'Thundershock': 'ThunderShock', 'Thunderpunch': 'ThunderPunch',
         'Solarbeam': 'SolarBeam', 'Dynamicpunch': 'DynamicPunch', 'Dragonbreath': 'DragonBreath', 'Extremespeed': 'ExtremeSpeed', 'Ancientpower': 'AncientPower', 'Twistedspoon': 'TwistedSpoon', 'Nevermeltice': 'NeverMeltIce',
         'Silverpowder': 'SilverPowder', 'Brightpowder': 'BrightPowder', 'Energypowder': 'EnergyPowder', 'Blackbelt': 'Blackbelt', 'Blackglasses': 'BlackGlasses'}
def cap(s):
    s = re.sub(r"[A-Z][A-Z']+", lambda h: h[0][0] + h[0][1:].lower(), s); return SPELL.get(s, s)


class Gsc(Rom):
    def __init__(self, ver):
        super().__init__(ver); r, S = self.rom, self.sym
        self.defs = {US(ver).upper()} | ({'CRYSTAL'} if ver == 'crystal' else set()); self.english()
        self._item_consts(); self._species_consts(); self._trainer_consts()
        self.asm = {m: self._blocks(self.src / f"maps/{M['label']}.asm") for m, M in self.maps.items()}

    def english(self):
        """the names by number. jp2.py takes them from the US game"""
        S = self.sym
        self.species = [''] + [self._sp(self.text(S['PokemonNames'] + i * 10, 10)) for i in range(251)]
        self.moves = [''] + [cap(t) for t in self.names('MoveNames', 251)]
        self.items = [''] + [cap(t).replace('Poke ', 'Pok\u00e9 ') for t in self.names('ItemNames', 256)]
        self.classes = [''] + [cap(t) for t in self.names('TrainerClassNames', 66 if self.ver != 'crystal' else 67)]
    TRADE = dict(size=32, nick=(3, 11), dv=14, item=16, id=17, ot=(19, 11), sex=30)      # struct of a trade; the name fields: place, length
    def trade(self, n): return self.sym['NPCTrades'] + n * self.TRADE['size']

    # -- text
    def text(self, p, n=99):
        out = ''
        for b in self.rom[p:p + n]:
            if b == 0x50: break
            out += TXT.get(b, f'<{b:02x}>')
        return out
    def _sp(self, t): return NAMES.get(t, cap(t))
    def names(self, label, n):
        p, out = self.sym[label], []
        for _ in range(n):
            out.append(self.text(p, 40)); p = self.rom.index(0x50, p) + 1
        return out

    # -- constants
    def _item_consts(self):
        self.itemid, v, tm, hm = {}, 0, 0, 0; self.tm = {}
        for l in (self.src / 'constants/item_constants.asm').read_text().split('const_def', 1)[1].splitlines():
            h = re.match(r'\s*(const|add_tm|add_hm|const_skip|const_next|add_mt)\b\s*([\w$]*)', l)
            if not h or '\\' in l: continue                   # the add_tm and add_hm macro bodies are not items
            k, a = h[1], h[2]
            if k == 'const': self.itemid[a] = v; v += 1
            elif k == 'const_skip': v += int(a or 1)
            elif k == 'const_next': v = int(a.replace('$', '0x'), 0)
            elif k == 'add_tm': tm += 1; self.itemid['TM_' + a] = v; self.tm[v] = f'TM{tm:02d}', a; v += 1
            elif k == 'add_hm': hm += 1; self.itemid['HM_' + a] = v; self.tm[v] = f'HM{hm:02d}', a; v += 1
        assert self.itemid['MASTER_BALL'] == 1 and self.itemid['TM_DYNAMICPUNCH'] == 0xBF and self.itemid['HM_CUT'] == 0xF3
        self.moveid = {}; v = 0
        for l in (self.src / 'constants/move_constants.asm').read_text().split('const_def', 1)[1].splitlines():
            h = re.match(r'\s*const\s+(\w+)', l)
            if h: self.moveid.setdefault(h[1], v); v += 1
            if 'NUM_ATTACKS' in l: break
    def item(self, i):
        if isinstance(i, str): i = self.itemid[i]
        return f'{self.tm[i][0]} {self.moves[self.moveid[self.tm[i][1]]]}' if i in self.tm else self.items[i]
    def _species_consts(self):
        c = re.findall(r'^\s*const\s+(\w+)', (self.src / 'constants/pokemon_constants.asm').read_text(), re.M)
        self.spid = {n: i + 1 for i, n in enumerate(c[c.index('BULBASAUR'):c.index('CELEBI') + 1])}; assert self.spid['CELEBI'] == 251
    def mon(self, n): return self.species[self.spid[n]]
    def _trainer_consts(self):
        self.trid, cls, n = {}, -1, 0
        for l in (self.src / 'constants/trainer_constants.asm').read_text().split('ENDM', 1)[1].splitlines():
            h = re.match(r'\s*trainerclass\s+(\w+)', l)
            if h: cls += 1; cn = h[1]; n = 0; self.trid[cn] = cls; continue
            h = re.match(r'\s*const\s+(\w+)', l)
            if h and cls >= 0: n += 1; self.trid[cn, h[1]] = cls, n
        self.trname = {v: k for k, v in self.trid.items() if isinstance(k, tuple)}

    # -- trainers
    def learnset(self, sp, lv):
        p = self.ptr(self.sym['EvosAttacksPointers'] // 0x4000, self.sym['EvosAttacksPointers'] + (sp - 1) * 2); r, mv = self.rom, []
        while r[p]: p += 1
        p += 1
        while r[p] and r[p] <= lv:
            if r[p + 1] not in mv: mv = (mv + [r[p + 1]])[-4:]
            p += 2
        return mv
    def party(self, cls, num):
        r, base = self.rom, self.sym['TrainerGroups']; p = self.ptr(base // 0x4000, base + (cls - 1) * 2)
        for _ in range(num - 1): p = r.index(0xFF, p) + 1
        name = self.text(p, 12); p = r.index(0x50, p) + 1; kind = r[p]; p += 1; out = []
        while r[p] != 0xFF:
            lv, sp = r[p], r[p + 1]; p += 2; it = 0
            if kind & 2: it = r[p]; p += 1
            if kind & 1: mv = [m for m in r[p:p + 4] if m]; p += 4
            else: mv = self.learnset(sp, lv)
            out.append([self.species[sp], lv, [self.moves[m] for m in mv]] + ([self.item(it)] if it else []))
        return cap(name), out

    # -- script text
    def _blocks(self, f):
        out, cur, on = {}, None, [True]
        for l in f.read_text().splitlines():
            l = l.split(';')[0].rstrip()
            h = re.match(r'\s*(IF|ELIF|ELSE|ENDC)\b\s*(?:(!?)DEF\((\w+)\))?', l, re.I)
            if h:
                k = h[1].upper(); v = (h[3] or '').strip('_') in self.defs
                if h[2]: v = not v
                if k == 'IF': on.append(v)
                elif k == 'ENDC': on.pop()
                else: on[-1] = v if k == 'ELIF' else not on[-1]
                continue
            if not all(on): continue
            h = re.match(r'(\w+)::?', l)
            if h: cur = h[1]; out[cur] = []
            elif cur and l.strip(): out[cur].append(l.strip())
        return out
    def script(self, m, addr):
        """All text reachable from the script at addr: its own block plus global labels it jumps to."""
        B, seen, todo = self.asm[m], [], []
        for s in self.at.get(addr, []):
            if s.split('.')[0] in B: todo.append(s.split('.')[0]); break
        while todo:
            b = todo.pop(0)
            if b in seen: continue
            seen.append(b); todo += [t for t in re.findall(JUMPS, '\n'.join(B[b])) if t in B]
            ks = list(B); i = ks.index(b) + 1                # no end or jump at the bottom: it runs on into the next label
            if i < len(ks) and B[b] and not re.match(r'(end|endall|endcallback|sjump|farsjump|jumpstd|jumptext\w*|jumpopenedtext|fruittree|reloadend|trainer|itemball|hiddenitem|text\w*|done|prompt|db|dw|line|cont|para|step_end|\w+_event|conditional_event|describedecoration|halloffame|credits|jumptextfaceplayer|ret|jp|jr|elevator|elevfloor)\b', B[b][-1]): todo.append(ks[i])
        return '\n'.join(l for b in seen for l in B[b])

    # -- wild
    def _pct(self, label, n):
        p = self.sym[label]; c = [0] + [self.rom[p + i * 2] for i in range(n)]; return [b - a for a, b in zip(c, c[1:])]
    def _sum(self, rows):
        d = {}
        for sp, lv, pc in rows: e = d.setdefault(sp, [0, set()]); e[0] += pc; e[1].add(lv)
        cr = self.sym['BaseData']
        f = lambda s: str(min(s)) if min(s) == max(s) else f'{min(s)}-{max(s)}'
        return [[self.species[s], round(v[0], 1), f(v[1]), self.rom[cr + (s - 1) * 32 + 9]] for s, v in sorted(d.items(), key=lambda q: -q[1][0])]
    def wild(self):
        r, S = self.rom, self.sym; gp, wp = self._pct('GrassMonProbTable', 7), self._pct('WaterMonProbTable', 3)
        W = defaultdict(dict)
        for lab, key in (('JohtoGrassWildMons', 'g'), ('KantoGrassWildMons', 'g'), ('SwarmGrassWildMons', 'sg')):
            p = S[lab]
            while r[p] != 0xFF:
                m = self.const[r[p], r[p + 1]]; t = []
                for d in range(3):
                    q = p + 5 + d * 14; t.append([round(r[p + 2 + d] / 2.56, 1), self._sum([(r[q + i * 2 + 1], r[q + i * 2], gp[i]) for i in range(7)])])
                W[m][key] = t; p += 47
        for lab, key in (('JohtoWaterWildMons', 's'), ('KantoWaterWildMons', 's'), ('SwarmWaterWildMons', 'ss')):
            p = S.get(lab)
            while p and r[p] != 0xFF:
                m = self.const[r[p], r[p + 1]]
                W[m][key] = [round(r[p + 2] / 2.56, 1), self._sum([(r[p + 4 + i * 2], r[p + 3 + i * 2] + b, wp[i]) for i in range(3) for b in range(5)] )]
                for e in W[m][key][1]: e[1] = round(e[1] / 5, 1)
                p += 9
        for lab, key in (('TreeMonMaps', 'tree'), ('RockMonMaps', 'rock')):
            p = S[lab]
            while r[p] != 0xFF:
                m, n = self.const[r[p], r[p + 1]], r[p + 2]; p += 3
                sets = [self._tree(n)] if key == 'rock' else self._tree2(n)
                if sets and sets[0]: W[m][key] = sets
        return W
    def _live(self, n): return 0 < n < (6 if self.ver == 'crystal' else 4) + (2 if self.ver == 'crystal' else 0)
    def _table(self, p):
        rows = []
        while self.rom[p] != 0xFF: rows.append((self.rom[p + 1], self.rom[p + 2], self.rom[p])); p += 3
        return self._sum(rows), p + 1
    def _tree(self, n):
        if not self._live(n): return None
        t = self.sym['TreeMons']; return self._table(self.ptr(t // 0x4000, t + n * 2))[0]
    def _tree2(self, n):
        if not self._live(n): return None
        t = self.sym['TreeMons']; a, p = self._table(self.ptr(t // 0x4000, t + n * 2)); return [a, self._table(p)[0]]
    def fish(self, grp):
        """[old, good, super], each [day, night]; bite chance is the same for every group."""
        r, t, bank = self.rom, self.sym['FishGroups'], self.sym['FishGroups'] // 0x4000; g = t + (grp - 1) * 7; out = []
        for k in range(3):
            day = []
            for nite in (0, 2):
                p, prev, rows = self.ptr(bank, g + 1 + k * 2), 0, []
                while True:
                    c, sp, lv = r[p:p + 3]
                    if not sp: q = self.sym['TimeFishGroups'] + lv * 4 + nite; sp, lv = r[q], r[q + 1]
                    rows.append((sp, lv, (c + 1 - prev) / 2.56)); prev = c + 1; p += 3
                    if c == 0xFF: break
                day.append(self._sum(rows))
            out.append(day)
        return out


if __name__ == '__main__':
    for v in ('gold', 'silver', 'crystal'):
        g = Gsc(v); W = g.wild()
        print('==', v, len(W), 'maps with wild data;', g.party(1, 1), g.item('TM_MUD_SLAP'), g.classes[1:4], g.classes[-2:])
        print(W['ROUTE_30']['g'][2], W['ROUTE_30'].get('tree'), g.fish(1)[1][1])
        print({m: list(w) for m, w in W.items() if 'sg' in w or 'ss' in w or 'rock' in w})
        n = defaultdict(int); odd = []
        for m, M in g.maps.items():
            for o in M['objs']:
                if o['type'] == 2:
                    q = o['script']; c, i = g.rom[q + 2], g.rom[q + 3]; n['trainer'] += 1
                    if not g.party(c, i)[1]: odd.append((m, c, i))
                elif o['type'] == 1: n['ball'] += 1
                else:
                    t = g.script(m, o['script'])
                    for k in ('loadtrainer', 'fruittree', 'givepoke', 'loadwildmon', 'giveegg', 'trade'): n[k] += bool(re.search(rf'^{k}\b', t, re.M))
                    n['noscript'] += not t
            n['hidden'] += sum(b[2] == 7 for b in M['bgs'])
        print(dict(n), odd)
