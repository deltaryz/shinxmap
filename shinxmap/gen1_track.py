"""Gen 1 progress keys and trainer fly tiles.

Keys name a bit in the save, so a rebuild or a save import cannot shift them:
  e<n>  wEventFlags bit n            o<n>  wToggleableObjectFlags bit n (visible items, two people)
  h<n>  wObtainedHiddenItemsFlags    c<n>  wObtainedHiddenCoinsFlags

Fly tiles follow engine/overworld/trainer_sight.asm, CheckSpriteAvailability in movement.asm and OverworldLoop:
the map script (which looks for engaging trainers) runs before UpdateSprites on the frame a step ends, so a trainer whose
sprite was off screen before that step cannot react until one loop later. Start pressed in that loop opens the menu first."""
import re
from extract import A, R, FOREST, FACILITY, INTERIOR, CAVERN, OUTSIDE_TILESETS

CEMETERY = 15
FACE = {208: (0, 1), 209: (0, -1), 210: (-1, 0), 211: (1, 0)}
DIG = {FOREST, CEMETERY, CAVERN, FACILITY, INTERIOR}          # EscapeRopeTilesets
# trainers whose text never loads a trainer header: the script that ends the battle sets the flag
SCRIPTED = {
    ('CERULEAN_CITY', 2): 'EVENT_BEAT_CERULEAN_ROCKET_THIEF', ('ROUTE_24', 1): 'EVENT_BEAT_ROUTE24_ROCKET',
    ('OAKS_LAB', 1): 'EVENT_BATTLED_RIVAL_IN_OAKS_LAB', ('VIRIDIAN_GYM', 1): 'EVENT_BEAT_VIRIDIAN_GYM_GIOVANNI',
    ('PEWTER_GYM', 1): 'EVENT_BEAT_BROCK', ('MT_MOON_B2F', 1): 'EVENT_BEAT_MT_MOON_EXIT_SUPER_NERD',
    ('CERULEAN_GYM', 1): 'EVENT_BEAT_MISTY', ('VERMILION_GYM', 1): 'EVENT_BEAT_LT_SURGE', ('CELADON_GYM', 1): 'EVENT_BEAT_ERIKA',
    ('FUCHSIA_GYM', 1): 'EVENT_BEAT_KOGA', ('CINNABAR_GYM', 1): 'EVENT_BEAT_BLAINE', ('FIGHTING_DOJO', 1): 'EVENT_BEAT_KARATE_MASTER',
    ('SAFFRON_GYM', 1): 'EVENT_BEAT_SABRINA', ('ROCKET_HIDEOUT_B4F', 1): 'EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI',
    ('SILPH_CO_11F', 3): 'EVENT_BEAT_SILPH_CO_GIOVANNI', ('SS_ANNE_2F', 2): 'TOGGLE_SS_ANNE_2F_RIVAL', ('GAME_CORNER', 11): 'TOGGLE_GAME_CORNER_ROCKET',
    **{('CINNABAR_GYM', i + 2): f'EVENT_BEAT_CINNABAR_GYM_TRAINER_{i}' for i in range(7)}}


def consts(g, f):
    out, v = {}, 0
    for l in (g.src / 'constants' / f).read_text().splitlines():
        l = l.split(';')[0]
        h = re.match(r'\s*(const_def|const_next|const_skip|const)\b\s*(.*)', l)
        if not h: continue
        a = h[2].strip(); num = lambda s: eval(s.replace('$', '0x')) if s else 1
        if h[1] == 'const': out[a] = v; v += 1
        elif h[1] == 'const_skip': v += num(a)
        elif h[1] == 'const_next': v = num(a)
        else: v = 0
    return out


class Keys:
    def __init__(self, g):
        self.g, rom = g, g.rom
        self.ev, self.tg = consts(g, 'event_constants.asm'), consts(g, 'toggle_constants.asm')
        self.base = g.cfg.get('EVENT_FLAGS') or (0xD746 if g.yellow else 0xD747)    # wEventFlags; every header flag is checked against the constants below
        # ToggleableObjectStates: map id, object id, OFF/ON, in constant order
        owner = []
        for l in (g.src / 'constants/toggle_constants.asm').read_text().split('const_def')[1].splitlines():
            h = re.match(r'\s*(toggle_consts_for|const)\s+(\w+)', l)
            if h: at = g.ids[h[2]] if h[1] != 'const' else at; owner += [at] if h[1] == 'const' else []
        n = len(owner); assert n == len(self.tg); used = min([n] + [i for k, i in self.tg.items() if k.endswith('_COPY')])   # the copies at the end are unreferenced
        ok = [p for p in range(0x4000, len(rom) - n * 3) if rom[p] == 0 and rom[p + 2] == 0x11 and all(rom[p + i * 3] == m and rom[p + i * 3 + 2] in (0x11, 0x15) for i, m in enumerate(owner) if i < used)]
        assert len(ok) == 1, (g.ver, ok)
        self.toggle = {}
        for i in range(n): self.toggle.setdefault((rom[ok[0] + i * 3], rom[ok[0] + i * 3 + 1]), i)
        assert self.toggle[g.ids['CERULEAN_CITY'], 2] == self.tg['TOGGLE_CERULEAN_ROCKET'] and self.toggle[g.ids['GAME_CORNER'], 11] == self.tg['TOGGLE_GAME_CORNER_ROCKET']
        self.hidden, self.coins = self._coords('HIDDEN_ITEM_COORDS'), self._coins(); self.pairs = []

    def _coords(self, k):
        p, i, out = self.g.cfg[k], 0, {}
        while self.g.rom[p] != 0xFF: out[tuple(self.g.rom[p:p + 3])] = i; p += 3; i += 1
        return out

    def _coins(self):
        t = (self.g.src / 'data/events/hidden_coins.asm').read_text().split('HiddenCoinCoords:')[1]
        c = [(self.g.ids[m], int(y), int(x)) for m, x, y in re.findall(r'^\s*hidden_coin\s+(\w+),\s*(\d+),\s*(\d+)', t, re.M)]
        assert b''.join(bytes(q) for q in c) in self.g.rom, 'HiddenCoinCoords'
        return {q: i for i, q in enumerate(c)}

    def header(self, o):
        """(flag bit, sight, sprite) from the trainer header the text script loads, or None"""
        rom, p = self.g.rom, o['text']
        if rom[p] != 8 or rom[p + 1] != 0x21: return None
        h = R.bank_addr(o['bank'], int.from_bytes(rom[p + 2:p + 4], 'little')); a = int.from_bytes(rom[h + 2:h + 4], 'little')
        if rom[h + 1] & 15 or not self.base <= a < self.base + 320: return None
        return (a - self.base) * 8 + rom[h], rom[h + 1] >> 4, rom[h]

    def trainers(self, m):
        """key per trainer, in get_trainers_for_map order"""
        out = []
        for o in self.g.maps[m]['objs']:
            if o['flags'] & 0x80 or not o['flags'] & 0x40: continue
            h, name = self.header(o), SCRIPTED.get((self.g.const[m], o['i']))
            if h: k = f'e{h[0]}'; assert h[0] in self.ev.values(), (self.g.const[m], o['i'], h)
            elif name in self.ev: k = f'e{self.ev[name]}'; self._used(m, name)
            else: k = f'o{self.toggle[m, o["i"]]}'; assert self.tg[name] == self.toggle[m, o['i']]; self._used(m, name)
            out.append(k)
        return out

    def _used(self, m, name):
        """the map's own script really sets this flag"""
        t = '\n'.join(f.read_text() for f in (self.g.src / 'scripts').glob('*.asm') if f.stem.replace('_2', '').upper() == self.g.const[m].replace('_', ''))
        if name.startswith('TOGGLE'): assert re.search(name + r'\s.*?HideObject', t, re.S), (m, name); return
        rng = [(self.ev[a], self.ev[b]) for a, b in re.findall(r'SetEventRange (\w+), (\w+)', t)]
        assert re.search(rf'SetEvents? [^\n]*\b{name}\b', t) or any(a <= self.ev[name] <= b for a, b in rng), (self.g.const[m], name)

    def visible(self, m, x, y):
        o = [o for o in self.g.maps[m]['objs'] if o['flags'] & 0x80 and (o['x'], o['y']) == (x, y)]
        assert len(o) == 1; return f'o{self.toggle[m, o[0]["i"]]}'

    def buried(self, m, x, y):
        q = (m, y, x); return f'h{self.hidden[q]}' if q in self.hidden else f'c{self.coins[q]}'


def fly_tiles(g, m):
    """([(trainer number, tile, step direction, [trainers whose sight also covers the way])], [long sight but not usable, why])"""
    M, out = g.maps[m], []
    if M['tsid'] not in DIG and M['tsid'] not in OUTSIDE_TILESETS: return out, []
    walk, cell = g.walkable(m), lambda p: g.cell(m, *p)
    water = lambda t: t == 0x14
    txt = (g.src / 'data/tilesets/pair_collision_tile_ids.asm').read_text().split('TilePairCollisionsWater')
    order = re.findall(r'const\s+(\w+)', (g.src / 'constants/tileset_constants.asm').read_text())
    pairs = {(order.index(t), int(a, 16), int(b, 16)) for part in txt for t, a, b in re.findall(r'db (\w+), \$(\w+), \$(\w+)', part)}
    objs = [o for o in M['objs'] if not o['flags'] & 0x80 and o['flags'] & 0x40]
    allt = list(zip(objs, g.trainer_headers(m), A.get_trainers_for_map(g.rom, m, cfg=g.cfg)))
    def sees(o, s, t, p):
        """TrainerEngage with the player on p and the sprite drawn; 8-bit screen positions as in the ROM"""
        if s is None or t[3] not in FACE: return False
        fx, fy = FACE[t[3]]; dx, dy = o['x'] - p[0], o['y'] - p[1]
        if not (-4 <= dx <= 5 and -4 <= dy <= 4) or (dx and dy) or not (dx or dy): return False
        a, b = (0x40, (0x40 + dx * 16) & 255) if dx else (0x3C, (0x3C + dy * 16) & 255)
        if abs(a - b) > s * 16: return False
        return (dx == 0 and fx == 0 and (-dy > 0) == (fy > 0)) or (dy == 0 and fy == 0 and (-dx > 0) == (fx > 0))
    skipped = []
    for n, (o, s, t) in enumerate(allt, 1):
        if not s or t[5] <= 0 or t[3] not in FACE: continue
        f = FACE[t[3]]; at = lambda d: (o['x'] + f[0] * d, o['y'] + f[1] * d)
        far = {(0, 1): 4, (0, -1): 4, (-1, 0): 5, (1, 0): 4}[f]     # first distance at which the sprite is on screen
        p, q = at(far), at(far + 1)
        if not sees(o, s, t, p):
            if s >= 4: skipped.append((n, s, 'faces down' if f == (0, 1) else 'sight is one tile short'))
            continue
        why = None; tp, tq = cell(p), cell(q)
        if tq is None: why = 'the step starts on the next map' if tp is not None else 'off the map'
        elif not (tp in walk or water(tp)) or not (tq in walk or water(tq)): why = 'blocked'
        elif g.const[m] == 'ROUTE_17' and (water(tp) or water(tq)): why = 'water on Cycling Road, no Surf there'
        elif any((M['tsid'], *x) in pairs for x in ((tp, tq), (tq, tp))): why = 'height difference'
        elif any((z['x'], z['y']) in (p, q) for z in M['objs']): why = 'someone stands there'
        if why: skipped.append((n, s, why)); continue
        others = [k for k, (o2, s2, t2) in enumerate(allt, 1) if k != n and (sees(o2, s2, t2, p) or sees(o2, s2, t2, q))]
        out.append((n, p, 'N' if f == (0, 1) else 'S' if f == (0, -1) else 'E' if f == (-1, 0) else 'W', others))
    return out, skipped


if __name__ == '__main__':
    from extract import Game
    for v in ('red', 'yellow'):
        g = Game(v); K = Keys(g); keys = []
        for m in sorted(g.reached):
            tr = A.get_trainers_for_map(g.rom, m, cfg=g.cfg); keys += K.trainers(m)
            keys += [K.visible(m, x, y) for y, x, _ in A.get_visible_items_for_map(g.rom, m, cfg=g.cfg)] + [K.buried(m, x, y) for y, x, _ in A.get_hidden_items_for_map(g.rom, m, cfg=g.cfg)]
            f, s = fly_tiles(g, m)
            if f or s: print(v, g.name(m), [(n, A.get_trainer_class_name(tr[n - 1][5], v), p, d, o) for n, p, d, o in f], 'NOT:', s)
        print(v, len(keys), 'keys', len(set(keys)), 'distinct', {k for k in keys if keys.count(k) > 1})
