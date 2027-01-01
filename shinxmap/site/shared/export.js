/* shinxmap, 12 of 15: "Export PNG", an open map as one image, laid out like the tool this site grew out of: title bar in the
   game's font, the map with everything on it, then a grid of its data. It shows the map, never the player: no ticks, no Trainer ID, no saved position. */
'use strict';
/* the looks of everything below the map. The page's own colors are in use; `plain` is the look up to 2.8.3, kept on purpose and not reachable from the page (delta): INK = LOOKS.plain */
const TINT = {red: '#c4282d', green: '#1d8038', blue: '#2a56d6', yellow: '#b58600', gold: '#a56f14', silver: '#737d98', crystal: '#16a8c6'}, tintOf = g => TINT[shortName(g).toLowerCase()];      // the bar with the game's name, in both looks (delta)
const LOOKS = {
  purple: {name: '#8cc3ff', pct: '#a5e6a0', lv: '#f5b482', catch: '#bea5f0', head: '#ffd23f', move: '#a5d6a0', text: '#f3eaff', title: '#f3eaff', dim: '#b9a3d6', line: '#4a2e6b', bar: '#3a2157', back: '#2a1640', warn: '#ffb38a', row: 'rgba(255,255,255,.045)', shade: true, heads: 'Grotesk, Inter', weight: 400, edge: '#1b1026', tile: '#0d0a12'},
  plain: {name: '#8cc3ff', pct: '#a5e6a0', lv: '#f5b482', catch: '#bea5f0', head: '#ffc850', move: '#a0c8a0', text: '#dcdce1', title: '#d2d2dc', dim: '#a0a0af', line: '#3c3c4b', bar: '#28283a', back: '#14141e', warn: '#e6a0a0', row: null, shade: false, heads: 'Inter', weight: 500, edge: '#1b1026', tile: '#0d0a12'},
};
LOOKS.black = {...LOOKS.purple, line: '#38383f', bar: '#222226', back: '#0f0f12', edge: '#000', tile: '#0d0d0f'};      // the one in use (delta); the page stays purple
let INK = LOOKS.black;
const fade = (ctx, y, h, stops) => { const g = ctx.createLinearGradient(0, y, 0, y + h); for (const [at, c] of stops) g.addColorStop(at, c); return g; };
/* a raised bar as on the page: --up over its color, a light top edge, a dark line and a soft shadow below it */
function raised(ctx, x, y, w, h, col, drop) {
  const fill = (y, h, stops) => { ctx.fillStyle = fade(ctx, y, h, stops); ctx.fillRect(x, y, w, h); };
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h); if (!INK.shade) return; fill(y, h, [[0, 'rgba(255,255,255,.13)'], [.55, 'rgba(255,255,255,.03)'], [1, 'rgba(0,0,0,.12)']]);
  ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x, y, w, 1); fill(y + h, drop, [[0, 'rgba(8,3,14,.5)'], [.35, 'rgba(8,3,14,.24)'], [.7, 'rgba(8,3,14,.07)'], [1, 'rgba(8,3,14,0)']]);
}

/* ---------- what is in the image: [{title, note, cells: [[line, ...], ...]}]. A line is [kind, text ...]; exportText() lists the texts for the tests.
   With a picture beside them: 'mon' a row of a table, 'pk' one of a team, 'one' a single Pokemon, whose number of steps comes last, with every line up to 'end' or the next one of these; 'has' a row of a list and 'wonmon' what winning brings ---------- */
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
    sec('Fishing', both('r', 'sr', (r, pre) => ['Old Rod', 'Good Rod', 'Super Rod'].flatMap((n, i) => r[i] ? each(['Day', 'Night'], r[i].map(l => [50, l]), [pre, n].filter(Boolean).join(', ')).map((t, _, all) => { if (all.length === 1) t[0] = ['sub', [pre, n].filter(Boolean).join(', ')]; return t; }) : [])));
    if (e.tree) sec('Headbutt trees', [0, 1, 2].map(i => table([[80, 50, 10][i], e.tree[i ? 0 : 1]], ['Rare', 'Good', 'Bad'][i])));
    if (e.rock) sec('Rock Smash', [table([40, e.rock[0]])]);
    if (e.roam) sec('Roaming', [table(roamers(e))], 'While on this route, after Burned Tower');
  } else {
    if (e.g[1].length) sec(m.t === 0 || m.t === 3 || m.t === 23 ? 'Grass' : 'Wild Pok\u00e9mon', [table(e.g)]);
    if (e.s[1].length) sec('Surfing', [table(e.s)]);
    sec('Fishing', [m.water ? table([rodRate(0), G.rods.old], 'Old Rod') : [], m.water ? table([rodRate(1), G.rods.good], 'Good Rod') : [], e.r.length ? table([rodRate(2, e.r), e.r], 'Super Rod') : []]);
  }
  const miss = k => [...(m.mi[k] ? [['miss', m.mi[k][0], m.mi[k][1]]] : []), ...(m.cd[k] ? [['note', m.cd[k]]] : [])], list = (l, ks, at) => l.map((i, j) => [['dot', itemName(i[at])], ...miss(ks && ks[j])]);
  const team = p => p.flatMap(q => [['pk', q[0], 'L' + q[1], q[3] ? 'holds ' + q[3] : ''], ...(q[2].length ? [['moves', ...q[2]]] : [])]);
  sec('Trainers', m.tr.map(t => {
    const l = [{p: t.p || [], n: t.n, t: t.th}, ...(t.re || [])], kind = l.length > 1 && l[1].t, phone = kind === 'Phone rematch';
    const name = (q, i) => l.length === 1 ? '' : kind === 'Depends on your starter' ? `Player\u2019s starter: ${playerStarter(q)}` : kind === 'The second grunt' ? `Grunt ${i + 1}` : phone ? i ? `Rematch ${i}` : '' : t.th ? q.t : `Team ${i + 1}`;
    return [['trainer', `#${t.id}`, trainerName(t)], ...miss(t.k), ...wonFrom(m, t).flatMap(q => [[q.mon ? 'wonmon' : 'won', 'Reward: ' + (q.mon ? `${species(q.n)} L${q.l}` : itemName(q.n))], ...(q.k === t.k ? [] : miss(q.k))]), ...(t.fl ? [['fly', 'Trainer-Fly glitch tile', t.fl[3] ? `#${t.fl[3].join(', #')} sees it too` : '']] : []), ...l.flatMap((q, i) => [...(name(q, i) ? [[phone ? 'again' : 'sub', name(q, i) + (q.n && q.n !== t.n ? `, ${q.n}` : '')]] : []), ...team(q.p)])];
  }));
  const mons = gift => { const l = m.pm.filter(p => (p.t === 'gift') === gift && !p.by), n = {}, traps = l.filter(p => p.h === TRAP); for (const p of traps) { const k = `${species(p.n)} L${p.l}`; n[k] = (n[k] || 0) + 1; }
    return [...l.filter(p => p.h !== TRAP).map(p => [['two', species(p.n), 'L' + p.l], ...(p.h ? [['text', p.h]] : []), ...miss(p.k), ...(p.sp ? [['end'], ...p.sp.map(n => ['has', species(n), ''])] : [])]), traps.length ? [['sub', 'Floor traps'], ...Object.entries(n).map(([k, c]) => ['has', k, '\u00d7' + c]), ...miss(traps[0].k)] : []]; };
  sec('Overworld Pok\u00e9mon', mons(false));      // before the items (delta), other than on the page
  sec('Items', list(m.vi, m.vk, 2)); sec('Hidden items', list(m.hi, m.hk, 2).map((l, j) => isBroken(m.hk[j]) ? [l[0], ['note', 'Broken hidden item (1 of 6 at a time)'], ...l.slice(1)] : l));
  sec('Locks', mech.locks); sec('Obstacles', mech.obstacles); sec('Service', mech.service);
  sec('Shops', m.sh.map(q => [['trainer', q.t, q.w || ''], ...(q.mi ? [['miss', ...q.mi]] : []), ...q.l.flatMap(([n, p, l, note]) => [[l ? 'has' : 'row', l ? `${species(n)} L${l}` : itemName(n), q.c ? `${p} ${q.c}` : `\u00a5${p}`], ...(note ? [['note', note]] : [])])]));
  const stat = n => [['one', species(n), G.st[n][1].join(', ')], ...G.st[n][0].map((v, i) => ['row', STAT[i], String(v)]), ['end']];
  sec('Trades', m.td.map(t => [['trainer', `Gives ${species(t.get)}, wants ${species(t.want)}`, ''], ...miss(t.k), ...stat(t.get), ...(t.evo ? stat(t.evo) : []), ...[`Nickname ${t.nick}`, ...t.f].map(x => ['text', x])]));
  sec('Gift Pok\u00e9mon', mons(true));
  const weekly = new Set((m.wk || []).map(w => w.k)), xt = m.xt.map((i, j) => [i, m.xk[j]]).filter(q => !weekly.has(q[1]) && !q[0].by);
  for (const [title, one, tree] of [['Gifts', 'Gift', false], ['Trees', 'Tree', true]]) sec(title, xt.filter(q => (q[0][0] === 'tree') === tree).map(([i, k]) => [['dot', `${one}: ${itemName(i[3])}`], ...miss(k)]));
  if (m.wk) sec('Weekday', m.wk.map(w => [['sub', w.d.length === 7 ? 'Every day' : w.d.map(d => DAYS[d]).join(', ')], [/ L\d+$/.test(w.t) ? 'has' : 'text', w.t], ...(w.w ? [['note', w.w]] : []), ...(w.n ? [['note', w.n]] : []), ...(w.l || []).map(l => ['row', l[0], `\u00a5${l[1]}`])]));
  return out;
}
const exportText = m => [m.n, ...exportSections(m).flatMap(s => [s.title, s.note || '', ...s.cells.flat().flatMap(l => l[0] === 'miss' ? [l[2]] : l.slice(1))])].filter(Boolean);

/* ---------- drawing ---------- */
const SEX = {'\u2642': new Path2D('M4.6 4.2A3.2 3.2 0 1 0 4.7 4.2M7 5l3.6-3.6M7.6 1.2h3.2v3.2'), '\u2640': new Path2D('M6 1A3.2 3.2 0 1 0 6.1 1M6 7.4v4.2M4 9.6h4')};
const ARROW = new Path2D('M12 8H4M7.5 4.5L4 8l3.5 3.5');
const F = (px, w = 500) => w === 700 ? `700 ${px}px ${INK.heads}` : `${w === 500 ? INK.weight : w} ${px}px Inter`;      // as on the page: headings and names of trainers in Grotesk, the rest in Inter
/* text with the two gender signs drawn, since the site's fonts do not have them. Returns the width; col null only measures */
const measured = new Map();                                 // widths: planning an image asks for each some twenty times
function write1(ctx, text, x, y, px, col, w = 500) {
  if (!col) { const k = px + '|' + w + '|' + text; let n = measured.get(k); if (n === undefined) { if (measured.size > 4000) measured.clear(); measured.set(k, n = writing(ctx, text, 0, 0, px, null, w)); } return n; }
  return writing(ctx, text, x, y, px, col, w);
}
function writing(ctx, text, x, y, px, col, w) {
  let at = x; ctx.font = F(px, w); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const p of String(text).split(/([\u2642\u2640])/)) if (SEX[p]) {
    if (col) { ctx.save(); ctx.translate(at + px * .08, y - px * .78); ctx.scale(px * .85 / 12, px * .85 / 12); ctx.strokeStyle = typeof col === 'string' ? col : INK.head; ctx.lineWidth = 1.7; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(SEX[p]); ctx.restore(); ctx.font = F(px, w); } at += px * .95;
  } else if (p) { if (col) { ctx.fillStyle = col; ctx.fillText(p, at, y); } at += ctx.measureText(p).width; }
  return at - x;
}
function wrapped(ctx, text, px, max, w) {                   // lines no wider than max
  const out = []; let l = '';
  for (const q of String(text).split(' ')) { const t = l ? l + ' ' + q : q; if (l && write1(ctx, t, 0, 0, px, null, w) > max) { out.push(l); l = q; } else l = t; }
  out.push(l); return out;
}
function box(ctx, x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.fill(); }
/* a picture has a place of SLOT layout units for each of its steps, just as wide as the largest is on the image: 56 of its pixels. That depends on how large the text is, so exportPlan() sets it. 0: no pictures */
let SLOT = 0;
/* the picture around a place in layout units, n pixels of the image for each of its own, on whole ones */
function putPic(ctx, name, x, y, n = 1) {
  const c = monPic(name); if (!c) return; const t = ctx.getTransform(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); stick(ctx, c, t.e + x * t.a, t.f + y * t.d, n); ctx.restore();      // with a shadow, as on the page
}
const flyText = l => l.slice(1).filter(Boolean).join(', '), flyWide = (ctx, l) => 20 + write1(ctx, flyText(l), 0, 0, 13, null), kindOf = t => t.replace(/^Reward: | L\d+$/g, '');
function flyIcon(ctx, x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(.9, .9); ctx.fillStyle = '#c82d00'; ctx.fillRect(0, 0, 16, 16); ctx.fillStyle = '#d9793a'; ctx.fillRect(1, 1, 14, 14); ctx.lineCap = ctx.lineJoin = 'round'; for (const [lw, col] of [[4.5, '#1b1026'], [2, FLY]]) { ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(ARROW); } ctx.restore(); }
/* one cell of the grid, w wide (layout units); returns its height. paint false: only measure */
function cell(ctx, lines, x, y0, w, paint) {
  let y = y0 + 6, L = x + 10, pic = null, fresh = false, beside = false; const edge = L, R = x + w - 10, W = R - L, right = (t, r, base, px, col) => { const q = write1(ctx, t, 0, 0, px, null); if (paint) write1(ctx, t, r - q, base, px, col); return q; };
  const para = (t, col, px = 13, left = L, wt = 500) => { for (const l of wrapped(ctx, t, px, R - left, wt)) { if (paint) write1(ctx, l, left, y + px, px, col, wt); y += px + 5; } };
  /* a picture and the lines at its right: from open() to shut(), as high as the higher of the two */
  const open = (name, n, gap = 13, i = -1) => { pic = SLOT ? {name, n, y, low: 0} : null; if (pic) { L = edge + SLOT * n + gap; if (i >= 0) y += pic.low = lowOf(i); } };
  const shut = () => { if (!pic) return; const room = SLOT * pic.n + 2, end = Math.max(y, pic.y + room); if (paint) putPic(ctx, pic.name, edge + SLOT * pic.n / 2, pic.n > 1 && lines.some(q => q[0] === 'moves') ? (pic.y + Math.max(y - pic.low, pic.y + room)) / 2 : pic.y + room / 2, pic.n); y = end; L = edge; pic = null; };
  /* the moves of a team's Pokemon: how far the second column is from the first, and whether all fit in two */
  const movesAt = l => { const X = L + (pic ? 10 : 6), half = pic ? (R - X) / 2 : L + W / 2 - X; return [X, half, l.every((t, j) => write1(ctx, t, 0, 0, 13, null) <= (j % 2 ? R - X - half : half - 6))]; };
  /* how far down the text of a team's Pokemon starts to stand in the middle beside the picture: from the top of its name to the foot of its last line (delta) */
  const lowOf = i => { const [, a, b, c] = lines[i], next = lines[i + 1], l = next && next[0] === 'moves' ? next.slice(1).filter(Boolean) : [], two = movesAt(l)[2], first = write1(ctx, a, 0, 0, 15, null, 600) + write1(ctx, b, 0, 0, 14, null) + 10 > R - L ? 39 : 21;
    return Math.max(0, (SLOT * 2 + 2 - (first - 3 + (c ? 18 * wrapped(ctx, c, 13, R - L, 500).length : 0) + 22 * Math.ceil(l.length / (two ? 2 : 1)) + (l.length && 3))) / 2); };
  const listed = Math.max(22, SLOT + 2), down = (listed - 22) / 2;      // a row of a table
  for (const [i, [k, a, b, c, d]] of lines.entries()) {
    if (pic && !['text', 'note', 'miss', 'row', 'moves'].includes(k)) { const team = lines[i - 1][0] === 'moves'; shut(); if (team) y += 3; }
    if (k === 'sub') { if (i) y += 6; const top = y; INK.shade ? para(a, INK.text, 14, L, 700) : para(a, INK.text, 13); if (paint && !INK.shade) { ctx.fillStyle = INK.dim; ctx.fillRect(L, y - 2, Math.min(W, write1(ctx, a, 0, 0, 13, null)), 1); } y += y > top ? 4 : 0; }
    else if (k === 'again') { y += 6; if (paint) { const w = W * .875, g = ctx.createLinearGradient(L, 0, L + w, 0); g.addColorStop(.75, INK.line + 'a6'); g.addColorStop(1, INK.line + '00'); ctx.fillStyle = g; ctx.fillRect(L, y, w, 1); } y += 8; if (paint) ctx.globalAlpha = .7; para(a, INK.head, 13, L, 600); ctx.globalAlpha = 1; y += 4; }      // a phone rematch: a line of 7/8 above it, at 65%, its last quarter fading out, its name in a paler yellow and the plain font, not like the trainer's (delta)
    else if (k === 'cols') { if (a && paint) write1(ctx, a, L, y + 13, 13, INK.text); right('%', L + W * .62, y + 13, 13, INK.pct); right('Levels', L + W * .82, y + 13, 13, INK.lv); right('Catch', R, y + 13, 13, INK.catch); y += 19; if (paint) { ctx.fillStyle = INK.line; ctx.fillRect(L, y, W, 1); } y += 5; }
    else if (k === 'mon') { if (paint && INK.row && (i - lines.findIndex(q => q[0] === 'cols')) % 2) { ctx.fillStyle = INK.row; ctx.fillRect(L - 4, y - 1, W + 8, listed); } const base = y + down + 15; if (paint) { if (SLOT) putPic(ctx, a, L + SLOT / 2, y - 1 + listed / 2); write1(ctx, a, L + (SLOT && SLOT + 10), base, 15, INK.name, 600); } right(b, L + W * .62, base, 15, INK.pct); right(c, L + W * .82, base, 15, INK.lv); right(d, R, base, 15, INK.catch); y += listed; }
    else if (k === 'trainer') { y += 3; const t = [a, b].filter(Boolean); if (a[0] === '#') { const n = a.slice(1), px = n.length > 1 ? 13 : 14, t = write1(ctx, n, 0, 0, px, null, 700), q = 22, fly = lines.find(l => l[0] === 'fly'), fw = fly ? flyWide(ctx, fly) : 0; beside = !!fly && q + 8 + write1(ctx, b, 0, 0, 15, null, 700) + 12 + fw <= W; fresh = true;      // the glitch tile at the right end, on a line of its own only where there is no room (delta)
        if (paint) { box(ctx, L, y - .5, q, q, 6, '#c25400'); write1(ctx, n, L + (q - t) / 2, y + 10.5 + px * .36, px, '#fff', 700); if (beside) { flyIcon(ctx, R - fw, y + 3.3); write1(ctx, flyText(fly), R - fw + 20, y + 15, 13, INK.dim); } } para(b, INK.head, 15, L + q + 8, 700); }      // the number as on the page: white in a rounded square (delta)
    else { para(a, INK.head, 15, L, 700); if (t[1]) para(b, INK.dim, 13); } y += 3; }
    else if (k === 'pk' || k === 'one' || k === 'two') { y += i ? 3 : 0; if (k === 'pk' && fresh) { y += 4; fresh = false; } open(a, k === 'one' ? 1 : 2, ...(k === 'pk' ? [11, i] : []));      // a team's text nearer, and in the middle (delta)
       const q = write1(ctx, a, L, y + 15, 15, paint && '#fff', 600), n = write1(ctx, b, 0, 0, 14, null); if (q + n + 10 > R - L) { y += 20; para(b, k === 'one' ? INK.text : INK.lv, 14); } else { if (paint) write1(ctx, b, L + q + 10, y + 15, 14, k === 'one' ? INK.text : INK.lv); y += 21; } if (c) para(c, INK.dim, 13); }
    else if (k === 'moves') { y += 3; const l = [a, b, c, d].filter(Boolean), [X, half, two] = movesAt(l); for (let j = 0; j < l.length; j += two ? 2 : 1) { if (paint) { write1(ctx, l[j], X, y + 15, 13, INK.move); if (two && l[j + 1]) write1(ctx, l[j + 1], X + half, y + 15, 13, INK.move); } y += 22; } if (!pic) y += 3; }      // under each other where two do not fit
    else if (k === 'row') { const q = right(b, R, y + 13, 13, INK.dim), was = y; for (const l of wrapped(ctx, a, 14, R - L - q - 12, 500)) { if (paint) write1(ctx, l, L, y + 13, 14, INK.text); y += 19; } y = Math.max(y, was + 19); }
    else if (k === 'has' || k === 'wonmon') { const high = Math.max(19, SLOT && SLOT + 2), base = y + (high - 19) / 2 + 13; if (paint) { if (SLOT) putPic(ctx, kindOf(a), L + SLOT / 2, y + high / 2); const [, n, lv] = /^(.+ )(L\d+)$/.exec(a) || [, a], at = L + (SLOT && SLOT + 10), wt = k === 'has' ? 500 : 600, q = write1(ctx, n, at, base, 14, k === 'has' ? INK.text : '#ff9a4d', wt); if (lv) write1(ctx, lv, at + q, base, 14, INK.lv, wt); } if (b) right(b, R, base, 13, INK.dim); y += high; }
    else if (k === 'won') para(a, '#ff9a4d', 14, L, 600);      // what winning brings
    else if (k === 'dot') para(a, INK.text, 14, L, 600);
    else if (k === 'miss') {      // a warning in color; a choice is none
      if (paint) { ctx.save(); ctx.translate(L + 7, y + 8.5); ctx.scale(.62, .62); ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = MARK[a]; ctx.fill(missPath[a][0]); ctx.lineWidth = 2.8; ctx.strokeStyle = INK.back; ctx.stroke(missPath[a][1]); ctx.restore(); } para(b, a === 'one' ? INK.text : INK.warn, 13, L + 20); }
    else if (k === 'fly') { if (beside) continue; if (paint) flyIcon(ctx, L, y + 1); para(flyText([k, a, b]), INK.dim, 13, L + 20); }
    else if (k !== 'end') para(a, k === 'note' ? INK.dim : INK.text, 13);
  }
  shut(); return y + 8 - y0;
}
/* every section is a bar, then its cells, each in the column that is shortest so far. */
function grid(...a) { for (const work = gridWork(...a);;) { const q = work.next(); if (q.done) return q.value; } }
function* gridWork(ctx, secs, w, cols, paint, top = 0) {
  let y = top; const cw = w / cols;
  for (const s of secs) {
    if (paint) { raised(ctx, 0, y, w, 26, INK.bar, 10); write1(ctx, s.title, 10, y + 18, 14, INK.title, 700); if (s.note) { const q = write1(ctx, s.title, 0, 0, 14, null, 700); write1(ctx, s.note, q + 24, y + 18, 13, INK.dim); } }
    y += 26; const h = Array(cols).fill(y), small = s.cells.every(c => c.length === 1);
    for (const c of s.cells) { const i = h.indexOf(Math.min(...h)); if (!small && h[i] > y && paint) { ctx.fillStyle = INK.line; ctx.fillRect(i * cw + 10, h[i], cw - 20, 1); } h[i] += cell(ctx, c, i * cw, h[i], cw, paint) - (small ? 6 : 0); if (paint) yield; }
    const end = Math.max(...h) + 6; if (paint) { ctx.fillStyle = INK.line; for (let i = 1; i < cols; i++) ctx.fillRect(i * cw, y, 1, end - y); } y = end;
  }
  return y;
}
/* where everything goes. The map always fills its part from edge to edge, no empty strips (delta), at a whole step, the largest that keeps the image within what a phone can hold.
   Under each other: title, map, bar, grid. A map taller than wide: title and map on the left, bar and grid on the right, the text as large as makes both sides equally high (two to four times its size at most, by the height of the image); with too little data to fill a quarter of that side, under each other, unless the map is twice as tall as wide */
const EDGE = 8192;
/* Long work for an image, a piece at a time, so that the page goes on meanwhile: 8 ms, then a frame may come. The browser puts off what is drawn, so every 2 ms of work it is made to do it. A piece finds the game, the colors, the options and the place of pictures as they were at the start, whatever is touched in between */
async function paced(work, ctx) {
  let own = [G, scheme, opts, SLOT], t = performance.now(), at = t, drew = 0, often = 2;
  /* where reading back alone is slow (it may copy the whole image) it is done as much less often: at most a fifth of the time goes into it */
  const read = () => ctx.getImageData(0, 0, 1, 1), settle1 = () => { const a = performance.now(), q = read(), b = performance.now(); if (b - a < 4) return; ctx.putImageData(q, 0, 0); const c = performance.now(); read(); often = Math.max(2, (performance.now() - c) * 5); };
  for (;;) {
    const page = [G, scheme, opts, SLOT]; let q; [G, scheme, opts, SLOT] = own; try { q = work.next(); } finally { own = [G, scheme, opts, SLOT]; [G, scheme, opts, SLOT] = page; }
    if (q.done) return q.value; const now = performance.now(); drew += now - at; if (ctx && drew > often) { settle1(); drew = 0; } if (performance.now() - t > 8) { await breath(); t = performance.now(); } at = performance.now();
  }
}
/* the canvas as a PNG file. toBlob() holds up the page for as long as it takes, in Safari and for a large image; here only the rows are prepared, the browser packs them beside the page. Without CompressionStream (before Safari 16.4) as before */
let crcs = null; const crcOf = (l, c = -1) => { if (!crcs) crcs = Int32Array.from({length: 256}, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1; return n; }); for (let i = 0; i < l.length; i++) c = crcs[(c ^ l[i]) & 255] ^ c >>> 8; return c; };
async function pngOf(c) {
  const old = () => new Promise(f => c.toBlob(f, 'image/png')); if (typeof CompressionStream !== 'function') return old();
  try {
    const {width: w, height: h} = c, ctx = c.getContext('2d'), pack = new CompressionStream('deflate'), done = new Response(pack.readable).arrayBuffer(), pen = pack.writable.getWriter(), high = Math.max(1, Math.floor(65536 / w)); done.catch(() => {}); let bad = null; const put = l => { pen.write(l).catch(e => { bad = e; }); };
    await paced(function* () {
      let above = new Uint32Array(w);
      for (let y = 0; y < h; y += high) {
        const n = Math.min(high, h - y), px = new Uint32Array(ctx.getImageData(0, y, w, n).data.buffer), out = new Uint8Array(n * (3 * w + 1)); if (bad) throw bad;
        for (let r = 0, o = 0; r < n; r++) {                // a row like the one above is all zeros. Else each pixel less the one at its left or above it, whichever leaves more zeros
          const row = px.subarray(r * w, r * w + w); let left = 0, up = 0, was = 0; for (let x = 0; x < w; x++) { const q = row[x]; if (q !== was) left++; if (q !== above[x]) up++; was = q; }
          out[o++] = up <= left ? 2 : 1; was = 0;
          if (!up) o += 3 * w; else for (let x = 0; x < w; x++) { const q = row[x], p = up <= left ? above[x] : was; if (q !== p) { out[o] = (q & 255) - (p & 255); out[o + 1] = (q >> 8 & 255) - (p >> 8 & 255); out[o + 2] = (q >> 16 & 255) - (p >> 16 & 255); } o += 3; was = q; }
          above = row;
        }
        put(out); yield;
      }
    }());
    pen.close().catch(() => {}); const data = new Uint8Array(await done), part = (name, l) => { const o = new Uint8Array(l.length + 12), v = new DataView(o.buffer); v.setUint32(0, l.length); for (let i = 0; i < 4; i++) o[4 + i] = name.charCodeAt(i); o.set(l, 8); v.setInt32(l.length + 8, ~crcOf(o.subarray(4, l.length + 8))); return o; };
    const head = new Uint8Array(13), v = new DataView(head.buffer); v.setUint32(0, w); v.setUint32(4, h); head[8] = 8; head[9] = 2; const l = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), part('IHDR', head), part('sRGB', new Uint8Array(1))];
    await paced(function* () { for (let i = 0; i < data.length; i += 1 << 17) { l.push(part('IDAT', data.subarray(i, i + (1 << 17)))); yield; } }()); l.push(part('IEND', new Uint8Array(0)));
    return new Blob(l, {type: 'image/png'});
  } catch (e) { return old(); }
}
/* the image without pictures is planned first: how many columns, and where the grid goes. The pictures keep to that */
function exportPlan(m, ctx, secs, area) {
  SLOT = 0; const p = planOf(m, ctx, secs, area); if (!picSets[G.game] || !secs.length) return p;
  const tall = new Map(), high = (cols, u) => { const k = cols + '|' + u; if (!tall.has(k)) { SLOT = FRAME / u; tall.set(k, Math.ceil(grid(ctx, secs, wideOf(cols, u) / u, cols, false) * u)); } return tall.get(k); }, done = q => { SLOT = FRAME / q.u; return q; };
  let room = area; const fits = (W, H) => W <= EDGE && H <= EDGE && W * H <= room;
  /* beside the map, in one column wherever its text can still be read (delta), else in as many as without pictures, or more. The picture has a fixed size, so its place in layout units grows as the text shrinks. The largest text, in steps of 1/64, with which all of it is as high as the map */
  const most = Math.min(16e6, area * 1.45), fewer = Array.from({length: p.cols - 1}, (_, i) => -1 - i);      // fewer columns last: on a larger map a narrower grid can be all that fits (Route 34)
  if (p.side) for (const [more, over, wider] of [[0, area, [0, 1]], [2, area, [0, 1, 2, 3, 4, 5]], [2, most, [0, 1, 2, 3, 4, 5]], [2, most, fewer]]) for (const [cols, large] of [[1, 4000], ...wider.map(n => [p.cols + n, 1e9])]) for (let s = p.most + more; s >= p.least; s--) {
    room = over;      // a route full of rematches needs a larger map, or a larger image, than the others
    const b = planBase(m, s), H = b.bar + m.ph * s, least = Math.max(64, Math.ceil(H / large * 64)), holds = n => barHigh(barStep(n / 64, cols), 1) + high(cols, n / 64) < H; if (!fits(b.mw + 400 * cols, H) || !holds(least)) continue;
    let lo = least, hi = Math.floor(clamp(H / 1400, 2, 4) * 64); while (lo < hi) { const n = lo + hi + 1 >> 1; if (fits(b.mw + wideOf(cols, n / 64), H) && holds(n)) lo = n; else hi = n - 1; }
    const u = lo / 64, gw = wideOf(cols, u); return done({...b, W: b.mw + RIM + gw, H, cols, u, head: barHigh(barStep(u, cols), 1), side: true, gx: b.mw + RIM, gw, headY: 0});
  }
  room = area; for (let s = Math.max(4, Math.ceil(1200 / m.pw)); s > 0; s--) { const q = planUnder(m, s, high); if (fits(q.W, q.H) || s === 1) return done(q); }
}
const wideOf = (cols, u) => Math.round(cols * 400 * u);      // a grid beside the map, in pixels of the image
const planBase = (m, s) => { const mw = m.pw * s, unit = clamp(Math.floor(mw / 180), 1, 6); return {s, mw, unit, bar: unit * 40 + LID}; };      // the title bar with the dark line below it
/* high: the height of the grid in pixels of the image */
function planUnder(m, s, high) { const b = planBase(m, s), W = b.mw, cols = W < 1200 ? Math.max(1, Math.floor(W / 400)) : Math.max(3, Math.ceil(W / 800)), u = W / cols / 400, head = barHigh(barStep(u, cols), 2), headY = b.bar + m.ph * s; return {...b, W, H: headY + head + high(cols, u), cols, u, head, side: false, gx: 0, gw: W, headY}; }
function planOf(m, ctx, secs, area) {
  const high = (cols, w) => Math.ceil(grid(ctx, secs, w, cols, false)), sizes = [1, 2, 3, 4, 5, 6].map(c => high(c, c * 400)), tall = m.ph > m.pw, most = Math.max(4, Math.ceil(1200 / (tall ? m.ph : m.pw)));
  const fits = (W, H) => W <= EDGE && H <= EDGE && W * H <= area;
  if (tall && secs.length) search: for (const [least, large] of [[2, 2600], [1, 1e9]]) for (let s = most; s >= least; s--) {      // first with text one can read when the whole image is on the screen, then any
    const b = planBase(m, s), H = b.bar + m.ph * s, cap = clamp(H / 1400, 2, 4), at = sizes.map((h, i) => { for (let k = barStep(cap, i + 1); ; k--) { const u = Math.min(cap, k + .49, (H - 1 - barHigh(k, 1)) / h); if (k === 1 || barStep(u, i + 1) === k) return u; } }), c = at.findIndex(u => u >= Math.max(1, H / large)); if (c < 0) continue;
    const u = at[c], gw = Math.round((c + 1) * 400 * u), W = b.mw + RIM + gw, head = barHigh(barStep(u, c + 1), 1); if (head + Math.ceil(sizes[c] * u) > H || !fits(W, H)) continue;
    if (m.ph < m.pw * 2 && (sizes[c] + 36) * u < H / 4) break search;
    return {...b, W, H, cols: c + 1, u, head, side: true, gx: b.mw + RIM, gw, headY: 0, most, least};
  }
  for (let s = Math.max(4, Math.ceil(1200 / m.pw)); s > 0; s--) { const q = planUnder(m, s, (cols, u) => Math.ceil(high(cols, 400 * cols) * u)); if (fits(q.W, q.H) || s === 1) return q; }
}
const sheet = {}, art = src => sheet[src] || (sheet[src] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { sheet[src] = null; no(new Error('font')); }; i.src = `${src}?v=${VERSION}`; })), titleFont = () => art('textfont.png'), credit = () => art('../shared/credit.png').catch(() => null);      // without the credit there is still an image
const CODES = c => c >= 'A' && c <= 'Z' ? c.charCodeAt(0) - 65 : c >= '0' && c <= '9' ? c.charCodeAt(0) + 70 : {"'": 0x60, '.': 0x68, '(': 0x1a, ')': 0x1b, '-': 0x63, '\u00c9': GEN2 ? 0x6a : 0x3a}[c];
const RIM = 2, LID = 6;      // how thick the dark lines are: at the game's bar and beside the map, and under the title (delta)
/* The site's name is pixel art, so it only grows in whole steps, and the game's bar is sized to it: the logo is 26 of every 34 pixels of the bar (delta) */
const HEAD = 30, GAP = 11;      // credit.png: the head, a gap, the name
const NARROW = 340;      // what the logo and the longest name, CRYSTAL (US), take of the bar at step 1. A bar with less room takes a smaller step: name, logo and bar stay in proportion
const gameSaid = () => `${shortName(G.game)} (${isJP(G.game) ? 'JP' : 'US'})`.toUpperCase();
const barStep = (u, cols) => { const k = Math.max(1, Math.round(u)); return k > 1 && cols * 400 * u < NARROW * k ? k - 1 : k; }, barHigh = (k, lines) => 34 * k + RIM * lines;
async function exportCanvas(m, area) {
  await Promise.all([titleFont(), credit(), askPics(G.game).catch(() => { throw new Error('font'); }), document.fonts.load(font(15, 600)), ...[500, 600, 700].map(w => document.fonts.load(F(15, w)))]);
  if (G.maps[m.id] !== m) throw new Error('font');         // another game by now
  const img = await titleFont(), q = await credit(), c = document.createElement('canvas'); c.width = c.height = 1; const ctx = c.getContext('2d', {alpha: false, willReadFrequently: true});      // in main memory: it is read back in pieces
  return paced(exportWork(m, area, c, ctx, img, q), ctx);
}
function* exportWork(m, area, c, ctx, img, q) {
  const secs = exportSections(m); yield; const p = exportPlan(m, ctx, secs, area), {W, H, s, u, unit, mw} = p; yield;
  c.width = W; c.height = H; ctx.fillStyle = INK.back; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingEnabled = false;
  // title bar: five rows of tiles, the name in the third
  const t = unit * 8, put = (i, x, y) => ctx.drawImage(img, i % 16 * 8, (i >> 4) * 8, 8, 8, x, y, t, t), n = Math.floor(mw / t), pad = (mw - n * t) >> 1;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, mw, p.bar - LID);
  for (let i = 0; i < n; i++) for (const [r, l, mid, e] of [[0, 128, 129, 130], [4, 132, 129, 133]]) put(i ? i === n - 1 ? e : mid : l, pad + i * t, r * t);
  for (let r = 1; r < 4; r++) { put(131, pad, r * t); put(131, pad + (n - 1) * t, r * t); }
  const name = [...m.n.toUpperCase()], l = 8 * clamp(Math.floor((n - 4) * t / name.length / 8), 1, unit), tx = Math.round((mw - name.length * l) / 2), ty = Math.round((p.bar - LID - l) / 2);      // a long name in smaller letters
  name.forEach((q, i) => { const c = CODES(q); if (c !== undefined) ctx.drawImage(img, c % 16 * 8, (c >> 4) * 8, 8, 8, tx + i * l, ty, l, l); });
  // the map, with the page's own marks as they look with the tracker off
  for (let cy = 0; cy * CHUNK < m.ph; cy++) for (let cx = 0; cx * CHUNK < m.pw; cx++) { yield; const q = chunk(m, 0, cx, cy); ctx.drawImage(q, cx * CHUNK * s, p.bar + cy * CHUNK * s, q.width * s, q.height * s); } yield;
  const d = clamp(s / 2, 1, 2), v = Object.assign(Object.create(View.prototype), {maps: [m], marks: m.m.filter(k => k.c.length), x: 0, y: 0, s: s / d, d, w: m.pw * s / d, h: m.ph * s / d, o: {}, hover: null, press: null, glow: [], used: [], flush: true}), was = opts;
  ctx.save(); ctx.beginPath(); ctx.rect(0, p.bar, mw, m.ph * s); ctx.clip(); ctx.setTransform(d, 0, 0, d, 0, p.bar);
  try { opts = {...opts, on: false, hb: false}; drawLoops(v, ctx); yield; drawMapOverlay(v, ctx); p.loops = v.loops; yield; const l = yield* exitWork(v, ctx); drawExitNames(ctx, l); p.exits = l.map(({a, l, hit, far, off}) => ({a, t: l.join(' '), hit, far, off})); } finally { opts = was; }
  ctx.restore(); trimChunks(); yield;
  // the game, then the grid
  const {gx, gw, headY: y} = p, k = barStep(u, p.cols), px = 18 * k, said = gameSaid(), wide = write1(ctx, said, 0, 0, px, null, 700);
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
  ctx.save(); ctx.translate(gx, y + p.head); ctx.scale(u, u); yield* gridWork(ctx, secs, gw / u, p.cols, true); ctx.restore();
  ctx.fillStyle = INK.edge; ctx.fillRect(0, p.bar - LID, mw, LID); if (p.side) ctx.fillRect(mw, 0, RIM, H);      // the same dark line between title and map, and between them and the grid beside them (delta)
  return {c, plan: p};
}
/* the file of an image whose pixel x in the second row is light; null from a browser that ran out of room: it gives an empty canvas or no file */
async function sound(c, x) { const blob = c.getContext('2d').getImageData(x, 1, 1, 1).data[0] > 200 && await pngOf(c); return blob && blob.size > 1000 ? blob : null; }
/* the finished file, or once more and smaller */
async function exportFile(m) {
  let area = matchMedia('(pointer:coarse)').matches ? 9e6 : 16e6; const name = `shinxmap-${G.game.replace(/^green$/, 'green-jp')}-${slug(m)}.png`;
  for (let i = 0; i < 4; i++, area /= 2) {
    let r = null; try { r = await exportCanvas(m, area); const blob = await sound(r.c, r.plan.mw >> 1); if (blob) return {blob, plan: r.plan, name}; }
    catch (e) { if (e.message === 'font') throw e; } finally { if (r) r.c.width = r.c.height = 0; }
  }
  throw new Error('no image');
}
/* make: gives the file, {blob, name}. The picture of a save goes the same way (report.js) */
async function exportMap(b, make = () => exportFile(cur)) {
  if (b.getAttribute('aria-busy') === 'true') return; b.setAttribute('aria-busy', true); b.classList.remove('failed');
  try {
    const {blob, name} = await make(), file = new File([blob], name, {type: 'image/png'}), touch = matchMedia('(pointer:coarse)').matches || shinxApp.noLinks;      // an iPad with a mouse, from the Home Screen: no link there either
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
