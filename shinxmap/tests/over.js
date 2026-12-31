// A save of the other generation opens its page: over.js ENGINE phone|desktop
const L = require('./lib.js'), {ok} = L, F = require('./save_fixtures.js'), path = require('path'), [eng, dev] = process.argv.slice(2);
(async () => { for (const [from, make, name, game, title, to] of [['gen2', 'red', 'Pokemon Red.sav', 'red', 'Red', 'gen1'], ['gen1', 'crystal', 'x.sav', 'crystal', 'Crystal', 'gen2'], ['gen1', 'crystalJP', 'x.sav', 'crystal-jp', 'Crystal (JP)', 'gen2']]) {
  const s = await L.start(eng, dev === 'phone', 2, from + '/index.html'), p = s.page, D = F.make(make).d;
  await p.evaluate(g => localStorage.setItem('shinxmap.v1.save.' + g, JSON.stringify({k: ['seen1']})), game);
  const give = async () => { await p.evaluate(([d, n]) => { takeFiles([new File([new Uint8Array(d)], n)]); }, [[...D], name]); await p.waitForFunction(() => !document.querySelector('#imp').hidden && !/Reading/.test(document.querySelector('#imp').textContent)); };
  const saved = () => p.evaluate(g => JSON.parse(localStorage.getItem('shinxmap.v1.save.' + g)).k.length, game), landed = async () => { await p.waitForURL(u => u.pathname.includes('/' + to + '/')); await p.waitForFunction(() => window.kanto && kanto.game && !document.querySelector('#imp').hidden, null, {timeout: 15000}); };
  await give(); await p.locator('#imp [data-do=replace]').click(); await landed();
  const q = await p.evaluate(() => [kanto.game.game, document.querySelector('#impTitle').textContent, opts.on, checks().size, document.querySelector('#ver [aria-pressed=true], #ver .on') && document.querySelector('#ver [aria-pressed=true], #ver .on').textContent]); ok(q[0] === game && q[1] === title + ' imported' && q[2] && q[3] > 50, `${from}: ${make} opens ${to}, says so, progress is there`, q);
  await p.screenshot({path: path.join(L.SHOTS, `over_${game}.png`)});
  await p.locator('#imp [data-do=undo]').click(); await p.waitForTimeout(200); ok(await saved() === 1 && await p.evaluate(() => document.querySelector('#imp').hidden), 'undo there brings the old progress back');
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await p.waitForTimeout(400); ok(await p.evaluate(() => document.querySelector('#imp').hidden), 'said once only');
  await p.goBack().catch(() => {}); await p.waitForTimeout(600); ok(await p.evaluate(() => document.querySelector('#imp').hidden), 'back: no card left open', await p.evaluate(() => location.pathname));
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); } L.done ? L.done() : process.exit(0); })().catch(e => { console.log('FAIL', e); process.exit(1); });
