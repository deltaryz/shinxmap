// Browser back from the selector: node history.js [engine] [phone|desktop]
const L = require('./lib'), {ok} = L;
(async () => {
  const eng = process.argv[2] || 'chromium', phone = process.argv[3] !== 'desktop';
  const s = await L.start(eng, phone, 1, ''), p = s.page, wait = t => p.waitForTimeout(t), tap = q => phone ? p.tap(q) : p.click(q);
  const HOME = s.url, ready = () => p.waitForFunction(() => window.kanto && kanto.game);
  const now = () => p.evaluate(() => !window.kanto ? 'selector' : (document.getElementById('menu').hidden ? '' : 'list+') + (kanto.current ? kanto.current.n : 'region'));
  const back = async () => { await p.goBack(); await p.waitForLoadState(); if (p.url() !== HOME) await ready(); await wait(150); return now(); };
  const enter = async g => { await p.goto(HOME); await tap(`a[href="gen${g}/index.html"]`); await ready(); await wait(200); };
  const pick = async n => { if (await p.isHidden('#menu')) await tap('#menuBtn'); await p.fill('#search', n); await p.locator('#list button').filter({hasText: n}).first().click(); await wait(120); };
  const way = async n => { await p.evaluate(n => { const q = cur.m.flatMap(k => k.d.map(d => [k, d])).find(([k, d]) => G.maps[d[0]].n.includes(n)); openMap(q[1][0], q[1], false, null, [cur.id, q[0]]); }, n); await wait(120); };
  const until = async (max = 60) => { const l = []; while (l[l.length - 1] !== 'selector' && l.length < max) l.push(await back()); return l; };
  const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
  for (const g of [1, 2]) {
    const [A, B, C] = g === 1 ? ['Celadon City', 'Celadon Mart 1F', 'Celadon Mart 2F'] : ['Goldenrod City', 'Goldenrod Dept Store 1F', 'Goldenrod Dept Store 2F'], t = `gen${g}: `;
    await enter(g); ok(await p.locator('a:not(#home)').count() === 0 && await p.locator('a:visible').count() === 0, t + 'no links on the page but Start page in the menu');
    same(await until(), ['selector'], t + 'nothing opened, one back');
    await p.goForward(); await ready(); await wait(150); same(await now(), 'region', t + 'forward returns to the map');
    await enter(g); await tap('#regionZoom [data-z=in]'); await tap('#pal [data-v=gbc]'); same(await until(), ['selector'], t + 'zoom and colors add no step');
    await enter(g); await pick(A); const names = await p.$$eval('.ways button', b => b.map(x => x.textContent));
    const b1 = names.find(n => /Mart|Dept/.test(n)) || names[0]; await way(b1); const b2 = await p.$$eval('.ways button', b => b.map(x => x.textContent)).then(l => l.find(n => /2F/.test(n)) || l[0]); await way(b2);
    const [one, two] = [b1, b2]; same(await now(), two, t + 'three maps open');
    same(await until(), [one, A, 'region', 'selector'], t + 'three maps, back closes each, then the selector');
    await enter(g); await pick(A); await way(one); await tap('#close'); await wait(150); same(await now(), 'region', t + 'X closes'); same(await until(), ['selector'], t + 'closed with X, one back');
    await enter(g); await pick(A); await way(one); await tap('#find'); await wait(150); same(await until(), ['selector'], t + 'Show on map, one back');
    await enter(g); await pick(A); await p.keyboard.press('Escape'); await wait(150); await pick(one); same(await until(), ['region', 'selector'], t + 'Escape, another map, back');
    await enter(g); await pick(A); await way(one); await way(two); await tap('#back'); await wait(150); same(await now(), one, t + 'the page\'s own Back');
    same(await until(), [A, 'region', 'selector'], t + 'own Back, then browser back, no repeat');
    await enter(g); await tap('#menuBtn'); await wait(100); same(await until(), eng === 'webkit' ? ['selector'] : ['region', 'selector'], t + 'back closes the list');
    await enter(g); await tap('#menuBtn'); await tap('#menuClose'); await wait(150); same(await until(), ['selector'], t + 'list closed with X, one back');
    await enter(g); await pick(A); await tap('#menuBtn'); await wait(100); same(await until(), [A, 'region', 'selector'], t + 'list over a map');
    await enter(g); await pick(A); await pick(A); await pick(one); same(await until(), [A, 'region', 'selector'], t + 'same map picked twice adds nothing');
    await enter(g); await pick(A); await way(one); await p.reload(); await ready(); await wait(200); same(await now(), one, t + 'reload keeps the map');
    same(await until(), [A, 'region', 'selector'], t + 'reload, then back');
    await enter(g); await pick(A); await way(one); await p.reload(); await ready(); await wait(200); await tap('#close'); await wait(150); same(await until(), ['selector'], t + 'reload, X, one back');
    // closing and opening without waiting for the browser
    await enter(g); await p.evaluate(() => { const o = i => { document.getElementById('menuBtn').click(); document.querySelectorAll('#list button')[i].click(); }; o(3); o(4); document.getElementById('close').click(); o(5); }); await wait(300);
    const fast = await now(); await until().then(l => same(l, ['region', 'selector'], t + 'very fast close and open (' + fast + ')'));
    await enter(g); await pick(A); await way(one); await way(two); await p.evaluate(() => { const b = document.getElementById('back'); b.click(); b.click(); }); await wait(300); same(await now(), A, t + 'own Back twice at once'); same(await until(), ['region', 'selector'], t + 'and the history agrees');
    await enter(g); await pick(A); await way(one); await way(two); await p.evaluate(() => { document.getElementById('back').click(); { const k = cur.m[0]; openMap(k.d[0][0], k.d[0], false, null, [cur.id, k]); } document.getElementById('back').click(); document.getElementById('back').click(); }); await wait(300); same(await now(), A, t + 'Back, a door, Back, Back at once'); same(await until(), ['region', 'selector'], t + 'and the history agrees');
    // more maps than the browser keeps entries for
    await enter(g); for (let k = 0; k < 6; k++) { await p.evaluate(k => { for (let i = k * 10; i < k * 10 + 10; i++) { document.getElementById('menuBtn').click(); document.querySelectorAll('#list button')[i].click(); } }, k); await wait(300); }
    const many = await until(80); ok(many[many.length - 1] === 'selector' && many[many.length - 2] === 'region' && many.every((x, i) => !i || x !== many[i - 1]), t + '60 maps, back still reaches the selector without a repeat', many.length + ' steps');
    await p.goto(HOME + `gen${g}/index.html#` + (g === 1 ? 'celadon-city' : 'goldenrod-city')); await p.reload(); await ready(); await wait(200); same(await now(), A, t + 'link to a map');
    await way(one); same(await back(), A, t + 'back to the linked map'); await tap('#close'); await wait(150); ok(await now() === 'region' && !p.url().includes('#'), t + 'linked map closes');
  }
  // a map only Crystal has is passed over after switching to GS
  await enter(2); await tap('#ver [data-v=crystal]'); await p.waitForFunction(() => kanto.game.game === 'crystal');
  const only = await p.evaluate(async () => { const gs = await (await fetch('data/gs.json')).json(), h = new Set((Array.isArray(gs.maps) ? gs.maps : Object.values(gs.maps)).map(m => m.c)); return kanto.game.list.filter(m => !h.has(m.c)).map(m => m.n)[0]; });
  await pick('Goldenrod City'); await pick(only); await pick('Violet City'); await tap('#ver [data-v=gold]'); await p.waitForFunction(() => kanto.game.game === 'gold'); await wait(200);
  same(await until(), ['Goldenrod City', 'region', 'selector'], `Crystal-only ${only} skipped in GS`);
  ok(!s.errors.length && !s.external.length, 'no console errors or external requests', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
