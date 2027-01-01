// The options screen: its headings and their order in every game, and the tooltips of its switches.
//   node tests/options.js webkit|chromium [phone|desktop]      real taps, mouse and Tab in Gen 1, Gen 2 and FireRed; pictures of the menu in tests/shots/options_menu_*
//   node tests/options.js node      without a browser (NODE_PATH: jsdom), all games: no layout, made-up events
const {ok, done} = require('./lib_ok.js'), [eng = 'node', dev = 'phone'] = process.argv.slice(2), NODE = eng === 'node', same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const SAYS = {'Headbutt scores': 'Headbutt encounters are determined with your Trainer ID', 'Selection vignette': 'Highlighted objects darken the map around them', 'Save position': 'Marks where you last saved, from an imported save', 'Use retina resolution': 'Render at full screen resolution, may reduce performance', 'Continuous sprite animations': 'Only affects games with animated sprites (Crystal)'};
/* what must stand there: {hd, small, touch: what the device brings, spot: a saved position} */
const want = (game, {hd, small, touch, spot}) => { const g2 = /^(gold|silver|crystal)/.test(game), fr = game === 'firered', some = l => l.filter(Boolean); return some([
  ['', some([g2 && 'Headbutt scores', 'Selection vignette', !fr && 'Display Pok\u00e9mon sprites', hd && 'Use retina resolution', small && 'Small buttons'])],
  !fr && ['Details', some(['Show per-ball catch rates', 'Show decimals in catch rates', touch && 'Show descriptive tooltips'])],
  ['Animation', ['Animate world map', 'Animate map details screen', 'Continuous sprite animations']],
  !fr && ['Progress tracker', some(['Hide completed items', spot && 'Save position'])]]); };
/* in the page: [heading, its switches], in the order on the screen; and the tooltips */
const read = () => { const l = [['', []]], says = {}; for (const e of $('optBody').querySelectorAll('h3, .sw')) { if (e.matches('h3')) { l.push([e.textContent, []]); continue; } l[l.length - 1][1].push(e.textContent); if (e.dataset.line) says[e.textContent] = e.dataset.line; } return {l, says, has: {hd: dense(), small: !mouse.matches, touch: touchy()}}; };
const wrong = says => Object.entries(says).filter(([k, v]) => SAYS[k] !== v);
async function node() {
  const seen = {};
  for (const gen of ['gen1', 'gen2', 'gen3/frlg']) {
    const s = await require('./dom.js').start(gen, {balls: true, tenths: true}, {before: w => { w.devicePixelRatio = 3; }}), run = s.page.evaluate, fr = gen === 'gen3/frlg';
    for (const game of fr ? ['firered'] : run(() => GAMES)) for (const spot of fr ? [false] : [false, true]) {
      if (!fr) { await run(g => setVersion(g), game); run(([g, on]) => { const k = AT + g, id = G.list.find(m => m.out).id; ats = {}; if (on) localStorage.setItem(k, JSON.stringify({p: [id, 1, 1], r: [], of: ['A', 0, 0]})); else localStorage.removeItem(k); }, [game, spot]); }
      const r = run(f => { hideMenu(); showMenu(1); showOptions(); return eval(`(${f})()`); }, String(read));
      Object.assign(seen, r.says); const w = want(game, {...r.has, spot}); ok(same(r.l, w) && r.has.hd && r.has.small && r.has.touch && !wrong(r.says).length && r.says['Selection vignette'], `${game}${spot ? ', a saved position' : ''}: headings, switches and their order`, same(r.l, w) ? undefined : r);
    }
    /* what each hand does */
    run(() => { hideMenu(); showMenu(1); showOptions(); window.T = {tip: () => $('tip').hidden ? null : $('tip').textContent, row: id => $(id).closest('.sw'),
      press: (id, type = 'touch') => { const e = $(id), at = {bubbles: true, clientX: 60, clientY: 200}; e.dispatchEvent(Object.assign(new MouseEvent('pointerdown', at), {pointerType: type})); e.dispatchEvent(new MouseEvent('click', {...at, cancelable: true, detail: 1})); },
      at: 300, over: (e, type = 'mouse') => e.dispatchEvent(Object.assign(new MouseEvent('pointerover', {bubbles: true, clientX: 60, clientY: T.at += 10}), {pointerType: type})), key: k => document.body.dispatchEvent(new KeyboardEvent('keydown', {key: k, bubbles: true}))}; Object.defineProperty(anyMouse, 'matches', {configurable: true, get: () => true}); });
    const ids = run(() => [...$('optBody').querySelectorAll('.sw')].map(e => [e.querySelector('input').id, e.dataset.line || null])), LOOP = SAYS['Continuous sprite animations'], opt = {oTree: 'hb', oVig: 'vig', oHd: 'hd', oLoop: 'loop', oSpot: 'spot'};
    for (const [id, line] of ids.filter(q => q[1])) { const r = run(([id, k]) => { const a = opts[k]; T.press(id); const b = opts[k], tip = T.tip(), on = $(id).checked; T.press(id); const c = opts[k], tip2 = T.tip(), kept = JSON.parse(localStorage.getItem(OPTS))[k]; T.press('oWorld'); const gone = T.tip(); T.press('oWorld'); return {a, b, c, on, tip, tip2, kept, gone}; }, [id, opt[id]]); ok(r.b === !r.a && r.on === r.b && r.c === r.a && (r.kept === r.a || gen === 'gen3/frlg' && r.kept === undefined) && r.tip === line && r.tip2 === line && r.gone === null, `${gen} ${id}: a finger's tap switches at once and shows the text, each time; a tap on a switch without one takes it away`, r); }
    const r = run(() => { const o = {}; T.press('oLoop'); T.press('oLoop'); dispatchEvent(new Event('scroll')); o.stays = T.tip(); $('optBody').scrollTop = 40; dispatchEvent(new Event('scroll')); o.scrolled = T.tip(); $('optBody').scrollTop = 0;
      T.press('oLoop'); T.press('oLoop'); T.key('Escape'); o.escape = [T.tip(), level]; T.press('oLoop'); T.press('oLoop'); $('optClose').dispatchEvent(Object.assign(new Event('pointerdown', {bubbles: true}), {pointerType: 'touch'})); o.closing = T.tip();
      opts.tips = false; const real = readOpts; readOpts = () => ({...real(), tips: false}); T.press('oLoop'); o.off = [T.tip(), opts.loop]; T.press('oLoop'); T.over(T.row('oLoop'), 'touch'); o.offTouch = T.tip();
      T.over(document.body); T.over($('oLoop')); o.mouse = T.tip(); T.over($('oWorld')); o.left = T.tip(); T.over(T.row('oVig').querySelector('span')); o.text = T.tip(); T.press('oVig', 'mouse'); o.click = T.tip(); T.press('oVig', 'mouse'); T.over(document.body);
      T.key('Tab'); $('oLoop').focus(); o.focus = T.tip(); $('oWorld').focus(); o.blur = T.tip(); readOpts = real; opts.tips = true; return o; });
    ok(r.stays === LOOP && r.scrolled === null && r.escape[0] === null && r.escape[1] === 2 && r.closing === null, `${gen}: it goes with a scroll, Escape and any other press`, r);
    ok(r.off[0] === null && r.off[1] === true && r.offTouch === null, `${gen}: "Show descriptive tooltips" off: a finger only switches`); ok(r.mouse === LOOP && r.left === null && r.text === SAYS['Selection vignette'] && r.click === null && r.focus === LOOP && r.blur === null, `${gen}: a mouse and Tab get it all the same`);
    if (fr) { const kept = run(() => { T.press('oLoop'); return localStorage.getItem(OPTS); }), q = await require('./dom.js').start('gen2', JSON.parse(kept)); ok(JSON.parse(kept).loop === true && q.page.evaluate(() => { showMenu(1); showOptions(); return opts.loop && $('oLoop').checked; }), 'switched on in FireRed: on in Gen 2 as well'); await q.end(); }
    const errors = s.errors.filter(e => !/Not implemented/.test(e)); ok(!errors.length, `${gen}: no script errors`, errors.slice(0, 3)); await s.end();
  }
  ok(same(Object.keys(seen).sort(), Object.keys(SAYS).sort()), 'all five texts were there, no others', seen);
}
async function browser() {
  const L = require('./lib.js'), phone = dev === 'phone';
  for (const [gen, games] of [['gen1', ['red']], ['gen2', ['gold', 'crystal']], ['gen3/frlg', ['firered']]]) {
    const s = await L.start(eng, phone, 3, gen + '/index.html', 2), p = s.page, tip = () => p.evaluate(() => { const t = $('tip'), r = t.getBoundingClientRect(); return t.hidden ? null : {text: t.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight}; }), box = id => p.locator(`.sw:has(#${id})`).boundingBox(), into = async id => { await p.evaluate(id => $(id).closest('.sw').scrollIntoView({block: 'center'}), id); await p.sleep(150); return box(id); }, on = id => p.evaluate(id => $(id).checked, id);
    const fits = t => t.x >= 0 && t.y >= 0 && t.r <= t.w && t.b <= t.h, clear = (t, b) => t.b <= b.y + 1 || t.y >= b.y + b.height - 1, poke = b => p.touchscreen.tap(b.x + 60, b.y + b.height / 2), press = q => phone ? p.tap(q) : p.click(q);
    const offBox = t => p.evaluate(t => { const e = $('oId'); if (!e) return true; const r = e.getBoundingClientRect(); return t.b <= r.top + 1 || t.y >= r.bottom - 1; }, t);      // the Trainer ID box stays free (delta)
    for (const g of games) {
      if (g !== 'firered') { await p.evaluate(g => { setVersion(g); }, g); await p.waitForFunction(g => kanto.game.game === g, g); await p.evaluate(() => { setOpt({tenths: true}); }); } await p.waitForTimeout(400);
      await press('#menuBtn'); await p.waitForTimeout(300); await press('#optBtn'); await p.waitForTimeout(300); if (!phone) await p.mouse.move(1, 1);
      const r = await p.evaluate(read), name = `options_menu_${eng}_${dev}_${g}`; ok(same(r.l, want(g, r.has)) && !wrong(r.says).length, `${g}: headings, switches and their order`, r.l); await s.shot(name);
      ok(await p.evaluate(() => { const of = e => { const c = getComputedStyle(e), h = getComputedStyle(e.querySelector('h3')); return [c.paddingTop, c.borderTopWidth, c.borderTopColor, h.fontSize, h.fontFamily, h.color].join(); }; return new Set([...document.querySelectorAll('.group')].map(of)).size === 1; }), '  the headings look alike'); if (g !== 'firered') { await into('oLoop'); await s.shot(name + '_groups'); }
      for (const [id, line] of await p.evaluate(() => [...$('optBody').querySelectorAll('.sw[data-line]')].map(e => [e.querySelector('input').id, e.dataset.line]))) {
        const b = await into(id), was = await on(id);
        if (phone) {
          await poke(b); await p.sleep(200); const t = await tip(), now = await on(id), c = await box(id); if (id === 'oLoop') await s.shot(name + '_tip'); ok(now === !was && t && t.text === line && fits(t) && clear(t, c) && await offBox(t), `${g} ${id}: one tap switches and shows the text, off the switch and inside the window`, {t, c, was, now});
          if (id === 'oTree') await p.evaluate(() => document.activeElement.blur()); await poke(await into(id)); await p.sleep(200); ok(await on(id) === was, '  the next tap switches back'); const e = await into('oWorld'); await poke(e); await p.sleep(150); ok(!await tip(), '  gone with a tap elsewhere'); await poke(e); await p.sleep(100);
        } else {
          await p.mouse.move(b.x + 60, b.y + b.height / 2, {steps: 3}); await p.sleep(100); const t = await tip(); if (id === 'oLoop') await s.shot(name + '_tip'); ok(t && t.text === line && fits(t) && clear(t, b) && await offBox(t), `${g} ${id}: the text under a mouse, off the switch and inside the window`, {t, b});
          await p.mouse.click(b.x + 60, b.y + b.height / 2); await p.sleep(100); ok(await on(id) === !was, '  a click switches'); { const c = await box(id); await p.mouse.click(c.x + 60, c.y + c.height / 2); } await p.mouse.move(1, 1); await p.sleep(100); ok(!await tip() && await on(id) === was, '  and back; gone with the mouse');
        }
      }
      if (phone) {
        await poke(await into('oLoop')); await p.sleep(150); const up = await tip(), moved = await p.evaluate(() => { const e = $('optBody'), a = e.scrollTop; e.scrollTop = a > 30 ? a - 30 : a + 30; return e.scrollTop !== a; }); await p.sleep(200); if (moved) ok(up && !await tip(), `${g}: gone with a scroll`); await poke(await into('oLoop'));
        /* stored, as setOpt() in FireRed writes only its own options */ const tips = on => p.evaluate(on => { localStorage.setItem(OPTS, JSON.stringify({...JSON.parse(localStorage.getItem(OPTS)), tips: on})); opts = readOpts(); }, on);
        await tips(false); await p.sleep(100); const was = await on('oLoop'), e = await into('oLoop'); await poke(e); await p.sleep(200); ok(await on('oLoop') === !was && !await tip(), `${g}: "Show descriptive tooltips" off: a tap only switches`); await poke(e); await tips(true);
      } else { await p.keyboard.press('Shift'); await p.evaluate(() => { $('oLoop').blur(); $('oLoop').focus(); }); await p.sleep(100); const t = await tip(); ok(t && t.text === SAYS['Continuous sprite animations'], `${g}: the keyboard brings it up too`, t); }
      await p.emulateMedia({reducedMotion: 'reduce'}); await p.evaluate(() => renderOpts()); ok(await p.evaluate(() => $('oLoop').getClientRects().length > 0), `${g}: with reduced motion the switch stays`); await p.emulateMedia({reducedMotion: 'no-preference'});
      await p.evaluate(() => closeMenu()); await p.waitForFunction(() => !level && !leaving);
    }
    ok(!s.errors.length, `${gen}: no script errors`, s.errors.slice(0, 3)); await s.end();
  }
}
(NODE ? node() : browser()).then(done).catch(e => { console.log('FAIL', e); process.exit(1); });
