/* shinxmap, 3 of 11: map pixels, zoom steps and the View class, one pannable canvas. There are two: the region and the open map. */
'use strict';
/* ---------- pixels: blocks -> chunks, at full size and shrunk by 2, 4, 8 and 16 ---------- */
/* a Game Boy Color gives Red and Blue one palette each, picked by its boot ROM */
const palKey = m => scheme === 'sgb' ? m.sgb : scheme === 'gbc' ? G.game === 'red' ? 'RED' : m.gbc : m.nite ? 'NITE' : 'ALL';

/* a palette as canvas pixels: one number per color index */
const inks = pal => Uint32Array.from(G.palettes[scheme][pal], h => 0xff000000 | parseInt(h.substr(4, 2), 16) << 16 | parseInt(h.substr(2, 2), 16) << 8 | parseInt(h.substr(0, 2), 16));
/* every block of a tileset shrunk by 2 to the power of level, each pixel the average of those it stands for */
function blockPixels(ts, pal, level) {
  const t = G.tilesets[ts], key = scheme + pal + level;
  if (t.lv[key]) return t.lv[key];
  const ink = inks(pal), mask = ink.length - 1, px = tilePixels(t), size = 32 >> level, f = 1 << level, half = f * f / 2, out = new Uint32Array(t.n * size * size);
  for (let b = 0, o = 0; b < t.n; b++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, l = 0;
    for (let j = 0, q = b * 1024 + y * f * 32 + x * f; j < f; j++, q += 32) for (let i = 0; i < f; i++) {
      const c = ink[px[q + i] & mask]; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255;
    }
    out[o++] = 0xff000000 | (l + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;
  }
  return t.lv[key] = out;
}

/* Berry and Apricorn trees (gen 2) are sprites in the game, all with this one picture: gfx/sprites/fruit_tree, 4 pixels to a byte, index 0 lets the ground through.
   Colors: PAL_OW_TREE by day, where all of them stand; without color the game shows the indexes 1, 2, 3 as the shades 0, 1, 3 (OBP0) */
const FRUIT = GEN2 ? bytes('wN/3A/BxHA8cv/40bMfHOXCWlg1sRVU5m1Wl4VtBpuVrQVXprFaVOvCqqg8Avr8AAOAPAEDlXwFQvX8FQOVbAQ==') : null, FRUIT_GBC = [0, 0xff08ce63, 0xff007329, 0xff393939];
function plant(m, level, x0, y0, w, h) {                       // x0, y0, w, h: the part of the map in this chunk, in map pixels
  if (!m.xt.some(q => q[0] === 'tree')) return;
  const t = G.tilesets[m.t], px = tilePixels(t), ink = inks(palKey(m)), mask = ink.length - 1, leaf = scheme === 'gbc' ? FRUIT_GBC : [0, ink[0], ink[1], ink[3]], f = 1 << level, half = f * f / 2;
  for (const [k, tx, ty] of m.xt) {
    const X = tx * CELL, Y = ty * CELL; if (k !== 'tree' || X < x0 || Y < y0 || X >= x0 + w || Y >= y0 + h) continue;
    const under = m.blk[(Y >> 5) * m.w + (X >> 5)] * 1024 + (Y & 31) * 32 + (X & 31);
    for (let y = 0; y < CELL; y += f) for (let x = 0; x < CELL; x += f) {
      let r = 0, g = 0, l = 0;
      for (let j = y; j < y + f; j++) for (let i = x; i < x + f; i++) {
        const q = j * CELL + i, s = FRUIT[q >> 2] >> 2 * (q & 3) & 3, c = s ? leaf[s] : ink[px[under + j * 32 + i] & mask]; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255;
      }
      sketch.px[((Y - y0 + y) >> level) * CHUNK + ((X - x0 + x) >> level)] = 0xff000000 | (l + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level;
    }
  }
}

const chunks = new Map();
let chunkPx = 0;
const sketch = {img: new ImageData(CHUNK, CHUNK)}; sketch.px = new Uint32Array(sketch.img.data.buffer);      // every chunk is put together here
const TILE = 256, tileKey = (i, j) => `tile|${i}|${j}`;                  // see View.tile()
const levelOf = k => clamp(Math.round(-Math.log2(k)), 0, 4);
const chunkKey = (m, level, cx, cy) => `${G.key}|${scheme}|${palKey(m)}|${m.id}|${level}|${cx}|${cy}`;
function chunk(m, level, cx, cy) {
  const key = chunkKey(m, level, cx, cy);
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const size = 32 >> level, per = CHUNK / size, x0 = cx * per, y0 = cy * per;
  const w = Math.min(per, m.w - x0), h = Math.min(per, m.h - y0), W = w * size;
  c = document.createElement('canvas'); c.width = W; c.height = h * size;
  const ctx = c.getContext('2d', {alpha: false}), dst = sketch.px, at = (bx, by) => m.blk[(y0 + by) * m.w + x0 + bx] * size * size;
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
  ctx.putImageData(sketch.img, 0, 0, 0, 0, W, h * size);
  chunks.set(key, c); chunkPx += W * h * size;
  return c;
}
function trimChunks() {                                     // after a frame, drop least recently used canvases
  for (const [k, c] of chunks) {
    if (chunkPx <= CACHE_PX) break;
    chunkPx -= c.width * c.height; c.width = c.height = 0; chunks.delete(k);
  }
}

/* canvas pixels per CSS pixel. Dense screens (2x, 3x) get half of what they could show, unless "Retina resolution" is on: a quarter of the pixels to draw */
const dense = () => (window.devicePixelRatio || 1) >= 2;
/* real pixels per CSS pixel. Safari on iPhone keeps devicePixelRatio at 3 whatever page zoom is set, but the page gets wider or narrower */
function pageZoom() {   // Safari's aA zoom on iPhone, which devicePixelRatio leaves out. clientWidth, because innerWidth also shrinks when the page is pinched
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight;
  if (!/iPhone/.test(navigator.userAgent) || !w) return 1;
  const side = w > h ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height), z = side / w;
  return [.5, .75, .85, 1, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3].find(q => Math.abs(z / q - 1) < .01) || (z > .4 && z < 3.1 ? z : 1);   // Safari's own steps: the width is rounded
}
function realRatio() {
  const r = (window.devicePixelRatio || 1) * pageZoom();
  return r > 4 ? r / 2 : r;
}
const density = () => { const r = realRatio(); return dense() && !opts.hd ? r / 2 : r; };

/* zoom steps, in canvas pixels per map pixel: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Every rest position is one of them, so map pixels are always even. */
const whole = k => k >= 1 ? Math.abs(k - Math.round(k)) < 1e-6 : [2, 4, 8, 16].some(n => Math.abs(k * n - 1) < 1e-6);
const floorStep = k => k >= 1 ? Math.floor(k + 1e-6) : Math.max(1 / 16, 2 ** Math.floor(Math.log2(k) + 1e-6));
const nearest = k => { const a = floorStep(k), b = a >= 1 ? a + 1 : a * 2; return k / a < b / k ? a : b; };
const stepUp = k => { if (k < 1 / 16 - 1e-6) return 1 / 16; const a = floorStep(k); return a < 1 ? a * 2 : Math.max(a + 1, Math.round(a * 1.5)); };
const stepDown = k => { const a = floorStep(k); return a < k - 1e-6 ? a : a <= 1 ? Math.max(1 / 16, a / 2) : Math.min(a - 1, Math.round(a / 1.5)); };

/* ---------- a pannable, zoomable canvas; used by the region and by the modal ---------- */
let glowImg = null;
function glowDot() {
  if (glowImg) return glowImg;
  const c = glowImg = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 120;
  const g = x.createRadialGradient(60, 60, 14, 60, 60, 60); g.addColorStop(0, 'rgba(255,20,40,1)'); g.addColorStop(.45, 'rgba(255,20,40,.75)'); g.addColorStop(1, 'rgba(255,20,40,0)');
  x.fillStyle = g; x.fillRect(0, 0, 120, 120); return c;
}
/* how many canvas pixels make a whole number of CSS pixels: 3 at a density of 1.5. Browsers only place an element exactly on such a spot. 0: none */
const evenly = d => { for (let n = 1; n <= 128; n++) if (Math.abs(n / d - Math.round(n / d)) < 1e-6) return n; return 0; };
class View {
  constructor(canvas, opt) {
    this.c = canvas; this.ctx = canvas.getContext('2d', {alpha: false}); this.o = opt;
    this.x = this.y = 0; this.s = 1; this.w = this.h = 0; this.maps = []; this.marks = [];
    this.fitted = false;                                    // after the Fit button: the exact scale at which everything fits, the one rest between two steps
    this.W = this.H = 1; this.pts = new Map(); this.hover = null; this.press = null; this.v = null; this.time = 0; this.drawn = null; this.hold = null; this.stale = false;
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => this.up(e, t));
    canvas.addEventListener('pointerleave', () => this.setHover(null));
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // Safari sends a click after the finger lifts; by then a sheet may be under it. Stop it here, and see ghost guard below.
    canvas.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, {passive: false});
    canvas.addEventListener('wheel', e => {
      if (opt.wheelNeedsCtrl && opt.wheelNeedsCtrl() && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); this.stop();
      const t = performance.now(), turn = -clamp(e.deltaY * (e.deltaMode ? 40 : 1), -120, 120) * (e.ctrlKey ? .01 : .0022), w = this.turn || {};
      const sum = t - w.t < 250 && w.sum * turn > 0 ? w.sum + turn : turn; this.turn = {t, sum, last: w.last || 0};
      if (Math.abs(sum) > .2 && t - this.turn.last > 110) { this.turn.sum = 0; this.turn.last = t; this.step(e.offsetX, e.offsetY, sum); }
    }, {passive: false});
  }
  resize(w, h) {
    const d = density();
    if (!w || !h) return;
    if (w !== this.w || h !== this.h || d !== this.d) {
      this.w = w; this.h = h; this.d = d;
      this.c.width = Math.ceil(w * d - .01); this.c.height = Math.ceil(h * d - .01);
      this.c.style.width = this.c.width / d + 'px'; this.c.style.height = this.c.height / d + 'px';   // exact, or some pixels come out wider than others
    }
    if (!this.anim && !this.pts.size && !this.easing) { if (this.fitted) return this.center(this.W / 2, this.H / 2, 0, true); this.s = this.snapped(this.s); }
    this.clamp(); this.dirty();
  }
  pad() { return this.o.pad ? this.o.pad() : [0, 0, 0, 0]; }
  fitScale() { const [t, r, b, l] = this.pad(); return Math.min((this.w - l - r) / this.W, (this.h - t - b) / this.H); }
  /* smallest and largest scale. Fit may go below the smallest step (Johto and Kanto on a phone), and so may a gesture that starts there */
  floor() { return floorStep(Math.min(this.fitScale(), this.o.max) * (this.d || 1)) / (this.d || 1); }
  limits() {
    const d = this.d || 1, lo = this.floor(), least = this.fitted || this.pts.size || this.anim || this.easing ? Math.min(lo, this.fitScale()) : lo;
    return [least, Math.max(lo * d, nearest(this.o.max * d)) / d];
  }
  snapped(s) { return clamp(nearest(s * this.d) / this.d, this.floor(), this.limits()[1]); }
  clamp() {
    const [lo, hi] = this.limits(), [t, r, b, l] = this.pad();
    this.s = clamp(this.s, lo, hi);
    const ax = (size, view, a, z, p) => {
      const vis = view - a - z;
      if (size * this.s <= vis + .5) return -(a + (vis - size * this.s) / 2) / this.s;
      return clamp(p, -a / this.s, size - (view - z) / this.s);
    };
    this.x = ax(this.W, this.w, l, r, this.x); this.y = ax(this.H, this.h, t, b, this.y);
    this.o.moved && this.o.moved(this);
  }
  center(x, y, s, fit = false) { this.easing = null; this.dropTiles(); this.fitted = fit; this.place(x, y, fit ? this.fitScale() : this.snapped(s)); }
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
    this.anim = {go: now => {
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
  button(z) {
    this.stop();
    if (z === 'fit') return this.fly(this.W / 2, this.H / 2, 0, true);
    if (z === 'out' && this.least()) return;
    const [x, y] = this.mid(); this.fly(x, y, (z === 'in' ? stepUp : stepDown)(this.s * this.d) / this.d);
  }

  /* gestures: one finger pans, two pinch, a still short press is a tap */
  down(e) {
    if (e.pointerType === 'mouse' && e.button) return;
    const gliding = this.stop();
    try { this.c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
    const p = {x: e.offsetX, y: e.offsetY, sx: e.offsetX, sy: e.offsetY};
    if (!this.pts.size) { this.g = {t: e.timeStamp, tap: !gliding, touch: e.pointerType !== 'mouse'}; this.v = null; }
    else this.g.tap = false;
    this.pts.set(e.pointerId, p);
    if (this.g.tap && this.o.pressable) { this.press = this.pick(p.x, p.y, this.g.touch); this.dirty(true); }
    this.setHover(null);
  }
  move(e) {
    const p = this.pts.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') this.setHover(this.pick(e.offsetX, e.offsetY, false), e); return; }
    const all = [...this.pts.values()], two = all.length > 1 && all.slice(0, 2);
    const before = two && [(two[0].x + two[1].x) / 2, (two[0].y + two[1].y) / 2, Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)];
    const dx = e.offsetX - p.x, dy = e.offsetY - p.y, {x, y, press} = this;
    p.x = e.offsetX; p.y = e.offsetY;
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
  up(e, type) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.release();
    if (this.pts.size) return;
    const {tap, t, touch} = this.g; this.press = null; this.c.style.cursor = ''; this.dirty(true);
    if (type !== 'pointerup') return;
    if (tap) { if (e.timeStamp - t < 700) { const hit = this.pick(p.x, p.y, touch); if (hit) { tapped = performance.now(); this.o.tap(hit); } } return; }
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
    if (!this.pts.size) this.c.style.cursor = h && !h.still ? 'pointer' : '';
    const t = h && e && tipOf(h); $('tip').classList.toggle('wide', !!t && !!h.names); if (!t) $('tip').hidden = true; else showTip(t, e.clientX + 14, e.clientY + 18);
  }

  /* what is under this point: nearest marker within reach, then trainer, then area */
  shows(k) { return opts.all || this.near(k); }
  near(k) { return !this.o.region || this.s * CELL >= (k.k === 'edge' ? 10 : 6); }
  markPos(k) {
    const m = G.maps[k.from], ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
    let x = 0, y = 0; for (const c of k.c) { x += c[0] + .5; y += c[1] + .5; }
    return [(ox + x / k.c.length * CELL - this.x) * this.s, (oy + y / k.c.length * CELL - this.y) * this.s];
  }
  pick(px, py, touch) {
    let best = null, bd = 1e9;
    const cell = CELL * this.s, r = clamp(cell * .45, 7, 13), reach = touch ? 20 : 3;
    if (!(touch && this.o.region)) for (const k of this.marks) {      // a finger on the overworld always means the place, never a door in it
      if (!this.near(k)) continue;
      const m = G.maps[k.from], ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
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
      if (near && nd <= reach && nd < bd) return {key: near.el, entry: near.el, label: near.label};
      const t = !touch && itemAt(this, px, py, reach); if (t && t.d < bd) return t;
    }
    if (this.o.region && opts.all && !touch) {              // everything is shown: name what is under the mouse, a click still opens the place
      const t = thingAt(this, px, py, reach); if (t && t.d < bd) return t;
    }
    if (best && bd <= reach) return {key: 'm' + best.from + ':' + G.maps[best.from].m.indexOf(best), mark: best, label: markLabel(best)};
    if (this.o.region) for (const m of this.maps)
      if (wx >= m.rx && wy >= m.ry && wx < m.rx + m.pw && wy < m.ry + m.ph) return {key: 'a' + m.id, area: m, label: m.n, spot: [wx - m.rx, wy - m.ry]};
    return null;
  }

  /* ask for a frame. moved: the picture is the same, only seen from another place; anything else also throws away the finished tiles */
  dirty(moved = false) {
    if (!moved) this.stale = true;
    if (!this.q) { this.q = true; requestAnimationFrame(now => this.frame(now)); }
  }
  /* a glide, flight or zoom takes its next position inside the frame that shows it. `q` is still set then, so moving asks for no second frame */
  frame(now) {
    this.time = now; for (const run of [this.anim, this.easing]) if (run) run.go(now);
    this.q = false; if (this.anim || this.easing) this.dirty(true);
    this.draw(now);
  }
  draw(now) {
    if (!G || !this.w || !this.maps.length || (this.o.hidden && this.o.hidden())) return;
    const {ctx, d, x, y} = this, k = this.s * d, level = levelOf(k), hot = this.hover || this.press;
    const box = this.stale ? null : focusBox(this, now), at = box && [this.pulse.t, ...box, k, hot && hot.key].join(), ring = box && at === this.ring;      // the frame before showed the same, but for the ring
    if (ring && this.still) {
      const {c, at} = this.still; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, box[0], box[1]); ctx.setTransform(d, 0, 0, d, 0, 0);
      [this.x, this.y] = at; drawRing(this, ctx, now); this.x = x; this.y = y; this.dirty(true); return this.ahead(level, k);      // the ring first: building waits until it is over
    }
    this.ring = at; this.still = null; this.glow = [];
    if (this.tiling()) this.onTiles(k, hot);
    else { this.dropTiles(); this.paint(ctx, hot); }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (this.o.region) drawNames(this, ctx);
    drawFocus(this, ctx, now, ring && (() => { this.still = {c: this.copy(...box), at: [this.x, this.y]}; }));
    this.drawGlow();
    this.x = x; this.y = y;                                 // onTiles() may have moved them by less than a pixel
    trimChunks();
    this.ahead(level, k);
  }
  copy(x0, y0, x1, y1) {                                    // a part of the canvas as it is now, on a canvas kept for this
    const c = this.spare = this.spare || document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
    c.getContext('2d', {alpha: false}).drawImage(this.c, -x0, -y0); return c;
  }
  /* the map and what stands on it, without names. ox, oy: where the view's corner is on this canvas */
  paint(ctx, hot, ox = 0, oy = 0) {
    const k = this.s * this.d;
    ctx.setTransform(1, 0, 0, 1, ox, oy);
    ctx.fillStyle = '#1b1026'; ctx.fillRect(-ox, -oy, ctx.canvas.width, ctx.canvas.height);
    this.ground(ctx, k, levelOf(k));
    ctx.setTransform(this.d, 0, 0, this.d, ox, oy);
    this.o.region ? drawRegionThings(this, ctx, hot) : drawMapOverlay(this, ctx);
  }
  ground(ctx, k, level) {
    const {s} = this, span = CHUNK << level;
    ctx.imageSmoothingEnabled = !whole(k);                  // only on the way from one step to the next
    for (const m of this.maps) {
      const ox = (this.o.region ? m.rx : 0) - this.x, oy = (this.o.region ? m.ry : 0) - this.y;
      if (ox * s > this.w || oy * s > this.h || (ox + m.pw) * s < 0 || (oy + m.ph) * s < 0) continue;
      for (let cy = Math.max(0, Math.floor(-oy / span)); cy * span < m.ph && (oy + cy * span) * s < this.h; cy++)
        for (let cx = Math.max(0, Math.floor(-ox / span)); cx * span < m.pw && (ox + cx * span) * s < this.w; cx++) {
          const x0 = Math.round((ox + cx * span) * k), y0 = Math.round((oy + cy * span) * k);
          const x1 = Math.round((ox + Math.min(m.pw, (cx + 1) * span)) * k), y1 = Math.round((oy + Math.min(m.ph, (cy + 1) * span)) * k);
          ctx.drawImage(chunk(m, level, cx, cy), x0, y0, x1 - x0, y1 - y0);
        }
    }
  }

  /* ---------- everything on the overworld: finished tiles ----------
     With everything shown a frame has thousands of dots and frames, and while panning they are the same as in the frame before. So map and overlay
     are kept together in tiles of TILE x TILE canvas pixels (none where there is only background), in the same store and under the same limit as the chunks. Names and glow are drawn over them.
     `hold` is what the tiles were made for: the scale, and the part of a pixel by which the view's corner is off (x, y). It stays the same during a pan, or no
     tile would fit twice: the map moves by whole pixels anyway, and so everything on it moves along with it. center() and a new scale start over.
     From 12 px a tile on, item names look for a free spot in the window: no tiles there. */
  tiling() { return this.o.region && opts.all && CELL * this.s < 12; }
  dropTiles() {
    this.stale = false; if (!this.hold) return;
    for (const [key, c] of chunks) if (key.startsWith('tile|')) { chunkPx -= c.width * c.height; c.width = c.height = 0; chunks.delete(key); }
    this.hold = null;
  }
  onTiles(k, hot) {
    const {ctx, c, stale} = this, px = this.x * k, py = this.y * k; let h = this.hold;
    if (!h || h.k !== k || stale) {
      const at = h && h.k === k ? [h.x, h.y] : [px - Math.floor(px), py - Math.floor(py)];
      this.dropTiles(); h = this.hold = {k, x: at[0], y: at[1], fresh: true, used: new Map()};
    }
    // whole pixels from the overworld's corner to the window's, so that the map lies exactly where it would without tiles
    const X = h.X = Math.round(-h.x) - Math.round(-px), Y = h.Y = Math.round(-h.y) - Math.round(-py); this.x = (X + h.x) / k; this.y = (Y + h.y) / k;
    const l = this.tilesIn(0, 0, 0, 0), fresh = h.fresh; h.fresh = false;
    if (fresh || l.filter(q => !chunks.has(tileKey(...q))).length > 3) return this.paint(ctx, hot);      // while zooming, and until ahead() has made them
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#1b1026'; ctx.fillRect(0, 0, c.width, c.height);
    for (const [i, j] of l) {
      const t = this.tile(i, j), x = i * TILE - X, y = j * TILE - Y; ctx.drawImage(t, x, y);
      for (const [a, b, r] of t.glow) if (a + x > -CELL * k && b + y > -CELL * k && a + x < c.width + CELL * k && b + y < c.height + CELL * k) this.glow.push([(a + x) / this.d, (b + y) / this.d, r]);
    }
    if (hot) this.patch(hot);
  }
  /* the tiles under the window, and under so many canvas pixels more on each side, without empty ones */
  tilesIn(left, top, right, bottom) {
    const {X, Y} = this.hold, l = [];
    for (let j = Math.floor((Y - top) / TILE); j * TILE < Y + this.c.height + bottom; j++) for (let i = Math.floor((X - left) / TILE); i * TILE < X + this.c.width + right; i++) if (this.inUse(i, j)) l.push([i, j]);
    return l;
  }
  /* is there a map near this tile, or the line from a dashed box to its place? */
  inUse(i, j) {
    const {used} = this.hold, key = i + '|' + j; if (used.has(key)) return used.get(key);
    const {v} = this.part(i * TILE, j * TILE, TILE, TILE), X = v.x + v.w / v.s, Y = v.y + v.h / v.s, meets = (x0, y0, x1, y1) => x0 < X && y0 < Y && x1 > v.x && y1 > v.y;
    const yes = this.maps.some(m => meets(m.rx, m.ry, m.rx + m.pw, m.ry + m.ph)) || Object.entries(G.inset || {}).some(([a, b]) => {
      const p = G.maps[a], q = G.maps[b]; return meets(Math.min(p.rx, q.rx), Math.min(p.ry, q.ry), Math.max(p.rx + p.pw, q.rx + q.pw), Math.max(p.ry + p.ph, q.ry + q.ph));
    });
    used.set(key, yes); return yes;
  }
  tile(i, j) {
    const key = tileKey(i, j); let c = chunks.get(key);
    if (c) { chunks.delete(key); chunks.set(key, c); return c; }
    c = document.createElement('canvas'); c.width = c.height = TILE; chunks.set(key, c); chunkPx += TILE * TILE;
    const ctx = c.getContext('2d', {alpha: false}), {v, edge} = this.part(i * TILE, j * TILE, TILE, TILE); ctx.lineJoin = this.ctx.lineJoin; ctx.lineCap = this.ctx.lineCap;
    v.paint(ctx, null, -edge, -edge);
    c.glow = v.glow.map(([x, y, r]) => [x * this.d - edge, y * this.d - edge, r]).filter(([x, y]) => x >= 0 && y >= 0 && x < TILE && y < TILE);
    return c;
  }
  /* this view, but showing only w x h canvas pixels from x, y on, and an edge around them for what reaches in from outside */
  part(x, y, w, h) {
    const {d, hold} = this, edge = Math.ceil(48 * d);
    return {edge, v: Object.assign(Object.create(this), {x: (x - edge + hold.x) / hold.k, y: (y - edge + hold.y) / hold.k, w: (w + 2 * edge) / d, h: (h + 2 * edge) / d, glow: []})};
  }
  /* what is under the mouse or finger looks different: only its surroundings are painted anew */
  patch(hot) {
    const {ctx, c, d, s, hold} = this, m = hot.area, at = m ? [(m.rx - this.x) * s, (m.ry - this.y) * s, m.pw * s, m.ph * s] : [...this.markPos(hot.mark), 0, 0], more = m ? 4 : 60;
    const x0 = clamp(Math.floor((at[0] - more) * d), 0, c.width), y0 = clamp(Math.floor((at[1] - more) * d), 0, c.height), x1 = clamp(Math.ceil((at[0] + at[2] + more) * d), 0, c.width), y1 = clamp(Math.ceil((at[1] + at[3] + more) * d), 0, c.height);
    if (x1 <= x0 || y1 <= y0) return;
    const {v, edge} = this.part(hold.X + x0, hold.Y + y0, x1 - x0, y1 - y0);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip(); v.paint(ctx, hot, x0 - edge, y0 - edge); ctx.restore();
  }

  /* Build what the next frames will need between frames, nearest first, so that it does not hold them up: outside the window on the side a moving map
     is heading for; during a zoom the chunks of the step it is heading for; at rest all round, then the steps above and below.
     Each list is made once per frame, so a full cache cannot keep this going. */
  ahead(level, k) {
    const {x, y, drawn: was, hold} = this, game = G, zooms = was && was.k !== k, moves = was && !zooms && (was.x !== x || was.y !== y);
    this.drawn = {x, y, k}; clearTimeout(this.later);
    const near = (dx, dy) => hold ? this.missingTiles(CHUNK / 2, dx, dy) : this.missing(level, CHUNK / 2 / k, dx, dy);
    const after = (wait, list, next) => { this.later = setTimeout(() => {
      let l; const build = () => {
        if (G !== game || this.hold !== hold || this.stale || this.o.hidden && this.o.hidden()) return;
        l = l || list(); const t = performance.now(); while (l.length && performance.now() - t < 3) l.shift()();
        trimChunks(); if (l.length) this.later = setTimeout(build, 8); else if (next) next();
      };
      build();
    }, wait); };
    const rest = () => after(150, () => [...near(0, 0), ...this.nextStep(k, true), ...this.nextStep(k, false)]);
    moves ? after(0, () => near(x - was.x, y - was.y), rest) : zooms ? after(0, () => this.nextStep(k, k > was.k), rest) : rest();
  }
  /* the chunks a zoom from here needs next. Zooming in, they are first drawn at 1.41 times this scale (see levelOf), out, at the next step seen whole */
  nextStep(k, closer) {
    const to = closer ? k * 1.415 : Math.max(stepDown(k), this.floor() * this.d), s = to / this.d, [x, y] = this.mid(), [t, r, b, l] = this.pad();
    return this.missing.call(Object.assign(Object.create(this), {s, x: x - (l + (this.w - l - r) / 2) / s, y: y - (t + (this.h - t - b) / 2) / s}), levelOf(to), 0, 0, 0);
  }
  /* chunks not built yet within `room` map pixels of the window, leaving out the side that dx, dy move away from */
  missing(level, room, dx, dy) {
    const span = CHUNK << level, x0 = this.x, y0 = this.y, x1 = x0 + this.w / this.s, y1 = y0 + this.h / this.s, l = [];
    const left = x0 - (dx > 0 ? 0 : room), right = x1 + (dx < 0 ? 0 : room), top = y0 - (dy > 0 ? 0 : room), bottom = y1 + (dy < 0 ? 0 : room);
    for (const m of this.maps) {
      const ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
      for (let cy = Math.max(0, Math.floor((top - oy) / span)); cy * span < Math.min(m.ph, bottom - oy); cy++)
        for (let cx = Math.max(0, Math.floor((left - ox) / span)); cx * span < Math.min(m.pw, right - ox); cx++) {
          const a = ox + cx * span, b = oy + cy * span;
          if (!chunks.has(chunkKey(m, level, cx, cy))) l.push([Math.max(a - x1, x0 - a - span, b - y1, y0 - b - span), m, level, cx, cy]);
        }
    }
    return l.sort((a, b) => a[0] - b[0]).map(([, ...q]) => () => chunk(...q));
  }
  /* the same for tiles: those under the window first */
  missingTiles(room, dx, dy) {
    const near = this.tilesIn(0, 0, 0, 0), far = this.tilesIn(dx > 0 ? 0 : room, dy > 0 ? 0 : room, dx < 0 ? 0 : room, dy < 0 ? 0 : room).filter(([i, j]) => !near.some(q => q[0] === i && q[1] === j));
    return [...near, ...far].filter(q => !chunks.has(tileKey(...q))).map(q => () => this.tile(...q));
  }
  /* The red glow behind missable signs has its own canvas on top. It is painted only when the map is; the throbbing is a CSS animation of that
     canvas's opacity, so a map at rest costs no drawing. The sign's own shape is cut out of the glow. The canvas is only as large as the signs need,
     in steps of 128 px, and moves with them: one as large as the window doubles the time of a frame in WebKit. Not where the map's canvas ends between
     two CSS pixels (375 px wide at a density of 1.5): browsers squeeze it by one screen pixel there, and only a canvas of the same size stays exactly on it. */
  drawGlow() {
    let g = this.g2; const {c, d, glow} = this;
    if (!glow.length) { if (g) g.canvas.hidden = true; return; }
    if (!g) { const e = document.createElement('canvas'); e.className = 'glow'; e.setAttribute('aria-hidden', 'true'); c.after(e); g = this.g2 = e.getContext('2d'); }
    const e = g.canvas, n = c.width / d % 1 || c.height / d % 1 ? 0 : evenly(d), step = n && Math.ceil(128 / n) * n, fit = (size, i) => {      // where it starts and how long it is, in canvas pixels
      if (!n) return [0, size];
      const from = Math.max(0, Math.floor(Math.min(...glow.map(q => q[i] - 2.3 * q[2])) * d / n) * n), to = Math.min(size, Math.max(...glow.map(q => q[i] + 2.3 * q[2])) * d);
      return [from, Math.max(1, Math.ceil((to - from) / step)) * step];
    };
    const [x0, w] = fit(c.width, 0), [y0, h] = fit(c.height, 1); e.hidden = false;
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
