// What the interiors cost: insidecost.js webkit|chromium gen1|gen2 OLD_SITE [visits=5] [OUT.json]
// Phone size, everything shown (the default), at the same places of the outdoor world, one after the other: OLD_SITE, this build, this build with the interiors off.
// load: ms until the first frame with the map on it. pan and zoom: ms per frame, the pointer event and the drawing, in Chromium painting included (one pixel is read back);
// gap: ms from one frame to the next. Median and 95%. Not phone times: they only compare builds on one machine.
const L = require('./lib.js'), fs = require('fs'), path = require('path'), [eng, gen, old, visits = 5, out] = process.argv.slice(2), site = process.env.SITE || path.join(__dirname, '../site');
const mid = (l, q = .5) => +l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))].toFixed(1);
(async () => {
  const builds = [['old', old, {}], ['on', site, {rooms: true}], ['off', site, {rooms: false}]], all = {};
  const srv = process.env.BROWSER_WS ? null : await require('playwright')[eng].launchServer(); if (srv) process.env.BROWSER_WS = srv.wsEndpoint();      // one browser for all
  for (const [name] of builds) all[name] = {};
  const add = (n, k, l) => (all[n][k] = all[n][k] || []).push(...l);
  for (let round = 0; round < 3; round++) for (const [name, dir, o] of builds) {      // one page at a time: the sandbox has 256 threads
    const s = await L.start(eng, true, 3, gen + '/index.html', 1, dir); await s.page.evaluate(o => localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)), o);
    await s.page.addInitScript(() => { const t = setInterval(() => { try { if (region.maps.length && chunks.size && !region.q) { region.ctx.getImageData(0, 0, 1, 1); window.firstMap = performance.now(); clearInterval(t); } } catch (e) { /* not loaded yet */ } }, 1); });
    for (let i = 0; i < +visits; i++) { await s.page.reload(); await s.page.waitForFunction(() => window.firstMap); add(name, 'load', [await s.page.evaluate(() => firstMap)]); }
    await s.page.waitForFunction(() => window.kanto && kanto.game); await s.page.sleep(1500);
    const r = await s.page.evaluate(async ([flush, round, at]) => {
      const v = region, raf = () => new Promise(f => requestAnimationFrame(f)), rest = t => new Promise(f => setTimeout(f, t)), out = {}, b = v.c.getBoundingClientRect(); let spent = 0;
      const forget = () => { v.dropTiles(); for (const c of chunks.values()) c.width = c.height = 0; chunks.clear(); chunkPx = 0; };
      v.draw = function (now) { const t = performance.now(); View.prototype.draw.call(this, now); if (flush) this.ctx.getImageData(0, 0, 1, 1); spent += performance.now() - t; };
      const fire = (type, id, x, y) => { const t = performance.now(); v.c.dispatchEvent(new PointerEvent(type, {bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 7, clientX: b.left + x, clientY: b.top + y})); spent += performance.now() - t; };
      const frames = async (key, n, step) => { let last = await raf(); for (let i = 0; i < n; i++) { spent = 0; step(i); const t = await raf(); await 0; (out[key] = out[key] || []).push(spent); (out[key + ', gap'] = out[key + ', gap'] || []).push(t - last); last = t; } };
      const [cx, cy] = at[round % at.length];
      for (const k of [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1]) {
        const n = k < 1 ? '1/' + 1 / k : k; v.stop(); forget(); v.center(cx, cy, k / v.d); await rest(500); let x = v.w / 2, y = v.h / 2; fire('pointerdown', 7, x, y); fire('pointermove', 7, x += 12, y); await raf();
        await frames(`pan ${n} new`, 25, () => fire('pointermove', 7, x -= 12, y -= 5)); await frames(`pan ${n} seen`, 25, () => fire('pointermove', 7, x += 12, y += 5)); fire('pointercancel', 7, x, y); await rest(100);
      }
      for (const [name, k, wide] of [['far', 1 / 16, 3.6], ['near', 1 / 4, 3.6]]) {
        v.stop(); v.center(cx, cy, k / v.d); await rest(600); const X = v.w / 2, Y = v.h / 2; let d = 30; fire('pointerdown', 7, X - d, Y); fire('pointerdown', 8, X + d, Y); await raf();
        await frames(`zoom ${name}`, 40, i => { d = 30 * wide ** (i < 20 ? i / 20 : (40 - i) / 20); fire('pointermove', 7, X - d, Y); fire('pointermove', 8, X + d, Y); }); fire('pointercancel', 7, X - d, Y); fire('pointercancel', 8, X + d, Y); await rest(400);
      }
      delete v.draw; return out;
    }, [eng === 'chromium', round, gen === 'gen1' ? [[2720, 2880], [3700, 1700], [2300, 4200]] : [[3300, 2700], [5400, 2000], [9900, 2400]]]);
    for (const [k, l] of Object.entries(r)) add(name, k, l); L.ok(!s.errors.length, `${name}: no script errors`, s.errors.slice(0, 3)); await s.end();
  }
  console.log(`${eng} phone ${gen}: median (95%)`.padEnd(34) + builds.map(b => b[0].padStart(18)).join(''));
  for (const k of Object.keys(all.old)) console.log(k.padEnd(34) + builds.map(b => `${mid(all[b[0]][k])} (${mid(all[b[0]][k], .95)})`.padStart(18)).join(''));
  if (out) fs.writeFileSync(out, JSON.stringify(all));
  if (srv) await srv.close(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
