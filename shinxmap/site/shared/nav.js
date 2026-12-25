/* shinxmap, 6 of 9: opening and closing maps, the list of maps, and the browser's back button. */
'use strict';
/* ---------- the two views ---------- */
/* big landscape windows: map left at full height, data right and scrolling on its own. Same query in app.css. */
const wide = matchMedia('(min-width:1100px) and (min-height:560px) and (orientation:landscape)');
const scroller = () => wide.matches ? $('info') : $('body');
const jump = top => scroller().scrollTo({top, behavior: calm.matches ? 'auto' : 'smooth'});
const offsetIn = el => scroller().scrollTop + el.getBoundingClientRect().top - scroller().getBoundingClientRect().top;
document.addEventListener('click', e => { if (e.isTrusted && performance.now() - tapped < 150) { e.stopPropagation(); e.preventDefault(); } }, true);
let stack = [], cur = null;
const barH = () => $('bar').offsetHeight;
const region = new View($('regionCanvas'), {
  region: true, max: 4, pressable: true, pad: () => [barH(), 0, 0, 0],
  touched: () => $('hint').classList.add('gone'),
  tap: h => roamOn ? roamPick(h) : h.mark ? follow(h.mark, true) : openMap(h.area.id, null, true, h.spot),
});
const local = new View($('mapCanvas'), {
  max: 5, wheelNeedsCtrl: () => !wide.matches, hidden: () => !cur,
  moved: v => { v.c.style.touchAction = !wide.matches && v.H * v.s <= v.h + 1 ? 'pan-y' : 'none'; },   // short maps let the page scroll
  tap: h => h.mark ? follow(h.mark, false) : h.entry && showEntry(h.entry),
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
   d = steps above entry 0, c = map key, was = keys of the maps under it, menu = 1 the list is open, 2 the options,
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
  if (level) { const l = level; record(1); if (l > 1) record(2); }
}
function land(q) {                                          // show what an entry holds
  closeChooser(); if (!$('menu').hidden) hideMenu(); if (!$('imp').hidden) closeImport();
  const m = q ? byName(q.c) : fromHash();
  if (!m) hideSheet();
  else {
    const known = cur ? [...stack, snapshot()] : stack, was = q ? q.was : [], saved = known[was.length];
    const doors = q && q.from || []; stack = was.map((c, i) => known[i] && known[i].c === c ? known[i] : {c, id: (byName(c) || {}).id, from: doors[i]}); from = doors[was.length] || null;
    if (cur !== m) show(m.id, null, saved && saved.c === keyOf(m) ? saved : null); else backLabel();
  }
  if (q && q.menu) showMenu(q.menu === 2 ? 2 : 1);
}
addEventListener('popstate', () => {
  if (!G) return;                                           // setVersion reads the entry when the data is there
  const q = here(); depth = q ? q.d : 0; over = q ? q.over : 0;
  if (leaving) settle();
  else if (q && depth && q.c !== null && !byName(q.c)) history.back();   // a map only the other version has
  else land(q);
});
addEventListener('pageshow', () => { leaving = false; });

/* `from` is the outdoor door the player came in by, [map key, x, y], carried from map to map; null when he did not walk in.
   A map with its own doors to the outside goes by those, unless he came through one of them. */
let from = null;
const outside = m => m.rx !== undefined, doorsOf = m => m.doors || (m.doors = new Set(m.m.flatMap(k => k.d.map(d => d[0])).filter(i => outside(G.maps[i]))));
const everyCenter = m => GEN2 ? /^(POKECENTER_2F|TRADE_CENTER|COLOSSEUM|TIME_CAPSULE)$/.test(m.c) : m.id === 239 || m.id === 240;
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
  $('hint').classList.add('gone'); show(id, arrive, null, spot); record();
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

const startScale = m => floorStep(clamp(local.fitScale(), Math.min(1.375, local.w / Math.min(m.pw, 256)), 3.5) * local.d) / local.d;
const whereIs = (id, e = entrance(G.maps[id], null)) => { const m = G.maps[id]; return outside(m) ? 'Outdoors' : e ? `${isTown(G.maps[e[0]]) ? 'In' : 'Off'} ${G.maps[e[0]].n}` : everyCenter(m) ? 'In every Pok\u00e9mon Center' : 'Reached by script'; };
const slug = m => fold(m.n).replace(/ +/g, '-');              // deep link: gen2/#route-30
const fromHash = () => { const h = decodeURIComponent(location.hash.slice(1)); return h && G.list.find(m => slug(m) === h); };
function show(id, arrive, saved, spot) {
  const m = G.maps[id], first = !cur;
  cur = m; document.body.classList.add('open'); $('sheet').hidden = $('scrim').hidden = false; $('region').inert = true; $('tip').hidden = true;
  $('title').textContent = m.n;
  const e = entrance(m); $('where').textContent = whereIs(id, e); $('find').hidden = !e && !outside(m);
  backLabel();
  local.stop(); local.pts.clear(); local.hover = local.press = local.pulse = null;
  local.maps = [m]; local.marks = m.m.filter(k => k.c.length); local.W = m.pw; local.H = m.ph;
  freeze(); renderInfo(m); layoutPane(); hbBox();
  if (saved && saved.v) local.center(...saved.v);
  else {
    const s = startScale(m);
    const p = arrive && arrive[1] !== null ? [(arrive[1] + .5) * CELL, (arrive[2] + .5) * CELL] : spot || [m.pw / 2, m.ph / 2];
    local.center(p[0], p[1], s);
    if (arrive && arrive[1] !== null) local.pulse = {x: p[0], y: p[1], t: performance.now()};
  }
  $('body').scrollTop = 0; scroller().scrollTop = saved && saved.top || 0;
  if (first || document.activeElement === document.body) $('title').focus({preventScroll: true});
}
/* ---------- list of every map ---------- */
const fold = s => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();   // ignore accents and punctuation
const count = id => { if (!opts.on) return ''; const [a, b] = tally(G.maps[id]); return b ? `<em${a === b ? ' class="all"' : ''}>${a}/${b}</em>` : ''; };
function fillMenu() {
  const words = fold($('search').value).split(' ').filter(Boolean);
  const all = Object.keys(G.maps).map(id => ({id: +id, n: G.maps[id].n, w: whereIs(id), own: words.every(w => fold(G.maps[id].n).includes(w))}));
  const hits = all.filter(m => { const t = fold(m.n + ' ' + m.w); return words.every(w => t.includes(w)); })
    .sort((a, b) => b.own - a.own || a.n.localeCompare(b.n, 'en', {numeric: true}));
  quick();
  $('count').textContent = !hits.length ? 'No maps match' : hits.length === all.length ? `${all.length} maps` : `${hits.length} of ${all.length} maps`;
  $('list').innerHTML = hits.map(m => `<button type="button" data-map="${m.id}"${cur === G.maps[m.id] ? ' aria-current="true"' : ''}>${esc(m.n)}<span>${esc(m.w)}</span>${count(m.id)}</button>`).join('');
}
let level = 0;                                              // 0 closed, 1 list, 2 options
function openMenu() { if (G && !level) { showMenu(1); record(1); } }
function openOptions() { if (level === 1) { showOptions(); record(2); } }
function showOptions() { level = 2; $('listView').hidden = true; $('optView').hidden = false; $('search').blur(); renderOpts(); $('optBody').scrollTop = 0; if (byKey) $('optBack').focus(); }
function showMenu(l) {
  $('menu').hidden = false; $('tip').hidden = true; $('region').inert = $('sheet').inert = $('bar').inert = true; region.stop(); local.stop();
  if (l === 2) return showOptions();
  level = 1; $('listView').hidden = false; $('optView').hidden = true; $('search').value = '';
  fillMenu(); $('list').scrollTop = 0;
  if (matchMedia('(hover:hover)').matches) $('search').focus();   // on phones the keyboard would hide the list
}
function closeMenu() { hideMenu(); const q = here(); if (q && q.menu) leave(q.menu === 2 ? 2 : 1); }
function hideMenu() {
  level = 0;
  $('menu').hidden = true; $('search').blur(); $('sheet').inert = $('bar').inert = false; $('region').inert = !!cur;
  if (byKey) $('menuBtn').focus({preventScroll: true});
}
const pickMap = id => { const same = cur && cur === G.maps[id]; if (same || depth > DEEP) closeMenu(); else hideMenu(); if (!same) openMap(id, null, false); };
$('optBtn').onclick = openOptions; $('optBack').onclick = () => { if (here() && here().menu === 2) history.back(); else { showMenu(1); } }; $('optClose').onclick = closeMenu;
$('menuBtn').onclick = openMenu; $('menuClose').onclick = closeMenu; $('menu').onclick = e => { if (e.target === $('menu')) closeMenu(); };
$('search').addEventListener('input', () => { fillMenu(); $('list').scrollTop = 0; });
$('search').addEventListener('keydown', e => { const b = $('list').firstElementChild; if (e.key === 'Enter' && b && !e.isComposing) { e.preventDefault(); pickMap(+b.dataset.map); } });
$('list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickMap(+b.dataset.map); });
$('list').addEventListener('touchmove', () => $('search').blur(), {passive: true});

function layoutPane() {
  if (!cur) return;
  if (wide.matches) { $('mapCanvas').style.height = $('body').clientHeight + 'px'; return local.resize($('pane').clientWidth, $('body').clientHeight); }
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
  const m = cur, e = entrance(m); if (!e && !outside(m)) return; let [id, x, y] = e || [m.id];
  closeSheet(); const o = G.maps[id];
  $('hint').classList.add('gone');
  if (x === undefined) {
    region.fly(o.rx + o.pw / 2, o.ry + o.ph / 2, clamp(Math.min(region.w * .8 / o.pw, (region.h - barH()) * .8 / o.ph), .2, 1.2));
    x = o.w - .5; y = o.h - .5;
  } else region.fly(o.rx + (x + .5) * CELL, o.ry + (y + .5) * CELL, 1);
  region.pulse = {x: o.rx + (x + .5) * CELL, y: o.ry + (y + .5) * CELL, t: performance.now()}; region.dirty();
}
