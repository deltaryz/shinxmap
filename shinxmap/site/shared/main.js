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
  if (JSON.stringify(opts) !== was) { wantPics(true); refresh(); relayout(); } else syncChecks();
});
/* the second column of trainers starts on a whole pixel of the screen, at any zoom of the browser: else its buttons are one pixel wider than those of the first */
new ResizeObserver(([e]) => { const w = e.contentRect.width, d = devicePixelRatio, at = (w + 36) / 2 * d; document.documentElement.style.setProperty('--gap', 36 + (Math.round(at) - at) * 2 / d + 'px'); }).observe($('info'));
const redraw = () => { const y = scroller().scrollTop; renderInfo(cur); scroller().scrollTop = y; };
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
/* The lines are data/tips.json (tips.py), {name: line}, asked for when a mouse or the Tab key is first used. A finger never gets here */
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
  if (!t.closest || t.closest('.ck, a')) return null; const ball = t.closest('.ball'); if (ball) return ball;
  const n = t.closest('x-name, .pk li'), b = n || t.closest('button, li'); if (n || !b) return n;
  const l = b.querySelectorAll('x-name'); return l.length === 1 ? l[0] : null;
}
function placeLine() {
  const n = upFor, text = n && n.isConnected && lineOf(n.dataset.tip || n.textContent); if (!text) return tell(null);
  const b = n.closest('button'), r = (b && b.querySelectorAll('x-name').length === 1 ? b : n).getBoundingClientRect(); showTip(text, r.left, r.bottom + 6, r.top - 6);
}
function tell(n) {
  if (n === upFor) return; if (upFor) $('tip').hidden = true;
  upFor = n; if (n) linesUp() ? placeLine() : askLines().then(() => { if (upFor === n) placeLine(); });
}
/* WebKit moves a made-up mouse to where the finger last was, at the tap or whenever the page changes later: a mouse on that very spot is none */
let lastTouch = null; const madeUp = e => lastTouch && Math.hypot(e.clientX - lastTouch[0], e.clientY - lastTouch[1]) < 2; for (const t of ['pointerover', 'pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, e => { if (e.pointerType === 'touch') lastTouch = [e.clientX, e.clientY]; }, true);
addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || madeUp(e)) return;
  if (G) askLines(); tell(nameAt(e.target));
});
addEventListener('pointerout', e => { if (!e.relatedTarget) tell(null); });
addEventListener('pointerdown', () => tell(null), true); addEventListener('popstate', () => tell(null)); addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') tell(null); }, true);
addEventListener('focusin', e => { if (byKey && G) { askLines(); tell(nameAt(e.target)); } }); addEventListener('focusout', () => tell(null));
addEventListener('scroll', () => { if (upFor) byKey ? placeLine() : tell(null); }, {capture: true, passive: true});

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
  const edge = inside ? 32 : 0, l = [{rx: 0, ry: 0, pw: G.size[0] * 32, ph: G.size[1] * 32}, ...region.maps], least = k => Math.min(...l.map(m => m[k])) - edge;
  region.X0 = least('rx'); region.Y0 = least('ry'); region.W = Math.max(...l.map(m => m.rx + m.pw)) + edge - region.X0; region.H = Math.max(...l.map(m => m.ry + m.ph)) + edge - region.Y0;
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
async function setVersion(key) {
  wanted = key; press('ver', key.replace('-jp', '')); keepSide(key);
  const slow = setTimeout(() => { $('status').textContent = 'Loading the map'; }, G ? 200 : 0);
  let d;
  try { d = await load(key); }
  catch (e) {
    clearTimeout(slow); if (wanted !== key) return;
    if (G) { wanted = G.game; press('ver', wanted.replace('-jp', '')); keepSide(wanted); }
    $('status').innerHTML = 'The map data did not load.<button type="button">Try again</button>';
    $('status').firstElementChild.onclick = () => { $('status').textContent = ''; setVersion(key); };
    return;
  }
  clearTimeout(slow); if (wanted !== key) return;
  $('status').textContent = '';
  const first = !G, at = cur && sectionAt(); G = d; fate = null; setMode(); wantPics(true); askBalls(); store.set('ver', key); if (roamOn) { roamAt = null; $('roamNow').textContent = ''; }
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
function setScheme(v, auto) { scheme = v; press('pal', v); if (!auto) { liked = v; store.set('pal', v); } region.dirty(); local.dirty(); placePics(); }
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
const relayout = () => {
  if (cur && wasWide !== wide.matches) {                    // the data moves to the other scroller, the map gets a new frame
    wasWide = wide.matches; const top = wasWide ? Math.max(0, $('body').scrollTop - $('pane').offsetHeight) : $('info').scrollTop && $('info').scrollTop + $('mapCanvas').offsetHeight;
    $('body').scrollTop = $('info').scrollTop = 0; region.resize($('region').clientWidth, $('region').clientHeight); layoutPane(); local.stop(); local.center(cur.pw / 2, cur.ph / 2, startScale()); scroller().scrollTop = top; return;
  }
  wasWide = wide.matches;
  region.resize($('region').clientWidth, $('region').clientHeight); if (cur) { const p = local.view(); layoutPane(); local.center(...p); } };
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
new ResizeObserver(relayout).observe($('region')); addEventListener('orientationchange', relayout);
if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 12px Grotesk'), document.fonts.load('400 12px Inter')]).then(() => { widths.clear(); region.dirty(); local.dirty(); }, () => {});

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
const ready = setVersion(lastGame()); ready.then(landed);
if (shinxPass.waiting()) ready.then(() => shinxPass.take()).then(l => { if (l.length) takeFiles(l); });      // chosen on the front page
/* for the tests: the moving tiles stop at frame n, 0 is the still picture; null: they go on. They are no part of `idle` below, since they never end and no drawing waits for them */
function hold(n) { beats.held = n; for (const v of [region, local]) if (n && v.mv && v.flows()) v.tick(0); else v.dirty(true); }
/* read-only handle for the acceptance tests. idle: nothing moves, nothing waits to be drawn, and the guard against ghost clicks is over */
window.kanto = {hold, get idle() { return !!G && ![region, local].some(v => v.anim || v.easing || v.q || v.pts.size) && !leaving && !behind && !pending && !unveiling && !sliding() && performance.now() - tapped > 160; }, four: () => info && four(G.game, checks()), get info() { return info; }, savedSpot, get master() { return master; }, VERSION, region, local, chunk, sightTiles, get game() { return G; }, get current() { return cur; }, get depth() { return stack.length; }, get entry() { return {depth, over, leaving}; }, get roam() { return {on: roamOn, at: roamAt}; }, get opts() { return opts; }, get level() { return level; }, get wide() { return wide.matches; }, checks: () => [...checks()], scroller, treeTier, hidden, myId, open: id => { from = null; show(id, null, null); }};
