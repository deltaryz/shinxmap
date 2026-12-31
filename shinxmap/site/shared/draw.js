/* shinxmap, 5 of 15: everything drawn over the map pixels. Runs in every frame of a gesture, so nothing here may touch the page's layout. */
'use strict';
/* what can be tapped on an open map: the id of its entry below, and where it stands */
const WON = '#c25400';                                      // what a trainer gives for winning, the orange of the numbers in the text
const stands = m => m.tr.flatMap(t => [t, ...(t.also || [])]);      // every tile with a trainer's number
const entries = m => m.spots || (m.spots = [
  ...stands(m).map(t => ({x: t.x, y: t.y, k: rowKey(t), el: 't' + t.id, label: `#${t.id} ${plain(trainerName(t))}`})),
  ...m.td.map((t, i) => ({x: t.x, y: t.y, k: t.k, el: 'd' + i, label: `Trade: gives ${plain(species(t.get))}, wants ${plain(species(t.want))}`})),
  ...m.pm.map((p, i) => ({x: p.x, y: p.y, k: p.k, el: 'p' + i, label: `${plain(species(p.n))} L${p.l}`})),
  ...m.sh.flatMap((q, i) => [q.at, ...(q.also || [])].map(([x, y]) => ({x, y, el: 's' + i, label: q.t}))), ...mechEntries(m)]);

/* ---------- overlays ---------- */
const font = (px, w = 700) => `${w} ${px}px Grotesk, Inter, sans-serif`;

let dotSize = mouse.matches ? 6 : 3; mouse.addEventListener('change', () => { dotSize = mouse.matches ? 6 : 3; for (const v of [region, local]) v.dirty(); });      // CSS pixels in all, with the dark edge: smaller where there is no mouse (delta). What a finger hits is as large as ever
/* without a mouse a dot has 3 only furthest out and grows in line with the scale (delta), up to what stands there from `cell` pixels a tile on: `most`, its outline included */
const TINY = 7, FILLED = 7, FRAMED = 9, EXIT = 11.5;      // things are dots below TINY. How large they are there: a filled tile, an item's frame; and the marker of an exit, at nearAt()
const sizeAt = (v, most, cell = TINY, far = v.far && v.far()) => dotSize !== 3 || far === undefined ? dotSize : far * CELL < cell ? 3 + (most - 3) * clamp((v.s - far) / (cell / CELL - far), 0, 1) : 3;
const dot = (ctx, x, y, col, size = dotSize) => { const r = size / 2, q = r - Math.min(size / 6, 1.5); ctx.fillStyle = '#1b1026'; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.fillStyle = col; ctx.fillRect(x - q, y - q, 2 * q, 2 * q); };   // for anything too small for a frame
function drawMarker(v, ctx, k, far) {
  const m = G.maps[k.from], cell = CELL * v.s, col = v.tint && v.tint.get(k) || KIND[k.k];
  const ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const [x, y] = v.markPos(k);
  if (x < -60 || y < -60 || x > v.w + 60 || y > v.h + 60) return;
  if (!v.near(k)) return dot(ctx, x, y, col, sizeAt(v, EXIT, nearAt(k), far));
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
const focusRing = v => v.pulse && v.pulse.m ? [Math.hypot(v.pulse.m.pw, v.pulse.m.ph) / 2 * v.s, 0] : v.o.region ? [14, 26] : [CELL * v.s * .7, 18];      // its smallest radius, and how far it grows
/* while the ring is at full strength only its surroundings change: [left, top, right, bottom] in canvas pixels, shadow included. Otherwise null */
function focusBox(v, now) {
  const p = v.pulse, t = p ? now - p.t : 0; if (!p || t < 175 || t > 1600) return null;
  const x = (p.x - v.x) * v.s, y = (p.y - v.y) * v.s, r = focusRing(v)[0] + focusRing(v)[1] + 48;
  const b = [Math.floor((x - r) * v.d), Math.floor((y - r) * v.d), Math.ceil((x + r) * v.d), Math.ceil((y + r) * v.d)]; if (!p.m) return b;
  const c = [Math.max(b[0], 0), Math.max(b[1], 0), Math.min(b[2], v.c.width), Math.min(b[3], v.c.height)]; return c[2] > c[0] && c[3] > c[1] ? c : null;      // a map can be larger than the screen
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
  const o = v.pulse.m; if (o) return outline(ctx, [[(o.rx - v.x) * v.s, (o.ry - v.y) * v.s, o.pw * v.s, o.ph * v.s]], '#ffd23f', 3, true);      // a map as a whole: a line around it instead of a ring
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
  const all = new Path2D(), a = ctx.globalAlpha; ctx.save();
  for (const b of boxes) { all.rect(...b); const rest = new Path2D(); rest.rect(-1e5, -1e5, 2e5, 2e5); rest.rect(...b); ctx.clip(rest, 'evenodd'); }
  ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.globalAlpha = .09 * a; if (glow) for (let i = 6; i > 0; i--) { ctx.lineWidth = 2 * (t + i * 1.7); ctx.stroke(all); }
  ctx.globalAlpha = a; ctx.strokeStyle = '#1b1026'; ctx.lineWidth = 2 * t + 2; ctx.stroke(all); ctx.strokeStyle = col; ctx.lineWidth = 2 * t; ctx.stroke(all); ctx.restore();
}
/* what was clicked last on an open map or in its text stays marked: a thick yellow line here, the glow is an element over the map (delta). v.picked: {m, x0, y0, x1, y1} in tiles, the last ones included */
function pickedBox(v) {                                     // x, y, width, height in the window; null when it is gone from this map
  const p = v.picked, m = v.maps[0]; if (!p || p.m !== m) return null;
  const on = [...entries(m), ...m.vi.map((i, n) => ({x: i[0], y: i[1], k: m.vk[n]})), ...m.hi.map((i, n) => ({x: i[0], y: i[1], k: m.hk[n]})), ...m.xt.map((i, n) => ({x: i[1], y: i[2], k: m.xk[n]}))].filter(q => q.x === p.x0 && q.y === p.y0);
  if (on.length && on.every(q => hidden(q.k))) return null;
  const c = CELL * v.s, w = Math.max(8, (p.x1 - p.x0 + 1) * c), h = Math.max(8, (p.y1 - p.y0 + 1) * c); return [((p.x0 + p.x1 + 1) / 2 * CELL - v.x) * v.s - w / 2, ((p.y0 + p.y1 + 1) / 2 * CELL - v.y) * v.s - h / 2, w, h];
}
function drawPicked(v, ctx) {
  const b = pickedBox(v); if (!b) return; ctx.save(); ctx.lineJoin = 'round';
  const side = (a, n, size) => [a > -1 ? Math.max(a - 3, 3) : a - 3, a + n < size + 1 ? Math.min(a + n + 3, size - 3) : a + n + 3], [x0, x1] = side(b[0], b[2], v.w), [y0, y1] = side(b[1], b[3], v.h);      // a tile at the very edge of the window has the line inside it
  for (const [w, col] of [[6, '#1b1026'], [4, '#ffd23f']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); }
  ctx.restore();
}
/* the places of the overworld a click leads to: this one, or where an exit goes if that is on the overworld (delta). With the interiors shown also where an exit goes that is only a dot */
const placesOf = (v, hot) => { const k = hot.mark || opts.inside && hot.exit, l = k && v.o.region ? v.maps.filter(m => k.d.some(d => d[0] === m.id)) : []; return hot.area ? [hot.area, ...l.filter(m => m !== hot.area)] : l; };
function drawHot(v, ctx, hot) {
  const c = CELL * v.s, m = hot.area || (hot.mark ? G.maps[hot.mark.from] : v.maps[0]), ox = v.o.region ? m.rx : 0, oy = v.o.region ? m.ry : 0;
  const at = (x, y) => [(ox + (x + .5) * CELL - v.x) * v.s, (oy + (y + .5) * CELL - v.y) * v.s], box = (x, y, r) => [x - r, y - r, 2 * r, 2 * r], line = hot.tipped ? '#ffd23f' : '#fff';      // tipped: a finger has tapped it once, yellow as in the text
  for (const m of placesOf(v, hot)) outline(ctx, [[(m.rx - v.x) * v.s, (m.ry - v.y) * v.s, m.pw * v.s, m.ph * v.s]], '#ffd23f', 2, true);
  if (hot.mark || hot.exit) drawLit(v, ctx, hot.mark || hot.exit);
  if (hot.mark) { const k = hot.mark; outline(ctx, [box(...v.markPos(k), v.near(k) ? clamp(c * .45, 5, 13) + 1 : sizeAt(v, EXIT, nearAt(k)) / 2), ...(c >= 11 && v.near(k) ? k.c.map(q => box(...at(...q), c / 2 + 1)) : [])], line, 2, v.o.region); }
  else if (hot.b && hot.b[2] * hot.b[3] > 1) outline(ctx, [[(ox + hot.b[0] * CELL - v.x) * v.s, (oy + hot.b[1] * CELL - v.y) * v.s, hot.b[2] * c, hot.b[3] * c]], line, 2, v.o.region);
  else if (hot.x !== undefined) outline(ctx, [box(...at(hot.x, hot.y), Math.max(c / 2, 3, v.o.region && c < TINY ? sizeAt(v, FRAMED) / 2 : 0))], line, 2, v.o.region);
}

/* ---------- the exits of an open map that lead to another place on it, as teleporters do ----------
   Both ends and a line between them have a color of their own (delta), on the page as in the exported image: one code for both. What only leads one way ends in a frame around the tile where one lands, or in an arrow at another exit;
   all that lead to one tile share a color. */
const HUES = ['#ff4d4d', '#3fa9ff', '#9be32f', '#b06bff', '#2fe6d9', '#ff9a1f', '#ffffff', '#ff6be8', '#1fc46b', '#5a6bff', '#c98a4b', '#ffb3a1', '#a8d8ff', '#c6ffb0', '#ffe14d', '#8d93a8'];
const loopsKept = new WeakMap();                            // by the list of exits: a map with two looks has one for each (frlg.js)
function loopsOf(m) {                                       // {loops: [{k, to: mark at the other end or undefined, x, y: where it leads, both, col}], tint: mark -> color}
  let kept = loopsKept.get(m.m); if (kept) return kept;
  const loops = [], seen = new Set(), hue = new Map(), marks = m.m.filter(k => k.c.length);
  for (const k of marks) {
    if (seen.has(k) || k.k === 'edge' || k.d.length !== 1 || k.d[0][0] !== m.id || k.d[0][1] === null || k.d[0][1] === undefined) continue;
    const [, x, y] = k.d[0], to = marks.find(q => q !== k && q.c.some(c => c[0] === x && c[1] === y)), both = !!to && to.d.length === 1 && to.d[0][0] === m.id && k.c.some(c => c[0] === to.d[0][1] && c[1] === to.d[0][2]), at = both ? loops.length + 'b' : `${x},${y}`;
    if (!hue.has(at)) hue.set(at, HUES[hue.size % HUES.length]); seen.add(k); if (both) seen.add(to); loops.push({k, to, x, y, both, col: hue.get(at)});
  }
  kept = {loops, tint: new Map(loops.flatMap(l => l.both ? [[l.k, l.col], [l.to, l.col]] : [[l.k, l.col]]))}; loopsKept.set(m.m, kept); return kept;
}
/* before drawMapOverlay(), which puts everything else over the lines and takes the colors of the exits from v.tint. They grow with the tiles, but below 14 pixels a tile they keep the width they have there, or a phone would show hairs; the image never has less than 16 */
function drawLoops(v, ctx) {
  Object.assign(v, loopsOf(v.maps[0])); if (!v.loops.length) return;
  const c = CELL * v.s, t = Math.max(c, 14), box = Math.max(c, 7), r = t * .3, air = c + t; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  for (const dark of [true, false]) for (const l of v.loops) {
    const [x, y] = v.markPos(l.k), [X, Y] = l.to ? v.markPos(l.to) : [((l.x + .5) * CELL - v.x) * v.s, ((l.y + .5) * CELL - v.y) * v.s]; if (!crosses([x, y, X, Y], -air, -air, v.w + air, v.h + air)) continue;
    const far = Math.hypot(X - x, Y - y), ux = (X - x) / far, uy = (Y - y) / far, stop = l.both ? 0 : l.to ? Math.min(Math.max(c * .75, 9), far) : box * (.5 / Math.max(Math.abs(X - x), Math.abs(Y - y)) * far), ex = X - ux * stop, ey = Y - uy * stop;
    ctx.lineWidth = t * (dark ? .22 : .11); ctx.strokeStyle = dark ? '#1b1026' : l.col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); if (!l.to) ctx.rect(X - box / 2, Y - box / 2, box, box); else if (!l.both) { ctx.moveTo(ex - (ux + uy) * r, ey - (uy - ux) * r); ctx.lineTo(ex, ey); ctx.lineTo(ex - (ux - uy) * r, ey - (uy + ux) * r); } ctx.stroke();
  }
  ctx.restore();
}

/* ---------- the names on a map: of what lies on it, and where its exits go ----------
   The image has both as the open map has them: the same code finds their places. What is shown of a map just now: */
const shownOn = m => ({trs: stands(m).filter(t => !hidden(rowKey(t))), pm: m.pm.filter(p => !hidden(p.k)), vi: m.vi.map((i, n) => [i, m.vk[n]]).filter(q => !hidden(q[1])), hi: m.hi.map((i, n) => [i, m.hk[n]]).filter(q => !hidden(q[1])), xt: m.xt.map((i, n) => [i, m.xk[n]]).filter(q => !hidden(q[1]))});
const clerksOf = m => new Map(m.sh.flatMap(q => [q.at, ...(q.also || [])]).map(a => [a.join(), a]));
/* the names of things: above the tile, or wherever the first free place is. used: [x, y, width, height if it is another than that of a tile or a name] of all that is taken, these too when they have a place. fits: leave out what has none */
/* how large they are written, c pixels a tile: on the overworld 2 pixels smaller than on an open map. An open map below 2/3 of its size (a town or a route that a phone shows whole) has them smaller, in line with the scale: 8.5 pixels at 1/3, never less than 8 (delta). The image is never that small */
const LESS = 2, wordSize = (c, less = 0) => less || c > 10.66 ? clamp(c * .5, 11, 15) - less : Math.max(8, 6 + c * 15 / 32);
/* pixels a tile from which on the overworld has each kind of name: of exits, of the exits at a border, of things; and names of places in full, with their counts, before that short and bare. OPEN: the same for an open map */
const SHOW = {exits: 6, edges: 10, things: 7, full: 5}, OPEN = {exits: 0, edges: 0, things: 12}, showOf = v => v.o.region ? SHOW : OPEN, lessOf = v => v.o.region ? LESS : 0, isEdge = q => q.k.k === 'edge';
function thingNames(v, ctx, m, used, fits = false) {
  const c = CELL * v.s, X = x => (x * CELL - v.x) * v.s, Y = y => (y * CELL - v.y) * v.s, px = wordSize(c, v.less), h = px + 5, {trs, vi, hi, xt, pm} = shownOn(m), out = [];
  used.push(...[...trs, ...m.td, ...mechSigns(m).map(([x, y]) => ({x, y})), ...[...clerksOf(m).values()].map(([x, y]) => ({x, y}))].map(t => [X(t.x) + c / 2, Y(t.y) + c / 2, c]));       // keep trainer numbers and signs readable
  const pmText = p => [[p.x, p.y, plain(species(p.n)), p.h === TRAP], p.k];
  ctx.font = font(px, 600);
  for (const [list, bg] of [[vi, '#143ca0'], [lockLabels(m), '#0a5f5b'], [hi, '#a00a0a'], [xt.filter(q => q[0].by).map(([i, k]) => [[i[1], i[2], i[3]], k]), WON], [pm.filter(p => p.by).map(pmText), WON], [xt.filter(q => !q[0].by).map(([i, k]) => [[i[1], i[2], i[3]], k]), '#1d5a34'], [pm.filter(p => p.t === 'gift' && !p.by).map(pmText), PM.gift[1]], [pm.filter(p => p.t !== 'gift').map(pmText), PM.wild[1]]]) for (const [[x, y, n, spare], k] of list) {
    if (X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h) continue;
    const text = itemName(n), w = ctx.measureText(text).width + 8;
    const rim = v.flush ? 0 : 1, lx = clamp(X(x) + c / 2, w / 2 + rim, v.w - w / 2 - rim);      // in an exported image right against its side (delta)
    const spots = [Y(y) - h / 2 - 2, Y(y) + c + h / 2 + 2, Y(y) - h * 1.5 - 3, Y(y) + c + h * 1.5 + 3];
    const free = spots.find(q => q > h / 2 - 1 && q < v.h - h / 2 + 1 && !used.some(u => Math.abs(u[0] - lx) < (u[2] + w) / 2 && Math.abs(u[1] - q) < (h + (u[3] || (u[2] === c ? c : h))) / 2)); if (free === undefined && (spare || fits) || fits && w > v.w) continue;      // 22 floor traps side by side
    const ly = free === undefined ? spots[0] : free;
    used.push([lx, ly, w]); out.push({x: lx, y: ly, w, h, px, text, k, bg, at: [X(x) + c / 2, Y(y) + c / 2]});
  }
  return out;
}
function drawThingName(ctx, {x, y, w, h, text, k, bg, fade = 1}, faint) { faint(k); if (fade < 1) ctx.globalAlpha *= fade; ctx.fillStyle = back2(k) ? LIME : bg; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = back2(k) ? '#1b1026' : '#fff'; ctx.fillText(text, x, y + .5); ctx.globalAlpha = 1; }
/* where every exit goes: a label that touches its frame, above, below or beside it, and covers no item, trainer, sign, exit or other label; where that is not possible the nearest free place, with a line to the exit. In two lines where one is too wide.
   more: other boxes to keep clear of. spare: leave out what would cover something (the open map; the image has them all); 'some': and look at every ninth place only where there is none at the exit itself (the overworld: all would take three times as long) */
const exitText = k => { const l = [...new Set(names(k))]; if (l.length < 2) return l[0]; const w = l[0].split(' ').slice(0, -1).join(' ') + ' '; return w.length > 1 && l.every(n => n.startsWith(w)) ? w + l.map(n => n.slice(w.length)).join(', ') : l.length > 3 ? markLabel(k) : l.join(', '); };
/* the middle of a name of width w at x, kept on a map of width W. At the side of the map it ends in one line with the frame b of its exit, which is one pixel out there (delta) */
const brimmed = (x, w, W, b) => x < w / 2 + .01 ? w / 2 + Math.min(0, b[0]) : x > W - w / 2 - .01 ? W - w / 2 + Math.max(0, b[2] - W) : x;
function exitPlaces(...a) { const work = exitWork(...a); for (;;) { const q = work.next(); if (q.done) return q.value; } }
function* exitWork(v, ctx, more = [], spare = false) {      // stops after every name, so that a map with many can be spread over some frames
  const m = v.maps[0], c = CELL * v.s, px = wordSize(c, v.less), h = px + 5, out = [], icon = new Map(v.marks.map(k => { const [x, y] = v.markPos(k), l = [0, 1].map(i => k.c.map(q => q[i])), b = [Math.min(...l[0]) * c - 1, Math.min(...l[1]) * c - 1, (Math.max(...l[0]) + 1) * c + 1, (Math.max(...l[1]) + 1) * c + 1]; return [k, k.c.length < 5 ? b : [x - c / 2 - 1, y - c / 2 - 1, x + c / 2 + 1, y + c / 2 + 1]]; }));      // with the frame drawMarker() puts around the tiles
  const at = (x, y) => [x * c, y * c, (x + 1) * c, (y + 1) * c], full = [...v.used.map(([x, y, w, high]) => { const t = (high || (w === c ? c : h)) / 2; return [x - w / 2, y - t, x + w / 2, y + t]; }), ...entries(m).map(q => at(q.x, q.y)), ...[...m.vi, ...m.hi].map(i => at(i[0], i[1])), ...m.xt.map(i => at(i[1], i[2])), ...(m.hl || []).map(q => at(...q)), ...more, ...icon.values()];
  const over = (a, b, air = 1) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + air, h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + air; return w > .01 && h > .01 ? w * h : 0; }, gap = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
  ctx.font = font(px, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const wide = t => ctx.measureText(t).width + 8, exits = new Set(icon.values()); let last;
  /* every place a name could have, the best first: the same in every round, so found once. was: what it hits of all that does not move, added up when first asked for.
     First only those at the exit; the others cost 2c and more (the last argument of put) and are looked at when none of those is both free and cheaper */
  const known = new Map(), fixed = full.length, add = (s, a, l) => { for (const f of l) s += over(a, f, exits.has(f) ? 0 : 1); return s; }, first = (p, q) => p.cost - q.cost || p.nr - q.nr, ways = (k, far) => {
    let kept = known.get(k); if (kept && !far) return kept.near; if (kept) { if (!kept.all) { const rest = []; for (const go of kept.go) go(rest); kept.all = [...kept.near, ...rest].sort(first); } return kept.all; } const near = []; known.set(k, kept = {near, go: []});
    const b = icon.get(k), mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, q = exitText(k).split(' '), part = new Map(), long = (i, j) => { const n = i * 64 + j; let w = part.get(n); if (w === undefined) part.set(n, w = wide(q.slice(i, j).join(' '))); return w; }, forms = [[q.join(' ')]];
    for (let n = 2; n <= Math.min(4, q.length); n++) { let two = null; const cut = (i, l, most) => { if (l.length === n - 1) { const w = Math.max(most, long(i, q.length)); if (!two || w < two[0]) two = [w, [...l, q.slice(i).join(' ')]]; } else for (let j = i + 1; j < q.length; j++) cut(j, [...l, q.slice(i, j).join(' ')], Math.max(most, long(i, j))); }; cut(0, [], 0); forms.push(two[1]); }
    for (const [i, l] of forms.entries()) {
      const w = Math.max(...l.map(wide)), t = (l.length * px + 5 + (l.length - 1) * 2) / 2; if (w > v.w && i < forms.length - 1) continue;
      let nr = 0; const one = {l, t, still: null}, box = [Infinity, Infinity, -Infinity, -Infinity], half = (b[3] - b[1]) / 2, slide = Math.max(0, half - t), by = full.slice(0, fixed), put = (to, one, box, nr, x, y, more) => {
        const X = v.brim ? brimmed(x, w, v.w, b) : clamp(x, w / 2, v.w - w / 2), Y = clamp(y, t, v.h - t), a = [X - w / 2, Y - t, X + w / 2, Y + t]; to.push({one, X, Y, a, nr: i * 1e3 + nr, cost: gap(a, b) + Math.abs(X - mx) * .15 + i * c * .4 + more, was: -1}); for (const n of [0, 1]) { box[n] = Math.min(box[n], a[n]); box[n + 2] = Math.max(box[n + 2], a[n + 2]); }
      };
      for (const y of [b[1] - t, b[3] + t]) if (y >= t && y <= v.h - t) for (let q = -12; q <= 12; q++) put(near, one, box, nr++, mx + q / 12 * (w / 2 + (b[2] - b[0]) / 2 - c / 2), y, 0);
      for (const x of [b[0] - w / 2, b[2] + w / 2]) if (x >= w / 2 && x <= v.w - w / 2) for (const q of [0, -1, 1]) put(near, one, box, nr++, x, my + q * slide, Math.abs(q));
      one.still = by.filter(f => over(box, f));
      kept.go.push(to => { const two = {l, t, still: null}, box = [Infinity, Infinity, -Infinity, -Infinity]; const by2 = spare === 'some' ? 3 : 1; for (let dy = -12; dy <= 12; dy += by2) for (let dx = -12; dx <= 12; dx += by2) put(to, two, box, nr++, mx + dx * c / 2, my + dy * c / 4 + Math.sign(dy) * (half + t + 2 - c / 4), c * 2); two.still = by.filter(f => over(box, f)); });
    }
    return near.sort(first);
  };
  /* one after the other. When one finds no place at its exit it goes first the next time, and the best round counts */
  const round = function* (marks) { let lost = 0; for (const k of marks) {
    yield; ctx.font = font(px, 600); const b = icon.get(k), names = full.slice(fixed); let best = null;
    for (const far of [false, true]) {
      best = null; for (const q of ways(k, far)) {
        if (!far && q.cost >= c * 2) break;
        if (q.was < 0) q.was = add(0, q.a, q.one.still); if (q.was && (spare || best && q.was > best.hit)) continue;
        const hit = add(q.was, q.a, names); if (!best || hit < best.hit) best = {a: q.a, l: q.one.l, hit, cost: q.cost, X: q.X, Y: q.Y, t: q.one.t}; if (!hit) break;
      }
      if (best && !best.hit) break;
    }
    if (spare && (!best || best.hit)) { lost++; continue; } full.push(best.a); out.push({...best, k, px, mx: (b[0] + b[2]) / 2, my: (b[1] + b[3]) / 2, b, off: gap(best.a, b), far: gap(best.a, b) > .01});
  } const l = out.splice(0); full.length = fixed; return [l, l.reduce((s, q) => s + q.hit * 99 + q.off, lost * 1e4)]; };
  const mine = new Set(v.loops.flatMap(l => l.both ? [l.k, l.to] : [l.k])); let order = v.marks.filter(k => !mine.has(k)); if (spare) { const free = q => { if (q.was < 0) q.was = add(0, q.a, q.one.still); return !q.was; }; const l = []; for (const k of order) { yield; ctx.font = font(px, 600); let any = ways(k, false).some(free); if (!any) { yield; ctx.font = font(px, 600); any = ways(k, true).some(free); } if (any) l.push(k); } order = l; } let best1 = yield* round(order); for (let i = 0; i < (spare ? 4 : 12) && best1[1] > .01; i++) { const now = (i ? last : best1)[0], bad = [...(spare ? order.filter(k => !now.some(q => q.k === k)) : []), ...now.filter(q => q.off > .01 || q.hit).map(q => q.k)]; order = [...bad, ...order.filter(k => !bad.includes(k))]; last = yield* round(order); if (last[1] < best1[1]) best1 = last; }
  return best1[0].sort((a, b) => v.marks.indexOf(a.k) - v.marks.indexOf(b.k));
}
function drawExitNames(ctx, list) {
  if (!list.length) return; const {px} = list[0]; ctx.font = font(px, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [lw, dark] of [[4, true], [1.5, false]]) for (const q of list) if (q.far) { ctx.globalAlpha = q.fade ?? 1; ctx.lineWidth = lw; ctx.strokeStyle = dark ? '#1b1026' : KIND[q.k.k]; ctx.beginPath(); ctx.moveTo(clamp(q.X, q.b[0], q.b[2]), clamp(q.Y, q.b[1], q.b[3])); ctx.lineTo(clamp(q.mx, q.a[0], q.a[2]), clamp(q.my, q.a[1], q.a[3])); ctx.stroke(); }
  for (const {a, l, X, k, fade = 1} of list) { ctx.globalAlpha = fade; ctx.fillStyle = '#1b1026'; ctx.fillRect(a[0], a[1], a[2] - a[0], a[3] - a[1]); ctx.fillStyle = KIND[k.k]; l.forEach((t, i) => ctx.fillText(t, X, a[1] + 3 + px / 2 + i * (px + 2))); }
  ctx.globalAlpha = 1;
}
/* All names of the open map (delta: one button for them all). Their places are found once per zoom step, for the whole map and not for the window, and kept: while a finger moves they only move along.
   {m: the list of exits they are of, s: the scale, things, exits}, places counted from the corner of the map. turn: changes when anything on the map may have changed; as long as nothing else is taken the exits' names stay where they are.
   The overworld has them too, each inside its own map, so that no two maps can get in each other's way and each is worked out by itself. place: what the names of the places take of this map, [x, y, width, height] each: they go first. until: when to stop; then what there was before comes back, or nothing, and the next call goes on */
/* the exits' names of a map that names of places lie on, the first n of v.used: one that finds no room because of those gets the place it would have without them, and slideNames() moves it out of their way */
function* roomyWork(v, ctx, more, n) {
  const l = yield* exitWork(v, ctx, more, 'some'), has = new Set(l.map(q => q.k)), mine = new Set(v.loops.flatMap(q => q.both ? [q.k, q.to] : [q.k])), left = v.marks.filter(k => !has.has(k) && !mine.has(k)); if (!left.length) return l;
  const b = v.marks.filter(k => has.has(k)).map(k => markBox(k, 0, 0, v.s)), w = Object.assign(Object.create(v), {marks: left, used: v.used.slice(n)});
  return [...l, ...yield* exitWork(w, ctx, [...more, ...b, ...l.map(q => q.a)], 'some')];
}
/* Arranged beforehand (names_build.js; delta: what can be baked should be, the page only moves what does not fit): what roomyWork() finds for the overworld with nothing ticked, for every map at the zoom steps of common screens. It does not depend on the window. Kept are choices only, which exit, where its lines break, the number of its place around the exit; the positions come from the letters as this browser measures them.
   G.arranged (askArranged()): c: pixels a tile, of: map -> its row in `runs`: for each of c the number of a column in `text`, 0: none, -1 - n and a number: n times. A column: the maps whose names of places lie on this one ('' its own, '-' none), '|', three characters an exit. null: not there. For another scale the nearest one */
const spotNr = q => { const n = q.charCodeAt(0); return n > 160 ? n - 70 : n > 92 ? n - 36 : n - 35; };
function columnOf(m, c) {
  const A = G.arranged; if (!A || m.look || A.of[m.id] === undefined) return null; let i = A.at.get(c); if (i === undefined) { i = 0; for (let j = 1; j < A.c.length; j++) if (Math.abs(Math.log(A.c[j] / c)) < Math.abs(Math.log(A.c[i] / c))) i = j; A.at.set(c, i); }      // look: the other state of a map of FireRed has other exits
  let l = A.rows[m.id]; if (!l) { l = A.rows[m.id] = []; for (let r = A.runs[A.of[m.id]], j = 0; j < r.length; j++) if (r[j] < 0) { for (let n = -1 - r[j]; n; n--) l.push(r[j + 1]); j++; } else l.push(r[j]); }
  if (!l[i]) return null; const [who, codes] = A.text[l[i] - 1].split('|'); return {who, codes, same: Math.abs(Math.log(A.c[i] / c)) < .002};
}
/* has a tick taken away a sign for what can be missed? */
const unsigned = m => [...m.vk, ...m.hk, ...m.xk, ...[...m.pm, ...stands(m), ...m.td, ...markedEvents(m)].map(q => q.k)].some(k => m.mi[k] && (hidden(k) || !markOf(m, k)));
const insideMap = (v, {a}) => a[0] > -1.1 && a[1] > -.1 && a[2] < v.w + 1.1 && a[3] < v.h + .1;
/* place number nr around the box b of an exit, for a name of width w and half height t, as `ways` in exitWork() counts them: 25 above, 25 below, 3 on the left, 3 on the right, then 9 rows of 9 further away */
function spotAt(nr, b, w, t, c, W, H) {
  const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, half = (b[3] - b[1]) / 2, side = [0, -1, 1][(nr - 50) % 3], dy = -12 + 3 * ((nr - 56) / 9 | 0), dx = -12 + 3 * ((nr - 56) % 9);
  const [x, y] = nr < 50 ? [mx + (nr % 25 - 12) / 12 * (w / 2 + (b[2] - b[0]) / 2 - c / 2), nr < 25 ? b[1] - t : b[3] + t] : nr < 56 ? [nr < 53 ? b[0] - w / 2 : b[2] + w / 2, my + side * Math.max(0, half - t)] : [mx + dx * c / 2, my + dy * c / 4 + Math.sign(dy) * (half + t + 2 - c / 4)];
  return [brimmed(x, w, W, b), clamp(y, t, H - t)];
}
/* The names of a map from there. Those that would cover something now (another scale, other letters, a thing that is shown elsewhere, the mark of a save) are arranged anew between the others, and so are those left out for want of room when there may be more of it: something is hidden or not there with the tracker on (setMode()), a sign or a name of a place is gone (with its count it can be too wide for its map), or the scale is another. If one still has no place, the page arranges the whole map by itself, and that counts if it has more names: none is missing that it would have found (delta). Names of places are no obstacle here, slideNames() moves what they come over. n: how many of v.used those are */
function* nudgeWork(v, ctx, more, n, {who, codes, same}) {
  const m = v.maps[0], c = CELL * v.s, px = wordSize(c, v.less), h = px + 5, box = k => markBox(k, 0, 0, v.s), at = (x, y) => [x * c, y * c, (x + 1) * c, (y + 1) * c], out = [], known = new Map(), left = [], pressed = [], marks = new Set(v.marks), mine = new Set(v.loops.flatMap(q => q.both ? [q.k, q.to] : [q.k])), used = v.used.slice(n);
  const boxOf = ([x, y, w, high]) => { const t = (high || (w === c ? c : h)) / 2; return [x - w / 2, y - t, x + w / 2, y + t]; }, places = opts.on ? v.used.slice(0, n).map(boxOf) : [], full = [...used.map(boxOf), ...entries(m).map(q => at(q.x, q.y)), ...[...m.vi, ...m.hi].map(i => at(i[0], i[1])), ...m.xt.map(i => at(i[1], i[2])), ...(m.hl || []).map(q => at(...q)), ...more], icons = v.marks.map(box);
  for (let i = 0; i < codes.length; i += 3) {
    const k = m.m[spotNr(codes[i])], breaks = spotNr(codes[i + 1]), l = []; if (!marks.has(k)) continue; known.set(k, 1); exitText(k).split(' ').forEach((t, n) => { if (!n || breaks >> n - 1 & 1) l.push(t); else l[l.length - 1] += ' ' + t; });
    const b = box(k), w = Math.max(...l.map(t => wordWide(ctx, t, px) + 8)), t = (l.length * px + 5 + (l.length - 1) * 2) / 2, [X, Y] = spotAt(spotNr(codes[i + 2]), b, w, t, c, v.w, v.h), a = [X - w / 2, Y - t, X + w / 2, Y + t];
    if (!insideMap(v, {a}) || full.some(u => hits(a, u, 1)) || icons.some(u => hits(a, u, 0)) || out.some(q => hits(a, q.a, 1))) { left.push(k); continue; }
    const q = {a, l, X, Y, t, k, px, mx: (b[0] + b[2]) / 2, my: (b[1] + b[3]) / 2, b, off: apart(a, b), far: apart(a, b) > .01}; (places.some(u => hits(a, u, 1)) ? pressed : out).push(q);
  }
  /* with counts behind them the names of places are wider: what they come over looks for room beside them first, and stays where it was only if there is none */
  if (pressed.length) { const anew = new Set(pressed.map(q => q.k)), l = yield* exitWork(Object.assign(Object.create(v), {marks: [...anew]}), ctx, [...more, ...v.marks.filter(k => !anew.has(k)).map(box), ...out.map(q => q.a)], 'some'); for (const q of l) anew.delete(q.k); out.push(...l); for (const q of pressed) if (anew.has(q.k)) out.some(u => hits(q.a, u.a, 1)) ? left.push(q.k) : out.push(q); }
  const now = shownOn(m), roomy = !same || n < (who === '-' ? 0 : who.split(',').length) || opts.on && (m.every && ['tr', 'pm', 'xt'].some(q => m[q].length < m.every[q].length) || lockLabels(m).length < m.lk.filter(l => !l.sw).length || unsigned(m)) || now.trs.length < stands(m).length || ['pm', 'vi', 'hi', 'xt'].some(q => now[q].length < m[q].length); if (roomy) left.push(...v.marks.filter(k => !known.has(k) && !mine.has(k))); if (!left.length) return out;
  const w = Object.assign(Object.create(v), {marks: left, used}), kept = new Set(left), l = [...out, ...yield* exitWork(w, ctx, [...more, ...v.marks.filter(k => !kept.has(k)).map(box), ...out.map(q => q.a)], 'some')]; const there = l => l.filter(q => insideMap(v, q)).length; if (there(l) === out.length + left.length) return l;
  const own = yield* n ? roomyWork(v, ctx, more, n) : exitWork(v, ctx, more, 'some'); return there(own) > there(l) ? own : l;
}
const tagStore = new WeakMap(), tagStore2 = new WeakMap(), begun = new WeakMap(), begun2 = new WeakMap(); let tagInk = null;
function tagsOf(m, s, turn, place = null, until = Infinity) {
  const store = place ? tagStore2 : tagStore; let by = store.get(m.m); if (!by || by.size > 24) store.set(m.m, by = new Map()); const was = by.get(s); if (was && was.turn === turn || until < Infinity && performance.now() >= until) return was;
  const ctx = tagInk || (tagInk = document.createElement('canvas').getContext('2d')), c = CELL * s, v = Object.assign(Object.create(View.prototype), {maps: [m], marks: m.m.filter(k => k.c.length && (!place || c >= SHOW[k.k === 'edge' ? 'edges' : 'exits'])), loops: loopsOf(m).loops, x: 0, y: 0, s, w: m.pw * s, h: m.ph * s, o: {}, less: place ? LESS : 0, used: place ? place.slice() : [], flush: true, brim: true});      // brim: the name of an exit at the side of the map goes as far out as the frame of its tile, one pixel, so that both end in one line (delta)
  if (place) for (const [x, y] of signedAt(m)) { const r = clamp(c * .3, 5, 10); v.used.push([x * c + c - r * .45, y * c + r * .45, r * 2.4, r * 2.4]); }      // the names lie over the signs there
  const things = c >= (place ? SHOW : OPEN).things ? thingNames(v, ctx, m, v.used, !!place) : [], me = place ? savedAt() : savedSpot(), more = me && me[0] === m ? [[(me[1] + .5) * c - 42, (me[2] + .5) * c - 30, (me[1] + .5) * c + 42, (me[2] + .5) * c + 9]] : []; if (opts.hb && m.hb && myId() !== null) for (const [x, y] of m.hb) more.push([x * c, y * c, (x + 1) * c, (y + 1) * c]);
  ctx.font = font(15, 600); const sign = JSON.stringify([v.used, more, ctx.measureText('Route 10').width]), q = {m: m.m, s, turn, less: v.less, things, sign, exits: was && was.sign === sign ? was.exits : null};
  if (!q.exits) {
    const jobs = place ? begun2 : begun; let col, l = jobs.get(m.m); if (!l) jobs.set(m.m, l = new Map()); let job = l.get(s); if (!job || job.sign !== sign) l.set(s, job = {sign, work: place && (col = columnOf(m, c)) ? nudgeWork(v, ctx, more, place.length, col) : place && place.length ? roomyWork(v, ctx, more, place.length) : exitWork(v, ctx, more, place ? 'some' : true)});
    for (;;) { const r = job.work.next(); if (r.done) { q.exits = r.value; l.delete(s); break; } if (performance.now() >= until) return was; }
  }
  if (place && q.exits !== (was && was.exits)) q.exits = q.exits.filter(q => insideMap(v, q)); by.set(s, q); return q;
}
const wordy = m => !!(m.vi.length || m.hi.length || m.xt.length || m.pm.length || m.lk.some(l => !l.sw) || m.m.some(k => k.c.length && !loopsOf(m).tint.has(k)));      // is there any name on this map?
/* where they are in the window. At the scale they were made for all move by the same whole number of canvas pixels, as the picture does; on the way to another one each keeps its distance from the edge of its tile, but for a name with a line to its exit: that line grows and shrinks with the map, or the name would slide over it (B35). They are written as large as at a zoom step (delta), v.letters or that of their own, around the same middle */
const beside = (d, h, H, n, N, f, far) => far && Math.abs(d) > h + n ? Math.sign(d) * (H + N + (Math.abs(d) - h - n) * f) : Math.abs(d) > h ? d + Math.sign(d) * (H - h + (Math.abs(d) > h + n - 1 ? N - n : 0)) : d * H / h;
function tagsHere(v) {
  const {tags} = v, f = v.s / tags.s, ox = -v.x * v.s, oy = -v.y * v.s, dx = Math.round(ox * v.d) / v.d, dy = Math.round(oy * v.d) / v.d, seen = ([x0, y0, x1, y1]) => x1 > 0 && y1 > 0 && x0 < v.w && y0 < v.h, things = [], exits = [];
  const old = wordSize(CELL * tags.s, tags.less), px = v.letters || old, as = px === old, size = (w, h, n) => [8 + (w - 8) * px / old, h + n * (px - old)];      // width and height, n lines
  /* middle of the name, middle of its tiles, half their size, how much of that is a frame that does not grow, and half the name -> [by how much the name moves, then its tiles as they are now] */
  const put = (X, Y, mx, my, hx, hy, rim, w, h, far) => {
    if (f === 1) return [dx, dy, mx + dx, my + dy, hx, hy]; const HX = (hx - rim) * f + rim, HY = (hy - rim) * f + rim, x = mx * f + ox, y = my * f + oy; return [x + beside(X - mx, hx, HX, w, w, f, far) - X, y + beside(Y - my, hy, HY, h, h, f, far) - Y, x, y, HX, HY];
  };
  for (const q of tags.things) { const c = CELL * tags.s / 2, [w, h] = as ? [q.w, q.h] : size(q.w, q.h, 1), [a, b, mx, my] = put(q.x, q.y, ...q.at, c, c, 0, q.w / 2, q.h / 2), x = q.x + a, y = q.y + b; if (seen([x - w / 2, y - h / 2, x + w / 2, y + h / 2])) things.push({...q, x, y, w, h, px, at: [mx, my], of: q}); }
  for (const q of tags.exits) { const w = q.a[2] - q.a[0], h = q.a[3] - q.a[1], [W, H] = as ? [w, h] : size(w, h, q.l.length), [x, y, mx, my, hx, hy] = put(q.X, q.Y, q.mx, q.my, (q.b[2] - q.b[0]) / 2, (q.b[3] - q.b[1]) / 2, 1, w / 2, h / 2, q.far), a = f === 1 && as ? [q.a[0] + x, q.a[1] + y, q.a[2] + x, q.a[3] + y] : [q.X + x - W / 2, q.Y + y - H / 2, q.X + x + W / 2, q.Y + y + H / 2], b = [mx - hx, my - hy, mx + hx, my + hy]; if (seen(q.far ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : a)) exits.push({...q, X: q.X + x, Y: q.Y + y, a, b, mx, my, px, of: q}); }
  return {things, exits};
}
/* the names of all maps of v.tags but those of places, where they are now and with their keys. During a zoom each kind from where ongoing() has it. free: is it to be shown? */
function wordsHere(v, free = () => true) {
  const {tags} = v, things = [], exits = [], held = !!tags && tags.held;
  if (tags) for (const [m, l0] of held ? tags.from : tags.by) for (const [q, kinds] of held ? sources(tags.on, l0) : [[l0, null]]) if (q.things.length || q.exits.length) {
    const [rx, ry] = cornerOf(v, m), l = tagsHere({tags: q, letters: held ? tags.px : 0, x: v.x - rx, y: v.y - ry, s: v.s, d: v.d, w: v.w, h: v.h});
    for (const e of l.exits) if ((!kinds || kinds.has(isEdge(e) ? 'edges' : 'exits')) && free(e.a)) exits.push(Object.assign(e, {key: e.k}));
    if (!kinds || kinds.has('things')) for (const t of l.things) if (free(nameBox(t))) things.push(Object.assign(t, {key: thingKey(m, t, q.s)}));
  }
  return {things, exits};
}
/* the names of the open map, those on their way in and out too: v.clock is the time of this frame while draw() paints it. None are there with the names switched off or the bare map shown, then the last ones fade */
const thingKey = (m, t, s) => t.of.key || (t.of.key = [m.id, t.k, t.text, ...t.of.at.map(n => Math.floor(n / s / CELL))].join('|')), faintOn = ctx => k => { ctx.globalAlpha = has(k) && !back2(k) || fateOf(k) ? .3 : 1; };
function drawTags(v, ctx, faint = faintOn(ctx)) {
  const l = v.tags && v.dressed() ? dodge(v, wordsHere(v), v.clock !== undefined) : {things: [], exits: []};
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const gone = fadeNames(v, ctx, v.clock, l, 0); if (v.wash && v.clock !== undefined) washed(v, l); drawWords(ctx, l, gone, faint);
}
/* the names of a map that has just opened (show() in nav.js) come one after the other, from the place one came to outwards, RIPPLE ms from the first to the last (delta). Only their opacity: all of them have their places from the start. v.wash: {x, y, t: since when they are arranged}, null when it is over */
const RIPPLE = 160;
function washed(v, l) {
  const w = v.wash, all = [...l.things, ...l.exits]; if (v.tags && v.tags.late) { for (const q of all) q.fade = 0; return; }
  if (!w.t) w.t = v.clock - 16; const x = (w.x - v.x) * v.s, y = (w.y - v.y) * v.s, away = all.map(q => { const [a, b] = anchorOf(q); return Math.hypot(a - x, b - y); }), most = Math.max(1, ...away), t = v.clock - w.t; if (t >= RIPPLE + 100 || !all.length || v.pts.size > 1) { v.wash = null; return; }
  all.forEach((q, i) => { q.fade *= clamp((t - away[i] / most * RIPPLE) / 100, 0, 1); });
}
/* the tiles with a sign for what can be missed: the same as in drawMapOverlay() */
const signedAt = m => { const {trs, vi, hi, xt, pm} = shownOn(m); return [...[...vi, ...hi].map(([i, k]) => [i[0], i[1], k]), ...xt.map(([i, k]) => [i[1], i[2], k]), ...[...pm, ...trs, ...m.td.filter(t => !hidden(t.k))].map(t => [t.x, t.y, t.k]), ...markedEvents(m).filter(e => !hidden(e.k)).map(e => [...e.at, e.k])].filter(q => markOf(m, q[2])).concat(m.sh.filter(q => q.mi).map(q => q.at)); };
/* those of the overworld, or of the open map, {by: map -> its names, late: are some still missing?}. Between two steps those of the smaller one. most: the milliseconds to spend on new ones in this frame.
   In the last frame of a zoom the scale can be a millionth off its step: the names are kept by the step itself, or none would be found (B34) */
const stepAt = (s, d) => (whole(s * d) ? nearest(s * d) : floorStep(s * d)) / d;
const cornerOf = (v, m) => !v.o || v.o.region ? [m.rx, m.ry] : [0, 0];      // v: a view, or v.tags of the overworld
const inWindow = (v, m) => { const [rx, ry] = cornerOf(v, m), x = (rx - v.x) * v.s, y = (ry - v.y) * v.s; return x <= v.w && y <= v.h && x + m.pw * v.s >= 0 && y + m.ph * v.s >= 0; };
const restOf = (v, s) => v.o.region ? placesTaken(v, s) : () => null;      // what the names of places take, for tagsOf()
function regionTags(v, most = Infinity) {
  const s = stepAt(v.s, v.d), by = new Map(), t0 = performance.now(); let late = false; if (v.o.region && (!opts.names || !layered()) || CELL * s < showOf(v).exits) return {by, late};
  const rest = restOf(v, s), until = t0 + most; for (const m of v.maps) {
    if (!inWindow(v, m)) continue;
    const q = tagsOf(m, s, v.turnOf, rest(m), until); if (q) by.set(m, q); if (!q || q.turn !== v.turnOf) late = true;
  }
  return {by, late};
}
/* While the scale changes, on the overworld and on an open map. What is shown follows the scale of every frame (delta): each kind of name comes and goes where SHOW or OPEN says, a name of a place with the room its map has. Where the names are is what was arranged for a level, a zoom step: when the zoom comes to another one they take the places, lines and size of that level right then (delta), map by map as soon as they are worked out, and stay at their tiles in between. Those that come between two levels take a place worked out before (someplace()), one over another if need be. So at the end of a zoom there is nothing left to change.
   v.tags is what regionTags() gives, with s, x, y, w, h: the view it was made for; m: the open map, by its list of exits; places: what drawNames() showed then. From the first frame of a zoom on, held: that is over; level: the step whose size and places the names have; on: which kinds are shown; from: map -> kind -> the names it is taken from; fit: map -> the names it was given last as a whole; full, names, out, outAt: the same for the places */
const DEBOUNCE = 1.05;
const heading = v => v.easing ? v.easing.s : v.anim && v.anim.s || (v.pts.size > 1 ? null : v.s);      // the scale a zoom ends at; null: fingers hold it
/* is something shown whose rule says from which scales on? Fingers tremble: under them it has to be 5% past the border before it comes or goes. A zoom that knows its end runs past the border once, so there it turns right on it, and never away from what it will be */
function shownNow(v, on, rule) {
  const to = heading(v); if (to === null) { const l = [v.s / DEBOUNCE, v.s, v.s * DEBOUNCE]; return on ? l.some(rule) : l.every(rule); }
  const end = rule(to); return on !== end && rule(v.s) === end ? end : on;
}
/* the level a zoom has come to, from the one before: the names have its size and its places. Under fingers 5% past the border, as in shownNow() */
function levelNow(v, level) { const to = heading(v), l = (to === null ? [v.s / DEBOUNCE, v.s * DEBOUNCE] : [v.s, to]).map(s => stepAt(s, v.d)); return clamp(level, Math.min(...l), Math.max(...l)); }
/* the levels to prepare in what is left of a frame: where it is heading, or both next to this one while fingers hold it */
const stepsBy = k => { const a = floorStep(k); return a < 1 ? [a * 2, Math.max(1 / 16, a / 2)] : [a + 1, a === 1 ? .5 : a - 1]; };
function nextLevels(v, level) { const to = heading(v), k = level * v.d; return to !== null ? [to] : stepsBy(k).map(n => n / v.d).filter(s => s <= v.limits()[1] + 1e-9); }
function heldTags(v, moving) {
  const t0 = performance.now(), was = v.tags, m = !v.o.region && v.maps[0].m, layers = !!m || opts.names && layered(), zooms = moving && (v.pts.size > 1 || v.anim || v.easing), held = was && was.places && (was.s !== v.s || was.held && zooms) && was.G === G && was.m === m && was.layers === layers && (m || opts.names) && was.d === v.d;
  if (held && zooms) { ongoing(v, was, false, 3); if (!was.late) for (const s of nextLevels(v, was.level)) if (s !== v.s && performance.now() - t0 < 2) regionTags(v.at(s), 3); return was; }
  const now = regionTags(v, m && !held ? v.wash ? 6 : Infinity : moving ? 3 : 12); if (held && now.late && v.maps.some(m => (was.from || was.by).has(m) && !now.by.has(m) && inWindow(v, m))) return ongoing(v, was, true, 0);
  return Object.assign(now, {s: v.s, x: v.x, y: v.y, w: v.w, h: v.h, d: v.d, G, layers, m}, m && {places: []});      // an open map is worked out at once when it opens, or while its pictures come (washed())
}
/* most: the milliseconds to spend on names that are not arranged for this level yet */
function ongoing(v, was, late, most) {
  const kinds = ['exits', 'edges', 'things'], rule = kind => s => CELL * s >= showOf(v)[kind]; was.late = late;
  if (!was.held) { const s = was.level = stepAt(was.s, was.d); was.held = true; was.on = {}; for (const k of kinds) was.on[k] = was.layers && rule(k)(s); was.fit = new Map(was.by); was.from = new Map([...was.by].map(([m, q]) => [m, Object.fromEntries(kinds.filter(k => was.on[k]).map(k => [k, q]))])); }
  const s = was.level = levelNow(v, was.level), to = heading(v); was.px = wordSize(CELL * s, lessOf(v)); if (!was.layers) return was; for (const k of kinds) was.on[k] = shownNow(v, was.on[k], rule(k));
  const on = kinds.filter(k => was.on[k]), t = performance.now(), here = v.maps.filter(m => inWindow(v, m)), has = kinds.filter(k => rule(k)(s)), old = has.length ? here.filter(m => { const q = was.fit.get(m); return !q || q.s !== s || q.turn !== v.turnOf; }) : [];
  if (old.length) {
    const rest = restOf(v, s), pass = to !== null && Math.abs(to - s) > 1e-9;      // pass: a level it runs through on its way takes only what is there
    for (const m of old) { const q = tagsOf(m, s, v.turnOf, rest(m), pass ? t : t + most); if (!q || q.turn !== v.turnOf) { if (!pass) was.late = true; continue; } was.fit.set(m, q); let l = was.from.get(m); if (!l) was.from.set(m, l = {}); for (const k of has) l[k] = q; }      // a kind this level has not, but is still shown, stays where it is
  }
  for (const m of here) {
    let l = was.from.get(m); if (!l && on.length) was.from.set(m, l = {}); for (const k of on) if (!l[k]) { if (performance.now() - t > 4 + most) was.late = true; else l[k] = someplace(v, m, k); }      // nearly always at once: they are prepared (View.nextNames()). Else the rest comes in the next frames
    if (!on.length && performance.now() - t < 2) plainTags(m, v.turnOf, lessOf(v));      // before they are asked for, some in every frame
  }
  return was;
}
/* places for names that come during a zoom: those already arranged for the step it ends at, or for one near the scale, or the plain ones */
function someplace(v, m, kind) {
  const to = heading(v), from = showOf(v)[kind], s = to && CELL * to >= from ? to : v.s; let best = null, least = Math.log(2.1);
  for (const q of ((v.o.region ? tagStore2 : tagStore).get(m.m) || new Map()).values()) { const far = Math.abs(Math.log(q.s / s)); if (q.turn === v.turnOf && CELL * q.s >= from && far < least) { best = q; least = far; } }
  return best || plainTags(m, v.turnOf, lessOf(v));
}
/* every name right at what it is of, at 1:1: above it, or on another side that is free. A map takes a fraction of a millisecond, where arranging them (exitWork()) takes many. One for all scales, tagsHere() does the rest */
const plainStore = new WeakMap(), plainStore2 = new WeakMap();
function plainTags(m, turn, less) {
  const store = less ? plainStore2 : plainStore, had = store.get(m.m); if (had && had.turn === turn) return had;
  const ctx = tagInk || (tagInk = document.createElement('canvas').getContext('2d')), px = wordSize(CELL, less), h = px + 5, W = m.pw, H = m.ph, {tint} = loopsOf(m), v = Object.assign(Object.create(View.prototype), {maps: [m], x: 0, y: 0, s: 1, w: W, h: H, o: {}, less, used: [], flush: true});
  const things = thingNames(v, ctx, m, v.used, true), exits = [], full = v.used.map(([x, y, w, high]) => { const t = (high || (w === CELL ? CELL : h)) / 2; return [x - w / 2, y - t, x + w / 2, y + t]; });
  for (const k of m.m) if (k.c.length && !tint.has(k)) {
    const l = [0, 1].map(i => k.c.map(q => q[i] * CELL)), mx = (Math.min(...l[0]) + Math.max(...l[0]) + CELL) / 2, my = (Math.min(...l[1]) + Math.max(...l[1]) + CELL) / 2, few = k.c.length < 5, b = few ? [Math.min(...l[0]) - 1, Math.min(...l[1]) - 1, Math.max(...l[0]) + CELL + 1, Math.max(...l[1]) + CELL + 1] : [mx - 9, my - 9, mx + 9, my + 9];
    const text = exitText(k), w = wordWide(ctx, text, px) + 8; if (w > W || h > H) continue; const X = clamp(mx, w / 2 + Math.min(0, b[0]), W - w / 2 + Math.max(0, b[2] - W)), Y = clamp(my, h / 2, H - h / 2);
    const spots = [[X, b[1] - h / 2], [X, b[3] + h / 2], [b[2] + w / 2, Y], [b[0] - w / 2, Y]].map(([x, y]) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2]).filter(a => a[0] > -1.1 && a[1] > -.1 && a[2] < W + 1.1 && a[3] < H + .1), a = spots.find(a => !full.some(f => a[0] < f[2] && f[0] < a[2] && a[1] < f[3] && f[1] < a[3])) || spots[0]; if (!a) continue;
    full.push(a); exits.push({a, l: [text], k, px, X: (a[0] + a[2]) / 2, Y: (a[1] + a[3]) / 2, mx, my, b, far: false});
  }
  const q = {m: m.m, s: 1, turn, less, things, exits}; store.set(m.m, q); return q;
}
/* where the names of the places are while their whole map is in the window: gives for a map what of them lies on it. In a window that shows a part of a map its name moves along the edge, over the others */
let takenKept = [];
function placesTaken(v, s) {
  const key = [G.game, v.turnOf, s, v.inside].join(), had = takenKept.find(q => q.key === key && q.G === G); if (had) return had.on;
  const ctx = tagInk || (tagInk = document.createElement('canvas').getContext('2d')), had2 = new Map(), whole = {maps: v.maps, x: 0, y: 0, s, d: v.d, w: Infinity, h: Infinity}; let all = null;      // whose names those are is in G.arranged for the scales it has, or else all names of the region are looked at
  const over = m => { const col = columnOf(m, s * CELL); if (!col || !col.same) return all ||= placeNames(whole, ctx, -Infinity, -Infinity); const {who} = col; return (who === '-' ? [] : who ? who.split(',').map(id => G.maps[id]) : [m]).filter(m => v.inside || m.out).map(m => placeName(whole, ctx, m, -Infinity, -Infinity)).filter(Boolean); };
  const on = m => { let q = had2.get(m); if (!q) { const x = m.rx * s, y = m.ry * s, w = m.pw * s, h = m.ph * s; had2.set(m, q = over(m).filter(q => q.cx + q.w / 2 > x && q.cx - q.w / 2 < x + w && q.cy + q.h / 2 > y && q.cy - q.h / 2 < y + h).map(q => [q.cx - x, q.cy - y, q.w, q.h])); } return q; };
  takenKept = [{key, G, on}, ...takenKept.slice(0, 15)]; return on;
}
/* which name is here? A name smaller than 11 pixels is as easy to hit as an exit: the nearest within the same reach. moved: only those the buttons have pushed away */
const wordAt = (v, x, y, reach = 0, moved = false) => {
  if (!v.tags || v.tags.m !== v.maps[0].m || !v.tags.by || !v.dressed()) return null; let best = null, least = Infinity; const {things, exits} = dodge(v, wordsHere(v), false);
  for (const l of [exits, things]) for (const q of l) { if (moved && !q.dodged) continue; const a = nameBox(q); if (x >= a[0] && y >= a[1] && x < a[2] && y < a[3]) return q; const d = q.px < 10.99 ? Math.hypot(Math.max(a[0] - x, 0, x - a[2]), Math.max(a[1] - y, 0, y - a[3])) : Infinity; if (d <= reach && d < least) { best = q; least = d; } }
  return best;
}, tagAt = (...a) => { const q = wordAt(...a); return q && q.a ? q.k : null; };
/* what a tap on a name means: the same as one on its exit, item, Pokemon or barrier */
function wordHit(v, w) {
  if (w.a) return {key: 'm' + w.k.from + ':' + G.maps[w.k.from].m.indexOf(w.k), mark: w.k, label: markLabel(w.k)};
  const m = v.maps[0], X = Math.round((w.at[0] / v.s + v.x) / CELL - .5), Y = Math.round((w.at[1] / v.s + v.y) / CELL - .5), far = q => Math.abs(q.x - X) + Math.abs(q.y - Y), item = itemAt(v, ...w.at, 0), q = !(item && item.key === 'i' + w.k) && entries(m).filter(q => q.k === w.k).sort((a, b) => far(a) - far(b))[0];      // a key and the door it opens can share one
  return q ? {key: q.el + q.x + ',' + q.y, entry: q.el, label: q.label, x: q.x, y: q.y, b: q.b} : {key: 'i' + w.k, x: X, y: Y, d: 0};
}      // a tap on where an exit goes is a tap on the exit. Before the first frame of a map the names are still those of the one before
let onlyMap = false;                                        // the open map without anything on it (delta): until the button is pressed again or a map is opened, never stored

/* what stands on the overworld */
function drawRegionThings(v, ctx) { if (opts.inside) drawRooms(v, ctx); for (const work = regionWork(v, ctx); !work.next().done;); }
/* the same in pieces, without the outlines of the rooms: for the pictures of a flight (castPaint()). Yields about how many drawing calls it has made since the last time */
function* regionWork(v, ctx) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s];
  if (opts.inside) drawInside(v, ctx); else if (G.inset) drawInsets(v, ctx, box);
  if (roamOn) drawRoam(ctx, box); yield 80;
  if (opts.all) yield* allWork(v, ctx);
  const far = v.far(); if (layered() && (!roamOn || opts.all)) for (const m of v.maps) { const b = box(m); if (b[0] < v.w + 60 && b[1] < v.h + 60 && b[0] + b[2] > -60 && b[1] + b[3] > -60) { for (const k of m.m) if (k.c.length && v.shows(k)) drawMarker(v, ctx, k, far); yield m.m.length * 3; } }
}
/* the width of a name: measured once at the sizes that stay, there are hundreds of names. Again when the fonts have come */
const widths = new Map(), widthOf = (ctx, text, px) => { if (px % 1) { ctx.font = font(px); return ctx.measureText(text).width; } const k = px + text; let w = widths.get(k); if (w === undefined) { ctx.font = font(px); widths.set(k, w = ctx.measureText(text).width); } return w; };
const wordWide = (ctx, text, px) => { const k = 'w' + px + text; let w = widths.get(k); if (w === undefined) { ctx.font = font(px, 600); widths.set(k, w = ctx.measureText(text).width); } return w; };      // the same for the names of exits
const named = () => opts.names && layered();                // is there more text on the overworld than the names of the places?
/* the name of one place: null where there is no room for it. left, top: from where on there is room. It is at the top of its map at every scale (delta), 6 pixels below the edge where the map is high enough. held: whether there is room has been decided. full: the whole name with its count, or the short one.
   old: it is on its way out, so it stays written as it was, {text, count, n}, and once hardly anything of its map is left in the window it stays at the edge where it was last */
const placeText = (m, full) => full || !m.out ? m.n : isTown(m) ? m.n.replace(/ (City|Town|Island|Plateau)$/, '') : m.n.replace('Route ', ''), countOf = (m, full) => { const n = full && opts.on ? tally(m) : [0, 0]; return [n, n[1] ? `  ${n[0]}/${n[1]}` : '']; };
function placeName(v, ctx, m, left, top, held = false, full = v.s * CELL >= SHOW.full, old = null) {
  const s = v.s, bx = (m.rx - v.x) * s, by = (m.ry - v.y) * s, bw = m.pw * s, bh = m.ph * s, x0 = Math.max(bx, left), y0 = Math.max(by, top), x1 = Math.min(bx + bw, v.w), y1 = Math.min(by + bh, v.h);
  if (!old && (x1 - x0 < 14 || y1 - y0 < 8 || !held && !roomFor(ctx, m, s, v.d))) return null;
  const town = isTown(m), inn = !m.out, px = placeSize(m, s, v.d);
  const text = old ? old.text : placeText(m, full), [n, count] = old ? [old.n, old.count] : countOf(m, full), wide = t => !held ? widthOf(ctx, t, px) : widthOf(ctx, t, 14) * px / 14, w0 = wide(text), w = w0 + (count ? wide(count) : 0) + 8, h = px + 5;
  const cx = clamp((x0 + x1) / 2, left + w / 2 + 2, v.w - w / 2 - 2), cy = (old ? Math.min(y0, v.h - 8) : y0) + h / 2 + (inn ? 0 : clamp((bh - h) / 2, 0, 6));
  return {cx, cy, w, h, px, text, count, n, town, w0, m, full};
}
/* how large it is written: at a zoom step an interior has its name on the upper edge, smaller until there is room. In between, at rest after Fit too, the size runs evenly from that of one step to that of the next (delta: in every frame, without a jump) */
const restSize = (m, s) => s * CELL >= SHOW.full - 1e-6 ? !m.out && s < 1 - 1e-6 ? 11 : 14 : clamp(8 + s * 40, 10, 13);
function placeSize(m, s, d = 1) { const k = s * d, a = floorStep(k), b = a < 1 ? a * 2 : a + 1, p = restSize(m, a / d); return whole(k) || k < a ? restSize(m, s) : p + (restSize(m, b / d) - p) * Math.log(k / a) / Math.log(b / a); }
/* is there room for its name on a map at this scale? A town always has it, a route from its full name on */
function roomFor(ctx, m, s, d) {
  const full = s * CELL >= SHOW.full, inn = !m.out; if (!inn && (full || isTown(m))) return true;
  const px = placeSize(m, s, d), bw = m.pw * s, bh = m.ph * s, h = px + 5, text = placeText(m, full); if (inn && (h > bh / 2 || widthOf(ctx, text, 10) * px / 10 * .9 > bw * 1.5)) return false;      // far too long for this room, whatever the exact width
  const wide = t => px % 1 ? widthOf(ctx, t, 14) * px / 14 : widthOf(ctx, t, px), count = countOf(m, full)[1], w = wide(text) + (count ? wide(count) : 0) + 8;
  return inn ? w <= bw * (full ? 1.5 : 1) : w <= bw + 2 && h <= bh + 2;
}
/* where they go, towns first, skipping any that would collide */
const townsFirst = v => v.maps.slice().sort((a, b) => isTown(b) - isTown(a) || a.id - b.id), collide = (q, l) => { const {cx, cy, w, h} = q; for (let i = 0; i < l.length; i++) { const u = l[i], x = u.cx - cx, y = u.cy - cy, W = (u.w + w) / 2, H = (u.h + h) / 2; if (x < W && -x < W && y < H && -y < H) return true; } return false; };      // a plain loop: some hundred names against each other in one frame
function placeNames(v, ctx, left, top) {
  const out = []; for (const m of townsFirst(v)) { const q = placeName(v, ctx, m, left, top); if (q && !collide(q, out)) out.push(q); }
  return out;
}
/* on the way to another scale: a name comes and goes with the room on its map, and is in full from SHOW.full on. Which ones another takes the place of is looked at when the zoom comes to a level, as all will be at that level. One that is not there yet has to have its place where the zoom ends too, or under fingers right here, or it would only flash */
function heldPlaces(v, ctx, top) {
  const {tags} = v, out = []; if (!tags.names) { const had = new Set(tags.places.map(q => q.m)); tags.full = tags.s * CELL >= SHOW.full; tags.names = new Map(v.maps.filter(m => inWindow(tags, m)).map(m => [m, {on: roomFor(ctx, m, tags.s, v.d)}])); tags.out = new Set(v.maps.filter(m => !had.has(m) && inWindow(tags, m) && placeName(tags, ctx, m, 0, top))); tags.outAt = stepAt(tags.s, tags.d); }
  const outAt = s => { const w = v.at(s), had = new Set(placeNames(w, ctx, 0, top).map(q => q.m)); return new Set(v.maps.filter(m => !had.has(m) && inWindow(w, m) && placeName(w, ctx, m, 0, top))); };
  const to = heading(v), goal = to === null ? v.s : stepAt(to, v.d); let last = null;      // last: those that give way where the zoom ends, or here while fingers hold it; only looked for when a name is about to come
  if (tags.outAt !== tags.level) { tags.out = outAt(tags.level); tags.outAt = tags.level; }
  tags.full = shownNow(v, tags.full, s => s * CELL >= SHOW.full);
  for (const m of townsFirst(v)) if (inWindow(v, m)) {
    let q = tags.names.get(m); if (!q) tags.names.set(m, q = {on: roomFor(ctx, m, v.s, v.d)}); if (tags.out.has(m)) continue;
    let on = shownNow(v, q.on, s => roomFor(ctx, m, s, v.d)); if (on && !q.on && (last ||= outAt(goal)).has(m)) on = false; q.on = on; const now = on && placeName(v, ctx, m, 0, top, true, tags.full); if (now) out.push(now);
  }
  return out;
}
/* first the names of all else on the maps (regionTags()), but for those a name of a place comes over: that moves along the edge of the window when only a part of its map is there. The names of the places are there without everything else too, with their counts while progress is tracked (delta). Then where the save was made */
const sources = (on, from) => { const l = new Map(); for (const k in from) if (on[k]) l.set(from[k], (l.get(from[k]) || new Set()).add(k)); return l; };      // kind -> names, turned round: names -> which kinds of them
/* A name of an exit or a thing that the name of a place comes over slides out of its way (delta): up, down, left or right, whichever is nearest, and is left out only where there is no room within SLIDE pixels. A smaller name in its way there is pushed on once in the same direction, or passed. It keeps its lines and size and gets a line to its tiles when it ends up away from them.
   In every frame anew, from where it would be without. v.slides: key -> {way, off} of the frame before: the way it went is kept as long as it works, and a little further than a new one could go, so that nothing flips to and fro. keep: remember this frame.
   q.slid: how far it moved; q.stop: what it lies against, and on which side: while that is the same it moves along with it, fadeNames() changes over from one to another */
const SLIDE = 56, WAYS = [[0, -1], [0, 1], [-1, 0], [1, 0]], hits = (a, b, air = 1) => a[0] < b[2] + air - .01 && b[0] < a[2] + air - .01 && a[1] < b[3] + air - .01 && b[1] < a[3] + air - .01, movedBox = (a, [x, y], n) => [a[0] + x * n, a[1] + y * n, a[2] + x * n, a[3] + y * n], pastBox = (a, b, [x, y]) => (x ? x < 0 ? a[2] - b[0] : b[2] - a[0] : y < 0 ? a[3] - b[1] : b[3] - a[1]) + 1;      // pastBox: how far a has to go that way to lie beside b
const apart = (a, b) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
const markBox = (k, x, y, s) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [a, b] of k.c) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); } const c = CELL * s, mx = (x0 + x1 + 1) / 2 * c + x, my = (y0 + y1 + 1) / 2 * c + y; return k.c.length < 5 ? [x0 * c + x - 1, y0 * c + y - 1, (x1 + 1) * c + x + 1, (y1 + 1) * c + y + 1] : [mx - c / 2 - 1, my - c / 2 - 1, mx + c / 2 + 1, my + c / 2 + 1]; };      // the frame of an exit in the window
function slideNames(v, words, places, top, keep) {
  const was = v.slides && v.slides.of === G ? v.slides.by : new Map(), by = new Map(), names = places.map(q => ({a: [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2], is: q.m}));
  const all = [...words.exits, ...words.things].map(q => ({q, a: nameBox(q), is: q.key})), under = [], rest = [];
  for (const o of all) { const e = was.get(o.is), air = e && (e.way === null || e.off > 6) ? 5 : 1; (names.some(n => hits(o.a, n.a, air)) ? under : rest).push(o); }
  if (keep) v.slides = {of: G, by}; if (!under.length) return words;
  const c = CELL * v.s, nr = new Map([...was.keys()].map((k, i) => [k, i])), rank = o => { const e = was.get(o.is); return e && e.way !== null ? nr.get(o.is) : 1e6; }, taken = [], drop = new Set(), tiles = q => q.b || [q.at[0] - c / 2, q.at[1] - c / 2, q.at[0] + c / 2, q.at[1] + c / 2];
  const signs = [...words.things.map(q => ({a: tiles(q), is: '#' + q.key})), ...v.maps.filter(m => inWindow(v, m)).flatMap(m => m.m.filter(k => k.c.length && v.shows(k)).map(k => ({a: markBox(k, (m.rx - v.x) * v.s, (m.ry - v.y) * v.s, v.s), is: k.c})))];      // a sign is something else to lie against than the name of the same exit or thing
  const inside = (a, [x, y]) => y < 0 ? a[1] >= top : y > 0 ? a[3] <= v.h : x < 0 ? a[0] >= 0 : a[2] <= v.w;
  const go = (o, a, way, dir, slid, stop) => { const {q} = o, b = tiles(q), x = dir[0] * slid, y = dir[1] * slid, far = apart(a, b) > 1.5; o.a = a; Object.assign(q, {slid: [x, y], stop: {way, is: stop}, far}); if (q.a) Object.assign(q, {a, X: q.X + x, Y: q.Y + y}); else Object.assign(q, {x: q.x + x, y: q.y + y, tile: b}); };
  under.sort((a, b) => rank(a) - rank(b));      // those that have a place keep it, sort() leaves equals in their order
  for (const o of under) {
    const reach = SLIDE * 1.3 + 40, near = l => l.filter(u => u !== o && apart(u.a, o.a) < reach), fixed = [...near(names), ...near(taken)], others = near(rest), marks = near(signs), e = was.get(o.is), b = tiles(o.q);
    /* one way out: 8 * direction + 1: push a name on, 2: covers a sign */
    const look = (way, most, held) => {
      const dir = WAYS[way >> 3], push = way & 1, l = [...fixed, ...push ? [] : others, ...way & 2 ? [] : marks]; let slid = 0, a = o.a, stop = null;
      const by = held && names.find(n => hits(a, n.a, 5)), n = by ? pastBox(a, by.a, dir) : 0; if (n > most) return null; if (n > 0) { slid = n; a = movedBox(o.a, dir, n); stop = by.is; }      // it keeps its side until the name of the place is 5 pixels away
      for (let u; u = l.find(u => hits(a, u.a)); a = movedBox(o.a, dir, slid)) { slid += pastBox(a, u.a, dir); stop = u.is; if (slid > most) return null; }
      if (!slid && !push) return {way, dir, slid, a, stop, cost: 0, moved: null}; if (!slid || !inside(a, dir)) return null; let cost = slid + apart(a, b) * .3 + (way & 2 ? 24 : 0), moved = null;
      if (push) {
        const l = others.filter(u => hits(a, u.a)); if (l.length !== 1) return null; const [u] = l, n = pastBox(u.a, a, dir), to = movedBox(u.a, dir, n);
        if (n > SLIDE / 2 || !inside(to, dir) || [...names, ...taken, ...rest, ...signs].some(w => w !== u && hits(to, w.a))) return null; moved = [u, to, n]; cost += 6 + n / 2;
      }
      return {way, dir, slid, a, stop, cost, moved};
    };
    let best = e && e.way !== null ? look(e.way, SLIDE * 1.2, true) : null;
    if (!best) for (let way = 0; way < 32; way++) { if (way & 4) continue; const q = look(way, e && e.way === null ? SLIDE * .85 : SLIDE); if (q && (!best || q.cost < best.cost - .01)) best = q; }
    if (!best) { drop.add(o.q); by.set(o.is, {way: null, off: 0}); continue; }
    if (!best.slid) { taken.push(o); continue; }      // free again where it belongs
    go(o, best.a, best.way, best.dir, best.slid, best.stop); taken.push(o); by.set(o.is, {way: best.way, off: best.slid});
    if (best.moved) { const [u, to, n] = best.moved; rest.splice(rest.indexOf(u), 1); go(u, to, best.way, best.dir, n, o.is); taken.push(u); }
  }
  return {things: words.things.filter(q => !drop.has(q)), exits: words.exits.filter(q => !drop.has(q))};
}
/* The buttons that float over an open map (delta): a name that would lie under them moves to the nearest free place beside them, so that it can be read and tapped although what it is of cannot be seen. It keeps its lines and size and gets the line to its tiles that every name away from them has.
   v.o.floats: their boxes in the window (nav.js), what lies between them is free. In every frame anew from where the name would be without them, only for the few they touch; the others stay, and are not covered, nor is a tile with something on it. Sums only, nothing is measured.
   A place is a side of something in either direction (or the name's own, 'n'): a button, a tile, another name, the edge of the window. So it moves along with what it lies against, and the name glides out from under a button as the map moves. v.slides: key -> {x, y: those sides, off: how far}, of the frame before: a place is kept as long as it is free,
   unless another is DODGE_KEEP pixels nearer, and it may be a little further away (DODGE_MOST) than a new one (DODGE_FAR); one that has moved far goes back only when its own is well clear of the buttons. So nothing flips to and fro. fadeNames() changes over from one place to another. keep: remember this frame */
const DODGE_KEEP = 45, DODGE_AIR = 6, DODGE_FAR = 170, DODGE_MOST = 230, keyNrs = new WeakMap(); let keyNr = 0;
const keyIs = key => { if (typeof key === 'string') return key; let n = keyNrs.get(key); if (!n) keyNrs.set(key, n = ++keyNr); return 'e' + n; };
/* the tiles of a map with something on them, in map pixels; with those of its exits as they are marked */
let solidKept = null;
function solid(v, m) {
  if (solidKept && solidKept.m === m && solidKept.look === m.look && solidKept.turn === v.turnOf) return solidKept;
  const {vi, hi, xt} = shownOn(m), at = (x, y) => [x * CELL, y * CELL, (x + 1) * CELL, (y + 1) * CELL], me = savedSpot(), l = [...entries(m).filter(q => !hidden(q.k)).map(q => q.b ? [q.b[0] * CELL, q.b[1] * CELL, (q.b[0] + q.b[2]) * CELL, (q.b[1] + q.b[3]) * CELL] : at(q.x, q.y)), ...[...vi, ...hi].map(([i]) => at(i[0], i[1])), ...xt.map(([i]) => at(i[1], i[2]))]; if (me && me[0] === m) l.push(at(me[1], me[2]));
  return solidKept = {m, look: m.look, turn: v.turnOf, l};
}
function dodge(v, words, keep, home = []) {      // home: names that are in their own place whatever they had, the others have to leave it free
  const boxes = v.o.floats ? v.o.floats(v) : []; if (!boxes.length) return words;
  const had = v.slides && v.slides.of === v.maps ? v.slides.by : null, under = [], names = [];
  for (const l of [words.things, words.exits]) for (const q of l) { const a = nameBox(q), e = had && had.get(q.key), air = e && e.off > 8 ? 16 : DODGE_AIR; if (!home.includes(q.key) && boxes.some(b => hits(a, b, air))) under.push({q, a, e}); else names.push({a, is: q.key}); }
  if (!under.length) { if (keep) v.slides = null; return words; }
  const by = new Map(), moves = [], m = v.maps[0], {s, w, h} = v, far = [Infinity, Infinity, -Infinity, -Infinity]; for (const {a} of under) for (const i of [0, 1]) { far[i] = Math.min(far[i], a[i] - DODGE_MOST); far[i + 2] = Math.max(far[i + 2], a[i + 2] + DODGE_MOST); }
  const all = [], put = (a, is, air) => { if (hits(a, far, 0)) all.push({a, is, air, still: is[0] !== 'b'}); }; boxes.forEach((b, i) => put(b, 'b' + i, DODGE_AIR));
  solid(v, m).l.forEach(([x0, y0, x1, y1], i) => put([(x0 - v.x) * s, (y0 - v.y) * s, (x1 - v.x) * s, (y1 - v.y) * s], 't' + i, 1)); v.marks.forEach((k, i) => put(markBox(k, -v.x * s, -v.y * s, s), 'm' + i, 0)); for (const n of names) put(n.a, keyIs(n.is), 2);
  if (had) { let i = 0; const nr = new Map(); for (const k of had.keys()) nr.set(k, i++); under.sort((a, b) => (nr.get(a.q.key) ?? 1e6) - (nr.get(b.q.key) ?? 1e6)); }      // those that have a place keep it, sort() leaves equals in their order
  for (const {q, a, e} of under) {
    const c = CELL * s / 2, W = a[2] - a[0], H = a[3] - a[1], tile = q.b || [q.at[0] - c, q.at[1] - c, q.at[0] + c, q.at[1] + c], xs = [{is: 'n', n: a[0]}, {is: '<', n: 0}, {is: '>', n: w - W}], ys = [{is: 'n', n: a[1]}, {is: '<', n: 0}, {is: '>', n: h - H}];
    const about = all.filter(u => hits(u.a, [a[0] - DODGE_MOST, a[1] - DODGE_MOST, a[2] + DODGE_MOST, a[3] + DODGE_MOST], 0)); for (const u of about) { xs.push({is: '<' + u.is, n: u.a[0] - u.air - W}, {is: '>' + u.is, n: u.a[2] + u.air}); ys.push({is: '<' + u.is, n: u.a[1] - u.air - H}, {is: '>' + u.is, n: u.a[3] + u.air}); }
    let last = null; const free = (b, own, give) => { if (!own && (b[0] < -1.1 - give || b[1] < -.1 || b[2] > w + 1.1 + give || b[3] > h + .1) || last && !own && !give && hits(b, last.a, last.air)) return false; for (const u of about) if (!(own && u.still) && hits(b, u.a, u.air - (u.is[0] === 'b' ? 0 : give))) {      // its own place is clear of all that has not moved
      last = u; return false; } return true; };
    const look = (x, y, most, give = 0) => { const off = Math.hypot(x.n - a[0], y.n - a[1]); if (off >= most) return null; const b = [x.n, y.n, x.n + W, y.n + H], cost = off + apart(b, tile) * .5; return cost < most && free(b, !off, give) ? {x: x.is, y: y.is, b, off, cost} : null; };
    let best = null; if (e && e.x) { const x = xs.find(q => q.is === e.x), y = ys.find(q => q.is === e.y); best = x && y && look(x, y, DODGE_MOST, 3); }      // one it has may be touched by up to 3 pixels more before it is given up
    const held = !!best; let most = best ? best.cost - DODGE_KEEP : DODGE_FAR; const near = (l, from) => l.map(q => ({...q, d: Math.abs(q.n - from)})).filter(q => q.d < most).sort((p, q) => p.d - q.d); if (most > 0) { const X = near(xs, a[0]), Y = near(ys, a[1]); for (const x of X) { if (x.d >= most) break; for (const y of Y) { if (y.d >= most) break; if (held && !x.d && !y.d) continue; const q = look(x, y, most); if (q) { best = q; most = q.cost; } } } }
    const clear = !boxes.some(b => hits(a, b, DODGE_AIR)); if (!best && (clear || all.some(u => !u.still && u.is[0] !== 'b' && hits(a, u.a, -1)))) return dodge(v, words, keep, [...home, q.key]);      // the others have to make room for it where it belongs, also where a part of it looks out from under the buttons
    if (!best) { by.set(q.key, {off: 0}); all.push({a, is: keyIs(q.key), air: 2, still: true}); continue; }      // no room: it stays below the buttons, and no other one goes onto what can be seen of it
    if (best.off <= 8 && clear && free(a, true, 0)) { by.set(q.key, {off: 0}); all.push({a, is: keyIs(q.key), air: 2, still: false}); continue; }      // back where it belongs
    const {b} = best, [x, y] = [b[0] - a[0], b[1] - a[1]]; by.set(q.key, {x: best.x, y: best.y, off: best.off}); all.push({a: b, is: keyIs(q.key), air: 2, still: false});
    moves.push(() => { Object.assign(q, {slid: [x, y], stop: {way: 0, is: best.x + ' ' + best.y}, far: apart(b, tile) > 1.5, dodged: true}); if (q.a) Object.assign(q, {a: b, X: q.X + x, Y: q.Y + y}); else Object.assign(q, {x: q.x + x, y: q.y + y, tile}); });
  }
  for (const go of moves) go(); if (keep) v.slides = {of: v.maps, by}; return words;
}
/* What comes and goes on the overworld and on an open map does so in FADE milliseconds (delta), from the opacity it has. Not what the window's edge uncovers or covers, but for the names of places, which come and go whole there; not what only moves or changes its size, nothing until the first arrangement of this game or this open map is complete, nor when the window of an open map changes, and nothing with reduced motion.
   A name that is arranged anew, with another place, other lines, another box or another size, changes over from the old one to the new in the same time (delta): the old ones are in `old`, [{q, a}], and all opacities of a name together stay what they were. Arranged once more meanwhile it goes on from all that is visible, and back to an old one from the opacity that has. So does the name of a place that is written differently, short or in full or with another count (delta); its size and place are always those of this frame.
   live: {things, exits, places} of this frame, each with a key that stays the same; they get their opacity, fade, here. Gives those that are on their way out and the old ones, where they are now. v.fades: the frame before, {by: key -> {a: opacity, out, kind, q, x, y: its place on the map, old}}; v.fading: is another frame needed?
   now: missing where a part of the same frame is painted once more (over() in anim.js) */
const FADE = 160, anchorOf = q => q.at || [q.mx, q.my], nameBox = q => q.a || [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2];
/* the name q of a view at scale s in one at scale S, where the middle of its tiles is at x, y: as tagsHere() moves them */
function nameMoved(q, x, y, s, S) {
  const f = S / s, [mx, my] = anchorOf(q), [x0, y0, x1, y1] = nameBox(q), w = (x1 - x0) / 2, h = (y1 - y0) / 2, rim = q.a ? 1 : 0, [hx, hy] = q.a ? [(q.b[2] - q.b[0]) / 2, (q.b[3] - q.b[1]) / 2] : [CELL * s / 2, CELL * s / 2], HX = (hx - rim) * f + rim, HY = (hy - rim) * f + rim;
  const X = x + beside((x0 + x1) / 2 - mx, hx, HX, w, w, f, q.far), Y = y + beside((y0 + y1) / 2 - my, hy, HY, h, h, f, q.far);
  return q.a ? {...q, a: [X - w, Y - h, X + w, Y + h], b: [x - HX, y - HY, x + HX, y + HY], X, Y, mx: x, my: y} : {...q, x: X, y: Y, at: [x, y], tile: [x - HX, y - HY, x + HX, y + HY]};
}
/* q written in another size, around the same middle */
function nameIn(q, px) {
  const [x0, y0, x1, y1] = nameBox(q), w = 8 + (x1 - x0 - 8) * px / q.px, h = y1 - y0 + (q.a ? q.l.length : 1) * (px - q.px), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return q.a ? {...q, px, a: [x - w / 2, y - h / 2, x + w / 2, y + h / 2]} : {...q, px, w, h};
}
/* does a name look the same? Less than a pixel further is no other place */
const sameName = (p, q) => Math.abs(p.px - q.px) < .01 && !p.far === !q.far && (!p.a || p.l.join('\n') === q.l.join('\n')) && nameBox(p).every((n, i) => Math.abs(n - nameBox(q)[i]) < .75);
/* is it at the same place of the same arrangement, or has it slid on from there without a jump? go: how far one may slide in this frame besides; most: how far apart they may be beside the same name, for old ones, which stay where they were */
const alongside = (p, q, go, most) => { if (p.of !== q.of) return false; const a = p.stop, b = q.stop, [x, y] = p.slid || [0, 0], [X, Y] = q.slid || [0, 0]; return Math.hypot(X - x, Y - y) <= (a === b || a && b && a.way >> 3 === b.way >> 3 && a.is === b.is ? most : go); };
const sameText = (p, q) => p.text === q.text && p.count === q.count;
function fadeNames(v, ctx, now, live, top) {
  const was = v.fades, gone = {things: [], exits: [], places: []}, lists = Object.entries(live);
  if (now === undefined) { if (was) { for (const [, l] of lists) for (const q of l) q.fade = (was.by.get(q.key) || {a: 1}).a; for (const e of was.by.values()) { for (const o of e.old) gone[e.kind].push(o.q); if (e.out) gone[e.kind].push(e.q); } } return gone; }
  if (calm.matches) { v.fades = null; v.fading = false; return gone; }
  const world = !!v.o.region, of = world ? G : v.maps, start = !was || was.of !== of || was.start || !world && (was.w !== v.w || was.h !== v.h || was.d !== v.d), jump = !start && (v.x > was.x + was.w / was.s || was.x > v.x + v.w / v.s || v.y > was.y + was.h / was.s || was.y > v.y + v.h / v.s), by = new Map(), step = start ? 0 : Math.max(0, now - was.t) / FADE, first = 16 / FADE;      // the first frame already shows something
  const inside = ([x0, y0, x1, y1], w, air) => x1 > air && y1 > air && x0 < w.w - air && y0 < w.h - air, put = (q, x, y, w, s) => nameMoved(q, (x - w.x) * w.s, (y - w.y) * w.s, s, w.s), again = q => placeName(v, ctx, q.m, 0, top, true, q.full, q);      // jump: nothing of what the window showed is there any more
  const go = start ? 0 : 3 + Math.min(11, v.s === was.s ? Math.hypot(v.x - was.x, v.y - was.y) * v.s : Math.abs(Math.log(v.s / was.s)) * 150);
  const aged = (key, l, by) => l.map(o => ({q: Object.assign(o.q, {key, fade: o.a * by}), a: o.a * by})).filter(o => o.a > .001);
  for (const [kind, l] of lists) for (const q of l) {
    const place = kind === 'places', [a, b] = place ? [0, 0] : anchorOf(q), x = v.x + a / v.s, y = v.y + b / v.s, e = !start && was.by.get(q.key); let from = e ? e.a : 0, add = step, old = [];
    if (e) {
      /* those of the frame before, where they are now: one that is only written in another size stays with the new one */
      const same = place ? sameText : sameName, here = (p, far = 0, most = go) => place ? again(p) : alongside(p, q, far, most) ? nameIn(q, p.px) : put(p, x, y, v, was.s); old = e.old.map(o => ({q: here(o.q), a: o.a})); const p = here(e.q, go, Infinity);
      if (!same(p, q)) { old.push({q: p, a: e.a}); const i = old.findIndex(o => same(o.q, q)); if (i < 0) { from = 0; add = first; } else [{a: from}] = old.splice(i, 1); }
    }
    q.fade = start ? 1 : e ? Math.min(1, from + add) : (place ? !jump : inside(nameBox(put(q, x, y, was, v.s)), was, 1)) ? first : 1;
    old = q.fade < 1 ? aged(q.key, old, (1 - q.fade) / (1 - from)) : []; for (const o of old) gone[kind].push(o.q); by.set(q.key, {a: q.fade, out: false, kind, q, x, y, old});
  }
  if (!start) for (const [key, e] of was.by) if (!by.has(key)) {
    const all = e.old.reduce((s, o) => s + o.a, e.a), rest = 1 - (e.out ? step : first) / all, a = e.a * rest; if (all * rest <= .001) continue;      // in the middle of a change all of them together
    const place = e.kind === 'places', here = q => place ? again(q) : put(q, e.x, e.y, v, was.s), q = here(e.q); if (place && jump) continue; const seen = q => inside(place ? [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2] : nameBox(q), v, 0), olds = e.old.map(o => ({q: here(o.q), a: o.a})); if (!seen(q) && !olds.some(o => seen(o.q))) continue;      // one it changes over from may still be in the window
    const old = aged(key, olds, rest); q.key = key; q.fade = a; gone[e.kind].push(...old.map(o => o.q), q); by.set(key, {...e, a, out: true, q, old});
  }
  v.fades = {of, t: now, x: v.x, y: v.y, s: v.s, w: v.w, h: v.h, d: v.d, by, start: start && !!(v.tags && v.tags.late)}; v.fading = [...by.values()].some(e => e.a < 1); return gone;
}
/* Two boxes that change over, one at 1 - t and one at t, would let a quarter of the map shine through half way. Where they lie over each other this goes below them, just so opaque that all together are as dark as both opacities added up */
function plates(ctx, going, coming) {
  const l = [...going, ...coming].map(([q, full]) => [nameBox(q), q.fade * full, q]);
  for (let i = 0; i < going.length; i++) for (let j = i + 1; j < l.length; j++) {
    const [p, a] = l[i], [q, b, top] = l[j], x = Math.max(p[0], q[0]), y = Math.max(p[1], q[1]), w = Math.min(p[2], q[2]) - x, h = Math.min(p[3], q[3]) - y; if (w <= 0 || h <= 0) continue;
    const clear = (1 - a) * (1 - b), A = clear < 1e-6 ? 0 : 1 - (1 - Math.min(1, a + b)) / clear; if (A < .004) continue; ctx.globalAlpha = A; ctx.fillStyle = top.a ? '#1b1026' : back2(top.k) ? LIME : top.bg; ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;
}
/* all names but those of places: the old ones and those on their way out first */
function drawWords(ctx, {things, exits}, gone, faint) {
  const write = l => {
    for (const q of l) if (q.far) { faint(q.k); const a = ctx.globalAlpha * (q.fade ?? 1), [x0, y0, x1, y1] = nameBox(q), [tx, ty, ux, uy] = q.tile; for (const [lw, col] of [[4, '#1b1026'], [1.5, q.bg]]) { ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(clamp(q.x, tx, ux), clamp(q.y, ty, uy)); ctx.lineTo(clamp((tx + ux) / 2, x0, x1), clamp((ty + uy) / 2, y0, y1)); ctx.stroke(); } ctx.globalAlpha = 1; }      // one that had to slide away from its tile
    let px = 0; for (const q of l) { if (q.px !== px) ctx.font = font(px = q.px, 600); drawThingName(ctx, q, faint); } };
  if (gone.things.length || gone.exits.length) {
    const full = q => { if (q.a) return [q, 1]; faint(q.k); return [q, ctx.globalAlpha]; }, coming = l => l.filter(q => q.fade < 1).map(full);
    plates(ctx, [...gone.things, ...gone.exits].map(full), [...coming(things), ...coming(exits)]); write(gone.things); for (const q of gone.exits) drawExitNames(ctx, [q]);
  }
  write(things); drawExitNames(ctx, exits);
}
/* the name of a place, with the old ones it changes over from: all are on one line and equally high. One box for them all, along it as dark as the opacities there added up, so that the map does not shine through half way */
function drawPlace(ctx, l) {
  const {cy, h, px, town} = l[0], y = cy - h / 2, ends = l.flatMap(q => [q.cx - q.w / 2, q.cx + q.w / 2]).sort((a, b) => a - b), x0 = ends[0], w = ends[ends.length - 1] - x0;
  if (l.length < 2) { ctx.globalAlpha = l[0].fade ?? 1; ctx.fillStyle = 'rgba(0,0,0,.86)'; } else {
    ctx.globalAlpha = 1; const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    for (let i = 1; i < ends.length; i++) { const a = ends[i - 1], b = ends[i]; if (b - a < .01) continue; const mid = (a + b) / 2, col = `rgba(0,0,0,${(.86 * Math.min(1, l.reduce((s, q) => s + (Math.abs(q.cx - mid) < q.w / 2 ? q.fade : 0), 0))).toFixed(4)})`; g.addColorStop(clamp((a - x0) / w, 0, 1), col); g.addColorStop(clamp((b - x0) / w, 0, 1), col); }
    ctx.fillStyle = g;
  }
  ctx.fillRect(x0, y, w, h); ctx.font = font(px);
  for (const {cx, w, text, count, n, w0, fade = 1} of l) {
    ctx.globalAlpha = fade; ctx.fillStyle = town ? '#ffd23f' : '#f3eaff'; ctx.fillText(text, count ? cx - w / 2 + 4 + w0 / 2 : cx, cy + .5);
    if (count) { ctx.fillStyle = n[0] === n[1] ? LIME : '#b9a3d6'; ctx.textAlign = 'right'; ctx.fillText(count, cx + w / 2 - 4, cy + .5); ctx.textAlign = 'center'; }
  }
  ctx.globalAlpha = 1;
}
function drawNames(v, ctx, now) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s], top = v.pad()[0]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const {tags, landed} = v, held = !!tags && tags.held, places = landed ? landed.places : !opts.names ? [] : held ? heldPlaces(v, ctx, top) : placeNames(v, ctx, 0, top);
  if (tags && !held) tags.places = places;
  v.landed = null; const {things, exits} = landed || slideNames(v, wordsHere(v), places, top, now !== undefined);      // in every frame: where the names of places are just now
  for (const q of places) q.key = q.m; const gone = fadeNames(v, ctx, now, {things, exits, places}, top);
  drawWords(ctx, {things, exits}, gone, faintOn(ctx)); const live = new Set(places.map(q => q.key)), fall = new Map(); for (const q of gone.places) fall.set(q.key, [...(fall.get(q.key) || []), q]);
  for (const [key, l] of fall) if (!live.has(key)) drawPlace(ctx, l); for (const q of places) drawPlace(ctx, [...(fall.get(q.key) || []), q]);
  ctx.globalAlpha = 1;
  drawSaved(v, ctx, box);
}

/* filled tiles with a sign on them: [tile, sign, path]. The legend draws the same paths */
const SIGN = {shop: ['#3558c8', '#fff', 'M-5-7L0-.5L5-7M0-.5V7.5M-4.5 1.2H4.5M-4.5 4.4H4.5'], trade: ['#fff', '#1b1026', 'M-6.5-3H6.5L3-6.5M6.5 3H-6.5L-3 6.5'], heal: ['#e8476a', '#fff', 'M0-6V6M-6 0H6'],
  serve: ['#e8476a', '#fff', 'M2.8-3.8A2.8 2.8 0 1 1-2.8-3.8A2.8 2.8 0 1 1 2.8-3.8ZM-5.6 6.8A5.6 5.6 0 0 1 5.6 6.8'], lock: ['#0f8f8a', '#fff', 'M-5.5-1H5.5V6.5H-5.5ZM-3.4-1V-3.6A3.4 3.4 0 0 1 3.4-3.6V-1M0 2.2V3.4'], event: ['#2b1a3d', '#ffd23f', 'M-4.5 7.5V-7M-4.5-6.2H5.8L2.8-2.4L5.8 1.4H-4.5'],
  switch: ['#a98f74', '#1b1026', 'M-6.5 6.5H6.5M-1.5 6.5L3.5-4.5M3.5-5.6V-5.5'], barrier: ['#a98f74', '#1b1026', 'M-5.5-6.5V6.5M0-6.5V6.5M5.5-6.5V6.5M-5.5-2.5H5.5M-5.5 2.5H5.5']};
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
/* Tiles a trainer covers. Only trainers with a real trainer header have sight (t.s); everyone else gets none.
   Gen 1 takes the distance without a sign: a trainer partly past the top or the left of the screen, 4 tiles up or 5 to the left, sees nobody (notes/audit-2.md). */
function sightTiles(t) {
  const beam = [], patrol = [];
  if (t.s === null || !t.s) return {beam, patrol};
  const walk = t.mv === 254 && (t.dr === 1 || t.dr === 2) ? 3 : 0;
  for (const [dx, dy] of facings(t)) {
    const s = GEN2 ? t.s : Math.min(t.s, dy > 0 ? 3 : dx > 0 ? 4 : t.s);
    for (let i = 1; i <= walk; i++) patrol.push([t.x + dx * i, t.y + dy * i]);
    for (let i = 1; i <= s; i++) beam.push([t.x + dx * (walk + i), t.y + dy * (walk + i)]);
  }
  return {beam, patrol};
}

/* everything on the overworld: each map in view draws its own overlay, seen from that map's corner. Anything outside the window is skipped. */
/* painting leaves its pen behind: once an arrow of Trainer Fly or a number of a trainer was in the window, corners stay round. A frame out of layers does the same, so that the picture after it is the same too */
function penAfter(v, ctx) {
  const c = CELL * v.s; if (ctx.lineJoin === 'round' && ctx.lineCap === 'round' || !opts.all || c < TINY) return; const here = (m, x, y) => { const X = (m.rx + x * CELL - v.x) * v.s, Y = (m.ry + y * CELL - v.y) * v.s; return X >= -c && Y >= -c && X <= v.w && Y <= v.h; };
  for (const m of v.maps) if (inWindow(v, m)) for (const t of stands(m)) if (!hidden(rowKey(t))) { if (t.fl && here(m, t.fl[0], t.fl[1])) ctx.lineJoin = ctx.lineCap = 'round'; if (c >= 12 && here(m, t.x, t.y)) ctx.lineJoin = 'round'; }
}
function* allWork(v, ctx) {
  const used = [], far = CELL * v.s, least = v.far();
  for (const m of v.maps) {
    const x = v.x - m.rx, y = v.y - m.ry;
    if (-x * v.s > v.w + far || -y * v.s > v.h + far || (m.pw - x) * v.s < -far || (m.ph - y) * v.s < -far) continue;
    drawMapOverlay({maps: [m], marks: [], x, y, s: v.s, w: v.w, h: v.h, d: v.d, o: {}, used, glow: v.glow, turn: v.turnOf, tags: null, hurry: v.hurry, whose: v, far: () => least}, ctx); const l = dotsOf.get(m); yield far < TINY && l ? l.length * 2 : 60;
  }
}

/* the trainers, Pokemon, shops, trades, healers, items and (when they are only dots) exits nearest to this point of the overworld, as one hit. Several on one tile share it. */
function thingAt(v, px, py, reach) {
  const wx = v.x + px / v.s, wy = v.y + py / v.s, c = CELL * v.s, half = Math.max(c / 2, 3), slack = (reach + 3) / v.s;
  let d = reach + 1e-6, hit = null;
  for (const m of v.maps) {
    if (wx < m.rx - slack || wy < m.ry - slack || wx > m.rx + m.pw + slack || wy > m.ry + m.ph + slack) continue;
    const at = (x, y, k, label, name, exit, b) => {            // name: of an item, for the line that says what it does
      if (hidden(k)) return;
      const dx = Math.abs((m.rx + (x + .5) * CELL - v.x) * v.s - px), dy = Math.abs((m.ry + (y + .5) * CELL - v.y) * v.s - py);
      const q = Math.hypot(Math.max(0, dx - half), Math.max(0, dy - half)) + Math.hypot(dx, dy) * 1e-3;
      if (hit && hit.area === m && hit.x === x && hit.y === y) { hit.label += ', ' + label; hit.key += k; hit.parts.push([label, name]); hit.exit = hit.exit || exit; }
      else if (q < d) { d = q; hit = {key: 'i' + m.id + k, area: m, label, parts: [[label, name]], spot: [(x + .5) * CELL, (y + .5) * CELL], x, y, d, exit, b}; }
    };
    for (const q of entries(m)) at(q.x, q.y, q.k || q.el, q.label, undefined, undefined, q.b);
    for (const k of m.m) if (k.c.length && !v.near(k)) for (const c of k.c) at(c[0], c[1], 'exit' + m.m.indexOf(k), markLabel(k), undefined, k);
    m.vi.forEach((i, n) => at(i[0], i[1], m.vk[n], itemName(i[2]), itemName(i[2])));
    m.hi.forEach((i, n) => at(i[0], i[1], m.hk[n], hiddenLabel(m.hk[n], itemName(i[2])), itemName(i[2])));
    m.xt.forEach((i, n) => at(i[1], i[2], m.xk[n], itemName(i[3]), itemName(i[3])));
  }
  return hit;
}

/* everything on these tiles of an open map: [label, name of the item] */
function partsAt(m, cells) {
  const on = (x, y) => cells.some(c => c[0] === x && c[1] === y), out = [], add = (x, y, k, label, name) => { if (on(x, y) && !hidden(k)) out.push([label, name]); };
  for (const q of entries(m)) add(q.x, q.y, q.k, q.label);
  m.vi.forEach((i, n) => add(i[0], i[1], m.vk[n], itemName(i[2]), itemName(i[2]))); m.hi.forEach((i, n) => add(i[0], i[1], m.hk[n], hiddenLabel(m.hk[n], itemName(i[2])), itemName(i[2])));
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

/* the dots of a map on the overworld, [kind, x, y, color, alpha], kind 0: a tile of a line of sight, 1: a dot, 3: one that becomes a frame, 2: the sign of what can be missed. Worked out once, until something changes (dirty() in view.js), then only put down again at every scale */
const dotsOf = new WeakMap();
function drawDots(v, ctx, m) {
  let l = dotsOf.get(m); if ((!l || l.turn !== v.turn) && v.hurry && v.whose.spent > v.hurry) { v.whose.coarse = true; if (!l) return; }      // this frame has made its share: until the next one the dots of before stay, or there are none yet. Only the making counts, so every frame gets further
  else if (!l || l.turn !== v.turn) { const t = performance.now(); dotsOf.set(m, l = []); drawMapOverlay({...v, dots: l, w: 1e9, h: 1e9, x: 0, y: 0}, ctx); l.turn = v.turn; ctx.globalAlpha = 1; if (v.hurry) v.whose.spent += performance.now() - t; }
  const {s} = v, c = CELL * s, half = c / 2, full = sizeAt(v, FILLED), framed = sizeAt(v, FRAMED), wide = Math.max(c, full) / 2, r = sizeAt(v, 6) / 3, far = -c; let a = 1;      // r: the white dots, 4 pixels wide from TINY on
  for (const [kind, x, y, col, alpha] of l) {
    const X = (x * CELL - v.x) * s, Y = (y * CELL - v.y) * s; if (X < far || Y < far || X > v.w || Y > v.h) continue;
    if (alpha !== a) ctx.globalAlpha = a = alpha;
    if (kind === 0) { ctx.fillStyle = col; ctx.fillRect(X, Y, c, c); }
    else if (kind === 1 || kind === 3) dot(ctx, X + half, Y + half, col, kind === 1 ? full : framed);
    else { const w = X + wide + half, q = Y + half - wide; ctx.fillStyle = '#1b1026'; ctx.fillRect(w - r, q - r, 2 * r, 2 * r); ctx.fillStyle = col; ctx.fillRect(w - r / 2, q - r / 2, r, r); }
  }
  ctx.globalAlpha = 1;
}
function drawMapOverlay(v, ctx) {
  const m = v.maps[0], c = CELL * v.s, X = x => (x * CELL - v.x) * v.s, Y = y => (y * CELL - v.y) * v.s;
  const inside = ([x, y]) => x >= 0 && y >= 0 && x < m.w * 2 && y < m.h * 2;
  const off = (x, y) => X(x) < -c || Y(y) < -c || X(x) > v.w || Y(y) > v.h, tiny = v.used && c < TINY, {dots} = v, put = (kind, x, y, col) => dots.push([kind, x, y, col, ctx.globalAlpha]);
  const dotAt = (x, y, col, frame = false) => dots ? put(frame ? 3 : 1, x, y, col) : dot(ctx, X(x) + c / 2, Y(y) + c / 2, col, sizeAt(v, frame ? FRAMED : FILLED));
  const tile = (x, y, fill, line, lw) => { if (off(x, y)) return; if (dots) return put(0, x, y, fill); ctx.fillStyle = fill; ctx.fillRect(X(x), Y(y), c, c); if (tiny) return; ctx.lineWidth = lw; ctx.strokeStyle = line; ctx.strokeRect(X(x) + lw / 2, Y(y) + lw / 2, c - lw, c - lw); };
  const lw = clamp(c / 14, 1, 3);
  const sign = (x, y, k, fill) => {
    if (off(x, y)) return; if (tiny) return dotAt(x, y, fill || SIGN[k][0]);
    tile(x, y, fill || SIGN[k][0], '#1b1026', lw); ctx.save(); ctx.translate(X(x) + c / 2, Y(y) + c / 2); ctx.scale(c / 21, c / 21);
    ctx.lineWidth = k === 'heal' ? 4 : 2.4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = SIGN[k][1]; ctx.stroke(signPath[k]); ctx.restore();
  };
  const faint = k => { ctx.globalAlpha = has(k) && !back2(k) || fateOf(k) ? .3 : 1; };
  const {trs, pm, vi, hi, xt} = shownOn(m);
  const mine = () => { const me = savedSpot(); if (me && me[0] === m && inside([me[1], me[2]])) you(ctx, X(me[1]) + c / 2, Y(me[2]) + c / 2, v.tags !== null); };
  const signs = () => {                                     // missable signs sit on the tile's corner, over whatever is drawn there, labels too (delta); white dots when tiny
    if (c < 9 && !v.used) return;
    const r = clamp(c * .3, 5, 10), put2 = (x, y, kind) => {
      if (off(x, y)) return;
      if (dots) return put(2, x, y, MARK[kind]);
      if (c < 9) { const w = X(x) + Math.max(c, 6) / 2 + c / 2, q = Y(y) + c / 2 - Math.max(c, 6) / 2; ctx.fillStyle = '#1b1026'; ctx.fillRect(w - 2, q - 2, 4, 4); ctx.fillStyle = MARK[kind]; return ctx.fillRect(w - 1, q - 1, 2, 2); }
      if (kind === 'gone' && ctx.globalAlpha === 1) v.glow.push([X(x) + c - r * .45, Y(y) + r * .45, r]);
      ctx.save(); ctx.translate(X(x) + c - r * .45, Y(y) + r * .45); ctx.scale(r / 10, r / 10); ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = 5; ctx.strokeStyle = '#1b1026'; ctx.stroke(missPath[kind][0]); ctx.fillStyle = MARK[kind]; ctx.fill(missPath[kind][0]); ctx.lineWidth = 2.8; if (kind === 'lost') ctx.strokeStyle = '#fff'; ctx.stroke(missPath[kind][1]); ctx.restore();
    };
    for (const [x, y, k, row = k] of [...vi, ...hi].map(([i, k]) => [i[0], i[1], k]).concat(xt.map(([i, k]) => [i[1], i[2], k]), [...pm, ...trs, ...m.td.filter(t => !hidden(t.k))].map(t => [t.x, t.y, t.k, rowKey(t)]), markedEvents(m).filter(e => !hidden(e.k)).map(e => [...e.at, e.k]))) { const q = markOf(m, k); if (q) { faint(row); if (q[0] === 'lost') ctx.globalAlpha = 1; put2(x, y, q[0]); } }
    ctx.globalAlpha = 1; for (const q of m.sh) if (q.mi) put2(...q.at, q.mi[0]);
  };
  if (v.pass === 'signs') return signs();
  if (!dots) { drawTrees(v, ctx, m, 0, 0); if (tiny && v.turn !== undefined) { drawDots(v, ctx, m); mine(); return; } }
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
  const box = (x, y, col) => { if (off(x, y)) return; if (tiny) return dotAt(x, y, col, true); ctx.lineWidth = lw + 1; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(X(x), Y(y), c, c); ctx.lineWidth = lw + .5; ctx.strokeStyle = col; ctx.strokeRect(X(x) + lw, Y(y) + lw, c - lw * 2, c - lw * 2); };
  const put1 = (x, y, col, k) => { faint(k); box(x, y, back2(k) ? LIME : col); };
  drawMech(ctx, m, {X, Y, c, lw, tiny, dots, off, sign, dotAt, faint});
  for (const [x, y] of clerksOf(m).values()) sign(x, y, 'shop');
  for (const t of m.td) if (!hidden(t.k)) { faint(t.k); sign(t.x, t.y, 'trade', back2(t.k) && LIME); }
  ctx.globalAlpha = 1;
  drawBalls(ctx, m, {X, Y, c, tiny, dots, off, faint});
  for (const [i, k] of vi) put1(i[0], i[1], '#5a96ff', k);
  for (const [i, k] of xt) put1(i[1], i[2], i.by ? '#ff7800' : XT[i[0]][0], k);
  for (const p of pm) put1(p.x, p.y, p.by ? '#ff7800' : PM[p.t][0], p.k);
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
  if (dots) return signs(); mine();
  ctx.globalAlpha = 1;
  if (v.pass === 'things') return;                          // see View.castNow()
  /* v.tags: the open map has its names ready; null: there are none, or they are switched off; none: the image finds the places here */
  if (v.tags !== undefined) drawTags(v, ctx, faint); else if (c >= 12) for (const q of thingNames(v, ctx, m, v.used || [])) drawThingName(ctx, q, faint);
  if (v.picked) drawPicked(v, ctx, m);
  signs();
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
const pill = (ctx, x, y, t, col, px = 12) => { const h = px + 6; ctx.font = font(px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(t).width + 10; ctx.fillStyle = '#1b1026'; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.strokeRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = col; ctx.fillText(t, x, y + .5); };
function you(ctx, x, y, said = true, px = 12) {
  ctx.globalAlpha = 1;                                      // completed trainers were drawn faint before this
  ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1b1026'; ctx.stroke();
  if (said) pill(ctx, x, y - 14 - px / 2, 'Saved here', '#fff', px);
}
function savedAt() {                                        // the same on the overworld: [map, x, y], the door where the map itself is not there
  const me = savedSpot(), e = me && (outside(me[0]) || opts.inside && me[0].rx !== undefined ? [me[0].id, me[1], me[2]] : entrance(me[0], null)), m = e && G.maps[e[0]]; return m ? [m, e[1], e[2]] : null;
}
function drawSaved(v, ctx, box) {
  const e = savedAt(), m = e && e[0];
  if (m) you(ctx, (m.rx + (e[1] + .5) * CELL - v.x) * v.s, (m.ry + (e[2] + .5) * CELL - v.y) * v.s, named(), 12 - LESS);
  if (!named() || !roamOn || !opts.on || !opts.spot || !spotOf(G.game)) return;
  const on = new Map(); for (const [n, at] of spotOf(G.game).r) { const q = placeOf(at); if (q && outside(q) && ROAMERS[n]) on.set(q, [...(on.get(q) || []), ROAMERS[n]]); }
  for (const [q, l] of on) { const b = box(q); l.forEach((t, i) => pill(ctx, b[0] + b[2] / 2, b[1] + b[3] / 2 + 20 * (i + 1), t, '#ffd23f', 12 - LESS)); }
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

/* ---------- the interiors around the outdoor maps, and the lines from each warp to where it leads ---------- */
const LINK = {faint: 'rgba(217,198,245,.3)', lit: '#ffd23f'};
/* [x, y, x, y, mark, mark or undefined], in map pixels: one line for the way there and back. A fall ends on a tile without a mark */
function linesOf() {
  if (G.lines) return G.lines; const seen = new Set(), l = G.lines = [];
  const mid = (m, c) => [m.rx + (c.reduce((a, q) => a + q[0], 0) / c.length + .5) * CELL, m.ry + (c.reduce((a, q) => a + q[1], 0) / c.length + .5) * CELL];
  for (const m of G.list) if (m.rx !== undefined) for (const k of m.m) if (k.k !== 'edge' && k.c.length) for (const [id, x, y] of k.d) {
    const o = G.maps[id]; if (o === m || o.rx === undefined || x === null || x === undefined) continue;
    const at = o.m.filter(q => q.k !== 'edge' && q.c.some(c => c[0] === x && c[1] === y)), back = at.find(q => q.d.some(d => d[0] === m.id)) || at[0];
    const key = [`${m.id}.${m.m.indexOf(k)}`, back ? `${id}.${o.m.indexOf(back)}` : `${id}:${x},${y}`].sort().join(); if (seen.has(key)) continue; seen.add(key);
    l.push([...mid(m, k.c), ...mid(o, back ? back.c : [[x, y]]), k, back]);
  }
  return l;
}
/* the same for the warps of a map that lead to the map itself, from its own corner: under the mouse on an open map too (delta) */
function selfLines(m) {
  if (m.self) return m.self; const l = m.self = [], mid = c => [0, 1].map(i => (c.reduce((a, q) => a + q[i], 0) / c.length + .5) * CELL);
  for (const k of m.m) if (k.k !== 'edge' && k.c.length) for (const [id, x, y] of k.d) {
    if (id !== m.id || x === null || x === undefined) continue;
    const to = m.m.find(q => q !== k && q.k !== 'edge' && q.c.some(c => c[0] === x && c[1] === y)); if (l.some(q => q[4] === to && q[5] === k)) continue;
    l.push([...mid(k.c), ...mid(to ? to.c : [[x, y]]), k, to]);
  }
  return l;
}
/* does this line touch the box? */
function crosses([ax, ay, bx, by], x0, y0, x1, y1) {
  let a = 0, b = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, x0, x1], [ay, by - ay, y0, y1]]) {
    if (!d) { if (p < lo || p > hi) return false; continue; }
    const q = (lo - p) / d, r = (hi - p) / d; a = Math.max(a, Math.min(q, r)); b = Math.min(b, Math.max(q, r)); if (a > b) return false;
  }
  return true;
}
/* the outlines of the interiors and the frames around the blocks, on whole canvas pixels: sharp, and quick to fill. k: canvas pixels per map pixel */
function drawEdges(ctx, maps, k, x0, y0, W, H, d) {
  const t = Math.max(1, Math.floor(d)), edge = (x, y, w, h) => {
    const l = Math.round((x - x0) * k) - t, u = Math.round((y - y0) * k) - t, r = Math.round((x + w - x0) * k), b = Math.round((y + h - y0) * k); if (l > W || u > H || r < 0 || b < 0) return;
    ctx.fillRect(l, u, r - l + t, t); ctx.fillRect(l, b, r - l + t, t); ctx.fillRect(l, u + t, t, b - u - t); ctx.fillRect(r, u + t, t, b - u - t);
  };
  ctx.fillStyle = '#b9a3d6'; for (const m of maps) if (!m.out) edge(m.rx, m.ry, m.pw, m.ph);
  ctx.fillStyle = '#ffd23f88'; for (const [x, y, w, h] of G.frames) edge(x - 14, y - 14, w + 28, h + 28);
}
function drawRooms(v, ctx) {
  const {s, d} = v; if (levelOf(s * d) < 3) { ctx.save(); ctx.scale(1 / d, 1 / d); drawEdges(ctx, v.maps, s * d, v.x, v.y, v.w * d, v.h * d, d); ctx.restore(); }      // further out they are part of world() in view.js
}
function drawInside(v, ctx) {
  const {s} = v, X = v.x + v.w / s, Y = v.y + v.h / s;
  if (!opts.lines || !layered()) return;                                 // only these: the yellow ones under the mouse are always there (delta)
  ctx.lineWidth = clamp(3 * s, .6, 1.5); ctx.strokeStyle = LINK.faint; for (const l of linesOf()) if (crosses(l, v.x, v.y, X, Y)) { ctx.beginPath(); ctx.moveTo((l[0] - v.x) * s, (l[1] - v.y) * s); ctx.lineTo((l[2] - v.x) * s, (l[3] - v.y) * s); ctx.stroke(); }
}
/* the lines of the one warp under the mouse, never those of a whole place (delta) */
function drawLit(v, ctx, k) {
  const m = G.maps[k.from], o = v.o.region, x0 = o ? m.rx : 0, y0 = o ? m.ry : 0, own = selfLines(m).map(q => [q[0] + x0, q[1] + y0, q[2] + x0, q[3] + y0, q[4], q[5]]);
  const l = [...(!o ? [] : opts.inside ? linesOf() : G.inset ? tiesOf() : []), ...own].filter(q => q[4] === k || q[5] === k).map(q => [(q[0] - v.x) * v.s, (q[1] - v.y) * v.s, (q[2] - v.x) * v.s, (q[3] - v.y) * v.s]); ctx.save(); ctx.lineCap = 'round';
  for (const [w, col] of [[5, '#1b1026'], [3, LINK.lit]]) { ctx.lineWidth = w; ctx.strokeStyle = ctx.fillStyle = col; for (const [a, b, c, d] of l) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); for (const [x, y] of [[a, b], [c, d]]) ctx.fillRect(x - w / 2 - 2.5, y - w / 2 - 2.5, w + 5, w + 5); } }
  ctx.restore();
}
/* behind an open map: grid paper that stays where it is while the map moves (delta) */
function drawPaper(v, ctx) {
  const {width: w, height: h} = ctx.canvas, step = Math.round(20 * v.d); ctx.fillStyle = '#0a080d'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1d1826'; for (let x = step; x < w; x += step) ctx.fillRect(x, 0, 1, h); for (let y = step; y < h; y += step) ctx.fillRect(0, y, w, 1);
}

/* with the interiors off: outdoor maps with no walkable edge sit in a free spot, tied by dashed lines from their warps to the doors one comes out of, the shortest ways through the interiors between (delta). Like linesOf() */
function tiesOf() {
  if (G.ties) return G.ties; const out = G.ties = [], put = (m, k) => { const [x, y] = [0, 1].map(i => k.c.reduce((a, q) => a + q[i], 0) / k.c.length + .5); return [m.rx + x * CELL, m.ry + y * CELL]; };
  for (const id in G.inset) {
    const m = G.maps[id], l = []; let best = 1e9;
    for (const k of m.m) if (k.k !== 'edge' && k.c.length) {
      const seen = new Set([m.id]); let now = k.d;
      for (let n = 0; now.length && n <= best; n++) {
        const next = [];
        for (const [to, x, y] of now) {
          const o = G.maps[to]; if (!o || seen.has(to)) continue;
          if (o.out) { const door = to in G.inset ? null : o.m.find(q => q.k !== 'edge' && q.c.some(c => c[0] === x && c[1] === y)); if (door) { best = n; l.push([n, ...put(m, k), ...put(o, door), k, door]); } continue; }
          seen.add(to); for (const q of o.m) next.push(...q.d);
        }
        now = next;
      }
    }
    /* every warp with a door of its own as long as there are some, the way that makes all lines together shortest (delta: one line from each). Then each door or warp left over with the nearest */
    const far = q => Math.hypot(q[1] - q[3], q[2] - q[4]), ways = l.filter(q => q[0] === best).sort((a, b) => far(a) - far(b)), used = new Set(), mine = [];
    const froms = [...new Set(ways.map(q => q[5]))]; let top = null; const pair = (i, got, sum) => { if (i === froms.length) { if (!top || got.length > top[0].length || got.length === top[0].length && sum < top[1]) top = [got, sum]; return; } for (const q of ways) if (q[5] === froms[i] && !got.some(p => p[6] === q[6])) pair(i + 1, [...got, q], sum + far(q)); pair(i + 1, got, sum); };
    pair(0, [], 0); for (const q of top ? top[0] : []) { used.add(q[5]).add(q[6]); mine.push(q); }
    for (const i of [6, 5]) for (const q of ways) if (!used.has(q[i])) { used.add(q[5]).add(q[6]); if (!mine.includes(q)) mine.push(q); }
    out.push(...mine.map(q => q.slice(1)));
  }
  return out;
}
function drawInsets(v, ctx, box) {
  ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#b9a3d6';
  if (opts.lines && layered()) for (const [w, col] of [[5, '#1b1026'], [2, '#e6d6ff']]) { ctx.lineWidth = w; ctx.strokeStyle = col; for (const [a, b, c, d] of tiesOf()) { ctx.beginPath(); ctx.moveTo((a - v.x) * v.s, (b - v.y) * v.s); ctx.lineTo((c - v.x) * v.s, (d - v.y) * v.s); ctx.stroke(); } }
  ctx.lineWidth = 2; ctx.strokeStyle = '#b9a3d6';
  for (const a in G.inset) { const p = box(G.maps[a]); ctx.strokeRect(p[0] - 3, p[1] - 3, p[2] + 6, p[3] + 6); }
  ctx.restore();
}

/* ---------- a flight to another scale: everything is placed once (delta) ----------
   The buttons (whole map, + and -), the keys and a jump to a map know from the start where they end. The names and what stands on the maps are worked out there and then for that end, once, and until it is reached they are only moved: no names, dots or
   frames for the scales on the way, which nobody sees for longer than two frames. Pinch, wheel and what they settle to stay as they are (heldTags()), and so does a flight that does not change the scale.
   Names keep their size on the screen and stay at their place on the map. One that is there before and after goes from its old place to the new one, the others change over. Close together at first (zooming in) they come only when there is room; zooming out
   they come at once and the old ones, which run into each other, go before the scale is half. Things are two pictures, of the start and of the end, stretched; the one of the end comes in when it is less than 4 times too large or small and is alone from 1.5 on; the one of the start
   goes at the latest between 2 and 4 times its size, or dots would swell to blurred blots.
   The last frame takes the names as they were placed and paints the things as ever: nothing in it can differ from the same view at rest. A finger or the wheel ends the flight (stop()), and the next frame places everything for where the view is then.
   v.cast: {a: its flight, f: this view where it ends, from: the names of the start, to: those of the end, null until they are placed, old, new: the pictures, tags, turn, G, w, h, d, last: what the last frame showed, at: where} */
const CAST = {far: 4, near: 1.5, brim: .1, most: 8e6, ms: 5}, eased = (far, near, r) => r <= near ? 1 : clamp(Math.log(far / r) / Math.log(far / near), 0, 1), least2 = (a, b) => a + clamp(b - a, -1, .34);
Object.assign(View.prototype, {
  /* this view at the end of a flight, as center() will leave it */
  landing([x, y, s, fit]) {
    const none = () => {}, f = Object.assign(Object.create(this), {o: {...this.o, moved: null}, anim: null, easing: null, cast: null, landed: null, slides: null, slack: this.slack && {...this.slack}, dirty: none, dropTiles: none}); f.center(x, y, s, fit); return f;
  },
  castNow(now) {
    const a = this.anim, c = this.cast, on = !!(a && a.to && this.dressed() && Math.abs(a.s / a.from.s - 1) > 1e-6);
    if (c && on && c.a === a && c.turn === this.turnOf && c.G === G && c.maps === this.maps && c.w === this.w && c.h === this.h && c.d === this.d) { this.castWork(c, now); return c; }
    const was = c && this.castEnd(c, on && c.G === G && (this.o.region || c.maps === this.maps)); if (!on) return null;
    const f = this.landing(a.to), s0 = c ? this.s : a.from.s, n = this.cast = {a, f, turn: this.turnOf, G, maps: this.maps, w: this.w, h: this.h, d: this.d, t: now - 16, s0, s: f.s, far: clamp(Math.max(f.s / s0, s0 / f.s), 1.0001, CAST.far), inn: f.s > s0, names: 0, things: 0, from: this.castFrom(), to: null, old: was || this.castKept(c ? this : Object.assign(Object.create(this), a.from)) || this.castPicture(c ? this : Object.assign(Object.create(this), a.from), c || a.from.s < f.s ? 0 : .1), new: null, tags: {by: new Map(), late: false, places: [], m: this.o.region ? undefined : this.maps[0].m}, last: null, at: null};
    this.rough = false; this.shown = new Map(); this.wash = null; this.castWork(n, now, !was); return n;
  },
  /* the names of the frame before, each with its place on the map */
  castFrom() {
    const w = this.fades, l = []; if (!w || w.of !== (this.o.region ? G : this.maps)) return l;
    for (const [key, e] of w.by) for (const o of [e, ...e.old]) if (o.a > .02) l.push({kind: e.kind, key, q: o.q, a: o.a, s: w.s, ...e.kind === 'places' ? this.castPin(o.q, w) : {x: e.x, y: e.y}}); return l;
  },
  /* where the name of a place belongs: a spot of the map under its middle, and so many pixels below that */
  castPin(q, v) { const down = q.cy - (q.m.ry - v.y) * v.s, off = Math.min(down, q.h / 2 + 6); return {x: v.x + q.cx / v.s, y: q.m.ry + (down - off) / v.s, off}; },
  /* places and paints what the end needs, a few ms in every frame: nearly always all names in the first one, they are prepared (nextNames()). first: this frame has painted the start already */
  castWork(c, now, first = false) {
    const {f} = c, t0 = performance.now(), r = Math.max(this.s / c.s, c.s / this.s), near = Math.min(CAST.near, c.far ** .5), soon = r < c.far * .97, ms = soon ? CAST.ms * 2 : CAST.ms;
    if (!c.to) {
      const tags = this.o.region || opts.labels ? regionTags(f, ms) : null; if (tags) Object.assign(tags, {s: f.s, x: f.x, y: f.y, w: f.w, h: f.h, d: f.d, G, layers: !this.o.region || opts.names && layered(), m: this.o.region ? undefined : this.maps[0].m, places: []}); c.tags = tags; f.tags = tags;
      if (!tags || !tags.late || r < near) {                 // not all are there although they are wanted now: the rest comes at the end
        const {ctx} = this, top = this.pad()[0], places = this.o.region && opts.names ? placeNames(f, ctx, 0, top) : [], words = !tags ? {things: [], exits: []} : this.o.region ? slideNames(f, wordsHere(f), places, top, true) : dodge(f, wordsHere(f), true), had = new Map(), l = c.to = []; if (tags) tags.places = places; for (const q of places) q.key = q.m;
        for (const q of c.from) { const p = had.get(q.key); if (!p || q.a > p.a) had.set(q.key, q); }
        for (const kind of ['things', 'exits', 'places']) for (const q of kind === 'places' ? places : words[kind]) { const [a, b] = kind === 'places' ? [0, 0] : anchorOf(q), e = {kind, key: q.key, q, s: f.s, was: had.get(q.key) || null, ...kind === 'places' ? this.castPin(q, f) : {x: f.x + a / f.s, y: f.y + b / f.s}}; if (e.was) { e.was.to = e; e.same = kind === 'places' ? sameText(e.was.q, q) : e.was.q.a ? e.was.q.l.join('\n') === q.l.join('\n') : true; } l.push(e); }
        c.done = tags && tags.late ? null : {places, ...words};
      }
    }
    if (c.to && !first) { if (!c.new) c.new = this.castKept(f) || this.castPicture(f, c.inn ? clamp((Math.sqrt(CAST.most / (this.c.width * this.c.height)) - 1) / 2, 0, CAST.brim) : .05, true); if (c.new.work) { while (c.new.work && performance.now() - t0 < ms) this.castPaint(c.new); if (!COPIES) c.new.warm = !c.new.work; } else if (!c.new.warm) { warm(c.new.c); c.new.warm = true; } }
    /* how far the end has taken over. Never at once, should it be late */
    const all = eased(c.far, near, r), room = c.new && c.inn ? Math.min(near, 1 + 1.9 * c.new.brim) : near; c.names = c.to ? least2(c.names, c.inn ? all : Math.max(all, clamp((now - c.t) / FADE, 0, 1))) : 0; c.things = c.new && !c.new.work && c.new.warm ? least2(c.things, eased(c.far, room, r)) : 0;
    c.gone = 1 - c.names; if (!c.inn) c.gone = Math.min(c.gone, clamp(1 - Math.log2(c.s0 / this.s), 0, 1));
  },
  /* a see-through picture of what stands on the maps as v sees it, and brim times the window more on each side. A finished layer (onVeils()) will do. later: castPaint() goes on with it */
  castPicture(v, brim, later = false) {
    const {d} = this, k = v.s * d, veil = this.o.region && this.veils && this.veils.find(q => Math.abs(q.k / k - 1) < 1e-6 && this.fits.call(v, q, k)); if (veil) return {...veil, veil, brim: .1, work: null};
    const W = this.c.width, H = this.c.height, X = Math.round(W * brim), Y = Math.round(H * brim), far = this.far(), glow = [], q = {k, x: v.x - X / k, y: v.y - Y / k, w: W + 2 * X, h: H + 2 * Y, brim, glow, veil: null, signs: null, warm: false, pen: [this.ctx.lineJoin, this.ctx.lineCap], turn: this.turnOf, G, W, H}, sheet = () => { const c = document.createElement('canvas'); c.width = q.w; c.height = q.h; const x = c.getContext('2d'); x.lineJoin = this.ctx.lineJoin; x.lineCap = this.ctx.lineCap; x.setTransform(d, 0, 0, d, 0, 0); return x; };
    const see = more => Object.assign(Object.create(this), {far: () => far, x: q.x, y: q.y, s: v.s, w: q.w / d, h: q.h / d, glow, ...more}); q.ctx = sheet(); q.c = q.ctx.canvas;
    if (this.o.region) q.work = regionWork(see({}), q.ctx); else q.work = function* () {
      const tags = opts.labels ? {} : null, e = see({tags, pass: 'things'}); drawLoops(e, q.ctx); drawMapOverlay(e, q.ctx); if (signedAt(this.maps[0]).length) { yield 0; q.signs = sheet(); drawMapOverlay(see({tags, pass: 'signs'}), q.signs); }      // these lie over the names
    }.call(this);
    if (!later) while (q.work) this.castPaint(q); return q;
  },
  castPaint(q) { if (q.work.next().done) { q.work = null; q.glow = q.glow.map(([x, y, r]) => [q.x + x * this.d / q.k, q.y + y * this.d / q.k, r]); } },
  castLay(ctx, q, k, a, c = q.c) { if (!q || a <= 0 || !c || c.width < 2) return; const r = k / q.k; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = a; ctx.drawImage(c, (q.x - this.x) * k, (q.y - this.y) * k, q.w * r, q.h * r); ctx.globalAlpha = 1; },
  /* both pictures, the end over the start: at 2 - 2n the start goes later than the end comes, so what both have never gets pale */
  castBoth(ctx, c, k, signs) { const n = c.things; for (const [q, a] of [[c.old, Math.min(1, 2 - 2 * n) * (c.inn ? eased(CAST.far, 2, k / c.old.k) : 1)], [c.new, n]]) if (q && (!signs || q.signs)) this.castLay(ctx, q, k, a, signs ? q.signs.canvas : q.c); },
  castThings(c, ctx, k) {
    c.at = {x: this.x, y: this.y, s: this.s};
    this.paint(ctx, 0, 0, () => {
      if (G.between && G.between.size && (!this.o.region || layered())) { ctx.setTransform(this.d, 0, 0, this.d, 0, 0); drawBetween(this, ctx); }      // FireRed: they are part of the ground and move with it
      for (const q of [c.old, c.new]) if (q && q.veil && this.touch) this.touch(q.veil);
      this.castBoth(ctx, c, k, false); const top = c.things > .5 ? c.new : c.old, [x, y, s] = [this.x, this.y, this.s * CELL];
      for (const [a, b, r] of top.glow) { const X = (a - x) * this.s, Y = (b - y) * this.s; if (X > -s && Y > -s && X < this.w + s && Y < this.h + s) this.glow.push([X, Y, r * k / top.k]); }
      if (!this.o.region) { ctx.setTransform(this.d, 0, 0, this.d, 0, 0); ctx.imageSmoothingEnabled = false; this.castNames(c, ctx); if (this.picked) drawPicked(this, ctx); this.castBoth(ctx, c, k, true); }
    });
  },
  /* the names of a frame: only sums, nothing is measured, and none looks at another */
  castNames(c, ctx) {
    const {x, y, s, w, h} = this, top = this.pad()[0], n = c.names, live = {things: [], exits: [], places: []}, gone = {things: [], exits: [], places: []}, seen = (cx, cy, W, H) => cx + W / 2 > 0 && cy + H / 2 > 0 && cx - W / 2 < w && cy - H / 2 < h;
    const size = (a, b) => n >= 1 ? b : Math.round((a + (b - a) * n) * 2) / 2, pinned = e => [(e.x - x) * s, (e.y - y) * s + e.off];      // half pixels: the browser keeps the letters of a size
    /* as placeName() puts it: over the middle of what the window shows of its map. For a name of the start and the end: it is right at both, and never leaves the window in between */
    const between = q => { const X = (q.m.rx - x) * s, Y = (q.m.ry - y) * s, x0 = Math.max(X, 0), y0 = Math.max(Y, top), x1 = Math.min(X + q.m.pw * s, w); return x1 < x0 || Y + q.m.ph * s < y0 || y0 > h ? null : [clamp((x0 + x1) / 2, q.w / 2 + 2, w - q.w / 2 - 2), y0 + q.h / 2 + (q.m.out ? clamp((q.m.ph * s - q.h) / 2, 0, 6) : 0)]; };
    const sized = (q, px) => px === q.px ? {...q} : {...q, px, w: 8 + (q.w - 8) * px / q.px, w0: q.w0 * px / q.px, h: px + 5};
    const word = (e, by) => { const q = nameMoved(e.q, (e.x - x) * s, (e.y - y) * s, e.s, s), [a, b, X, Y] = nameBox(q); return seen((a + X) / 2, (b + Y) / 2, X - a, Y - b) || by ? q : null; };
    const shift = (q, a, b) => q.a ? {...q, X: q.X + a, Y: q.Y + b, a: [q.a[0] + a, q.a[1] + b, q.a[2] + a, q.a[3] + b]} : {...q, x: q.x + a, y: q.y + b};
    for (const e of c.to || []) {
      const {kind, was, same, key} = e; let q, fade = was && same ? was.a + (1 - was.a) * n : n; if (fade < .004) continue;
      if (kind === 'places') { const px = was ? size(was.q.px, e.q.px) : e.q.px; q = sized(e.q, px); const at = was ? between(q) : pinned(e); if (!at || !seen(...at, q.w, q.h)) continue; [q.cx, q.cy] = at; }
      else { q = word(e, was && same); if (!q) continue; if (was && same && n < 1) { const p = word(was, true), [a, b, X, Y] = nameBox(p), [A, B, U, V] = nameBox(q); q = nameIn(shift(q, ((a + X) - (A + U)) / 2 * (1 - n), ((b + Y) - (B + V)) / 2 * (1 - n)), size(p.px, q.px)); if (p.px !== q.px) q.far = e.q.far; } }
      live[kind].push(Object.assign(q, {key, fade}));
    }
    for (const e of c.from) {
      const {kind, key, to} = e; if (to && to.was === e && (to.same || kind === 'places')) { if (to.same) continue; const q = sized(e.q, size(e.q.px, to.q.px)), at = between(q); if (at && n < 1) { [q.cx, q.cy] = at; gone.places.push(Object.assign(q, {key, fade: e.a * (1 - n)})); } continue; }
      const fade = e.a * c.gone; if (fade < .004) continue; let q; if (kind === 'places') { const at = pinned(e); if (!seen(...at, e.q.w, e.q.h)) continue; q = {...e.q, cx: at[0], cy: at[1]}; } else if (!(q = word(e))) continue; gone[kind].push(Object.assign(q, {key, fade}));
    }
    c.last = {live, gone}; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; drawWords(ctx, live, gone, faintOn(ctx)); if (!this.o.region) return;
    const old = new Map(), both = new Set(live.places.map(q => q.key)); for (const q of gone.places) { const {to} = c.from.find(e => e.key === q.key && e.kind === 'places'); if (to && !to.same && both.has(q.key)) { old.set(q.key, [...(old.get(q.key) || []), q]); } else drawPlace(ctx, [q]); }
    for (const q of live.places) { const l = old.get(q.key); drawPlace(ctx, l ? [...l, q] : [q]); } ctx.globalAlpha = 1; drawSaved(this, ctx, m => [(m.rx - x) * s, (m.ry - y) * s, m.pw * s, m.ph * s]);
  },
  /* the flight is over, or something has come in between: what was shown goes on from there, as any name that changes (fadeNames()). At its end the names are taken as they are. on: another flight follows, it begins with the picture of now */
  castEnd(c, on) {
    const {f, last, at} = c, there = !on && c.done && c.names === 1 && c.turn === this.turnOf && c.G === G && c.maps === this.maps && Math.abs(f.s / this.s - 1) < 1e-9 && Math.hypot(f.x - this.x, f.y - this.y) * f.s < 1e-6 && f.w === this.w && f.h === this.h; let flat = null; this.cast = null;
    if (there) { this.fades = null; if (this.o.region) this.landed = c.done; this.slides = f.slides; this.tags = null; }
    else if (last) {
      const by = new Map(); for (const [l, out] of [[last.live, false], [last.gone, true]]) for (const kind in l) for (const q of l[kind]) { const [a, b] = kind === 'places' ? [0, 0] : anchorOf(q), e = by.get(q.key), n = {a: q.fade, out, kind, q, x: at.x + a / at.s, y: at.y + b / at.s, old: []}; if (!e) by.set(q.key, n); else if (n.a > e.a) by.set(q.key, {...n, out: false, old: [...e.old, {q: e.q, a: e.a}]}); else e.old.push({q, a: q.fade}); }
      this.fades = {of: this.o.region ? c.G : c.maps, t: this.time - 16, ...at, w: c.w, h: c.h, d: c.d, by, start: false}; this.slides = null; this.landed = null;
      if (on) { const v = Object.assign(Object.create(this), at), k = at.s * c.d, make = signs => { const e = document.createElement('canvas'); e.width = this.c.width; e.height = this.c.height; const x = e.getContext('2d'); v.castBoth(x, c, k, signs); return x; }, ctx = make(false), top = c.things > .5 ? c.new : c.old; flat = {k, x: at.x, y: at.y, w: this.c.width, h: this.c.height, brim: 0, ctx, c: ctx.canvas, signs: c.old.signs || c.new && c.new.signs ? make(true) : null, glow: top.glow.map(([x, y, r]) => [x, y, r * k / top.k]), veil: null, work: null}; }
    }
    if (c.new && !c.new.work) ['lineJoin', 'lineCap'].forEach((n, i) => { if (c.new.ctx[n] !== c.new.pen[i]) this.ctx[n] = c.new.ctx[n]; });      // the pen as painting there leaves it: corners of the next outlines depend on it
    for (const q of [c.old, c.new]) if (q && !q.veil && !this.castKeep(q)) this.castDrop(q); return flat;
  },
  /* Finished pictures of the overworld stay for the next flight, four at most: the one where the last flight ended is the start of the next. They are good until something changes (dirty()) */
  castDrop(q) { for (const x of [q.ctx, q.signs]) if (x) x.canvas.width = x.canvas.height = 0; },
  castSound(q) { return !!q.pen && q.turn === this.turnOf && q.G === G && q.W === this.c.width && q.H === this.c.height; },
  castKeep(q) { if (!this.o.region || q.work || !this.castSound(q)) return false; this.pics = [q, ...(this.pics || []).filter(p => p !== q)]; for (const p of this.pics.splice(4)) this.castDrop(p); return true; },
  /* how far such a picture reaches over the window of this view on the side where it is least, as a part of the window; below 0: it does not cover it */
  castRoom(q, v) { const k = v.s * this.d, x = (v.x - q.x) * k, y = (v.y - q.y) * k; return !this.castSound(q) || Math.abs(q.k / k - 1) > 1e-6 ? -1 : Math.min(x / q.W, y / q.H, (q.w - q.W - x) / q.W, (q.h - q.H - y) / q.H); },
  castKept(v) { const q = this.o.region && (this.pics || []).find(q => !q.work && this.castRoom(q, v) > -.002); if (!q) return null; this.pics = this.pics.filter(p => p !== q); q.brim = Math.max(0, this.castRoom(q, v)); return q; },
  /* on a phone, when nothing has happened for a while: the pictures of here and of one step closer and further out, so that a tap on + or - finds them. Some ms each time, and what the first copy costs by itself */
  nextPictures(k) {
    this.pics = (this.pics || []).filter(q => this.castSound(q) || this.castDrop(q)); if (!this.o.region || mouse.matches || calm.matches || G.between || !this.dressed() || this.c.width * this.c.height > 1.5e6) return [];
    const [x, y] = this.mid(), near = [stepUp(k), stepDown(k)].map(n => this.landing([x, y, n / this.d, false])).filter(v => Math.abs(v.s / this.s - 1) > 1e-6), l = [this, ...near];
    return l.flatMap(v => { let q = null; return [() => {
      if (this.pts.size) return true; q = q || this.pics.find(q => this.castRoom(q, v) > -.002); if (!q) { q = this.castPicture(v, CAST.brim, true); this.pics = [q, ...this.pics]; for (const p of this.pics.splice(4)) this.castDrop(p); }
      const t = performance.now(); while (q.work && performance.now() - t < 3) this.castPaint(q); return !q.work;
    }, () => { if (q && !q.work && !q.warm) { warm(q.c); q.warm = true; } return true; }]; });
  },
});
