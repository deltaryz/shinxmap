"""Tiles a player can get to in Gen 2: flood fill from the bedroom over walking, Surf (whirlpools and waterfalls too), Cut, ledges,
one-way side walls, blocks that scripts change, warps and map edges. Rules from GetMovementPermissions and DoPlayerMovement."""
import re
from collections import defaultdict, deque

STEP = dict(S=(0, 1), N=(0, -1), W=(-1, 0), E=(1, 0))
WALLS = ['E', 'W', 'N', 'S', 'SE', 'SW', 'NE', 'NW']          # COLL_RIGHT_WALL .. COLL_UP_LEFT_WALL
OPP = dict(N='S', S='N', E='W', W='E')


class Walk:
    def __init__(self, g):
        self.g, self.alt = g, defaultdict(set)
        for m, M in g.maps.items():
            for x, y, b in re.findall(r'^changeblock\s+(\d+),\s*(\d+),\s*\$(\w+)', '\n'.join(l for q in g.asm[m].values() for l in q), re.M): self.alt[m, int(x) // 2, int(y) // 2].add(int(b, 16))

    def colls(self, m, p):
        """collision of the tile, and of the blocks a script can put there"""
        c = self.g.coll(m, *p)
        if c is None: return []
        t = self.g.sym['Tilesets'] + self.g.maps[m]['tileset'] * 15
        return [c] + [self.g.rom[self.g.far(t + 6) + b * 4 + (p[1] & 1) * 2 + (p[0] & 1)] for b in self.alt.get((m, p[0] // 2, p[1] // 2), ())]

    def can(self, c): return self.g.perm(c) in (0, 1) or c in (0x12, 0x1A)
    def open(self, m, p): return any(map(self.can, self.colls(m, p)))
    def step(self, a, b, way):
        """from collision a to collision b"""
        side = lambda c: WALLS[c & 7] if c >> 4 in (0xB, 0xC) else ''
        return self.can(b) and way not in side(a) and OPP[way] not in side(b)
    def crosses(self, m, p, way, t, q): return any(self.step(a, b, way) for a in self.colls(m, p) for b in self.colls(t, q))
    def beside(self, m, p, way):
        """(map, tile) one step that way, over map edges"""
        M = self.g.maps[m]; x, y = p[0] + STEP[way][0], p[1] + STEP[way][1]
        if 0 <= x < M['w'] * 2 and 0 <= y < M['h'] * 2: return m, (x, y)
        for d, t, o in M['conns']:
            T = self.g.maps[t]; q = {'N': (x - o * 2, T['h'] * 2 - 1), 'S': (x - o * 2, 0), 'W': (T['w'] * 2 - 1, y - o * 2), 'E': (0, y - o * 2)}[d]
            if d == way and 0 <= q[0] < T['w'] * 2 and 0 <= q[1] < T['h'] * 2: return t, q
        return None

    def wets(self, m, p):
        """the ways to look from tile p at water: FishFunction.TryFish. The tile in front may lie on the next map or on the border around this one"""
        g, out = self.g, []; t = g.sym['Tilesets'] + g.maps[m]['tileset'] * 15
        for way, (a, b) in STEP.items():
            n = self.beside(m, p, way); x, y = p[0] + a, p[1] + b
            if any(g.perm(c) == 1 for c in (self.colls(*n) if n else [g.rom[g.far(t + 6) + g.maps[m]['border'] * 4 + (y & 1) * 2 + (x & 1)]] if g.maps[m]['border'] else [])): out.append(way)      # border block 0 is nothing: GetCoordTileCollision
        return out
    def fishing(self, m, tiles):
        """a player can stand somewhere on land and fish; nobody fishes while surfing"""
        return any(any(self.g.perm(c) != 1 for c in self.colls(m, p)) and self.wets(m, p) for q, p in tiles if q == m)
    def rocks(self, m, tiles):
        """rocks to smash (SPRITE_ROCK) with a tile in reach next to them"""
        n = re.findall(r'^\s*const (SPRITE_\w+)', (self.g.src / 'constants/sprite_constants.asm').read_text(), re.M).index('SPRITE_ROCK')
        return [(o['x'], o['y']) for o in self.g.maps[m]['objs'] if o['sprite'] == n and any((m, (o['x'] + a, o['y'] + b)) in tiles for a, b in STEP.values())]

    def trees(self, m, tiles):
        """a tree for Headbutt (COLL_HEADBUTT_TREE, _1D) with a tile in reach before it, on land or on water; like water it may lie on the next map or the border. The game reads the table of the map the player is on"""
        g = self.g; M = g.maps[m]; t = g.sym['Tilesets'] + M['tileset'] * 15
        for q, p in tiles:
            if q != m: continue
            for way, (a, b) in STEP.items():
                n = self.beside(m, p, way); x, y = p[0] + a, p[1] + b
                if any(c in (0x15, 0x1D) for c in (self.colls(*n) if n else [g.rom[g.far(t + 6) + M['border'] * 4 + (y & 1) * 2 + (x & 1)]] if M['border'] else [])): return True
        return False

    def path(self, m, t, ex, tiles):
        """steps from the doors of m plus steps from the doors of t, for every tile you get to without leaving these two maps.
        The widest opening is not always the way through: Route 9 and Pewter City have walkable cliff tops."""
        cost = {}
        for a in (m, t):
            for A in ({a}, {a, *[c[1] for c in self.g.maps[a]['conns']]} - {m, t} | {a}):   # a route without doors: from the doors of the maps next to it
                doors = [(b, tuple(r['c'])) for b in A for r in ex[b] if r['c'] and (b, tuple(r['c'])) in tiles]
                if doors: break
            if doors:
                f = self.flood({}, doors, {m, t} | A); cost = {q: cost.get(q, 0) + f[q] for q in f if not cost or q in cost}
        return cost or dict.fromkeys(tiles, 0)

    def flood(self, ex, start=None, only=None):
        g = self.g; todo, seen, k = deque(), {}, 0
        def add(m, p):                                      # seen: tile -> steps
            if (m, p) not in seen and (only is None or m in only): seen[m, p] = k; todo.append((m, p))
        out, maps = defaultdict(list), set()
        for m, L in ex.items():
            for r in L: out[m, r['c'] and tuple(r['c'])] += [(d[0], (d[1], d[2])) for d in r['d'] if d[1] is not None]
        for q in start or [('PLAYERS_HOUSE_2F', tuple(g.maps['PLAYERS_HOUSE_2F']['warps'][0][:2]))]: add(*q)
        while todo:
            m, p = todo.popleft(); k = seen[m, p] + 1
            if m not in maps: maps.add(m); [add(*d) for d in out[m, None]]
            for d in out.get((m, p), ()): add(*d)
            for way in STEP:
                n = self.beside(m, p, way)
                if n and self.crosses(m, p, way, *n): add(*n); continue
                if n and any(c >> 4 == 0xA and way in WALLS[c & 7] for c in self.colls(m, p)):       # ledge: over one tile
                    f = self.beside(*n, way)
                    if f and self.open(*f): add(*f)
        return seen
