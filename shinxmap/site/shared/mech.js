/* shinxmap, 7 of 13: locks, events, obstacles, services and prerequisites (mechanics.py), on the map and in the text. Loaded after info.js.
   Events count like items and trainers. Locks count nowhere: they are done on the way to everything else (delta) */
'use strict';
const OBSTACLE = '#a98f74';
const cellsOf = b => Array.from({length: b[2] * b[3]}, (_, i) => [b[0] + i % b[2], b[1] + Math.floor(i / b[2])]);      // b: [x, y, width, height] in tiles
const midCell = b => [b[0] + (b[2] - 1 >> 1), b[1] + (b[3] - 1 >> 1)];
const boxOf = o => o.b || [...o.at, 1, 1];
const obName = o => `${{boulder: 'Boulder', rock: 'Rock', switch: 'Switch', barrier: 'Barrier'}[o.t]}${o.n ? ' ' + o.n : ''}${o.from ? `, falls from ${o.from}` : ''}`;
const mechKeys = m => [...m.lk, ...m.ev].map(q => q.k).filter(Boolean);
const markedEvents = m => m.ev.filter(e => m.mi[e.k] && !placed(m).includes(e.k));      // events that can be lost for good. A mark of a battle or an item with the same flag is about that one, and stands there
const events = m => m.ev.map(e => [e.k]);                   // for the totals, like things() and fights() in store.js
/* what can be clicked, after the trainers and the rest of entries() in draw.js. Every tile of a door leads to the same line of the text */
const mechEntries = m => [
  ...m.lk.flatMap((l, i) => cellsOf(l.b).map(([x, y]) => ({x, y, k: l.k, el: 'l' + i, label: l.sw ? l.t : 'Lock: ' + l.t, b: l.b}))),
  ...m.ev.map((e, i) => ({x: e.at[0], y: e.at[1], k: e.k, el: 'q' + i, label: 'Event: ' + e.t})),
  ...m.ob.flatMap((o, i) => cellsOf(boxOf(o)).map(([x, y]) => ({x, y, el: 'o' + i, label: obName(o), b: boxOf(o)}))),
  ...m.sv.flatMap((s, i) => s.c.map(([x, y]) => ({x, y, el: 'v' + i, label: s.t}))),
];
/* a door that several things open, or an event made of several: ticked by hand, by its flag, or because all of one group are ticked. alt: {key: [[keys], ...]} */
const altOn = (k, set, alt = G && G.alt) => !!alt && !!alt[k] && alt[k].some(l => l.every(q => set.has(q)));
const implied = k => opts.on && !!k && !checks().has(k) && altOn(k, checks());

/* ---------- on the map ---------- */
/* the pictures of the game, 16 by 16 with clear parts, in the colors the map has now */
const sprites = new Map();
function spriteOf(kind, m) {
  let ink;
  if (GEN2) ink = G.spr[kind === 'ball' ? 'b' : 'c'][m.nite ? 1 : 0];
  else if (scheme === 'gbc' && FILE[G.game] !== 'y') ink = ['#ffffff', isRed() ? '#7bff31' : G.game === 'yellow-jp' ? '#ffff00' : '#ff8484', '#000000'];      // the Game Boy Color's own colors for people and things
  else { const p = G.palettes[scheme][palKey(m)]; ink = [p[0], p[1], p[3]].map(h => '#' + h); }
  const id = kind + ink.join(); let c = sprites.get(id); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'), d = bytes(G.spr[kind]);
  for (let i = 0; i < 256; i++) { const q = d[i >> 2] >> 6 - (i & 3) * 2 & 3; if (q) { g.fillStyle = ink[q - 1]; g.fillRect(i & 15, i >> 4, 1, 1); } }
  sprites.set(id, c); return c;
}
/* what lies on a map is drawn in every frame of a gesture: the picture is looked up once for a map and its colors */
function picOf(kind, m) { const l = m.pics && m.pics.s === scheme ? m.pics : (m.pics = {s: scheme}); return l[kind] || (l[kind] = spriteOf(kind, m)); }
const middle = b => [b[0] + (b[2] - 1) / 2, b[1] + (b[3] - 1) / 2];
/* t: the helpers of drawMapOverlay() */
function drawMech(ctx, m, t) {
  const {X, Y, c, lw, tiny, dots, off, sign, dotAt, faint} = t;
  const area = (b, col) => {                                // a line around all its tiles, a faint fill
    if (tiny || dots || b[2] * b[3] === 1) return; const x = X(b[0]), y = Y(b[1]), w = b[2] * c, h = b[3] * c, a = ctx.globalAlpha;
    ctx.globalAlpha = a * .28; ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.globalAlpha = a;
    ctx.lineWidth = lw + 1; ctx.strokeStyle = '#1b1026'; ctx.strokeRect(x, y, w, h); ctx.lineWidth = lw + .5; ctx.strokeStyle = col; ctx.strokeRect(x + lw, y + lw, w - 2 * lw, h - 2 * lw);
  };
  for (const o of m.ob) {
    ctx.globalAlpha = o.from ? .5 : 1; const [x, y] = boxOf(o);
    if (o.t === 'barrier') { area(o.b, OBSTACLE); sign(...middle(o.b), 'barrier'); } else if (o.t === 'switch') sign(x, y, 'switch');
    else if (dots || tiny) { if (!off(x, y)) dotAt(x, y, OBSTACLE); }
    else if (!off(x, y)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(picOf(o.t, m), X(x), Y(y), c, c); }      // on its tile, like every mark here. The games draw people and things 4 pixels higher
  }
  for (const l of m.lk) if (!hidden(l.k)) { faint(l.k); area(l.b, SIGN.lock[0]); sign(...middle(l.b), l.sw ? 'switch' : 'lock', back2(l.k) && LIME); }
  for (const e of m.ev) if (!hidden(e.k) && !someoneAt(m, ...e.at)) { faint(e.k); sign(...e.at, 'event', back2(e.k) && LIME); }
  ctx.globalAlpha = 1; for (const s of m.sv) for (const [x, y] of s.c) sign(x, y, s.h ? 'heal' : 'serve');
}
/* visible items, fossils and the Pokemon that look like an item: under their outline, on their tile like the boulders. A hidden item has no picture, nor what a person gives */
function drawBalls(ctx, m, t) {
  const {X, Y, c, tiny, dots, off, faint} = t; if (tiny || dots || !m.vi.length && !m.pi.length) return; ctx.imageSmoothingEnabled = false;
  const pic = (x, y, kind, k) => { if (hidden(k) || off(x, y)) return; faint(k); ctx.drawImage(picOf(kind, m), X(x), Y(y), c, c); };
  m.vi.forEach((i, n) => pic(i[0], i[1], 'ball', m.vk[n])); for (const q of m.pi) pic(...q);
  ctx.globalAlpha = 1;
}
const someoneAt = (m, x, y) => stands(m).some(t => t.x === x && t.y === y) || m.pm.some(p => p.x === x && p.y === y) || m.xt.some(i => i[1] === x && i[2] === y);      // a trainer's number stays readable: the event is in the text
/* tiles that labels keep clear of, [x, y] */
const mechSigns = m => [...[...m.lk.filter(l => !hidden(l.k)).map(l => l.b), ...m.ob.map(boxOf)].map(middle), ...m.ev.filter(e => !hidden(e.k)).map(e => e.at), ...m.sv.flatMap(s => s.c)];
const lockLabels = m => m.lk.filter(l => !l.sw && !hidden(l.k)).map(l => [[middle(l.b)[0], l.b[1], l.t, true], l.k]);

/* ---------- in the text ---------- */
/* its button leads to the map, and a click on the map to its button */
const chip = (id, k, name, at, html) => { const b = `<button type="button" id="${id}" data-at="${at}">${html}</button>`; return opts.on && k ? `<span${cls(k, 'it')}>${tick(k, name)}${b}</span>` : b; };
const preList = m => m.pr.length ? `<section data-s="pre"><h3>Prerequisites</h3>${m.pr.map(([a, b, c]) => `<p class="note">${c ? nm(b) + c.replace("Coins", nm) : `${a}, needs ${nm(b)}`}</p>`).join('')}</section>` : '';
const pairs = (l, c) => `<div class="items said ${c}">${l}</div>`, line2 = (a, b) => `<div>${a}<small>${b}</small></div>`;
const eventList = m => m.ev.length ? `<section data-s="events"><h3>Events</h3>${missNote(m, markedEvents(m).map(e => [e.k, e.t]))}${listed(m.ev.map((e, i) => [e.k, line2(chip('q' + i, e.k, 'Event: ' + e.t, e.at, told(e.t) + (markedEvents(m).includes(e) ? mark(m, e.k) : '')), '\u2192 ' + told(e.n))]), h => pairs(h, 'ev'))}</section>` : '';
const lockList = m => m.lk.length ? `<section data-s="locks"><h3>Locks</h3>${listed(m.lk.map((l, i) => [l.k, chip('l' + i, l.k, 'Lock: ' + l.t, midCell(l.b), (l.sw ? signIcon('switch') : '') + told(l.t))]), h => `<div class="items lk">${h}</div>`)}</section>` : '';
const obList = m => m.ob.length ? `<section data-s="obstacles"><h3>Obstacles</h3><div class="items ob">${m.ob.map((o, i) => chip('o' + i, undefined, '', midCell(boxOf(o)), obName(o))).join('')}</div></section>` : '';
const serveText = s => [s.n, s.d && s.d.map(d => DAYS[d]).join(', '), s.h0, s.w, s.x].filter(Boolean);
const serveList = m => m.sv.length ? `<section data-s="service"><h3>Service</h3>${pairs(m.sv.map((s, i) => line2(chip('v' + i, undefined, '', s.c[0], esc(s.t)), serveText(s).map(told).join('<br>'))).join(''), 'sv')}</section>` : '';
function mechLegend(m) {
  const l = [], kinds = [m.sv.some(s => s.h) && 'heal', m.sv.some(s => !s.h) && 'serve'].filter(Boolean);
  if (m.ev.length) l.push([, 'event', signIcon('event')]);
  if (m.lk.some(q => !q.sw)) l.push([, 'lock', signIcon('lock')]);
  if (m.lk.some(q => q.sw) || m.ob.some(o => o.t === 'switch')) l.push([, 'switch', signIcon('switch')]);
  if (m.ob.some(o => o.t === 'barrier')) l.push([, 'barrier', signIcon('barrier')]);
  if (kinds.length) l.push([, 'service', kinds.map(signIcon).join('')]);
  return l;
}
/* the same for an exported image */
const mechExport = m => ({
  pre: m.pr.map(([a, b, c]) => [['text', c ? b + c : `${a}, needs ${b}`]]), events: m.ev.map(e => [['dot', e.t], ...(markedEvents(m).includes(e) ? [['miss', ...m.mi[e.k]]] : []), ['note', '\u2192 ' + e.n]]), locks: m.lk.map(l => [['dot', l.t]]),
  obstacles: [...new Set(m.ob.map(obName))].map(t => { const n = m.ob.filter(o => obName(o) === t).length; return [['dot', n > 1 ? t.replace(/^\w+/, `$& x${n}`) : t]]; }), service: m.sv.map(s => [['dot', s.t], ...serveText(s).map(t => ['note', t])]),
});
