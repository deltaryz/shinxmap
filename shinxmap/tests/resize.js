// A window that changes its size never shows an empty map: what the canvases hold is looked at right after the page's own ResizeObserver, which is what the browser shows next.
// node tests/resize.js webkit|chromium phone|desktop GEN
const {ok, done} = require('./lib_ok.js'), L = require('./lib.js'), [eng = 'chromium', kind = 'desktop', gen = 'gen1'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, kind !== 'desktop', 3, gen + '/index.html'), js = s.page.evaluate.bind(s.page), pw = s.page, size = await js(() => [innerWidth, innerHeight]);
  await js(() => {
    window.R = {n: 0, bare: 0, draws: 0};
    const empty = v => { const {width: w, height: h} = v.c, x = v.c.getContext('2d'); let n = 0; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) n += x.getImageData(w * i >> 3, h * j >> 3, 1, 1).data.slice(0, 3).some(q => q > 0); return !n; };
    for (const v of [region, local]) { const d = v.draw; v.draw = function (...a) { R.draws++; return d.apply(this, a); }; }
    new ResizeObserver(() => { R.n++; if (empty(region) && !(region.o.hidden && region.o.hidden()) || cur && empty(local)) R.bare++; }).observe(document.getElementById('region'));
  });
  const wait = ms => new Promise(f => setTimeout(f, ms));
  const drag = async what => {
    await wait(500); await js(() => { R.n = R.bare = R.draws = 0; });
    for (let i = 1; i <= 24; i++) { await pw.setViewportSize({width: size[0] - 6 * i, height: size[1] - 4 * i}); await wait(30); }
    await wait(300); const r = await js(() => R); ok(r.n >= 8 && !r.bare, `${what}: ${r.bare} of ${r.n} steps left a canvas empty, ${r.draws} drawings`);
    await pw.setViewportSize({width: size[0], height: size[1]}); await wait(300);
    const q = await js(() => [region.w === document.getElementById('region').clientWidth, !region.bare, !region.anim]); ok(q.every(Boolean), `${what}: back at the old size ${q}`);
  };
  await drag('overworld'); await js(() => { const k = G.list.find(m => m.n === 'Celadon City' || m.n === 'Goldenrod City'); openMap(k.id, null, false); }); await drag('a map open');
  done();
})().catch(e => { console.error(e); process.exit(1); });
