// The maps rest only on whole steps: canvas pixels per map pixel are 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Pinch, wheel, trackpad, buttons, fit, rotation, on both maps.
// On screens with devicePixelRatio >= 2 one canvas pixel is exactly 2x2 screen pixels, or 1x1 with "Use retina resolution" on. An open map always has one canvas pixel for each of the screen's.
// usage: zoom.js webkit|chromium phone|desktop gen1|gen2 [devicePixelRatio] [hd]
const L = require('./lib.js'), {ok} = L, [, , eng, form, gen, ratio, hd] = process.argv, phone = form === 'phone', dpr = +(ratio || (phone ? 3 : 1)), den = dpr >= 2 && !hd ? dpr / 2 : dpr;
(async () => {
  const s = await L.start(eng, phone, dpr, gen + '/index.html', dpr), p = s.page, wait = t => p.waitForTimeout(t);
  const rests = {}, whole = k => k >= 1 ? Math.abs(k - Math.round(k)) < 1e-6 : [2, 4, 8, 16].some(n => Math.abs(k * n - 1) < 1e-6);
  const real = n => p.evaluate(n => kanto[n].s * kanto[n].d, n);
  const rest = async n => { let a = -1, same = 0; for (let i = 0; i < 80 && same < 4; i++) { await wait(60); const b = await p.evaluate(n => { const v = kanto[n]; return v.anim || v.easing || v.pts.size ? -1 : v.s * v.d; }, n); same = b > 0 && b === a ? same + 1 : 0; a = b; } return a; };
  const show = l => l.map(k => k < 1 ? `1/${+(1 / k).toFixed(3)}` : +k.toFixed(4)).join(' ');
  const all = (n, what, l) => { (rests[n] = rests[n] || []).push(...l); ok(l.length && l.every(whole), `${n}: ${what} rests on whole steps`, show(l)); };
  const fingers = async (n, from, to, steps = 12) => {               // two fingers, distance from -> to
    let between = 0; const box = await p.evaluate(n => { const b = kanto[n].c.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, n);
    const at = d => [[box[0] - d / 2, box[1]], [box[0] + d / 2, box[1]]];
    const fire = (t, d) => p.evaluate(([n, t, ps]) => ps.forEach((q, i) => kanto[n].c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 40 + i, pointerType: 'touch', isPrimary: !i, clientX: q[0], clientY: q[1]}))), [n, t, at(d)]);
    await fire('pointerdown', from); for (let i = 1; i <= steps; i++) { await fire('pointermove', from + (to - from) * i / steps); if (!whole(await real(n))) between++; } await fire('pointerup', to); return between;
  };
  const wheel = (n, dy, ctrl, times = 1) => p.evaluate(async ([n, dy, ctrl, times]) => { const c = kanto[n].c, b = c.getBoundingClientRect();
    for (let i = 0; i < times; i++) { c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: dy, ctrlKey: ctrl, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2})); await new Promise(f => setTimeout(f, 16)); } }, [n, dy, ctrl, times]);
  const map = async n => {
    const l0 = await rest(n); n === 'region' && await p.evaluate(() => region.fitted) ? ok(l0 < 1 / 16, 'region: the first view is the exact fit, smaller than the smallest step', show([l0])) : all(n, 'the first view', [l0]);
    let l = [], free = 0; for (const [a, b] of [[100, 131], [100, 173], [100, 260], [240, 150], [240, 111], [200, 187], [100, 104], [240, 60]]) { free += await fingers(n, a, b); l.push(await rest(n)); }
    all(n, 'pinch', l); ok(free > 0, `${n}: a pinch follows the fingers in between`, free);
    ok(new Set(l).size > 1, `${n}: pinch changes the zoom`, show([...new Set(l)]));
    l = []; for (const dy of [-120, -120, -53, -600, 120, 120, 120, 40]) { await wheel(n, dy, true); l.push(await rest(n)); } all(n, 'mouse wheel', l);
    l = []; for (const [dy, t] of [[-3.7, 9], [-1.3, 30], [-6, 14], [2.9, 12], [5.1, 20], [1.1, 40]]) { await wheel(n, dy, true, t); l.push(await rest(n)); } all(n, 'trackpad pinch', l); ok(new Set(l).size > 1, `${n}: trackpad changes the zoom`);
  };
  const press = async (n, sel) => { await p.evaluate(q => document.querySelector(q).click(), sel); return rest(n); };
  const buttons = async (n, q) => {
    let l = []; const fit = await press(n, q('fit')), up = [], down = [];
    for (let i = 0; i < 12; i++) up.push(await press(n, q('in'))); for (let i = 0; i < 12; i++) down.push(await press(n, q('out')));
    all(n, 'buttons after fit', [...up, ...down]); ok(up.every((k, i) => !i || k >= up[i - 1]) && up[11] > fit && down[11] < up[11] && down.every((k, i) => !i || k <= down[i - 1]), `${n}: plus goes up, minus goes down`, show([up[11], down[11]]));
    const again = await press(n, q('fit')), room = await p.evaluate(n => { const v = kanto[n]; return v.fitScale() * v.d; }, n);
    const max = await p.evaluate(n => kanto[n].limits()[1] * kanto[n].d, n); const low = await p.evaluate(n => kanto[n].floor() * kanto[n].d, n); ok(n === 'region' ? Math.abs(again - Math.min(room, max)) < 1e-6 : whole(again) && again === low && low === down[11], n === 'region' ? `${n}: fit is exact` : `${n}: fit is the lowest whole step, where minus ends`, show([again, low]) + ' of ' + room.toFixed(4));
    if (!whole(again)) {                                       // the one rest between two steps: kept while panning and resizing, gone with the next zoom
      const drag = await p.evaluate(async n => { const v = kanto[n], c = v.c, b = c.getBoundingClientRect(), s = v.s, f = (t, x, y) => c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 9, pointerType: 'mouse', isPrimary: true, clientX: b.left + x, clientY: b.top + y})); f('pointerdown', 100, 100); for (let i = 1; i < 9; i++) { f('pointermove', 100 + i * 8, 100 + i * 5); await new Promise(f => setTimeout(f, 16)); } f('pointerup', 172, 145); return v.s === s && v.fitted; }, n); const rested = await rest(n); ok(drag && rested === again, `${n}: panning keeps the fit`);
      const size = p.viewportSize(); await p.setViewportSize({width: size.width - 20, height: size.height}); await wait(200); const g = await p.evaluate(n => { const v = kanto[n]; return [v.s * v.d, Math.min(v.fitScale(), v.limits()[1]) * v.d]; }, n); await p.setViewportSize(size); await wait(200); ok(Math.abs(g[0] - g[1]) < 1e-6, `${n}: a new window size fits again`, show(g));
      await wheel(n, -120, true); const next = await rest(n); ok(whole(next) && next > again, `${n}: the next zoom rests on a whole step`, show([again, next]));
    }
  };
  const turn = async n => {
    const l = [], sizes = phone ? [[629, 375], [375, 629], [812, 340], [375, 700], [375, 629]] : [[800, 1100], [1440, 700], [1280, 800], [1013, 677], [1280, 800]];
    for (const [width, height] of sizes) { await p.setViewportSize({width, height}); await wait(150); l.push(await rest(n)); } all(n, 'rotation and resizing', l);
  };
  await p.evaluate(() => ['region', 'local'].forEach((n, i) => ['fit', 'in', 'out'].forEach(z => document.querySelectorAll(`[data-z=${z}]`)[i].dataset.of = n)));   // the page has them once per map
  const q = n => z => `[data-of=${n}][data-z=${z}]`;
  const dense = async (n, want) => { const g = await p.evaluate(n => { const c = kanto[n].c, b = c.getBoundingClientRect(); return {d: kanto[n].d, x: c.width / b.width, y: c.height / b.height, smooth: getComputedStyle(c).imageRendering, over: document.documentElement.scrollWidth > innerWidth}; }, n);
    ok(g.d === want && Math.abs(g.x - want) < 1e-3 && Math.abs(g.y - want) < 1e-3 && g.smooth === 'pixelated' && !g.over, `${n}: one canvas pixel is ${dpr / want} screen pixel(s) wide, exactly`, g); };
  const option = async () => { await p.evaluate(() => document.querySelector('#menuBtn').click()); await wait(200); await p.evaluate(() => document.querySelector('#optBody').offsetParent || document.querySelector('#optBtn').click()); await wait(300); const has = await p.evaluate(() => !!document.querySelector('#oHd')), on = has && await p.evaluate(() => document.querySelector('#oHd').checked); return [has, on]; };
  const close = () => p.evaluate(() => document.querySelector('#optClose').click());
  const [has, on] = await option(); ok(has === dpr >= 2 && !on, 'the retina option shows on dense screens only, off at first', [has, on]);
  if (hd) { await p.evaluate(() => document.querySelector('#oHd').click()); await wait(300); } await close(); await wait(300);
  if (hd) { await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(300); const o = await option(); ok(o[1], 'the retina option survives a reload'); await close(); await wait(300); await p.evaluate(() => ['region', 'local'].forEach((n, i) => ['fit', 'in', 'out'].forEach(z => document.querySelectorAll(`[data-z=${z}]`)[i].dataset.of = n))); }
  await dense('region', den); await map('region'); await buttons('region', q('region')); await turn('region');
  for (const c of gen === 'gen1' ? ['Viridian Forest', 'Mart'] : ['Ilex Forest', 'Mart']) {   // a big map and a small one
    await p.evaluate(c => { const m = kanto.game.list.find(m => m.n === c) || kanto.game.list.find(m => m.n.endsWith(c)); kanto.open(m.id); }, c); await wait(700);
    const open = await p.evaluate(() => kanto.current && kanto.current.n); ok(!!open, 'map open', open); if (!open) continue;
    await dense('local', dpr); await map('local'); await buttons('local', q('local')); await turn('local');
    await p.evaluate(() => { document.querySelector('#close').click(); }); await wait(700);
  }
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end();
  if (phone && dpr === 3 && !hd) for (const z of [.75, .85, 1, 1.5]) {                  // Safari's page zoom: the ratio stays 3, the page gets wider or narrower
    const c = await L.start(eng, {viewport: {width: Math.round(375 / z), height: Math.round(629 / z)}}, 3, gen + '/index.html'), g = c.page; await g.waitForTimeout(500); const r = await g.evaluate(() => [kanto.region.d, kanto.region.fitted && kanto.region.s < kanto.region.floor() ? 1 : kanto.region.s * kanto.region.d, innerWidth, screen.width]), box = await g.evaluate(() => ['#search'].map(q => parseFloat(getComputedStyle(document.querySelector(q)).fontSize))); await c.end();
    ok(box.every(b => b * z >= 16 || z >= 1 && b === 16), `page zoom ${z}: text boxes draw at 16 px or more`, box);
    ok(Math.abs(3 * z / r[0] - (3 * z > 4 ? 4 : 2)) < 1e-6 && whole(r[1]), `page zoom ${z}: one canvas pixel is ${3 * z > 4 ? 4 : 2} screen pixels wide, exactly`, r);
  }
  L.done();
})().catch(e => { console.log('FAIL ' + e); process.exit(1); });
