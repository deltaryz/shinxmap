// Acceptance 2, page side. Dumps what the live page drew and listed, for parity.py to compare.
// usage: dump.js pixels|data
const L = require('./lib.js'), fs = require('fs'), path = require('path'), os = require('os');
const OUT = process.env.PARITY_DIR || path.join(os.tmpdir(), 'parity'); fs.mkdirSync(OUT, {recursive: true});
(async () => {
  const s = await L.start('webkit');
  if (process.argv[2] === 'pixels') {
    const ids = await s.page.evaluate(() => kanto.region.maps.map(m => m.id));
    for (const id of ids) {
      const url = await s.page.evaluate(id => { const m = kanto.game.maps[id], c = document.createElement('canvas'); c.width = m.pw; c.height = m.ph;
        const x = c.getContext('2d'); for (let cy = 0; cy * 512 < m.ph; cy++) for (let cx = 0; cx * 512 < m.pw; cx++) x.drawImage(kanto.chunk(m, 0, cx, cy), cx * 512, cy * 512);
        const u = c.toDataURL('image/png'); c.width = 0; return [u, m.rx, m.ry]; }, id);
      fs.writeFileSync(path.join(OUT, `map_${id}_${url[1]}_${url[2]}.png`), Buffer.from(url[0].split(',')[1], 'base64'));
    }
  } else for (const ver of ['rb', 'y']) {
    if (ver === 'y') { await s.page.tap('#ver [data-v=y]'); await s.page.waitForFunction(() => kanto.game.key === 'y'); }
    const d = await s.page.evaluate(() => {
      const $ = q => document.querySelector(q), all = (q, r = document) => [...r.querySelectorAll(q)], out = {};
      const txt = e => { const c = e.cloneNode(true); all('svg', c).forEach(v => v.replaceWith(v.getAttribute('aria-label') === 'male' ? '\u2642' : '\u2640')); return c.textContent; };
      const mons = r => all('.mon', r).map(m => [txt(m.children[0]), m.children[1].textContent, m.children[2].textContent, m.children[3].textContent]);
      const cols = sec => Object.fromEntries(all(`[data-s=${sec}] [data-ver]`).map(c => [c.dataset.ver, [c.querySelector('.vh span') ? c.querySelector('.vh span').textContent : '', mons(c)]]));
      for (const m of kanto.game.list) {
        // open through the public path: an outdoor tap, then any way-out button would do; here the page's own opener
        kanto.region.o.tap({mark: {d: [[m.id, null, null]]}});
        out[m.id] = {title: $('#title').textContent, grass: cols('grass'), surf: cols('surf'), rod: cols('fish'), fish: !!$('[data-s=fish]'),
          old: all('[data-s=fish] .cols').slice(0, 2).map(mons),
          items: all('[data-s=items] button').map(b => [b.dataset.at, b.textContent]), hidden: all('[data-s=hidden] button').map(b => [b.dataset.at, b.textContent]),
          tr: all('.tr').map(t => ({at: t.querySelector('button').dataset.at, id: t.querySelector('button').textContent, name: txt(t.querySelector('header b')), party: all('.pk', t).map(p => [txt(p).slice(0, txt(p).length - all('li', p).reduce((a, l) => a + l.textContent.length, 0)), all('li', p).map(l => l.textContent)])})),
          beams: m.tr.map(t => kanto.sightTiles(t))};
      }
      return out;
    });
    fs.writeFileSync(path.join(OUT, ver + '.json'), JSON.stringify(d));
  }
  L.ok(!s.errors.length, 'no console errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
