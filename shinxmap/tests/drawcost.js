// Where the time of a frame of the overworld goes: draw() part by part, while dragging and zooming around the three largest towns, as `cost` of arranged.js does it. A report, it changes nothing on the page and fails only if nothing was measured.
// node tests/drawcost.js ENGINE phone|desktop GAME [SLOWER]     in a browser, real frames; SLOWER: 4 or 6 times, Chromium only. SITE=folder: another build. DPR=3 (phone; 2.625), DESK=1 (desktop), HD=1 "Use retina resolution"; TRY=...: what the ways out would save, see tries() below; OWN=1: without the names arranged beforehand
// node tests/drawcost.js node phone|desktop GAME                the same without a browser, on real canvases of @napi-rs/canvas (NODE_PATH): the script's share is right; the drawing calls are only noted down and carried out after each frame, timed by themselves, on the processor
// The clock of a browser is coarse (WebKit 1 ms, Chromium 0.1): one frame is off by that, sums over many are right, as every reading ends one part and begins the next.
const [eng = 'webkit', dev = 'phone', game = 'red', slower] = process.argv.slice(2), phone = dev === 'phone', {ok, done} = require('./lib_ok.js');

/* runs in the page. Every part has its own time only, without that of the parts it calls */
function probe() {
  const stack = [], frames = [], idle = {}; let cur = null, last = 0, count = null, inTile = 0;
  const turn = () => { const t = performance.now(), top = stack[stack.length - 1]; if (cur && top) cur[top] = (cur[top] || 0) + t - last; last = t; return t; };
  const wrap = (f, name, note) => function (...a) {
    if (!cur) { if (!note) return f.apply(this, a); const t = performance.now(); if (note === 'tile') inTile++; try { return f.apply(this, a); } finally { if (note === 'tile') inTile--; if (!inTile) (idle[name] ||= []).push(performance.now() - t); } }
    turn(); stack.push(name); if (note) { if (!chunks.has(note === 'tile' ? tileKey(...a) : note === 'chunk' ? chunkKey(...a) : worldKey(...a))) count[note] = (count[note] || 0) + 1; } try { return f.apply(this, a); } finally { turn(); stack.pop(); }
  };
  const P = View.prototype, m = (k, name, note) => { P[k] = wrap(P[k], name, note); };
  { const real = P.paint; P.paint = function (ctx, ox = 0, oy = 0) { if (cur && !ox && this.tiling()) count.whole = 1; return real.call(this, ctx, ox, oy); }; }
  m('tagsNow', 'names: arranging'); m('onTiles', 'finished tiles onto the canvas'); m('tile', 'a new tile: rest', 'tile'); m('slab', 'ground: a tile\'s pixels'); m('ground', 'ground: copying'); m('sky', 'ground: background'); m('things', 'exits: markers'); m('ahead', 'planning ahead'); m('tilesIn', 'which tiles'); m('drawGlow', 'glow'); if (P.inSight) m('inSight', 'moving tiles'); if (P.beat) m('beat', 'moving tiles'); m('patch', 'a step of the moving tiles', 'patch');
  const g = {placesTaken: 'names: arranging', heldPlaces: 'names: which places', placeNames: 'names: which places', wordsHere: 'names: where they are now', slideNames: 'names: sliding', fadeNames: 'names: fading', drawWords: 'names: drawing', drawPlace: 'names: drawing', drawSaved: 'other', drawFocus: 'other', drawHot: 'other', trimChunks: 'dropping old canvases', drawInside: 'lines and frames of interiors', drawInsets: 'lines and frames of interiors', drawAll: 'overlay: dots, frames, signs'};
  const wrapped = window.partsOf = {}; for (const [k, name] of Object.entries(g)) wrapped[k] = [name]; wrapped.chunk = ['ground: making chunks', 'chunk']; wrapped.world = ['ground: making chunks', 'world'];
  window.wrapPart = wrap;
  for (const v of [region]) for (const k of ['pad', 'over', 'moved']) if (v.o[k]) v.o[k] = wrap(v.o[k], k === 'pad' ? 'height of the bar (asks the layout)' : k === 'over' ? 'ring at an opened map' : 'after a move (writes a style)');
  const draw = P.draw; P.draw = function (now, ...a) {
    if (this !== region || cur) return draw.call(this, now, ...a); cur = {}; count = {}; stack.length = 0; stack.push('other'); const t = last = performance.now(); try { return draw.call(this, now, ...a); } finally { const e = turn(); frames.push({now, ms: e - t, parts: cur, count, s: this.s}); cur = null; }
  };
  window.partFrames = frames; window.partIdle = idle;
}
/* functions of a script can only be replaced by their names */
const hook = `(() => { for (const k in partsOf) if (typeof window[k] === 'function') { window.fnNow = wrapPart(window[k], ...partsOf[k]); (0, eval)(k + ' = fnNow'); } })()`;
/* TRY=a,b: ways out, tried on the running page only: what they would save, not how they would be built.
   bar: the height of the top bar is kept; lines: no lines between interiors; bare: neither dots nor lines in frames that paint the whole view, for as long as tiles are missing; one: at most one new tile in a frame, the others are a hole in the picture until the next. These two look wrong, they only say what is to be gained.
   few: two missing tiles are enough to paint the whole view instead, now it takes four; warm: the shrunk blocks of all tilesets and what moves on all maps are worked out before; size: names of places in whole pixels while the scale changes */
function tries(list) {
  const P = View.prototype;
  if (list.includes('bar')) { const h = region.o.pad(); region.o.pad = () => h; }
  if (list.includes('lines')) setOpt({lines: false});
  if (list.includes('bare')) { const real = P.paint; P.paint = function (ctx, ox = 0, oy = 0) { if (ox || !this.o.region || !this.tiling()) return real.call(this, ctx, ox, oy); const was = this.things; this.things = () => {}; try { return real.call(this, ctx, ox, oy); } finally { delete this.things; } }; }
  if (list.includes('few')) { const src = P.onTiles.toString(); if (!src.includes('.length > 3)')) throw new Error('few'); P.onTiles = (0, eval)('(function ' + src.replace('.length > 3)', '.length > 1)') + ')'); }
  if (list.includes('warm')) for (const m of region.maps) { for (const level of [1, 2]) blockPixels(m.t, palKey(m), level); motion(m, 0); }
  if (list.includes('size')) { const real = placeSize; placeSize = (...a) => Math.round(real(...a)); }
  if (list.includes('one')) { const real = P.onTiles, tile = P.tile, blank = document.createElement('canvas'); blank.width = blank.height = 256; blank.glow = []; let inside = false, made = 0; P.onTiles = function (k) { inside = true; made = 0; try { return real.call(this, k); } finally { inside = false; } }; P.tile = function (i, j) { if (inside && !chunks.has(tileKey(i, j)) && made++) { this.q || this.dirty(true); return blank; } return tile.call(this, i, j); }; }
}
/* parts by gesture: over all frames and over the slowest of them */
function report(where, all, idle) {
  const at = (l, q) => { const s = l.slice().sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, s.length * q | 0)].toFixed(1) : 0; }, mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
  const kindOf = f => f.count.whole ? 'the whole view painted' : f.count.tile ? `${f.count.tile} new tile${f.count.tile > 1 ? 's' : ''}` : f.count.chunk || f.count.world ? 'new chunks' : 'only finished pieces';
  for (const way of ['drag', 'zoom']) {
    const l = all.filter(f => (f.way === 'drag') === (way === 'drag')); if (!l.length) continue; const slow = l.slice().sort((a, b) => b.ms - a.ms).slice(0, Math.max(5, Math.ceil(l.length * .05))), names = [...new Set(l.flatMap(f => Object.keys(f.parts)))];
    console.log(`\n${where}, ${way}: ${l.length} frames, draw() middle ${at(l.map(f => f.ms), .5)}, of 20 the slowest ${at(l.map(f => f.ms), .95)}, of 100 ${at(l.map(f => f.ms), .99)}, slowest ${at(l.map(f => f.ms), 1)} ms; to the next frame: of 100 the slowest ${at(l.map(f => f.gap || 0), .99)}, slowest ${at(l.map(f => f.gap || 0), 1)}`);
    console.table(names.map(n => ({part: n, 'all frames, mean': +mean(l.map(f => f.parts[n] || 0)).toFixed(2), [`the slowest ${slow.length}, mean`]: +mean(slow.map(f => f.parts[n] || 0)).toFixed(2), 'of 100 the slowest': at(l.map(f => f.parts[n] || 0), .99), slowest: at(l.map(f => f.parts[n] || 0), 1)})).sort((a, b) => Object.values(b)[2] - Object.values(a)[2]).filter(r => Object.values(r)[2] >= .05 || r.slowest >= 1));
    const by = new Map(); for (const f of l) by.set(kindOf(f), [...(by.get(kindOf(f)) || []), f]); console.table([...by].map(([k, q]) => ({frames: k, how_many: q.length, 'among the slowest': q.filter(f => slow.includes(f)).length, middle: at(q.map(f => f.ms), .5), slowest: at(q.map(f => f.ms), 1)})).sort((a, b) => b.middle - a.middle));
    for (const f of slow.slice(0, 6)) console.log(`   ${f.ms.toFixed(1)} ms, ${f.way}, frame ${f.nr}, ${(f.s * 16).toFixed(1)} px a tile, ${kindOf(f)}: ${Object.entries(f.parts).filter(q => q[0][0] !== '(').sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, t]) => `${k} ${t.toFixed(1)}`).join(', ')}`);
  }
  console.log('\nbetween frames, ms for one piece (a frame can come late behind it):'); console.table(Object.entries(idle).map(([k, l]) => ({piece: k, how_many: l.length, middle: at(l, .5), 'of 100 the slowest': at(l, .99), slowest: at(l, 1)})));
  ok(all.length > 50, `${where}: ${all.length} frames measured`);
}
const genOf = g => g === 'firered' ? 'gen3/frlg' : /gold|silver|crystal/.test(g) ? 'gen2' : 'gen1', TRY = (process.env.TRY || '').split(',').filter(Boolean);
async function browser() {
  const L = require('./lib.js'), gen = genOf(game), s = await L.start(eng, phone, +process.env.DPR || 3, 'index.html', +process.env.DESK || 1, undefined, true), p = s.page; if (process.env.OWN) await p.route(/\/names-/, r => r.abort());
  await p.evaluate(([g, hd]) => { localStorage.setItem(/gold|silver|crystal/.test(g) ? 'gen2.ver' : 'kanto.ver', g); if (hd) localStorage.setItem('shinxmap.v1.options', JSON.stringify({hd: true})); }, [game, !!process.env.HD]); await p.goto(s.url.replace('index.html', gen + '/index.html')); await p.waitForFunction(() => window.kanto && kanto.game);
  if (gen !== 'gen3/frlg') { await p.evaluate(g => { if (G.game !== g) return setVersion(g); }, game); await p.waitForFunction(g => kanto.game.game === g, game); await p.evaluate(() => { if (typeof closeBubble === 'function') closeBubble(); }); }
  await p.evaluate(() => document.fonts.ready); if (!process.env.OWN) await p.waitForFunction(() => G.arranged, null, {timeout: 10000}).catch(() => {}); await p.sleep(1200);
  await p.evaluate(require('./fades.js')); await p.evaluate(require('./labelzoom.js').setup); await p.evaluate(tries, TRY); await p.evaluate(probe); await p.evaluate(hook); if (+slower > 1) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', {rate: +slower});
  const r = await p.evaluate(async phone => {
    seen.off = true; const v = kanto.region, rest = t => new Promise(f => setTimeout(f, t)), all = [], towns = G.list.filter(m => m.out && isTown(m)).sort((a, b) => b.m.length - a.m.length).slice(0, 3);
    for (const [i, m] of towns.entries()) {
      v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, (phone ? 1 : i % 2 ? 1 : .5) / v.d); await rest(60);
      for (const way of ['drag', 'button in', 'drag', 'button out', 'pinch in', 'pinch out', 'wheel out', 'drag']) { partFrames.length = 0; await film(v, way, 0); const l = partFrames.splice(0); all.push(...l.map((f, i) => ({...f, way, nr: i, gap: l[i + 1] ? l[i + 1].now - f.now : 0})).slice(1)); await rest(40); }
    }
    return {all, idle: partIdle, d: v.d, W: v.w, H: v.h};
  }, phone); await s.end();
  report(`${eng} ${dev} ${game}${+slower > 1 ? `, ${slower} times slower` : ''}${TRY.length ? `, tried: ${TRY}` : ''} (${r.W} x ${r.H}, ${r.d} canvas pixels a CSS pixel)`, r.all, r.idle); ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3));
}
/* frames and timers one after the other on a clock that goes on by what they really took, 1/60 s a frame at least */
async function node() {
  process.env.SITE = process.env.SITE || require('path').join(__dirname, '../site'); const gen = genOf(game), p = require('./loops_px.js').paint(process.env.SITE, gen), {run} = p, W = phone ? 375 : 1280, H = phone ? 629 : 800, d = phone ? 1.5 : 1;
  let clock = 0, jobs = [], asked = [], id = 0; p.game(game); await new Promise(r => setTimeout(r, 300));
  const v = p.world(run('G').list.find(m => m.out && run('isTown')(m)).n, W, H, d, phone ? 1 : .5, true, false), {FILES} = require('../names_build.js'), f = Object.keys(FILES).find(k => FILES[k].includes(game)), file = require('path').join(process.env.SITE, gen, 'data', f + '.json');
  if (!process.env.OWN && require('fs').existsSync(file)) { p.box({namesNow: JSON.parse(require('fs').readFileSync(file))}); run(`{ const {c, text, rows, games} = namesNow; G.arranged = {c, text, runs: rows, of: games['${game}'], rows: {}, at: new Map()}; }`); } else run('G.arranged = null');
  v.o.pad = () => [0, 0, 0, 0]; delete v.pad; delete v.moving; run('beats').held = null;      // the water moves, as on the page
  p.box({setTimeout: (f, t = 0) => { jobs.push({id: ++id, at: clock + t, f}); return id; }, clearTimeout: i => { jobs = jobs.filter(j => j.id !== i); }, requestAnimationFrame: f => { asked.push(f); return 1; }}); run('opts = {...opts, ...layersTo(true), names: true, inside: true}');
  p.box({TRY}); run(`(${tries})(TRY)`); run(`(${probe})()`); run(hook); const all = [], out = run('partFrames'), t = run('performance'); clock = t.now();
  const next = way => { const l = asked, n = out.length; asked = []; const t0 = t.now(); for (const f of l) f(clock); const took = t.now() - t0; if (out.length > n) { const t1 = t.now(); v.ctx.getImageData(0, 0, 1, 1); out[out.length - 1].parts['(after draw(): Skia carries the drawing calls out)'] = t.now() - t1; }      // or it would do so for hundreds of frames at once, inside of any part
    const end = clock + Math.max(1000 / 60, took + 2); clock += took; for (;;) { jobs.sort((a, b) => a.at - b.at); if (!jobs.length || jobs[0].at > end || clock > end) break; const j = jobs.shift(); clock = Math.max(clock, j.at); const t1 = t.now(); j.f(); clock += t.now() - t1; } clock = Math.max(clock, end); return l.length; };
  const towns = run('G').list.filter(m => m.out && run('isTown')(m)).sort((a, b) => b.m.length - a.m.length).slice(0, 3);
  for (const [i, m] of towns.entries()) {
    v.q = false; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, (phone ? 1 : i % 2 ? 1 : .5) / d); for (let n = 0; n < 4; n++) next();
    for (const way of ['drag', 'button in', 'drag', 'button out', 'button in', 'button out', 'button out', 'drag']) {
      out.length = 0;
      if (way === 'drag') { v.pts.set(1, {}); for (let n = 0; n < 60; n++) { v.x += (n < 40 ? 1 : -1) * W / 60 / v.s; v.y += H / 70 / v.s; v.clamp(); v.dirty(true); next(); } v.pts.clear(); } else { v.button(way.slice(7)); }
      for (let n = 0, calm = 0; n < 200 && calm < 3; n++) calm = next() ? 0 : calm + 1; const l = out.splice(0); all.push(...l.map((f, i) => ({...f, way, nr: i, gap: l[i + 1] ? l[i + 1].now - f.now : 0})).slice(1));
    }
  }
  report(`node ${dev} ${game}${TRY.length ? `, tried: ${TRY}` : ''} (${W} x ${H}, ${d} canvas pixels a CSS pixel)`, all, run('partIdle'));
}
(eng === 'node' ? node() : browser()).then(done).catch(e => { console.log('FAIL ' + (e.stack || e)); process.exit(1); });
