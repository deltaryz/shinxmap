// Changing maps stays cheap: changecost.js webkit|chromium phone|desktop gen1|gen2 [all]    (SITE=folder for another build)
// One layout box per list of trainers, a frame of the ring paints nothing but the ring over a stored picture, which is equal,
// closing a map leaves the overworld's finished tiles alone but shows changed progress and colors.
const L = require('./lib.js'), {ok} = L, [eng, dev, gen, all] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 3, gen + '/index.html'), p = s.page;
  const set = o => p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); if (all) await set({all: true, hb: true, id: {crystal: 7}}); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const rest = t => new Promise(f => setTimeout(f, t)), out = {rings: []}, px = v => v.ctx.getImageData(0, 0, v.c.width, v.c.height).data;
    const outdoor = G.list.filter(m => outside(m)).sort((a, b) => b.tr.length - a.tr.length), m = outdoor[0], door = outdoor.flatMap(m => m.m).find(k => k.d.length === 1 && k.k === 'warp' && k.d[0][1] !== null);
    show(m.id); await rest(100); out.columns = getComputedStyle(document.querySelector('#info .trs')).columnCount; closeSheet(); await rest(300);
    const drawn = async v => { while (v.q) await rest(20); await rest(20); };
    const ring = (v, name) => {                              // the same moment painted whole and from the stored picture, with our own clock and without the ring itself: WebKit rounds its soft edge anew each time
      const real = drawRing; let rings = 0; drawRing = () => { rings++; }; v.dirty = () => {}; v.stop(); v.pulse.t = 1e6; v.draw(1e6); rings = 0; const at = t => { v.draw(1e6 + t); return px(v); }; let diff = 0, stored = true;
      for (const t of [400, 900, 1400]) { v.ring = null; at(t); const a = at(t).slice(); if (!v.still) stored = false; const b = at(t + 90); for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++; }
      delete v.dirty; drawRing = real; v.pulse = null; v.dirty(); out.rings.push([name, diff, stored, rings]);
    };
    const [x, y] = [m.rx + m.pw / 2, m.ry + m.ph / 2]; region.center(x, y, 1 / 4 / region.d); region.pulse = {x, y, t: performance.now()}; region.dirty(); await rest(700);
    region.pulse.t = 1e6; ring(region, 'overworld'); await rest(100); show(door.d[0][0], door.d[0]); await rest(100); ring(local, 'open map'); closeSheet(); await rest(400);
    const tiles = () => [...chunks.keys()].filter(q => q.startsWith('tile|')).length; region.center(x, y, 1 / 8 / region.d); await drawn(region); for (let i = 0; i < 200 && (region.q || region.hold && region.missingTiles(0, 0, 0).length); i++) await rest(50); const had = region.hold; show(m.id); await rest(300); closeSheet(); await drawn(region); out.kept = region.hold === had && (!had || tiles() > 0);
    show(m.id); await rest(100); const before = px(region).slice(), pal = [...$('pal').children].filter(b => !b.disabled && b.dataset.v !== scheme); if (pal.length) { setScheme(pal[0].dataset.v, true); closeSheet(); await drawn(region); const now = px(region); out.colors = now.some((v, i) => v !== before[i]); const a = now.slice(); region.dirty(); await drawn(region); const b = px(region); let q = 0; for (let i = 0; i < a.length; i++) q = Math.max(q, Math.abs(a[i] - b[i])); out.same = q; } else { closeSheet(); out.colors = true; out.same = 0; }
    return out;
  });
  ok(r.columns === 'auto', 'a list of trainers in one column is no multi-column box (it doubled the layout time in WebKit)', r.columns);
  for (const [name, diff, stored, rings] of r.rings) ok(stored && !diff && rings === 9, `ring on the ${name}: everything under it is stored, not painted again, and equal`, {diff, stored, rings});
  ok(r.kept, 'closing a map keeps the finished tiles'); ok(r.colors && r.same <= 8, 'colors changed on an open map are there when it closes', r.same);
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL ' + e); process.exit(1); });
