// Saves the way a ten year old leaves them, made up (save_fixtures.js): node tests/kid.js. Node only, seconds.
// 1. Party, boxes, bag, PC, nicknames, held items, daycare, options, money: anything in there, the same ticks. 2. Glitches and cheat devices: still opens. 3. Nothing that is no save gets in
const F = require('./save_fixtures.js'), {ok, done} = require('./lib.js'), fs = require('fs'), path = require('path'), S = path.join(__dirname, '../site/shared/');
globalThis.fzstd = require(S + 'fzstd.js'); require(S + 'sav.js'); const R = globalThis.shinxSave, {T, V: FILE} = require('./tables.js'), game = k => ({redJP: 'red-jp', yellowJP: 'yellow-jp', goldJP: 'gold-jp', silverJP: 'silver-jp', crystalJP: 'crystal-jp'})[k] || k, V = new Proxy({}, {get: (_, k) => FILE[game(k)]});
const read = d => { try { return R.read(d, 'a.sav'); } catch (e) { return {saves: [], error: 'THREW ' + e.stack.slice(0, 200)}; } }, keys = (s, k) => R.keys(s, T[V[k]]).sort().join();
const right = (r, m, name = m.name) => r.saves.length === 1 && r.saves[0].games.includes(game(m.kind)) && keys(r.saves[0], m.kind) === F.expect(m, T[V[m.kind]]).join() && r.saves[0].name === name && r.saves[0].badges === m.badges;
const why = r => r.error || (r.saves.length !== 1 ? r.saves.length + ' saves' : 'other ticks');
/* where the games keep what the importer has no business with: pokered.sym, pokegold.sym, pokecrystal.sym. n = length */
const G1 = {bag: [0x25C9, 42], money: [0x25F3, 3], rival: [0x25F6, 11], options: [0x2601, 1], pc: [0x27E6, 102], daycare: [0x2CF4, 1 + 11 + 11 + 33], box: [0x30C0, 0x462], boxes: [[0x4000, 0x1A4C], [0x6000, 0x1A4C]], fame: [0x0598, 0x1860], mon: 44};
const G1J = {bag: [0x25C4, 42], money: [0x25EE, 3], rival: [0x25F1, 6], options: [0x25F7, 1], pc: [0x27DC, 102], daycare: [0x2CA7, 1 + 6 + 6 + 33], box: [0x302D, 0x566], boxes: [[0x4000, 0x1598], [0x6000, 0x1598]], fame: [0x0598, 0x1860], mon: 44};      // Japanese: ram/wram.asm and ram/sram.asm
const GS = {money: [0x23DB, 3], bag: [0x241F, 42], key: [0x2449, 27], balls: [0x2464, 26], pc: [0x247E, 102], tms: [0x23E6, 57], box: [0x2D6C, 0x450], boxes: [[0x4000, 0x3E00]], mon: 48}, C = {money: [0x23DC, 3], bag: [0x2420, 42], key: [0x244A, 27], balls: [0x2465, 26], pc: [0x247F, 102], tms: [0x23E7, 57], box: [0x2D10, 0x450], boxes: [[0x4000, 0x3E00]], mon: 48};
const CJ = {money: [0x23BE, 3], bag: [0x2402, 42], key: [0x242C, 27], balls: [0x2447, 26], pc: [0x2461, 102], tms: [0x23C9, 57], box: [0x2D10, 0x548], boxes: [[0x4000, 0x2FDC]], mon: 48};      // Japanese Crystal: the same 30 bytes earlier than in the US game
const GSJ = {money: [0x23BC, 3], bag: [0x2400, 42], key: [0x242A, 27], balls: [0x2445, 26], pc: [0x245F, 102], tms: [0x23C7, 57], box: [0x2D10, 0x548], boxes: [[0x4000, 0x2FDC]], mon: 48};      // Japanese Gold and Silver: 9 boxes of 30
const at = k => k === 'crystal' ? C : k === 'crystalJP' ? CJ : F.L[k].gen === 2 ? F.L[k].jp ? GSJ : GS : F.L[k].jp ? G1J : G1, list = o => Object.entries(o).filter(q => q[0] !== 'mon').flatMap(([, a]) => Array.isArray(a[0]) ? a : [a]);
const put = (m, a, b) => m.d.set(b, a), fill = (m, [a, n], v) => m.d.fill(v, a, a + n), noise = (m, [a, n]) => put(m, a, F.noise(n));
/* a party of these species (index numbers in Gen 1; 253 is an egg), names and all. More than real: every other byte of it is noise */
function party(m, l, level = 50) {
  const P = m.l.party, size = at(m.kind).mon, g1 = m.l.gen === 1; put(m, P, F.noise(8 + 6 * size + (m.l.jp ? 72 : 132))); put(m, P, [l.length, ...l, 255]);
  l.forEach((s, i) => { m.d[P + 8 + i * size] = s === 253 && !g1 ? 175 : s; m.d[P + 8 + i * size + (g1 ? 33 : 31)] = level; });
}
const kinds = ['red', 'yellow', 'redJP', 'yellowJP', 'gold', 'crystal', 'goldJP', 'crystalJP'], one = l => l.gen === 1;
for (const k of kinds) {
  const l = F.L[k], g1 = one(l), o = at(k), test = (what, change, name) => { const m = F.make(k, name ? {name} : {}); m.fine = change(m); F.sign(m.d, l); const r = read(m.d); ok(right(r, m) && r.saves[0].from === 'save', `${k}: ${what}`, r.saves.length === 1 && r.saves[0].from !== 'save' ? 'took the ' + r.saves[0].from : why(r)); return m; };
  // ---------- 1. ordinary play ----------
  let bad = []; for (let i = 0; i < 100; i++) { const m = F.make(k), n = 1 + F.rnd(6); party(m, Array.from({length: n}, () => 1 + F.rnd(g1 ? 190 : 251)), 1 + F.rnd(100)); for (const a of list(o)) if (a !== o.money) noise(m, a); F.sign(m.d, l); const r = read(m.d); if (!right(r, m)) bad.push(why(r)); } ok(!bad.length, `${k}: 100 saves with anything in party, boxes, bag, PC and daycare: the same ticks`, bad);
  test('one Pokemon left, the rest in boxes', m => party(m, [25])); test('nothing but the starter just released and caught again', m => party(m, [36], 2)); test('empty party', m => party(m, []));
  test('six Pokemon, all level 100', m => party(m, [1, 2, 3, 4, 5, 6], 100)); if (!g1) test('a party of eggs behind one Pokemon', m => party(m, [25, 253, 253, 253, 253, 253], 5));
  test('a name of one letter', () => {}, 'A'); test('a name of seven letters', () => {}, 'ABCDEFG');
  // released, traded away: owned stays. Traded in: owned without ever fighting it. The games keep both in the Pokedex alone
  { const m = F.make(k), n = 65; for (const a of [l.own, l.seen]) m.d[a + (n - 1 >> 3)] &= ~(1 << (n - 1 & 7)); F.sign(m.d, l); const a = read(m.d).saves[0]; for (const q of [l.own, l.seen]) m.d[q + (n - 1 >> 3)] |= 1 << (n - 1 & 7); party(m, [g1 ? 149 : 65]); F.sign(m.d, l); const b = read(m.d).saves[0]; party(m, [25]); F.sign(m.d, l); const c = read(m.d).saves[0];
    const A = keys(a, k).split(','), B = keys(b, k).split(','); ok(!A.includes('own65') && B.filter(q => !A.includes(q)).sort().join() === 'own65,seen65' && A.every(q => B.includes(q)) && keys(c, k) === B.join(), `${k}: Alakazam traded in ticks Alakazam alone, and stays when released`); }
  // ---------- 2. glitches and cheats ----------
  test('99 of everything, 255 of item 6', m => { for (const q of ['bag', 'pc']) for (let i = 0; i < 20; i++) put(m, o[q][0] + 1 + 2 * i, [i + 1, i === 5 ? 255 : 99]); m.d[o.bag[0]] = 20; });
  test('bag count of 255', m => { m.d[o.bag[0]] = 255; }); test('money 999999', m => put(m, o.money[0], g1 ? [0x99, 0x99, 0x99] : [0x0F, 0x42, 0x3F])); test('money all 255', m => fill(m, o.money, 255));
  test('level 0 and level 255', m => { party(m, [25, 36, 99], 255); m.d[l.party + 8 + (g1 ? 33 : 31)] = 0; });
  test("a glitch Pokemon with number 0 in the party ('M, ?????)", m => party(m, [25, 0, 36])); test('a glitch Pokemon with number 255 in the party', m => party(m, [25, 255, 36])); if (g1) test('MissingNo. in the party', m => party(m, [0x1F, 0x20, 0xB6, 0xB7, 0xB8]));
  test('garbage in the Hall of Fame and the boxes', m => { for (const a of [...o.boxes, ...(o.fame ? [o.fame] : [])]) noise(m, a); });
  test('the whole Pokedex, every byte 255', m => { const n = g1 ? 19 : 32; m.d.fill(255, l.own, l.own + n); m.d.fill(255, l.seen, l.seen + n); m.own = m.seen = Array.from({length: g1 ? 151 : 251}, (_, i) => i + 1); });
  test('all badges by cheat', m => { m.d[l.badge] = 255; if (!g1) m.d[l.badge + 1] = 255; m.badges = g1 ? 8 : 16; });
  test('clock at 255:255:255', m => { put(m, l.hour, g1 ? [255, 255, 255, 255, 255] : [255, 255, 255, 255, 255]); });
  if (l.map) test('standing nowhere (walked through walls)', m => { put(m, l.map, g1 ? [0xF7] : [0, 0]); m.d[l.x] = m.d[l.y] = 255; });
  if (g1) { const m = F.make(k), d = m.d.slice(); d.fill(0, 0x4000); F.sign(d, l); ok(right(read(d), m), `${k}: boxes never used`); }
  else { const m = F.make(k), d = m.d.slice(); d.fill(0, 0x2008, 0x2D00); const r = read(d); ok(right(r, m) && r.saves[0].from === 'backup', `${k}: switched off while saving: the backup copy`, why(r)); }
  // the same in a savestate
  for (const [what, change] of [['level 200', m => party(m, [25, 36], 200)], ["'M in the party", m => party(m, [25, 0, 36])], ['money all 255', m => fill(m, o.money, 255)], ['Pokedex all 255', m => { const n = g1 ? 19 : 32; m.d.fill(255, l.own, l.own + n); m.d.fill(255, l.seen, l.seen + n); m.own = m.seen = Array.from({length: g1 ? 151 : 251}, (_, i) => i + 1); }]]) { const m = F.make(k); change(m); F.sign(m.d, l); const r = read(F.mgba(m)); ok(right(r, m) && r.saves[0].from === 'state', `${k}: savestate, ${what}`, why(r)); }
}
// ---------- 3. what is no save stays out ----------
let got = 0; for (let i = 0; i < 3000; i++) if (read(F.noise(0x8000)).saves.length) got++; ok(!got, '3000 files of noise: none read', got);
// Red's checksum is one byte: noise that is given a party passes it and the name about once in 6500
got = 0; for (let i = 0; i < 3000; i++) { const d = F.noise(0x8000); d[0x2F2C] = F.rnd(7); d[0x2F2D + d[0x2F2C]] = 255; if (read(d).saves.length) got++; } ok(got < 4, '3000 files of noise with a party that looks right: at most 3 read', got);
got = 0; for (let i = 0; i < 300; i++) { const m = F.make(kinds[i % 4]), w = [F.mgba, F.gambatte, F.sameboy][i % 3]({...m, d: F.noise(0x8000)}); if (read(w).saves.length) got++; } ok(!got, '300 savestates of another game: none read', got);
done();
