"""Packs the interiors without a frame as near to their doors as they fit. One file, python 3 and gcc, nothing else.

    python3 interiors.py export problem.json
    python3 solve_interiors.py problem.json best.json      # 8 processes, under 10 minutes; --help for the options
    python3 interiors.py use best.json

Cost: every line from a warp to its door counts the square of its length in tiles, so one line of 100 weighs as much as 25 of 20. A line both files
of a generation have counts in both. A search takes a few interiors out, puts one of them nearer to its door or all of them back in another order,
each to the best place left, and keeps what is better, at first also what is a little worse. The best of a wave go on into the next one.
The same seeds, waves and rounds give the same places. Only when the limit (seconds) cuts a search short the result depends on the machine:
that is said, and marked in best.json ("whole": false)."""
import argparse
import json
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

C = r'''
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
#include <time.h>
enum { MAXN = 400, EDGE = 12 };
typedef int64_t i64;
typedef struct { double x, y, u, v; int to, n; } Line;      /* to < 0: u, v is the door in the world; else the warp inside interior `to`. n: in how many files */
typedef struct { int w, h, tag, files, nl, n, np, bits; Line *l; int *at; double *c; struct { int off, bits; } p[600]; int npair, nb, (*block)[4]; } Item;
static int n, gap, files, X0, Y0, W, H, B[4][4]; static Item it[MAXN]; static uint8_t *occ; static double power;
static int px[MAXN], py[MAXN], on[MAXN];

static double len(double x, double y) { double q = x * x + y * y, d = sqrt(q); double s = (int)(2 * power) & 1 ? sqrt(d) : 1; for (int k = (int)power; k > 0; k--) s *= d; return s; }      /* no pow(): its last digits differ from machine to machine */
static uint64_t S; static uint32_t rnd(void) { S ^= S << 13; S ^= S >> 7; S ^= S << 17; return (uint32_t)(S * 0x2545F4914F6CDD1DULL >> 32); }
static int below(int k) { return (int)((uint64_t)rnd() * k >> 32); } static double unit(void) { return rnd() / 4294967296.0; }

static double direct(int i, int x, int y) { double s = 0; for (int k = 0; k < it[i].nl; k++) { Line *l = it[i].l + k; if (l->to < 0) s += l->n * len(x + l->x - l->u, y + l->y - l->v); } return s; }
/* the lines between two of the interiors, those that are placed now. Each is listed with both ends */
static double pairs(int i, int x, int y) { double s = 0; if (it[i].npair) for (int k = 0; k < it[i].nl; k++) { Line *l = it[i].l + k; if (l->to >= 0 && on[l->to]) s += l->n * len(x + l->x - px[l->to] - l->u, y + l->y - py[l->to] - l->v); } return s; }
static double total(void) { double s = 0; for (int i = 0; i < n; i++) { s += direct(i, px[i], py[i]); for (int k = 0; k < it[i].nl; k++) { Line *l = it[i].l + k; if (l->to > i) s += l->n * len(px[i] + l->x - px[l->to] - l->u, py[i] + l->y - py[l->to] - l->v); } } return s; }

/* bits of a tile: 1, 2: taken in file 0, 1 (a room and the gap to its right and below it); 4, 8: a name stands there */
static void box(int x, int y, int w, int h, int bits, int set) { x -= X0; y -= Y0; for (int b = y < 0 ? 0 : y; b < y + h && b < H; b++) for (int a = x < 0 ? 0 : x; a < x + w && a < W; a++) if (set) occ[b * W + a] |= bits; else occ[b * W + a] &= ~bits; }
static void mark(int i, int set) { Item *q = it + i; box(px[i], py[i], q->w + gap, q->h + gap, q->files, set); box(px[i] - q->tag, py[i], q->w + 2 * q->tag, 2, q->files << 2, set); on[i] = set; }
static int isfree(int i, int at) { Item *q = it + i; for (int k = 0; k < q->np; k++) if (occ[at + q->p[k].off] & q->p[k].bits) return 0; return 1; }
static int boxes(int ax, int ay, int aw, int ah, int bx, int by, int bw, int bh) { return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah; }
static int touch(int i, int x, int y, int j) { Item *a = it + i, *b = it + j; if (!(a->files & b->files)) return 0;
  return boxes(x, y, a->w + gap, a->h + gap, px[j], py[j], b->w + gap, b->h + gap) || boxes(x - a->tag, y, a->w + 2 * a->tag, 2, px[j] - b->tag, py[j], b->w + 2 * b->tag, 2); }

typedef struct { double c; int at; } Spot;
static int byCost(const void *a, const void *b) { const Spot *p = a, *q = b; return p->c < q->c ? -1 : p->c > q->c ? 1 : p->at - q->at; }
/* the k smallest to the front */
static void smallest(Spot *l, int m, int k) { int lo = 0, hi = m - 1; while (lo < hi) { Spot p = l[(lo + hi) / 2]; int a = lo, b = hi; while (a <= b) { while (byCost(l + a, &p) < 0) a++; while (byCost(l + b, &p) > 0) b--; if (a <= b) { Spot t = l[a]; l[a++] = l[b]; l[b--] = t; } } if (k - 1 <= b) hi = b; else if (k - 1 >= a) lo = a; else break; } }
/* every place of an interior that is free of the outdoor maps and the frames, the `keep` best, the best first. */
static void spots(int i, int keep) {
  Item *q = it + i; static Spot *l; static int *sum; if (!l) { l = malloc(sizeof(Spot) * W * H); sum = malloc(sizeof(int) * (W + 1) * (H + 1)); } int m = 0, room = 0;
  char *bad = calloc(W * H, 1);
  for (int pass = 0; pass < 2; pass++) {
    int bits = pass ? q->files << 2 : q->files, w = pass ? q->w + 2 * q->tag : q->w + gap, h = pass ? 2 : q->h + gap, dx = pass ? -q->tag : 0;
    memset(sum, 0, sizeof(int) * (W + 1)); for (int y = 0; y < H; y++) { sum[(y + 1) * (W + 1)] = 0; for (int x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = sum[(y + 1) * (W + 1) + x] + sum[y * (W + 1) + x + 1] - sum[y * (W + 1) + x] + !!(occ[y * W + x] & bits); }
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { int a = x + dx; if (a < 0 || a + w > W || y + h > H || sum[(y + h) * (W + 1) + a + w] - sum[y * (W + 1) + a + w] - sum[(y + h) * (W + 1) + a] + sum[y * (W + 1) + a]) bad[y * W + x] = 1; }
  }
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    if (bad[y * W + x]) continue; int a = x + X0, b = y + Y0, ok = 1; for (int f = 0; f < files; f++) if (q->files >> f & 1) ok &= a >= B[f][0] && b >= B[f][1] && a + q->w <= B[f][2] && b + q->h <= B[f][3];
    if (ok) l[m++] = (Spot){direct(i, a, b), y * W + x};
  }
  free(bad); room = m < keep ? m : keep; if (room < m) smallest(l, m, room); qsort(l, room, sizeof(Spot), byCost); free(q->at); free(q->c); q->n = room; q->at = malloc(sizeof(int) * (room + 1)); q->c = malloc(sizeof(double) * (room + 1)); for (int k = 0; k < room; k++) q->at[k] = l[k].at, q->c[k] = l[k].c;
}

/* the places of a tunnel in squares: [square x, y, first, end] */
static int bySquare(const void *a, const void *b) { int p = *(int *)a, q = *(int *)b, u = p / W / 8 * W + p % W / 8, v = q / W / 8 * W + q % W / 8; return u != v ? u - v : p - q; }
static void squares(int i) { Item *q = it + i; qsort(q->at, q->n, sizeof(int), bySquare); q->block = calloc(q->n + 1, sizeof(int[4])); for (int k = 0; k < q->n; k++) { int u = q->at[k] % W / 8, v = q->at[k] / W / 8; if (!q->nb || q->block[q->nb - 1][0] != u || q->block[q->nb - 1][1] != v) { q->block[q->nb][0] = u; q->block[q->nb][1] = v; q->block[q->nb++][2] = k; } q->block[q->nb - 1][3] = k + 1; } }

/* the best free place now, if it costs less than most. Returns the cost, or -1 */
static double insert(int i, double most) {
  Item *q = it + i; double best = most; int bx = 0, by = 0;
  if (q->npair < q->nl || !q->nl) {
    for (int k = 0; k < q->n && q->c[k] < best; k++) if (isfree(i, q->at[k])) { int x = q->at[k] % W + X0, y = q->at[k] / W + Y0; double c = q->c[k] + pairs(i, x, y); if (c < best) best = c, bx = x, by = y; if (!q->npair) break; }
  } else {                                                  /* a tunnel: only lines to others that move. Its places in squares of 8 x 8, the most promising square first */
    double least[q->nb + 1]; for (int b = 0; b < q->nb; b++) { int x = q->block[b][0] * 8 + X0, y = q->block[b][1] * 8 + Y0; double s = 0; for (int k = 0; k < q->nl; k++) { Line *l = q->l + k; if (!on[l->to]) continue; double u = x + 3.5 + l->x - px[l->to] - l->u, v = y + 3.5 + l->y - py[l->to] - l->v, d = sqrt(u * u + v * v) - 4.96; if (d > 0) s += l->n * len(d, 0); } least[b] = s; }
    for (;;) { int b = -1; for (int k = 0; k < q->nb; k++) if (least[k] < best && (b < 0 || least[k] < least[b])) b = k; if (b < 0) break; least[b] = 1e300;
      for (int k = q->block[b][2]; k < q->block[b][3]; k++) if (isfree(i, q->at[k])) { int x = q->at[k] % W + X0, y = q->at[k] / W + Y0; double c = pairs(i, x, y); if (c < best) best = c, bx = x, by = y; } }
  }
  if (best >= most) return -1; px[i] = bx; py[i] = by; mark(i, 1); return best;
}
static double part(const int *l, int k) { double s = 0; for (int a = 0; a < k; a++) { int i = l[a]; s += direct(i, px[i], py[i]) + pairs(i, px[i], py[i]); on[i] = 0; } for (int a = 0; a < k; a++) on[l[a]] = 1; return s; }
static void shuffle(int *l, int k) { for (int a = k - 1; a > 0; a--) { int b = below(a + 1), t = l[a]; l[a] = l[b]; l[b] = t; } int m = 0, t[MAXN], z = 0; for (int a = 0; a < k; a++) if (it[l[a]].npair && it[l[a]].npair == it[l[a]].nl) t[z++] = l[a]; else l[m++] = l[a]; for (int a = 0; a < z; a++) l[m++] = t[a]; }

static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
static void search(uint64_t seed, i64 rounds, double limit, double hot, int have) {
  double t0 = now(); S = seed * 0x9E3779B97F4A7C15ULL + 77; for (int i = 0; i < 20; i++) rnd();
  int order[MAXN], bx[MAXN], by[MAXN], ox[MAXN], oy[MAXN], l[MAXN], whole = 1; for (int i = 0; i < n; i++) order[i] = i;
  if (have) for (int i = 0; i < n; i++) mark(i, 1);      /* goes on from these places */
  else for (int tries = 0;; tries++) { for (int i = 0; i < n; i++) if (on[i]) mark(i, 0); shuffle(order, n); for (int i = 0; i < n; i++) px[i] = X0 + W / 2, py[i] = Y0 + H / 2; int k = 0; while (k < n && insert(order[k], 1e300) >= 0) k++; if (k == n) break; if (tries > 200) { fprintf(stderr, "no room\n"); exit(1); } }
  double cur = total(), best = cur, first = cur; memcpy(bx, px, sizeof px); memcpy(by, py, sizeof py);
  for (i64 r = 0; r < rounds; r++) {
    if (!(r & 1023) && now() - t0 > limit) { whole = 0; break; }
    double done = (double)r / rounds, warm = hot * (1 - done) * (1 - done) * (1 - done); int k = 0, i = below(n), aim = -1; char in[MAXN] = {0};
    if ((rnd() & 3) && it[i].n && it[i].npair < it[i].nl) {      /* one goes to a better place, whoever stands there leaves */
      Item *q = it + i; double c = direct(i, px[i], py[i]); int lo = 0, hi = q->n; while (lo < hi) { int m = (lo + hi) / 2; if (q->c[m] < c) lo = m + 1; else hi = m; } if (!lo) continue;
      double u = unit(); aim = q->at[(int)(lo * u * u)]; int x = aim % W + X0, y = aim / W + Y0; l[k++] = i; in[i] = 1;
      for (int j = 0; j < n && k < 12; j++) if (j != i && touch(i, x, y, j)) l[k++] = j, in[j] = 1; if (k >= 12) continue;
    }
    else if (it[i].npair && it[i].npair == it[i].nl && !(rnd() & 3)) {      /* a tunnel jumps, and the others make room */
      double u = unit(); int far = 2 + 80 * u * u, x = px[i] + below(2 * far + 1) - far, y = py[i] + below(2 * far + 1) - far, ok = x >= X0 + EDGE && y >= Y0 + EDGE && x + it[i].w + gap <= X0 + W - EDGE && y + it[i].h + gap <= Y0 + H - EDGE; if (!ok) continue;
      aim = (y - Y0) * W + x - X0; l[k++] = i; in[i] = 1; for (int j = 0; j < n && k < 20; j++) if (j != i && touch(i, x, y, j)) l[k++] = j, in[j] = 1; if (k >= 20) continue;
    }
    { int more = aim < 0 ? 2 + below(9) : below(4), cx = px[i] * 2 + it[i].w, cy = py[i] * 2 + it[i].h; if (!k) l[k++] = i, in[i] = 1; double far[MAXN];      /* and some of the neighbors */
      if (more) for (int j = 0; j < n; j++) far[j] = in[j] ? 1e300 : (abs(px[j] * 2 + it[j].w - cx) + abs(py[j] * 2 + it[j].h - cy) + 8) * (.4 + unit());
      while (more-- && k < n) { int b = -1; for (int j = 0; j < n; j++) if (!in[j] && (b < 0 || far[j] < far[b])) b = j; in[b] = 1; l[k++] = b; } }
    double old = part(l, k), most = old + warm * unit() * unit() - 1e-9, c = 0, rest = 0; for (int a = 0; a < k; a++) ox[a] = px[l[a]], oy[a] = py[l[a]], mark(l[a], 0); int was[MAXN]; memcpy(was, l, sizeof(int) * k); int ok = 1, m = 0;
    if (aim >= 0) { px[i] = aim % W + X0; py[i] = aim / W + Y0; if (isfree(i, aim)) c = direct(i, px[i], py[i]) + pairs(i, px[i], py[i]), mark(i, 1), m = 1; else ok = 0; } shuffle(l + m, k - m);
    for (int a = m; a < k; a++) rest += it[l[a]].n ? it[l[a]].c[0] : 0;      /* what those left cost at least: without a chance it is given up at once */
    for (int a = m; a < k && ok; a++) { rest -= it[l[a]].n ? it[l[a]].c[0] : 0; double d = insert(l[a], most - c - rest); if (d < 0) ok = 0; c += d; }
    if (ok && c < most) { cur += c - old; if (cur < best - 1e-7) best = cur, memcpy(bx, px, sizeof px), memcpy(by, py, sizeof py); }
    else { for (int a = 0; a < k; a++) if (on[l[a]]) mark(l[a], 0); for (int a = 0; a < k; a++) px[was[a]] = ox[a], py[was[a]] = oy[a], mark(was[a], 1); }
  }
  memcpy(px, bx, sizeof px); memcpy(py, by, sizeof py); printf("%.6f %d %.6f %.1f\n", total(), whole, first, now() - t0); for (int i = 0; i < n; i++) printf("%d %d\n", px[i], py[i]);
}

int main(int c, char **v) {
  FILE *f = fopen(v[1], "r"); int walls, bx1 = -100000, by1 = -100000, ok = fscanf(f, "%lf %d %d %d", &power, &files, &gap, &n); X0 = Y0 = 100000;
  for (int k = 0; k < files; k++) { for (int e = 0; e < 4; e++) ok += fscanf(f, "%d", &B[k][e]); if (B[k][0] < X0) X0 = B[k][0]; if (B[k][1] < Y0) Y0 = B[k][1]; if (B[k][2] > bx1) bx1 = B[k][2]; if (B[k][3] > by1) by1 = B[k][3]; }
  X0 -= EDGE; Y0 -= EDGE; W = bx1 + EDGE - X0; H = by1 + EDGE - Y0; occ = calloc(W * H, 1); ok += fscanf(f, "%d", &walls);
  while (walls--) { int bits, x, y, w, h; ok += fscanf(f, "%d %d %d %d %d", &bits, &x, &y, &w, &h); box(x, y, w, h, bits, 1); }
  int small = 1000, thin = 1000; for (int i = 0; i < n; i++) { Item *q = it + i; ok += fscanf(f, "%d %d %d %d %d", &q->w, &q->h, &q->tag, &q->files, &q->nl); q->l = calloc(q->nl + 1, sizeof(Line)); for (int k = 0; k < q->nl; k++) { Line *l = q->l + k; ok += fscanf(f, "%d %lf %lf %d %lf %lf", &l->n, &l->x, &l->y, &l->to, &l->u, &l->v); q->npair += l->to >= 0; }
    int m = (q->w < q->h ? q->w : q->h) + gap; if (m < small) small = m; if (q->w + 2 * q->tag < thin) thin = q->w + 2 * q->tag; }
  for (int i = 0; i < n; i++) { Item *q = it + i; int w = q->w + gap, h = q->h + gap;      /* the tiles that have to be looked at: no other box fits between them */
    for (int y = 0;; y += small) { if (y > h - 1) y = h - 1; for (int x = 0;; x += small) { if (x > w - 1) x = w - 1; q->p[q->np].off = y * W + x; q->p[q->np++].bits = q->files; if (x == w - 1) break; } if (y == h - 1) break; }
    w = q->w + 2 * q->tag; for (int y = 0; y < 2; y++) for (int x = 0;; x += thin) { if (x > w - 1) x = w - 1; q->p[q->np].off = y * W + x - q->tag; q->p[q->np++].bits = q->files << 2; if (x == w - 1) break; } }
  int have = 0; ok += fscanf(f, "%d", &have); if (have) for (int i = 0; i < n; i++) ok += fscanf(f, "%d %d", px + i, py + i); fclose(f);
  if (!strcmp(v[2], "cost")) printf("%.6f\n", total()); else { for (int i = 0; i < n; i++) if (it[i].npair < it[i].nl) spots(i, 40000); else spots(i, W * H), squares(i); search(strtoull(v[3], 0, 10), atoll(v[4]), atof(v[5]), atof(v[6]), have); }
  return 0;
}
'''


def text(g, power, at=None):
    """the problem as the C program reads it. Lines between two interiors are listed with both"""
    no = {q['name']: k for k, q in enumerate(g['items'])}; gap = g['gap']; lines = [[] for _ in no]
    for q in g['items']:
        for f, x, y, *to in q['lines']:
            if len(to) == 3: k = no[to[0]]; lines[no[q['name']]].append((x, y, k, *to[1:])); lines[k].append((*to[1:], no[q['name']], x, y))
            else: lines[no[q['name']]].append((x, y, -1, *to))
    lines = [[(l.count(q), *q) for q in dict.fromkeys(l)] for l in lines]      # the same line in both files counts twice
    walls = [(1 << f, x, y, w + gap, h + gap) for f, l in enumerate(g['walls']) for x, y, w, h in l] + [(4 << f, *q) for f, l in enumerate(g['names']) for q in l]
    out = [(power, len(g['files']), gap, len(no)), *g['bounds'], (len(walls),), *walls]
    for q, l in zip(g['items'], lines): out += [(*q['size'], q['label'], sum(1 << f for f in q['files']), len(l)), *l]
    return '\n'.join(' '.join(map(repr, q)) for q in [*out, (int(bool(at)),), *(at or [])]) + '\n'


def one_file(g, v):
    """the same problem for one file alone: what sharing the places costs"""
    items = [{**q, 'files': [0], 'lines': [[0, *l[1:]] for l in q['lines'] if l[0] == v]} for q in g['items'] if v in q['files']]
    return dict(files=[g['files'][v]], gap=g['gap'], bounds=[g['bounds'][v]], walls=[g['walls'][v]], names=[g['names'][v]], items=items)


WARM = (4, 16, 64)                                           # how much worse a step may be at first, for the seeds in turn, times what a tile more costs a line of 40
KEEP = 4                                                     # so many of the best go on into the next wave


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('problem'); a.add_argument('best'); a.add_argument('--seeds', type=int, default=16, help='searches in a wave'); a.add_argument('--first', type=int, default=1, help='the first seed')
    a.add_argument('--waves', type=int, default=4); a.add_argument('--rounds', type=int, default=2000, help='for each interior in a search'); a.add_argument('--jobs', type=int, default=8)
    a.add_argument('--limit', type=float, default=590, help='seconds for everything'); a.add_argument('--power', type=float, default=2, help='in halves'); a.add_argument('--work', help='folder for the compiled program, when the usual one for temporary files may not run programs')
    a.add_argument('--start', help='an earlier best.json to go on from'); a.add_argument('--alone', action='store_true', help='each file by itself: only to compare, interiors.py does not take it'); a = a.parse_args()
    t0 = time.time(); d = json.loads(Path(a.problem).read_text()); out = {}; old = json.loads(Path(a.start).read_text()) if a.start else {}
    if a.alone: d = {f'{gen} {f}': one_file(g, v) for gen, g in d.items() for v, f in enumerate(g['files'])}
    with tempfile.TemporaryDirectory(dir=a.work) as tmp, ThreadPoolExecutor(a.jobs) as pool:
        tmp = Path(tmp).resolve(); (tmp / 'solve.c').write_text(C); subprocess.run(['gcc', '-O3', '-ffp-contract=off', '-w', '-o', tmp / 'solve', tmp / 'solve.c', '-lm'], check=True)
        run = lambda *q: subprocess.run([tmp / 'solve', *map(str, q)], capture_output=True, text=True, check=True).stdout.splitlines()

        def cost(g, at): f = tmp / 'cost'; f.write_text(text(g, a.power, at)); return float(run(f, 'cost')[0])
        best = {k: [] for k in d}; whole = {k: True for k in d}
        for k, g in d.items():
            if k in old: at = [old[k]['places'][q['name']] for q in g['items']]; best[k] = [(cost(g, at), 0, at)]
        for wave in range(a.waves):
            jobs = []
            for k, g in d.items():
                froms = [None] if not best[k] else [q[2] for q in best[k][:KEEP]]
                for n, at in enumerate(froms): (tmp / f'{k} {wave} {n}').write_text(text(g, a.power, at))
                each = 1.5 * (a.limit - (time.time() - t0)) / (a.waves - wave) * a.jobs / (len(d) * a.seeds + a.jobs)
                for s in range(a.seeds): jobs.append((k, a.first + wave * a.seeds + s, pool.submit(run, tmp / f'{k} {wave} {s % len(froms)}', 'search', a.first + wave * a.seeds + s, a.rounds * len(g['items']), max(1, each), WARM[s // len(froms) % len(WARM)] * a.power * 40 ** (a.power - 1))))
            for k, s, r in jobs: head, *at = r.result(); c, done, *_ = head.split(); whole[k] &= done == '1'; best[k].append((float(c), s, [list(map(int, q.split())) for q in at]))
            for k in d:
                best[k] = [q for n, q in enumerate(sorted(best[k])) if all(q[2] != p[2] for p in sorted(best[k])[:n])]
                print(f'{time.time() - t0:4.0f} s, wave {wave + 1}, {k}: ' + ' '.join(f'{q[0]:.0f}' for q in best[k][:12]) + ('' if whole[k] else '  (cut short by the limit: another machine can get another result)'), flush=True)
        for k, g in d.items():
            c, s, at = best[k][0]; before = cost(g, [q['was'] for q in g['items']])
            out[k] = dict(cost=c, before=before, seed=s, whole=whole[k], power=a.power, places={q['name']: p for q, p in zip(g['items'], at)}); print(f'{k}: before {before:.1f}, now {c:.1f}, found by seed {s}')
    Path(a.best).write_text(json.dumps(out, ensure_ascii=False))


if __name__ == '__main__': sys.exit(main())
