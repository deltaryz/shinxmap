"""Tiles a player can get to in Gen 1: flood fill from Pallet Town over walking, Surf (not on Route 17), Cut, ledges, height differences, warps and map edges."""
import re
from collections import deque

STEP = dict(S=(0, 1), N=(0, -1), W=(-1, 0), E=(1, 0))
FACING = dict(S='DOWN', W='LEFT', E='RIGHT', N='UP')


class Walk:
    def __init__(self, g):
        self.g, src, self.wk = g, g.src, {}
        order = re.findall(r'const\s+(\w+)', (src / 'constants/tileset_constants.asm').read_text())
        self.pairs = {(order.index(t), int(a, 16), int(b, 16)) for t, a, b in re.findall(r'db (\w+), \$(\w+), \$(\w+)', (src / 'data/tilesets/pair_collision_tile_ids.asm').read_text())}
        self.pairs |= {(t, b, a) for t, a, b in self.pairs}
        self.ledges = {(d, int(a, 16), int(b, 16)) for d, a, b in re.findall(r'FACING_(\w+),\s*\$(\w+), \$(\w+)', (src / 'data/tilesets/ledge_tiles.asm').read_text())}
        t = (src / 'data/tilesets/water_tilesets.asm').read_text(); self.water = {order.index(n) for n in re.findall(r'^\s*db (\w+)', t, re.M) if n in order}
        self.noshore = {order.index(n) for n in (('SHIP_PORT', 'GYM', 'DOJO') if g.ver == 'yellow' else ('SHIP_PORT',))}      # there only $14 is water, not the shore tiles

    def open(self, m, p):
        c, g = self.g.cell(m, *p), self.g
        if c is None: return False
        ts = g.maps[m]['tsid']
        if m not in self.wk: self.wk[m] = g.walkable(m)
        if c == 0x14: return ts in self.water and g.const[m] != 'ROUTE_17'
        return c in self.wk[m] or (ts, c) in ((0, 0x3D), (7, 0x50))                                   # trees you can cut

    def beside(self, m, p, way):
        M = self.g.maps[m]; x, y = p[0] + STEP[way][0], p[1] + STEP[way][1]
        if 0 <= x < M['w'] and 0 <= y < M['h']: return m, (x, y)
        for d, t, o in M['conns']:
            T = self.g.maps[t]; q = {'N': (x - o * 2, T['h'] - 1), 'S': (x - o * 2, 0), 'W': (T['w'] - 1, y - o * 2), 'E': (0, y - o * 2)}[d]
            if d == way and 0 <= q[0] < T['w'] and 0 <= q[1] < T['h']: return t, q
        return None

    def crosses(self, m, p, way, t, q): return self.open(t, q) and (self.g.maps[m]['tsid'], self.g.cell(m, *p), self.g.cell(t, *q)) not in self.pairs

    def path(self, m, t, tiles):
        """steps from the doors of m plus steps from the doors of t, for every tile you get to without leaving these two maps.
        The widest opening is not always the way through: Route 9 and Pewter City have walkable cliff tops."""
        cost = {}
        for a in (m, t):
            for A in ({a}, {a, *[c[1] for c in self.g.maps[a]['conns']]} - {m, t} | {a}):   # a route without doors: from the doors of the maps next to it
                doors = [(b, (w[0], w[1])) for b in A for w in self.g.maps[b]['warps'] if (b, (w[0], w[1])) in tiles]
                if doors: break
            if doors:
                f = self.flood(doors, {m, t} | A); cost = {q: cost.get(q, 0) + f[q] for q in f if not cost or q in cost}
        return cost or dict.fromkeys(tiles, 0)

    def wets(self, m, p):
        """the ways to look from tile p at something a rod can be cast into: IsNextTileShoreOrWater. The tile in front may lie on the next map or on the border around this one"""
        g, ts = self.g, self.g.maps[m]['tsid']; out = []
        for way, (a, b) in STEP.items():
            n = self.beside(m, p, way); c = g.cell(n[0], *n[1]) if n else g._border(m, p[0] + a, p[1] + b)
            if ts in self.water and (c == 0x14 or c in (0x32, 0x48) and ts not in self.noshore): out.append(way)
        return out

    def fishing(self, m, tiles):
        """a player can stand somewhere on land and fish; nobody fishes while surfing"""
        return any(self.g.cell(m, *p) != 0x14 and self.wets(m, p) for q, p in tiles if q == m)

    def flood(self, start=None, only=None):
        g = self.g; seen, todo, k = {}, deque(), 0
        def add(m, p):                                      # seen: tile -> steps
            if p[0] is not None and (m, p) not in seen and (only is None or m in only): seen[m, p] = k; todo.append((m, p))
        for q in start or [(g.ids['PALLET_TOWN'], (5, 6))]: add(*q); assert start or self.open(*todo[0])
        while todo:
            m, p = todo.popleft(); k = seen[m, p] + 1
            for i, w in enumerate(g.maps[m]['warps']):
                if (w[0], w[1]) == p: [add(d[0], (d[1], d[2])) for d in g.dest[m].get(('w', i), [])]
            for i, h in enumerate(g.holes.get(m, [])):
                if tuple(h[:2]) == p: [add(d[0], (d[1], d[2])) for d in g.dest[m][('h', i)]]
            for e in g.extra.get(m, []): [add(d[0], (d[1], d[2])) for d in e['d']]
            for way in STEP:
                n = self.beside(m, p, way)
                if not n: continue
                if self.crosses(m, p, way, *n): add(*n)
                elif g.maps[m]['tsid'] == 0 and (FACING[way], g.cell(m, *p), g.cell(*n[:1], *n[1])) in self.ledges:
                    f = self.beside(*n, way)
                    if f and self.open(*f): add(*f)
        return seen
