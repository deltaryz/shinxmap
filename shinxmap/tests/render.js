// Where the time goes when a map is drawn: render.js webkit|chromium phone|desktop gen1|gen2 [OUT.json]    (SITE=folder for another build)
// Reading the data, building block pixels and chunks, a first and a repeated draw at every zoom step, memory. Every time includes the painting itself:
// one pixel is read back. Medians in ms, on a machine without a graphics card: compare two builds on the same machine, these are not phone times.
const L = require('./lib.js'), fs = require('fs'), [eng, dev, gen, out] = process.argv.slice(2);
(async () => {
  const phone = dev === 'phone', s = await L.start(eng, phone, 3, gen + '/index.html'), p = s.page;
  if (!phone) { await p.setViewportSize({width: 2560, height: 1300}); await p.sleep(500); }
  const file = gen === 'gen1' ? 'y' : 'c', game = gen === 'gen1' ? 'yellow' : 'crystal';
  await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), game); await p.waitForFunction(g => kanto.game.game === g, game); await p.waitForTimeout(500);
  const r = await p.evaluate(async file => {
    const rows = {}, mid = l => { l.sort((a, b) => a - b); return [+l[l.length >> 1].toFixed(2), +l[l.length - 1].toFixed(2)]; };
    const time = (name, n, before, f) => { const l = []; for (let i = 0; i < n; i++) { before && before(); const t = performance.now(); f(); l.push(performance.now() - t); } rows[name] = mid(l); };
    const rest = () => new Promise(f => setTimeout(f, 30)), v = region, flush = () => v.ctx.getImageData(0, 0, 1, 1);
    const empty = () => { for (const c of chunks.values()) c.width = c.height = 0; chunks.clear(); chunkPx = 0; }, forget = () => { empty(); for (const t of Object.values(G.tilesets)) t.lv = {}; };
    const text = await (await fetch(`data/${file}.json`)).text(); let d;
    time('data: JSON.parse', 9, null, () => JSON.parse(text)); await rest();
    time('data: prepare', 9, () => { d = JSON.parse(text); }, () => prepare(d)); await rest();
    const mem = {};
    for (const k of [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 3]) {
      if (Math.abs(v.snapped(k / v.d) * v.d - k) > 1e-6) continue;
      v.stop(); v.center(v.W * .45, v.H * .4, k / v.d); v.pulse = null; const now = performance.now(), n = k < 1 ? '1/' + 1 / k : k, draw = () => { v.draw(now); flush(); };
      time(`step ${n}: all cold`, 7, forget, draw); await rest();
      time(`step ${n}: chunks cold`, 7, empty, draw); await rest();
      mem[n] = [chunks.size, +(chunkPx * 4 / 1e6).toFixed(1)];
      time(`step ${n}: repeated`, 25, null, draw); await rest();
      time(`step ${n}: overlay only`, 25, null, () => { v.ctx.setTransform(v.d, 0, 0, v.d, 0, 0); v.glow = []; drawRegionThings(v, v.ctx); drawNames(v, v.ctx); flush(); }); await rest();
    }
    forget(); const big = G.list.filter(m => m.rx === undefined).sort((a, b) => b.pw * b.ph - a.pw * a.ph)[0]; kanto.open(big.id); await new Promise(f => setTimeout(f, 400));
    const w = local; w.pulse = null; time('largest inside map: all cold', 7, forget, () => { w.draw(performance.now()); w.ctx.getImageData(0, 0, 1, 1); });
    time('largest inside map: repeated', 25, null, () => { w.draw(performance.now()); w.ctx.getImageData(0, 0, 1, 1); });
    return {rows, mem, canvas: region.c.width + 'x' + region.c.height};
  }, file);
  // a visit from nothing: until the first frame with the map on it
  const first = []; for (let i = 0; i < 5; i++) { const q = await p.context().newPage(); await q.addInitScript(() => { const t = setInterval(() => { try { if (region.maps.length && chunks.size && !region.q) { window.firstMap = performance.now(); clearInterval(t); } } catch (e) { /* not loaded yet */ } }, 1); }); await q.goto(s.url); await q.waitForFunction(() => window.firstMap); first.push(await q.evaluate(() => firstMap)); await q.close(); }
  first.sort((a, b) => a - b); r.rows['page: until the map is drawn'] = [Math.round(first[2]), Math.round(first[4])];
  console.log(`${eng} ${dev} ${gen}, canvas ${r.canvas}`); for (const [k, [a, b]] of Object.entries(r.rows)) console.log(k.padEnd(34), String(a).padStart(8), String(b).padStart(8));
  console.log('chunks and MB:', JSON.stringify(r.mem)); if (out) fs.writeFileSync(out, JSON.stringify(r));
  L.ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
