// Berry and Apricorn trees are drawn on the map, pixel for pixel as in the game, in all four palettes and at every zoom step: fruit.js webkit|chromium phone|desktop [shots]
const L = require('./lib.js'), {ok} = L, fs = require('fs'), path = require('path'), [eng = 'webkit', dev = 'phone', shots] = process.argv.slice(2), phone = dev === 'phone';
(async () => {
  const s = await L.start(eng, phone, 2, 'gen2/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
  const png = g => 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, `../../gsc/${g}/gfx/sprites/fruit_tree.png`), 'base64');
  const same = await p.evaluate(async l => { const out = []; for (const u of l) { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, 16, 16).data; let bad = 0; for (let q = 0; q < 256; q++) if (Math.round((255 - d[q * 4]) / 85) !== (FRUIT[q >> 2] >> 2 * (q & 3) & 3)) bad++; out.push(bad); } return out; }, [png('pokegold'), png('pokecrystal')]);
  ok(same.join() === '0,0', 'the picture is the one of the games', same);
  for (const g of ['gold', 'crystal']) {
    await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const out = {trees: 0, bad: [], hollow: 0}, was = scheme;
      for (const sc of G.game === 'crystal' ? ['gbc'] : ['gray', 'green', 'sgb', 'gbc']) { scheme = sc; for (const m of G.list) for (const [k, tx, ty] of m.xt) if (k === 'tree') {
        out.trees++; if (m.nite || m.dark) out.bad.push([m.n, 'night']);
        const read = (l, x, y, n) => { const per = CHUNK << l, c = chunk(m, l, Math.floor(x / per), Math.floor(y / per)); return c.getContext('2d').getImageData((x % per) >> l, (y % per) >> l, n, n).data; };
        const full = read(0, tx * 16, ty * 16, 16), ink = G.palettes[sc][palKey(m)], rgb = h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)), leaf = sc === 'gbc' ? ['', '63ce08', '297300', '393939'] : ['', ink[0], ink[1], ink[3]];
        for (let q = 0; q < 256; q++) { const v = FRUIT[q >> 2] >> 2 * (q & 3) & 3; if (v ? rgb(leaf[v]).some((c, i) => c !== full[q * 4 + i]) : !ink.some(h => rgb(h).every((c, i) => c === full[q * 4 + i]))) { out.bad.push([m.n, sc, q]); break; } }
        for (const l of [1, 2, 3, 4]) { const f = 1 << l, n = 16 >> l, small = read(l, tx * 16, ty * 16, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let i = 0; i < 3; i++) { let a = 0; for (let v = 0; v < f; v++) for (let u = 0; u < f; u++) a += full[((y * f + v) * 16 + x * f + u) * 4 + i]; if (Math.abs(a / (f * f) - small[(y * n + x) * 4 + i]) > .51) out.bad.push([m.n, sc, 'step ' + l]); } }
      } } scheme = was; return out; });
    ok(r.trees === (g === 'crystal' ? 30 : 120) && !r.bad.length, `${g}: every tree in every palette, at full size and at four zoom steps`, [r.trees, r.bad.slice(0, 4)]);
  }
  for (const [n, sc] of [['Route 2', 'gbc'], ['Azalea Town', 'gbc'], ['Route 42', 'gbc']]) { await p.evaluate(n => { const m = kanto.game.list.find(m => m.n === n); kanto.open(m.id); }, n); await p.waitForTimeout(400); const b = p.locator('[data-s=fruit] button').first(); await b.scrollIntoViewIfNeeded(); await b.click(); await p.sleep(2600); if (shots) await s.shot(`fruit_${n.replace(/ /g, '')}_${eng}_${dev}`); }
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
