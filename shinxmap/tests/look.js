// Screenshots to look at by eye. node look.js [engine]
const {start} = require('./lib');
(async () => { const e = process.argv[2] || 'chromium';
  let s = await start(e, true, 3, ''); await s.shot(e + '_landing'); await s.end();
  s = await start(e, true, 3, 'gen2/index.html'); await s.shot(e + '_gen2'); await s.page.tap('#roamBtn');
  await s.page.evaluate(() => { const v = kanto.region, m = kanto.game.list.find(m => m.c === 'ROUTE_36'); v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .11); });
  const q = await s.page.evaluate(() => { const v = kanto.region, m = kanto.game.list.find(m => m.c === 'ROUTE_36'); return [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s]; });
  await s.page.touchscreen.tap(...q); await s.page.waitForTimeout(300); await s.shot(e + '_roam'); await s.page.tap('#roamBtn'); console.log(s.errors);
  await s.end(); s = await start(e, true, 3, 'gen2/index.html#route-35'); await s.page.waitForTimeout(500); await s.shot(e + '_route35'); await s.page.evaluate(() => { document.getElementById('body').scrollTop = 420; }); await s.page.waitForTimeout(200); await s.shot(e + '_route35b'); console.log(s.errors); await s.end();
  s = await start(e, true, 3, 'gen1/index.html'); await s.shot(e + '_gen1'); console.log(s.errors); await s.end(); })().catch(e => { console.error(e); process.exit(1); });
