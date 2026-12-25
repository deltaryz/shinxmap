/* shinxmap: shared by gen1/ and gen2/. Data comes from data/<game>.json beside each page (see build.py). */
(() => {
'use strict';
const VERSION = '2.0.1', GEN2 = document.body.dataset.gen === '2';
const $ = id => document.getElementById(id);
const CELL = 16, CHUNK = 512, CACHE_PX = 14e6;           // CACHE_PX keeps canvases near 56 MB for iPhone Safari
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KIND = {warp: '#ffd23f', lift: '#ffd23f', script: '#ffd23f', edge: '#ff5fa2', hole: '#ff5fa2'};
const store = {
  get(k) { try { return localStorage.getItem((GEN2 ? 'gen2.' : 'kanto.') + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem((GEN2 ? 'gen2.' : 'kanto.') + k, v); } catch (e) { /* private mode */ } },
};

/* ---------- data ---------- */
const games = {};
let G = null, scheme = 'sgb', tapped = -1e3;

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

function prepare(d) {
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

/* ---------- pixels: blocks -> chunks, at full, half and quarter size ---------- */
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
      if (opt.wheelNeedsCtrl && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); this.stop();
      this.zoomAt(e.offsetX, e.offsetY, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -120, 120) * (e.ctrlKey ? .01 : .0022)));
      opt.touched && opt.touched();
    }, {passive: false});
  }
  resize(w, h) {
    const d = Math.min(3, window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (w !== this.w || h !== this.h || d !== this.d) {
      this.w = w; this.h = h; this.d = d;
      this.c.width = Math.round(w * d); this.c.height = Math.round(h * d);
    }
    this.clamp(); this.dirty();
  }
  pad() { return this.o.pad ? this.o.pad() : [0, 0, 0, 0]; }
  fitScale() { const [t, r, b, l] = this.pad(); return Math.min((this.w - l - r) / this.W, (this.h - t - b) / this.H); }
  limits() { const f = this.fitScale(); return [Math.min(f, this.o.max), this.o.max]; }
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
  center(x, y, s) {
    const [t, r, b, l] = this.pad(); this.s = clamp(s, ...this.limits());
    this.x = x - (l + (this.w - l - r) / 2) / this.s; this.y = y - (t + (this.h - t - b) / 2) / this.s;
    this.clamp(); this.dirty();
  }
  mid() { const [t, r, b, l] = this.pad(); return [this.x + (l + (this.w - l - r) / 2) / this.s, this.y + (t + (this.h - t - b) / 2) / this.s]; }
  fly(x, y, s) {
    this.stop();
    if (calm.matches) return this.center(x, y, s);
    const [x0, y0] = this.mid(), s0 = this.s, t0 = performance.now(), run = {};
    this.anim = run;
    const step = now => {
      if (this.anim !== run) return;
      const k = clamp((now - t0) / 420, 0, 1), e = 1 - Math.pow(1 - k, 3);
      this.center(x0 + (x - x0) * e, y0 + (y - y0) * e, s0 * Math.pow(s / s0, e));
      if (k < 1) requestAnimationFrame(step); else this.anim = null;
    };
    requestAnimationFrame(step);
  }
  stop() { const was = !!this.anim; this.anim = null; return was; }
  zoomAt(px, py, f) {
    const [lo, hi] = this.limits(), wx = this.x + px / this.s, wy = this.y + py / this.s;
    this.s = clamp(this.s * f, lo, hi); this.x = wx - px / this.s; this.y = wy - py / this.s;
    this.clamp(); this.dirty();
  }
  button(z) {
    this.stop();
    if (z === 'fit') return this.fly(this.W / 2, this.H / 2, this.fitScale());
    const [x, y] = this.mid(); this.fly(x, y, clamp(this.s * (z === 'in' ? 1.8 : 1 / 1.8), ...this.limits()));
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
      if (before[2] > 8) this.zoomAt(mx, my, dist / before[2]);
      this.o.touched && this.o.touched();
    } else if (!this.g.tap) {
      this.x -= dx / this.s; this.y -= dy / this.s; this.clamp();
      const dt = Math.max(1, e.timeStamp - (this.v ? this.v.t : e.timeStamp - 16)), k = .35;
      this.v = {x: (this.v ? this.v.x : 0) * (1 - k) + dx / dt * k, y: (this.v ? this.v.y : 0) * (1 - k) + dy / dt * k, t: e.timeStamp};
      this.c.style.cursor = 'grabbing'; this.o.touched && this.o.touched();
    }
    this.dirty();
  }
  up(e, type) {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId);
    if (this.pts.size) return;
    const {tap, t, touch} = this.g; this.press = null; this.c.style.cursor = ''; this.dirty();
    if (type !== 'pointerup') return;
    if (tap) { if (e.timeStamp - t < 700) { const hit = this.pick(p.x, p.y, touch); if (hit) { tapped = performance.now(); this.o.tap(hit); } } return; }
    if (this.v && e.timeStamp - this.v.t < 60 && Math.hypot(this.v.x, this.v.y) > .15 && !calm.matches) this.glide();
  }
  glide() {
    const run = {}; let last = performance.now(), {x, y} = this.v; this.anim = run;
    const step = now => {
      if (this.anim !== run) return;
      const dt = Math.min(40, now - last); last = now;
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
  shows(k) { return !this.o.region || this.s * CELL >= (k.k === 'edge' ? 10 : 6); }
  markPos(k) {
    const m = G.maps[k.from], ox = this.o.region ? m.rx : 0, oy = this.o.region ? m.ry : 0;
    let x = 0, y = 0; for (const c of k.c) { x += c[0] + .5; y += c[1] + .5; }
    return [(ox + x / k.c.length * CELL - this.x) * this.s, (oy + y / k.c.length * CELL - this.y) * this.s];
  }
  pick(px, py, touch) {
    let best = null, bd = 1e9;
    const cell = CELL * this.s, r = clamp(cell * .45, 7, 13), reach = touch ? 20 : 3;
    for (const k of this.marks) {
      if (!this.shows(k)) continue;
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
    if (!this.o.region) {                                   // trainers get the same finger-sized reach as doors
      let near = null, nd = 1e9;
      for (const t of this.maps[0].tr) {
        const x = (t.x * CELL - this.x) * this.s, y = (t.y * CELL - this.y) * this.s;
        const d = Math.hypot(Math.max(x - px, 0, px - x - cell), Math.max(y - py, 0, py - y - cell)) + Math.hypot(px - x - cell / 2, py - y - cell / 2) * 1e-3;
        if (d < nd) { nd = d; near = t; }
      }
      if (near && nd <= reach && nd < bd) return {key: 't' + near.id, trainer: near, label: `#${near.id} ${plain(trainerName(near))}`};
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
    const level = k >= .75 ? 0 : k >= .375 ? 1 : 2, span = CHUNK << level;
    ctx.imageSmoothingEnabled = k * (1 << level) < 1;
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
    trimChunks();
  }
}

/* ---------- overlays ---------- */
const font = (px, w = 700) => `${w} ${px}px Grotesk, Inter, sans-serif`;

function drawMarker(v, ctx, k, hot) {
  const m = G.maps[k.from], cell = CELL * v.s, col = KIND[k.k];
  const ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const [x, y] = v.markPos(k);
  if (x < -60 || y < -60 || x > v.w + 60 || y > v.h + 60) return;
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

function drawRegionOverlay(v, ctx, now) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s];
  if (G.inset) drawInsets(v, ctx, box);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(27,16,38,.55)';
  for (const m of v.maps) { const b = box(m); ctx.strokeRect(...b); }
  if (roamOn) drawRoam(ctx, box);
  const hot = v.hover || v.press;
  if (hot && hot.area) {
    const b = box(hot.area);
    ctx.fillStyle = 'rgba(255,210,63,.28)'; ctx.fillRect(...b);
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.strokeRect(...b);
  }
  if (!roamOn) for (const k of v.marks) if (v.shows(k)) drawMarker(v, ctx, k, hot && hot.mark === k);
  if (v.pulse) {
    const t = (now - v.pulse.t) / 2200;
    if (t < 1) {
      const p = calm.matches ? 0 : t * 3 % 1, x = (v.pulse.x - v.x) * s, y = (v.pulse.y - v.y) * s;
      ctx.lineWidth = 4; ctx.strokeStyle = '#ff5fa2'; ctx.globalAlpha = 1 - p * .7;
      ctx.beginPath(); ctx.arc(x, y, 14 + p * 26, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; v.dirty();
    } else v.pulse = null;
  }
  // place names, towns first, skipping any that would collide
  const [top] = v.pad(), used = [], zoomed = s * CELL >= 5;
  const order = v.maps.slice().sort((a, b) => isTown(b) - isTown(a) || a.id - b.id);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const m of order) {
    const [bx, by, bw, bh] = box(m), x0 = Math.max(bx, 0), y0 = Math.max(by, top), x1 = Math.min(bx + bw, v.w), y1 = Math.min(by + bh, v.h);
    if (x1 - x0 < 14 || y1 - y0 < 8) continue;
    const town = isTown(m), px = zoomed ? 14 : clamp(8 + s * 40, 10, 13);
    const text = zoomed ? m.n : town ? m.n.replace(/ (City|Town|Island|Plateau)$/, '') : m.n.replace('Route ', '');
    ctx.font = font(px); const w = ctx.measureText(text).width + 8, h = px + 5;
    if (!town && !zoomed && (w > bw + 2 || h > bh + 2)) continue;
    const cx = clamp((x0 + x1) / 2, w / 2 + 2, v.w - w / 2 - 2), cy = zoomed && bh > 90 ? y0 + h / 2 + 6 : (y0 + y1) / 2;
    if (used.some(u => Math.abs(u[0] - cx) < (u[2] + w) / 2 && Math.abs(u[1] - cy) < (u[3] + h) / 2)) continue;
    used.push([cx, cy, w, h]);
    ctx.fillStyle = 'rgba(27,16,38,.86)'; ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = town ? '#ffd23f' : '#f3eaff'; ctx.fillText(text, cx, cy + .5);
  }
}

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

function drawMapOverlay(v, ctx, now) {
  const m = v.maps[0], c = CELL * v.s, X = x => (x * CELL - v.x) * v.s, Y = y => (y * CELL - v.y) * v.s;
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < m.w * 2 && y < m.h * 2;
  const tile = (x, y, fill, line, lw) => { ctx.fillStyle = fill; ctx.fillRect(X(x), Y(y), c, c); ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeRect(X(x) + lw / 2, Y(y) + lw / 2, c - lw, c - lw); };
  const lw = clamp(c / 14, 1, 3);
  for (const t of m.tr) {
    const z = sightTiles(t);
    for (const p of z.patrol) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,40,.22)', 'rgba(220,50,0,.6)', lw);
    for (const p of z.beam) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,0,.42)', 'rgba(200,45,0,.95)', lw);
  }
  const hot = v.hover;
  for (const k of v.marks) drawMarker(v, ctx, k, hot && hot.mark === k);
  const box = (x, y, col) => { ctx.lineWidth = lw + 1; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(X(x), Y(y), c, c); ctx.lineWidth = lw + .5; ctx.strokeStyle = col; ctx.strokeRect(X(x) + lw, Y(y) + lw, c - lw * 2, c - lw * 2); };
  for (const i of m.vi) box(i[0], i[1], '#5a96ff');
  for (const i of m.xt || []) box(i[1], i[2], XT[i[0]][0]);
  for (const i of m.hi) box(i[0], i[1], '#ff3b3b');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of m.tr) {
    tile(t.x, t.y, t.w ? '#8a4fd0' : '#ff7800', '#1b1026', lw);
    const mx = X(t.x) + c / 2, my = Y(t.y) + c / 2, r = c * .4;
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    if (!t.w) for (const [dx, dy] of facings(t)) {
      ctx.beginPath(); ctx.moveTo(mx + dx * r, my + dy * r);
      if (facings(t).length === 1) { ctx.lineTo(mx - dx * r * .5 + dy * r, my - dy * r * .5 + dx * r); ctx.lineTo(mx - dx * r * .5 - dy * r, my - dy * r * .5 - dx * r); }
      else { ctx.lineTo(mx + dy * r * .45, my + dx * r * .45); ctx.lineTo(mx - dy * r * .45, my - dx * r * .45); }
      ctx.fill();
    }
    ctx.font = font(Math.max(10, c * .62)); ctx.lineWidth = Math.max(2.5, c * .16); ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000'; ctx.strokeText(t.id, mx, my + .5); ctx.fillStyle = '#fff'; ctx.fillText(t.id, mx, my + .5);
  }
  // item labels: above the tile, or wherever the first free slot is
  if (c >= 12) {
    const px = clamp(c * .5, 11, 15), h = px + 5;
    const used = m.tr.map(t => [X(t.x) + c / 2, Y(t.y) + c / 2, c]);       // keep trainer numbers readable
    ctx.font = font(px, 600);
    for (const [list, bg] of [[m.vi, '#143ca0'], [m.hi, '#a00a0a'], [(m.xt || []).map(i => [i[1], i[2], i[3]]), '#1d5a34']]) for (const [x, y, n] of list) {
      if (X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h) continue;
      const text = itemName(n), w = ctx.measureText(text).width + 8;
      const lx = clamp(X(x) + c / 2, w / 2 + 1, v.w - w / 2 - 1);
      const spots = [Y(y) - h / 2 - 2, Y(y) + c + h / 2 + 2, Y(y) - h * 1.5 - 3, Y(y) + c + h * 1.5 + 3];
      const ly = spots.find(q => q > h / 2 - 1 && q < v.h - h / 2 + 1 && !used.some(u => Math.abs(u[0] - lx) < (u[2] + w) / 2 && Math.abs(u[1] - q) < (h + (u[2] === c ? c : h)) / 2)) || spots[0];
      used.push([lx, ly, w]);
      ctx.fillStyle = bg; ctx.fillRect(lx - w / 2, ly - h / 2, w, h); ctx.fillStyle = '#fff'; ctx.fillText(text, lx, ly + .5);
    }
  }
  if (v.pulse) {
    const t = (now - v.pulse.t) / 2400;
    if (t < 1) {
      const p = calm.matches ? 0 : t * 3 % 1; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.globalAlpha = 1 - p * .7;
      ctx.beginPath(); ctx.arc((v.pulse.x - v.x) * v.s, (v.pulse.y - v.y) * v.s, c * .7 + p * 18, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; v.dirty();
    } else v.pulse = null;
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
const trainerName = t => t.w ? `${species(t.w[0])} L${t.w[1]}` : t.n ? `${t.c} ${t.n}` : t.c;
const isTown = m => GEN2 ? !!m.town && !/^Route /.test(m.n) : m.id < 11;
const XT = {tree: ['#5fd08a', 'berry or apricorn tree'], item: ['#5fd08a', 'gift'], gift: ['#5fd08a', 'gift'], egg: ['#5fd08a', 'gift'], trade: ['#5fd08a', 'trade'], static: ['#b98cff', 'standing Pok\u00e9mon']};
const names = k => k.d.map(d => G.maps[d[0]].n);
const VERB = {warp: 'To', lift: 'Elevator to', edge: 'Walk to', hole: 'Fall to', script: 'To'};
const markLabel = k => k.d.length > 1 ? (k.k === 'lift' ? `Elevator: ${k.d.length} floors` : `${k.d.length} destinations`) : `${VERB[k.k]} ${names(k)[0]}`;

/* ---------- the two views ---------- */
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - tapped < 150) { e.stopPropagation(); e.preventDefault(); } }, true);
let stack = [], cur = null;
const barH = () => $('bar').offsetHeight;
const region = new View($('regionCanvas'), {
  region: true, max: 4, pressable: true, pad: () => [barH(), 0, 0, 0],
  touched: () => $('hint').classList.add('gone'),
  tap: h => roamOn ? roamPick(h) : h.mark ? follow(h.mark, true) : openMap(h.area.id, null, true, h.spot),
});
const local = new View($('mapCanvas'), {
  max: 5, wheelNeedsCtrl: true, hidden: () => !cur,
  moved: v => { v.c.style.touchAction = v.H * v.s <= v.h + 1 ? 'pan-y' : 'none'; },   // short maps let the page scroll
  tap: h => h.mark ? follow(h.mark, false) : h.trainer && showTrainer(h.trainer.id),
});

/* ---------- modal ---------- */
function follow(k, fresh) {
  if (k.d.length === 1) return openMap(k.d[0][0], k.d[0], fresh);
  $('chooserTitle').textContent = k.k === 'lift' ? 'Which floor?' : 'Where to?';
  $('chooserNote').textContent = k.n || ''; $('chooserNote').hidden = !k.n;
  const list = $('chooserList'); list.textContent = '';
  for (const d of k.d) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = G.maps[d[0]].n; b.dataset.map = d[0];
    b.onclick = () => { closeChooser(); openMap(d[0], d, fresh); }; list.append(b);
  }
  $('chooser').hidden = false; $('tip').hidden = true; list.firstChild.focus({preventScroll: true});
}
let byKey = false;                                         // only move focus for keyboard users
addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true);
const closeChooser = () => { $('chooser').hidden = true; };

/* Browser history. The plain region is entry 0; opening a map or the list adds one entry, always from a tap, never while
   going back (Chrome and Safari skip entries a page adds on its own). An entry's state says what it shows:
   d = steps above entry 0, c = map key, was = keys of the maps under it, menu = the list is open,
   over = how many of the newest maps in `was` have no entry of their own. */
const DEEP = 40;                                            // browsers keep about 50 entries; more would push out the front page
const START = location.pathname + location.search;
let depth = 0, over = 0, leaving = false, blank = false;
const keyOf = m => GEN2 ? m.c : m.id, byName = c => c === null || c === undefined ? undefined : GEN2 ? G.list.find(m => m.c === c) : G.maps[c];
const here = () => { const q = history.state; return q && q.d !== undefined ? q : null; };
function write(how, menu) {
  try { history[how]({d: depth, c: cur ? keyOf(cur) : null, was: stack.map(p => p.c), over, menu: !!menu}, '', cur ? '#' + slug(cur) : START); return here().d === depth; }
  catch (e) { return false; }                               // browsers limit how often this may be called
}
function record(menu) {                                     // call after something new was opened
  if (leaving) return;                                      // settle() does it on arrival
  const q = here(), under = q && q.c !== null ? q.was.length : -1, old = over;
  if (menu) { depth++; if (!write('pushState', true)) depth--; return; }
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
  if (!$('menu').hidden) record(true);
}
function land(q) {                                          // show what an entry holds
  closeChooser(); if (!$('menu').hidden) hideMenu();
  const m = q ? byName(q.c) : fromHash();
  if (!m) hideSheet();
  else {
    const known = cur ? [...stack, snapshot()] : stack, was = q ? q.was : [], saved = known[was.length];
    stack = was.map((c, i) => known[i] && known[i].c === c ? known[i] : {c, id: (byName(c) || {}).id});
    if (cur !== m) show(m.id, null, saved && saved.c === keyOf(m) ? saved : null); else backLabel();
  }
  if (q && q.menu) showMenu();
}
addEventListener('popstate', () => {
  if (!G) return;                                           // setVersion reads the entry when the data is there
  const q = here(); depth = q ? q.d : 0; over = q ? q.over : 0;
  if (leaving) settle();
  else if (q && depth && q.c !== null && !byName(q.c)) history.back();   // a map only the other version has
  else land(q);
});
addEventListener('pageshow', () => { leaving = false; });

function openMap(id, arrive, fresh, spot) {
  if (fresh || !cur) stack = []; else stack.push(snapshot());
  $('hint').classList.add('gone'); show(id, arrive, null, spot); record();
}
const snapshot = () => ({id: cur.id, c: keyOf(cur), top: $('body').scrollTop, v: [...local.mid(), local.s]});
const below = () => stack.filter(p => G.maps[p.id]).pop();  // maps the other version lacks are passed over
function goBack() {
  const p = below(); if (!p) return;
  const n = stack.length - stack.indexOf(p), mine = Math.min(over, n);
  stack.length -= n; show(p.id, null, p); if (leaving) return;   // settle() catches up
  over -= mine;
  if (n > mine) leave(n - mine); else write('replaceState');
}
function backLabel() { const p = below(); $('back').disabled = !p; $('back').setAttribute('aria-label', p ? 'Back to ' + G.maps[p.id].n : 'Back'); }

const linkRoom = m => GEN2 ? /^(TRADE_CENTER|COLOSSEUM|TIME_CAPSULE)$/.test(m.c) : m.id === 239 || m.id === 240;
const whereIs = id => { const m = G.maps[id]; return m.up ? `${isTown(G.maps[m.up[0]]) ? 'In' : 'Off'} ${G.maps[m.up[0]].n}` : linkRoom(m) ? 'Link cable room' : m.rx === undefined ? 'Reached by script' : 'Outdoors'; };
const slug = m => fold(m.n).replace(/ +/g, '-');              // deep link: gen2/#route-30
const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); return h && G.list.find(m => slug(m) === h); };
function show(id, arrive, saved, spot) {
  const m = G.maps[id], first = !cur;
  cur = m; document.body.classList.add('open'); $('sheet').hidden = $('scrim').hidden = false; $('region').inert = true; $('tip').hidden = true;
  $('title').textContent = m.n;
  $('where').textContent = whereIs(id);
  backLabel();
  local.stop(); local.pts.clear(); local.hover = local.press = local.pulse = null;
  local.maps = [m]; local.marks = m.m.filter(k => k.c.length); local.W = m.pw; local.H = m.ph;
  renderInfo(m); layoutPane();
  if (saved && saved.v) local.center(...saved.v);
  else {
    const s = clamp(local.fitScale(), Math.min(1.375, local.w / Math.min(m.pw, 256)), 3.5);
    const p = arrive && arrive[1] !== null ? [(arrive[1] + .5) * CELL, (arrive[2] + .5) * CELL] : spot || [m.pw / 2, m.ph / 2];
    local.center(p[0], p[1], s);
    if (arrive && arrive[1] !== null) local.pulse = {x: p[0], y: p[1], t: performance.now()};
  }
  $('body').scrollTop = saved && saved.top || 0;
  if (first || document.activeElement === document.body) $('title').focus({preventScroll: true});
}
/* ---------- list of every map ---------- */
const fold = s => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();   // ignore accents and punctuation
function fillMenu() {
  const words = fold($('search').value).split(' ').filter(Boolean);
  const all = Object.keys(G.maps).map(id => ({id: +id, n: G.maps[id].n, w: whereIs(id), own: words.every(w => fold(G.maps[id].n).includes(w))}));
  const hits = all.filter(m => { const t = fold(m.n + ' ' + m.w); return words.every(w => t.includes(w)); })
    .sort((a, b) => b.own - a.own || a.n.localeCompare(b.n, 'en', {numeric: true}));
  $('count').textContent = !hits.length ? 'No maps match' : hits.length === all.length ? `${all.length} maps` : `${hits.length} of ${all.length} maps`;
  $('list').innerHTML = hits.map(m => `<button type="button" data-map="${m.id}"${cur === G.maps[m.id] ? ' aria-current="true"' : ''}>${esc(m.n)}<span>${esc(m.w)}</span></button>`).join('');
}
function openMenu() { if (G && $('menu').hidden) { showMenu(); record(true); } }
function showMenu() {
  $('search').value = ''; $('menu').hidden = false; $('tip').hidden = true; $('region').inert = $('sheet').inert = $('bar').inert = true; region.stop(); local.stop();
  fillMenu(); $('list').scrollTop = 0;
  if (matchMedia('(hover:hover)').matches) $('search').focus();   // on phones the keyboard would hide the list
}
function closeMenu() { hideMenu(); if (here() && here().menu) leave(1); }
function hideMenu() {
  $('menu').hidden = true; $('search').blur(); $('sheet').inert = $('bar').inert = false; $('region').inert = !!cur;
  if (byKey) $('menuBtn').focus({preventScroll: true});
}
const pickMap = id => { const same = cur && cur === G.maps[id]; if (same || depth > DEEP) closeMenu(); else hideMenu(); if (!same) openMap(id, null, false); };
$('menuBtn').onclick = openMenu; $('menuClose').onclick = closeMenu; $('menu').onclick = e => { if (e.target === $('menu')) closeMenu(); };
$('search').addEventListener('input', () => { fillMenu(); $('list').scrollTop = 0; });
$('search').addEventListener('keydown', e => { const b = $('list').firstElementChild; if (e.key === 'Enter' && b && !e.isComposing) { e.preventDefault(); pickMap(+b.dataset.map); } });
$('list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickMap(+b.dataset.map); });
$('list').addEventListener('touchmove', () => $('search').blur(), {passive: true});

function layoutPane() {
  if (!cur) return;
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
  const m = cur; let [id, x, y] = m.up || [m.rx === undefined ? +Object.keys(G.region)[0] : m.id];
  closeSheet(); const o = G.maps[id];
  $('hint').classList.add('gone');
  if (x === undefined) {
    region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2));
    x = o.w - .5; y = o.h - .5;
  } else region.fly(o.rx + (x + .5) * CELL, o.ry + (y + .5) * CELL, 1);
  region.pulse = {x: o.rx + (x + .5) * CELL, y: o.ry + (y + .5) * CELL, t: performance.now() + 250}; region.dirty();
}

/* ---------- tables ---------- */
const VERS = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'};
const mon = e => `<div class="mon"><b>${rich(species(e[0]))}</b><i>${e[1].toFixed(1)}%</i><small>Lv ${e[2].replace('-', '\u2013')}</small><small>catch ${e[3] === null ? '?' : e[3]}</small></div>`;
function columns(m, pick, empty) {
  const vs = Object.keys(m.e);
  return `<div class="cols${vs.length > 1 ? ' two' : ''}">` + vs.map(v => {
    const [rate, list] = pick(m.e[v]);
    return `<div data-ver="${v}"><p class="vh ${v}">${VERS[v]}${rate ? `<span>rate ${rate}</span>` : ''}</p>${list.length ? list.map(mon).join('') : `<p class="note">${empty}</p>`}</div>`;
  }).join('') + '</div>';
}
const team = p => p.map(p => `<div class="pk"><b>${rich(p[0])}</b> L${p[1]}${p[3] ? ` <em>holds ${esc(p[3])}</em>` : ''}<ul>${p[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
const HOURS = ['Morning', 'Day', 'Night'];
/* rows -> two version columns, or one when Gold and Silver agree */
function byVersion(m, pick) {
  const vs = Object.keys(m.e), list = vs.map(v => pick(m.e[v])), same = list.every(l => JSON.stringify(l) === JSON.stringify(list[0]));
  const col = (l, head) => `<div>${head}${l && l[1].length ? l[1].map(mon).join('') : '<p class="note">None</p>'}</div>`;
  const rate = l => l && l[0] ? `<span>rate ${l[0]}%</span>` : '';
  if (same) return `<div class="cols">${col(list[0], vs.length > 1 ? `<p class="vh both">Gold and Silver${rate(list[0])}</p>` : `<p class="vh ${vs[0]}">${VERS[vs[0]]}${rate(list[0])}</p>`)}</div>`;
  return `<div class="cols two">${list.map((l, i) => col(l, `<p class="vh ${vs[i]}">${VERS[vs[i]]}${rate(l)}</p>`)).join('')}</div>`;
}
/* three times of day; equal neighbours are merged into one heading */
function byTime(m, key, times) {
  const at = i => JSON.stringify(Object.values(m.e).map(e => e[key] && e[key][i])), out = [];
  for (let i = 0; i < times.length; i++) { let j = i; while (j + 1 < times.length && at(j + 1) === at(i)) j++; out.push(`<h4>${j - i === times.length - 1 ? 'Any time' : times.slice(i, j + 1).join(' and ')}</h4>${byVersion(m, e => e[key] && e[key][i])}`); i = j; }
  return out.join('');
}
function gen2Wild(m, h, none) {
  const any = k => Object.values(m.e).some(e => e[k]), sec = (id, name, html, note) => h.push(`<section data-s="${id}"><h3>${name}</h3>${note ? `<p class="note">${note}</p>` : ''}${html}</section>`);
  if (m.dark) h.push('<section><p class="note">Pitch dark until you use Flash. Colors here are the ones Flash gives.</p></section>');
  if (any('bug')) sec('bug', 'Bug-Catching Contest', byVersion(m, e => [0, e.bug || []]), 'Tuesday, Thursday and Saturday.');
  if (any('g')) sec('grass', m.cave ? 'Wild Pok\u00e9mon' : 'Wild Pok\u00e9mon in grass', byTime(m, 'g', HOURS));
  if (any('sg')) sec('swarm', 'During a swarm', byTime(m, 'sg', HOURS), 'After a phone call about it, for the rest of the day.');
  if (any('roam')) sec('roam', 'Roaming', `<p>${Object.values(m.e)[0].roam.join(', ')} at level 40, once they are released from Burned Tower.</p>`);
  if (any('s')) sec('surf', 'Surfing', byVersion(m, e => e.s));
  if (any('ss')) sec('surfswarm', 'Surfing during a swarm', byVersion(m, e => e.ss));
  const rods = k => ['Old Rod', 'Good Rod', 'Super Rod'].map((n, i) => { const f = e => e[k] && e[k][i], vs = Object.values(m.e), one = vs.every(e => !f(e) || JSON.stringify(f(e)[0]) === JSON.stringify(f(e)[1]));
    return `<h4>${n}</h4>` + (one ? byVersion(m, e => f(e) && [0, f(e)[0]]) : `<p class="tod">Morning and day</p>${byVersion(m, e => f(e) && [0, f(e)[0]])}<p class="tod">Night</p>${byVersion(m, e => f(e) && [0, f(e)[1]])}`); }).join('');
  if (any('r')) sec('fish', 'Fishing', rods('r'), 'Something bites about half the time.');
  if (any('sr')) sec('fishswarm', 'Fishing during a swarm', rods('sr'));
  if (any('tree')) sec('tree', 'Headbutt trees', '<h4>Most trees</h4>' + byVersion(m, e => e.tree && [0, e.tree[0]]) + '<h4>Rare trees</h4>' + byVersion(m, e => e.tree && [0, e.tree[1]]), 'Which trees are rare depends on your Trainer ID.');
  if (any('rock')) sec('rock', 'Rock Smash', byVersion(m, e => e.rock && [0, e.rock[0]]), 'A broken rock hides something 40% of the time.');
  if (!['g', 's', 'r', 'tree', 'rock', 'bug'].some(any)) none.push('wild Pok\u00e9mon');
}
function gen2Extra(m) {
  const row = i => { const [k, x, y, n, a] = i, t = {tree: `Tree: ${n}`, item: `Gift: ${n}`, gift: `Gift: ${n} L${a}`, egg: `Gift: ${n} egg`, static: `${n} L${a}${i[5] ? ` (${i[5]})` : ''}`, trade: `Trade: your ${a} for ${n}`}[k]; return `<button type="button" data-at="${x},${y}">${rich(t)}</button>`; };
  return `<section data-s="extra"><h3>Trees, gifts and set encounters</h3><div class="items xt">${m.xt.map(row).join('')}</div></section>`;
}
function renderInfo(m) {
  const vs = Object.values(m.e), any = f => vs.some(f), h = [], none = [];
  const key = [];
  if (m.m.some(k => k.c.length && k.k !== 'edge' && k.k !== 'hole')) key.push(['#ffd23f', 'door or warp']);
  if (m.m.some(k => k.k === 'edge')) key.push(['#ff5fa2', 'map edge']);
  if (m.m.some(k => k.k === 'hole')) key.push(['#ff5fa2', 'hole']);
  if (m.tr.some(t => !t.w)) key.push(['#ff7800', m.tr.some(t => t.s) ? 'trainer and sight line' : 'trainer']);
  if (m.tr.some(t => t.w)) key.push(['#8a4fd0', 'standing Pok\u00e9mon']);
  if (m.vi.length) key.push(['#5a96ff', 'item']);
  if (m.hi.length) key.push(['#ff3b3b', 'hidden item']);
  for (const k of new Set((m.xt || []).map(i => XT[i[0]].join('|')))) key.push(k.split('|'));
  h.push(`<p class="key">${key.map(k => `<span><i style="border-color:${k[0]}"></i>${k[1]}</span>`).join('')}</p>`);

  if (GEN2) gen2Wild(m, h, none); else {
  if (any(e => e.g[1].length)) h.push(`<section data-s="grass"><h3>${m.t === 0 || m.t === 3 || m.t === 23 ? 'Wild Pok\u00e9mon in grass' : 'Wild Pok\u00e9mon'}</h3>${columns(m, e => e.g, 'None')}</section>`);
  if (any(e => e.s[1].length)) h.push(`<section data-s="surf"><h3>Surfing</h3>${columns(m, e => e.s, 'None')}</section>`);
  if (m.water || any(e => e.r.length)) {
    const rod = (n, l) => `<h4>${n}</h4><div class="cols">${l.map(mon).join('')}</div>`;
    h.push(`<section data-s="fish"><h3>Fishing</h3>${rod('Old Rod', G.rods.old)}${rod('Good Rod', G.rods.good)}<h4>Super Rod</h4>${any(e => e.r.length) ? columns(m, e => [0, e.r], 'None') : '<p class="note">Nothing bites here.</p>'}</section>`);
  }
  if (!any(e => e.g[1].length || e.s[1].length || e.r.length) && !m.water) none.push('wild Pok\u00e9mon');
  }

  const items = (l, c) => `<div class="items ${c}">${l.map(i => `<button type="button" data-at="${i[0]},${i[1]}">${esc(itemName(i[2]))}</button>`).join('')}</div>`;
  if (m.vi.length) h.push(`<section data-s="items"><h3>Items</h3>${items(m.vi, '')}</section>`);
  if (m.hi.length) h.push(`<section data-s="hidden"><h3>Hidden items</h3>${items(m.hi, 'hid')}</section>`);
  if (m.xt && m.xt.length) h.push(gen2Extra(m));
  if (!m.vi.length && !m.hi.length && !(m.xt || []).length) none.push('items');

  if (m.tr.length) {
    const sees = t => t.w ? 'Standing Pok\u00e9mon, one time only' : t.s ? `Sees ${t.s} tile${t.s > 1 ? 's' : ''} ahead` : t.s === 0 ? (GEN2 ? 'Sees you only when you are right beside them' : 'Battles when you talk') : 'No sight line: battles by talking or by script';
    h.push(`<section data-s="trainers"><h3>${m.tr.every(t => t.w) ? 'Standing Pok\u00e9mon' : 'Trainers'}</h3>${G.key === 'rb' && m.tr.some(t => t.p) ? '<p class="note">Same teams in Red and Blue.</p>' : ''}<div class="trs">` + m.tr.map(t =>
      `<article class="tr${t.w ? ' mon1' : ''}" id="t${t.id}"><header><button type="button" data-at="${t.x},${t.y}" aria-label="Show number ${t.id} on the map">${t.id}</button><b>${rich(trainerName(t))}</b><span>${sees(t)}</span></header>` +
      team(t.p || []) + (t.re || []).map((q, i) => `<h5>${q.t}${t.re.filter(z => z.t === q.t).length > 1 ? ' ' + (t.re.slice(0, i + 1).filter(z => z.t === q.t).length) : ''}${q.n && q.n !== t.n ? ': ' + esc(q.n) : ''}</h5>${team(q.p)}`).join('') + '</article>').join('') + '</div></section>');
  } else none.push('trainers');
  if (none.length) h.push(`<section><p class="note">No ${none.length > 1 ? none.slice(0, -1).join(', ') + ' or ' + none[none.length - 1] : none[0]} on this map.</p></section>`);

  h.push('<section data-s="ways"><h3>Ways out</h3><div class="ways">' + m.m.map((k, i) =>
    `<div>${k.n ? `<p>${esc(k.n)}</p>` : k.k === 'lift' ? '<p>Elevator</p>' : ''}<div class="to">${k.d.map((d, j) => `<button type="button" class="${k.k}" data-way="${i},${j}"><i></i>${esc(G.maps[d[0]].n)}</button>`).join('')}</div></div>`).join('') + '</div></section>');
  $('info').innerHTML = h.join('');
}
function showTrainer(id) {
  const el = $('t' + id); if (!el) return;
  for (const o of $('info').querySelectorAll('.tr.on')) o.classList.remove('on');
  void el.offsetWidth; el.classList.add('on');             // stays lit until another trainer is picked; reflow restarts the pulse
  const body = $('body'), top = body.scrollTop + el.getBoundingClientRect().top - body.getBoundingClientRect().top - 16;
  body.scrollTo({top, behavior: calm.matches ? 'auto' : 'smooth'});
}
$('info').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.way) { const [i, j] = b.dataset.way.split(','), d = cur.m[i].d[j]; openMap(d[0], d, false); }
  if (b.dataset.at) {
    const [x, y] = b.dataset.at.split(',').map(v => (+v + .5) * CELL);
    $('body').scrollTo({top: 0, behavior: calm.matches ? 'auto' : 'smooth'});
    local.fly(x, y, Math.max(local.s, 1.5)); local.pulse = {x, y, t: performance.now() + 300}; local.dirty();
  }
});

/* ---------- roamer paths (gen 2) ---------- */
let roamOn = false, roamAt = null;
/* a jump happens 1 time in 8n, n = neighbours (UpdateRoamMons) */
const says = n => `Tap a route where a roamer currently is to see where it can go on the next map change.\nThere is a ${n ? `1 in ${8 * n} (${+(100 / (8 * n)).toFixed(n === 3 ? 2 : 3)}%) chance` : '1 in 8 to 1 in 32 chance, depending on the route,'} it ignores this and warps to any route.\nIt will never walk onto the route the player was on 2 maps ago.`;
const showSay = n => $('roamSay').replaceChildren(...says(n).split('\n').map(t => Object.assign(document.createElement('span'), {textContent: t})));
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
function setRoam(on) {
  roamOn = on; roamAt = null; $('roamBtn').setAttribute('aria-pressed', on); $('roamBox').hidden = !on; $('roamNow').textContent = ''; showSay(0);
  $('hint').classList.add('gone'); region.hover = region.press = null; region.dirty();
}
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
  limitSchemes();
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
  if ($('palNote')) $('palNote').hidden = !only;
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
  if (e.key === 'Escape') { if (!$('menu').hidden) closeMenu(); else if (!$('chooser').hidden) closeChooser(); else closeSheet(); return; }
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

/* iOS Safari ignores user-scalable=no, so page zoom is stopped here */
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), {passive: false});
document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, {passive: false});

const relayout = () => { region.resize($('region').clientWidth, $('region').clientHeight); if (cur) { const p = [...local.mid(), local.s]; layoutPane(); local.center(...p); } };
new ResizeObserver(relayout).observe($('region')); addEventListener('orientationchange', relayout);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 12px Grotesk'), document.fonts.load('400 12px Inter')]).then(() => { region.dirty(); local.dirty(); }, () => {});

liked = ['gray', 'green', 'sgb', 'gbc'].includes(store.get('pal')) ? store.get('pal') : GEN2 ? 'gbc' : 'sgb';
setScheme(liked, true);
const KEYS = [...$('ver').children].map(b => b.dataset.v); setVersion(KEYS.includes(store.get('ver')) ? store.get('ver') : KEYS[0]);
/* read-only handle for the acceptance tests */
window.kanto = {VERSION, region, local, chunk, sightTiles, get game() { return G; }, get current() { return cur; }, get depth() { return stack.length; }, get entry() { return {depth, over, leaving}; }, get roam() { return {on: roamOn, at: roamAt}; }};
})();
