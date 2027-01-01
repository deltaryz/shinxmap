// Map list: every map listed once and openable, filter, back. node menu.js [engine] [phone|desktop]
const {start, ok, done} = require('./lib');
(async () => {
  const eng = process.argv[2] || 'chromium', phone = process.argv[3] !== 'desktop', s = await start(eng, phone), p = s.page, wait = t => p.waitForTimeout(t), tap = q => phone ? p.tap(q) : p.click(q);
  const tag = `${eng}_${phone ? 'phone' : 'desktop'}_menu`, rows = () => p.$$eval('#list button', b => b.map(x => x.firstChild.data)), open = () => p.evaluate(() => kanto.current && kanto.current.n);
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#bar>:not([hidden])')].map(e => e.getBoundingClientRect()); return r.every((q, i) => q.left >= 0 && q.right <= innerWidth && (!i || q.left >= r[i - 1].right)); }), 'top bar fits without overlap');
  for (const v of ['red', 'yellow']) {
    await tap(`#ver [data-v=${v}]`); await p.waitForFunction(v => kanto.game.game === v, v); await wait(150);
    await tap('#menuBtn'); await wait(150); const r = await rows(), want = await p.evaluate(() => Object.values(kanto.game.maps).map(m => m.n));
    ok(r.length === want.length && new Set(r).size === r.length && want.every(n => r.includes(n)), v + ': every map listed once', r.length);
    ok(r.every((n, i) => !i || r[i - 1].localeCompare(n, 'en', {numeric: true}) <= 0) && r.indexOf('Route 2') < r.indexOf('Route 10'), v + ': alphabetical, Route 2 before Route 10');
    const bad = await p.evaluate(() => { const ids = [...document.querySelectorAll('#list button')].map(b => b.dataset.map), bad = []; document.getElementById('menuClose').click();
      for (const id of ids) { document.getElementById('menuBtn').click(); document.querySelector(`#list [data-map="${id}"]`).click(); if (kanto.current !== kanto.game.maps[id] || !document.getElementById('menu').hidden) bad.push(id); } return bad; });
    ok(!bad.length, v + ': every row opens its map', bad); await tap('#close'); await wait(100);
  }
  if (eng === 'webkit') await new Promise(f => setTimeout(f, 31000));      // it takes 100 entries in 30 seconds, and the loop above used them up
  await tap('#ver [data-v=red]'); await p.waitForFunction(() => kanto.game.game === 'red'); await wait(150);
  await tap('#menuBtn'); await wait(200); await s.shot(tag);
  await p.fill('#search', 'mt moon'); const mm = await rows(); ok(mm.includes('Mt Moon 1F') && mm.length < 10, 'filter "mt moon"', mm); await s.shot(tag + '_filter');
  await p.fill('#search', 'zzz'); ok(!(await rows()).length && await p.textContent('#count') === '0 maps', 'no match: empty list, the number is read out');
  await p.fill('#search', 'celadon gym'); await tap('#list button'); await wait(300); ok(await open() === 'Celadon Gym', 'pick a result');
  await tap('#menuBtn'); await p.fill('#search', 'route 25'); await p.press('#search', 'Enter'); await wait(300); ok(await open() === 'Route 25', 'Enter opens the first result');
  await tap('#back'); await wait(150); ok(await open() === 'Celadon Gym', 'Back returns to the previous map');
  await tap('#menuBtn'); await wait(100); await p.goBack(); await wait(200); ok(await p.isHidden('#menu') && await open() === 'Celadon Gym', 'browser back closes only the list');
  await tap('#menuBtn'); await p.keyboard.press('Escape'); ok(await p.isHidden('#menu') && await open() === 'Celadon Gym', 'Escape closes only the list');
  await tap('#close'); ok(await open() === null && await p.evaluate(() => !document.getElementById('region').inert && !document.getElementById('bar').inert), 'region usable again');
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); done();
})();
