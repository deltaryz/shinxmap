/* shinxmap, 4 of 11: everything drawn over the map pixels. Runs in every frame of a gesture, so nothing here may touch the page's layout. */
'use strict';
/* what can be tapped on an open map: the id of its entry below, and where it stands */
const entries = m => m.spots || (m.spots = [
  ...m.tr.map(t => ({x: t.x, y: t.y, k: rowKey(t), el: 't' + t.id, label: `#${t.id} ${plain(trainerName(t))}`})),
  ...m.td.map((t, i) => ({x: t.x, y: t.y, k: t.k, el: 'd' + i, label: `Trade: gives ${plain(species(t.get))}, wants ${plain(species(t.want))}`})),
  ...m.pm.map((p, i) => ({x: p.x, y: p.y, k: p.k, el: 'p' + i, label: `${plain(species(p.n))} L${p.l}`})),
  ...m.sh.flatMap((q, i) => [q.at, ...(q.also || [])].map(([x, y]) => ({x, y, el: 's' + i, label: q.t})))]);

/* ---------- overlays ---------- */
const font = (px, w = 700) => `${w} ${px}px Grotesk, Inter, sans-serif`;

const dot = (ctx, x, y, col) => { ctx.fillStyle = '#1b1026'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = col; ctx.fillRect(x - 2, y - 2, 4, 4); };   // for anything too small for a frame
function drawMarker(v, ctx, k) {
  const m = G.maps[k.from], cell = CELL * v.s, col = KIND[k.k];
  const ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const [x, y] = v.markPos(k);
  if (x < -60 || y < -60 || x > v.w + 60 || y > v.h + 60) return;
  if (!v.near(k)) return dot(ctx, x, y, col);
  if (cell >= 11) for (const c of k.c) {
    const cx = (ox + c[0] * CELL - v.x) * v.s, cy = (oy + c[1] * CELL - v.y) * v.s;
    ctx.globalAlpha = .3; ctx.fillStyle = col; ctx.fillRect(cx, cy, cell, cell); ctx.globalAlpha = 1;
    ctx.lineWidth = 2; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(cx, cy, cell, cell);
    ctx.strokeStyle = col; ctx.strokeRect(cx + 1.5, cy + 1.5, cell - 3, cell - 3);
  }
  const r = clamp(cell * .45, 5, 13);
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
const focusRing = v => v.o.region ? [14, 26] : [CELL * v.s * .7, 18];      // its smallest radius, and how far it grows
/* while the ring is at full strength only its surroundings change: [left, top, right, bottom] in canvas pixels, shadow included. Otherwise null */
function focusBox(v, now) {
  const p = v.pulse, t = p ? now - p.t : 0; if (!p || t < 175 || t > 1600) return null;
  const x = (p.x - v.x) * v.s, y = (p.y - v.y) * v.s, r = focusRing(v)[0] + focusRing(v)[1] + 48;
  return [Math.floor((x - r) * v.d), Math.floor((y - r) * v.d), Math.ceil((x + r) * v.d), Math.ceil((y + r) * v.d)];
}
/* keep: called when everything but the ring is drawn */
function drawFocus(v, ctx, now, keep) {
  if (!v.pulse) return;
  const elapsed = now - v.pulse.t;
  if (elapsed >= 2200) { v.pulse = null; return; }
  v.dirty(true);
  if (elapsed < 0) return;                                 // allow callers to schedule a later pulse
  const a = Math.min(1, elapsed / 175, (2200 - elapsed) / 600);
  const x = (v.pulse.x - v.x) * v.s, y = (v.pulse.y - v.y) * v.s;
  const [r] = focusRing(v);
  const reach = Math.max(Math.hypot(x, y), Math.hypot(v.w - x, y), Math.hypot(x, v.h - y), Math.hypot(v.w - x, v.h - y));
  ctx.save(); ctx.globalAlpha = a;
  if (opts.vig) {
    const shade = ctx.createRadialGradient(x, y, r + 12, x, y, Math.max(r + 13, reach * .75));
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(.18, 'rgba(0,0,0,.32)'); shade.addColorStop(.5, 'rgba(0,0,0,.46)'); shade.addColorStop(1, 'rgba(0,0,0,.46)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, v.w, v.h);
  }
  if (keep) keep();
  drawRing(v, ctx, now); ctx.restore();
}
function drawRing(v, ctx, now) {
  const [r, grow] = focusRing(v), elapsed = now - v.pulse.t, x = (v.pulse.x - v.x) * v.s, y = (v.pulse.y - v.y) * v.s;
  ctx.save();
  // Same two shadow layers as --drop in app.css (canvas shadows use backing pixels).
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  const p = calm.matches ? 0 : elapsed / 800 % 1;
  ctx.beginPath(); ctx.arc(x, y, r + p * grow, 0, Math.PI * 2);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowOffsetY = 6 * v.d; ctx.shadowBlur = 18 * v.d; ctx.stroke();
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowOffsetY = 2 * v.d; ctx.shadowBlur = 4 * v.d; ctx.stroke();
  ctx.restore();
}

/* ---------- what is under the mouse or finger (delta): a line around it, on the overworld with a faint glow outside, nothing over the picture ---------- */
/* one line around all the boxes together, t pixels wide */
function outline(ctx, boxes, col, t, glow) {
  const all = new Path2D(); ctx.save();
  for (const b of boxes) { all.rect(...b); const rest = new Path2D(); rest.rect(-1e5, -1e5, 2e5, 2e5); rest.rect(...b); ctx.clip(rest, 'evenodd'); }
  ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.globalAlpha = .09; if (glow) for (let i = 6; i > 0; i--) { ctx.lineWidth = 2 * (t + i * 1.7); ctx.stroke(all); }
  ctx.globalAlpha = 1; ctx.strokeStyle = '#1b1026'; ctx.lineWidth = 2 * t + 2; ctx.stroke(all); ctx.strokeStyle = col; ctx.lineWidth = 2 * t; ctx.stroke(all); ctx.restore();
}
/* the places of the overworld a click leads to: this one, or where an exit goes if that is outdoors (delta) */
const placesOf = (v, hot) => hot.area ? [hot.area] : hot.mark && v.o.region ? v.maps.filter(m => hot.mark.d.some(d => d[0] === m.id)) : [];
function drawHot(v, ctx, hot) {
  const c = CELL * v.s, m = hot.area || (hot.mark ? G.maps[hot.mark.from] : v.maps[0]), ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const at = (x, y) => [(ox + (x + .5) * CELL - v.x) * v.s, (oy + (y + .5) * CELL - v.y) * v.s], box = (x, y, r) => [x - r, y - r, 2 * r, 2 * r];
  for (const m of placesOf(v, hot)) outline(ctx, [[(m.rx - v.x) * v.s, (m.ry - v.y) * v.s, m.pw * v.s, m.ph * v.s]], '#ffd23f', 2, true);
  if (hot.mark) { const k = hot.mark; outline(ctx, [box(...v.markPos(k), v.near(k) ? clamp(c * .45, 5, 13) + 1 : 3), ...(c >= 11 && v.near(k) ? k.c.map(q => box(...at(...q), c / 2 + 1)) : [])], '#fff', 2, v.o.region); }
  else if (hot.x !== undefined) outline(ctx, [box(...at(hot.x, hot.y), Math.max(c / 2, 3))], '#fff', 2, v.o.region);
}

/* what stands on the overworld */
function drawRegionThings(v, ctx) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s];
  if (G.inset) drawInsets(v, ctx, box);
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.55)';
  for (const m of v.maps) { const b = box(m); if (b[0] < v.w + 1 && b[1] < v.h + 1 && b[0] + b[2] > -1 && b[1] + b[3] > -1) ctx.strokeRect(...b); }
  if (roamOn) drawRoam(ctx, box);
  if (opts.all) drawAll(v, ctx);
  if (!roamOn || opts.all) for (const k of v.marks) if (v.shows(k)) drawMarker(v, ctx, k);
}
/* place names, towns first, skipping any that would collide; then where the save was made */
function drawNames(v, ctx) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s];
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
/* what can be missed: a triangle for gone for good. What is a choice: a diamond. With ticks: the diamond struck through for what the choice locked out, a cross for what was missed */
const MISS = {gone: ['M0-9L10 8H-10Z', 'M0-3V2.6M0 5.3V5.4', 'missable'], one: ['M0-10L10 0L0 10L-10 0Z', 'M-2-2.6L.7-4.6V4.6', 'choose one'], shut: ['M0-10L10 0L0 10L-10 0Z', 'M-7 7L7-7', 'blocked by a choice'], lost: ['M-6-9H6Q9-9 9-6V6Q9 9 6 9H-6Q-9 9-9 6V-6Q-9-9-6-9Z', 'M-4.5-4.5L4.5 4.5M4.5-4.5L-4.5 4.5', 'missed']};
const missPath = Object.fromEntries(Object.entries(MISS).map(([k, v]) => [k, [new Path2D(v[0]), new Path2D(v[1])]]));
const WARN = '#ffd23f', MARK = {gone: WARN, one: '#fff', shut: '#b9a3d6', lost: '#dd2e44'};      // the triangle; the diamond stays white
const missIcon = (kind, text) => `<em class="mw ${kind}"><svg class="mi" viewBox="-12 -12 24 24" ${text ? `role="img" aria-label="${esc(text)}"` : 'aria-hidden="true"'}><path d="${MISS[kind][0]}"/><path class="in" d="${MISS[kind][1]}"/></svg></em>`;

const FLYICON = '<svg class="fg" viewBox="0 0 16 16" aria-hidden="true"><path d="M12 8H4M7.5 4.5L4 8l3.5 3.5"/><path d="M12 8H4M7.5 4.5L4 8l3.5 3.5"/></svg>';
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
function drawAll(v, ctx) {
  const used = [], far = CELL * v.s;
  for (const m of v.maps) {
    const x = v.x - m.rx, y = v.y - m.ry;
    if (-x * v.s > v.w + far || -y * v.s > v.h + far || (m.pw - x) * v.s < -far || (m.ph - y) * v.s < -far) continue;
    drawMapOverlay({maps: [m], marks: [], x, y, s: v.s, w: v.w, h: v.h, o: {}, used, glow: v.glow}, ctx);
  }
}

/* the trainers, Pokemon, shops, trades, healers, items and (when they are only dots) exits nearest to this point of the overworld, as one hit. Several on one tile share it. */
function thingAt(v, px, py, reach) {
  const wx = v.x + px / v.s, wy = v.y + py / v.s, c = CELL * v.s, half = Math.max(c / 2, 3), slack = (reach + 3) / v.s;
  let d = reach + 1e-6, hit = null;
  for (const m of v.maps) {
    if (wx < m.rx - slack || wy < m.ry - slack || wx > m.rx + m.pw + slack || wy > m.ry + m.ph + slack) continue;
    const at = (x, y, k, label, name) => {                  // name: of an item, for the line that says what it does
      if (hidden(k)) return;
      const dx = Math.abs((m.rx + (x + .5) * CELL - v.x) * v.s - px), dy = Math.abs((m.ry + (y + .5) * CELL - v.y) * v.s - py);
      const q = Math.hypot(Math.max(0, dx - half), Math.max(0, dy - half)) + Math.hypot(dx, dy) * 1e-3;
      if (hit && hit.area === m && hit.x === x && hit.y === y) { hit.label += ', ' + label; hit.key += k; hit.parts.push([label, name]); }
      else if (q < d) { d = q; hit = {key: 'i' + m.id + k, area: m, label, parts: [[label, name]], spot: [(x + .5) * CELL, (y + .5) * CELL], x, y, d}; }
    };
    for (const q of entries(m)) at(q.x, q.y, q.k || q.el, q.label);
    for (const [x, y] of m.hl) at(x, y, 'heal', 'Healer');
    for (const k of m.m) if (k.c.length && !v.near(k)) for (const c of k.c) at(c[0], c[1], 'exit' + m.m.indexOf(k), markLabel(k));
    m.vi.forEach((i, n) => at(i[0], i[1], m.vk[n], itemName(i[2]), itemName(i[2])));
    m.hi.forEach((i, n) => at(i[0], i[1], m.hk[n], itemName(i[2]) + ' (hidden)', itemName(i[2])));
    m.xt.forEach((i, n) => at(i[1], i[2], m.xk[n], itemName(i[3]), itemName(i[3])));
  }
  return hit;
}

/* everything on these tiles of an open map: [label, name of the item] */
function partsAt(m, cells) {
  const on = (x, y) => cells.some(c => c[0] === x && c[1] === y), out = [], add = (x, y, k, label, name) => { if (on(x, y) && !hidden(k)) out.push([label, name]); };
  for (const q of entries(m)) add(q.x, q.y, q.k, q.label);
  for (const [x, y] of m.hl) add(x, y, undefined, 'Healer');
  m.vi.forEach((i, n) => add(i[0], i[1], m.vk[n], itemName(i[2]), itemName(i[2]))); m.hi.forEach((i, n) => add(i[0], i[1], m.hk[n], itemName(i[2]) + ' (hidden)', itemName(i[2])));
  m.xt.forEach((i, n) => add(i[1], i[2], m.xk[n], itemName(i[3]), itemName(i[3])));
  return out;
}
/* the item square of an open map under the mouse */
function itemAt(v, px, py, reach) {
  const m = v.maps[0], c = CELL * v.s; let d = reach + 1e-6, hit = null;
  const at = (x, y, k) => {
    if (hidden(k)) return; const q = Math.max(0, Math.abs((x + .5) * CELL * v.s - v.x * v.s - px) - c / 2) + Math.max(0, Math.abs((y + .5) * CELL * v.s - v.y * v.s - py) - c / 2);
    if (q < d) { d = q; hit = {key: 'i' + k, x, y, d}; }
  };
  m.vi.forEach((i, n) => at(i[0], i[1], m.vk[n])); m.hi.forEach((i, n) => at(i[0], i[1], m.hk[n])); m.xt.forEach((i, n) => at(i[1], i[2], m.xk[n]));
  return hit;
}

function drawMapOverlay(v, ctx) {
  const m = v.maps[0], c = CELL * v.s, X = x => (x * CELL - v.x) * v.s, Y = y => (y * CELL - v.y) * v.s;
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < m.w * 2 && y < m.h * 2;
  const off = (x, y) => X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h, tiny = v.used && c < 7;
  const dotAt = (x, y, col) => dot(ctx, X(x) + c / 2, Y(y) + c / 2, col);
  const tile = (x, y, fill, line, lw) => { if (off(x, y)) return; ctx.fillStyle = fill; ctx.fillRect(X(x), Y(y), c, c); if (tiny) return; ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeRect(X(x) + lw / 2, Y(y) + lw / 2, c - lw, c - lw); };
  const lw = clamp(c / 14, 1, 3);
  const sign = (x, y, k, fill) => {
    if (off(x, y)) return; if (tiny) return dotAt(x, y, fill || SIGN[k][0]);
    tile(x, y, fill || SIGN[k][0], '#1b1026', lw); ctx.save(); ctx.translate(X(x) + c / 2, Y(y) + c / 2); ctx.scale(c / 21, c / 21);
    ctx.lineWidth = k === 'heal' ? 4 : 2.4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = SIGN[k][1]; ctx.stroke(signPath[k]); ctx.restore();
  };
  const faint = k => { ctx.globalAlpha = has(k) && !back2(k) || fateOf(k) ? .3 : 1; };
  const trs = m.tr.filter(t => !hidden(rowKey(t)));
  drawTrees(v, ctx, m, 0, 0);
  for (const t of trs) {
    const z = sightTiles(t); faint(rowKey(t));
    for (const p of z.patrol) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,40,.22)', 'rgba(220,50,0,.6)', lw);
    for (const p of z.beam) if (inside(p)) tile(p[0], p[1], 'rgba(255,100,0,.42)', 'rgba(200,45,0,.95)', lw);
  }
  for (const t of trs) if (t.fl) {                          // Trainer Fly: a sight tile with an arrow, the step that brings you onto it
    const [x, y, way] = t.fl, [dx, dy] = WAY[way], mx = X(x) + c / 2, my = Y(y) + c / 2, q = c * .28; if (tiny || off(x, y)) continue; faint(rowKey(t));
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(mx - dx * q, my - dy * q); ctx.lineTo(mx + dx * q, my + dy * q); ctx.moveTo(mx + dy * q, my + dx * q); ctx.lineTo(mx + dx * q, my + dy * q); ctx.lineTo(mx - dy * q, my - dx * q);
    ctx.lineWidth = Math.max(3.5, c * .28); ctx.strokeStyle = '#1b1026'; ctx.stroke(); ctx.lineWidth = Math.max(1.5, c * .13); ctx.strokeStyle = FLY; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const k of v.marks) drawMarker(v, ctx, k);
  const box = (x, y, col) => { if (off(x, y)) return; if (tiny) return dotAt(x, y, col); ctx.lineWidth = lw + 1; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(X(x), Y(y), c, c); ctx.lineWidth = lw + .5; ctx.strokeStyle = col; ctx.strokeRect(X(x) + lw, Y(y) + lw, c - lw * 2, c - lw * 2); };
  const put1 = (x, y, col, k) => { faint(k); box(x, y, back2(k) ? LIME : col); };
  for (const [x, y] of m.hl) sign(x, y, 'heal');
  const clerks = new Map(m.sh.flatMap(q => [q.at, ...(q.also || [])]).map(a => [a.join(), a])); for (const [x, y] of clerks.values()) sign(x, y, 'shop');
  for (const t of m.td) if (!hidden(t.k)) { faint(t.k); sign(t.x, t.y, 'trade', back2(t.k) && LIME); }
  ctx.globalAlpha = 1;
  const pm = m.pm.filter(p => !hidden(p.k));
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
      if (c < 9) { const w = X(x) + Math.max(c, 6) / 2 + c / 2, q = Y(y) + c / 2 - Math.max(c, 6) / 2; ctx.fillStyle = '#1b1026'; ctx.fillRect(w - 2, q - 2, 4, 4); ctx.fillStyle = MARK[kind]; return ctx.fillRect(w - 1, q - 1, 2, 2); }
      if (kind === 'gone' && ctx.globalAlpha === 1) v.glow.push([X(x) + c - r * .45, Y(y) + r * .45, r]);
      ctx.save(); ctx.translate(X(x) + c - r * .45, Y(y) + r * .45); ctx.scale(r / 10, r / 10); ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = 5; ctx.strokeStyle = '#1b1026'; ctx.stroke(missPath[kind][0]); ctx.fillStyle = MARK[kind]; ctx.fill(missPath[kind][0]); ctx.lineWidth = 2.8; if (kind === 'lost') ctx.strokeStyle = '#fff'; ctx.stroke(missPath[kind][1]); ctx.restore();
    };
    for (const [x, y, k, row = k] of [...vi, ...hi].map(([i, k]) => [i[0], i[1], k]).concat(xt.map(([i, k]) => [i[1], i[2], k]), [...pm, ...trs, ...m.td.filter(t => !hidden(t.k))].map(t => [t.x, t.y, t.k, rowKey(t)]))) { const q = markOf(m, k); if (q) { faint(row); if (q[0] === 'lost') ctx.globalAlpha = 1; put2(x, y, q[0]); } }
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

/* ---------- headbutt trees (gen 2): GetTreeScore in engine/events/treemons.asm ---------- */
const TIERS = [['Rare', '#ffffff', 'star'], ['Good', '#35d6ff', 'ring'], ['Bad', '#ff9a3d', 'cross']];
const SHAPE = {star: 'M0-7L2-2.2 7-2 3 1.2 4.4 6.4 0 3.4-4.4 6.4-3 1.2-7-2-2-2.2Z', ring: 'M5 0A5 5 0 1 1-5 0A5 5 0 1 1 5 0Z', cross: 'M-4.2-4.2L4.2 4.2M4.2-4.2L-4.2 4.2'};
const tierIcon = s => { const t = TIERS.find(t => t[2] === s); return `<svg class="ti" viewBox="-9 -9 18 18" aria-hidden="true"><path d="${SHAPE[s]}" style="stroke:${t[1]};fill:${s === 'star' ? t[1] : 'none'}"/></svg>`; };
const tier = i => opts.hb ? tierIcon(TIERS[i][2]) : '';
const myId = (g = G.game) => { const v = g in opts.id ? opts.id[g] : opts.id[FILE[g]]; return Number.isInteger(v) && v >= 0 && v <= 65535 ? v : null; };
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

function savedSpot() {                                      // [map, x, y] where the tracked save was made
  const s = opts.on && opts.spot && spotOf(G.game), m = s && Array.isArray(s.p) && placeOf(s.p[0]);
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
  if (!roamOn || !opts.on || !opts.spot || !spotOf(G.game)) return;
  const on = new Map(); for (const [n, at] of spotOf(G.game).r) { const q = placeOf(at); if (q && outside(q) && ROAMERS[n]) on.set(q, [...(on.get(q) || []), ROAMERS[n]]); }
  for (const [q, l] of on) { const b = box(q); l.forEach((t, i) => pill(ctx, b[0] + b[2] / 2, b[1] + b[3] / 2 + 20 * (i + 1), t, '#ffd23f')); }
}

function drawRoam(ctx, box) {
  const next = roamAt !== null ? G.roam[roamAt] : [];
  for (const id of Object.keys(G.roam)) {
    const at = +id === roamAt, near = next.includes(+id), b = box(G.maps[id]);
    ctx.fillStyle = at ? 'rgba(255,210,63,.62)' : near ? 'rgba(255,95,162,.62)' : 'rgba(243,234,255,.26)'; ctx.fillRect(...b);
    ctx.lineWidth = at || near ? 6 : 3; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(...b);
    ctx.lineWidth = at || near ? 3 : 1.5; ctx.strokeStyle = at ? '#ffd23f' : near ? '#ff5fa2' : '#f3eaff'; ctx.strokeRect(...b);
  }
}

/* outdoor maps with no walkable edge sit in a free spot beside the place they belong to, tied by a dashed line */
function drawInsets(v, ctx, box) {
  ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#b9a3d6';
  for (const [a, b] of Object.entries(G.inset)) {
    const p = box(G.maps[a]), q = box(G.maps[b]); ctx.beginPath(); ctx.moveTo(p[0] + p[2] / 2, p[1] + p[3] / 2); ctx.lineTo(clamp(p[0] + p[2] / 2, q[0], q[0] + q[2]), clamp(p[1] + p[3] / 2, q[1], q[1] + q[3])); ctx.stroke();
    ctx.strokeRect(p[0] - 3, p[1] - 3, p[2] + 6, p[3] + 6);
  }
  ctx.restore();
}
