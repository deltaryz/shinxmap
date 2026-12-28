// The five numbers in the menu: status.js webkit|chromium gen1|gen2. Ticks every checkbox of every map in every game, then does the same with an imported save.
const L = require('./lib.js'), {ok} = L, [eng = 'chromium', gen = 'gen1'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, true, 1, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
  await p.locator('#menuBtn').tap(); ok(!await p.locator('#quick').isVisible(), 'tracker off: no numbers'); await p.keyboard.press('Escape');
  for (const [view, game] of gen === 'gen1' ? [['rb', 'red'], ['rb', 'blue'], ['y', 'yellow']] : [['gs', 'gold'], ['gs', 'silver'], ['c', 'crystal']]) {
    await p.evaluate(([view, game]) => { localStorage.clear(); localStorage.setItem('shinxmap.v1.options', JSON.stringify({on: true})); localStorage.setItem((document.body.dataset.gen === '2' ? 'gen2.' : 'kanto.') + 'ver', game); location.hash = ''; }, [view, game]);
    await p.goto('about:blank'); await p.goto(s.url); await p.waitForFunction(v => window.kanto && kanto.game && kanto.game.game === v && kanto.info, game);
    const zero = await p.evaluate(() => kanto.four()); ok(zero.length === 5 && zero.every((q, i) => q[0] === 0 && q[1] > (i < 4 ? 60 : 7)), `${game}: starts at zero`, zero);
    const r = await p.evaluate(() => {
      const all = new Set(), info = document.querySelector('#info'), tick = () => { for (const i of info.querySelectorAll('input[data-k]')) all.add(i.dataset.k); for (let i, n = 0; (i = info.querySelector('input[data-k]:not(:checked)')) && n < 500; n++) i.click(); };
      for (const m of Object.values(kanto.game.maps)) {
        kanto.open(m.id); tick();
        const names = [...new Set([...info.querySelectorAll('input[data-pick]')].map(i => i.name))];
        for (const n of names) for (const v of [...info.querySelectorAll(`input[name="${n}"]`)].map(i => i.value)) { const i = info.querySelector(`input[name="${n}"][value="${v}"]`); if (i && !i.checked) { i.checked = true; i.dispatchEvent(new Event('change', {bubbles: true})); tick(); } }
      }
      { setKeys(Object.fromEntries(dexList(kanto.game.game).flatMap(i => ['seen' + i, 'own' + i]).map(k => [k, true]))); }      // what is on no map or takes a trade stands in the completion pane
      const c = new Set(kanto.checks()), n = kanto.info[kanto.game.key].n, f = kanto.master.f[kanto.game.key], count = [...n.i, ...n.t, ...f.key, ...f.hm, ...f.out].filter(k => !(kanto.game.nv || []).includes(k)), pokemon = [...all].filter(k => /^own/.test(k) && k !== 'own251').length === kanto.master.sp[kanto.game.game].length;
      return {four: kanto.four(), missing: count.filter(k => !k.split('|').some(q => all.has(q))), checked: c.size, all: all.size, extra: [...all].filter(k => !/^(seen|own)/.test(k) && !count.includes(k)).length, pokemon};
    });
    ok(r.four.every(q => q[0] === q[1]) && !r.missing.length && r.pokemon,
      `${game}: ticking everything gives N/N on all five`, r);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); if (await p.evaluate(() => !document.querySelector('#sheet').hidden)) await p.keyboard.press('Escape');
    await p.waitForTimeout(200); await p.locator('#menuBtn').tap(); const t = (await p.locator('#quick').innerText()).replace(/\s+/g, ' ').trim(); ok(t === `${r.four[0].join('/')} Items ${r.four[1].join('/')} Trainers ${r.four[2].join('/')} Seen ${r.four[3].join('/')} Caught ${r.four[4].join('/')} Events`, `${game}: shown`, t); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    // an imported save (marker 'sav'): 150 or 249, Mew and Celebi ticked or not, and every item and trainer, whether a save can prove it or not. What is Unobtainable (Crystal's GS Balls) is in no total
    const two = await p.evaluate(game => { const k = 'shinxmap.v1.save.' + game, n = kanto.info[kanto.game.key].n, have = kanto.checks(), set = l => { localStorage.setItem(k, JSON.stringify({k: [...new Set(l)]})); dispatchEvent(new StorageEvent('storage', {key: k})); return kanto.four(); };
      const max = document.body.dataset.gen === '2' ? 251 : 151, dex = Array.from({length: max}, (_, i) => ['seen' + (i + 1), 'own' + (i + 1)]).flat(); return {max: max === 251 ? 249 : 150, empty: set(['sav']), site: set(['sav', ...have]), save: set(['sav', ...dex, ...n.I.flatMap(k => k.split('|')), ...n.T]), full: set(['sav', ...dex, ...n.I.flatMap(k => k.split('|')), ...n.T, ...n.xi, ...n.xt, ...n.e]), xi: n.xi.filter(k => !neverIn(G.key, k)).length, xt: n.xt.filter(k => !neverIn(G.key, k)).length}; }, game);
    ok(two.empty.every(q => q[0] === 0) && two.empty[2][1] === two.max && two.empty[3][1] === two.max, `${game}, save: starts at zero, ${two.max} Pokemon`, two.empty);
    ok(two.save[0][1] - two.save[0][0] === two.xi && two.save[1][1] - two.save[1][0] === two.xt && two.save[3][0] === two.max, `${game}, save: only what has no flag is left to tick by hand`, two.save);
    ok(two.full.every(q => q[0] === q[1]), `${game}, save: everything gives N/N`, two.full);
    ok(two.site.every(q => q[0] <= q[1]) && two.site[1][0] === two.site[1][1], `${game}, save plus every tick`, two.site);
  }
  ok(!s.errors.length && !s.external.length, 'no console errors, no external requests', [...s.errors, ...s.external]);
  await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
