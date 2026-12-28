/* shinxmap, FireRed and LeafGreen: loaded after the shared scripts and before main.js, by this page only. So far tiles and nothing else.
   The shared scripts draw Game Boy tiles and count, tick and import. This file puts its own functions in the place of theirs, by name: a function that is renamed in ../../shared/ has to be renamed here (tests/gen3_pixels.js finds out).
   The page is written as a Gen 2 page (data-gen="2"): maps go by name (`c`), and towns are marked in the data. The data: frlg_build.py, notes/details.md. */
(() => {
'use strict';
/* ---------- the data. One tile of the map (CELL) is one block of the ROM: 2 x 2 tiles of 8 x 8, twice, the upper layer over the lower ---------- */
for (const g of Object.keys(SAVES)) delete SAVES[g];
SAVES.firered = 'FireRed'; FILE.firered = 'frlg';           // the one game of this page, for main.js
const words = s => { const b = bytes(s), out = new Uint16Array(b.length >> 1); for (let i = 0; i < out.length; i++) out[i] = b[i * 2] | b[i * 2 + 1] << 8; return out; };
/* what the shared scripts expect of a map. None of it is known yet */
const bare = () => ({m: [], tr: [], td: [], pm: [], sh: [], vi: [], hi: [], xt: [], xk: [], vk: [], hk: [], lk: [], ev: [], ob: [], sv: [], pr: [], pi: [], rp: [], mi: {}, cd: {}, e: {}});
prepare = d => {
  d.list = Object.entries(d.maps).map(([id, m]) => Object.assign(m, bare(), {id: +id, out: true, blk: words(m.b), b: null, pw: m.w * CELL, ph: m.h * CELL}));
  for (const t of d.tilesets) Object.assign(t, {g: bytes(t.g), m: words(t.m), p: words(t.p)});
  for (const [i, m] of d.list.entries()) {
    let o = m; if (m.cut) {                                 // Saffron City: the overworld has room for a part of it only. That part is a map with a number of its own, which leads to the whole one
      const [x, y, w, h] = m.cut, id = d.list.length + i; o = m.part = {...m, ...bare(), id, w, h, pw: w * CELL, ph: h * CELL, blk: Uint16Array.from({length: w * h}, (_, n) => m.blk[(y + n / w | 0) * m.w + x + n % w])}; d.maps[id] = m;
    }
    const [x, y] = d.region[m.id]; Object.assign(o, {rx: x * CELL, ry: y * CELL});
  }
  d.size = d.size.map(n => n / 2); d.frames = [];           // the shared scripts count in blocks of 32 pixels
  return d;
};
only = (d, game) => ({...d, game});
const onRegion = m => m.part || m; let shown = [];
Object.defineProperty(region, 'maps', {get: () => shown, set: l => { shown = l.map(onRegion); }});

/* ---------- pixels ---------- */
/* a pair of tilesets: px: every block, each pixel 16 times its palette plus its color, 0 where both layers let the background through; ink: the canvas color of each of these; lv: the blocks shrunk by 2, 4, 8 and 16 */
const pairs = new Map(), PRIMARY = 640, OWN = 7;            // so many tiles, blocks and palettes are the first set's, the rest the second's
function pairOf(m) {
  const key = m.t.join(); let P = pairs.get(key); if (P) return P;
  const [a, b] = m.t.map(i => G.tilesets[i]), n = PRIMARY + b.m.length / 8, px = new Uint8Array(n * 256), ink = new Uint32Array(256), up = v => v << 3 | v >> 2;
  for (let i = 0; i < 256; i++) { const [t, at] = i >> 4 < OWN ? [a, i] : [b, i - OWN * 16], c = t.p[at] || 0; ink[i] = 0xff000000 | up(c >> 10 & 31) << 16 | up(c >> 5 & 31) << 8 | up(c & 31); }
  for (let i = 0; i < n; i++) for (let q = 0; q < 8; q++) {
    const e = i < PRIMARY ? a.m[i * 8 + q] : b.m[(i - PRIMARY) * 8 + q], t = e & 1023, hue = e >> 12 << 4, g = t < PRIMARY ? a.g : b.g, from = (t < PRIMARY ? t : t - PRIMARY) * 32, fx = e & 1024 ? 7 : 0, fy = e & 2048 ? 7 : 0, at = i * 256 + (q >> 1 & 1) * 128 + (q & 1) * 8;
    if (from + 32 > g.length) continue;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const X = x ^ fx, c = g[from + (y ^ fy) * 4 + (X >> 1)] >> (X & 1) * 4 & 15; if (c) px[at + y * 16 + x] = hue | c; }
  }
  pairs.set(key, P = {n, px, ink, lv: []}); return P;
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
chunk = (m, level, cx, cy) => {
  const key = chunkKey(m, level, cx, cy); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const size = CELL >> level, per = CHUNK / size, x0 = cx * per, y0 = cy * per, w = Math.min(per, m.w - x0), h = Math.min(per, m.h - y0);
  c = document.createElement('canvas'); c.width = w * size; c.height = h * size; put2(m, level, x0, y0, w, h, sketch.px, 0, CHUNK);
  c.getContext('2d', {alpha: false}).putImageData(sketch.img, 0, 0, 0, 0, c.width, c.height); chunks.set(key, c); chunkPx += c.width * c.height; return c;
};
world = level => {
  const key = worldKey(level, false); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  c = document.createElement('canvas'); c.width = G.size[0] * 32 >> level; c.height = G.size[1] * 32 >> level;
  const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height), dst = new Uint32Array(img.data.buffer);
  for (const m of region.maps) put2(m, level, 0, 0, m.w, m.h, dst, (m.ry >> level) * c.width + (m.rx >> level), c.width);
  ctx.putImageData(img, 0, 0); chunks.set(key, c); chunkPx += c.width * c.height; return c;
};

/* ---------- an open map is only its picture: no text beside or below it, so it has the whole window ---------- */
renderInfo = () => { $('find').hidden = false; };           // each of them is on the overworld
layoutPane = () => { if (!cur) return; const h = $('body').clientHeight; $('mapCanvas').style.height = h + 'px'; local.resize($('pane').clientWidth, h); };
Object.assign(local.o, {pageWheel: null, moved: v => { v.c.style.touchAction = 'none'; $('mapZoom').hidden = v.locked(); }});      // nothing to scroll past
findOnRegion = () => {
  if (!cur) return; const o = onRegion(cur); closeSheet();
  region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2)); region.pulse = {x: o.rx + o.pw / 2, y: o.ry + o.ph / 2, t: performance.now(), m: o}; region.dirty();
};

/* ---------- options are shared with the other pages. Here all that has no data is off, whatever it is there, and only what this page shows is ever written ---------- */
const OFF = {on: false, hide: false, hb: false, roam: false, spot: false, all: false, inside: false, lines: false, world: false, details: false}, MINE = ['vig', 'hd', 'small'], read = readOpts, write = put, json = readJson;
readOpts = () => ({...read(), ...OFF}); opts = readOpts();
put = (k, v) => { if (k === OPTS) { const now = JSON.parse(v); v = JSON.stringify({...plainObj(parse(OPTS, q => q && typeof q === 'object')), ...Object.fromEntries(MINE.map(q => [q, now[q]]))}); } return write(k, v); };
store.get = () => null; store.set = () => {};               // one game, one set of colors: nothing to remember
renderOpts = () => { $('optBody').innerHTML = [sw('oVig', opts.vig, 'Selection vignette'), dense() && sw('oHd', opts.hd, 'Use retina resolution'), !mouse.matches && sw('oSmall', opts.small, 'Small buttons')].filter(Boolean).join(''); };
readJson = (path, ...a) => path === 'data/tips.json' ? Promise.resolve({}) : json(path, ...a);      // no items, no lines about them
takeFiles = () => {}; shinxPass.waiting = () => false;      // no saves
})();
