"""The houses, gates and gyms of FireRed's Kanto as near to their places on the Gen 1 page as they fit. frlg_place.py says where the large blocks stand and checks the answer.

    python3 frlg_mirror.py BEST.json [--seeds 40] [--rounds 80] [--work FOLDER]      # then: python3 frlg_place.py use BEST.json. 5 processes, about 6 minutes. FOLDER: where programs may run, if not in /tmp
    python3 frlg_mirror.py report      # every block of Kanto against its place on the Gen 1 page: how far off, and beside which neighbors it stands on another side than there

Its place: the middle of the interior on the Gen 1 page, moved as the outdoor maps are (1.2 times as wide, 1 / .9 times as high). Cost: the square of the distance from there, and for each neighbor of
the Gen 1 page (up to NEAR tiles away) that is not on the same side any more, WRONG and the square of what is missing. What Gen 1 does not have goes near its door (DOOR). Annealing, boxes may overlap at first.
The same seeds and rounds give the same places."""
import argparse, json, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import interiors as I
import frlg_place as P

NEAR, WRONG, DOOR = 20, 150, .5
# the same place under another name: FireRed's -> Gen 1's. Those with more floors go by all of theirs
SAME = {**{f'{t} Pokémon Center {f}F': f'{t} Pokémon Center' for t in ('Celadon', 'Cerulean', 'Cinnabar', 'Fuchsia', 'Lavender', 'Pewter', 'Saffron', 'Vermilion', 'Viridian') for f in (1, 2)}, **{f'Route 4 Pokémon Center {f}F': 'Mt Moon Pokémon Center' for f in (1, 2)},
        **{f'Route 10 Pokémon Center {f}F': 'Rock Tunnel Pokémon Center' for f in (1, 2)}, **{f'Indigo Plateau Pokémon Center {f}F': 'Indigo Plateau Lobby' for f in (1, 2)}, "Player's House 1F": "Red's House 1F", "Player's House 2F": "Red's House 2F",
        'Route 5 Daycare': 'Daycare', 'Safari Zone Office': 'Fuchsia Meeting Room', 'Cinnabar Lab Research Room': 'Cinnabar Lab Metronome Room', **{f'SS Anne {f} Room {i}': f'SS Anne {f} Rooms' for f in ('1F', '2F', 'B1F') for i in range(1, 8)}}

C = r'''
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
enum { MAXN = 400 };
typedef struct { int w, h, nt, t[16][3]; } Shape;           /* t: a name, two tiles high: x, y, width */
typedef struct { int fixed, ns, s, x, y, has, nr, nl; double tx, ty; Shape sh[2]; struct { int to, side; double w; } r[MAXN]; struct { int s; double x, y, u, v; } l[40]; } Item;
static Item it[MAXN]; static int n, free_, GAP, X1; static double WRONG, DOOR, mu;
static uint64_t S; static uint32_t rnd(void) { S ^= S << 13; S ^= S >> 7; S ^= S << 17; return (uint32_t)(S * 0x2545F4914F6CDD1DULL >> 32); }
static int below(int k) { return (int)((uint64_t)rnd() * k >> 32); } static double unit(void) { return rnd() / 4294967296.0; }
static int least(int a, int b) { return a < b ? a : b; } static int most(int a, int b) { return a > b ? a : b; }
static double over(Item *a, Item *b) {                      /* how much two are in each other's way */
  Shape *p = a->sh + a->s, *q = b->sh + b->s; int u = least(a->x + p->w, b->x + q->w) - most(a->x, b->x) + GAP, v = least(a->y + p->h, b->y + q->h) - most(a->y, b->y) + GAP; double c = u > 0 && v > 0 ? 6 + least(u, v) * 4 + u * v * .2 : 0;
  if (u < -30 || v < -8) return c;
  for (int i = 0; i < p->nt; i++) for (int j = 0; j < q->nt; j++) { int ax = a->x + p->t[i][0], bx = b->x + q->t[j][0], ay = a->y + p->t[i][1], by = b->y + q->t[j][1]; if (ay < by + 2 && by < ay + 2) { int e = least(ax + p->t[i][2], bx + q->t[j][2]) - most(ax, bx); if (e > 0) c += 5 + e; } }
  return c;
}
static double wrong(Item *a, Item *b, int side) {           /* side, bits: a stands 1 left of b, 2 right, 4 above, 8 below on the Gen 1 page; one of them is enough */
  Shape *p = a->sh + a->s, *q = b->sh + b->s; int m = 100000; if (side & 1) m = least(m, a->x + p->w - b->x); if (side & 2) m = least(m, b->x + q->w - a->x); if (side & 4) m = least(m, a->y + p->h - b->y); if (side & 8) m = least(m, b->y + q->h - a->y);
  return m <= 0 ? 0 : WRONG + least(m * m, 1600);
}
static double cost(int i, int all) {
  Item *a = it + i; Shape *p = a->sh + a->s; double c = 0;
  if (a->has) { double u = a->x + p->w / 2. - a->tx, v = a->y + p->h / 2. - a->ty; c += u * u + v * v; }
  for (int k = 0; k < a->nl; k++) if (a->l[k].s == a->s) { double u = a->x + a->l[k].x - a->l[k].u, v = a->y + a->l[k].y - a->l[k].v; c += DOOR * (u * u + v * v); }
  for (int k = 0; k < a->nr; k++) c += a->r[k].w * wrong(a, it + a->r[k].to, a->r[k].side);
  if (all) for (int j = 0; j < n; j++) if (j != i) c += mu * over(a, it + j);
  int e = a->x + p->w - X1; if (e > 0) c += mu * 10 * e; return c;
}
static double total(void) { double c = 0; for (int i = 0; i < free_; i++) c += cost(i, 0); return c; }
static double mess(void) { double c = 0; for (int i = 0; i < free_; i++) for (int j = i + 1; j < n; j++) c += over(it + i, it + j); return c; }
int main(int c, char **v) {
  FILE *f = fopen(v[1], "r"); S = strtoull(v[2], 0, 10) * 0x9E3779B97F4A7C15ULL + 77; long rounds = atol(v[3]) * 100000L; int ok = fscanf(f, "%d %d %d %d %lf %lf", &n, &free_, &GAP, &X1, &WRONG, &DOOR);
  for (int i = 0; i < n; i++) { Item *a = it + i; ok += fscanf(f, "%d %d %d %d %d %lf %lf", &a->ns, &a->x, &a->y, &a->has, &a->nr, &a->tx, &a->ty);
    for (int s = 0; s < a->ns; s++) { Shape *p = a->sh + s; ok += fscanf(f, "%d %d %d", &p->w, &p->h, &p->nt); for (int k = 0; k < p->nt; k++) ok += fscanf(f, "%d %d %d", p->t[k], p->t[k] + 1, p->t[k] + 2); }
    for (int k = 0; k < a->nr; k++) ok += fscanf(f, "%d %d %lf", &a->r[k].to, &a->r[k].side, &a->r[k].w); ok += fscanf(f, "%d", &a->nl); for (int k = 0; k < a->nl; k++) ok += fscanf(f, "%d %lf %lf %lf %lf", &a->l[k].s, &a->l[k].x, &a->l[k].y, &a->l[k].u, &a->l[k].v); }
  for (int i = 0; i < 20; i++) rnd();
  double best = 1e300; int bx[MAXN], by[MAXN], bs[MAXN]; double T = 0;
  for (long r = 0; r < rounds; r++) {
    double d = (double)r / rounds; if (!(r & 255)) { T = 1500 * pow(.002, d); mu = 2 * pow(5000, d); }
    int i = below(free_), j = -1, k = below(20); Item *a = it + i, *b = 0; int ox = a->x, oy = a->y, os = a->s, px = 0, py = 0;
    if (k < 2) { j = below(free_); if (i == j) continue; b = it + j; px = b->x; py = b->y; }
    double was = cost(i, 1) + (b ? cost(j, 1) : 0);
    if (b) { a->x = px; a->y = py; b->x = ox; b->y = oy; }
    else if (k < 4 && a->has) { a->x = (int)lround(a->tx - a->sh[a->s].w / 2. + (unit() - .5) * 30); a->y = (int)lround(a->ty - a->sh[a->s].h / 2. + (unit() - .5) * 30); }
    else if (k < 5 && a->has) { a->x = (int)lround(a->tx + (unit() - .5) * 160); a->y = (int)lround(a->ty + (unit() - .5) * 120); }
    else if (k < 7 && a->ns > 1) a->s ^= 1;
    else { int far = 1 + (int)(24 * (1 - d) * unit()); a->x += below(2 * far + 1) - far; a->y += below(2 * far + 1) - far; }
    double now = cost(i, 1) + (b ? cost(j, 1) : 0);
    if (now > was && unit() >= exp((was - now) / T)) { a->x = ox; a->y = oy; a->s = os; if (b) b->x = px, b->y = py; }
    else if (d > .8 && now != was && !(r & 7) && mess() == 0) { double t = total(); if (t < best) { best = t; for (int q = 0; q < free_; q++) bx[q] = it[q].x, by[q] = it[q].y, bs[q] = it[q].s; } }
  }
  if (best > 1e299) { printf("none %f\n", mess()); return 0; } printf("%.3f\n", best); for (int q = 0; q < free_; q++) printf("%d %d %d\n", bx[q], by[q], bs[q]); return 0;
}
'''


class Kanto:
    def __init__(s, gen1=I.SITE / 'gen1/data/rb.json', data=P.DATA, stored=False):
        a = json.loads(Path(gen1).read_text()); s.d = json.loads(Path(data).read_text()); s.p = p = P.Part(s.d, 'kanto', stored); names = {m['n']: i for i, m in a['maps'].items()}
        where = {**{i: (q[0] * 2, q[1] * 2) for i, q in a['region'].items()}, **{i: q for i, q in a['inn'].items() if q}}; s.g = {n: (*where[i], a['maps'][i]['w'] * 2, a['maps'][i]['h'] * 2) for n, i in names.items() if i in where}
        kx, ky = p.at[p.by['Pallet Town']]; gx, gy = s.g['Pallet Town'][:2]; s.x, s.y = (lambda x: kx + (x - gx) * 1.2), (lambda y: ky + (y - gy) / .9)
        odd = [n for n, i in p.by.items() if i in p.out and n in s.g and not n.startswith('Safari') and n not in ('Viridian Forest', 'Route 5') and (abs(s.x(s.g[n][0]) - p.at[i][0]) > 1.5 or abs(s.y(s.g[n][1]) - p.at[i][1]) > 1.5)]; assert not odd, odd      # the outdoor maps are those of Gen 1, stretched, to a tile. Route 5 is wider
        s.outdoor = [i for i in p.out if p.at[i][0] < P.BORDER and p.m[i]['n'] not in p.tied() and not p.m[i]['n'].startswith('Safari')]; s.old = {}
        for n, (_, _, l) in p.piece.items():
            q = [s.g[m] for m in {SAME.get(p.m[i]['n'], p.m[i]['n']) for i, _, _ in l} if m in s.g]
            if q: s.old[n] = s.box(q)
        for i in s.outdoor:                                  # Route 21 is two maps here, one there
            if p.m[i]['n'] in s.g: s.old[p.m[i]['n']] = s.g[p.m[i]['n']]

    @staticmethod
    def box(q): x, y = min(b[0] for b in q), min(b[1] for b in q); return x, y, max(b[0] + b[2] for b in q) - x, max(b[1] + b[3] for b in q) - y
    @staticmethod
    def side(a, b): return (a[0] + a[2] <= b[0]) | (b[0] + b[2] <= a[0]) << 1 | (a[1] + a[3] <= b[1]) << 2 | (b[1] + b[3] <= a[1]) << 3

    def near(s, n):
        """[(neighbor on the Gen 1 page, its side, weight)]"""
        a = s.old[n]; l = []
        for m, b in s.old.items():
            if m == n: continue
            off = max(a[0] - b[0] - b[2], b[0] - a[0] - a[2], a[1] - b[1] - b[3], b[1] - a[1] - a[3], 0); q = s.side(a, b)
            if off <= NEAR and q: l.append((m, q, 1 / (1 + max(0, off - 2) / 4)))
        return l

    def shapes(s, n):
        """a Pokemon Center may have its two floors beside or below each other: Gen 1 has one"""
        w, h, l = s.p.piece[n]; out = [(w, h, l)]
        if 'Pokémon Center' in n and len(l) == 2: g = [i for i, _, _ in l]; out = [s.p.wide([(i, x, 0) for i, x in s.p.row(g)]), s.p.wide(s.p.under(g))]
        return out

    def text(s):
        p, big = s.p, set(P.BIG) | s.p.tied(); s.free = sorted(set(p.piece) - big); fixed = []; tag = lambda l: [(x - I.label(p, i), y, p.size[i][0] + 2 * I.label(p, i)) for i, x, y in l if i not in p.out]
        for n in sorted(big): w, h, l = p.piece[n]; fixed.append((n, p.done[tuple(i for i, _, _ in l)][:2] if n in p.tied() else s.big(n), w, h, tag(l)))
        fixed += [(p.m[i]['n'], p.at[i], *p.size[i], []) for i in sorted(s.outdoor)]; no = {n: k for k, n in enumerate([*s.free, *(q[0] for q in fixed)])}; out = [(len(no), len(s.free), I.GAP, P.BORDER - 14, WRONG, DOOR)]
        lines = p.lines({**p.at, **{i: (0, 0) for n in s.free for i, _, _ in p.piece[n][2]}}); placed = {i: p.at[i] for i in p.out}
        for n in s.free:
            shapes = s.shapes(n); t = s.old.get(n); r = s.near(n) if t else []; q = []; mine = {i for i, _, _ in shapes[0][2]}
            if not t:
                for a, x, y, b, u, w in lines:
                    if b in mine: a, x, y, b, u, w = b, u, w, a, x, y
                    if a in mine and b in placed: q += [(k, x + X, y + Y, placed[b][0] + u, placed[b][1] + w) for k, (_, _, l) in enumerate(shapes) for i, X, Y in l if i == a]
                assert q, f'{n}: not in Gen 1, and no door'
            c = (s.x(t[0] + t[2] / 2), s.y(t[1] + t[3] / 2)) if t else q[0][3:]
            out += [(len(shapes), int(c[0]), int(c[1]), int(bool(t)), len(r), *c), *(row for w, h, l in shapes for row in ((w, h, len(tag(l))), *tag(l))), *((no[m], k, w) for m, k, w in r if m in no), (len(q),), *q]
        for n, at, w, h, l in fixed: out += [(1, *at, 0, 0, 0, 0), (w, h, len(l)), *l, (0,)]
        return '\n'.join(' '.join(map(str, q)) for q in out) + '\n'

    def big(s, n): x, y = s.p.at[s.p.by['Pallet Town']]; return P.BIG[n][0] + x - 60, P.BIG[n][1] + y - 260      # Pallet Town stands at 60, 260 from the corner

    def report(s):
        p = s.p; box = {p.m[g[0]]['n']: b for g, b in p.done.items()}; box.update({p.m[i]['n']: (*p.at[i], *p.size[i]) for i in s.outdoor}); out = []
        for n in sorted(p.piece):
            if n not in s.old: out.append((n, None, [])); continue
            a, b = s.old[n], box[n]; off = round(b[0] + b[2] / 2 - s.x(a[0] + a[2] / 2)), round(b[1] + b[3] / 2 - s.y(a[1] + a[3] / 2)); out.append((n, off, [m for m, q, w in s.near(n) if m in box and not q & s.side(b, box[m])]))
        return out


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument('best'); a.add_argument('--seeds', type=int, default=40); a.add_argument('--rounds', type=int, default=80, help='in 100,000 steps'); a.add_argument('--jobs', type=int, default=5)
    a.add_argument('--work'); a.add_argument('--gen1', default=I.SITE / 'gen1/data/rb.json'); a = a.parse_args()
    if a.best == 'report':
        for n, off, l in sorted(Kanto(a.gen1, stored=True).report(), key=lambda q: -abs(complex(*q[1])) if q[1] else 0): print(f'{n}: ' + (f'{off[0]:+d}, {off[1]:+d}' if off else 'not in Gen 1') + (f'; other side of {", ".join(l)}' if l else ''))
        raise SystemExit
    k = Kanto(a.gen1); text = k.text()
    with tempfile.TemporaryDirectory(dir=a.work) as tmp, ThreadPoolExecutor(a.jobs) as pool:
        tmp = Path(tmp).resolve(); (tmp / 'm.c').write_text(C); (tmp / 'in').write_text(text); subprocess.run(['gcc', '-O2', '-ffp-contract=off', '-w', '-o', tmp / 'm', tmp / 'm.c', '-lm'], check=True)
        res = list(pool.map(lambda s: subprocess.run([tmp / 'm', tmp / 'in', str(s), str(a.rounds)], capture_output=True, text=True, check=True).stdout.split('\n'), range(1, a.seeds + 1)))
    good = sorted((float(q[0]), n, q[1:]) for n, q in enumerate(res) if not q[0].startswith('none')); print(len(good), 'of', a.seeds, 'fit:', [round(q[0]) for q in good[:10]], [q[0] for q in res if q[0].startswith('none')][:5])
    if not good: raise SystemExit('no room')
    at = {n: list(map(int, q.split())) for n, q in zip(k.free, good[0][2])}
    print('floors below each other:', [n for n in k.free if at[n][2]]); Path(a.best).write_text(json.dumps({'kanto': {'places': {**{n: list(k.big(n)) for n in P.BIG}, **{n: q[:2] for n, q in at.items()}}, 'below': [n for n in k.free if at[n][2]]}}, ensure_ascii=False))
