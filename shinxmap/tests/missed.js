// "Missed" in the completion pane, every game of both regions: missed.js webkit|chromium phone|desktop gen1|gen2 [shots]
// Without a browser (jsdom on NODE_PATH, tests/dom.js), all but layout and touch: missed.js node gen1|gen2
// Not there on a fresh page nor for a choice, comes and goes with a tick, its number, its rows against the lists of rules.py in the data, filter, search, import, undo, change of game and region.
const args = process.argv.slice(2), NODE = args[0] === 'node', [eng, dev, gen = 'gen1', shots] = NODE ? ['node', '', args[1]] : args;
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : `  [${JSON.stringify(x)}]`)); if (!c) fails++; };
const G1 = gen === 'gen1', GAMES = G1 ? ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'] : ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp'];
/* a trainer whose defeat proves others missed, and one of the choices. From the scripts of the games: Brock and the Jr. Trainer of his Gym with the Route 22 rival; Falkner and the two of his Gym */
const [PROOF, GONE] = G1 ? ['e119', ['e114', 'e1317']] : ['e1213', ['e1019', 'e1020']];
/* what every proof together leaves missed: by hand, from a save. A save proves the one-time battles, but sets the flags of the first S.S. Aqua trip and says nothing on the rival in the Burned Tower */
const MOST = g => G1 ? /yellow/.test(g) ? [100, 105] : [101, 106] : /crystal/.test(g) ? [97, 95] : [95, 91];
let ended = false; process.on('exit', () => { if (!ended) { console.log('FAIL it stopped half way'); process.exitCode = 1; } });
(async () => {
  const s = NODE ? await require('./dom.js').start(gen) : await require('./lib.js').start(eng, dev === 'phone', 2, gen + '/index.html'), p = s.page, js = (f, a) => p.evaluate(f, a); if (!NODE) await p.emulateMedia({reducedMotion: 'reduce'});
  await js(() => {
    const T = window.T = {}, body = $('compBody'); T.sec = id => body.querySelector(`[data-c="${id}"]`); T.calm = async () => { for (let i = 0; i < 600 && todo.length; i++) await new Promise(f => setTimeout(f, 5)); };
    T.boot = async (g, k = [], o = {}) => { if (level) closePane(); writeSave(g, new Set(k)); setOpt({on: true, full: false, hide: false, f: null, merge: [], ...o}); unfolded.clear(); folded.clear(); $('cFind').value = ''; paneTop = 0; await loadInfo(); if (G.game !== g) await setVersion(g); refresh(); showPane(); };
    T.open = async id => { const b = T.sec(id).querySelector('h3 button'); if (b.getAttribute('aria-expanded') === 'false') b.click(); await T.calm(); };
    T.box = (id, k) => T.sec(id) && T.sec(id).querySelector(`input[data-k="${k}"]`);
    T.tick = async (id, k) => { T.box(id, k).click(); await T.calm(); };
    T.type = async t => { $('cFind').value = t; $('cFind').dispatchEvent(new Event('input', {bubbles: true})); await T.calm(); };
    T.show = async v => { body.querySelector(`[name=cShow][value=${v}]`).click(); await T.calm(); };
    T.keys = id => T.sec(id) ? [...T.sec(id).querySelectorAll('li[data-r]')].map(l => mine1(rows[l.dataset.r])[0]) : [];
    T.look = () => ({cats: [...body.querySelectorAll('section')].map(q => q.dataset.c).join(), n: T.sec('lost') ? T.sec('lost').querySelector('h3 em').textContent : null, name: T.sec('lost') ? T.sec('lost').querySelector('h3 span').textContent : null, open: !!T.sec('lost') && T.sec('lost').querySelector('h3 button').getAttribute('aria-expanded') === 'true', keys: T.keys('lost').sort(), lost: [...fates().lost].sort(), rest: [...body.querySelectorAll('section:not([data-c=lost]) h3 em')].map(e => e.textContent).join(' '), num: $('cNum').textContent});
    /* the 0/5 of the eight others, worked out from the ticks alone */
    T.sums = () => CATS().map(id => tallyOf(category(id).count, id === 'mon').join('/')).join(' ');
    T.row = (id, k) => { const l = T.box(id, k).closest('li'), h = l.parentNode.previousElementSibling; return {text: l.textContent, cls: l.className, box: T.box(id, k).className, say: T.box(id, k).getAttribute('aria-label'), boxes: l.querySelectorAll('input').length, link: !!l.querySelector('button'), head: h && h.tagName === 'H4' ? h.textContent : ''}; };
  });
  const EIGHT = 'mon,pm,i,key,hm,out,t,ev', NINE = EIGHT + ',lost', same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const g of GAMES) {
    let r = await js(async g => { await T.boot(g); return T.look(); }, g); ok(r.cats === EIGHT, `${g}: not there on a fresh page`, r.cats);
    r = await js(async g => { const out = []; for (const full of [false, true]) for (const [n, c] of G.ch.entries()) for (const o of c.o) { await T.boot(g, [...o.k], {full}); out.push([n, fates().shut.size, T.look().cats]); } return out; }, g); ok(r.length && r.every(q => q[2] === EIGHT) && r.filter(q => q[1]).length > 5, `${g}: nor after any one of the choices, though others are blocked`, r.length);

    // a tick in the pane
    r = await js(async ([g, P, gone]) => {
      await T.boot(g); await T.open('t'); const was = T.look(); await T.tick('t', P); const came = T.look(), sums = T.sums(); await T.open('lost'); const open = T.look(), pairs = gone.map(k => [T.row('lost', k), T.row('t', k)]);
      await T.tick('t', P); const went = T.look(), left = $('compBody').querySelectorAll('li').length; await T.tick('t', P); const again = T.look(); return {was, came, sums, open, pairs, went, left, again};
    }, [g, PROOF, GONE]);
    ok(r.was.cats === EIGHT && r.came.cats === NINE && r.came.name === 'Missed' && r.came.n === String(GONE.length) && !r.came.open && !r.came.keys.length, `${g}: ${PROOF} ticked: there at once, last, with its number, closed`, [r.came.cats, r.came.n]);
    ok(r.came.rest === r.sums, '  the other numbers are what they were', r.came.rest); ok(same(r.open.keys, GONE), '  open: these and no others', r.open.keys);
    ok(r.pairs.every(([a, b]) => a.text === b.text && a.cls === b.cls && a.say === b.say && a.box === 'lost' && b.box === 'lost' && a.link && a.head === b.head), '  the same rows, box and map as under Trainers, where they still are', r.pairs[0][0]);
    ok(r.went.cats === EIGHT && r.left > 50 && r.went.rest === r.was.rest, '  tick taken back: gone at once, the rest stands', r.left); ok(same(r.again.keys, GONE) && r.again.open, '  and back again');

    // ticks in the category itself
    r = await js(async ([g, P, [a, b]]) => {
      await T.boot(g, [P]); await T.open('lost'); await T.open('t'); T.box('lost', a).focus(); await T.tick('lost', a); const one = T.look(), row = T.row('lost', a), twin = T.box('t', a).checked, kept = document.activeElement === T.box('lost', a); await T.tick('lost', a); const back = T.look(), r2 = T.row('lost', a);
      await T.tick('lost', a); T.box('lost', b).focus(); await T.tick('lost', b); const none = T.look(), at = document.activeElement.closest && document.activeElement.closest('section'); return {one, row, twin, kept, back, r2, none, at: at && at.dataset.c, boxes: [a, b].map(k => T.box('t', k).checked), save: [...checks()].filter(k => !k.startsWith('seen')).sort()};
    }, [g, PROOF, GONE]);
    ok(r.one.n === '1' && r.row.cls === 'done' && r.row.box === '' && !/Missed/.test(r.row.text) && r.twin && r.kept, `${g}: one of them ticked: the number goes down, its row stays under the finger, the other box is ticked too`, r.row); ok(r.back.n === '2' && r.r2.cls === 'lost', '  taken back: missed again');
    ok(r.none.cats === EIGHT && r.at === 'ev' && r.boxes.every(Boolean) && same(r.save, [...GONE, PROOF].sort()), '  the last one ticked: gone, the focus is not lost', [r.at, r.save]);

    // filter and search
    r = await js(async ([g, P, [a]]) => {
      await T.boot(g, [P], {hide: true}); await T.open('lost'); await T.open('t'); const miss = T.look(), own = T.row('t', a), her = T.row('lost', a); await T.show('have'); const have = T.look(); await T.show('all'); const all = T.look();
      const at = spots()[a].find(q => q.of === 't'), name = bare(at.n).trim(), text = name.split(' ')[0] + ' ' + bare(at.m.n).trim(); await T.type(text); const hits = $('compBody').querySelectorAll(`input[data-k="${a}"]`).length, find = T.look(); await T.type(''); return {miss, own, her, have, all, hits, find, text, after: T.look()};
    }, [g, PROOF, GONE]);
    ok(same(r.miss.keys, GONE) && r.own.head === 'Missed' && r.her.head !== 'Missed', `${g}: Show Missing: the same rows, and in their own category below the rest as before`, [r.own.head, r.her.head]); ok(r.have.cats === EIGHT && r.all.cats === NINE && same(r.all.keys, GONE), '  Have: not there; All: back'); ok(r.hits === 1 && !/lost/.test(r.find.cats) && r.after.cats === NINE, '  search finds the row once', [r.text, r.find.cats]);

    // everything that can be missed, by hand and from a save, in both modes
    for (const [i, sav] of [false, true].entries()) for (const full of [false, true]) {
      r = await js(async ([g, sav, full]) => {
        const l = G0 => G0.ms.flatMap(r => r.p.flatMap(p => p.split('&'))).filter(k => k !== 'own>1'); await T.boot(g); const k = [...l(G), 'own10', 'own13', ...(sav ? ['sav'] : [])]; await T.boot(g, k, {full}); const t = performance.now(); T.sec('lost').querySelector('h3 button').click(); const ms = performance.now() - t; await T.calm();
        const set = new Set(k), want = new Set(G.ms.filter(r => !(sav ? r.h : r.s)).flatMap(r => r.k).filter(k => !set.has(k) && !fates().shut.has(k))), heads = [...T.sec('lost').querySelectorAll('h4')].map(h => h.textContent), all = T.look(); for (const id of CATS()) await T.open(id); const own = CATS().flatMap(id => T.keys(id)), twins = T.keys('lost').filter(k => own.filter(q => q === k).length !== 1);
        return {want: [...want].sort(), heads, twins, ms: Math.round(ms), ...all, sums: T.sums(), kinds: Object.fromEntries(CATS().map(id => [id, T.keys(id).filter(k => want.has(k)).length]).filter(q => q[1]))};
      }, [g, sav, full]);
      ok(same(r.keys, r.want) && r.n === String(r.want.length) && r.want.length === MOST(g)[i] && !r.twins.length && r.rest === r.sums, `${g}, ${sav ? 'from a save' : 'by hand'}${full ? ', full mode' : ''}: at most ${r.want.length}, each once, each once in its own category too`, r.kinds); ok(!r.heads.includes('') && new Set(r.heads).size === r.heads.length && r.heads.length > 10, '  one heading for each map', r.heads.length);
    }
    r = await js(async ([g]) => { await T.boot(g, ['own10', 'own13', 'sav', ...G.ms.flatMap(r => r.p.flatMap(p => p.split('&'))).filter(k => k !== 'own>1')]); await T.open('lost'); const n = T.look(); setKeys(Object.fromEntries([...fates().lost].slice(0, 60).map(k => [k, true]))); await T.calm(); const m = T.look(); writeSave(g, new Set()); syncChecks(); await T.calm(); return {n: +n.n, m, end: T.look().cats, li: $('compBody').querySelectorAll('section').length}; }, [g]);
    ok(+r.m.n === r.n - 60 && r.m.keys.length === r.n && r.end === EIGHT && r.li === 8, `${g}: ticks from another tab: counted, and gone with the last`, [r.n, r.m.n]);

    // an import and its undo
    r = await js(async ([g, keys]) => {
      await T.boot(g); const before = T.look().cats; await loadReader(); const real = shinxSave.keys, out = {before}; shinxSave.keys = () => ['sav', ...keys]; imp = {saves: [], s: {from: '', name: '', games: [g], pos: null, roam: [], id: 1, badges: 0, time: [1, 2]}, g};
      try { await applyImport(false); await T.open('lost'); out.after = T.look(); undoImport(); if (!opts.on) setOpt({on: true}); refresh(); if (level !== 3) showPane(); out.undone = T.look(); } finally { shinxSave.keys = real; closeImport(); } return out;
    }, [g, G1 ? ['e1129', 'e1504'] : ['e1223', 'e42']]);
    ok(r.before === EIGHT && r.after.n === String(r.after.keys.length) && same(r.after.keys, G1 ? ['own145'] : ['e1172', 'e1175', 'e1180', 'own185']), `${g}: import: what a save proves, and not what it cannot tell`, r.after.keys); ok(r.undone.cats === EIGHT, '  undone: gone');
  }
  // change of game and region with the category open; other games merged; the tracker off
  const r = await js(async ([l, P]) => { for (const g of l) writeSave(g, new Set()); const out = []; await T.boot(l[0], [P]); await T.open('lost'); for (const g of [l[1], l[0], l[3], l[0]]) { await setVersion(g); await T.calm(); const q = T.look(); out.push([g, q.cats.includes('lost'), q.keys.length, $('compBody').querySelectorAll('section').length]); }
    await T.boot(l[0], ['sav', G.key[0] === 'r' ? 'e1129' : 'e42'], {merge: [l[0], l[1]]}); writeSave(l[1], new Set(['own145', 'own185'])); renderPane(); await T.open('lost'); out.push(T.look().keys.join()); setOpt({on: false}); refresh(); out.push(level, $('comp').hidden); setOpt({on: true}); refresh(); return out; }, [GAMES, PROOF]);
  ok(same(r.slice(0, 4), [[GAMES[1], false, 0, 8], [GAMES[0], true, 2, 9], [GAMES[3], false, 0, 8], [GAMES[0], true, 2, 9]]), 'another game, another region: its own list, or none', r.slice(0, 4)); ok(r[4] === (G1 ? 'own145' : 'own185'), 'merged with a game that has it: missed in this one all the same', r[4]); ok(r[5] === 0 && r[6], 'tracker off: no pane');

  if (!NODE) {                                             // as a hand does it: place, size, scrolling
    const g = GAMES[0], press = async q => { const l = p.locator(q).first(); await l.scrollIntoViewIfNeeded(); await (dev === 'phone' ? l.tap() : l.click()); await p.waitForTimeout(250); }, L = require('./lib.js'), shot = n => shots && s.shot(`missed_${n}_${gen}_${eng}_${dev}`); await js(async ([g, P]) => { await T.boot(g, []); await T.open('t'); }, [g]);
    const y = () => js(k => { const i = T.box('t', k); return i && i.getBoundingClientRect().top; }, PROOF); await p.locator(`[data-c=t] input[data-k="${PROOF}"]`).scrollIntoViewIfNeeded(); const y0 = await y(); await press(`[data-c=t] input[data-k="${PROOF}"]`); const y1 = await y(); ok(Math.abs(y1 - y0) < 2, 'it comes and nothing moves under the finger', [y0, y1]);
    await press('[data-c=lost] h3 button'); await shot('open'); const q = await js(() => { const h = id => { const b = T.sec(id).querySelector('h3 button'), c = getComputedStyle(b), e = getComputedStyle(b.querySelector('em')); return [b.getBoundingClientRect().height, b.getBoundingClientRect().left, b.getBoundingClientRect().right, c.fontSize, c.color, e.color, e.fontSize].join(); }, b = $('compBody'); return {like: h('lost') === h('t'), wide: b.scrollWidth <= b.clientWidth, tall: [...T.sec('lost').querySelectorAll('li')].every(l => l.getBoundingClientRect().height >= 44)}; }); ok(q.like && q.wide && q.tall, 'looks like the others, nothing sticks out', q);
    for (const k of GONE) await press(`[data-c=lost] input[data-k="${k}"]`); const e = await js(() => { const b = $('compBody'), r = b.getBoundingClientRect(), l = [...b.querySelectorAll('section h3, section li')].filter(x => { const q = x.getBoundingClientRect(); return q.bottom > r.top && q.top < r.bottom; }).length; return {cats: T.look().cats, seen: l, over: b.scrollTop + b.clientHeight <= b.scrollHeight + 1}; }); ok(e.cats === EIGHT && e.seen > 4 && e.over, 'emptied by hand while open: the pane shows the categories above it', e); await shot('gone');
    await js(async ([g, P]) => { await T.boot(g, [P]); await T.open('lost'); }, [g, PROOF]); await press('[data-c=lost] li > button'); await p.sleep(400); ok(await js(() => !!cur && level === 0), 'a row leads to its map');
  }
  ok(!s.errors.length && !s.external.length, 'no script errors, no external requests', s.errors.slice(0, 3)); await s.end(); ended = true; console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
