"""Gen 2 warps, palettes and tiles. Used by build.py; run alone it prints the dormant-warp and reachability report."""
import re
from collections import defaultdict
from gsc_extract import Gsc
from gsc_place import place
from gsc_rom import lz, TOWN, ROUTE, INDOOR, CAVE, ENV5, GATE, DUNGEON

WHY = {'INDIGO_PLATEAU_POKECENTER_1F': 'Teleport, any time', 'ROUTE_35_NATIONAL_PARK_GATE': 'Bug-Catching Contest', 'ROUTE_36_NATIONAL_PARK_GATE': 'Bug-Catching Contest',
       **dict.fromkeys(('OLIVINE_PORT', 'VERMILION_PORT', 'FAST_SHIP_1F'), 'S.S. Aqua'), 'BATTLE_TOWER_BATTLE_ROOM': 'After the battles'}
LINK = {'TRADE_CENTER', 'COLOSSEUM', 'TIME_CAPSULE', 'MOBILE_TRADE_ROOM', 'MOBILE_BATTLE_ROOM'}      # the last two: Japanese Crystal only, in the US game a wall stands there
rgb = lambda v: tuple(((v >> s & 31) << 3 | (v >> s & 31) >> 2) for s in (0, 5, 10))
hexc = lambda v: '%02x%02x%02x' % rgb(v)


class Build(Gsc):
    ONLY, UNUSED = {}, {}                                   # {map: {key: what it takes}}, {map: {keys left out}}: Japanese Crystal
    def order(self, l): return l                               # the numbers of the maps; jp2.py keeps those of the US file
    # -- collision
    def coll(self, m, x, y):
        M = self.maps[m]
        if not (0 <= x < M['w'] * 2 and 0 <= y < M['h'] * 2): return None
        t = self.sym['Tilesets'] + M['tileset'] * 15
        return self.rom[self.far(t + 6) + M['blocks'][y // 2 * M['w'] + x // 2] * 4 + (y & 1) * 2 + (x & 1)]
    def perm(self, c): return None if c is None else self.rom[self.sym['CollisionPermissionTable'] + c] & 15

    # -- where every exit leads
    def lift(self, m):
        t = '\n'.join(l for b in self.asm[m].values() for l in b)
        return [(d, int(w) - 1) for w, d in re.findall(r'elevfloor\s+\w+,\s*(\d+),\s*(\w+)', t)]
    def exits(self):
        back = defaultdict(list)                            # maps entered by a warp whose way back is "where you came from"
        for m, M in self.maps.items():
            for i, (x, y, n, t) in enumerate(M['warps']):
                d = self.const.get(t)
                if d and n != 255: back[d, n - 1].append((m, x, y))
        out, self.dormant = {}, []
        for m, M in self.maps.items():
            out[m] = L = []; lift = self.lift(m)
            changes = {(int(a) // 2, int(b) // 2) for a, b in re.findall(r'^changeblock\s+(\d+),\s*(\d+)', '\n'.join(l for b in self.asm[m].values() for l in b), re.M)}
            for i, (x, y, n, t) in enumerate(M['warps']):
                d, c = self.const.get(t), self.coll(m, x, y); k, note = 'warp', None
                if c is None or not (c >> 4 == 7 or c in (0x60, 0x68)):
                    if (x // 2, y // 2) not in changes: self.dormant.append((m, x, y, d, c)); continue
                    note = 'Opens during the story'; self.dormant.append((m, x, y, d, 'opens by script'))
                if c in (0x60, 0x68): k = 'hole'
                if lift: k, ds = 'lift', [(f, *self.maps[f]['warps'][w][:2]) for f, w in lift]
                elif n == 255: ds = list(dict.fromkeys(back[m, i]))
                elif not d: self.dormant.append((m, x, y, t, 'no such map')); continue
                else:
                    W = self.maps[d]['warps']; ds = [(d, *W[n - 1][:2])] if n <= len(W) else [(d, None, None)]
                if ds: L.append(dict(k=k, c=(x, y), d=ds, n=note))
                else: self.dormant.append((m, x, y, d, 'no way in'))
            self._scripted(m, L)
        return out
    def _scripted(self, m, L):
        M = self.maps[m]; add = lambda c, ds, n: L.append(dict(k='script', c=c, d=ds, n=n))
        def find(pat):
            hit = []
            for o in M['objs']:
                if o['type'] in (0, 2) and re.search(pat, self.script(m, o['script'])): hit.append((o['x'], o['y']))
            for x, y, _s, a in M['coords']:
                if not hit and re.search(pat, self.script(m, a)): hit.append((x, y))
            return hit
        text = '\n'.join(l for b in self.asm[m].values() for l in b)
        for d, x, y in dict.fromkeys(re.findall(r'^warp(?:facing\s+\w+,)?\s+(\w+),\s*(\d+),\s*(\d+)', text, re.M)):
            if d == 'NONE': continue
            add((find(rf'warp(?:facing\s+\w+,)?\s+{d}\b') or [None])[0], [(d, int(x), int(y))], WHY.get(m, 'Taken there by the story'))
        for a in [k for k in L if k['k'] == 'script' and k['c']]:     # one sailor, two harbours: one marker that asks
            for b in [k for k in L if k is not a and k['k'] == 'script' and k['c'] == a['c'] and L.index(k) > L.index(a)] if a in L else []: a['d'] += b['d']; L.remove(b)
        if 'special MagnetTrain' in text:
            o = 'SAFFRON_MAGNET_TRAIN_STATION' if m[0] == 'G' else 'GOLDENROD_MAGNET_TRAIN_STATION'
            add(find('special MagnetTrain')[0], [(o, *self.maps[o]['warps'][2][:2])], 'Magnet Train, needs the Pass')
        if 'BugContestResults_FinishContest' in text or m == 'NATIONAL_PARK_BUG_CONTEST': add(None, [('ROUTE_36_NATIONAL_PARK_GATE', 0, 4)], 'When the Bug-Catching Contest ends')

    # -- tiles and palettes
    def tiles(self, m):
        """(key, gfx, palette number per tile id) with this map group's roof tiles in place."""
        M = self.maps[m]; ts, r, S = M['tileset'], self.rom, self.sym; t = S['Tilesets'] + ts * 15
        g = bytearray(lz(r, self.far(t))); key = str(ts)
        roofed = (1, 2, 4) if self.crystal else (1, 2)
        n = r[S['MapGroupRoofs'] + M['group']]
        if ts in roofed and n != 255: g[0xA0:0xA0 + 144] = r[S['Roofs'] + n * 144:][:144]; key += f'r{n}'
        pm = self.ptr(S['TilesetJohtoPalMap'] // 0x4000, t + 13)
        return key, bytes(g), pm
    def time(self, m): return {0: 1, 1: 1, 2: 2, 3: 0, 4: 2}[self.maps[m]['pal']]      # dark caves: lit with Flash, which is the night set
    def gbc(self, m):
        M, S, r = self.maps[m], self.sym, self.rom; env, t = M['env'], self.time(m); sp = None
        if self.crystal:
            sp = {0x15: 'PokeComPalette', 0x16: 'BattleTowerInsidePalette', 0x05: 'HousePalette', 0x1B: 'RadioTowerPalette', 0x0D: 'MansionPalette1'}.get(M['tileset'])
            if M['tileset'] == 0x1D and env != INDOOR: sp = 'IcePathPalette'
        rd = lambda a, n: [self.w(a + i * 2) for i in range(n)]
        if sp:
            p = rd(S[sp], 32)
            if sp == 'MansionPalette1': p[16:20] = rd(S['MansionPalette2'], 4); p[12:16] = rd(S[sp] + 48, 4); p[24:28] = rd(S[sp] + 64, 4)
        else:
            e = S['EnvironmentColorsPointers']; q = self.ptr(e // 0x4000, e + env * 2) + t * 8
            p = [c for i in range(8) for c in rd(S['TilesetBGPalette'] + r[q + i] * 8, 4)]
        if env in (TOWN, ROUTE): p[25:27] = rd(S['RoofPals'] + M['group'] * 8 + (4 if t >= 2 else 0), 2)
        return [hexc(c) for c in p]
    def shades(self, m): return (1, 2, 2, 3) if self.time(m) == 2 else (0, 1, 2, 3)     # BGP at night on DMG and SGB, .dmgfades
    def sgb(self, m):
        M, S = self.maps[m], self.sym; env = M['env']
        names = re.findall(r'const (PREDEFPAL_\w+)', (self.src / 'constants/scgb_constants.asm').read_text()); ix = lambda n: names.index('PREDEFPAL_' + n)
        if self.time(m) == 2: i = ix('NITE')
        elif env == ROUTE: i = ix('ROUTES')
        elif env in (CAVE, DUNGEON): i = ix('DUNGEONS')
        elif env == ENV5: i = ix('VERMILION')
        elif env == GATE: i = ix('PEWTER')
        else: i = self.rom[S['MapGroupRoofSGBPalInds'] + M['group']]
        p = [hexc(self.w(S['PredefPals'] + i * 8 + j * 2)) for j in range(4)]
        return [p[k] for k in self.shades(m)]


def walk(g, ex, pos):
    seen, todo = set(pos), list(pos)
    while todo:
        m = todo.pop()
        for k in ex[m]:
            for d in k['d']:
                if d[0] not in seen: seen.add(d[0]); todo.append(d[0])
    return seen


if __name__ == '__main__':
    for v in ('gold', 'silver', 'crystal'):
        g = Build(v); ex = g.exits(); pos, size, inset, bad, over = place(g); seen = walk(g, ex, pos)
        print('==', v, len(seen), 'of', len(g.maps), 'reached')
        print(' unreached', [m for m in g.maps if m not in seen])
        print(' dormant', g.dormant)
        print(' scripted', [(m, k['c'], k['d'][0][0], k['n']) for m in ex for k in ex[m] if k['k'] == 'script'])
        print(' special', [(m, k['k'], k['c'], [d[0] for d in k['d']][:9]) for m in ex for k in ex[m] if k['k'] in ('lift', 'hole') or len(k['d']) > 1][:40])
        big = 0
        for m in g.maps:
            key, gfx, pm = g.tiles(m); assert not any(b & 0x88 for b in g.rom[pm:pm + 48]), m
            big = max(big, len(gfx)); assert len(g.gbc(m)) == 32 and len(g.sgb(m)) == 4
        print(' tiles ok', big, g.sgb('UNION_CAVE_1F'), g.sgb('DARK_CAVE_VIOLET_ENTRANCE'), g.gbc('NEW_BARK_TOWN')[24:28])
        print(' dark maps', [m for m, M in g.maps.items() if M['pal'] in (2, 3, 4)])
        miss = [(m, o['x'], o['y'], g.at.get(o['script'])) for m, M in g.maps.items() for o in M['objs'] if o['type'] == 0 and not g.script(m, o['script'])]
        print(' no script', len(miss), miss[:12])
