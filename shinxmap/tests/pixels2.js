// Draws every outdoor Gen 2 map from the live page's own chunks (and a few indoor ones) to PNG, for pixels2.py. usage: pixels2.js gold|crystal outdir
const L = require('./lib.js'), fs = require('fs'), path = require('path');
(async () => { const [, , ver, out] = process.argv; fs.mkdirSync(out, {recursive: true}); const s = await L.start('chromium', true, 1, 'gen2/index.html');
  await s.page.tap(`#ver [data-v=${ver}]`); await s.page.waitForFunction(v => kanto.game.game === v, ver); await s.page.tap('#pal [data-v=gbc]'); await s.page.waitForTimeout(200);
  const ids = await s.page.evaluate(() => kanto.game.list.map(m => m.id));
  for (const id of ids) { const r = await s.page.evaluate(id => { const m = kanto.game.maps[id], c = document.createElement('canvas'); c.width = m.pw; c.height = m.ph; const x = c.getContext('2d');
      for (let cy = 0; cy * 512 < m.ph; cy++) for (let cx = 0; cx * 512 < m.pw; cx++) x.drawImage(kanto.chunk(m, 0, cx, cy), cx * 512, cy * 512); const u = c.toDataURL('image/png'); c.width = 0; return [m.c, u]; }, id);
    fs.writeFileSync(path.join(out, r[0] + '.png'), Buffer.from(r[1].split(',')[1], 'base64')); }
  console.log(ids.length, 'maps written'); await s.end(); })().catch(e => { console.error(e); process.exit(1); });
