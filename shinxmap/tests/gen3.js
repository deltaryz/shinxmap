// The FireRed and LeafGreen page (gen3/frlg/): loads, shows the overworld, opens and closes maps, zooms, offers nothing it has no data for, and is nowhere on the other pages. The pixels themselves: gen3_pixels.js
// node tests/gen3.js webkit|chromium phone|desktop      pictures in tests/shots/gen3_*
const L = require('./lib.js'), fs = require('fs'), path = require('path'), {ok} = L, SITE = process.env.SITE || path.join(__dirname, '../site'), AT = 'gen3/frlg/index.html';
(async () => {
  const eng = process.argv[2] || 'webkit', phone = process.argv[3] !== 'desktop', tag = `gen3_${eng}_${phone ? 'phone' : 'desktop'}`; fs.mkdirSync(L.SHOTS, {recursive: true});
  const s = await L.start(eng, phone, 3, AT), p = s.page, wait = (t = 1500) => p.waitForTimeout(t), tap = q => phone ? p.tap(q) : p.click(q), poke = (x, y) => phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y);
  const title = () => p.evaluate(() => kanto.current ? document.getElementById('title').textContent : null), step = v => p.evaluate(v => kanto[v].s * kanto[v].d, v), whole = k => k >= 1 ? Math.abs(k - Math.round(k)) < 1e-6 : [2, 4, 8, 16].some(n => Math.abs(k * n - 1) < 1e-6);
  /* where a map of the overworld is on the screen, and how much of a canvas is not dark */
  const spot = c => p.evaluate(c => { const v = kanto.region, m = v.maps.find(m => m.c === c), r = v.c.getBoundingClientRect(); return [r.left + (m.rx + m.pw / 2 - v.x) * v.s, r.top + (m.ry + m.ph / 2 - v.y) * v.s]; }, c);
  const lit = v => p.evaluate(v => { const c = kanto[v].c, d = kanto[v].ctx.getImageData(0, 0, c.width, c.height).data; let n = 0, all = 0; for (let i = 0; i < d.length; i += 4 * 97, all++) if (d[i] + d[i + 1] + d[i + 2] > 200) n++; return +(n / all).toFixed(3); }, v);
  const buttons = () => p.$$eval('button, a, input', l => l.filter(e => e.getClientRects().length && !e.closest('#list')).map(e => e.id || e.parentNode.id + ' ' + e.dataset.z));
  const ROW = v => ['in', 'out', 'fit'].map(z => `${v} ${z}`), same = (a, b, m) => ok(JSON.stringify([...a].sort()) === JSON.stringify([...b].sort()), m, a);

  await wait(); ok(await p.evaluate(() => kanto.region.maps.length) === 71 && await lit('region') > .03, 'the overworld is drawn, 71 maps', await lit('region')); await s.shot(tag + '_overworld');
  same(await buttons(), ['menuBtn', ...ROW('regionZoom')], 'on it: the menu and the zoom buttons, nothing else');
  const files = s.sent.map(q => q[0].replace('/shinxmap/', '')); ok(files.filter(f => /\/data\//.test(f)).join() === 'gen3/frlg/data/frlg.json.gz' && !files.some(f => /gen[12]\/|shared\/.*json/.test(f)), 'one data file is loaded, none of the other pages', Math.round(s.sent.reduce((a, q) => a + q[1], 0) / 1024) + ' KB in all');

  await poke(...await spot('ROUTE1')); await wait(); ok(await title() === 'Route 1' && await p.isVisible('#sheet') && await lit('local') > .2, 'a tap on Route 1 opens it', await title()); await s.shot(tag + '_route1');
  same(await buttons(), ['menuBtn', ...ROW('regionZoom'), 'back', 'find', 'close', ...ROW('mapZoom')], 'on it, over the overworld and its buttons: back, Show on map, close and the zoom row, nothing else');
  ok(await p.evaluate(() => { const a = document.getElementById('mapCanvas').getBoundingClientRect(), b = document.getElementById('body').getBoundingClientRect(); return Math.abs(a.height - b.height) < 2 && Math.abs(a.width - b.width) < 3 && document.getElementById('body').scrollHeight <= document.getElementById('body').clientHeight + 1; }), 'its picture fills the window, nothing to scroll');
  ok(await p.isHidden('#info') && await p.isHidden('#where') && await p.evaluate(() => document.getElementById('info').textContent === ''), 'no empty box and no text below');
  { const a = await step('local'); await tap('#mapZoom [data-z=in]'); await wait(); const b = await step('local'); await tap('#mapZoom [data-z=out]'); await wait(); ok(whole(a) && whole(b) && b > a && await step('local') === a, 'its zoom row goes from step to step', [a, b]); }
  await p.goBack(); await wait(); ok(await title() === null && await p.isHidden('#sheet'), 'the browser\'s back closes it'); await p.goForward(); await wait(); ok(await title() === 'Route 1', 'and forward opens it again');
  await tap('#close'); await wait(); ok(await title() === null, 'so does the X');

  await poke(...await spot('SAFFRON_CITY')); await wait(); ok(await title() === 'Saffron City' && await p.evaluate(() => kanto.current.w === 66 && kanto.current.h === 55), 'Saffron City opens whole'); await s.shot(tag + '_saffron');
  await tap('#find'); await wait(); ok(await title() === null && await p.evaluate(() => { const v = kanto.region, m = v.maps.find(m => m.c === 'SAFFRON_CITY'), [x, y] = v.mid(); return m.w === 48 && Math.abs(x - m.rx - m.pw / 2) < 40 && Math.abs(y - m.ry - m.ph / 2) < 40; }), 'Show on map leads to its part on the overworld'); await p.sleep(2500);

  await tap('#regionZoom [data-z=fit]'); await wait(); const seen = []; for (let i = 0; i < 8; i++) { await tap('#regionZoom [data-z=in]'); await wait(); seen.push(await step('region')); if (i === 4) await s.shot(tag + '_close'); }
  ok(seen.every(whole) && seen[7] > seen[0], 'the zoom buttons go from step to step', seen); for (let i = 0; i < 9; i++) { await tap('#regionZoom [data-z=out]'); await wait(); } ok(await step('region') <= 1 / 8, '  and back out', await step('region'));
  const pinch = (from, to) => p.evaluate(async ([from, to]) => { const c = kanto.region.c, r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, send = (t, id, dx) => c.dispatchEvent(new PointerEvent(t, {pointerId: id, pointerType: 'touch', isPrimary: id === 71, clientX: x + dx, clientY: y, bubbles: true})), next = () => new Promise(f => requestAnimationFrame(f));
    send('pointerdown', 71, -from); send('pointerdown', 72, from); for (let i = 1; i <= 10; i++) { const d = from + (to - from) * i / 10; send('pointermove', 71, -d); send('pointermove', 72, d); await next(); } send('pointerup', 71, -to); send('pointerup', 72, to); }, [from, to]);
  { const a = await step('region'); await pinch(30, 110); await wait(); const b = await step('region'); ok(b > a && whole(b), 'a pinch zooms and rests on a step', [a, b]); const at = await p.evaluate(() => [kanto.region.x, kanto.region.y]), r = await p.evaluate(() => [innerWidth / 2, innerHeight / 2]);
    await p.evaluate(async ([x, y]) => { const c = kanto.region.c, send = (t, d) => c.dispatchEvent(new PointerEvent(t, {pointerId: 73, pointerType: 'touch', isPrimary: true, clientX: x - d, clientY: y - d, bubbles: true})); send('pointerdown', 0); for (let i = 1; i < 9; i++) { send('pointermove', i * 8); await new Promise(f => requestAnimationFrame(f)); } send('pointerup', 64); }, r); await wait(); const now = await p.evaluate(() => [kanto.region.x, kanto.region.y]); ok(now[0] !== at[0] || now[1] !== at[1], 'a drag moves the overworld'); ok(await title() === null, '  and opens nothing'); }
  if (!phone) { const a = await step('region'); await p.mouse.move(640, 400); await p.mouse.wheel(0, -240); await wait(); const b = await step('region'); ok(b > a && whole(b), 'the wheel zooms', [a, b]); }
  /* everywhere at every step: the canvases stay inside the limit of store.js */
  { const most = await p.evaluate(async () => { let most = 0; const v = kanto.region; for (const k of [1 / 8, 1 / 4, 1 / 2, 1]) for (let y = 0; y < v.H; y += 900 / k / 2) for (let x = 0; x < v.W; x += 900 / k / 2) { v.center(x, y, k / v.d); v.draw(performance.now()); most = Math.max(most, chunkPx); } return [most, CACHE_PX]; }); ok(most[0] <= most[1], 'canvas memory stays inside the limit', most); }

  await tap('#menuBtn'); await wait(); same(await buttons(), ['menuClose', 'optBtn', 'home', 'search', 'menuBtn', ...ROW('regionZoom')], 'in the menu: options, start page, filter'); ok(await p.locator('#list button').count() === 71, '  and the 71 maps'); await s.shot(tag + '_menu');
  await p.fill('#search', 'safari'); await wait(); const areas = await p.$$eval('#list button', l => l.map(b => b.firstChild.textContent)); same(areas, ['Center', 'East', 'North', 'West'].map(z => 'Safari Zone ' + z), '  the four Safari Zone areas');
  await p.locator('#list button').first().click(); await wait(); ok(await title() === areas[0], '  a map opens from there', await title()); await p.goBack(); await wait(); ok(await title() === null, '  and back closes it');
  await tap('#menuBtn'); await tap('#optBtn'); await wait(); same(await p.$$eval('#optBody input', l => l.map(i => i.id)), await p.evaluate(() => ['oVig', dense() && 'oHd', !mouse.matches && 'oSmall'].filter(Boolean)), 'options: only what does something here'); await s.shot(tag + '_options'); await tap('#optClose'); await wait();

  /* somebody who has the tracker and everything else on in the other games */
  const all = {on: true, hide: true, hb: true, roam: true, layers: true, rooms: true, full: true, merge: ['gold', 'silver'], id: {gold: 7}}; await p.evaluate(o => localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)), all); await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait();
  same(await buttons(), ['menuBtn', ...ROW('regionZoom')], 'with the tracker on in the other games: the same page'); await tap('#menuBtn'); await tap('#optBtn'); await wait(); await p.locator('#oVig').dispatchEvent('click'); await wait(); const now = await p.evaluate(() => JSON.parse(localStorage.getItem('shinxmap.v1.options')));
  ok(now.vig === false && Object.keys(all).every(k => JSON.stringify(now[k]) === JSON.stringify(all[k])), 'an option changed here leaves theirs alone', now); ok(await p.evaluate(() => Object.keys(localStorage).join()) === 'shinxmap.v1.options', 'nothing else is stored');
  await p.goto(s.url + '#kindle-road'); await p.reload(); await p.waitForFunction(() => window.kanto && kanto.current); ok(await title() === 'Kindle Road', 'a link to a map opens it');
  ok(!s.external.length, 'no request outside', s.external); ok(!s.errors.length, 'no script errors', s.errors); await s.end();

  /* the other pages */
  for (const at of ['index.html', 'gen1/index.html', 'gen2/index.html']) { const o = await L.start(eng, phone, 1, at); await o.page.waitForTimeout(500); const html = await o.page.content(); ok(!o.sent.some(q => /gen3/.test(q[0])) && !/gen3/i.test(html) && !o.errors.length, `${at}: nothing of Gen 3 loaded, linked or named`, o.errors); await o.end(); }
  ok(!/gen3/.test(fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8') + fs.readFileSync(path.join(SITE, 'manifest.json'), 'utf8')), 'nor in the offline store');
  L.done();
})().catch(e => { console.error(e); process.exit(1); });
