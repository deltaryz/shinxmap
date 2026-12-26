// Acceptance 3, desktop: hover, click, wheel, drag, Esc. usage: desktop.js webkit|chromium
const L = require('./lib.js'), eng = process.argv[2] || 'chromium', {ok} = L;
(async () => {
  const s = await L.start(eng, false), p = s.page, wait = ms => p.waitForTimeout(ms);
  const at = id => p.evaluate(id => { const v = kanto.region, m = kanto.game.maps[id]; return [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s]; }, id);
  const st = () => p.evaluate(() => ({s: kanto.region.s, x: kanto.region.x, hover: kanto.region.hover && kanto.region.hover.label, open: kanto.current && kanto.current.n, tip: document.getElementById('tip').hidden ? null : document.getElementById('tip').textContent, cur: kanto.region.c.style.cursor}));
  await p.mouse.move(...await at(7)); await wait(80); let a = await st(); ok(a.hover === 'Fuchsia City' && a.tip === 'Fuchsia City' && a.cur === 'default', 'hover highlights and names the area, without a hand', a.tip);
  await s.shot(`${eng}_desktop_hover`);
  await p.mouse.wheel(0, -600); await wait(80); let b = await st(); ok(b.s > a.s, 'wheel zooms', (b.s / a.s).toFixed(2) + 'x');
  for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -600); await wait(400); await p.waitForFunction(() => !kanto.region.easing && !kanto.region.anim); b = await st(); await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(600, 340, {steps: 6}); await wait(100); await p.mouse.up(); await wait(80); a = await st(); ok(Math.abs((a.x - b.x) * b.s - 100) < 2 && !a.open, 'drag pans without opening');
  const q = await p.evaluate(() => { const v = kanto.region, k = v.marks.find(k => k.d[0][0] === 156), m = kanto.game.maps[k.from]; v.center(m.rx + (k.c[0][0] + .5) * 16, m.ry + (k.c[0][1] + .5) * 16, 1.5); return v.markPos(k); });
  await p.mouse.move(q[0] + 1, q[1]); await wait(80); a = await st(); ok(a.tip === 'To Safari Zone Gate', 'hovering a warp names its destination', a.tip);
  await p.mouse.click(...q); await wait(150); ok((await st()).open === 'Safari Zone Gate', 'click opens it');
  await p.keyboard.press('Escape'); ok((await st()).open === null, 'Esc closes');
  await p.click('[data-z=fit]'); await wait(600); await p.mouse.click(...await at(36)); await wait(2700); ok((await st()).open === 'Route 25', 'click an area'); await s.shot(`${eng}_desktop_modal`);
  await p.keyboard.press('Escape'); await p.focus('#regionCanvas'); await p.keyboard.press('Enter'); ok((await st()).open !== undefined, 'keyboard works'); await p.keyboard.press('Escape');
  { await p.evaluate(() => kanto.open(kanto.game.list.find(m => m.n === 'Route 1').id)); await p.waitForTimeout(400); const sw = p.locator('#hTrack input'), seen = () => p.evaluate(() => [kanto.opts.on, document.querySelector('#oTrack').checked, document.querySelector('#hTrack input').checked, !!document.querySelector('#prog'), !!(JSON.parse(localStorage.getItem('shinxmap.v1.options')) || {}).on]);
    const b = await p.locator('#hTrack').boundingBox(), e = await p.locator('#png').boundingBox(); ok(b && b.x + b.width <= e.x && Math.abs(b.y + b.height / 2 - e.y - e.height / 2) < 1.5, 'tracker switch left of Export PNG', [b, e]); const was = await seen(); await sw.click(); await p.waitForTimeout(300); const one = await seen(); await sw.click(); await p.waitForTimeout(300); const two = await seen();
    ok(one.every(q => q === !was[0]) && two.every(q => q === was[0]), '  turns the tracker on and off, the one in the menu follows', [was, one, two]); await p.setViewportSize({width: 700, height: 700}); await p.waitForTimeout(200); ok(!await p.locator('#hTrack').isVisible(), '  not in a narrow window'); }
  ok(await p.evaluate(() => { setOpt({small: true}); renderOpts(); const r = !document.querySelector('#oSmall') && !document.documentElement.classList.contains('low'); setOpt({small: false}); return r; }), 'no Small buttons with a mouse');
  ok(!s.errors.length, 'no console errors', s.errors.slice(0, 4)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
