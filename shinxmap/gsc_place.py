"""Region placement for Gen 2, in blocks: Johto west, Kanto east, joined at Victory Road Gate."""
from gsc_rom import layout

LINKED = dict(VICTORY_ROAD_GATE=(225, 54), ROUTE_28=(205, 54), SILVER_CAVE_OUTSIDE=(185, 45), ROUTE_23=(225, 45))
# outdoor maps with no edge connection: (map, outdoor map it belongs to)
INSETS = [('RUINS_OF_ALPH_OUTSIDE', 'ROUTE_36'), ('NATIONAL_PARK', 'ROUTE_35'), ('OLIVINE_PORT', 'OLIVINE_CITY'), ('VERMILION_PORT', 'VERMILION_CITY'),
          ('MOUNT_MOON_SQUARE', 'ROUTE_4'), ('TIN_TOWER_ROOF', 'ECRUTEAK_CITY'), ('BATTLE_TOWER_OUTSIDE', 'ROUTE_40')]


def norm(pos):
    x, y = min(p[0] for p in pos.values()), min(p[1] for p in pos.values())
    return {m: (p[0] - x, p[1] - y) for m, p in pos.items()}


def place(rom):
    size = lambda m: (rom.maps[m]['w'], rom.maps[m]['h'])
    johto, bad = layout(rom, 'NEW_BARK_TOWN'); assert not bad
    kanto, bad = layout(rom, 'PALLET_TOWN')
    pos = norm(johto); assert pos['ROUTE_26'] == (225, 63)
    k = norm(kanto); dx, dy = 235 - k['ROUTE_22'][0], 54 - k['ROUTE_22'][1]
    pos.update({m: (x + dx, y + dy) for m, (x, y) in k.items()})
    pos.update(LINKED)
    clash = lambda x, y, w, h, gap, skip=(): [m for m, (a, b) in pos.items() if m not in skip and x - gap < a + size(m)[0] and a - gap < x + w and y - gap < b + size(m)[1] and b - gap < y + h]
    inset = {}
    for m, home in INSETS:
        if m not in rom.maps: continue
        w, h = size(m); hx, hy = pos[home]; hw, hh = size(home); best = None
        for y in range(-14, 140):
            for x in range(-5, 385):
                if clash(x, y, w, h, 1): continue
                d = max(x - hx - hw, hx - x - w, 0) ** 2 + max(y - hy - hh, hy - y - h, 0) ** 2
                d = (d, abs(2 * x + w - 2 * hx - hw) + abs(2 * y + h - 2 * hy - hh))
                if best is None or d < best[0]: best = d, (x, y)
        pos[m] = best[1]; inset[m] = home
    over = sorted({tuple(sorted((a, b))) for a in pos for b in clash(*pos[a], *size(a), 0, (a,))})
    x0, y0 = min(p[0] for p in pos.values()), min(p[1] for p in pos.values())
    pos = {m: (x - x0, y - y0) for m, (x, y) in pos.items()}
    return pos, [max(pos[m][i] + size(m)[i] for m in pos) for i in (0, 1)], inset, bad, over


if __name__ == '__main__':
    from gsc_rom import Rom
    for v in ('gold', 'silver', 'crystal'):
        R = Rom(v); pos, size, inset, bad, over = place(R)
        out = [m for m, M in R.maps.items() if M['env'] in (1, 2) and m not in pos]
        print(v, len(pos), 'maps, size', size, '\n insets', {m: (pos[m], 'near', h, pos[h]) for m, h in inset.items()}, '\n overlaps', over, '\n joins off by', bad, '\n outdoor but not placed', out)
