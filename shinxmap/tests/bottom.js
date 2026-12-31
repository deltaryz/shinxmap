// An open map on a phone ends at the lower edge of its window as at the upper one; only a map with room to spare keeps clear of the buttons there (clamp() in view.js, stripNow() in nav.js). No browser, some minutes; GAME=crystal before it: that one only.
//   node tests/bottom.js [OLD_SITE [list]]     the rules of the edge on every map of all games and FireRed, and how many exits and things a button lies over. OLD_SITE: the same counts there, and the wide layout has to be the same to the last digit. list: every name
const path = require('path'), {ok, done} = require('./lib_ok.js'), [old, list] = process.argv.slice(2), NEW = process.env.SITE || path.join(__dirname, '../site');
const GAMES = {gen1: ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'], gen2: ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp'], 'gen3/frlg': ['firered']}, WINDOWS = [[375, 629], [375, 553], [320, 568], [500, 839]], EDGE = 8, GAP = 8, HIGH = 46;      // the last is delta's iPhone at 75%
function start(site, gen) {
  process.env.SITE = site; delete require.cache[require.resolve('./page.js')]; const p = require('./page.js').page(gen), {run} = p;
  return {run, box: p.box, game(g) { if (gen.startsWith('gen3')) { if (!run('G')) { p.box({frlg: JSON.parse(run(`readFile('gen3/frlg/data/frlg.json')`))}); run('G = prepare(frlg); G.game ??= "firered"; setMode()'); } } else p.load(g); run('opts = {...opts, on: false}'); return run('G'); }};
}
const looksOf = (run, m) => m.looks ? m.looks.map((_, i) => () => run('(m, i) => { Object.assign(m, m.looks[i]); m.look = i; m.self = m.doors = null; m.spots = null; }')(m, i)) : [() => {}];
function size(p, w, h, wide = false) {
  const el = i => p.run(`$('${i}')`), V = p.run('local'); el('mapRow').offsetHeight = HIGH; p.run('document.documentElement').clientHeight = h; for (const i of ['body', 'pane']) { el(i).clientWidth = i === 'pane' && wide ? Math.round(w * .6) : w; el(i).clientHeight = h - 62; }
  Object.defineProperty(p.run('wide'), 'matches', {configurable: true, value: wide}); V.o.hidden = null; V.fitted = false; p.box({devicePixelRatio: wide ? 1 : 3}); return V;
}
/* every scale a map can rest at */
const steps = (run, V) => { const l = [], [, hi] = V.limits(); for (let k = V.floor() * V.d; l.length < 20; k = run('stepUp')(k)) { l.push(k / V.d); if (k / V.d >= hi - 1e-6) break; } return l; };
/* the corner the row takes: the pair, the zoom, and Alt on FireRed. As one piece down to the edges: nobody aims at the 8 px between and below the buttons */
const row = (run, V, m, g3) => { const wide = [...(g3 && m.looks ? [46] : []), run('wordy')(m) ? 90 : 46, ...(V.locked() ? [] : [134])]; return [[V.w - EDGE - wide.reduce((a, b) => a + b + GAP, -GAP), V.h - EDGE - HIGH, V.w, V.h]]; };
/* pans: places the map can be dragged to at this scale. Is the middle of it (of one of its tiles) free in one of them? beside: or can it be hit from up to 18 px beside it, as the page allows a finger? */
function reach(V, rects, tiles, mark, pans, beside = false) {
  const c = 16 * V.s, free = (x, y) => x > 1 && y > 1 && x < V.w - 1 && y < V.h - 1 && !rects.some(r => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]), own = (h, t) => h && (mark && h.mark === mark || h.x === t[0] && h.y === t[1] || h.mark && h.mark.c.some(q => q[0] === t[0] && q[1] === t[1]) || h.b);
  for (const far of beside ? [false, true] : [false]) for (const [x, y] of pans) { V.x = x; V.y = y; for (const t of tiles) {
    const X = (t[0] * 16 - V.x) * V.s, Y = (t[1] * 16 - V.y) * V.s, over = far ? 18 : 0, step = Math.max(3, (c + 2 * over) / 12); if (X > V.w + 20 || Y > V.h + 20 || X + c < -20 || Y + c < -20) continue;
    if (!far) { if (free(X + c / 2, Y + c / 2) && own(V.hit(X + c / 2, Y + c / 2, true), t)) return true; continue; }
    for (let i = X - over; i <= X + c + over; i += step) for (let j = Y - over; j <= Y + c + over; j += step) if (free(i, j) && own(V.hit(i, j, true), t)) return true;
  } } return false;
}
const pansOf = (V, tiles) => { const l = [], x0 = V.x, y0 = V.y, c = 16 * V.s, xs = [x0, -1e7, 1e7], ys = [y0, -1e7, 1e7]; for (const t of tiles.length > 3 ? [tiles[0], tiles[tiles.length >> 1], tiles[tiles.length - 1]] : tiles) { xs.push((t[0] * 16) - 30 / V.s, t[0] * 16 + 8 - V.w / 2 / V.s); ys.push(t[1] * 16 + 8 - V.h / 2 / V.s); } const had = new Set(); for (const x of xs) for (const y of ys) { V.x = x; V.y = y; V.clamp(); const k = V.x + ',' + V.y; if (!had.has(k)) { had.add(k); l.push([V.x, V.y]); } } V.x = x0; V.y = y0; return l; };
function count(site, gen, g) {
  const p = start(site, gen), G = p.game(g), {run} = p, n = {all: 0, open: 0, first: 0, never: new Map(), firstOf: new Map(), arrive: 0, arrivals: 0}, per = [], entries = run('entries'), g3 = gen !== 'gen1' && gen !== 'gen2';
  for (const [w, h] of WINDOWS) { const c = {window: w + 'x' + h, all: 0, 'covered as it opens': 0, 'not at the first scale': 0, 'at no scale': 0, 'not even beside it': 0, arrivals: 0, 'exit covered on arrival': 0}; per.push(c); const V = size(p, w, h);
    for (const m of G.list) for (const wear of looksOf(run, m)) {
      wear(); const spots = [...m.m.filter(k => k.c.length).map(k => ['exit ' + k.d.map(d => G.maps[d[0]].n).filter((n, i, l) => l.indexOf(n) === i).slice(0, 2).join('/'), k.c, k]), ...entries(m).map(e => [e.label || e.el, [[e.x, e.y]]]), ...[...m.vi, ...m.hi].map(i => [String(i[2]), [[i[0], i[1]]]]), ...m.xt.map(i => [String(i[3] || i[0]), [[i[1], i[2]]]])];
      run('show')(m.id, null, null, null); V.tags = null; const s0 = V.s, at = [V.x, V.y], l = steps(run, V), left = [], rects = () => row(run, V, m, g3);
      for (const q of spots) { V.s = s0; [V.x, V.y] = at; c.all++; if (!reach(V, rects(), q[1], q[2], [at])) { c['covered as it opens']++; [V.x, V.y] = at; if (!reach(V, rects(), q[1], q[2], pansOf(V, q[1]))) { c['not at the first scale']++; left.push(q); } } }
      for (const q of left) { const any = beside => l.some(s => { [V.x, V.y] = at; V.s = s; V.clamp(); return reach(V, rects(), q[1], q[2], pansOf(V, q[1]), beside); }); if (!any(false)) { c['at no scale']++; if (!any(true)) c['not even beside it']++; const k = m.n + (m.look ? ' (alternate)' : ''); if (!n.never.has(k)) n.never.set(k, new Set()); n.never.get(k).add(`${q[0]} ${q[1][0]} [${w}x${h}]`); } }
      for (const k of m.m.filter(k => k.c.length)) { run('show')(m.id, [m.id, ...k.c[0]], null, null); V.tags = null; c.arrivals++; if (!reach(V, rects(), k.c, k, [[V.x, V.y]])) c['exit covered on arrival']++; }
    } run('cur = null'); }
  return {per, never: n.never};
}
(async () => {
  const total = {}, before = {}, only = process.env.GAME, sum = (o, l) => { for (const c of l) for (const k in c) if (k !== 'window') o[k] = (o[k] || 0) + c[k]; };
  for (const [gen, games] of Object.entries(GAMES)) for (const g of games.filter(g => !only || g === only)) {
    const p = start(NEW, gen), G = p.game(g), {run} = p, bad = []; let large = 0, small = 0, between = 0;
    for (const [w, h] of WINDOWS) { const V = size(p, w, h); for (const m of G.list) { run('show')(m.id, null, null, null); const strip = run('strip'), [fx, fy] = [V.w / m.pw, V.h / m.ph]; if (strip !== 54) bad.push([m.n, 'strip', strip]);
      if (Math.abs(V.fitScale() - Math.min(fx, fy)) > 1e-9) bad.push([m.n, 'fit', V.fitScale()]);
      for (const s of [...steps(run, V), (V.h - 54) / m.ph, (V.h - 27) / m.ph, V.h / m.ph]) { const [lo, hi] = V.limits(); if (s < lo - 1e-9 || s > hi + 1e-9) continue; const H = m.ph * s, edge = y => { V.s = s; V.x = 0; V.y = y; V.clamp(); return [-V.y * s, V.h - (m.ph - V.y) * s]; }, [t0, b0] = edge(-1e7), [t1, b1] = edge(1e7);
        if (H > V.h + .5) { large++; if (Math.abs(t0) > .01 || Math.abs(b1) > .01) bad.push([m.n, w, s, 'does not end at both edges', t0, b1]); }
        else { H > V.h - 54 ? between++ : small++; if (Math.abs(t0 - t1) > .01 || Math.abs(t0 - Math.max(0, (V.h - 54 - H) / 2)) > .51) bad.push([m.n, w, s, 'place of a map with room', t0, t1]); }
        const pan = /pan-y/.test(V.c.style.touchAction); if (gen !== 'gen3/frlg' && pan !== (H <= V.h + 1)) bad.push([m.n, w, s, 'touch-action', V.c.style.touchAction]); } } }
    ok(large > 50 && !bad.length, `${g}: a map larger than the window ends at the upper and the lower edge, one with room keeps clear of the buttons, a finger scrolls the page only where the map has no way to go`, bad.length ? [bad.length, ...bad.slice(0, 5)] : {large, between, small});
    const now = count(NEW, gen, g), was = old && count(old, gen, g); console.table(now.per); if (was) { console.log('     before:'); console.table(was.per); }
    for (const [m, l] of now.never) { const w = was && was.never.get(m) || new Set(), fresh = [...l].filter(q => !w.has(q)); if (fresh.length) console.log(`     ${g}, at no scale: ${m}: ${fresh.join('; ')}`); } if (list && was) for (const [m, l] of was.never) console.log(`     ${g}, before, at no scale: ${m}: ${[...l].join('; ')}`);
    sum(total, now.per); if (was) sum(before, was.per);
    ok(now.per.every(c => !c['at no scale']), `${g}: everything can be brought out from under the buttons at some scale`);
    if (old) { const a = start(NEW, gen), b = start(old, gen), off = []; a.game(g); b.game(g); let n = 0; for (const [w, h] of [[1280, 800], [1920, 1000]]) { const V = size(a, w, h, true), W = size(b, w, h, true); for (const m of a.run('G').list) { for (const [q, v] of [[a, V], [b, W]]) q.run('show')(m.id, null, null, null); const l = steps(a.run, V); for (const s of l) for (const [x, y] of [[0, 0], [1e7, 1e7], [-1e7, 1e7]]) { for (const v of [V, W]) { v.s = s; v.x = x; v.y = y; v.clamp(); } n++; if (V.x !== W.x || V.y !== W.y || V.s !== W.s || V.c.style.touchAction !== W.c.style.touchAction) off.push([m.n, s, V.y, W.y]); } } } ok(n > 500 && !off.length, `${g}: the wide layout is the same as before`, off.length ? off.slice(0, 4) : n); }
  }
  console.log('all games, all windows:', JSON.stringify(total)); if (old) console.log('before:', JSON.stringify(before)); done();
})().catch(e => { console.error(e); process.exit(1); });
