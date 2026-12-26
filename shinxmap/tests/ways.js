// The exit list: every exit with a tile shows that tile on the open map and stays there; the tile on the map goes through: ways.js webkit|chromium phone|desktop gen1|gen2 [shots]
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen1', shots] = process.argv.slice(2), phone = dev === 'phone';
(async () => {
  const s = await L.start(eng, phone, 2, gen + '/index.html'), p = s.page, wait = n => p.waitForTimeout(n); await p.emulateMedia({reducedMotion: 'reduce'});
  const all = await p.evaluate(() => { const bad = []; let n = 0, none = 0, same = 0; for (const m of kanto.game.list) { renderInfo(m); const b = [...document.querySelectorAll('.ways button')]; let i = 0; for (const k of m.m) for (const d of k.d) { if (d[0] === m.id) { same++; continue; } const e = b[i++]; if (!e || e.textContent !== G.maps[d[0]].n) bad.push([m.n, 'name']); else if (k.c.length ? !k.c.some(c => c.join() === e.dataset.at) || e.dataset.way : !e.dataset.way || e.dataset.at) bad.push([m.n, 'target']); k.c.length ? n++ : none++; } if (i !== b.length) bad.push([m.n, 'more than its exits']); } return {n, none, same, bad}; });
  ok(!all.bad.length && all.n > 500 && all.same > 20, 'each exit of each map points at one of its own tiles, those without a tile at the other map; ways to the same map are not listed', all);
  const name = 'Viridian City'; await p.evaluate(n => kanto.open(kanto.game.list.find(m => m.n === n).id), name); await wait(400);
  const btn = p.locator('.ways button').filter({hasText: 'Viridian Gym'}).first(); await btn.scrollIntoViewIfNeeded(); await (phone ? btn.tap() : btn.click()); await wait(100); await p.sleep(500); if (shots) await s.shot(`ways_${eng}_${dev}`);
  const a = await p.evaluate(() => { const v = kanto.local, k = cur.m.find(k => G.maps[k.d[0][0]].n === 'Viridian Gym'), r = v.c.getBoundingClientRect(), c = k.c[k.c.length >> 1], x = r.left + ((c[0] + .5) * 16 - v.x) * v.s, y = r.top + ((c[1] + .5) * 16 - v.y) * v.s; return {on: cur.n, x, y, seen: x > r.left && x < r.right && y > Math.max(0, r.top) && y < Math.min(innerHeight, r.bottom), ring: !!v.pulse}; });
  ok(a.on === name && a.seen && a.ring, 'the exit button stays on the map and shows the tile', a);
  await (phone ? p.touchscreen.tap(a.x, a.y) : p.mouse.click(a.x, a.y)); await wait(400); ok(await p.evaluate(() => cur.n) === 'Viridian Gym', 'the tile itself goes through', await p.evaluate(() => cur.n));
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
