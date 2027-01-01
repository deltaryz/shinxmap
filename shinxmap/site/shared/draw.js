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
/* one string for each size and weight, kept: a new one in every frame is garbage, and the browser compares it letter by letter. In between two zoom steps there can be many sizes: no more than 200 */
const fonts = {600: new Map(), 700: new Map()}, font = (px, w = 700) => { const l = fonts[w]; if (!l) return `${w} ${px}px Grotesk, Inter, sans-serif`; let f = l.get(px); if (!f) { if (l.size > 200) l.clear(); l.set(px, f = `${w} ${px}px Grotesk, Inter, sans-serif`); } return f; };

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
function drawThingName(ctx, {x, y, w, h, text, k, bg, fade = 1}, faint) { faint(k); if (fade < 1) ctx.globalAlpha *= fade; ctx.fillStyle = back2(k) ? LIME : bg; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = back2(k) ? '#1b1026' : '#fff'; ctx.fillText(text, x + HAIR, y + .5 + HAIR); ctx.globalAlpha = 1; }
/* A browser puts letters on whole or quarter pixels. Sums like ours often end right between two of them, and then the last digit decides, another one in every frame of a drag: the letters jumped to and fro in their box. This much further, and it is always the same side. Four times what single precision loses in a phone's window; more would move letters at rest that lie close to such a spot */
const HAIR = 1 / 8192;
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
function farExits(ctx, list) {
  for (let k = 0; k < 2; k++) for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.far) continue; const {a, b} = q; ctx.globalAlpha = q.fade ?? 1; ctx.lineWidth = k ? 1.5 : 4; ctx.strokeStyle = k ? KIND[q.k.k] : '#1b1026'; ctx.beginPath(); ctx.moveTo(clamp(q.X, b[0], b[2]), clamp(q.Y, b[1], b[3])); ctx.lineTo(clamp(q.mx, a[0], a[2]), clamp(q.my, a[1], a[3])); ctx.stroke(); }
}
function inkExit(ctx, q, px) { const {a, l} = q; ctx.font = font(px, 600); ctx.globalAlpha = q.fade ?? 1; ctx.fillStyle = '#1b1026'; ctx.fillRect(a[0], a[1], a[2] - a[0], a[3] - a[1]); ctx.fillStyle = KIND[q.k.k]; for (let t = 0; t < l.length; t++) ctx.fillText(l[t], q.X + HAIR, a[1] + 3 + px / 2 + t * (px + 2) + HAIR); ctx.globalAlpha = 1; }
function drawExitNames(ctx, list) {
  if (!list.length) return; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; farExits(ctx, list); for (let i = 0; i < list.length; i++) inkExit(ctx, list[i], list[0].px);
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
/* The first time letters are drawn in a size the browser has to make them, an iPhone somewhere behind our script. So names that a zoom will bring are written once beforehand, out of sight, while nothing moves: a few at a time, each line once (View.nextNames()). Large enough a canvas to be painted by the same part of the browser as the map. l: [text, size, weight, color]; gives 0 while there is more to write: the rest in the next bite, whatever this one took of our time; true when all are done */
const inked = new Set(); let inkPad = null;
function inkSome(l, d) {
  const now = []; while (l.length && now.length < 6) { const q = l.shift(), key = q.slice(0, 3).join('|') + '|' + d; if (!inked.has(key)) { inked.add(key); now.push(q); } } if (!now.length) return true;
  if (!inkPad) { const c = document.createElement('canvas'); c.width = 512; c.height = 160; inkPad = c.getContext('2d'); } const ctx = inkPad; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  now.forEach(([text, px, weight, col], i) => { const y = 12 + i * 20; ctx.fillStyle = '#1b1026'; ctx.fillRect(0, y - 10, 512, 20); ctx.fillStyle = col; ctx.font = font(px, weight); ctx.fillText(text, 512 / d / 2, y); }); warm(ctx.canvas); return 0;
}
/* what is written on a map at the zoom step s */
function inksOf(m, s) {
  const q = (tagStore2.get(m.m) || new Map()).get(s); return [[placeText(m, true), restSize(m, s), 700, isTown(m) ? '#ffd23f' : '#f3eaff'], ...q ? [...q.exits.flatMap(e => e.l.map(t => [t, e.px, 600, KIND[e.k.k]])), ...q.things.map(t => [t.text, t.px, 600, '#fff'])] : []];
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
/* ---------- the names of a moving frame ----------
   While the map only moves, every name keeps its place on it. So each has one record for good, and a frame writes its place into that: no new lists, objects or strings, of which there were 0.8 MB in every frame of a drag, and their collector came at any moment.
   The records look as wordsHere() gives them. One that has to slide out of the way gets a copy (slideNames()). Only for the overworld itself, in draw(): every other view (a flight's end, a part, over()) still makes its own */
const boxesOf = v => { let b = v.boxes; if (!b || b.maps !== v.maps) { b = v.boxes = {maps: v.maps, n: v.maps.length, at: new Float64Array(v.maps.length * 4), here: new Int32Array(v.maps.length), count: 0}; v.maps.forEach((m, i) => { b.at[i * 4] = m.rx; b.at[i * 4 + 1] = m.ry; b.at[i * 4 + 2] = m.pw; b.at[i * 4 + 3] = m.ph; }); } return b; };
/* which maps are in the window, as inWindow() has it: their numbers in b.here, b.count of them */
function mapsIn(v) {
  const b = boxesOf(v), {at, here, n} = b, {x, y, s, w, h} = v; let c = 0; for (let i = 0, j = 0; i < n; i++, j += 4) { const X = (at[j] - x) * s, Y = (at[j + 1] - y) * s; if (X <= w && Y <= h && X + at[j + 2] * s >= 0 && Y + at[j + 3] * s >= 0) here[c++] = i; } b.count = c; return b;
}
function sameMaps(v, by) { const b = mapsIn(v); if (b.count !== by.size) return false; for (let i = 0; i < b.count; i++) if (!by.has(v.maps[b.here[i]])) return false; return true; }
const recordsOf = (m, q) => q.live || (q.live = {px: wordSize(CELL * q.s, q.less), things: q.things.map(t => ({...t, px: wordSize(CELL * q.s, q.less), at: [0, 0], of: t, key: thingKey(m, {of: t, k: t.k, text: t.text}, q.s), fade: 1, wait: false, rec: true, side: 0})), exits: q.exits.map(t => ({...t, a: [0, 0, 0, 0], b: [0, 0, 0, 0], px: wordSize(CELL * q.s, q.less), of: t, key: t.k, fade: 1, wait: false, rec: true, side: 0}))});
const steadyOn = (v, now) => now !== undefined && !!v.o.region && !!v.tags && !v.tags.held && v.tags.steady === v.turnOf && v.tags.s === v.s && v.tags.maps === v.maps && !v.tags.late;
function wordsSteady(v) {
  const {flat} = v.tags, {s, d, w, h} = v, W = v.words || (v.words = {things: [], exits: []}), {things, exits} = W; let nt = 0, ne = 0;
  for (let j = 0; j < flat.length; j += 2) {
    const m = flat[j], r = recordsOf(m, flat[j + 1]), ox = -(v.x - m.rx) * s, oy = -(v.y - m.ry) * s, dx = Math.round(ox * d) / d, dy = Math.round(oy * d) / d;
    for (let i = 0; i < r.exits.length; i++) {
      const e = r.exits[i], q = e.of, {a, b} = q, x0 = a[0] + dx, y0 = a[1] + dy, x1 = a[2] + dx, y1 = a[3] + dy, mx = q.mx + dx, my = q.my + dy, hx = (b[2] - b[0]) / 2, hy = (b[3] - b[1]) / 2;
      if (q.far ? Math.max(x1, mx + hx) > 0 && Math.max(y1, my + hy) > 0 && Math.min(x0, mx - hx) < w && Math.min(y0, my - hy) < h : x1 > 0 && y1 > 0 && x0 < w && y0 < h) { const A = e.a, B = e.b; A[0] = x0; A[1] = y0; A[2] = x1; A[3] = y1; B[0] = mx - hx; B[1] = my - hy; B[2] = mx + hx; B[3] = my + hy; e.X = q.X + dx; e.Y = q.Y + dy; e.mx = mx; e.my = my; exits[ne++] = e; }
      else if (slate.on && x1 > -INKNEAR && y1 > -INKNEAR && x0 < w + INKNEAR && y0 < h + INKNEAR && !inkHas(q)) inkWant(q, e.px);
    }
    for (let i = 0; i < r.things.length; i++) { const e = r.things[i], q = e.of, x = q.x + dx, y = q.y + dy; if (x + q.w / 2 > 0 && y + q.h / 2 > 0 && x - q.w / 2 < w && y - q.h / 2 < h) { e.x = x; e.y = y; e.at[0] = q.at[0] + dx; e.at[1] = q.at[1] + dy; things[nt++] = e; } else if (slate.on && x + q.w / 2 > -INKNEAR && y + q.h / 2 > -INKNEAR && x - q.w / 2 < w + INKNEAR && y - q.h / 2 < h + INKNEAR && !inkHas(q)) inkWant(q, e.px); }
  }
  things.length = nt; exits.length = ne; return W;
}
/* the names of the places, as placeNames(): what does not depend on where the view is, worked out once for a scale: the text, its count (tally() went through every item and trainer of every map in the window in every frame), its width, whether there is room */
function placesSteady(v, ctx, top) {
  let t = v.towns; if (!t || t.turn !== v.turnOf || t.s !== v.s || t.d !== v.d || t.maps !== v.maps) { const l = townsFirst(v), had = t && t.maps === v.maps ? t : null; t = v.towns = {turn: v.turnOf, s: v.s, d: v.d, maps: v.maps, n: l.length, at: had ? had.at : new Float64Array(l.length * 4), recs: new Array(l.length).fill(undefined), l, out: had ? had.out : []}; l.forEach((m, i) => { t.at[i * 4] = m.rx; t.at[i * 4 + 1] = m.ry; t.at[i * 4 + 2] = m.pw; t.at[i * 4 + 3] = m.ph; }); }
  const {at, recs, out, l, n} = t, {x, y, s, w, h} = v; let c = 0; out.length = 0;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const bx = (at[j] - x) * s, bw = at[j + 2] * s, x0 = Math.max(bx, 0), x1 = Math.min(bx + bw, w); if (x1 - x0 < 14) continue; const by = (at[j + 1] - y) * s, bh = at[j + 3] * s, y0 = Math.max(by, top); if (Math.min(by + bh, h) - y0 < 8) continue;
    let q = recs[i]; if (q === undefined) { const m = l[i]; q = recs[i] = placeName(v, ctx, m, 0, top) || null; if (q) { q.key = m; q.row = [q]; q.fade = 1; q.wait = false; } } if (!q) continue;
    q.cx = clamp((x0 + x1) / 2, q.w / 2 + 2, w - q.w / 2 - 2); q.cy = y0 + q.h / 2 + (l[i].out ? clamp((bh - q.h) / 2, 0, 6) : 0); if (!collide(q, out)) out[c++] = q;
  }
  return out;
}
/* the names of the open map, those on their way in and out too: v.clock is the time of this frame while draw() paints it. None are there with the names switched off or the bare map shown, then the last ones fade */
const thingKey = (m, t, s) => t.of.key || (t.of.key = [m.id, t.k, t.text, ...t.of.at.map(n => Math.floor(n / s / CELL))].join('|')), faintOn = ctx => k => { ctx.globalAlpha = has(k) && !back2(k) || fateOf(k) ? .3 : 1; };
function drawTags(v, ctx, faint = faintOn(ctx)) {
  const l = v.tags && v.dressed() ? dodge(v, wordsHere(v), v.clock !== undefined) : {things: [], exits: []};
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const gone = fadeNames(v, ctx, v.clock, l, 0); drawWords(ctx, l, gone, faint);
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
  const was = v.tags; if (was && was.steady === v.turnOf && !was.held && !was.late && was.s === v.s && was.d === v.d && was.G === G && was.maps === v.maps && sameMaps(v, was.by)) { was.x = v.x; was.y = v.y; was.w = v.w; was.h = v.h; return was; }      // in a drag nearly always
  const t0 = performance.now(), m = !v.o.region && v.maps[0].m, layers = !!m || opts.names && layered(), zooms = moving && (v.pts.size > 1 || v.anim || v.easing), held = was && was.places && (was.s !== v.s || was.held && zooms) && was.G === G && was.m === m && was.layers === layers && (m || opts.names) && was.d === v.d;
  if (held && zooms) { ongoing(v, was, false, 3); if (!was.late) for (const s of nextLevels(v, was.level)) if (s !== v.s && performance.now() - t0 < 2) regionTags(v.at(s), 3); return was; }
  const now = regionTags(v, m && !held ? Infinity : moving ? 3 : 12); if (held && now.late && v.maps.some(m => (was.from || was.by).has(m) && !now.by.has(m) && inWindow(v, m))) return ongoing(v, was, true, 0);
  return Object.assign(now, {s: v.s, x: v.x, y: v.y, w: v.w, h: v.h, d: v.d, G, layers, m, maps: v.maps, steady: v.o.region && now.by.size && [...now.by.values()].every(q => q.s === v.s) ? v.turnOf : null, flat: [...now.by].flat()}, m && {places: []});      // an open map is worked out at once when it opens: no ripple there (delta)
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
/* Runs in every frame of a drag. First which names lie under the name of a place at all: mostly few. Only for those is looked at what is near them, in lists that stay (slid8) */
const slid8 = {n: 0, pool: [], names: [], taken: [], under: [], fixed: [], others: [], marks: [], o: null, b: null, top: 0, v: null, words: null};
const box8 = (a0, a1, a2, a3, is, q) => { const S = slid8, o = S.pool[S.n] || (S.pool[S.n] = {a: null, box: [0, 0, 0, 0], is: null, q: null, l: null, i: 0}); S.n++; const b = o.a = o.box; b[0] = a0; b[1] = a1; b[2] = a2; b[3] = a3; o.is = is; o.q = q; o.l = null; return o; };
const near8 = (a, x0, y0, x1, y1, most) => { const x = Math.max(0, x0 - a[2], a[0] - x1), y = Math.max(0, y0 - a[3], a[1] - y1); return x < most && y < most && (!x || !y || Math.hypot(x, y) < most); };
/* the frames of the exits of a map that are shown, from its corner in the window: four numbers each, once for a scale */
const markStore = new WeakMap();
function marksOf(v, m) {
  let r = markStore.get(m.m); if (!r) markStore.set(m.m, r = {s: 0, turn: -1, o: null, n: 0, at: new Float64Array(m.m.length * 4), is: []}); if (r.s === v.s && r.turn === v.turnOf && r.o === v.o) return r;
  r.s = v.s; r.turn = v.turnOf; r.o = v.o; r.n = 0; for (const k of m.m) if (k.c.length && v.shows(k)) { const b = markBox(k, 0, 0, v.s), j = r.n * 4; r.at[j] = b[0]; r.at[j + 1] = b[1]; r.at[j + 2] = b[2]; r.at[j + 3] = b[3]; r.is[r.n++] = k.c; } return r;
}
const signOf = q => q.of.sign || (q.of.sign = '#' + q.key);      // a sign is something else to lie against than the name of the same exit or thing
function inside8(a, dir) { const {v, top} = slid8; return dir[1] < 0 ? a[1] >= top : dir[1] > 0 ? a[3] <= v.h : dir[0] < 0 ? a[0] >= 0 : a[2] <= v.w; }
/* does this box lie on anything but u? */
function taken8(a, u) {
  const {v, names, taken, words} = slid8, c = CELL * v.s / 2; for (const n of names) if (hits(a, n.a)) return true; for (const n of taken) if (n !== u && hits(a, n.a)) return true;
  for (const q of words.exits) if (!q.side && q !== u.q && hits(a, q.a)) return true;
  for (const q of words.things) { if (!q.side && q !== u.q && a[0] < q.x + q.w / 2 + .99 && q.x - q.w / 2 < a[2] + .99 && a[1] < q.y + q.h / 2 + .99 && q.y - q.h / 2 < a[3] + .99) return true; if (a[0] < q.at[0] + c + .99 && q.at[0] - c < a[2] + .99 && a[1] < q.at[1] + c + .99 && q.at[1] - c < a[3] + .99) return true; }
  const b = boxesOf(v); for (let i = 0; i < b.count; i++) { const m = v.maps[b.here[i]], r = marksOf(v, m), X = (m.rx - v.x) * v.s, Y = (m.ry - v.y) * v.s, {at} = r; for (let j = 0; j < r.n * 4; j += 4) if (a[0] < at[j + 2] + X + .99 && at[j] + X < a[2] + .99 && a[1] < at[j + 3] + Y + .99 && at[j + 1] + Y < a[3] + .99) return true; }
  return false;
}
/* one way out: 8 * direction + 1: push a name on, 2: covers a sign. Written into r, false when it is none; two records take turns as the best one and the one tried, 16 are tried for a name */
const way8 = () => ({way: 0, dir: null, slid: 0, a: [0, 0, 0, 0], stop: null, cost: 0, u: null, to: [0, 0, 0, 0], far: 0}), ways8 = [way8(), way8()];
const shift8 = (to, a, dir, n) => { to[0] = a[0] + dir[0] * n; to[1] = a[1] + dir[1] * n; to[2] = a[2] + dir[0] * n; to[3] = a[3] + dir[1] * n; };
function look8(r, way, most, held) {
  const {o, b, names, fixed, others, marks} = slid8, dir = WAYS[way >> 3], push = way & 1, {a, to} = r; let slid = 0, stop = null; shift8(a, o.a, dir, 0); r.u = null; r.cost = 0; r.way = way; r.dir = dir;
  if (held) for (const n of names) if (hits(a, n.a, 5)) { const far = pastBox(a, n.a, dir); if (far > most) return false; if (far > 0) { slid = far; shift8(a, o.a, dir, far); stop = n.is; } break; }      // it keeps its side until the name of the place is 5 pixels away
  for (;;) { let u = null; for (const q of fixed) if (hits(a, q.a)) { u = q; break; } if (!u && !push) for (const q of others) if (hits(a, q.a)) { u = q; break; } if (!u && !(way & 2)) for (const q of marks) if (hits(a, q.a)) { u = q; break; } if (!u) break; slid += pastBox(a, u.a, dir); stop = u.is; if (slid > most) return false; shift8(a, o.a, dir, slid); }
  r.slid = slid; r.stop = stop; if (!slid && !push) return true; if (!slid || !inside8(a, dir)) return false; r.cost = slid + apart(a, b) * .3 + (way & 2 ? 24 : 0);
  if (push) {
    let u = null, n = 0; for (const q of others) if (hits(a, q.a)) { u = q; n++; } if (n !== 1) return false; const far = pastBox(u.a, a, dir); shift8(to, u.a, dir, far);
    if (far > SLIDE / 2 || !inside8(to, dir) || taken8(to, u)) return false; r.u = u; r.far = far; r.cost += 6 + far / 2;
  }
  return true;
}
function slideNames(v, words, places, top, keep) {
  const S = slid8, {exits, things} = words, had = v.slides && v.slides.of === G ? v.slides : null, was = had ? had.by : null, {names, under, taken, fixed, others, marks} = S; S.n = names.length = under.length = taken.length = 0; S.v = v; S.top = top; S.words = words;
  for (const q of places) names.push(box8(q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2, q.m, null));
  for (let k = 0; k < 2; k++) { const l = k ? things : exits; for (let i = 0; i < l.length; i++) {
    const q = l[i], e = was && was.size ? was.get(q.key) : undefined, air = e && (e.way === null || e.off > 6) ? 4.99 : .99, x0 = k ? q.x - q.w / 2 : q.a[0], y0 = k ? q.y - q.h / 2 : q.a[1], x1 = k ? q.x + q.w / 2 : q.a[2], y1 = k ? q.y + q.h / 2 : q.a[3]; let hit = false; q.side = 0;
    for (let n = 0; n < names.length; n++) { const a = names[n].a; if (x0 < a[2] + air && a[0] < x1 + air && y0 < a[3] + air && a[1] < y1 + air) { hit = true; break; } } if (hit) { const o = box8(x0, y0, x1, y1, q.key, q); o.l = l; o.i = i; q.side = 1; under.push(o); }
  } }
  /* two maps take turns as that of this frame and that of the one before */
  let by = null; if (keep) { if (had && !under.length && !was.size) return words; by = had && had.spare || new Map(); by.clear(); v.slides = {of: G, by, spare: was}; } if (!under.length) return words;
  const c = CELL * v.s, reach = SLIDE * 1.3 + 40, B = mapsIn(v); if (!by) by = new Map();
  if (under.length > 1) { let i = 0; if (was) for (const e of was.values()) e.nr = i++; for (const o of under) { const e = was && was.get(o.is); o.rank = e && e.way !== null ? e.nr : 1e6; } for (let i = 1; i < under.length; i++) { const o = under[i]; let j = i; for (; j && under[j - 1].rank > o.rank; j--) under[j] = under[j - 1]; under[j] = o; } }      // those that have a place keep it, equals stay in their order
  const go = (o, a, way, dir, slid, stop) => { let {q} = o; const b = tilesOf(q, c), x = dir[0] * slid, y = dir[1] * slid, far = apart(a, b) > 1.5; if (q.rec) { const t = q; q = o.q = {...t, rec: false}; for (const l of [exits, things]) { const i = l.indexOf(t); if (i >= 0) l[i] = q; } } q.side = 1; o.a = a; q.slid = [x, y]; q.stop = {way, is: stop}; q.far = far; if (q.a) { q.a = a; q.b = q.b.slice(); q.X += x; q.Y += y; } else { q.at = q.at.slice(); q.x += x; q.y += y; q.tile = b; } };
  let dropped = false; for (const o of under) {
    const [x0, y0, x1, y1] = o.a, e = was ? was.get(o.is) : undefined; fixed.length = others.length = marks.length = 0; S.o = o; S.b = tilesOf(o.q, c);
    for (const n of names) if (near8(n.a, x0, y0, x1, y1, reach)) fixed.push(n); for (const n of taken) if (n !== o && near8(n.a, x0, y0, x1, y1, reach)) fixed.push(n);
    for (const q of exits) if (!q.side && near8(q.a, x0, y0, x1, y1, reach)) others.push(box8(q.a[0], q.a[1], q.a[2], q.a[3], q.key, q));
    for (const q of things) { if (!q.side && x0 - q.x - q.w / 2 < reach && q.x - q.w / 2 - x1 < reach) { const n = box8(q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2, q.key, q); if (near8(n.a, x0, y0, x1, y1, reach)) others.push(n); } if (x0 - q.at[0] - c / 2 < reach && q.at[0] - c / 2 - x1 < reach) { const n = box8(q.at[0] - c / 2, q.at[1] - c / 2, q.at[0] + c / 2, q.at[1] + c / 2, null, null); if (near8(n.a, x0, y0, x1, y1, reach)) { n.is = signOf(q); marks.push(n); } } }
    for (let i = 0; i < B.count; i++) { const m = v.maps[B.here[i]], r = marksOf(v, m), X = (m.rx - v.x) * v.s, Y = (m.ry - v.y) * v.s, {at} = r; for (let n = 0, j = 0; n < r.n; n++, j += 4) { const a = at[j] + X, d = at[j + 2] + X; if (x0 - d >= reach || a - x1 >= reach) continue; const b = at[j + 1] + Y, f = at[j + 3] + Y; if (y0 - f >= reach || b - y1 >= reach) continue; const q = box8(a, b, d, f, r.is[n], null); if (near8(q.a, x0, y0, x1, y1, reach)) marks.push(q); } }
    let best = null, next = ways8[0]; if (e && e.way !== null && look8(next, e.way, SLIDE * 1.2, true)) best = next;
    if (!best) for (let way = 0; way < 32; way++) { if (way & 4) continue; if (look8(next, way, e && e.way === null ? SLIDE * .85 : SLIDE, false) && (!best || next.cost < best.cost - .01)) { best = next; next = ways8[best === ways8[0] ? 1 : 0]; } }
    if (!best) { o.q.side = 2; dropped = true; by.set(o.is, {way: null, off: 0, nr: 0}); continue; }
    if (!best.slid) { taken.push(o); continue; }      // free again where it belongs
    go(o, best.a.slice(), best.way, best.dir, best.slid, best.stop); taken.push(o); by.set(o.is, {way: best.way, off: best.slid, nr: 0});
    if (best.u) { const {u} = best; go(u, best.to.slice(), best.way, best.dir, best.far, o.is); taken.push(u); }
  }
  if (dropped) for (const l of [exits, things]) { let n = 0; for (const q of l) if (q.side < 2) l[n++] = q; l.length = n; }
  return words;
}
const tilesOf = (q, c) => q.b || [q.at[0] - c / 2, q.at[1] - c / 2, q.at[0] + c / 2, q.at[1] + c / 2];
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
/* The ripple: names of the overworld that come, or go, in a zoom do so one after the other, from the middle of the window outwards.
   RIPPLE: ms from the first one's beginning until the last is there, or gone, however many there are and at any frame rate (delta: "approximately the same amount of time to complete no matter how many labels there are"; 650 is what Viridian City took when that was said). All else follows from it. To try another: ?ripple=400 in the address */
const RIPPLE = clamp(+(/[?&]ripple=(\d+)/.exec(location.search) || [0, 650])[1], 200, 5000), FADE = 160;
/* how many of the `left` ones begin in this frame: so many that the rest gets done in the time that is left, one in 1/60 s at least, so few names are there sooner. Those that join in do not stretch it, but for a third of its length when they come at its very end, or they would all pop up at once. One that was broken off, by another tap, begins anew (nr: the frame it was last asked in). what: 'comes' or 'goes' */
function rippled(v, what, left, now) {
  let q = Object.hasOwn(v, what) ? v[what] : null; if (!q) q = v[what] = {end: 0, t: 0, due: 0, left: 0, nr: 0}; const span = RIPPLE - FADE, TICK = 1000 / 60; if (!left) { q.left = 0; return 0; }
  if (!q.left || now < q.t || v.nr > q.nr + 1) { q.end = now + span - TICK; q.t = now - TICK; q.due = 0; } else if (left > q.left && q.end - now < span * .3) q.end = now + span * .3;
  q.nr = v.nr; const dt = now - q.t; q.due += now >= q.end ? left : Math.max(dt / TICK, left * dt / (q.end - q.t)); q.t = now; const n = Math.min(left, Math.floor(q.due + 1e-6)); q.due -= n; q.left = left - n; return n;
}
/* Which of the new names l have to wait. edge: those that only come over the edge of the window, whole at once: they are no part of the ripple, EDGERS in a frame. While a frame makes pieces of the map (busy) no ripple begins, for LULL frames at most; once it runs it does not wait for them */
const EDGERS = 6, LULL = 4, HEAP = .45, midOf = q => { if (q.cx !== undefined) return [q.cx, q.cy]; const [a, b, x, y] = nameBox(q); return [(a + x) / 2, (b + y) / 2]; };
const fromMid = (v, l, of = q => q) => l.map(q => { const [x, y] = midOf(of(q)); return [Math.hypot(x - v.w / 2, y - v.h / 2), q]; }).sort((a, b) => a[0] - b[0]).map(q => q[1]);
function queued(v, l, edge, now) {
  if (!v.busy) v.lull = 0; const runs = Object.hasOwn(v, 'comes') && v.comes.left > 0, most = l.length && v.busy && !runs && (v.lull = (v.lull || 0) + 1) <= LULL ? 0 : rippled(v, 'comes', l.length, now);
  const wait = new Set(l.length > most ? fromMid(v, l).slice(most) : []); if (edge.length > EDGERS) for (const q of fromMid(v, edge).slice(EDGERS)) wait.add(q); return wait;
}
/* Those that go wait in the same way and stay as they are until it is their turn (delta). But not for longer than the picture takes to shrink to HEAP of what it was: there they would lie in a heap, and all go. l: [what, its name, the scale at which it began to wait]. Gives those that stay */
const staying = (v, l, now) => { const some = l.filter(q => v.s > q[2] * HEAP); return new Set(fromMid(v, some, q => q[1]).slice(rippled(v, 'goes', some.length, now)).map(q => q[0])); };
const anchorOf = q => q.at || [q.mx, q.my], nameBox = q => q.a || [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2];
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
/* The same for a frame of a drag in which no name fades: what comes does so over the edge of the window, whole, and what goes has left it. Then the list of the frame before stays, and only these few change in it. Gives false when there is more to it, and for a name right on the edge, where rounding decides; until then nothing has been changed that fadeNames() would not do too */
const NOGO = {things: [], exits: [], places: []}, SORTS = ['things', 'exits', 'places']; let stampNr = 0;
function fadeSteady(v, now, live) {
  const was = v.fades; if (!was || was.of !== G || was.start || was.s !== v.s || was.w !== v.w || was.h !== v.h || was.d !== v.d || v.fading || v.waits || calm.matches || v.x > was.x + was.w / was.s || was.x > v.x + v.w / v.s || v.y > was.y + was.h / was.s || was.y > v.y + v.h / v.s) return false;
  const {by} = was, nr = ++stampNr, X = (v.x - was.x) * v.s, Y = (v.y - was.y) * v.s, go = 3 + Math.min(11, Math.hypot(v.x - was.x, v.y - was.y) * v.s); let n = 0, fresh = 0;
  for (const kind of SORTS) for (const q of live[kind]) {
    const e = by.get(q.key); if (e) { if (e.q !== q && (kind === 'places' ? !sameText(e.q, q) : !alongside(e.q, q, go, Infinity))) return false; e.nr = nr; n++; continue; }
    /* would the frame before have shown it, had it been there? Then it fades in */
    if (kind === 'places' || ++fresh > EDGERS) return false; const a = q.a, x0 = (a ? a[0] : q.x - q.w / 2) + X, y0 = (a ? a[1] : q.y - q.h / 2) + Y, x1 = (a ? a[2] : q.x + q.w / 2) + X, y1 = (a ? a[3] : q.y + q.h / 2) + Y; if (x1 > 1 && y1 > 1 && x0 < v.w - 1 && y0 < v.h - 1) return false;
  }
  if (n < by.size) for (const e of by.values()) if (e.nr !== nr) { if (e.kind === 'places') return false; const q = e.q, [mx, my] = anchorOf(q), x = (e.x - v.x) * v.s - mx, y = (e.y - v.y) * v.s - my, a = q.a, w = q.w / 2, h = q.h / 2; if ((a ? a[2] : q.x + w) + x > -1e-6 && (a ? a[3] : q.y + h) + y > -1e-6 && (a ? a[0] : q.x - w) + x < v.w + 1e-6 && (a ? a[1] : q.y - h) + y < v.h + 1e-6) return false; }
  if (n < by.size) for (const [key, e] of by) if (e.nr !== nr) by.delete(key);
  for (const kind of SORTS) for (const q of live[kind]) {
    q.fade = 1; q.wait = false; const e = by.get(q.key); if (e) { if (e.q !== q) { e.q = q; if (kind !== 'places') { const at = q.at; e.x = v.x + (at ? at[0] : q.mx) / v.s; e.y = v.y + (at ? at[1] : q.my) / v.s; } } continue; }
    const at = q.at; by.set(q.key, {a: 1, out: false, kind, q, x: v.x + (at ? at[0] : q.mx) / v.s, y: v.y + (at ? at[1] : q.my) / v.s, old: [], nr});
  }
  was.t = now; was.x = v.x; was.y = v.y; if (!v.busy) v.lull = 0; return true;
}
function fadeNames(v, ctx, now, live, top) {
  if (now !== undefined && v.o.region && fadeSteady(v, now, live)) return NOGO;
  const was = v.fades, gone = {things: [], exits: [], places: []}, lists = Object.entries(live);
  if (now === undefined) { if (was) { for (const [, l] of lists) for (const q of l) { q.wait = !!v.waits && v.waits.has(q.key); q.fade = q.wait ? 0 : (was.by.get(q.key) || {a: 1}).a; } for (const e of was.by.values()) { for (const o of e.old) gone[e.kind].push(o.q); if (e.out || e.stay) gone[e.kind].push(e.q); } } return gone; }
  if (calm.matches) { v.fades = v.waits = null; v.fading = false; return gone; }
  const world = !!v.o.region, of = world ? G : v.maps, start = !was || was.of !== of || was.start || !world && (was.w !== v.w || was.h !== v.h || was.d !== v.d), jump = !start && (v.x > was.x + was.w / was.s || was.x > v.x + v.w / v.s || v.y > was.y + was.h / was.s || was.y > v.y + v.h / v.s), own = Object.hasOwn(v, 'fades'), by = own && was && was.spare || new Map(), step = start ? 0 : Math.max(0, now - was.t) / FADE, first = 16 / FADE;      // the first frame already shows something. Two maps take turns; a view made out of this one (castFrom()) leaves its alone
  by.clear(); const inside = ([x0, y0, x1, y1], w, air) => x1 > air && y1 > air && x0 < w.w - air && y0 < w.h - air, put = (q, x, y, w, s) => nameMoved(q, (x - w.x) * w.s, (y - w.y) * w.s, s, w.s), again = q => placeName(v, ctx, q.m, 0, top, true, q.full, q);      // jump: nothing of what the window showed is there any more
  const go = start ? 0 : 3 + Math.min(11, v.s === was.s ? Math.hypot(v.x - was.x, v.y - was.y) * v.s : Math.abs(Math.log(v.s / was.s)) * 150);
  const aged = (key, l, by) => l.map(o => ({q: Object.assign(o.q, {key, fade: o.a * by}), a: o.a * by})).filter(o => o.a > .001);
  const place0 = (kind, q) => { const [a, b] = kind === 'places' ? [0, 0] : anchorOf(q); return [v.x + a / v.s, v.y + b / v.s]; }, inner = (kind, q) => kind === 'places' ? !jump : inside(nameBox(put(q, ...place0(kind, q), was, v.s)), was, 1);      // would the frame before have shown it, had it been there?
  const fresh = world && !start ? lists.flatMap(([kind, l]) => l.filter(q => !was.by.has(q.key)).map(q => [q, inner(kind, q)])) : [], wait = queued(v, fresh.filter(q => q[1]).map(q => q[0]), fresh.filter(q => !q[1]).map(q => q[0]), now); v.waits = wait.size ? new Set([...wait].map(q => q.key)) : null;
  for (const [kind, l] of lists) for (const q of l) {
    if (q.wait = wait.has(q)) { q.fade = 0; continue; }
    const e = !start && was.by.get(q.key); if (e && e.q === q && e.a === 1 && !e.old.length && !e.out && !e.stay && v.s === was.s) { q.fade = 1; by.set(q.key, e); continue; }      // the very same as in the frame before
    const place = kind === 'places', [x, y] = place0(kind, q); let from = e ? e.a : 0, add = step, old = [];
    if (e) {
      /* those of the frame before, where they are now: one that is only written in another size stays with the new one */
      const same = place ? sameText : sameName, here = (p, far = 0, most = go) => place ? again(p) : alongside(p, q, far, most) ? nameIn(q, p.px) : put(p, x, y, v, was.s); old = e.old.map(o => ({q: here(o.q), a: o.a})); const p = here(e.q, go, Infinity);
      if (!same(p, q)) { old.push({q: p, a: e.a}); const i = old.findIndex(o => same(o.q, q)); if (i < 0) { from = 0; add = first; } else [{a: from}] = old.splice(i, 1); }
    }
    q.fade = start ? 1 : e ? Math.min(1, from + add) : inner(kind, q) ? first : 1;
    old = q.fade < 1 ? aged(q.key, old, (1 - q.fade) / (1 - from)) : []; for (const o of old) gone[kind].push(o.q); by.set(q.key, {a: q.fade, out: false, kind, q, x, y, old});
  }
  const going = []; if (!start) was.by.forEach((e, key) => { if (by.has(key)) return;
    const place = e.kind === 'places', here = q => place ? again(q) : put(q, e.x, e.y, v, was.s), q = here(e.q); if (place && jump) return; const seen = q => inside(place ? [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2] : nameBox(q), v, 0), olds = e.old.map(o => ({q: here(o.q), a: o.a})); if (!seen(q) && !olds.some(o => seen(o.q))) return;      // one it changes over from may still be in the window
    going.push({key, e, q, olds});
  });
  const stay = world ? staying(v, going.filter(o => !o.e.out && o.e.a === 1 && !o.e.old.length).map(o => [o, o.q, o.e.from || was.s]), now) : new Set();      // one that is not all there yet turns round at once
  for (const o of going) {
    const {key, e, q, olds} = o; q.key = key; if (stay.has(o)) { q.fade = 1; gone[e.kind].push(q); by.set(key, {...e, stay: true, from: e.from || was.s, q}); continue; }
    const all = e.old.reduce((s, o) => s + o.a, e.a), rest = 1 - (e.out ? step : first) / all, a = e.a * rest; if (all * rest <= .001) continue;      // in the middle of a change all of them together
    const old = aged(key, olds, rest); q.fade = a; gone[e.kind].push(...old.map(o => o.q), q); by.set(key, {...e, a, out: true, stay: false, q, old});
  }
  v.fades = {of, t: now, x: v.x, y: v.y, s: v.s, w: v.w, h: v.h, d: v.d, by, spare: own && was ? was.by : null, start: start && !!(v.tags && v.tags.late)}; v.fading = !!v.waits; if (!v.fading) for (const e of by.values()) if (e.a < 1 || e.stay) { v.fading = true; break; } return gone;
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
function farThings(ctx, l, faint) {
  for (const q of l) if (q.far) { faint(q.k); const a = ctx.globalAlpha * (q.fade ?? 1), [x0, y0, x1, y1] = nameBox(q), [tx, ty, ux, uy] = q.tile; for (const [lw, col] of [[4, '#1b1026'], [1.5, q.bg]]) { ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(clamp(q.x, tx, ux), clamp(q.y, ty, uy)); ctx.lineTo(clamp((tx + ux) / 2, x0, x1), clamp((ty + uy) / 2, y0, y1)); ctx.stroke(); } ctx.globalAlpha = 1; }      // one that had to slide away from its tile
}
function writeThings(ctx, l, faint) {
  farThings(ctx, l, faint); let px = 0; for (const q of l) { if (q.px !== px) ctx.font = font(px = q.px, 600); drawThingName(ctx, q, faint); }
}
function drawGoing(ctx, {things, exits}, gone, faint) {
  if (gone.things.length || gone.exits.length) {
    const full = q => { if (q.a) return [q, 1]; faint(q.k); return [q, ctx.globalAlpha]; }, coming = l => l.filter(q => q.fade < 1).map(full);
    plates(ctx, [...gone.things, ...gone.exits].map(full), [...coming(things), ...coming(exits)]); writeThings(ctx, gone.things, faint); for (const q of gone.exits) drawExitNames(ctx, [q]);
  }
}
function drawWords(ctx, words, gone, faint) { drawGoing(ctx, words, gone, faint); writeThings(ctx, words.things, faint); drawExitNames(ctx, words.exits); }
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
    ctx.globalAlpha = fade; ctx.fillStyle = town ? '#ffd23f' : '#f3eaff'; ctx.fillText(text, (count ? cx - w / 2 + 4 + w0 / 2 : cx) + HAIR, cy + .5 + HAIR);
    if (count) { ctx.fillStyle = n[0] === n[1] ? LIME : '#b9a3d6'; ctx.textAlign = 'right'; ctx.fillText(count, cx + w / 2 - 4 + HAIR, cy + .5 + HAIR); ctx.textAlign = 'center'; }
  }
  ctx.globalAlpha = 1;
}
/* The names while a finger moves the map, or it glides: a picture of each, copied from a few small canvases. Writing one had the browser set its letters anew in every frame. A name keeps its part of a pixel all the way (onGrid()), so the copy falls on whole pixels and is the same letters; at rest, where something fades, and with a mouse they are written as ever.
   INKS pages of INKW x INKH canvas pixels, 256 KB each, 3 MB together and never more: made when first needed, filled from left to right in rows; when none is left the one seen longest ago is emptied. Small ones, because a browser may copy a whole canvas once more after each change to it. A slot is a number, all about it is in the arrays; `nr` tells whether it is still the name's own: 0 for an empty one, -1 on a name without a picture */
const INKW = 512, INKH = 128, INKS = 12, INKMOST = 64, INKAIR = 2, INKNEAR = 96, INKWANTS = 48, INKN = INKS * INKMOST;
const slate = {on: false, turn: null, d: 0, G: null, page: -1, x: 0, y: 0, high: 0, frame: 0, last: 0, wants: 0, turnNr: 1, ctx: new Array(INKS).fill(null), faint: new Array(INKS).fill(null), want: new Array(INKWANTS).fill(null), wantPx: new Float64Array(INKWANTS), seen: new Int32Array(INKS).fill(-1), count: new Int32Array(INKS), nr: new Int32Array(INKN), sx: new Int16Array(INKN), sy: new Int16Array(INKN), sw: new Int16Array(INKN), sh: new Int16Array(INKN), fx: new Float64Array(INKN), fy: new Float64Array(INKN)};
const inkHas = o => o.ink !== undefined && slate.nr[o.ink] === o.inkNr;
/* o: what the name is of, which stays the same object in all frames */
function inkWant(o, px) { if (slate.wants === INKWANTS || o.inkAsked === slate.turnNr) return; o.inkAsked = slate.turnNr; slate.want[slate.wants] = o; slate.wantPx[slate.wants++] = px; }
function inkReset(v) { slate.turn = v.turnOf; slate.d = v.d; slate.G = G; slate.page = -1; slate.seen.fill(-1); slate.nr.fill(0); slate.want.fill(null); slate.wants = 0; slate.turnNr++; }
/* room for w x h canvas pixels: the slot, -1 where there is none now */
function inkRoom(w, h) {
  const I = slate; if (w > INKW || h > INKH) return -1; if (I.page >= 0 && I.x + w > INKW) { I.x = 0; I.y += I.high; I.high = 0; }
  if (I.page < 0 || I.y + h > INKH || I.count[I.page] === INKMOST) {
    let p = -1; for (let i = 0; i < INKS; i++) if (i !== I.page && (p < 0 || I.seen[i] < I.seen[p])) p = i; if (I.seen[p] >= 0 && I.seen[p] > I.frame - 2) return -1;      // all of them are in the window: then the rest is written
    if (!I.ctx[p]) { const c = document.createElement('canvas'); c.width = INKW; c.height = INKH; const x = I.ctx[p] = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; I.faint[p] = faintOn(x); }
    else { I.ctx[p].setTransform(1, 0, 0, 1, 0, 0); I.ctx[p].clearRect(0, 0, INKW, INKH); } for (let i = p * INKMOST, n = i + INKMOST; i < n; i++) I.nr[i] = 0; I.count[p] = I.x = I.y = I.high = 0; I.page = p; I.seen[p] = I.frame;
  }
  const n = I.page * INKMOST + I.count[I.page]++; I.sx[n] = I.x; I.sy[n] = I.y; I.sw[n] = w; I.sh[n] = h; I.x += w; I.high = Math.max(I.high, h); I.nr[n] = ++I.last; return n;
}
/* between two frames: the pictures asked for, until the time is over */
function inkWork(until) {
  const I = slate; for (let i = 0; i < I.wants; i++) {
    const o = I.want[i]; if (i && performance.now() > until) break; if (inkHas(o)) continue;
    const {d} = I, px = I.wantPx[i], place = o.row, q = place ? place[0] : o, a = q.a, w = a ? a[2] - a[0] : q.w, h = a ? a[3] - a[1] : q.h, x = (a ? a[0] : (place ? q.cx : q.x) - w / 2) * d, y = (a ? a[1] : (place ? q.cy : q.y) - h / 2) * d, X = Math.floor(x + .002), Y = Math.floor(y + .002);
    const n = inkRoom(Math.ceil(x - X + w * d) + 2 * INKAIR, Math.ceil(y - Y + h * d) + 2 * INKAIR); if (n < 0) break;
    const p = n / INKMOST | 0, c = I.ctx[p]; c.setTransform(d, 0, 0, d, I.sx[n] + INKAIR - X, I.sy[n] + INKAIR - Y); I.fx[n] = x - X; I.fy[n] = y - Y;
    if (place) drawPlace(c, place); else if (a) inkExit(c, o, px); else { c.font = font(px, 600); drawThingName(c, o, I.faint[p]); } o.ink = n; o.inkNr = I.nr[n];
  }
  I.want.fill(null); I.wants = 0; I.turnNr++;
}
/* the picture of o with its corner at x, y in canvas pixels; false: there is none that fits. The canvas has to count in its own pixels */
function inkPut(ctx, o, x, y) {
  const I = slate, n = o.ink; if (n === undefined || I.nr[n] !== o.inkNr) return false; const X = x - I.fx[n], Y = y - I.fy[n], tx = Math.round(X), ty = Math.round(Y); if (Math.abs(X - tx) > .004 || Math.abs(Y - ty) > .004) return false;
  const p = n / INKMOST | 0, w = I.sw[n], h = I.sh[n]; I.seen[p] = I.frame; ctx.drawImage(I.ctx[p].canvas, I.sx[n], I.sy[n], w, h, tx - INKAIR, ty - INKAIR, w, h); return true;
}
/* all names of a frame but those on their way out; those on their way in are written. places: them, or rows as drawPlace() takes them (that of a place half out of the window goes by half pixels: two pictures), in the same order as drawWords() and drawPlace() write them. own: does the canvas count in its own pixels just now? */
function stamped(v, ctx, words, places, gone = NOGO) {
  const {things, exits} = words;
  if (mouse.matches || !v.stirs) return false; const I = slate, {d} = v; if (I.turn !== v.turnOf || I.d !== d || I.G !== G) inkReset(v); I.on = true; I.frame++; const faint = v.faint || (v.faint = faintOn(v.ctx)); let own = false;
  drawGoing(ctx, words, gone, faint); farThings(ctx, things, faint); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < things.length; i++) { const q = things[i], o = q.of, all = q.fade === 1; if (all && !own) { ctx.setTransform(1, 0, 0, 1, 0, 0); own = true; } if (all) { if (inkPut(ctx, o, (q.x - q.w / 2) * d, (q.y - q.h / 2) * d)) continue; inkWant(o, q.px); } if (own) { ctx.setTransform(d, 0, 0, d, 0, 0); own = false; } ctx.font = font(q.px, 600); drawThingName(ctx, q, faint); }
  if (own) { ctx.setTransform(d, 0, 0, d, 0, 0); own = false; } farExits(ctx, exits); ctx.globalAlpha = 1;      // the lines leave theirs behind
  for (let i = 0; i < exits.length; i++) { const q = exits[i], o = q.of, all = q.fade === 1; if (all && !own) { ctx.setTransform(1, 0, 0, 1, 0, 0); own = true; } if (all) { if (inkPut(ctx, o, q.a[0] * d, q.a[1] * d)) continue; inkWant(o, q.px); } if (own) { ctx.setTransform(d, 0, 0, d, 0, 0); own = false; } inkExit(ctx, q, q.px); }
  for (let i = 0; i < places.length; i++) { const l = places[i], q = l.row ? l : l[0]; if (q !== l && (l.length > 1 || q.fade !== 1 || !q.row)) { if (own) { ctx.setTransform(d, 0, 0, d, 0, 0); own = false; } drawPlace(ctx, l); continue; } if (!own) { ctx.setTransform(1, 0, 0, 1, 0, 0); own = true; } const two = q.two || (q.two = [{row: q.row, ink: 0, inkNr: -1}, {row: q.row, ink: 0, inkNr: -1}]), X = (q.cx - q.w / 2) * d, Y = (q.cy - q.h / 2) * d; if (inkPut(ctx, two[0], X, Y) || inkPut(ctx, two[1], X, Y)) continue; const o = two[q.next ^= 1]; o.inkNr = -1; inkWant(o, q.px); ctx.setTransform(d, 0, 0, d, 0, 0); own = false; drawPlace(ctx, q.row); }
  if (own) ctx.setTransform(d, 0, 0, d, 0, 0); return true;
}
function drawNames(v, ctx, now) {
  const s = v.s, box = m => [(m.rx - v.x) * s, (m.ry - v.y) * s, m.pw * s, m.ph * s], top = v.pad()[0]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const {tags} = v, landed = v.landedHere() ? v.landed : null, held = !!tags && tags.held, steady = !landed && opts.names && steadyOn(v, now), places = steady ? placesSteady(v, ctx, top) : landed ? landed.places : !opts.names ? [] : held ? heldPlaces(v, ctx, top) : placeNames(v, ctx, 0, top);
  if (tags && !held) tags.places = places;
  const words = landed || slideNames(v, steady ? wordsSteady(v) : wordsHere(v), places, top, now !== undefined);      // in every frame: where the names of places are just now
  for (const q of places) q.key = q.m; const live = v.shownNow || (v.shownNow = {things: null, exits: null, places: null}); live.things = words.things; live.exits = words.exits; live.places = places; const gone = fadeNames(v, ctx, now, live, top);
  if (steady && gone === NOGO) {                            // the frame of a drag: all are whole, in their place, and none goes
    if (!stamped(v, ctx, words, places)) { drawWords(ctx, words, NOGO, v.faint || (v.faint = faintOn(v.ctx))); for (const q of places) drawPlace(ctx, q.row); } ctx.globalAlpha = 1; if (opts.on && opts.spot) drawSaved(v, ctx, box); v.landed = null; return;
  }
  const here = l => l.filter(q => !q.wait);
  const alive = new Set(places.map(q => q.key)), fall = new Map(); for (const q of gone.places) fall.set(q.key, [...(fall.get(q.key) || []), q]);
  const rows = [...[...fall].filter(([key]) => !alive.has(key)).map(q => q[1]), ...here(places).map(q => [...(fall.get(q.key) || []), q])], things = here(words.things), exits = here(words.exits);
  const write = on => {                                     // on: only these
    const some = l => on ? l.filter(q => on.has(q)) : l; drawWords(ctx, {things: some(things), exits: some(exits)}, {things: some(gone.things), exits: some(gone.exits)}, faintOn(ctx));
    for (const l of rows) if (!on || on.has(l)) drawPlace(ctx, l); ctx.globalAlpha = 1; if (!on || on.has('saved')) drawSaved(v, ctx, box);
  };
  if (now === undefined) return write(null);
  if (steady && stamped(v, ctx, {things, exits}, rows, gone)) { ctx.globalAlpha = 1; drawSaved(v, ctx, box); v.landed = null; return; }
  const under = landed && landed.under; if (!under) write(null); else {
    const l = nameUnits(v, gone, things, exits, rows), had = landed.shown; let on = null; if (landed.part && had && l) { on = changedUnits(l, had); if (!on) v.belowOn(ctx); else { v.belowOn(ctx, on.boxes); } ctx.setTransform(v.d, 0, 0, v.d, 0, 0); }
    if (!on || on.units.size) write(on && on.units); landed.shown = l && landed.laid && !v.hover && !v.press && !v.pulse ? new Map(l.map(q => [q.id, q])) : null;
  }
  if (landed) { if (!v.fading && !(landed.more && v.coarse)) v.landed = landed.more ? {...landed, more: false, under: null, pic: null, shown: null} : null; }      // below them was a copy: once more, painted (landedHere() in view.js)
  else v.landed = v.fading && v.fades && !v.fades.start && !v.stirs && !held && tags && !tags.late ? {things: words.things.slice(), exits: words.exits.slice(), places: places.slice(), more: true, under: null, pic: null, at: {x: v.x, y: v.y, s: v.s, w: v.w, h: v.h, d: v.d, turn: v.turnOf, G, maps: v.maps}} : null;      // the view has come to rest: until all have come and gone nothing else changes
}
/* While the view stands still a name is written again only when it changes, or touches one that does (delta: "Dont redraw what isnt changing"). What is on the canvas, in the order of drawNames(): {id, what, box: in whole canvas pixels, with its line, sig: what can change about it}. null: there is more than that, and all is painted */
function nameUnits(v, gone, things, exits, rows) {
  if (named() && roamOn && opts.on && opts.spot) return null; const {d} = v, W = v.c.width, H = v.c.height, l = [], nr = new Map(), put = (id, what, boxes, sig) => {
    const n = nr.get(id) || 0, at = [0, 1].map(i => Math.max(0, Math.floor(Math.min(...boxes.map(b => b[i])) * d) - 4)), to = [2, 3].map(i => Math.min([W, H][i - 2], Math.ceil(Math.max(...boxes.map(b => b[i])) * d) + 4)); nr.set(id, n + 1); if (to[0] > at[0] && to[1] > at[1]) l.push({id: id + '#' + n, what, box: [...at, ...to], sig});
  };
  const word = (to, q) => put(to + keyIs(q.key), q, q.far ? [nameBox(q), q.tile || q.b, ...q.b ? [q.b] : []] : [nameBox(q)], [q.fade ?? 1, ...nameBox(q)].join());
  for (const q of [...gone.things, ...gone.exits]) word('-', q); for (const q of [...things, ...exits]) word('+', q);
  for (const r of rows) put('p' + r[0].m.id, r, r.map(q => [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2]), r.map(q => [q.text, q.count, q.fade ?? 1, q.cx, q.cy, q.w].join()).join('|'));
  const me = savedAt(); if (me) { const x = (me[0].rx + (me[1] + .5) * CELL - v.x) * v.s, y = (me[0].ry + (me[2] + .5) * CELL - v.y) * v.s; put('saved', 'saved', [[x - 70, y - 50, x + 70, y + 20]], ''); }
  return l;
}
/* which of them have changed since, and all that lie on those, on and on: {units, boxes: where the picture below has to be put back first}. null: nearly all, then everything is as quick */
function changedUnits(l, had) {
  const units = new Set(), boxes = [], left = new Set(l), ids = new Set(l.map(q => q.id)); for (const q of l) { const p = had.get(q.id); if (p && p.sig === q.sig) continue; if (p) boxes.push(p.box); boxes.push(q.box); left.delete(q); units.add(q.what); } for (const [id, p] of had) if (!ids.has(id)) boxes.push(p.box);
  for (let i = 0; i < boxes.length; i++) { const b = boxes[i]; for (const q of left) if (q.box[0] < b[2] && b[0] < q.box[2] && q.box[1] < b[3] && b[1] < q.box[3]) { left.delete(q); units.add(q.what); boxes.push(q.box); } }
  return left.size < l.length * .25 && l.length > 8 ? null : {units, boxes};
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
    const f = this.landing(a.to), s0 = c ? this.s : a.from.s, n = this.cast = {a, f, turn: this.turnOf, G, maps: this.maps, w: this.w, h: this.h, d: this.d, t: now - 16, s0, s: f.s, far: clamp(Math.max(f.s / s0, s0 / f.s), 1.0001, CAST.far), inn: f.s > s0, names: 0, things: 0, now, born: new Map(), left: new Map(), out: new Set(), half: false, from: this.castFrom(), to: null, old: was || this.castKept(c ? this : Object.assign(Object.create(this), a.from)) || this.castPicture(c ? this : Object.assign(Object.create(this), a.from), c || a.from.s < f.s ? 0 : .1), new: null, tags: {by: new Map(), late: false, places: [], m: this.o.region ? undefined : this.maps[0].m}, last: null, at: null};
    this.rough = false; this.shown = new Map(); this.castWork(n, now, !was); return n;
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
    c.now = now; const {f} = c, t0 = performance.now(), r = Math.max(this.s / c.s, c.s / this.s), near = Math.min(CAST.near, c.far ** .5), soon = r < c.far * .97, ms = soon ? CAST.ms * 2 : CAST.ms;
    if (!c.to) {
      const tags = this.o.region || opts.labels ? regionTags(f, ms) : null; if (tags) Object.assign(tags, {s: f.s, x: f.x, y: f.y, w: f.w, h: f.h, d: f.d, G, layers: !this.o.region || opts.names && layered(), m: this.o.region ? undefined : this.maps[0].m, places: []}); c.tags = tags; f.tags = tags;
      if (!tags || !tags.late || r < near) {                 // not all are there although they are wanted now: the rest comes at the end
        const {ctx} = this, top = this.pad()[0], places = this.o.region && opts.names ? placeNames(f, ctx, 0, top) : [], words = !tags ? {things: [], exits: []} : this.o.region ? slideNames(f, wordsHere(f), places, top, true) : dodge(f, wordsHere(f), true), had = new Map(), l = c.to = []; if (tags) tags.places = places; for (const q of places) q.key = q.m;
        for (const q of c.from) { const p = had.get(q.key); if (!p || q.a > p.a) had.set(q.key, q); }
        for (const kind of ['things', 'exits', 'places']) for (const q of kind === 'places' ? places : words[kind]) { const [a, b] = kind === 'places' ? [0, 0] : anchorOf(q), e = {kind, key: q.key, q, s: f.s, was: had.get(q.key) || null, ...kind === 'places' ? this.castPin(q, f) : {x: f.x + a / f.s, y: f.y + b / f.s}}; if (e.was) { e.was.to = e; e.same = kind === 'places' ? sameText(e.was.q, q) : e.was.q.a ? e.was.q.l.join('\n') === q.l.join('\n') : true; } l.push(e); }
        c.done = tags && tags.late ? null : {places, ...words};
      }
    }
    if (c.to && !first) { if (!c.new) c.new = this.castKept(f) || this.castPicture(f, c.inn ? clamp((Math.sqrt(CAST.most / (this.c.width * this.c.height)) - 1) / 2, 0, CAST.brim) : .05, true); if (c.new.work) { while (c.new.work && performance.now() - t0 < CAST.ms) this.castPaint(c.new); if (!COPIES) c.new.warm = !c.new.work; } else if (!c.new.warm) { warm(c.new.c); c.new.warm = true; this.busy = true; } if (c.new.work) this.busy = true; }      // the names last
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
    /* names that the frame before did not show: some a frame (queued()), each fades in by itself from then on. What only comes over the edge of the window is whole at once. born: key -> since when it is shown; out: those that were outside so far */
    const fresh = [], shown = new Set(c.last ? [c.last.live, c.last.gone].flatMap(l => Object.values(l).flat()).map(q => q.key) : c.from.map(e => e.key)), since = key => { const t = c.born.get(key); return t === undefined ? 1 : Math.min(1, (c.now - t + 16) / FADE); }; c.half = false;
    for (const e of c.to || []) {
      const {kind, was, same, key} = e; let q, fade = was && same ? was.a + (1 - was.a) * n : n; if (fade < .004) continue;
      if (kind === 'places') { const px = was ? size(was.q.px, e.q.px) : e.q.px; q = sized(e.q, px); const at = was ? between(q) : pinned(e); if (!at || !seen(...at, q.w, q.h)) { c.out.add(key); continue; } [q.cx, q.cy] = at; }
      else { q = word(e, was && same); if (!q) { c.out.add(key); continue; } if (was && same && n < 1) { const p = word(was, true), [a, b, X, Y] = nameBox(p), [A, B, U, V] = nameBox(q); q = nameIn(shift(q, ((a + X) - (A + U)) / 2 * (1 - n), ((b + Y) - (B + V)) / 2 * (1 - n)), size(p.px, q.px)); if (p.px !== q.px) q.far = e.q.far; } }
      Object.assign(q, {key, fade}); if (this.o.region && !shown.has(key)) { fresh.push([kind, q]); continue; }
      q.fade = Math.min(fade, since(key)); if (q.fade < 1) c.half = true; live[kind].push(q);
    }
    if (fresh.length) { const rim = q => c.out.has(q[1].key), wait = queued(this, fresh.filter(q => !rim(q)).map(q => q[1]), fresh.filter(rim).map(q => q[1]), c.now); for (const [kind, q] of fresh) { if (wait.has(q)) { c.out.delete(q.key); c.half = true; continue; } c.born.set(q.key, c.out.has(q.key) ? -Infinity : c.now); q.fade = Math.min(q.fade, since(q.key)); if (q.fade < 1) c.half = true; live[kind].push(q); } }
    const going = []; for (const e of c.from) {
      const {kind, key, to} = e; if (to && to.was === e && (to.same || kind === 'places')) { if (to.same) continue; const q = sized(e.q, size(e.q.px, to.q.px)), at = between(q); if (at && n < 1) { [q.cx, q.cy] = at; gone.places.push(Object.assign(q, {key, fade: e.a * (1 - n)})); } continue; }
      let fade = this.o.region && !to ? e.a : e.a * c.gone; if (fade < .004) continue; let q; if (kind === 'places') { const at = pinned(e); if (!seen(...at, e.q.w, e.q.h)) continue; q = {...e.q, cx: at[0], cy: at[1]}; } else if (!(q = word(e))) continue; Object.assign(q, {key, fade, stay: false}); if (this.o.region && !to) going.push([e, q, c.s0]); else gone[kind].push(q);
    }
    /* those that go: a few a frame, as in fadeNames(), once it is known which. left: name -> since when it fades */
    if (going.length) { const stay = c.to ? staying(this, going.filter(([e]) => !c.left.has(e) && e.a === 1), c.now) : new Set(going.map(q => q[0])); for (const [e, q] of going) { if (stay.has(e)) { q.stay = true; c.half = true; gone[e.kind].push(q); continue; } if (!c.left.has(e)) c.left.set(e, c.now); q.fade = e.a * (1 - Math.min(1, (c.now - c.left.get(e) + 16) / FADE)); if (q.fade < .004) continue; c.half = true; gone[e.kind].push(q); } }
    c.last = {live, gone}; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; drawWords(ctx, live, gone, faintOn(ctx)); if (!this.o.region) return;
    const old = new Map(), both = new Set(live.places.map(q => q.key)); for (const q of gone.places) { const {to} = c.from.find(e => e.key === q.key && e.kind === 'places'); if (to && !to.same && both.has(q.key)) { old.set(q.key, [...(old.get(q.key) || []), q]); } else drawPlace(ctx, [q]); }
    for (const q of live.places) { const l = old.get(q.key); drawPlace(ctx, l ? [...l, q] : [q]); } ctx.globalAlpha = 1; drawSaved(this, ctx, m => [(m.rx - x) * s, (m.ry - y) * s, m.pw * s, m.ph * s]);
  },
  /* the flight is over, or something has come in between: what was shown goes on from there, as any name that changes (fadeNames()). At its end the names are taken as they are. on: another flight follows, it begins with the picture of now */
  castEnd(c, on) {
    const {f, last, at} = c, there = !on && c.done && c.names === 1 && c.turn === this.turnOf && c.G === G && c.maps === this.maps && Math.abs(f.s / this.s - 1) < 1e-9 && Math.hypot(f.x - this.x, f.y - this.y) * f.s < 1e-6 && f.w === this.w && f.h === this.h; let flat = null; this.cast = null;
    if (there && c.half && this.o.region && c.new) while (c.new.work) this.castPaint(c.new);      // it lies below the last names until all is painted at rest (landedBy()): what is missing of it is less than painting everything twice
    if (there && !(c.half && this.o.region)) this.fades = null; if (there) { this.fading = c.half; if (this.o.region) this.landed = {...c.done, more: c.half || this.coarse, under: null, pic: c.new && !c.new.work && !c.new.veil ? c.new : null, at: {x: f.x, y: f.y, s: f.s, w: f.w, h: f.h, d: f.d, turn: this.turnOf, G, maps: this.maps}}; this.slides = f.slides; this.tags = null; }
    if (last && (!there || c.half && this.o.region)) {      // half: some names still wait or fade in, they go on from there
      const by = new Map(); for (const [l, out] of [[last.live, false], [last.gone, true]]) for (const kind in l) for (const q of l[kind]) { const [a, b] = kind === 'places' ? [0, 0] : anchorOf(q), e = by.get(q.key), n = {a: q.fade, out: out && !q.stay, stay: out && !!q.stay, from: out ? c.s0 : 0, kind, q, x: at.x + a / at.s, y: at.y + b / at.s, old: []}; if (!e) by.set(q.key, n); else if (n.a > e.a) by.set(q.key, {...n, out: false, stay: n.stay && e.out, old: [...e.old, {q: e.q, a: e.a}]}); else e.old.push({q, a: q.fade}); }
      this.fades = {of: this.o.region ? c.G : c.maps, t: this.time - 16, ...at, w: c.w, h: c.h, d: c.d, by, start: false}; if (!there) this.slides = this.landed = null;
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
