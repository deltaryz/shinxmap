/* shinxmap, 11 of 13: "Export PNG", an open map as one image, laid out like the tool this site grew out of (../area_overview.py): title bar in the
   game's font, the map with everything on it, then a grid of its data. It shows the map, never the player: no ticks, no Trainer ID, no saved position. */
'use strict';
/* the looks of everything below the map. The page's own colors are in use; `plain` is the look up to 2.8.3, kept on purpose and not reachable from the page (delta): INK = LOOKS.plain */
const TINT = {red: '#c4282d', green: '#1d8038', blue: '#2a56d6', yellow: '#b58600', gold: '#a56f14', silver: '#737d98', crystal: '#0f8ea8'}, tintOf = g => TINT[shortName(g).toLowerCase()];      // the bar with the game's name, in both looks (delta)
const LOOKS = {
  purple: {name: '#8cc3ff', pct: '#a5e6a0', lv: '#f5b482', catch: '#bea5f0', head: '#ffd23f', move: '#a5d6a0', text: '#f3eaff', title: '#f3eaff', dim: '#b9a3d6', line: '#4a2e6b', bar: '#3a2157', back: '#2a1640', warn: '#ffb38a', row: 'rgba(255,255,255,.045)', shade: true, heads: 'Grotesk, Inter', weight: 400, edge: '#1b1026', tile: '#0d0a12'},
  plain: {name: '#8cc3ff', pct: '#a5e6a0', lv: '#f5b482', catch: '#bea5f0', head: '#ffc850', move: '#a0c8a0', text: '#dcdce1', title: '#d2d2dc', dim: '#a0a0af', line: '#3c3c4b', bar: '#28283a', back: '#14141e', warn: '#e6a0a0', row: null, shade: false, heads: 'Inter', weight: 500, edge: '#1b1026', tile: '#0d0a12'},
};
LOOKS.black = {...LOOKS.purple, line: '#38383f', bar: '#222226', back: '#0f0f12', edge: '#000', tile: '#0d0d0f'};      // the one in use (delta); the page stays purple
let INK = LOOKS.black;
/* a raised bar as on the page: --up over its color, a light top edge, a dark line and a soft shadow below it */
function raised(ctx, x, y, w, h, col, drop) {
  const fill = (y, h, stops) => { const g = ctx.createLinearGradient(0, y, 0, y + h); for (const [at, c] of stops) g.addColorStop(at, c); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h); if (!INK.shade) return; fill(y, h, [[0, 'rgba(255,255,255,.13)'], [.55, 'rgba(255,255,255,.03)'], [1, 'rgba(0,0,0,.12)']]);
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x, y, w, 1); fill(y + h, drop, [[0, 'rgba(8,3,14,.5)'], [.35, 'rgba(8,3,14,.24)'], [.7, 'rgba(8,3,14,.07)'], [1, 'rgba(8,3,14,0)']]);
}

/* ---------- what is in the image: [{title, note, cells: [[line, ...], ...]}]. A line is [kind, text ...]; exportText() lists the texts for the tests ---------- */
function exportSections(m) {
  const out = [], e = m.e, sec = (title, cells, note) => { cells = cells.filter(c => c.length); if (cells.length) out.push({title, note, cells}); };
  const table = ([rate, l], sub) => [...(sub ? [['sub', sub]] : []), ['cols', rate ? `Rate: ${ratePct(rate)}` : ''], ...l.map(q => ['mon', species(q[0]), q[1].toFixed(1) + '%', q[2].replace('-', '\u2013'), q[3] === null ? '?' : String(q[3])])];
  /* the same table under several headings is shown once, with all of them */
  const each = (names, tables, pre = '') => { const by = new Map(); tables.forEach((t, i) => { if (t && t[1].length) { const k = JSON.stringify(t); by.set(k, [...(by.get(k) || []), names[i]]); } }); return [...by].map(([k, l]) => table(JSON.parse(k), [pre, l.length === names.length && names === HOURS ? '' : l.join(', ')].filter(Boolean).join(': '))); };
  const mech = mechExport(m); sec('Prerequisites', mech.pre); sec('Events', mech.events);
  if (GEN2) {
    const both = (a, b, f) => [...(e[a] ? f(e[a], '') : []), ...(e[b] ? f(e[b], `Swarm, after ${m.sw}\u2019s phone call`) : [])], timed = (t, pre) => each(HOURS, HOURS.map((_, i) => t[i]), pre);
    if (e.bug) sec('Bug-Catching Contest', [table([0, e.bug])], 'Tuesday, Thursday, Saturday');
    sec(m.cave ? 'Wild Pok\u00e9mon' : 'Grass', both('g', 'sg', timed));
    sec('Surfing', both('s', 'ss', (t, pre) => [table(t, pre)]));
    sec('Fishing', both('r', 'sr', (r, pre) => ['Old Rod', 'Good Rod', 'Super Rod'].flatMap((n, i) => r[i] ? each(['Day', 'Night'], r[i].map(l => [0, l]), [pre, n].filter(Boolean).join(', ')).map((t, _, all) => { if (all.length === 1) t[0] = ['sub', [pre, n].filter(Boolean).join(', ')]; return t; }) : [])));
    if (e.tree) sec('Headbutt trees', [0, 1, 2].map(i => table([[80, 50, 10][i], e.tree[i ? 0 : 1]], ['Rare', 'Good', 'Bad'][i])));
    if (e.rock) sec('Rock Smash', [table([40, e.rock[0]])]);
    if (e.roam) sec('Roaming', [table(roamers(e))], 'While on this route, after Burned Tower');
  } else {
    if (e.g[1].length) sec(m.t === 0 || m.t === 3 || m.t === 23 ? 'Grass' : 'Wild Pok\u00e9mon', [table(e.g)]);
    if (e.s[1].length) sec('Surfing', [table(e.s)]);
    sec('Fishing', [m.water ? table([0, G.rods.old], 'Old Rod') : [], m.water ? table([0, G.rods.good], 'Good Rod') : [], e.r.length ? table([0, e.r], 'Super Rod') : []]);
  }
  const miss = k => [...(m.mi[k] ? [['miss', m.mi[k][0], m.mi[k][1]]] : []), ...(m.cd[k] ? [['note', m.cd[k]]] : [])], list = (l, ks, at) => l.map((i, j) => [['dot', itemName(i[at])], ...miss(ks && ks[j])]);
  const team = p => p.flatMap(q => [['pk', q[0], 'L' + q[1], q[3] ? 'holds ' + q[3] : ''], ...(q[2].length ? [['moves', ...q[2]]] : [])]);
  sec('Trainers', m.tr.map(t => {
    const l = [{p: t.p || [], n: t.n, t: t.th}, ...(t.re || [])], kind = l.length > 1 && l[1].t, phone = kind === 'Phone rematch';
    const name = (q, i) => l.length === 1 ? '' : kind === 'Depends on your starter' ? `Player\u2019s starter: ${playerStarter(q)}` : kind === 'The second grunt' ? `Grunt ${i + 1}` : phone ? i ? `Rematch ${i}` : '' : t.th ? q.t : `Team ${i + 1}`;
    return [['trainer', `#${t.id}`, trainerName(t)], ...miss(t.k), ...wonFrom(m, t).flatMap(q => [['won', 'Reward: ' + (q.mon ? `${species(q.n)} L${q.l}` : itemName(q.n))], ...(q.k === t.k ? [] : miss(q.k))]), ...(t.fl ? [['fly', 'Trainer-Fly glitch tile', t.fl[3] ? `#${t.fl[3].join(', #')} sees it too` : '']] : []), ...l.flatMap((q, i) => [...(name(q, i) ? [[phone ? 'again' : 'sub', name(q, i) + (q.n && q.n !== t.n ? `, ${q.n}` : '')]] : []), ...team(q.p)])];
  }));
  sec('Items', list(m.vi, m.vk, 2)); sec('Hidden items', list(m.hi, m.hk, 2).map((l, j) => isBroken(m.hk[j]) ? [l[0], ['note', 'Broken hidden item (1 of 6 at a time)'], ...l.slice(1)] : l));
  sec('Locks', mech.locks); sec('Obstacles', mech.obstacles); sec('Service', mech.service);
  sec('Shops', m.sh.map(q => [['trainer', q.t, q.w || ''], ...(q.mi ? [['miss', ...q.mi]] : []), ...q.l.flatMap(([n, p, l, note]) => [['row', l ? `${species(n)} L${l}` : itemName(n), q.c ? `${p} ${q.c}` : `\u00a5${p}`], ...(note ? [['note', note]] : [])])]));
  const stat = n => [['pk', species(n), G.st[n][1].join(', ')], ...G.st[n][0].map((v, i) => ['row', STAT[i], String(v)])];
  sec('Trades', m.td.map(t => [['trainer', `Gives ${species(t.get)}, wants ${species(t.want)}`, ''], ...miss(t.k), ...stat(t.get), ...(t.evo ? stat(t.evo) : []), ...[`Nickname ${t.nick}`, ...t.f].map(x => ['text', x])]));
  const mons = gift => { const l = m.pm.filter(p => (p.t === 'gift') === gift && !p.by), n = {}, traps = l.filter(p => p.h === TRAP); for (const p of traps) { const k = `${species(p.n)} L${p.l}`; n[k] = (n[k] || 0) + 1; }
    return [...l.filter(p => p.h !== TRAP).map(p => [['pk', species(p.n), 'L' + p.l], ...(p.h ? [['text', p.h]] : []), ...miss(p.k), ...(p.sp ? [['text', p.sp.join(', ')]] : [])]), traps.length ? [['sub', 'Floor traps'], ...Object.entries(n).map(([k, c]) => ['row', k, '\u00d7' + c]), ...miss(traps[0].k)] : []]; };
  sec('Gift Pok\u00e9mon', mons(true)); sec('Overworld Pok\u00e9mon', mons(false));
  const weekly = new Set((m.wk || []).map(w => w.k)), xt = m.xt.map((i, j) => [i, m.xk[j]]).filter(q => !weekly.has(q[1]) && !q[0].by);
  for (const [title, one, tree] of [['Gifts', 'Gift', false], ['Trees', 'Tree', true]]) sec(title, xt.filter(q => (q[0][0] === 'tree') === tree).map(([i, k]) => [['dot', `${one}: ${itemName(i[3])}`], ...miss(k)]));
  if (m.wk) sec('Weekday', m.wk.map(w => [['sub', w.d.length === 7 ? 'Every day' : w.d.map(d => DAYS[d]).join(', ')], ['text', w.t], ...(w.w ? [['note', w.w]] : []), ...(w.n ? [['note', w.n]] : []), ...(w.l || []).map(l => ['row', l[0], `\u00a5${l[1]}`])]));
  return out;
}
const exportText = m => [m.n, ...exportSections(m).flatMap(s => [s.title, s.note || '', ...s.cells.flat().flatMap(l => l[0] === 'miss' ? [l[2]] : l.slice(1))])].filter(Boolean);

/* ---------- drawing ---------- */
const SEX = {'\u2642': new Path2D('M4.6 4.2A3.2 3.2 0 1 0 4.7 4.2M7 5l3.6-3.6M7.6 1.2h3.2v3.2'), '\u2640': new Path2D('M6 1A3.2 3.2 0 1 0 6.1 1M6 7.4v4.2M4 9.6h4')};
const ARROW = new Path2D('M12 8H4M7.5 4.5L4 8l3.5 3.5');
const F = (px, w = 500) => w === 700 ? `700 ${px}px ${INK.heads}` : `${w === 500 ? INK.weight : w} ${px}px Inter`;      // as on the page: headings and names of trainers in Grotesk, the rest in Inter
/* text with the two gender signs drawn, since the site's fonts do not have them. Returns the width; col null only measures */
function write1(ctx, text, x, y, px, col, w = 500) {
  let at = x; ctx.font = F(px, w); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const p of String(text).split(/([\u2642\u2640])/)) if (SEX[p]) {
    if (col) { ctx.save(); ctx.translate(at + px * .08, y - px * .78); ctx.scale(px * .85 / 12, px * .85 / 12); ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(SEX[p]); ctx.restore(); ctx.font = F(px, w); } at += px * .95;
  } else if (p) { if (col) { ctx.fillStyle = col; ctx.fillText(p, at, y); } at += ctx.measureText(p).width; }
  return at - x;
}
function wrapped(ctx, text, px, max, w) {                   // lines no wider than max
  const out = []; let l = '';
  for (const q of String(text).split(' ')) { const t = l ? l + ' ' + q : q; if (l && write1(ctx, t, 0, 0, px, null, w) > max) { out.push(l); l = q; } else l = t; }
  out.push(l); return out;
}
function box(ctx, x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.fill(); }
/* one cell of the grid, w wide (layout units); returns its height. paint false: only measure */
function cell(ctx, lines, x, y0, w, paint) {
  let y = y0 + 6; const L = x + 10, R = x + w - 10, W = R - L, right = (t, r, base, px, col) => { const q = write1(ctx, t, 0, 0, px, null); if (paint) write1(ctx, t, r - q, base, px, col); return q; };
  const para = (t, col, px = 13, left = L, wt = 500) => { for (const l of wrapped(ctx, t, px, R - left, wt)) { if (paint) write1(ctx, l, left, y + px, px, col, wt); y += px + 5; } };
  for (const [i, [k, a, b, c, d]] of lines.entries()) {
    if (k === 'sub') { if (i) y += 6; const top = y; INK.shade ? para(a, INK.text, 14, L, 700) : para(a, INK.text, 13); if (paint && !INK.shade) { ctx.fillStyle = INK.dim; ctx.fillRect(L, y - 2, Math.min(W, write1(ctx, a, 0, 0, 13, null)), 1); } y += y > top ? 4 : 0; }
    else if (k === 'again') { y += 6; if (paint) { const w = W * .875, g = ctx.createLinearGradient(L, 0, L + w, 0); g.addColorStop(.75, INK.line + 'a6'); g.addColorStop(1, INK.line + '00'); ctx.fillStyle = g; ctx.fillRect(L, y, w, 1); } y += 8; if (paint) ctx.globalAlpha = .7; para(a, INK.head, 13, L, 600); ctx.globalAlpha = 1; y += 4; }      // a phone rematch: a line of 7/8 above it, at 65%, its last quarter fading out, its name in a paler yellow and the plain font, not like the trainer's (delta)
    else if (k === 'cols') { if (a && paint) write1(ctx, a, L, y + 13, 13, INK.text); right('%', L + W * .62, y + 13, 13, INK.pct); right('Levels', L + W * .82, y + 13, 13, INK.lv); right('Catch', R, y + 13, 13, INK.catch); y += 19; if (paint) { ctx.fillStyle = INK.line; ctx.fillRect(L, y, W, 1); } y += 5; }
    else if (k === 'mon') { if (paint && INK.row && (i - lines.findIndex(q => q[0] === 'cols')) % 2) { ctx.fillStyle = INK.row; ctx.fillRect(L - 4, y - 1, W + 8, 22); } if (paint) write1(ctx, a, L, y + 15, 15, INK.name, 600); right(b, L + W * .62, y + 15, 15, INK.pct); right(c, L + W * .82, y + 15, 15, INK.lv); right(d, R, y + 15, 15, INK.catch); y += 22; }
    else if (k === 'trainer') { const t = [a, b].filter(Boolean); if (a[0] === '#') { const n = a.slice(1), px = n.length > 1 ? 13 : 14, t = write1(ctx, n, 0, 0, px, null, 700), q = 22; if (paint) { box(ctx, L, y - .5, q, q, 6, '#c25400'); write1(ctx, n, L + (q - t) / 2, y + 10.5 + px * .36, px, '#fff', 700); } para(b, INK.head, 15, L + q + 8, 700); }      // the number as on the page: white in a rounded square (delta)
    else { para(a, INK.head, 15, L, 700); if (t[1]) para(b, INK.dim, 13); } y += 3; }
    else if (k === 'pk') { y += i ? 3 : 0; const q = write1(ctx, a, L, y + 15, 15, paint && '#fff', 600), n = write1(ctx, b, 0, 0, 14, null); if (q + n + 10 > W) { y += 20; para(b, INK.text, 14); } else { if (paint) write1(ctx, b, L + q + 10, y + 15, 14, INK.text); y += 21; } if (c) para(c, INK.dim, 13); }
    else if (k === 'moves') { const l = [a, b, c, d].filter(Boolean); for (let j = 0; j < l.length; j += 2) { if (paint) { write1(ctx, l[j], L + 6, y + 13, 13, INK.move); if (l[j + 1]) write1(ctx, l[j + 1], L + W / 2, y + 13, 13, INK.move); } y += 18; } y += 3; }
    else if (k === 'row') { const q = right(b, R, y + 13, 13, INK.dim), was = y; for (const l of wrapped(ctx, a, 14, W - q - 12, 500)) { if (paint) write1(ctx, l, L, y + 13, 14, INK.text); y += 19; } y = Math.max(y, was + 19); }
    else if (k === 'won') para(a, '#ff9a4d', 14, L, 600);      // what winning brings
    else if (k === 'dot') para(a, INK.text, 14, L, 600);
    else if (k === 'miss') {      // a warning in color; a choice is none
      if (paint) { ctx.save(); ctx.translate(L + 7, y + 8.5); ctx.scale(.62, .62); ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = MARK[a]; ctx.fill(missPath[a][0]); ctx.lineWidth = 2.8; ctx.strokeStyle = INK.back; ctx.stroke(missPath[a][1]); ctx.restore(); } para(b, a === 'one' ? INK.text : INK.warn, 13, L + 20); }
    else if (k === 'fly') { if (paint) { ctx.save(); ctx.translate(L, y + 1); ctx.scale(.9, .9); ctx.fillStyle = '#c82d00'; ctx.fillRect(0, 0, 16, 16); ctx.fillStyle = '#d9793a'; ctx.fillRect(1, 1, 14, 14); ctx.lineCap = ctx.lineJoin = 'round'; for (const [lw, col] of [[4.5, '#1b1026'], [2, FLY]]) { ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(ARROW); } ctx.restore(); } para([a, b].filter(Boolean).join(', '), INK.dim, 13, L + 20); }
    else para(a, k === 'note' ? INK.dim : INK.text, 13);
  }
  return y + 8 - y0;
}
/* every section is a bar, then its cells, each in the column that is shortest so far. */
function grid(ctx, secs, w, cols, paint, top = 0) {
  let y = top; const cw = w / cols;
  for (const s of secs) {
    if (paint) { raised(ctx, 0, y, w, 26, INK.bar, 10); write1(ctx, s.title, 10, y + 18, 14, INK.title, 700); if (s.note) { const q = write1(ctx, s.title, 0, 0, 14, null, 700); write1(ctx, s.note, q + 24, y + 18, 13, INK.dim); } }
    y += 26; const h = Array(cols).fill(y), small = s.cells.every(c => c.length === 1);
    for (const c of s.cells) { const i = h.indexOf(Math.min(...h)); if (!small && h[i] > y && paint) { ctx.fillStyle = INK.line; ctx.fillRect(i * cw + 10, h[i], cw - 20, 1); } h[i] += cell(ctx, c, i * cw, h[i], cw, paint) - (small ? 6 : 0); }
    const end = Math.max(...h) + 6; if (paint) { ctx.fillStyle = INK.line; for (let i = 1; i < cols; i++) ctx.fillRect(i * cw, y, 1, end - y); } y = end;
  }
  return y;
}
/* where everything goes. The map always fills its part from edge to edge, no empty strips (delta), at a whole step, the largest that keeps the image within what a phone can hold.
   Under each other: title, map, bar, grid. A map taller than wide: title and map on the left, bar and grid on the right, the text as large as makes both sides equally high (two to four times its size at most, by the height of the image); with too little data to fill a quarter of that side, under each other, unless the map is twice as tall as wide */
const EDGE = 8192;
function exportPlan(m, ctx, secs, area) {
  const high = (cols, w) => Math.ceil(grid(ctx, secs, w, cols, false)), sizes = [1, 2, 3, 4, 5, 6].map(c => high(c, c * 400)), tall = m.ph > m.pw, most = Math.max(4, Math.ceil(1200 / (tall ? m.ph : m.pw)));
  const base = s => { const mw = m.pw * s, unit = clamp(Math.floor(mw / 180), 1, 6); return {s, mw, unit, bar: unit * 40}; }, bar2 = (u, lines, cols) => barHigh(barStep(u, cols), lines), fits = (W, H) => W <= EDGE && H <= EDGE && W * H <= area;
  if (tall && secs.length) search: for (const [least, large] of [[2, 2600], [1, 1e9]]) for (let s = most; s >= least; s--) {      // first with text one can read when the whole image is on the screen, then any
    const b = base(s), H = b.bar + m.ph * s, cap = clamp(H / 1400, 2, 4), at = sizes.map((h, i) => { for (let k = barStep(cap, i + 1); ; k--) { const u = Math.min(cap, k + .49, (H - 1 - barHigh(k, 1)) / h); if (k === 1 || barStep(u, i + 1) === k) return u; } }), c = at.findIndex(u => u >= Math.max(1, H / large)); if (c < 0) continue;
    const u = at[c], gw = Math.round((c + 1) * 400 * u), W = b.mw + gw, head = bar2(u, 1, c + 1); if (head + Math.ceil(sizes[c] * u) > H || !fits(W, H)) continue;
    if (m.ph < m.pw * 2 && (sizes[c] + 36) * u < H / 4) break search;
    return {...b, W, H, cols: c + 1, u, head, side: true, gx: b.mw, gw, headY: 0};
  }
  for (let s = Math.max(4, Math.ceil(1200 / m.pw)); s > 0; s--) {
    const b = base(s), W = b.mw, cols = W < 1200 ? Math.max(1, Math.floor(W / 400)) : Math.max(3, Math.ceil(W / 800)), u = W / cols / 400, head = bar2(u, 2, cols), headY = b.bar + m.ph * s, H = headY + head + Math.ceil(high(cols, W / u) * u);
    if (fits(W, H) || s === 1) return {...b, W, H, cols, u, head, side: false, gx: 0, gw: W, headY};
  }
}
const sheet = {}, art = src => sheet[src] || (sheet[src] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { sheet[src] = null; no(new Error('font')); }; i.src = `${src}?v=${VERSION}`; })), titleFont = () => art('textfont.png'), credit = () => art('../shared/credit.png').catch(() => null);      // without the credit there is still an image
const CODES = c => c >= 'A' && c <= 'Z' ? c.charCodeAt(0) - 65 : c >= '0' && c <= '9' ? c.charCodeAt(0) + 70 : {"'": 0x60, '.': 0x68, '(': 0x1a, ')': 0x1b, '-': 0x63, '\u00c9': GEN2 ? 0x6a : 0x3a}[c];
const RIM = 2;      // how thick the dark lines at the game's bar are
/* The site's name is pixel art, so it only grows in whole steps, and the game's bar is sized to it: the logo is 26 of every 34 pixels of the bar (delta) */
const HEAD = 30, GAP = 11;      // credit.png: the head, a gap, the name
const NARROW = 340;      // what the logo and the longest name, CRYSTAL (US), take of the bar at step 1. A bar with less room takes a smaller step: name, logo and bar stay in proportion
const gameSaid = () => `${shortName(G.game)} (${isJP(G.game) ? 'JP' : 'US'})`.toUpperCase();
const barStep = (u, cols) => { const k = Math.max(1, Math.round(u)); return k > 1 && cols * 400 * u < NARROW * k ? k - 1 : k; }, barHigh = (k, lines) => 34 * k + RIM * lines;
async function exportCanvas(m, area) {
  await Promise.all([titleFont(), credit(), document.fonts.load(font(15, 600)), ...[500, 600, 700].map(w => document.fonts.load(F(15, w)))]);
  const c = document.createElement('canvas'); c.width = c.height = 1; const ctx = c.getContext('2d', {alpha: false}), secs = exportSections(m), p = exportPlan(m, ctx, secs, area), {W, H, s, u, unit, mw} = p;
  c.width = W; c.height = H; ctx.fillStyle = INK.back; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
  // title bar: five rows of tiles, the name in the third
  const t = unit * 8, img = await titleFont(), put = (i, x, y) => ctx.drawImage(img, i % 16 * 8, (i >> 4) * 8, 8, 8, x, y, t, t), n = Math.floor(mw / t), pad = (mw - n * t) >> 1;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, mw, p.bar);
  for (let i = 0; i < n; i++) for (const [r, l, mid, e] of [[0, 128, 129, 130], [4, 132, 129, 133]]) put(i ? i === n - 1 ? e : mid : l, pad + i * t, r * t);
  for (let r = 1; r < 4; r++) { put(131, pad, r * t); put(131, pad + (n - 1) * t, r * t); }
  const name = [...m.n.toUpperCase()], l = 8 * clamp(Math.floor((n - 4) * t / name.length / 8), 1, unit), tx = Math.round((mw - name.length * l) / 2), ty = Math.round((p.bar - l) / 2);      // a long name in smaller letters
  name.forEach((q, i) => { const c = CODES(q); if (c !== undefined) ctx.drawImage(img, c % 16 * 8, (c >> 4) * 8, 8, 8, tx + i * l, ty, l, l); });
  // the map, with the page's own marks as they look with the tracker off
  for (let cy = 0; cy * CHUNK < m.ph; cy++) for (let cx = 0; cx * CHUNK < m.pw; cx++) { const q = chunk(m, 0, cx, cy); ctx.drawImage(q, cx * CHUNK * s, p.bar + cy * CHUNK * s, q.width * s, q.height * s); }
  const d = clamp(s / 2, 1, 2), v = Object.assign(Object.create(View.prototype), {maps: [m], marks: m.m.filter(k => k.c.length), x: 0, y: 0, s: s / d, d, w: m.pw * s / d, h: m.ph * s / d, o: {}, hover: null, press: null, glow: [], used: [], flush: true}), was = opts;
  ctx.save(); ctx.beginPath(); ctx.rect(0, p.bar, mw, m.ph * s); ctx.clip(); ctx.setTransform(d, 0, 0, d, 0, p.bar);
  try { opts = {...opts, on: false, hb: false}; drawLoops(v, ctx); drawMapOverlay(v, ctx); p.loops = v.loops; const l = exitPlaces(v, ctx); drawExitNames(ctx, l); p.exits = l.map(({a, l, hit, far, off}) => ({a, t: l.join(' '), hit, far, off})); } finally { opts = was; }
  ctx.restore(); trimChunks();
  // the game, then the grid
  const {gx, gw, headY: y} = p, k = barStep(u, p.cols), px = 18 * k, said = gameSaid(), wide = write1(ctx, said, 0, 0, px, null, 700), q = await credit();
  const rim = p.side ? 0 : RIM, mid = y + (p.head - RIM + rim) / 2;      // a dark line below it, and above it where it lies under the map (delta)
  raised(ctx, gx, y + rim, gw, p.head - RIM - rim, tintOf(G.game), 0); ctx.fillStyle = INK.edge; ctx.fillRect(gx, y + p.head - RIM, gw, RIM); if (rim) ctx.fillRect(gx, y, gw, rim);
  // the site's name in a black tile at the right end, and mirrored at the left end where the game's name still has room between them (delta)
  let from = gx, to = gx + gw; p.tiles = [];
  if (q) {
    const w = (q.width + 20) * k, cut = [[0, HEAD], [HEAD + GAP, q.width - HEAD - GAP]], two = gw >= 2 * (w + RIM) + wide + 24 * k; p.ck = k; p.cy = Math.round(mid - q.height * k / 2);
    const tile = (x, line, order) => { raised(ctx, x, y + rim, w, p.head - RIM - rim, INK.tile, 0); ctx.fillStyle = INK.edge; ctx.fillRect(line, y, RIM, p.head); ctx.imageSmoothingEnabled = false; let at = x + 10 * k; for (const i of order) { const [sx, sw] = cut[i]; ctx.drawImage(q, sx, 0, sw, q.height, at, p.cy, sw * k, q.height * k); p.tiles.push([sx, sw, at]); at += (sw + GAP) * k; } };
    to -= w + RIM; tile(to + RIM, to, [0, 1]); if (two) { tile(gx, gx + w, [1, 0]); from += w + RIM; }
  }
  write1(ctx, said, (from + to - wide) / 2, mid + px * .36, px, '#fff', 700);
  ctx.save(); ctx.translate(gx, y + p.head); ctx.scale(u, u); grid(ctx, secs, gw / u, p.cols, true); ctx.restore();
  if (p.side) { ctx.fillStyle = INK.line; ctx.fillRect(gx, p.head, Math.max(1, Math.round(u)), H - p.head); }
  return {c, plan: p};
}
/* the finished file. A browser that runs out of room gives an empty canvas or no file: then again, smaller */
async function exportFile(m) {
  let area = matchMedia('(pointer:coarse)').matches ? 9e6 : 16e6;
  for (let i = 0; i < 4; i++, area /= 2) {
    let r = null; try { r = await exportCanvas(m, area); const {c} = r, px = c.getContext('2d').getImageData(r.plan.mw >> 1, 1, 1, 1).data, blob = px[0] > 200 && await new Promise(f => c.toBlob(f, 'image/png')); if (blob && blob.size > 1000) return {blob, plan: r.plan, name: `shinxmap-${G.game.replace(/^green$/, 'green-jp')}-${slug(m)}.png`}; }
    catch (e) { if (e.message === 'font') throw e; } finally { if (r) r.c.width = r.c.height = 0; }
  }
  throw new Error('no image');
}
async function exportMap(b) {
  if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', true); b.classList.remove('failed');
  try {
    const {blob, name} = await exportFile(cur), file = new File([blob], name, {type: 'image/png'}), touch = matchMedia('(pointer:coarse)').matches || shinxApp.noLinks;      // an iPad with a mouse, from the Home Screen: no link there either
    if (touch && navigator.canShare && navigator.canShare({files: [file]})) try { await navigator.share({files: [file]}); return; } catch (e) { if (e.name === 'AbortError') return; }
    if (touch) showImage(blob, name); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; shinxApp.hush(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
  } catch (e) { b.classList.add('failed'); } finally { b.removeAttribute('aria-busy'); }
}
/* phones without a share sheet: the image itself, to press and hold. A tap, or Escape, closes it: a long image leaves nothing beside it */
function showImage(blob, name) {
  const box = $('shot'), i = new Image(); i.src = URL.createObjectURL(blob); i.alt = name; box.replaceChildren(i); box.hidden = false;
}
function closeShot() { const i = $('shot').firstChild; if (i) { URL.revokeObjectURL(i.src); i.remove(); } $('shot').hidden = true; }
$('shot').onclick = closeShot;
