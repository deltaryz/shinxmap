// Live hotfixes 2.2.36 to 2.2.52 in this build. node ported.js [engine] [phone|desktop] [gen1|gen2]
const {start, ok, done} = require('./lib');
(async () => {
  const [eng = 'webkit', dev = 'phone', gen = 'gen1'] = process.argv.slice(2), phone = dev === 'phone', s = await start(eng, phone, 3, gen + '/index.html'), p = s.page, wait = t => p.waitForTimeout(t);
  const tap = q => phone ? p.tap(q) : p.click(q);
  // the target focus: its strength over time, and nothing left afterwards
  const f = await p.evaluate(async () => {
    const a = []; const m = Object.values(kanto.game.maps).find(m => m.tr.length > 2 && m.rx !== undefined); kanto.open(m.id); await new Promise(f => setTimeout(f, 700));
    const v = kanto.local, proto = CanvasRenderingContext2D.prototype, real = proto.createRadialGradient; let now = 0; proto.createRadialGradient = function (...q) { a.push([now, this.globalAlpha]); return real.apply(this, q); };
    document.querySelector('[data-s=trainers] .tr header button').click(); const set = !!v.pulse && Math.abs(performance.now() - v.pulse.t) < 200; v.stop();
    for (now of [0, 87.5, 175, 900, 1600, 1900, 2199, 2200, 2300]) { if (now < 2200) v.pulse = {x: 100, y: 100, t: 0}; v.draw(now); }
    const gone = !v.pulse; proto.createRadialGradient = real; v.dirty(); return {a, set, gone};
  });
  const want = {0: 0, 87.5: .5, 175: 1, 900: 1, 1600: 1, 1900: .5, 2199: 1 / 600};
  ok(f.set && f.a.length === 7 && f.a.every(([t, a]) => Math.abs(a - want[t]) < .01), 'focus: starts with the click, 175 ms in, held to 1600 ms, 600 ms out', f.a);
  ok(f.gone, 'focus: nothing is drawn once it is over');
  // the vignette switch: off leaves out the dark gradient only, the white circle stays
  const vig = await p.evaluate(async () => {
    const v = kanto.local, proto = CanvasRenderingContext2D.prototype, grad = proto.createRadialGradient, arc = proto.arc; let g = 0, c = 0;
    proto.createRadialGradient = function (...q) { g++; return grad.apply(this, q); }; proto.arc = function (...q) { if (this.strokeStyle === '#ffffff') c++; return arc.apply(this, q); };
    const flip = () => { const i = document.querySelector('#oVig'); i.click(); return i.checked; }, look = () => { g = c = 0; v.stop(); v.pulse = {x: 100, y: 100, t: 0}; v.draw(900); v.pulse = null; return [g, c]; };
    document.querySelector('#menuBtn').click(); document.querySelector('#optBtn').click(); const on = document.querySelector('#oVig').checked, a = look(), off = flip(), b = look(), kept = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /opt/.test(k)))).vig, again = flip(), d = look();
    proto.createRadialGradient = grad; proto.arc = arc; document.querySelector('#optClose').click(); v.dirty(); return {on, a, off, b, kept, again, d};
  });
  ok(vig.on && vig.a[0] === 1 && vig.a[1] > 0 && !vig.off && vig.b[0] === 0 && vig.b[1] === vig.a[1] && vig.kept === false && vig.again && vig.d.join() === vig.a.join(), 'vignette switch: on by default, off keeps the circle', vig); await wait(400);
  // title row = number button, on every trainer of the map
  const row = await p.evaluate(() => { let n = 0, bad = []; for (const h of document.querySelectorAll('[data-s=trainers] .tr header')) { h.scrollIntoView({block: 'center'}); const b = h.querySelector('b').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); n++; if (!e || e.closest('button') !== h.querySelector('button')) bad.push(h.textContent); } return {n, bad}; });
  ok(row.n > 2 && !row.bad.length, 'a click on the title is a click on the number', row); 
  ok(!await p.evaluate(() => /Sees \d|No sight line|Battles when you talk/.test(document.querySelector('[data-s=trainers]').textContent)), 'no sight range prose');
  await p.evaluate(() => document.querySelector('#close').click()); await wait(300);
  // options
  await tap('#menuBtn'); await wait(300); await p.evaluate(() => document.querySelector('#optBtn').click()); await wait(300); await p.evaluate(() => { const i = document.querySelector('#oTrack'); if (!i.checked) i.click(); }); await wait(400);
  const o = await p.locator('#optBody').innerText(); ok(/Safari can clear saved progress after 7 days of Safari use/.test(o) && !/stays on this device|Roamer paths|deletes this/.test(o), 'option texts');
  ok(await p.evaluate(() => { const i = document.querySelector('#oTrack'), b = document.querySelector('#optBody .ck, #optBody input[type=file]'); return i.checked && !!b; }), 'tracker is on'); await p.evaluate(() => document.querySelector('#optClose').click()); await wait(300);
  const four = await p.evaluate(async () => { for (let i = 0; i < 40 && !kanto.info; i++) await new Promise(f => setTimeout(f, 100)); return kanto.four(); }); ok(four && four[2][1] > 80 && four[3][1] > 80, 'Seen and Caught have totals', four);
  if (gen === 'gen2') {
    const star = await p.evaluate(() => { const L = {Chikorita: /Totodile|Croconaw|Feraligatr/, Cyndaquil: /Chikorita|Bayleef|Meganium/, Totodile: /Cyndaquil|Quilava|Typhlosion/}; let n = 0; const bad = [];
      for (const m of Object.values(kanto.game.maps)) for (const t of m.tr) if ((t.re || []).some(q => q.t === 'Depends on your starter')) { kanto.open(m.id); const a = document.querySelector('#t' + t.id); n++; const names = [...a.querySelectorAll('[data-team]')].map(i => i.getAttribute('aria-label')), parts = [...a.querySelectorAll('[data-party]')];
        if (names.length !== 3 || !/Player’s starter/.test(a.textContent) || names.some((v, i) => !L[v] || !L[v].test(parts[i].textContent))) bad.push([m.n, names]); } return {n, bad}; });
    ok(star.n > 3 && !star.bad.length, 'rival teams go by the player\'s starter', star);
    const open = await p.evaluate(() => { let n = 0; const bad = []; for (const m of Object.values(kanto.game.maps)) for (const t of m.tr) if (t.k && (t.re || []).some(q => q.t === 'Phone rematch')) {
      kanto.open(m.id); const at = () => +document.querySelector(`#t${t.id} [data-team]:checked`).value, box = () => document.querySelectorAll(`#t${t.id} .again input`); n++;
      const a = at(); box()[0].click(); kanto.open(m.id); const b = at(); box()[0].click(); kanto.open(m.id); const c = at(); if (a !== 0 || b !== 1 || c !== 0) bad.push([m.n, t.id, a, b, c]); } return {n, bad}; });
    ok(open.n > 15 && !open.bad.length, 'a phone trainer opens on the first battle left', open);
    await p.evaluate(() => { document.querySelector('#close').click(); }); await wait(300); await p.evaluate(() => document.querySelector('#ver [data-v=crystal]').click()); await p.waitForFunction(() => kanto.game.game === 'crystal'); await wait(300);
    const wk = await p.evaluate(async () => { for (const m of Object.values(kanto.game.maps)) { const w = (m.wk || []).find(w => /Phone rematch/.test(w.t) && w.at); if (!w) continue; kanto.open(m.id); await new Promise(f => setTimeout(f, 300));
      const r = document.querySelector(`#info [data-s=week] [name=day][value="${w.d[0]}"]`); if (r) r.click(); const b = [...document.querySelectorAll('#info [data-s=week] button')].find(b => /rematch/i.test(b.textContent)); if (!b) return [m.n, 'no button']; b.click(); await new Promise(f => setTimeout(f, 900)); const on = document.querySelector('.tr.on'); return [m.n, b.textContent, on && on.querySelector('header').textContent]; } });
    ok(phone ? wk && wk[2] === null : wk && wk[2] && wk[2].includes(wk[1].match(/(\w+)\W*$/)[1]), phone ? 'day list on a phone: goes to the map only' : 'day list: the rematch lights that trainer', wk); await s.shot(`ported_${eng}_${dev}_week`);
  }
  ok(!s.errors.length && !s.external.length, 'no console errors, no external requests', s.errors); await s.end(); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
