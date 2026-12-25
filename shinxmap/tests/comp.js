// The completion pane: comp.js webkit|chromium phone|desktop gen1|gen2. Every game in both modes: rows, categories, menu and maps agree and ticking everything gives N/N;
// merged Pokedex against a separate calculation; merging writes nothing; history, links to the maps, filter, version change, speed.
const fs = require('fs'), path = require('path'), L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen1'] = process.argv.slice(2);
const G1 = gen === 'gen1', GAMES = G1 ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal'], MAX = G1 ? 151 : 251, [A, B, C] = GAMES;
(async () => {
  const s = await L.start(eng, dev === 'phone', dev === 'phone' ? 2 : 1, gen + '/index.html'), p = s.page, tap = q => p.locator(q).first()[dev === 'phone' ? 'tap' : 'click'](); await p.emulateMedia({reducedMotion: 'reduce'});
  const four = () => p.evaluate(() => kanto.four()), text = async q => (await p.locator(q).innerText()).replace(/\s+/g, ' ').trim(), wait = (n = 250) => p.waitForTimeout(n);
  const boot = async (game, saves = {}, o = {}) => { await p.evaluate(([game, saves, o]) => { localStorage.clear(); localStorage.setItem('shinxmap.v1.options', JSON.stringify({on: true, ...o})); localStorage.setItem((document.body.dataset.gen === '2' ? 'gen2.' : 'kanto.') + 'ver', game); for (const g in saves) localStorage.setItem('shinxmap.v1.save.' + g, JSON.stringify({k: saves[g]})); }, [game, saves, o]); await again(game); };
  const again = async game => { await p.goto('about:blank'); await p.goto(s.url); await p.waitForFunction(g => window.kanto && kanto.game && kanto.game.game === g && (!kanto.opts.on || kanto.info), game); await wait(); };
  const open = async () => { await tap('#compBtn'); await wait(); }, unfold = async () => { await p.evaluate(() => { for (const b of document.querySelectorAll('#comp h3 button[aria-expanded=false]')) b.click(); }); await p.waitForFunction(() => kanto.idle); };
  const badges = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#comp section')].map(q => [q.dataset.c, q.querySelector('h3 em').textContent.split('/').map(Number)])));
  const progress = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('shinxmap.v1.') && k !== 'shinxmap.v1.options').sort().map(k => [k, localStorage.getItem(k)])));

  ok(!await p.locator('#compBtn').isVisible(), 'tracker off: no button');
  for (const game of GAMES) {
    await boot(game, {[GAMES.find(g => g !== game)]: ['own1', 'seen1']}); const other = await progress();
    const same = await p.evaluate(g => { const m = kanto.master, w = [...new Set(kanto.game.list.flatMap(q => monsOf(q)))].sort((a, b) => a - b); return {sp: JSON.stringify(w) === JSON.stringify(m.sp[g]), names: Object.entries(kanto.game.dex).filter(([n, i]) => species(n) !== m.dex[i - 1]).map(q => q[0]), ob: m.sp[g].every(i => m.ob[g].includes(i))}; }, game); ok(same.sp && same.ob && !same.names.length, `${game}: comp.json has the species of the maps, same names`, same);
    for (const full of [false, true]) {
      const say = `${game}, ${full ? 'full' : 'map-only'}`; await open(); if (full) { await p.evaluate(() => document.querySelector('#cFull').click()); await wait(); }
      ok(await p.evaluate(() => kanto.fullOn()) === full, `${say}: the switch`); await unfold();
      const keys = await p.evaluate(() => [...document.querySelectorAll('#comp input[data-k]')].map(i => `${i.closest('section').dataset.c === 't' ? 't ' : ''}${i.dataset.k}`)), site = new Set(await p.evaluate(() => kanto.game.list.flatMap(m => [...placed(m), ...monsOf(m).flatMap(i => ['seen' + i, 'own' + i])])));
      ok(new Set(keys).size === keys.length && (full || keys.every(k => site.has(k.replace('t ', '')))), `${say}: one checkbox per thing${full ? '' : ', all of them exist on a map'}`, keys.length);
      const t0 = await four(), b0 = await badges(); await p.evaluate(() => { for (const i of document.querySelectorAll('#comp input[data-k]')) if (!i.checked) i.click(); }); await wait();
      const t = await four(), b = await badges(), items = ['i', 'key', 'hm', 'out'].reduce((a, k) => a + (b[k] || [0])[0], 0);
      ok(full || t0[0][0] + t0[1][0] + t0[2][0] === 0 && Object.values(b0).every(q => q[0] === 0), `${say}: starts at zero`, t0); ok(t.every(q => q[0] === q[1]) && Object.values(b).every(q => q[0] === q[1] && q[1] > 0), `${say}: ticking everything gives N/N`, {t, b});
      ok(items === t[0][1] && b.t[1] === t[1][1] && b.mon[1] === t[3][1] && (!full || b.mon[1] === MAX), `${say}: categories add up to the four numbers`); ok(await p.locator('#comp li[data-r].done').count() === await p.locator('#comp li:has(input)').count(), `${say}: every row is marked done`);
      const num = await text('#cNum'); await tap('#compClose'); await wait(); await tap('#menuBtn'); await wait(); ok(await text('#quick') === num, `${say}: the menu shows the same`, num); if (full) ok(!(await p.evaluate(() => [...document.querySelectorAll('#list em:not(.all)')].map(e => e.parentNode.textContent))).length, `${say}: every map in the list is complete`); await tap('#menuClose'); await wait();
    }
    const now = JSON.parse(await progress()), was = JSON.parse(other); ok(was.every(q => JSON.stringify(now).includes(JSON.stringify(q))) && now.length === was.length + 1, `${game}: no other game changed`);
  }

  // merging: made-up progress, counted here from the stored text
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, saves = {}, comp = JSON.parse(fs.readFileSync(path.join(process.env.SITE || path.join(__dirname, '../site'), 'shared/comp.json')));
  for (const g of GAMES) { const k = []; for (let i = 1; i <= MAX; i++) { const r = rnd(); if (r < .4) k.push('seen' + i); if (r < .2) k.push('own' + i); } saves[g] = k; }
  for (const full of [false, true]) for (const l of [[A, B], [A, C], [A, B, C]]) {
    await boot(A, saves, {full}); const before = await progress(); await open(); for (const g of l.slice(1)) await tap(`[data-merge=${g}] >> xpath=..`); await wait();
    const dex = full ? Array.from({length: MAX}, (_, i) => i + 1) : [...new Set(l.flatMap(g => comp.sp[g]))], n = w => dex.filter(i => l.some(g => saves[g].includes(w + i))).length, row = await text('#cNum .sum'), N = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'};
    ok(row === `${l.map(g => N[g]).join(' + ')} ${n('seen')}/${dex.length} ${n('own')}/${dex.length}`, `merged ${l.join(', ')}, ${full ? 'full' : 'map-only'}`, row); const b = await badges(); ok(b.mon.join() === [n('own'), dex.length].join() && b.t[0] === 0, '  the category counts the same, trainers are not merged');
    await unfold(); if (full && l.length === 3) { await p.evaluate(() => { document.querySelector('#compBody').scrollTop = 0; }); await s.shot(`comp_merged_${gen}_${eng}_${dev}`); }
    for (const g of l.slice(1)) await tap(`[data-merge=${g}] >> xpath=..`); await wait(); ok(await progress() === before && !await p.locator('#cNum .sum').count() && (await p.evaluate(() => kanto.opts.merge.length)) === 0, '  merging and unmerging changes no stored progress');
  }
  // a tick while merged goes to the game on screen only
  await boot(A, {[B]: ['own19', 'seen19']}, {merge: [A, B]}); await open(); await unfold(); const rat = '#comp li:has([data-k=own19])'; ok((await badges()).mon[0] === 1 && await p.locator(rat + '.done').count() === 1 && !await p.locator('#comp [data-k=own19]').isChecked() && await p.locator(rat + ' em b.caught').count() === 1, `caught in ${B} only: counted, named, not ticked for ${A}`);
  await tap('#comp [data-k=own19]'); await wait(); const kept = await p.evaluate(([a, b]) => [a, b].map(g => localStorage.getItem('shinxmap.v1.save.' + g)), [A, B]); ok(kept[0] === '{"k":["own19","seen19"]}' && kept[1] === '{"k":["own19","seen19"]}', `the tick is stored for ${A}, ${B} is as before`, kept);
  await tap(`#cVer [data-v=${C}]`); await p.waitForFunction(g => kanto.game.game === g, C); await wait(); ok(await p.locator('#comp').isVisible() && await p.locator(`#cVer [data-v=${C}][aria-pressed=true]`).count() === 1 && await p.locator(`#ver [data-v=${C}][aria-pressed=true]`).count() === 1, 'the game can be changed in the pane'); await p.goBack(); await p.waitForFunction(() => kanto.entry.depth === 0 && kanto.idle); ok(!await p.locator('#comp').isVisible() && await p.evaluate(() => kanto.entry.depth) === 0, 'browser back closes the pane');

  // to the maps
  await boot(A); await open(); await tap('#comp [data-c=t] h3 button'); const to = await p.evaluate(() => { const li = document.querySelector('#comp [data-c=t] li:nth-child(1)'), k = li.querySelector('input').dataset.k, m = kanto.game.list.find(m => m.tr.some(t => t.k === k)), t = m.tr.find(t => t.k === k); return {m: m.n, x: (t.x + .5) * 16, y: (t.y + .5) * 16}; });
  await tap('#comp [data-c=t] li:nth-child(1) > button'); await p.sleep(400); const at = await p.evaluate(() => ({m: kanto.current && kanto.current.n, ...kanto.local.pulse, pane: !document.querySelector('#comp').hidden})); ok(at.m === to.m && at.x === to.x && at.y === to.y && !at.pane, 'a trainer opens the map and is highlighted', [to, at]);
  await p.goBack(); await wait(400); ok(await p.evaluate(() => !kanto.current && kanto.entry.depth === 0), 'back leads to the region'); await open(); ok(await p.locator('#comp [data-c=t] li').count() > 100, 'the pane remembers what was open'); await tap('#comp [data-c=mon] h3 button');
  await p.locator('#comp [data-c=mon] li > button[aria-expanded]').first()[dev === 'phone' ? 'tap' : 'click'](); const l = await p.locator('#comp .on button').count(), name = await p.locator('#comp .on button').nth(1).innerText(); await p.locator('#comp .on button').nth(1)[dev === 'phone' ? 'tap' : 'click'](); await wait(400); ok(l > 1 && await p.evaluate(() => kanto.current.n) === name, 'a species on several maps: choose one', [l, name]);
  if (dev === 'desktop') { await open(); ok(await p.locator('#comp .drawer').evaluate(e => e.getBoundingClientRect().right === innerWidth && e.getBoundingClientRect().width < innerWidth / 2), 'over an open map, on the right'); await tap(`#cVer [data-v=${C}]`); await p.waitForFunction(g => kanto.game.game === g, C); await wait(400); await p.keyboard.press('Escape'); await wait(400); ok(await p.evaluate(() => !!kanto.current && kanto.level === 0 && kanto.entry.depth === 1), 'change the game there, Esc: the same map'); }

  // filter, hide completed, mode is remembered
  await boot(A, {[A]: ['own19', 'seen19']}, {hide: true}); await open(); await unfold(); ok(await p.locator('[name=cShow][value=miss]').isChecked() && !await p.locator('#comp [data-k=own19]').count(), 'Hide completed: starts with what is missing'); const n0 = await p.locator('#comp [data-c=mon] li').count(); await tap('#comp [data-k=own16]'); await wait(); ok(await p.locator('#comp [data-c=mon] li').count() === n0, 'a ticked row stays');
  await p.evaluate(() => document.querySelector('[name=cShow][value=have]').click()); await wait(); ok(await p.locator('#comp [data-c=mon] li').count() === 2 && await p.locator('#comp li').count() === 2, 'Have: only those'); await p.evaluate(() => document.querySelector('#cFull').click()); await again(A); ok(await p.evaluate(() => kanto.fullOn()) && (await four())[2][1] === MAX, 'Full Completion Mode is remembered');
  await boot(A, {[B]: ['sav']}); ok(await p.evaluate(() => kanto.fullOn()), 'on after an import, before any choice'); await open(); await p.evaluate(() => document.querySelector('#cFull').click()); await again(A); ok(!await p.evaluate(() => kanto.fullOn()), 'and can be turned off');

  // the button at several sizes: on screen, not under or over another control
  const size0 = p.viewportSize(); for (const [w, h] of [[320, 480], [375, 629], [812, 300], [700, 500], [1280, 800]]) { await p.setViewportSize({width: w, height: h}); await p.sleep(150); const r = await p.evaluate(() => { const q = e => e.getBoundingClientRect(), c = q(document.querySelector('#compBtn')), hit = [...document.querySelectorAll('#menuBtn,#ver,#pal,#allBtn,#regionZoom,#roamBtn')].filter(e => { const o = q(e); return o.width && c.left < o.right && o.left < c.right && c.top < o.bottom && o.top < c.bottom; }).map(e => e.id), e = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return {hit, in: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.width >= 44 && c.height >= 44, top: !!e && !!e.closest('#compBtn')}; }); ok(!r.hit.length && r.in && r.top, `the button at ${w}x${h}`, r); }
  await p.setViewportSize(size0); await wait();

  // speed: every list open, all rows
  await boot(A, {}, {full: true}); await open(); const ms = await p.evaluate(async () => {
    const out = {}, b = document.querySelector('#compBody'), pause = () => new Promise(r => setTimeout(r)), cost = f => { const t = performance.now(); f(); void b.scrollHeight; return Math.round(performance.now() - t); }; let slice = 0;
    for (const h of document.querySelectorAll('#comp h3 button')) { const t0 = performance.now(), id = h.closest('section').dataset.c; out[id] = [cost(() => h.click())]; while (todo.length) { slice = Math.max(slice, cost(() => pump())); await pause(); } out[id].push(Math.round(performance.now() - t0)); }
    const i = document.querySelector('#comp [data-c=t] input'); out.tick = cost(() => i.click()); out.slice = slice; out.rows = document.querySelectorAll('#comp li').length; return out; });
  ok(Object.values(ms).every(v => !Array.isArray(v) || v[0] < 200) && ms.slice < 200 && ms.tick < 200, 'milliseconds until a list shows, until it is whole; a tick with all of them open; the longest slice', ms); ok(await p.evaluate(() => { const b = document.querySelector('#compBody'); return b.scrollWidth <= b.clientWidth; }), 'nothing sticks out sideways');
  ok(!s.errors.length && !s.external.length, 'no console errors, no external requests', [...s.errors, ...s.external]);
  await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
