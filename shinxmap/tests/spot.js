// The "Saved here" marker on the region, outdoors and for a save made indoors (made-up saves): spot.js webkit|chromium. Writes shots/spot_*.png
const L = require('./lib.js'), {ok} = L, F = require('./save_fixtures.js'), eng = process.argv[2] || 'chromium';
(async () => {
  for (const [dev, gen, game, place] of [['phone', 'gen1', 'red', 'out'], ['desktop', 'gen1', 'red', 'in'], ['phone', 'gen2', 'crystal', 'out'], ['desktop', 'gen2', 'crystal', 'in']]) {
    const s = await L.start(eng, dev === 'phone', 2, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
    await p.evaluate(() => document.querySelector('#menuBtn').click()); await p.evaluate(() => document.querySelector('#optBody').offsetParent || document.querySelector('#optBtn').click()); await p.evaluate(() => { const o = document.querySelector('#oTrack'); if (!o.checked) o.click(); });
    await p.locator('#iFile').setInputFiles({name: game + '.sav', mimeType: 'application/octet-stream', buffer: Buffer.from(F.make(game).d)}); await p.waitForSelector('#imp [data-do=replace]'); await p.evaluate(() => document.querySelector('#imp [data-do=replace]').click()); await p.waitForTimeout(300);
    if (place === 'in') {                                   // the same save made in a house: the marker stands in the house itself, with the interiors off at its door
      await p.evaluate(([g, q]) => { const k = 'shinxmap.v1.at.' + g, a = JSON.parse(localStorage.getItem(k)); a.p = q; localStorage.setItem(k, JSON.stringify(a)); }, [game, gen === 'gen1' ? [37, 3, 6] : ['24.5', 4, 8]]);
      await p.goto('about:blank'); await p.goto(s.url); await p.waitForFunction(() => window.kanto && kanto.game && kanto.info); await p.waitForTimeout(400);
    }
    await p.evaluate(() => { const b = document.querySelector('#imp [data-do=no]'); if (b) b.click(); const c = document.querySelector('#optClose'); if (c) c.click(); }); await p.waitForTimeout(500);
    const at = await p.evaluate(() => { const q = kanto.savedSpot(); if (!q) return null; const m = q[0], t = m.rx !== undefined && m.rx !== null ? m : kanto.game.maps[document.body.dataset.gen === '2' ? Object.values(kanto.game.maps).find(m => m.n === 'New Bark Town').id : 0]; kanto.region.center(t.rx + (t === m ? q[1] * 16 : t.pw / 2), t.ry + (t === m ? q[2] * 16 : t.ph / 2), 1.5); return [m.n, q[1], q[2], t.n]; }); ok(at, `${gen} ${dev}`, at); await p.waitForTimeout(500);
    await s.shot(`spot_${gen}_${dev}_${eng}`); ok(!s.errors.length, 'no errors', s.errors); await s.end();
  }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
