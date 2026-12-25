// Work per frame while panning and zooming: perf.js webkit|chromium phone|desktop|4k gen1|gen2 [OUT.json]
// For the region and the largest open map, with "Everything on the map", roamers and tracker on or off: canvas calls and ms of script per frame, time between frames.
// Numbers from a machine without a graphics card: compare two builds on the same machine (SITE=folder), do not read them as phone speed.
const L = require('./lib.js'), fs = require('fs'), [eng, form, gen, out] = process.argv.slice(2), G1 = gen === 'gen1';
const mid = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] || 0; }, r1 = x => Math.round(x * 10) / 10;
(async () => {
  const s = await L.start(eng, form === 'phone' ? {viewport: {width: 375, height: 667}} : false, 3, gen + '/index.html'), p = s.page, rows = [];
  if (form !== 'phone') await p.setViewportSize(form === '4k' ? {width: 3840, height: 2160} : {width: 1920, height: 1080}); await p.sleep(500);
  await p.evaluate(() => {
    const calls = window.__c = {n: 0, text: 0, img: 0, measure: 0}, P = CanvasRenderingContext2D.prototype;
    window.__count = on => { for (const k of ['fillRect', 'strokeRect', 'fill', 'stroke', 'fillText', 'strokeText', 'drawImage', 'measureText', 'putImageData']) { const f = P[k].real || P[k]; if (!on) { P[k] = f; continue; } P[k] = function (...a) { calls.n++; if (/Text$/.test(k)) calls[k === 'measureText' ? 'measure' : 'text']++; if (k === 'drawImage') calls.img++; return f.apply(this, a); }; P[k].real = f; } };
    window.__run = async (n, kind, frames) => {
      const v = kanto[n], c = v.c, b = c.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2, js = [], gap = [], real = v.draw.real || Object.getPrototypeOf(v).draw; let spent = 0;
      v.draw = function (now) { const t = performance.now(); real.call(this, now); spent += performance.now() - t; };
      const fire = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 40, clientX: x, clientY: y})), raf = () => new Promise(f => requestAnimationFrame(f));
      const R = Math.min(b.width, b.height), at = i => { const a = i / frames * Math.PI * 4; return kind === 'pan' ? [[cx + Math.sin(a) * R * .4, cy + Math.sin(a * .7) * R * .4]] : [[cx - R * (.16 + .13 * Math.sin(a)), cy], [cx + R * (.16 + .13 * Math.sin(a)), cy]]; };
      at(0).forEach((q, i) => fire('pointerdown', 40 + i, ...q)); let last = await raf();
      for (let i = 1; i <= frames; i++) { spent = 0; const t0 = performance.now(); at(i).forEach((q, j) => fire('pointermove', 40 + j, ...q)); const ev = performance.now() - t0; const t = await raf(); await 0; gap.push(t - last); last = t; js.push(spent + ev); }
      at(frames).forEach((q, i) => fire('pointercancel', 40 + i, ...q)); delete v.draw; return {js: js.slice(3), gap: gap.slice(3)};
    };
  });
  const opts = async o => { await p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); await p.sleep(300); };
  const game = G1 ? 'yellow' : 'crystal'; await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), game); await p.waitForFunction(g => kanto.game.game === g, game);
  await p.evaluate(g => { const l = Object.values(kanto.game.maps).flatMap(m => [...m.tr.map(t => t.k), ...(m.vk || [])]).filter((k, i) => k && i % 3 === 0); localStorage.setItem('shinxmap.v1.save.' + g, JSON.stringify({k: l})); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.save.' + g})); }, game);
  const cases = [['off', {}], ['everything', {all: true, id: {crystal: 7}, hb: true}], ['everything, tracker' + (G1 ? '' : ', roamers'), {all: true, on: true, roam: true, id: {crystal: 7}, hb: true}]];
  const measure = async (n, name, zooms) => { for (const [zn, k] of zooms) for (const kind of ['pan', 'zoom']) {
    const go = async f => { await p.evaluate(([n, k]) => { const v = kanto[n]; v.stop(); v.center(v.W * .45, v.H * .45, k / v.d); v.pulse = null; }, [n, k]); await p.sleep(250); return p.evaluate(([n, kind, f]) => __run(n, kind, f), [n, kind, f]); };
    await go(40); const t = await go(120); await p.evaluate(() => { __c.n = __c.text = __c.img = __c.measure = 0; __count(true); }); await go(60); const c = await p.evaluate(() => { __count(false); return {...__c}; });
    const row = {view: name, zoom: zn, gesture: kind, calls: Math.round(c.n / 60), text: Math.round((c.text + c.measure) / 60), js: r1(mid(t.js)), jsWorst: r1(Math.max(...t.js)), frame: r1(mid(t.gap)), frameWorst: r1(Math.max(...t.gap))}; rows.push(row); console.log(Object.values(row).join(' | ')); } };
  console.log('view | zoom | gesture | canvas calls | text | script ms | worst | frame ms | worst');
  for (const [n, o] of cases) { await opts(o); if (/roamers/.test(n)) await p.evaluate(() => { if (!kanto.roam.on) document.querySelector('#roamBtn').click(); });
    await measure('region', 'region, ' + n, form === 'phone' ? [['1/8', 1 / 8], ['1/2', 1 / 2], ['1', 1]] : [['1/8', 1 / 8], ['1/4', 1 / 4], ['1/2', 1 / 2], ['1', 1]]); }
  await p.evaluate(() => { if (kanto.roam.on) document.querySelector('#roamBtn').click(); const l = kanto.game.list, m = l.reduce((a, b) => b.pw * b.ph + b.tr.length * 2e4 > a.pw * a.ph + a.tr.length * 2e4 ? b : a); kanto.open(m.id); }); await p.sleep(600);
  await measure('local', await p.evaluate(() => kanto.current.n) + ', tracker', [['2', 2]]);
  const mem = await p.evaluate(() => { let n = 0; return {canvas: [...document.querySelectorAll('canvas')].map(c => c.width + 'x' + c.height)}; }); console.log(JSON.stringify(mem));
  L.ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); if (out) fs.writeFileSync(out, JSON.stringify(rows)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
