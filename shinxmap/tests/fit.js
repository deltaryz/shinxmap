// The Fit button on a phone shows the whole overworld, also where that is smaller than the smallest zoom step (Gen 2: 1/16). fit.js webkit|chromium
const L = require('./lib.js'), {ok} = L, eng = process.argv[2] || 'webkit';
(async () => {
  for (const gen of ['gen1', 'gen2']) {
    const s = await L.start(eng, true, 3, gen + '/index.html'), p = s.page, click = z => p.evaluate(z => document.querySelector(`#regionZoom [data-z=${z}]`).click(), z), rest = async () => { await p.waitForFunction(() => kanto.idle); return p.evaluate(() => { const v = kanto.region, [t] = v.pad(); return {k: v.s * v.d, in: v.x <= v.X0 + 1e-6 && (v.x + v.w / v.s) >= v.X0 + v.W - 1e-6 && v.y + t / v.s <= v.Y0 + 1e-6 && v.y + v.h / v.s >= v.Y0 + v.H - 1e-6}; }); };
    await click('fit'); const a = await rest(); ok(a.in, `${gen}: Fit shows the whole overworld`, a);
    if (a.k < 1 / 16) { await click('out'); const b = await rest(); ok(b.in && b.k === a.k, `${gen}: minus does nothing there`, b); }
    await click('in'); const c = await rest(); ok(a.k < 1 / 16 ? c.k === 1 / 16 : c.k > a.k, `${gen}: plus goes to the next step`, c.k);
    await click('fit'); await rest(); await p.setViewportSize({width: 629, height: 375}); await p.waitForTimeout(200); const d = await rest(); ok(d.in, `${gen}: still fits after turning the phone`, d);
    ok(!s.errors.length, `${gen}: no script errors`, s.errors); await s.end();
  }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
