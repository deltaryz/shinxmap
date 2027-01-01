// A large touch screen: more tiles lie in its window than on a phone. After one step in and back out, a drag over the same ground has to come out of finished tiles, not paint the whole map in every frame (delta's iPad, 2.19.76: 15 frames a second).
//   node tests/ipad.js webkit|chromium [gold|silver|crystal|red]      SITE=folder: another build
const L = require('./lib.js'), {ok, done} = require('./lib_ok.js'), [eng = 'webkit', game = 'gold'] = process.argv.slice(2);
(async () => {
  const big = {screen: {width: 1180, height: 820}, viewport: {width: 1180, height: 712}}, s = await L.start(eng, big, 2, (/red|blue|yellow/.test(game) ? 'gen1' : 'gen2') + '/index.html', 1, undefined, true), p = s.page;
  await p.evaluate(g => { setVersion(g); setOpt({hd: true}); region.resize(region.w, region.h); }, game); await p.waitForFunction(g => kanto.game.game === g, game); await p.sleep(1000);
  await p.evaluate(() => { const v = region, n = window.T = {on: false, frames: 0, whole: 0, made: 0, work: []}, draw = View.prototype.paint, make = View.prototype.tileStep; let inPart = 0;
    View.prototype.paint = function (...a) { if (n.on && this === v) n.whole++; return draw.apply(this, a); };
    View.prototype.tileStep = function (i, j, key) { const had = this.making, r = make.apply(this, [i, j, key]); if (n.on && r !== had) n.made++; return r; };
    { const f = View.prototype.draw; View.prototype.draw = function (...a) { const t = performance.now(), r = f.apply(this, a); if (n.on && this === v) n.work.push(performance.now() - t); return r; }; }
    T.look = () => { const tiles = [...chunks.keys()].filter(k => k.startsWith('tile|')).length, l = v.hold ? v.tilesIn(0, 0, 0, 0) : []; return {cell: CELL * v.s, d: v.d, anim: !!v.anim, tiles, seen: l.length, lacking: l.filter(q => !chunks.has(`tile|${q[0]}|${q[1]}`)).length, store: +(chunkPx / 1e6).toFixed(1), max: CACHE_PX / 1e6, mv: !!(v.hold && v.hold.mv)}; };
    T.drag = async (dx, dy, steps) => { const b = v.c.getBoundingClientRect(), f = (t, x, y) => v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + x, clientY: b.top + y})), raf = () => new Promise(r => requestAnimationFrame(r)); let x = v.w / 2 - dx * steps / 4, y = v.h / 2 - dy * steps / 4, was = performance.now(); const gaps = []; Object.assign(n, {on: true, whole: 0, made: 0, work: []}); f('pointerdown', x, y);
      for (let i = 0; i < steps; i++) { const q = i < steps / 2 ? 1 : -1; f('pointermove', x += q * dx, y += q * dy); await raf(); const t = performance.now(); gaps.push(t - was); was = t; } f('pointerup', x, y); n.on = false; n.cpu = v.cpu; gaps.sort((a, b) => a - b); return {frames: steps, whole: n.whole, made: n.made, draw: +n.work.sort((a, b) => a - b)[n.work.length >> 1].toFixed(1), gap: +gaps[steps >> 1].toFixed(1), most: +gaps[steps - 1].toFixed(1)}; }; });
  const town = /red|blue|yellow/.test(game) ? 'Saffron City' : 'Goldenrod City';
  await p.evaluate(t => { const m = G.list.find(m => m.out && m.n === t); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .25); }, town); await p.sleep(2500);
  const say = async name => { const a = await p.evaluate(() => T.look()), r = await p.evaluate(() => T.drag(5, 3, 120)), b = await p.evaluate(() => T.look()); return {name, ...r, before: a, after: b}; };
  const one = await say('before the zoom'); const step = async q => { await p.locator(`[data-z=${q > 0 ? 'in' : 'out'}]:visible`).first().click(); await p.sleep(2500); };
  await step(1); const near = await say('a step closer'); await step(-1); const two = await say('back out');
  for (const r of [one, two]) ok(r.whole <= 12, `${game}: ${r.name}: ${r.whole} of ${r.frames} frames painted whole, ${r.made} tiles made, ${r.gap} ms a frame`, r);
  console.log(`  a step closer, for information: ${near.whole} of ${near.frames} painted whole`);
  ok(two.before.tiles >= two.before.seen && !two.before.lacking, '  at rest all tiles of the window are there', two.before); ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
