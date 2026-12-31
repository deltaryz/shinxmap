// The names of exits on the overworld as arranged beforehand (names_build.js) against the page's own arranging of them all, as up to 2.19.17.
// node tests/arranged.js same ENGINE phone|desktop GAME [hd|RATIO|- [plain|states]]    a report: every map at every zoom step of that screen, and windows all over the region: how many names are missing or elsewhere, how far, how many lie over each other; also with progress, hidden things, no interiors and the mark of a save. Fails if a map has fewer names or more of them lie over each other than when the page arranges them all (delta: missing names are not fine). hd: with "Use retina resolution"; RATIO: another screen, 2.625; plain: every step with nothing ticked, states: the other half, where both take too long at once
// node tests/arranged.js cost ENGINE phone|desktop GAME [SLOWER]      ms a frame while dragging and zooming, without the file (as before) and with it; SLOWER: 4 or 6 times, Chromium only. Fails only if arranging takes longer with it
// node tests/arranged.js node GAME [RATIO [plain|states]]             `same` without a browser, needs @napi-rs/canvas on NODE_PATH; RATIO: canvas pixels a CSS pixel: 1.1 a browser at 110%, 1.125 an iPhone at 75%, 1.3125 a phone with a ratio of 2.625
const [part, a, b, c, d, only] = process.argv.slice(2), {ok, done} = require('./lib_ok.js');
/* runs in the page. d: canvas pixels a CSS pixel, spread: windows of W x H each way over the region. own: every name arranged by the page alone, as up to 2.19.17; file: from the file, nudged */
function compare({d, W, H, spread, only}) {
  if (!region.inside) { opts.inside = true; layRegion(true); }      // off at first on some screens
  const A = G.arranged, R = Object.assign(Object.create(Object.getPrototypeOf(region)), region, {w: W, h: H, d, slack: null, tags: null, fades: null, slides: null, anim: null, easing: null, pts: new Map(), turnOf: 1e6}), rows = [], worst = [], keep = {...opts}, was = [done[G.game], gone, savedAt], ink = document.createElement('canvas').getContext('2d'); R.pad = () => [0, 0, 0, 0];
  const steps = []; for (const k of [1 / 4, 1 / 2, ...Array(40).keys()].filter(Boolean)) if (16 * k / d >= SHOW.exits && k / d <= nearest(region.o.max * d) / d + 1e-9) steps.push(k / d);
  const all = (s, use) => { G.arranged = use; takenKept = []; const got = new Map(), t0 = performance.now(), rest = restOf(R, s); let most = 0; for (const m of R.maps) { tagStore2.delete(m.m); begun2.delete(m.m); const t = performance.now(); got.set(m, tagsOf(m, s, R.turnOf, rest(m))); most = Math.max(most, performance.now() - t); } return {got, most, ms: performance.now() - t0}; };
  const boxes = (m, q) => [...q.exits.map(e => e.a), ...q.things.map(nameBox)], over = l => { let n = 0; for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) if (hits(l[i], l[j], -.3)) n++; return n; };
  const store = got => { for (const [m, q] of got) tagStore2.set(m.m, new Map([[q.s, q]])); };
  const run = (s, state) => {
    const own = all(s, null), file = all(s, A), r = {state, step: +(s * 16).toFixed(2), names: 0, missing: 0, more: 0, 'maps with fewer': 0, 'other place': 0, 'px, middle': 0, 'px, most': 0, 'over each other, own': 0, 'over each other': 0, windows: 0, 'names there, own': 0, 'names there': 0, 'over there, own': 0, 'over there': 0, 'ms own': Math.round(own.ms), 'ms': Math.round(file.ms), 'longest map, own': +own.most.toFixed(1), 'longest map': +file.most.toFixed(1)}, far = [];
    for (const m of R.maps) {
      const p = own.got.get(m), q = file.got.get(m), by = new Map(q.exits.map(e => [e.k, e])); r.names += p.exits.length; let bad = 0; const gone1 = []; for (const e of p.exits) { const f = by.get(e.k); by.delete(e.k); if (!f) { r.missing++; bad += 100; gone1.push(e.l.join(' ')); continue; } const n = Math.hypot(e.X - f.X, e.Y - f.Y); if (n > .5 || e.l.join() !== f.l.join()) { r['other place']++; far.push(n); bad += n; } }
      r.more += by.size; if (q.exits.length < p.exits.length) r['maps with fewer']++; if (bad) worst.push({state, step: r.step, map: m.n, id: m.id, bad: Math.round(bad), missing: gone1}); r['over each other, own'] += over(boxes(m, p)); r['over each other'] += over(boxes(m, q));
    }
    far.sort((a, b) => a - b); if (far.length) { r['px, middle'] = +far[far.length >> 1].toFixed(1); r['px, most'] = +far[far.length - 1].toFixed(1); }
    /* what a window shows, with the names of places over it */
    const there = (got, x, y) => { store(got); Object.assign(R, {s, x, y, slides: null}); R.tags = Object.assign(regionTags(R), {s, x, y, w: W, h: H, d, G, layers: true, m: false}); const places = placeNames(R, ink, 0, 0), q = slideNames(R, wordsHere(R), places, 0, false), l = [...q.exits, ...q.things].map(nameBox); return [l.length, over([...l, ...places.map(q => [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2])])]; };
    for (let i = 0; i < spread; i++) for (let j = 0; j < spread; j++) { const x = (region.W - W / s) * (i + .37) / spread + (i * 7 + j * 3) % 5 * 9.3, y = (region.H - H / s) * (j + .61) / spread + (i * 5 + j) % 7 * 5.1; for (const [got, k] of [[own.got, ', own'], [file.got, '']]) { const [n, o] = there(got, x, y); r['names there' + k] += n; r['over there' + k] += o; } r.windows++; }
    rows.push(r);
  };
  const third = k => !!k && [...k].reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7) % 3 === 0, tick = (f, hide) => { opts.on = true; opts.hide = hide; done[G.game] = new Set(R.maps.flatMap(m => [...placed(m), ...mine(m).flat(), ...m.lk.map(l => l.k), ...m.ev.map(e => e.k)]).filter(f)); if (hide) gone = done[G.game]; };
  const states = {'tracker on': () => tick(() => false, false), 'a third ticked': () => tick(third, false), 'a third ticked and hidden': () => tick(third, true), 'without interiors': () => { R.maps = R.maps.filter(m => m.out); R.inside = false; }, 'a save made in a town': () => { const m = R.maps.find(m => m.out && m.m.length > 4); savedAt = () => [m, 5, 5]; }};
  try {
    Object.assign(opts, layersTo(true), {names: true, inside: true, on: false, hide: false, hb: false}); setMode(); if (!region.inside) throw new Error('interiors are off'); if (only !== 'states') for (const s of steps) run(s, 'plain');
    if (only !== 'plain') for (const [name, set] of Object.entries(states)) { set(); fate = null; setMode(); R.turnOf++; for (const s of [steps.find(s => s * 16 >= 8), steps[steps.length >> 1]]) run(s, name); R.maps = region.maps; R.inside = true; [done[G.game], gone, savedAt] = was; Object.assign(opts, {on: false, hide: false}); setMode(); R.turnOf++; }
  } finally { G.arranged = A; Object.assign(opts, keep); [done[G.game], gone, savedAt] = was; fate = null; setMode(); for (const m of G.list) { tagStore2.delete(m.m); begun2.delete(m.m); } takenKept = []; }
  return {rows, worst: worst.sort((a, b) => b.bad - a.bad).slice(0, 15), letters: ink && (ink.font = font(100, 600), [9, 13].map(px => { ink.font = font(100, 600); const w = ink.measureText('Celadon Mansion').width; ink.font = font(px, 600); return +(ink.measureText('Celadon Mansion').width - w * px / 100).toFixed(3); }))};
}
function say(where, {rows, worst, letters}) {
  console.table(rows); console.log('furthest from the page\'s own:'); for (const q of worst.slice(0, 8)) console.log('  ', JSON.stringify(q)); console.log('letters: how much wider a word is than its size says, at 9 and 13 pixels:', letters);
  const sum = k => rows.reduce((s, q) => s + q[k], 0), n = sum('names'); ok(n > 100, `${where}: ${n} names of exits, ${sum('other place')} at another place, ${sum('missing')} missing, ${sum('more')} more than without the file`);
  ok(!sum('maps with fewer'), `${where}: no map has fewer names than the page finds by itself`, sum('maps with fewer') || undefined); ok(sum('over each other') <= sum('over each other, own') && sum('over there') <= sum('over there, own'), `${where}: no more names over each other, on the maps and in ${sum('windows')} windows with the names of places`, [sum('over each other, own'), sum('over each other'), sum('over there, own'), sum('over there')]);
}
const genOf = g => g === 'firered' ? 'gen3/frlg' : /gold|silver|crystal/.test(g) ? 'gen2' : 'gen1';
async function browser(eng, dev, game, more, route) {
  const L = require('./lib.js'), phone = dev === 'phone', s = await L.start(eng, phone, phone && +more || 3, 'index.html', +more || 1, undefined, true), p = s.page, gen = genOf(game); if (route) await p.route(/\/names-/, r => r.abort());
  await p.evaluate(([g, hd]) => { localStorage.setItem(/gold|silver|crystal/.test(g) ? 'gen2.ver' : 'kanto.ver', g); if (hd) localStorage.setItem('shinxmap.v1.options', JSON.stringify({hd: true})); }, [game, more === 'hd']); await p.goto(s.url.replace('index.html', gen + '/index.html')); await p.waitForFunction(() => window.kanto && kanto.game);
  if (gen !== 'gen3/frlg') { await p.evaluate(g => { if (G.game !== g) return setVersion(g); }, game); await p.waitForFunction(g => kanto.game.game === g, game); await p.evaluate(() => { if (typeof closeBubble === 'function') closeBubble(); }); } await p.evaluate(() => document.fonts.ready); if (!route) await p.waitForFunction(() => G.arranged, null, {timeout: 10000}).catch(() => {}); await p.sleep(1200); return s;
}
async function same() {
  const s = await browser(a, b, c, d === '-' ? '' : d), p = s.page, q = await p.evaluate(([phone, only]) => ({only, d: region.d, W: phone ? 375 : 1280, H: phone ? 629 : 800, spread: phone ? 8 : 5, there: !!G.arranged}), [b === 'phone', only]); ok(q.there, `the file is there; ${q.d} canvas pixels a CSS pixel`); if (!q.there) return s.end();
  await p.evaluate(`window.compareNames = ${compare}`); say(`${a} ${b} ${c}`, await p.evaluate(q => compareNames(q), q)); ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end();
}
/* real frames: how long draw() takes, and how long from one frame of the browser to the next, whatever it did meanwhile. Every town is new to the page, and it is touched soon after */
async function cost() {
  const times = [], slow = +d || 1;
  for (const without of [true, false]) {
    const s = await browser(a, b, c, '', without), p = s.page; await p.evaluate(require('./fades.js')); await p.evaluate(require('./labelzoom.js').setup); if (slow > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', {rate: slow});
    const r = await p.evaluate(async phone => {
      seen.off = true; const v = kanto.region, rest = t => new Promise(f => setTimeout(f, t)), out = {drag: [], zoom: []}, names = {drag: [], zoom: []}, gaps = {drag: [], zoom: []}; let last = 0, on = true; const tick = t => { if (last) gaps[kind].push(t - last); last = t; if (on) requestAnimationFrame(tick); }; let kind = 'drag', late = 0, frames = 0; const real = v.tagsNow; v.tagsNow = function () { const t = performance.now(), q = real.call(this); names[kind].push(performance.now() - t); frames++; if (q.late) late++; return q; };
      const towns = G.list.filter(m => m.out && isTown(m)).sort((a, b) => b.m.length - a.m.length).slice(0, 3);
      requestAnimationFrame(tick); for (const [i, m] of towns.entries()) {
        v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, (phone ? 1 : i % 2 ? 1 : .5) / v.d); await rest(60);
        for (const way of ['drag', 'button in', 'drag', 'button out', 'pinch in', 'pinch out', 'wheel out', 'drag']) { kind = way === 'drag' ? 'drag' : 'zoom'; const l = await film(v, way, 0); out[kind].push(...l.slice(1).map(f => f.ms)); await rest(40); }
      }
      on = false; delete v.tagsNow; return {there: !!G.arranged, out, gaps, names, late, frames};
    }, b === 'phone'); await s.end();
    ok(r.there === !without, without ? 'first without the file' : 'then with it'); const at = (l, q) => +l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, l.length * q | 0)].toFixed(1);
    for (const kind of ['drag', 'zoom']) times.push({file: without ? 'without' : 'with', kind, frames: r.out[kind].length, 'draw middle': at(r.out[kind], .5), 'draw slowest of 100': at(r.out[kind], .99), 'draw slowest': at(r.out[kind], 1), 'gap slowest of 100': at(r.gaps[kind], .99), 'gap slowest': at(r.gaps[kind], 1), 'arranging slowest of 100': at(r.names[kind], .99), 'arranging slowest': at(r.names[kind], 1), 'frames with names missing': `${r.late} of ${r.frames}`});
  }
  console.log(`${a} ${b} ${c}, ${slow} times slower, ms`); console.table(times); for (const i of [0, 1]) ok(times[i + 2]['arranging slowest of 100'] <= times[i]['arranging slowest of 100'] + .5, `${times[i].kind}: arranging takes no longer with the file`, [times[i]['arranging slowest of 100'], times[i + 2]['arranging slowest of 100']]);
}
function node() {
  process.env.SITE = process.env.SITE || require('path').join(__dirname, '../site'); const {open, FILES} = require('../names_build.js'), {run} = open(a), r = +b || 1.5, f = Object.keys(FILES).find(k => FILES[k].includes(a)), phone = [1.125, 1.3125, 1.5].includes(r);
  run(`{ const {c, text, rows, games} = JSON.parse(readFile('${genOf(a)}/data/${f}.json')); G.arranged = {c, text, runs: rows, of: games['${a}'], rows: {}, at: new Map()}; }`); say(`node ${a} ${r}`, run(`(${compare})(${JSON.stringify({d: r, W: r === 1.125 ? 500 : r === 1.3125 ? 412 : phone ? 375 : 1280, H: r === 1.125 ? 839 : phone ? 629 : 800, spread: 4, only: c || null})})`));
}
(async () => { if (part === 'node') node(); else if (part === 'cost') await cost(); else await same(); done(); })().catch(e => { console.log('FAIL ' + (e.stack || e)); process.exit(1); });
