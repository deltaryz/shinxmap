// What the moving tiles cost: animperf.js webkit|chromium phone|desktop gen1|gen2 [OUT.json]. The map full of water (Route 20, Route 41), open and on the overworld at 1:1, 2:1 and 1:2:
// at rest, panning and pinching, 3 s each. Printed per line: frames a second, median, 95th percentile and worst time between two frames, script ms a second for drawing, how often something was drawn.
// Also runs on a build from before the moving tiles (SITE=folder), for before and after. Compare on one machine only; these are no phone speeds. No PASS or FAIL but for script errors.
const L = require('./lib.js'), fs = require('fs'), [eng, form, gen, out] = process.argv.slice(2), G1 = gen === 'gen1', phone = form === 'phone';
(async () => {
  const s = await L.start(eng, phone, phone ? 3 : 1, gen + '/index.html', 1, undefined, true), p = s.page, rows = [], game = G1 ? 'yellow' : 'crystal', wet = G1 ? 'Route 20' : 'Route 41', calm = () => p.waitForFunction(() => kanto.idle, undefined, {timeout: 20000});
  if (!phone) await p.setViewportSize({width: 1920, height: 1080}); await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), game); await p.waitForFunction(g => kanto.game && kanto.game.game === g, game); await calm();
  await p.evaluate(() => {
    window.__go = async (n, kind, ms) => {
      const v = kanto[n], P = View.prototype, real = {}, c = v.c, b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, R = Math.min(b.width, b.height), gap = []; let js = 0, drawn = 0, deep = 0;
      for (const k of ['draw', 'patch']) if (P[k]) { real[k] = P[k]; P[k] = function (...a) { const t = performance.now(); deep++; try { return real[k].apply(this, a); } finally { if (!--deep) { js += performance.now() - t; drawn++; } } }; }
      const fire = (t, i, x, y) => c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 40 + i, pointerType: 'touch', isPrimary: !i, clientX: x, clientY: y})), raf = () => new Promise(f => requestAnimationFrame(f));
      const at = t => { const a = t / 1500 * Math.PI * 2; return kind === 'pan' ? [[cx + Math.sin(a) * R * .35, cy + Math.sin(a * .7) * R * .35]] : kind === 'pinch' ? [-1, 1].map(q => [cx + q * R * (.2 + .06 * Math.sin(a)), cy]) : []; };
      const t0 = performance.now(); let last = t0; at(0).forEach((q, i) => fire('pointerdown', i, ...q));
      while (last - t0 < ms) { await raf(); const t = performance.now(); gap.push(t - last); last = t; at(t - t0).forEach((q, i) => fire('pointermove', i, ...q)); }
      at(last - t0).forEach((q, i) => fire('pointercancel', i, ...q)); Object.assign(P, real); gap.sort((a, b) => a - b); const r = x => Math.round(x * 10) / 10, sec = (last - t0) / 1000;
      return {fps: r(gap.length / sec), median: r(gap[gap.length >> 1]), p95: r(gap[gap.length * .95 | 0]), worst: r(gap[gap.length - 1]), script: r(js / sec), drawn: r(drawn / sec)};
    };
  });
  console.log('view | gesture | frames/s | median ms | 95% ms | worst ms | script ms/s | drawn/s');
  const measure = async (n, name, place) => { for (const kind of ['rest', 'pan', 'pinch']) { await place(); await calm(); await p.sleep(2500); const r = await p.evaluate(([n, k]) => __go(n, k, 3000), [n, kind]); rows.push({view: name, kind, ...r}); console.log([name, kind, ...Object.values(r)].join(' | ')); } };
  for (const k of [1, 2, .5]) await measure('region', `overworld ${k}`, () => p.evaluate(([n, k]) => { const m = G.list.find(q => q.n === n); region.stop(); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / region.d); region.pulse = null; }, [wet, k]));
  await p.evaluate(n => kanto.open(G.list.find(q => q.n === n).id), wet); await calm(); await p.sleep(1000);
  const own = await p.evaluate(() => local.view()); await measure('local', `${wet}, as it opens`, () => p.evaluate(v => { local.stop(); local.center(...v); local.pulse = null; }, own));
  L.ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); if (out) fs.writeFileSync(out, JSON.stringify(rows)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
