// The browser's back button without a browser (jsdom on NODE_PATH, tests/dom.js): back.js gen1|gen2. The sequences of history.js after which the page itself went back; history.js has all of them, with taps.
// First: no function of one script replaces that of another (page.js, clash()). In 12-28 a second settle() did, and the page never again agreed with its history.
const {clash} = require('./page.js'), gen = process.argv[2] || 'gen1', G1 = gen === 'gen1'; let fails = 0, ended = false;
const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : `  [${JSON.stringify(x)}]`)); if (!c) fails++; }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
process.on('exit', () => { if (!ended) { console.log('FAIL it stopped half way'); process.exitCode = 1; } });
(async () => {
  const two = clash(gen); ok(!two.length, 'no function is in two scripts', two);
  const [A, B, C] = G1 ? ['Celadon City', 'Celadon Mart 1F', 'Celadon Mart 2F'] : ['Goldenrod City', 'Goldenrod Dept. Store 1F', 'Goldenrod Dept. Store 2F'], sleep = t => new Promise(f => setTimeout(f, t));
  let s, js; const enter = async () => { if (s) await s.end(); s = await require('./dom.js').start(gen); js = s.page.evaluate; await sleep(30); };
  const now = () => js(() => (document.getElementById('menu').hidden ? '' : 'list+') + (level === 3 ? 'pane+' : '') + (cur ? cur.n : 'region')), calm = async () => { await sleep(40); for (let i = 0; i < 80 && await js(() => leaving); i++) await sleep(5); await sleep(20); };
  /* each step back and what it shows, up to the page's first entry; one more would be the front page */
  const until = async (max = 80) => { const l = []; for (let i = 0; i < max && await js(() => { const q = history.state; return !!q && q.d > 0; }); i++) { await js(() => { history.back(); }); await calm(); l.push(await now()); } return l; };
  const pick = async n => { await js(n => { if ($('menu').hidden) $('menuBtn').click(); document.querySelector(`#list [data-map="${G.list.find(m => m.n === n).id}"]`).click(); }, n); await calm(); };
  const way = async n => { await js(n => { const q = cur.m.flatMap(k => k.d.map(d => [k, d])).find(([k, d]) => G.maps[d[0]].n === n); openMap(q[1][0], q[1], false, null, [cur.id, q[0]]); }, n); await calm(); };
  const press = async id => { await js(id => { $(id).click(); }, id); await calm(); }, esc = async () => { await js(() => { document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})); }); await calm(); };

  await enter(); await pick(A); await way(B); await way(C); same(await until(), [B, A, 'region'], 'three maps, back closes each');
  await enter(); await pick(A); await way(B); await press('close'); same([await now(), await until()], ['region', []], 'closed with X: at the first entry');
  await enter(); await pick(A); await esc(); same(await now(), 'region', 'Escape closes the map'); await pick(B); same(await until(), ['region'], 'Escape, another map, back');
  await enter(); await pick(A); await way(B); await way(C); await press('back'); same(await now(), B, 'the page\'s own Back'); same(await until(), [A, 'region'], 'own Back, then browser back, no repeat');
  await enter(); await pick(A); await pick(A); await pick(B); same(await until(), [A, 'region'], 'same map picked twice adds nothing');
  await enter(); await js(() => { const o = i => { $('menuBtn').click(); document.querySelectorAll('#list button')[i].click(); }; o(3); o(4); $('close').click(); o(5); }); await calm(); same(await until(), ['region'], 'very fast close and open');
  await enter(); await pick(A); await way(B); await way(C); await js(() => { $('back').click(); $('back').click(); }); await calm(); same(await now(), A, 'own Back twice at once'); same(await until(), ['region'], 'and the history agrees');
  await enter(); await pick(A); await way(B); await way(C); await js(() => { $('back').click(); const k = cur.m[0]; openMap(k.d[0][0], k.d[0], false, null, [cur.id, k]); $('back').click(); $('back').click(); }); await calm(); same(await now(), A, 'Back, a door, Back, Back at once'); same(await until(), ['region'], 'and the history agrees');
  await enter(); for (let k = 0; k < 6; k++) { await js(k => { for (let i = k * 10; i < k * 10 + 10; i++) { $('menuBtn').click(); document.querySelectorAll('#list button')[i].click(); } }, k); await calm(); }
  const many = await until(); ok(many[many.length - 1] === 'region' && many.every((x, i) => !i || x !== many[i - 1]), '60 maps, back reaches the region without a repeat', many.length + ' steps');
  // the completion pane: closed while its rows still wait to move
  await enter(); await js(async () => { setOpt({on: true}); await loadInfo(); refresh(); }); await pick(A); await press('compBtn'); same(await now(), 'pane+' + A, 'the pane over a map'); await js(async () => { const b = $('compBody').querySelector('[data-c=mon] h3 button'); if (b.getAttribute('aria-expanded') === 'false') b.click(); $('compBody').querySelector('[data-c=mon] input[data-k^=own]').click(); $('compClose').click(); }); await calm(); same(await now(), A, 'a tick and closed at once'); same(await until(), ['region'], 'then back');
  await pick(A); await press('compBtn'); await js(() => { $('compBody').querySelector('input[data-k^=own]').click(); }); await sleep(800); same(await js(() => [typeof settling === 'undefined' ? 0 : settling, leaving, level]), [0, false, 3], 'a tick and the pause after it: the pane stays'); same(await until(), [A, 'region'], 'back closes the pane, then the map');
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); ended = true; console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
