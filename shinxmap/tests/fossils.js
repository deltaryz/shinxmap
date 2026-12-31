// The Pokemon from the three fossils of Gen 1 after an import, on made-up saves only: node tests/fossils.js [page]
// page: also the summary, the rows and the numbers on the page itself, in jsdom (NODE_PATH: jsdom)
// The lab on Cinnabar Island clears its flags when it hands one over, so the site goes by the item that is gone (revived() in sav.js, lab() in save_build.py).
// Places and numbers are written down here again on purpose: pokered.sym, pokeyellow.sym, ram/wram.asm of the Japanese disassemblies, constants/. The game itself says the same: tests/emu/fossils.py
const F = require('./save_fixtures.js'), {ok, done} = require('./lib_ok.js'), path = require('path'), S = path.join(process.env.SITE || path.join(__dirname, '../site'), 'shared/');
globalThis.fzstd = require(S + 'fzstd.js'); require(S + 'sav.js'); const R = globalThis.shinxSave, {T, M, V} = require('./tables.js');
const AT = {int: {bag: 0x25C9, pc: 0x27E6, lab: 0x29BB}, jp: {bag: 0x25C4, pc: 0x27DC, lab: 0x29B1}}, ROOM = 170, GAVE = 736, WAIT = 737;
const X = {kabuto: {item: 0x29, mon: 0x5A, dex: 140}, omanyte: {item: 0x2A, mon: 0x62, dex: 138}, aerodactyl: {item: 0x1F, mon: 0xAB, dex: 142}}, key = n => 'x:CINNABAR_LAB_FOSSIL_ROOM:gift:' + n.toUpperCase();
const GAMES = {red: 'red', blue: 'blue', yellow: 'yellow', 'red-jp': 'redJP', green: 'greenJP', 'blue-jp': 'blueJP', 'yellow-jp': 'yellowJP'};
const flag = (g, n) => n === 'aerodactyl' ? 105 : n === 'omanyte' ? 1407 : /yellow/.test(g) ? 1400 : 1406;
/* o: got, own: names; bag, pc: names or numbers; lab: name of what is there, last: name of what was there, top: the hidden item of Red and Green (JP) that shares the byte; map; raw(d, at): anything else */
function save(g, o = {}) {
  const m = F.make(GAMES[g]), at = m.l.jp ? AT.jp : AT.int, d = m.d, num = q => X[q] ? X[q].item : q;
  for (const n in X) { F.bit(m, 'e', flag(g, n), (o.got || []).includes(n)); const i = X[n].dex - 1, own = (o.own || o.got || []).includes(n); for (const [base, l] of [[m.l.own, m.own], [m.l.seen, m.seen]]) { d[base + (i >> 3)] &= ~(1 << (i & 7)); if (l.includes(i + 1)) l.splice(l.indexOf(i + 1), 1); if (own) { d[base + (i >> 3)] |= 1 << (i & 7); l.push(i + 1); l.sort((a, b) => a - b); } } }
  F.bit(m, 'e', GAVE, !!o.lab); F.bit(m, 'e', WAIT, !!o.wait);
  const list = (p, l) => { d[p] = l.length; l.forEach((q, i) => { d[p + 1 + 2 * i] = num(q); d[p + 2 + 2 * i] = 1; }); d[p + 1 + 2 * l.length] = 255; }; list(at.bag, o.bag || [4, 20]); list(at.pc, o.pc || [20]);
  const was = o.lab || o.last; d[at.lab] = (was ? X[was].item : 0) | (o.top ? 128 : 0); d[at.lab + 1] = was ? X[was].mon : 0; if (o.map) d[m.l.map] = o.map; if (o.raw) o.raw(d, at); F.sign(d, m.l); return m;
}
const read = (d, g) => { const r = R.read(d, 'x.sav'); if (r.saves.length !== 1) return [String(r.error)]; const k = R.keys(r.saves[0], T[V[g]]); if (new Set(k).size !== k.length) return ['twice']; return Object.keys(X).filter(n => k.includes(key(n))); };
const all = ['omanyte', 'aerodactyl'], CASES = [
  ['nothing yet', {}, []], ['got, in the bag', {got: all, own: [], bag: [4, 'omanyte', 'aerodactyl']}, []], ['got, in the PC', {got: all, own: [], pc: ['aerodactyl', 20, 'omanyte']}, []], ['one in the bag, one in the PC', {got: all, bag: ['omanyte'], pc: ['aerodactyl']}, []],
  ['in the bag, the species came by trade', {got: all, own: all, bag: ['omanyte', 'aerodactyl']}, []], ['at the lab', {got: ['omanyte'], own: [], lab: 'omanyte', wait: true}, []], ['ready at the lab, the species came by trade', {got: ['omanyte'], own: ['omanyte'], lab: 'omanyte'}, []],
  ['no room in team and box, so still there', {got: all, own: all, lab: 'aerodactyl'}, ['omanyte']], ['both handed over', {got: all, last: 'aerodactyl'}, all], ['the Dome Fossil instead', {got: ['kabuto', 'aerodactyl'], last: 'kabuto'}, ['kabuto', 'aerodactyl']],
  ['one handed over, the other in the bag', {got: all, last: 'omanyte', bag: ['aerodactyl']}, ['omanyte']], ['one handed over, the other in the PC', {got: all, last: 'omanyte', pc: ['aerodactyl']}, ['omanyte']], ['one handed over, the other at the lab', {got: all, lab: 'aerodactyl', wait: true}, ['omanyte']],
  ['one handed over, the other not taken', {got: ['omanyte'], last: 'omanyte'}, ['omanyte']], ['the species without the fossil', {own: ['kabuto', ...all]}, []], ['one shown to the lab, then no: still in the bag', {got: all, last: 'aerodactyl', bag: ['aerodactyl']}, ['omanyte']],
  ['bag of 20 and PC of 50, a fossil last', {got: all, bag: [...Array(19).fill(4), 'omanyte'], pc: [...Array(49).fill(4), 'aerodactyl']}, []], ['handed over, bag and PC full', {got: all, bag: Array(20).fill(4), pc: Array(50).fill(4)}, all], ['handed over, both lists empty', {got: all, bag: [], pc: []}, all],
  ['gone, but never caught', {got: all, own: ['omanyte']}, ['omanyte']], ['both of the pair in Mt Moon', {got: ['kabuto', ...all]}, []], ['at the lab, but no fossil', {got: all, lab: 'omanyte', raw: (d, at) => { d[at.lab] = 4; }}, []], ['at the lab, item and Pokemon do not fit', {got: all, lab: 'omanyte', raw: (d, at) => { d[at.lab + 1] = 0xAB; }}, []], ['at the lab, one that was never got', {got: ['aerodactyl'], lab: 'omanyte'}, []],
  ['bag without an end', {got: all, raw: (d, at) => { d[at.bag + 5] = 4; }}, []], ['bag of 21', {got: all, raw: (d, at) => { d[at.bag] = 21; d[at.bag + 43] = 255; }}, []], ['bag that ends early', {got: all, raw: (d, at) => { d[at.bag + 1] = 255; }}, []], ['PC without an end', {got: all, raw: (d, at) => { d[at.pc + 3] = 4; }}, []], ['PC of 255', {got: all, raw: (d, at) => { d[at.pc] = 255; }}, []],
];
const same = (a, b) => [...a].sort().join() === [...b].sort().join();
for (const g in GAMES) {
  let bad = []; for (const [n, o, want] of CASES) for (const top of [false, true]) { const got = read(save(g, {...o, top}).d, g); if (!same(got, want)) bad.push([n, top, got]); }
  ok(!bad.length, `${g}: ${CASES.length} saves, each also with the top bit that Red and Green (JP) use for a hidden item`, bad);
  /* a running game. In the lab the item goes a text before the flag comes: what was chosen last says nothing there */
  bad = []; for (const [n, o, want] of [['anywhere', {got: all, last: 'aerodactyl', map: 12}, all], ['in the lab', {got: all, last: 'aerodactyl', map: ROOM}, ['omanyte']], ['in the lab, waiting', {got: all, lab: 'aerodactyl', map: ROOM}, ['omanyte']]]) for (const w of [F.mgba, F.sameboy, F.gambatte, F.bgb]) { const got = read(w(save(g, o)), g); if (!same(got, want)) bad.push([n, w.name, got]); }
  ok(!bad.length, `${g}: savestates`, bad); ok(same(read(save(g, {got: all, last: 'aerodactyl', map: ROOM}).d, g), all), `${g}: saved in the lab`);
  /* the numbers of the summary: the three count under Caught, not as items */
  const n = T[V[g]].n, l = ['i', 't', 'e', 'I', 'T', 'xi', 'xt'].flatMap(q => n[q]).join('|'), a = save(g, {got: all, bag: all}), b = {...a, d: a.d.slice()}, at = a.l.jp ? AT.jp : AT.int; b.d.set([0, 255], at.bag); F.sign(b.d, b.l);
  const ka = R.keys(R.read(a.d, '').saves[0], T[V[g]]), kb = R.keys(R.read(b.d, '').saves[0], T[V[g]]); ok(!l.includes('FOSSIL_ROOM') && kb.length === ka.length + 2 && same(kb.filter(k => !ka.includes(k)), all.map(key)) && ka.every(k => kb.includes(k)), `${g}: two rows more, no number of items, trainers or events changes`);
  /* many random saves: the plain rule, written another way */
  bad = []; let ticks = 0; for (let i = 0; i < 400; i++) {
    const some = () => Object.keys(X).filter(() => F.rnd(2)), o = {got: some().filter((n, _, l) => n !== 'omanyte' || !l.includes('kabuto')), own: some(), bag: [4, ...some()], pc: some(), top: !!F.rnd(2)}; if (o.got.length && F.rnd(2)) o.lab = o.got[F.rnd(o.got.length)];
    const got = read(save(g, o).d, g), want = o.got.filter(n => o.own.includes(n) && ![...o.bag, ...o.pc, o.lab].includes(n)); ticks += want.length; if (!same(got, want)) bad.push([o, got]);
  }
  ok(!bad.length && ticks > 20, `${g}: 400 random saves, ${ticks} rows ticked`, bad.slice(0, 2));
}
for (const g of ['gold', 'crystal', 'gold-jp', 'crystal-jp']) ok(!T[V[g]].lab && R.keys(R.read(F.make(F.kindOf(g)).d, '').saves[0], T[V[g]]).every(k => !/FOSSIL/.test(k)), `${g}: has no such table`);
async function page() {
  const {start} = require('./dom.js'), s = await start('gen1', {on: true, balls: false}), P = s.page; await P.evaluate(() => loadInfo());
  for (let i = 0; i < 200 && !P.evaluate(() => !!info && !!master); i++) await new Promise(f => setTimeout(f, 25));
  for (const g in GAMES) {
    const seen = [], m = save(g, {got: all, bag: all}); for (const gone of [false, true]) {      // one save, before and after
      if (gone) { m.d.set([0, 255], (m.l.jp ? AT.jp : AT.int).bag); F.sign(m.d, m.l); }
      const sum = P.evaluate(([d, g]) => { imp = {saves: shinxSave.read(new Uint8Array(d), '').saves}; choose(0); if (!imp.g) { imp.g = g; summary(); } return $('imp').querySelector('.quick').textContent; }, [[...m.d], g]);
      P.evaluate(() => { applyImport(false); }); for (let i = 0; i < 400 && !P.evaluate(g => G.game === g && !$('imp').hidden && /imported/.test($('impTitle').textContent), g); i++) await new Promise(f => setTimeout(f, 25));
      seen.push({sum, four: P.evaluate(g => fourHtml(four(g, checks())).replace(/<[^>]*>/g, ''), g), done: P.evaluate(() => { closeImport(); return [...checks()].filter(k => /FOSSIL_ROOM/.test(k)); })});
    }
    const [a, b] = seen; ok(/\d+\/\d+ Items/.test(a.sum) && a.sum === b.sum && a.sum === a.four && b.sum === b.four, `${g}: the summary shows the numbers the page has after it, the same with the fossils in the bag and handed over`, [a.sum, b.sum, b.four]); ok(!a.done.length && same(b.done, all.map(key)), `${g}: rows ticked on the page`, b.done);
  }
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 2)); await s.end();
}
(process.argv[2] === 'page' ? page() : Promise.resolve()).then(done).catch(e => { console.error(e); process.exit(1); });
