/* shinxmap, 6 of 15: the front pictures of the Pokemon (sprites_build.py), beside their names in the text and in an exported image. In the colors picked on top, as the battle screen of the game shows them.
   One pixel of a picture is always a whole number of real pixels, and starts on one. FireRed has no pictures yet: there nothing of this happens */
'use strict';
const PICS = {red: 'rb', blue: 'rb', 'blue-jp': 'rb', 'red-jp': 'rg', green: 'rg', yellow: 'y', 'yellow-jp': 'y', gold: 'g', 'gold-jp': 'g', silver: 's', 'silver-jp': 's', crystal: 'c', 'crystal-jp': 'c'}, FRAME = 56;      // the file of each game; the side of the largest picture
const picFiles = {}, picSets = {}, drawnPics = new Map(); let picsLost = false;      // the last: the file did not come, so the text does without, until the game is picked again or the network is back
/* the pictures of a game, asked for when they are first needed: null for a game without any */
const askPics = game => {
  const f = PICS[game]; if (!f) return Promise.resolve(null); if (picSets[game]) return Promise.resolve(picSets[game]);
  if (!picFiles[f]) { picFiles[f] = readJson(`data/spr-${f}.json`); picFiles[f].catch(() => { picFiles[f] = null; }); }
  return picFiles[f].then(d => picSets[game] || (picSets[game] = {at: new Map(d.n.map((n, i) => [n, i])), first: Object.values(d.p)[0], ...Object.values(d.g)[0], ...d.g[game], sets: d.p}));
};
const picKey = n => plain(species(n)).replace(' (male)', 'm').replace(' (female)', 'f').toLowerCase().replace(/[^a-z0-9]/g, '').replace('oddegg', 'egg');
/* the four colors: a palette for each species, else the one that Gray, GB and a Game Boy Color with an old cartridge have for everything */
function picInk(set, i) { const c = set.c[scheme] || scheme !== 'gray' && scheme !== 'green' && set.c.all; return c ? c[set.i[i]] : G.palettes[scheme][scheme === 'gbc' ? isRed() ? 'RED' : G.list[0].gbc : 'ALL']; }
/* the picture as a canvas, cut to what can be seen, the ground around it clear. null: none of that name, or not there yet */
function monPic(name) {
  const set = picSets[G.game], i = set && set.at.get(picKey(name)); if (i === undefined || !set) return null;
  const ink = picInk(set, i), id = `${G.game}|${i}|${ink.join()}`; let c = drawnPics.get(id); if (c) return c;
  const own = set.sets[set.p]; c = drawPic(own[i] || set.first[i], ink); if (picKey(name) === 'unown') c = rim(c); if (drawnPics.size > 600) drawnPics.clear(); drawnPics.set(id, c); return c;
}
const pixelsOf = (t, n) => { const d = bytes(t), px = new Uint8Array(n); for (let k = 0; k < n; k++) px[k] = d[k >> 2] >> 6 - (k & 3) * 2 & 3; return px; };
function drawPic([w, h, t, gaps = [], keep = [], mask], ink) {      // t: as in the file, or the pixels (moves.js). mask: one bit a pixel, 1 is clear, where no flood can say it (gaps_sync.py)
  const px = typeof t === 'string' ? pixelsOf(t, w * h) : t.slice(), out = new Uint32Array(w * h), todo = [];
  if (mask) { const b = bytes(mask); for (let k = 0; k < px.length; k++) if (b[k >> 3] << (k & 7) & 128) px[k] = 4; } else {
  const clear = k => { if (!px[k] && !keep.includes(k)) { px[k] = 4; todo.push(k); } }; for (let x = 0; x < w; x++) { clear(x); clear((h - 1) * w + x); } for (let y = 0; y < h; y++) { clear(y * w); clear(y * w + w - 1); } gaps.forEach(clear);      // gaps: white closed in by the outline that is ground all the same. keep: where the outline is open, so the white behind it stays
  while (todo.length) { const k = todo.pop(), x = k % w; if (x) clear(k - 1); if (x < w - 1) clear(k + 1); if (k >= w) clear(k - w); if (k < px.length - w) clear(k + w); }
  }
  const col = ink.map(q => 0xff000000 | parseInt(q.slice(4), 16) << 16 | parseInt(q.slice(2, 4), 16) << 8 | parseInt(q.slice(0, 2), 16)); for (let k = 0; k < px.length; k++) out[k] = px[k] > 3 ? 0 : col[px[k]];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createImageData(w, h); m.data.set(new Uint8Array(out.buffer)); g.putImageData(m, 0, 0); return c;
}
/* a light line around a picture: Unown is black, and so is the ground */
function rim(c) {
  const o = document.createElement('canvas'); o.width = c.width + 2; o.height = c.height + 2; const g = o.getContext('2d');
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(c, x, y); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#968eac'; g.fillRect(0, 0, o.width, o.height);
  g.globalCompositeOperation = 'source-over'; g.drawImage(c, 1, 1); return o;
}

/* The shadow of a picture, as `filter: drop-shadow(off off 1px rgba(0,0,0,.48))` gives it, without the picture: made once and kept with it. u: CSS pixels for one of the picture's. A pixel of it is as large as one of the picture's, the blur is wider than that, so stretched smoothly it looks the same. m: how far it reaches over the picture on each side */
function shadeOf(c, u) {
  const all = c.shades ||= new Map(), key = u.toFixed(4); let q = all.get(key); if (q) return q;
  const m = Math.ceil(3 / u), o = document.createElement('canvas'), W = o.width = c.width + 2 * m; o.height = c.height + 2 * m; const g = o.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.48)'; g.shadowBlur = 2 / u; g.shadowOffsetX = 2 * W; g.drawImage(c, m - 2 * W, m);      // the picture itself lies outside, only its shadow falls in here
  all.set(key, q = {c: o, m}); return q;
}
/* onto a slot, for the picture whose corner is at x, y. off: how far to the right and down */
function putShade(e, c, u, x, y, off) {
  const q = shadeOf(c, u), l = [x + off - q.m * u, y + off - q.m * u, q.c.width * u, q.c.height * u].map(n => +n.toFixed(4) + 'px'), key = l.join(); q.url ||= `url(${q.c.toDataURL()})`; if (e.shade === q && e.shadeAt === key) return;
  e.shadeAt = key; ['--sx', '--sy', '--sw', '--sh'].forEach((k, i) => e.style.setProperty(k, l[i])); if (e.shade !== q) e.style.setProperty('--shade', q.url); e.shade = q;
}
const shadeOff = e => inPane(e) ? 2 * PANE / paneRatio() : 2 * picStep(realRatio()) / realRatio();
const noShade = e => { if (!e.shade) return; e.shade = e.shadeAt = null; for (const k of ['--sx', '--sy', '--sw', '--sh', '--shade']) e.style.removeProperty(k); };

/* ---------- in the text ----------
   info.js writes an empty slot, all of one size, so nothing moves when the pictures come. What stands in a slot is put there here */
const picsOn = () => opts.spr && !picsLost && !!PICS[G.game];
const slot = name => picsOn() ? `<span class="sp" data-p="${esc(picKey(name))}"></span>` : '';
const withSlot = () => picsOn() ? ' wp' : '';               // the class of what has a slot at its left
/* how many real pixels one of a picture takes: a row stays about as high as without (52 px). Between two steps the one nearer to that, 2 a little before the others (delta) */
const picStep = r => { const q = 52 * r / FRAME; return q < 1.35 ? 1 : q < 2.6 ? 2 : Math.round(q); };
let picSize = '', picsSeen = null;
/* A map that opens on a phone (soft()) gets its pictures from the top down, WASH in each of the first frames, then as many as 4 ms of a frame allow: their slots are there from the start, so nothing moves. Any other change of the text has all of them at once, as before */
function slotSizes() {
  const box = $('info'), r = realRatio(), k = picStep(r), size = `${FRAME * k / r}px`, css = document.documentElement.style; if (size !== picSize) css.setProperty('--sp', picSize = size);
  const pad = getComputedStyle(box); box.classList.toggle('tight', box.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) < 400);      // no room for name, Seen and Caught side by side
  return {r, k};
}
const WASH = 3; let picsWash = 0, picsLater = 0;           // picsWash: 0, or the number of the frame since the map opened
function placePics() {
  const box = $('info'), l = box.getElementsByClassName ? box.getElementsByClassName('sp') : []; if (!l.length || !G) { if (G && balls) balls.place(); return; }
  const set = picSets[G.game], {r, k} = slotSizes();
  if (balls) balls.place();                                 // sets how high the rows are, so before the pictures are placed
  const wait = !!picsLater; cancelAnimationFrame(picsLater); picsLater = 0; if (set) putPics([...l], r, k, wait); moveOn(false);
  if (picsSeen && picsSeen.takeRecords) picsSeen.takeRecords();      // what this has changed itself
}
/* Use spare card height for a doubled sprite; keep the standard size if it would
   crowd out the name, odds or tracker. Read and write in groups before painting. */
function sizeOverworld(slots, r, k) {
  const own = slots.filter(e => e.parentElement.classList.contains('stationary') && e.firstChild?.pic);
  const base = own.map(e => { const row = e.parentElement; row.style.removeProperty('--ow-width'); e.picStep = k; return row; });
  const fit = [];
  own.forEach((e, i) => {
    const row = base[i], h = row.offsetHeight, w = row.clientWidth, {width, height} = e.firstChild.pic, twice = 2 * k / r;
    // Leave 3px on each vertical side and at least 140px for the text at its right.
    if (h >= height * twice + 6 && w >= width * twice + 36 + 140) fit.push([e, row, h, Math.max(FRAME * k / r, width * twice)]);
  });
  for (const [, row, , w] of fit) row.style.setProperty('--ow-width', w + 'px');
  const large = fit.map(([, row, h]) => row.offsetHeight <= h + 20 && row.scrollWidth <= row.clientWidth + 1);
  fit.forEach(([e, row], i) => { if (large[i]) e.picStep = 2 * k; else row.style.removeProperty('--ow-width'); });
}
function putPics(l, r, k, wait = false) {                   // wait: this frame has had its share of new ones
  const all = [], left = [], t = performance.now(); let n = 0;
  for (const e of l) {
    if (picsWash && !e.firstChild && (wait || picsWash < 6 && n >= WASH || n && performance.now() - t > 4)) { left.push(e); continue; } all.push(e);
    const c = monPic(e.dataset.p); if (!c) continue; let i = e.firstChild; if (!i) { n++; i = new Image(); i.alt = ''; i.decoding = 'sync'; i.draggable = false; e.append(i); }
    if (i.pic !== c) { i.pic = c; i.src = c.url || (c.url = c.toDataURL()); }
  }
  sizeOverworld(all, r, k);
  for (const e of all) { const i = e.firstChild; if (!i?.pic) continue; const scale = (e.picStep || k) / r; i.style.width = i.pic.width * scale + 'px'; i.style.height = i.pic.height * scale + 'px'; }
  /* in the middle of its slot, from there to the nearest real pixel. First all are measured, then all are moved. The text rests on whole pixels when it is scrolled */
  const top = scroller().scrollTop, at = all.map(e => e.getBoundingClientRect()), to = (from, room, n, step) => (Math.round((from + room / 2) * r - n * step / 2) / r - from) + 'px';
  all.forEach((e, n) => { const i = e.firstChild, q = at[n]; if (!i || !q.width) return; const step = e.picStep || k; i.style.left = to(q.left, q.width, i.pic.width, step); i.style.top = to(q.top + top, q.height, i.pic.height, step); putShade(e, i.pic, step / r, parseFloat(i.style.left), parseFloat(i.style.top), 2 * k / r); });
  if (left.length) picsLater = requestAnimationFrame(() => { picsLater = 0; picsWash++; putPics(left.filter(e => e.isConnected), r, k); if (opts.loop) moveOn(false); if (picsSeen && picsSeen.takeRecords) picsSeen.takeRecords(); }); else picsWash = 0;
}
/* ---------- in the completion pane (comp.js) ----------
   Always PANE real pixels for one of a picture, whatever the screen (delta). The empty slots are written with the rows, so nothing moves later. A picture is put in while its row is within a screenful of the window, the nearest first, 4 ms or PANEFUL of them a frame (each is decoded when it is painted), and taken out when it is farther away */
const PANE = 1, PANEFUL = 5, paneRatio = fullRatio, inPane = e => !!e.closest('#comp'), near = new Set(); let paneLater = 0, paneSize = '';
const unitOf = e => inPane(e) ? PANE / paneRatio() : (e.picStep || picStep(realRatio())) / realRatio();      // CSS pixels for one of the picture's
/* before the rows are written: their height depends on it */
function sizePane() { const s = FRAME * PANE / paneRatio() + 'px'; if (s !== paneSize) $('comp').style.setProperty('--sp', paneSize = s); }
const paneSeen = new IntersectionObserver(l => {
  if (!G || level !== 3) return; const far = q => Math.max(0, q.boundingClientRect.top - innerHeight, -q.boundingClientRect.bottom);
  const gone = l.filter(q => !q.isIntersecting).map(q => q.target); for (const e of gone) { near.delete(e); e.placed = false; }
  for (const q of l.filter(q => q.isIntersecting).sort((a, b) => far(a) - far(b))) near.add(q.target); fillPane();
  for (const e of gone) if (e.childElementCount === 1) { e.textContent = ''; noShade(e); }      // after fillPane() has measured, or that would lay out the page first. With two it is playing
}, {root: $('compBody'), rootMargin: '100% 0px'});
function fillPane(anew) {                                   // anew: place all of them again, sizes, colors or rows have changed
  cancelAnimationFrame(paneLater); paneLater = 0; if (level !== 3 || !G) return; if (anew) { sizePane(); for (const e of near) e.placed = false; } if (!picSets[G.game]) return;
  const l = []; for (const e of near) if (!e.isConnected) near.delete(e); else if (!e.placed) l.push(e); if (!l.length) return;
  const r = paneRatio(), top = $('compBody').scrollTop, at = l.map(e => e.getBoundingClientRect()), t = performance.now(), set = (s, k, v) => { if (s[k] !== v) s[k] = v; }; let n = 0, fresh = 0;      // all are measured before any is changed
  const to = (from, room, n) => (Math.round((from + room / 2) * r - n * PANE / 2) / r - from) + 'px';
  for (const e of l) {
    if (n && (performance.now() - t > 4 || fresh >= PANEFUL)) { paneLater = requestAnimationFrame(() => fillPane()); break; } const q = at[n++], c = monPic(e.dataset.p); e.placed = true; if (!c) continue;
    let i = e.firstChild; if (!i) { fresh++; i = new Image(); i.alt = ''; i.decoding = 'sync'; i.draggable = false; e.append(i); } if (i.pic !== c) { i.pic = c; i.src = c.url || (c.url = c.toDataURL()); }
    set(i.style, 'width', c.width * PANE / r + 'px'); set(i.style, 'height', c.height * PANE / r + 'px'); set(i.style, 'left', to(q.left, q.width, c.width)); set(i.style, 'top', to(q.top + top, q.height, c.height)); putShade(e, c, PANE / r, parseFloat(i.style.left), parseFloat(i.style.top), 2 * PANE / r);
  }
  moveOn(true);
}
const dropPane = () => { cancelAnimationFrame(paneLater); paneLater = 0; paneSeen.disconnect(); near.clear(); forget(); if (opts.loop && moves) moves.follow(true); };      // the pane closes
/* rows come from many places in comp.js: all of them are seen here. What is put into a slot has no slots in it */
new MutationObserver(l => { if (G && level === 3) for (const m of l) for (const e of m.addedNodes) if (e.nodeType === 1) for (const s of e.getElementsByClassName('sp')) paneSeen.observe(s); }).observe($('cList'), {childList: true, subtree: true});
new ResizeObserver(() => { if (G) fillPane(true); }).observe($('cList')); $('comp').addEventListener('animationend', () => fillPane(true));      // the second: it has slid in, so its left edge is where it stays

/* ---------- the animation of Crystal, once on a tap, round after round while a mouse is on its row (delta) ----------
   moves.js plays it. It and its frames come when a computer is at rest some seconds after the game has loaded, or with the first hover or tap. Never for the other games or with reduced motion */
const LIVELY = {crystal: 'ani-c', 'crystal-jp': 'ani-c'}, lively = () => !!LIVELY[G.game] && picsOn() && !calm.matches; let moves = null, movesAsked = null, movesWait = 0, under = null, mouseAt = null;      // under: slotId() of the picture the mouse is on. mouseAt: where a real mouse is in the text or the pane, else null
const forget = () => { under = mouseAt = null; };
/* is a real mouse on the row of this slot? Asked at the end of a round (moves.js), and looked up then: the row may have scrolled away, been written again or been covered while the mouse lay still */
function mouseOn(id) {
  if (!mouseAt) return false; const e = document.elementFromPoint(...mouseAt), s = e && e.closest('#info,#comp') && moveSlot(e); if (s && slotId(s) === id) return true;
  if (id === under) forget(); return false;                 // so its next movement counts as coming
}
/* "Continuous animations" (delta), off unless switched on: every picture that would play under a mouse plays without end, moves.js again */
const looping = () => opts.loop && lively();
const askMoves = () => movesAsked || (movesAsked = Promise.all([readJson(`data/${LIVELY[G.game]}.json`), script('moves.js')]).then(([d]) => { shinxMoves.start(d); moves = shinxMoves; if (looping()) moves.again(); }).catch(() => { movesAsked = null; }));
function movesSoon() { clearTimeout(movesWait); if (!moves && lively() && (opts.loop || matchMedia('(any-hover:hover)').matches)) movesWait = setTimeout(() => { const go = () => { if (lively()) askMoves(); }; window.requestIdleCallback ? requestIdleCallback(go) : go(); }, 3000); }
/* pictures were placed, in the pane or in the text */
function moveOn(pane) { if (moves) moves.follow(pane); else if (looping()) askMoves(); }
/* the switch, or the setting of the device, has changed */
function loopNow() { if (moves) moves.again(); else if (looping() && (cur || level === 3)) askMoves(); else movesSoon(); }
calm.addEventListener('change', () => { if (opts.loop && G) loopNow(); });
/* the same slot has the same name after the text was written again, so a tick or another table is no new hover: map, section, row, Pokemon, and which of several alike */
function slotId(e) { if (inPane(e)) { const k = e.parentElement.querySelector('input[data-k]'); return ['comp', e.closest('section').dataset.c, k && k.dataset.k, e.dataset.p].join('|'); } const rowOf = q => { const r = q.closest('[id],[data-row]'); return r.id || r.dataset.row; }, s = e.closest('section') || $('info'), row = rowOf(e), p = e.dataset.p; return [cur && cur.id, s.dataset.s, row, p, [...s.getElementsByClassName('sp')].filter(q => q.dataset.p === p && rowOf(q) === row).indexOf(e)].join('|'); }
/* the picture of the row something is in, its checkboxes and buttons too. A row that rewards two Pokemon has two pictures: the one before what was hit */
function moveSlot(e) { if (inPane(e)) { const li = e.closest('li'); return li && li.querySelector('.sp'); } const row = e.closest('.sp') || e.closest('.mon,.pk,.wp,.mon1,.trap,.xt,.won,.wk,.swap'); if (!row || row.matches('.sp')) return row; const l = [...row.querySelectorAll('.sp')]; return l.filter(s => s.compareDocumentPosition(e) & 4).pop() || l[0]; }
/* a tick writes the text again, so when the animation comes only now the slot is looked up by its name */
const slotNamed = id => [...$(id.startsWith('comp|') ? 'cList' : 'info').getElementsByClassName('sp')].find(q => slotId(q) === id);
const playSlot = (s, id, mouse) => { if (!s.isConnected) s = slotNamed(id); if (s) moves.play(s, id, mouse); };
/* a mouse comes onto something, or moves. One that is made up after a finger (madeUp() in main.js) plays once, like the finger */
function hover(e) {
  if (e.pointerType !== 'mouse') { mouseAt = null; return; } if (!G || !LIVELY[G.game]) return;
  const at = madeUp(e) ? null : [e.clientX, e.clientY], back = at && !mouseAt; mouseAt = at; if (!back && e.type === 'pointermove') return;
  const s = moveSlot(e.target), id = s && slotId(s); if (id === under && !back) return; under = id; if (!id || !lively()) return;
  if (moves) moves.play(s, id, !!at); else askMoves().then(() => { if (moves && under === id && lively()) playSlot(s, id, !!mouseAt); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) forget(); });
for (const box of [$('info'), $('comp')]) {
for (const t of ['pointerover', 'pointermove']) box.addEventListener(t, hover);
box.addEventListener('pointerleave', forget);
/* A click is a completed tap, not a finger that started a scroll. Anywhere on the row, checkboxes too (delta): only looked at here, so a tick works as ever. The second click a label sends to its box changes nothing, the first one plays already */
box.addEventListener('click', e => {      // in the pane after comp.js: a row that leads to a map has closed it by now
  if (!G || !lively() || box.id === 'comp' && level !== 3) return; const s = moveSlot(e.target); if (!s) return; const id = slotId(s), game = G.game;
  if (moves) moves.play(s, id); else askMoves().then(() => { if (moves && G.game === game && lively()) playSlot(s, id); });
});
}
/* the pictures of the game on screen, for the text: from setVersion() and when the option is switched on */
function wantPics(anew) {
  for (const id of ['info', 'comp']) $(id).classList.toggle('lively', !!LIVELY[G.game]);
  if (anew) picsLost = false; if (!picsOn()) return; const game = G.game;
  askPics(game).then(() => { if (G.game === game) { placePics(); fillPane(true); movesSoon(); } }, () => { if (G.game !== game) return; picsLost = true; if (cur) redraw(); });
}
{ /* whatever changes the text, or shows a part of it, comes past here before it is drawn */
  const box = $('info'); picsSeen = new MutationObserver(placePics); picsSeen.observe(box, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});
  new ResizeObserver(placePics).observe(box); addEventListener('resize', placePics); addEventListener('online', () => { if (picsLost && G) { wantPics(true); if (cur) redraw(); } });
  const dpr = () => { const q = matchMedia(`(resolution:${devicePixelRatio}dppx)`), f = () => { q.removeEventListener('change', f); placePics(); if (G) fillPane(true); dpr(); }; q.addEventListener('change', f); }; dpr();      // the zoom of a browser, or another screen
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', placePics);
}
