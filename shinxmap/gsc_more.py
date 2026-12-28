"""Gen 2: shops, prizes, in-game trades, gift and overworld Pokemon, healers and what can be missed. Same fields as gen1_more.py.
Mart stock, prices, trades, base stats come from the ROM; who sells them and when from the scripts. Every rule asserts the script line it rests on.

  sh  as Gen 1, c: 'points', mi: ['gone', text] for a seller who leaves; row: [name, price, level, note]
  rp  [keys] of things that come back, not counted
  cd  {key: condition}: the time of day, or what has to be done first
  pm  as Gen 1, plus sp: [names] when the egg is one of several"""
import re
from gsc_track import event_ids
from gsc_rom import US
from gsc_week import MTMOON

OW = {  # map: species -> (how, kind of loss, text, proof)
    ('ROUTE_36', 'SUDOWOODO'): ('SquirtBottle', 'Disappears after the battle, win or lose', 'disappear ROUTE36_WEIRD_TREE in DidntCatchSudowoodo too'),
    ('LAKE_OF_RAGE', 'GYARADOS'): ('Always shiny, leaves a Red Scale', 'Disappears when defeated or caught', 'the object disappears after the battle'),
    ('VERMILION_CITY', 'SNORLAX'): ('Pok\u00e9 Flute radio channel', 'Disappears after the battle, win or lose', 'disappear, then EVENT_FOUGHT_SNORLAX'),
    ('TIN_TOWER_ROOF', 'HO_OH'): ('Rainbow Wing', 'Disappears after the battle, win or lose', 'EVENT_FOUGHT_HO_OH is set before the battle'),
    ('WHIRL_ISLAND_LUGIA_CHAMBER', 'LUGIA'): ('Silver Wing', 'Disappears after the battle, win or lose', 'EVENT_FOUGHT_LUGIA is set before the battle'),
    ('TIN_TOWER_1F', 'SUICUNE'): ('Clear Bell', 'Disappears after the battle, win or lose', 'EVENT_FOUGHT_SUICUNE'),
    ('ILEX_FOREST', 'CELEBI'): ('', 'Disappears after the battle, win or lose', 'the GS Ball is used up before the battle'),
    ('TEAM_ROCKET_BASE_B2F', 'ELECTRODE'): ('', 'Disappears when defeated or caught', 'the object disappears after the battle'),
    ('UNION_CAVE_B2F', 'LAPRAS'): ('Fridays, comes back every week', None, None)}
GIFT = {'EEVEE': 'After meeting Bill in Ecruteak', 'TYROGUE': 'After Black Belt Kiyo', 'SPEAROW': 'Holds mail', 'TOGEPI': 'Egg, after Falkner', 'DRATINI': 'ExtremeSpeed if all answers right', 'CYNDAQUIL': 'Starter', 'TOTODILE': 'Starter', 'CHIKORITA': 'Starter'}
LEAD = dict(VIOLET_GYM='Falkner', AZALEA_GYM='Bugsy', GOLDENROD_GYM='Whitney', ECRUTEAK_GYM='Morty', CIANWOOD_GYM='Chuck', MAHOGANY_GYM='Pryce', BLACKTHORN_GYM_1F='Clair', BLACKTHORN_GYM_2F='Clair', FUCHSIA_GYM='Janine', PEWTER_GYM='Brock', CERULEAN_GYM='Misty',
            VERMILION_GYM='Lt.Surge', CELADON_GYM='Erika', SAFFRON_GYM='Sabrina')

ONCE = {'x:MR_POKEMONS_HOUSE:item:EXP_SHARE', 'x:ELMS_LAB:item:POTION', 'x:ELMS_LAB:item:POKE_BALL', 'x:AZALEA_TOWN:item:GS_BALL'}


class More:
    def __init__(self, g, people):
        self.g, self.people = g, people; self.ev = event_ids(g); self.crystal = g.crystal
        self.raw = {m: (g.src / f"maps/{M['label']}.asm").read_text() for m, M in g.maps.items()}
        self.data = {m: dict(sh=[], td=[], pm=[], hl=[], mi={}, cd={}) for m in g.maps}; self.drop = {m: set() for m in g.maps}
        self.log = dict(shops=[], shops_elsewhere=[], trades=[], trades_unused=[], pokemon=[], pokemon_left_out=[], healers=[], not_healers=[], missable=[], not_missable=[]); self.stats = {}
        t = (g.src / 'constants/type_constants.asm').read_text(); self.type, v = {}, 0
        for a, b in re.findall(r'^\s*(const_def|const_next|const_skip|const)\b\s*(\w*)', t, re.M):
            if a == 'const': self.type[v] = b.replace('_TYPE', '').title(); v += 1
            elif a == 'const_next': v = int(b)
            elif a == 'const_skip': v += int(b or 1)
        for m, l in g.UNUSED.items(): self.drop[m] |= l
        self.shops(); self.trades(); self.pokemon(); self.healers()

    # ---- helpers
    def rd(self, p): return (self.g.src / p).read_text()
    def spots(self, m, pat, objs=True, bgs=True):
        """tiles of the people and signs whose script text matches"""
        g, M = self.g, self.g.maps[m]; out = []
        for x, y, a, o in [(o['x'], o['y'], o['script'], o) for o in M['objs'] if o['type'] == 0 and objs] + [(x, y, a, None) for x, y, k, a in M['bgs'] if k != 7 and bgs]:
            if re.search(pat, g.script(m, a), re.M): out.append((x, y, o))
        return out
    def equ(self, m): return {a: int(b) for a, b in re.findall(r'^DEF (\w+)\s+EQU (\d+)', self.raw[m], re.M)}
    def price(self, i): return self.g.w(self.g.sym['ItemAttributes'] + (i - 1) * 7)
    def miss(self, m, k, kind, text, proof, what=''):
        old = self.data[m]['mi'].get(k); assert old is None or old == [kind, text], (m, k, old)
        self.data[m]['mi'][k] = [kind, text]; self.log['missable'].append([m, k, what, kind, text, proof])

    # ---- shops
    def add(self, m, at, t, l, src, **q):
        self.data[m]['sh'].append(dict(at=list(at), t=t, **{k: v for k, v in q.items() if v}, l=l)); self.log['shops'].append([src, m, len(l)])

    def shops(self):
        g = self.g; names = re.findall(r'^\s*const (MART_\w+)', self.rd('constants/mart_constants.asm'), re.M); assert len(names) == 34
        def stock(n):
            p = g.ptr(g.sym['Marts'] // 0x4000, g.sym['Marts'] + names.index(n) * 2); c = g.rom[p]; assert g.rom[p + 1 + c] == 0xFF; return [[g.item(i), self.price(i)] for i in g.rom[p + 1:p + 1 + c]]
        calls = [(m, a, b) for m in g.maps for q in g.asm[m].values() for a, b in re.findall(r'^pokemart (\w+),\s*(\w+)', '\n'.join(q), re.M)]
        assert sorted(b for _, _, b in calls if b != '0') == sorted(names); used = set()
        for m, kind, n in calls:
            if n in used or n in ('0', 'MART_UNDERGROUND'):
                if n not in used: self.log['shops_elsewhere'].append([n if n != '0' else kind, m, 'rooftop sale, below' if kind == 'MARTTYPE_ROOFTOP' else 'weekday section'])
                continue
            at = self.spots(m, rf'^pokemart \w+,\s*{n}\b'); assert at and len(at) <= 2, (m, n, at); w = also = mi = None; t = 'Clerk'; l = stock(n); used.add(n)
            if m == 'CHERRYGROVE_MART':
                assert 'checkevent EVENT_GAVE_MYSTERY_EGG_TO_ELM' in self.raw[m]; w = 'After Elm has the Mystery Egg' if n.endswith('_DEX') else 'Until Elm has the Mystery Egg'
            if n == 'MART_MAHOGANY_1': assert at[0][2]['flag'] == self.ev['EVENT_TEAM_ROCKET_BASE_POPULATION']; w = 'Until the Rocket hideout is cleared'; mi = ['gone', 'Gone after the Rocket hideout is cleared']; self.log['missable'].append([m, 'shop', n, *mi, 'maps/MahoganyMart1F.asm: the seller goes with EVENT_TEAM_ROCKET_BASE_POPULATION'])
            if n == 'MART_MAHOGANY_2': assert at[0][2]['flag'] == self.ev['EVENT_MAHOGANY_MART_OWNERS'] and 'clearevent EVENT_MAHOGANY_MART_OWNERS' in self.raw['RADIO_TOWER_5F']; w = 'After the Radio Tower is cleared'
            if n == 'MART_MT_MOON': assert len(at) == 2 and at[0][:2] != at[1][:2]; also = [list(at[1][:2])]; w = 'Closed at night'
            else: assert len({a[:2] for a in at}) == 1, (n, at)
            if n == 'MART_GOLDENROD_5F_1':
                s = {k: stock(f'MART_GOLDENROD_5F_{k}') for k in (1, 2, 3, 4)}; r = self.raw[m]; used |= {f'MART_GOLDENROD_5F_{k}' for k in (2, 3, 4)}
                assert re.search(r'EVENT_GOT_TM02_HEADBUTT', r) and re.search(r'EVENT_GOT_TM08_ROCK_SMASH', r)
                a, b = [x for x in s[2] if x not in s[1]], [x for x in s[3] if x not in s[1]]; assert len(a) == len(b) == 1 and a[0][0][:4] == 'TM02' and b[0][0][:4] == 'TM08' and sorted(s[4]) == sorted(s[1] + a + b)
                l = [x + [0, {'TM02': 'After getting it in Ilex Forest', 'TM08': 'After getting it on Route 36'}[x[0][:4]]] if x[0][:4] in ('TM02', 'TM08') else x for x in s[4]]
            self.add(m, at[0][:2], t, l, n, w=w, also=also, mi=mi)
        assert used | {'MART_UNDERGROUND'} == set(names)
        for m in ('CELADON_DEPT_STORE_6F', 'GOLDENROD_DEPT_STORE_6F'):
            e = self.equ(m); assert len(e) == 3; at = sorted({(x, y) for x, y, _ in self.spots(m, r'^giveitem FRESH_WATER', objs=False)}); assert len(at) == 4, (m, at); l = []
            for n, p in e.items(): i = re.sub(r'^\w+STORE6F_|_PRICE$', '', n); assert f'giveitem {i}' in self.raw[m]; l.append([g.item(i), p]); self.drop[m].add(f'x:{m}:item:{i}')
            self.add(m, at[0], 'Vending machine', l, 'vending machine', also=[list(a) for a in at[1:]])
        coin = [(m, x, y) for m in g.maps for x, y, _ in self.spots(m, r'^jumpstd GameCornerCoinVendorScript')]; assert len(coin) == 2, coin
        t = self.rd('engine/events/std_scripts.asm').split('GameCornerCoinVendorScript:')[1].split('\nHappinessCheckScript')[0]; assert re.findall(r'givecoins (\d+)', t) == ['50', '500'] and re.findall(r'takemoney YOUR_MONEY, (\d+)', t) == ['1000', '10000'], t[:1500]
        for m, x, y in coin: self.add(m, (x, y), 'Coins', [['50 Coins', 1000], ['500 Coins', 10000]], 'GameCornerCoinVendorScript')
        for m in ('GOLDENROD_GAME_CORNER', 'CELADON_GAME_CORNER_PRIZE_ROOM'):
            e = self.equ(m); rows = re.findall(r'checkcoins (\w+)\n.*?(giveitem|givepoke) (\w+)(?:, (\d+))?', self.raw[m], re.S); tm = [r for r in rows if r[1] == 'giveitem']; pk = [r for r in rows if r[1] == 'givepoke']; assert len(tm) == 3 and set(e) == {r[0] for r in rows}
            at = self.spots(m, r'^giveitem TM_'); self.add(m, at[0][:2], 'Prizes', [[g.item(r[2]), e[r[0]]] for r in tm], 'TM prizes', c='coins'); at = self.spots(m, r'^givepoke '); parts = [pk]; vers = [None]
            if len(pk) == 6: assert 'checkver' in self.raw[m] and re.search(r'checkver\n\s*iftrue \.[Ss]ilver', self.raw[m]), m; parts, vers = [pk[:3], pk[3:]], [v + g.ver[len(US(g.ver)):] for v in ('gold', 'silver')]
            for p, v in zip(parts, vers): assert len(p) == 3; self.add(m, at[0][:2], 'Prizes', [[g.mon(r[2]), e[r[0]], int(r[3])] for r in p], f'Pokemon prizes {v or g.ver}', c='coins', v=v)
            self.drop[m] |= {f'x:{m}:item:{r[2]}' for r in tm} | {f'x:{m}:gift:{r[2]}' for r in pk}
        for m, c, i, t, w in (('MAHOGANY_TOWN', 'MAHOGANYTOWN_RAGECANDYBAR_PRICE', 'RAGECANDYBAR', 'Seller', 'Until the Rocket hideout is cleared'), ('ROUTE_39_FARMHOUSE', 'ROUTE39FARMHOUSE_MILK_PRICE', 'MOOMOO_MILK', 'Farmer', 'After Miltank is healed')):
            at = self.spots(m, rf'giveitem {i}'); mi = None; assert len({a[:2] for a in at}) == 1
            if i == 'RAGECANDYBAR': mi = ['gone', 'Gone after the Rocket hideout is cleared']; assert 'EVENT_CLEARED_ROCKET_HIDEOUT' in self.raw[m]; self.log['missable'].append([m, 'shop', i, *mi, 'maps/MahoganyTown.asm: EVENT_CLEARED_ROCKET_HIDEOUT ends the sale'])
            self.add(m, at[0][:2], t, [[g.item(i), self.equ(m)[c]]], c, w=w, mi=mi); self.drop[m].add(f'x:{m}:item:{i}')
        if self.crystal:
            r = self.rd('data/items/rooftop_sale.asm'); m = 'GOLDENROD_DEPT_STORE_ROOF'; at = self.spots(m, r'^pokemart MARTTYPE_ROOFTOP')[0][:2]
            for n, w in ((1, 'Sale days only, after a phone call'), (2, 'Sale days after the Hall of Fame')): l = [[g.item(a), int(b)] for a, b in re.findall(r'dbw (\w+),\s*(\d+)', r.split(f'RooftopSaleMart{n}:')[1].split('db -1')[0])]; assert len(l) == 5; self.add(m, at, 'Rooftop sale', l, f'RooftopSaleMart{n}', w=w)
            l = [[g.item(a), int(b)] for a, b in re.findall(r'^\s*db (\w+),\s*(\d+)', self.rd('data/items/buena_prizes.asm'), re.M)]; assert len(l) == 9; m = 'RADIO_TOWER_2F'
            self.add(m, self.spots(m, r'^special BuenaPrize')[0][:2], 'Prizes', l, 'BuenaPrizeItems', c='points', w='Blue Card points')

    # ---- trades
    def base(self, i): p = self.g.sym['BaseData'] + (i - 1) * 32; r = self.g.rom; assert r[p] == i; return [list(r[p + 1:p + 7]), list(dict.fromkeys(self.type[t] for t in r[p + 7:p + 9]))]
    def trades(self):
        g = self.g; n = re.findall(r'^\s*const (NPC_TRADE_\w+)', self.rd('constants/npc_trade_constants.asm'), re.M); seen = {}
        for m in g.maps:
            xt, xk = self.people(m)[3], self.people(m)[6]
            for r, k in zip(xt, xk):
                if r[0] != 'trade': continue
                i = int(k[1:]); assert i not in seen; seen[i] = m; self.drop[m].add(k); p = g.trade(i); T = g.TRADE; b = g.rom; dv = [q for z in b[p + T['dv']:][:2] for q in (z >> 4, z & 15)]; hp = sum((d & 1) << (3 - j) for j, d in enumerate(dv))
                z = b[p + 2]; assert r[3:5] == [g.species[z], g.species[b[p + 1]]]; sex = b[p + T['sex']]; assert sex in (0, 2), sex
                f = ['Same level as the Pok\u00e9mon given', f'DVs: HP {hp}, Attack {dv[0]}, Defense {dv[1]}, Speed {dv[2]}, Special {dv[3]}', f'OT {g.text(p + T['ot'][0], T['ot'][1])}, ID {g.w(p + T['id']):05}', f'Holds {g.item(b[p + T['item']])}']
                self.data[m]['td'].append(dict(x=r[1], y=r[2], k=k, want=r[4] + (' \u2640' if sex == 2 else ''), get=r[3], nick=g.text(p + T['nick'][0], T['nick'][1]), f=f)); self.stats[r[3]] = self.base(z); self.log['trades'].append([i, n[i], m, r[4], r[3]])
        self.log['trades_unused'] = [n[i] for i in range(len(n)) if i not in seen]; assert not self.log['trades_unused'], self.log['trades_unused']

    # ---- gifts and overworld Pokemon
    def pokemon(self):
        g = self.g; name = {g.mon(c): c for c in g.spid}
        def put(m, t, x, y, n, l, k, h='', **q): self.data[m]['pm'].append(dict(t=t, x=x, y=y, n=n, l=l, k=k, **({'h': h} if h else {}), **q)); self.log['pokemon'].append([m, t, n, l, k])
        for m in g.maps:
            xt, xk = self.people(m)[3], self.people(m)[6]
            for r, k in zip(xt, xk):
                if r[0] not in ('gift', 'egg', 'static') or k in self.drop[m] and not (len(r) > 5 and r[5].startswith('Silver')): continue       # Ho-Oh and Lugia: one entry per version, one key
                self.drop[m].add(k); c = name[r[3]]; q = dict(v=r[5].lower()) if len(r) > 5 else {}
                if r[0] != 'static':
                    put(m, 'gift', *r[1:5], k, GIFT[c])
                    if m == 'ELMS_LAB': self.miss(m, k, 'one', 'Choose Cyndaquil, Totodile or Chikorita', 'maps/ElmsLab.asm: the other balls answer EVENT_GOT_A_POKEMON_FROM_ELM', c); assert 'checkevent EVENT_GOT_A_POKEMON_FROM_ELM' in self.raw[m]
                elif m == 'ROUTE_29': assert 'CatchTutorial' in self.raw[m] or 'catchtutorial' in self.raw[m]; self.log['pokemon_left_out'].append([m, c, 'the catching lesson, never your battle'])
                elif m == 'TEAM_ROCKET_BASE_B1F': pass            # floor traps, below
                else:
                    h, text, proof = OW[m, c]; put(m, 'wild', *r[1:5], k, h, **q)
                    if text and k not in self.data[m]['mi']: self.miss(m, k, 'gone', text, f"maps/{g.maps[m]['label']}.asm: {proof}", c)
        m = 'TEAM_ROCKET_BASE_B1F'; B = g.asm[m]; at = {}
        for x, y, _s, a in g.maps[m]['coords']:
            t = next((s for s in g.at.get(a, []) if re.fullmatch(r'ExplodingTrap\d+', s)), None)
            if t: at.setdefault(t, []).append((x, y))
        assert len(at) == 22
        for t in sorted(at, key=lambda t: int(t[13:])):
            assert len(at[t]) == 1; b = '\n'.join(B[t]); c, l = re.search(r'loadwildmon (\w+), (\d+)', '\n'.join(B[re.search(r'scall (\w+)', b)[1]])).groups(); k = f"e{self.ev[re.search(r'setevent (EVENT_EXPLODING_TRAP_[0-9]+)', b)[1]]}"
            put(m, 'wild', *at[t][0], g.mon(c), int(l), k, 'Floor trap'); self.miss(m, k, 'gone', 'Disappears when defeated or caught', f'maps/TeamRocketBaseB1F.asm {t}: EVENT_EXPLODING_TRAP after the battle', c)
        m = 'MANIAS_HOUSE'; x, y, _ = self.spots(m, r'^special GiveShuckle')[0]; put(m, 'gift', x, y, 'Shuckle', self.shuckle(), f"e{self.ev['EVENT_GOT_SHUCKIE']}", 'Holds a Berry')
        if self.crystal and 'special GiveOddEgg' in self.raw['DAY_CARE']:      # not in Japan: there it was handed out over the phone (jp2.py)
            m = 'DAY_CARE'; x, y, _ = self.spots(m, r'^special GiveOddEgg')[0]; sp = list(dict.fromkeys(re.findall(r'^\s*db ([A-Z]+)\n', self.rd('data/events/odd_eggs.asm').replace(' ; Species', ''), re.M))); sp = [s for s in sp if s in g.spid]; assert len(sp) == 7, sp
            put(m, 'gift', x, y, 'Odd Egg', 5, f"e{self.ev['EVENT_GOT_ODD_EGG']}", 'Egg, one at random', sp=[g.mon(s) for s in sp])

    def shuckle(self):
        t = self.rd('engine/events/shuckle.asm'); assert re.search(r'ld a, SHUCKLE\n', t); return int(re.search(r'ld a, (\d+)\n\s*ld \[wCurPartyLevel\], a', t)[1])

    # ---- healers
    def healers(self):
        g = self.g
        for m in g.maps:
            hit = self.spots(m, r'^jumpstd PokecenterNurseScript')
            if hit: self.data[m]['hl'] += [list(a[:2]) for a in hit]; self.log['healers'].append([m, 'jumpstd PokecenterNurseScript', self.data[m]['hl']])
        for m, pat, why in (('ROUTE_26_HEAL_HOUSE', r'^special (HealParty|StubbedTrainerRankings_Healings)', 'teacher'), ('ELMS_LAB', r'^special HealParty', 'healing machine'), ('FAST_SHIP_CABINS_SW_SSW_NW', r'^special (HealParty|StubbedTrainerRankings_Healings)', 'your bed')):
            hit = self.spots(m, pat); assert hit and 'special HealParty' in self.raw[m], (m, hit); self.data[m]['hl'] += [list(a[:2]) for a in hit]; self.log['healers'].append([m, why, self.data[m]['hl']])
        OUT = dict(SLOWPOKE_WELL_B1F='once, after the last Rocket', TEAM_ROCKET_BASE_B2F='once, Lance', FAST_SHIP_CABINS_NNW_NNE_NE='story scene', CHERRYGROVE_CITY='after the rival battle', MR_POKEMONS_HOUSE='once, Oak', SILVER_CAVE_ROOM_3='after Red', HALL_OF_FAME='after the Hall of Fame', MOBILE_BATTLE_ROOM='not reachable')
        for m in g.maps:
            if 'special HealParty' in self.raw[m] and not self.data[m]['hl']: self.log['not_healers'].append([m, OUT.get(m, '?')])
        assert not [r for r in self.log['not_healers'] if r[1] == '?'], self.log['not_healers']

    # ---- only at some times of day, or after something else
    def when(self, m, o):
        """The person is there at some hours only (h1 255, h2 a mask: 1 morning, 2 day, 4 night), or the script asks for the time before it hands over or fights."""
        g, cd = self.g, self.data[m]['cd']; DAY = {'MORN': 'Morning only', 'DAY': 'Day only', 'NITE': 'Night only'}; MASK = {1: DAY['MORN'], 2: DAY['DAY'], 4: DAY['NITE'], 6: 'Day or night only', 5: 'Morning or night only', 3: 'Morning or day only'}
        for x, y, k, what in [(t['x'], t['y'], t['k'], 'loadtrainer') for t in o['tr']] + [(x[1], x[2], k, r'(verbose)?give(item|coins)') for x, k in zip(o['xt'], o['xk']) if x[0] == 'item']:
            here = [q for q in g.maps[m]['objs'] if (q['x'], q['y']) == (x, y)]; mask = 0
            for q in here: mask |= 7 if (q['h1'], q['h2']) == (255, 255) else q['h2'] if q['h1'] == 255 else 8
            if here and mask != 7: cd[k] = MASK[mask]
            for q in here:
                t = g.script(m, q['script']) if q['type'] == 0 else ''; h = re.search(r'^checktime (\w+)\n(?:iffalse \.\w+$|iftrue \.\w+\n(?!checktime))', t, re.M)
                if h and re.search(rf'^{what} ', t[h.end():], re.M): cd[k] = DAY[h[1]]
        for k, w in g.ONLY.get(m, {}).items():
            p = next((p for p in self.data[m]['pm'] if p['k'] == k), None)
            if p: p['h'] = w                                 # its own line for such things
            else: cd[k] = w
        if m == 'ROUTE_45' and self.crystal:                   # Kenji: other lines in the morning and at night
            assert re.search(r'checktime MORN\n\tiftrue \.Morning\n\tchecktime NITE\n\tiftrue \.Night\n(?:\t(?!end).*\n)*\tverbosegiveitem PP_UP\n', self.raw[m]); cd[f'x:{m}:item:PP_UP'] = DAY['DAY']
        if m == 'INDIGO_PLATEAU_POKECENTER_1F':
            assert self.raw[m].count('checkevent EVENT_BEAT_RIVAL_IN_MT_MOON\n\tiffalse PlateauRivalScriptDone') == 2; cd.update({t['k']: MTMOON for t in o['tr'] if t['c'] == 'Rival'})

    # ---- what a later event takes away
    def missed(self, m, tr):
        g, ev = self.g, self.ev; evn = {f'e{i}': n for n, i in ev.items()}; M = g.maps[m]; L = M['label']
        def who(r):                                          # the trainer himself: two can share a tile (FAST_SHIP_B1F), but a trainer's script starts with his flag
            here = [o for o in M['objs'] if (o['x'], o['y']) == (r['x'], r['y'])]; own = [o for o in here if o['type'] == 2 and r['k'] == f"e{int.from_bytes(g.rom[o['script']:o['script'] + 2], 'little')}"]
            assert own or len(here) < 2 or not any(o['type'] == 2 for o in here), (m, r['k'], here); return (own or here or [None])[-1]
        if m in LEAD:
            boss = LEAD[m].split('.')[0].upper()               # Clair stands on 1F and beats 2F too; Janine's trainers look like her and talk before they fight
            off = {f'e{ev[n]}' for b in g.asm[m.replace('_2F', '_1F')].values() if len(s := re.findall(r'^setevent (EVENT_BEAT_\w+)', '\n'.join(b), re.M)) > 1 and any(q.endswith('_' + boss) or boss[:2] == 'LT' and 'LTSURGE' in q for q in s) for n in s}
            hit = [r for r in tr if r['k'] in off and evn[r['k']].split('_', 2)[2] not in (boss, 'LTSURGE')]; assert hit and len(hit) == len(tr) - (m != 'BLACKTHORN_GYM_2F'), (m, len(hit), off, [(r['c'], r['n']) for r in tr if r not in hit])
            for r in hit: self.miss(m, r['k'], 'gone', f"No battle after beating {LEAD[m].replace('.S', '. S')}", f"maps/{L.replace('2F', '1F')}.asm: the Leader's script sets {evn[r['k']]}", f"{r['c']} {r.get('n', '')}")
        for flag, text, proof in (('EVENT_SLOWPOKE_WELL_ROCKETS', 'Gone after the last Rocket in the well', 'maps/SlowpokeWellB1F.asm TrainerGruntM1: disappear for all four'), ('EVENT_TEAM_ROCKET_BASE_POPULATION', 'Gone after the Rocket hideout is cleared', 'maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION'),
                                  ('EVENT_RADIO_TOWER_ROCKET_TAKEOVER', 'Gone after the Radio Tower is cleared', 'maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER'), ('EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP', 'Only on the first S.S. Aqua trip', 'maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship'),
                                  ('EVENT_WISE_TRIOS_ROOM_WISE_TRIO_2', 'Gone after battling Suicune', 'maps/WiseTriosRoom.asm WiseTriosRoomWiseTrioCallback: EVENT_FOUGHT_SUICUNE')):
            for r in tr:
                o = who(r); what = f"{r['c']} {r.get('n', '')}".strip()
                if not o or o['flag'] != ev.get(flag): continue
                if r['k'] == f"e{ev['EVENT_BEAT_ROCKET_GRUNTM_1']}": self.log['not_missable'].append([m, r['k'], what, 'he is the event']); continue
                if evn.get(r['k']) == 'EVENT_BEAT_SAGE_KOJI': self.log['not_missable'].append([m, r['k'], what, 'he opens the way to Suicune']); continue
                if o['type'] != 2: self.log['not_missable'].append([m, r['k'], what, 'part of the story']); continue
                self.miss(m, r['k'], 'gone', text, proof, what)
        for r in tr:
            what = f"{r['c']} {r.get('n', '')}".strip()
            if 'SECURITY_CAMERA' in evn.get(r['k'], ''): assert 'checkevent EVENT_TEAM_ROCKET_BASE_POPULATION' in self.raw[m]; self.miss(m, r['k'], 'gone', 'Gone after the Rocket hideout is cleared', 'maps/TeamRocketBaseB1F.asm SecurityCamera: checkevent EVENT_TEAM_ROCKET_BASE_POPULATION', what)
            if m == 'BURNED_TOWER_1F' and r['c'] == 'Rival':
                u = self.raw['GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES']; assert 'setevent EVENT_RIVAL_BURNED_TOWER' in u
                if self.crystal: self.log['not_missable'].append([m, r['k'], what, "Morty's gym needs Burned Tower first"])
                else: self.miss(m, r['k'], 'gone', 'Gone after the rival battle in the Goldenrod Underground', 'maps/GoldenrodUndergroundSwitchRoomEntrances.asm: setevent EVENT_RIVAL_BURNED_TOWER', what)
            if m == 'CIANWOOD_CITY' and r['c'] == 'Mysticalman': assert 'setmapscene CIANWOOD_CITY, SCENE_CIANWOODCITY_NOOP' in self.raw['TIN_TOWER_1F']; self.miss(m, r['k'], 'gone', 'Gone after battling Suicune', 'maps/TinTower1F.asm: setmapscene CIANWOOD_CITY, SCENE_CIANWOODCITY_NOOP', what)

    def finish(self, m, o):
        d = self.data[m]; keep = [(x, k) for x, k in zip(o['xt'], o['xk']) if k not in self.drop[m]]; o['xt'], o['xk'] = [x for x, _ in keep], [k for _, k in keep]; assert all(x[0] in ('tree', 'item') for x in o['xt']), (m, o['xt'])
        self.missed(m, o['tr']); self.when(m, o); have = {*o['vk'], *o['hk'], *o['xk'], *(t['k'] for t in o['tr'] + d['pm'] + d['td'])}; assert {*d['mi'], *d['cd']} <= have, (m, {*d['mi'], *d['cd']} - have)
        for k in ('sh', 'td', 'pm', 'hl', 'mi', 'cd'):
            if d[k]: o[k] = d[k]
        # what comes back: fruit trees, the weekly Lapras and Moon Stone, everything without a flag that is not named here
        rp = [k for k in have if k[0] == 't' or k in ('x:UNION_CAVE_B2F:static:LAPRAS', 'x:TRAINER_HOUSE_B1F:battle:CAL') or k == f"e{self.ev['EVENT_MOUNT_MOON_SQUARE_HIDDEN_MOON_STONE']}" or re.match(r'x:\w+:item:', k) and k not in ONCE]
        if rp: o['rp'] = sorted(rp)
        return o
