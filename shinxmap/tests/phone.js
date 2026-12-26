// Acceptance 3, phone. usage: phone.js webkit|chromium
// WebKit: real taps, scripted pointer events for drags. Chromium: real multi-touch through CDP.
const L = require('./lib.js'), eng = process.argv[2] || 'webkit', {ok} = L;
(async () => {
  const s = await L.start(eng), p = s.page, wait = ms => p.waitForTimeout(ms);
  const cdp = eng === 'chromium' && await p.context().newCDPSession(p);
  // fingers: list of [x0,y0,x1,y1]
  const drag = async (fingers, steps = 12, hold = 0) => {
    const at = k => fingers.map(([a, b, c, d]) => [a + (c - a) * k, b + (d - b) * k]);
    if (cdp) {
      const send = (type, ps) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: ps.map(([x, y], id) => ({x, y, id}))});
      await send('touchStart', at(0)); for (let i = 1; i <= steps; i++) { await send('touchMove', at(i / steps)); await wait(12); } if (hold) await wait(hold); await send('touchEnd', []);
    } else await p.evaluate(async ({path, hold}) => {
      const el = path[0].map(q => document.elementFromPoint(...q)), pause = ms => new Promise(f => setTimeout(f, ms));
      const fire = (t, ps) => ps.forEach((q, i) => el[i].dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 20 + i, pointerType: 'touch', isPrimary: !i, clientX: q[0], clientY: q[1]})));
      fire('pointerdown', path[0]); for (const q of path.slice(1)) { fire('pointermove', q); await pause(12); } if (hold) await pause(hold); fire('pointerup', path[path.length - 1]);
    }, {path: Array.from({length: steps + 1}, (_, i) => at(i / steps)), hold});
  };
  const view = (n = 'region') => p.evaluate(n => ({x: kanto[n].x, y: kanto[n].y, s: kanto[n].s, zoom: visualViewport.scale, open: kanto.current && kanto.current.n, depth: kanto.depth, sx: scrollX, sy: scrollY, body: document.getElementById('body').scrollTop}), n);
  const areaAt = id => p.evaluate(id => { const v = kanto.region, m = kanto.game.maps[id]; return [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s]; }, id);
  const markAt = (n, dest) => p.evaluate(([n, dest]) => { const v = kanto[n], k = v.marks.find(k => k.d[0][0] === dest && (n === 'region' ? kanto.game.maps[k.from].out : k.from === kanto.current.id)); v.stop(); let x = k.c[0][0] + .5, y = k.c[0][1] + .5; const m = kanto.game.maps[k.from], o = n === 'region' ? [m.rx, m.ry] : [0, 0]; v.center(o[0] + x * 16, o[1] + y * 16, n === 'region' ? .7 : v.s); const b = v.c.getBoundingClientRect(), q = v.markPos(k); return [b.left + q[0], b.top + q[1]]; }, [n, dest]);
  const tap = q => p.touchscreen.tap(...q);
  const enter = async d => { await tap(await markAt('region', d)); await wait(700); const place = (await view()).open; await tap(await markAt('local', d)); return place; };     // a finger on an overworld door opens the place

  await s.shot(`${eng}_1_region`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), 'no sideways overflow');
  await tap(await areaAt(5)); await wait(200); ok((await view()).open === 'Vermilion City', 'tap an area opens it', (await view()).open);
  await wait(300); await s.shot(`${eng}_2_modal`); await p.tap('#close'); ok((await view()).open === null, 'close button');

  // pan: must move, must not open anything
  await p.tap('[data-z=in]'); await wait(500); await p.tap('[data-z=in]'); await wait(500); await p.tap('[data-z=in]'); await wait(500); await p.tap('[data-z=in]'); await wait(500);
  let a = await view(); await drag([[200, 420, 110, 300]], 12, 90); await wait(150); let b = await view();
  ok(b.open === null && Math.abs((b.x - a.x) * a.s - 90) < 3 && Math.abs((b.y - a.y) * a.s - 120) < 3, 'pan follows the finger and opens nothing', [((b.x - a.x) * a.s).toFixed(1), ((b.y - a.y) * a.s).toFixed(1)]);
  await drag([[200, 300, 188, 300]], 3, 90); ok((await view()).open === null, 'a short 12 px drag is not a tap');
  // a finger lifted more than 60 ms after its last move starts no glide, and a slow machine can take that long: then once more, the other way
  let glides = false; for (let i = 0; i < 8 && !glides; i++) { await drag([i % 2 ? [120, 300, 250, 420] : [250, 420, 120, 300]], 5); glides = await p.evaluate(() => !!kanto.region.anim); }
  await tap([180, 300]); await wait(100); ok(glides && (await view()).open === null && !await p.evaluate(() => kanto.region.anim), 'tapping to stop a glide opens nothing', glides);
  // pinch
  a = await view(); const mid = v => [v.x + 180 / v.s, v.y + 320 / v.s]; const m0 = mid(a);
  await drag([[150, 320, 80, 320], [210, 320, 280, 320]], 14, 60); b = await view(); const m1 = mid(b);
  ok(b.s / a.s > 2.5 && b.s / a.s < 3.6 || b.s === 4, 'pinch out zooms the map', (b.s / a.s).toFixed(2) + 'x'); ok(Math.hypot(m0[0] - m1[0], m0[1] - m1[1]) < 6, 'pinch keeps the spot between the fingers', Math.hypot(m0[0] - m1[0], m0[1] - m1[1]).toFixed(2) + ' map px');
  ok(b.zoom === 1 && b.open === null, 'page itself did not zoom, nothing opened');
  await drag([[60, 320, 160, 320], [300, 320, 200, 320]], 14, 60); ok((await view()).s < b.s, 'pinch in zooms out');
  ok(await p.evaluate(() => { const t = n => { const e = new Event(n, {bubbles: true, cancelable: true}); if (n === 'touchmove') Object.defineProperty(e, 'touches', {value: [1, 2]}); document.getElementById('title').dispatchEvent(e); document.body.dispatchEvent(e); return e.defaultPrevented; }; return t('gesturestart') && t('gesturechange') && t('touchmove'); }), 'gesturestart and two-finger touchmove are blocked');

  // warps, three deep, then back out
  { const place = await enter(134); await wait(150); ok(place === 'Celadon City' && (await view()).open === 'Celadon Gym', 'a tap on an overworld door opens the place, its door there the building', [place, (await view()).open]); }
  await wait(2500); await s.shot(`${eng}_3_gym`); await p.tap('#close');
  await enter(122); await wait(150); const chain = [(await view()).open];
  for (const d of [123, 124, 125]) { await wait(60); await tap(await markAt('local', d)); await wait(150); chain.push((await view()).open); }
  ok(chain.join() === 'Celadon Mart 1F,Celadon Mart 2F,Celadon Mart 3F,Celadon Mart 4F' && (await view()).depth === 4, 'chain four deep inside the modal', chain);
  const back = []; for (let i = 0; i < 2; i++) { await p.tap('#back'); await wait(80); back.push((await view()).open); }
  await p.goBack(); await wait(200); back.push((await view()).open);
  ok(back.join() === 'Celadon Mart 3F,Celadon Mart 2F,Celadon Mart 1F' && !await p.isDisabled('#back'), 'back button twice, then the browser back gesture', back);
  await tap(await markAt('local', 127)); await wait(100); await tap(await markAt('local', 122)); await wait(600);
  ok(await p.locator('#chooserList button').count() === 5 && await p.isVisible('#chooserList'), 'elevator offers all five floors'); await s.shot(`${eng}_4_elevator`);
  await p.tap('#chooserList button:nth-child(5)'); await wait(100); ok((await view()).open === 'Celadon Mart 5F', 'pick 5F');

  // modal scroll leaves the region alone
  await p.tap('#close'); a = await view(); await enter(134); await wait(200); const r0 = await view();
  if (cdp) { await drag([[180, 560, 180, 250]], 12); await wait(300); const r1 = await view(); ok(r1.body > 100 && r1.x === r0.x && r1.y === r0.y, 'swiping the modal scrolls it, region stays put', r1.body); }
  else { await p.evaluate(() => { document.getElementById('body').scrollTop = 400; }); const r1 = await view(); ok(r1.body === 400 && r1.x === r0.x && r1.y === r0.y && await p.evaluate(() => getComputedStyle(document.getElementById('body')).overscrollBehaviorY) === 'contain', 'modal scrolls, region stays put'); }
  await p.evaluate(() => { document.getElementById('body').scrollTop = 0; });

  // toggles, live in modal and region
  const hue = () => p.evaluate(() => { const out = []; for (const id of ['mapCanvas', 'regionCanvas']) { const c = document.getElementById(id), d = c.getContext('2d').getImageData(c.width * .25 | 0, c.height * .5 | 0, 160, 160).data, s = {}; for (let i = 0; i < d.length; i += 4) s[d[i] + ',' + d[i + 1] + ',' + d[i + 2]] = 1; out.push(Object.keys(s).sort().join('|')); } return out; });
  await p.waitForFunction(() => !kanto.local.pulse, null, {timeout: 6000});      // the arrival shading darkens the map for 2.2 s
  const seen = {}; for (const v of ['gray', 'green', 'sgb', 'gbc']) { await p.tap(`#pal [data-v=${v}]`); await wait(150); seen[v] = await hue(); }
  ok(new Set(Object.values(seen).map(x => x[0])).size === 4 && new Set(Object.values(seen).map(x => x[1])).size === 4, 'four color schemes, all different, in modal and region');
  ok(seen.gray[0].includes('170,170,170') && seen.green[0].includes('139,172,15') && seen.gbc[0].includes('255,132,132'), 'exact palette colors on screen');
  await p.tap('#ver [data-v=yellow]'); await p.waitForFunction(() => kanto.game.game === 'yellow'); await wait(200);
  ok((await view()).open === 'Celadon Gym' && await p.locator('[data-s=trainers]').count() > 0, 'Yellow toggle keeps the open map');
  await p.tap('#close'); await enter(248); await wait(200); ok((await view()).open === 'Summer Beach House', 'Yellow has the Summer Beach House');
  await s.shot(`${eng}_5_yellow`); await p.tap('#ver [data-v=red]'); await p.waitForFunction(() => kanto.game.game === 'red'); ok((await view()).open === null, 'switching to Red there returns to the region');
  await enter(134); await wait(150); await p.tap('#find'); await wait(900); b = await view(); await s.shot(`${eng}_6_find`);
  ok(b.open === null && await p.evaluate(() => { const v = kanto.region, m = kanto.game.maps[134], q = [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s]; return v.pulse && v.pulse.m === m && Math.abs(q[0] - v.w / 2) < 40 && Math.abs(q[1] - v.h / 2) < 60; }), 'Show on map centers the gym');
  // an open map starts all the way out, however it is opened (delta)
  const starts = await p.evaluate(() => { const v = kanto.local, bad = []; for (const m of kanto.game.list) for (const at of [null, [0, 0, 0]]) { kanto.open(m.id, at); if (v.s !== v.floor() || m.pw * v.s > v.w + .6 && v.s * v.d > 1 / 16 || m.ph * v.s > v.h + .6 && v.s * v.d > 1 / 16) bad.push([m.n, v.s, v.floor()]); } const n = kanto.game.list.length; return [n, bad.slice(0, 5)]; }); ok(starts[0] > 200 && !starts[1].length, 'every map opens all the way zoomed out', starts); await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(400); await p.evaluate(() => { if (kanto.current) document.querySelector('#close').click(); }); await wait(400);
  // the shadow under the title bar stays while the data scrolls (delta), and takes no tap
  await enter(134); await wait(200); const shade = await p.evaluate(async () => { const b = document.querySelector('#body'), h = document.querySelector('#head'), hit = () => { const r = h.getBoundingClientRect(); return !h.contains(document.elementFromPoint(150, r.bottom + 6)); }, a = hit(); b.scrollTop = 700; await new Promise(f => setTimeout(f, 200)); const c = getComputedStyle(h, '::after'); return [a, hit(), b.scrollTop > 300, c.position, Math.round(parseFloat(c.top) - h.clientHeight)]; }); await s.shot(`${eng}_6_shade`);
  ok(shade.join() === 'true,true,true,absolute,0', 'the shadow under the title bar stays while the data scrolls', shade); await p.tap('#close'); await wait(200);
  // Small buttons (delta): off at first, every button as low as on a computer, kept, and all of it back when off
  const press = async () => { await p.evaluate(() => { document.querySelector('#menuBtn').click(); document.querySelector('#optBtn').click(); }); await wait(200); const was = await p.evaluate(() => { const i = document.querySelector('#oSmall'), on = i.checked; i.click(); return on; }); await wait(200); await s.shot(`${eng}_7_options`); await p.evaluate(() => { document.querySelector('#optClose').click(); }); await wait(200); return was; };
  const sizes = () => p.evaluate(() => { const h = q => [...document.querySelectorAll(q)].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().height)), one = (...q) => q.map(q => [...new Set(h(q))].join('/')).join(' '), f = document.querySelector('#find'), r = document.createRange(); r.selectNodeContents(f); const t = document.querySelector('#title');
    return {top: one('#menuBtn', '.seg button'), head: one('#back', '#png', '#find', '#close'), ways: Math.min(...h('.ways button')), sheet: Math.round(document.querySelector('#sheet').getBoundingClientRect().top), lines: r.getClientRects().length, cut: document.documentElement.scrollWidth > innerWidth || t.scrollWidth > t.clientWidth, zoom: one('#mapZoom button')}; });
  await enter(134); await wait(200); const big = await sizes(), first = await press(), low = await sizes(); await s.shot(`${eng}_8_small`);
  ok(!first && low.top === '30 28' && low.head === '30 30 30 30' && low.sheet === 42 && low.ways >= 30 && low.ways < 40 && low.lines === 1 && !low.cut && low.zoom === big.zoom, 'Small buttons: off at first, then as low as on a computer', [big, low]);
  await p.setViewportSize({width: 320, height: 568}); await wait(300); const slim = await sizes(); ok(slim.head === '30 30 30 30' && !slim.cut, '  on 320 px too', slim); await s.shot(`${eng}_9_small320`); await p.setViewportSize({width: 375, height: 629}); await wait(300);
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(300); await p.evaluate(() => kanto.open(134)); await wait(300); const kept = await sizes(); ok(JSON.stringify(kept) === JSON.stringify(low), '  kept after a reload', kept);
  const wasOn = await press(), off = await sizes(); ok(wasOn && JSON.stringify(off) === JSON.stringify(big), '  off: as before', [wasOn, big, off]);
  ok(!s.errors.length, 'no console errors', s.errors.slice(0, 4)); ok(!s.external.length, 'no external requests');
  ok(await p.evaluate(() => [...document.querySelectorAll('*')].every(e => getComputedStyle(e).backgroundAttachment !== 'fixed')), 'no fixed backgrounds');
  await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
