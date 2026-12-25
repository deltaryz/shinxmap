// The wide layout (map left, data right): wide.js webkit|chromium gen1|gen2 [WxH]
const L = require('./lib.js'), {ok} = L, [eng = 'chromium', gen = 'gen1', size] = process.argv.slice(2), G1 = gen === 'gen1';
(async () => {
  const s = await L.start(eng, false, 1, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
  const MAPS = G1 ? ['Route 17', 'Route 25', "Red's House 1F", 'Cerulean Cave B1F', 'Mt Moon 1F'] : ['Route 17', 'Route 25', "Red's House 1F", 'Ice Path B1F', 'Mt Mortar 1F Outside'];
  const box = () => p.evaluate(() => { const r = q => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; return {W: innerWidth, H: innerHeight, sheet: r('#sheet'), pane: r('#pane'), canvas: r('#mapCanvas'), info: r('#info'), body: r('#body'), bar: r('#bar'), wide: kanto.wide}; });
  const open = async n => { const f = await p.evaluate(n => { const m = Object.values(kanto.game.maps).find(m => m.n === n); if (m) kanto.open(m.id); return !!m; }, n); await p.waitForTimeout(200); return f; };
  for (const [w, h] of size ? [size.split('x').map(Number)] : [[1920, 1080], [1440, 900], [1280, 720]]) {
    await p.setViewportSize({width: w, height: h}); await p.waitForTimeout(150);
    for (const [i, n] of MAPS.entries()) {
      ok(await open(n), `${w}x${h} ${n}`); const b = await box(), t = b.pane, d = b.info;
      ok(b.wide && t[2] <= d[0] + 1 && Math.abs(b.canvas[1] - b.body[1]) < 2 && Math.abs(b.canvas[3] - b.body[3]) < 2 && Math.abs(d[3] - b.body[3]) < 2, '  map left at full height, data right', b);
      const m = [b.sheet[0], b.sheet[1] - b.bar[3], b.W - b.sheet[2], b.H - b.sheet[3]]; ok(m.every(x => x >= 12) && Math.abs(m[0] - m[2]) < 2 && m[0] / b.W > .03 && m[0] / b.W < .07, '  a margin of the region on all sides', m);
      const v = await p.evaluate(() => { const v = kanto.local, m = kanto.current; return {fit: Math.min(v.w / m.pw, v.h / m.ph), s: v.s, d: v.d, seen: [Math.min(v.w, m.pw * v.s) / v.w, Math.min(v.h, m.ph * v.s) / v.h], x: v.x, y: v.y}; }); const k = v.s * v.d, next = k < 1 ? k * 2 : k + 1; ok(v.seen[0] > .5 || v.seen[1] > .8 || next > v.fit * v.d, '  the map uses the pane, or the next whole step would not fit', v);
      await s.shot(`wide_${gen}_${w}_${i}_${eng}`);
      const y0 = await p.evaluate(() => kanto.local.y); await p.evaluate(() => { document.querySelector('#info').scrollTop = 300; }); ok(await p.evaluate(() => document.querySelector('#body').scrollTop === 0 && document.scrollingElement.scrollTop === 0) && (await box()).canvas[1] === b.canvas[1], '  the data scrolls on its own');
      await p.evaluate(() => { document.querySelector('#info').scrollTop = 0; });
    }
    // tap a trainer on the map: only the data moves; tap his number: only the map moves
    await open('Route 25'); const t = await p.evaluate(() => { const t = kanto.current.tr[kanto.current.tr.length - 1], v = kanto.local; v.center(t.x * 16 + 8, t.y * 16 + 8, 2); const b = v.c.getBoundingClientRect(); return [b.left + (t.x * 16 + 8 - v.x) * v.s, b.top + (t.y * 16 + 8 - v.y) * v.s, t.id]; }); await p.mouse.click(t[0], t[1]); await p.waitForTimeout(500);
    ok(await p.evaluate(i => { const a = document.querySelector('#t' + i).getBoundingClientRect(), b = document.querySelector('#info').getBoundingClientRect(); return document.querySelector('#t' + i).classList.contains('on') && a.top >= b.top - 1 && a.top < b.bottom && document.querySelector('#body').scrollTop === 0; }, t[2]), 'a trainer on the map leads to his entry');
    const at = await p.evaluate(() => { document.querySelector('#t1 header button').click(); return document.querySelector('#info').scrollTop; }); await p.waitForTimeout(700); ok(await p.evaluate(a => { const t = kanto.current.tr[0], v = kanto.local, x = (t.x * 16 + 8 - v.x) * v.s, y = (t.y * 16 + 8 - v.y) * v.s; return x > 0 && y > 0 && x < v.w && y < v.h && document.querySelector('#info').scrollTop === a; }, at), 'his number shows him on the map, the data stays');
    await p.evaluate(() => { document.querySelector('.toc button:last-child').click(); }); await p.waitForTimeout(400); ok(await p.evaluate(() => { const h = document.activeElement.getBoundingClientRect(), b = document.querySelector('#info').getBoundingClientRect(); return document.activeElement.tagName === 'H3' && h.top >= b.top && h.bottom <= b.bottom && document.querySelector('#body').scrollTop === 0; }), 'contents scroll the data only');
    for (const [k, x, y] of [['top', w / 2, 66], ['left', 10, h / 2], ['right', w - 10, h / 2], ['bottom', w / 2, h - 6]]) { await open('Route 25'); await p.mouse.click(x, y); await p.waitForTimeout(400); ok(await p.evaluate(() => !kanto.current), `a click on the ${k} margin closes`); }
  }
  // the switch between the layouts
  await p.setViewportSize({width: 1280, height: 720}); await open('Route 25'); await p.setViewportSize({width: 800, height: 900}); await p.waitForFunction(() => !kanto.wide, null, {timeout: 2000}).catch(() => {}); await p.waitForTimeout(400); let b = await box(); ok(!b.wide && b.info[1] >= b.canvas[3] - 1 && b.canvas[2] - b.canvas[0] > 600, 'narrow window: stacked', b);
  const mid = () => p.evaluate(() => { const v = kanto.local, m = kanto.current, x = -v.x * v.s, X = (m.pw - v.x) * v.s; return [v.w, v.h, Math.round(x), Math.round(X), Math.abs(v.c.clientWidth - v.w)]; }); let q = await mid(); ok(q[4] < 2 && q[2] < q[0] / 2 && q[3] > q[0] / 2, '  map refitted', q);
  await p.setViewportSize({width: 1440, height: 900}); await p.waitForTimeout(400); b = await box(); q = await mid(); ok(b.wide && b.pane[2] <= b.info[0] + 1 && q[4] < 2 && q[2] < q[0] / 2 && q[3] > q[0] / 2, 'wide again: side by side, map refitted', q);
  for (const [w, h, wide] of [[1100, 800, true], [1090, 800, false], [844, 390, false], [932, 430, false], [1024, 1366, false], [1180, 1400, false]]) { await p.setViewportSize({width: w, height: h}); await p.waitForFunction(([w, wide]) => innerWidth === w && kanto.wide === wide, [w, wide], {timeout: 2000}).catch(() => {}); const at = await box(); ok(at.W === w && at.wide === wide, `${w}x${h}: ${wide ? 'side by side' : 'stacked'}`); }
  ok(!s.errors.length, 'no console errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
