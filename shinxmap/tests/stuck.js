// A finger whose end never comes (Safari swallows some): afterwards one finger pans and does not zoom, on both maps; real pinches are as they were; a step forward in the history opens no list.
// node tests/stuck.js node GEN [OLD_SITE]      without a browser (jsdom on NODE_PATH), frames on a clock of its own; OLD_SITE: pinches, pans and taps move the map event for event as there
// node tests/stuck.js webkit|chromium phone|desktop GEN
const {ok, done} = require('./lib_ok.js'), path = require('path'), {spawnSync} = require('child_process'), [eng = 'node', a, b] = process.argv.slice(2), node = eng === 'node', gen = (node ? a : b) || 'gen1', sleep = t => new Promise(f => setTimeout(f, t));
/* in the page */
const TOOLS = () => {
  const ev = (el, type, o) => { const e = new Event(type, {bubbles: true, cancelable: true}); if (T.now) o.timeStamp = T.now += 4; for (const k in o) Object.defineProperty(e, k, {value: o[k]}); el.dispatchEvent(e); };
  const T = window.T = {now: 0, taps: 0, ev,      // now: the test's clock, without a browser: how far a fling goes depends on it
   
    p(v, type, id, x, y, primary = false) { const r = v.c.getBoundingClientRect(); ev(v.c, 'pointer' + type, {pointerId: id, pointerType: 'touch', isPrimary: primary, button: 0, offsetX: x, offsetY: y, clientX: r.left + x, clientY: r.top + y}); },
    touch(v, type, l) { const r = v.c.getBoundingClientRect(); ev(v.c, 'touch' + type, {touches: l.map(q => ({target: q[2] || v.c, clientX: r.left + q[0], clientY: r.top + q[1]}))}); },
    see: v => [v.x, v.y, v.s, v.pts.size, !!v.anim, !!v.easing, !!v.press, T.taps].map(n => typeof n === 'number' ? +n.toFixed(6) : n), step: v => whole(v.s * v.d) || v.fitted};
  for (const v of [region, local]) { const tap = v.o.tap, miss = v.o.miss; v.o.tap = (...a) => { T.taps++; if (T.real) tap(...a); }; v.o.miss = () => { T.taps++; }; }
};
const open = async () => {
  if (!node) { const L = require('./lib.js'), s = await L.start(eng, a !== 'desktop', 3, gen + '/index.html'); await s.page.evaluate(TOOLS); return {js: s.page.evaluate.bind(s.page), s, tick: n => s.page.sleep(n * 17)}; }
  const q = []; let w, now = 1000; const s = await require('./dom.js').start(gen, null, {before(win) { w = win; win.matchMedia = m => ({matches: false, media: m, addEventListener() {}, removeEventListener() {}, addListener() {}}); win.requestAnimationFrame = f => q.push(f); win.cancelAnimationFrame = () => {}; }});
  const tick = async n => { for (let i = 0; i < n; i++) { now = w.T ? w.T.now = Math.max(now, w.T.now) + 16 : now + 16; for (const f of q.splice(0)) f(now); } await sleep(0); }, js = s.page.evaluate;
  js(TOOLS); js(() => { T.now = 1000; for (const v of [region, local]) { const at = v.resize; v.resize = function () { at.call(this, 375, 560); }; v.resize(); } region.farthest(); }); return {js, s, tick};
};
/* what fingers really do, as [what, [event, id, x, y, primary] ...]; T: the browser's list of touches after it, `frames` go by between */
const f = (type, id, x, y, first) => [type, id, x, y, first], REAL = {
  'both at once': [f('down', 1, 150, 300, true), f('down', 2, 220, 300), ['touch', 'start', [[150, 300], [220, 300]]], f('move', 1, 130, 300, true), f('move', 2, 240, 300), 2, f('move', 1, 90, 290, true), f('move', 2, 290, 310), ['touch', 'move', [[90, 290], [290, 310]]], 3, f('up', 1, 90, 290, true), f('up', 2, 290, 310), ['touch', 'end', []], 30],
  'the second one later, first up first, the other pans on, a third pinches again': [f('down', 1, 120, 300, true), ['touch', 'start', [[120, 300]]], f('move', 1, 160, 330, true), 2, f('move', 1, 170, 340, true), f('down', 2, 260, 350), ['touch', 'start', [[170, 340], [260, 350]]], 1, f('move', 2, 300, 360), f('move', 1, 140, 330, true), 2, f('move', 2, 330, 380), ['touch', 'move', [[140, 330], [330, 380]]], 2, f('up', 1, 140, 330, true), ['touch', 'end', [[330, 380]]], 2, f('move', 2, 300, 350), 2, f('move', 2, 260, 320), 12, f('down', 3, 100, 300), ['touch', 'start', [[260, 320], [100, 300]]], f('move', 3, 160, 310), 2, f('move', 2, 230, 320), 2, f('up', 3, 160, 310), ['touch', 'end', [[230, 320]]], f('move', 2, 200, 300), 1, f('up', 2, 200, 300), ['touch', 'end', []], 60],
  'the second one up first': [f('down', 1, 60, 200, true), ['touch', 'start', [[60, 200]]], f('down', 2, 320, 420), ['touch', 'start', [[60, 200], [320, 420]]], f('move', 1, 120, 260, true), f('move', 2, 260, 360), 3, f('up', 2, 260, 360), ['touch', 'end', [[120, 260]]], f('move', 1, 150, 240, true), 2, f('up', 1, 150, 240, true), ['touch', 'end', []], 60],
  'a drag': [f('down', 1, 200, 300, true), ['touch', 'start', [[200, 300]]], f('move', 1, 180, 290, true), 1, f('move', 1, 120, 260, true), 1, f('move', 1, 60, 240, true), f('up', 1, 60, 240, true), ['touch', 'end', []], 200],
  'a tap': [f('down', 1, 200, 300, true), ['touch', 'start', [[200, 300]]], 2, f('up', 1, 200, 300, true), ['touch', 'end', []], 5],
  'a tap whose touchend comes first': [f('down', 1, 200, 300, true), ['touch', 'start', [[200, 300]]], 2, ['touch', 'end', []], f('up', 1, 200, 300, true), 5],
  'a drag with a finger on a button too': [f('down', 1, 200, 300, true), ['touch', 'start', [[0, 0, 'button'], [200, 300]]], f('move', 1, 150, 280, true), ['touch', 'end', [[200, 300]]], 1, f('move', 1, 120, 260, true), f('up', 1, 120, 260, true), ['touch', 'end', []], 200],
};
const PANE = !gen.startsWith('gen3');      // FireRed has no completion pane
const places = gen === 'gen2' ? ['Goldenrod City', 'Route 35'] : ['Celadon City', 'Route 7'];
(async () => {
  const {js, s, tick} = await open(), settled = async () => { for (let i = 0; i < 150; i++) { await tick(1); await sleep(4); if (await js(() => !leaving && !pending)) break; } await tick(2); };
  const press = async id => { await js(id => { $(id).click(); }, id); await settled(); }, shut = async () => { await js(() => { if (!$('imp').hidden) closeImport(); if (!$('chooser').hidden) closeChooser(); if (level === 3) closePane(); else if (level) closeMenu(); }); await settled(); };
  const show = async n => { await js(n => { openMap(G.list.find(m => m.n === n).id, null, false); }, n); await settled(); };
  if (PANE) await js(async () => { setOpt({on: true}); await loadInfo(); });
  const middle = async w => { await js(w => { const v = T.v = window.T.v = w ? local : region, k = (w ? 2 : 1) / region.d; v.easing = v.anim = null; v.center(v.X0 + v.W / 2, v.Y0 + v.H / 2, k); T.taps = 0; }, w); await tick(3); };
  const act = async (e) => { if (typeof e === 'number') return tick(e); await js(e => { e[0] === 'touch' ? T.touch(T.v, e[1], e[2].map(q => [q[0], q[1], q[2] && document.querySelector('#regionZoom ' + q[2])])) : T.p(T.v, ...e); }, e); };
  /* real gestures, a line for every event */
  const film = {}; if (node) for (const w of [0, 1]) { if (w) await show(places[0]); for (const [what, l] of Object.entries(REAL)) { await middle(w); const log = film[(w ? 'open map, ' : 'overworld, ') + what] = []; for (const e of l) { await act(e); log.push(await js(() => T.see(T.v))); } } }
  if (process.env.FILM) { console.log('FILM' + JSON.stringify(film)); process.exit(0); }
  if (node) {
    const end = k => film[k][film[k].length - 1]; for (const [k, l] of Object.entries(film)) { const e = end(k), tap = /a tap/.test(k); ok(!e[3] && !e[5] && e[7] === +tap && (tap || new Set(l.map(q => q[0])).size > 2) && (/pinch|both|second/.test(k) ? new Set(l.map(q => q[2])).size > 3 : new Set(l.map(q => q[2])).size === 1), k, e); }
    ok(film['overworld, a drag'].some(q => q[4]), 'a drag that is let go of glides on');
    if (b) { const r = spawnSync(process.execPath, [__filename, 'node', gen], {env: {...process.env, SITE: path.resolve(b), FILM: 1}, maxBuffer: 1e8}), old = JSON.parse(String(r.stdout).split('FILM')[1]); for (const k in film) ok(JSON.stringify(old[k]) === JSON.stringify(film[k]), 'as in the old build, event for event: ' + k, film[k].length); }
    await js(() => { closeSheet(); }); await settled();
  }
  /* lost fingers. The next one does not say that it is the first, but where that is the case at hand: each way has to do it alone */
  const LOST = {
    'the next finger is the first on the screen': {first: true},
    'the list of touches is empty at the end of a touch': {go: () => js(() => { T.touch(T.v, 'end', []); })},
    'the next touch is alone in the list': {list: true},
    'the list of maps opens': {go: () => press('menuBtn'), region: true}, 'the completion pane opens': {go: () => press('compBtn')},
    'an import opens': {go: async () => { await js(() => { $('imp').hidden = false; }); }}, 'the choice of a floor opens': {go: async () => { await js(() => { $('chooser').hidden = false; }); }},
    'a step back': {go: async w => { await js(() => { history.back(); }); await sleep(60); await settled(); if (w) await js(() => { T.on = cur && cur.n; }); }, back: true},
    'the page is hidden': {go: () => js(() => { Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); })},
    ...Object.fromEntries(['pagehide', 'pageshow', 'blur'].map(t => [t, {go: () => js(t => { window.dispatchEvent(new Event(t)); }, t)}])),
  };
  for (const w of [0, 1]) for (const [what, c] of Object.entries(LOST)) for (const two of [false, true]) {
    if (w && c.region || !PANE && /pane/.test(what)) continue; const bad = [], no = (x, m) => { if (!x) bad.push(m); };
    if (c.back) { await show(places[0]); if (w) await show(places[1]); else { await js(() => { hideSheet(); }); } } else if (w && !await js(() => !!cur)) await show(places[0]);
    await middle(w); await act(f('down', 1, 200, 300, true)); await act(f('move', 1, 170, 290, true)); await act(f('move', 1, 150, 280, true)); if (two) { await act(f('down', 2, 250, 300)); await act(f('move', 2, 268, 310)); await act(f('move', 2, 280, 320)); } await tick(1);
    if (c.go) { await c.go(w); await sleep(20); await tick(2); no(await js(() => !T.v.pts.size), 'still held'); no(await js(() => !T.v.anim), 'it glides'); }
    await shut(); await tick(20); if (!w) await js(() => { if (cur) closeSheet(); }); await settled();
    if (c.go) no(await js(() => T.step(T.v)), 'between two steps'); no(await js(() => T.taps) === 0, 'a tap');
    const was = await (c.go ? js(() => { T.v.center(T.v.X0 + T.v.W / 2, T.v.Y0 + T.v.H / 2, (T.v === local ? 2 : 1) / region.d);      // as large on the screen whatever the density: a map that fits has nowhere to go
    return T.see(T.v); }) : js(() => T.see(T.v)));
    await act(f('down', 3, 100, 400, !!c.first)); if (c.list) await act(['touch', 'start', [[100, 400]]]); await tick(20); const from = await js(() => T.see(T.v)); await act(f('move', 3, 120, 385)); await act(f('move', 3, 140, 370)); await tick(1); const to = await js(() => T.see(T.v));
    no(to[3] === 1, 'fingers: ' + to[3]); no(to[2] === from[2] && await js(() => T.step(T.v)), 'it zooms'); no(Math.hypot((from[0] - to[0]) * to[2] - 40, (from[1] - to[1]) * to[2] + 30) < 2, 'it does not follow'); await act(f('up', 3, 140, 370)); await tick(2);
    await middle(w); await act(f('down', 4, 180, 300, true)); await act(f('up', 4, 180, 300, true)); no(await js(() => T.taps) === 1, 'the next tap is lost');
    ok(!bad.length, `${w ? 'open map' : 'overworld'}, ${two ? 'two' : 'one'} lost: ${what}`, bad.length ? bad : undefined); await js(() => { for (const v of [region, local]) { v.pts.clear(); v.pinch = v.anim = v.easing = null; } }); if (c.back) { await js(() => { closeSheet(); }); await settled(); }
  }
  ok(await js(() => { if (!region.forget) return false; const v = region, e = {pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0, clientX: 9, clientY: 9, timeStamp: 1}; v.down({...e, offsetX: 100, offsetY: 100}); v.move({...e, isTrusted: true, buttons: 1, offsetX: 130, offsetY: 100}); const held = v.pts.size; v.move({...e, isTrusted: true, buttons: 0, offsetX: 160, offsetY: 100}); return held === 1 && !v.pts.size; }), 'a mouse whose button went up elsewhere lets go');
  await js(() => { closeSheet(); }); await settled();
  // our own step back after closing the list takes no finger away that is on the map already
  await press('menuBtn'); await middle(0); const own = await js(() => { $('menuClose').click(); T.p(region, 'down', 8, 100, 300, true); return leaving; }); await settled(); ok((own || await js(() => COPIES)) && await js(() => region.pts.size === 1), 'a finger put down right after the list was closed stays'); await js(() => { T.p(region, 'up', 8, 100, 300, true); });
  // the completion pane: rows wait until no finger is down
  if (PANE) { await press('compBtn'); const pane = async t => js(t => { T.ev($('compBody'), 'pointerdown', {pointerId: 5, pointerType: 'touch', isPrimary: true}); const n = fingers.size; t === 'end' ? T.ev($('compBody'), 'touchend', {touches: []}) : window.dispatchEvent(new Event(t)); return n; }, t);
  for (const t of ['end', 'blur']) { const n = await pane(t); await sleep(20); ok(n === 1 && await js(() => !fingers.size), 'completion pane, a lost finger: ' + t); } await js(() => { fingers.clear(); }); await shut(); }
  // history: closed is closed
  const now = () => js(() => [level, cur ? cur.n : 'overworld', depth, history.state.menu]), same = async (want, m) => { const l = await now(); ok(JSON.stringify(l) === JSON.stringify(want), m, l); }, go = async n => { await js(n => { history.go(n); }, n); await sleep(60); await settled(); };
  const [A, B] = places, bare = await js(() => COPIES);      // bare: the list and the pane have no entry of their own (nav.js, backOut())
  for (const [what, close] of [['the list of maps', async () => press('menuClose')], ['the list, closed by a step back', async () => go(-1)], ['the options', async () => { await press('optBtn'); await press('optClose'); }], ['the completion pane', async () => press('compClose')]].slice(0, PANE ? 4 : 3)) for (const over of [0, 1]) {
    if (bare && !over && /step back/.test(what)) continue;      // would leave the page
    if (over) await show(A); const at = [0, over ? A : 'overworld', over, 0], look = () => js(() => (cur ? local : region).view().join()), pane = /pane/.test(what); await press(pane ? 'compBtn' : 'menuBtn'); await close(); await same(at, `${what} closed over ${at[1]}`); const v = await look();
    if (bare && !over) continue;      // what lies ahead is the map of the round before, and that may come back
    await go(1); await same(at, '  a swipe forward does not open it again'); await go(1); await same(at, '  nor does a second one'); ok(await look() === v, '  and the map has not moved'); if (over) { await go(-1); await same([0, 'overworld', 0, 0], '  back closes the map'); await go(1); await same(at, '  and forward opens it, a map does come back'); await go(-1); await go(bare ? 1 : 2); await same(at, '  two steps at once: the map without the list'); await go(-1); await same([0, 'overworld', 0, 0], '  and back closes it'); }
  }
  if (bare) { await show(A); for (const b of PANE ? ['menuBtn', 'compBtn'] : ['menuBtn']) { const n = await js(() => history.length); await press(b); ok(await js(() => history.length) === n && await js(() => level > 0), b + ' opens without an entry in the history'); await go(-1); await same([0, A, 1, 0], '  back closes it, the map stays'); } await go(-1); await same([0, 'overworld', 0, 0], '  and back closes the map'); }
  else { await press('menuBtn'); await press('optBtn'); await go(-1); await same([1, 'overworld', 1, 1], 'back from the options to the list'); await go(1); await same([2, 'overworld', 2, 2], '  with the list open forward goes to the options, as before'); await go(-1); await go(-1); await same([0, 'overworld', 0, 0], '  back closes both'); }
  await show(A); await press('menuBtn'); await js(n => { pickMap(G.list.find(m => m.n === n).id); }, B); await settled(); await go(-1); await same([0, A, 1, 0], 'a map picked over a map, back'); await go(1); await same([0, B, 2, 0], '  and forward'); await go(-1); await go(-1); await same([0, 'overworld', 0, 0], '  and back to the start');
  const errors = s.errors.filter(q => !/Not implemented: HTMLCanvasElement/.test(q)); ok(!errors.length, 'no script errors', errors.slice(0, 3)); await s.end(); done();      // jsdom has no toDataURL()
})().catch(e => { console.log('FAIL', e); process.exit(1); });
