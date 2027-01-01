/* shinxmap, 4 of 15: the tiles that move, as in the games: water, flowers, whirlpools and so on. What moves, and in which frame, is `an` in the map data (anim.py).
   A map that moves has chunks of its own, so the still ones, the PNG export and the smaller steps of the overworld know nothing of this. When a map moves is up to View.moving() below. */
'use strict';
const HZ = 4194304 / 70224, WATER = 3;                      // frames a second of a Game Boy; the palette whose color 0 changes on a Game Boy Color
/* frames since the view began (View.t0). held: the tests stop it at a frame of their choice; 0 is the still picture */
const beats = {held: null, at: (v, now) => beats.held !== null ? beats.held : Math.max(0, Math.floor((now - v.t0) * HZ / 1000 + 1e-6))};

/* The kinds of moving cells of a tileset: a cell is a tile, or 2 x 2 of them (size 2) for the step 1/16, where a pixel is that large.
   of: the kind of each cell of each block, -1 for one that stands still. list: per kind its pictures as color indexes, and which one shows in each frame of the first round and of every later one */
const kindMap = new WeakMap(), rectMap = new WeakMap(), round = (n, f) => f < n ? f : n + f % n;
function kindsOf(m, size) {
  const t = G.tilesets[m.t], an = G.an && G.an[parseInt(m.t)]; if (!an) return null;
  const cgb = GEN2 && scheme === 'gbc', key = size + (cgb ? 'c' : ''); let all = kindMap.get(t); if (!all) kindMap.set(t, all = {}); if (all[key]) return all[key];
  const {n} = an, blocks = bytes(t.b), gfx = bytes(t.g), pal = t.p ? bytes(t.p) : null, pics = bytes(an.g), per = 4 / size, moves = new Set(an.w.map(w => w[1])), turns = [0], states = [{c: 0}];
  for (let f = 1; f < 2 * n; f++) {
    const at = (f - 1) % n + 1, w = an.w.filter(q => q[0] === at), p = cgb && an.p && an.p.find(q => q[0] === at); if (!w.length && !p) continue;
    const s = {...states[states.length - 1]}; for (const [, id, a, b = a] of w) s[id] = cgb ? b : a; if (p) s.c = p[1]; turns.push(f); states.push(s);
  }
  const list = [], known = new Map(), of = new Int16Array(blocks.length / size / size).fill(-1);
  const make = ids => {
    const pictures = [], had = new Map(), at = new Uint8Array(2 * n), wide = 8 * size;
    states.forEach((s, i) => {
      const sig = ids.map(([id, p]) => `${s[id]},${p === WATER ? s.c : ''}`).join(); let k = had.get(sig);
      if (k === undefined) {
        const px = new Uint8Array(wide * wide);
        ids.forEach(([id, p], j) => { const [src, from] = id in s ? [pics, s[id] * 16] : [gfx, id * 16], hue = p << 2, c0 = p === WATER ? s.c : 0;
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = (src[from + y * 2 + 1] >> 7 - x & 1) << 1 | src[from + y * 2] >> 7 - x & 1; px[((j >> 1) * 8 + y) * wide + (j & 1) * 8 + x] = hue | (c || c0); } });
        k = pictures.findIndex(q => q.every((v, i) => v === px[i])); if (k < 0) k = pictures.push(px) - 1; had.set(sig, k);
      }
      at.fill(k, turns[i], turns[i + 1]);
    });
    return pictures.length > 1 ? list.push({pictures, at, max: per}) - 1 : -1;
  };
  for (let b = 0; b < blocks.length / 16; b++) {
    const from = b * per * per;
    for (let y = 0; y < per; y++) for (let x = 0; x < per; x++) {
      const ids = []; for (let j = 0; j < size * size; j++) { const i = b * 16 + (y * size + (j >> 1)) * 4 + x * size + (j & 1); ids.push([blocks[i], pal ? pal[i] : 0]); }
      if (!ids.some(([id, p]) => moves.has(id) || cgb && an.p && p === WATER)) continue;
      const k = ids.join('|'); if (!known.has(k)) known.set(k, make(ids)); of[from + y * per + x] = known.get(k);
    }
    const k = of[from]; if (k >= 0 && of.subarray(from, from + per * per).every(q => q === k)) list[k].max = 16 / size;      // open water: larger pieces at once
  }
  return all[key] = {n, size, list, of};
}
/* what motion() gives. squares: where the moving pieces are; turn(f): a number that goes up with every frame in which something on this map changes; next(f): how many frames until then */
const rhythm = (K, squares, turn) => { const {n} = K; return {K, squares, turn: f => turn[round(n, f)], next: f => { for (let d = 1; d <= n; d++) if (turn[round(n, f + d)] !== turn[round(n, f)]) return d; return Infinity; }}; };
/* where they are on a map: rectangles of one kind, [kind, x, y, w, h] in cells, by square of 512 map pixels */
function motion(m, level) {
  const K = kindsOf(m, level > 3 ? 2 : 1); if (!K) return null; let all = rectMap.get(m.blk); if (!all) rectMap.set(m.blk, all = new Map());      // by the blocks: the two games of a file share them
  if (all.has(K)) return all.get(K);
  const {size, n, of, list} = K, per = 4 / size, W = m.w * per, H = m.h * per, A = 16 / size, S = CHUNK / 8 / size, squares = new Map(), used = new Set(), free = new Int16Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) free[y * W + x] = of[m.blk[(y / per | 0) * m.w + (x / per | 0)] * per * per + y % per * per + x % per];
  for (let Y = 0; Y < H; Y += A) for (let X = 0; X < W; X += A) for (let y = Y; y < Math.min(H, Y + A); y++) for (let x = X; x < Math.min(W, X + A); x++) {
    const k = free[y * W + x]; if (k < 0) continue; const {max} = list[k], x1 = Math.min(W, X + A, x + max), y1 = Math.min(H, Y + A, y + max); let w = 1, h = 1;
    while (x + w < x1 && free[y * W + x + w] === k) w++;
    down: for (; y + h < y1; h++) for (let i = 0; i < w; i++) if (free[(y + h) * W + x + i] !== k) break down;
    for (let j = 0; j < h; j++) free.fill(-1, (y + j) * W + x, (y + j) * W + x + w);
    const at = (y / S | 0) * 1024 + (x / S | 0); if (!squares.has(at)) squares.set(at, []); squares.get(at).push([k, x, y, w, h]); used.add(k);
  }
  const turn = new Uint16Array(2 * n); for (let f = 1; f < 2 * n; f++) turn[f] = turn[f - 1] + ([...used].some(k => list[k].at[f] !== list[k].at[f - 1]) ? 1 : 0);
  const R = used.size ? rhythm(K, squares, turn) : null;
  all.set(K, R); return R;
}
/* every picture of every kind in the colors of this map, repeated over the largest piece there is, so that one copy fills it. Kept with the chunks */
const sheetKey = (m, K, level) => `sheet|${G.key}|${m.t}|${scheme}|${palKey(m)}|${K.size}|${level}`;
function tileSheet(m, K, level) {
  const key = sheetKey(m, K, level); let c = inStore(key); if (c) return c;
  const px = 8 * K.size >> level, wide = 512, at = [], ink = inks(palKey(m)), mask = ink.length - 1, f = 1 << level, half = f * f >> 1; let x = 0, y = 0, tall = 0;
  for (const q of K.list) { const s = q.max * px; at.push(q.pictures.map(() => { if (x + s > wide) { x = 0; y += tall; tall = 0; } const p = [x, y]; x += s; tall = Math.max(tall, s); return p; })); }
  const ctx = easel(wide, y + tall), img = ctx.createImageData(wide, y + tall), dst = new Uint32Array(img.data.buffer), side = 8 * K.size, one = new Uint32Array(px * px);
  K.list.forEach((q, k) => q.pictures.forEach((p, i) => {
    for (let v = 0; v < px; v++) for (let u = 0; u < px; u++) {
      let r = 0, g = 0, b = 0; for (let j = 0; j < f; j++) for (let l = 0; l < f; l++) { const h = ink[p[(v * f + j) * side + u * f + l] & mask]; r += h & 255; g += h >> 8 & 255; b += h >> 16 & 255; }
      one[v * px + u] = 0xff000000 | (b + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;      // rounded as in blockPixels()
    }
    const [X, Y] = at[k][i], s = q.max * px; for (let v = 0; v < s; v++) for (let u = 0, d = (Y + v) * wide + X; u < s; u++) dst[d + u] = one[v % px * px + u % px];
  }));
  ctx.putImageData(img, 0, 0); c = frozen(ctx.canvas); c.at = at; c.px = px; chunks.set(key, c); chunkPx += wide * c.height; return c;
}
/* calls put(sheet, sx, sy, w, h, x, y) for every piece of a chunk that is not the same in frame `to` as in frame `from`; x, y: its place on the chunk */
function changes(m, R, level, cx, cy, from, to, put) {
  if (R.turn(from) === R.turn(to)) return; const {K} = R, {n, list} = K, S = tileSheet(m, K, level), {px, at} = S, a = round(n, from), b = round(n, to);
  for (let j = cy << level; j < cy + 1 << level; j++) for (let i = cx << level; i < cx + 1 << level; i++) for (const [k, x, y, w, h] of R.squares.get(j * 1024 + i) || []) {
    const q = list[k].at; if (q[a] !== q[b]) { const [sx, sy] = at[k][q[b]]; put(S, sx, sy, w * px, h * px, x * px - cx * CHUNK, y * px - cy * CHUNK); }
  }
}
/* Firefox: the same straight onto the window, over the still piece q of View.ground(), from the picture of the sheet. Between two steps every edge is rounded as if it were one of a piece, so none leaves a gap */
function movesOn(ctx, q, f) {
  const {m, R, level, cx, cy, at: [x0, y0, x1, y1]} = q; if (R.turn(f) === R.turn(0)) return; const {n, list} = R.K, b = round(n, f), X = cx * CHUNK, Y = cy * CHUNK, {width: W, height: H} = ctx.canvas; let S = null;
  const kx = (x1 - x0) / Math.min(CHUNK, (m.pw >> level) - X), ky = (y1 - y0) / Math.min(CHUNK, (m.ph >> level) - Y);
  for (let j = cy << level; j < cy + 1 << level; j++) for (let i = cx << level; i < cx + 1 << level; i++) {
    const l = R.squares.get(j * 1024 + i); if (l) for (let t = 0; t < l.length; t++) {
      const r = l[t], k = r[0], a = list[k].at; if (a[0] === a[b]) continue; if (!S) S = tileSheet(m, R.K, level);
      const {px} = S, u = r[1] * px - X, v = r[2] * px - Y, w = r[3] * px, h = r[4] * px, l0 = x0 + Math.round(u * kx), t0 = y0 + Math.round(v * ky), l1 = x0 + Math.round((u + w) * kx), t1 = y0 + Math.round((v + h) * ky);
      if (l0 < W && t0 < H && l1 > 0 && t1 > 0) { const p = S.at[k][a[b]]; ctx.drawImage(S, p[0], p[1], w, h, l0, t0, l1 - l0, t1 - t0); }
    }
  }
}
/* the chunk of a moving map as it looks in frame f */
function movingChunk(m, R, level, cx, cy, f) {
  const c = chunk(m, level, cx, cy, true), was = c.f || 0; if (was === f) return c;
  const ctx = c.getContext('2d'); changes(m, R, level, cx, cy, was, f, (S, sx, sy, w, h, x, y) => ctx.drawImage(S, sx, sy, w, h, x, y, w, h)); c.f = f; return c;
}

/* what the first picture of a game takes longest with, made while the loading screen is up: the small canvases of the overworld for the scale it will have, and the lines between the interiors. region is what it will be for a moment */
const firstLevel = (W, H) => levelOf(region.w ? region.s * region.d : floorStep(Math.min(innerWidth / W, (innerHeight - barH()) / H) * density()));
function* firstWork(d) {
  if (d.between || !loader.on) return; const {inside} = opts, e = extentOf(d, inside), level = firstLevel(e.W, e.H); if (level > 2) for (const inn of inside ? [false, true] : [false]) yield () => { const {maps, X0, Y0, W, H} = region, was = {maps, X0, Y0, W, H, d: region.d}; try { Object.assign(region, e, {d: region.d || density()}); world(level, inn); } finally { Object.assign(region, was); } };
  if (inside && opts.lines) yield () => linesOf();
}
/* ---------- ahead of time: what a zoom, a drag or an open map would have to work out at first sight ----------
   The tiles of every tileset, unpacked, shrunk and in the colors of every map that uses them, and what moves where. Some of it while a game loads, the rest while nobody touches the page (main.js). d: the game, colors: the
   scheme on top, it need not be on screen yet. Yields [line, part] before each. No canvases: numbers in memory only, the same ones as without this, only sooner */
function* warming(d, colors) {
  const all = [], had = new Set(), once = (key, f) => { if (!had.has(key)) { had.add(key); all.push(f); } }, maps = [...d.list.filter(m => m.out), ...d.list.filter(m => !m.out && m.rx !== undefined)];
  /* what follows asks for the game and the colors on screen: they are put in place for one step only */
  const as = f => { const was = [G, scheme]; G = d; scheme = colors; try { return f(); } finally { [G, scheme] = was; } };
  for (const l of [4, 3, 2, 1]) {
    if (l === 2) for (const m of maps) once(m.t, () => !d.tilesets[m.t].px && [`Unpacking the tiles of ${m.n}`, () => tilePixels(d.tilesets[m.t])]);
    for (const m of maps) { const pal = as(() => palKey(m)); once(`${m.t}|${pal}|${l}`, () => { const t = d.tilesets[m.t]; return !t.lv[colors + pal + l] && [`${t.sh && t.sh[Math.min(l, 3)] ? 'Coloring' : 'Shrinking'} the tiles of ${m.n}, 1/${1 << l}`, () => blockPixels(m.t, pal, l)]; }); }
    if (l === 3) for (const f of firstWork(d)) all.push(() => loader.on && ['Drawing the overworld', f]);
  }
  if (!calm.matches) for (const m of maps) all.push(() => [`Looking for what moves on ${m.n}`, () => motion(m, 0)]);
  for (const m of d.list) once(m.t, () => !d.tilesets[m.t].px && [`Unpacking the tiles of ${m.n}`, () => tilePixels(d.tilesets[m.t])]);      // maps that are not on the overworld
  for (const [i, f] of all.entries()) { const q = f(); if (!q) continue; yield [q[0], i / all.length]; as(q[1]); }
}

/* ---------- View: one step of the moving tiles while nothing else is drawn ----------
   Only what changed is copied to the window, straight from the sheet. Where something lies over it (marks, labels, lines, names), that is painted again on a canvas
   aside, and those spots are copied from there: a clip on the window's own canvas lets lines bleed in WebKit. */
const FINE = 16;                                            // canvas pixels to a pixel of the mask that knows where something lies over the map
Object.assign(View.prototype, {
  /* does this view show moving tiles? On the overworld only at full size: below one canvas pixel per map pixel they stand still (delta), and from 0.7 down, on the way to the next step, the still picture takes over */
  moving() { return !calm.matches && beats.held !== 0 && (this.o.region ? opts.world && levelOf(this.s * this.d) === 0 : opts.details); },
  /* does time go on? Not on the overworld further out than 1:1 or behind an open map (delta), nor for what nobody can see */
  flows() { return this.o.region ? this.s * this.d >= 1 - 1e-6 && !cur : !!cur; },
  running() { return this.mv && this.flows() && beats.held === null && !document.hidden && !this.off && !(level === 3 && innerWidth <= 440 && !roomy.matches); },
  /* the maps in the window with something that moves: [map, its motion] */
  inSight(k, level) {
    const l = []; for (const m of this.maps) {
      const x = ((this.o.region ? m.rx : 0) - this.x) * this.s, y = ((this.o.region ? m.ry : 0) - this.y) * this.s; if (x > this.w || y > this.h || x + m.pw * this.s < 0 || y + m.ph * this.s < 0) continue;
      const R = motion(m, level); let any = false; if (!R) continue;
      this.eachChunk(m, k, level, (cx, cy) => { for (let j = cy << level; j < cy + 1 << level; j++) for (let i = cx << level; i < cx + 1 << level; i++) any = any || R.squares.has(j * 1024 + i); }); if (any) l.push([m, R]);
    }
    return l;
  },
  /* asks for the next step */
  beat() {
    const id = this.beatId = (this.beatId || 0) + 1; clearTimeout(this.wait); if (!this.running() || !this.on.length) return;
    const due = this.f + Math.min(...this.on.map(q => q[1].next(this.f))); if (due === Infinity) return;
    const go = now => { if (id !== this.beatId || !this.running()) return; if (beats.at(this, now) < due) return requestAnimationFrame(go); this.tick(now); if (id === this.beatId) this.beat(); };
    this.wait = setTimeout(() => requestAnimationFrame(go), Math.max(0, this.t0 + due * 1000 / HZ - performance.now() - 6));
  },
  tick(now) {
    if (this.q || !this.mv || !this.drawn) return;          // a whole frame is on its way and shows them. ICE: patch() copies many spots out of one canvas, in Firefox the dearest thing there is
    const k = this.s * this.d; if (this.pulse || !whole(k) || ICE) this.draw(now, true); else this.patch(beats.at(this, now), k);
  },
  patch(f, k) {
    const {ctx, c, d, x, y} = this, level = levelOf(k), z = Math.round(k * 2 ** level), wet = [], {width: W, height: H} = c, hot = this.hover || this.press; [this.x, this.y] = this.spot;
    if (!this.stamps && this.hold && this.hold.mv && this.tiling()) { const l = this.tilesIn(0, 0, 0, 0); if (!lacking(l)) this.stamps = l; }      // they have been made since the last whole frame
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    for (const [m, R] of this.on) this.eachChunk(m, k, level, (cx, cy, x0, y0) => changes(m, R, level, cx, cy, this.f, f, (S, sx, sy, w, h, X, Y) => {
      const l = [S, sx, sy, w, h, x0 + X * z, y0 + Y * z, w * z, h * z]; if (l[5] >= W || l[6] >= H || l[5] + l[7] <= 0 || l[6] + l[8] <= 0) return;
      ctx.drawImage(...l); const spots = this.covered(l[5], l[6], l[7], l[8], hot); if (spots.length) wet.push([l, spots]);
    }));
    this.f = f;
    if (wet.length) {
      let S = this.aside; if (!S) S = this.aside = document.createElement('canvas').getContext('2d', {alpha: false}); if (S.canvas.width !== W || S.canvas.height !== H) { S.canvas.width = W; S.canvas.height = H; }
      S.save(); S.setTransform(1, 0, 0, 1, 0, 0); S.imageSmoothingEnabled = false; let a = W, b = H, e = 0, g = 0;
      for (const [l, spots] of wet) { S.drawImage(...l); for (const [x, y, w, h] of spots) { a = Math.min(a, x); b = Math.min(b, y); e = Math.max(e, x + w); g = Math.max(g, y + h); } }
      S.beginPath(); S.rect(a, b, e - a, g - b); S.clip();      // one box around them all: a clip of hundreds of spots takes WebKit 0.1 s to paint through, and only the spots are copied
      this.over(S, hot); S.restore(); for (const [, spots] of wet) for (const [a, b, w, h] of spots) ctx.drawImage(S.canvas, a, b, w, h, a, b, w, h);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0); this.x = x; this.y = y;
  },
  /* all that lies over the ground, but for the ring and the glow, as draw() paints it. k: canvas pixels per CSS pixel; plain: without the finished tiles */
  over(ctx, hot, k = this.d, plain = false) {
    const v = Object.assign(Object.create(this), {glow: []}); [ctx.lineJoin, ctx.lineCap] = this.pen;
    if (this.stamps && !plain) for (const [i, j] of this.stamps) ctx.drawImage(this.tile(i, j), i * TILE - this.hold.X, j * TILE - this.hold.Y);
    ctx.setTransform(k, 0, 0, k, 0, 0); if ((!this.stamps || plain) && this.dressed()) v.things(ctx); if (hot) drawHot(v, ctx, hot); if (this.o.region) drawNames(v, ctx);
  },
  /* the spots inside this rectangle of the window that have something over them */
  covered(x, y, w, h, hot) {
    if (!this.dressed()) return [];
    let q = this.mask; const W = Math.ceil(this.c.width / FINE), H = Math.ceil(this.c.height / FINE);
    if (!q) {
      const e = this.small = this.small || document.createElement('canvas').getContext('2d', {willReadFrequently: true}); e.canvas.width = W; e.canvas.height = H; this.over(e, hot, this.d / FINE, true);
      const a = new Uint32Array(e.getImageData(0, 0, W, H).data.buffer); q = this.mask = new Uint8Array(W * H);
      for (let i = 0; i < a.length; i++) if (a[i]) { const X = i % W, Y = i / W | 0; for (let v = Math.max(0, Y - 1); v <= Math.min(H - 1, Y + 1); v++) q.fill(1, v * W + Math.max(0, X - 1), v * W + Math.min(W, X + 2)); }      // one more all round: a hair's breadth may leave no trace
    }
    const l = [], x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(this.c.width, x + w), y1 = Math.min(this.c.height, y + h); let last = [];
    for (let v = y0 / FINE | 0; v * FINE < y1; v++) {
      const top = Math.max(y0, v * FINE), bottom = Math.min(y1, (v + 1) * FINE), row = [];
      for (let u = x0 / FINE | 0; u * FINE < x1; u++) if (q[v * W + u]) { const a = Math.max(x0, u * FINE), b = Math.min(x1, (u + 1) * FINE), p = row[row.length - 1]; if (p && p[0] + p[2] === a) p[2] = b - p[0]; else row.push([a, top, b - a, bottom - top]); }
      last = row.map(r => { const up = last.find(p => p[0] === r[0] && p[2] === r[2]); if (up) { up[3] += r[3]; return up; } l.push(r); return r; });      // the same as in the row above: one taller piece
    }
    return l;
  },
});
