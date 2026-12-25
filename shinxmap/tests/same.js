// Two builds must look and read the same: same.js webkit|chromium phone|desktop OLD_SITE [NEW_SITE] [quick] [looks]
// Text: the data of every map in all six games, tracker off and on. Pixels: both canvases at every zoom step in every color mode, with every
// overlay switch, and screenshots of the front page, region, a map, menu, options and import dialog. `looks`: only the text (the style changed on purpose).
const L = require('./lib.js'), {ok} = L, F = require('./save_fixtures.js'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const [eng, dev, old, ...rest] = process.argv.slice(2), phone = dev === 'phone', quick = rest.includes('quick'), looks = rest.includes('looks'), site = rest.find(q => fs.existsSync(q)) || path.join(__dirname, '../site');
const saves = {}, save = g => saves[g] = saves[g] || Buffer.from(F.make(g).d);   // made-up saves are random: both builds get the same one
const sha = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 12);
async function look(dir) {
  const out = {text: {}, canvas: {}, shots: {}};
  for (const gen of ['gen1', 'gen2']) {
    const s = await L.start(eng, phone, phone ? 3 : 1, gen + '/index.html', 1, dir), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
    const games = gen === 'gen1' ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal'], click = q => p.evaluate(q => document.querySelector(q).click(), q), wait = t => p.waitForTimeout(t);
    const game = async g => { await click(`#ver [data-v=${g}]`); await p.waitForFunction(g => kanto.game.game === g, g); };
    const opts = async o => { await p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); await wait(150); };
    const shot = async n => { await p.waitForFunction(() => kanto.idle); await wait(350); out.shots[`${gen} ${n}`] = await p.screenshot({animations: 'disabled', caret: 'hide'}); };
    // up to 2.4.4 the corners of frames were round or sharp depending on what an earlier frame had drawn last (single corner pixels); here: always round
    await p.evaluate(() => { for (const k of ['stroke', 'strokeRect']) { const P = CanvasRenderingContext2D.prototype, f = P[k]; P[k] = function (...a) { const j = this.lineJoin; this.lineJoin = 'round'; f.apply(this, a); this.lineJoin = j; }; } });
    await p.evaluate(() => document.fonts.ready); await p.evaluate(() => kanto.region.dirty()); await shot('region');
    for (const on of [false, true]) for (const g of games) {
      await game(g); if (on) await p.evaluate(g => { const l = Object.values(kanto.game.maps).flatMap(m => [...m.tr.map(t => t.k), ...(m.vk || []), ...(m.hk || [])]).filter((k, i) => k && i % 3 === 0); localStorage.setItem('shinxmap.v1.save.' + g, JSON.stringify({k: [...l, 'own16', 'seen16', 'own19', 'seen19']})); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.save.' + g})); }, g);
      await opts({on, v: {time: 1}, id: {gold: 12345, silver: 1, crystal: 7}});
      Object.assign(out.text, await p.evaluate(([on, g]) => Object.fromEntries(Object.values(kanto.game.maps).map(m => { kanto.open(m.id); return [`${g} ${on} ${m.n}`, document.querySelector('#info').innerHTML.replace(/\s+/g, ' ') + document.querySelector('#where').textContent]; })), [on, g]));
    }
    for (const k of Object.keys(out.text)) if (out.text[k].length > 12) out.text[k] = sha(out.text[k]);
    await click('#close'); await wait(200);
    if (!looks) {
      const canvas = async (n, o, g, name) => { await game(g); await opts(o); Object.assign(out.canvas, await p.evaluate(async ([n, name, pals, spots]) => {
        const r = {}, hash = c => { const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 7; for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0; return c.width + 'x' + c.height + ':' + h; }, frame = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(f))));
        const v = kanto[n];
        for (const pal of pals) { const b = document.querySelector(`#pal [data-v=${pal}]`); if (b.disabled) continue; b.click();
          for (const k of [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 3, 4, 6, 8]) { if (Math.abs(v.snapped(k / v.d) * v.d - k) > 1e-6) continue; for (const [i, [a, b]] of spots.entries()) { v.stop(); v.center(v.W * a, v.H * b, k / v.d); v.pulse = null; await frame(); r[`${name} ${pal} ${k} ${i}`] = hash(v.c); } } }
        return r; }, [n, `${gen} ${name}`, quick ? ['gbc'] : ['gray', 'green', 'sgb', 'gbc'], quick ? [[.45, .4]] : [[.45, .4], [.1, .1], [.8, .7]]])); };
      const all = {on: true, hide: false, hb: true, v: {time: 1}, id: {gold: 12345, silver: 1, crystal: 7}};
      for (const g of quick ? [games[0]] : [games[0], games[2]]) {
        await canvas('region', {id: all.id}, g, g + ' region'); await canvas('region', {...all, all: true}, g, g + ' region everything'); await canvas('region', {...all, hide: true, all: true}, g, g + ' region hide'); if (gen === 'gen2') { await canvas('region', {...all, roam: true}, g, g + ' region roamers'); await opts(all); }
        for (const m of gen === 'gen1' ? ['Route 25', 'Viridian Forest', 'Celadon Mart 1F', 'Power Plant'] : ['Route 32', 'Ilex Forest', 'Team Rocket Base B1F', 'Goldenrod Game Corner']) { await game(g); await p.evaluate(m => { const q = kanto.game.list.find(q => q.n === m); if (q) kanto.open(q.id); else throw new Error(m); }, m); await canvas('local', all, g, `${g} ${m}`); await canvas('local', {...all, hide: true}, g, `${g} ${m} hide`); await click('#close'); await wait(200); }
      }
      if (gen === 'gen1') await click('#pal [data-v=sgb]'); await game(games[0]); await opts({});
      await p.evaluate(m => kanto.open(kanto.game.list.find(q => q.n === m).id), gen === 'gen1' ? 'Route 25' : 'Route 32'); await p.evaluate(() => { const v = kanto.local; v.center(v.W / 2, v.H / 2, 1); v.pulse = null; }); await shot('map'); await p.evaluate(() => { kanto.scroller().scrollTop = 500; }); await shot('map data'); await opts(all); await shot('map data, tracker'); await click('#close'); await wait(200);
      await click('#menuBtn'); await shot('menu'); await click('#optBtn'); await shot('options'); await p.locator('#iFile').setInputFiles({name: 'a.sav', mimeType: 'application/octet-stream', buffer: save(games[0])}); await p.waitForSelector('#imp .acts [data-do]'); await p.waitForFunction(() => !/Reading/.test(document.querySelector('#imp').textContent)); await shot('import dialog');
    }
    ok(!s.errors.length, `${gen}: no script errors`, s.errors.slice(0, 3)); await s.end();
  }
  if (!looks) { const s = await L.start(eng, phone, 3, '', 1, dir); await s.page.evaluate(() => document.fonts.ready); await s.page.waitForTimeout(300); out.shots['front page'] = await s.page.screenshot(); await s.end(); }
  return out;
}
(async () => {
  const [a, b] = await Promise.all([look(old), look(site)]);
  for (const k of ['text', 'canvas', 'shots']) { const l = Object.keys(a[k]), bad = l.filter(q => k === 'shots' ? !b[k][q] || !a[k][q].equals(b[k][q]) : a[k][q] !== b[k][q]);
    if (l.length) ok(!bad.length && Object.keys(b[k]).length === l.length, `${{text: 'data of every map', canvas: 'canvas pixels', shots: 'screenshots'}[k]}: ${l.length} compared, all equal`, bad.length ? [bad.length, bad.slice(0, 6)] : undefined);
    if (k === 'shots') for (const q of bad) for (const [n, o] of [['old', a], ['new', b]]) if (o[k][q]) fs.writeFileSync(path.join(L.SHOTS, `same_${eng}_${dev}_${q.replace(/\W+/g, '_')}_${n}.png`), o[k][q]); }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
