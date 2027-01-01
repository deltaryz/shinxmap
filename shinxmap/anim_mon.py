"""The animated front pictures of Crystal, for a hover with a mouse (shared/sprites.js): site/gen2/data/ani-c.json with its .gz.

    python3 anim_mon.py               # writes the files. Needs what sprites_build.py needs, and anim_times.json
    python3 anim_mon.py check         # writes nothing: exit 1 when the files are not those of a new build
    python3 anim_mon.py gaps FOLDER   # white areas closed in by an outline that are not the same as in the still picture: list and pictures, for delta to pick gaps from
    python3 anim_mon.py pick FOLDER 3 10 77      # these numbers of that list into sprite_holes.json; then a new build and pwa.py
    python3 anim_mon.py list          # frames and length of each
    python3 anim_mon.py frames        # every frame whole, for tests/moves.js

What a wild Pokemon does when a battle begins: ANIM_MON_NORMAL in engine/gfx/pic_animation.asm, which is anim.asm once at normal speed, never anim_idle.asm. The Egg is never in a battle: what the page of an Egg about to hatch shows (ANIM_MON_EGG1, its anim.asm).
Frames, order and pictures are read from the ROM. How long each stays is measured in the running game (tests/emu/picanim.py -> anim_times.json): the script counts turns of a loop, and a turn that puts a frame together often takes two pictures of the screen, not one.
The Japanese Crystal has the same scripts, frames and tiles for all, read from its own ROM here, but for the pictures in `v`.
The file: {n: size of the square in tiles, by number, t: tiles that are not in the still picture, 16 bytes each, base64, one string for each Pokemon, f: [[[place, tile], ...] for each frame], flat, tile below n * n is one of the still picture,
 s: [frame, sixtieths of a second, frame, ...], at: [x, y] of the cut still picture in the square, h: {number of a frame: spots to clear}, k: {the same: spots to keep}, m: {the same: mask of the whole square, as in sprites_build.py, in place of both}, only where a frame needs them, v: {game: {number: the same}}}."""
import base64, gzip, json, re, sys
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

import pack, sprites_build as B
from gsc_rom import lz

OUT = B.SITE / 'gen2/data/ani-c.json'; TIMES = B.HERE / 'anim_times.json'
START = {5: (1, 2), 6: (1, 1), 7: (0, 0)}                    # column and row of the square in the 7 x 7 tiles of the battle screen
NAMES = [*B.DEX, 'Egg']; UNOWN = 200


def symbols():
    S = {}
    for l in gzip.open(B.HERE / 'sym/crystal.sym.gz', 'rt'):
        h = re.match(r'(\w{2,3}):([4-7]\w{3}) (\w+)$', l)
        if h: S[h[3]] = (int(h[1], 16), int(h[2], 16))
    return S


class Rom:
    def __init__(self, ver):
        self.b = (B.ROOT / 'gsc/pokemon_crystal.gbc' if ver == 'crystal' else B.SRC / 'roms/crystal-jp.gbc').read_bytes(); S = symbols(); self.S = {k: B.off(*S[k]) for k in ('AnimationPointers', 'UnownAnimationPointers', 'EggAnimation', 'BitmasksPointers', 'UnownBitmasksPointers', 'EggBitmasks', 'FramesPointers', 'BaseData')}
        self.S |= {'pics': 0x48 * 0x4000, 'unown': 0x49 * 0x4000}
        if ver == 'crystal': self.S |= {k: B.off(*S[k]) for k in ('EggFrames', 'UnownFramesPointers')}
        else:                                                # the last bank of frames is shifted there: the Egg's two pointers, then its frames, stand once; the 26 pointers of Unown follow
            us = (B.ROOT / 'gsc/pokemon_crystal.gbc').read_bytes(); p = B.off(*S['EggFrames']); n = B.off(*S['UnownFramesPointers']) - p; body = us[p + 4:p + n]; assert self.b.count(body) == 1
            self.S['BaseData'] = next(B.off(int(l[:2], 16), int(l[3:7], 16)) for l in gzip.open(B.HERE / 'sym/crystal-jp.sym.gz', 'rt') if l.endswith(' BaseData\n'))
            self.S['EggFrames'] = self.b.index(body) - 4; self.S['UnownFramesPointers'] = self.S['EggFrames'] + n

    def w(self, bank, p): return B.off(bank, B.word(self.b, p))

    def read(self, i, letter=0):
        """number from 0, 251 is the Egg -> size, the tiles, the commands, for each frame {place in the square, column by column: tile}"""
        b, S = self.b, self.S; egg, un = i == 251, i == UNOWN; j = letter if un else i
        if egg: a, m, f, fb = S['EggAnimation'], S['EggBitmasks'], S['EggFrames'], 0x36
        else:
            a = self.w(0x34, S['UnownAnimationPointers' if un else 'AnimationPointers'] + 2 * j); m = self.w(0x34, S['UnownBitmasksPointers' if un else 'BitmasksPointers'] + 2 * j)
            fb = 0x36 if un or i >= 151 else 0x35; f = self.w(fb, S['UnownFramesPointers' if un else 'FramesPointers'] + 2 * j)
        q = S['unown'] + 6 * j if un else S['pics'] + 6 * (252 if egg else i); t = lz(b, B.off(b[q] + 0x36, B.word(b, q + 1))); n = 5 if egg else b[S['BaseData'] + 32 * i + 17] & 15
        cmd = []
        while b[a] != 0xFF: cmd.append((b[a], b[a + 1])); a += 2
        frames = []
        for k in range(max((c for c, _ in cmd if c < 0xFD), default=0)):
            p = self.w(fb, f + 2 * k); mask = m + b[p] * {5: 4, 6: 5, 7: 7}[n]; p += 1; put = {}
            for c in range(n * n):
                if b[mask + (c >> 3)] >> (c & 7) & 1: put[c] = b[p]; p += 1
            assert all((v + 1) * 16 <= len(t) for v in put.values()), (i, k); frames.append(put)
        return n, t, cmd, frames


def turns(cmd):
    """the frame of every turn of the loop, as PokeAnim_DoAnimScript takes the commands. A repeat that is used up ends its turn without a new frame"""
    out, i, left = [], 0, 0
    while i < len(cmd):
        c, v = cmd[i]; i += 1
        if c == 0xFE: left = v; continue
        if c != 0xFD: out += [c] * (v or 256); continue
        left = max(0, left - 1)
        if left: i = v
        else: out.append(out[-1] if out else 0)
    return out


def runs(l):
    out = []
    for f in l:
        if out and out[-1][0] == f: out[-1][1] += 1
        else: out.append([f, 1])
    return out


def script(n, t, cmd, frames):
    """the turns, with a frame that looks like an earlier one under the number of that"""
    pics = [whole(n, t, f).tobytes() for f in [{}, *frames]]; return [pics.index(pics[f]) for f in turns(cmd)]


def whole(n, t, put={}):
    ids = [put.get(c, c) for c in range(n * n)]; return B.tiles(b''.join(t[v * 16:v * 16 + 16] for v in ids), n)


def ground(a, clear=(), keep=()):
    """as drawPic() in sprites.js: True where white is ground"""
    h, w = a.shape; g = np.zeros_like(a, bool); stop = set(keep); todo = [(y, x) for y in range(h) for x in range(w) if y in (0, h - 1) or x in (0, w - 1)] + list(clear)
    while todo:
        y, x = todo.pop()
        if not (0 <= y < h and 0 <= x < w) or a[y, x] or g[y, x] or (y, x) in stop: continue
        g[y, x] = True; todo += [(y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)]
    return g


def areas(m):
    """the connected parts of a mask, each a frozenset of (y, x)"""
    left = set(zip(*(v.tolist() for v in np.nonzero(m)))); out = []
    while left:
        s = [left.pop()]; got = set(s)
        while s:
            y, x = s.pop()
            for q in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if q in left: left.remove(q); got.add(q); s.append(q)
        out.append(frozenset(got))
    return out


def box(a): y, x = np.nonzero(a); return int(x.min()), int(y.min()), int(x.max()) + 1, int(y.max()) + 1


def spots(i, n, still, pics, own=None):
    """{number of a frame: ([spots to clear], [spots to keep])} in the square, and what a gap of the still picture came to in the frames where its area is another one: [(frame, kind, area)].
    A gap of the still picture holds in a frame when the closed white area is the same pixels there; so does a kept spot. All else is picked for the frame itself: "frames" in sprite_holes.json, {name: {number of the frame in the game: {"clear": [[x, y]], "keep": [[x, y]]}}}"""
    name = B.flat(NAMES[i]); x0, y0, _, _ = box(still); H = B.HOLES; at = lambda l: [(y + y0, x + x0) for x, y in l]; clear, keep = at(H.get('crystal', {}).get(name, [])), at(H['keep'].get('crystal', {}).get(name, [])); mine = H.get('frames', {}).get(name, {}) if own is None else own; out, open_ = {}, []
    base = ground(still, (), keep); shut = areas((still == 0) & ~base); held = ground(still) & ~base
    for f, a in pics.items():
        l, k = [], []
        if keep:
            if not (a[held]).any() and ((ground(a) & ~ground(a, (), keep)) == held).all(): k = list(keep)
            else: open_.append((f, 'keep', frozenset(zip(*(v.tolist() for v in np.nonzero(held))))))
        now = set(areas((a == 0) & ~ground(a, (), k)))
        for s in clear:
            r = next(r for r in shut if s in r)
            if r in now: l.append(s)
            else: open_.append((f, 'gap', r))
        q = mine.get(str(f), {}); l += [(y, x) for x, y in q.get('clear', [])]; k += [(y, x) for x, y in q.get('keep', [])]
        for y, x in l + k: assert a[y, x] == 0, (name, f, x, y, 'is not white')
        if l or k: out[f] = (l, k)
    return out, open_


def entry(rom, i, times, letter=0):
    """what the page needs of one Pokemon: only frames the script shows and only tiles they use, numbered anew"""
    n, t, cmd, frames = rom.read(i, letter); order = script(n, t, cmd, frames); used = sorted({f for f in order if f}); assert [f for f, _ in runs(order)] == times[::2], (NAMES[i], 'anim_times.json is of another script')
    tile = {}; put = []
    for f in used:
        l = []
        for c, v in sorted(frames[f - 1].items()):
            if t[v * 16:v * 16 + 16] == t[c * 16:c * 16 + 16]: continue      # the tile that is there anyway
            l += [c, v if v < n * n else n * n + tile.setdefault(v, len(tile))]
        put.append(l)
    still = whole(n, t); x, y, _, _ = box(still); got, _ = spots(i, n, still, {f: whole(n, t, frames[f - 1]) for f in used}); num = lambda l: [q[0] * n * 8 + q[1] for q in l]
    e = {'n': n, 'at': [x, y], 't': base64.b64encode(b''.join(t[v * 16:v * 16 + 16] for v in tile)).decode(), 'f': put, 's': [v for f, d in zip(times[::2], times[1::2]) for v in (used.index(f) + 1 if f else 0, d)]}
    for k, j in (('h', 0), ('k', 1)):
        if any(q[j] for q in got.values()): e[k] = {used.index(f) + 1: num(q[j]) for f, q in got.items() if q[j]}
    return e


def used(q):
    """the numbers in the game of the frames a script shows, in the order of `f`. q: from Rom.read()"""
    return sorted({f for f in script(*q) if f})


def masks(game, i):
    """{number of a frame in the game: its mask}: what gaps_sync.py put there for a frame that no spots can say"""
    return {int(f): m for f, m in B.HOLES.get('masks', {}).get(game, {}).get(B.flat(NAMES[i]), {}).items() if f != '0'}


def build(still=None):
    """still: the text of spr-c.json, when it is not written yet"""
    times = json.loads(TIMES.read_text()); us, jp = Rom('crystal'), Rom('crystal-jp'); T = lambda i: times[f'{i}.0' if i == UNOWN else str(i)]; l = [entry(us, i, T(i)) for i in range(252)]; own = {}
    for i in range(252):
        q = entry(jp, i, T(i))
        if q != l[i]: own[i] = q
    for k in range(26): assert us.read(UNOWN, k) == jp.read(UNOWN, k) and entry(us, UNOWN, times[f'{UNOWN}.{k}'], k)      # all letters are there and measured; the page only ever shows an A
    for g, rom, s in (('crystal', us, dict(enumerate(l))), ('crystal-jp', jp, own)):
        for i in range(252):
            for f, (w, h, m) in masks(g, i).items():
                e = s[i]; j = used(rom.read(i)).index(f) + 1; assert w == h == e['n'] * 8, (g, NAMES[i], f, 'mask of another size'); e.setdefault('m', {})[j] = m
                for k in 'hk':
                    if j in e.get(k, {}): del e[k][j]; e[k] or e.pop(k)
    d = json.loads(still or (B.SITE / 'gen2/data/spr-c.json').read_text())      # the still pictures beside which these are laid
    for g, s, e in [('crystal', d['p']['crystal'], dict(enumerate(l))), ('crystal-jp', d['p'].get('crystal-jp', {}), own)]:
        for i, q in e.items():
            pic = s[i] if isinstance(s, list) else s.get(str(i)); n, t, *_ = (us if g == 'crystal' else jp).read(i); assert pic and pic[:3] == B.cut(whole(n, t)), (g, NAMES[i])
    print('own in the Japanese game:', [NAMES[i] for i in own], file=sys.stderr); return json.dumps({'l': l, 'v': {'crystal-jp': own}}, separators=(',', ':'))


# ---- gaps ----------------------------------------------------------------------------
def inside(a):
    """white pixels that a line around the drawing would shut in if holes of up to two pixels in it were closed"""
    ink = np.pad(a > 0, 4); q = np.ones_like(ink)
    for _ in range(2):                                       # first the drawing a pixel fatter, then what the ground reaches a pixel fatter
        if _ == 0:
            fat = ink.copy()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1): fat |= np.roll(ink, (dy, dx), (0, 1))
            g = ground(fat.astype(np.uint8))
        else:
            out = g.copy()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1): out |= np.roll(g, (dy, dx), (0, 1))
    return (~out & ~ink)[4:-4, 4:-4]


def candidates(i, rom):
    """what differs from the still picture, [(frame, kind, area, spots)]. open: white of the drawing that would be ground in this frame because its outline has holes there. shut: white that is ground in the still picture and closed in here.
    other: closed white areas that are new or changed and none of these, nearly all of them shading and lights of a few pixels"""
    n, t, cmd, frames = rom.read(i); still = whole(n, t); g0 = ground(still); solid = set(areas((still == 0) & ~g0)); out = []; had = set()
    for f in sorted({f for f in script(n, t, cmd, frames) if f}):
        a = whole(n, t, frames[f - 1]); g = ground(a); leak = g & inside(a) & (still == 0) & ~g0
        for r in areas(g & inside(a)):
            if len(r) >= 6 and sum(leak[q] for q in r) >= 4: out.append((f, 'open', r, sorted(q for q in r if any(0 <= y < n * 8 and 0 <= x < n * 8 and g[y, x] and (y, x) not in r for y, x in ((q[0] - 1, q[1]), (q[0] + 1, q[1]), (q[0], q[1] - 1), (q[0], q[1] + 1))) or q[0] in (0, n * 8 - 1) or q[1] in (0, n * 8 - 1))))
        for r in areas((a == 0) & ~g):
            if r in solid or r in had: continue
            had.add(r); out.append((f, 'shut' if all(g0[q] for q in r) and len(r) >= 3 else 'other', r, [min(r)]))
    return out


def gaps(folder, only=()):
    """only: numbers of an earlier list, for a sheet of just these, chosen.png"""
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True); rom = Rom('crystal'); rows = []; rest = Counter(); listing = []; carried = []
    for i in range(252):
        n, t, cmd, frames = rom.read(i); still = whole(n, t); used = sorted({f for f in script(n, t, cmd, frames) if f}); _, op = spots(i, n, still, {f: whole(n, t, frames[f - 1]) for f in used}); carried += [(i, f, k, r, sorted(r)[:1]) for f, k, r in op]
        for f, kind, r, s in candidates(i, rom):
            if kind == 'other': rest[NAMES[i]] += 1; listing.append({'name': NAMES[i], 'frame': f, 'kind': kind, 'size': len(r), 'spot': [min(r)[1], min(r)[0]]}); continue
            rows.append((i, f, kind, r, s))
    rows = carried + sorted(rows, key=lambda q: ('open shut'.split().index(q[2]), -len(q[3]))); font = None
    for k, (i, f, kind, r, s) in enumerate(rows, 1): listing.insert(k - 1, {'no': k, 'name': NAMES[i], 'frame': f, 'kind': kind, 'size': len(r), 'spots': [[x, y] for y, x in s]})
    if not only: (folder / 'gaps.json').write_text('[\n' + ',\n'.join(json.dumps(q) for q in listing) + '\n]\n')
    from PIL import ImageDraw; rows = list(enumerate(rows, 1)); rows = [q for q in rows if q[0] in only] if only else rows
    z, w, cols, per = 3, 178, 3, len(rows) if only else 18
    for p in range(0, len(rows), per):
        part = rows[p:p + per]; im = Image.new('RGB', (cols * (2 * w + 20), -(-len(part) // cols) * (w + 16)), (18, 14, 28)); d = ImageDraw.Draw(im)
        for q, (no, (i, f, kind, r, s)) in enumerate(part):
            n, t, cmd, frames = rom.read(i); X, Y = q % cols * (2 * w + 20), q // cols * (w + 16); d.text((X + 4, Y + 2), f'{no}  {NAMES[i].replace(chr(0x2642), " m").replace(chr(0x2640), " f")}, frame {f}: {kind}, {len(r)} px', (255, 255, 0))
            for c, a in enumerate((whole(n, t), whole(n, t, frames[f - 1]))):
                v = np.array([255, 170, 90, 0], np.uint8)[a]; v = np.stack([v] * 3, -1); v[ground(a)] = (30, 90, 90)
                if c: v[tuple(zip(*r))] = (255, 60, 60)
                im.paste(Image.fromarray(v).resize((n * 8 * z,) * 2, 0), (X + c * w + 2, Y + 15))
        im.save(folder / ('chosen.png' if only else f'gaps-{p // per + 1}.png'))
    print(Counter(q[1][2] for q in rows), 'and', sum(rest.values()), 'other closed areas that changed, only in gaps.json')


def pick(folder, numbers):
    """the areas with these numbers of gaps.json into \"frames\" of sprite_holes.json: an open one is kept, a shut one is cleared. Then a new build"""
    P = B.HERE / 'sprite_holes.json'; H = json.loads(P.read_text()); us = Rom('crystal'); l = {q['no']: q for q in json.loads((Path(folder) / 'gaps.json').read_text()) if 'no' in q}
    for no in numbers:
        q = l[no]; i = NAMES.index(q['name']); f = q['frame']; way = 'keep' if q['kind'] in ('open', 'keep') else 'clear'; o = H.setdefault('frames', {}).setdefault(B.flat(q['name']), {}).setdefault(str(f), {}).setdefault(way, []); o += [s for s in q['spots'] if s not in o]
        n, t, _, fr = us.read(i); m = H['frames'][B.flat(q['name'])][str(f)]; g = ground(whole(n, t, fr[f - 1]), [(y, x) for x, y in m.get('clear', [])], [(y, x) for x, y in m.get('keep', [])]); had = ground(whole(n, t, fr[f - 1])); print(no, q['name'], f, way, 'ground before and after:', int(had.sum()), int(g.sum())); assert int(g.sum()) == int(had.sum()) + q['size'] * (1 if way == 'clear' else -1) or len(m.get('clear', [])) + len(m.get('keep', [])) > len(q['spots'])
    return H, P


def listing():
    us = Rom('crystal'); times = json.loads(TIMES.read_text())
    for k, v in times.items():
        i, l = (int(x) for x in (k + '.0').split('.')[:2]); n, t, cmd, fr = us.read(i, l); print(f'{NAMES[i]}{" " + chr(65 + l) if i == UNOWN else ""}: {len(set(v[::2]) - {0})} frames beside the still picture, {len(v) // 2} steps, {sum(v[1::2]) / 60:.2f} s, {n * 8} x {n * 8}')


if __name__ == '__main__':
    what = sys.argv[1:2]
    if what == ['gaps']: gaps(sys.argv[2], [int(v) for v in sys.argv[3:]]); sys.exit()
    if what == ['pick']:
        H, P = pick(sys.argv[2], [int(v) for v in sys.argv[3:]]); own = json.dumps(H.pop('frames'), separators=(',', ': ')); s = P.read_text().rstrip(); s = re.sub(r',\n "frames": .*\n\}$', '\n}', s); P.write_text(s[:-2] + f',\n "frames": {own}\n}}\n'); sys.exit()
    if what == ['list']: listing(); sys.exit()
    if what == ['frames']:                                   # for tests/moves.js: every frame of both games as whole pictures, 0 to 3, and its ground
        d = json.loads(build()); out = {}
        for g, rom in (('crystal', Rom('crystal')), ('crystal-jp', Rom('crystal-jp'))):
            for i in range(252) if g == 'crystal' else map(int, d['v'][g]):
                n, t, cmd, fr = rom.read(i); pics = {f: whole(n, t, fr[f - 1]) for f in used((n, t, cmd, fr))}; got, _ = spots(i, n, whole(n, t), pics); own = {f: np.unpackbits(np.frombuffer(base64.b64decode(m), np.uint8))[:w * h].reshape(h, w) > 0 for f, (w, h, m) in masks(g, i).items()}; out[f'{g} {i}'] = [''.join(map(str, np.where(own[f] if f in own else ground(a, *got.get(f, ((), ()))), 4, a).ravel().tolist())) for f, a in pics.items()]
        print(json.dumps(out)); sys.exit()
    made = build()
    if what == ['check']:
        ok = OUT.is_file() and OUT.read_text() == made and not pack.check(B.SITE); print('the file is that of a new build' if ok else 'ani-c.json is not that of a new build'); sys.exit(not ok)
    OUT.write_text(made); pack.pack(OUT); print(OUT.relative_to(B.HERE), len(made), 'bytes,', OUT.with_name(OUT.name + '.gz').stat().st_size, 'packed')
