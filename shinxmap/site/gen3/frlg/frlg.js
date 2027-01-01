/* shinxmap, FireRed and LeafGreen: loaded after the shared scripts and before main.js, by this page only. So far tiles, moving ones included, exits, and the second state of a map.
   The shared scripts draw Game Boy tiles and count, tick and import. This file puts its own functions in the place of theirs, by name: a function that is renamed in ../../shared/ has to be renamed here (tests/gen3_pixels.js finds out).
   The page is written as a Gen 2 page (data-gen="2"): maps go by name (`c`), and towns are marked in the data. The data: frlg_build.py, notes/details.md.
   An exit marked `far` is a ferry, or a story that takes the player far away. */
(() => {
'use strict';
/* ---------- the data. One tile of the map (CELL) is one block of the ROM: 2 x 2 tiles of 8 x 8, twice, the upper layer over the lower ---------- */
for (const g of Object.keys(SAVES)) delete SAVES[g];
for (const [g, n] of [['firered', 'FireRed'], ['leafgreen', 'LeafGreen']]) { SAVES[g] = n; FILE[g] = 'frlg'; }      // the two games of this page, for main.js. Every map, block and exit is the same in both (pokefirered has nothing else under LEAFGREEN in data/maps but the prizes of Celadon City): one file, one set of map objects, one set of looks
const words = s => { const b = bytes(s), out = new Uint16Array(b.length >> 1); for (let i = 0; i < out.length; i++) out[i] = b[i * 2] | b[i * 2 + 1] << 8; return out; };
/* what else the shared scripts expect of a map. None of it is known yet */
const bare = () => ({tr: [], td: [], pm: [], sh: [], vi: [], hi: [], xt: [], xk: [], vk: [], hk: [], lk: [], ev: [], ob: [], sv: [], pr: [], pi: [], rp: [], mi: {}, cd: {}, e: {}});
warming = function* () {};                                  // its tiles are unpacked in another way
prepare = d => {
  d.list = Object.entries(d.maps).map(([id, m]) => Object.assign(m, bare(), {id: +id, blk: typeof m.b === 'number' ? d.maps[m.b].blk : words(m.b), b: null, pw: m.w * CELL, ph: m.h * CELL}));      // a number: the same room as that map
  for (const t of d.tilesets) {
    Object.assign(t, {g: bytes(t.g), m: words(t.m), p: words(t.p), l: bytes(t.l)}); const pics = t.ag && bytes(t.ag); let from = 0;
    t.an = (t.an || []).map(([tile, count, every, first, order]) => { const a = {tile, count, every, first, order, pics, from}; from += (Math.max(...order) + 1) * count * 32; return a; });
  }
  d.between = new Map();                                    // sprites: see below
  for (const [id, [x, y]] of [...Object.entries(d.inn), ...Object.entries(d.region)]) Object.assign(d.maps[id], {rx: x * CELL, ry: y * CELL, out: id in d.region});
  for (const m of d.list) {
    for (const k of m.m) k.from = m.id;
    if (m.alt) twoLooks(m);
    if (m.cut) {                                            // Saffron City: the overworld has room for a part of it only. The whole one lies behind it, so its exits are where they belong; a tap on the part opens the whole
      const [x, y, w, h] = m.cut; m.part = {...m, w, h, pw: w * CELL, ph: h * CELL, blk: Uint16Array.from({length: w * h}, (_, n) => m.blk[(y + n / w | 0) * m.w + x + n % w])}; m.rx -= x * CELL; m.ry -= y * CELL;
    }
  }
  d.size = d.size.map(n => n / 2); d.frames = d.frames.map(l => l.map(n => n * CELL));      // the shared scripts count the size in blocks of 32 pixels
  return d;
};
only = (d, game) => { setTimeout(warm, 1000); return {...d, game}; };
const onRegion = m => m.part || m; let shown = [];
Object.defineProperty(region, 'maps', {get: () => shown, set: l => { shown = l.map(onRegion); }});
region.away = (m, ...at) => View.prototype.away.call(region, m.cut ? {rx: m.rx - 3 * CELL, ry: m.ry - 3 * CELL, pw: m.pw + 6 * CELL, ph: m.ph + 6 * CELL} : m, ...at);      // three of its gates stand just outside the part

/* ---------- pixels ---------- */
/* a pair of tilesets: px: every block, each pixel 16 times its palette plus its color, 0 where both layers let the background through; ink: the canvas color of each of these; lv: the blocks shrunk by 2, 4, 8 and 16 */
const pairs = new Map(), PAIRS = 24, PRIMARY = 640, OWN = 7;      // PAIRS: so many are kept, half a megabyte each. The other two: so many tiles and blocks, and palettes, are the first set's, the rest the second's
const setsOf = m => m.t.map(i => G.tilesets[i]), entry = ([a, b], block, q) => block < PRIMARY ? a.m[block * 8 + q] : b.m[(block - PRIMARY) * 8 + q];      // q: 0-3 the lower layer, 4-7 the upper
/* one tile, e as a block names it, over what is in px at `at`, lines of `row`. now(tile): [bytes, from] where it shows another picture than its own */
function stamp([a, b], e, px, at, row, now) {
  const t = e & 1023, hue = e >> 12 << 4, fx = e & 1024 ? 7 : 0, fy = e & 2048 ? 7 : 0, [g, from] = now && now(t) || (t < PRIMARY ? [a.g, t * 32] : [b.g, (t - PRIMARY) * 32]); if (from + 32 > g.length) return;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const X = x ^ fx, c = g[from + (y ^ fy) * 4 + (X >> 1)] >> (X & 1) * 4 & 15; if (c) px[at + y * row + x] = hue | c; }
}
function pairOf(m) {
  const key = m.t.join(); let P = pairs.get(key); if (P) { pairs.delete(key); pairs.set(key, P); return P; }
  const [a, b] = m.t.map(i => G.tilesets[i]), n = PRIMARY + b.m.length / 8, px = new Uint8Array(n * 256), ink = new Uint32Array(256), up = v => v << 3 | v >> 2;
  for (let i = 0; i < 256; i++) { const [t, at] = i >> 4 < OWN ? [a, i] : [b, i - OWN * 16], c = t.p[at] || 0; ink[i] = 0xff000000 | up(c >> 10 & 31) << 16 | up(c >> 5 & 31) << 8 | up(c & 31); }
  for (let i = 0; i < n; i++) for (let q = 0; q < 8; q++) stamp([a, b], entry([a, b], i, q), px, i * 256 + (q >> 1 & 1) * 128 + (q & 1) * 8, 16);
  pairs.set(key, P = {n, px, ink, lv: []}); if (pairs.size > PAIRS) pairs.delete(pairs.keys().next().value); return P;
}
/* each pixel the average of those it stands for, rounded as in blockPixels() */
function shrunk(P, level) {
  if (P.lv[level]) return P.lv[level]; const {n, px, ink} = P, f = 1 << level, size = CELL >> level, half = f * f / 2, out = new Uint32Array(n * size * size);
  for (let b = 0, o = 0; b < n; b++) for (let y = 0; y < CELL; y += f) for (let x = 0; x < CELL; x += f) {
    let r = 0, g = 0, l = 0; for (let j = y; j < y + f; j++) for (let i = x; i < x + f; i++) { const c = ink[px[b * 256 + j * CELL + i]]; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255; }
    out[o++] = 0xff000000 | (l + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;
  }
  return P.lv[level] = out;
}
/* w x h blocks of a map from x0, y0 on, into dst: `from` is their first pixel, `row` the length of a line */
function put2(m, level, x0, y0, w, h, dst, from, row) {
  const P = pairOf(m), src = level ? shrunk(P, level) : P.px, ink = level ? null : P.ink, size = CELL >> level;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = (m.blk[(y0 + y) * m.w + x0 + x] & 1023) * size * size, d = from + (y * row + x) * size;      // the other bits: who can walk there
    for (let j = 0; j < size; j++, d += row) for (let i = 0; i < size; i++) dst[d + i] = ink ? ink[src[s++]] : src[s++];
  }
}
/* the same two as in view.js, with these blocks */
chunk = (m, level, cx, cy, own = false) => {
  const key = chunkKey(m, level, cx, cy, own) + (onRegion(m) === m && m.cut ? '|part' : ''); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const size = CELL >> level, per = CHUNK / size, x0 = cx * per, y0 = cy * per, w = Math.min(per, m.w - x0), h = Math.min(per, m.h - y0);
  c = document.createElement('canvas'); c.width = w * size; c.height = h * size; put2(m, level, x0, y0, w, h, sketch.px, 0, CHUNK);
  c.getContext('2d', {alpha: false}).putImageData(sketch.img, 0, 0, 0, 0, c.width, c.height); chunks.set(key, c); chunkPx += c.width * c.height; return c;
};
world = (level, inn) => {
  const key = worldKey(level, inn); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  c = document.createElement('canvas'); c.width = (inn ? region.W : G.size[0] * 32) >> level; c.height = (inn ? region.H : G.size[1] * 32) >> level;
  const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height), dst = new Uint32Array(img.data.buffer), x0 = inn ? region.X0 : 0, y0 = inn ? region.Y0 : 0;
  for (const m of region.maps.filter(m => inn !== m.out).sort((a, b) => a.t[0] - b.t[0] || a.t[1] - b.t[1])) put2(m, level, 0, 0, m.w, m.h, dst, (m.ry - y0 >> level) * c.width + (m.rx - x0 >> level), c.width);      // one pair of tilesets after the other
  ctx.putImageData(img, 0, 0); if (inn) drawEdges(ctx, region.maps, 1 / (1 << level), x0, y0, c.width, c.height, region.d);
  chunks.set(key, c); chunkPx += c.width * c.height; return c;
};

/* ---------- moving tiles ----------
   anim.js does the work: when a map moves, for how long, what a step paints. Here is only what it asks for: the kinds of moving pieces, where they are, and their pictures. Now and then the game copies the next picture over a
   few tiles (`an`), counting from the moment a map is loaded; before the first copy the tiles show their own, which is the still picture. A GBA has exactly the frame rate of a Game Boy (HZ).
   A piece is all of a block, half of it or one tile, both layers at once: what stands in front of the water is part of the water's picture. So nothing is drawn over it later that could flicker. */
const setOff = new Map(), dived = (a, b) => b ? dived(b, a % b) : a, REACH = 8;      // REACH: so many blocks at most are painted with one copy
const step = (a, f) => { const u = f - ((f - a.first) % a.every + a.every) % a.every; return u < 1 ? 0 : 1 + (u / a.every | 0) % a.order.length; };      // 0: not yet
const picture = (a, s, t) => [a.pics, a.from + (a.order[s - 1] * a.count + t - a.tile) * 32];
const mover = (sets, t) => { for (const {an} of sets) for (const a of an) if (t >= a.tile && t < a.tile + a.count) return a; return null; };
/* what moves on the maps with this pair of tilesets. size: tiles of 8 pixels in a cell, 2 for the step 1/16. n: frames of a round. list: the kinds, w x h cells each, with their pictures and which one shows in each frame of the first round and of every later one;
   reach: so many blocks are needed side by side; spot: the kinds of a block, by the tile where they begin; spots: spread(), by the blocks of a map, so a map with two looks has both */
kindsOf = (m, size) => {
  const id = m.t.join() + '|' + size; if (setOff.has(id)) return setOff.get(id); const sets = setsOf(m), an = sets.flatMap(t => t.an); if (!an.length) { setOff.set(id, null); return null; }
  const n = an.map(a => a.every * a.order.length).reduce((a, b) => a / dived(a, b) * b), per = 2 / size, list = [], known = new Map(), clocks = [], shows = new Map(), who = new Int8Array(1024).fill(-1); an.forEach((a, i) => who.fill(i, a.tile, a.tile + a.count));
  /* mine: a bit for each of `an`. states: every set of pictures these ever show at the same time; line: [frame, state] whenever it changes */
  const clock = mine => {
    if (clocks[mine]) return clocks[mine]; const l = an.filter((a, i) => mine >> i & 1), states = [], had = new Map(), line = [], turns = new Set([0]); let last = -1; for (const a of l) for (let f = a.first || a.every; f < 2 * n; f += a.every) turns.add(f);
    for (const f of [...turns].sort((a, b) => a - b)) { const s = l.map(a => step(a, f)), key = s.join(); let i = had.get(key); if (i === undefined) { had.set(key, i = states.length); states.push(t => { const j = l.indexOf(an[who[t]]); return j >= 0 && s[j] ? picture(l[j], s[j], t) : null; }); } if (i !== last) line.push([f, last = i]); }
    return clocks[mine] = {states, line};
  };
  /* tiles side by side, w in a row, each with its two entries -> their pictures, and which one shows when; null: nothing to see moves */
  const make = (w, l) => {
    const key = l.join('|'); if (known.has(key)) return known.get(key); let mine = 0, q = null; for (const t of l) for (const e of t) if (who[e & 1023] >= 0) mine |= 1 << who[e & 1023];
    if (mine) {
      const {states, line} = clock(mine), pictures = [], W = w * 8, which = states.map(now => { const px = new Uint8Array(l.length * 64); l.forEach((t, j) => { for (const e of t) stamp(sets, e, px, (j / w | 0) * 8 * W + j % w * 8, W, now); }); const i = pictures.findIndex(q => q.every((v, x) => v === px[x])); return i < 0 ? pictures.push(px) - 1 : i; });
      if (pictures.length > 1) { const key = mine + ':' + which; let at = shows.get(key); if (!at) { at = new Uint8Array(2 * n); line.forEach(([f, i], j) => at.fill(which[i], f, j + 1 < line.length ? line[j + 1][0] : 2 * n)); shows.set(key, at); } q = {pictures, at}; }      // most kinds share theirs
    }
    known.set(key, q); return q;
  };
  const kinds = new Map(), kind = (key, w, h, make) => { let k = kinds.get(key); if (k === undefined) kinds.set(key, k = list.push({w, h, reach: [1, 1], ...make()}) - 1); return k; };
  const K = {n, size, per, list, spot: new Int16Array(4096).fill(-1), spots: new Map()}, maps = G.list.flatMap(q => [...(q.looks || [q]), ...(q.part ? [q.part] : [])].filter(l => l.t[0] === m.t[0] && l.t[1] === m.t[1]).map(l => ({w: q.w, h: q.h, ...l}))), seen = new Uint8Array(1024); for (const q of maps) for (const v of q.blk) seen[v & 1023] = 1;
  for (let b = 0; b < 1024; b++) if (seen[b]) {
    const e = [0, 1, 2, 3].map(q => [entry(sets, b, q), entry(sets, b, q + 4)]); if (!e.some(q => who[q[0] & 1023] >= 0 || who[q[1] & 1023] >= 0)) continue;
    if (size === 2) { const q = make(2, e); if (q) K.spot[b * 4] = kind(e.join('|'), 1, 1, () => q); }
    else {                                                  // tiles that move together are one piece
      const t = e.map(q => make(1, [q])), left = new Set([0, 1, 2, 3].filter(q => t[q]));
      for (const q of [[0, 1, 2, 3], [0, 1], [2, 3], [0, 2], [1, 3], [0], [1], [2], [3]]) if (q.every(i => left.has(i) && t[i].at === t[q[0]].at)) {
        q.forEach(i => left.delete(i)); const w = q.length === 4 || q[1] === q[0] + 1 ? 2 : 1, W = w * 8;
        K.spot[b * 4 + q[0]] = kind(w + ':' + q.map(i => e[i]).join('|'), w, q.length / w, () => ({at: t[q[0]].at, pictures: t[q[0]].pictures.map((_, i) => { const px = new Uint8Array(q.length * 64); q.forEach((c, j) => { const from = t[c].pictures[i], to = (j / w | 0) * 8 * W + j % w * 8; for (let y = 0; y < 8; y++) px.set(from.subarray(y * 8, y * 8 + 8), to + y * W); }); return px; })}));
      }
    }
  }
  for (const q of maps) spread(q, K); setOff.set(id, K); return K;
};
/* where they are on a map: rectangles of one kind as anim.js wants them, [kind, x, y, w, h] in cells, by square of 512 map pixels */
function spread(m, K) {
  const {size, per, list, spot} = K, {blk, w: W} = m, squares = new Map(), used = new Set(), S = CHUNK / 8 / size, done = new Uint8Array(blk.length), all = blk.length;
  for (let i = 0; i < all; i++) for (let c = 0, b = (blk[i] & 1023) * 4; c < 4; c++) {      // in reading order: the first free one is always a corner
    const k = spot[b + c], bit = 1 << c; if (k < 0 || done[i] & bit) continue; const q = list[k], x = i % W, y = (i - x) / W, x1 = q.w === per ? Math.min(W, x - x % REACH + REACH) : x + 1, y1 = q.h === per ? Math.min(m.h, y - y % REACH + REACH) : y + 1, free = j => spot[(blk[j] & 1023) * 4 + c] === k && !(done[j] & bit); let w = 1, h = 1;
    while (x + w < x1 && free(i + w)) w++;
    down: for (; y + h < y1; h++) for (let j = 0; j < w; j++) if (!free(i + h * W + j)) break down;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) done[i + v * W + u] |= bit;
    const X = x * per + (c & 1), Y = y * per + (c >> 1), to = (Y / S | 0) * 1024 + (X / S | 0); let l = squares.get(to); if (!l) squares.set(to, l = []); used.add(k);
    l.push([k, X, Y, q.w * w, q.h * h]); if (w > q.reach[0]) q.reach[0] = w; if (h > q.reach[1]) q.reach[1] = h;
  }
  if (!used.size) return K.spots.set(blk, null); const {n} = K, lines = [...new Set([...used].map(k => list[k].at))], turn = new Uint16Array(2 * n); for (let f = 1; f < 2 * n; f++) turn[f] = turn[f - 1] + (lines.some(l => l[f] !== l[f - 1]) ? 1 : 0);
  K.spots.set(blk, {K, squares, turn: f => turn[round(n, f)], next: f => { for (let d = 1; d <= n; d++) if (turn[round(n, f + d)] !== turn[round(n, f)]) return d; return Infinity; }});
}
/* all pairs one by one while the overworld lies still: the first look at a new town takes some milliseconds, and a drag must not wait for them */
const warm = () => {
  if (!opts.world || calm.matches) return; const m = G.list.find(m => !setOff.has(m.t.join() + '|1')); if (!m) return;
  const busy = document.hidden || region.pts.size || region.anim || region.easing; if (!busy) kindsOf(m, 1); setTimeout(warm, busy ? 500 : 50);
};
motion = (m, level) => { const K = kindsOf(m, level > 3 ? 2 : 1); return K && K.spots.get(m.blk) || null; };
/* every picture of every kind, repeated over as much as one copy may have to fill, at this step. Kept with the chunks */
tileSheet = (m, K, level) => {
  const key = sheetKey(m, K, level); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const {ink} = pairOf(m), px = 8 * K.size >> level, wide = 512, f = 1 << level, half = f * f >> 1, at = []; let x = 0, y = 0, tall = 0;
  const box = K.list.map(q => [q.w * q.reach[0] * px, q.h * q.reach[1] * px]); for (const k of [...box.keys()].sort((a, b) => box[b][1] - box[a][1])) at[k] = K.list[k].pictures.map(() => { const [w, h] = box[k]; if (x + w > wide) { x = 0; y += tall; tall = 0; } const p = [x, y]; x += w; tall = Math.max(tall, h); return p; });
  c = document.createElement('canvas'); c.width = wide; c.height = y + tall; const ctx = c.getContext('2d', {alpha: false}), img = ctx.createImageData(wide, c.height), dst = new Uint32Array(img.data.buffer);
  K.list.forEach((q, k) => q.pictures.forEach((p, i) => {
    const w = q.w * px, h = q.h * px, row = w << level, one = new Uint32Array(w * h), [X, Y] = at[k][i], [W, H] = box[k];
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      let r = 0, g = 0, b = 0; for (let j = 0; j < f; j++) for (let l = 0; l < f; l++) { const s = ink[p[(v * f + j) * row + u * f + l]]; r += s & 255; g += s >> 8 & 255; b += s >> 16 & 255; }
      one[v * w + u] = 0xff000000 | (b + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;      // rounded as in shrunk()
    }
    for (let v = 0; v < H; v++) for (let u = 0, d = (Y + v) * wide + X; u < W; u++) dst[d + u] = one[v % h * w + u % w];
  }));
  ctx.putImageData(img, 0, 0); c.at = at; c.px = px; chunks.set(key, c); chunkPx += wide * c.height; return c;
};

/* ---------- a map with two looks: a door shut and open, a barrier, a current ----------
   `alt` in the data is the other look: the blocks that differ, and its tilesets if they are others. An exit with `on` is there in that look only, 0 or 1. looks[0] is the map as a new game has it; which one a map wears now is `look`,
   and its t, blk and m are that look's, so all the drawing code sees a map like any other. Nothing below knows FireRed.
   What was chosen with the button is kept, {name of the map: look}, and is what the overworld shows too */
const PICKS = 'shinxmap.v1.alt.frlg', picksNow = () => plainObj(parse(PICKS, q => q && typeof q === 'object'));
/* the look of a map nobody has used the button on. A new game: always the first. The import of a save decides here, by the flags of that save, and empties PICKS */
const firstLook = m => 0;
const lookOf = (m, l) => l[m.c] === 0 || l[m.c] === 1 ? l[m.c] : firstLook(m);
function wear(m, i) { m.look = i; Object.assign(m, m.looks[i]); m.doors = m.self = null; }      // doors, self: worked out from the exits by nav.js and draw.js
function twoLooks(m) {
  const blk = m.blk.slice(), d = words(m.alt.b); for (let i = 0; i < d.length; i += 2) blk[d[i]] = d[i + 1];
  m.looks = [m, {t: m.alt.t || m.t, blk}].map(({t, blk}, i) => ({t, blk, m: m.m.filter(k => (k.on ?? i) === i)})); wear(m, lookOf(m, atStart ??= picksNow()));
}
let atStart = null;                                            // while the data is read
/* the other look, on both canvases. Only what shows this map is made again: its own pieces when they are next drawn, its place on the small pictures of the whole overworld at once */
function changeLook(m, i) {
  const old = chunkKey(m, '', '', '').slice(0, -2); wear(m, i); for (const g of Object.values(games)) g.lines = g.near = null; for (const q of G.between.get(m.id) || []) cuts.delete(q);
  for (const [k, c] of chunks) {
    if (k.startsWith(old) || !region.inside && !m.out && k.startsWith('world|')) { chunkPx -= c.width * c.height; c.width = c.height = 0; chunks.delete(k); }
    else if (k.startsWith('world|') && m.rx !== undefined) {
      const q = k.split('|'), level = +q[5], inn = q[4] !== 'false', w = m.pw >> level, h = m.ph >> level; if (inn !== !m.out) continue;
      const ctx = c.getContext('2d'), img = ctx.createImageData(w, h); put2(m, level, 0, 0, m.w, m.h, new Uint32Array(img.data.buffer), 0, w); ctx.putImageData(img, m.rx - (inn ? region.X0 : 0) >> level, m.ry - (inn ? region.Y0 : 0) >> level);      // the outlines lie around it
    }
  }
  for (const v of [region, local]) v.hover = v.press = null; $('tip').hidden = true;
  if (cur === m) { local.marks = m.m.filter(k => k.c.length); altBtn(); local.dirty(); }
  if (covered()) region.stale = true; else region.dirty();  // behind an open map on a phone it is drawn when that closes
}
const altBtn = () => { labelBtns(); $('altBox').hidden = !cur.looks; $('altBtn').setAttribute('aria-pressed', cur.look === 1); };
$('altBtn').onclick = () => { const m = cur; if (!m || !m.looks) return; const i = 1 - m.look; put(PICKS, JSON.stringify({...picksNow(), [m.c]: i})); changeLook(m, i); };
addEventListener('storage', e => { if (!G || e.key !== null && e.key !== PICKS) return; const l = picksNow(); for (const m of G.list) if (m.looks && m.look !== lookOf(m, l)) changeLook(m, lookOf(m, l)); });      // another tab

/* ---------- between the layers: items and people ----------
   G.between: the id of a map -> its sprites, each drawn over the ones before it. {x, y: its upper left corner in pixels of the map, w, h, px: Uint32Array of canvas colors, 0 where one sees through; high: nothing covers it}.
   In the game a sprite stands behind the upper layer of a block, but for blocks of the type `covered` (1), whose two layers both lie under it. On ground of the heights 4, 6, 8, 10, 12, 13 and 14, a bridge for one, it stands in front of all: `high`.
   The map has both layers in one picture, so what covers a sprite is cut out of the sprite. That costs one copy per sprite in the window, and moving tiles under it or in front of it cost what they cost without it.
   After a change: region.dirty(), local.dirty() */
const cuts = new WeakMap();
function cutOf(m, q, level, f) {
  const sets = setsOf(m), x0 = q.x >> 4, y0 = q.y >> 4, x1 = q.x + q.w - 1 >> 4, y1 = q.y + q.h - 1 >> 4, top = [], moves = new Set();
  if (!q.high) for (let y = Math.max(0, y0); y <= Math.min(m.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(m.w - 1, x1); x++) {
    const b = m.blk[y * m.w + x] & 1023, [l, i] = b < PRIMARY ? [sets[0].l, b] : [sets[1].l, b - PRIMARY]; if ((l[i >> 2] >> 2 * (i & 3) & 3) === 1) continue;
    for (let i = 4; i < 8; i++) { const e = entry(sets, b, i), a = mover(sets, e & 1023); if (a) moves.add(a); top.push([e, x * 16 + (i & 1) * 8 - q.x, y * 16 + (i >> 1 & 1) * 8 - q.y]); }
  }
  let mine = cuts.get(q); if (!mine) cuts.set(q, mine = new Map()); const key = level + '|' + [...moves].map(a => step(a, f)); let c = mine.get(key); if (c) return c;
  const px = q.px.slice(), one = new Uint8Array(64), now = t => { const a = mover(sets, t), s = a && step(a, f); return s ? picture(a, s, t) : null; };
  for (const [e, X, Y] of top) { one.fill(0); stamp(sets, e, one, 0, 8, now); for (let j = 0; j < 64; j++) { const x = X + (j & 7), y = Y + (j >> 3); if (one[j] && x >= 0 && y >= 0 && x < q.w && y < q.h) px[y * q.w + x] = 0; } }
  const n = 1 << level, W = Math.max(1, q.w >> level), H = Math.max(1, q.h >> level); c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), dst = new Uint32Array(img.data.buffer);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0, k = 0; for (let j = y * n; j < y * n + n; j++) for (let i = x * n; i < x * n + n; i++) { const v = px[j * q.w + i]; if (v) { k++; r += v & 255; g += v >> 8 & 255; b += v >> 16 & 255; } } if (k) dst[y * W + x] = (Math.round(255 * k / n / n) << 24 | Math.round(b / k) << 16 | Math.round(g / k) << 8 | Math.round(r / k)) >>> 0; }
  ctx.putImageData(img, 0, 0); mine.set(key, c); return c;
}
function drawBetween(v, ctx) {
  const k = v.s * v.d, level = levelOf(k), smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = !whole(k);
  for (const shown of v.maps) {
    const l = G.between.get(shown.id); if (!l) continue; const m = G.maps[shown.id], [X, Y] = v.o.region ? [m.rx, m.ry] : [0, 0], [a, b, w, h] = shown === m ? [0, 0, m.pw, m.ph] : [m.cut[0] * CELL, m.cut[1] * CELL, shown.pw, shown.ph];
    for (const q of l) {
      if (q.x < a || q.y < b - q.h || q.x + q.w > a + w || q.y + q.h > b + h) continue;      // Saffron City: outside the part of it. Someone's head may reach over the upper edge
      const x0 = Math.round((X + q.x - v.x) * k), y0 = Math.round((Y + q.y - v.y) * k), x1 = Math.round((X + q.x + q.w - v.x) * k), y1 = Math.round((Y + q.y + q.h - v.y) * k);      // the same canvas pixels as the map under it
      if (x1 <= 0 || y1 <= 0 || x0 >= v.w * v.d || y0 >= v.h * v.d) continue;
      if (v.small && ctx === v.small) ctx.fillRect(x0 / v.d, y0 / v.d, (x1 - x0) / v.d, (y1 - y0) / v.d);      // covered() in anim.js only asks where something may lie, whatever passes in front of it now
      else ctx.drawImage(cutOf(m, q, level, v.mv ? v.f : 0), x0 / v.d, y0 / v.d, (x1 - x0) / v.d, (y1 - y0) / v.d);
    }
  }
  ctx.imageSmoothingEnabled = smooth;
}
const {things} = View.prototype; View.prototype.things = function (ctx) { if (G.between.size && (!this.o.region || layered())) drawBetween(this, ctx); things.call(this, ctx); };      // under exits, lines and names. patch() in anim.js calls this too

/* ---------- exits ---------- */
/* the lines that are always there leave out the far ways, except the ferry from Vermilion City: 21 ferries between the islands lie across everything. Under the mouse they are shown */
const pairsOf = linesOf; linesOf = () => { if (!G.lines) G.lines = pairsOf().filter(([, , , , k, back]) => back || !k.d.some(([id, x, y]) => { const {looks, look} = G.maps[id]; return looks && looks[1 - look].m.some(q => q.on !== undefined && q.c.some(c => c[0] === x && c[1] === y)); })); return G.lines; };      // no line to a door that is not there now
const inside = drawInside; drawInside = (v, ctx) => {
  const all = linesOf(), port = G.port ??= G.list.find(m => m.c === 'VERMILION_CITY').id;
  G.lines = G.near ??= all.filter(([, , , , k, back]) => !k.far || k.from === port || !!back && back.from === port); try { inside(v, ctx); } finally { G.lines = all; }
};
/* the rooms of the Cable Club belong to every Pokemon Center: no place on the overworld, and no door of their own */
const club = m => !m.out && !m.up, every = 'In every Pok\u00e9mon Center', rows = menuRows, open = show;
menuRows = () => { if (!G.rows) for (const r of rows()) if (club(r.m)) { r.el.querySelector('span').textContent = every; r.text = fold(r.m.n + ' ' + every); } return G.rows; };
show = (id, ...a) => { open(id, ...a); altBtn(); if (club(cur)) $('where').textContent = every; };

/* ---------- an open map is only its picture with its exits: no text beside or below it, so it has the whole window ---------- */
renderInfo = m => { if (m.out) $('find').hidden = false; };      // the whole Saffron City is not what stands on the overworld
layoutPane = () => { if (!cur) return; strip = stripNow(); const h = $('body').clientHeight; $('mapCanvas').style.height = h + 'px'; local.resize($('pane').clientWidth, h); };
Object.assign(local.o, {pageWheel: null, moved: v => { v.c.style.touchAction = 'none'; $('mapZoom').hidden = v.locked(); }});      // nothing to scroll past
const find = findOnRegion; findOnRegion = () => {
  if (!cur || !cur.part) return find(); const o = cur.part; closeSheet();
  region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2)); region.pulse = {x: o.rx + o.pw / 2, y: o.ry + o.ph / 2, t: performance.now(), m: o}; region.dirty();
};

/* ---------- options are shared with the other pages. Here all that has no data is off, whatever it is there, and only what this page shows is ever written ---------- */
const OFF = {on: false, hide: false, hb: false, roam: false, spot: false, all: false}, MINE = ['layers', 'lines', 'labels', 'names', 'rooms', 'vig', 'world', 'details', 'loop', 'hd', 'small'], read = readOpts, write = put, json = readJson;
readOpts = () => ({...read(), ...OFF}); opts = readOpts(); layersTo = on => ({layers: on});      // `all` would ask for finished tiles, which know no GBA blocks
put = (k, v) => { if (k === OPTS) { const now = JSON.parse(v); v = JSON.stringify({...plainObj(parse(OPTS, q => q && typeof q === 'object')), ...Object.fromEntries(MINE.map(q => [q, now[q]]))}); } return write(k, v); };
const VER = 'shinxmap.v1.ver.frlg'; store.get = k => k === 'ver' ? parse(VER, q => q in SAVES) : null; store.set = (k, v) => { if (k === 'ver') put(VER, JSON.stringify(v)); };      // one set of colors: only which game it was
renderOpts = () => { $('optBody').innerHTML = [sw('oVig', opts.vig, 'Selection vignette'), dense() && sw('oHd', opts.hd, 'Use retina resolution'), !mouse.matches && sw('oSmall', opts.small, 'Small buttons'), animOpts()].filter(Boolean).join(''); };
readJson = (path, ...a) => path === 'data/tips.json' ? Promise.resolve({}) : path !== 'data/names-frlg.json' ? json(path, ...a) : json(path, ...a).then(q => (q.games.leafgreen ||= q.games.firered, q));      // no items, no lines about them. The names stand in the same places in both games
takeFiles = () => {}; shinxPass.waiting = () => false;      // no saves
})();
