// Gen 2 page and landing page: taps, trainers, list, travel between regions, versions, colors, links. node gen2.js [engine] [phone|desktop] [gold|silver|crystal] [a|b]
const L = require('./lib'), {ok} = L;
(async () => {
  const eng = process.argv[2] || 'chromium', phone = process.argv[3] !== 'desktop', tag = `${eng}_${phone ? 'phone' : 'desktop'}_gen2`;
  let s = await L.start(eng, phone, 3, ''), p = s.page; const wait = t => p.waitForTimeout(t), tap = q => phone ? p.tap(q) : p.click(q), hit = q => phone ? p.touchscreen.tap(...q) : p.mouse.click(...q);
  const twice = async q => { await hit(q); if (phone && await p.evaluate(() => !!held)) { await p.sleep(120); await hit(q); } };      // a finger: the first tap on a thing shows its bubble (taps_map.js)
  const pic = await p.$eval('.land img', i => [i.naturalWidth, i.naturalHeight, Math.round(i.getBoundingClientRect().width), getComputedStyle(i).imageRendering]);
  ok(pic.slice(0, 3).join() === (phone ? '176,176,59' : '176,176,112'), 'landing mascot: the 4x image at its size', pic); ok(await p.title() === 'shinxmap', 'page title');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'landing: no sideways overflow'); await s.shot(tag + '_landing');
  await tap('a[href="gen2/index.html"]'); await p.waitForFunction(() => window.kanto && kanto.game); await wait(500); await s.shot(tag + '_first');
  const open = () => p.evaluate(() => kanto.current && kanto.current.c), id = c => p.evaluate(c => kanto.game.list.find(m => m.c === c).id, c);
  ok(await p.evaluate(() => kanto.game.game) === 'gold' && await p.getAttribute('#pal [data-v=gbc]', 'aria-checked') !== 'false' && !s.sent.some(x => /\/c\.json/.test(x[0])), 'opens on Gold, Crystal data not fetched yet');
  const go = async c => { await p.evaluate(i => { if (!document.getElementById('menu').hidden) document.getElementById('menuClose').click(); document.getElementById('menuBtn').click(); document.querySelector(`#list [data-map="${i}"]`).click(); }, await id(c)); await wait(200); };
  const local = async dest => { await p.evaluate(() => { kanto.scroller().scrollTop = 0; }); await wait(60); const q = await p.evaluate(d => { const v = kanto.local, k = v.marks.find(k => k.d.some(x => kanto.game.maps[x[0]].c === d)); v.stop(); v.center(k.c[0][0] * 16 + 8, k.c[0][1] * 16 + 8, v.s); const b = v.c.getBoundingClientRect(), q = v.markPos(k); return [b.left + q[0], b.top + q[1]]; }, dest);
    await wait(450); await hit(q); await wait(200); if (await p.isVisible('#chooser')) { await wait(450); await tap(`#chooserList [data-map="${await id(dest)}"]`); await wait(200); } return open(); };
  for (const v of [process.argv[4] || 'gold']) {
    await tap(`#ver [data-v=${v}]`); await p.waitForFunction(v => kanto.game.game === v, v); await wait(250);
    const q = await p.evaluate(() => { const v = kanto.region, m = kanto.game.list.find(m => m.c === 'CHERRYGROVE_CITY'); v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .3); const b = v.c.getBoundingClientRect(); return [b.left + (m.rx + m.pw / 2 - v.x) * v.s, b.top + (m.ry + m.ph / 2 - v.y) * v.s]; });
    await hit(q); await wait(500); ok(await open() === 'CHERRYGROVE_CITY', v + ': tap an area opens it', await open()); await tap('#close'); await wait(120);
    if (process.argv[5] !== 'b') {
    // list
    await tap('#menuBtn'); await wait(150); const r = await p.evaluate(() => { const l = [...document.querySelectorAll('#list button')].map(b => b.dataset.map), G = kanto.game, bad = []; document.getElementById('menuClose').click();
      for (const i of l) { document.getElementById('menuBtn').click(); document.querySelector(`#list [data-map="${i}"]`).click(); if (kanto.current !== G.maps[i] || !document.getElementById('menu').hidden) bad.push(i); } return {n: l.length, u: new Set(l).size, want: G.list.length, bad}; });
    ok(r.n === r.want && r.u === r.n && !r.bad.length, v + ': list has every map once and each row opens it', r.n); await tap('#close'); await wait(100);
    // trainers
    for (const c of ['ROUTE_35', 'VIOLET_GYM', 'ROUTE_25', 'BURNED_TOWER_1F']) { await go(c); const ids = await p.evaluate(() => kanto.current.tr.map(t => t.id)), bad = [];
      for (const t of ids) { const q = await p.evaluate(t => { kanto.scroller().scrollTop = 0; const v = kanto.local, k = kanto.current.tr.find(x => x.id === t); v.stop(); v.center(k.x * 16 + 8, k.y * 16 + 8, v.s); const b = v.c.getBoundingClientRect(); return [b.left + (k.x * 16 + 8 - v.x) * v.s, b.top + (k.y * 16 + 8 - v.y) * v.s]; }, t);
        await wait(400); await twice(q); await wait(120); const y = await p.evaluate(async t => { const b = kanto.scroller(); let y = -1, n = 0, B, q; const end = performance.now() + 4000, see = () => { B = b.getBoundingClientRect(); q = document.getElementById('t' + t).getBoundingClientRect(); return q.top >= B.top - 1 && q.top < B.bottom - 40; }; while ((n < 4 || !see()) && performance.now() < end) { await new Promise(f => setTimeout(f, 60)); n = b.scrollTop === y ? n + 1 : 0; y = b.scrollTop; } see();
          return {lit: [...document.querySelectorAll('.tr.on')].map(x => x.id).join(), see: q.top >= B.top - 1 && q.top < B.bottom - 40}; }, t); if (y.lit !== 't' + t || !y.see) bad.push([t, y]); }
      ok(ids.length && !bad.length, `${v}: ${c} ${ids.length - bad.length}/${ids.length} trainers scroll to their team and light it`, bad); if (c === 'VIOLET_GYM') await s.shot(`${tag}_${v}_gym`); }
    }
    if (process.argv[5] !== 'a') {
    // boat, train, Back
    await go('OLIVINE_PORT'); const way = [await local('FAST_SHIP_1F'), await local('VERMILION_PORT')]; ok(way.join() === 'FAST_SHIP_1F,VERMILION_PORT', v + ': boat from Olivine to Vermilion', way);
    await tap('#back'); await wait(120); const b1 = await open(); await p.goBack(); await wait(250); ok(b1 === 'FAST_SHIP_1F' && await open() === 'OLIVINE_PORT', v + ': Back, then the browser back gesture');
    await go('GOLDENROD_MAGNET_TRAIN_STATION'); ok(await local('SAFFRON_MAGNET_TRAIN_STATION') === 'SAFFRON_MAGNET_TRAIN_STATION', v + ': Magnet Train to Saffron');
    await tap('#find'); await wait(900); const sf = await p.evaluate(() => { const v = kanto.region, m = kanto.game.list.find(m => m.c === 'SAFFRON_MAGNET_TRAIN_STATION'); return [m.rx - v.x, m.ry - v.y].map((d, i) => d * v.s < (i ? v.h : v.w) && (d + (i ? m.ph : m.pw)) * v.s > 0).every(Boolean); }); ok(sf && await open() === null, v + ': Show on map lands on the station in Saffron');
    for (const [a, b] of [['ROUTE_26', 'VICTORY_ROAD_GATE'], ['VICTORY_ROAD_GATE', 'ROUTE_22']]) { await go(a); ok(await local(b) === b, `${v}: ${a} leads to ${b}`); } await tap('#close'); await wait(100);
    }
  }
  if (process.argv[5] === 'a') { ok(!s.errors.length && !s.external.length, 'no console errors or external requests'); await s.end(); return L.done(); }
  if (await p.isVisible('#close')) await tap('#close');
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#bar>:not([hidden])')].map(e => e.getBoundingClientRect()); return r.every((q, i) => q.left >= 0 && q.right <= innerWidth && (!i || q.left >= r[i - 1].right)); }), 'top bar fits without overlap');
  await tap('#ver [data-v=crystal]'); await p.waitForFunction(() => kanto.game.game === 'crystal'); await wait(200);
  const pal = await p.evaluate(() => ['gray', 'green', 'sgb'].map(v => document.querySelector(`#pal [data-v=${v}]`)).every(b => b.disabled || b.getAttribute('aria-disabled') === 'true')); ok(pal, 'Crystal: gray, green and SGB are off');
  await go('ROUTE_35'); await tap('#ver [data-v=gold]'); await p.waitForFunction(() => kanto.game.game === 'gold'); await wait(200); ok(await open() === 'ROUTE_35', 'version switch keeps the open map');
  const hue = () => p.evaluate(() => { const c = document.getElementById('mapCanvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = {}; for (let i = 0; i < d.length; i += 16) s[d[i] + ',' + d[i + 1] + ',' + d[i + 2]] = 1; return Object.keys(s).sort().join('|'); }), seen = [];
  for (const v of ['gray', 'green', 'sgb', 'gbc']) { await tap(`#pal [data-v=${v}]`); await wait(200); seen.push(await hue()); } ok(new Set(seen).size === 4, 'GS: four different color schemes');
  const small = await p.evaluate(() => [...document.querySelectorAll('button,a')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('.toc') && getComputedStyle(e).visibility !== 'hidden' && (r.height < 43.5 || r.width < (e.closest('#pal') ? 30.5 : e.closest('#bar') ? 35.5 : 43.5)) && !((e.closest('.tr') || e.id === 'png') && parseFloat(getComputedStyle(e, '::after').height) >= 43.5 && parseFloat(getComputedStyle(e, '::after').width) >= 43.5); }).map(e => [e.id || e.textContent.slice(0, 20), e.getBoundingClientRect().width | 0, e.getBoundingClientRect().height | 0])); if (phone) ok(!small.length, 'touch targets are 44 px, in the top row at least 36 wide, the colors 31 (delta)', small.slice(0, 6));
  await tap('#close'); await p.goto(s.url + 'gen2/index.html#saffron-city'); await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(400); ok(await open() === 'SAFFRON_CITY', 'link to one map opens it', await open());
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && visualViewport.scale === 1), 'no sideways overflow or page zoom'); await tap('#close'); await tap('#menuBtn'); await wait(200); await s.shot(tag + '_menu'); ok(await p.locator('a:not(#home)').count() === 0 && await p.locator('#home').isVisible() && await p.getAttribute('#home', 'href') === '../index.html', 'the only link on the page is Start page in the menu');
  ok(!s.errors.length && !s.external.length, 'no console errors or external requests', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
