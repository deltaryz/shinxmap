/* shinxmap: shared by gen1/ and gen2/. Data comes from data/<game>.json beside each page (see build.py). */
(() => {
'use strict';
const VERSION = '2.3.0', GEN2 = document.body.dataset.gen === '2';
const $ = id => document.getElementById(id);
const CELL = 16, CHUNK = 512, CACHE_PX = matchMedia('(pointer:coarse)').matches ? 14e6 : 64e6;   // 56 MB of canvases for iPhone Safari, 256 MB on a computer: rebuilding them while panning is slow
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KIND = {warp: '#ffd23f', lift: '#ffd23f', script: '#ffd23f', edge: '#ff5fa2', hole: '#ff5fa2'};
const store = {
  get(k) { try { return localStorage.getItem((GEN2 ? 'gen2.' : 'kanto.') + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem((GEN2 ? 'gen2.' : 'kanto.') + k, v); } catch (e) { /* private mode */ } },
};

/* ---------- options and progress, shared by both pages ----------
   shinxmap.v1.options       {on, hide, hb, roam, spot, pick: {view: game}, id: {view: trainer ID}}
   shinxmap.v1.save.<game>   {"k": [keys]}; keys name bits of the game's own save (README), seen25 and own25 are dex numbers; sav: a save file was imported
   shinxmap.v1.at.<game>     {p: [map, x, y], r: [[species, map]]} from that file.   shinxmap.v1.undo: what the last import changed */
const SAVES = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'};
const VIEWS = {rb: ['red', 'blue'], y: ['yellow'], gs: ['gold', 'silver'], c: ['crystal']};
const OPTS = 'shinxmap.v1.options', SAVE = 'shinxmap.v1.save.', KEY = /^(?:sav|s\d{1,3}|(?:seen|own)\d{1,3}|(?:r[2-9]:)?(?:[eohctn]\d{1,4}|x:[A-Z0-9_]+:[a-z]+:[A-Z0-9_,]+))$/;
let broken = false;                                         // storage refused a read or a write
function peek(k) { try { return localStorage.getItem(k); } catch (e) { broken = true; return null; } }
function put(k, v) {
  const was = broken;
  try { localStorage.setItem(k, v); broken = localStorage.getItem(k) !== v; } catch (e) { broken = true; }
  if (was && !broken) for (const g of Object.keys(done)) writeSave(g, done[g]);      // saving works again: catch up
  return !broken;
}
const parse = (k, ok) => { const t = peek(k); if (t === null) return null; try { const v = JSON.parse(t); if (ok(v)) return v; } catch (e) { /* damaged */ } put(k + '.damaged', t); return null; };
const plainObj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
function readOpts() {
  const o = parse(OPTS, v => v && typeof v === 'object') || {};
  return {on: !!o.on, hide: !!o.hide, hb: !!o.hb, roam: !!o.roam, spot: o.spot !== false, hd: !!o.hd, all: !!o.all, v: plainObj(o.v), pick: plainObj(o.pick), id: plainObj(o.id)};
}
const done = {};                                            // game -> Set of keys
let opts = readOpts();
function readSave(g) { const v = parse(SAVE + g, v => v && Array.isArray(v.k)); return done[g] = v ? new Set(v.k.filter(k => typeof k === 'string' && KEY.test(k))) : broken && done[g] || new Set(); }
const writeSave = (g, set) => { done[g] = set; return put(SAVE + g, JSON.stringify({k: [...set].sort()})); };
const setOpt = o => { opts = {...(broken ? opts : readOpts()), ...o}; put(OPTS, JSON.stringify(opts)); };
const saveOf = () => { const l = VIEWS[G.key], p = opts.pick[G.key]; return l.includes(p) ? p : l[0]; };
const checks = () => done[saveOf()] || readSave(saveOf());
let colG = null;                                            // the game whose column is being drawn; null: the tracked one
const savedIn = g => done[g || saveOf()] || readSave(g || saveOf());
const all = (k, set) => k.split('|').every(q => set.has(q));  // a row can stand for several keys
const has = (k, g = colG) => opts.on && !!k && all(k, savedIn(g));
let gone = {}, reveal = false;                       // what was complete when this map was opened
const doneKey = (k, set) => set.has(k.startsWith('seen') ? 'own' + k.slice(4) : k);
const hidden = k => opts.on && opts.hide && !reveal && !!k && isGone(k);
const isGone = (k, g = colG) => { const q = gone[g || saveOf()]; return !!q && all(k, q); };
const back2 = (k, g = colG) => opts.on && opts.hide && reveal && isGone(k, g) && has(k, g);   // brought back by "Show completed items"
const LIME = '#b6f23c', FLY = '#00e5ff';
const placed = m => m.keys || (m.keys = [...new Set([...(m.vk || []), ...(m.hk || []), ...m.xk, ...[...m.tr, ...m.pm, ...m.td].map(t => t.k)].filter(Boolean))]);
/* what a map counts: things you do once (choose one of several: one thing), without what comes back daily or weekly (m.rp) and without shops */
const goals = (m, l) => Object.values(l.filter(k => k && !m.rp.includes(k)).reduce((o, k) => { const q = m.mi[k], g = q && q[0] === 'one' ? q[1] : k; if (!(o[g] = o[g] || []).includes(k)) o[g].push(k); return o; }, {}));
const fights = m => m.fk || (m.fk = goals(m, [...m.tr, ...m.pm.filter(p => p.t === 'battle')].map(t => t.k)));
const things = m => m.ok || (m.ok = goals(m, [...(m.vk || []), ...(m.hk || []), ...m.xk]));                    // items, hidden items, gifts
const mine = m => { const g = saveOf(), o = m.pk || (m.pk = {}); return o[g] || (o[g] = [...goals(m, [...m.pm.filter(p => p.t !== 'battle'), ...m.td].map(p => p.k)), ...monsOf(m, g, false).map(i => ['own' + i])]); };      // Pokemon: gifts, trades, standing ones, species in this game's wild tables
const some = l => { const c = checks(); return [l.filter(q => q.some(k => c.has(k))).length, l.length]; };
const tally = m => [things(m), fights(m), mine(m)].map(some).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
const dexOf = n => G.dex[n];
const inCol = (g, f) => { colG = g || null; try { return f(); } finally { colG = null; } };       // draw something that belongs to one game
function monsOf(m, g = saveOf(), all = true) {              // dex numbers in this save's wild tables; all: also gifts, trades, prizes and overworld Pokemon
  const out = new Set(), walk = v => { if (Array.isArray(v)) typeof v[0] === 'string' && v.length > 2 && typeof v[1] === 'number' ? out.add(dexOf(v[0])) : v.forEach(walk); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, q]) => { if (k === 'roam') q.forEach(n => out.add(dexOf(n))); else walk(q); }); };
  walk(m.e[g]); if (!GEN2 && m.water) walk(G.rods);
  if (all) for (const n of [...m.pm.filter(p => p.t !== 'battle' && (!p.v || p.v === g)).flatMap(p => p.sp || [p.n]), ...m.td.flatMap(t => [t.get, t.evo]), ...m.sh.filter(q => !q.v || q.v === g).flatMap(q => q.l.filter(r => r[2]).map(r => r[0]))]) out.add(dexOf(n));
  out.delete(undefined); return [...out];
}

/* ---------- data ---------- */
const games = {};
let G = null, scheme = 'sgb', tapped = -1e3;

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

function prepare(d) {
  for (const m of Object.values(d.maps)) { for (const k of ['sh', 'td', 'pm', 'hl', 'xt', 'xk']) m[k] = m[k] || []; m.mi = m.mi || {}; m.rp = m.rp || []; }
  for (const m of Object.values(d.maps)) if (m.vk) { const ok = m.vi.map(i => i[2] !== 'NO_ITEM'); m.vk = m.vk.filter((_, i) => ok[i]); m.vi = m.vi.filter((_, i) => ok[i]); }   // Blue's House: Daisy and the map on the table
  for (const t of Object.values(d.tilesets)) {
    const blocks = bytes(t.b), gfx = bytes(t.g), pal = t.p ? bytes(t.p) : null, n = blocks.length / 16;
    const px = new Uint8Array(n * 1024);                   // colour index 0-3 for every block pixel
    for (let b = 0; b < n; b++) for (let i = 0; i < 16; i++) {
      const g = blocks[b * 16 + i] * 16, hue = pal ? pal[b * 16 + i] << 2 : 0, ox = (i & 3) * 8, oy = (i >> 2) * 8;
      for (let y = 0; y < 8; y++) {
        const lo = gfx[g + y * 2], hi = gfx[g + y * 2 + 1];
        for (let x = 0; x < 8; x++)
          px[b * 1024 + (oy + y) * 32 + ox + x] = hue | (hi >> (7 - x) & 1) << 1 | (lo >> (7 - x) & 1);
      }
    }
    t.px = px; t.n = n; t.lv = {};
  }
  d.list = [];
  for (const [id, m] of Object.entries(d.maps)) {
    m.id = +id; m.blk = bytes(m.b); m.b = null;
    m.pw = m.w * 32; m.ph = m.h * 32;
    m.tr.forEach((t, i) => t.id = i + 1);
    for (const k of m.m) k.from = m.id;
    d.list.push(m);
  }
  for (const [id, p] of Object.entries(d.region)) { d.maps[id].rx = p[0] * 32; d.maps[id].ry = p[1] * 32; }
  return d;
}

async function load(key) {
  if (!games[key]) {
    games[key] = fetch(`data/${key}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(prepare);
    games[key].catch(() => { games[key] = null; });
  }
  return games[key];
}

/* ---------- pixels: blocks -> chunks, at full size and shrunk by 2, 4, 8 and 16 ---------- */
const palKey = m => scheme === 'sgb' ? m.sgb : scheme === 'gbc' ? m.gbc : m.nite ? 'NITE' : 'ALL';

function blockPixels(ts, pal, level) {
  const t = G.tilesets[ts], key = scheme + pal + level;
  if (t.lv[key]) return t.lv[key];
  const rgb = G.palettes[scheme][pal].map(h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)));
  const mask = rgb.length - 1, size = 32 >> level, f = 1 << level, out = new Uint32Array(t.n * size * size);
  for (let b = 0; b < t.n; b++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, l = 0;
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) {
      const c = rgb[t.px[b * 1024 + (y * f + j) * 32 + x * f + i] & mask]; r += c[0]; g += c[1]; l += c[2];
    }
    const n = f * f;
    out[(b * size + y) * size + x] = (0xff000000 | Math.round(l / n) << 16 | Math.round(g / n) << 8 | Math.round(r / n)) >>> 0;
  }
  return t.lv[key] = out;
}

const chunks = new Map();
let chunkPx = 0;
function chunk(m, level, cx, cy) {
  const key = `${G.key}|${scheme}|${m.id}|${level}|${cx}|${cy}`;
  let c = chunks.get(key);
  if (c) { chunks.delete(key); chunks.set(key, c); return c; }
  const size = 32 >> level, per = CHUNK / size, x0 = cx * per, y0 = cy * per;
  const w = Math.min(per, m.w - x0), h = Math.min(per, m.h - y0), W = w * size;
  const src = blockPixels(m.t, palKey(m), level);
  c = document.createElement('canvas'); c.width = W; c.height = h * size;
  const ctx = c.getContext('2d'), img = ctx.createImageData(W, h * size), dst = new Uint32Array(img.data.buffer);
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    let s = m.blk[(y0 + by) * m.w + x0 + bx] * size * size, d = by * size * W + bx * size;
    for (let y = 0; y < size; y++, s += size, d += W) dst.set(src.subarray(s, s + size), d);
  }
  ctx.putImageData(img, 0, 0);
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
const stepUp = k => { const a = floorStep(k); return a < 1 ? a * 2 : Math.max(a + 1, Math.round(a * 1.5)); };
const stepDown = k => { const a = floorStep(k); return a < k - 1e-6 ? a : a <= 1 ? Math.max(1 / 16, a / 2) : Math.min(a - 1, Math.round(a / 1.5)); };

/* ---------- a pannable, zoomable canvas; used by the region and by the modal ---------- */
class View {
  constructor(canvas, opt) {
    this.c = canvas; this.ctx = canvas.getContext('2d', {alpha: false}); this.o = opt;
    this.x = this.y = 0; this.s = 1; this.w = this.h = 0; this.maps = []; this.marks = [];
    this.W = this.H = 1; this.pts = new Map(); this.hover = null; this.press = null; this.v = null;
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
      opt.touched && opt.touched();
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
    if (!this.anim && !this.pts.size && !this.easing) this.s = this.snapped(this.s);
    this.clamp(); this.dirty();
  }
  pad() { return this.o.pad ? this.o.pad() : [0, 0, 0, 0]; }
  fitScale() { const [t, r, b, l] = this.pad(); return Math.min((this.w - l - r) / this.W, (this.h - t - b) / this.H); }
  limits() { const d = this.d || 1, lo = floorStep(Math.min(this.fitScale(), this.o.max) * d); return [lo / d, Math.max(lo, nearest(this.o.max * d)) / d]; }
  snapped(s) { return clamp(nearest(s * this.d) / this.d, ...this.limits()); }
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
  center(x, y, s) { this.easing = null; this.place(x, y, this.snapped(s)); }
  place(x, y, s) {                                          // may be between two steps, for animations only
    const [t, r, b, l] = this.pad(); this.s = clamp(s, ...this.limits());
    this.x = x - (l + (this.w - l - r) / 2) / this.s; this.y = y - (t + (this.h - t - b) / 2) / this.s;
    this.clamp(); this.dirty();
  }
  mid() { const [t, r, b, l] = this.pad(); return [this.x + (l + (this.w - l - r) / 2) / this.s, this.y + (t + (this.h - t - b) / 2) / this.s]; }
  fly(x, y, s) {
    this.stop(); this.easing = null; s = this.snapped(s);
    if (calm.matches) return this.center(x, y, s);
    const [x0, y0] = this.mid(), s0 = this.s, t0 = performance.now(), run = {};
    this.anim = run;
    const step = now => {
      if (this.anim !== run) return;
      const k = clamp((now - t0) / 420, 0, 1), e = 1 - Math.pow(1 - k, 3);
      if (k === 1) { this.anim = null; return this.center(x, y, s); }
      this.place(x0 + (x - x0) * e, y0 + (y - y0) * e, s0 * Math.pow(s / s0, e)); requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  stop() { const was = !!this.anim; this.anim = null; return was; }
  zoomAt(px, py, f) {
    const [lo, hi] = this.limits(), wx = this.x + px / this.s, wy = this.y + py / this.s;
    this.s = clamp(this.s * f, lo, hi); this.x = wx - px / this.s; this.y = wy - py / this.s;
    this.clamp(); this.dirty();
  }
  /* ease to a step around a point; a finger may keep panning meanwhile */
  settle(px, py, s) {
    s = this.snapped(s); if (calm.matches) { this.easing = null; return this.zoomAt(px, py, s / this.s); }
    const run = this.easing = {s}, s0 = this.s, t0 = performance.now(), go = now => {
      if (this.easing !== run) return;
      const k = clamp((now - t0) / 140, 0, 1); this.zoomAt(px, py, s0 * Math.pow(s / s0, 1 - (1 - k) ** 2) / this.s);
      if (k < 1) requestAnimationFrame(go); else { this.easing = null; this.s = s; this.clamp(); this.dirty(); }
    };
    requestAnimationFrame(go);
  }
  step(px, py, way) { const k = (this.easing ? this.easing.s : this.s) * this.d; this.settle(px, py, (way > 0 ? stepUp(k) : stepDown(k)) / this.d); }
  release() {                                               // after a pinch: the step it was heading for
    if (!this.pinch) return; const {k, x, y} = this.pinch, now = this.s * this.d; this.pinch = null; let to = nearest(now);
    if (Math.abs(to - k) < 1e-6) to = now > k * 1.12 ? stepUp(k) : now < k / 1.12 ? stepDown(k) : k;
    this.settle(x, y, to / this.d);
  }
  button(z) {
    this.stop();
    if (z === 'fit') return this.fly(this.W / 2, this.H / 2, floorStep(this.fitScale() * this.d) / this.d);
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
    if (this.g.tap && this.o.pressable) { this.press = this.pick(p.x, p.y, this.g.touch); this.dirty(); }
    this.setHover(null);
  }
  move(e) {
    const p = this.pts.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') this.setHover(this.pick(e.offsetX, e.offsetY, false), e); return; }
    const all = [...this.pts.values()], two = all.length > 1 && all.slice(0, 2);
    const before = two && [(two[0].x + two[1].x) / 2, (two[0].y + two[1].y) / 2, Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)];
    const dx = e.offsetX - p.x, dy = e.offsetY - p.y;
    p.x = e.offsetX; p.y = e.offsetY;
    if (this.g.tap && Math.hypot(p.x - p.sx, p.y - p.sy) > (this.g.touch ? 9 : 4)) { this.g.tap = false; this.press = null; }
    if (two) {
      const mx = (two[0].x + two[1].x) / 2, my = (two[0].y + two[1].y) / 2, dist = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y);
      this.x -= (mx - before[0]) / this.s; this.y -= (my - before[1]) / this.s;
      if (!this.pinch) { this.pinch = {k: floorStep(nearest(this.s * this.d))}; this.easing = null; }
      if (before[2] > 8) this.zoomAt(mx, my, dist / before[2]); this.pinch.x = mx; this.pinch.y = my;
      this.o.touched && this.o.touched();
    } else if (!this.g.tap) {
      this.x -= dx / this.s; this.y -= dy / this.s; this.clamp();
      const v = this.v || (this.v = {trail: []}); v.trail.push([p.x, p.y, e.timeStamp]); while (v.trail.length > 2 && e.timeStamp - v.trail[0][2] > 90) v.trail.shift();
      this.c.style.cursor = 'grabbing'; this.o.touched && this.o.touched();
    }
    this.dirty();
  }
  up(e, type) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.release();
    if (this.pts.size) return;
    const {tap, t, touch} = this.g; this.press = null; this.c.style.cursor = ''; this.dirty();
    if (type !== 'pointerup') return;
    if (tap) { if (e.timeStamp - t < 700) { const hit = this.pick(p.x, p.y, touch); if (hit) { tapped = performance.now(); this.o.tap(hit); } } return; }
    // speed over the last 90 ms, not between two events: on a slow frame those can be 1 ms and many pixels apart
    if (!this.v || calm.matches) return; const l = this.v.trail, a = l[0], z = l[l.length - 1], dt = Math.max(16, z[2] - a[2]), cap = Math.min(1, 5 / (Math.hypot(z[0] - a[0], z[1] - a[1]) / dt || 1));
    this.v = {x: (z[0] - a[0]) / dt * cap, y: (z[1] - a[1]) / dt * cap};
    if (e.timeStamp - z[2] < 60 && Math.hypot(this.v.x, this.v.y) > .15) this.glide();
  }
  glide() {
    const run = {}; let last = performance.now(), {x, y} = this.v; this.anim = run;
    const step = now => {
      if (this.anim !== run) return;
      const dt = clamp(now - last, 0, 40); last = Math.max(last, now);      // a frame's time can be before the finger lifted; going back in time would throw the map
      this.x -= x * dt / this.s; this.y -= y * dt / this.s; this.clamp(); this.dirty();
      const f = Math.pow(.995, dt); x *= f; y *= f;
      if (Math.hypot(x, y) > .03) requestAnimationFrame(step); else this.anim = null;
    };
    requestAnimationFrame(step);
  }
  setHover(h, e) {
    if ((h && h.key) !== (this.hover && this.hover.key)) { this.hover = h; this.dirty(); }
    if (!this.pts.size) this.c.style.cursor = h ? 'pointer' : '';
    const tip = $('tip');
    if (!h || !e || !h.label) { tip.hidden = true; return; }
    tip.textContent = h.label; tip.hidden = false;
    tip.style.left = clamp(e.clientX + 14, 6, innerWidth - tip.offsetWidth - 6) + 'px';
    tip.style.top = clamp(e.clientY + 18, 6, innerHeight - tip.offsetHeight - 6) + 'px';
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
        if (q.v && q.v !== saveOf() || hidden(q.k)) continue;
        const x = (q.x * CELL - this.x) * this.s, y = (q.y * CELL - this.y) * this.s;
        const d = Math.hypot(Math.max(x - px, 0, px - x - cell), Math.max(y - py, 0, py - y - cell)) + Math.hypot(px - x - cell / 2, py - y - cell / 2) * 1e-3;
        if (d < nd) { nd = d; near = q; }
      }
      if (near && nd <= reach && nd < bd) return {key: near.el, entry: near.el, label: near.label};
    }
    if (this.o.region && opts.all && !touch) {              // everything is shown: name what is under the mouse, a click still opens the place
      const t = thingAt(this, px, py, reach); if (t && t.d < bd) return t;
    }
    if (best && bd <= reach) return {key: 'm' + best.from + ':' + G.maps[best.from].m.indexOf(best), mark: best, label: markLabel(best)};
    if (this.o.region) for (const m of this.maps)
      if (wx >= m.rx && wy >= m.ry && wx < m.rx + m.pw && wy < m.ry + m.ph) return {key: 'a' + m.id, area: m, label: m.n, spot: [wx - m.rx, wy - m.ry]};
    return null;
  }

  dirty() { if (!this.q) { this.q = true; requestAnimationFrame(now => { this.q = false; this.draw(now); }); } }
  draw(now) {
    if (!G || !this.w || !this.maps.length || (this.o.hidden && this.o.hidden())) return;
    const {ctx, d, s} = this, k = s * d;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#1b1026'; ctx.fillRect(0, 0, this.c.width, this.c.height);
    const level = clamp(Math.round(-Math.log2(k)), 0, 4), span = CHUNK << level;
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
    ctx.setTransform(d, 0, 0, d, 0, 0);
    this.o.region ? drawRegionOverlay(this, ctx, now) : drawMapOverlay(this, ctx, now);
    drawFocus(this, ctx, now);
    trimChunks();
  }
}

/* what can be tapped on an open map: the id of its entry below, and where it stands */
const entries = m => m.spots || (m.spots = [
  ...m.tr.map(t => ({x: t.x, y: t.y, k: rowKey(t), el: 't' + t.id, label: `#${t.id} ${plain(trainerName(t))}`})),
  ...m.td.map((t, i) => ({x: t.x, y: t.y, k: t.k, el: 'd' + i, label: `Trade: gives ${plain(species(t.get))}, wants ${plain(species(t.want))}`})),
  ...m.pm.map((p, i) => ({x: p.x, y: p.y, k: p.k, v: p.v, el: 'p' + i, label: `${plain(species(p.n))} L${p.l}`})),
  ...m.sh.flatMap((q, i) => [q.at, q.at2].filter(Boolean).map(([x, y]) => ({x, y, el: 's' + i, label: q.t})))]);

/* ---------- overlays ---------- */
const font = (px, w = 700) => `${w} ${px}px Grotesk, Inter, sans-serif`;

const dot = (ctx, x, y, col) => { ctx.fillStyle = '#1b1026'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = col; ctx.fillRect(x - 2, y - 2, 4, 4); };   // for anything too small for a frame
function drawMarker(v, ctx, k, hot) {
  const m = G.maps[k.from], cell = CELL * v.s, col = KIND[k.k];
  const ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const [x, y] = v.markPos(k);
  if (x < -60 || y < -60 || x > v.w + 60 || y > v.h + 60) return;
  if (!v.near(k)) return dot(ctx, x, y, col);
  if (cell >= 11) for (const c of k.c) {
    const cx = (ox + c[0] * CELL - v.x) * v.s, cy = (oy + c[1] * CELL - v.y) * v.s;
    ctx.globalAlpha = hot ? .6 : .3; ctx.fillStyle = col; ctx.fillRect(cx, cy, cell, cell); ctx.globalAlpha = 1;
    ctx.lineWidth = 2; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(cx, cy, cell, cell);
    ctx.strokeStyle = col; ctx.strokeRect(cx + 1.5, cy + 1.5, cell - 3, cell - 3);
  }
  const r = clamp(cell * .45, 5, 13) * (hot ? 1.2 : 1);
  ctx.beginPath();
  if (k.k === 'edge' || k.k === 'hole') ctx.arc(x, y, r, 0, 7); else ctx.rect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = r < 7 ? 1.5 : 2; ctx.strokeStyle = '#1b1026'; ctx.stroke();
  if (r < 6.5) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(r / 10, r / 10); ctx.fillStyle = ctx.strokeStyle = '#1b1026'; ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (k.k === 'edge') {
    ctx.rotate({N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2}[k.dir]);
    ctx.moveTo(0, 5); ctx.lineTo(0, -5); ctx.moveTo(-4, -1); ctx.lineTo(0, -5); ctx.lineTo(4, -1); ctx.stroke();
  } else if (k.k === 'hole') { ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.moveTo(-4, 1); ctx.lineTo(0, 5); ctx.lineTo(4, 1); ctx.stroke(); }
  else if (k.k === 'lift') { ctx.moveTo(0, -7); ctx.lineTo(5, -1.5); ctx.lineTo(-5, -1.5); ctx.closePath(); ctx.moveTo(0, 7); ctx.lineTo(5, 1.5); ctx.lineTo(-5, 1.5); ctx.closePath(); ctx.fill(); }
  else if (k.k === 'script') { ctx.arc(0, -3, 3.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, 7, 5.6, Math.PI, 0); ctx.closePath(); ctx.fill(); }
  else { ctx.rect(-4.2, -6, 8.4, 12); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(1.8, .6, 1.3, 0, 7); ctx.fill(); }
  ctx.restore();
}

// Shared arrival/lookup focus. Only active for 175 ms in, 1.5 s hold, 600 ms out;
// the saved canvas state keeps the vignette/shadow out of subsequent frames.
function drawFocus(v, ctx, now) {
  if (!v.pulse) return;
  const elapsed = now - v.pulse.t;
  if (elapsed >= 2200) { v.pulse = null; return; }
  v.dirty();
  if (elapsed < 0) return;                                 // allow callers to schedule a later pulse
  const a = Math.min(1, elapsed / 175, (2200 - elapsed) / 600);
  const x = (v.pulse.x - v.x) * v.s, y = (v.pulse.y - v.y) * v.s;
  const r = v.o.region ? 14 : CELL * v.s * .7;
  const reach = Math.max(Math.hypot(x, y), Math.hypot(v.w - x, y), Math.hypot(x, v.h - y), Math.hypot(v.w - x, v.h - y));
  ctx.save(); ctx.globalAlpha = a;
  const shade = ctx.createRadialGradient(x, y, r + 12, x, y, Math.max(r + 13, reach * .75));
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(.18, 'rgba(0,0,0,.32)'); shade.addColorStop(.5, 'rgba(0,0,0,.46)'); shade.addColorStop(1, 'rgba(0,0,0,.46)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, v.w, v.h);
  // Same two shadow layers as --drop in app.css (canvas shadows use backing pixels).
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  const p = calm.matches ? 0 : elapsed / 800 % 1;
  ctx.beginPath(); ctx.arc(x, y, r + p * (v.o.region ? 26 : 18), 0, Math.PI * 2);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowOffsetY = 6 * v.d; ctx.shadowBlur = 18 * v.d; ctx.stroke();
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowOffsetY = 2 * v.d; ctx.shadowBlur = 4 * v.d; ctx.stroke();
  ctx.restore();
}

function drawRegionOverlay(v, ctx, now) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s];
  if (G.inset) drawInsets(v, ctx, box);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.55)';
  for (const m of v.maps) { const b = box(m); ctx.strokeRect(...b); }
  if (roamOn) drawRoam(ctx, box);
  opts.all ? drawAll(v, ctx, now) : v.maps.forEach(m => drawTrees(v, ctx, m, m.rx, m.ry));
  const hot = v.hover || v.press;
  if (hot && hot.area) {
    const b = box(hot.area);
    ctx.fillStyle = 'rgba(255,210,63,.28)'; ctx.fillRect(...b);
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.strokeRect(...b);
  }
  if (!roamOn || opts.all) for (const k of v.marks) if (v.shows(k)) drawMarker(v, ctx, k, hot && hot.mark === k);
  // place names, towns first, skipping any that would collide
  const [top] = v.pad(), used = [], zoomed = s * CELL >= 5;
  const order = v.maps.slice().sort((a, b) => isTown(b) - isTown(a) || a.id - b.id);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const m of order) {
    const [bx, by, bw, bh] = box(m), x0 = Math.max(bx, 0), y0 = Math.max(by, top), x1 = Math.min(bx + bw, v.w), y1 = Math.min(by + bh, v.h);
    if (x1 - x0 < 14 || y1 - y0 < 8) continue;
    const town = isTown(m), px = zoomed ? 14 : clamp(8 + s * 40, 10, 13);
    const text = zoomed ? m.n : town ? m.n.replace(/ (City|Town|Island|Plateau)$/, '') : m.n.replace('Route ', '');
    const n = zoomed && opts.on ? tally(m) : [0, 0], count = n[1] ? `  ${n[0]}/${n[1]}` : '';
    ctx.font = font(px); const w0 = ctx.measureText(text).width, w = w0 + (count ? ctx.measureText(count).width : 0) + 8, h = px + 5;
    if (!town && !zoomed && (w > bw + 2 || h > bh + 2)) continue;
    const cx = clamp((x0 + x1) / 2, w / 2 + 2, v.w - w / 2 - 2), cy = zoomed && bh > 90 ? y0 + h / 2 + 6 : (y0 + y1) / 2;
    if (used.some(u => Math.abs(u[0] - cx) < (u[2] + w) / 2 && Math.abs(u[1] - cy) < (u[3] + h) / 2)) continue;
    used.push([cx, cy, w, h]);
    ctx.fillStyle = 'rgba(0,0,0,.86)'; ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = town ? '#ffd23f' : '#f3eaff'; ctx.fillText(text, count ? cx - w / 2 + 4 + w0 / 2 : cx, cy + .5);
    if (count) { ctx.fillStyle = n[0] === n[1] ? LIME : '#b9a3d6'; ctx.textAlign = 'right'; ctx.fillText(count, cx + w / 2 - 4, cy + .5); ctx.textAlign = 'center'; }
  }
  drawSaved(v, ctx, box);
}

/* filled tiles with a sign on them: [tile, sign, path]. The legend draws the same paths */
const SIGN = {shop: ['#3558c8', '#fff', 'M-5-7L0-.5L5-7M0-.5V7.5M-4.5 1.2H4.5M-4.5 4.4H4.5'], trade: ['#fff', '#1b1026', 'M-6.5-3H6.5L3-6.5M6.5 3H-6.5L-3 6.5'], heal: ['#e8476a', '#fff', 'M0-6V6M-6 0H6']};
const signIcon = k => `<svg class="gl" viewBox="-10 -10 20 20" aria-hidden="true" style="background-color:${SIGN[k][0]};stroke:${SIGN[k][1]}"><path d="${SIGN[k][2]}"/></svg>`;
const signPath = Object.fromEntries(Object.entries(SIGN).map(([k, v]) => [k, new Path2D(v[2])]));
/* what can be missed: a triangle for gone for good, a diamond for choose one */
const MISS = {gone: ['M0-9L10 8H-10Z', 'M0-3V2.6M0 5.3V5.4', 'missable'], one: ['M0-10L10 0L0 10L-10 0Z', 'M-2-2.6L.7-4.6V4.6', 'choose one']};
const missPath = Object.fromEntries(Object.entries(MISS).map(([k, v]) => [k, [new Path2D(v[0]), new Path2D(v[1])]]));
const missIcon = (kind, text) => `<svg class="mi" viewBox="-12 -12 24 24" ${text ? `role="img" aria-label="${esc(text)}"` : 'aria-hidden="true"'}><path d="${MISS[kind][0]}"/><path class="in" d="${MISS[kind][1]}"/></svg>`;

const DIRS = {208: [0, 1], 209: [0, -1], 210: [-1, 0], 211: [1, 0]};
const WAY = {S: [0, 1], N: [0, -1], W: [-1, 0], E: [1, 0]};
const facings = t => t.f ? [...t.f].map(c => WAY[c]) : DIRS[t.dr] ? [DIRS[t.dr]] : t.dr === 1 ? [DIRS[209], DIRS[208]] : t.dr === 2 ? [DIRS[210], DIRS[211]] : Object.values(DIRS);
/* Tiles a trainer covers. Only trainers with a real trainer header have sight (t.s); everyone else gets none. */
function sightTiles(t) {
  const beam = [], patrol = [];
  if (t.s === null || !t.s) return {beam, patrol};
  const walk = t.mv === 254 && (t.dr === 1 || t.dr === 2) ? 3 : 0;
  for (const [dx, dy] of facings(t)) {
    for (let i = 1; i <= walk; i++) patrol.push([t.x + dx * i, t.y + dy * i]);
    for (let i = 1; i <= t.s; i++) beam.push([t.x + dx * (walk + i), t.y + dy * (walk + i)]);
  }
  return {beam, patrol};
}

/* everything on the overworld: each map in view draws its own overlay, seen from that map's corner. Anything outside the window is skipped. */
function drawAll(v, ctx, now) {
  const used = [], far = CELL * v.s;
  for (const m of v.maps) {
    const x = v.x - m.rx, y = v.y - m.ry;
    if (-x * v.s > v.w + far || -y * v.s > v.h + far || (m.pw - x) * v.s < -far || (m.ph - y) * v.s < -far) continue;
    drawMapOverlay({maps: [m], marks: [], x, y, s: v.s, w: v.w, h: v.h, o: {}, used}, ctx, now);
  }
}

/* the trainers, Pokemon, shops, trades, healers, items and (when they are only dots) exits nearest to this point of the overworld, as one hit. Several on one tile share it. */
function thingAt(v, px, py, reach) {
  const wx = v.x + px / v.s, wy = v.y + py / v.s, c = CELL * v.s, half = Math.max(c / 2, 3), slack = (reach + 3) / v.s;
  let d = reach + 1e-6, hit = null;
  for (const m of v.maps) {
    if (wx < m.rx - slack || wy < m.ry - slack || wx > m.rx + m.pw + slack || wy > m.ry + m.ph + slack) continue;
    const at = (x, y, k, label) => {
      if (hidden(k)) return;
      const dx = Math.abs((m.rx + (x + .5) * CELL - v.x) * v.s - px), dy = Math.abs((m.ry + (y + .5) * CELL - v.y) * v.s - py);
      const q = Math.hypot(Math.max(0, dx - half), Math.max(0, dy - half)) + Math.hypot(dx, dy) * 1e-3;
      if (hit && hit.area === m && hit.x === x && hit.y === y) { hit.label += ', ' + label; hit.key += k; }
      else if (q < d) { d = q; hit = {key: 'i' + m.id + k, area: m, label, spot: [(x + .5) * CELL, (y + .5) * CELL], x, y, d}; }
    };
    for (const q of entries(m)) if (!q.v || q.v === saveOf()) at(q.x, q.y, q.k || q.el, q.label);
    for (const [x, y] of m.hl) at(x, y, 'heal', 'Healer');
    for (const k of m.m) if (k.c.length && !v.near(k)) for (const c of k.c) at(c[0], c[1], 'exit' + m.m.indexOf(k), markLabel(k));
    m.vi.forEach((i, n) => at(i[0], i[1], m.vk[n], itemName(i[2])));
    m.hi.forEach((i, n) => at(i[0], i[1], m.hk[n], itemName(i[2]) + ' (hidden)'));
    m.xt.forEach((i, n) => at(i[1], i[2], m.xk[n], itemName(i[3])));
  }
  return hit;
}

function drawMapOverlay(v, ctx, now) {
  const m = v.maps[0], c = CELL * v.s, X = x => (x * CELL - v.x) * v.s, Y = y => (y * CELL - v.y) * v.s;
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < m.w * 2 && y < m.h * 2;
  const off = (x, y) => X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h, tiny = v.used && c < 7;
  const dotAt = (x, y, col) => dot(ctx, X(x) + c / 2, Y(y) + c / 2, col);
  const tile = (x, y, fill, line, lw) => { if (off(x, y)) return; ctx.fillStyle = fill; if (tiny) return ctx.fillRect(X(x), Y(y), c, c); ctx.fillStyle = fill; ctx.fillRect(X(x), Y(y), c, c); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeRect(X(x) + lw / 2, Y(y) + lw / 2, c - lw, c - lw); };
  const lw = clamp(c / 14, 1, 3);
  const sign = (x, y, k, fill) => {
    if (off(x, y)) return; if (tiny) return dotAt(x, y, fill || SIGN[k][0]);
    tile(x, y, fill || SIGN[k][0], '#1b1026', lw); ctx.save(); ctx.translate(X(x) + c / 2, Y(y) + c / 2); ctx.scale(c / 21, c / 21);
    ctx.lineWidth = k === 'heal' ? 4 : 2.4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = SIGN[k][1]; ctx.stroke(signPath[k]); ctx.restore();
  };
  const faint = k => { ctx.globalAlpha = has(k) && !back2(k) ? .3 : 1; };
  const trs = m.tr.filter(t => !hidden(rowKey(t)));
  drawTrees(v, ctx, m, 0, 0);
  for (const t of trs) {
    const z = sightTiles(t); faint(rowKey(t));
    for (const p of z.patrol) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,40,.22)', 'rgba(220,50,0,.6)', lw);
    for (const p of z.beam) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,0,.42)', 'rgba(200,45,0,.95)', lw);
  }
  for (const t of trs) if (t.fl) {                          // Trainer Fly: arrow = the step that brings you onto the tile
    const [x, y, way] = t.fl, [dx, dy] = WAY[way], mx = X(x) + c / 2, my = Y(y) + c / 2, q = c * .26; faint(rowKey(t));
    tile(x, y, FLY, '#1b1026', lw); ctx.strokeStyle = '#1b1026'; ctx.lineWidth = Math.max(1.5, c * .12); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(mx - dx * q, my - dy * q); ctx.lineTo(mx + dx * q, my + dy * q); ctx.moveTo(mx + dy * q, my + dx * q); ctx.lineTo(mx + dx * q, my + dy * q); ctx.lineTo(mx - dy * q, my - dx * q); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const hot = v.hover;
  for (const k of v.marks) drawMarker(v, ctx, k, hot && hot.mark === k);
  const box = (x, y, col) => { if (off(x, y)) return; if (tiny) return dotAt(x, y, col); ctx.lineWidth = lw + 1; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(X(x), Y(y), c, c); ctx.lineWidth = lw + .5; ctx.strokeStyle = col; ctx.strokeRect(X(x) + lw, Y(y) + lw, c - lw * 2, c - lw * 2); };
  const put1 = (x, y, col, k) => { faint(k); box(x, y, back2(k) ? LIME : col); };
  for (const [x, y] of m.hl) sign(x, y, 'heal');
  const clerks = new Map(m.sh.flatMap(q => [q.at, q.at2]).filter(Boolean).map(a => [a.join(), a])); for (const [x, y] of clerks.values()) sign(x, y, 'shop');
  for (const t of m.td) if (!hidden(t.k)) { faint(t.k); sign(t.x, t.y, 'trade', back2(t.k) && LIME); }
  ctx.globalAlpha = 1;
  const seenAt = new Set(), pm = m.pm.filter(p => !hidden(p.k)).filter(p => { const k = `${p.x},${p.y},${p.n}`; return !seenAt.has(k) && seenAt.add(k); });      // Gold and Silver: one place, one label
  const vi = m.vi.map((i, n) => [i, m.vk[n]]).filter(q => !hidden(q[1])), hi = m.hi.map((i, n) => [i, m.hk[n]]).filter(q => !hidden(q[1])), xt = m.xt.map((i, n) => [i, m.xk[n]]).filter(q => !hidden(q[1]));
  for (const [i, k] of vi) put1(i[0], i[1], '#5a96ff', k);
  for (const [i, k] of xt) put1(i[1], i[2], XT[i[0]][0], k);
  for (const p of pm) put1(p.x, p.y, PM[p.t][0], p.k);
  for (const [i, k] of hi) put1(i[0], i[1], '#ff3b3b', k);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of trs) {
    if (off(t.x, t.y)) continue;
    if (tiny) { faint(rowKey(t)); dotAt(t.x, t.y, back2(rowKey(t)) ? '#6f9a12' : '#ff7800'); continue; }
    faint(rowKey(t)); tile(t.x, t.y, back2(rowKey(t)) ? '#6f9a12' : '#ff7800', '#1b1026', lw);
    const mx = X(t.x) + c / 2, my = Y(t.y) + c / 2, r = c * .4;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    for (const [dx, dy] of facings(t)) {
      ctx.beginPath(); ctx.moveTo(mx + dx * r, my + dy * r);
      if (facings(t).length === 1) { ctx.lineTo(mx - dx * r * .5 + dy * r, my - dy * r * .5 + dx * r); ctx.lineTo(mx - dx * r * .5 - dy * r, my - dy * r * .5 - dx * r); }
      else { ctx.lineTo(mx + dy * r * .45, my + dx * r * .45); ctx.lineTo(mx - dy * r * .45, my - dx * r * .45); }
      ctx.fill();
    }
    if (v.used && c < 12) continue;
    ctx.font = font(Math.max(10, c * .62)); ctx.lineWidth = Math.max(2.5, c * .16); ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000'; ctx.strokeText(t.id, mx, my + .5); ctx.fillStyle = '#fff'; ctx.fillText(t.id, mx, my + .5);
  }
  if (c >= 9 || v.used) {                                   // missable signs sit on the tile's corner, over whatever is drawn there; white dots when tiny
    const r = clamp(c * .3, 5, 10), put2 = (x, y, kind) => {
      if (off(x, y)) return;
      if (c < 9) { const w = X(x) + Math.max(c, 6) / 2 + c / 2, q = Y(y) + c / 2 - Math.max(c, 6) / 2; ctx.fillStyle = '#1b1026'; ctx.fillRect(w - 2, q - 2, 4, 4); ctx.fillStyle = '#fff'; return ctx.fillRect(w - 1, q - 1, 2, 2); }
      ctx.save(); ctx.translate(X(x) + c - r * .45, Y(y) + r * .45); ctx.scale(r / 10, r / 10); ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = 5; ctx.strokeStyle = '#1b1026'; ctx.stroke(missPath[kind][0]); ctx.fillStyle = '#fff'; ctx.fill(missPath[kind][0]); ctx.lineWidth = 2.8; ctx.stroke(missPath[kind][1]); ctx.restore();
    };
    for (const [x, y, k, row = k] of [...vi, ...hi].map(([i, k]) => [i[0], i[1], k]).concat(xt.map(([i, k]) => [i[1], i[2], k]), [...pm, ...trs, ...m.td.filter(t => !hidden(t.k))].map(t => [t.x, t.y, t.k, rowKey(t)]))) if (m.mi[k]) { faint(row); put2(x, y, m.mi[k][0]); }
    ctx.globalAlpha = 1; for (const q of m.sh) if (q.mi) put2(...q.at, q.mi[0]);
  }
  const me = savedSpot(); if (me && me[0] === m && inside([me[1], me[2]])) you(ctx, X(me[1]) + c / 2, Y(me[2]) + c / 2);
  ctx.globalAlpha = 1;
  // item labels: above the tile, or wherever the first free slot is
  if (c >= 12) {
    const px = clamp(c * .5, 11, 15), h = px + 5;
    const used = v.used || []; used.push(...[...trs, ...m.td, ...m.hl.map(([x, y]) => ({x, y})), ...[...clerks.values()].map(([x, y]) => ({x, y}))].map(t => [X(t.x) + c / 2, Y(t.y) + c / 2, c]));       // keep trainer numbers and signs readable
    const pmText = p => [[p.x, p.y, plain(species(p.n)), p.h === TRAP], p.k];
    ctx.font = font(px, 600);
    for (const [list, bg] of [[vi, '#143ca0'], [hi, '#a00a0a'], [xt.map(([i, k]) => [[i[1], i[2], i[3]], k]), '#1d5a34'], [pm.filter(p => p.t === 'gift').map(pmText), PM.gift[1]], [pm.filter(p => p.t !== 'gift').map(pmText), PM.wild[1]]]) for (const [[x, y, n, spare], k] of list) {
      if (X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h) continue;
      const text = itemName(n), w = ctx.measureText(text).width + 8;
      const lx = clamp(X(x) + c / 2, w / 2 + 1, v.w - w / 2 - 1);
      const spots = [Y(y) - h / 2 - 2, Y(y) + c + h / 2 + 2, Y(y) - h * 1.5 - 3, Y(y) + c + h * 1.5 + 3];
      const free = spots.find(q => q > h / 2 - 1 && q < v.h - h / 2 + 1 && !used.some(u => Math.abs(u[0] - lx) < (u[2] + w) / 2 && Math.abs(u[1] - q) < (h + (u[2] === c ? c : h)) / 2)); if (free === undefined && spare) continue;      // 22 floor traps side by side
      const ly = free === undefined ? spots[0] : free;
      used.push([lx, ly, w]);
      faint(k); ctx.fillStyle = back2(k) ? LIME : bg; ctx.fillRect(lx - w / 2, ly - h / 2, w, h); ctx.fillStyle = back2(k) ? '#1b1026' : '#fff'; ctx.fillText(text, lx, ly + .5); ctx.globalAlpha = 1;
    }
  }
}

/* ---------- words ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const MALE = '<svg class="sx" viewBox="0 0 12 12" role="img" aria-label="male"><circle cx="4.6" cy="7.4" r="3.2"/><path d="M7 5l3.6-3.6M7.6 1.2h3.2v3.2"/></svg>';
const FEMALE = '<svg class="sx" viewBox="0 0 12 12" role="img" aria-label="female"><circle cx="6" cy="4.2" r="3.2"/><path d="M6 7.4v4.2M4 9.6h4"/></svg>';
const rich = s => esc(s).replace(/\u2642/g, MALE).replace(/\u2640/g, FEMALE);
const plain = s => s.replace(/\u2642/g, ' (male)').replace(/\u2640/g, ' (female)');
const title = s => s.replace(/_/g, ' ').toLowerCase().replace(/(^|[^a-z'])([a-z])/g, (_, a, b) => a + b.toUpperCase());
const SPECIES = {NIDORAN_M: 'Nidoran\u2642', NIDORAN_F: 'Nidoran\u2640', MR_MIME: 'Mr. Mime', FARFETCHD: "Farfetch'd"};
const species = n => SPECIES[n] || title(n);
const itemName = n => /^[A-Z0-9_]+$/.test(n) ? title(n).replace(/^(Pp|Hp) /, x => x.toUpperCase()).replace('Poke ', 'Pok\u00e9 ').replace(/^X (\w)/, 'X $1') : n;
const trainerName = t => t.n ? `${t.c} ${t.n}` : t.c;
const isTown = m => GEN2 ? !!m.town && !/^Route /.test(m.n) : m.id < 11;
const XT = {tree: ['#5fd08a', 'berry or apricorn tree'], item: ['#5fd08a', 'gift']};
const PM = {gift: ['#5fd08a', '#1d5a34', 'gift Pok\u00e9mon'], wild: ['#b98cff', '#5b2f94', 'overworld Pok\u00e9mon'], battle: ['#b98cff', '#5b2f94', 'overworld Pok\u00e9mon']}, TRAP = 'Floor trap';
const names = k => k.d.map(d => G.maps[d[0]].n);
const VERB = {warp: 'To', lift: 'Elevator to', edge: 'Walk to', hole: 'Fall to', script: 'To'};
const markLabel = k => k.d.length > 1 ? (k.k === 'lift' ? `Elevator: ${k.d.length} floors` : `${k.d.length} destinations`) : `${VERB[k.k]} ${names(k)[0]}`;

/* ---------- the two views ---------- */
/* big landscape windows: map left at full height, data right and scrolling on its own. Same query in app.css. */
const wide = matchMedia('(min-width:1100px) and (min-height:560px) and (orientation:landscape)');
const scroller = () => wide.matches ? $('info') : $('body');
const jump = top => scroller().scrollTo({top, behavior: calm.matches ? 'auto' : 'smooth'});
const offsetIn = el => scroller().scrollTop + el.getBoundingClientRect().top - scroller().getBoundingClientRect().top;
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - tapped < 150) { e.stopPropagation(); e.preventDefault(); } }, true);
let stack = [], cur = null;
const barH = () => $('bar').offsetHeight;
const region = new View($('regionCanvas'), {
  region: true, max: 4, pressable: true, pad: () => [barH(), 0, 0, 0],
  touched: () => $('hint').classList.add('gone'),
  tap: h => roamOn ? roamPick(h) : h.mark ? follow(h.mark, true) : openMap(h.area.id, null, true, h.spot),
});
const local = new View($('mapCanvas'), {
  max: 5, wheelNeedsCtrl: () => !wide.matches, hidden: () => !cur,
  moved: v => { v.c.style.touchAction = !wide.matches && v.H * v.s <= v.h + 1 ? 'pan-y' : 'none'; },   // short maps let the page scroll
  tap: h => h.mark ? follow(h.mark, false) : h.entry && showEntry(h.entry),
});

/* ---------- modal ---------- */
function follow(k, fresh) {
  const way = [k.from, k];
  if (k.d.length === 1) return openMap(k.d[0][0], k.d[0], fresh, null, way);
  $('chooserTitle').textContent = k.k === 'lift' ? 'Which floor?' : 'Where to?';
  $('chooserNote').textContent = k.n || ''; $('chooserNote').hidden = !k.n;
  const list = $('chooserList'); list.textContent = '';
  for (const d of k.d) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = G.maps[d[0]].n; b.dataset.map = d[0];
    b.onclick = () => { closeChooser(); openMap(d[0], d, fresh, null, way); }; list.append(b);
  }
  $('chooser').hidden = false; $('tip').hidden = true; list.firstChild.focus({preventScroll: true});
}
let byKey = false;                                         // only move focus for keyboard users
addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true);
const closeChooser = () => { $('chooser').hidden = true; };

/* Browser history. The plain region is entry 0; opening a map or the list adds one entry, always from a tap, never while
   going back (Chrome and Safari skip entries a page adds on its own). An entry's state says what it shows:
   d = steps above entry 0, c = map key, was = keys of the maps under it, menu = 1 the list is open, 2 the options,
   over = how many of the newest maps in `was` have no entry of their own. */
const DEEP = 40;                                            // browsers keep about 50 entries; more would push out the front page
const START = location.pathname + location.search;
let depth = 0, over = 0, leaving = false, blank = false;
const keyOf = m => GEN2 ? m.c : m.id, byName = c => c === null || c === undefined ? undefined : GEN2 ? G.list.find(m => m.c === c) : G.maps[c];
const here = () => { const q = history.state; return q && q.d !== undefined ? q : null; };
function write(how, menu) {
  try { history[how]({d: depth, c: cur ? keyOf(cur) : null, was: stack.map(p => p.c), from: [...stack.map(p => p.from || null), cur ? from : null], over, menu: menu || 0}, '', cur ? '#' + slug(cur) : START); return here().d === depth; }
  catch (e) { return false; }                               // browsers limit how often this may be called
}
function record(menu) {                                     // call after something new was opened
  if (leaving) return;                                      // settle() does it on arrival
  const q = here(), under = q && q.c !== null ? q.was.length : -1, old = over;
  if (menu) { depth++; if (!write('pushState', menu)) depth--; return; }
  if (q && q.menu) { over = Math.max(0, stack.length - under - 1); write('replaceState'); }        // the map takes the list's entry
  else if (depth >= DEEP) { over = Math.max(0, stack.length - under + old); write('replaceState'); }
  else { over = Math.max(0, stack.length - under - 1); depth++; if (!write('pushState')) { depth--; over = old + 1; } }
}
let late = 0;
function leave(n) { if (n > 0 && !leaving) { leaving = true; clearTimeout(late); late = setTimeout(() => { leaving = false; }, 1500); history.go(-n); } }
/* after leave(): the page already shows the right thing, make the entries agree, including taps made in the meantime */
function settle() {
  leaving = false; clearTimeout(late);
  if (blank && !depth) { const m = cur, st = stack; cur = null; stack = []; over = 0; write('replaceState'); cur = m; stack = st; blank = false; }
  const q = here(), have = q && q.c !== null ? [...q.was, q.c] : [], want = cur ? [...stack.map(p => p.c), keyOf(cur)] : [];
  let same = 0; while (same < have.length && have[same] === want[same]) same++;
  const extra = have.length - same, steps = cur ? Math.min(depth, extra - Math.min(over, extra)) : depth;
  if (steps) return leave(steps);
  blank = false;
  if (extra) { over = Math.max(0, want.length - (have.length - over)); write('replaceState'); }
  else if (want.length > have.length) record();
  if (level) { const l = level; record(1); if (l > 1) record(2); }
}
function land(q) {                                          // show what an entry holds
  closeChooser(); if (!$('menu').hidden) hideMenu(); if (!$('imp').hidden) closeImport();
  const m = q ? byName(q.c) : fromHash();
  if (!m) hideSheet();
  else {
    const known = cur ? [...stack, snapshot()] : stack, was = q ? q.was : [], saved = known[was.length];
    const doors = q && q.from || []; stack = was.map((c, i) => known[i] && known[i].c === c ? known[i] : {c, id: (byName(c) || {}).id, from: doors[i]}); from = doors[was.length] || null;
    if (cur !== m) show(m.id, null, saved && saved.c === keyOf(m) ? saved : null); else backLabel();
  }
  if (q && q.menu) showMenu(q.menu === 2 ? 2 : 1);
}
addEventListener('popstate', () => {
  if (!G) return;                                           // setVersion reads the entry when the data is there
  const q = here(); depth = q ? q.d : 0; over = q ? q.over : 0;
  if (leaving) settle();
  else if (q && depth && q.c !== null && !byName(q.c)) history.back();   // a map only the other version has
  else land(q);
});
addEventListener('pageshow', () => { leaving = false; });

/* `from` is the outdoor door the player came in by, [map key, x, y], carried from map to map; null when he did not walk in.
   A map with its own doors to the outside goes by those, unless he came through one of them. */
let from = null;
const outside = m => m.rx !== undefined, doorsOf = m => m.doors || (m.doors = new Set(m.m.flatMap(k => k.d.map(d => d[0])).filter(i => outside(G.maps[i]))));
const everyCenter = m => GEN2 ? /^(POKECENTER_2F|TRADE_CENTER|COLOSSEUM|TIME_CAPSULE)$/.test(m.c) : m.id === 239 || m.id === 240;
function entrance(m, f = from) {                            // [map id, x, y] or null
  if (outside(m)) return null;
  const o = f && byName(f[0]);
  return o && (!doorsOf(m).size || doorsOf(m).has(o.id)) ? [o.id, f[1], f[2]] : everyCenter(m) ? null : m.up || null;
}
const keyed = e => e && [keyOf(G.maps[e[0]]), e[1], e[2]];
function trace(id, way) {
  const m = G.maps[id], a = way && G.maps[way[0]]; if (!a || outside(m)) return null;
  if (outside(a)) return [keyOf(a), ...(way[1].c[0] || [])];
  const f = a === cur && from || keyed(entrance(a, null)), o = f && byName(f[0]), jump = way[1].d.length > 1 || way[1].k === 'script';     // trains, link club stairs: you may come out elsewhere
  return jump && doorsOf(m).size && !(o && doorsOf(m).has(o.id)) ? keyed(entrance(m, null)) : f;
}
function openMap(id, arrive, fresh, spot, way) {
  const f = trace(id, way);
  if (fresh || !cur) stack = []; else stack.push(snapshot());
  from = f;
  $('hint').classList.add('gone'); show(id, arrive, null, spot); record();
}
const snapshot = () => ({id: cur.id, c: keyOf(cur), from, top: scroller().scrollTop, v: [...local.mid(), local.s]});
const below = () => stack.filter(p => G.maps[p.id]).pop();  // maps the other version lacks are passed over
function goBack() {
  const p = below(); if (!p) return;
  const n = stack.length - stack.indexOf(p), mine = Math.min(over, n);
  stack.length -= n; from = p.from || null; show(p.id, null, p); if (leaving) return;   // settle() catches up
  over -= mine;
  if (n > mine) leave(n - mine); else write('replaceState');
}
function backLabel() { const p = below(); $('back').disabled = !p; $('back').setAttribute('aria-label', p ? 'Back to ' + G.maps[p.id].n : 'Back'); }

const startScale = m => floorStep(clamp(local.fitScale(), Math.min(1.375, local.w / Math.min(m.pw, 256)), 3.5) * local.d) / local.d;
const whereIs = (id, e = entrance(G.maps[id], null)) => { const m = G.maps[id]; return outside(m) ? 'Outdoors' : e ? `${isTown(G.maps[e[0]]) ? 'In' : 'Off'} ${G.maps[e[0]].n}` : everyCenter(m) ? 'In every Pok\u00e9mon Center' : 'Reached by script'; };
const slug = m => fold(m.n).replace(/ +/g, '-');              // deep link: gen2/#route-30
const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); return h && G.list.find(m => slug(m) === h); };
function show(id, arrive, saved, spot) {
  const m = G.maps[id], first = !cur;
  cur = m; document.body.classList.add('open'); $('sheet').hidden = $('scrim').hidden = false; $('region').inert = true; $('tip').hidden = true;
  $('title').textContent = m.n;
  const e = entrance(m); $('where').textContent = whereIs(id, e); $('find').hidden = !e && !outside(m);
  backLabel();
  local.stop(); local.pts.clear(); local.hover = local.press = local.pulse = null;
  local.maps = [m]; local.marks = m.m.filter(k => k.c.length); local.W = m.pw; local.H = m.ph;
  freeze(); renderInfo(m); layoutPane(); hbBox();
  if (saved && saved.v) local.center(...saved.v);
  else {
    const s = startScale(m);
    const p = arrive && arrive[1] !== null ? [(arrive[1] + .5) * CELL, (arrive[2] + .5) * CELL] : spot || [m.pw / 2, m.ph / 2];
    local.center(p[0], p[1], s);
    if (arrive && arrive[1] !== null) local.pulse = {x: p[0], y: p[1], t: performance.now()};
  }
  $('body').scrollTop = 0; scroller().scrollTop = saved && saved.top || 0;
  if (first || document.activeElement === document.body) $('title').focus({preventScroll: true});
}
/* ---------- list of every map ---------- */
const fold = s => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();   // ignore accents and punctuation
const count = id => { if (!opts.on) return ''; const [a, b] = tally(G.maps[id]); return b ? `<em${a === b ? ' class="all"' : ''}>${a}/${b}</em>` : ''; };
function fillMenu() {
  const words = fold($('search').value).split(' ').filter(Boolean);
  const all = Object.keys(G.maps).map(id => ({id: +id, n: G.maps[id].n, w: whereIs(id), own: words.every(w => fold(G.maps[id].n).includes(w))}));
  const hits = all.filter(m => { const t = fold(m.n + ' ' + m.w); return words.every(w => t.includes(w)); })
    .sort((a, b) => b.own - a.own || a.n.localeCompare(b.n, 'en', {numeric: true}));
  quick();
  $('count').textContent = !hits.length ? 'No maps match' : hits.length === all.length ? `${all.length} maps` : `${hits.length} of ${all.length} maps`;
  $('list').innerHTML = hits.map(m => `<button type="button" data-map="${m.id}"${cur === G.maps[m.id] ? ' aria-current="true"' : ''}>${esc(m.n)}<span>${esc(m.w)}</span>${count(m.id)}</button>`).join('');
}
let level = 0;                                              // 0 closed, 1 list, 2 options
function openMenu() { if (G && !level) { showMenu(1); record(1); } }
function openOptions() { if (level === 1) { showOptions(); record(2); } }
function showOptions() { level = 2; $('listView').hidden = true; $('optView').hidden = false; $('search').blur(); renderOpts(); $('optBody').scrollTop = 0; if (byKey) $('optBack').focus(); }
function showMenu(l) {
  if (l === 2) { $('menu').hidden = false; $('tip').hidden = true; $('region').inert = $('sheet').inert = $('bar').inert = true; region.stop(); local.stop(); return showOptions(); }
  level = 1; $('listView').hidden = false; $('optView').hidden = true;
  $('search').value = ''; $('menu').hidden = false; $('tip').hidden = true; $('region').inert = $('sheet').inert = $('bar').inert = true; region.stop(); local.stop();
  fillMenu(); $('list').scrollTop = 0;
  if (matchMedia('(hover:hover)').matches) $('search').focus();   // on phones the keyboard would hide the list
}
function closeMenu() { hideMenu(); const q = here(); if (q && q.menu) leave(q.menu === 2 ? 2 : 1); }
function hideMenu() {
  level = 0;
  $('menu').hidden = true; $('search').blur(); $('sheet').inert = $('bar').inert = false; $('region').inert = !!cur;
  if (byKey) $('menuBtn').focus({preventScroll: true});
}
const pickMap = id => { const same = cur && cur === G.maps[id]; if (same || depth > DEEP) closeMenu(); else hideMenu(); if (!same) openMap(id, null, false); };
$('optBtn').onclick = openOptions; $('optBack').onclick = () => { if (here() && here().menu === 2) history.back(); else { showMenu(1); } }; $('optClose').onclick = closeMenu;
$('menuBtn').onclick = openMenu; $('menuClose').onclick = closeMenu; $('menu').onclick = e => { if (e.target === $('menu')) closeMenu(); };
$('search').addEventListener('input', () => { fillMenu(); $('list').scrollTop = 0; });
$('search').addEventListener('keydown', e => { const b = $('list').firstElementChild; if (e.key === 'Enter' && b && !e.isComposing) { e.preventDefault(); pickMap(+b.dataset.map); } });
$('list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickMap(+b.dataset.map); });
$('list').addEventListener('touchmove', () => $('search').blur(), {passive: true});

function layoutPane() {
  if (!cur) return;
  if (wide.matches) { $('mapCanvas').style.height = $('body').clientHeight + 'px'; return local.resize($('pane').clientWidth, $('body').clientHeight); }
  const w = $('body').clientWidth, room = $('body').clientHeight, s = Math.min(3.5, w / cur.pw);
  const h = Math.round(clamp(Math.max(cur.ph * s, Math.min(cur.ph * 1.375, room * .5)), 170, room * .56));
  $('mapCanvas').style.height = h + 'px'; local.resize(w, h);
}
function closeSheet() {
  if (!cur) return;
  hideSheet(); over = 0; blank = true; if (depth) leave(depth); else write('replaceState');
}
function hideSheet() {
  if (!cur) return;
  cur = null; stack = []; $('sheet').hidden = $('scrim').hidden = true; $('region').inert = false; closeChooser();
  document.body.classList.remove('open'); region.dirty(); if (byKey) $('regionCanvas').focus({preventScroll: true});
}
function findOnRegion() {
  const m = cur, e = entrance(m); if (!e && !outside(m)) return; let [id, x, y] = e || [m.id];
  closeSheet(); const o = G.maps[id];
  $('hint').classList.add('gone');
  if (x === undefined) {
    region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2));
    x = o.w - .5; y = o.h - .5;
  } else region.fly(o.rx + (x + .5) * CELL, o.ry + (y + .5) * CELL, 1);
  region.pulse = {x: o.rx + (x + .5) * CELL, y: o.ry + (y + .5) * CELL, t: performance.now()}; region.dirty();
}

/* ---------- tables ---------- */
const VERS = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'};
const mon = e => `<div${opts.on ? cls('own' + dexOf(e[0]), 'mon') : ' class="mon"'}><b>${rich(species(e[0]))}</b><i>${e[1].toFixed(1)}%</i><small>Lv ${e[2].replace('-', '\u2013')}</small><small>catch ${e[3] === null ? '?' : e[3]}</small>${dexCheck(e[0])}</div>`;
/* checkboxes. With the tracker off all of these return nothing. */
const cls = (k, c = '') => { const l = [c, has(k) ? 'done' : '', back2(k) ? 'was' : ''].filter(Boolean).join(' '); return ` data-row="${k}"${l ? ` class="${l}"` : ''}`; };
const tick = (k, name, text = '') => !opts.on || !k ? '' : `<label class="ck"><input type="checkbox" data-k="${esc(k)}" aria-label="${esc(name)}"${has(k) ? ' checked' : ''}>${text ? `<span>${text}</span>` : ''}</label>`;
const dexCheck = n => { const i = dexOf(n), s = plain(species(n)); return opts.on && i ? `<div class="dex">${tick('seen' + i, 'Seen ' + s, 'Seen')}${tick('own' + i, 'Caught ' + s, 'Caught')}</div>` : ''; };
const allDone = n => `<p class="note all">All done (${n})</p>`;
/* a list without its hidden rows: rows is [key, html] */
const listed = (rows, wrap = h => h) => { const left = rows.filter(q => !hidden(q[0])); return left.length || !rows.length ? wrap(left.map(q => q[1]).join('')) : allDone(rows.length); };
const mons = (l, g) => inCol(g, () => listed(l.map(e => ['own' + dexOf(e[0]), mon(e)])));   // g: this column has its own progress
function columns(m, pick, empty) {
  const vs = Object.keys(m.e);
  return `<div class="cols${vs.length > 1 ? ' two' : ''}">` + vs.map(v => {
    const [rate, list] = pick(m.e[v]);
    return `<div data-ver="${v}"><p class="vh ${v}">${VERS[v]}${rate ? `<span>rate ${rate}</span>` : ''}</p>${list.length ? mons(list, v) : `<p class="note">${empty}</p>`}</div>`;
  }).join('') + '</div>';
}
const team = p => p.map(p => `<div class="pk"><b>${rich(p[0])}</b> L${p[1]}${p[3] ? ` <em>holds ${esc(p[3])}</em>` : ''}<ul>${p[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
/* rematches: r2:<key>, r3:<key> ... beside the key of the first battle. They have checkboxes but no part in any total. */
const again = t => t.k ? (t.re || []).filter(q => q.t === 'Phone rematch').map((q, i) => `r${i + 2}:${t.k}`) : [];
const rowKey = t => t.k ? [t.k, ...again(t)].join('|') : t.k;
// Rival starter -> the player's original choice, not the rival's evolution.
const playerStarter = q => ({Totodile: 'Chikorita', Croconaw: 'Chikorita', Feraligatr: 'Chikorita', Chikorita: 'Cyndaquil', Bayleef: 'Cyndaquil', Meganium: 'Cyndaquil', Cyndaquil: 'Totodile', Quilava: 'Totodile', Typhlosion: 'Totodile'})[plain(q.p[q.p.length - 1][0])];
const teamAt = {};                                          // which team of a trainer is open
function teams(m, t) {                                      // one team at a time, with a switch when there are more
  const l = [{p: t.p || [], n: t.n, t: t.th}, ...(t.re || [])]; if (l.length === 1) return team(l[0].p);
  const id = `${G.key}-${m.id}-${t.id}`, kind = l[1].t, keys = [t.k, ...again(t)];
  const phone = kind === 'Phone rematch', name = (q, i) => kind === 'Depends on your starter' ? playerStarter(q) : kind === 'The second grunt' ? `Grunt ${i + 1}` : phone ? i ? `Rematch ${i}` : 'First' : t.th ? q.t : `Team ${i + 1}`;
  const next = opts.on && phone && t.k ? Math.max(0, keys.findIndex(k => !has(k))) : 0, at = Math.min(teamAt[id] === undefined ? next : teamAt[id], l.length - 1);   // tracking: the first battle left
  const short = phone && l.length > 3;
  const boxes = opts.on && phone && t.k ? `<div class="again">${keys.map((k, i) => tick(k, `#${t.id} ${plain(trainerName(t))}, ${i ? 'rematch ' + i : 'first battle'}`, i + 1)).join('')}</div>` : '';
  return `${boxes}${kind === 'Depends on your starter' ? '<p class="note">Player’s starter</p>' : ''}<div class="days teams" role="radiogroup" aria-label="${kind === 'Depends on your starter' ? 'Player’s starter' : 'Team'}">${l.map((q, i) => `<label><input type="radio" name="team-${id}" data-team="${id}" value="${i}" aria-label="${name(q, i)}"${i === at ? ' checked' : ''}><span aria-hidden="true">${short ? i + 1 : t.th ? q.t.split(' ').pop() : name(q, i)}</span></label>`).join('')}</div>${l.map((q, i) => `<div data-party="${i}"${i === at ? '' : ' hidden'}>${t.th ? `<h5>${esc(q.t)}</h5>` : ''}${q.n && q.n !== t.n ? `<h5>${esc(q.n)}</h5>` : ''}${team(q.p)}</div>`).join('')}`;
}
const HOURS = ['Morning', 'Day', 'Night'];
/* rows -> two version columns, or one when Gold and Silver agree */
function byVersion(m, pick) {
  const vs = Object.keys(m.e), list = vs.map(v => pick(m.e[v])), same = list.every(l => JSON.stringify(l) === JSON.stringify(list[0]));
  const col = (l, head, v) => `<div${v ? ` data-ver="${v}"` : ''}>${head}${l && l[1].length ? mons(l[1], v) : '<p class="note">None</p>'}</div>`;
  const rate = l => l && l[0] ? `<span>rate ${l[0]}%</span>` : '';
  if (same) return `<div class="cols">${col(list[0], vs.length > 1 ? `<p class="vh both">Gold and Silver${rate(list[0])}</p>` : `<p class="vh ${vs[0]}">${VERS[vs[0]]}${rate(list[0])}</p>`)}</div>`;
  return `<div class="cols two">${list.map((l, i) => col(l, `<p class="vh ${vs[i]}">${VERS[vs[i]]}${rate(l)}</p>`, vs[i])).join('')}</div>`;
}
/* variants of one table (time of day, rod, swarm, tree) share one row of radio buttons; the choice is kept in opts.v and holds on every map.
   data: what each option would show, null when it does not exist here. Equal data everywhere: shown once, no row. */
const VARIANTS = {time: ['Time of day', HOURS], rod: ['Rod', ['Old Rod', 'Good Rod', 'Super Rod']], swarm: ['Swarm', ['No swarm', 'Swarm']], tree: ['Tree', ['Rare', 'Good', 'Bad']]};
const hourNow = () => { const h = new Date().getHours(); return h >= 4 && h < 10 ? 0 : h >= 10 && h < 18 ? 1 : 2; };
function variants(id, kind, data, show) {
  const [label, names] = VARIANTS[kind], keys = data.map(d => JSON.stringify(d)), here = names.map((n, i) => i).filter(i => data[i] != null);
  if (!here.length) return '';
  if (here.every(i => keys[i] === keys[here[0]])) return (kind === 'rod' ? `<h4>${here.map(i => names[i]).join(', ')}</h4>` : '') + show(here[0]);
  const v = opts.v[kind], want = Number.isInteger(v) ? v : kind === 'time' ? hourNow() : 0, at = here.includes(want) ? want : here.filter(i => i < want).pop() ?? here[0];
  return `<div class="days pick" role="radiogroup" aria-label="${label}">${here.map(i => `<label><input type="radio" name="${kind}-${id}" data-pick="${kind}" value="${i}"${i === at ? ' checked' : ''}><span>${kind === 'tree' ? tier(i) : ''}${names[i]}</span></label>`).join('')}</div>${show(at)}`;
}
const each = (m, f) => { const l = Object.values(m.e).map(f); return l.some(q => q != null) ? l : null; };
const byTime = (m, id, key) => variants(id, 'time', HOURS.map((n, i) => each(m, e => e[key] && e[key][i])), i => byVersion(m, e => e[key] && e[key][i]));
function gen2Wild(m, h, none) {
  const any = k => Object.values(m.e).some(e => e[k]), sec = (id, name, html, note) => h.push(`<section data-s="${id}"><h3>${name}</h3>${note ? `<p class="note">${note}</p>` : ''}${html}</section>`);
  if (m.dark) h.push('<section><p class="note">Pitch dark until you use Flash. Colors here are the ones Flash gives.</p></section>');
  if (any('bug')) sec('bug', 'Bug-Catching Contest', byVersion(m, e => [0, e.bug || []]), 'Tuesday, Thursday and Saturday.');
  const SWARM = '<p class="note">After a phone call about it, for the rest of the day.</p>';
  const swarm = (id, normal, key, show) => variants(id, 'swarm', [each(m, e => e[normal]), each(m, e => e[key])], i => (i ? SWARM : '') + show(i ? key : normal));
  if (any('g') || any('sg')) sec('grass', m.cave ? 'Wild Pok\u00e9mon' : 'Grass', swarm('grass', 'g', 'sg', k => byTime(m, 'grass', k)));
  if (any('s') || any('ss')) sec('surf', 'Surfing', swarm('surf', 's', 'ss', k => byVersion(m, e => e[k])));
  const rod = (k, i) => { const at = t => e => e[k] && e[k][i] && [0, e[k][i][t]]; return variants('fish', 'time', [0, 0, 1].map(t => each(m, at(t))), t => byVersion(m, at(t === 2 ? 1 : 0))); };
  if (any('r') || any('sr')) sec('fish', 'Fishing', swarm('fish', 'r', 'sr', k => variants('fish', 'rod', [0, 1, 2].map(i => each(m, e => e[k] && e[k][i])), i => rod(k, i))), 'Something bites about half the time.');
  if (any('tree')) sec('tree', 'Headbutt trees', variants('tree', 'tree', [1, 0, 0].map((j, i) => [i, each(m, e => e.tree && e.tree[j])]), i => `<p class="note">Something falls out ${['80%', '50%', '10%'][i]} of the time.</p>${byVersion(m, e => e.tree && [0, e.tree[i ? 0 : 1]])}`), 'Which trees are rare depends on your Trainer ID.');
  if (any('rock')) sec('rock', 'Rock Smash', byVersion(m, e => e.rock && [0, e.rock[0]]), 'A broken rock hides something 40% of the time.');
  if (any('roam')) sec('roam', 'Roaming', `<p>${Object.values(m.e)[0].roam.join(', ')} at level 40, once they are released from Burned Tower.</p>${opts.on ? listed(Object.values(m.e)[0].roam.map(n => ['own' + dexOf(n), `<div${cls('own' + dexOf(n), 'mon')}><b>${n}</b>${dexCheck(n)}</div>`]), h => `<div class="cols">${h}</div>`) : ''}`);
  if (!['g', 's', 'r', 'tree', 'rock', 'bug'].some(any)) none.push('wild Pok\u00e9mon');
}
const item = (k, name, at, html) => { const b = `<button type="button" data-at="${at}">${html}</button>`; return opts.on && k ? `<span${cls(k, 'it')}>${tick(k, name)}${b}</span>` : b; };
/* what depends on the day of the week; maps with a lot of it get one radio button per day */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let today = null;
function weekRows(m, day) {
  return listed(m.wk.filter(w => day === undefined || w.d.includes(day)).map(w => [w.k, `<div${opts.on && w.k ? cls(w.k, 'wk') : ' class="wk"'}>${day === undefined ? `<b>${w.d.map(d => DAYS[d]).join(', ')}${w.w ? ', ' + w.w : ''}</b>` : w.w ? `<b>${w.w[0].toUpperCase() + w.w.slice(1)}</b>` : ''}<div class="items xt">${item(w.k, w.t, w.at.join(), esc(w.t))}</div>${w.l ? `<ul>${w.l.map(l => `<li>${esc(l[0])}<span>\u00a5${l[1]}</span></li>`).join('')}</ul>` : ''}</div>`])) || '<p class="note">Nothing</p>';
}
function week(m) {
  if (!m.wkr) return `<section data-s="week"><h3>Day of the week</h3>${weekRows(m)}</section>`;
  if (today === null) today = new Date().getDay();
  return `<section data-s="week"><h3>Day of the week</h3><div class="days" role="radiogroup" aria-label="Day">${DAYS.map((d, i) => `<label><input type="radio" name="day" value="${i}" aria-label="${d}"${i === today ? ' checked' : ''}><span aria-hidden="true">${d[0]}</span></label>`).join('')}</div><div id="day">${weekRows(m, today)}</div></section>`;
}
/* ---------- shops, trades, gifts, overworld Pokemon, what can be missed ---------- */
const mark = (m, k) => m.mi[k] ? missIcon(...m.mi[k]) : '';
const missLine = q => q ? `<p class="miss">${missIcon(q[0])}${esc(q[1])}</p>` : '';
/* rows: [key, name]. One line per reason; names only when a list has more than one */
function missNote(m, rows) {
  const by = new Map(); for (const [k, n] of rows) if (m.mi[k] && !hidden(k)) { const t = m.mi[k].join('|'); by.set(t, [...(by.get(t) || []), n]); }
  return [...by].map(([t, l]) => { const [kind, text] = t.split('|'); return missLine([kind, by.size > 1 ? `${[...new Set(l)].join(', ')}: ${text[0].toLowerCase()}${text.slice(1)}` : text]); }).join('');
}
const dexRow = n => opts.on ? `<div class="mon"><b>${rich(species(n))}</b>${dexCheck(n)}</div>` : '';
const verHead = v => v ? `<p class="vh ${v}">${VERS[v]}</p>` : '';
function shopList(m) {
  const cost = (q, n) => q.c ? `${n} ${q.c}` : `\u00a5${n}`, at = q => Object.keys(SAVES).indexOf(q[0].v);     // both versions first, then one after the other
  return `<section data-s="shops"><h3>Shops</h3><div class="shops">${m.sh.map((q, i) => [q, i]).sort((a, b) => at(a) - at(b)).map(([q, i], j, l) => inCol(q.v, () => `${j && l[j - 1][0].v === q.v ? '' : verHead(q.v)}<div class="shop" id="s${i}"${q.v ? ` data-ver="${q.v}"` : ''}><header><button type="button" data-at="${q.at}">${q.t}</button>${q.w ? `<span>${esc(q.w)}</span>` : ''}</header>${missLine(q.mi)}<ul>${q.l.map(([n, p, l, note]) => `<li><b>${l ? `${rich(species(n))} L${l}` : esc(itemName(n))}${note ? `<small>${esc(note)}</small>` : ''}</b><span>${cost(q, p)}</span>${l ? dexCheck(n) : ''}</li>`).join('')}</ul></div>`)).join('')}</div></section>`;
}
const STAT = GEN2 ? ['HP', 'Attack', 'Defense', 'Speed', 'Sp. Atk', 'Sp. Def'] : ['HP', 'Attack', 'Defense', 'Speed', 'Special'];
const stats = n => `<p class="ty"><b>${rich(species(n))}</b> ${G.st[n][1].join(', ')}</p><dl class="st" aria-label="Base stats">${G.st[n][0].map((v, i) => `<div><dt>${STAT[i]}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const entry = (k, id, c, html) => `<article class="tr ${c}${has(k) ? ' done' : ''}${back2(k) ? ' was' : ''}"${opts.on && k ? ` data-row="${esc(k)}"` : ''} id="${id}">${html}</article>`;
const tradeList = m => `<section data-s="trades"><h3>Trades</h3>${listed(m.td.map((t, i) => { const say = `Gives ${species(t.get)}, wants ${species(t.want)}`; return [t.k, entry(t.k, 'd' + i, 'swap', `<header><button type="button" data-at="${t.x},${t.y}" aria-label="Show this trade on the map">${signIcon('trade')}</button><b>${rich(say)}</b>${tick(t.k, 'Trade: ' + plain(say))}</header>${missLine(m.mi[t.k])}${stats(t.get)}${t.evo ? stats(t.evo) : ''}<ul class="facts">${[`Nickname ${t.nick}`, ...t.f].map(x => `<li>${esc(x)}</li>`).join('')}</ul>${dexCheck(t.get)}${t.evo ? dexRow(t.evo) : ''}`)]; }))}</section>`;
function pmList(m, gift) {
  const l = m.pm.map((p, i) => [p, i]).filter(([p]) => (p.t === 'gift') === gift), traps = l.filter(([p]) => p.h === TRAP);
  const row = ([p, i]) => inCol(p.v, () => { const n = species(p.n); return hidden(p.k) ? null : (p.v ? `<div data-ver="${p.v}">` : '') + entry(p.k, 'p' + i, gift ? 'mon1 gift' : 'mon1', `<header><button type="button" data-at="${p.x},${p.y}">${rich(n)} L${p.l}</button>${p.v || p.h ? `<span>${[p.v && VERS[p.v], p.h && esc(p.h)].filter(Boolean).join(', ')}</span>` : ''}${tick(p.k, plain(n))}</header>${missLine(m.mi[p.k])}${p.sp ? opts.on ? p.sp.map(dexRow).join('') : `<p class="note">${p.sp.map(rich).join(', ')}</p>` : p.t === 'battle' ? '' : dexCheck(p.n)}`) + (p.v ? '</div>' : ''); });
  const rows = l.filter(q => !traps.includes(q)).map(row), left = rows.filter(q => q !== null), h = [left.length || !rows.length ? left.join('') : allDone(rows.length)];
  if (traps.length) h.push(`<h4>Floor traps</h4>${missLine(m.mi[traps[0][0].k])}${listed(traps.map(([p, i]) => [p.k, `<span class="trap" id="p${i}">${item(p.k, `${p.n}, floor trap ${p.x},${p.y}`, `${p.x},${p.y}`, `${rich(species(p.n))} L${p.l}`)}</span>`]), q => `<div class="items ow">${q}</div>`)}${[...new Set(traps.map(([p]) => p.n))].map(dexRow).join('')}`);
  return `<section data-s="${gift ? 'gifts' : 'overworld'}"><h3>${gift ? 'Gift Pok\u00e9mon' : 'Overworld Pok\u00e9mon'}</h3><div class="trs">${h.join('')}</div></section>`;
}
function extras(m) {
  const row = (i, j) => { const K = m.xk[j], [k, x, y, n] = i, t = `${k === 'tree' ? 'Tree' : 'Gift'}: ${itemName(n)}`; return [K, item(K, t, `${x},${y}`, rich(t) + mark(m, K))]; };
  const weekly = new Set((m.wk || []).map(w => w.k)), list = m.xt.map((i, j) => [i, j]).filter(([, j]) => !weekly.has(m.xk[j])), any = k => list.some(([i]) => i[0] === k);      // weekday gifts have their own section
  if (!list.length) return '';
  return `<section data-s="extra"><h3>${any('tree') ? any('item') ? 'Trees and gifts' : 'Trees' : 'Gifts'}</h3>${missNote(m, list.map(([i, j]) => [m.xk[j], itemName(i[3])]))}${listed(list.map(q => row(...q)), h => `<div class="items xt">${h}</div>`)}</section>`;
}
function renderInfo(m) {
  const vs = Object.values(m.e), any = f => vs.some(f), h = [], none = [];
  const key = [];
  if (m.m.some(k => k.c.length && k.k !== 'edge' && k.k !== 'hole')) key.push(['#ffd23f', 'door or warp']);
  if (m.m.some(k => k.k === 'edge')) key.push(['#ff5fa2', 'map edge']);
  if (m.m.some(k => k.k === 'hole')) key.push(['#ff5fa2', 'hole']);
  if (m.tr.length) key.push(['#ff7800', m.tr.some(t => t.s) ? 'trainer and sight line' : 'trainer']);
  if (m.td.length) key.push([, 'trade', signIcon('trade')]);
  if (m.sh.length) key.push([, 'shop', signIcon('shop')]);
  if (m.hl.length) key.push([, 'Healer', signIcon('heal')]);
  if (m.vi.length) key.push(['#5a96ff', 'item']);
  if (m.hi.length) key.push(['#ff3b3b', 'hidden item']);
  for (const k of new Set(m.xt.map(i => XT[i[0]].join('|')))) key.push(k.split('|'));
  for (const t of ['gift', 'wild']) if (m.pm.some(p => (p.t === 'gift') === (t === 'gift'))) key.push([PM[t][0], PM[t][2]]);
  if (m.tr.some(t => t.fl)) key.push([FLY, 'Trainer Fly tile', 'full']);
  if (opts.hb && m.hb && myId() !== null) for (const t of TIERS) key.push([, t[0].toLowerCase() + ' tree', tierIcon(t[2])]);
  for (const k of ['gone', 'one']) if ([...Object.values(m.mi), ...m.sh.map(q => q.mi)].some(q => q && q[0] === k)) key.push([, MISS[k][2], missIcon(k)]);
  h.push(`<p class="key">${key.map(k => `<span>${k[2] && k[2] !== 'full' ? k[2] : `<i style="border-color:${k[0]}${k[2] ? `;background-color:${k[0]}` : ''}"></i>`}${k[1]}</span>`).join('')}</p>`);

  if (GEN2) gen2Wild(m, h, none); else {
  if (any(e => e.g[1].length)) h.push(`<section data-s="grass"><h3>${m.t === 0 || m.t === 3 || m.t === 23 ? 'Grass' : 'Wild Pok\u00e9mon'}</h3>${columns(m, e => e.g, 'None')}</section>`);
  if (any(e => e.s[1].length)) h.push(`<section data-s="surf"><h3>Surfing</h3>${columns(m, e => e.s, 'None')}</section>`);
  if (m.water || any(e => e.r.length)) {
    const one = l => l.length ? l : null, all = [m.water ? G.rods.old : null, m.water ? G.rods.good : null, each(m, e => one(e.r))];
    h.push(`<section data-s="fish"><h3>Fishing</h3>${variants('fish', 'rod', all, i => i < 2 ? `<div class="cols">${mons(all[i])}</div>` : columns(m, e => [0, e.r], 'None'))}</section>`);
  }
  if (!any(e => e.g[1].length || e.s[1].length || e.r.length) && !m.water) none.push('wild Pok\u00e9mon');
  }

  const items = (l, ks, c) => listed(l.map((i, j) => [ks[j], item(ks[j], itemName(i[2]), `${i[0]},${i[1]}`, esc(itemName(i[2])) + mark(m, ks[j]))]), h => `<div class="items ${c}">${h}</div>`), notes = (l, ks) => missNote(m, l.map((i, j) => [ks[j], itemName(i[2])]));
  if (m.vi.length) h.push(`<section data-s="items"><h3>Items</h3>${notes(m.vi, m.vk)}${items(m.vi, m.vk, '')}</section>`);
  if (m.hi.length) h.push(`<section data-s="hidden"><h3>Hidden items</h3>${notes(m.hi, m.hk)}${items(m.hi, m.hk, 'hid')}</section>`);
  if (!m.vi.length && !m.hi.length && !m.xt.length) none.push('items');
  if (m.tr.length) {
    h.push(`<section data-s="trainers"><h3>Trainers</h3>${G.key === 'rb' ? '<p class="note">Same teams in Red and Blue.</p>' : ''}${missNote(m, m.tr.map(t => [t.k, '#' + t.id]))}` + listed(m.tr.map(t => [rowKey(t),
      `<article class="tr${has(rowKey(t)) ? ' done' : ''}${back2(rowKey(t)) ? ' was' : ''}"${opts.on ? ` data-row="${rowKey(t)}"` : ''} id="t${t.id}"><header><button type="button" data-at="${t.x},${t.y}" aria-label="Show number ${t.id} on the map">${t.id}</button><b>${rich(trainerName(t))}</b>${mark(m, t.k)}${again(t).length ? '' : tick(t.k, `#${t.id} ${plain(trainerName(t))}`)}</header>${t.fl ? `<p class="fly"><button type="button" data-at="${t.fl[0]},${t.fl[1]}"><i></i>Trainer Fly tile</button>${t.fl[3] ? `<span>#${t.fl[3].join(', #')} sees it too</span>` : ''}</p>` : ''}` +
      teams(m, t) + '</article>']), h => `<div class="trs">${h}</div>`) + '</section>');
  } else none.push('trainers');
  if (m.sh.length) h.push(shopList(m));
  if (m.td.length) h.push(tradeList(m));
  if (m.pm.some(p => p.t === 'gift')) h.push(pmList(m, true));
  if (m.pm.some(p => p.t !== 'gift')) h.push(pmList(m, false));
  if (m.xt.length) h.push(extras(m));
  if (m.wk) h.push(week(m));
  if (none.length) h.push(`<section><p class="note">No ${none.length > 1 ? none.slice(0, -1).join(', ') + ' or ' + none[none.length - 1] : none[0]} on this map.</p></section>`);

  h.push('<section data-s="ways"><h3>Exits</h3><div class="ways">' + m.m.map((k, i) =>
    `<div>${k.n ? `<p>${esc(k.n)}</p>` : k.k === 'lift' ? '<p>Elevator</p>' : ''}<div class="to">${k.d.map((d, j) => `<button type="button" class="${k.k}" data-way="${i},${j}"><i></i>${esc(G.maps[d[0]].n)}</button>`).join('')}</div></div>`).join('') + '</div></section>');
  $('info').innerHTML = `<nav class="toc" aria-label="On this map"></nav>${opts.on ? '<div id="prog"></div>' : ''}` + h.join('');
  const toc = $('info').firstChild;
  for (const s of $('info').querySelectorAll('section[data-s]')) {   // from what was really rendered
    const t = s.querySelector('h3'), b = document.createElement('button'); t.tabIndex = -1; b.type = 'button'; b.dataset.to = s.dataset.s; b.textContent = t.textContent; toc.append(b);
  }
  progress(m);
}
function progress(m) {
  if (!opts.on || !$('prog')) return;
  const n = mineGone(m), out = [];
  for (const [l, one, many] of [[things(m), 'item', 'items'], [fights(m), 'trainer', 'trainers'], [mine(m), 'Pok\u00e9mon caught', 'Pok\u00e9mon caught']]) if (l.length) { const [a, b] = some(l); out.push(`${a} of ${b} ${b === 1 ? one : many}`); }
  $('prog').innerHTML = `<p><b>${SAVES[saveOf()]}</b> ${out.join(', ') || (m.sh.some(q => q.l.some(l => l[2])) ? 'prizes are not counted' : 'nothing to track here')}</p>${broken ? `<p class="warn">${NOSAVE}</p>` : ''}${opts.hide && (n || othersGone(m)) ? `<button type="button" id="reveal" aria-pressed="${reveal}">${reveal ? 'Hide' : 'Show'} completed items${n ? ` (${n})` : ''}</button>` : ''}`;
}
const NOSAVE = 'This browser is not saving. Progress is lost when you close the page.';
const mineGone = m => { const w = monsOf(m, saveOf(), false).map(i => 'own' + i); const row = new Map(m.tr.map(t => [t.k, rowKey(t)])); return [...placed(m), ...w].filter(k => isGone(row.get(k) || k)).length; };
const othersGone = m => VIEWS[G.key].some(g => g !== saveOf() && (monsOf(m, g, false).some(i => isGone('own' + i, g)) || m.pm.some(p => p.v === g && isGone(p.k, g))));
/* what is complete now is what the "hide" option leaves out until the map is opened again */
function freeze() { reveal = false; gone = {}; if (opts.on && opts.hide) for (const g of VIEWS[G.key]) gone[g] = new Set(savedIn(g)); }
function setKeys(change, g = saveOf()) {                                  // change: {key: true or false}
  const set = broken ? new Set(savedIn(g)) : readSave(g);
  for (const [k, on] of Object.entries(change)) on ? set.add(k) : set.delete(k);
  writeSave(g, set); syncChecks();
}
const verOf = el => { const c = el.closest('[data-ver]'); return c ? c.dataset.ver : null; };
function syncChecks() {
  for (const i of $('info').querySelectorAll('input[data-k]')) i.checked = has(i.dataset.k, verOf(i));
  for (const r of $('info').querySelectorAll('[data-row]')) { const g = verOf(r); r.classList.toggle('done', has(r.dataset.row, g)); r.classList.toggle('was', back2(r.dataset.row, g)); }
  if (cur) progress(cur); if (level === 1) quick(); local.dirty(); region.dirty();
}
function pickVariant(i) {                                   // draw the map's tables again; the row stays under the finger
  const {pick} = i.dataset, name = i.name, y = i.getBoundingClientRect().top;
  setOpt({v: {...opts.v, [pick]: +i.value}}); renderInfo(cur);
  const n = $('info').querySelector(`input[name="${name}"]:checked`);
  if (n) { n.focus({preventScroll: true}); scroller().scrollTop += n.getBoundingClientRect().top - y; }
}
$('info').addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.pick) { pickVariant(i); return; }
  if (i.dataset.team) { teamAt[i.dataset.team] = +i.value; for (const d of i.closest('.tr').querySelectorAll('[data-party]')) d.hidden = d.dataset.party !== i.value; return; }
  if (i.name === 'day') { today = +i.value; $('day').innerHTML = weekRows(cur, today); return; }
  if (!i.dataset.k) return;
  const k = i.dataset.k, on = i.checked, c = {[k]: on};
  if (on && k.startsWith('own')) c['seen' + k.slice(3)] = true;           // caught means seen
  if (!on && k.startsWith('seen')) c['own' + k.slice(4)] = false;
  setKeys(c, verOf(i) || undefined);
});
/* another tab changed something */
addEventListener('storage', e => {
  if (!G || (e.key !== null && !e.key.startsWith('shinxmap.v1.'))) return;
  const was = JSON.stringify(opts); opts = readOpts(); ats = {}; for (const g of Object.keys(done)) readSave(g);
  if (JSON.stringify(opts) !== was) refresh(); else syncChecks();
});
function refresh() {                                        // after an option changed: the same map, the same place
  allBtn();
  if (opts.on && !info) loadInfo().catch(() => {});
  if (cur) { const y = scroller().scrollTop; freeze(); renderInfo(cur); scroller().scrollTop = y; }
  if (GEN2) { if (roamOn !== opts.roam) setRoam(opts.roam, true); hbBox(); }
  if (level === 1) fillMenu(); if (level === 2) renderOpts(); region.dirty(); local.dirty();
}

/* ---------- headbutt trees (gen 2): GetTreeScore in engine/events/treemons.asm ---------- */
const TIERS = [['Rare', '#ffffff', 'star'], ['Good', '#35d6ff', 'ring'], ['Bad', '#ff9a3d', 'cross']];
const SHAPE = {star: 'M0-7L2-2.2 7-2 3 1.2 4.4 6.4 0 3.4-4.4 6.4-3 1.2-7-2-2-2.2Z', ring: 'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0Z', cross: 'M-4.2-4.2L4.2 4.2M4.2-4.2L-4.2 4.2'};
const tierIcon = s => { const t = TIERS.find(t => t[2] === s); return `<svg class="ti" viewBox="-9 -9 18 18" aria-hidden="true"><path d="${SHAPE[s]}" style="stroke:${t[1]};fill:${s === 'star' ? t[1] : 'none'}"/></svg>`; };
const tier = i => opts.hb ? tierIcon(TIERS[i][2]) : '';
const myId = () => { const v = opts.id[G.key]; return Number.isInteger(v) && v >= 0 && v <= 65535 ? v : null; };
/* the game counts from the corner of the border, 4 tiles outside the map */
const treeTier = (x, y, id) => { const a = x + 4, b = y + 4, d = (Math.floor((a * b + a + b) / 5) % 10 - id % 10 + 10) % 10; return d === 0 ? 0 : d < 5 ? 1 : 2; };
const paths = GEN2 ? Object.fromEntries(Object.entries(SHAPE).map(([k, d]) => [k, new Path2D(d)])) : {};
function drawTrees(v, ctx, m, ox, oy) {
  if (!opts.hb || !m.hb) return;
  const id = myId(); if (id === null) return;
  const c = CELL * v.s, r = Math.max(c, 5);
  for (const [x, y] of m.hb) {
    const px = (ox + (x + .5) * CELL - v.x) * v.s, py = (oy + (y + .5) * CELL - v.y) * v.s, t = treeTier(x, y, id);
    if (px < -c || py < -c || px > v.w + c || py > v.h + c) continue;
    if (c < 7) { const q = t === 0 ? 3 : 2; ctx.fillStyle = '#1b1026'; ctx.fillRect(px - q - 1, py - q - 1, q * 2 + 2, q * 2 + 2); ctx.fillStyle = TIERS[t][1]; ctx.fillRect(px - q, py - q, q * 2, q * 2); continue; }
    ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillRect(px - r / 2, py - r / 2, r, r);
    if (t === 0) { ctx.lineWidth = Math.max(1.5, c / 12); ctx.strokeStyle = '#fff'; ctx.strokeRect(px - r / 2 + 1, py - r / 2 + 1, r - 2, r - 2); }
    ctx.save(); ctx.translate(px, py); ctx.scale(r / 18, r / 18); ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ctx.fillStyle = TIERS[t][1];
    t === 0 ? ctx.fill(paths.star) : ctx.stroke(paths[TIERS[t][2]]); ctx.restore();
  }
}
function hbBox() {
  if (!GEN2 || !G) return;
  const on = opts.hb && !!cur && !!(cur.hb && cur.hb.length); $('hbBox').hidden = !on; if (!on) return;      // over the open map, when it has trees
  $('hbBox').innerHTML = myId() === null ? 'Enter your Trainer ID in the options.' : TIERS.map((t, i) => `<span>${tierIcon(t[2])}${t[0]} ${['80%', '50%', '10%'][i]}</span>`).join('');
}

/* ---------- options ---------- */
const sw = (id, on, text) => `<label class="sw"><span>${text}</span><input type="checkbox" role="switch" id="${id}"${on ? ' checked' : ''}><i></i></label>`;
let pasted = null, said = '';
function renderOpts() {
  const g = saveOf(), l = VIEWS[G.key], h = [sw('oTrack', opts.on, 'Progress tracker')];
  if (opts.on) {
    h.push('<div class="sub">');
    if (l.length > 1) h.push(`<div class="days save" role="radiogroup" aria-label="Save to track">${l.map(v => `<label><input type="radio" name="save" value="${v}"${v === g ? ' checked' : ''}><span>${SAVES[v]}</span></label>`).join('')}</div>`);
    h.push(sw('oHide', opts.hide, 'Hide completed items')); if (spotOf(g)) h.push(sw('oSpot', opts.spot, 'Save position'));
    h.push(`<h4>Save file</h4><div class="row"><label class="file">Import save<input type="file" id="iFile"></label>${undoOf() ? '<button type="button" id="iUndo">Undo import</button>' : ''}</div>`);
    h.push(`<h4>Backup</h4><p class="note">Safari can clear saved progress after 7 days of Safari use without interacting with this site. Home Screen apps are exempt from this limit. Keep a backup.</p><div class="row"><button type="button" id="bCopy">Copy</button><button type="button" id="bSave">Download</button><button type="button" id="bLoad" aria-expanded="${pasted !== null}">Restore</button></div>`);
    if (pasted !== null) h.push(`<div id="paste"><textarea id="bText" aria-label="Backup text" placeholder="Paste a backup" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea><label class="file">Choose a file<input type="file" id="bFile" accept=".json,.txt,application/json,text/plain"></label><div id="bInfo"></div></div>`);
    h.push(`<p id="bSaid" role="status">${esc(said)}</p>`);
    h.push(`<details id="wipe"><summary>Reset ${SAVES[g]}</summary><p class="note">Erases all ${SAVES[g]} progress. Type ${SAVES[g]} to confirm.</p><div class="row"><input id="wText" type="text" aria-label="Type ${SAVES[g]} to confirm" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><button type="button" id="wGo" disabled>Erase ${SAVES[g]}</button></div></details>`);
    h.push('</div>');
  }
  if (broken) h.push(`<p class="warn">${NOSAVE}</p>`);
  if (GEN2) {
    h.push(sw('oTree', opts.hb, 'Headbutt scores'));
    if (opts.hb) h.push(`<div class="sub"><label class="id">Trainer ID<input id="oId" type="text" inputmode="numeric" maxlength="5" placeholder="0 to 65535" value="${myId() === null ? '' : myId()}"></label><p id="idBad" class="warn" role="status"></p></div>`);
  }
  if (dense()) h.push(sw('oHd', opts.hd, 'Use retina resolution'));
  $('optBody').innerHTML = h.join('');
  if (pasted) checkPaste();
}
const counts = l => Object.keys(SAVES).map(g => [g, l[g].filter(k => k !== 'sav').length]).filter(q => q[1]).map(q => `${SAVES[q[0]]} ${q[1]}`).join(', ') || 'no progress';
const backup = () => { const saves = {}; for (const g of Object.keys(SAVES)) saves[g] = [...(broken && done[g] || readSave(g))].sort(); return JSON.stringify({app: 'shinxmap', v: 1, date: new Date().toISOString().slice(0, 10), saves}); };
function readBackup(t) {
  let b; try { b = JSON.parse(t.trim()); } catch (e) { return 'This is not a complete backup.'; }
  if (!b || b.app !== 'shinxmap' || !b.saves || typeof b.saves !== 'object') return 'This is not a shinxmap backup.';
  if (b.v !== 1) return 'This backup is from a newer version.';
  const out = {};
  for (const g of Object.keys(SAVES)) { const l = b.saves[g] === undefined ? [] : b.saves[g]; if (!Array.isArray(l) || !l.every(k => typeof k === 'string' && KEY.test(k))) return `The ${SAVES[g]} part of this backup is damaged.`; out[g] = l; }
  return out;
}
function checkPaste() {
  const box = $('bInfo'); if (!pasted.trim()) { box.innerHTML = ''; return; }
  const b = readBackup(pasted);
  if (typeof b === 'string') { box.innerHTML = `<p class="warn" role="alert">${b}</p>`; return; }
  const now = {}; for (const g of Object.keys(SAVES)) now[g] = [...(broken && done[g] || readSave(g))];
  box.innerHTML = `<p class="note">Backup: ${counts(b)}.<br>Now: ${counts(now)}.</p><button type="button" id="bGo">Replace all progress</button>`;
}
const say = t => { said = t; if ($('bSaid')) $('bSaid').textContent = t; };
$('optBody').addEventListener('change', e => {
  const i = e.target, id = i.id;
  if (id === 'oTrack') { pasted = null; said = ''; setOpt({on: i.checked}); refresh(); }
  else if (id === 'oHd') { setOpt({hd: i.checked}); relayout(); }
  else if (id === 'oHide') { setOpt({hide: i.checked}); refresh(); }
  else if (i.name === 'save') { said = ''; setOpt({pick: {...opts.pick, [G.key]: i.value}}); refresh(); }
  else if (id === 'oTree') { setOpt({hb: i.checked}); refresh(); if (i.checked && myId() === null) $('oId').focus(); return; }
  else if (id === 'oSpot') { setOpt({spot: i.checked}); refresh(); }
  else if (id === 'iFile') { const l = [...i.files]; i.value = ''; if (l.length) takeFiles(l); return; }
  else if (id === 'bFile') { const f = i.files[0]; if (f) f.text().then(t => { pasted = t; if ($('bText')) { $('bText').value = t; checkPaste(); } }, () => say('That file could not be read.')); return; }
  else return;
  const again = id ? $(id) : $('optBody').querySelector(`[name=save][value=${i.value}]`); if (again) again.focus({preventScroll: true});
});
$('optBody').addEventListener('input', e => {
  const i = e.target;
  if (i.id === 'oId') {
    const t = i.value.trim(), ok = /^\d{1,5}$/.test(t) && +t <= 65535; $('idBad').textContent = t && !ok ? '0 to 65535' : '';
    if (ok || !t) { const id = {...opts.id}; if (ok) id[G.key] = +t; else delete id[G.key]; setOpt({id}); hbBox(); region.dirty(); local.dirty(); if (cur) { const y = scroller().scrollTop; renderInfo(cur); scroller().scrollTop = y; } }
  }
  if (i.id === 'wText') $('wGo').disabled = i.value.trim().toLowerCase() !== SAVES[saveOf()].toLowerCase();
  if (i.id === 'bText') { pasted = i.value; checkPaste(); }
});
$('optBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'bCopy') {
    const t = backup(), old = () => { const a = document.createElement('textarea'); a.value = t; a.readOnly = true; $('optBody').append(a); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch (err) { /* not allowed */ } a.remove(); say(ok ? 'Copied.' : 'Copying was blocked. Use Download.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => say('Copied.'), old); else old();
  }
  if (b.id === 'bSave') {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([backup()], {type: 'application/json'}));
    a.href = u; a.download = `shinxmap-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  if (b.id === 'iUndo') undoImport();
  if (b.id === 'bLoad') { pasted = pasted === null ? '' : null; said = ''; renderOpts(); (pasted === null ? $('bLoad') : $('bText')).focus(); }
  if (b.id === 'bGo') { const n = readBackup(pasted); if (typeof n === 'string') return; for (const g of Object.keys(SAVES)) { writeSave(g, new Set(n[g])); drop(AT + g); } drop(UNDO); lastUndo = null; ats = {}; pasted = null; said = broken ? '' : 'Restored.'; refresh(); }
  if (b.id === 'wGo' && !b.disabled) { const g = saveOf(); writeSave(g, new Set()); drop(AT + g); ats = {}; said = broken ? '' : `${SAVES[g]} erased.`; refresh(); }
});
/* ---------- the four numbers on top of the list ----------
   shared/saves.json (save_build.py) names the items and trainers. Without a save file: what can be ticked here. With one: what the save can prove */
const VIEW = Object.fromEntries(Object.entries(VIEWS).flatMap(([v, l]) => l.map(g => [g, v]))), ROAMERS = {243: 'Raikou', 244: 'Entei', 245: 'Suicune'};
let info = null, infoing = null;
const loadInfo = () => infoing || (infoing = fetch(`../shared/saves.json?v=${VERSION}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => info = j, e => { infoing = null; throw e; }));
const wild = {};                                            // game -> dex numbers with a checkbox somewhere
const wildOf = g => wild[g] || (wild[g] = [...new Set(G.list.flatMap(m => monsOf(m, g)))]);
function four(g, c) {                                       // [[done, all] for items, trainers, seen, caught]
  const n = info[VIEW[g]].n, imported = c.has('sav'), of = l => [l.filter(k => k.split('|').some(q => c.has(q))).length, l.length];
  const mons = imported ? Array.from({length: VIEW[g] === 'rb' || VIEW[g] === 'y' ? 151 : 251}, (_, i) => i + 1) : wildOf(g);
  const pick = (site, save, extra) => of(imported ? [...n[save], ...n[extra].filter(k => c.has(k))] : n[site]);
  return [pick('i', 'I', 'xi'), pick('t', 'T', 'xt'), of(mons.map(i => 'seen' + i)), of(mons.map(i => 'own' + i))];
}
const fourHtml = l => l.map(([a, b], i) => `<div${a === b ? ' class="all4"' : ''}><b>${a}/${b}</b> <span>${['Items/TMs', 'Trainers', 'Seen', 'Caught'][i]}</span></div>`).join('');
function quick() {
  const q = $('quick'), on = opts.on && !!info; q.hidden = !on; if (!on) return;
  q.setAttribute('aria-label', SAVES[saveOf()] + ' progress'); q.innerHTML = fourHtml(four(saveOf(), checks()));
}

/* ---------- save files. The reader (sav.js) loads when the first file is chosen ---------- */
const AT = 'shinxmap.v1.at.', UNDO = 'shinxmap.v1.undo', drop = k => { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } };
let ats = {}, lastUndo = null, imp = null, asked = 0;
const spotOf = g => { if (ats[g] === undefined) { const v = parse(AT + g, v => v && typeof v === 'object' && Array.isArray(v.r)); ats[g] = v || null; } return ats[g]; };
const undoOf = () => lastUndo || (lastUndo = parse(UNDO, v => v && SAVES[v.g] && Array.isArray(v.k)));
const placeOf = n => GEN2 ? info ? byName(info[G.key].maps[n]) : undefined : G.maps[n];
function savedSpot() {                                      // [map, x, y] where the tracked save was made
  const s = opts.on && opts.spot && spotOf(saveOf()), m = s && Array.isArray(s.p) && placeOf(s.p[0]);
  return m ? [m, s.p[1], s.p[2]] : null;
}
const pill = (ctx, x, y, t, col) => { ctx.font = font(12); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width + 10; ctx.fillStyle = '#1b1026'; ctx.fillRect(x - w / 2, y - 9, w, 18); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.strokeRect(x - w / 2, y - 9, w, 18); ctx.fillStyle = col; ctx.fillText(t, x, y + .5); };
function you(ctx, x, y) {
  ctx.globalAlpha = 1;                                      // completed trainers were drawn faint before this
  ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1b1026'; ctx.stroke();
  pill(ctx, x, y - 20, 'Saved here', '#fff');
}
function drawSaved(v, ctx, box) {
  const me = savedSpot(), e = me && (outside(me[0]) ? [me[0].id, me[1], me[2]] : entrance(me[0], null)), m = e && G.maps[e[0]];
  if (m) you(ctx, (m.rx + (e[1] + .5) * CELL - v.x) * v.s, (m.ry + (e[2] + .5) * CELL - v.y) * v.s);
  if (!roamOn || !opts.on || !opts.spot || !spotOf(saveOf())) return;
  const on = new Map(); for (const [n, at] of spotOf(saveOf()).r) { const q = placeOf(at); if (q && outside(q) && ROAMERS[n]) on.set(q, [...(on.get(q) || []), ROAMERS[n]]); }
  for (const [q, l] of on) { const b = box(q); l.forEach((t, i) => pill(ctx, b[0] + b[2] / 2, b[1] + b[3] / 2 + 20 * (i + 1), t, '#ffd23f')); }
}
const script = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `../shared/${f}?v=${VERSION}`; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.append(s); });
const loadReader = () => Promise.all([loadInfo(), window.fzstd || script('fzstd.js'), window.shinxSave || script('sav.js')]);
async function takeFiles(files) {
  const me = ++asked; imp = null; card('Import save', '<p>Reading</p>', [['no', 'Cancel']]);
  const fail = t => { if (me === asked) card('Import save', `<p class="warn" role="alert">${esc(t)}</p>`, [['no', 'Close']]); };
  try { await loadReader(); } catch (e) { return fail('The save reader did not load. Check your connection.'); }
  const saves = []; let error = null;
  for (const f of files.slice(0, 20)) {
    let d; try { if (f.size > shinxSave.MAX) { error = error || shinxSave.SAY.big; continue; } d = new Uint8Array(await f.arrayBuffer()); } catch (e) { error = error || 'That file could not be read.'; continue; }
    if (me !== asked) return;
    if (d[0] === 123 && d.length < 1e6 && /"app":\s*"shinxmap"/.test(new TextDecoder().decode(d))) { error = error || 'This is a shinxmap backup. Use Restore.'; continue; }
    let q; try { q = shinxSave.read(d, f.name); } catch (e) { q = {saves: [], error: shinxSave.SAY.broken}; }
    saves.push(...q.saves); error = error || q.error;
  }
  if (me !== asked) return;
  if (!saves.length) return fail(error);
  imp = {saves, s: null, g: null}; if (saves.length === 1) choose(0); else pickSave();
}
const clock = s => `${s.time[0]}:${String(s.time[1]).padStart(2, '0')}`, titled = s => s.hint ? SAVES[s.hint] : s.games.map(g => SAVES[g]).join(' or ');
const pickSave = () => card('Which save?', `<div class="saves">${imp.saves.map((s, i) => `<button type="button" data-save="${i}"><b>${titled(s)}</b><span>${esc([s.name, `${s.badges} badge${s.badges === 1 ? '' : 's'}`, clock(s)].filter(Boolean).join(', '))}</span></button>`).join('')}</div>`, [['no', 'Cancel']]);
function choose(i) { const s = imp.s = imp.saves[i]; imp.g = s.games.length === 1 ? s.games[0] : s.hint; summary(); }
const found = g => new Set([...shinxSave.keys(imp.s, info[VIEW[g]]), 'sav']), kept = g => broken && done[g] || readSave(g);
function summary() {
  const {s, g} = imp, v = g || s.games[0], gen2 = !['rb', 'y'].includes(VIEW[v]), h = [];
  if (s.games.length > 1) h.push(`<div class="days" role="radiogroup" aria-label="Which game?">${s.games.map(q => `<label><input type="radio" name="impGame" value="${q}"${q === g ? ' checked' : ''}><span>${SAVES[q]}</span></label>`).join('')}</div>`);
  h.push(`<dl>${[['Trainer', s.name], ['Badges', s.badges], ['Play time', clock(s)]].filter(q => q[1] !== '').map(q => `<div><dt>${q[0]}</dt><dd>${esc(String(q[1]))}</dd></div>`).join('')}</dl><div class="quick">${fourHtml(four(v, found(v)))}</div>`);
  if (s.from === 'backup') h.push('<p class="warn">The main copy is damaged. This is the backup copy.</p>');
  const say = [s.from === 'state' && 'From a savestate.', {jp: 'Japanese save.', kr: 'Korean save.'}[s.lang], gen2 && 'Not in a save: fruit trees, daily and weekly things, S.S. Aqua trainers, some rivals.', gen2 !== GEN2 && `Goes to the Gen ${gen2 ? 2 : 1} map.`].filter(Boolean);
  if (say.length) h.push(`<p>${say.join(' ')}</p>`);
  const full = g && kept(g).size, off = !g;
  card(g ? SAVES[g] : `${s.games.slice(0, -1).map(q => SAVES[q]).join(', ')} or ${SAVES[s.games[s.games.length - 1]]}?`, h.join(''), full ? [['merge', 'Merge', off], ['replace', 'Replace', off], ['no', 'Cancel']] : [['replace', 'Import', off], ['no', 'Cancel']]);
}
function card(title, html, buttons) {
  const first = $('imp').hidden; $('imp').hidden = false; $('menu').inert = $('sheet').inert = $('region').inert = $('bar').inert = true; $('tip').hidden = true;
  $('imp').innerHTML = `<div class="card"><h3 id="impTitle" tabindex="-1">${esc(title)}</h3>${html}<div class="acts">${buttons.map(([id, t, off]) => `<button type="button" data-do="${id}"${off ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`;
  if (first || !$('imp').contains(document.activeElement)) $('impTitle').focus({preventScroll: true});
}
function closeImport() {
  asked++; imp = null; $('imp').hidden = true; $('imp').textContent = ''; $('menu').inert = false;
  $('sheet').inert = $('bar').inert = level > 0; $('region').inert = level > 0 || !!cur;
}
async function applyImport(merge) {
  const {s, g} = imp, v = VIEW[g], old = kept(g), next = found(g); const told = info[v].is || {};
  for (const k of old) if (merge || /^r\d:/.test(k) && !told[k]) next.add(k);        // Replace keeps the rematches a save cannot tell
  lastUndo = {g, k: [...old], at: spotOf(g), id: opts.id[v] === undefined ? null : opts.id[v], on: opts.on, pick: opts.pick[v] || null}; put(UNDO, JSON.stringify(lastUndo));
  writeSave(g, next); ats[g] = {p: s.pos, r: s.roam}; put(AT + g, JSON.stringify(ats[g]));
  setOpt({on: true, pick: {...opts.pick, [v]: g}, ...(v === 'gs' || v === 'c' ? {id: {...opts.id, [v]: s.id}} : {})});
  said = ''; imp = null; card(`${SAVES[g]} imported`, broken ? `<p class="warn">${NOSAVE}</p>` : '', [['undo', 'Undo'], ['no', 'Done']]);
  if (KEYS.includes(v) && v !== G.key) await setVersion(v);
  refresh();
}
function undoImport() {
  const u = undoOf(); if (!u) return; const v = VIEW[u.g];
  writeSave(u.g, new Set(u.k.filter(k => typeof k === 'string' && KEY.test(k)))); ats = {}; if (u.at) put(AT + u.g, JSON.stringify(u.at)); else drop(AT + u.g);
  const id = {...opts.id}, pick = {...opts.pick}; if (v === 'gs' || v === 'c') { if (u.id === null || u.id === undefined) delete id[v]; else id[v] = u.id; } if (u.pick) pick[v] = u.pick; else delete pick[v];
  lastUndo = null; drop(UNDO); setOpt({id, pick, on: !!u.on}); said = 'Import undone.'; refresh();
}
$('imp').addEventListener('change', e => { if (e.target.name === 'impGame') { imp.g = e.target.value; summary(); const r = $('imp').querySelector('input:checked'); if (r) r.focus({preventScroll: true}); } });
$('imp').addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === $('imp')) return closeImport(); if (!b || b.disabled) return;
  if (b.dataset.save) return choose(+b.dataset.save);
  const d = b.dataset.do; if (d === 'no') closeImport(); else if (d === 'undo') { undoImport(); closeImport(); } else applyImport(d === 'merge');
});
const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('drag'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); document.body.classList.remove('drag'); const l = [...e.dataTransfer.files]; if (l.length && G) takeFiles(l); });

function showEntry(id) {
  const el = $(id); if (!el) return;
  for (const o of $('info').querySelectorAll('.on')) o.classList.remove('on');
  void el.offsetWidth; el.classList.add('on');             // stays lit until another one is picked; reflow restarts the pulse
  jump(offsetIn(el) - 16);
}
$('info').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.to) { const h = $('info').querySelector(`section[data-s="${b.dataset.to}"] h3`); jump(offsetIn(h) - 12); h.focus({preventScroll: true}); return; }
  if (b.id === 'reveal') { reveal = !reveal; const y = scroller().scrollTop; renderInfo(cur); scroller().scrollTop = y; local.dirty(); $('reveal').focus({preventScroll: true}); return; }
  if (b.dataset.way) { const [i, j] = b.dataset.way.split(','), d = cur.m[i].d[j]; openMap(d[0], d, false, null, [cur.id, cur.m[i]]); }
  if (b.dataset.at) {
    const [x, y] = b.dataset.at.split(',').map(v => (+v + .5) * CELL);
    if (!wide.matches) jump(0);
    local.fly(x, y, Math.max(local.s, 1.5)); local.pulse = {x, y, t: performance.now()}; local.dirty();
    // a rematch in the day list: its teams are further down, both fit on screen only in the wide layout
    const t = wide.matches && b.closest('[data-s="week"]') && /rematch/i.test(b.textContent) && cur.tr.find(q => `${q.x},${q.y}` === b.dataset.at); if (t) showEntry('t' + t.id);
  }
});

/* ---------- roamer paths (gen 2) ---------- */
let roamOn = false, roamAt = null;
/* a jump happens 1 time in 8n, n = neighbours (UpdateRoamMons) */
const TAP = 'Tap a route where a roamer currently is to see where it can go on the next map change. (Check your Pok\u00e9dex!)';
const says = n => `There is a 1 in ${8 * n} (${+(100 / (8 * n)).toFixed(n === 3 ? 2 : 3)}%) chance it ignores this and warps to any route.\nIt will never walk onto the route the player was on 2 map changes ago.`;
/* n = neighbours of the picked route, 0 when none is picked or roamers never go there */
const showSay = n => $('roamSay').replaceChildren(...(n ? says(n).split('\n') : [TAP]).map(t => Object.assign(document.createElement('span'), {textContent: t})));
function drawRoam(ctx, box) {
  const next = roamAt !== null ? G.roam[roamAt] : [];
  for (const id of Object.keys(G.roam)) {
    const at = +id === roamAt, near = next.includes(+id), b = box(G.maps[id]);
    ctx.fillStyle = at ? 'rgba(255,210,63,.62)' : near ? 'rgba(255,95,162,.62)' : 'rgba(243,234,255,.26)'; ctx.fillRect(...b);
    ctx.lineWidth = at || near ? 6 : 3; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(...b);
    ctx.lineWidth = at || near ? 3 : 1.5; ctx.strokeStyle = at ? '#ffd23f' : near ? '#ff5fa2' : '#f3eaff'; ctx.strokeRect(...b);
  }
}
function roamPick(h) {
  const id = h.mark ? h.mark.from : h.area.id, m = G.maps[id];
  roamAt = G.roam[id] ? id : null;
  $('roamNow').innerHTML = roamAt === null ? `${esc(m.n)}: roamers never come here.` : `<b class="at">${esc(m.n)}</b> leads to <b class="near">${G.roam[id].map(i => esc(G.maps[i].n)).join(', ')}</b>`;
  showSay(roamAt === null ? 0 : G.roam[id].length);
  region.dirty();
}
function setRoam(on, quiet) {
  if (!quiet) setOpt({roam: on});
  roamOn = on; roamAt = null; $('roamBtn').setAttribute('aria-pressed', on); $('roamBox').hidden = !on; $('roamNow').textContent = ''; showSay(0);
  if (on || !quiet) $('hint').classList.add('gone'); region.hover = region.press = null; region.dirty();
}
$('allBtn').onclick = () => { setOpt({all: !opts.all}); allBtn(); $('hint').classList.add('gone'); region.dirty(); };
function allBtn() { $('allBtn').setAttribute('aria-pressed', opts.all); }
allBtn();
if (GEN2) $('roamBtn').onclick = () => setRoam(!roamOn);
/* outdoor maps with no walkable edge sit in a free spot beside the place they belong to, tied by a dashed line */
function drawInsets(v, ctx, box) {
  ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#b9a3d6';
  for (const [a, b] of Object.entries(G.inset)) {
    const p = box(G.maps[a]), q = box(G.maps[b]); ctx.beginPath(); ctx.moveTo(p[0] + p[2] / 2, p[1] + p[3] / 2); ctx.lineTo(clamp(p[0] + p[2] / 2, q[0], q[0] + q[2]), clamp(p[1] + p[3] / 2, q[1], q[1] + q[3])); ctx.stroke();
    ctx.strokeRect(p[0] - 3, p[1] - 3, p[2] + 6, p[3] + 6);
  }
  ctx.restore();
}

/* ---------- controls ---------- */
const press = (group, v) => { for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset.v === v); };
let wanted = null;
async function setVersion(key) {
  wanted = key; press('ver', key);
  const slow = setTimeout(() => { $('status').textContent = 'Loading the map'; }, G ? 200 : 0);
  let d;
  try { d = await load(key); }
  catch (e) {
    clearTimeout(slow); if (wanted !== key) return;
    if (G) press('ver', wanted = G.key);
    $('status').innerHTML = 'The map data did not load.<button type="button">Try again</button>';
    $('status').firstElementChild.onclick = () => { $('status').textContent = ''; setVersion(key); };
    return;
  }
  clearTimeout(slow); if (wanted !== key) return;
  $('status').textContent = '';
  const first = !G; G = d; store.set('ver', key); if (roamOn) { roamAt = null; $('roamNow').textContent = ''; }
  if (opts.on) loadInfo().then(() => { if (level === 1) quick(); region.dirty(); local.dirty(); }, () => {});
  if (first) { readSave(saveOf()); if (GEN2 && opts.roam) setRoam(true, true); }
  hbBox(); if (level === 2) renderOpts(); limitSchemes();
  region.maps = d.list.filter(m => m.rx !== undefined); region.marks = region.maps.flatMap(m => m.m.filter(k => k.c.length));
  region.W = d.size[0] * 32; region.H = d.size[1] * 32; region.hover = region.press = null;
  if (first) { region.resize(innerWidth, $('region').clientHeight); GEN2 ? region.center(120 * 32, 80 * 32, region.w / (246 * 32)) : region.center(region.W / 2, region.H / 2, 0); }   // gen 2 opens on Johto
  region.clamp(); region.dirty(); closeChooser();
  if (cur) {
    stack = stack.map(p => ({...p, id: (byName(p.c) || {}).id}));
    const same = byName(keyOf(cur));
    if (same) { show(same.id, null, snapshot()); if (!leaving) write('replaceState'); } else closeSheet();
  } else if (first) {                                       // a link to a map, a reload, or the way back from another page
    let q = here(); if (q && q.c !== null && !byName(q.c)) q = {...q, c: null};
    depth = q ? q.d : 0; over = q ? q.over : 0; land(q); if (!q) write('replaceState');
  }
}
/* Crystal is a Game Boy Color only cartridge, so the other three modes do not exist for it */
let liked = 'sgb';
function limitSchemes() {
  const only = !!G.crystal; for (const b of $('pal').children) b.disabled = only && b.dataset.v !== 'gbc';
  setScheme(only ? 'gbc' : liked, true);
}
function setScheme(v, auto) { scheme = v; press('pal', v); if (!auto) { liked = v; store.set('pal', v); } region.dirty(); local.dirty(); }
$('ver').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v !== wanted) setVersion(b.dataset.v); });
$('pal').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) setScheme(b.dataset.v); });
for (const [id, v] of [['regionZoom', region], ['mapZoom', local]])
  $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { v.button(b.dataset.z); $('hint').classList.add('gone'); } });
$('back').onclick = goBack; $('close').onclick = closeSheet; $('scrim').onclick = closeSheet; $('find').onclick = findOnRegion;
$('chooserCancel').onclick = closeChooser; $('chooser').onclick = e => { if (e.target === $('chooser')) closeChooser(); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('imp').hidden) closeImport(); else if (!$('menu').hidden) closeMenu(); else if (!$('chooser').hidden) closeChooser(); else closeSheet(); return; }
  if (document.activeElement !== $('regionCanvas') || !G) return;
  const [x, y] = region.mid(), d = 120 / region.s;
  const go = {ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d]}[e.key];
  if (go) region.center(x + go[0], y + go[1], region.s);
  else if (e.key === '+' || e.key === '=') region.button('in');
  else if (e.key === '-') region.button('out');
  else if (e.key === 'Enter') { const m = region.maps.find(q => x >= q.rx && y >= q.ry && x < q.rx + q.pw && y < q.ry + q.ph); if (m) openMap(m.id, null, true); }
  else return;
  e.preventDefault();
});

/* iOS Safari ignores user-scalable=no, so pinching the page is stopped here. If the page is zoomed in anyway, pinching has to work or there is no way back out. */
const zoomedIn = () => !!window.visualViewport && visualViewport.scale > 1.01;
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => { if (!zoomedIn()) e.preventDefault(); }, {passive: false});
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable && !zoomedIn()) e.preventDefault(); }, {passive: false});
if (window.visualViewport) visualViewport.addEventListener('resize', () => document.documentElement.classList.toggle('zoomed', zoomedIn()));
/* Safari zooms in on a focused text box drawn smaller than 16px, so boxes grow when the page is zoomed out */
const boxText = () => document.documentElement.style.setProperty('--box', Math.max(16, Math.ceil(16 / pageZoom())) + 'px');
boxText(); addEventListener('resize', boxText);

let wasWide = wide.matches;
const relayout = () => {
  if (cur && wasWide !== wide.matches) {                    // the data moves to the other scroller, the map gets a new frame
    wasWide = wide.matches; const top = wasWide ? Math.max(0, $('body').scrollTop - $('pane').offsetHeight) : $('info').scrollTop && $('info').scrollTop + $('mapCanvas').offsetHeight;
    $('body').scrollTop = $('info').scrollTop = 0; region.resize($('region').clientWidth, $('region').clientHeight); layoutPane(); local.stop(); local.center(cur.pw / 2, cur.ph / 2, startScale(cur)); scroller().scrollTop = top; return;
  }
  wasWide = wide.matches;
  region.resize($('region').clientWidth, $('region').clientHeight); if (cur) { const p = [...local.mid(), local.s]; layoutPane(); local.center(...p); } };
new ResizeObserver(relayout).observe($('region')); addEventListener('orientationchange', relayout);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 12px Grotesk'), document.fonts.load('400 12px Inter')]).then(() => { region.dirty(); local.dirty(); }, () => {});

liked = ['gray', 'green', 'sgb', 'gbc'].includes(store.get('pal')) ? store.get('pal') : GEN2 ? 'gbc' : 'sgb';
setScheme(liked, true);
const KEYS = [...$('ver').children].map(b => b.dataset.v); const ready = setVersion(KEYS.includes(store.get('ver')) ? store.get('ver') : KEYS[0]);
if (shinxPass.waiting()) ready.then(() => shinxPass.take()).then(l => { if (l.length) takeFiles(l); });      // chosen on the front page
/* read-only handle for the acceptance tests */
window.kanto = {four: () => info && four(saveOf(), checks()), get info() { return info; }, savedSpot, wildOf: () => wildOf(saveOf()), VERSION, region, local, chunk, sightTiles, get game() { return G; }, get current() { return cur; }, get depth() { return stack.length; }, get entry() { return {depth, over, leaving}; }, get roam() { return {on: roamOn, at: roamAt}; }, get opts() { return opts; }, get level() { return level; }, get wide() { return wide.matches; }, checks: () => [...checks()], scroller, treeTier, hidden, open: id => { from = null; show(id, null, null); }};
})();
