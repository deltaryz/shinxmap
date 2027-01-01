// No text in a stand-in font while the page loads (delta): fonts_first.js webkit|chromium phone|desktop. Fonts held back: "block" keeps the words unseen until they are here (a screenshot would wait for them), and both are asked for before any script runs.
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 1, ''), p = s.page, front = s.url; await p.emulateMedia({reducedMotion: 'reduce'});
  for (const page of ['', 'gen1/index.html', 'gen2/index.html', 'gen3/frlg/index.html']) {
    const asked = []; let free; const gate = new Promise(f => { free = f; }); await p.route(/woff2/, async r => { asked.push(r.request().url().replace(/.*fonts\/|\?.*/g, '')); await gate; await r.continue().catch(() => {}); });
    await p.goto(front + page, {waitUntil: 'commit'}); await p.waitForFunction(() => document.querySelector('h1, h2, button') && document.styleSheets.length); await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({faces: [...document.fonts].map(f => [f.family, f.status, f.display]), links: [...document.querySelectorAll('link[rel=preload][as=font]')].map(l => l.href.replace(/.*fonts\//, ''))}));
    ok(r.links.sort().join() === 'grotesk.woff2,inter.woff2' && r.faces.length === 2 && r.faces.every(f => f[2] === 'block'), `${page || 'front page'}: both fonts are preloaded, no stand-in meanwhile`, {...r, asked});
    free(); await p.evaluate(() => document.fonts.ready); ok(await p.evaluate(() => document.fonts.check('700 15px Grotesk') && document.fonts.check('400 15px Inter')), `${page || 'front page'}: then both are used`); await p.unroute(/woff2/);
  }
  await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
