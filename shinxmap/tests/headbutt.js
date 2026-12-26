// The site against headbutt_rom.json (written by headbutt_rom.py from the real game routine): headbutt.js webkit|chromium phone|desktop
const L = require('./lib.js'), {ok} = L, [eng = 'chromium', dev = 'phone'] = process.argv.slice(2), R = JSON.parse(require('fs').readFileSync(__dirname + '/headbutt_rom.json'));
(async () => {
  const s = await L.start(eng, dev === 'phone', 2, 'gen2/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
  const press = q => p.evaluate(q => document.querySelector(q).click(), q), set = async o => { await p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); await p.waitForTimeout(150); };
  for (const [v, g] of [['gold', 'gold'], ['crystal', 'crystal']]) {
    await press(`#ver [data-v=${v}]`); await p.waitForFunction(v => kanto.game.game === v, v); await p.waitForTimeout(200);
    const r = await p.evaluate(({R, ids}) => {
      const out = {same: 0, bad: [], trees: 0, extra: [], missed: [], maps: [], notable: []}, by = Object.fromEntries(Object.values(kanto.game.maps).map(m => [m.c, m]));
      for (const [c, q] of Object.entries(R)) {
        const m = by[c], mine = new Set((m.hb || []).map(t => t.join())), all = new Map(q.trees.map(t => [t[0] + ',' + t[1], t]));
        if (!m.hb) { if (q.trees.length) out.notable.push([m.n, q.trees.length, !!m.e.tree]); continue; } out.maps.push(m.n); out.trees += mine.size;
        for (const k of mine) { if (!all.has(k)) { out.extra.push([m.n, k]); continue; } const t = all.get(k); if (!t[2]) out.missed.push([m.n, k, 'only from water or another map']); ids.forEach((id, i) => { const got = [2, 1, 0][kanto.treeTier(t[0], t[1], id)]; got === t[3][i] ? out.same++ : out.bad.push([m.n, k, id, got, t[3][i]]); }); }
        for (const [k, t] of all) if (t[2] && !mine.has(k)) out.bad.push([m.n, k, 'not marked']);
      }
      out.without = Object.values(kanto.game.maps).filter(m => m.hb && !R[m.c]).map(m => m.n); return out;
    }, {R: R[g], ids: R.ids});
    ok(!r.bad.length && !r.extra.length && !r.without.length && r.same === r.trees * 10, `${g}: ${r.trees} trees x 10 last digits equal the game`, {same: r.same, bad: r.bad.slice(0, 5), extra: r.extra.slice(0, 5), without: r.without}); console.log('  from water or a neighbour map only:', JSON.stringify(r.missed)); console.log('  trees without a table:', JSON.stringify(r.notable));
  }
  // drawn where and only when it should be, in every color mode
  await press('#ver [data-v=gold]'); await p.waitForFunction(() => kanto.game.game === 'gold');
  const shot = () => p.evaluate(async () => { await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); const m = kanto.current, v = kanto.local, d = v.c.getContext('2d'), out = {}; const lab = [...m.vi, ...m.hi, ...(m.xt || []).map(i => [i[1], i[2]])]; m.hb.forEach(([x, y]) => { if (lab.some(l => Math.abs(l[0] - x) < 4 && Math.abs(l[1] - y) < 3)) return; const px = ((x + .5) * 16 - v.x) * v.s * v.d, py = ((y + .5) * 16 - v.y) * v.s * v.d, r = 8 * v.s * v.d; if (px < r || py < r || px > v.c.width - r || py > v.c.height - r) return; const q = d.getImageData(px - r, py - r, r * 2, r * 2).data, seen = {'#ffffff': 0, '#35d6ff': 0, '#ff9a3d': 0}; for (let i = 0; i < q.length; i += 4) { const h = '#' + [q[i], q[i + 1], q[i + 2]].map(n => n.toString(16).padStart(2, '0')).join(''); if (h in seen) seen[h]++; } out[x + ',' + y] = seen; }); return out; });
  await set({}); await p.evaluate(() => { const m = Object.values(kanto.game.maps).find(m => m.n === 'Route 32'); kanto.open(m.id); const near = t => m.hb.filter(q => Math.abs(q[0] - t[0]) < 4 && Math.abs(q[1] - t[1]) < 5).length; window.spot = m.hb.reduce((a, b) => near(b) > near(a) ? b : a).map(n => n * 16 + 8); kanto.local.center(...spot, 1); }); await p.waitForTimeout(200); const off = await shot(); ok(Object.values(off).every(s => !s['#35d6ff'] && !s['#ff9a3d']), 'off: nothing drawn', Object.keys(off).length);
  for (const pal of ['gray', 'green', 'sgb', 'gbc']) { await press(`#pal [data-v=${pal}]`); await set({hb: true, id: {gs: 12345}}); await p.evaluate(() => kanto.local.center(...spot, 1)); await p.waitForTimeout(100);
    const on = await shot(), r = await p.evaluate(on => Object.entries(on).filter(([k, s]) => { const t = kanto.treeTier(...k.split(',').map(Number), 12345), c = ['#ffffff', '#35d6ff', '#ff9a3d']; return s[c[t]] < 12 || c.some((q, i) => i && i !== t && s[q]); }), on); ok(!r.length && Object.keys(on).length > 5, `${pal}: every visible tree has its own sign`, [Object.keys(on).length, r.slice(0, 2)]); }
  await s.shot(`hb_${eng}_${dev}`);
  // the field
  await set({}); await press('#close'); await p.waitForTimeout(300); await press('#menuBtn'); await p.waitForTimeout(200); await press('#optBtn'); await p.waitForTimeout(200); await p.locator('#oTree').click({force: true}); const id = p.locator('#oId'); ok(await id.isVisible(), 'asks for the ID');
  for (const [t, good] of [['65536', false], ['12a', false], ['-1', false], ['65535', true], ['0', true], ['00042', true]]) { await id.fill(t); const o = await p.evaluate(() => [kanto.opts.id.gold, document.querySelector('#idBad').textContent]); ok(good ? o[0] === +t && !o[1] : !!o[1], `ID ${t} ${good ? 'taken' : 'refused'}`, o); }
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await p.waitForTimeout(300); ok(await p.evaluate(() => kanto.opts.hb && kanto.opts.id.gold === 42 && document.querySelector('#hbBox').hidden), 'toggle and ID remembered, no key on the overworld');
  const seen = await p.evaluate(() => { const m = kanto.game.list.find(m => m.rx !== undefined && m.hb && m.hb.length > 3), was = {hb: opts.hb, all: opts.all, layers: opts.layers}, look = (hb, all) => { setOpt({hb, all}); region.center(m.rx + m.hb[0][0] * 16, m.ry + m.hb[0][1] * 16, 1); region.dirty(); region.draw(performance.now()); return region.c.toDataURL(); };
    const r = [look(true, true) !== look(false, true), look(true, false) === look(false, false)]; setOpt(was); region.dirty(); return r; });
  ok(seen[0], 'overworld: scores with the layers on'); ok(seen[1], 'overworld: no scores with the layers off');
  const keyOn = has => p.evaluate(async has => { const m = Object.values(kanto.game.maps).find(m => !!(m.hb && m.hb.length) === has); kanto.open(m.id); await new Promise(f => setTimeout(f, 400)); const e = document.querySelector('#hbBox'), b = e.getBoundingClientRect(), q = document.querySelector('#pane').getBoundingClientRect(); return [e.hidden, e.textContent, b.width > 0 && b.top >= q.top && b.top - q.top < 20 && b.left >= q.left && b.right <= q.right && Math.abs(b.left + b.right - q.left - q.right) < 3]; }, has);
  const k1 = await keyOn(true); await s.shot(`hbkey_${eng}_${dev}`); const k2 = await keyOn(false); ok(!k1[0] && /80%.*50%.*10%/.test(k1[1]) && k1[2] && k2[0], 'key: on top of an open map with trees, on no other', [k1, k2[0]]);
  ok(!s.errors.length, 'no console errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
