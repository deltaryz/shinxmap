"""Weekday content per map. Text is ours; days, positions, items and prices are checked against the scripts and the ROM.
Row: (map, days, time, text, script that stands on the tile, block that compares the weekday, how, item flag). how: '=' the days compared are the days, '!' they are the other days."""
import re

DAY = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
SU, MO, TU, WE, TH, FR, SA = range(7)
ROWS = [
    ('BLACKTHORN_CITY', [SA], '', 'Santos gives {}', 'SantosScript', 'BlackthornCitySantosCallback', '=', 'SPELL_TAG'),
    ('DRAGONS_DEN_B1F', [TU, TH], '', 'Rival trains here', 'DragonsDenB1FRivalScript', 'DragonsDenB1FCheckRivalCallback', '=', None),
    ('GOLDENROD_CITY', [WE, SA], '', 'Move tutor: Flamethrower, Thunderbolt or Ice Beam, 4000 coins', 'MoveTutorScript', 'GoldenrodCityMoveTutorCallback', '=', None),
    ('GOLDENROD_DEPT_STORE_5F', [SU], '', 'TM27 Return for a happy lead Pokémon, TM21 Frustration for an unhappy one', 'GoldenrodDeptStore5FReceptionistScript', 'GoldenrodDeptStore5FReceptionistScript', '=', None),
    ('GOLDENROD_GAME_CORNER', [WE, SA], '', 'Move tutor stands outside', 'MoveTutorInsideScript', 'GoldenrodGameCornerMoveTutorCallback', '=', None),
    ('INDIGO_PLATEAU_POKECENTER_1F', [MO, WE], '', 'Rival battle', 'PlateauRivalBattle1', 'PlateauRivalBattle1', '!', None),
    ('LAKE_OF_RAGE', [WE], '', 'Wesley gives {}', 'WesleyScript', 'LakeOfRageWesleyCallback', '=', 'BLACKBELT_I'),
    ('MOUNT_MOON_SQUARE', [MO], 'night', 'Clefairy dance, Moon Stone under the rock', 'ClefairyDance', 'ClefairyDance', '=', None),
    ('OLIVINE_PORT', [MO, FR], '', 'S.S. Aqua to Vermilion', 'OlivinePortSailorAfterHOFScript', 'OlivinePortSailorAfterHOFScript', '!', None),
    ('VERMILION_PORT', [SU, WE], '', 'S.S. Aqua to Olivine', 'VermilionPortSailorScript', 'VermilionPortSailorScript', '!', None),
    ('ROUTE_29', [TU], '', 'Tuscany gives {}', 'TuscanyScript', 'Route29TuscanyCallback', '=', 'PINK_BOW'),
    ('ROUTE_32', [FR], '', 'Frieda gives {}', 'FriedaScript', 'Route32FriedaCallback', '=', 'POISON_BARB'),
    ('ROUTE_35_NATIONAL_PARK_GATE', [TU, TH, SA], '', 'Bug-Catching Contest', 'Route35OfficerScriptContest', 'Route35OfficerScriptContest', '!', None),
    ('ROUTE_36_NATIONAL_PARK_GATE', [TU, TH, SA], '', 'Bug-Catching Contest', 'Route36OfficerScriptContest', 'Route36OfficerScriptContest', '!', None),
    ('ROUTE_36', [TH], '', 'Arthur gives {}', 'ArthurScript', 'Route36ArthurCallback', '=', 'HARD_STONE'),
    ('ROUTE_37', [SU], '', 'Sunny gives {}', 'SunnyScript', 'Route37SunnyCallback', '=', 'MAGNET'),
    ('ROUTE_40', [MO], '', 'Monica gives {}', 'MonicaScript', 'Route40MonicaCallback', '=', 'SHARP_BEAK'),
    ('UNION_CAVE_B2F', [FR], '', 'Lapras L20', 'UnionCaveLapras', 'UnionCaveB2FLaprasCallback', '=', None),
    ('RADIO_TOWER_1F', [FR], '', 'New Lucky Number', 'RadioTower1FLuckyNumberManScript', None, '', None),
    ('GOLDENROD_UNDERGROUND', [MO], 'morning', 'Bargain shop', 'BargainMerchantScript', 'BargainMerchantScript', '=', None),
    ('GOLDENROD_UNDERGROUND', [TU, TH, SA], '', 'Older haircut brother, ¥500', 'OlderHaircutBrotherScript', 'OlderHaircutBrotherScript', '=', None),
    ('GOLDENROD_UNDERGROUND', [SU, WE, FR], '', 'Younger haircut brother, ¥300', 'YoungerHaircutBrotherScript', 'YoungerHaircutBrotherScript', '=', None),
    ('GOLDENROD_UNDERGROUND', [SU, SA], '', 'Herb shop', 'BitterMerchantScript', 'BitterMerchantScript', '=', None),
]
MTMOON = 'After the battle in Mt Moon'
FIRST = {  # script that stands on the tile: what has to be done first, and the block that asks for it
    'MoveTutorScript': ('After the Hall of Fame, with the Coin Case', 'GoldenrodCityMoveTutorCallback', r'checkevent EVENT_BEAT_ELITE_FOUR\n\tiffalse \.\w+\n\tcheckitem COIN_CASE\n\tiffalse '),
    'PlateauRivalBattle1': (MTMOON, 'PlateauRivalBattle1', r'checkevent EVENT_BEAT_RIVAL_IN_MT_MOON\n\tiffalse PlateauRivalScriptDone\n'),
    'DragonsDenB1FRivalScript': (MTMOON, 'DragonsDenB1FCheckRivalCallback', r'checkevent EVENT_BEAT_RIVAL_IN_MT_MOON\n\tiftrue \.CheckDay\n\tdisappear ')}
RADIO = {'GOLDENROD_UNDERGROUND'}
ELSEWHERE = {('GOLDENROD_GAME_CORNER', 'MoveTutorInsideScript'): ('GOLDENROD_CITY', 'MoveTutorScript')}      # the entry leads to this person on another map
TIME = {'MORN': 'morning', 'DAY': 'day', 'NITE': 'night'}
SKIP = {'GoldenrodUndergroundCheckDayOfWeekCallback': 'places the same four people the rows list', 'VermilionPortWalkUpToShipScript': 'same ship, walking up instead of talking',
        'OlivinePortWalkUpToShipScript': 'same ship, walking up instead of talking', 'PlateauRivalBattle2': 'same battle, second square', 'GoldenrodDeptStore5FCheckIfSundayCallback': 'makes the same lady appear',
        'Route35NationalParkGateCheckIfContestAvailableCallback': 'places the same contest officer', 'Route36NationalParkGateCheckIfContestAvailableCallback': 'places the same contest officer'}


def _days(text): return {DAY.index(d) for d in re.findall(r'^\s*if(?:not)?equal (\w+DAY)\b', text, re.M)}


def _block(raw, label): return re.split(r'^(?=\w+:)', ('\n' + raw).split(f'\n{label}:', 1)[1], maxsplit=1, flags=re.M)[0]


def _spot(g, m, label):
    M = g.maps[m]; at = lambda a: a is not None and label in g.at.get(a, [])
    s = [(o['x'], o['y']) for o in M['objs'] if o['type'] == 0 and at(o['script'])] or [(x, y) for x, y, _s, a in M['coords'] if at(a)]
    return s[0] if s else None


def _shop(g, label):
    """[item, price] of the bargain table or of a mart list"""
    p = g.sym[label]; n, out = g.rom[p], []
    for i in range(n):
        if label == 'BargainShopData': q = p + 1 + i * 3; out.append([g.item(g.rom[q]), g.w(q + 1)])
        else: it = g.rom[p + 1 + i]; out.append([g.item(it), g.w(g.sym['ItemAttributes'] + (it - 1) * 7)])
    return out


def weekdays(g, people):
    """({map: rows}, log); people(m) gives the export's lists so a gift row shares its key"""
    out, used, log = {}, set(), []
    for m, days, time, text, who, blk, how, item in ROWS:
        raw = (g.src / f"maps/{g.maps[m]['label']}.asm").read_text()
        if f'\n{who}:' not in raw:
            assert g.ver != 'crystal' and 'tutor' in text, (m, who); continue
        if blk:
            b = _block(raw, blk); assert 'VAR_WEEKDAY' in b, blk; d = _days(b); used |= {(m, blk), (m, who)}
            assert set(days) == (d if how == '=' else set(range(7)) - d), (m, blk, d)
            if time: assert re.search('checktime ' + {v: k for k, v in TIME.items()}[time], b), blk
        else: assert re.search(r'GetDaysUntilNextFriday', (g.src / 'engine/overworld/time.asm').read_text())
        at = _spot(g, m, who); assert at, (m, who); r = dict(d=days, t=text, at=list(at))
        if time: r['w'] = time
        if who in FIRST: r['n'], q, pat = FIRST[who]; assert re.search(pat, _block(raw, q)), who
        if (m, who) in ELSEWHERE: q, z = ELSEWHERE[m, who]; r['to'] = [q, *_spot(g, q, z)]
        if item:
            xt, xk = people(m)[3], people(m)[6]; i = next(i for i, x in enumerate(xt) if x[0] == 'item' and x[3] == g.item(item))
            r['t'] = text.format(xt[i][3]); r['k'] = xk[i]; assert xk[i][0] == 'e' and tuple(xt[i][1:3]) == at, (m, xt[i], at)
        if m in RADIO:
            if text == 'Bargain shop': r['l'] = _shop(g, 'BargainShopData')
            if text == 'Herb shop': r['l'] = _shop(g, 'MartUnderground')
            if 'haircut' in text: assert re.search(rf'HAIRCUT_PRICE\s+EQU {text[-3:]}\b', raw)
        out.setdefault(m, []).append(r); log.append((m, text, who))
    if g.ver == 'crystal':                                   # numbers whose phone call on one weekday always ends in a rematch
        for f in sorted((g.src / 'engine/phone/scripts').glob('*.asm')):
            t = f.read_text(); h = re.search(r'gettrainername STRING_BUFFER_3, (\w+), (\w+)', t)
            q = re.search(r'\t+iftrue \.\w+\n(?:\t.*\n)*?\treadvar VAR_WEEKDAY\n\tifnotequal (\w+), \.\w+\n\tchecktime (\w+)\n\tiftrue (\w+)', t)
            if not q: continue
            end = _block(t, q[3]) if f'\n{q[3]}:' in t else ''; nxt = t.split(f'\n{q[3]}:', 1)[1][:600]; assert 'READY_FOR_REMATCH' in nxt, f.name
            c, i = g.trid[h[1], h[2]]; name = f"{g.classes[c]} {g.party(c, i)[0]}"
            hit = [(m, o) for m, M in g.maps.items() for o in M['objs'] if o['type'] == 2 and g.rom[o['script'] + 2] == c and g.party(c, g.rom[o['script'] + 3])[0] == g.party(c, i)[0]]
            assert len(hit) == 1, (f.name, hit); m, o = hit[0]
            out.setdefault(m, []).append(dict(d=[DAY.index(q[1])], w=TIME[q[2]], t=f'Phone rematch: {name}', at=[o['x'], o['y']])); log.append((m, 'Phone rematch: ' + name, f.name))
    left = []
    for m, M in g.maps.items():
        raw = (g.src / f"maps/{M['label']}.asm").read_text()
        for l in re.findall(r'^(\w+):', raw, re.M):
            if 'VAR_WEEKDAY' in _block(raw, l) and (m, l) not in used: assert l in SKIP, (m, l); left.append((l, SKIP[l]))
    for m in out: out[m].sort(key=lambda r: (min(r['d']), ['morning', 'day', '', 'night'].index(r.get('w', ''))))
    return out, dict(rows=log, left_out=left)
