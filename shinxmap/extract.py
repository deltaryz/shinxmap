#!/usr/bin/env python3
"""ROM + disassembly extraction for the interactive region map.

Everything the encounter render shows comes from area_overview.py and its helpers
(imported, never modified). This module adds what that tool does not have: warps,
connections, scripted transitions, LAST_MAP resolution, trainer headers, palettes.
"""
import re, sys
from collections import defaultdict, deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / 'old-renderer'))
import area_overview as A            # noqa: E402
import old_map_render as R           # noqa: E402
import wild_data as W                # noqa: E402

LAST_MAP = 0xFF
NUM_CITY_MAPS, FIRST_INDOOR = 0x0B, 0x25
OVERWORLD, FOREST, FACILITY, INTERIOR, CAVERN, PLATEAU, SHIP_PORT = 0, 3, 22, 16, 17, 23, 14
OUTSIDE_TILESETS = {OVERWORLD, PLATEAU}      # home/overworld.asm CheckIfInOutsideMap
WATER_TILESETS = {OVERWORLD, FOREST, 5, 7, 13, SHIP_PORT, CAVERN, FACILITY, PLATEAU}
s8 = lambda v: v - 256 if v > 127 else v


# version -> (disassembly, ROM). jp.py adds the Japanese games
SOURCES = {v: (ROOT / ('pokeyellow' if v == 'yellow' else 'pokered'), ROOT / f'pokemon_{v}.gb') for v in ('red', 'blue', 'yellow')}


class Game:
    """One ROM plus the matching disassembly."""

    def __init__(self, ver):
        self.ver = ver
        self.src, rom = SOURCES[ver]; self.rom = rom.read_bytes(); self.yellow = ver.startswith('yellow')
        assert ver.endswith('-jp') or ver == 'green' or R.detect_rom_version(self.rom) == ver      # those: check() in jp.py
        self.cfg = R.ROM_CONFIGS[ver]
        self.ids = self._map_constants()
        self.const = {v: k for k, v in self.ids.items()}
        self.unused = {i for i, n in self.const.items() if n.startswith('UNUSED_MAP')}
        self.maps = {m: self._map(m) for m in sorted(self.const) if m not in self.unused}
        self._scripted()
        self._last_maps()

    # -- constants / names
    def _map_constants(self):
        txt = (self.src / 'constants/map_constants.asm').read_text()
        names = re.findall(r'^\s*map_const\s+(\w+)\s*,', txt, re.M)
        ids = {n: i for i, n in enumerate(names)}
        assert len(names) == self.cfg['NUM_MAPS'], len(names)
        return ids

    def name(self, m):
        if self.yellow and m == 0x3F:
            return "Cerulean Melanie's House"
        return R.MAP_NAMES[m].replace('Pokecenter', 'Pok\u00e9mon Center').replace('Pokemon', 'Pok\u00e9mon')

    # -- raw ROM structures
    def _map(self, m):
        rom, cfg = self.rom, self.cfg
        bank = rom[cfg['MAP_HEADER_BANKS'] + m]
        q = R.bank_addr(bank, int.from_bytes(rom[cfg['MAP_HEADER_POINTERS'] + m * 2:][:2], 'little'))
        h = R.get_map_header(rom, m, cfg=cfg)
        ts = R.get_tileset_header(rom, h['tileset_id'], cfg=cfg)
        text = R.bank_addr(bank, int.from_bytes(rom[q + 5:q + 7], 'little'))
        fl, p, conns = rom[q + 9], q + 10, []
        for bit, d in ((8, 'N'), (4, 'S'), (2, 'W'), (1, 'E')):
            if fl & bit:
                e = rom[p:p + 11]; p += 11
                # alignment byte = block offset * -2, same reading as overworld.py
                conns.append((d, e[0], -s8(e[8] if d in 'NS' else e[7]) // 2))
        p = R.bank_addr(bank, int.from_bytes(rom[p:p + 2], 'little')) + 1
        n = rom[p]; p += 1
        warps = [(rom[p + i * 4 + 1], rom[p + i * 4], rom[p + i * 4 + 3], rom[p + i * 4 + 2]) for i in range(n)]
        p += n * 4
        p += 1 + rom[p] * 3
        n = rom[p]; p += 1
        objs = []
        for i in range(n):
            t = rom[p + 5]
            tid = t & 0x3F
            tp = int.from_bytes(rom[text + (tid - 1) * 2:][:2], 'little')
            if tp >= 0x4000: tp = R.bank_addr(bank, tp)      # below $4000 is the home bank
            objs.append(dict(i=i + 1, sprite=rom[p], y=rom[p + 1] - 4, x=rom[p + 2] - 4,
                             flags=t & 0xC0, text=tp, bank=bank))
            p += 7 if t & 0x80 else 8 if t & 0x40 else 6
        blocks = R.get_map_blocks(rom, h)
        return dict(id=m, bank=bank, hdr=h, ts=ts, conns=conns, warps=warps, objs=objs, blocks=blocks,
                    tiles=R.expand_blocks_to_screen_tiles(rom, h, blocks, ts),
                    w=h['width_blocks'] * 2, h=h['height_blocks'] * 2, tsid=h['tileset_id'])

    def hidden_items(self, m): return R.get_hidden_items_for_map(self.rom, m, cfg=self.cfg)

    def cell(self, m, x, y):
        """Tile id the engine uses for a 16px cell: its lower-left 8x8 tile."""
        M = self.maps[m]
        if 0 <= x < M['w'] and 0 <= y < M['h']:
            return M['tiles'][y * 2 + 1][x * 2]
        return None

    def walkable(self, m):
        a, out = self.maps[m]['ts']['collision_addr'], set()
        while self.rom[a] != 0xFF:
            out.add(self.rom[a]); a += 1
        return out

    def has_water(self, m):
        M = self.maps[m]
        return M['tsid'] in WATER_TILESETS and any(
            self.cell(m, x, y) == 0x14 for y in range(M['h']) for x in range(M['w']))

    # -- scripted destinations, parsed from the disassembly and checked against ROM bytes
    def _script(self, name):
        return (self.src / f'scripts/{name}.asm').read_text()

    def _in_rom(self, m, blob, what):
        b = self.maps[m]['bank'] * 0x4000
        assert blob in self.rom[b:b + 0x4000], f'{self.ver}: {what} not found in ROM bank'

    def _scripted(self):
        I = self.ids
        self.lift, self.holes, self.extra, self.lastset = {}, defaultdict(list), defaultdict(list), {}
        for nm, const in (('SilphCoElevator', 'SILPH_CO_ELEVATOR'), ('CeladonMartElevator', 'CELADON_MART_ELEVATOR'),
                          ('RocketHideoutElevator', 'ROCKET_HIDEOUT_ELEVATOR')):
            body = re.search(rf'^{nm}WarpMaps:(.*?)^\.?\w*End', self._script(nm), re.S | re.M).group(1)
            fl = [(I[b], int(a)) for a, b in re.findall(r'^\s*dbw?\s+(\d+)\s*,\s*(\w+)', body, re.M)]
            self._in_rom(I[const], b''.join(bytes((a, b)) for b, a in fl), nm + 'WarpMaps')
            for t, i in fl:
                x, y, back, _ = self.maps[t]['warps'][i]
                assert back == I[const], (nm, t, i)
            self.lift[I[const]] = fl
        # holes: script coordinates + landing spots from DungeonWarpList / DungeonWarpData
        sw = (self.src / 'data/maps/special_warps.asm').read_text()
        lst = re.findall(r'^\s*db\s+(\w+)\s*,\s*(\d+)', sw.split('DungeonWarpList:')[1].split('-1')[0], re.M)
        dat = re.findall(r'^\s*fly_warp\s+(\w+)\s*,\s*(\d+)\s*,\s*(\d+)', sw.split('DungeonWarpData:')[1], re.M)
        land = {}
        for (a, i), (b, x, y) in zip(lst, dat):
            assert a == b; land[I[a], int(i)] = (int(x), int(y))
        blob = b''.join(bytes((I[a], int(i))) for a, i in lst) + b'\xff'
        assert blob in self.rom, 'DungeonWarpList'
        def coords(nm, label):
            body = self._script(nm).split(label + ':')[1].split('db -1')[0]
            return [(int(x), int(y)) for x, y in re.findall(r'dbmapcoord\s+(\d+)\s*,\s*(\d+)', body)]
        for nm, label, src, pick in (
                ('SeafoamIslands1F', 'Seafoam1HolesCoords', 'SEAFOAM_ISLANDS_1F', lambda i: 'SEAFOAM_ISLANDS_B1F'),
                ('SeafoamIslandsB1F', 'Seafoam2HolesCoords', 'SEAFOAM_ISLANDS_B1F', lambda i: 'SEAFOAM_ISLANDS_B2F'),
                ('SeafoamIslandsB2F', 'Seafoam3HolesCoords', 'SEAFOAM_ISLANDS_B2F', lambda i: 'SEAFOAM_ISLANDS_B3F'),
                ('SeafoamIslandsB3F', 'Seafoam4HolesCoords', 'SEAFOAM_ISLANDS_B3F', lambda i: 'SEAFOAM_ISLANDS_B4F'),
                ('VictoryRoad3F', '.SwitchOrHoleCoords', 'VICTORY_ROAD_3F', lambda i: 'VICTORY_ROAD_2F' if i == 2 else None),
                ('PokemonMansion3F', '.holeCoords', 'POKEMON_MANSION_3F',
                 lambda i: 'POKEMON_MANSION_2F' if i == 3 else 'POKEMON_MANSION_1F')):
            cs = coords(nm, label)
            self._in_rom(I[src], b''.join(bytes((y, x)) for x, y in cs) + b'\xff', nm + ' holes')
            for i, (x, y) in enumerate(cs, 1):
                t = pick(i)
                if t:
                    self.holes[I[src]].append((x, y, I[t], *land[I[t], i]))
        # Mr. Fuji on Pokemon Tower 7F walks the player to his house
        s = self._script('PokemonTower7F')
        assert re.search(r'ld a, MR_FUJIS_HOUSE\s+ldh \[hWarpDestinationMap\], a\s+ld a, \$1\s+ld \[wDestinationWarpID\], a', s)
        self._in_rom(I['POKEMON_TOWER_7F'], bytes((0x3E, I['MR_FUJIS_HOUSE'], 0xE0)), 'tower warp')
        objs = (self.src / 'data/maps/objects/PokemonTower7F.asm').read_text()
        fx, fy = map(int, re.search(r'object_event\s+(\d+)\s*,\s*(\d+)\s*,\s*\w+\s*,[^\n]*TEXT_POKEMONTOWER7F_MR_FUJI', objs).groups())
        assert any((o['x'], o['y']) == (fx, fy) for o in self.maps[I['POKEMON_TOWER_7F']]['objs'])
        wx, wy = self.maps[I['MR_FUJIS_HOUSE']]['warps'][1][:2]
        self.extra[I['POKEMON_TOWER_7F']].append(dict(x=fx, y=fy, k='script', d=[(I['MR_FUJIS_HOUSE'], wx, wy)],
                                                      n='Mr. Fuji, to his house'))
        # Cable Club attendants (text script TX_SCRIPT_CABLE_CLUB_RECEPTIONIST = $F6)
        self.cable = []
        tc, co = I['TRADE_CENTER'], I['COLOSSEUM']
        for m, M in self.maps.items():
            for o in M['objs']:
                if self.rom[o['text']] == 0xF6:
                    self.cable.append((m, o['x'], o['y']))
        for m, x, y in self.cable:
            self.extra[m].append(dict(x=x, y=y, k='script', d=[(tc, 3, 4), (co, 3, 4)],
                                      n='Cable Club, needs a linked Game Boy'))
        for m in (tc, co):
            self.extra[m].append(dict(x=None, y=None, k='script', d=[(c, x, y + 2) for c, x, y in self.cable],
                                      n='After a reset, back at the Pok\u00e9mon Center with the save'))
        # Safari Zone: running out of steps or balls ejects you to the gate
        gate = I['SAFARI_ZONE_GATE']
        gx, gy = self.maps[gate]['warps'][3][:2]
        for n in ('CENTER', 'EAST', 'NORTH', 'WEST', 'CENTER_REST_HOUSE', 'SECRET_HOUSE', 'WEST_REST_HOUSE',
                  'EAST_REST_HOUSE', 'NORTH_REST_HOUSE'):
            self.extra[I['SAFARI_ZONE_' + n]].append(dict(x=None, y=None, k='script', d=[(gate, gx, gy)],
                                                          n='When the steps or Safari Balls run out'))
        self.extra[I['HALL_OF_FAME']].append(dict(x=None, y=None, k='script', d=[(0, 5, 6)],
                                                  n='Start point after the credits'))
        # maps whose script pins wLastMap on entry
        for f in (self.src / 'scripts').glob('*.asm'):
            t = f.read_text()
            hit = re.search(r'\bld a, (\w+)\s+ld \[wLastMap\], a', t)
            if hit and f.stem not in ('PokemonTower7F', 'Route22Gate'):
                hdr = (self.src / f'data/maps/headers/{f.stem}.asm').read_text()
                self.lastset[I[re.search(r'map_header \w+, (\w+),', hdr).group(1)]] = I[hit.group(1)]
        self.fuji = (I['MR_FUJIS_HOUSE'], I['LAVENDER_TOWN'])
        self.r22gate, self.r22, self.r23 = I['ROUTE_22_GATE'], I['ROUTE_22'], I['ROUTE_23']

    # -- LAST_MAP: walk the warp graph carrying wLastMap exactly as the engine does
    def outside(self, m):
        return self.maps[m]['tsid'] in OUTSIDE_TILESETS

    def _enter(self, m, last):
        return self.lastset.get(m, last)

    def _exits(self, m, last):
        """Yield (key, dest, dx, dy) for each exit; last is wLastMap (None outdoors)."""
        M = self.maps[m]
        for i, (x, y, t, wi) in enumerate(M['warps']):
            if m in self.lift:
                for f, k in self.lift[m]:
                    yield ('w', i), f, *self.maps[f]['warps'][k][:2]
                continue
            if t == LAST_MAP:
                L = (self.r23 if y < 4 else self.r22) if m == self.r22gate else last
                if L is None:
                    continue
                t = L
            if t in self.unused or t not in self.maps:
                raise AssertionError((self.ver, m, i, t))
            tw = self.maps[t]['warps']
            if wi >= len(tw):
                self.badidx.add((m, i, t, wi)); yield ('w', i), t, None, None
            else:
                yield ('w', i), t, *tw[wi][:2]
        for i, h in enumerate(self.holes.get(m, [])):
            yield ('h', i), h[2], h[3], h[4]
        for i, e in enumerate(self.extra.get(m, [])):
            for d in e['d']:
                yield ('x', i), *d

    def _last_maps(self):
        self.badidx = set()
        start = [(m, None) for m in self.maps if m < FIRST_INDOOR]
        seen, todo = set(start), deque(start)
        self.dest = defaultdict(lambda: defaultdict(list))
        self.last = defaultdict(set)
        link_rooms = {self.ids['TRADE_CENTER'], self.ids['COLOSSEUM']}
        for m in link_rooms:
            for key, t, x, y in self._exits(m, None):
                self.dest[m][key].append((t, x, y))
        while todo:
            m, L = todo.popleft()
            if L is not None:
                self.last[m].add(L)
            for key, t, x, y in self._exits(m, L):
                if (t, x, y) not in self.dest[m][key]:
                    self.dest[m][key].append((t, x, y))
                if m in link_rooms or t in link_rooms:
                    continue        # link rooms return you to where you saved, not a free passage
                if t < FIRST_INDOOR:
                    nl = None
                elif self.outside(m):
                    nl = self._enter(t, m)
                elif t == self.fuji[0] and key[0] == 'x':
                    nl = self.fuji[1]
                else:
                    nl = self._enter(t, L)
                if (t, nl) not in seen:
                    seen.add((t, nl)); todo.append((t, nl))
        self.reached = {m for m, _ in seen} | link_rooms

    # -- can the player actually trigger this warp entry?
    def warp_trigger(self, m, i):
        """Mirror of the engine's checks: door/warp tile, map edge, or warp carpet in front."""
        M = self.maps[m]; x, y = M['warps'][i][:2]; ts = M['tsid']
        t = self.cell(m, x, y)
        if t is None: return 'out of bounds'
        if t in self._doors().get(ts, ()) or t in self._warptiles()[ts]: return 'tile'
        const = self.const[m]
        f2 = const in ('ROCKET_HIDEOUT_B1F', 'ROCKET_HIDEOUT_B2F', 'ROCKET_HIDEOUT_B4F', 'ROCK_TUNNEL_1F') \
            or (ts in (0, 13, 14, 23) and const != 'SS_ANNE_3F')
        if not f2:
            return 'edge' if x in (0, M['w'] - 1) or y in (0, M['h'] - 1) else None
        carpet = {(0, 1): (1, 0x12, 0x17, 0x3D, 4, 0x18, 0x33), (0, -1): (1, 0x5C), (-1, 0): (0x1A, 0x4B), (1, 0): (0x0F, 0x4E)}
        for (dx, dy), ids in carpet.items():
            n = self.cell(m, x + dx, y + dy)
            if n is None: n = self._border(m, x + dx, y + dy)
            if const == 'SS_ANNE_BOW': ids = (0x15,)
            if n in ids: return 'carpet'
        return None

    def _border(self, m, x, y):
        M = self.maps[m]
        q = R.bank_addr(M['bank'], int.from_bytes(self.rom[self.cfg['MAP_HEADER_POINTERS'] + m * 2:][:2], 'little'))
        n = bin(self.rom[q + 9]).count('1')
        b = self.rom[R.bank_addr(M['bank'], int.from_bytes(self.rom[q + 10 + n * 11:][:2], 'little'))]
        return R.get_block_definition(self.rom, M['ts'], b)[(y % 2) * 2 + 1][(x % 2) * 2]

    def _doors(self):
        t = (self.src / 'data/tilesets/door_tile_ids.asm').read_text()
        order = re.findall(r'const\s+(\w+)', (self.src / 'constants/tileset_constants.asm').read_text())
        lab = {l: [int(v, 16) for v in re.findall(r'\$([0-9a-fA-F]+)', a)]
               for l, a in re.findall(r'^\.(\w+):\s*\n\s*(?:door_tiles|db)([^\n]*)', t, re.M)}
        return {order.index(a): lab[l] for a, l in re.findall(r'dbw\s+(\w+),\s*\.(\w+)', t)}

    def _warptiles(self):
        t = (self.src / 'data/tilesets/warp_tile_ids.asm').read_text()
        order = re.findall(r'^\s*dw\s+\.?(\w+)', t, re.M)
        lines, out = t.split('ENDM')[-1].splitlines(), {}
        for k, l in enumerate(lines):
            hit = re.match(r'\.(\w+):', l)
            if not hit: continue
            ids = []
            for z in lines[k + 1:]:
                ids += [int(v, 16) for v in re.findall(r'\$([0-9a-fA-F]+)', z)]
                if 'warp_tiles' in z or re.search(r'\bdb\b.*-1', z): break
            out[hit.group(1)] = ids
        return [out[o] for o in order]

    # -- trainers: a beam only if the text script loads a real trainer header
    def trainer_headers(self, m):
        """[(sight or None)] parallel to get_trainers_for_map."""
        rom, out = self.rom, []
        for o in self.maps[m]['objs']:
            if o['flags'] & 0x80 or not o['flags'] & 0x40: continue
            p, sight = o['text'], None
            if rom[p] == 0x08 and rom[p + 1] == 0x21:            # text_asm / ld hl, header
                h = R.bank_addr(o['bank'], int.from_bytes(rom[p + 2:p + 4], 'little'))
                if rom[h] == o['i'] and rom[h + 1] & 0x0F == 0:   # header names this very sprite
                    sight = rom[h + 1] >> 4
            out.append(sight)
        return out
