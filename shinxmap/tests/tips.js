// What each item and move does, as a tooltip.  tips.js webkit|chromium phone|desktop [shots]
// desktop: every name on every map and in the completion pane of all twelve games has its line; the tooltip is one line, off the name, inside the window, and lets clicks through; Tab shows it too.
// phone: with "Show descriptive tooltips" off a finger brings up nothing and the lines are never asked for. With it on: tests/taps.js.
// Japanese games: the lines that differ from the US ones, as the games have them (jp_src: moves.asm, effects.asm, core.asm): Blizzard has FREEZE_SIDE_EFFECT2, 30 percent; Swift's effect is only looked at behind a Substitute, so it can miss.
const L = require('./lib'), {ok} = L;
const [eng = 'chromium', dev = 'desktop', shots] = process.argv.slice(2);
const US = {Blizzard: 'Ice attack, power 120. 10% chance to freeze.', Swift: 'Normal attack, power 60. Never misses.'}, JP = {Blizzard: 'Ice attack, power 120. 30% chance to freeze.', Swift: 'Normal attack, power 60.'};
(async () => {
  if (dev === 'phone') {
    for (const [gen, game] of [['gen1'], ['gen1', 'red-jp'], ['gen2']]) {
      const s = await L.start(eng, true, 3, gen + '/index.html'), p = s.page, asked = () => s.sent.some(q => q[0].includes('tips.json')), up = () => p.evaluate(() => !!document.querySelector('#tip.line:not([hidden])'));      // without .line it is a label of the map
      if (game) { await p.evaluate(g => { setVersion(g); }, game); await p.waitForFunction(g => kanto.game.game === g, game); }
      /* the switches of the options have tooltips too: tests/options.js */
      await p.evaluate(() => { setOpt({tips: false}); openMenu(); showOptions(); }); { let seen = 0; for (const id of ['oVig', 'oVig', 'oLoop', 'oLoop']) { await p.locator('#' + id).tap(); await p.sleep(120); seen += await p.evaluate(() => !document.querySelector('#tip').hidden); } ok(!seen, `${game || gen}: nor does a tap on a switch of the options`); } await p.evaluate(() => closeMenu()); await p.waitForTimeout(300);
      await p.evaluate(() => { setOpt({on: true, tips: false}); refresh(); openMap(kanto.game.list.find(m => m.sh.length && m.sh[0].l.length > 4).id, null, false); }); await p.waitForTimeout(600);
      let seen = 0; const watch = () => p.evaluate(() => { window.tipSeen = 0; new MutationObserver(() => { if (document.querySelector('#tip.line:not([hidden])')) tipSeen++; }).observe(document.getElementById('tip'), {attributes: true}); }); await watch();
      for (const q of ['.shop li x-name']) for (let i = 0; i < 3; i++) { await p.locator(q).nth(i).tap(); await p.sleep(120); seen += await up(); }
      await p.evaluate(() => openMap(kanto.game.list.find(m => m.tr.length && m.xt.some((i, j) => !i.by && !(m.wk || []).some(w => w.k === m.xk[j]))).id, null, false));      // a gift with a section of its own: what a trainer gives stands with him (Cerulean City), what depends on the day under Weekday
      await p.waitForTimeout(600);
      for (const q of ['.items.xt button', '.pk li']) { await p.locator(q).first().tap(); await p.sleep(200); seen += await up(); }
      await p.evaluate(() => { showPane(); }); await p.waitForTimeout(400); await p.locator('[data-c=i] h3 button').tap(); await p.waitForTimeout(400); await p.locator('[data-c=i] li button').first().tap(); await p.sleep(300); seen += await up();
      ok(!seen && !await p.evaluate(() => tipSeen), `${game || gen}: tapping names brings up no tooltip with the option off`); ok(!asked(), `${game || gen}: the lines are never asked for`); ok(!s.errors.length, `${game || gen}: no script errors`, s.errors.slice(0, 3)); await s.end();
    }
    return L.done();
  }
  for (const gen of ['gen1', 'gen2']) {
    const s = await L.start(eng, false, 1, gen + '/index.html'), p = s.page, count = () => s.sent.filter(q => q[0].includes('tips.json')).length;
    ok(count() === 0, `${gen}: the lines are not part of the first load`);
    const tip = () => p.evaluate(() => { const t = document.getElementById('tip'), r = t.getBoundingClientRect(); return t.hidden ? null : {text: t.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom, h: r.height}; });
    await p.mouse.move(640, 400); await p.waitForFunction(() => lines); ok(count() === 1, `${gen}: asked for when the mouse first moves`);
    await p.evaluate(() => { openMenu(); showOptions(); }); { const b = await p.locator('.sw:has(#oVig)').boundingBox(); await p.mouse.move(b.x + 40, b.y + b.height / 2, {steps: 2}); await p.sleep(80); const t = await tip(); ok(t && t.text === 'Highlighted objects darken the map around them' && t.y >= b.y + b.height && t.x >= 0, `${gen}: a switch of the options has its tooltip, below it`, t); await p.mouse.move(b.x + 40, 5); await p.sleep(80); ok(!await tip(), '  gone with the mouse'); } await p.evaluate(() => closeMenu()); await p.waitForTimeout(300);
    // every name of every game
    for (const g of await p.evaluate(() => GAMES)) {
      await p.evaluate(g => { setVersion(g); }, g); await p.waitForFunction(g => kanto.game.game === g, g); await p.evaluate(() => loadInfo());      // the Japanese lines come with it
      { const jp = gen === 'gen1' && /-jp$|^green$/.test(g), d = await p.evaluate(() => Object.fromEntries(Object.keys(lines).filter(n => lineOf(n) !== lines[n]).map(n => [n, lineOf(n)]))); ok(JSON.stringify(Object.entries(d).sort()) === JSON.stringify(jp ? Object.entries(JP) : []), `${g}: ${jp ? 'Blizzard and Swift have lines of their own, all others are those of the US games' : 'the lines of the US games'}`, d); }
      const r = await p.evaluate(() => {
        setOpt({on: true}); const lack = new Set(), seen = new Set(), raw = [], many = [];
        const look = box => { for (const n of box.querySelectorAll('x-name, .pk li')) { const k = n.textContent.replace(/^([TH]M\d\d|\d+) /, ''); seen.add(k); if (!lineOf(k)) lack.add(k); } };
        // events, locks, obstacles and services are no items: an unmarked name in them is found in the next step
        // a name of the list anywhere in an open map that is not marked: only words that are something else may be left
        const names = Object.keys(lines).sort((a, b) => b.length - a.length).map(n => n.replace(/[.]/g, '\\.')), any = new RegExp(`\\b(${names.join('|')})\\b`);
        for (const m of kanto.game.list) {
          renderInfo(m); const box = document.getElementById('info'); look(box);
          const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) { const h = t.textContent.match(any); if (h && !t.parentNode.closest('x-name, .pk li, .key, .toc, .to, .tr header b, .ty, .fly, .shop header button')) raw.push(`${h[0]}: ${t.textContent}`); }
          for (const n of box.querySelectorAll('.items:not(.ow, .ev, .lk, .ob, .sv) button, .shop li:not(:has(.dex)), .pk em')) if (!n.querySelector('x-name') && !/ L\d+$/.test(n.textContent)) many.push(n.textContent);      // Tyrogue L10: a Pokémon, no item
        }
        return loadInfo().then(() => { const box = document.createElement('div'); snapshot0(); for (const c of CATS()) { rows = []; box.innerHTML = parts(category(c)).map(f => f()).join(''); look(box); /* not the heading of a choice, "One of two" */ if (['i', 'key', 'hm'].includes(c)) for (const l of box.querySelectorAll('li[data-r]')) if (!l.querySelector('x-name')) many.push(l.textContent); } return {lack: [...lack], n: seen.size, raw: [...new Set(raw)], many: [...new Set(many)]}; });
      });
      ok(!r.lack.length && r.n > 150, `${g}: every item and move name has a line`, r.lack.length ? r.lack : r.n);
      const odd = r.raw.filter(t => !/^Magnet: (→ )?Magnet Train|^Charcoal: (→ )?Charcoal maker |^Thunder: Thunder Badge$|^Rage: (→ )?Trainers at the Lake of Rage, |^Barrier: Barrier( \d)?$/.test(t)); ok(!odd.length, `${g}: no name stands unmarked in the text`, odd.slice(0, 12));
      if (process.env.LIST) console.log(r.raw, r.many);
      const none = r.many.filter(t => !/^Phone rematch|^S\.S\. Aqua|haircut|Rival|Lucky Number|Contest|shop$|^Lapras|Move tutor stands/.test(t)); ok(!none.length, `${g}: every item button, shop row and item row holds a name`, none.slice(0, 8));
    }
    { const g = gen === 'gen1' ? 'yellow' : 'crystal'; await p.evaluate(g => { setVersion(g); }, g); await p.waitForFunction(g => kanto.game.game === g, g); }
    // the tooltip itself, on a map with much on it
    const over = async (loc, dx = .5) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await p.mouse.move(1, 1); await p.mouse.move(b.x + b.width * dx, b.y + b.height / 2, {steps: 2}); await p.sleep(60); return [b, await tip()]; };
    const good = (b, t) => t && t.h < 34 && t.x >= 0 && t.r <= 1280 && t.y >= 0 && t.b <= 800 && (t.y >= b.y + b.height || t.b <= b.y);
    for (const [what, find, sel] of [['gift', m => m.xt.length > 1, '.items.xt button'], ['item', m => m.vi.length > 2, '[data-s=items] button'], ['hidden item', m => m.hi.length, '[data-s=hidden] .items button'], ['shop row', m => m.sh.length, '.shop li x-name'], ['move', m => m.tr.length > 3, '.pk li']]) {
      await p.evaluate(f => { const m = kanto.game.list.find(eval(f)); openMap(m.id, null, false); }, '(' + find + ')'); await p.waitForTimeout(500);
      const l = p.locator('#info').locator(sel), n = await l.count(), bad = []; let last;
      for (const i of [...new Set([0, 1, n >> 1, n - 1])].filter(i => i >= 0 && i < n)) { const [b, t] = await over(l.nth(i)); last = t; if (!good(b, t)) bad.push([await l.nth(i).textContent(), b, t]); }
      ok(n && !bad.length, `${gen}: ${what}: one line, beside the name, inside the window`, !n ? 'no such name on the map' : bad.length ? bad : last && last.text);
      if (shots) await s.shot(`tips_${eng}_${gen}_${what.replace(' ', '_')}`);
      if (what === 'item') {
        const at = await p.evaluate(() => { const b = document.querySelector('[data-s=items] button').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
        await over(l.nth(0)); await p.evaluate(() => { local.pulse = null; }); await p.mouse.down(); await p.mouse.up(); await p.sleep(60); ok(await p.evaluate(() => !!local.pulse) && !await tip(), `${gen}: a click goes through and puts the tooltip away`, at.map(Math.round));
      }
    }
    // the lowest name in the window flips up
    { const l = p.locator('#info .pk li'); await l.last().scrollIntoViewIfNeeded(); const i = await p.evaluate(() => { const q = [...document.querySelectorAll('#info .pk li')], y = e => e.getBoundingClientRect(); let at = -1; q.forEach((e, i) => { if (y(e).bottom <= innerHeight && y(e).top > innerHeight - 90) at = i; }); return at; });
      if (i >= 0) { const b = await l.nth(i).boundingBox(); await p.mouse.move(1, 1); await p.mouse.move(b.x + 20, b.y + 8); await p.sleep(60); const t = await tip(); ok(good(b, t), `${gen}: at the lower edge it stays off the name`, t && (t.b <= b.y ? 'above' : 'below')); } }
    await p.mouse.move(1, 1); await p.sleep(50); ok(!await tip(), `${gen}: gone when the mouse leaves`);
    // Tab
    await p.evaluate(() => { const m = kanto.game.list.find(m => m.vi.length > 2); openMap(m.id, null, false); }); await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.querySelector('[data-s=items] button'), all = [...document.querySelectorAll('#info button, #info input')]; all[all.indexOf(b) - 1].focus(); }); await p.keyboard.press(eng === 'webkit' ? 'Alt+Tab' : 'Tab'); await p.sleep(100);
    { const q = await p.evaluate(() => [document.activeElement.textContent, (document.activeElement.querySelector('x-name') || {}).textContent]), t = await tip(); ok(q[1] ? !!t : false, `${gen}: Tab shows it for the button in focus`, [q[0], t && t.text]); if (shots) await s.shot(`tips_${eng}_${gen}_focus`); }
    await p.keyboard.press('Escape'); await p.sleep(100); ok(!await tip(), `${gen}: Escape puts it away`);
    // the completion pane
    await p.evaluate(() => { setOpt({on: true}); refresh(); showPane(); }); await p.waitForTimeout(500); await p.click('[data-c=i] h3 button'); await p.waitForTimeout(400);
    { const [b, t] = await over(p.locator('[data-c=i] li button').nth(2)); ok(good(b, t), `${gen}: completion pane`, t && t.text); if (shots) await s.shot(`tips_${eng}_${gen}_pane`); ok((await p.locator('[data-c=i] li input').first().getAttribute('aria-label')).indexOf('<') < 0, `${gen}: the checkbox names are plain text`); }
    // the map label is still the same tooltip
    await p.evaluate(() => closePane()); await p.evaluate(() => { if (kanto.current) closeSheet(); }); await p.waitForTimeout(500);
    const at = await p.evaluate(() => { const v = kanto.region, m = v.maps.find(m => (m.rx - v.x) * v.s > 200 && (m.ry - v.y) * v.s > 200 && (m.rx - v.x) * v.s < 900 && (m.ry - v.y) * v.s < 600); return [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s + document.getElementById('region').getBoundingClientRect().top]; });
    await p.mouse.move(...at); await p.sleep(100); { const t = await tip(); ok(t && !await p.evaluate(() => document.getElementById('tip').classList.contains('line')), `${gen}: map labels as before`, t && t.text); }
    // items on the maps: all of them have a line, shown behind the name
    const miss = await p.evaluate(() => { const bad = []; let n = 0; for (const m of kanto.game.list) for (const i of [...m.vi.map(i => i[2]), ...m.hi.map(i => i[2]), ...m.xt.map(i => i[3])]) { n++; if (!lineOf(itemName(i))) bad.push(m.n + ': ' + itemName(i)); } return {n, bad: [...new Set(bad)]}; }); ok(!miss.bad.length, `${gen}: every item on a map has a line`, miss.bad.length ? miss.bad : miss.n);
    for (const inside of [false, true]) {
      const q = await p.evaluate(async inside => { const m = kanto.game.list.find(m => m.out && m.hi.length && m.vi.length), i = m.hi[0], v = inside ? local : region; if (inside) { openMap(m.id, null, false); await new Promise(r => setTimeout(r, 500)); }
        v.center((inside ? 0 : m.rx) + i[0] * 16 + 8, (inside ? 0 : m.ry) + i[1] * 16 + 8, 1); const r = v.c.getBoundingClientRect(); return {x: (((inside ? 0 : m.rx) + i[0] * 16 + 8) - v.x) * v.s + r.left, y: (((inside ? 0 : m.ry) + i[1] * 16 + 8) - v.y) * v.s + r.top, name: itemName(i[2]), line: lineOf(itemName(i[2]))}; }, inside);
      await p.mouse.move(q.x - 2, q.y); await p.mouse.move(q.x, q.y); await p.sleep(100); const t = await tip(); ok(t && t.text === `${q.name} (hidden)${q.line}` && t.r <= 1280, `${gen}: ${inside ? 'open map: the name and what it does' : 'overworld: the name and what it does'}`, t && t.text);
    }
    ok(count() === 1, `${gen}: the lines are asked for once`); ok(!s.errors.length, `${gen}: no script errors`, s.errors.slice(0, 3)); await s.end();
  }
  // Japanese and US games by the bubble, on a page with nothing loaded but the map: what the mouse brings up over the two moves that differ
  L.bubble = true;
  { const s = await L.start(eng, false, 1, 'gen1/index.html'), p = s.page, tip = () => p.evaluate(() => { const t = document.getElementById('tip'); return t.hidden || !t.classList.contains('line') ? null : t.textContent; });
    for (const [bar, half, g] of [['red', 'jp', 'red-jp'], ['green', '', 'green'], ['blue', 'jp', 'blue-jp'], ['yellow', 'jp', 'yellow-jp'], ['yellow', 'us', 'yellow'], ['blue', 'us', 'blue'], ['red', 'us', 'red']]) {
      await p.click(`#ver [data-v=${bar}]`); if (half) await p.click(`#bub [data-r=${half}]`); await p.waitForFunction(g => kanto.game.game === g, g); const want = half === 'us' ? US : JP, got = {};
      for (const [n, map, sel] of [['Blizzard', 'Pokémon Mansion B1F', '.items button x-name'], ['Swift', 'Route 20', '.pk li']]) {
        await p.mouse.move(1, 1); await p.evaluate(n => { closeBubble(); openMap(kanto.game.list.find(m => m.n === n).id, null, false); }, map); await p.waitForTimeout(500);
        const l = p.locator('#info').locator(sel).filter({hasText: n}).first(); await l.scrollIntoViewIfNeeded(); await p.sleep(100); const b = await l.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, {steps: 2});
        await p.waitForFunction(() => !document.querySelector('#tip').hidden, null, {timeout: 5000}).catch(() => {}); got[n] = await tip();
      }
      ok(got.Blizzard === want.Blizzard && got.Swift === want.Swift, `${g}: the mouse brings up ${half === 'us' ? 'the US' : 'the Japanese'} lines of Blizzard and Swift`, got);
    }
    ok(!s.errors.length, 'both regions: no script errors', s.errors.slice(0, 3)); await s.end(); }
  L.done();
})().catch(e => { console.error(e); process.exit(1); });
