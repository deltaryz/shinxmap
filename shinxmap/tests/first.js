// First paint: how long until the region is drawn, and is it really drawn? node first.js [engine]
const {start, ok, done} = require('./lib');
(async () => { const e = process.argv[2] || 'chromium';
  for (const at of ['gen1/index.html', 'gen2/index.html']) { const s = await start(e, true, 3, at);
    const r = await s.page.evaluate(async () => { const v = kanto.region, lit = () => { const d = v.ctx.getImageData(0, 0, v.c.width, v.c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return n / (d.length / 388); };
      const t = performance.now(); let l = lit(); while (l < .03 && performance.now() - t < 6000) { await new Promise(f => setTimeout(f, 50)); l = lit(); } const wait = performance.now() - t;
      const u = performance.now(); v.draw(u); return {lit: +l.toFixed(3), wait: Math.round(wait), redraw: Math.round(performance.now() - u), s: v.s, x: v.x, y: v.y, W: v.W, H: v.H, w: v.w, h: v.h, maps: v.maps.length}; });
    ok(r.lit >= .03, at + ' region is drawn on load', r); ok(!s.errors.length, 'no console errors', s.errors); await s.shot(`${e}_first_${at.slice(0, 4)}`); await s.end(); }
  done(); })().catch(e => { console.error(e); process.exit(1); });
