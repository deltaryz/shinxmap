// "Show everything on the map" on the overworld, with the shops, trades, healers, Pokemon and missable marks. usage: all.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, [, , eng, form, gen] = process.argv, phone = form === 'phone';
(async () => {
  const s = await L.start(eng, phone, 3, gen + '/index.html'), p = s.page, wait = t => p.waitForTimeout(t), press = q => phone ? p.tap(q) : p.click(q);
  const state = () => p.evaluate(() => [document.querySelector('#allBtn').getAttribute('aria-pressed'), kanto.opts.all]);
  const see = (m, x, y, s) => p.evaluate(([m, x, y, s]) => { const v = kanto.region, M = kanto.game.list.find(q => q.n === m); v.stop(); v.center(M.rx + x * 16 + 8, M.ry + y * 16 + 8, s); const b = v.c.getBoundingClientRect(); return [b.left + (M.rx + x * 16 + 8 - v.x) * v.s, b.top + (M.ry + y * 16 + 8 - v.y) * v.s, v.s * 16]; }, [m, x, y, s]);
  const pixels = () => p.evaluate(() => new Promise(f => { kanto.region.dirty(); requestAnimationFrame(() => requestAnimationFrame(async () => { while (region.fading || region.q) await new Promise(f => setTimeout(f, 20));      // not while names change over
    const c = kanto.region.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; f(h); })); }));
  ok((await state()).join() === 'true,true', 'on at first'); await p.evaluate(() => { setOpt({all: false, layers: false}); allBtn(); region.dirty(); });
  const box = await p.evaluate(() => ['.pair', '#regionZoom', '#roamBtn', '#menuBtn'].map(q => document.querySelector(q)).filter(e => e && e.getBoundingClientRect().width && !e.classList.contains('gone')).map(e => { const r = e.getBoundingClientRect(); return [e.id, r.left, r.top, r.right, r.bottom]; }));
  const a = box[0]; ok(a[3] - a[1] >= 44 && a[1] >= 0 && a[3] <= (phone ? 375 : 1280) && box.slice(1).every(b => b[3] <= a[1] || b[1] >= a[3] || b[4] <= a[2] || b[2] >= a[4]), 'the button is finger-sized and overlaps nothing', box);
  // everything of phase 4 that stands on the overworld
  const list = await p.evaluate(() => { const out = []; for (const m of kanto.region.maps) { for (const q of m.pm) out.push(['pokemon', m.n, q.x, q.y, q.n]); for (const q of m.sh) for (const a of [q.at, ...(q.also || [])]) if (a) out.push(['shop', m.n, ...a, q.t]); for (const q of m.td) out.push(['trade', m.n, q.x, q.y, q.get]); for (const q of m.hl) out.push(['healer', m.n, ...q]); for (const t of m.tr) if (m.mi[t.k]) out.push(['missable trainer', m.n, t.x, t.y, t.c]); } return out; });
  const kinds = [...new Set(list.map(q => q[0]))]; ok(list.length > 0, 'phase 4 things on the overworld', kinds.map(k => k + ' ' + list.filter(q => q[0] === k).length).join(', '));
  const picks = kinds.flatMap(k => list.filter(q => q[0] === k).slice(0, 3)), before = [];
  for (const q of picks) { await see(q[1], q[2], q[3], 2); before.push(await pixels()); }
  await press('#allBtn'); await wait(200); ok((await state()).join() === 'true,true', 'on after a press');
  for (const [i, q] of picks.entries()) { await see(q[1], q[2], q[3], 2); ok(await pixels() !== before[i], `${q[0]} drawn on ${q[1]}`, q[4]); }
  for (const z of [1 / 3, 2 / 3, 2]) { await see(picks[0][1], picks[0][2], picks[0][3], z); await wait(150); await s.shot(`all_${eng}_${form}_${gen}_${z.toFixed(1)}`); }
  for (const q of picks) {                                     // the rule: nothing is hidden by zoom while everything is shown
    const r = await p.evaluate(async ([m, x, y]) => { const v = kanto.region, M = kanto.game.list.find(q => q.n === m), look = () => { v.stop(); v.center(M.rx + x * 16 + 8, M.ry + y * 16 + 8, 0); do v.draw(performance.now()); while (v.fading || v.tags && v.tags.late); const d = v.d, c = v.c.getContext('2d'), X = (M.rx + x * 16 + 8 - v.x) * v.s * d, Y = (M.ry + y * 16 + 8 - v.y) * v.s * d; return [v.s * v.d, c.getImageData(Math.round(X) - 4, Math.round(Y) - 4, 9, 9).data.join()]; };
      const b = document.querySelector('#allBtn'), a = look(); b.click(); const n = look(); b.click(); return [a[0], a[1] !== n[1], v.marks.every(k => v.shows(k)), v.marks.some(k => v.near(k))]; }, q.slice(1, 4)); ok(r[1] && r[2], `${q[0]} on ${q[1]} is still a dot when zoomed all the way out, like every exit`, r);
  }
  if (!phone) for (const q of picks) {
    const [x, y] = await see(q[1], q[2], q[3], 2); await p.mouse.move(x + 3, y + 40); await p.mouse.move(x, y); await wait(60);
    const tip = await p.evaluate(() => { const t = document.querySelector('#tip'); return t.hidden ? null : t.textContent; }), want = {healer: /./, trade: /gives .*, wants /, shop: /./, pokemon: / L\d/, 'missable trainer': /^#\d+ /}[q[0]]; ok(tip && want.test(tip), `tooltip of a ${q[0]} on ${q[1]}`, tip);
  }
  const [m, x, y] = picks[0].slice(1), at = await see(m, x, y, 2); await (phone ? p.touchscreen.tap(at[0], at[1]) : p.mouse.click(at[0], at[1])); await wait(700);
  ok(await p.evaluate(() => kanto.current && kanto.current.n) === m, 'a tap on it opens the place', m); await p.evaluate(() => document.querySelector('#close').click()); await wait(500);
  if (phone) {                                                 // a finger never picks a door on the overworld
    const d = await p.evaluate(() => { const v = kanto.region, k = v.marks.find(k => k.k === 'warp'), M = kanto.game.maps[k.from]; v.stop(); v.center(M.rx + (k.c[0][0] + .5) * 16, M.ry + (k.c[0][1] + .5) * 16, 2); const b = v.c.getBoundingClientRect(), q = v.markPos(k); return [b.left + q[0], b.top + q[1], M.n]; });
    await p.touchscreen.tap(d[0], d[1]); await wait(700); ok(await p.evaluate(() => kanto.current && kanto.current.n) === d[2], 'a tap on a door opens the place, not what is behind the door', d[2]); await p.evaluate(() => document.querySelector('#close').click()); await wait(500);
  }
  // panning shows finished tiles: they must look like a frame painted from nothing, after everything that changes the picture. Soft edges may differ a little, dots at the window's edge too
  const tiles = await p.evaluate(async phone => {
    const v = region, raf = () => new Promise(f => requestAnimationFrame(f)), out = [], was = JSON.stringify(opts), game = G.game, pixels = () => v.ctx.getImageData(0, 0, v.c.width, v.c.height).data;
    const calm = async () => { do await raf(); while (!kanto.idle); }, set = o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify({...opts, ...o})); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); };
    const look = async name => {
      await calm(); for (const f of v.missingTiles(256, 0, 0)) f(); let direct = 0; const paint = v.paint; v.paint = function (ctx, ...a) { if (ctx === v.ctx && !v.hover) direct++; return paint.call(this, ctx, ...a); };
      v.x += 30.5 / v.s / v.d; v.y += 17 / v.s / v.d; v.dirty(true); await calm(); delete v.paint; const a = pixels(); v.hold.fresh = true; v.draw(performance.now()); const b = pixels(), W = v.c.width, H = v.c.height; let far = 0;
      for (let i = 0; i < a.length; i++) { const x = (i >> 2) % W, y = (i >> 2) / W | 0; if (Math.abs(a[i] - b[i]) > 80 && x > 40 && y > 40 && x < W - 40 && y < H - 40) far++; }
      out.push([name, direct, far, b.reduce((h, q) => Math.imul(h, 31) + q | 0, 7)]);
    };
    for (const k of [1 / 8, 1 / 2]) {
      v.stop(); v.center(v.W * .42, v.H * .42, k / v.d); await look('at first');
      const m = v.maps.find(m => m.tr.length > 3 && (m.rx - v.x) * v.s > 60 && (m.ry - v.y) * v.s > 90 && (m.rx + m.pw - v.x) * v.s < v.w - 60) || v.maps.find(m => m.tr.length > 3);
      set({on: true, hide: false}); await look('tracker on'); setKeys(Object.fromEntries(v.maps.flatMap(m => m.tr).map(t => [t.k, true]))); await look('ticked'); set({hide: true}); await look('hidden'); set({on: false, hide: false}); setKeys(Object.fromEntries(v.maps.flatMap(m => m.tr).map(t => [t.k, false])));
      if (GEN2) { set({hb: true, id: {...opts.id, [game]: 7}}); await look('trees'); set({id: {...opts.id, [game]: 8}}); await look('another ID'); set({hb: false}); setRoam(true); await look('roamers'); roamPick({area: G.maps[Object.keys(G.roam)[3]]}); await look('a route picked'); setRoam(false); }
      else { const was = scheme; setScheme('gray'); await look('gray'); setScheme(was); }
      v.hover = {key: 'q', area: m}; await look('a place under the mouse'); v.hover = {key: 'w', mark: m.m.find(k => k.c.length)}; await look('an exit under the mouse'); v.hover = null;
      await setVersion(GEN2 ? 'silver' : 'blue'); await look('another version'); await setVersion(game); await calm();
    }
    localStorage.setItem('shinxmap.v1.options', was); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); await calm(); return out;
  });
  ok(tiles.every(q => q[1] === 0), `${tiles.length} pans drawn from tiles only`, tiles.filter(q => q[1])); ok(tiles.every(q => q[2] === 0), 'tiles are never out of date', tiles.filter(q => q[2]));
  const same = tiles.filter((q, i) => i && tiles[i - 1][3] === q[3]).map(q => q[0]).filter(n => !/tracker|version|exit/.test(n)); ok(!same.length, 'and each change can be seen', same);
  const t = await p.evaluate(async () => { const v = kanto.region; v.stop(); v.center(v.W / 2, v.H / 2, .5); const a = performance.now(); for (let i = 0; i < 10; i++) v.draw(performance.now()); return (performance.now() - a) / 10; }); console.log(`     one frame with everything: ${t.toFixed(1)} ms on this machine`);
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(300); ok((await state()).join() === 'true,true', 'still on after a reload');
  await press('#allBtn'); await wait(200); ok((await state()).join() === 'false,false', 'off again');
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL ' + e); process.exit(1); });
