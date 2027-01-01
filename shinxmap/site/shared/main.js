/* shinxmap, 15 of 15: ticking, the tooltip, the roamer button, the buttons on top, resizing, and the start of the page. */
'use strict';
/* what is complete now is what the "hide" option leaves out until the map is opened again */
function freeze() { reveal = false; gone = opts.on && opts.hide ? new Set([...[...checks()].filter(k => !isFled(k)), ...fates().shut.keys()]) : null; }
function setKeys(change) {                                  // change: {key: true or false}
  const g = G.game, set = broken ? new Set(checks()) : readSave(g);
  for (const [k, on] of Object.entries(change)) on ? set.add(k) : set.delete(k);
  writeSave(g, set); syncChecks();
}
/* a tick that settles a choice or proves something missed changes other rows too: written again, the ticked row stays under the finger */
function rewrite() {
  const a = document.activeElement, k = $('info').contains(a) && a.dataset.k, find = () => [...$('info').querySelectorAll('input[data-k]')].filter(i => i.dataset.k === k), at = k ? find().indexOf(a) : -1, y = k ? a.getBoundingClientRect().top : 0, top = scroller().scrollTop;
  renderInfo(cur); scroller().scrollTop = top; const n = at < 0 ? null : find()[at]; if (n) { n.focus({preventScroll: true}); scroller().scrollTop += n.getBoundingClientRect().top - y; }
}
function syncChecks() {
  if (cur && written.m === cur && written.sig !== markSig(cur)) rewrite();
  for (const i of $('info').querySelectorAll('input[data-k]')) { i.checked = has(i.dataset.k); i.disabled = implied(i.dataset.k); }
  for (const r of $('info').querySelectorAll('[data-row]')) { r.classList.toggle('done', has(r.dataset.row)); r.classList.toggle('was', back2(r.dataset.row)); }
  if (cur) progress(cur); if (level === 1) quick(); if (level === 3) syncPane(); local.dirty();
  clearTimeout(behind); behind = covered() ? setTimeout(() => { behind = 0; region.dirty(); }, 300) : 0; if (!behind) region.dirty();
}
/* on a phone an open map or the completion pane hides the whole overworld: it is drawn again when the ticking pauses. `roomy` is the query of the larger windows in app.css, 440 px the pane's width there */
let behind = 0;
const roomy = matchMedia('(min-width:800px) and (min-height:560px)'), covered = () => !roomy.matches && (!!cur || level === 3 && innerWidth <= 440);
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
  if (i.dataset.k) tickBox(i);
});
function tickBox(i) {
  const k = i.dataset.k, on = i.checked, c = {[k]: on};
  if (on && k.startsWith('own')) c['seen' + k.slice(3)] = true;           // caught means seen
  if (!on && k.startsWith('seen')) c['own' + k.slice(4)] = false;
  /* a beaten team was seen (delta). Taken back, the tick takes along what it alone had added */
  const team = teamSeen(k), set = checks(); if (on && team.length) for (const s of byTick[G.game + k] = team.filter(s => !set.has(s))) c[s] = true;
  if (!on && byTick[G.game + k]) { const else1 = new Set(G.list.flatMap(m => m.tr).flatMap(t => [t.k, ...again(t)]).filter(q => q && q !== k && set.has(q)).flatMap(teamSeen)); for (const s of byTick[G.game + k]) if (!else1.has(s) && !set.has('own' + s.slice(4))) c[s] = false; delete byTick[G.game + k]; }
  setKeys(c);
}
const byTick = {};                                          // game and key of a battle -> what its tick marked as seen, until the page is closed
/* the seen keys of a battle. A rival has one of several teams: the one for the starter that is ticked, else what all of them have */
function teamSeen(k) {
  if (!master) return []; const [, n, key] = /^(?:r(\d):)?(.*)$/.exec(k), out = new Set(), dex = q => [...new Set((q.p || []).map(p => teamDex(p[0])).filter(Boolean))];
  for (const t of G.list.flatMap(m => m.tr)) {
    if (t.k !== key) continue; const re = t.re || [], kind = re.length ? re[0].t : ''; if (n) { if (re[n - 2]) dex(re[n - 2]).forEach(i => out.add(i)); continue; }
    if (!re.length || kind === 'Phone rematch') { dex(t).forEach(i => out.add(i)); continue; } if (EVERY.includes(kind)) { [t, ...re].flatMap(dex).forEach(i => out.add(i)); continue; }
    const chose = q => { const s = (/^Player chose (\w+)/.exec(q === t ? t.th : q.t) || [])[1] || kind === 'Depends on your starter' && playerStarter(q); return !!s && G.list.some(m => m.pm.some(p => p.t === 'gift' && plain(species(p.n)) === s && has(p.k))); };
    const l = [t, ...re], mine = l.filter(chose), teams = (mine.length ? mine : l).map(dex); for (const i of teams[0]) if (teams.every(d => d.includes(i))) out.add(i);
  }
  return [...out].map(i => 'seen' + i);
}
/* another tab changed something */
addEventListener('storage', e => {
  if (!G || (e.key !== null && !e.key.startsWith('shinxmap.v1.'))) return;
  const was = JSON.stringify(opts); opts = readOpts(); setMode(); sizes(); ats = {}; reports = {}; for (const g of Object.keys(done)) readSave(g);
  if (JSON.stringify(opts) !== was) { wantPics(true); askBalls(); refresh(); relayout(); } else syncChecks();
});
/* the second column of trainers starts on a whole pixel of the screen, at any zoom of the browser: else its buttons are one pixel wider than those of the first */
new ResizeObserver(([e]) => { const w = e.contentRect.width, d = fullRatio(), at = (w + 36) / 2 * d; document.documentElement.style.setProperty('--gap', 36 + (Math.round(at) - at) * 2 / d + 'px'); }).observe($('info'));
const redraw = () => { const y = scroller().scrollTop; renderInfo(cur); scroller().scrollTop = y; };
/* does what writes the open map again with rows of another height (the catch rates per ball): the first row whose upper edge is in sight stays where it is, also when others above it come or go. When there is none, the one that fills the window */
function keepRow(work) {
  if (!cur) return work(); const m = cur, top = e => e.getBoundingClientRect().top;
  const rows = () => { const n = {}; return [...$('info').querySelectorAll('h3, .mon, .tr, .wk, .shop, .items button, .ways button')].map(e => { const s = e.closest('section'), k = [s && s.dataset.s, e.className.split(' ')[0], e.id || (e.querySelector('b, button') || e).textContent].join('|'); n[k] = (n[k] || 0) + 1; return [`${k}|${n[k]}`, e]; }); };
  const {top: edge, bottom: end} = scroller().getBoundingClientRect(), was = rows().map(([k, e]) => [k, e.getBoundingClientRect()]).filter(q => q[1].height && q[1].bottom > edge), at = was.findIndex(q => q[1].top >= edge - .5), first = at < 0 || at > 0 && was[at][1].top >= end ? 0 : at;
  work(); if (cur !== m || !was.length) return; placePics(); const now = new Map(rows()), q = was.slice(first).find(q => now.has(q[0])); if (!q) return;
  const by = top(now.get(q[0])) - q[1].top; if (Math.abs(by) > .01) scroller().scrollTop += by;
}
const trackers = [$('oTrack'), $('hTrack').querySelector('input')];      // the same switch in the menu and, on a computer, above an open map
function refresh() {                                        // after an option changed: the same map, the same place
  allBtn(); compBtn(); labelBtns();
  if (opts.on && !info) loadInfo().catch(() => {});
  if (cur) { freeze(); redraw(); }
  if (region.inside !== opts.inside) setInside();
  if (GEN2) { if (roamOn !== opts.roam) setRoam(opts.roam, true); }
  trackers.forEach(i => { i.checked = opts.on; }); if (level === 1) fillMenu(); if (level === 2) renderOpts(); if (level === 3) opts.on ? renderPane() : closePane(); region.dirty(); local.dirty();
}
trackers.forEach(i => { i.checked = opts.on; i.onchange = () => { setOpt({on: i.checked}); refresh(); }; });

/* a thing that was clicked on a map: its entry in the text, a trainer before what else is on the tile. A finger never picks one on the overworld */
function showThing({x, y}) { const el = x !== undefined && cur && entryAt(x, y); if (el) { lightUp(el, el.id ? 16 : 60); pick(x, y); } }
const entryAt = (x, y) => { const q = entries(cur).find(q => q.x === x && q.y === y && $(q.el)); return q ? $(q.el) : $('info').querySelector(`.items button[data-at="${x},${y}"]`) || $('info').querySelector(`button[data-at="${x},${y}"]`); };
const showEntry = id => { if ($(id)) lightUp($(id), 16); };
function lightUp(el, above) { light(el); jump(offsetIn(el) - above); }
function light(el) {
  for (const o of $('info').querySelectorAll('.on')) o.classList.remove('on');
  if (el) { void el.offsetWidth; el.classList.add('on'); }      // stays lit until another one is picked; reflow restarts the pulse
}
/* the tile that was clicked last, on the map or in the text, stays marked until another one is or a click hits nothing (delta). An exit is marked with all its tiles */
const together = (m, z) => { const l = entries(m).filter(q => q.el === z.el && q.el[0] === 't').map(q => [q.x, q.y]), size = i => Math.max(...l.map(c => c[i])) - Math.min(...l.map(c => c[i])) + 1; return l.length > 1 && size(0) * size(1) === l.length ? l : [[z.x, z.y]]; };      // the tiles side by side that start one battle
function pick(x, y) {
  const m = cur, on = !!m && x !== undefined, z = on && entries(m).find(q => q.x === x && q.y === y), k = on && !z && m.m.find(k => k.k !== 'edge' && k.c.some(c => c[0] === x && c[1] === y)), l = k ? k.c : z && z.b ? cellsOf(z.b) : z ? together(m, z) : [[x, y]], of = (f, i) => Math.min(...l.map(c => f * c[i])) * f;
  local.picked = on ? {m, x0: of(1, 0), y0: of(1, 1), x1: of(-1, 0), y1: of(-1, 1)} : null; local.dirty();
}
/* its glow: an element of its own, the browser fades it in and out without drawing the map again */
const halo = document.createElement('div'); halo.id = 'halo'; halo.hidden = true; $('mapCanvas').after(halo);
function throb(v) {
  const b = onlyMap ? null : pickedBox(v); if (halo.hidden === !!b) halo.hidden = !b; if (!b) return;
  const w = Math.round(b[2] + 12) + 'px', h = Math.round(b[3] + 12) + 'px', t = `translate(${b[0] - 6}px,${b[1] - 6}px)`;
  if (halo.style.width !== w) halo.style.width = w; if (halo.style.height !== h) halo.style.height = h; if (halo.style.transform !== t) halo.style.transform = t;
}
$('info').addEventListener('click', e => {
  if (firstTap(e)) return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.to) { const h = $('info').querySelector(`section[data-s="${b.dataset.to}"] h3`); jump(offsetIn(h) - 12); h.focus({preventScroll: true}); flash(h.parentNode); return; }
  if (b.id === 'reveal') { reveal = !reveal; redraw(); local.dirty(); $('reveal').focus({preventScroll: true}); return; }
  if (b.dataset.way) { const [i, j] = b.dataset.way.split(','), d = cur.m[i].d[j]; openMap(d[0], d, false, null, [cur.id, cur.m[i]]); }
  if (b.dataset.go) { const to = b.dataset.go.split(',').map(Number); openMap(to[0], to, false); }      // stands on another map
  if (b.dataset.at) {
    const [x, y] = b.dataset.at.split(',').map(v => (+v + .5) * CELL);
    if (!wide.matches) jump(0);
    local.fly(x, y, Math.max(local.s, 1.5)); local.pulse = {x, y, t: performance.now()}; pick(...b.dataset.at.split(',').map(Number));
    light(b.closest('.to') ? null : b.closest('.items') ? b : entryAt(...b.dataset.at.split(',').map(Number)));      // as a click on its tile does, but it is on screen already (delta). An exit has no entry of its own
    // a rematch in the day list: its teams are further down, both fit on screen only in the wide layout
    const t = wide.matches && b.closest('[data-s="week"]') && /rematch/i.test(b.textContent) && cur.tr.find(q => `${q.x},${q.y}` === b.dataset.at); if (t) showEntry('t' + t.id);
  }
});

/* ---------- the tooltip: labels on the map (setHover() in view.js), and below what an item or a move does ---------- */
/* over: where its lower edge goes when there is no room below y */
function showTip(text, x, y, over) {
  const tip = $('tip'); tip.classList.toggle('line', over !== undefined); tip.replaceChildren(text); tip.hidden = false; tip.style.left = tip.style.top = 0;
  const w = tip.offsetWidth, h = tip.offsetHeight; if (over !== undefined && y + h > innerHeight - 6) y = over - h;
  tip.style.left = clamp(x, 6, innerWidth - w - 6) + 'px'; tip.style.top = clamp(y, 6, innerHeight - h - 6) + 'px';
}
/* The lines are data/tips.json (tips.py), {name: line}, asked for when a mouse or the Tab key is first used, or a finger with "Show descriptive tooltips" on */
const linesUp = () => lines && (!isJP(G.game) || tipsJP);
const lineOf = n => { const k = linesUp() && n && n.replace(/^([TH]M\d\d|\d+) /, ''); return k && (isJP(G.game) && tipsJP[k] || lines[k]); };      // a TM has the line of its move
/* of a hit on a map: its label, and behind the name of an item what it does (delta) */
function tipOf(h) {
  if (!h.parts || h.parts.length === 1 && !lineOf(h.parts[0][1])) return h.label || '';
  const f = document.createDocumentFragment(); for (const [label, n] of h.parts) { const p = document.createElement('div'); p.textContent = label; if (lineOf(n)) p.append(Object.assign(document.createElement('i'), {textContent: lineOf(n)})); f.append(p); } return f;
}
let lines = null, asking = null, upFor = null;             // upFor: the name whose line is up or on its way
const askLines = () => { const l = asking || (asking = readJson('data/tips.json').then(d => { lines = d; }, () => { asking = null; })); return isJP(G.game) && !tipsJP ? Promise.all([l, loadInfo().catch(() => {})]) : l; };
/* the name under the mouse; anywhere on a button or row that holds just one, that one */
function nameAt(t) {
  if (!t.closest || t.closest('.ck, a')) return null; const own = t.closest('[data-line]'); if (own) return own; const ball = t.closest('.ball'); if (ball) return ball;
  const n = t.closest('x-name, .pk li'), b = n || t.closest('button, li'); if (n || !b) return n;
  const l = b.querySelectorAll('x-name'); return l.length === 1 ? l[0] : null;
}
const textOf = n => n.dataset.line || lineOf(n.dataset.tip || n.textContent);      // data-line: a switch of the options with its own text (SAYS in options.js), which waits for no file
/* a switch with a box below it (Trainer ID): the bubble keeps clear of both (delta) */
const lowOf = n => { const b = n.nextElementSibling; return (b && b.matches('.sub') ? b : n).getBoundingClientRect().bottom; };
function placeLine() {
  const n = upFor, text = n && n.isConnected && textOf(n); if (!text) return tell(null);
  const b = n.closest('button'), r = (b && b.querySelectorAll('x-name').length === 1 ? b : n).getBoundingClientRect(); showTip(text, r.left, (n.dataset.line ? lowOf(n) : r.bottom) + 6, r.top - 6);
}
function tell(n) {
  if (n) letGo(); if (n === upFor) return; if (upFor) $('tip').hidden = true;
  upFor = n; if (n) n.dataset.line || linesUp() ? placeLine() : askLines().then(() => { if (upFor === n) placeLine(); });
}
/* WebKit moves a made-up mouse to where a finger was, at the tap or whenever the page changes later: a mouse on such a spot is none, over the maps too (View.move()). All spots count, not only the last; a real button pressed forgets them. After a finger the first spot where a mouse turns up (resting) counts for nothing until it is seen at another one. notes/details.md, "A mouse that is none" */
let lastTouch = null, resting = null, mouseMoves = false; const touchedAt = [], anyMouse = matchMedia('(any-hover:hover)'), madeUp = e => {
  const by = q => Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 2; if (!lastTouch) return false; if (!anyMouse.matches || touchedAt.some(by)) return true;
  if (!mouseMoves) { if (!resting) resting = [e.clientX, e.clientY]; if (by(resting)) return true; mouseMoves = true; } return false;
};
for (const t of ['pointerover', 'pointerdown', 'pointerup', 'pointercancel', 'click']) addEventListener(t, e => {
  if (e.pointerType === 'touch' || t === 'click' && finger && e.detail) { lastTouch = [e.clientX, e.clientY]; resting = null; mouseMoves = false; if (t === 'click') touchedAt.kept = lastTouch; touchedAt.push(lastTouch); if (touchedAt.length > 40) { touchedAt.splice(0, 20); if (touchedAt.kept) touchedAt.push(touchedAt.kept); } }
  else if (t === 'pointerdown' && e.pointerType === 'mouse' && !madeUp(e)) { lastTouch = null; touchedAt.length = 0; touchedAt.kept = null; }
}, true);
addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || madeUp(e)) return;
  letGo(); if (G) askLines(); tell(nameAt(e.target));
});
addEventListener('pointerout', e => { if (!e.relatedTarget) tell(null); });
addEventListener('pointerdown', () => tell(null), true); addEventListener('popstate', () => tell(null)); addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') tell(null); }, true);
addEventListener('focusin', e => { if (byKey && G) { askLines(); tell(nameAt(e.target)); } }); addEventListener('focusout', () => tell(null));
addEventListener('scroll', () => { if (upFor) byKey ? placeLine() : tell(null); }, {capture: true, passive: true});

/* ---------- the same for a finger, in the text of an open map (delta; the option "Show descriptive tooltips") ----------
   The first tap on a name or on what leads to a place shows what a mouse gets there: the line of the name, else the label of its tile, with that tile lit on the map. The second one does what a tap does without the option; where that is nothing, the bubble goes.
   Decided by what made the click, never by the device: a mouse and the keyboard go on as they were. Checkboxes, choices, links, the buttons of the sections and the Trainer-Fly button do their work at the first tap */
let finger = false, held = null, heldKey = null;             // held: {el: what was tapped, box: what is outlined, n: its name, hit: its tile, label, y: of the finger, top: how far the text was scrolled}; on the picture {key, at: [x, y] of the tile, hit, y, top}. heldKey: that of the thing on the picture whose bubble was up when the finger came down
const byFinger = e => e.detail > 0 && finger;      // what the last press was, not what the click says: older Safari says nothing there, WebKit can call a tap a mouse. detail 0: a key
function letGo() {
  if (!held) return; const {box, hit} = held; held = null; if (box) box.classList.remove('tipped'); $('tip').hidden = true;
  if (hit && local.hover === hit) { local.hover = null; local.dirty(true); }
}
/* the place a button of the text leads to: its tile as pick() in view.js finds it under a mouse, and the label */
function goalOf(b) {
  const to = b.dataset.go; if (to) return {label: `${VERB.warp} ${G.maps[+to.split(',')[0]].n}`};
  if (b.dataset.way) { const [i, j] = b.dataset.way.split(','), k = cur.m[i]; return {label: `${VERB[k.k]} ${names(k)[j]}`}; }
  const [x, y] = b.dataset.at.split(',').map(Number), on = k => k.c.some(c => c[0] === x && c[1] === y), way = b.closest('.ways'), q = !way && entries(cur).find(q => q.x === x && q.y === y && !hidden(q.k));
  const k = !q && (way && cur.m.find(k => on(k) && names(k).includes(b.textContent)) || cur.m.find(on));
  return {hit: withWords(k ? {key: 'm' + k.from + ':' + cur.m.indexOf(k), mark: k} : {key: (q ? q.el : 'i') + x + ',' + y, x, y, b: q ? q.b : undefined})};
}
/* a hit with what a mouse reads on its tiles, nothing twice */
function withWords(hit) {
  const k = hit.mark, seen = new Set(), parts = partsAt(cur, k ? k.c : [[hit.x, hit.y]]).filter(p => !seen.has(p[0]) && seen.add(p[0])); if (k) parts.unshift([markLabel(k)]);
  return Object.assign(hit, {parts, label: parts.map(p => p[0]).join(', ')});
}
/* true: this click has shown a bubble and does nothing else */
function firstTap(e) {
  const was = held; letGo(); if (!opts.tips || !cur || !byFinger(e)) return false; unpick(e.target);
  const t = e.target, b = t.closest('button'), n = t.closest('.days') ? null : nameAt(t); if (b ? b.closest('.fly') || !(b.dataset.at || b.dataset.go || b.dataset.way) : !n) return false;
  const li = n && !b && n.closest('li'), el = b || (li && li.querySelectorAll('x-name').length === 1 ? li : n); if (was && was.el === el) return false;
  const h = {el, n, ...b && goalOf(b), y: e.clientY, top: scroller().scrollTop}; if (!wordsOf(h) && (linesUp() || !n)) return false;
  const card = b && b.closest('header') && b.closest('.tr, .shop'); h.box = card || el; putUp(h); return true;
}
/* the option on: a finger that taps elsewhere, on a row that starts its animation too, also takes away the mark the second tap has left on a thing and on its tile (delta). el: what was tapped in the text, or at: the tile on the picture. The thing itself, its checkbox and all of a trainer's card keep it. Without the option it stays until another is picked */
function unpick(el, at) {
  const on = $('info').querySelector('.on'), p = local.picked; if (!on && !p) return; const b = el && el.closest('button[data-at]'), [x, y] = at || (b ? b.dataset.at.split(',').map(Number) : []);
  if (on && el && (on.closest('.it') || on).contains(el) || p && x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) return; light(null); pick();
}
/* never an outline without a bubble: both come together in placeHeld(). While the lines are on their way the label is there, or nothing yet; where there are no words in the end the tap does its work after all. Whatever else hides the bubble takes the outline along */
function putUp(h) { tell(null); letGo(); held = h; const late = !linesUp() && !h.pane; placeHeld(late); if (late) askLines().then(() => { if (held === h) placeHeld(); }); }
new MutationObserver(() => { if (held && held.up && $('tip').hidden) letGo(); }).observe($('tip'), {attributes: true, attributeFilter: ['hidden']});
/* The same on the picture of an open map (delta): the first tap on a trainer, item or other thing shows its bubble, the second does what one tap does without the option. The finger that comes down lets go of the bubble (below), so a pan, a pinch or a tap elsewhere ends it.
   touch: what the pointerdown said (View.down()). All tiles of a door or a battle are one thing */
const EXITS_AT_ONCE = true;                                 // doors and exits on the picture go through at the first tap; false: a bubble first there too
function firstOnMap(h, touch, e) {
  const was = heldKey; heldKey = null; if (!touch || !opts.tips || EXITS_AT_ONCE && h.mark) return false;
  const key = !h.entry ? h.key : h.b ? h.entry : h.entry + together(cur, {el: h.entry, x: h.x, y: h.y})[0]; if (was === key) return false;
  const hit = withWords({...h, tipped: true}), q = {key, hit, at: h.mark ? h.mark.c[0] : [h.x, h.y], y: e.clientY, top: scroller().scrollTop}; if (!hit.label) return false;
  unpick(null, q.at); putUp(q); return true;
}
const wordsOf = h => h.n && textOf(h.n) || (h.hit ? h.hit.label && tipOf(h.hit) : h.label) || '';
function placeHeld(late) {
  const h = held, text = wordsOf(h); if (!text) { if (late) return; letGo(); if (h.el && h.el.matches('button')) h.el.click(); return; }
  h.up = true; if (h.box) h.box.classList.add('tipped'); if (h.hit && local.hover !== h.hit) { local.hover = h.hit; local.dirty(true); }
  const tip = $('tip'), of = e => e.getBoundingClientRect(); tip.classList.add('line'); tip.replaceChildren(text); tip.hidden = false; tip.style.left = tip.style.top = 0;
  const c = CELL * local.s, on = h.at && of(local.c), x0 = on && on.left + (h.at[0] * CELL - local.x) * local.s, y0 = on && on.top + (h.at[1] * CELL - local.y) * local.s, {left, right} = on ? {left: x0, right: x0 + c} : of(h.n || h.el), {top, bottom} = on ? {top: y0, bottom: y0 + c} : {top: of(h.el).top, bottom: h.pane ? lowOf(h.el) : of(h.el).bottom}, rows = h.pane ? [] : [...document.querySelectorAll('#mapRow .zoom')].map(of).filter(r => r.width);
  const [x, y] = clearSpot(tip.offsetWidth, tip.offsetHeight, {left, right, top, bottom}, h.y, of(h.pane || scroller()).top, rows); tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
/* where a bubble of this size goes: above the thing and the fingertip; below both where that would leave the text's window or lie on the buttons over the map */
function clearSpot(w, h, r, finger, edge, rows) {
  const x = clamp((r.left + r.right - w) / 2, 6, Math.max(6, innerWidth - w - 6)), up = Math.min(r.top - 8, finger - 24) - h, down = Math.max(r.bottom + 8, finger + 36), end = innerHeight - h - 6;
  const free = y => !rows.some(q => x < q.right + 4 && x + w > q.left - 4 && y < q.bottom + 4 && y + h > q.top - 4);
  return [x, up >= edge + 4 && free(up) || down > end ? clamp(up, 6, Math.max(6, end)) : down];
}
addEventListener('pointerdown', e => {
  finger = e.pointerType !== 'mouse'; heldKey = held && held.key || null; if (held && !$('info').contains(e.target)) letGo();      // in the text the click decides, so that a tap on another thing moves the bubble
  if (finger && opts.tips && G && !linesUp() && (cur || !isJP(G.game))) askLines();      // on their way before the first tap has ended. A Japanese game needs larger files for it: not while the overworld is moved
}, true);
addEventListener('scroll', () => { if (held && Math.abs((held.pane || scroller()).scrollTop - held.top) > 2) letGo(); }, {capture: true, passive: true});
/* A switch of the options (delta): the tap switches and shows its tooltip, one tap for both. Heard after the listener in options.js, which may have written the options again. pane: what it scrolls with */
$('optBody').addEventListener('change', e => {
  const i = $(e.target.id), n = i && i.closest('[data-line]'); if (!n || !finger || byKey || !opts.tips) return;
  const r = n.getBoundingClientRect(), pane = $('optBody'); putUp({el: n, n, pane, y: lastTouch ? lastTouch[1] : (r.top + r.bottom) / 2, top: pane.scrollTop});
});
addEventListener('popstate', letGo); addEventListener('resize', letGo);
addEventListener('keydown', e => { if (held && e.key === 'Escape') { letGo(); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
for (const t of ['wheel', 'keydown']) addEventListener(t, () => { if (held && held.at) letGo(); }, {capture: true, passive: true});      // they may move the map under its bubble

/* ---------- roamer paths (gen 2) ---------- */
let roamOn = false, roamAt = null;
/* a jump happens 1 time in 8n, n = neighbours (UpdateRoamMons) */
const TAP = 'Tap a route where a roamer currently is to see where it can go on the next map change. (Check your Pok\u00e9dex!)';
const says = n => `There is a 1 in ${8 * n} (${+(100 / (8 * n)).toFixed(n === 3 ? 2 : 3)}%) chance it warps to another route.\nIt will never walk onto the route the player was on 2 map changes ago.`;
/* n = neighbours of the picked route, 0 when none is picked or roamers never go there */
const showSay = n => $('roamSay').replaceChildren(...(n ? says(n).split('\n') : [TAP]).map(t => Object.assign(document.createElement('span'), {textContent: t})));

function roamPick(h) {
  const id = h.mark ? h.mark.from : h.area.id, m = G.maps[id];
  roamAt = G.roam[id] ? id : null;
  $('roamNow').innerHTML = roamAt === null ? '' : `<b class="at">${esc(m.n)}</b> leads to <b class="near">${G.roam[id].map(i => esc(G.maps[i].n)).join(', ')}</b>`;
  showSay(roamAt === null ? 0 : G.roam[id].length);
  region.dirty();
}
function setRoam(on, quiet) {
  if (!quiet) setOpt({roam: on});
  roamOn = on; roamAt = null; $('roamBtn').setAttribute('aria-pressed', on); $('roamBox').hidden = !on; $('roamNow').textContent = ''; showSay(0);
  region.hover = region.press = null; region.dirty();
}
$('allBtn').onclick = () => { setOpt(layersTo(!layered())); allBtn(); region.hover = region.press = null; $('tip').hidden = true; region.dirty(); };
/* what stands on the overworld, and how far it reaches: the interiors go around the outdoor maps, whose places never change */
function layRegion(inside) {
  region.slack = null; region.inside = inside; region.core = inside && [G.size[0] * 32, G.size[1] * 32]; region.maps = G.list.filter(m => inside ? m.rx !== undefined : m.out); region.marks = region.maps.flatMap(m => m.m.filter(k => k.c.length)); region.hover = region.press = null;
  Object.assign(region, extentOf(G, inside));
}
function extentOf(d, inside) {
  const maps = d.list.filter(m => inside ? m.rx !== undefined : m.out), edge = inside ? 32 : 0, l = [{rx: 0, ry: 0, pw: d.size[0] * 32, ph: d.size[1] * 32}, ...maps], least = k => Math.min(...l.map(m => m[k])) - edge, X0 = least('rx'), Y0 = least('ry');
  return {maps, X0, Y0, W: Math.max(...l.map(m => m.rx + m.pw)) + edge - X0, H: Math.max(...l.map(m => m.ry + m.ph)) + edge - Y0};
}
function setInside() {
  $('roomBtn').setAttribute('aria-pressed', opts.inside); if (!G || region.inside === opts.inside) return;
  region.pulse = null; $('tip').hidden = true; layRegion(opts.inside); region.stay();
}
$('roomBtn').onclick = () => { setOpt({rooms: !opts.inside, inside: !opts.inside}); setInside(); }; setInside();
/* Names on and off, on the overworld (`names`) and on an open map (`labels`), each for itself; and the open map with everything on it or as a bare picture. The tag and the connections are drawn here only (delta's choice), the layers are those of the overworld's button */
const TAG = '<svg viewBox="0 0 24 24" style="stroke-width:2"><path d="M3 4H12L21 13L13 21L3 12.5Z"/><circle cx="7.8" cy="8.7" r="1.7" fill="currentColor" stroke="none"/></svg>';
const TIES = '<svg viewBox="0 0 24 24" style="stroke-width:2"><path d="M3 14h7v7H3zM14 3h7v7h-7zM10 14L14 10"/></svg>';
$('lineBtn').innerHTML = TIES; $('labelBtn').innerHTML = $('nameBtn').innerHTML = TAG; $('showBtn').innerHTML = $('allBtn').innerHTML;
function labelBtns() { $('lineBtn').setAttribute('aria-pressed', opts.lines); $('nameBtn').setAttribute('aria-pressed', opts.names); $('labelBtn').setAttribute('aria-pressed', opts.labels); $('showBtn').setAttribute('aria-pressed', !onlyMap); if (cur) $('labelBtn').hidden = !wordy(cur); }
$('lineBtn').onclick = () => { setOpt({lines: !opts.lines}); labelBtns(); region.dirty(); };
$('nameBtn').onclick = () => { setOpt({names: !opts.names}); labelBtns(); region.dirty(); };
$('labelBtn').onclick = () => { setOpt({labels: !opts.labels}); labelBtns(); local.dirty(); };
$('showBtn').onclick = () => { onlyMap = !onlyMap; $('tip').hidden = true; labelBtns(); local.dirty(); };
labelBtns();
function allBtn() { $('allBtn').setAttribute('aria-pressed', layered()); }
allBtn(); compBtn();
if (GEN2) $('roamBtn').onclick = () => setRoam(!roamOn);

/* ---------- controls ---------- */
/* the region of the last game that has one in both */
let side = 'us';
const keepSide = key => { if (!both(key.replace('-jp', ''))) return; side = isJP(key) ? 'jp' : 'us'; store.set('region', side); };
const press = (group, v) => { for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset.v === v); };
let wanted = null;
/* the section under the top edge of the data, and how far it is scrolled: another version has the same ones at other heights */
function sectionAt() {
  const y = scroller().scrollTop, l = [...$('info').querySelectorAll('section[data-s]')].filter(s => offsetIn(s) <= y + 60), s = l.pop();
  return s ? [s.dataset.s, y - offsetIn(s)] : null;
}
function toSection(at) { const s = at && $('info').querySelector(`section[data-s="${at[0]}"]`); if (s) scroller().scrollTop = Math.round(offsetIn(s) + Math.min(at[1], s.offsetHeight)); }
/* the loading screen: a bar, and below it what is being done right now (delta: every line of it, however fast they go by). It is written when the work stops to breathe anyway, into one text node in a box of fixed size, so no other part of the page is laid out for it. What a screen reader says is one line for all of it.
   One line in ten says SPLINES instead (delta). That is rolled once for each thing it does (rolled), so a file that counts its KB does not flicker. What went wrong is never written here. The first line of all stands in the page, and is rolled there */
const SPLINES = 'Reticulating splines…';
const loader = {
  on: false,
  show() {
    this.part = this.full = this.files = 0; this.text = ''; this.rolled = new Map(); telling = (line, part) => this.say(line, part); if (this.on) return; const s = $('status'); this.on = true;      // the first one is in the page from the start
    if (!s.querySelector('.load')) s.innerHTML = '<span class="sr">Loading the map</span><div class="load" aria-hidden="true"><div><i></i></div><p>\u00a0</p></div>'; [this.bar, this.line] = [s.querySelector('.load i'), s.querySelector('.load p').firstChild];
  },
  say(line, part = 0) {
    if (line !== this.text) { this.text = line; const what = line.replace(/, \d+( of \d+)? KB$/, ''); if (!this.rolled.has(what)) this.rolled.set(what, Math.random() < .1); this.line.data = this.rolled.get(what) ? SPLINES : line; }
    this.part = Math.max(this.part, part);
    const full = this.part * (1 - .03 * this.files) + .03 * (this.files && this.files - ballsLeft.size); if (full > this.full) this.bar.style.transform = `scaleX(${(this.full = full).toFixed(3)})`;      // files: those of the catch rates, when the page waits for them
  },
  end() { this.on = false; telling = null; $('status').textContent = ''; },
};
/* Tilesets ahead of time (warming() in anim.js): on a phone up to WARM ms of the loading screen, the first time a game is shown. The rest, and all of it on a computer, 3 ms at a time while nobody touches the page and nothing moves on it */
const WARM = 950, colorsOf = d => d.crystal ? 'gbc' : liked; let coldJob = null, coldWait = 0, stirred = 0;
for (const t of ['pointerdown', 'pointermove', 'touchmove', 'wheel', 'keydown', 'scroll']) addEventListener(t, () => { stirred = performance.now(); }, {capture: true, passive: true});
async function warmUp(d, gone) {
  if (mouse.matches) return; const t0 = performance.now(); await inSlices(function* () { for (const [line, part] of warming(d, colorsOf(d))) yield [line, .6 + .4 * Math.max(part, Math.min(1, (performance.now() - t0) / WARM))]; }(), WARM, gone);
}
function warmLater() {
  coldJob = {d: G, work: warming(G, scheme)}; clearTimeout(coldWait); const go = () => {
    const {d, work} = coldJob; if (G !== d) return; const t = performance.now(); if (loader.on || document.hidden || t - stirred < 400 || [region, local].some(v => v.pts.size || v.anim || v.easing || v.q || v.rough)) { coldWait = setTimeout(go, 250); return; }
    while (performance.now() - t < 3) if (work.next().done) { coldJob = null; return; } coldWait = setTimeout(go, 12);
  }; coldWait = setTimeout(go, 600);
}
/* the catch rates per ball are there before the first text of a map is written, so its rows never jump. But no longer than PATIENCE after all the rest: then, or without a file, the page goes on and they follow (askBalls()) */
const PATIENCE = 1500, patient = p => { let t; hear(`Loading ${[...ballsLeft].join(', ')}`); return Promise.race([p, new Promise(ok => { t = setTimeout(ok, PATIENCE); })]).then(() => clearTimeout(t)); };
async function setVersion(key) {
  wanted = key; press('ver', key.replace('-jp', '')); keepSide(key);
  loader.show(); let d; const odds = askBalls(key); if (odds && !G) loader.files = 3;
  try { d = await load(key); if (wanted === key) await warmUp(d, () => wanted !== key); if (odds && !G && !balls && ballsAsked && wanted === key) await patient(odds); }
  catch (e) {
    if (wanted !== key) return; loader.end();
    if (G) { wanted = G.game; press('ver', wanted.replace('-jp', '')); keepSide(wanted); }
    $('status').innerHTML = 'The map data did not load.<button type="button">Try again</button>';
    $('status').firstElementChild.onclick = () => { $('status').textContent = ''; setVersion(key); };
    return;
  }
  if (wanted !== key) return; loader.end();
  const first = !G, at = cur && sectionAt(); G = d; fate = null; setMode(); wantPics(true); store.set('ver', key); if (roamOn) { roamAt = null; $('roamNow').textContent = ''; }
  if (opts.on) loadInfo().then(() => { if (level === 1) quick(); region.dirty(); local.dirty(); }, () => {});
  if (first) { readSave(G.game); if (GEN2 && opts.roam) setRoam(true, true); }
  if (level === 2) renderOpts(); if (level === 3) renderPane(); limitSchemes();
  layRegion(!first && opts.inside); const back = first && shinxApp.back();
  if (first) { region.resize(innerWidth, $('region').clientHeight); layRegion(opts.inside); region.farthest(); }   // the first view: as far out as it goes (delta)
  if (back && back.g === G.game) { region.center(...back.r); stack = back.maps.filter(p => byName(p.c)).length === back.maps.length ? back.maps.map(p => ({...p, id: byName(p.c).id})) : []; Object.assign(teamAt, back.team); Object.assign(byTick, back.tick); today = back.day; }      // a new version has taken over: land() finds each map as it was
  region.clamp(); region.dirty(); closeChooser();
  if (cur) {
    stack = stack.map(p => ({...p, id: (byName(p.c) || {}).id}));
    const same = byName(keyOf(cur));
    if (same) { show(same.id, null, snapshot()); toSection(at); if (!leaving) write('replaceState', level); } else closeSheet();
  } else if (first) {                                       // a link to a map, a reload, or the way back from another page
    let q = here(); if (q && q.c !== null && !byName(q.c)) q = {...q, c: null};
    depth = q ? q.d : 0; over = q ? q.over : 0; land(q); if (!cur) stack = []; if (!q) write('replaceState');
    const m = cur, s = back && m && back.maps[back.maps.length - 1]; if (s) Promise.allSettled([opts.on && loadInfo(), ...[...document.fonts].map(f => f.load())]).then(() => afterFrame(() => { if (cur === m && !shinxApp.touched()) scroller().scrollTop = s.top; }));      // the totals above the text get a line more when the data and the fonts are there
  }
}
/* Crystal is a Game Boy Color only cartridge, so the other three modes do not exist for it */
let liked = 'sgb';
function limitSchemes() {
  const only = !!G.crystal; for (const b of $('pal').children) b.disabled = only && b.dataset.v !== 'gbc';
  setScheme(only ? 'gbc' : liked, true);
}
function setScheme(v, auto) { scheme = v; press('pal', v); if (!auto) { liked = v; store.set('pal', v); } region.dirty(); local.dirty(); placePics(); if (G) warmLater(); }
$('ver').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const key = gameAt(b.dataset.v, side); if (key !== wanted) setVersion(key); openBubble(b); });

/* ---------- the region of a game, in a bubble below its button (delta) ----------
   A tap on a game shows it at once in the region used last (`side`), and the bubble opens every time. A mouse opens it by hovering, also at a game that is not on. JP or US goes straight to that game there.
   Whatever is touched, turned or typed elsewhere closes it and does what it always does: these listeners only watch */
let bubFor = null, bubLater = 0;
const gameAt = (v, r) => r === 'us' || !both(v) ? v : v + '-jp';      // Green came out in Japan only: no bubble, and `side` stays what it was
function closeBubble() { clearTimeout(bubLater); if (!bubFor) return; bubFor.setAttribute('aria-expanded', false); bubFor = null; $('bub').hidden = true; }
function openBubble(b) {
  clearTimeout(bubLater); if (b !== bubFor) closeBubble(); if (!both(b.dataset.v)) return;
  bubFor = b; b.setAttribute('aria-expanded', true); $('bub').hidden = false;
  for (const q of $('bub').querySelectorAll('button')) { q.setAttribute('aria-pressed', q.dataset.r === side); q.setAttribute('aria-label', `${b.getAttribute('aria-label')} ${q.textContent}`); }
  placeBubble(); for (const r of ['jp', 'us']) load(gameAt(b.dataset.v, r)).catch(() => {});      // both are there when a finger flicks between them
}
/* the tip points at the middle of the button */
function placeBubble() {
  if (!bubFor) return; const e = $('bub'), r = bubFor.getBoundingClientRect(), mid = r.left + r.width / 2, w = e.offsetWidth, left = clamp(mid - w / 2, 8, Math.max(8, innerWidth - 8 - w));
  e.style.left = left + 'px'; e.style.top = $('ver').getBoundingClientRect().bottom + 9 + 'px'; e.style.setProperty('--x', mid - left - 7 + 'px');
}
const nearBubble = (t, q = '#bub,#ver') => t && t.closest ? t.closest(q) : null;
$('bub').addEventListener('click', e => { const q = e.target.closest('button'), b = bubFor; if (!q || !b) return; const key = gameAt(b.dataset.v, q.dataset.r); keepSide(key); if (key !== wanted) setVersion(key); openBubble(b); });
for (const t of ['pointerdown', 'touchstart', 'wheel']) addEventListener(t, e => { if (!nearBubble(e.target)) closeBubble(); }, {capture: true, passive: true});
addEventListener('popstate', closeBubble); addEventListener('resize', placeBubble);
addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || madeUp(e)) return; clearTimeout(bubLater); if (nearBubble(e.target, '#bub')) return;
  const b = nearBubble(e.target, '#ver button'); if (b && b === bubFor) return;
  if (!b) bubLater = bubFor ? setTimeout(closeBubble, 200) : 0; else if (!bubFor) { if (!e.buttons) openBubble(b); } else bubLater = setTimeout(openBubble, 70, b);      // the way from a button to the far half of its bubble may cut a corner of the next button
});
addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !e.relatedTarget && bubFor) { clearTimeout(bubLater); bubLater = setTimeout(closeBubble, 200); } });
/* Tab goes from the button into its bubble and on to the next button. Escape in the bubble closes only that */
addEventListener('keydown', e => {
  if (!bubFor || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; const at = document.activeElement, l = [...$('bub').querySelectorAll('button')], i = l.indexOf(at), b = bubFor;
  if (e.key === 'Escape' && i >= 0) { closeBubble(); b.focus({preventScroll: true}); e.preventDefault(); e.stopPropagation(); return; }
  if (e.key === 'Tab' && at === b && !e.shiftKey) { l.find(q => q.getAttribute('aria-pressed') === 'true').focus({preventScroll: true}); e.preventDefault(); return; }
  if (e.key === 'Tab' && i >= 0) { const to = l[i + (e.shiftKey ? -1 : 1)]; if (to) { to.focus({preventScroll: true}); e.preventDefault(); return; } b.focus({preventScroll: true}); if (e.shiftKey) { e.preventDefault(); return; } }      // past the last one: the browser goes on from the button
  if ((e.key === 'Enter' || e.key === ' ') && nearBubble(at)) return;
  closeBubble();
}, true);
$('pal').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) setScheme(b.dataset.v); });
for (const [id, v] of [['regionZoom', region], ['mapZoom', local]])
  $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { v.button(b.dataset.z); } });
$('back').onclick = goBack; $('close').onclick = closeSheet; $('scrim').onclick = () => { if (!$('sheet').inert) closeSheet(); }; $('find').onclick = findOnRegion; $('png').onclick = () => { if (cur) exportMap($('png')); };
$('chooserCancel').onclick = closeChooser; $('chooser').onclick = e => { if (e.target === $('chooser')) closeChooser(); };
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('shot').hidden) closeShot(); else if (!$('imp').hidden) closeImport(); else if (!$('menu').hidden) closeMenu(); else if (level === 3) closePane(); else if (!$('chooser').hidden) closeChooser(); else closeSheet(); return; }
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
/* a click on a contents button lights its section once: it may have been on screen already (delta) */
let lit = null;
function flash(e) {
  if (lit) lit.cancel(); if (calm.matches) return;
  const at = a => ({backgroundColor: `rgba(92,58,132,${a})`, boxShadow: `0 0 0 10px rgba(92,58,132,${a})`, borderRadius: '2px'});
  lit = e.animate([at(0), {...at(1), offset: .3}, at(0)], {duration: 900, easing: 'ease-in-out'});
}
/* Safari ends :active when the finger leaves and sends the click frames later: in between a button was dark before it came on (delta). So .held keeps it lit until the click has done its work, or for a moment where none follows */
let litBtn = null, litEnd = 0;
function unlight() { clearTimeout(litEnd); if (litBtn) litBtn.classList.remove('held'); litBtn = null; }
addEventListener('pointerdown', e => { unlight(); if (e.pointerType === 'mouse') return; litBtn = e.target.closest('#menuBtn,#compBtn,#roamBtn,#close,.zoom button,.seg button'); if (litBtn) litBtn.classList.add('held'); }, true);
addEventListener('pointerup', () => { if (litBtn) litEnd = setTimeout(unlight, 150); }, true); addEventListener('pointercancel', unlight, true); addEventListener('click', unlight);
/* without a mouse a tap lights the rows that one would light (app.css), at once, and it fades the same way (delta). On the click and not under the finger, or every scroll would begin with it. One frame later: a switch may have written the options again by then */
addEventListener('click', e => {
  let r = calm.matches || matchMedia('(hover:hover)').matches ? null : e.target.closest('.mon,.shop li,#comp li:not(.one),#optBody .sw'); if (!r) return; const id = e.target.id;
  requestAnimationFrame(() => { if (!r.isConnected) r = id && $(id) && $(id).closest('.sw'); if (r) { const on = 'rgba(255,255,255,.11)'; r.animate([{backgroundColor: on}, {backgroundColor: on, offset: .2}, {backgroundColor: getComputedStyle(r).backgroundColor}], 380); } });
});
const relayout = () => {
  if (cur && wasWide !== wide.matches) {                    // the data moves to the other scroller, the map gets a new frame
    wasWide = wide.matches; const top = wasWide ? Math.max(0, $('body').scrollTop - $('pane').offsetHeight) : $('info').scrollTop && $('info').scrollTop + $('mapCanvas').offsetHeight;
    $('body').scrollTop = $('info').scrollTop = 0; region.resize($('region').clientWidth, $('region').clientHeight); layoutPane(); local.stop(); local.center(cur.pw / 2, cur.ph / 2, startScale()); scroller().scrollTop = top; return;
  }
  wasWide = wide.matches;
  region.resize($('region').clientWidth, $('region').clientHeight); if (cur) { const p = local.view(); layoutPane(); local.center(...p); } };
/* No finger stays down for ever: Safari does not always tell when one leaves, after a change of apps or when its own swipe from the edge takes over. All are forgotten when the page goes, comes back or loses the window, with a step in the history (nav.js) and when something comes over a map; and whenever the browser's list of touches is shorter than ours. Before renew() below, which waits for a finger to leave */
function lift() { region.forget(); local.forget(); fingers.clear(); }
for (const t of ['pagehide', 'pageshow', 'blur']) addEventListener(t, lift);
document.addEventListener('visibilitychange', () => { if (document.hidden) lift(); });
{ const covers = new MutationObserver(l => { if (l.some(q => !q.target.hidden || q.target === $('sheet'))) lift(); }); for (const id of ['sheet', 'menu', 'comp', 'chooser', 'shot', 'imp']) covers.observe($(id), {attributes: true, attributeFilter: ['hidden']}); }
for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(t, e => {
  const l = e.touches, n = l ? fingers.size - l.length : 0; if (!l || region.pts.size + local.pts.size + fingers.size === 0) return;
  const gone = [region, local].map(v => [v, v.strays(l)]), rows = n > 0 ? [...fingers].slice(0, n) : []; if (!rows.length && !gone.some(q => q[1].length)) return;
  const go = () => { for (const [v, q] of gone) v.forget(q); for (const id of rows) fingers.delete(id); };
  t === 'touchstart' ? go() : setTimeout(go);               // the pointerup of a tap may still be on its way
}, {capture: true, passive: true});
/* Coming back to Safari on an iPhone from another app left a black line across the overworld that no drawing removed (delta). So its layers and its canvas are made anew then, all before the next frame.
   After the phone slept, once is too early: the line came after it. So again a moment later, but never under a finger */
let anew = [];
const renew = () => {
  if (document.hidden || !G || region.pts.size) return; const e = $('region'), {c, o} = region;
  e.style.display = 'none'; void e.offsetHeight; e.style.display = ''; if (o.hidden && o.hidden()) return;
  c.width = c.width; region.ring = region.still = null; region.draw(performance.now());      // setting the size clears a canvas and gives it new memory
};
const wake = () => { anew.forEach(clearTimeout); anew = []; if (document.hidden || !matchMedia('(hover:none)').matches) return; renew(); anew = [300, 1000, 2500].map(t => setTimeout(renew, t)); };
document.addEventListener('visibilitychange', wake); addEventListener('pageshow', e => { if (e.persisted) wake(); });
/* moving tiles stop while nobody can see them, and go on from where the clock is by then */
document.addEventListener('visibilitychange', () => { region.beat(); local.beat(); }); calm.addEventListener('change', () => { region.dirty(); local.dirty(); });
new IntersectionObserver(l => { local.off = !l[l.length - 1].isIntersecting; local.beat(); }).observe($('mapCanvas'));
new ResizeObserver(() => { relayout(); region.refill(); if (cur) local.refill(); }).observe($('region')); addEventListener('orientationchange', relayout);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 12px Grotesk'), document.fonts.load('400 12px Inter')]).then(() => { widths.clear(); inked.clear(); region.dirty(); local.dirty(); }, () => {});

liked = ['gray', 'green', 'sgb', 'gbc'].includes(store.get('pal')) ? store.get('pal') : GEN2 ? 'gbc' : 'sgb';
setScheme(liked, true);
const GAMES = Object.keys(SAVES).filter(g => isGen1(g) !== GEN2); if (store.get('region') === 'jp') side = 'jp';
/* up to 2.3.1 the buttons were files, and options.pick said which of its two games was meant. Without a stored button: the first file of this page with a choice */
function lastGame() {
  const v = store.get('ver'); if (GAMES.includes(v)) return v;
  const of = f => GAMES.filter(g => FILE[g] === f), l = [v, ...GAMES.map(g => FILE[g])].find(f => of(f).length && (f === v || of(f).includes(opts.pick[f]))), mine = of(l);
  return mine.includes(opts.pick[l]) ? opts.pick[l] : mine[0] || GAMES[0];
}
shinxApp.state = () => G && {g: G.game, r: region.view(), maps: cur ? [...stack, snapshot()] : [], team: teamAt, tick: byTick, day: today};      // for the reload into a new version (pwa.js)
const ready = setVersion(lastGame());
if (shinxPass.waiting()) ready.then(() => shinxPass.take()).then(l => { if (l.length) takeFiles(l); });      // chosen on the front page
/* for the tests: the moving tiles stop at frame n, 0 is the still picture; null: they go on. They are no part of `idle` below, since they never end and no drawing waits for them */
function hold(n) { beats.held = n; for (const v of [region, local]) if (n && v.mv && v.flows()) v.tick(0); else v.dirty(true); }
/* read-only handle for the acceptance tests. idle: nothing moves, nothing waits to be drawn, and the guard against ghost clicks is over */
window.kanto = {hold, get idle() { return !!G && !loader.on && ![region, local].some(v => v.anim || v.easing || v.q || v.pts.size) && !leaving && !behind && !pending && !picsLater && !tail.length && !unveiling && !sliding() && performance.now() - tapped > 160; }, four: () => info && four(G.game, checks()), get info() { return info; }, savedSpot, get master() { return master; }, VERSION, region, local, chunk, sightTiles, get game() { return G; }, get current() { return cur; }, get depth() { return stack.length; }, get entry() { return {depth, over, leaving}; }, get roam() { return {on: roamOn, at: roamAt}; }, get opts() { return opts; }, get level() { return level; }, get wide() { return wide.matches; }, checks: () => [...checks()], scroller, treeTier, hidden, myId, open: id => { from = null; show(id, null, null); }};
