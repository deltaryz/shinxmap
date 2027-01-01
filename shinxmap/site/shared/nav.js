/* shinxmap, 9 of 15: opening and closing maps, the list of maps, and the browser's back button. */
'use strict';
/* ---------- the two views ---------- */
/* big landscape windows: map left at full height, data right and scrolling on its own. Same query in app.css. */
const wide = matchMedia('(min-width:1100px) and (min-height:560px) and (orientation:landscape)');
const scroller = () => wide.matches ? $('info') : $('body');
const jump = top => scroller().scrollTo({top, behavior: calm.matches ? 'auto' : 'smooth'});
const offsetIn = el => (wholeText(), scroller().scrollTop + el.getBoundingClientRect().top - scroller().getBoundingClientRect().top);
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - tapped < 150) { e.stopPropagation(); e.preventDefault(); } }, true);
let stack = [], cur = null;
const barH = () => $('bar').offsetHeight;
const region = new View($('regionCanvas'), {
  region: true, max: 4, pressable: true, pad: () => [barH(), 0, 0, 0],
  tap: h => roamOn ? roamPick(h) : h.mark ? follow(h.mark, true) : (openMap(h.area.id, h.x === undefined ? null : [h.area.id, h.x, h.y], true, h.spot), showThing(h)),
});
let paged = 0;                                              // when the wheel last moved the text: a map that slides under the pointer meanwhile does not zoom
$('sheet').addEventListener('wheel', e => { if (e.target !== $('mapCanvas')) paged = performance.now(); }, {passive: true, capture: true});
let strip = 0;                                              // CSS pixels at the bottom for the buttons, where an open map is smaller than its window: in layoutPane()
/* the boxes of the buttons over an open map, from the corner of its canvas, for dodge() in draw.js. Read from the page once for every size of the window and every set of buttons, never while the map only moves */
const rowParts = [...document.querySelectorAll('#mapRow .zoom, #labelBtn')]; let rowSeen = '', rowBoxes = [];
function readRow() { const c = $('mapCanvas').getBoundingClientRect(); return [...document.querySelectorAll('#mapRow .zoom')].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height).map(r => [r.left - c.left, r.top - c.top, r.right - c.left, r.bottom - c.top]); }
function floats(v) { const key = `${v.w} ${v.h} ${rowParts.map(e => +e.hidden)}`; if (key !== rowSeen) { rowSeen = key; rowBoxes = readRow(); } return rowBoxes; }
new ResizeObserver(() => { if (!cur || !rowSeen) return; const l = readRow(); if (l.length && l.join() !== rowBoxes.join()) { rowBoxes = l; local.dirty(true); } }).observe($('mapRow'));      // its letters have come
const local = new View($('mapCanvas'), {
  max: 5, floats, keep: () => strip, pageWheel: () => { if (wide.matches) return false; const t = performance.now(), on = t - paged < 250; if (on) paged = t; return on || local.locked(); }, hidden: () => !cur,
  moved: v => { v.c.style.touchAction = !wide.matches && v.H * v.s <= v.h + 1 ? 'pan-y' : 'none'; const no = v.locked(); if ($('mapZoom').hidden !== no) $('mapZoom').hidden = no; },   // short maps let the page scroll
  tap: (h, touch, e) => firstOnMap(h, touch, e) ? null : h.mark ? follow(h.mark, false) : h.entry ? (showEntry(h.entry), pick(h.x, h.y)) : showThing(h),
  miss: () => { light(null); pick(); }, over: v => throb(v),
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
   d = steps above entry 0, c = map key, was = keys of the maps under it, menu = 1 the list is open, 2 the options, 3 the completion pane,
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
  if (menu && COPIES) return;                               // no entry, nothing to swipe to: see backOut()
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
  if (level) { const l = level; record(l === 3 ? 3 : 1); if (l === 2) record(2); }
}
function land(q) {                                          // show what an entry holds
  closeChooser(); if (!$('menu').hidden) hideMenu(); if (level === 3) hidePane(); if (!$('imp').hidden) closeImport();
  const m = q ? byName(q.c) : fromHash();
  if (!m) hideSheet();
  else {
    const known = cur ? [...stack, snapshot()] : stack, was = q ? q.was : [], saved = known[was.length];
    const doors = q && q.from || []; stack = was.map((c, i) => known[i] && known[i].c === c ? known[i] : {c, id: (byName(c) || {}).id, from: doors[i]}); from = doors[was.length] || null;
    if (cur !== m) show(m.id, null, saved && saved.c === keyOf(m) ? saved : null); else backLabel();
  }
  if (q && q.menu === 3) { if (opts.on) showPane(); } else if (q && q.menu) showMenu(q.menu === 2 ? 2 : 1);
}
/* Closing the list, the options or the completion pane goes a step back, so its entry lies ahead from then on, and Safari's swipe from the right edge goes there: the list opened by itself while a map was dragged from the edge (delta). Forward never opens one of them again. A map ahead does open.
   n: how many steps it went. Back to where it came from, where nothing has changed; or, from further away, to the entry under the menu */
/* On Apple's browsers the list, the options and the completion pane have no entry at all: Safari pulls its own picture of the entry ahead in with the finger, whatever the page does afterwards, and delta wants the button to be the only way in.
   A step back while one is open closes only that one, n steps are taken forward again */
function backOut(n) { closeChooser(); if (level === 3) hidePane(); else hideMenu(); leaving = true; clearTimeout(late); late = setTimeout(() => { leaving = false; }, 1500); history.go(n); }
function passBy(q, n) { const back = Math.min(n, q.menu === 2 ? 2 : 1); if (back < n) land({...q, menu: 0}); leave(back); }
addEventListener('popstate', () => {
  if (!G) return;                                           // setVersion reads the entry when the data is there
  const q = here(), was = depth; depth = q ? q.d : 0; over = q ? q.over : 0;
  if (leaving) return settle();                             // our own step back, a finger may be on the map again already
  lift();
  if (COPIES && level && depth < was) backOut(was - depth);
  else if (q && depth && q.c !== null && !byName(q.c)) history.back();   // a map only the other version has
  else if (q && q.menu && depth > was && !level) passBy(q, depth - was);
  else land(q);
});
addEventListener('pageshow', () => { leaving = false; });

/* `from` is the outdoor door the player came in by, [map key, x, y], carried from map to map; null when he did not walk in.
   A map with its own doors to the outside goes by those, unless he came through one of them. */
let from = null;
const outside = m => !!m.out, doorsOf = m => m.doors || (m.doors = new Set(m.m.flatMap(k => k.d.map(d => d[0])).filter(i => outside(G.maps[i]))));
const everyCenter = m => GEN2 ? /^(POKECENTER_2F|TRADE_CENTER|COLOSSEUM|TIME_CAPSULE|MOBILE_(TRADE|BATTLE)_ROOM)$/.test(m.c) : m.id === 239 || m.id === 240;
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
  show(id, arrive, null, spot); record();
}
const snapshot = () => ({id: cur.id, c: keyOf(cur), from, top: scroller().scrollTop, v: local.view()});
const below = () => stack.filter(p => G.maps[p.id]).pop();  // maps the other version lacks are passed over
function goBack() {
  const p = below(); if (!p) return;
  const n = stack.length - stack.indexOf(p), mine = Math.min(over, n);
  stack.length -= n; from = p.from || null; show(p.id, null, p); if (leaving) return;   // settle() catches up
  over -= mine;
  if (n > mine) leave(n - mine); else write('replaceState');
}
function backLabel() { const p = below(); $('back').disabled = !p; $('back').setAttribute('aria-label', p ? 'Back to ' + G.maps[p.id].n : 'Back'); }

const startScale = () => local.floor();      // all the way out (delta): the largest whole step that shows all of it
const whereIs = (id, e = entrance(G.maps[id], null)) => { const m = G.maps[id]; return outside(m) ? 'Outdoors' : e ? `${isTown(G.maps[e[0]]) ? 'In' : 'Off'} ${G.maps[e[0]].n}` : everyCenter(m) ? 'In every Pok\u00e9mon Center' : ''; };
const slug = m => fold(m.n).replace(/ +/g, '-');              // deep link: gen2/#route-30
const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); return h && G.list.find(m => slug(m) === h.replace('pokecenter', 'pokemon-center')); };      // up to 2.4.35 Gen 1's were named Pokecenter
function show(id, arrive, saved, spot) {
  const m = G.maps[id], first = !cur;
  cur = m; document.body.classList.add('open'); $('sheet').hidden = $('scrim').hidden = $('sheet').inert = false; $('region').inert = true; $('tip').hidden = true;
  $('title').textContent = m.n; $('png').classList.remove('failed');
  const e = entrance(m); $('where').textContent = whereIs(id, e); $('find').hidden = !e && !region.maps.includes(m);
  backLabel();
  local.stop(); local.forget(); local.hover = local.press = local.pulse = null;
  local.t0 = performance.now(); local.f = 0;                 // its tiles begin to move from the still picture, as on entering it in the game
  onlyMap = false; picsWash = +soft(); local.picked = null; local.maps = [m]; local.marks = m.m.filter(k => k.c.length); local.W = m.pw; local.H = m.ph;
  labelBtns(); freeze(); brief = soft() && !wide.matches && !(saved && saved.top); const early = brief; if (early) { $('body').scrollTop = 0; layoutPane(); slotSizes(); } renderInfo(m); brief = false; if (!early) layoutPane();      // early: on a phone the sizes do not depend on the text, so they are read before it is there
  if (saved && saved.v) local.center(...saved.v);
  else {
    const at = arrive && arrive[1] !== null, s = at ? 1.5 : startScale();      // close to the exit or thing that was clicked, as from the text; all of the map after a click on the ground (delta)
    const p = at ? [(arrive[1] + .5) * CELL, (arrive[2] + .5) * CELL] : spot || [m.pw / 2, m.ph / 2];
    local.center(p[0], p[1], s);
    if (at) local.pulse = {x: p[0], y: p[1], t: performance.now()};
  }
  if (early) placePics(); else { $('body').scrollTop = 0; scroller().scrollTop = saved && saved.top || 0; }
  if (first || document.activeElement === document.body) $('title').focus({preventScroll: true});
}
/* Making the open map unreachable below a menu, or reachable again, restyles everything in it: one frame later, so that the menu itself comes and goes at once */
let pending = 0;                                            // steps put off by afterFrame()
const afterFrame = f => { pending++; requestAnimationFrame(() => setTimeout(() => { pending--; f(); })); }, blockSheet = () => afterFrame(() => { $('sheet').inert = level > 0 || !$('imp').hidden; });
/* ---------- list of every map ---------- */
const fold = s => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();   // ignore accents and punctuation
const count = m => { if (!opts.on) return ''; const [a, b] = tally(m); return b ? `<em${a === b ? ' class="all"' : ''}>${a}/${b}</em>` : ''; };
/* its rows, made once per game and sorted by name: the map, its button, and what the filter looks in */
function menuRows() {
  return G.rows = G.rows || G.list.map(m => {
    const el = document.createElement('button'), w = whereIs(m.id), find = s => fold(s).replace('pokemon center', 'pokemon center pokecenter'); el.type = 'button'; el.dataset.map = m.id; el.innerHTML = `${esc(m.n)}<span>${esc(w)}</span>`;
    return {m, el, count: '', name: find(m.n), text: find(m.n + ' ' + w)};
  }).sort((a, b) => abc(a.m.n, b.m.n));
}
function fillMenu(opened) {
  quick();
  for (const r of menuRows()) {
    if (cur === r.m) r.el.setAttribute('aria-current', 'true'); else r.el.removeAttribute('aria-current');
    const c = count(r.m); if (c !== r.count) { if (r.count) r.el.lastElementChild.remove(); r.el.insertAdjacentHTML('beforeend', c); r.count = c; }
  }
  filterMenu(opened);
}
/* Only what comes or goes is touched, the other buttons keep their layout. What fills the window (a button is at least 48 px high) shows at once; what is new after that follows in parts once the typing pauses, so that no tap waits for 400 */
let waiting = [], unveiling = 0;
function filterMenu(opened) {
  const words = fold($('search').value).split(' ').filter(Boolean), hits = menuRows().filter(r => words.every(w => r.text.includes(w))), own = r => words.every(w => r.name.includes(w));
  const l = [...hits.filter(own), ...hits.filter(r => !own(r))].map(r => r.el), keep = new Set(l), list = $('list'), first = Math.max(30, Math.ceil(innerHeight / 48));
  $('count').textContent = `${l.length} maps`;               // for screen readers only
  if (l.length > first) { for (const el of [...list.children]) if (!keep.has(el)) el.remove(); } else list.replaceChildren(...l);      // a short list is quicker to put back than the rest to take out one by one
  l.forEach((el, i) => { const at = list.children[i]; if (i < first) el.hidden = false; else if (opened || at !== el) el.hidden = true; if (at !== el) list.insertBefore(el, at || null); });
  waiting = l.filter(el => el.hidden); clearTimeout(unveiling); unveiling = setTimeout(unveil, 300);
}
function unveil() { for (const el of waiting.splice(0, 40)) el.hidden = false; unveiling = waiting.length ? setTimeout(unveil) : 0; }
let level = 0;                                              // 0 closed, 1 list, 2 options, 3 completion pane (comp.js)
function openMenu() { if (G && !level) { showMenu(1); record(1); } }
function openOptions() { if (level === 1) { showOptions(); record(2); } }
function showOptions() { level = 2; $('listView').hidden = true; $('optView').hidden = false; $('search').blur(); renderOpts(); $('optBody').scrollTop = 0; if (byKey) $('optBack').focus(); }
/* the page behind a menu or the completion pane: it lies still, and nothing in it can be reached */
function standBack() { $('tip').hidden = true; $('region').inert = $('bar').inert = true; blockSheet(); region.stop(); local.stop(); }
function showMenu(l) {
  $('menu').hidden = false; standBack();
  if (l === 2) return showOptions();
  level = 1; $('listView').hidden = false; $('optView').hidden = true; $('search').value = '';
  fillMenu(true); $('list').scrollTop = 0;
  if (matchMedia('(hover:hover)').matches) $('search').focus();   // on phones the keyboard would hide the list
}
function closeMenu() { hideMenu(); const q = here(); if (q && q.menu) leave(q.menu === 2 ? 2 : 1); }
function hideMenu() {
  level = 0; clearTimeout(unveiling); unveiling = 0;
  $('menu').hidden = true; $('search').blur(); $('bar').inert = false; blockSheet(); $('region').inert = !!cur; if (opts.loop && moves) moves.wake();
  if (byKey) $('menuBtn').focus({preventScroll: true});
}
const pickMap = id => { const same = cur && cur === G.maps[id]; if (same || depth > DEEP) closeMenu(); else hideMenu(); if (!same) openMap(id, null, false); };
$('optBtn').onclick = openOptions; $('optBack').onclick = () => { if (here() && here().menu === 2) history.back(); else { showMenu(1); } }; $('optClose').onclick = closeMenu;
$('menuBtn').onclick = openMenu; $('menuClose').onclick = closeMenu; $('menu').onclick = e => { if (e.target === $('menu')) closeMenu(); };
$('search').addEventListener('input', () => { filterMenu(); $('list').scrollTop = 0; });
$('search').addEventListener('keydown', e => { const b = $('list').firstElementChild; if (e.key === 'Enter' && b && !e.isComposing) { e.preventDefault(); pickMap(+b.dataset.map); } });
$('list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickMap(+b.dataset.map); });
$('list').addEventListener('touchmove', () => $('search').blur(), {passive: true});

/* the row of buttons has a strip of its own below a map that leaves room for it, or it would lie over doors: most rooms have theirs in the middle of the last row, and a lift has no other. Zoom and scrolling do not know the strip: a larger map has the whole window and ends at its lower edge as at the upper one, the buttons lie over it there (delta). In the wide layout and on a phone on its side (460 px, as in app.css) there is room beside them */
const stripNow = () => wide.matches || document.documentElement.clientHeight <= 460 ? 0 : $('mapRow').offsetHeight + 8;
function layoutPane() {
  if (!cur) return; strip = stripNow();
  if (wide.matches) { $('mapCanvas').style.height = $('body').clientHeight + 'px'; return local.resize($('pane').clientWidth, $('body').clientHeight); }
  const w = $('body').clientWidth, room = $('body').clientHeight, s = Math.min(3.5, w / cur.pw);
  const h = Math.round(clamp(Math.max(cur.ph * s, Math.min(cur.ph * 1.375, room * .5)), 170, room * .56)) + strip;
  $('mapCanvas').style.height = h + 'px'; local.resize(w, h);
}
function closeSheet() {
  if (!cur) return;
  hideSheet(); over = 0; blank = true; if (depth) leave(depth); else write('replaceState');
}
function hideSheet() {
  if (!cur) return;
  cur = null; stack = []; $('sheet').hidden = $('scrim').hidden = true; $('region').inert = !!level; closeChooser();
  document.body.classList.remove('open'); region.dirty(!(opts.on && opts.hide)); if (byKey) $('regionCanvas').focus({preventScroll: true});
}
/* the overworld goes to a whole map, with the ring around it */
function flyToMap(o) { region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2)); region.pulse = {x: o.rx + o.pw / 2, y: o.ry + o.ph / 2, t: performance.now(), m: o}; }
function findOnRegion() {
  const m = cur, e = region.maps.includes(m) ? null : entrance(m); if (!e && !region.maps.includes(m)) return; let [id, x, y] = e || [m.id];      // the map itself when it is on the overworld, otherwise its door (delta)
  closeSheet(); const o = G.maps[id];
  if (x === undefined) flyToMap(o);
  else {
    region.fly(o.rx + (x + .5) * CELL, o.ry + (y + .5) * CELL, 1);
    region.pulse = {x: o.rx + (x + .5) * CELL, y: o.ry + (y + .5) * CELL, t: performance.now()};
  }
  region.dirty();
}
