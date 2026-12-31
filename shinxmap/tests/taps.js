// "Show descriptive tooltips": the first tap of a finger in the text of an open map shows the bubble a mouse gets, the second does what a tap does without the option.
//   taps.js webkit|chromium phone|desktop gen1|gen2 [shots]      real taps at 375 and 500 px (desktop: a mouse, for which nothing may change, and a finger beside it); shots: pictures at 500 px in tests/shots/
//   taps.js node [gen1|gen2]      without a browser: everything that can be tapped on every map, jsdom on NODE_PATH, GAME=red before it: one game (no layout: only what a tap does, and clearSpot() by itself)
const [eng = 'node', dev = 'phone', gen0 = 'gen1', shots] = process.argv.slice(2), NODE = eng === 'node', ONLY = process.env.GAME, {ok, done} = require('./lib_ok.js'), nap = n => new Promise(f => setTimeout(f, n));
/* in the page. T.tap: press and click as a finger or a mouse makes them; T.state: all a tap may change */
const kit = () => {
  const T = window.T = {}; T.tap = (el, type = 'touch', detail = 1) => { const down = Object.assign(new Event('pointerdown', {bubbles: true}), {pointerType: type}); el.dispatchEvent(down); const c = new MouseEvent('click', {bubbles: true, cancelable: true, detail}); Object.defineProperty(c, 'pointerType', {value: T.old ? undefined : T.says || type}); el.dispatchEvent(c); };
  T.tip = () => $('tip').hidden ? null : $('tip').textContent; T.lit = () => document.querySelectorAll('.tipped').length;
  T.state = () => JSON.stringify([cur && cur.id, local.picked && [local.picked.x0, local.picked.y0, local.picked.x1, local.picked.y1], !!local.pulse, [...document.querySelectorAll('#info .on')].map(e => e.id || e.dataset.at), stack.length]);
  T.clear = () => { letGo(); local.stop(); local.picked = local.pulse = null; light(null); };
};
async function node(gen) {
  const s = await require('./dom.js').start(gen), run = s.page.evaluate; run(kit); run(() => { Element.prototype.scrollTo = function (o) { this.scrollTop = o.top; }; }); await run(() => askLines()); await run(() => loadInfo());
  for (const game of run(() => GAMES).filter(g => !ONLY || g === ONLY)) {
    await run(g => setVersion(g), game); await run(() => askLines()); run(() => { setOpt({on: true, tips: true}); });
    const r = run(() => {
      const bad = [], n = {maps: 0, line: 0, label: 0, open: 0, plain: 0, quiet: 0, box: 0, shared: 0}, quiet = new Set(), err = (...a) => { if (bad.length < 8) bad.push(a); }, home = () => { hideSheet(); }, show = m => { hideSheet(); openMap(m.id, null, false); };
      for (const m of G.list) {
        show(m); n.maps++; const all = q => [...$('info').querySelectorAll(q)];
        for (const [i, b] of all('button').entries()) {
          const at = b.dataset.at, target = at || b.dataset.go || b.dataset.way, plain = !target || b.closest('.fly'), name = [m.n, b.textContent];
          if (plain) { if (b.id === 'reveal') continue; T.clear(); T.tap(b); if (T.tip() !== null || T.lit()) err(...name, 'a plain button got a bubble'); n.plain++; continue; }
          /* what a tap does with the option off */
          const again = () => { if (cur !== m) show(m); T.clear(); return all('button')[i]; }; opts.tips = false; T.tap(again()); const old = T.state(); if (T.tip() !== null) err(...name, 'off: a bubble'); if (at ? cur !== m || !local.picked || !local.pulse : cur === m) err(...name, 'off: a tap goes nowhere', old); opts.tips = true;
          const q = again(), before = T.state(), html = $('info').innerHTML; T.tap(q); const tip = T.tip(), lit = T.lit(), wide = $('tip').cloneNode(true);
          if (tip === null) { if (T.state() !== old) err(...name, 'no bubble, and not what it did'); n.quiet++; quiet.add(name.join(': ')); continue; }
          if (T.state() !== before || lit !== 1) err(...name, 'the first tap did more than show', T.state(), before, lit); if ($('info').innerHTML.replace(/ ?tipped/, '').replace(/ class=""/g, '') !== html.replace(/ class=""/g, '')) err(...name, 'the text changed');
          /* the same as under a mouse: over the text where that has a line, else over the tile on the map */
          const hover = nameAt(q), line = hover && lineOf(hover.dataset.tip || hover.textContent); if (line) { n.line++; if (tip !== line) err(...name, 'not the line', tip); }
          else if (at) { n.label++; const [x, y] = at.split(',').map(Number); local.w = 400; local.h = 400; local.d = 1; local.x = x * 16 + 8 - 60; local.y = y * 16 + 8 - 60; local.s = 3; const was = local.dressed; local.dressed = () => true; const px = (x * 16 + 8 - local.x) * local.s, py = (y * 16 + 8 - local.y) * local.s, h = local.pick(px, py, false); local.dressed = was; const box = document.createElement('div'), rows = e => [...new Set(e.children.length ? [...e.children].map(q => q.textContent) : [e.textContent])]; if (h) box.append(tipOf(h)); const mine = rows(wide), its = rows(box);
            /* an exit and another thing on one tile: a mouse gets one of the two or both, a finger what it has tapped */
            const both = entries(m).some(q => q.x === x && q.y === y) && m.m.some(k => k.c.some(c => c[0] === x && c[1] === y)); if (mine.join('|') !== its.join('|')) { if (both && (mine.every(q => its.includes(q)) || its.every(q => mine.includes(q)) )) n.shared++; else err(...name, 'not the label of its tile', mine, its); } }
          else { n.open++; if (!/^(To|Elevator to|Walk to|Fall to) ./.test(tip)) err(...name, tip); }
          if (at && !(local.hover && (local.hover.mark || local.hover.x !== undefined))) err(...name, 'its tile is not lit');
          T.tap(q.querySelector('x-name, i, b') || q); if (T.state() !== old || T.tip() !== null || T.lit() || local.hover) err(...name, 'the second tap', T.state(), old);
          if (cur !== m) show(m);
        }
        /* names that lead nowhere, one of each kind a map has; and the checkboxes */
        for (const e of [...all('.pk li').slice(0, 2), ...all('.shop li').slice(0, 2), ...all('.note x-name, .facts x-name, .miss x-name, h3 x-name').slice(0, 2)]) { T.clear(); const h = nameAt(e), was = T.state(); T.tap(e); const tip = T.tip(); if (tip !== (h && lineOf(h.textContent) || null) || T.lit() !== +!!tip) err(m.n, e.textContent, 'a name', tip); T.tap(e); if (T.tip() !== null || T.lit() || T.state() !== was) err(m.n, e.textContent, 'the second tap closes'); if (tip) n.line++; }
        const i = $('info').querySelector('input[data-k]:not(:disabled)'); if (i) { const f = $('info').querySelector('.items button, .tr header button'), k = i.dataset.k, was = checks().has(k); T.clear(); if (f) T.tap(f); T.tap(i.closest('.ck').querySelector('input')); if (checks().has(k) === was || T.tip() !== null) err(m.n, k, 'a checkbox ticks at once and closes the bubble'); n.box++; writeSave(G.game, new Set()); show(m); }
      }
      home(); return {bad, n, quiet: [...quiet].slice(0, 12)};
    });
    ok(!r.bad.length && r.n.line + r.n.label > 300 && r.n.maps > 150, `${game}: every button and samples of the names on every map: first tap the bubble a mouse gets, second tap as without the option`, r.bad.length ? r.bad : r.n); if (r.n.quiet) console.log('     no words for these, one tap as before:', r.n.quiet, r.quiet);
  }
  /* mouse, keyboard, closing */
  const c = run(() => {
    if (typeof anyMouse !== 'undefined') Object.defineProperty(anyMouse, 'matches', {configurable: true, get: () => true});
    const out = {}, m = G.list.find(m => m.vi.length > 2 && m.tr.length > 1); hideSheet(); openMap(m.id, null, false); const [a, b] = $('info').querySelectorAll('[data-s=items] .items button'), t = f => { T.clear(); f(); };
    t(() => { T.tap(a, 'mouse'); out.mouse = T.tip() === null && !!local.picked; }); t(() => { T.tap(a); T.tap(a, 'mouse'); out.hybrid = T.tip() === null && !!local.picked; }); t(() => { T.tap(a, 'touch', 0); out.key = T.tip() === null && !!local.picked; }); t(() => { T.tap(a, 'pen'); out.pen = !!T.tip(); });
    T.old = true; t(() => { T.tap(a, 'mouse'); out.oldMouse = T.tip() === null; }); t(() => { T.tap(a); out.oldTouch = !!T.tip(); }); T.old = false; T.says = 'mouse'; t(() => { T.tap(a); out.webkitTouch = !!T.tip(); }); T.says = null;
    { const c = $('mapCanvas'), k = m.vi[0], mouse = (x, y) => { const e = Object.assign(new Event('pointermove', {bubbles: true}), {pointerType: 'mouse', pointerId: 1, clientX: x, clientY: y, offsetX: 5, offsetY: 5}); c.dispatchEvent(e); }, press = (x, y) => a.dispatchEvent(Object.assign(new Event('pointerdown', {bubbles: true}), {pointerType: 'touch', clientX: x, clientY: y})), pick = local.pick; local.pick = () => ({key: 'test', label: 'test', parts: []});
      t(() => { local.hover = null; press(100, 90); mouse(100, 90); out.madeUp = !local.hover; mouse(140, 90); mouse(140, 90); out.standsStill = !local.hover; mouse(146, 90); out.realMouse = !!local.hover; local.setHover(null); }); local.pick = pick; }
    t(() => { T.tap(a); T.tap(b); out.moves = held.el === b && T.lit() === 1 && !local.picked; }); t(() => { T.tap(a); $('mapCanvas').dispatchEvent(new Event('pointerdown', {bubbles: true})); out.elsewhere = T.tip() === null && !T.lit(); });
    t(() => { T.tap(a); T.tap($('info').querySelector('h3')); out.ground = T.tip() === null; }); t(() => { T.tap(a); scroller().scrollTop = 1; dispatchEvent(new Event('scroll')); out.still = !!T.tip(); scroller().scrollTop = 40; dispatchEvent(new Event('scroll')); out.scroll = T.tip() === null; scroller().scrollTop = 0; });
    t(() => { T.tap(a); document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); out.escape = T.tip() === null && cur === m; document.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); out.escape2 = !cur; openMap(m.id, null, false); });
    t(() => { T.tap($('info').querySelector('[data-s=items] .items button')); openMap(G.list.find(q => q !== m).id, null, false); out.map = T.tip() === null && !local.hover; });
    showMenu(1); showOptions(); const i = $('oTips'); out.option = !!i && i.checked && i.closest('.sw').textContent === 'Show descriptive tooltips'; i.click(); out.stored = !readOpts().tips && !$('oTips').checked; setOpt({tips: true}); hideMenu();
    localStorage.setItem(OPTS, '{}'); out.first = readOpts().tips; return out;
  }); ok(Object.values(c).every(Boolean), 'mouse, key and pen; another thing, elsewhere, scrolling, Escape, another map; the option, on by default', c);
  /* where the bubble goes: any size, any place */
  const w = run(() => { const bad = []; let n = 0, below = 0; for (const width of [320, 375, 500]) { window.innerWidth = width; window.innerHeight = 812; const rows = [{left: width - 290, right: width - 190, top: 400, bottom: 444}, {left: width - 182, right: width - 8, top: 400, bottom: 444}];
    for (const w of [60, 200, width - 12]) for (const h of [30, 50, 90]) for (let top = 100; top < 780; top += 7) for (let left = 0; left < width - 40; left += 60) { const r = {left, right: left + 40, top, bottom: top + 30}, f = top + 15, [x, y] = clearSpot(w, h, r, f, 104, rows); n++; if (y > top) below++;
      if (x < 6 || x + w > width - 6 || y < 104 || y + h > 812 - 6 + .01 && y > 0 || y < r.bottom && y + h > r.top || y < f + 24 && y + h > f - 24 || rows.some(q => x < q.right && x + w > q.left && y < q.bottom && y + h > q.top)) bad.push([width, w, h, left, top, x, y]); } } return {n, below, bad: bad.slice(0, 5), many: bad.length}; });
  ok(!w.many, 'the bubble: inside the window, off the thing, the finger and the buttons', w); const errors = s.errors.filter(e => !/Not implemented: HTMLCanvasElement/.test(e)); ok(!errors.length, 'no script errors', errors.slice(0, 3)); await s.end();      // jsdom has no canvas for the pictures of the Pokemon
}
async function browser() {
  const L = require('./lib.js'), phone = dev === 'phone', games = gen0 === 'gen1' ? ['red'] : ['crystal'];
  for (const width of phone ? [375, 500] : [1280]) {
    const s = await L.start(eng, phone ? {screen: {width, height: 812}, viewport: {width, height: 812}} : {viewport: {width, height: 800}, screen: {width, height: 800}, isMobile: false, hasTouch: true, userAgent: undefined}, phone ? 3 : 1, gen0 + '/index.html'), p = s.page; await p.evaluate(kit); let shot = 0;
    for (const game of games) {
      await p.evaluate(g => setVersion(g), game); await p.waitForFunction(g => kanto.game.game === g && kanto.idle, game); await p.evaluate(() => { setOpt({on: true}); refresh(); });
      const map = async find => { await p.evaluate(f => { if (cur) hideSheet(); openMap(G.list.find(eval(f)).id, null, false); }, find); await p.waitForTimeout(900); };
      const boxes = () => p.evaluate(() => JSON.stringify([...$('info').querySelectorAll('*:not(canvas)')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }))), look = () => p.evaluate(() => { const t = $('tip'), r = t.getBoundingClientRect(); return t.hidden ? null : {text: t.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom, lit: T.lit(), rows: [...document.querySelectorAll('#mapRow .zoom')].map(e => e.getBoundingClientRect()).some(q => q.width && r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top), hover: !!local.hover}; });
      for (const [what, find, sel, to] of [['item', 'm => m.vi.length > 2', '[data-s=items] .items button', 1], ['trainer', 'm => m.tr.length > 3', '.tr header button', 1], ['move', 'm => m.tr.length > 3', '.pk li', 0], ['shop', 'm => m.sh.length && m.sh[0].l.length > 4', '.shop li', 0], ['exit', 'm => m.m.filter(k => k.c.length).length > 5', '.ways button[data-at]', 1]]) for (const where of ['center', 'start', 'end']) {
        await map(find); const l = p.locator('#info ' + sel).first(); await l.evaluate((e, block) => e.scrollIntoView({block}), where); await p.sleep(150); const q = await l.boundingBox(); if (!q) { ok(false, what + ': not there'); continue; } const at = [q.x + q.width / 2, q.y + q.height / 2], was = await boxes(), old = await p.evaluate(() => T.state());
        if (!phone) { await p.mouse.move(...at); await p.sleep(150); const over = await look(); ok(!over || !over.lit, `${game} ${what}, a mouse over it: the line as ever, no outline`, over); if (to) { await p.mouse.click(...at); await p.sleep(200); ok(await p.evaluate(() => T.state()) !== old && !await look(), '  one click goes to the tile'); } await map(find); await l.evaluate((e, block) => e.scrollIntoView({block}), where); await p.sleep(150); }
        await p.touchscreen.tap(...at); await p.waitForFunction(() => !$('tip').hidden, null, {timeout: 3000}).catch(() => {}); await p.sleep(250); const t = await look();      // a while later: nothing may take it away again
        ok(t && t.lit === 1 && t.x >= 0 && t.r <= width && t.y >= 0 && t.b <= 812 && !t.rows && (t.b <= at[1] - 20 || t.y >= at[1] + 20) && await p.evaluate(() => T.state()) === old && !!t.hover === !!to, `${width} px ${game} ${what} (${where}): bubble inside the window, off the finger and the buttons, nothing else happens`, t); if (phone) ok(await boxes() === was, '  nothing in the text moves');
        if (shots && where === 'center' && width !== 375) { await s.shot(`taps_${width}_${eng}_${game}_${what}`); shot++; }
        await p.touchscreen.tap(...at); await p.sleep(300); ok(!await look() && !await p.evaluate(() => T.lit()) && await p.evaluate(() => T.state()) !== old === !!to, to ? '  the second tap goes to the tile' : '  the second tap closes it');
      }
      if (phone) { await map('m => m.vi.length > 2 && m.tr.length > 3'); const l = p.locator('#info [data-s=items] .items button').first(); await l.scrollIntoViewIfNeeded(); await l.tap(); await p.sleep(200); const up = !!await look(), way = await p.evaluate(() => { const b = scroller(), top = b.scrollTop; b.scrollTop = top + 30; if (b.scrollTop - top < 10) b.scrollTop = top - 30; return [top, b.scrollTop, b.scrollHeight - b.clientHeight]; }); await p.sleep(150); ok(up && Math.abs(way[1] - way[0]) > 10 && !await look(), 'scrolling closes it', {up, 'from, to, end': way, now: await look()}); await p.evaluate(() => { setOpt({tips: false}); }); const old = await p.evaluate(() => T.state()); await l.tap(); await p.sleep(300); ok(!await look() && await p.evaluate(() => T.state()) !== old, 'option off: one tap goes to the tile'); await p.evaluate(() => { setOpt({tips: true}); }); }
    }
    ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); if (shots) console.log(`     ${shot} pictures in tests/shots/`); await s.end();
  }
}
(async () => { if (NODE) for (const g of dev === 'phone' ? ['gen1', 'gen2'] : [dev]) await node(g); else await browser(); done(); })().catch(e => { console.log('FAIL', e); process.exit(1); });
