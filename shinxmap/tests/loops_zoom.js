// Parts `zoom`, `slide` and `film` of loops.js: the names on the maps in every frame, without a browser, on a clock of its own. The page's code draws on a canvas that keeps nothing; what it paints is held against the rules in fades.js: opacity, size, which names, where, reduced motion.
// zoom: buttons, presses in a row, the fit button, wheel, pinch in and out, a drag right after; both maps; names prepared or not; this machine and one 6 times slower. In the end all is as on a page opened there.
// slide: names under the name of a place, on the overworld: at rest at every step, dragged, under a finger that trembles, in a pinch.
const {ok} = require('./lib_ok.js'), rules = require('./fades.js'), {start, GAMES, NEW} = require('./loops.js');
const PLACES = {gen1: ['Celadon City', 'Route 9', 'Vermilion City'], gen2: ['Goldenrod City', 'Olivine City', 'Ecruteak City'], 'gen3/frlg': ['Celadon City', 'Saffron City']}, INSIDE = {gen1: ['Viridian Forest', 'Celadon City'], gen2: ['Goldenrod City', 'Ilex Forest'], 'gen3/frlg': ['Celadon City']};
const TOWNS = {gen1: ['Celadon City', 'Saffron City', 'Cerulean City', 'Fuchsia City', 'Viridian City'], gen2: ['Goldenrod City', 'Ecruteak City', 'Blackthorn City', 'Violet City', 'Celadon City'], 'gen3/frlg': ['Celadon City', 'Saffron City', 'Cerulean City', 'Fuchsia City', 'Viridian City']};
const BORDER = {exits: 6, edges: 10, things: 7}, LATE = 1.06;      // pixels a tile
function stage(site, gen, g, D, mouse) {
  const clock = {t: 1e4, r: 0n, slow: 1}, real = () => process.hrtime.bigint(); clock.r = real(); let raf = [], timers = [], id = 0;
  const p = start(site, gen, {performance: {now: () => clock.t + Number(real() - clock.r) / 1e6 * clock.slow}, devicePixelRatio: D, requestAnimationFrame: f => { raf.push(f); return ++id; }, setTimeout: (f, t = 0) => { timers.push({f, at: clock.t + t, id: ++id}); return id; }, clearTimeout: i => { timers = timers.filter(q => q.id !== i); }, matchMedia: q => ({matches: /hover|pointer/.test(q) && mouse, addEventListener() {}, addListener() {}})}), {run} = p, G = p.game(g);
  run(`opts = {...opts, ...layersTo(true), names: true, labels: true, inside: true}; layRegion(true)`);
  const P = run('View').prototype; Object.assign(P, {ground() {}, sky() {}, slab() {}, missing: () => [], missingTiles: () => [], tiling: () => false, moving: () => false, drawGlow() {}, things() {}});
  for (const n of ['region', 'local']) { const v = run(n); v.ctx = v.c.getContext('2d'); v.ctx.setTransform = () => {}; v.o = {...v.o, hidden: null, pad: null, moved: null, over: null, tap() {}, miss() {}}; v.pts = new Map(); }
  if (typeof run('drawTags') === 'function') P.things = function (ctx) { if (!this.o.region && this.tags) run('drawTags')(this, ctx, () => {}); };
  run(`(${rules})()`); const page = p.box({});
  /* the next frame, each ms later: what seen() gives, with the milliseconds it took; null where nothing was drawn */
  const frame = (v, slow = 1, each = 1000 / 60) => {
    clock.t += each; clock.slow = slow; for (const q of timers.filter(q => q.at <= clock.t)) { timers = timers.filter(x => x !== q); clock.r = real(); q.f(); } const l = raf; raf = []; if (!l.length) return null;
    v.ctx.ops.length = 0; let ms = 0; const f = page.seen(v, clock.t, () => { clock.r = real(); for (const f of l) f(clock.t); ms = Number(real() - clock.r) / 1e6; }); clock.r = real(); return {...f, ms};
  };
  return {p, run, G, frame, judge: page.judge, now: () => clock.t};
}
const touch = (v, now, t, id, x, y) => v[t]({pointerId: id, pointerType: 'touch', button: 0, offsetX: x, offsetY: y, timeStamp: now, preventDefault() {}});
const place = (st, which, m, W, H, k) => { const {run, p} = st, v = run(which), inside = which === 'local'; if (inside) { p.box({mapNow: m}); run('cur = mapNow'); Object.assign(v, {maps: [m], marks: m.m.filter(q => q.c.length), X0: 0, Y0: 0, W: m.pw, H: m.ph}); } else run('cur = null'); v.w = 0; v.tags = v.fades = v.slides = null; v.resize(W, H); v.stop(); v.easing = null; v.pts.clear(); v.center((inside ? 0 : m.rx) + m.pw / 2, (inside ? 0 : m.ry) + m.ph / 2, k / v.d); while (st.frame(v) || v.q) ; return v; };
const add = (all, tag, r) => { for (const q of r.bad) all.bad.push([tag, ...q]); all.wrong += r.wrong; for (const k of ['followed', 'faded', 'changed', 'crossed', 'slid', 'hidden', 'frames']) all[k] = (all[k] || 0) + r[k]; all.far = Math.max(all.far || 0, r.far); return r; }, none = () => ({bad: [], wrong: 0}), show = l => l.wrong ? [l.wrong, ...l.bad.slice(0, 8)] : undefined;
exports.zoom = async (old, one) => {
  const site = old && old !== '-' ? old : NEW, rows = [];
  for (const [gen, games] of Object.entries(GAMES)) for (const g of one ? games.filter(q => q === one) : [games[gen === 'gen2' ? 2 : 0]]) for (const [win, W, H, D, mouse] of [['phone', 375, 629, 3, false], ['desktop', 1280, 800, 1, true]]) {
    const st = stage(site, gen, g, D, mouse), {run, G, frame} = st, all = none(), calm = none(), last = [], times = [], row = {game: g, window: win, zooms: 0}, Judge = st.judge; let due = 0, there = 0;
    for (const which of ['region', 'local']) for (const name of (which === 'region' ? PLACES : INSIDE)[gen]) for (const [slow, rest, still] of [[1, 80], [6, 3], [1, 80, true]]) {
      const m = G.list.find(m => m.n === name && (which === 'local' || m.out)), inside = which === 'local'; if (!m) throw new Error(name); run('calm').matches = !!still;
      const v = place(st, which, m, W, H, mouse ? 1 : 2); for (let i = 0; i < rest; i++) frame(v);
      const wheel = way => v.step(W * .3, H * .6, way), pinch = function* (from, to, n) { touch(v, st.now(), 'down', 1, W / 2 - from / 2, H / 2); touch(v, st.now(), 'down', 2, W / 2 + from / 2, H / 2); for (let i = 1; i <= n; i++) { const r = from + (to - from) * i / n; touch(v, st.now(), 'move', 1, W / 2 - r / 2, H / 2); touch(v, st.now(), 'move', 2, W / 2 + r / 2, H / 2); yield; } v.up({pointerId: 1, timeStamp: st.now()}, 'pointerup'); v.up({pointerId: 2, timeStamp: st.now()}, 'pointerup'); };
      const held = (c, wide, n) => function* () { const D = 90, start = v.s * 16, to = x => D * x / start; touch(v, st.now(), 'down', 1, W / 2 - D / 2, H / 2); touch(v, st.now(), 'down', 2, W / 2 + D / 2, H / 2); const at = x => { const r = to(x); touch(v, st.now(), 'move', 1, W / 2 - r / 2, H / 2); touch(v, st.now(), 'move', 2, W / 2 + r / 2, H / 2); }; for (let i = 1; i <= 8; i++) { at(start * (c / start) ** (i / 8)); yield; } for (let i = 0; i < n; i++) { at(c * (1 + wide * [1, -1, .4, -.7, 0][i % 5])); yield; } v.up({pointerId: 1, timeStamp: st.now()}, 'pointerup'); v.up({pointerId: 2, timeStamp: st.now()}, 'pointerup'); };
      const press = way => function* () { v.button(way); }, turn = way => function* () { wheel(way); };
      for (const [what, go] of [['button in', press('in')], ['button out', press('out')], ['button out', press('out')], ['button in', press('in')], ['wheel in', turn(1)], ['wheel out', turn(-1)], ['wheel out', turn(-1)], ['wheel in', turn(1)], ['pinch in', () => pinch(80, 170, 20)], ['pinch out', () => pinch(170, 80, 20)], ['pinch out', () => pinch(170, 90, 14)], ['pinch in', () => pinch(80, 170, 9)],
        ['two presses', function* () { v.button('in'); for (let i = 0; i < 6; i++) yield; v.button('in'); }], ['fit', press('fit')], ['three presses', function* () { for (let n = 0; n < 3; n++) { v.button('in'); for (let i = 0; i < 9; i++) yield; } }], ...inside ? [] : [6, 7, 10, 5].map(c => ['trembling at ' + c, held(c, .03, 30)]), ...inside ? [] : [['out and in again', function* () { yield* held(4.5, 0, 4)(); }], ['in again', press('in')]], ['a drag after it', function* () { v.button('out'); for (let i = 0; i < 26; i++) yield; touch(v, st.now(), 'down', 1, 200, 300); for (let i = 1; i < 12; i++) { touch(v, st.now(), 'move', 1, 200 + i * 4, 300); yield; } v.up({pointerId: 1, timeStamp: st.now()}, 'pointercancel'); }]]) {
        const tag = `${name} ${which} ${what} ${slow}x${still ? ' reduced motion' : ''}`, film = []; v.pulse = null; v.dirty(true); film.push(frame(v, slow)); const it = go(); let busy = !it.next().done; for (let i = 0, idle = 0; i < 400 && idle < 3; i++) { const f = frame(v, slow); if (busy) busy = !it.next().done; if (f) { film.push(f); idle = 0; } else if (!busy) idle++; }
        while (v.q) film.push(frame(v)); row.zooms++; if (slow === 1 && !still) for (const f of film.slice(1)) times.push(f.ms);
        const r = add(still ? calm : all, tag, Judge(v, film, {calm: still})), rest0 = Math.max(1, r.settled), end = film[film.length - 1], live = f => new Map(Object.entries(f.names).flatMap(([k, l]) => l.filter(q => q.live).map(q => [k, q])));
        /* what will be there in the end is there as soon as its kind is, but for what a step on the way has no room for */
        if (!inside && !still) for (const [key, q] of live(end)) if (q.kind !== 'places' && film[0].s * 16 < BORDER[q.kind] / LATE) for (const f of film.slice(1, rest0)) { const x = ((q.tile[0] / end.s + end.x) - f.x) * f.s, y = ((q.tile[1] / end.s + end.y) - f.y) * f.s; if (f.s * 16 > BORDER[q.kind] * LATE && x > 40 && x < W - 40 && y > 60 && y < H - 60) { due++; if (f.names[key] && f.names[key].some(q => q.live)) there++; } }
        /* arranged at the last step at once: no name takes another place once the scale has settled, but where the slow machine had nothing prepared */
        /* late: what a frame may spend on arranging ran out. On a slow machine that takes a few frames more, with a crossfade */
        let late = 0; for (let i = rest0 + 2; i < film.length; i++) { if (film[i - 1].late && i < rest0 + 8) continue; const a = live(film[i - 1]), b = live(film[i]); if (film[i].x !== film[i - 1].x || film[i].y !== film[i - 1].y) continue; for (const [k, q] of b) if (q.kind !== 'places' && a.has(k) && !q.slid && !a.get(k).slid && Math.hypot(q.box[0] - a.get(k).box[0], q.box[1] - a.get(k).box[1]) > 1) late = i; } if (late && slow === 1) last.push([tag, 'still arranged at frame', late, 'settled at', rest0]);
        /* and in the end the same as opened there. The name of a place pushes others about: which side they took on the way they keep */
        const a = live(end); v.tags = v.fades = v.slides = null; v.dirty(true); let f; do f = frame(v) || f; while (v.q); const b = live(f), of = q => [...q.box.map(n => n.toFixed(1)), q.px, q.text].join(), diff = [...new Set([...a.keys(), ...b.keys()])].filter(k => { const p = a.get(k), q = b.get(k); return p && q ? !(p.slid && q.slid) && !(p.slid || q.slid) && of(p) !== of(q) : !((p || q).slid); }); if (diff.length) last.push([tag, 'not as opened here', diff.length, ...diff.slice(0, 2).map(k => [a.get(k), b.get(k)].map(q => q ? of(q) : 'none'))]);
        for (let i = 0; i < rest; i++) frame(v); if (rest > 9) while (frame(v)) ;
      }
    }
    run('calm').matches = false; times.sort((a, b) => a - b); Object.assign(row, {frames: all.frames, 'names followed': all.followed, 'come or gone': all.crossed, 'changed over': all.changed, 'as soon as they may': due ? (there / due * 100).toFixed(1) + '%' : '', 'ms, middle': +times[times.length >> 1].toFixed(2), 'ms, of 100 the slowest': +times[times.length * .99 | 0].toFixed(1)}); rows.push(row);
    ok(all.followed > 1000 && all.changed > 50 && all.faded > 500 && !all.wrong, `${g}, ${win}: ${row.zooms} zooms, ${all.frames} frames: every name by the rules: opacity, size, place, which`, show(all)); ok(calm.followed > 1000 && !calm.wrong && !calm.faded, '  with reduced motion too, without a fade', show(calm)); ok(all.crossed > 50 && there > due * .98, '  on the overworld each kind is there as soon as its border is crossed', [all.crossed, there, due]); ok(!last.length, '  nothing left to arrange once the scale has settled, and all as on a page opened there', last.length ? [last.length, ...last.slice(0, 6)] : undefined);
  }
  console.table(rows);
};
/* names under the name of a place */
exports.slide = async (old, one) => {
  const site = old && old !== '-' ? old : NEW, rows = [];
  for (const [gen, games] of Object.entries(GAMES)) for (const g of one ? games.filter(q => q === one) : [games[gen === 'gen2' ? 2 : 0]]) {
    const W = 375, H = 629, st = stage(site, gen, g, 3, false), {run, G, frame} = st, Judge = st.judge, still = none(), moved = none(), v = run('region'), look = (all, tag, film) => add(all, tag, Judge(v, film.filter(Boolean)));
    for (const name of TOWNS[gen]) { const m = G.list.find(m => m.out && m.n === name);
      for (const k of [1, 2, 3, 4]) { if (k / v.d * 16 < BORDER.exits) continue; for (const part of [0, .3]) { place(st, 'region', m, W, H, k); v.y = m.ry + m.ph / 2 - H / 2 / v.s + part * m.ph; v.tags = v.fades = v.slides = null; v.dirty(); for (let i = 0; i < 60; i++) frame(v); v.dirty(true); look(still, `${name} at ${k}, ${part}`, [frame(v)]); }
        if (k !== 2 && k !== 4) continue; place(st, 'region', m, W, H, k); for (let i = 0; i < 40; i++) frame(v);
        for (const [tag, n, by] of [['down', 60, () => [0, 2]], ['up', 110, () => [0, -2]], ['aside', 40, () => [3, 0]], ['back', 50, () => [-3, 1]], ['fast', 40, () => [0, 9]], ['fast back', 40, () => [0, -9]], ['trembling', 30, i => [i % 4 < 2 ? .7 : -.7, i % 2 ? 1.4 : -1.4]]]) { const film = [frame(v)]; for (let i = 0; i < n; i++) { const [x, y] = by(i); v.x += x / v.s; v.y += y / v.s; v.dirty(true); film.push(frame(v)); } while (v.q) film.push(frame(v)); look(moved, `${name} at ${k}, ${tag}`, film); } }
      place(st, 'region', m, W, H, 4); for (let i = 0; i < 40; i++) frame(v);
      for (const [from, to] of [[150, 60], [60, 190], [190, 70]]) { v.dirty(true); const film = [frame(v)], at = (t, r) => { touch(v, st.now(), t, 1, W / 2 - r, H / 2); touch(v, st.now(), t, 2, W / 2 + r, H / 2); }; at('down', from); for (let i = 1; i <= 70; i++) { at('move', from * (to / from) ** (i / 70)); film.push(frame(v)); } for (const id of [1, 2]) v.up({pointerId: id, timeStamp: st.now()}, 'pointerup'); for (let i = 0; i < 40 || v.q; i++) film.push(frame(v)); look(moved, `${name}, pinch ${from} to ${to}`, film); }
    }
    rows.push({game: g, 'names at rest': still.followed, slid: still.slid, 'hidden at rest': still.hidden, 'names in motion': moved.followed, 'slid ': moved.slid, 'hidden ': moved.hidden, 'px at most': Math.max(still.far, moved.far), 'changed over': moved.changed});
    ok(still.followed > 200 && still.slid > 5 && !still.wrong && !still.faded, `${g}: at rest ${still.slid} of ${still.followed} names slid out from under the name of a place, ${still.hidden} hidden, each without a free place in reach`, show(still)); ok(moved.slid > 500 && !moved.wrong, `  dragged, trembling and in a pinch, ${moved.frames} frames: none under one, none jumps or goes to and fro`, show(moved));
  }
  console.table(rows);
};
/* the test of the real page, labelzoom.js, with its own setup(): events, wheel and pinch included, only the browser is a stand-in. Once on a machine that has a frame every millisecond, once on one that has one every 70 ms and is 6 times slower: the frames of a zoom must be the same */
exports.film = async (old, one) => {
  const Z = require('./labelzoom.js'), site = old && old !== '-' ? old : NEW, wait = f => new Promise(f);
  for (const [gen, games] of Object.entries(GAMES)) for (const g of one ? games.filter(q => q === one) : [games[gen === 'gen2' ? 2 : 0]]) for (const [win, W, H, D, mouse] of [['phone', 375, 629, 3, false], ['desktop', 1280, 800, 1, true]]) {
    const counts = [];
    for (const [each, slow] of [[1, 1], [70, 6]]) {
      const {run, G, p} = stage(site, gen, g, D, mouse), errors = [], t0 = performance.now(), Ev = class { constructor(type, o) { Object.assign(this, o, {type, button: 0, offsetX: o.clientX, offsetY: o.clientY, timeStamp: performance.now()}); } preventDefault() {} }, safe = f => (...a) => { try { f(...a); } catch (e) { errors.push(String(e)); } };
      const real = {performance: {now: () => t0 + (performance.now() - t0) * slow}, requestAnimationFrame: f => setTimeout(() => safe(f)(performance.now()), each), setTimeout: (f, t) => setTimeout(safe(f), t), clearTimeout, PointerEvent: Ev, WheelEvent: Ev};
      const box = p.box(real), views = [run('region'), run('local')]; for (const v of views) { v.q = false; v.c.getBoundingClientRect = () => ({left: 0, top: 0}); } box.kanto = {region: views[0], local: views[1]}; run(`(${Z.setup})()`);
      const bad = []; let n = 0, stuck = 0, frames = [], followed = 0, crossed = 0, slid = 0;
      for (const [i, which] of ['region', 'local'].entries()) for (const name of Z.PLACES[gen]) for (const pass of Z.PASSES) {
        const v = views[i], m = G.list.find(m => m.n === name && m.out); if (i) { p.box({mapNow: m}); run('cur = mapNow'); Object.assign(v, {maps: [m], marks: m.m.filter(q => q.c.length), X0: 0, Y0: 0, W: m.pw, H: m.ph}); } else run('cur = null');
        if (v.w !== W) v.resize(W, H); v.stop(); v.pulse = null; v.center((i ? 0 : m.rx) + m.pw / 2, (i ? 0 : m.ry) + m.ph / 2, (mouse ? 1 : 2) / v.d); do await wait(f => setTimeout(f, 40)); while (v.q);
        for (const way of Z.WAYS) { const r = box.zoomFound(v, await box.film(v, way, pass[0])); n++; if (!r.room && !r.drag) stuck++; slid += r.slid; followed += r.followed; frames.push(r.between); if (!Z.good(r, pass[0])) bad.push([Z.title(which, name, way, pass), r]); }
        if (!i && name === Z.PLACES[gen][0]) { v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, (mouse ? .5 : 1) / v.d); do await wait(f => setTimeout(f, 40)); while (v.q); for (const way of Z.ACROSS) { const r = {...box.zoomFound(v, await box.film(v, way, pass[0])), across: true}; n++; followed += r.followed; crossed += r.crossed; frames.push(r.between); if (!Z.good(r, pass[0])) bad.push([Z.title(which, name, way, pass) + ', across', r]); } }
      }
      counts.push(frames.join()); ok(!bad.length && slid > 0, `${g}, ${win}, a frame every ${each} ms: ${n} zooms on a page, ${followed} times a name followed, ${slid} times one that had slid, ${crossed} times one came or went, all by the rules`, bad.length ? [bad.length, ...bad.slice(0, 5)] : undefined); ok(stuck <= n / 8, '  nearly all had room to zoom', [stuck, n]); ok(!errors.length, '  no script errors', errors.length ? [errors.length, errors[0]] : undefined);
    }
    ok(counts[0] === counts[1], '  the same frames on the way on the fast and the slow machine', counts[0] === counts[1] ? undefined : counts);
  }
};
/* the drag of labelzoom.js right after its zooms, let go at many speeds: each glide ends elsewhere and brings other names together at the edge. Nothing here looks at the real clock, neither for frames and events nor for what a frame may spend, so every run has the same frames; one glide is filmed twice to show it, once its names have been arranged */
const PACES = [...Array(24).keys()].map(i => 1 + i), CAUGHT = [7, 10.5, 12];      // ms between two events of the finger; CAUGHT: those that showed B40, and two where a name touches another by a hundredth of a pixel
exports.glide = async (old, one) => {
  const Z = require('./labelzoom.js'), site = old && old !== '-' ? old : NEW;
  for (const [gen, games] of Object.entries(GAMES)) for (const g of one ? games.filter(q => q === one) : [games[gen === 'gen2' ? 2 : 0]]) for (const [win, W, H, D, mouse] of [['phone', 375, 629, 3, false], ['desktop', 1280, 800, 1, true]]) {
    const {run, G, p} = stage(site, gen, g, D, mouse), errors = []; let t = 1e4, told = 0, off = 0; const later = f => setTimeout(() => { try { f(t += 1000 / 60); } catch (e) { errors.push(String(e)); } }, 0);      // all with the same delay: they come in the order they were asked for
    const Ev = class { constructor(type, o) { Object.assign(this, o, {type, button: 0, offsetX: o.clientX, offsetY: o.clientY, timeStamp: told += 7}); } preventDefault() {} };
    const box = p.box({performance: {now: () => t += .02}, requestAnimationFrame: later, setTimeout: later, clearTimeout, PointerEvent: Ev, WheelEvent: Ev}), v = run('region'); for (const q of [v, run('local')]) { q.q = false; q.c.getBoundingClientRect = () => ({left: 0, top: 0}); } box.kanto = {region: v, local: run('local')}; run('cur = null'); run(`(${Z.setup})()`);
    /* look(): rounded, the last digits of a sum depend on where the zooms before began */
    const all = none(), rest = async () => { do await new Promise(f => setTimeout(f, 0)); while (v.q); }, look = l => JSON.stringify(l.map(f => [f.x, f.y, f.s, Object.values(f.names).flat().map(q => [q.text, q.a, q.box])]), (k, n) => typeof n === 'number' ? Math.round(n * 1e4) : n), print = require('crypto').createHash('sha256'); let glides = 0, still = 0, twice = null;
    for (const name of Z.PLACES[gen]) { const m = G.list.find(m => m.n === name && m.out);
      for (const [i, pace] of [7, 7, ...CAUGHT, ...PACES].entries()) for (const step of [1000 / 60, 90]) {
        v.w = 0; v.resize(W, H); v.stop(); v.easing = v.pulse = v.tags = v.fades = v.slides = null; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, (mouse ? 1 : 2) / v.d); await rest();
        for (const way of Z.WAYS) { if (i > CAUGHT.length + 1 && way !== 'drag') continue; const l = await box.film(v, way, step, pace), r = add(all, `${name}, ${way}, ${pace} ms from event to event, a frame every ${Math.round(step)}`, box.judge(v, l)); print.update(look(l)); if (way !== 'drag') continue; glides++; if (r.frames < 15) still++;
          if (step < 20 && (i === 1 || i === 2)) { if (i === 2) { if (look(l) !== twice) off++; } else twice = look(l); } }
      } }
    ok(!all.wrong && all.slid > 100 && !still, `${g}, ${win}: ${glides} drags let go at ${new Set([...CAUGHT, ...PACES]).size} speeds, ${all.frames} frames: every name by the rules`, all.wrong ? show(all) : [all.slid, still]); ok(!off, '  the same frames when filmed again; all of them, to compare runs: ' + print.digest('hex').slice(0, 12), off || undefined); ok(!errors.length, '  no script errors', errors.length ? [errors.length, errors[0]] : undefined);
  }
};
