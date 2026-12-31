// Progress tracker, driven as a player would: tracker.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, {shadesOff} = require('./lib_ok.js'), [eng = 'chromium', dev = 'phone', gen = 'gen1'] = process.argv.slice(2), G1 = gen === 'gen1';
const [A, B, V1, V2, MAP] = G1 ? ['red', 'blue', 'red', 'yellow', 'Route 25'] : ['gold', 'silver', 'gold', 'crystal', 'Route 32'], T3 = G1 ? 'yellow' : 'crystal';
(async () => {
  const s = await L.start(eng, dev === 'phone', 1, gen + '/index.html'), p = s.page, tap = async q => { await p.locator(q).first().scrollIntoViewIfNeeded(); dev === 'phone' ? await p.locator(q).first().tap() : await p.locator(q).first().click(); await p.waitForTimeout(120); };
  await p.emulateMedia({reducedMotion: 'reduce'});
  const ready = async () => { await p.waitForFunction(() => window.kanto && kanto.game); await p.waitForTimeout(250); };
  const still = () => p.waitForFunction(() => kanto.idle, null, {timeout: 8000}), open = async n => { await p.evaluate(n => kanto.open(Object.values(kanto.game.maps).find(m => m.n === n).id), n); await p.waitForTimeout(250); await still(); };
  /* the text to the letter, the places of the pictures too. The shadow of a picture stands in the style of its slot, with an image that each load of the page makes anew: shadesOff() looks after it */
  const html = async () => (await p.locator('#info').innerHTML()).replace(/(<span class="sp"[^>]*?) style="[^"]*"/g, '$1');
  const options = async () => { if (!await p.locator('#optBody').isVisible()) { if (!await p.locator('#optBtn').isVisible()) await tap('#menuBtn'); await tap('#optBtn'); } };
  const away = async () => { while (await p.evaluate(() => kanto.level) > 0) { await p.keyboard.press('Escape'); await p.waitForTimeout(250); } };
  const track = async () => { await away(); await tap('#menuBtn'); await tap('#oTrack'); await options(); };      // the switch sits above the Options button
  const saved = g => p.evaluate(g => (JSON.parse(localStorage.getItem('shinxmap.v1.save.' + g)) || {k: []}).k, g), game = async v => { await p.evaluate(v => document.querySelector(`#ver [data-v=${v}]`).click(), v); await p.waitForFunction(v => kanto.game.game === v, v); await p.waitForTimeout(250); };
  const boxes = () => p.locator('#info input[data-k]').count(), text = q => p.locator(q).first().innerText();
  // off: nothing to see
  await open(MAP); ok(await boxes() === 0 && !await p.locator('#prog, .ck, .done').count(), 'off by default: no checkbox, no progress line');
  await p.waitForFunction(() => !opts.balls || !!balls); await p.waitForTimeout(100); await still();      // the rows are written again when the numbers for the balls have come
  const plainHtml = await html(); await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300);
  await tap('#menuBtn'); const place = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('#track'), b = r('#optBtn'); return [a.bottom <= b.top + 1, a.height >= 44, a.left >= 0 && a.right <= innerWidth, !document.querySelector('#oTrack').checked]; }); ok(place.every(Boolean), 'the switch is above the Options button, off', place); await p.screenshot({path: require('path').join(L.SHOTS, `switch_${gen}_${dev}.png`)});
  await tap('#optBtn'); const last = await p.evaluate(() => { const l = [...document.querySelectorAll('#optBody>*')], t = document.querySelector('#trackOpts'); return [l[l.length - 1] === t, !!t.querySelector('#oHide') && !!t.querySelector('#iFile') && !!t.querySelector('#bCopy') && !!t.querySelector('#bSaid'), !document.querySelector('#optBody #oTrack')]; }); ok(last.every(Boolean), 'off: the tracker settings are at the bottom of the options all the same', last); await p.screenshot({path: require('path').join(L.SHOTS, `options_${gen}_${dev}.png`)}); await track(); await away();
  // check one of each kind
  await open(MAP); const n0 = await boxes(); ok(n0 > 10, 'on: checkboxes appear', n0);
  const kinds = await p.evaluate(() => { const m = kanto.current, one = m.tr.filter(t => !(t.re || []).some(q => q.t === 'Phone rematch')), l = [one[0].k, one[1].k, m.vk && m.vk[0], m.hk && m.hk[0], m.xk && m.xk[0]].filter(Boolean); return l; });
  for (const k of kinds) await tap(`#info input[data-k="${k}"]`);
  const mon = await p.evaluate(() => [...document.querySelectorAll('#info input[data-k^=own]')][0].dataset.k); await tap(`#info input[data-k=${mon}]`);
  const teams = await p.evaluate(k => kanto.current.tr.filter(t => k.includes(t.k)).flatMap(t => t.p.map(q => 'seen' + (kanto.master.dex.indexOf(q[0]) + 1))), kinds);      // a beaten team was seen (delta)
  let want = [...new Set([...kinds, ...teams, mon, mon.replace('own', 'seen')])].sort(); ok(JSON.stringify((await saved(A)).sort()) === JSON.stringify(want), 'saved under stable keys; caught also ticks seen', want);
  ok(await p.evaluate(k => [...document.querySelectorAll(`[data-row="${k}"]`)].every(r => r.classList.contains('done')), kinds[0]), 'row dimmed');
  ok(/^\d+ of \d+ items?\s+\d+ of \d+ trainers?\s+\d+ of \d+ Pok/.test(await text('#prog')) && await p.evaluate(() => document.querySelector('#prog').previousElementSibling.className === 'key' && [...document.querySelectorAll('#prog li')].every(l => { const [a, b] = l.textContent.match(/\d+/g); return (a === b) === (l.className === 'full'); })), 'progress: one line per count, below the legend, full ones marked', await text('#prog'));
  // uncheck seen clears caught
  await tap(`#info input[data-k=${mon.replace('own', 'seen')}]`); ok(!(await saved(A)).includes(mon), 'not seen means not caught'); await tap(`#info input[data-k=${mon}]`);
  // reload
  await p.reload(); await ready(); if (!await p.evaluate(() => kanto.current)) await open(MAP);
  ok(JSON.stringify((await saved(A)).sort()) === JSON.stringify(want) && await p.locator(`#info input[data-k="${kinds[0]}"]`).first().isChecked(), 'survives a reload');
  // the other two games: the buttons on top choose the tracked game
  await game(B); if (!await p.evaluate(() => kanto.current)) await open(MAP);
  ok(await p.locator('#info input[data-k]').count() > 5 && !await p.locator('#info input[data-k]:checked, #info .done').count(), `${B} starts empty`); await tap(`#info input[data-k="${kinds[1]}"]`);
  await game(V2); if (!await p.evaluate(() => kanto.current)) await open(MAP); ok(await p.locator('#info input[data-k]:checked').count() === 0, `${T3} starts empty`);
  await p.locator('#info input[data-k]').first().check({force: true}); const third = await saved(T3); ok(third.length > 0, `${T3} keeps its own`, third);
  await game(V1); ok((await saved(B)).filter(k => !k.startsWith('seen')).join() === kinds[1] && (await saved(A)).length === want.length, 'the three saves stay apart');
  await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await options(); ok(!await p.locator('[name=save]').count(), 'no second choice of game in the options');
  // hide completed
  await away(); await open(MAP); const rows = () => p.locator('#info [data-row], #info article.tr').count(), r0 = await rows();
  await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await options(); await tap('#oHide'); await away(); await open(MAP);
  const hid = await p.evaluate(ks => ks.filter(k => [...document.querySelectorAll(`#info [data-row="${k}"]`)].length > 0), [...kinds, mon]); ok(!hid.length && await rows() < r0, 'hide: every completed kind is gone', hid);
  ok(await p.evaluate(k => kanto.hidden(k), kinds[0]), 'hide: the trainer leaves the map too');
  const ids = await p.evaluate(() => [[...document.querySelectorAll('#info article.tr')].map(a => +a.id.slice(1)), kanto.current.tr.filter(t => !kanto.checks().includes(t.k)).map(t => t.id)]); ok(ids[1].length === await p.evaluate(() => kanto.current.tr.length - 2) && ids[0].join() === ids[1].join(), 'numbers stay the same', ids[0].slice(0, 4));
  const k3 = await p.evaluate(() => kanto.current.tr.filter(t => !kanto.checks().includes(t.k) && !(t.re || []).some(q => q.t === 'Phone rematch'))[0].k); await tap(`#info input[data-k="${k3}"]`); ok(await p.locator(`#info [data-row="${k3}"]`).count() > 0, 'a new check stays until the map is opened again');
  const only = await p.evaluate(() => { const e = [...document.querySelectorAll('#info input[data-k^=seen]:not(:checked)')][0]; e.click(); return e.dataset.k; });
  ok(/Show completed items \(\d+\)/.test(await text('#reveal')), 'show button with a count', await text('#reveal')); await tap('#reveal');
  ok(/Hide completed items/.test(await text('#reveal')) && await p.locator(`#info [data-row="${kinds[0]}"].was`).count() && await p.locator(`#info input[data-k="${kinds[0]}"]`).first().isChecked(), 'shown again: checked and in the completed color');
  await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await open(MAP); ok(/Show/.test(await text('#reveal')) && !await p.locator(`#info [data-row="${k3}"]`).count(), 'next visit starts hidden, the new check is gone too');
  ok(await p.locator(`#info [data-row="${only.replace('seen', 'own')}"]`).count() > 0, 'seen only is not complete');
  await p.evaluate(ks => { for (const i of document.querySelectorAll('#info section[data-s=trainers] input[data-k]:not(:checked)')) i.click(); }, 0); await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await open(MAP);
  ok(/All done \(\d+\)/.test(await text('section[data-s=trainers]')), 'a finished list says so', await text('section[data-s=trainers]'));
  // backup, erase, restore
  const all = {}; for (const g of [A, B, T3]) all[g] = (await saved(g)).sort().join();
  await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await options();
  const [d] = await Promise.all([p.waitForEvent('download'), tap('#bSave')]), file = await L.fileText(d); ok(/^shinxmap-\d{4}-\d\d-\d\d\.json$/.test(d.suggestedFilename()) && JSON.parse(file).v === 1, 'download', d.suggestedFilename());
  await p.evaluate(() => { window.clip = null; try { Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async t => { window.clip = t; }}}); } catch (e) { window.clip = String(e); } }); await tap('#bCopy'); ok(await p.evaluate(() => window.clip) === file, 'copy gives the same text', await text('#bSaid'));
  const N = {red: 'Red', gold: 'Gold'}[A], O = {blue: 'Blue', silver: 'Silver'}[B]; ok((await text(`.wipe[data-g=${A}] summary`)) === 'Reset ' + N && !await p.locator(`.wipe[data-g=${A}] .wGo`).isVisible(), 'reset is folded away and names the game');
  await tap(`.wipe[data-g=${A}] summary`); ok(await p.locator(`.wipe[data-g=${A}] .wGo`).isDisabled(), 'reset needs the name typed'); await p.locator(`.wipe[data-g=${A}] .wText`).fill(O); ok(await p.locator(`.wipe[data-g=${A}] .wGo`).isDisabled(), 'another name does not do'); await p.locator(`.wipe[data-g=${A}] .wText`).fill(N); await tap(`.wipe[data-g=${A}] .wGo`);
  ok(await p.locator('.wipe').count() === 2 && !await p.locator(`.wipe[data-g=${A}]`).count(), 'reset lists only the games with progress', await p.locator('.wipe summary').allInnerTexts());
  ok(!(await saved(A)).length && (await saved(B)).sort().join() === all[B] && (await saved(T3)).sort().join() === all[T3], 'reset erases one game only', await text('#bSaid'));
  await tap('#bLoad'); for (const bad of ['hello', file.slice(0, -9), '{"app":"other"}', file.replace('"v":1', '"v":9'), file.replace('["', '["<b>x","')]) { await p.locator('#bText').fill(bad); if (await p.locator('#bGo').count()) ok(false, 'a bad backup is refused', bad.slice(0, 30)); } ok(!(await saved(A)).length, 'bad backups change nothing', await text('#bInfo'));
  ok(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#bText')), b = getComputedStyle(document.querySelector('#optBody')); return (c.userSelect || c.webkitUserSelect) === 'text' && (b.userSelect || b.webkitUserSelect) === 'none'; }), 'the page is not selectable, the text field is');
  await p.locator('#bText').fill(file); await tap('#bGo'); const back = {}; for (const g of [A, B, T3]) back[g] = (await saved(g)).sort().join(); ok(JSON.stringify(back) === JSON.stringify(all), 'restore brings back all games', await text('#bSaid'));
  // off and on again
  await track(); await away(); await open(MAP); { const now = await html(), at = [...plainHtml].findIndex((c, i) => now[i] !== c), hid = await p.evaluate(k => kanto.hidden(k), kinds[0]); ok(now === plainHtml && !hid, 'off again: the page is exactly as before, hide has no effect', now === plainHtml ? {hid} : [plainHtml.length, now.length, plainHtml.slice(Math.max(0, at - 90), at + 90), now.slice(Math.max(0, at - 90), at + 90)]); const off = await p.evaluate(shadesOff); ok(!off.length, 'every shadow lies under its picture', off.slice(0, 5)); } ok((await saved(A)).sort().join() === all[A], 'off keeps the data');
  await p.evaluate(() => document.querySelector('#close').click()); await p.waitForTimeout(300); await track(); await tap('#oHide'); await away(); await open(MAP); ok(await p.locator(`#info input[data-k="${kinds[0]}"]`).first().isChecked(), 'on again: everything is back');
  // rows of variants
  await open(G1 ? 'Route 6' : 'Route 35'); const pick = async (k, v) => { const q = `#info input[data-pick=${k}][value="${v}"]`; await p.locator(q).first().scrollIntoViewIfNeeded(); const y = await p.locator(q).first().evaluate(e => e.getBoundingClientRect().top); await p.locator(q).first().click({force: true}); await p.waitForTimeout(80); return Math.abs(await p.locator(q).first().evaluate(e => e.getBoundingClientRect().top) - y); };
  const tot = await text('#prog'), fish = async () => p.locator('section[data-s=fish] .mon b').allInnerTexts(); const f0 = await fish(); const dy = await pick('rod', 2), f2 = await fish(); ok(f0.join() !== f2.join() && dy < 2, 'rod row switches the list and stays in place', [f0, f2, dy]);
  ok(await text('#prog') === tot, 'the other rods still count'); await open(G1 ? 'Route 11' : 'Route 34'); ok(await p.locator('#info input[data-pick=rod][value="2"]').isChecked(), 'the rod carries over to the next map'); await p.reload(); await ready(); await open(G1 ? 'Route 11' : 'Route 34'); ok(await p.locator('#info input[data-pick=rod][value="2"]').isChecked(), 'and over a reload');
  if (!G1) { await open('Route 32'); await pick('time', 0); const a = await p.locator('section[data-s=grass] .mon b').allInnerTexts(); await pick('time', 2); const b = await p.locator('section[data-s=grass] .mon b').allInnerTexts(); ok(a.join() !== b.join(), 'time row switches the grass', [a, b]); await open('Route 35'); ok(await p.locator('#info input[data-pick=time][value="2"]').first().isChecked(), 'time carries over'); await pick('swarm', 1); ok((await p.locator('section[data-s=grass] .mon b').allInnerTexts()).includes('Yanma'), 'swarm row'); }
  // a map with nothing to track looks the same with and without the tracker (delta)
  const gap = await p.evaluate(async () => { const was = opts.on, open = kanto.current.id, y = [], m = kanto.game.list.find(m => /Gate|Underground/.test(m.n) && (kanto.open(m.id), document.querySelector('#prog') && !document.querySelector('#prog').textContent)); if (!m) return ['no such map']; for (const on of [true, false]) { setOpt({on}); kanto.open(open); kanto.open(m.id); await new Promise(f => setTimeout(f, 150)); y.push(document.querySelector('.toc').getBoundingClientRect().top - document.querySelector('.key').getBoundingClientRect().top); } setOpt({on: was}); kanto.open(open); return y; }); ok(gap.length === 2 && gap[0] === gap[1], 'no empty space where there is nothing to track', gap); await p.waitForTimeout(150);
  // storage refused
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; }); await p.locator('#info input[data-k]').first().click({force: true}); await p.waitForTimeout(100); ok(/not saving/.test(await text('#prog')), 'says so when the browser does not save', await text('#prog .warn'));
  ok(!s.errors.length && !s.external.length, 'no console errors, nothing external', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
