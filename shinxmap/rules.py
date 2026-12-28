"""What excludes what, and what proves that something is gone: build.py and gsc_export.py put it into the map files, comp_build.py reads it from there.

  ch  choices, [{o: [option, ...], e?, v?}]. Taking one option locks out the others.
      v: only in this game of the file
      option  {n: name, k: [keys of the thing itself], d: [species it gives], f: [species it becomes], s: [species of the other options the player still sees]}
      f only where the evolutions are lost with it; an option without d is a species something evolves into: the one Eevee of Gen 1, the stones a save gets once (single() below)
      e: 1  the game picks (Odd Egg) and every one can be had another way: counts once, locks nothing
  nv  [keys] no single English cartridge gives: Unobtainable in the completion pane, in no total
  ms  [{p: [proof, ...], k: [keys], s?, h?}]. One proof ticked and a key of k not: that one is missed. A proof is "key" or "key&key", own>1 is two species caught
      s: 1  only with an imported save: the proof is the battle itself, and a player who ticks it by hand may be about to tick Caught
      h: 1  only without one: a save does not tell whether these were done

tests/full_reach.py proves the Pokemon category reachable with every choice."""
import re

SELF = ('Disappears after the battle', 'Disappears when defeated')      # the mark is about the battle itself: nothing else proves it lost


def evolutions(src, num):
    """dex number -> [(way, dex number it becomes)]. num: folded name -> dex number"""
    f = next(p for p in (src / 'data/pokemon/evos_moves.asm', src / 'data/pokemon/evos_attacks.asm') if p.exists()); out = {}; at = None
    for l in f.read_text().splitlines():
        if h := re.match(r'(\w+?)Evos(?:Moves|Attacks):', l): at = num.get(fold(h[1]))
        elif h := re.match(r'\s*db (EVOLVE_\w+),.*?(\w+)\s*(?:;.*)?$', l): assert at, l; out.setdefault(at, []).append((h[1], num[fold(h[2])]))
    return out


fold = lambda s: re.sub('[^a-z0-9]', '', s.lower().replace('♀', 'f').replace('♂', 'm'))


def numbers(src):
    """folded name -> National Dex number, from the decompilation"""
    p = src / 'constants/pokedex_constants.asm'
    l = re.findall(r'^\s*const DEX_(\w+)', p.read_text(), re.M) if p.exists() else re.findall(r'^\s*const (\w+)\s*; [0-9a-f]{2}', (src / 'constants/pokemon_constants.asm').read_text().split('const EGG')[0], re.M)[:251]
    assert len(l) in (151, 251) and l[0] == 'BULBASAUR', (len(l), l[:3]); return {fold(n): i + 1 for i, n in enumerate(l)}


STONES = {'FIRE_STONE': 'Fire Stone', 'WATER_STONE': 'Water Stone', 'LEAF_STONE': 'Leaf Stone', 'THUNDERSTONE': 'Thunderstone'}


def single(src):
    """the stones of Gen 2 that one save gets once, and what each evolves: {stone: [(from, into)]}. No shop sells one. In Gold and Silver Bill's grandfather gives one of each;
    in Crystal four trainers on the phone find another now and then: their script clears its flag at the gift, so that gift comes back. Mystery Gift takes a second player"""
    evo = (src / 'data/pokemon/evos_attacks.asm').read_text(); num = numbers(src); out = {}
    assert not any(s in (src / 'data/items/marts.asm').read_text() for s in STONES)
    for s in STONES:
        gifts = [b for p in sorted(src.glob('maps/*.asm')) for b in re.findall(rf'verbosegiveitem {s}\n(.*?)\n\n', p.read_text(), re.S)]; assert gifts, s
        if any('clearflag ENGINE_' in b for b in gifts): continue
        assert len(gifts) == 1 and 'setevent EVENT_GOT_' in gifts[0], (s, gifts); at = None; out[s] = []
        for l in evo.splitlines():
            if h := re.match(r'(\w+?)EvosAttacks:', l): at = num.get(fold(h[1]))
            elif h := re.match(rf'\s*db EVOLVE_ITEM, {s}, (\w+)', l): out[s].append((at, num[fold(h[1])]))
    return out


def family(n, evo):
    out = [n]
    for q in out: out += [b for _, b in evo.get(q, []) if b not in out]
    return out[1:]


def shown(d, gen, src):
    """what the player sees without having it: (species every save can see, {option of a choice: species seen with it}). Trainers, the rival by the player's starter, and in Gen 1 what opens the
    Pokedex (DisplayPokedex sets the seen flag): the balls in the dojo, the PC in Bill's House, and the zoo sign, which shows the fossil the player did not take. Battles of the Battle Tower set none"""
    num = numbers(src); evo = evolutions(src, num); dex = lambda n: num[fold(re.sub(r'_([MF])$', r'\1', n))]
    WEAK = {'Totodile': 'Cyndaquil', 'Chikorita': 'Totodile', 'Cyndaquil': 'Chikorita'}      # the rival's starter -> the player's
    fixed, by = set(), {}
    for m in d['maps'].values():
        for t in m['tr']:
            for q in [dict(p=t.get('p') or [], t=t.get('th')), *t.get('re', [])]:
                seen = {dex(p[0]) for p in q['p']}; pick = re.match(r'Player chose (\w+)', q.get('t') or '')
                if pick: by.setdefault(pick[1], set()).update(seen)
                elif any(r['t'] == 'Depends on your starter' for r in t.get('re', [])):
                    last = dex(q['p'][-1][0]); mine = next(w for n, w in WEAK.items() if last in (dex(n), *family(dex(n), evo))); by.setdefault(mine, set()).update(seen)
                elif (q.get('t') or '').startswith('His Eevee is'): fixed |= seen - {dex(n) for n in ('VAPOREON', 'JOLTEON', 'FLAREON')}      # Yellow's rival: one of the three. The PC shows them all
                elif m.get('c') == 'TRAINER_HOUSE_B1F' and not q.get('t'): continue      # CAL2: only after a Mystery Gift, which takes a second player
                else: fixed |= seen
    if gen == 1:
        t = (src / 'scripts/FightingDojo.asm').read_text(); assert t.count('call DisplayPokedex') == 2; fixed |= {dex('HITMONLEE'), dex('HITMONCHAN')}
        t = (src / 'scripts/FuchsiaCity.asm').read_text(); assert re.search(r'got_dome_fossil\n.*?ld a, OMANYTE\n.*?got_helix_fossil\n.*?ld a, KABUTO\n\.display\n\tcall DisplayPokedex', t, re.S)
        by['Dome Fossil'], by['Helix Fossil'] = {dex('OMANYTE')}, {dex('KABUTO')}; fixed |= {dex(n) for n in BILLS_PC}
    return fixed, by


BILLS_PC = ('EEVEE', 'FLAREON', 'JOLTEON', 'VAPOREON')      # BillsHousePokemonList; tests/full_reach.py reads it from the ROMs


def add(d, gen, src, ev):
    """d: the map file, changed in place. ev: event name -> number"""
    M = list(d['maps'].values()); num = numbers(src); evo = evolutions(src, num); dex = lambda n: num[fold(re.sub(r'_([MF])$', r'\1', n))]; e = lambda n: f'e{ev[n]}'
    have = {k for m in M for k in [*(m.get('vk') or []), *(m.get('hk') or []), *(m.get('xk') or []), *(t['k'] for t in m['tr'] + m.get('pm', []) + m.get('td', []))]}
    gifts = {p['n']: p['k'] for m in M for p in m.get('pm', []) if p['t'] == 'gift'}

    fixed, by = shown(d, gen, src)

    # ---- choices
    ch = []
    def choice(rows, **more):
        """rows: [(name, [keys], species or None, [species it becomes])]"""
        o = []
        for n, k, s, f in rows:
            assert set(k) <= have, k; o.append(dict(n=n, k=k, d=[s] if s else [], f=f))
        for q in o:
            other = {i for r in o if r is not q for i in r['d'] + r['f']}; q['s'] = sorted(other & (fixed | by.get(q['n'], set())))
        ch.append(dict(o=o, **more))
    one = lambda names: [(n.title(), [gifts[n]], dex(n), family(dex(n), evo)) for n in names]
    if gen == 1:
        if gifts['BULBASAUR'][0] == 'x': choice(one(['CHARMANDER', 'SQUIRTLE', 'BULBASAUR']))      # Red and Blue; in Yellow the three are separate gifts
        choice([(f, [e(f'EVENT_GOT_{f.split()[0].upper()}_FOSSIL'), gifts[n]], dex(n), family(dex(n), evo)) for f, n in (('Dome Fossil', 'KABUTO'), ('Helix Fossil', 'OMANYTE'))])
        choice(one(['HITMONLEE', 'HITMONCHAN']))
        choice([(n.title(), [], None, [dex(n)]) for n in ('VAPOREON', 'JOLTEON', 'FLAREON')])      # one Eevee and no eggs
        rows = {}                                            # two hidden coins on one flag, in Japanese Red and Green
        for m in M:
            for h, k in zip(m['hi'], m['hk']):
                if (q := m.get('mi', {}).get(k)) and q[0] == 'one': rows.setdefault(q[1], []).append((h[2], [k], None, []))
        for l in rows.values(): choice(l)
    else:
        choice(one(['Cyndaquil', 'Totodile', 'Chikorita']))
        egg = next((p for m in M for p in m.get('pm', []) if p.get('sp')), None)
        if egg:
            rest = {dex(p['n']) for m in M for p in m.get('pm', []) if p is not egg}; l = [n for n in egg['sp'] if dex(n) not in rest]; assert len(l) == 6, l      # Tyrogue also comes from Kiyo
            choice([(n, [], dex(n), []) for n in l], e=1)
        from comp_build import mons, reach
        name = {i: n for n, i in d['dex'].items()}; level = {a: [b for w, b in l if w != 'EVOLVE_TRADE'] for a, l in evo.items()}; games = sorted({g for m in M for g in m.get('e') or {}})
        for s, l in single(src).items():
            here = {g: reach(set().union(*(mons(d, m, g)[0] for m in M)), dict(level), True) for g in games}; rows = {g: [b for a, b in l if a in here[g]] for g in games}
            for g in games if len({*map(tuple, rows.values())}) > 1 else games[:1]:
                if len(rows[g]) > 1: choice([(name[b], [], None, [b]) for b in rows[g]], **({'v': g} if rows[games[0]] != rows[games[-1]] else {}))
    marked = {k for m in M for k, q in (m.get('mi') or {}).items() if q[0] == 'one'}; assert marked == {k for c in ch for o in c['o'] for k in o['k']}, marked

    # ---- no single cartridge
    nv = []
    adapter = [k for m in M for k, t in (m.get('cd') or {}).items() if t == 'Mobile Adapter only']      # Japanese Crystal (jp2.py)
    if adapter:
        t = (src / 'maps/GoldenrodPokecenter1F.asm').read_text(); assert e('EVENT_GOT_GS_BALL_FROM_GOLDENROD_POKEMON_CENTER') == 'e832' and t.count('BATTLETOWERACTION_GSBALL') == 2 and 'EON_MAIL' not in t
        nv = ['e832', 'x:AZALEA_TOWN:item:GS_BALL', 'x:ILEX_FOREST:static:CELEBI', *adapter]; assert set(nv) <= have, nv
    elif any(m.get('c') == 'GOLDENROD_POKECENTER_1F' and 'e832' in m['xk'] for m in M):
        assert e('EVENT_GOT_GS_BALL_FROM_GOLDENROD_POKEMON_CENTER') == 'e832' and 'GS_BALL_AVAILABLE' in (src / 'maps/GoldenrodPokecenter1F.asm').read_text() and 'takeitem EON_MAIL' in (src / 'maps/GoldenrodPokecenter1F.asm').read_text()
        nv = ['e832', 'x:AZALEA_TOWN:item:GS_BALL', 'x:ILEX_FOREST:static:CELEBI', 'x:GOLDENROD_POKECENTER_1F:item:REVIVE', 'x:GOLDENROD_POKECENTER_1F:item:EON_MAIL']      # the mobile event of Japan; Eon Mail is a Mystery Gift
        nv = [k for k in nv if k in have]; assert len(nv) == 5, nv

    # ---- missed
    lost = {}                                                # text of the mark -> its keys
    for m in M:
        for k, (kind, text) in (m.get('mi') or {}).items():
            if kind == 'gone' and not text.startswith(SELF): lost.setdefault(text, []).append(k)
    boss = {}                                                # Leader -> key: the one trainer of a gym without a mark
    for m in M:
        for t in m['tr']:
            if gen == 1 and re.search(' Gym$|Dojo$', m['n']) and t['k'] not in m.get('mi', {}): boss[{'LT.SURGE': 'Lt. Surge', 'BLACKBELT': 'the Karate Master'}.get(t['c'], t['c'].title())] = t['k']
            if gen == 2 and t['c'] == 'Leader': boss[t['n'].replace('Lt.S', 'Lt. S')] = t['k']
    late = [boss[n] for n in (('Lt. Surge', 'Erika', 'Koga', 'Sabrina', 'Blaine', 'Giovanni') if gen == 1 else ('Lt. Surge', 'Misty', 'Erika', 'Janine', 'Sabrina', 'Brock', 'Blaine', 'Blue'))]
    if gen == 1:
        P = {'Gone after beating Brock': [boss['Brock']], 'Gone after beating Giovanni on 11F': [e('EVENT_BEAT_SILPH_CO_GIOVANNI')], 'After the rival on Route 22': ['own>1'],
             'Gone when the ship leaves': [f"{e('EVENT_GOT_HM01')}&{k}" for k in late]}      # HM01 alone does not do it: the player may still be on board. Every later Leader is behind a tree
    else:
        P = {'Gone after the last Rocket in the well': [e('EVENT_BEAT_ROCKET_GRUNTM_1')], 'Gone after the Rocket hideout': [e('EVENT_GOT_HM06_WHIRLPOOL')], 'Gone after the Radio Tower': [e('EVENT_BEAT_ROCKET_EXECUTIVEM_1')],
             'Gone after battling Suicune': [e('EVENT_FOUGHT_SUICUNE')] if 'EVENT_FOUGHT_SUICUNE' in ev else [], 'Only on the first S.S. Aqua trip': late,      # Kanto is reached by ship first: Snorlax blocks the way round
             'Gone after the rival battle in the Goldenrod': ['x:GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES:battle:RIVAL1']}
        t = (src / 'maps/TeamRocketBaseB2F.asm').read_text(); assert re.search(r'verbosegiveitem HM_WHIRLPOOL\n\tsetevent EVENT_GOT_HM06_WHIRLPOOL\n(?:\t(?!end).*\n)+?\tsetevent EVENT_CLEARED_ROCKET_HIDEOUT', t)
        t = (src / 'maps/VictoryRoadGate.asm').read_text(); assert re.search(r'VictoryRoadGateRightBlackBeltScript, EVENT_FOUGHT_SNORLAX', t)
    ms = []
    for text, k in lost.items():
        who = re.match(r'No battle after beating (.*)', text); p = [boss[who[1]]] if who else next(v for q, v in P.items() if text.startswith(q)); assert p, text
        for q in p: assert q == 'own>1' or set(q.split('&')) <= have, (text, q)
        h = dict(h=1) if text.startswith(('Only on the first', 'Gone after the rival battle')) else {}; ms.append(dict(p=p, k=sorted(set(k)), **h))

    # ---- caught: a species whose every source is a battle that comes once
    src1, more = {}, set()
    def walk(v):                                             # the names in the wild tables: [name, chance, ...], roamers as plain names
        if isinstance(v, str): more.add(v)
        elif isinstance(v, list) and len(v) > 1 and isinstance(v[0], str) and isinstance(v[1], (int, float)): more.add(v[0])
        elif isinstance(v, (list, dict)):
            for q in v.values() if isinstance(v, dict) else v: walk(q)
    walk(d.get('rods'))
    for m in M:
        walk(m.get('e')); more |= {l[0] for s in m.get('sh', []) for l in s['l'] if len(l) > 2 and l[2]} | {n for t in m.get('td', []) for n in (t['get'], t.get('evo')) if n}
        for p in m.get('pm', []):
            if p['t'] == 'gift' or p['k'] in m.get('rp', []): more |= set(p.get('sp') or [p['n']])
            elif p['t'] == 'wild' and p['k'] not in nv: src1.setdefault(p['n'], set()).add(p['k'])
    more = {n for n in more if isinstance(n, str) and fold(n) in num}
    for n, k in sorted(src1.items()):
        if n in more: continue
        if any(b == dex(n) for l in evo.values() for _, b in l): continue                        # Yellow's Electrode: a Voltorb becomes one
        assert gen == 1 or not evo.get(dex(n)), n; ms.append(dict(p=['&'.join(sorted(k))], k=[f'own{dex(n)}'], s=1))
    d['ch'], d['ms'] = ch, ms
    if nv: d['nv'] = nv
    return d
