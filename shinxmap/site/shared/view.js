/* shinxmap, 3 of 15: map pixels, zoom steps and the View class, one pannable canvas. There are two: the region and the open map. */
'use strict';
/* ---------- pixels: blocks -> chunks, at full size and shrunk by 2, 4, 8 and 16 ---------- */
/* a Game Boy Color gives Red and Blue one palette each, picked by its boot ROM */
/* Red and Japanese Green share their data file with another game and have palettes of their own: here, in chunkKey() and in worldKey() */
const isRed = () => G.game === 'red' || G.game === 'red-jp', palKey = m => scheme === 'sgb' ? G.game === 'green' && G.palettes.sgb[m.sgb + '@green'] ? m.sgb + '@green' : m.sgb : scheme === 'gbc' ? isRed() ? 'RED' : m.gbc : m.nite ? 'NITE' : 'ALL';

/* a palette as canvas pixels: one number per color index */
const inks = pal => Uint32Array.from(G.palettes[scheme][pal], h => 0xff000000 | parseInt(h.substr(4, 2), 16) << 16 | parseInt(h.substr(2, 2), 16) << 8 | parseInt(h.substr(0, 2), 16));
/* every block of a tileset shrunk by 2 to the power of level, each pixel the average of those it stands for */
function blockPixels(ts, pal, level) {
  const t = G.tilesets[ts], key = scheme + pal + level;
  if (t.lv[key]) return t.lv[key];
  const [n, hue] = shades(t, Math.min(level, 3)), ink = inks(pal), mask = ink.length - 1, size = 32 >> level, half = 1 << 2 * level - 1, out = new Uint32Array(t.n * size * size);
  const four = level > 3 ? [0, 1, size * 2, size * 2 + 1] : [0], wide = size * four.length ** .5;      // at 1/16 a pixel stands for four tiles
  for (let b = 0, o = 0; b < t.n; b++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, l = 0; const at = level > 3 ? b * wide * wide + y * 2 * wide + x * 2 : o;
    for (const q of four) { const i = at + q, h = hue[i]; for (let c = 0; c < 4; c++) { const m = n[i * 4 + c], p = ink[(h | c) & mask]; r += m * (p & 255); g += m * (p >> 8 & 255); l += m * (p >> 16 & 255); } }
    out[o++] = 0xff000000 | (l + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;
  }
  return t.lv[key] = out;
}
/* how often each of the four shades comes in the pixels that shrink to one, and their palette: the same for all colors, so it is counted once per tileset */
function shades(t, level) {
  t.sh = t.sh || []; if (t.sh[level]) return t.sh[level];
  if (level === 3) {                                        // a whole tile to a pixel: from the bits of the tiles, without unpacking them first
    const blocks = bytes(t.b), gfx = bytes(t.g), pal = t.p ? bytes(t.p) : null, of = new Uint8Array(gfx.length >> 2), n = new Uint8Array(blocks.length * 4), hue = new Uint8Array(blocks.length); t.n = blocks.length / 16;
    const ones = q => { q -= q >> 1 & 0x55; q = (q & 0x33) + (q >> 2 & 0x33); return q + (q >> 4) & 15; };
    for (let i = 0; i < gfx.length; i += 2) { const lo = gfx[i], hi = gfx[i + 1], both = ones(lo & hi), a = ones(lo), b = ones(hi), at = (i >> 4) * 4; of[at] += 8 - a - b + both; of[at + 1] += a - both; of[at + 2] += b - both; of[at + 3] += both; }
    for (let i = 0; i < blocks.length; i++) { for (let c = 0; c < 4; c++) n[i * 4 + c] = of[blocks[i] * 4 + c]; if (pal) hue[i] = pal[i] << 2; }
    return t.sh[level] = [n, hue];
  }
  const px = tilePixels(t), size = 32 >> level, n = new Uint8Array(t.n * size * size * 4), hue = new Uint8Array(t.n * size * size);
  for (let i = 0; i < px.length; i++) { const at = ((i >> 10) * size + ((i >> 5 & 31) >> level)) * size + ((i & 31) >> level); n[at * 4 + (px[i] & 3)]++; hue[at] = px[i] & 252; }
  return t.sh[level] = [n, hue];
}

/* Berry and Apricorn trees (gen 2) are sprites in the game, all with this one picture: gfx/sprites/fruit_tree, 4 pixels to a byte, index 0 lets the ground through.
   Colors: PAL_OW_TREE by day, where all of them stand; without color the game shows the indexes 1, 2, 3 as the shades 0, 1, 3 (OBP0) */
const FRUIT = GEN2 ? bytes('wN/3A/BxHA8cv/40bMfHOXCWlg1sRVU5m1Wl4VtBpuVrQVXprFaVOvCqqg8Avr8AAOAPAEDlXwFQvX8FQOVbAQ==') : null, FRUIT_GBC = [0, 0xff08ce63, 0xff007329, 0xff393939];
function plant(m, level, x0, y0, w, h, dst = sketch.px, row = CHUNK, from = 0, on = null) {      // x0, y0, w, h: the part of the map in this chunk, in map pixels; from: its first pixel in dst; on: [x, y] of the map on a tile instead
  if (!m.xt.some(q => q[0] === 'tree')) return;
  const t = G.tilesets[m.t], px = tilePixels(t), ink = inks(palKey(m)), mask = ink.length - 1, leaf = scheme === 'gbc' ? FRUIT_GBC : [0, ink[0], ink[1], ink[3]], f = 1 << level, half = f * f / 2;
  for (const [k, tx, ty] of m.xt) {
    const X = tx * CELL, Y = ty * CELL; if (k !== 'tree' || X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue;
    if (on && (on[0] + (X + CELL >> level) <= 0 || on[1] + (Y + CELL >> level) <= 0 || on[0] + (X >> level) >= TILE || on[1] + (Y >> level) >= TILE)) continue;
    const under = m.blk[(Y >> 5) * m.w + (X >> 5)] * 1024 + (Y & 31) * 32 + (X & 31);
    for (let y = 0; y < CELL; y += f) for (let x = 0; x < CELL; x += f) {
      const u = on && on[0] + (X + x >> level), v = on && on[1] + (Y + y >> level); if (on && (u < 0 || v < 0 || u >= TILE || v >= TILE)) continue;
      let r = 0, g = 0, l = 0;
      for (let j = y; j < y + f; j++) for (let i = x; i < x + f; i++) {
        const q = j * CELL + i, s = FRUIT[q >> 2] >> 2 * (q & 3) & 3, c = s ? leaf[s] : ink[px[under + j * 32 + i] & mask]; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255;
      }
      dst[on ? v * TILE + u : from + ((Y - y0 + y) >> level) * row + ((X - x0 + x) >> level)] = 0xff000000 | (l + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;
    }
  }
}

/* where a picture that stays is made: a canvas of its own, which is then the picture. On Firefox (ICE) one that is used for all of them, in main memory, as they are mostly written pixel by pixel; frozen() takes the picture out of it. clear: with transparency */
const easels = [null, null];
function easel(w, h, clear = false) {
  const on = clear ? 1 : 0; let x = ICE && easels[on]; if (!ICE) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', clear ? undefined : {alpha: false}); }
  if (!x) x = easels[on] = new OffscreenCanvas(w, h).getContext('2d', {alpha: clear, willReadFrequently: true}); x.canvas.width = w; x.canvas.height = h; return x;
}
function frozen(c) { if (!ICE) return c; const p = c.transferToImageBitmap(); c.width = c.height = 1; return p; }
/* gives the memory back at once: waiting for the collector would let it pile up */
function giveBack(c) { if (c.close) c.close(); else c.width = c.height = 0; }
const chunks = new Map();
let chunkPx = 0;
const sketch = {img: new ImageData(CHUNK, CHUNK)}; sketch.px = new Uint32Array(sketch.img.data.buffer);      // every chunk is put together here
/* canvas pixels of a finished tile. 48 CSS pixels more all round are painted with each and thrown away: on a large canvas of a dense screen that was two thirds of the work, so it gets tiles of four times the size (tilesFor()) */
let TILE = 256; const tileKey = (i, j) => `tile|${i}|${j}`, lacking = l => { let n = 0; for (const q of l) if (!chunks.has(q[2])) n++; return n; };                  // see View.tile()
const levelOf = k => clamp(Math.round(-Math.log2(k)), 0, 4);
const chunkKey = (m, level, cx, cy, own) => `${G.key}|${scheme}|${palKey(m)}|${m.id}|${level}|${cx}|${cy}${own ? '|moving' : ''}`;
function chunk(m, level, cx, cy, own = false) {              // own: the one movingChunk() in anim.js goes on painting on. It starts out as the still one
  const key = chunkKey(m, level, cx, cy, own);
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const size = 32 >> level, per = CHUNK / size, x0 = cx * per, y0 = cy * per;
  const w = Math.min(per, m.w - x0), h = Math.min(per, m.h - y0), W = w * size;
  const ctx = easel(W, h * size), dst = sketch.px, at = (bx, by) => m.blk[(y0 + by) * m.w + x0 + bx] * size * size;
  if (level) {
    const src = blockPixels(m.t, palKey(m), level);
    for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++)
      for (let y = 0, s = at(bx, by), d = by * size * CHUNK + bx * size; y < size; y++, d += CHUNK) for (let x = 0; x < size; x++) dst[d + x] = src[s++];
  } else {                                                  // full size: straight from the tiles, a table of finished blocks would only take memory
    const px = tilePixels(G.tilesets[m.t]), ink = inks(palKey(m)), mask = ink.length - 1;
    for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++)
      for (let y = 0, s = at(bx, by), d = by * size * CHUNK + bx * size; y < size; y++, d += CHUNK) for (let x = 0; x < size; x++) dst[d + x] = ink[px[s++] & mask];
  }
  if (GEN2) plant(m, level, x0 * 32, y0 * 32, w * 32, h * 32);
  ctx.putImageData(sketch.img, 0, 0, 0, 0, W, h * size); c = frozen(ctx.canvas);
  chunks.set(key, c); chunkPx += W * h * size;
  return c;
}
/* the two smallest steps of the overworld: all outdoor maps on one canvas and all interiors on another, hundreds of small ones would each need their own.
   Every map stands on a multiple of 16 map pixels, so on whole pixels here */
const worldKey = (level, inn) => `world|${G.key}|${scheme}|${scheme === 'gbc' && isRed() || scheme === 'sgb' && G.game === 'green'}|${inn && region.d}|${level}`;
function world(level, inn) {
  const key = worldKey(level, inn); let c = chunks.get(key); if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const ctx = easel((inn ? region.W : G.size[0] * 32) >> level, (inn ? region.H : G.size[1] * 32) >> level, true); c = ctx.canvas; const img = ctx.createImageData(c.width, c.height), dst = new Uint32Array(img.data.buffer), size = 32 >> level, x0 = inn ? region.X0 : 0, y0 = inn ? region.Y0 : 0;      // no background: sky() lies under it
  for (const m of region.maps) if (inn !== !!m.out) {
    const src = blockPixels(m.t, palKey(m), level), from = (m.ry - y0 >> level) * c.width + (m.rx - x0 >> level);
    for (let y = 0, i = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { let s = m.blk[i++] * size * size, d = from + y * size * c.width + x * size; for (let j = 0; j < size; j++, d += c.width) for (let q = 0; q < size; q++) dst[d + q] = src[s++]; }
    if (GEN2) plant(m, level, 0, 0, m.pw, m.ph, dst, c.width, from);
  }
  ctx.putImageData(img, 0, 0); if (inn) drawEdges(ctx, region.maps, 1 / (1 << level), x0, y0, c.width, c.height, region.d); c = frozen(c);
  chunks.set(key, c); chunkPx += c.width * c.height; return c;
}
/* the part of a map that lies on a tile, with the map's corner at ox, oy: straight into the tile's pixels. Copying each map's canvas onto the tile took ten times as long in WebKit */
const slab = {img: null, px: null, ctx: null};
/* one canvas that stays in main memory: writing pixels to any other makes WebKit wait until all drawing before it is done, 10 ms and more for each tile */
function slabFor() { slab.img = new ImageData(TILE, TILE); slab.px = new Uint32Array(slab.img.data.buffer); if (!slab.ctx) slab.ctx = document.createElement('canvas').getContext('2d', {willReadFrequently: true}); slab.ctx.canvas.width = slab.ctx.canvas.height = TILE; }
slabFor();
function lay(m, level, ox, oy) {
  const size = 32 >> level, dst = slab.px, left = Math.max(0, ox), right = Math.min(TILE, ox + m.w * size), top = Math.max(0, oy), bottom = Math.min(TILE, oy + m.h * size); if (left >= right || top >= bottom) return;
  const src = level ? blockPixels(m.t, palKey(m), level) : tilePixels(G.tilesets[m.t]), ink = level ? null : inks(palKey(m)), mask = level ? 0 : ink.length - 1;
  for (let y = top; y < bottom; y++) for (let x = left, by = Math.floor((y - oy) / size), sy = (y - oy) % size; x < right;) {
    const bx = Math.floor((x - ox) / size), sx = (x - ox) % size, n = Math.min(size - sx, right - x); let q = (m.blk[by * m.w + bx] * size + sy) * size + sx, d = y * TILE + x; x += n;
    if (level) for (let i = 0; i < n; i++) dst[d++] = src[q++]; else for (let i = 0; i < n; i++) dst[d++] = ink[src[q++] & mask];
  }
  if (GEN2) plant(m, level, 0, 0, m.pw, m.ph, dst, 0, 0, [ox, oy]);
}
/* canvases of tiles that are of no use any more, for the next ones: making one and giving its memory back costs more than wiping it. 6 MB at the most, and they count as part of the store. Where there are `most` tiles already, or `need` and the store is full, the one used longest ago is taken. need: as many as lie in and around the window. It was 48 for all, fewer than an iPad shows: each new tile took one that was still in view, and the whole map was painted in every frame (delta, 15 a second) */
let kiln = null;                                            // Firefox: where tiles are made, one at a time
const spares = [], SPARE = 3 << 19, ATMOST = 1 << 22, ATLEAST = 3 << 20;      // canvas pixels
function spare(c) { if (ICE) return false; if ((spares.length + 1) * TILE * TILE <= SPARE) { spares.push(c); return true; } return false; }
function newTile(W, H, fixed) {                             // W, H: the canvas it is for
  const need = (Math.ceil(W / TILE) + 2) * (Math.ceil(H / TILE) + 2), most = fixed ? Math.max(ATMOST / (TILE * TILE), need + 8) : Infinity, full = Math.max(ATLEAST / (TILE * TILE), need);
  let c = spares.pop(); if (c) chunkPx -= TILE * TILE;
  else { let n = 0, old = null; for (const k of chunks.keys()) if (k.startsWith('tile|')) { old = old || k; n++; } if (n >= most || n >= full && chunkPx > CACHE_PX - 2 * TILE * TILE) { c = chunks.get(old); chunks.delete(old); chunkPx -= TILE * TILE; } }
  if (ICE) { if (c) giveBack(c); c = kiln || (kiln = new OffscreenCanvas(TILE, TILE)); c.getContext('2d', {willReadFrequently: true}); } else if (!c) c = document.createElement('canvas'); c.width = c.height = TILE; c.glow = null; return c;      // the same size again wipes it and sets its context back
}
function trimChunks() {                                     // after a frame, drop least recently used canvases
  while (chunkPx > CACHE_PX && spares.length) { const c = spares.pop(); chunkPx -= TILE * TILE; c.width = c.height = 0; }
  for (const [k, c] of chunks) {
    if (chunkPx <= CACHE_PX) break;
    chunkPx -= c.width * c.height; giveBack(c); chunks.delete(k);
  }
}

/* canvas pixels per CSS pixel. Dense screens (2x, 3x) get half of what they could show, unless "Retina resolution" is on: a quarter of the pixels to draw. That is for the overworld only, an open map always has them all (delta) */
const dense = () => (window.devicePixelRatio || 1) >= 2;
/* real pixels per CSS pixel. Safari on iPhone and iPad keeps devicePixelRatio at 3 or 2 whatever page zoom is set, but the page gets wider or narrower */
/* an iPad calls itself a Macintosh; no Mac has a touch screen */
const IPAD = /Macintosh|iPad/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, ZOOMS = [.5, .75, .85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3];      // Safari's own steps
/* asked for some times whenever a text is written, and every time the browser had to lay out all of it first: kept until the window changes */
let zoomWas = 0, zoomOf = 0; for (const t of ['resize', 'orientationchange', 'pageshow']) addEventListener(t, () => { zoomWas = 0; }, true);
function pageZoom() {   // Safari's aA zoom, which devicePixelRatio leaves out. clientWidth, because innerWidth also shrinks when the page is pinched
  const phone = /iPhone/.test(navigator.userAgent); if (!phone && !IPAD) return 1; if (zoomWas && zoomOf === outerWidth) return zoomWas; const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight; if (!w) return 1; zoomOf = outerWidth;
  /* on an iPad outerWidth is the window, also beside another one, where the screen is wider; it does not turn with the device either (measured on delta's: 1180 / 1388 at 85%, 375 / 500 at 75% in Split View). Widths only, the bars change the height */
  const z = (phone ? w > h ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height) : outerWidth) / w;
  return zoomWas = ZOOMS.find(q => Math.abs(z / q - 1) < .01) || (phone && z > .4 && z < 3.1 ? z : 1);   // the width is rounded
}
const fullRatio = () => (window.devicePixelRatio || 1) * pageZoom();
function realRatio() {
  const r = fullRatio();
  return r > 4 ? r / 2 : r;
}
const density = whole => { if (whole) return fullRatio(); const r = realRatio(); return dense() && !opts.hd ? r / 2 : r; };

/* zoom steps, in canvas pixels per map pixel: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Every rest position is one of them, so map pixels are always even. */
const whole = k => k >= 1 ? Math.abs(k - Math.round(k)) < 1e-6 : [2, 4, 8, 16].some(n => Math.abs(k * n - 1) < 1e-6);
const floorStep = k => k >= 1 ? Math.floor(k + 1e-6) : Math.max(1 / 16, 2 ** Math.floor(Math.log2(k) + 1e-6));
const nearest = k => { const a = floorStep(k), b = a >= 1 ? a + 1 : a * 2; return k / a < b / k ? a : b; };
const stepUp = k => { if (k < 1 / 16 - 1e-6) return 1 / 16; const a = floorStep(k); return a < 1 ? a * 2 : Math.max(a + 1, Math.round(a * 1.5)); };
const stepDown = k => { const a = floorStep(k); return a < k - 1e-6 ? a : a <= 1 ? Math.max(1 / 16, a / 2) : Math.min(a - 1, Math.round(a / 1.5)); };

/* ---------- a pannable, zoomable canvas; used by the region and by the modal ---------- */
let glowImg = null;
const nearAt = k => k.k === 'edge' ? 10 : 6;                 // CSS pixels a tile from which on an exit of the overworld is a marker, no dot
const mids = new WeakMap();                                 // exit: its middle on the map. Never on the map data itself
function glowDot() {
  if (glowImg) return glowImg;
  const c = glowImg = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 120;
  const g = x.createRadialGradient(60, 60, 14, 60, 60, 60); g.addColorStop(0, 'rgba(255,20,40,1)'); g.addColorStop(.45, 'rgba(255,20,40,.75)'); g.addColorStop(1, 'rgba(255,20,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 120, 120); return c;
}
/* how many canvas pixels make a whole number of CSS pixels: 3 at a density of 1.5. Browsers only place an element exactly on such a spot. 0: none */
const ROUGH = 6, PIECES = 6;
/* What a new canvas costs a phone, in ms as far as WebKit's profile shows it: making it, its pixels, the first copy from it. By its size, as no clock of ours sees most of that. A frame on the move makes pieces for BITE of these and PIECES at most, one always; what is made between two frames (View.ahead()) the same */
const BITE = 7, dear = (n, px) => n * 1.2 + px * 5 / (CHUNK * CHUNK), madeSince = ([n, px]) => dear(Math.max(0, chunks.size - n), Math.max(0, chunkPx - px)), storeNow = () => [chunks.size, chunkPx];
/* WebKit pays for a canvas once more when it is first copied from, by its size: 5 ms for a chunk and 20 for a window where no graphics chip helps. warm() has that happen between two frames, or in one of its own, and not when a frame needs it. Any change to the canvas afterwards and it is paid again */
const COPIES = /^Apple/.test(navigator.vendor || ''), speck = {x: null, n: 0};
function warm(c) { if (!COPIES || !c || !c.width) return; const x = speck.x = speck.x || document.createElement('canvas').getContext('2d'); if (speck.n++ % 16 === 0) x.canvas.width = x.canvas.height = 1; x.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1); }
const evenly = d => { for (let n = 1; n <= 128; n++) if (Math.abs(n / d - Math.round(n / d)) < 1e-6) return n; return 0; };
/* the background from #1b1026 to #120a1a: over a whole window these are only some 25 colors. As stripes of one color each it is the same picture as the gradient, and plain color is the cheapest thing to paint in every browser: [from, to, color] */
function duskOf(h) { const l = []; for (let y = 0; y < h; y++) { const t = (y + .5) / h, col = `rgb(${Math.round(27 - 9 * t)},${Math.round(16 - 6 * t)},${Math.round(38 - 12 * t)})`, q = l[l.length - 1]; if (q && q[2] === col) q[1] = y + 1; else l.push([y, y + 1, col]); } return l; }
/* giving back the memory of some forty tiles takes ms of the very frame that has most to do: they are out of the store at once, their pixels go a few at a time */
const binned = []; let binLater = 0;
const bin = c => { binned.push(c); if (!binLater) binLater = setTimeout(emptyBin, 30); };
function emptyBin() { for (const c of binned.splice(0, 5)) giveBack(c); binLater = binned.length ? setTimeout(emptyBin, 16) : 0; }
class View {
  constructor(canvas, opt) {
    this.c = canvas; this.ctx = canvas.getContext('2d', {alpha: false}); this.o = opt;
    this.x = this.y = 0; this.s = 1; this.w = this.h = 0; this.maps = []; this.marks = [];
    this.slack = null; this.kept = 0;                       // see stay()
    this.fitted = false;                                    // after the Fit button: the exact scale at which everything fits, the one rest between two steps
    this.X0 = this.Y0 = 0; this.W = this.H = 1; this.pts = new Map(); this.hover = null; this.press = null; this.v = null; this.time = 0; this.drawn = null; this.hold = null; this.stale = false;
    this.t0 = performance.now(); this.nr = 0; this.f = 0; this.mv = false; this.on = []; this.off = false;      // moving tiles (anim.js): since when, the frame on screen, are there any, the maps with some, out of sight
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => this.up(e, t));
    canvas.addEventListener('pointerleave', () => { if (!held) this.setHover(null); else if (this.hover !== held.hit) { this.hover = null; this.dirty(true); } });      // a finger that lifts leaves too, and WebKit's made-up mouse at any time: the bubble of a finger stays (main.js)
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // Safari sends a click after the finger lifts; by then a sheet may be under it. Stop it here, and see ghost guard below.
    canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, {passive: false});
    canvas.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey && opt.pageWheel && opt.pageWheel()) return;
      e.preventDefault(); this.stop();
      const t = performance.now(), turn = -clamp(e.deltaY * (e.deltaMode ? 40 : 1), -120, 120) * (e.ctrlKey ? .01 : .0022), w = this.turn || {};
      const sum = t - w.t < 250 && w.sum * turn > 0 ? w.sum + turn : turn; this.turn = {t, sum, last: w.last || 0};
      if (Math.abs(sum) > .2 && t - this.turn.last > 110) { this.turn.sum = 0; this.turn.last = t; this.step(e.offsetX, e.offsetY, sum); }
    }, {passive: false});
  }
  resize(w, h) {
    const d = density(!this.o.region);
    if (!w || !h) return;
    if (w !== this.w || h !== this.h || d !== this.d) {
      this.w = w; this.h = h; this.d = d; this.bare = true; if (this.o.region) this.tilesFor(w * h * d * d);
      this.c.width = Math.ceil(w * d - .01); this.c.height = Math.ceil(h * d - .01);
      this.c.style.width = this.c.width / d + 'px'; this.c.style.height = this.c.height / d + 'px';   // exact, or some pixels come out wider than others
    }
    if (!this.anim && !this.pts.size && !this.easing) { if (this.fitted) return this.center(this.X0 + this.W / 2, this.Y0 + this.H / 2, 0, true); if (this.s !== this.kept) this.s = this.snapped(this.s); }
    this.clamp(); this.dirty();
  }
  tilesFor(px) { const n = px > 3e6 ? 512 : 256; if (n === TILE) return; this.dropTiles(); this.making = null; for (const c of spares.splice(0)) { chunkPx -= TILE * TILE; bin(c); } TILE = n; slabFor(); }
  pad() { return this.o.pad ? this.o.pad() : [0, 0, 0, 0]; }
  fitScale() { const [t, r, b, l] = this.pad(); return Math.min((this.w - l - r) / this.W, (this.h - t - b) / this.H); }
  /* smallest and largest scale. Fit may go below the smallest step (Johto and Kanto on a phone), and so may a gesture that starts there */
  floor() {
    const d = this.d || 1, step = s => floorStep(Math.min(s, this.o.max) * d) / d, s = step(this.fitScale()), keep = this.o.keep && this.maps[0] && !this.maps[0].out ? this.o.keep() : 0;
    return keep && this.H * s > this.h - keep + .5 ? step(Math.min(this.w / this.W, (this.h - keep) / this.H)) : s;      // a room that would fill its window down into the buttons cannot be dragged out from under them, and a lift has its only door there: one step smaller
  }
  limits() {
    const d = this.d || 1, lo = this.floor(), least = this.fitted || this.pts.size || this.anim || this.easing ? Math.min(lo, this.fitScale()) : lo;
    return [this.slack ? Math.min(least, this.slack.s) : least, Math.max(lo * d, nearest(this.o.max * d)) / d];
  }
  far() { return Math.min(this.floor(), this.fitScale()); }      // the scale furthest out in this window, whatever is going on: where the dots begin to grow (draw.js)
  locked() { return this.limits()[1] - this.floor() < 1e-6; }      // so small a map in so large a window that there is one zoom only
  snapped(s) { return clamp(nearest(s * this.d) / this.d, this.slack ? Math.min(this.floor(), this.slack.s) : this.floor(), this.limits()[1]); }
  /* the world has another size now, and the view stays exactly where it is (delta). What lies outside the new limits is slack: it only gets smaller, and is gone once the view is back inside */
  stay() { if (Math.abs(nearest(this.s * this.d) - this.s * this.d) < 1e-6) this.stop(); this.fitted = false;      // a zoom on its way goes on to its step
    this.dropTiles(); this.kept = this.s; this.slack = {s: this.s, x: null, y: null}; this.clamp(); this.dirty(); }
  clamp() {
    const [lo, hi] = this.limits(), [t, r, b0, l] = this.pad();
    this.s = clamp(this.s, lo, hi); const b = b0 + (this.o.keep ? clamp(this.h - this.H * this.s, 0, this.o.keep()) : 0);      // keep: what a map with room to spare leaves free at the bottom. It runs to 0 as the map grows, so nothing jumps
    const k = this.slack, ax = (from, size, core, view, a, z, p, key) => {
      const vis = view - a - z, mid = (f, n) => f - (a + (vis - n * this.s) / 2) / this.s;
      let least = size * this.s <= vis + .5 ? mid(from, size) : from - a / this.s, most = size * this.s <= vis + .5 ? least : from + size - (view - z) / this.s;
      if (core && core * this.s <= vis + .5) { const c = mid(0, core); least = Math.min(least, c); most = Math.max(most, c); }      // the outdoor world in the middle stays a place to be
      if (!k) return clamp(p, least, most);
      const q = k[key] === null ? p : clamp(p, least + Math.min(k[key], 0), most + Math.max(k[key], 0)); k[key] = q < least ? q - least : q > most ? q - most : 0; return q;
    };
    const [W, H] = this.core || []; this.x = ax(this.X0, this.W, W, this.w, l, r, this.x, 'x'); this.y = ax(this.Y0, this.H, H, this.h, t, b, this.y, 'y');
    if (k) { k.s = this.s < this.floor() ? this.s : Infinity; if (k.s === Infinity && !k.x && !k.y) this.slack = null; }
    this.o.moved && this.o.moved(this);
  }
  center(x, y, s, fit = false) { this.easing = this.grain = null; this.dropTiles(); this.fitted = fit; this.place(x, y, fit ? this.fitScale() : this.snapped(s)); }
  place(x, y, s) {                                          // may be between two steps, for animations only
    const [t, r, b, l] = this.pad(); this.s = clamp(s, ...this.limits());
    this.x = x - (l + (this.w - l - r) / 2) / this.s; this.y = y - (t + (this.h - t - b) / 2) / this.s;
    this.clamp(); this.dirty(true);
  }
  view() { return [...this.mid(), this.s, this.fitted]; }   // for center()
  mid() { const [t, r, b, l] = this.pad(); return [this.x + (l + (this.w - l - r) / 2) / this.s, this.y + (t + (this.h - t - b) / 2) / this.s]; }
  fly(x, y, s, fit = false) {
    this.stop(); this.easing = null; this.fitted = fit; s = fit ? clamp(this.fitScale(), ...this.limits()) : this.snapped(s);
    if (calm.matches) return this.center(x, y, s, fit);
    const [x0, y0] = this.mid(), s0 = this.s; let t0 = 0;
    this.anim = {s, from: {x: this.x, y: this.y, s: s0}, to: [x, y, s, fit], go: now => {
      t0 = t0 || now - 16; const k = clamp((now - t0) / 420, 0, 1), e = 1 - Math.pow(1 - k, 3);      // the first frame already moves
      if (k === 1) { this.anim = null; return this.center(x, y, s, fit); }
      this.place(x0 + (x - x0) * e, y0 + (y - y0) * e, s0 * Math.pow(s / s0, e));
    }};
    this.dirty(true);
  }
  stop() { const was = !!this.anim; this.anim = null; return was; }
  zoomAt(px, py, f) {
    const [lo, hi] = this.limits(), wx = this.x + px / this.s, wy = this.y + py / this.s; this.fitted = false;
    this.s = clamp(this.s * f, lo, hi); this.x = wx - px / this.s; this.y = wy - py / this.s;
    this.clamp(); this.dirty(true);
  }
  /* ease to a step around a point; a finger may keep panning meanwhile */
  settle(px, py, s) {
    s = this.snapped(s); if (calm.matches) { this.easing = null; return this.zoomAt(px, py, s / this.s); }
    const s0 = this.s; let t0 = 0;
    this.easing = {s, go: now => {
      t0 = t0 || now - 16; const k = clamp((now - t0) / 140, 0, 1); this.zoomAt(px, py, s0 * Math.pow(s / s0, 1 - (1 - k) ** 2) / this.s);
      if (k === 1) { this.easing = null; this.s = s; this.clamp(); }
    }};
    this.dirty(true);
  }
  step(px, py, way) { if (way < 0 && this.least()) return; const k = (this.easing ? this.easing.s : this.s) * this.d; this.settle(px, py, (way > 0 ? stepUp(k) : stepDown(k)) / this.d); }
  least() { return this.fitted && this.s * this.d < 1 / 16 - 1e-6; }      // nothing smaller than this
  release() {                                               // after a pinch: the step it was heading for
    if (!this.pinch) return; const {k, x, y} = this.pinch, now = this.s * this.d; this.pinch = null; let to = nearest(now);
    if (Math.abs(to - k) < 1e-6) to = now > k * 1.12 ? stepUp(k) : now < k / 1.12 ? stepDown(k) : k;
    this.settle(x, y, to / this.d);
  }
  farthest() { const s = this.floor(); this.center(this.X0 + this.W / 2, this.Y0 + this.H / 2, s, s > this.fitScale()); }      // all of it in the middle: the smallest step, or the fit where not even that shows everything
  button(z) {
    this.stop();
    if (z === 'fit') return this.fly(this.X0 + this.W / 2, this.Y0 + this.H / 2, this.floor(), !!this.o.region);      // exactly on the overworld only, an open map keeps whole pixels (delta)
    if (z === 'out' && this.least()) return;
    const [x, y] = this.mid(); this.fly(x, y, (z === 'in' ? stepUp : stepDown)(this.s * this.d) / this.d);
  }

  /* gestures: one finger pans, two pinch, a still short press is a tap */
  down(e) {
    if (e.pointerType === 'mouse' && e.button) return;
    this.forget([...this.pts].filter(([id, p]) => id === e.pointerId || e.isPrimary && p.type === e.pointerType));      // the first finger on the screen: whatever else is still here has left it
    const gliding = this.stop();
    try { this.c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    const p = {x: e.offsetX, y: e.offsetY, sx: e.offsetX, sy: e.offsetY, cx: e.clientX, cy: e.clientY, type: e.pointerType};
    if (!this.pts.size) { this.g = {t: e.timeStamp, tap: !gliding, touch: e.pointerType !== 'mouse'}; this.v = null; }
    else this.g.tap = false;
    this.pts.set(e.pointerId, p);
    if (this.g.tap && this.o.pressable) { this.press = this.pick(p.x, p.y, this.g.touch); this.dirty(true); }
    this.setHover(null);
  }
  move(e) {
    if (e.pointerType === 'mouse' && e.isTrusted && !e.buttons) this.forget();      // its button went up where nobody heard it
    const p = this.pts.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse' && !madeUp(e)) { letGo(); this.setHover(this.pick(e.offsetX, e.offsetY, false), e); } return; }
    const all = [...this.pts.values()], two = all.length > 1 && all.slice(0, 2);
    const before = two && [(two[0].x + two[1].x) / 2, (two[0].y + two[1].y) / 2, Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)];
    const dx = e.offsetX - p.x, dy = e.offsetY - p.y, {x, y, press} = this;
    p.x = e.offsetX; p.y = e.offsetY; p.cx = e.clientX; p.cy = e.clientY;
    if (this.g.tap && Math.hypot(p.x - p.sx, p.y - p.sy) > (this.g.touch ? 9 : 4)) { this.g.tap = false; this.press = null; }
    if (two) {
      const mx = (two[0].x + two[1].x) / 2, my = (two[0].y + two[1].y) / 2, dist = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y);
      this.x -= (mx - before[0]) / this.s; this.y -= (my - before[1]) / this.s;
      if (!this.pinch) { this.pinch = {k: floorStep(nearest(this.s * this.d))}; this.easing = null; }
      if (before[2] > 8) this.zoomAt(mx, my, dist / before[2]); this.pinch.x = mx; this.pinch.y = my;
    } else if (!this.g.tap) {
      this.x -= dx / this.s; this.y -= dy / this.s; this.clamp();
      const v = this.v || (this.v = {trail: []}); v.trail.push([p.x, p.y, e.timeStamp]); while (v.trail.length > 2 && e.timeStamp - v.trail[0][2] > 90) v.trail.shift();
      this.c.style.cursor = 'grabbing';
    }
    if (this.x !== x || this.y !== y || this.press !== press) this.dirty(true);      // at the edge nothing moves
  }
  /* Safari can swallow the end of a touch (delta: "it seems to think I always have one finger down somewhere"). These fingers, [id, p] of pts, go as with a pointercancel: no tap, no fling, a pinch settles on its step. When: down(), and lift() in main.js */
  forget(l = [...this.pts]) { for (const [id, p] of l) if (this.pts.get(id) === p) this.up({pointerId: id}, 'pointercancel'); }
  /* the fingers here that the browser's own list of touches does not have: as many as are too many, those furthest from any touch */
  strays(touches) {
    const l = [...this.pts].filter(([, p]) => p.type === 'touch'), on = [...touches].filter(t => t.target === this.c), n = l.length - on.length; if (n <= 0 || !on.length) return n > 0 ? l : [];
    const far = ([, p]) => Math.min(...on.map(t => Math.hypot(t.clientX - p.cx, t.clientY - p.cy))); return l.sort((a, b) => far(b) - far(a)).slice(0, n);
  }
  up(e, type) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.release();
    if (this.pts.size) return;
    const {tap, t, touch} = this.g; this.press = null; this.c.style.cursor = ''; this.dirty(true);
    if (type !== 'pointerup') return;
    if (tap && !this.dressed()) return;
    if (tap) { if (e.timeStamp - t < 700) { const hit = this.pick(p.x, p.y, touch); if (hit) { tapped = performance.now(); this.o.tap(hit, touch, e); } else if (this.o.miss) this.o.miss(); } return; }
    // speed over the last 90 ms, not between two events: on a slow frame those can be 1 ms and many pixels apart
    if (!this.v || calm.matches) return; const l = this.v.trail, a = l[0], z = l[l.length - 1], dt = Math.max(16, z[2] - a[2]), cap = Math.min(1, 5 / (Math.hypot(z[0] - a[0], z[1] - a[1]) / dt || 1));
    const seen = this.drawn && this.drawn.x === this.x && this.drawn.y === this.y;      // a frame has shown the finger's last position
    this.v = {x: (z[0] - a[0]) / dt * cap, y: (z[1] - a[1]) / dt * cap, t: seen ? this.time : 0};
    if (e.timeStamp - z[2] < 60 && Math.hypot(this.v.x, this.v.y) > .15) this.glide();
  }
  glide() {                                                 // goes on from the last frame under the finger, so that none stands still in between
    let {x, y, t} = this.v;
    this.anim = {go: now => {
      const dt = t ? clamp(now - t, 0, 40) : 0, was = [this.x, this.y]; t = now;
      this.x -= x * dt / this.s; this.y -= y * dt / this.s; this.clamp();
      const f = Math.pow(.995, dt); x *= f; y *= f;
      if (Math.hypot(x, y) > .03 && (!dt || this.x !== was[0] || this.y !== was[1])) return; this.anim = null;
    }};
    this.dirty(true);
  }
  setHover(h, e) {
    if ((h && h.key) !== (this.hover && this.hover.key)) { this.hover = h; this.dirty(true); }
    if (!this.pts.size) this.c.style.cursor = !h ? '' : h.area && h.x === undefined ? 'default' : 'pointer';      // a hand only over things, a place opens all the same (delta)
    const t = h && e && tipOf(h); if (!t) $('tip').hidden = true; else showTip(t, e.clientX + 14, e.clientY + 18);
  }

  /* what is under this point: nearest marker within reach, then trainer, then area */
  shows(k) { return opts.all || this.near(k); }
  near(k) { return !this.o.region || this.s * CELL >= nearAt(k); }
  markPos(k) {
    const m = G.maps[k.from], ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
    let c = mids.get(k); if (!c) { let x = 0, y = 0; for (const c of k.c) { x += c[0] + .5; y += c[1] + .5; } mids.set(k, c = [x / k.c.length * CELL, y / k.c.length * CELL]); }
    return [(ox + c[0] - this.x) * this.s, (oy + c[1] - this.y) * this.s];
  }
  away(m, px, py) { const x = this.x + px / this.s, y = this.y + py / this.s, q = CELL + 20 / this.s; return x < m.rx - q || y < m.ry - q || x > m.rx + m.pw + q || y > m.ry + m.ph + q; }
  pick(px, py, touch) {
    if (!this.dressed()) return null;
    const h = this.hit(px, py, touch); if (!h || this.o.region || touch) return h;
    const parts = partsAt(this.maps[0], h.mark ? h.mark.c : [[h.x, h.y]]); h.parts = h.mark ? [[h.label], ...parts] : parts; h.label = h.parts.map(q => q[0]).join(', '); return h;
  }
  hit(px, py, touch) {
    let best = null, bd = 1e9; if (!this.o.region) { const w = wordAt(this, px, py, 0, true); if (w) return wordHit(this, w); }      // a name that had to go from under the buttons: it covers nothing, but may be nearer to other things than to its own
    const cell = CELL * this.s, r = clamp(cell * .45, 7, 13), reach = touch ? 20 : 3;
    if (!(this.o.region && (touch || !layered()))) for (const m of this.maps) for (const k of m.m) {      // a finger on the overworld always means the place, never a door in it
      if (!k.c.length || !this.near(k) || this.o.region && this.away(m, px, py)) continue;
      const ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
      const [cx, cy] = this.markPos(k);
      let d = Math.hypot(px - cx, py - cy) - r;
      for (const c of k.c) {
        const x = (ox + c[0] * CELL - this.x) * this.s, y = (oy + c[1] * CELL - this.y) * this.s;
        d = Math.min(d, Math.hypot(Math.max(x - px, 0, px - x - cell), Math.max(y - py, 0, py - y - cell)));
      }
      d = Math.max(d, 0) + Math.hypot(px - cx, py - cy) * 1e-3;
      if (d < bd) { bd = d; best = k; }
    }
    const wx = this.x + px / this.s, wy = this.y + py / this.s;
    if (!this.o.region) {                                   // trainers, trades, shops and Pokemon get the same finger-sized reach as doors
      let near = null, nd = 1e9;
      for (const q of entries(this.maps[0])) {
        if (hidden(q.k)) continue;
        const x = (q.x * CELL - this.x) * this.s, y = (q.y * CELL - this.y) * this.s;
        const d = Math.hypot(Math.max(x - px, 0, px - x - cell), Math.max(y - py, 0, py - y - cell)) + Math.hypot(px - x - cell / 2, py - y - cell / 2) * 1e-3;
        if (d < nd) { nd = d; near = q; }
      }
      const t = itemAt(this, px, py, reach);      // a trainer goes before an item on the same tile. What the finger is on goes before a trainer beside it
      if (near && nd <= reach && nd < bd && !(touch && t && t.d + .05 < nd)) return {key: near.el + near.x + ',' + near.y, entry: near.el, label: near.label, x: near.x, y: near.y, b: near.b};
      if (t && t.d < bd) return t;
    }
    if (this.o.region && opts.all && !touch) {              // everything is shown: name what is under the mouse, a click still opens the place
      const t = thingAt(this, px, py, reach); if (t && t.d < bd) return t;
    }
    if (best && bd <= reach) return {key: 'm' + best.from + ':' + G.maps[best.from].m.indexOf(best), mark: best, label: markLabel(best)};
    if (!this.o.region) { const w = wordAt(this, px, py, reach); if (w) return wordHit(this, w); }      // the names last of all: they take no tap that means a thing or an exit
    if (this.o.region) for (const m of this.maps)
      if (wx >= m.rx && wy >= m.ry && wx < m.rx + m.pw && wy < m.ry + m.ph) return {key: 'a' + m.id, area: m, label: m.n, spot: [wx - m.rx, wy - m.ry]};
    return null;
  }

  /* ask for a frame. moved: the picture is the same, only seen from another place; anything else also throws away the finished tiles */
  dirty(moved = false) {
    if (!moved) { this.stale = true; this.turnOf = (this.turnOf || 0) + 1; }
    if (!this.q) { this.q = true; this.rq = requestAnimationFrame(now => this.frame(now)); }
  }
  /* A window that changes its size tells us after the frame's drawing and before it is shown. Left to the next frame, the empty canvas would be seen in between, in every step: black flashes as long as somebody drags the edge (delta). bare: resize() has just emptied the canvas */
  refill() { if (this.bare) { cancelAnimationFrame(this.rq); this.frame(performance.now()); } }
  /* a glide, flight or zoom takes its next position inside the frame that shows it. `q` is still set then, so moving asks for no second frame */
  frame(now) {
    this.time = now; for (const run of [this.anim, this.easing]) if (run) run.go(now);
    this.q = false; if (this.anim || this.easing) this.dirty(true);
    this.draw(now);
  }
  /* step: only the moving tiles have changed */
  draw(now, step = false) {
    if (!G || !this.w || !this.maps.length || (this.o.hidden && this.o.hidden())) return;
    const stirs = !!(this.pts.size || this.anim || this.easing); this.nr++; this.bare = false; this.began = performance.now(); this.settling = !stirs && (this.stirs || this.coarse); this.stirs = stirs; if (!this.dressed()) this.pulse = this.hover = this.press = null;
    const {ctx, d, x, y} = this, k = this.s * d, level = levelOf(k), hot = this.hover || this.press; if (this.pts.size > 1 || this.easing || this.anim && this.anim.to && this.anim.s !== this.anim.from.s) this.grain = null; else this.onGrid(k);
    const mv = this.moving(), on = mv ? this.inSight(k, level) : [], f = mv && this.flows() ? beats.at(this, now) : this.f, turned = mv !== this.mv || on.some(([, R]) => R.turn(f) !== R.turn(this.f));
    const cast = this.castNow(now), box = cast || this.stale ? null : focusBox(this, now), at = box && [this.pulse.t, ...box, k, hot && hot.key].join(), ring = box && at === this.ring;      // the frame before showed the same, but for the ring
    if (ring && this.still && !turned && !this.fading && !(this.tags && this.tags.late)) {
      const {c, at} = this.still; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, box[0], box[1]); ctx.setTransform(d, 0, 0, d, 0, 0);
      [this.x, this.y] = at; drawRing(this, ctx, now); this.x = x; this.y = y; this.dirty(true); return this.ahead(level, k);      // the ring first: building waits until it is over
    }
    this.ring = at; this.still = null; this.coarse = this.busy = false; this.glow = []; this.mv = mv; this.on = on; this.f = f; this.mask = this.stamps = null; this.pen = [ctx.lineJoin, ctx.lineCap]; this.tags = cast ? cast.tags : !this.o.region && !opts.labels ? null : this.landedHere() && this.tags && this.tags.places && !this.tags.held && !this.tags.late ? this.tags : this.tagsNow();
    this.clock = now; if (cast) { this.dropTiles(); this.castThings(cast, ctx, k); } else if (this.landedOn(ctx, !hot && !this.pulse) || this.onBelow(ctx, k)) ; else { if (this.landedBy()) { this.dropTiles(); this.castThings({old: null, new: this.landed.pic, things: 1}, ctx, k); } else if (this.tiling()) this.onTiles(k); else { if (this.roomy(k)) { this.bed(k); this.bedAt(k); } else this.dropTiles(); this.paint(ctx); } this.keepLanded(ctx); }
    this.spot = [this.x, this.y];
    ctx.setTransform(d, 0, 0, d, 0, 0); if (!this.dressed()) drawTags(this, ctx); this.clock = undefined;      // names on their way out over the bare map
    if (hot) drawHot(this, ctx, hot);
    if (this.o.region) cast ? this.castNames(cast, ctx) : drawNames(this, ctx, now);
    drawFocus(this, ctx, now, ring && COPIES && (() => { this.still = {c: this.copy(...box), at: [this.x, this.y]}; }));      // COPIES: see landedOn()
    if (this.coarse) this.ring = this.still = null;         // not the whole picture yet
    this.drawGlow(); if (this.o.over) this.o.over(this);
    this.x = x; this.y = y;                                 // onTiles() may have moved them by less than a pixel
    trimChunks();
    if (!step) this.ahead(level, k); if (mv) this.beat(); if (this.fading || this.coarse || this.tags && this.tags.late || this.landed) this.dirty(true);      // names on their way in or out; those still missing, some in every frame
  }
  /* While the scale stays the same, and no zoom is on, the whole picture moves by whole canvas pixels: the ground did so always, but what is counted from its corner, the names of places and what lies beside them, went by parts of a pixel, and shook against it in nearly every frame of a drag (delta: "jittery while panning around"). So the part of a pixel by which the corner is off stays what it was when the view came to this scale, as under finished tiles (onTiles()); draw() puts x and y back afterwards. Never half a pixel exactly: there the sums of a map near by and one far off round to different sides, in every frame anew */
  onGrid(k) {
    const px = this.x * k, py = this.y * k, part = n => { n -= Math.floor(n); return Math.abs(n - .5) < 1e-6 ? .5 - 1e-7 : n; }; let g = this.grain;
    if (!g || g.k !== k || g.maps !== this.maps) g = this.grain = {k, maps: this.maps, x: part(px), y: part(py)};
    this.x = (Math.round(-g.x) - Math.round(-px) + g.x) / k; this.y = (Math.round(-g.y) - Math.round(-py) + g.y) / k;
  }
  /* After a flight some names still come in, a few a frame. Nothing else changes until they are there: the names stay as they were placed for its end (v.landed: {things, exits, places, at: that view, more: are some still to come or go, or pieces of the map?}), and all below them is put down once, with the picture the flight has made of its end (pic), and copied from then on.
     The same when a pinch, the wheel or a drag has come to rest while names still come or go (drawNames()). In the frames after that only those names are painted that change, and what they touch (drawNames() again): shown says what is on the canvas, part that it still is.
     Such a copy is for the way only: in WebKit it is not the same to the last pixel as what was painted. The frame after the copy lays all of it down and writes every name once more (laid), or boxes of the copy would stand beside what was painted. And when the last name is there one more frame paints everything as ever, with the names still as they were placed (drawNames()), and that one stays */
  landedHere() { const l = this.landed; return !!l && l.at.turn === this.turnOf && l.at.G === G && l.at.maps === this.maps && l.at.w === this.w && l.at.h === this.h && l.at.d === this.d && Math.abs(l.at.s / this.s - 1) < 1e-9 && Math.hypot(l.at.x - this.x, l.at.y - this.y) * this.s < 1e-3; }
  landedBy() { const l = this.landed, q = l && l.more && l.pic; return !!q && this.landedHere() && q.c.width > 1 && this.castRoom(q, this) > -.002; }
  landedOn(ctx, plain) {                                    // plain: nothing else lies over the names
    const l = this.landedHere() ? this.landed : null, u = l && l.under; if (!u || this.coarse || u.mv !== this.mv || this.mv && u.f !== this.f && this.on.some(([, R]) => R.turn(u.f) !== R.turn(this.f))) { if (l) { l.shown = null; l.laid = false; } return false; }
    l.laid = true; l.part = plain && !!l.shown && COPIES;      // only Apple's browsers copy the visible canvas. It was done to find out why the map went sideways in Chromium on delta's computer; the shadow of the ring did that (drawRing()). Also in draw() (still) and keepLanded()
    if (!l.part) { l.shown = null; this.belowOn(ctx); } this.glow = u.glow; [ctx.lineJoin, ctx.lineCap] = u.pen; return true;
  }
  /* what lies below the names, in the whole window or in these boxes of it, [x0, y0, x1, y1] in canvas pixels */
  belowOn(ctx, l = null) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
    if (!l) ctx.drawImage(this.below, 0, 0); else for (const [a, b, c, d] of l) ctx.drawImage(this.below, a, b, c - a, d - b, a, b, c - a, d - b);
  }
  /* Only in Safari (COPIES) is the window's own canvas copied from, and painted in parts while names come and go. Elsewhere what lies below the names is painted aside first and copied from there. Not where finished tiles are as quick, nor on Firefox, where copies from a canvas are what is slow: there each frame is painted as in a drag */
  onBelow(ctx, k) {
    const l = this.landed; if (COPIES || ICE || !l || !l.more || !this.fading || this.tiling() || !this.landedHere()) return false;
    const c = this.below = this.below || document.createElement('canvas'), {width: W, height: H} = this.c; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.getContext('2d', {alpha: false}); x.lineJoin = ctx.lineJoin; x.lineCap = ctx.lineCap;
    const pic = this.landedBy(); if (!pic && this.roomy(k)) { this.bed(k); this.bedAt(k); } else this.dropTiles(); if (pic) this.castThings({old: null, new: l.pic, things: 1}, x, k); else this.paint(x);
    const pen = [x.lineJoin, x.lineCap]; this.belowOn(ctx); [ctx.lineJoin, ctx.lineCap] = pen; this.busy = true; if (!this.coarse) l.under = {mv: this.mv, f: this.f, glow: this.glow, pen}; return true;
  }
  keepLanded(ctx) {
    if (ICE || !this.landed || !this.landed.more || !this.fading || this.coarse || !this.landedHere()) return; const own = !COPIES, by = own && this.landedBy(); if (own && !by && this.tiling()) return; this.busy = true;      // tiles are quick enough
    const c = this.below = this.below || document.createElement('canvas'); if (c.width !== this.c.width || c.height !== this.c.height) { c.width = this.c.width; c.height = this.c.height; }
    const to = c.getContext('2d', {alpha: false}), {glow} = this;
    if (!own) to.drawImage(this.c, 0, 0); else { this.glow = []; [to.lineJoin, to.lineCap] = [ctx.lineJoin, ctx.lineCap]; if (by) this.castThings({old: null, new: this.landed.pic, things: 1}, to, this.s * this.d); else this.paint(to); this.glow = glow; if (this.coarse) return; }
    this.landed.under = {mv: this.mv, f: this.f, glow, pen: [ctx.lineJoin, ctx.lineCap]};
  }
  copy(x0, y0, x1, y1) {                                    // a part of the canvas as it is now, on a canvas kept for this
    const c = this.spare = this.spare || document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
    c.getContext('2d', {alpha: false}).drawImage(this.c, -x0, -y0); return c;
  }
  /* the map and what stands on it, without names. ox, oy: where the view's corner is on this canvas. lid: a finished layer instead of painting what stands on it */
  paint(ctx, ox = 0, oy = 0, lid = null) {
    this.ground1(ctx, ox, oy);
    if (lid) { if (opts.inside && this.o.region) drawRooms(this, ctx); lid(ctx); ctx.setTransform(this.d, 0, 0, this.d, 0, 0); } else if (this.dressed()) { this.hurry = !ox && this.o.region ? ROUGH : 0; this.spent = 0; this.things(ctx); this.hurry = 0; }      // see drawDots()
  }
  ground1(ctx, ox, oy) {                                    // what paint() begins with
    const k = this.s * this.d; ctx.setTransform(1, 0, 0, 1, ox, oy);
    if (ox && this.mv) ; else if (ox && this.exact(k)) this.slab(ctx, k, -ox); else { if (!this.o.region) drawPaper(this, ctx); else if (!ox) this.sky(ctx); this.ground(ctx, k, levelOf(k)); }
    ctx.setTransform(this.d, 0, 0, this.d, ox, oy);
  }
  tagsNow() { return heldTags(this, !!(this.pts.size || this.anim || this.easing)); }      // the names on the maps (draw.js)
  /* the names for the steps next to this one, while nothing else is to do: some milliseconds each, once */
  nextNames(k) {
    const m = this.maps[0], [lo, hi] = this.limits(), l = [...new Set([stepUp(k), stepDown(k), ...stepsBy(k)])].map(n => n / this.d).filter(s => s >= lo - 1e-9 && s <= hi + 1e-9 && s !== this.s);
    if (!this.o.region) return !opts.labels ? [] : [...l.map(s => () => { if (cur !== m || this.pts.size) return true; const t = tagsOf(m, s, this.turnOf, null, performance.now() + 3); return !!t && t.turn === this.turnOf; }), () => { if (cur === m && !this.pts.size) plainTags(m, this.turnOf, 0); }];
    if (!opts.names || !layered()) return []; const [x, y] = this.mid(), near = s => this.maps.filter(q => Math.abs(q.rx + q.pw / 2 - x) < this.w / 2 / s + q.pw / 2 && Math.abs(q.ry + q.ph / 2 - y) < this.h / 2 / s + q.ph / 2);
    const all = []; for (let n = floorStep(lo * this.d); n <= hi * this.d + 1e-6 && all.length < 12; n = stepsBy(n)[0]) if (n / this.d * CELL >= SHOW.exits) all.push(n / this.d);      // for every level what the names of places take: a pinch may run through all of them
    /* from further out also the step where the names of exits come, whatever is between: the first zoom there may be a fast one. Then the letters of all these names (inkSome()) */
    const first = all[0], off = q => Math.hypot(q.rx + q.pw / 2 - x, q.ry + q.ph / 2 - y), steps = [...whole(k) ? [[this.s, near(this.s / 1.5)]] : [], ...l.map(s => [s, near(s)]), ...first > this.s && !l.includes(first) ? [[first, near(first / 1.5).sort((a, b) => off(a) - off(b))]] : []].filter(q => q[0] * CELL >= SHOW.exits), ink = ([s, maps]) => { let t = null; return () => this.pts.size ? true : inkSome(t ||= maps.flatMap(m => inksOf(m, s)), this.d); };
    return steps.flatMap(([s, maps]) => maps.map(q => () => { if (this.pts.size) return true; const t = tagsOf(q, s, this.turnOf, placesTaken(this, s)(q), performance.now() + 3); return !!t && t.turn === this.turnOf; })).concat(steps.map(ink), this.maps.map(q => () => { if (this.pts.size) return true; plainTags(q, this.turnOf, LESS); return true; }), all.map(s => () => { if (!this.pts.size) placesTaken(this, s); return true; }));      // here a little further out too, for the next drag. Then plain places for all, for a zoom that is faster (someplace())
  }
  dressed() { return this.o.region || !onlyMap; }          // is there more to show than the picture of the map?
  things(ctx) { if (this.o.region) return drawRegionThings(this, ctx); drawLoops(this, ctx); drawMapOverlay(this, ctx); }
  /* behind the overworld: a little darker towards the bottom of the window, as on the front page (delta). It stays where it is while the map moves, so finished tiles have no background of their own */
  sky(ctx) {
    const {width: w, height: h} = this.c; if (!this.dusk || this.dusk.h !== h) this.dusk = {h, l: duskOf(h)};
    const l = this.covers(w, h); for (const [a, b, col] of this.dusk.l) {
      let x = 0; ctx.fillStyle = col; for (const q of l) if (q[1] <= a && q[3] >= b) { if (q[0] > x) ctx.fillRect(x, a, q[0] - x, b - a); if (q[2] > x) x = q[2]; } if (x < w) ctx.fillRect(x, a, w - x, b - a);
    }
  }
  /* what the maps cover of the window, [x0, y0, x1, y1] in canvas pixels, from left to right: sky() leaves out what is covered over the whole height of a stripe. Not finer than that, many small pieces cost more than they save. Only at a zoom step, where the edges of the maps are exactly those of ground(). One pixel less on each side */
  covers(w, h) {
    const k = this.s * this.d, l = this.cover || (this.cover = []), pool = this.covered8 || (this.covered8 = []); let n = 0; l.length = 0; if (G.between || !whole(k)) return l; const deep = levelOf(k) > 2;
    for (const m of this.maps) { if (deep && !m.out) continue; const x0 = Math.round((m.rx - this.x) * k), y0 = Math.round((m.ry - this.y) * k), x1 = Math.round((m.rx + m.pw - this.x) * k), y1 = Math.round((m.ry + m.ph - this.y) * k); if (x0 < w && y0 < h && x1 > 0 && y1 > 0) { const q = pool[n] || (pool[n] = [0, 0, 0, 0]); q[0] = x0 > 0 ? x0 + 1 : 0; q[1] = y0 > 0 ? y0 + 1 : 0; q[2] = x1 < w ? x1 - 1 : w; q[3] = y1 < h ? y1 - 1 : h; l[n++] = q; } }
    if (n > 40) l.length = 0; return l.sort((a, b) => a[0] - b[0]);
  }
  /* one canvas pixel is one pixel of the shrunk map */
  exact(k) { return k <= 1 && whole(k); }
  slab(ctx, k, edge) {                                      // the maps of a tile: this view is the tile with an edge around it. Same places as in ground()
    const level = levelOf(k); slab.px.fill(0); ctx.imageSmoothingEnabled = false;
    for (const m of this.maps) lay(m, level, Math.round((m.rx - this.x) * k) - edge, Math.round((m.ry - this.y) * k) - edge);
    slab.ctx.putImageData(slab.img, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(slab.ctx.canvas, 0, 0); ctx.setTransform(1, 0, 0, 1, -edge, -edge);
    if (level > 2 && this.inside) { const x = Math.round((this.X0 - this.x) * k) - edge, y = Math.round((this.Y0 - this.y) * k) - edge; ctx.setTransform(1, 0, 0, 1, x, y); drawEdges(ctx, this.maps, k, this.X0, this.Y0, Infinity, Infinity, this.d); ctx.setTransform(1, 0, 0, 1, -edge, -edge); }
  }
  ground(ctx, k, level) {
    const {s} = this, span = CHUNK << level;
    /* on the move, and until all are there in the frames right after it (settling), a frame makes only a few new pieces (BITE, PIECES, ROUGH ms of the script), the nearest to the middle of the window first (delta: they should not all come at once). For the others the same place stands in from the scale before, which hardly shows, or from the smallest picture of all maps, if it is there */
    const t0 = this.o.region && level < 3 && (this.pts.size || this.anim || this.easing || this.settling) ? performance.now() : 0, todo = [];
    ctx.imageSmoothingEnabled = !whole(k);                  // only on the way from one step to the next
    const all = this.o.region && level > 2 && world(level, false);
    if (all && this.inside) { const c = world(level, true), x = Math.round((this.X0 - this.x) * k), y = Math.round((this.Y0 - this.y) * k); ctx.drawImage(c, x, y, Math.round((this.X0 + this.W - this.x) * k) - x, Math.round((this.Y0 + this.H - this.y) * k) - y); }
    for (const m of this.maps) {
      if (all && !m.out) continue; const X = this.o.region ? m.rx : 0, Y = this.o.region ? m.ry : 0, ox = X - this.x, oy = Y - this.y;
      if (ox * s > this.w || oy * s > this.h || (ox + m.pw) * s < 0 || (oy + m.ph) * s < 0) continue; const R = this.mv && motion(m, level);
      for (let cy = Math.max(0, Math.floor(-oy / span)); cy * span < m.ph && (oy + cy * span) * s < this.h; cy++)
        for (let cx = Math.max(0, Math.floor(-ox / span)); cx * span < m.pw && (ox + cx * span) * s < this.w; cx++) {
          // worked out from the place on the overworld, a whole number: two maps side by side get the very same edge, with no gap and no line between them
          const x0 = Math.round((X + cx * span - this.x) * k), y0 = Math.round((Y + cy * span - this.y) * k);
          const x1 = Math.round((X + Math.min(m.pw, (cx + 1) * span) - this.x) * k), y1 = Math.round((Y + Math.min(m.ph, (cy + 1) * span) - this.y) * k);
          if (all) ctx.drawImage(all, X >> level, Y >> level, m.pw >> level, m.ph >> level, x0, y0, x1 - x0, y1 - y0);
          else { const q = {m, R, level, cx, cy, at: [x0, y0, x1, y1]}; if (t0 && !this.pieceReady(q)) todo.push(q); else this.pieceOn(ctx, q); }
        }
    }
    if (!todo.length) return; const {width: W, height: H} = this.c, mid = (a, b, n) => (Math.max(a, 0) + Math.min(b, n)) / 2 - n / 2, was = storeNow(); let made = 0;
    for (const q of todo) { const [x0, y0, x1, y1] = q.at; q.far = Math.hypot(mid(x0, x1, W), mid(y0, y1, H)); q.cost = dear(1, (Math.min(span, q.m.pw - q.cx * span) >> level) * (Math.min(span, q.m.ph - q.cy * span) >> level)) + (q.sheet ? dear(1, CHUNK * CHUNK) : 0); }
    for (const q of todo.sort((a, b) => a.far - b.far)) {
      const full = made && (made >= PIECES || madeSince(was) + q.cost > BITE || performance.now() - t0 > ROUGH); if (full && this.standIn(ctx, q)) { this.coarse = true; continue; }
      made++; this.pieceOn(ctx, q);
    }
    if (made) this.busy = true;
  }
  /* is there nothing to make for this piece? sheet: the pictures of the moving tiles are missing, and it needs them now */
  pieceReady(q) {
    const {m, R, level, cx, cy} = q, c = chunks.get(chunkKey(m, level, cx, cy, !!R && !ICE)); q.sheet = !!R && !chunks.has(sheetKey(m, R.K, level)) && R.turn(c && c.f || 0) !== R.turn(this.f); return !!c && !q.sheet;
  }
  pieceOn(ctx, q) {
    const {m, R, level, cx, cy, at: [x0, y0, x1, y1]} = q; ctx.drawImage(R && !ICE ? movingChunk(m, R, level, cx, cy, this.f) : chunk(m, level, cx, cy), x0, y0, x1 - x0, y1 - y0);
    if (R && ICE) { if (q.sheet) tileSheet(m, R.K, level); movesOn(ctx, q, this.f); }      // a picture cannot change: what moves is laid on the still one. The sheet also where nothing of this piece moves: pieceReady() waits for it, and the map would never come to rest
  }
  /* the same part of the map out of a canvas that is there: itself as it stood still, the scale before, one closer, the picture of all maps. Gives whether there was one */
  standIn(ctx, {m, level, cx, cy, at: [x0, y0, x1, y1]}) {
    const span = CHUNK << level, w = Math.min(span, m.pw - cx * span), h = Math.min(span, m.ph - cy * span), on = ctx.imageSmoothingEnabled, here = (l, x, y) => chunks.get(chunkKey(m, l, x, y)) || chunks.get(chunkKey(m, l, x, y, true));
    const lay = (c, x, y, W, H, a = x0, b = y0, e = x1, f = y1) => ctx.drawImage(c, x, y, W, H, a, b, e - a, f - b); ctx.imageSmoothingEnabled = true;
    try {
      const same = here(level, cx, cy); if (same) { lay(same, 0, 0, w >> level, h >> level); return true; }
      for (const l of [level + 1, level + 2]) { const n = l - level, c = l < 4 && here(l, cx >> n, cy >> n); if (c) { lay(c, (cx * span >> l) % CHUNK, (cy * span >> l) % CHUNK, w >> l, h >> l); return true; } }
      if (level) {
        const half = span / 2, l = []; for (let j = 0; j * half < h; j++) for (let i = 0; i * half < w; i++) l.push([here(level - 1, cx * 2 + i, cy * 2 + j), i * half, j * half]);
        if (l.every(q => q[0])) { const X = n => x0 + Math.round((x1 - x0) * n / w), Y = n => y0 + Math.round((y1 - y0) * n / h); for (const [c, i, j] of l) { const W = Math.min(half, w - i), H = Math.min(half, h - j); lay(c, 0, 0, W >> level - 1, H >> level - 1, X(i), Y(j), X(i + W), Y(j + H)); } return true; }
      }
      const L = [3, 4].find(n => chunks.has(worldKey(n, !m.out))); if (!L) return false; const X = m.rx - (m.out ? 0 : region.X0) + cx * span, Y = m.ry - (m.out ? 0 : region.Y0) + cy * span;
      lay(chunks.get(worldKey(L, !m.out)), X >> L, Y >> L, w >> L, h >> L); return true;
    } finally { ctx.imageSmoothingEnabled = on; }
  }
  /* go(cx, cy, x, y) for each chunk of a map in the window; x, y: where it starts on the canvas, as in ground() */
  eachChunk(m, k, level, go) {
    const {s} = this, span = CHUNK << level, X = this.o.region ? m.rx : 0, Y = this.o.region ? m.ry : 0, ox = X - this.x, oy = Y - this.y;
    for (let cy = Math.max(0, Math.floor(-oy / span)); cy * span < m.ph && (oy + cy * span) * s < this.h; cy++)
      for (let cx = Math.max(0, Math.floor(-ox / span)); cx * span < m.pw && (ox + cx * span) * s < this.w; cx++) go(cx, cy, Math.round((X + cx * span - this.x) * k), Math.round((Y + cy * span - this.y) * k));
  }

  /* ---------- everything on the overworld: finished tiles ----------
     With everything shown a frame has thousands of dots and frames, and while panning they are the same as in the frame before. So map and overlay
     are kept together in tiles of TILE x TILE canvas pixels (none where there is only background), in the same store and under the same limit as the chunks. Names and glow are drawn over them.
     `hold` is what the tiles were made for: the scale, and the part of a pixel by which the view's corner is off (x, y). It stays the same during a pan, or no
     tile would fit twice: the map moves by whole pixels anyway, and so everything on it moves along with it. center() and a new scale start over.
     From 12 px a tile on there is little in the window, and all is painted at rest. But in a drag that little was made anew in every frame, two thirds of the garbage of a frame: while a finger moves the map, or it glides, what stands on the ground comes out of tiles there too (bed()); they are made while it rests, and hold no ground. */
  tiling() { return this.o.region && opts.all && CELL * this.s < 12 || this.stirs && this.roomy(this.s * this.d); }
  roomy(k) { return this.o.region && opts.all && !mouse.matches && !!this.grain && whole(k) && CELL * this.s >= 12 && CELL * this.s < 24; }
  /* what the tiles are made for, now. Gives false where they have to be made anew */
  bed(k) {
    let h = this.hold; const over = this.mv || CELL * this.s >= 12; if (h && h.k === k && !this.stale && h.mv === over) return true;
    const px = this.x * k, py = this.y * k, at = h && h.k === k ? [h.x, h.y] : [px - Math.floor(px), py - Math.floor(py)];
    this.dropTiles(); this.hold = {k, x: at[0], y: at[1], X: 0, Y: 0, mv: over, fresh: true, begun: false, pic: null, used: new Map()}; return false;      // mv: over moving tiles the ground is painted in every frame, and the finished tiles hold only what lies on it
  }
  /* whole pixels from the overworld's corner to the window's, so that the map lies exactly where it would without tiles */
  bedAt(k) { const h = this.hold; h.X = Math.round(-h.x) - Math.round(-this.x * k); h.Y = Math.round(-h.y) - Math.round(-this.y * k); if (!this.stirs) this.pass(); }
  dropTiles() {
    this.stale = false; if (!this.hold) return;
    for (const [key, c] of chunks) if (key.startsWith('tile|')) { chunks.delete(key); if (!spare(c)) { chunkPx -= TILE * TILE; bin(c); } }
    this.pass(); this.hold = null;
  }
  onTiles(k) {
    const {ctx, c} = this; this.bed(k); this.bedAt(k); const h = this.hold, {X, Y} = h; this.x = (X + h.x) / k; this.y = (Y + h.y) / k;
    const fresh = h.fresh; h.fresh = false; if (fresh && !(this.stirs && this.grain)) return this.paint(ctx);      // while zooming
    const l = this.tilesIn(0, 0, 0, 0); let n = lacking(l); if (!this.stirs && n > (CELL * this.s < 12 ? 3 : 0)) return this.paint(ctx);      // at rest, until ahead() has made them
    if (this.stirs) { if (n) n = this.fill(l, k, n); else this.pass(true); } const {pic} = h;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; this.sky(ctx); if (h.mv || n && this.stirs) { this.ground(ctx, k, levelOf(k)); ctx.imageSmoothingEnabled = false; if (this.mv && !(n && this.stirs)) this.stamps = l; }
    if (pic && opts.inside) { ctx.save(); ctx.beginPath(); for (const [i, j, key] of l) if (!chunks.has(key)) ctx.rect(i * TILE - X, j * TILE - Y, TILE, TILE); ctx.clip(); ctx.setTransform(this.d, 0, 0, this.d, 0, 0); drawRooms(this, ctx); ctx.restore(); }      // on the finished tiles they are already, and they are half see-through
    for (const [i, j, key] of l) {
      const x = i * TILE - X, y = j * TILE - Y; if (this.stirs && !chunks.has(key)) { if (pic) this.standing(ctx, pic, k, x, y); continue; }
      const t = this.tile(i, j, key); ctx.drawImage(t, x, y);
      for (const [a, b, r] of t.glow) if (a + x > -CELL * k && b + y > -CELL * k && a + x < c.width + CELL * k && b + y < c.height + CELL * k) this.glow.push([(a + x) / this.d, (b + y) / this.d, r]);
    }
  }
  /* A frame on the move in which tiles are missing (as long as it painted everything instead, a drag right after a zoom had 15 frames a second on an iPad). Where the map was in view when the move began, a picture of what stood on it is laid down (h.pic): the one the flight has left, or else painted once. What has come in since is made here for some ms (ROUGH), nearly always ahead() has done that. What is still missing shows the bare ground until a frame soon after. Gives how many are missing */
  fill(l, k, n) {
    if (n > 3) penAfter(this, this.ctx); const h = this.hold, t0 = performance.now(); if (!h.begun) { h.begun = true; if (n > 3) { h.pic = (this.pics || []).find(q => !q.work && this.castRoom(q, this) > -.002) || null; if (!h.pic) { h.pic = this.castPicture(this, 0); h.own = true; } } else { for (const q of l) this.tile(...q); return 0; } }
    for (const q of this.urgent(l, k)) { if (this.stoodIn(q, k)) continue; const work = this.tileStep(...q); let more = true; while (more && performance.now() - t0 < ROUGH) more = work.next(); if (more) break; n--; }
    if (!n) this.pass(true); return n;
  }
  /* no stand-in is needed any more. begun: in this move */
  pass(begun = false) { const h = this.hold; if (!h) return; if (h.pic && h.own) bin(h.pic.c); h.pic = null; h.own = false; h.begun = begun; }
  /* is all that the window shows of this tile on the picture that stands in? left ...: the same for a window so much larger, as in tilesIn() */
  stoodIn([i, j], k, left = 0, top = 0, right = 0, bottom = 0) {
    const {pic: q, X, Y} = this.hold; if (!q || q.c.width < 2) return false; const x = i * TILE - X, y = j * TILE - Y, a = Math.round((q.x - this.x) * k), b = Math.round((q.y - this.y) * k);
    return Math.max(x, -left) >= a && Math.max(y, -top) >= b && Math.min(x + TILE, this.c.width + right) <= a + q.w && Math.min(y + TILE, this.c.height + bottom) <= b + q.h;
  }
  standing(ctx, q, k, x, y) {
    if (q.c.width < 2) return;
    const a = Math.round((q.x - this.x) * k), b = Math.round((q.y - this.y) * k), x0 = Math.max(x, a, 0), y0 = Math.max(y, b, 0), x1 = Math.min(x + TILE, a + q.w, this.c.width), y1 = Math.min(y + TILE, b + q.h, this.c.height); if (x1 <= x0 || y1 <= y0) return;
    ctx.drawImage(q.c, x0 - a, y0 - b, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); for (const [X, Y, r] of q.glow) { const u = (X - this.x) * k, v = (Y - this.y) * k; if (u >= x && v >= y && u < x + TILE && v < y + TILE) this.glow.push([u / this.d, v / this.d, r]); }
  }
  /* missing ones in the order in which they are needed: the one that is begun, those nothing stands in for, the others */
  urgent(l, k, ...more) { const rank = q => this.making && this.making.key === q[2] ? 0 : this.stoodIn(q, k, ...more) ? 2 : 1; return l.filter(q => !chunks.has(q[2])).sort((a, b) => rank(a) - rank(b)); }
  /* the tiles under the window, and under so many canvas pixels more on each side, without empty ones */
  tilesIn(left, top, right, bottom) {
    const h = this.hold, {X, Y} = h, i0 = Math.floor((X - left) / TILE), j0 = Math.floor((Y - top) / TILE), i1 = Math.ceil((X + this.c.width + right) / TILE), j1 = Math.ceil((Y + this.c.height + bottom) / TILE), own = !left && !top && !right && !bottom, n = h.near; if (own && n && n.i0 === i0 && n.j0 === j0 && n.i1 === i1 && n.j1 === j1) return n.l;      // in a drag mostly the same as in the frame before
    const l = []; if (own) h.near = {i0, j0, i1, j1, l};
    for (let j = Math.floor((Y - top) / TILE); j * TILE < Y + this.c.height + bottom; j++) for (let i = Math.floor((X - left) / TILE); i * TILE < X + this.c.width + right; i++) if (this.inUse(i, j)) l.push([i, j, tileKey(i, j)]);
    return l;
  }
  /* is there a map near this tile, a frame, or a line? */
  inUse(i, j) {
    const {used} = this.hold, key = i + '|' + j; if (used.has(key)) return used.get(key);
    const {v} = this.part(i * TILE, j * TILE, TILE, TILE), X = v.x + v.w / v.s, Y = v.y + v.h / v.s, meets = (x0, y0, x1, y1) => x0 < X && y0 < Y && x1 > v.x && y1 > v.y;
    const yes = this.maps.some(m => meets(m.rx, m.ry, m.rx + m.pw, m.ry + m.ph)) || (opts.inside ? G.frames.some(([x, y, w, h]) => meets(x, y, x + w, y + h)) || linesOf().some(l => crosses(l, v.x, v.y, X, Y)) : tiesOf().some(l => crosses(l, v.x, v.y, X, Y)));
    used.set(key, yes); return yes;
  }
  tile(i, j, key = tileKey(i, j)) {
    const c = chunks.get(key);
    if (c) { chunks.delete(key); chunks.set(key, c); return c; }
    for (const work = this.tileStep(i, j, key); work.next();) ; return chunks.get(key);
  }
  /* a tile in pieces, for ahead(): the picture of the maps first, then map by map what stands on them. One whole tile took 2 frames' time, always when something new was about to come in (delta: hitches "when things appear"). next() gives whether there is more to do; the one tile under way is kept, and a frame that needs it right now ends it */
  tileStep(i, j, key = tileKey(i, j)) {
    const had = this.making; if (had && had.key === key && had.hold === this.hold) return had; if (had) { if (spare(had.c)) chunkPx += TILE * TILE; else had.c.width = had.c.height = 0; }      // one that was begun and is not wanted any more
    const c = newTile(this.c.width, this.c.height, this.hold.mv), ctx = c.getContext('2d'), {v, edge} = this.part(i * TILE, j * TILE, TILE, TILE); ctx.lineJoin = this.ctx.lineJoin; ctx.lineCap = this.ctx.lineCap; let work = null;
    return this.making = {key, c, hold: this.hold, next: () => {
      if (!work) { v.ground1(ctx, -edge, -edge); work = regionWork(v, ctx); if (opts.inside) drawRooms(v, ctx); return true; }
      if (!work.next().done) return true;
      const t = frozen(c); t.glow = v.glow.map(([x, y, r]) => [x * this.d - edge, y * this.d - edge, r]).filter(([x, y]) => x >= 0 && y >= 0 && x < TILE && y < TILE); this.making = null; chunks.set(key, t); chunkPx += TILE * TILE; return false;
    }};
  }
  /* this view, but showing only w x h canvas pixels from x, y on, and an edge around them for what reaches in from outside */
  part(x, y, w, h) {
    const {d, hold} = this, edge = Math.ceil(48 * d), far = this.far();      // of the window, not of the part
    return {edge, v: Object.assign(Object.create(this), {far: () => far, mv: hold.mv, x: (x - edge + hold.x) / hold.k, y: (y - edge + hold.y) / hold.k, w: (w + 2 * edge) / d, h: (h + 2 * edge) / d, glow: []})};
  }
  /* Build what the next frames will need between frames, nearest first, so that it does not hold them up: outside the window on the side a moving map
     is heading for; during a zoom the chunks of the step it is heading for; at rest all round, then the steps above and below.
     Each list is made once per frame, so a full cache cannot keep this going. */
  ahead(level, k) {
    const {x, y, drawn: was, hold} = this, game = G, zooms = was && was.k !== k, moves = was && !zooms && (was.x !== x || was.y !== y);
    this.drawn = {x, y, k}; clearTimeout(this.later); if (this.coarse) return;      // the next frame goes on with what it lacks itself
    const names = (dx, dy) => this.namesAhead(dx, dy), near = (dx, dy) => hold ? [...hold.mv && (dx || dy) ? this.missing(level, CHUNK / 2 / k, dx, dy) : [], ...this.missingTiles(moves ? clamp(Math.hypot(x - was.x, y - was.y) * k * 16, CHUNK / 2, CHUNK) : CHUNK / 2, dx, dy)] : this.missing(level, CHUNK / 2 / k, dx, dy);
    const bite = moves ? clamp(Math.hypot(x - was.x, y - was.y) * k * .2, 3, 9) : 3;      // ms: the faster the map goes, the more comes in with every frame. What is not ready in time costs the frame itself a whole painting, twice as much
    const after = (wait, list, next) => { this.later = setTimeout(() => {
      let l; const build = () => {
        if (G !== game || this.hold !== hold || this.stale || this.o.hidden && this.o.hidden()) return;
        l = l || list(); const t = performance.now(), was = storeNow(); while (l.length && performance.now() - t < bite && madeSince(was) < BITE / 2) { const r = l[0](); if (r === false) continue; if (r === 0) break; l.shift(); if (r && r.getContext) warm(r); }      // false: not finished yet; 0: nor is it, and enough for now
        const dear = madeSince(was) > 1; trimChunks(); if (l.length) this.later = setTimeout(build, dear ? 16 : 8); else if (next) next();
      };
      build();
    }, wait); };
    const rest = () => after(150, () => [...near(0, 0), ...(hold ? this.missing(level, CHUNK / 2 / k, 0, 0) : []), ...this.nextStep(k, true), ...this.nextStep(k, false), ...this.nextNames(k), ...this.nextSheets(k), ...this.otherColors(level)], () => after(500, () => this.nextPictures ? this.nextPictures(k) : []));
    moves ? after(0, () => [...names(x - was.x, y - was.y), ...near(x - was.x, y - was.y)], rest) : zooms ? after(0, () => this.nextStep(k, k > was.k, false), rest) : rest();
  }
  /* while the map moves: the names of the maps that come in next, arranged between the frames, up to 24 frames before they are seen (half a window at least). Until now the frame in which a map came in did that itself, up to five maps in one */
  namesAhead(dx, dy) {
    if (!this.o.region || !opts.names || !layered() || CELL * this.s < SHOW.exits) return []; const s = stepAt(this.s, this.d), w = this.w / this.s, h = this.h / this.s, X = dx ? Math.sign(dx) * Math.max(w / 2, Math.min(w * 1.5, Math.abs(dx) * 24)) : 0, Y = dy ? Math.sign(dy) * Math.max(h / 2, Math.min(h * 1.5, Math.abs(dy) * 24)) : 0, l = [];
    const x0 = this.x + Math.min(0, X), y0 = this.y + Math.min(0, Y), x1 = this.x + w + Math.max(0, X), y1 = this.y + h + Math.max(0, Y), mx = this.x + w / 2, my = this.y + h / 2;
    for (const m of this.maps) if (m.rx <= x1 && m.ry <= y1 && m.rx + m.pw >= x0 && m.ry + m.ph >= y0) { const by = tagStore2.get(m.m), t = by && by.get(s); if (!t || t.turn !== this.turnOf) l.push([Math.max(Math.abs(m.rx + m.pw / 2 - mx) - (w + m.pw) / 2, Math.abs(m.ry + m.ph / 2 - my) - (h + m.ph) / 2), m]); }
    return l.sort((a, b) => a[0] - b[0]).map(([, m]) => () => { const t = tagsOf(m, s, this.turnOf, placesTaken(this, s)(m), performance.now() + 2); return t && t.turn === this.turnOf ? true : 0; });
  }
  /* the tiles of the maps in the window in the other palettes, for a tap on one of those */
  otherColors(level) {
    if (!this.o.region || !level || G.crystal || G.between) return []; const as = (c, m) => () => { const was = scheme; scheme = c; try { blockPixels(m.t, palKey(m), level); } finally { scheme = was; } return true; };
    return ['gray', 'green', 'sgb', 'gbc'].filter(c => c !== scheme && G.palettes[c]).flatMap(c => this.maps.filter(m => inWindow(this, m)).map(m => as(c, m)));
  }
  /* this view around the same middle at another scale */
  at(s) { const [x, y] = this.mid(), [t, r, b, l] = this.pad(); return Object.assign(Object.create(this), {s, x: x - (l + (this.w - l - r) / 2) / s, y: y - (t + (this.h - t - b) / 2) / s}); }
  /* the chunks a zoom from here needs next. Zooming in, they are first drawn at 1.41 times this scale (see levelOf), out, at the next step seen whole */
  nextStep(k, closer, sheets = true) {
    const to = closer ? k * 1.415 : Math.max(stepDown(k), this.floor() * this.d);
    return this.missing.call(this.at(to / this.d), levelOf(to), 0, 0, 0, sheets);
  }
  /* the sheets of moving tiles of the maps in the window, for 1:1, from as far out as their names come: at rest only. In the middle of a zoom they were the dearest thing of the very frame in which the names begin */
  nextSheets(k) {
    if (!this.o.region || !opts.world || calm.matches || beats.held === 0 || k >= 1 || k < .25) return []; const [x, y] = this.mid(), had = new Set(), l = [];
    for (const m of this.maps.filter(m => inWindow(this, m)).sort((a, b) => Math.hypot(a.rx + a.pw / 2 - x, a.ry + a.ph / 2 - y) - Math.hypot(b.rx + b.pw / 2 - x, b.ry + b.ph / 2 - y))) l.push(() => { const R = had.size < 8 && motion(m, 0), key = R && sheetKey(m, R.K, 0); if (!R || had.has(key) || (had.add(key), chunks.has(key))) return true; return tileSheet(m, R.K, 0); });
    return l;
  }
  /* chunks not built yet within `room` map pixels of the window, leaving out the side that dx, dy move away from */
  missing(level, room, dx, dy, sheets = true) {
    if (this.o.region && level > 2) return (this.inside ? [false, true] : [false]).filter(q => !chunks.has(worldKey(level, q))).map(q => () => world(level, q));
    const span = CHUNK << level, x0 = this.x, y0 = this.y, x1 = x0 + this.w / this.s, y1 = y0 + this.h / this.s, l = [], mv = this.moving();
    const left = x0 - (dx > 0 ? 0 : room), right = x1 + (dx < 0 ? 0 : room), top = y0 - (dy > 0 ? 0 : room), bottom = y1 + (dy < 0 ? 0 : room);
    for (const m of this.maps) {
      const ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0; if (ox > right || oy > bottom || ox + m.pw < left || oy + m.ph < top) continue;
      const R = mv && motion(m, level), own = !!R && !ICE; if (R && sheets && !chunks.has(sheetKey(m, R.K, level))) l.push([-1e9, () => tileSheet(m, R.K, level)]);
      for (let cy = Math.max(0, Math.floor((top - oy) / span)); cy * span < Math.min(m.ph, bottom - oy); cy++)
        for (let cx = Math.max(0, Math.floor((left - ox) / span)); cx * span < Math.min(m.pw, right - ox); cx++) {
          const a = ox + cx * span, b = oy + cy * span;
          if (!chunks.has(chunkKey(m, level, cx, cy, own))) l.push([Math.max(a - x1, x0 - a - span, b - y1, y0 - b - span), () => { const c = chunk(m, level, cx, cy, own); return own ? true : c; }]);      // one that moves is painted on again
        }
    }
    return l.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  }
  /* the same for tiles: those under the window first, unless something stands in for them */
  missingTiles(room, dx, dy) {
    const more = [dx > 0 ? 0 : room, dy > 0 ? 0 : room, dx < 0 ? 0 : room, dy < 0 ? 0 : room], near = this.tilesIn(0, 0, 0, 0), far = this.tilesIn(...more).filter(([i, j]) => !near.some(q => q[0] === i && q[1] === j));
    const k = this.s * this.d, now = this.urgent(near, k, ...more), cut = now.findIndex(q => this.stoodIn(q, k, ...more)), at = cut < 0 ? now.length : cut;      // those that soon reach beyond it first
    return [...now.slice(0, at), ...far, ...now.slice(at)].filter(q => !chunks.has(q[2])).map(q => () => !chunks.has(q[2]) && this.tileStep(...q).next() ? false : chunks.get(q[2]) || true);
  }
  /* The red glow behind missable signs has its own canvas on top. It is painted only when the map is; the throbbing is a CSS animation of that
     canvas's opacity, so a map at rest costs no drawing. The sign's own shape is cut out of the glow. The canvas is only as large as the signs need,
     in steps of 128 px, and moves with them: one as large as the window doubles the time of a frame in WebKit. Not where the map's canvas ends between
     two CSS pixels (375 px wide at a density of 1.5): browsers squeeze it by one screen pixel there, and only a canvas of the same size stays exactly on it. */
  drawGlow() {
    let g = this.g2; const {c, d, glow} = this;
    if (!glow.length) { if (g) g.canvas.hidden = true; return; }
    if (!g) { const e = document.createElement('canvas'); e.className = 'glow'; e.setAttribute('aria-hidden', 'true'); c.after(e); g = this.g2 = e.getContext('2d'); }
    const e = g.canvas, some = evenly(d), free = !!some && !!(this.pts.size || this.anim || this.easing), n = !free && (c.width / d % 1 || c.height / d % 1) ? 0 : some, step = n && Math.ceil(128 / n) * n, fit = (size, i) => {      // where it starts and how long it is, in canvas pixels
      if (!n) return [0, size]; if (free) size = Infinity;
      const from = Math.max(free ? -Infinity : 0, Math.floor(Math.min(...glow.map(q => q[i] - 2.3 * q[2])) * d / n) * n), to = Math.min(size, Math.max(...glow.map(q => q[i] + 2.3 * q[2])) * d);
      return [from, Math.max(1, Math.ceil((to - from) / step)) * step];
    };
    // while the map only moves, the finished layer moves with it, by whole canvas pixels: drawing it again took longer than the rest of the frame. At rest it is made for the window
    const X = this.x * this.s * d, Y = this.y * this.s * d, key = q => Math.round(q[0] * d + X) + ',' + Math.round(q[1] * d + Y), was = this.glowAt;
    if (free && was && was.s === this.s && was.d === d && !e.hidden && glow.every(q => was.has.has(key(q)))) { e.style.transform = `translate(${Math.round(was.x - X) / d}px,${Math.round(was.y - Y) / d}px)`; return; }
    // while the scale changes the finished layer is stretched with the map, by a quarter at most, as long as no other sign has come and each is within 2.5 pixels of where it belongs
    if (free && was && was.s !== this.s && was.d === d && !e.hidden) {
      const z = this.s / was.s, off = [this.x, this.y]; let n = 0; const fits = q => { for (; n < was.l.length; n++) { const p = was.l[n]; if (Math.hypot((p[0] - off[0]) * this.s - q[0], (p[1] - off[1]) * this.s - q[1]) < 2.5 && Math.abs(p[2] * z / q[2] - 1) < .25) { n++; return true; } } return false; };
      if (z < 1.25 && z > .8 && glow.every(fits)) { e.style.transform = `translate(${(was.x * z - X) / d}px,${(was.y * z - Y) / d}px) scale(${z})`; return; }
    }
    let [x0, w] = fit(c.width, 0), [y0, h] = fit(c.height, 1); if (free) { if (e.width > w && e.width <= w * 2) w = e.width; if (e.height > h && e.height <= h * 2) h = e.height; }      // on the move no smaller canvas is made when a sign has gone
    e.hidden = false; this.glowAt = free ? {s: this.s, d, x: x0 + X, y: y0 + Y, has: new Set(glow.map(key)), l: glow.map(q => [this.x + q[0] / this.s, this.y + q[1] / this.s, q[2]])} : null;
    if (e.width !== w || e.height !== h) { e.width = w; e.height = h; }
    e.style.width = w / d + 'px'; e.style.height = h / d + 'px'; e.style.left = c.offsetLeft + 'px'; e.style.top = c.offsetTop + 'px'; e.style.transform = `translate(${Math.round(x0 / d)}px,${Math.round(y0 / d)}px)`;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    const at = ([x, y, r]) => { const k = r * d / 10; g.setTransform(k, 0, 0, k, x * d - x0, y * d - y0); };
    for (const q of glow) { at(q); g.drawImage(glowDot(), -22, -22, 44, 44); }
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 5; g.lineJoin = 'round';
    for (const q of glow) { at(q); g.stroke(missPath.gone[0]); g.fill(missPath.gone[0]); }
    g.globalCompositeOperation = 'source-over';
  }
}
