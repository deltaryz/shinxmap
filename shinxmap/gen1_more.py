"""Gen 1: shops, prizes, in-game trades, gift and overworld Pokemon, healers, rivals and what can be missed.
Tables are read from the disassembly's data files, positions from data/maps/objects, conditions from scripts/. Every rule asserts the script line it rests on.

  sh  [{at, t, w?, c?, v?, l: [[name, price, level?]]}]   c: 'coins' instead of yen; w: when; v: version
  td  [{x, y, k, want, get, nick, f: [text]}]             pm  [{t: gift|wild|battle, x, y, n, l, k, h?, v?}]
  hl  [[x, y]] healer tiles, hw: until when                mi  {key: ['gone'|'one', text]}
  xt, xk  what people hand over, and its keys              cd  {key: condition}"""
import re

from extract import SOURCES

# what people hand over besides coins, fossils and Oak's Poke Balls: flag, script, text constant of the person, name, item constant
GIFTS = [
    ('EVENT_GOT_OAKS_PARCEL', 'ViridianMart', 'CLERK', "Oak's Parcel", 'OAKS_PARCEL'), ('EVENT_GOT_TOWN_MAP', 'BluesHouse', 'DAISY_SITTING', 'Town Map', 'TOWN_MAP'),
    ('EVENT_GOT_POTION_SAMPLE', 'Route1', 'YOUNGSTER1', 'Potion', 'POTION'), ('EVENT_GOT_NUGGET', 'Route24', 'COOLTRAINER_M1', 'Nugget', 'NUGGET'),
    ('EVENT_GOT_SS_TICKET', 'BillsHouse', 'BILL_SS_TICKET', 'S.S. Ticket', 'S_S_TICKET'), ('EVENT_GOT_BIKE_VOUCHER', 'PokemonFanClub', 'CHAIRMAN', 'Bike Voucher', 'BIKE_VOUCHER'),
    ('EVENT_GOT_BICYCLE', 'BikeShop', 'CLERK', 'Bicycle', 'BICYCLE'), ('EVENT_GOT_OLD_AMBER', 'Museum1F', 'SCIENTIST2', 'Old Amber', 'OLD_AMBER'),
    ('EVENT_GOT_COIN_CASE', 'CeladonDiner', 'GYM_GUIDE', 'Coin Case', 'COIN_CASE'), ('EVENT_GOT_ITEMFINDER', 'Route11Gate2F', 'OAKS_AIDE', 'Itemfinder', 'ITEMFINDER'),
    ('EVENT_GOT_EXP_ALL', 'Route15Gate2F', 'OAKS_AIDE', 'Exp.All', 'EXP_ALL'), ('EVENT_GOT_POKE_FLUTE', 'MrFujisHouse', 'MR_FUJI', 'Pok\u00e9 Flute', 'POKE_FLUTE'),
    ('EVENT_GOT_MASTER_BALL', 'SilphCo11F', 'SILPH_PRESIDENT', 'Master Ball', 'MASTER_BALL'),
    ('EVENT_GOT_HM01', 'SSAnneCaptainsRoom', 'CAPTAIN', 'HM01 Cut', 'HM_CUT'), ('EVENT_GOT_HM02', 'Route16FlyHouse', 'BRUNETTE_GIRL', 'HM02 Fly', 'HM_FLY'), ('EVENT_GOT_HM03', 'SafariZoneSecretHouse', 'FISHING_GURU', 'HM03 Surf', 'HM_SURF'),
    ('EVENT_GOT_HM04', 'WardensHouse', 'WARDEN', 'HM04 Strength', 'HM_STRENGTH'), ('EVENT_GOT_HM05', 'Route2Gate', 'OAKS_AIDE', 'HM05 Flash', 'HM_FLASH'),
    ('EVENT_GOT_TM34', 'PewterGym', 'BROCK', 'TM34 Bide', 'TM_BIDE'), ('EVENT_GOT_TM11', 'CeruleanGym', 'MISTY', 'TM11 BubbleBeam', 'TM_BUBBLEBEAM'), ('EVENT_GOT_TM24', 'VermilionGym', 'LT_SURGE', 'TM24 Thunderbolt', 'TM_THUNDERBOLT'),
    ('EVENT_GOT_TM21', 'CeladonGym', 'ERIKA', 'TM21 Mega Drain', 'TM_MEGA_DRAIN'), ('EVENT_GOT_TM06', 'FuchsiaGym', 'KOGA', 'TM06 Toxic', 'TM_TOXIC'), ('EVENT_GOT_TM46', 'SaffronGym', 'SABRINA', 'TM46 Psywave', 'TM_PSYWAVE'),
    ('EVENT_GOT_TM38', 'CinnabarGym', 'BLAINE', 'TM38 Fire Blast', 'TM_FIRE_BLAST'), ('EVENT_GOT_TM27', 'ViridianGym', 'GIOVANNI', 'TM27 Fissure', 'TM_FISSURE'),
    ('EVENT_GOT_TM41', 'CeladonCity', 'GRAMPS3', 'TM41 Softboiled', 'TM_SOFTBOILED'), ('EVENT_GOT_TM18', 'CeladonMart3F', 'CLERK', 'TM18 Counter', 'TM_COUNTER'), ('EVENT_GOT_TM13', 'CeladonMartRoof', 'LITTLE_GIRL', 'TM13 Ice Beam', 'TM_ICE_BEAM'),
    ('EVENT_GOT_TM48', 'CeladonMartRoof', 'LITTLE_GIRL', 'TM48 Rock Slide', 'TM_ROCK_SLIDE'), ('EVENT_GOT_TM49', 'CeladonMartRoof', 'LITTLE_GIRL', 'TM49 Tri Attack', 'TM_TRI_ATTACK'),
    ('EVENT_GOT_TM35', 'CinnabarLabMetronomeRoom', 'SCIENTIST1', 'TM35 Metronome', 'TM_METRONOME'), ('EVENT_GOT_TM31', 'CopycatsHouse2F', 'COPYCAT', 'TM31 Mimic', 'TM_MIMIC'), ('EVENT_GOT_TM29', 'MrPsychicsHouse', 'MR_PSYCHIC', 'TM29 Psychic', 'TM_PSYCHIC_M'),
    ('EVENT_GOT_TM39', 'Route12Gate2F', 'BRUNETTE_GIRL', 'TM39 Swift', 'TM_SWIFT'), ('EVENT_GOT_TM36', 'SilphCo2F', 'SILPH_WORKER_F', 'TM36 Selfdestruct', 'TM_SELFDESTRUCT'), ('EVENT_GOT_TM42', 'ViridianCity', 'FISHER', 'TM42 Dream Eater', 'TM_DREAM_EATER'),
    ('TOGGLE_CERULEAN_ROCKET', 'CeruleanCity', 'ROCKET', 'TM28 Dig', 'TM_DIG'),      # no flag of its own: the thief leaves when he has handed it over
    ('s3', 'VermilionOldRodHouse', 'FISHING_GURU', 'Old Rod', 'OLD_ROD'), ('s4', 'FuchsiaGoodRodHouse', 'FISHING_GURU', 'Good Rod', 'GOOD_ROD'), ('s5', 'Route12SuperRodHouse', 'FISHING_GURU', 'Super Rod', 'SUPER_ROD')]


class More:
    def __init__(self, g, keys, names, versions):
        self.g, self.K, self.names, self.versions = g, keys, names, versions
        self.src = g.src; self.full = g.cfg.get('SOURCE') or g.src.parent / 'gsc/gen1' / g.src.name; self.yellow = g.yellow
        self.data = {m: dict(sh=[], td=[], pm=[], hl=[], mi={}, cd={}, xt=[], xk=[]) for m in set(g.ids.values())}
        self.log = dict(shops=[], trades=[], pokemon=[], healers=[], not_healers=[], missable=[], not_missable=[])
        self.text, self.stats = {}, {}                          # map label -> script text of all its files
        for f in sorted((self.src / 'scripts').glob('*.asm')): n = re.sub(r'_\d$', '', f.stem); self.text[n] = self.text.get(n, '') + '\n' + f.read_text()
        self.tm = re.findall(r'^\s*add_tm (\w+)', self.rd('constants/item_constants.asm'), re.M); assert len(self.tm) == 50
        self.shops(); self.trades(); self.pokemon(); self.healers(); self.gifts()

    # ---- helpers
    def rd(self, p): return (self.src / p).read_text()
    def blocks(self, lab): return [b for b in re.split(r'^(?=\w+:)', self.text[lab], flags=re.M) if re.match(r'\w+:', b)]
    def block(self, lab, name): return next(b for b in self.blocks(lab) if b.startswith(name + ':'))
    def mapid(self, label): return self.g.ids[re.search(r'map_header \w+, (\w+)', self.rd(f'data/maps/headers/{label}.asm'))[1]]
    def at(self, label, text):
        """tile of the person or sign with this text constant"""
        h = re.search(rf'(?:object_event|bg_event)\s+(\d+),\s*(\d+),.*\b{text}\b', self.rd(f'data/maps/objects/{label}.asm')); assert h, (label, text); return [int(h[1]), int(h[2])]
    def const(self, label, pointer):
        h = re.search(rf'dw_const {pointer},\s*(TEXT_\w+)', self.text[label]); assert h, (label, pointer); return h[1]
    def ev(self, n): return f'e{self.K.ev[n]}'
    def tg(self, n): return f'o{self.K.tg[n]}'
    def mon(self, c): return self.names[c]
    def item(self, c): return f"TM{self.tm.index(c[3:]) + 1:02} {re.sub('_M$', '', c[3:]).replace('_', ' ').title().replace('Double Edge', 'Double-Edge')}" if c.startswith('TM_') else c
    def miss(self, m, k, kind, text, proof, what=''):
        old = self.data[m]['mi'].get(k); assert old is None or old == [kind, text], (m, k, old)
        self.data[m]['mi'][k] = [kind, text]; self.log['missable'].append([self.g.const[m], k, what, kind, text, proof])

    # ---- shops
    def price(self, it):
        if not hasattr(self, '_price'):
            self._price = {n: int(p) for p, n in re.findall(r'bcd3 (\d+)\s*; (\w+)', self.rd('data/items/prices.asm'))}
            tm = [int(x) * 1000 for x in re.findall(r'nybble (\d+)\s*; TM', self.rd('data/items/tm_prices.asm'))]; assert len(tm) == 50
            self._price |= {'TM_' + n: p for n, p in zip(self.tm, tm)}
        return self._price[it]

    def shops(self):
        bl = re.split(r'^(\w+)::', self.rd('data/items/marts.asm'), flags=re.M)[1:]
        for lab, body in zip(bl[::2], bl[1::2]):
            stock = [s.strip() for s in re.search(r'script_mart (.*)', body)[1].split(',')]
            if 'unreferenced' in body.split('script_mart')[0]: assert not any(re.search(rf'\b{lab}\b', t) for t in self.text.values()); self.log['shops'].append([lab, 'unused in the game']); continue
            f = [k for k, t in self.text.items() if re.search(rf'dw_const {lab},', t)]; assert len(f) == 1, (lab, f)
            m = self.mapid(f[0]); self.data[m]['sh'].append(dict(at=self.at(f[0], self.const(f[0], lab)), t='Clerk', l=[[self.item(s), self.price(s)] for s in stock])); self.log['shops'].append([lab, self.g.const[m], len(stock)])
        v = [[a, int(b)] for a, b in re.findall(r'^\s*vend_item (\w+),\s*(\d+)', self.rd('data/items/vending_prices.asm'), re.M)]; assert len(v) == 3
        self.data[self.g.ids['CELADON_MART_ROOF']]['sh'].append(dict(at=self.at('CeladonMartRoof', 'TEXT_CELADONMARTROOF_VENDING_MACHINE1'), also=[self.at('CeladonMartRoof', f'TEXT_CELADONMARTROOF_VENDING_MACHINE{i}') for i in (2, 3)], t='Vending machine', l=v)); self.log['shops'].append(['VendingPrices', 'CELADON_MART_ROOF', 3])
        clerk = next(b for b in self.blocks('GameCorner') if re.search(r'ld a, \$10\n\s*ldh \[hMoney \+ 1\], a', b)); name = clerk.split(':')[0]; assert re.search(r'ld a, \$50\n\s*ldh \[hCoins \+ 1\], a', clerk), clerk
        self.data[self.g.ids['GAME_CORNER']]['sh'].append(dict(at=self.at('GameCorner', self.const('GameCorner', name)), t='Coins', l=[['50 Coins', 1000]])); self.log['shops'].append([name, 'GAME_CORNER', 1])
        sh = self.data[self.g.ids['GAME_CORNER_PRIZE_ROOM']]['sh']
        for ver in self.versions:
            cut = lambda s: re.sub(r'IF DEF\(_(RED|BLUE)\)(.*?)ENDC', lambda h: h[2] if h[1].lower() == ver else '', s, flags=re.S)
            rd = lambda f: cut((SOURCES[ver][0] / f'data/events/{f}.asm').read_text()); z = rd('prizes'); lv = dict(re.findall(r'^\s*db (\w+),\s*(\d+)', rd('prize_mon_levels'), re.M))
            part = lambda n: re.split(r'^\w+:', z.split(f'\n{n}:', 1)[1], maxsplit=1, flags=re.M)[0]
            for i, a in enumerate(('PrizeMenuMon1', 'PrizeMenuMon2', 'PrizeMenuTMs'), 1):
                what, cost = re.findall(r'^\s*db ([A-Z]\w+)', part(a + 'Entries'), re.M), [int(c) for c in re.findall(r'bcd2 (\d+)', part(a + 'Cost'))]; assert len(what) == len(cost) == 3, (ver, a, what, cost)
                q = dict(at=self.at('GameCornerPrizeRoom', f'TEXT_GAMECORNERPRIZEROOM_PRIZE_VENDOR_{i}'), t='Prizes', c='coins', l=[[self.item(w), c] if w.startswith('TM_') else [self.mon(w), c, int(lv[w])] for w, c in zip(what, cost)])
                if i < 3 and len(self.versions) > 1: q['v'] = ver
                if q not in sh: sh.append(q)
                self.log['shops'].append([a, ver, 3])
        sh.sort(key=lambda q: (q['at'], q.get('v') != self.versions[0]))

    # ---- trades
    def trades(self):
        idx = [c[10:] for c in re.findall(r'^\s*const (TRADE_FOR_\w+)', self.rd('constants/script_constants.asm'), re.M)]
        rows = re.findall(r'^\s*npctrade (\w+),\s*(\w+),\s*\w+,\s*"([^"]+)"', self.rd('data/events/trades.asm'), re.M); assert len(rows) == len(idx) == 10
        used = set()
        for lab in self.text:
            for b in self.blocks(lab):
                h = re.search(r'TRADE_FOR_(\w+)', b)
                if not h: continue
                assert 'predef DoInGameTradeDialogue' in self.text[lab] and 'wWhichTrade' in b; i = idx.index(h[1]); name = b.split(':')[0]; m = self.mapid(lab); assert i not in used; used.add(i)
                x, y = self.at(lab, self.const(lab, name)); a, z, nick = rows[i]; nick = self.g.cfg.get('NICKS', {}).get(nick, nick); evo = (self.yellow or self.g.cfg.get('TRADE_EVO')) and dict(MACHOKE='MACHAMP', HAUNTER='GENGAR', GRAVELER='GOLEM').get(z)
                if evo: assert 'InGameTrade_CheckForTradeEvo' in (self.full / 'engine/events/in_game_trades.asm').read_text()
                self.data[m]['td'].append(dict(x=x, y=y, k=f'n{i}', want=self.mon(a), get=self.mon(z), nick=nick, f=['Same level as the Pok\u00e9mon given', 'Random DVs and ID, OT TRAINER'] + ([f'Evolves into {self.mon(evo).title()} right away'] if evo else [])))
                self.stats[self.mon(z)] = self.base(z); self.log['trades'].append([i, h[1], self.g.const[m], f'scripts/{lab}.asm {name}'])
                if evo: self.data[m]['td'][-1]['evo'] = self.mon(evo); self.stats[self.mon(evo)] = self.base(evo)
        self.log['trades_unused'] = [idx[i] for i in range(10) if i not in used]; assert len(used) == (7 if self.yellow else 9), used

    def base(self, c):
        d = re.findall(r'^\s*db\s+(.*?)\s*(?:;|$)', self.rd(f"data/pokemon/base_stats/{c.lower().replace('_', '')}.asm"), re.M)
        s = next([int(x) for x in q.split(',')] for q in d if re.fullmatch(r'(\s*\d+\s*,){4}\s*\d+\s*', q)); ty = next(q for q in d if re.fullmatch(r'[A-Z_]+,\s*[A-Z_]+', q)).split(',')
        return [s, list(dict.fromkeys(x.strip().replace('_TYPE', '').title() for x in ty))]

    # ---- gifts and overworld Pokemon
    def put(self, c, t, at, n, l, k, how=''):
        m = self.g.ids[c]; r = dict(t=t, x=at[0], y=at[1], n=self.mon(n), l=l, k=k)
        if how: r['h'] = how
        self.data[m]['pm'].append(r); self.log['pokemon'].append([c, t, n, l, k]); return m

    def pokemon(self):
        T = self.text; mon = lambda lab, n, l: re.search(rf'lb bc, {n}, {l}\b', T[lab]) or re.search(rf'ld a, {n}\b', T[lab]) and re.search(rf'ld c, {l}\b', T[lab]); spot = self.at
        def gift(c, lab, text, n, l, k, how='', ok=True): assert ok and (n == 'PIKACHU' or mon(lab, n, l)), (lab, n); return self.put(c, 'gift', spot(lab, text), n, l, k, how)
        if self.yellow: gift('OAKS_LAB', 'OaksLab', 'TEXT_OAKSLAB_OAK1', 'PIKACHU', 5, 's51', 'From Oak', 'BIT_GOT_STARTER' in T['OaksLab'])
        else:
            for c in ('CHARMANDER', 'SQUIRTLE', 'BULBASAUR'):
                k = f'x:OAKS_LAB:gift:{c}'; m = self.put('OAKS_LAB', 'gift', spot('OaksLab', f'TEXT_OAKSLAB_{c}_POKE_BALL'), c, 5, k, 'Starter'); assert 'set BIT_GOT_STARTER, [hl]' in T['OaksLab']
                self.miss(m, k, 'one', 'Choose Charmander, Squirtle or Bulbasaur', 'scripts/OaksLab.asm: BIT_GOT_STARTER is set after one choice', c)
        gift('MT_MOON_POKECENTER', 'MtMoonPokecenter', 'TEXT_MTMOONPOKECENTER_MAGIKARP_SALESMAN', 'MAGIKARP', 5, self.ev('EVENT_BOUGHT_MAGIKARP'), 'Costs \u00a5500', re.search(r'ld a, \$5\n\s*ldh \[hMoney \+ 1\]', T['MtMoonPokecenter']))
        gift('CELADON_MANSION_ROOF_HOUSE', 'CeladonMansionRoofHouse', 'TEXT_CELADONMANSION_ROOF_HOUSE_EEVEE_POKEBALL', 'EEVEE', 25, self.tg('TOGGLE_CELADON_MANSION_EEVEE_GIFT'), 'In the Pok\u00e9 Ball')
        assert 'CheckEitherEventSet EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN' in T['FightingDojo']
        for c in ('HITMONLEE', 'HITMONCHAN'):
            k = self.ev(f'EVENT_GOT_{c}'); m = gift('FIGHTING_DOJO', 'FightingDojo', f'TEXT_FIGHTINGDOJO_{c}_POKE_BALL', c, 30, k, 'After the Karate Master'); self.miss(m, k, 'one', 'Choose Hitmonlee or Hitmonchan', 'scripts/FightingDojo.asm: CheckEitherEventSet EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN', c)
        gift('SILPH_CO_7F', 'SilphCo7F', 'TEXT_SILPHCO7F_SILPH_WORKER_M1', 'LAPRAS', 15, 's48', '', 'BIT_GOT_LAPRAS' in T['SilphCo7F'])
        assert re.search(r'ld c, 30\n\s*call GivePokemon', T['CinnabarLabFossilRoom'])
        for c, i in (('OMANYTE', 'Helix Fossil'), ('KABUTO', 'Dome Fossil'), ('AERODACTYL', 'Old Amber')):
            k = f'x:CINNABAR_LAB_FOSSIL_ROOM:gift:{c}'; m = self.put('CINNABAR_LAB_FOSSIL_ROOM', 'gift', spot('CinnabarLabFossilRoom', 'TEXT_CINNABARLABFOSSILROOM_SCIENTIST1'), c, 30, k, f'From the {i}')
            if c != 'AERODACTYL': self.miss(m, k, 'one', 'Omanyte or Kabuto, by the fossil taken in Mt Moon', 'scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject', c)
        have = {'FightingDojo', 'CeladonMansionRoofHouse', 'CinnabarLabFossilRoom', 'MtMoonPokecenter', 'SilphCo7F'}
        if self.yellow:
            have |= {'CeruleanMelaniesHouse', 'Route24', 'VermilionCity'}
            gift('CERULEAN_MELANIES_HOUSE', 'CeruleanMelaniesHouse', 'TEXT_CERULEANMELANIESHOUSE_MELANIE', 'BULBASAUR', 10, self.ev('EVENT_GOT_BULBASAUR_IN_CERULEAN'), 'When Pikachu is happy (147 or more)', 'cp 147' in T['CeruleanMelaniesHouse'])
            gift('ROUTE_24', 'Route24', 'TEXT_ROUTE24_COOLTRAINER_M4', 'CHARMANDER', 10, self.ev('EVENT_54F'), '', 'SetEvent EVENT_54F' in T['Route24'])
            gift('VERMILION_CITY', 'VermilionCity', 'TEXT_VERMILIONCITY_OFFICER_JENNY', 'SQUIRTLE', 10, self.ev('EVENT_GOT_SQUIRTLE_FROM_OFFICER_JENNY'), 'After Lt. Surge', 'BIT_THUNDERBADGE' in T['VermilionCity'])
        assert {k for k, t in T.items() if 'call GivePokemon' in t} == have                         # nobody else hands out a Pokemon
        ow = {k for k, t in T.items() if re.search(r'ld a, (?!OPP_)\w+\n\s*ld \[wCurOpponent\], a', t)}; assert ow == {'Route12', 'Route16', 'PokemonTower6F'} | ({'PalletTown', 'OaksLab', 'ViridianCity'} & ow), ow
        self.log['scripted_battles_left_out'] = [[x, 'the old man shows how to catch' if x == 'ViridianCity' else 'story scene, Oak catches it'] for x in sorted(ow - {'Route12', 'Route16', 'PokemonTower6F'})]
        for r in ('12', '16'):
            t = T['Route' + r]; e = f'EVENT_BEAT_ROUTE{r}_SNORLAX'; assert re.search(r'ld a, SNORLAX\n\s*ld \[wCurOpponent\], a\n\s*ld a, 30', t) and f'SetEvent {e}' in t and f'TOGGLE_ROUTE_{r}_SNORLAX' in t
            m = self.put('ROUTE_' + r, 'wild', spot('Route' + r, f'TEXT_ROUTE{r}_SNORLAX'), 'SNORLAX', 30, self.ev(e), 'Pok\u00e9 Flute'); self.miss(m, self.ev(e), 'gone', 'Disappears after the battle, win or lose', f'scripts/Route{r}.asm: HideObject before the battle, so it is gone after a loss too', 'SNORLAX')
        t = T['PokemonTower6F']; assert re.search(r'ld a, RESTLESS_SOUL\n\s*ld \[wCurOpponent\], a\n\s*ld a, 30', t); x, y = map(int, re.search(r'dbmapcoord\s+(\d+),\s*(\d+)', t).groups())
        self.put('POKEMON_TOWER_6F', 'battle', [x, y], 'MAROWAK', 30, self.ev('EVENT_BEAT_GHOST_MAROWAK'), "The ghost, can't be caught")

    def statics(self, m, tr):
        """wild Pokemon stored in trainer slots leave the trainer list"""
        keep = []
        for r in tr:
            if 'w' not in r: keep.append(r); continue
            n, l = r['w']; q = dict(t='wild', x=r['x'], y=r['y'], n=n, l=l, k=r['k']); self.data[m]['pm'].append(q); self.log['pokemon'].append([self.g.const[m], 'wild', n, l, r['k']])
            if n in ('VOLTORB', 'ELECTRODE'): q['h'] = 'Looks like an item ball'
            self.miss(m, r['k'], 'gone', 'Disappears when defeated, caught, or player runs', 'home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out', n)
        return keep

    # ---- healers
    def healers(self):
        for lab in sorted(self.text):
            for b in self.blocks(lab):
                if 'script_pokecenter_nurse' not in b and not re.search(r'(predef|call) HealParty', b): continue
                name = b.split(':')[0]; m = self.mapid(lab); row = [self.g.const[m], f'scripts/{lab}.asm {name}']
                if lab == 'OaksLab': self.log['not_healers'].append(row + ['once, after the rival battle']); continue
                if lab == 'PokemonTower5F': at = [list(map(int, c)) for c in re.findall(r'dbmapcoord\s+(\d+),\s*(\d+)', self.text[lab])]; assert len(at) == 4
                elif lab == 'RedsHouse1F': at = [self.at(lab, 'TEXT_REDSHOUSE1F_MOM')]; row[1] += ', once the player has a Pokemon'
                elif lab == 'SilphCo9F': at = [self.at(lab, 'TEXT_SILPHCO9F_NURSE')]; row[1] += ', until Giovanni is beaten'; assert re.search(r'CheckEvent EVENT_BEAT_SILPH_CO_GIOVANNI\n\s*jr nz, \.beat_giovanni\n(?:.*\n){2}\s*predef HealParty', b), b; self.data[m]['hw'] = 'until Giovanni is beaten'
                else: at = [self.at(lab, self.const(lab, name))]
                self.data[m]['hl'] += at; self.log['healers'].append(row + [at])
        assert len(self.log['healers']) == 15 and len(self.log['not_healers']) == 1, self.log['healers']

    # ---- Game Corner: coins on the floor, found like hidden items
    def coins(self, m):
        if self.g.const[m] != 'GAME_CORNER': return []
        l = [[int(x), int(y), int(n)] for x, y, n in re.findall(r'hidden_event\s+(\d+),\s*(\d+), HiddenCoins, COIN ?\+ ?(\d+)', self.rd('data/events/hidden_events.asm'))]
        t = (self.full / 'engine/events/hidden_items.asm').read_text(); assert re.search(r'cp 40\n\s*jr z, \.bcd20', t) and len(l) == 12, l
        return [[x, y, f'{20 if n == 40 else n} Coins'] for x, y, n in l]      # the one worth 40 pays 20: the game jumps to the wrong amount

    def can_find(self, m, l):
        """without the two nobody can pick up: the Nugget of the Safari Zone Gate lies past the edge of the map; on 12,15 of the Game Corner the slot machine, earlier in the list, answers instead"""
        lost = {'SAFARI_ZONE_GATE': [10, 1, 'NUGGET'], 'GAME_CORNER': [12, 15, '10 Coins']}.get(self.g.const[m]); M = self.g.maps[m]
        if lost:
            assert lost in l, l; l = [i for i in l if i != lost]
            if lost[2] == 'NUGGET': assert lost[0] >= M['w']
            else: t = self.rd('data/events/hidden_events.asm'); a = [q.start() for q in re.finditer(r'hidden_event\s+12,\s*15, (?:StartSlotMachine|HiddenCoins)', t)]; assert len(a) == 2 and 'StartSlot' in t[a[0]:a[0] + 60]
        assert all(x < M['w'] and y < M['h'] for x, y, n in l), l
        return l

    # ---- items people hand over
    def give(self, m, at, name, k): self.data[m]['xt'].append(['item', *at, name]); self.data[m]['xk'].append(k)
    def gifts(self):
        I, T = self.g.ids, self.text; g = I['GAME_CORNER']
        for b in self.blocks('GameCorner'):
            h = re.search(r'SetEvent (EVENT_GOT_(\d+)_COINS\w*)', b)
            if h: self.give(g, self.at('GameCorner', self.const('GameCorner', b.split(':')[0])), f'{h[2]} Coins', self.ev(h[1]))
        assert len(self.data[g]['xt']) == 3; m = I['MT_MOON_B2F']
        for c in ('DOME', 'HELIX'):
            assert f'SetEvent EVENT_GOT_{c}_FOSSIL' in T['MtMoonB2F']; k = self.ev(f'EVENT_GOT_{c}_FOSSIL'); self.give(m, self.at('MtMoonB2F', f'TEXT_MTMOONB2F_{c}_FOSSIL'), f'{c.title()} Fossil', k); self.miss(m, k, 'one', 'Choose one fossil', 'scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject', f'{c} FOSSIL')
        o = I['OAKS_LAB']; b = self.block('OaksLab', 'OaksLabOak1Text'); assert re.search(r'cp 2\s*\n\s*jr c', b) and 'IsItemInBag' in b and 'EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE' in b
        k = self.ev('EVENT_GOT_POKEBALLS_FROM_OAK'); self.give(o, self.at('OaksLab', 'TEXT_OAKSLAB_OAK1'), '5 Pok\u00e9 Balls', k)
        self.miss(o, k, 'gone', 'After the rival on Route 22, with one species owned and no Pok\u00e9 Balls', 'scripts/OaksLab.asm OaksLabOak1Text: wPokedexOwned cp 2, IsItemInBag POKE_BALL, EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE', '5 POKE BALLS')
        rod = {'s3': 'OLD', 's4': 'GOOD', 's5': 'SUPER'}
        for ev, lab, who, name, const in GIFTS:
            t, m, k = T[lab], self.mapid(lab), ev if ev in rod else self.tg(ev) if ev.startswith('TOGGLE') else self.ev(ev)
            assert re.search(rf'\b{const}\b', t) and re.search(r'call GiveItem|OaksAideScript', t), (lab, const); sets = f'set BIT_GOT_{rod[ev]}_ROD' if ev in rod else ev if ev.startswith('TOGGLE') else f'Set(Event|EventReuseHL) {ev}'
            assert re.search(rf'{sets}\b', t), (lab, ev); assert not any(re.search(rf'ResetEvents? [^\n]*\b{ev}\b', q) for q in T.values()), ev
            self.give(m, self.at(lab, f'TEXT_{lab.upper()}_{who}'), name, k); h = re.search(rf'ld a, (\d+)\n\s*ldh \[hOaksAideRequirement\], a\n\s*ld a, {const}\n', t); assert bool(h) == (who == 'OAKS_AIDE'), lab
            if h: self.data[m]['cd'][k] = f'{h[1]} species caught'

    # ---- rivals: most stand on the map without a trainer class, the script picks the team
    def rivals(self, m, tr, party, cls):
        Y = self.yellow; c = self.g.const[m]
        R = {'OAKS_LAB': [('OaksLab', None, 1, [1] if Y else [1, 2, 3])], 'SS_ANNE_2F': [('SSAnne2F', None, 2, [1] if Y else [1, 2, 3])],
             'ROUTE_22': [('Route22', 'TEXT_ROUTE22_RIVAL1', 1, [2] if Y else [4, 5, 6], 'EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE'), ('Route22', 'TEXT_ROUTE22_RIVAL2', 2, [8, 9, 10] if Y else [10, 11, 12], 'EVENT_BEAT_ROUTE22_RIVAL_2ND_BATTLE')],
             'CERULEAN_CITY': [('CeruleanCity', 'TEXT_CERULEANCITY_RIVAL', 1, [3] if Y else [7, 8, 9], 'EVENT_BEAT_CERULEAN_RIVAL')],
             'POKEMON_TOWER_2F': [('PokemonTower2F', 'TEXT_POKEMONTOWER2F_RIVAL', 2, [2, 3, 4] if Y else [4, 5, 6], 'EVENT_BEAT_POKEMON_TOWER_RIVAL')],
             'SILPH_CO_7F': [('SilphCo7F', 'TEXT_SILPHCO7F_RIVAL', 2, [5, 6, 7] if Y else [7, 8, 9], 'EVENT_BEAT_SILPH_CO_RIVAL')], 'CHAMPIONS_ROOM': [('ChampionsRoom', 'TEXT_CHAMPIONSROOM_RIVAL', 3, [1, 2, 3], 'EVENT_BEAT_CHAMPION_RIVAL')]}.get(c, [])
        for lab, text, k, nums, *ev in R:
            assert f'OPP_RIVAL{k}' in self.text[lab], (lab, k); teams = [[[p['species'], p['level'], p['moves']] for p in party(m, cls[f'RIVAL{k}'], n)] for n in nums]
            if text is None: r = next(r for r in tr if r['c'].startswith('RIVAL'))
            else: x, y = self.at(lab, text); r = dict(x=x, y=y, mv=255, dr=255, s=None, k=self.ev(ev[0])); assert re.search(rf'SetEvent(ReuseHL)? {ev[0]}', self.text[lab]); tr.append(r)
            r['c'], r['p'] = 'RIVAL', teams[0]
            if len(teams) == 3:                                 # his starter beats the player's; Yellow: his Eevee depends on how the first two battles went
                last = [t[-1][0] for t in teams]; head = [f'His Eevee is {n}' for n in ('Jolteon', 'Flareon', 'Vaporeon')] if Y else [f'Player chose {n}' for n in ('Charmander', 'Squirtle', 'Bulbasaur')]
                assert all(n.split()[-1] == l for n, l in zip(head, last)) or 'Eevee' in last if Y else [x[0] for x in last] in (['S', 'B', 'C'], ['W', 'I', 'C'], ['B', 'V', 'C']), (c, last)
                r['th'] = head[0]; r['re'] = [dict(t=h, c='RIVAL', p=p) for h, p in zip(head[1:], teams[1:])]
        duo = {'MT_MOON_B2F': ('MtMoonB2F', 42, 'EVENT_BEAT_MT_MOON_3_JESSIE_JAMES'), 'ROCKET_HIDEOUT_B4F': ('RocketHideoutB4F', 43, 'EVENT_BEAT_ROCKET_HIDEOUT_4_JESSIE_JAMES'),
               'POKEMON_TOWER_7F': ('PokemonTower7F', 44, 'EVENT_BEAT_POKEMONTOWER_7_JESSIE_JAMES'), 'SILPH_CO_11F': ('SilphCo11F', 45, 'EVENT_BEAT_SILPH_CO_11F_JESSIE_JAMES')}.get(c) if Y else None
        if duo:                                                 # one battle for the two, started by the script when the player walks past
            lab, n, ev = duo; assert re.search(rf'ld a, OPP_ROCKET\n\s*ld \[wCurOpponent\], a\n\s*ld a, \${n:x}\n', self.text[lab]) and re.search(rf'SetEvent(ReuseHL)? {ev}\b', self.text[lab]), duo
            x, y = self.at(lab, f'TEXT_{lab.upper()}_JESSIE'); tr.append(dict(x=x, y=y, mv=255, dr=255, s=None, k=self.ev(ev), c='ROCKET', n='Jessie & James', p=[[p['species'], p['level'], p['moves']] for p in party(m, cls['ROCKET'], n)]))
        if c == 'ROUTE_22':
            t = self.text['PewterGym']; assert re.search(r'TOGGLE_ROUTE_22_RIVAL_1\n.*\n\s*predef HideObject', t) and 'ResetEvents EVENT_1ST_ROUTE22_RIVAL_BATTLE' in t
            self.miss(m, self.ev('EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE'), 'gone', 'Gone after beating Brock', 'scripts/PewterGym.asm: HideObject TOGGLE_ROUTE_22_RIVAL_1, ResetEvents EVENT_1ST_ROUTE22_RIVAL_BATTLE', 'RIVAL')
        return tr

    # ---- what a later event takes away
    LEAD = dict(PEWTER_GYM=('PewterGym', 'Brock'), CERULEAN_GYM=('CeruleanGym', 'Misty'), VERMILION_GYM=('VermilionGym', 'Lt. Surge'), CELADON_GYM=('CeladonGym', 'Erika'), FUCHSIA_GYM=('FuchsiaGym', 'Koga'), SAFFRON_GYM=('SaffronGym', 'Sabrina'),
                CINNABAR_GYM=('CinnabarGym', 'Blaine'), VIRIDIAN_GYM=('ViridianGym', 'Giovanni'), FIGHTING_DOJO=('FightingDojo', 'the Karate Master'))

    def missed(self, m, o):
        c = self.g.const[m]
        if c in self.LEAD:
            lab, who = self.LEAD[c]; t = self.text[lab]; off = set()
            for a, b in re.findall(r'SetEventRange (EVENT_\w+), (EVENT_\w+)', t): off |= set(range(self.K.ev[a], self.K.ev[b] + 1))
            for l in re.findall(r'deactivate gym trainers\n\s*SetEvents? ([^\n]+)', t): off |= {self.K.ev[e.strip()] for e in l.split(',')}
            off -= {self.K.ev['EVENT_BEAT_KARATE_MASTER']}; hit = [r for r in o['tr'] if r['k'][0] == 'e' and int(r['k'][1:]) in off]; assert len(hit) == len(o['tr']) - 1 > 0, (c, len(hit), len(o['tr']))
            for r in hit: self.miss(m, r['k'], 'gone', f'No battle after beating {who}', f'scripts/{lab}.asm: the win sets the beaten flag of every trainer there', r['c'])
        if c.startswith('SS_ANNE_'):
            assert 'VermilionDockSSAnneLeavesScript' in self.text['VermilionDock'] and 'EVENT_GOT_HM01' in self.text['VermilionDock']
            for k, w in [*zip(o['vk'], (i[2] for i in o['vi'])), *zip(o['hk'], (i[2] for i in o['hi'])), *((r['k'], r['c']) for r in o['tr'])]:
                if w == 'RIVAL': self.log['not_missable'].append([c, k, w, 'he blocks the way to HM01, and the ship only leaves after HM01']); continue
                self.miss(m, k, 'gone', 'Gone when the ship leaves, after HM01 Cut', 'scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT', w)
        if re.fullmatch(r'SILPH_CO_\d+F', c):
            ids = {self.K.tg[h]: h for h in set(re.findall(r'TOGGLE_SILPH_CO_\w+', self.text['SilphCo11F']))}
            for z in self.g.maps[m]['objs']:
                if z['flags'] & 0x80 or not z['flags'] & 0x40: continue
                i = self.K.toggle.get((m, z['i'])); r = next(r for r in o['tr'] if (r['x'], r['y']) == (z['x'], z['y']))
                if i not in ids: self.log['not_missable'].append([c, r['k'], r['c'], 'stays']); continue
                if r['c'] == 'GIOVANNI': self.log['not_missable'].append([c, r['k'], r['c'], 'he is the event']); continue
                self.miss(m, r['k'], 'gone', 'Gone after beating Giovanni on 11F', f'scripts/SilphCo11F.asm: HideObject {ids[i]}', r['c'])

    def finish(self, m, o):
        d = self.data[m]; self.missed(m, o)
        for p in self.K.pairs:                                  # Japanese Red and Green (jp.py)
            if p[0][0] != m: continue
            l = [next((k, i[2]) for k, i in zip(o['hk'], o['hi']) if (i[1], i[0]) == (y, x)) for _, y, x in p]; n = sorted({q[1] for q in l}, key=lambda q: int(q.split()[0])); assert len(l) == 2
            for k, name in l: self.miss(m, k, 'one', 'Choose one: ' + ' or '.join(n) if len(n) > 1 else 'Choose one of two: ' + n[0], 'data/events/hidden_coins.asm with FindHiddenItemOrCoinsIndex: both have the same flag', name)
        for k in ('sh', 'td', 'pm', 'hl', 'hw', 'mi', 'cd'):
            if d.get(k): o[k] = d[k]
        if d['xt']: o['xt'], o['xk'] = d['xt'], d['xk']
        return o
