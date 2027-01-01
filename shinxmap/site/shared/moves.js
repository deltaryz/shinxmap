/* shinxmap: the animation of Crystal's pictures, once on a tap, round after round while a mouse is on its row, or all of them without end (the second part). Loaded with data/ani-c.json (anim_mon.py) by askMoves() in sprites.js, never for another game.
   A canvas is laid over the picture while it plays, on the same real pixels, with the same colors, shadow and fading of its row. Nothing runs while nothing plays. The rules: notes/details.md, "Animated pictures" */
'use strict';
(root => {
const REST = 500; let data = null, next = 0; const plays = [], rests = new Map(), known = new Map();      // rests: a slot -> when a finger may start it again
/* the pixels of the frames of one Pokemon, 0 to 3, the still picture first; box: what all of them together cover */
function framesOf(i) {
  const id = G.game + i; let q = known.get(id); if (q) return q; const e = data.v[G.game] && data.v[G.game][i] || data.l[i], set = picSets[G.game], [w, h, t] = set.sets[set.p][i] || set.first[i], size = e.n * 8, still = new Uint8Array(size * size), flat = pixelsOf(t, w * h), own = bytes(e.t);
  for (let y = 0; y < h; y++) still.set(flat.subarray(y * w, y * w + w), (y + e.at[1]) * size + e.at[0]);
  const all = [still, ...e.f.map(l => {
    const px = still.slice(); for (let j = 0; j < l.length; j += 2) {
      const to = (l[j] % e.n) * 8 * size + Math.floor(l[j] / e.n) * 8, v = l[j + 1], n = e.n * e.n, from = (v % e.n) * 8 * size + Math.floor(v / e.n) * 8;      // places and tiles go down the columns
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = (v - n) * 16 + y * 2; px[to + y * size + x] = v < n ? still[from + y * size + x] : (own[o + 1] >> 7 - x & 1) << 1 | own[o] >> 7 - x & 1; }
    } return px;
  })];
  const box = [size, size, 0, 0]; for (const px of all) for (let k = 0; k < px.length; k++) if (px[k]) { const x = k % size, y = (k - x) / size; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); }
  if (known.size > 60) { if (!looping()) known.clear(); else while (known.size > MANY) known.delete(known.keys().next().value); } known.set(id, q = {e, all, size, box}); return q;
}
/* the frame f of a play, drawn when it first comes */
function show(p, f, again) {
  if (p.now === f && !again) return; p.now = f; const {e, all, size, box} = p.of, un = p.name === 'unown', g = p.c.getContext('2d'); g.clearRect(0, 0, p.c.width, p.c.height);
  if (!f) { g.drawImage(p.e.firstChild.pic, e.at[0] - box[0], e.at[1] - box[1]); return; }
  let c = p.pics[f]; if (!c) { c = drawPic([size, size, all[f], e.h && e.h[f], e.k && e.k[f], e.m && e.m[f]], p.ink); p.pics[f] = c = un ? rim(c) : c; } g.drawImage(c, -box[0], -box[1]);
}
/* onto its slot: beside the picture as it was placed there, so on whole real pixels too */
function lay(p) {
  const i = p.e.firstChild, u = unitOf(p.e), {e, box} = p.of, s = p.c.style, at = (v, d) => (parseFloat(v) || 0) + d * u + 'px'; if (p.c.parentNode !== p.e) p.e.append(p.c); i.style.visibility = 'hidden'; p.e.classList.add('live');
  s.left = at(i.style.left, box[0] - e.at[0]); s.top = at(i.style.top, box[1] - e.at[1]); s.width = p.c.width * u + 'px'; s.height = p.c.height * u + 'px';
}
const quietly = f => { const l = picsSeen.takeRecords(); f(); picsSeen.takeRecords(); if (l.length) placePics(); };      // no reason to place all pictures again
const inkNow = name => { const set = picSets[G.game]; return picInk(set, set.at.get(name)); };
const ended = p => p.map !== cur || p.game !== G.game || calm.matches || p.pane && level !== 3;      // the map or the pane was closed, or the setting of the device has changed
function drop(p) { plays.splice(plays.indexOf(p), 1); p.c.remove(); p.e.classList.remove('live'); if (p.e.firstChild) p.e.firstChild.style.visibility = ''; }
function play(e, id, mouse) {                               // mouse: a real one has come onto the row, which waits for nothing
  const now = performance.now(), i = e.firstChild, set = picSets[G.game], name = e.dataset.p; if (calm.matches || opts.loop || !i || !i.pic || !set || plays.some(p => p.id === id) || !mouse && rests.get(id) > now) return;
  for (const [k, t] of rests) if (t <= now) rests.delete(k); const at = set.at.get(name); if (!data.l[at]) return;
  const of = framesOf(at), c = document.createElement('canvas'), edge = name === 'unown' ? 2 : 0, p = {id, e, name, c, of, ink: inkNow(name), map: cur, pane: inPane(e), game: G.game, pics: [], now: -1, from: 0, step: 0, until: of.e.s[1]}; c.width = of.box[2] - of.box[0] + edge; c.height = of.box[3] - of.box[1] + edge;
  quietly(() => { plays.push(p); lay(p); show(p, of.e.s[0]); }); if (!next) next = requestAnimationFrame(turn);
}
/* one sixtieth of a second of the game is one here. Counted from the clock, so a screen with another rate or a late frame changes nothing */
function turn(t) {
  next = 0; const over = plays.filter(ended);
  for (const p of plays) {
    if (over.includes(p)) continue;
    if (!p.from) p.from = t; let n = Math.round((t - p.from) * .06); const s = p.of.e.s, walk = () => { while (n >= p.until && p.step < s.length) { p.step += 2; p.until += s[p.step + 1] || 0; } }; walk();
    if (p.step >= s.length && mouseOn(p.id)) { const all = p.until; n -= all; if (n < all) p.from += all / .06; else { p.from = t; n = 0; } p.step = 0; p.until = s[1]; walk(); }      // the next round, from where this one was due to end
    if (p.step >= s.length) over.push(p); else show(p, s[p.step]);
  }
  if (over.length) quietly(() => { for (const p of over) { drop(p); rests.set(p.id, performance.now() + REST); } });
  if (plays.length && !next) next = requestAnimationFrame(turn);
}
/* the text or the size or the colors have changed (placePics()): what plays goes on in the new text, or ends when its picture is gone */
function follow(pane) {
  if (looping()) { for (const p of [...plays]) drop(p); for (const side of pane === undefined ? [false, true] : [pane]) sync(side); return; } if (eyes.some(Boolean) || loops.size) still();
  for (const p of [...plays]) {
    if (ended(p)) { drop(p); continue; }
    if (!p.e.isConnected) { const e = slotNamed(p.id); if (!e || !e.firstChild) { if (!e || !mouseOn(p.id)) drop(p); continue; } p.e = e; }
    const ink = inkNow(p.name); if (ink.join() !== p.ink.join()) { p.ink = ink; p.pics = []; } lay(p); show(p, p.now, true);
  }
}
/* ---------- "Continuous animations" (delta): all of them, without end and without a pause ----------
   One clock for all, that of the page: a picture has no time of its own. So the same Pokemon are in step, and one that comes back into the window, or whose row was written again, goes on where it would be.
   Only slots in the window or up to AHEAD outside of it play (an IntersectionObserver for the text and one for the pane). A frame looks up who is due, and changes those only.
   No canvas is ever shown: on iOS 17 one without a filter stayed empty (delta), and a filter on each costs too much. All frames of a picture lie side by side in one image, their shadows in another, both the background of an <x-ani>, like the shadow of a still picture. A frame is a place in it.
   The images are made before a picture starts, BUDGET ms a frame and only in spin(), however often tend() is called in between, and decoded: until then the still one stands there. No limit on how many play.
   Nothing runs while the page is hidden, for a map or pane that is closed, or for what lies under an open drawer */
const AHEAD = '30%', BUDGET = 3, MANY = 130, loops = new Map(), eyes = [null, null]; let spinning = 0, waits = false, share = 0, stale = true, at0 = 0;      // loops: slot -> its play. eyes: of the text, of the pane. waits: some are not ready. stale: who lies under a drawer has to be looked up, last done at level at0. share: until when images may be made in this frame, 0 outside of spin(). MANY: Pokemon whose frames are kept
const open = pane => pane ? level === 3 : !!cur;
function shut(pane) { const q = eyes[+pane]; if (q) q.io.disconnect(); eyes[+pane] = null; }
function eyeOf(pane) {
  const root = pane ? $('compBody') : scroller(), was = eyes[+pane]; if (was && was.root === root) return was; shut(pane); const q = {root, zone: new Set(), known: new WeakSet()};
  q.io = new IntersectionObserver(l => {
    if (eyes[+pane] !== q) return; for (const {target: e, isIntersecting: on} of l) if (on && e.isConnected) q.zone.add(e); else { q.zone.delete(e); if (!e.isConnected) { q.io.unobserve(e); q.known.delete(e); } }
    if (looping()) { quietly(() => tend(pane)); wake(); }
  }, {root, rootMargin: AHEAD + ' 0px'}); return eyes[+pane] = q;
}
/* the images with all frames, for the colors of now and u CSS pixels to one of the picture's; kept with the frames. One empty pixel at each side of a frame, so none shines into the next. true: there; null: being decoded; false: this frame of the screen has done its share */
function strip(p, spent) {
  const {e, all, size, box} = p.of, drawn = p.of.drawn ||= new Map(), id = p.ink.join() + '|' + p.u.toFixed(4); if (drawn.size > 6 && !drawn.has(id)) drawn.clear();
  let q = drawn.get(id); if (!q) { const edge = p.name === 'unown' ? 2 : 0, w = box[2] - box[0] + edge, h = box[3] - box[1] + edge, m = Math.ceil(3 / p.u), c = document.createElement('canvas'), d = document.createElement('canvas'); c.width = all.length * (w + 2); c.height = h; d.width = all.length * (w + 2 * m + 2); d.height = h + 2 * m; drawn.set(id, q = {w, h, m, c, d, n: 0, there: null}); }
  p.q = q; while (q.n < all.length) {
    if (spent()) return false; const f = q.n++, c = f ? drawPic([size, size, all[f], e.h && e.h[f], e.k && e.k[f], e.m && e.m[f]], p.ink) : p.still, r = f && p.name === 'unown' ? rim(c) : c, x = (f ? 0 : e.at[0]) - box[0], y = (f ? 0 : e.at[1]) - box[1];
    for (const [to, pic, W] of [[q.c, r, q.w + 2], [q.d, shadeOf(r, p.u).c, q.w + 2 * q.m + 2]]) { const g = to.getContext('2d'); g.save(); g.beginPath(); g.rect(f * W + 1, 0, W - 2, to.height); g.clip(); g.drawImage(pic, f * W + 1 + x, y); g.restore(); }
  }
  if (q.c) {
    for (const k of ['c', 'd']) if (typeof q[k] !== 'string') { if (spent()) return false; q[k] = q[k].toDataURL(); }      // the dearest step, so each on its own
    q.pics = [q.c, q.d].map(t => { const i = new Image(); i.src = t; return i; }); q.c = q.d = null;
    Promise.all(q.pics.map(i => i.decode ? i.decode() : 0)).catch(() => {}).then(() => { q.there = true; if (looping()) { quietly(() => { tend(false); tend(true); }); wake(); } });
  }
  return q.there;
}
function paint(p, f) { p.now = f; const {w, m} = p.q; p.c.style.backgroundPosition = -(f * (w + 2) + 1) * p.u + 'px 0'; p.d.style.backgroundPosition = -(f * (w + 2 * m + 2) + 1) * p.u + 'px 0'; }
const clock = t => Math.floor(t * .06);                    // sixtieths of a second
function due(p, n) { const s = p.of.e.s, k = n % p.all; let i = 0, end = s[1]; while (k >= end) end += s[(i += 2) + 1]; p.next = n + end - k; return s[i]; }
/* a new play for a slot; false: not all of its frames are made yet */
function begin(e, pane, spent) {
  const i = e.firstChild, name = e.dataset.p, at = picSets[G.game].at.get(name); if (!data.l[at]) return true; if (!known.has(G.game + at) && spent()) return false; const of = framesOf(at), p = {e, name, of, pane, game: G.game, ink: inkNow(name), still: i.pic, now: -1, next: 0, all: 0, u: unitOf(e)}; known.delete(G.game + at); known.set(G.game + at, of);
  const there = strip(p, spent); if (!there) return there === null; for (let k = 1; k < of.e.s.length; k += 2) p.all += of.e.s[k];
  p.c = document.createElement('x-ani'); p.d = document.createElement('x-ani'); p.d.className = 'shade'; [p.c, p.d].forEach((c, k) => { c.style.backgroundImage = `url(${p.q.pics[k].src})`; });
  loops.set(e, p); put(p); return true;
}
/* onto its slot, where the still picture lies now, so on whole real pixels too */
const placeOf = i => i.style.left + i.style.top + i.style.width;
function put(p) {
  const i = p.e.firstChild, {u, q, of: {e, box, all}} = p, x = parseFloat(i.style.left) + (box[0] - e.at[0]) * u, y = parseFloat(i.style.top) + (box[1] - e.at[1]) * u, far = shadeOff(p.e) - q.m * u;
  for (const [c, x0, y0, w, h] of [[p.c, x, y, q.w, q.h], [p.d, x + far, y + far, q.w + 2 * q.m, q.h + 2 * q.m]]) { const s = c.style; s.left = x0 + 'px'; s.top = y0 + 'px'; s.width = w * u + 'px'; s.height = h * u + 'px'; s.backgroundSize = all.length * (w + 2) * u + 'px ' + h * u + 'px'; }
  if (p.c.parentNode !== p.e) p.e.append(p.d, p.c); p.e.classList.add('live'); i.style.visibility = 'hidden'; p.at = placeOf(i); paint(p, due(p, clock(performance.now())));
}
function leave(p) { loops.delete(p.e); p.c.remove(); p.d.remove(); p.e.classList.remove('live'); if (p.e.firstChild) p.e.firstChild.style.visibility = ''; if (p.pane && !near.has(p.e)) { p.e.textContent = ''; noShade(p.e); } }      // the last: paneSeen in sprites.js has left the picture to us
/* WebKit tells an observer only when it lays the page out for some other reason: a map that has just opened lies still, and for up to 3 s nobody heard who is in the window. So where new slots or pictures have come (q.ask, from sync()) this looks for itself, once, at the start of the next frame. After that the observer has the word */
function seek() {
  [false, true].forEach(pane => {
    const q = eyes[+pane]; if (!q || !q.ask || !open(pane)) return; q.ask = false; const b = q.root.getBoundingClientRect(), far = parseFloat(AHEAD) / 100 * b.height;
    for (const e of pane ? near : $('info').getElementsByClassName('sp')) { const r = e.getBoundingClientRect(); if (r.width && r.bottom > b.top - far && r.top < b.bottom + far) q.zone.add(e); else q.zone.delete(e); }
  });
}
/* who has left goes, who has come starts */
function tend(pane) {
  if (!open(pane)) shut(pane);
  const q = eyes[+pane], on = open(pane) && q; for (const p of [...loops.values()]) if (p.pane === pane && !(on && q.zone.has(p.e) && p.e.isConnected && p.e.firstChild && p.game === G.game)) leave(p); if (!on || !picSets[G.game]) return;
  const spent = () => performance.now() > share; for (const e of q.zone) if (!loops.has(e) && e.isConnected && e.firstChild && e.firstChild.pic && !begin(e, pane, spent)) waits = true; stale = true;      // no break: one whose images are there starts at once
}
/* after the pictures were placed: new slots are watched. What a tick has written again goes on in the same frame, with the elements it had */
function sync(pane) {
  if (!open(pane)) { tend(pane); wake(); return; }
  const q = eyeOf(pane), fresh = [], lost = []; for (const e of pane ? near : $('info').getElementsByClassName('sp')) if (!q.known.has(e)) { q.known.add(e); q.io.observe(e); fresh.push(e); }
  if (fresh.length) for (const p of loops.values()) if (p.pane === pane && !p.e.isConnected && p.game === G.game) lost.push(p);
  if (lost.length) { const b = q.root.getBoundingClientRect(), at = fresh.map(e => e.getBoundingClientRect()); fresh.forEach((e, n) => { const r = at[n]; if (!r.width || r.bottom < b.top || r.top > b.bottom) return; q.zone.add(e); const j = lost.findIndex(p => p.name === e.dataset.p); if (j < 0 || !e.firstChild || !e.firstChild.pic) return; const [p] = lost.splice(j, 1); loops.delete(p.e); p.e = e; loops.set(e, p); }); }
  for (const p of [...loops.values()]) if (p.pane === pane && p.e.isConnected && p.e.firstChild) {
    const i = p.e.firstChild; if (i.pic !== p.still || Math.abs(unitOf(p.e) - p.u) > 1e-6) leave(p); else if (p.c.parentNode !== p.e || p.at !== placeOf(i)) put(p);      // other colors or another size: other images
  }
  if (pane ? !q.asked : fresh.length || !picsLater) q.ask = q.asked = waits = true; tend(pane); wake();      // picsLater: more pictures come in the next frames, then once more for all. The pane once when it opens: later its rows come by scrolling, and that WebKit does tell
}
/* the switch goes off, or another game comes: as if it had never been on */
function still() { cancelAnimationFrame(spinning); spinning = 0; waits = false; shut(false); shut(true); for (const p of [...loops.values()]) leave(p); }
/* does a drawer cover it? As wide as in app.css: the pane at the right, the menu at the left */
function under() { stale = false; at0 = level; const w = innerWidth; for (const p of loops.values()) if (p.pane || !level) p.under = false; else { const r = p.e.getBoundingClientRect(); p.under = level === 3 ? r.left >= w - Math.min(440, w) : r.right <= Math.min(340, w - 44); } }
const wake = () => { stale = true; if (!spinning && !document.hidden && (loops.size || waits)) spinning = requestAnimationFrame(spin); };
function spin(t) {
  spinning = 0; if (!looping()) return quietly(still); if (document.hidden) return;
  if (waits) { waits = false; quietly(() => { seek(); share = performance.now() + BUDGET; tend(false); tend(true); share = 0; }); } if (stale || level !== at0) under();
  const n = clock(t); let any = waits, gone = false; for (const p of loops.values()) { if (!open(p.pane)) { gone = true; continue; } if (p.under) continue; any = true; if (n >= p.next || n < p.next - p.all) { const f = due(p, n); if (f !== p.now) paint(p, f); } }
  if (gone) quietly(() => { tend(false); tend(true); }); if (any || waits) spinning = requestAnimationFrame(spin);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(spinning); spinning = 0; } else if (looping()) wake(); });
root.shinxMoves = {loops, eyes, wake, again: () => quietly(() => follow()), get spinning() { return spinning > 0; }, play, follow, paint, strip, still, start: d => { data = d; }, plays, rests, framesOf, entry: i => data.l[i]};
})(window);
