/* Made-up saves with a team and boxes, for report.js and the browser probe. Nothing here comes from a real save.
   The addresses are those of the games' symbol files (memory, moved to where the save has them), written down here again on purpose, not imported from sav.js. For the Japanese games they were looked up in the code of the ROMs */
const F = require('./save_fixtures.js');
const at = (mem, sav) => a => a - mem + sav, r = at(0xD2F7, 0x25A3), rj = at(0xD27B, 0x259E), g = at(0xD1A3, 0x200B), c = at(0xD47D, 0x200B), gj = at(0xD1B5, 0x200B), cj = at(0xD48E, 0x200B);
const P = {
  red: {money: r(0xD347), coins: r(0xD5A4), cur: r(0xD5A0), act: 0x30C0, per: 6, n: 12, size: 0x462, cap: 20, len: 11},
  redJP: {money: rj(0xD2CB), coins: rj(0xD523), cur: rj(0xD51F), act: 0x302D, per: 4, n: 8, size: 0x566, cap: 30, len: 6},
  gold: {money: g(0xD573), coins: g(0xD57A), cur: g(0xD8BC), names: g(0xD8BF), act: 0x2D6C, per: 7, n: 14, size: 0x450, cap: 20, len: 11},
  crystal: {money: c(0xD84E), coins: c(0xD855), cur: c(0xDB72), names: c(0xDB75), act: 0x2D10, per: 7, n: 14, size: 0x450, cap: 20, len: 11},
  goldJP: {money: gj(0xD566), coins: gj(0xD56D), cur: gj(0xD8AF), names: gj(0xD8B2), act: 0x2D10, per: 6, n: 9, size: 0x54A, cap: 30, len: 6},
  crystalJP: {money: cj(0xD841), coins: cj(0xD848), cur: cj(0xDB65), names: cj(0xDB68), act: 0x2D10, per: 6, n: 9, size: 0x54A, cap: 30, len: 6},
};
P.blue = P.yellow = P.red; P.silver = P.gold; P.greenJP = P.blueJP = P.yellowJP = P.redJP; P.silverJP = P.goldJP;
/* letters to bytes, as in constants/charmap.asm (`letters` in report.js compares them) */
const JP = {'ア': 0x80, 'イ': 0x81, 'カ': 0x85, 'ク': 0x87, 'サ': 0x8A, 'シ': 0x8B, 'ス': 0x8C, 'ト': 0x93, 'ン': 0xAB, 'ッ': 0xAC, 'ョ': 0xAF, 'ガ': 0x05, 'ゴ': 0x09, 'ド': 0x13, 'ボ': 0x1C, 'パ': 0x40, 'ピ': 0x41, 'ポ': 0x43, 'が': 0x26, 'く': 0xB8, 'さ': 0xBB, 'ー': 0xE3};
const BOTH = {' ': 0x7F, '♂': 0xEF, '♀': 0xF5, '×': 0xF1}, US = {'(': 0x9A, ')': 0x9B, ':': 0x9C, "'": 0xE0, 'ᴾᴷ': 0xE1, 'ᴹᴺ': 0xE2, '-': 0xE3, '?': 0xE6, '!': 0xE7, '.': 0xE8, 'é': 0xEA, '/': 0xF3, ',': 0xF4};
function bytesOf(s, n, jp) {      // s: text, or bytes
  const l = Array.isArray(s) ? s : s.match(/ᴾᴷ|ᴹᴺ|[^]/gu).map(c => /^\d$/.test(c) ? 0xF6 + +c : !jp && /^[A-Za-z]$/.test(c) ? c.charCodeAt(0) + 63 : BOTH[c] ?? (jp ? JP : US)[c]); if (l.includes(undefined)) throw new Error('no byte for ' + s);
  return [...l, ...Array(n).fill(0x50)].slice(0, n);
}
const be = (v, n) => Array.from({length: n}, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255);
/* q: {s: species as the game numbers it, nick, lv, dv, item, exp, moves, pp, stats, egg} */
function mon(q, gen1, party) {
  const b = new Uint8Array(party ? gen1 ? 44 : 48 : gen1 ? 33 : 32), four = l => [0, 1, 2, 3].map(i => (l || [])[i] || 0), s = q.stats || [30, 20, 20, 20, 20, 20]; b[0] = q.s;
  if (gen1) { b[3] = party ? 77 : q.lv; b.set(four(q.moves), 8); b.set(be(q.exp || 0, 3), 14); b.set(be(q.dv, 2), 27); b.set(four(q.pp), 29); if (party) { b[33] = q.lv; s.slice(0, 5).forEach((v, i) => b.set(be(v, 2), 34 + i * 2)); } }      // 77: the level of the box is not looked at in a team
  else { b[1] = q.item || 0; b.set(four(q.moves), 2); b.set(be(q.exp || 0, 3), 8); b.set(be(q.dv, 2), 21); b.set(four(q.pp), 23); b[31] = q.lv; if (party) s.forEach((v, i) => b.set(be(v, 2), 36 + i * 2)); }
  return b;
}
function list(d, p, l, {gen1, party, len, jp, cap}) {
  if (party) cap = 6; const size = party ? gen1 ? 44 : 48 : gen1 ? 33 : 32, mons = p + 2 + cap, ot = mons + cap * size, nick = ot + cap * len; d.fill(0, p, nick + cap * len); d[p] = l.length; d[p + 1 + l.length] = 255;
  l.forEach((q, i) => { d[p + 1 + i] = q.egg ? 253 : q.s; d.set(mon(q, gen1, party), mons + i * size); d.set(bytesOf(jp ? 'アイ' : 'OAK', len, jp), ot + i * len); d.set(bytesOf(q.nick, len, jp), nick + i * len); });
}
/* o: {name, party, boxes: {number from 1: list}, cur: the box in use, called: {number: name}, money, coins (numbers, or bytes), fresh: Gen 1 before the first change of boxes, the others full of 255, map, time} */
function save(kind, o = {}) {
  const m = F.make(kind), l = m.l, p = P[kind], gen1 = l.gen === 1, jp = !!l.jp, cur = o.cur || 1, opt = {gen1, len: p.len, cap: p.cap, jp}, d = m.d; m.p = p; m.cur = cur; m.o = o;
  if (o.name) d.set(bytesOf(o.name, p.len, jp), l.name); list(d, l.party, o.party || [], {...opt, party: true});
  for (let i = 0; i < p.n; i++) {
    const at = (i < p.per ? 0x4000 : 0x6000) + p.size * (i % p.per); if (o.fresh) d.fill(255, at, at + p.size); else list(d, at, i + 1 === cur ? [{s: 1, nick: jp ? 'イイ' : 'STALE', lv: 9, dv: 0}] : (o.boxes || {})[i + 1] || [], opt);      // the copy of the box in use is an old one
    if (p.names) d.set(bytesOf((o.called || {})[i + 1] || (jp ? 'ボ' : 'BOX') + (i + 1), 9, jp), p.names + i * 9);
  }
  list(d, p.act, (o.boxes || {})[cur] || [], opt); d[p.cur] = cur - 1 | (gen1 && !o.fresh ? 128 : 0);
  const bcd = (v, n) => String(v).padStart(n * 2, '0').match(/../g).map(q => parseInt(q, 16)), put = (v, at, n) => d.set(Array.isArray(v) ? v : (gen1 ? bcd : be)(v, n), at); put(o.money ?? 123456, p.money, 3); put(o.coins ?? 9876, p.coins, 2);
  if (o.map) d.set([].concat(o.map), l.map); if (o.time) d.set(gen1 ? [o.time[0], 0, o.time[1], 0] : [...be(o.time[0], 2), o.time[1], 0], l.hour);
  F.sign(d, l); if (kind === 'crystal') { d.copyWithin(0x1209, 0x2009, 0x2B83); d[0x1F0D] = d[l.at]; d[0x1F0E] = d[l.at + 1]; }
  if (kind === 'gold' || kind === 'silver') { for (const [a, b, to] of [[0x2009, 0x222F, 0x15C7], [0x222F, 0x23D9, 0x3D96], [0x23D9, 0x2856, 0x0C6B], [0x2856, 0x288A, 0x7E39], [0x288A, 0x2D69, 0x10E8]]) d.copyWithin(to, a, b); d[0x7E6D] = d[l.at]; d[0x7E6E] = d[l.at + 1]; }
  if (jp && !gen1) d.copyWithin(0x7208, 0x2008, 0x2D10); return m;
}
/* the memory of the running game: Gen 1 has the box in use there too */
function running(m) { const w = F.wram(m); if (m.l.gen === 1) w.set(m.d.subarray(m.p.act, m.p.act + m.p.size), 0x1000 + (m.l.jp ? 0x9B2 : m.kind === 'yellow' ? 0xA7F : 0xA80)); return {...m, low: w}; }

const S1 = {pikachu: 0x54, charizard: 0xB4, mewtwo: 0x83, nidoran: 0x03, snorlax: 0x84, onix: 0x22, pidgey: 0x24, mrmime: 0x2A, none: 0x1F, glitch: 0xF0}, S2 = {pikachu: 25, charizard: 6, mewtwo: 150, nidoran: 32, snorlax: 143, onix: 95, pidgey: 16, mrmime: 122, none: 252, glitch: 255};
/* saves to look at. what: full (every box to the brim, all kinds of trouble), some, empty (a new game) */
function example(kind, what = 'full') {
  const l = F.L[kind], gen1 = l.gen === 1, jp = !!l.jp, p = P[kind], S = gen1 ? S1 : S2, T = (us, ja) => jp ? ja : us; let k = 5; const rnd = n => (k = Math.imul(k, 1103515245) + 12345 & 0x7fffffff, (k >>> 8) % n);
  if (what === 'empty') return save(kind, {name: T('A', 'カ'), fresh: gen1, money: 0, coins: 0, map: gen1 ? 37 : null, time: [0, 0]});
  const names = T(['SPARKY', 'MMMMMMMMMM', 'Wwwwwwwwww', "O'NEIL-X", '♂♀×?!', 'ᴾᴷᴹᴺ', 'BEAN SOUP', 'A', 'flare (1)', 'ROCK.JR'], ['ピカッ', 'ガガガガガ', 'がさくポン', '♂♀×', 'ア', 'サトシ']);
  const party = [
    {s: S.pikachu, nick: T('SPARKY', 'ピカッ'), lv: 39, exp: 60000, dv: 0xAAAA, moves: [85, 129, 86, 98], pp: [15, 20, 0xC0 | 20, 30], stats: [90, 65, 45, 85, 52, 52], item: 163},
    {s: S.charizard, nick: T('WWWWWWWWWW', 'ガガガガガ'), lv: 100, exp: 1059860, dv: 0xFFFF, moves: [163, 89, 52, 43], pp: [0xFF, 10, 25, 0xC0 | 30], stats: [360, 266, 254, 298, 317, 269], item: 74},
    {s: S.mewtwo, nick: T('Mewtwo', 'ア'), lv: 70, exp: 428760, dv: 0x1234, moves: [94], stats: [250, 180, 160, 220, 240, 170]},
    {s: S.nidoran, nick: T('♂♀×?!', '♂♀×'), lv: 5, exp: 140, dv: 0x0F0F, moves: [43, 33, 120, 153], pp: [30, 35, 5, 5], stats: [20, 11, 9, 10, 9, 9], item: 1},
    gen1 ? {s: S.none, nick: T("'", '×'), lv: 0, exp: 0, dv: 0, moves: [255, 166], stats: [1, 999, 65535, 0, 6]} : {egg: true, s: 175, nick: T('EGG', 'イ'), lv: 5, dv: 0xAAAA},
    {s: S.snorlax, nick: T('BEAN SOUP', 'ポポポポポ'), lv: 30, exp: 33750, dv: 0x7777, moves: [29, 34, 156, 133], pp: [15, 15, 10, 20], stats: [170, 95, 60, 40, 60, 95], item: 146}];
  const kinds = gen1 ? Object.values(S) : [201, 251, 25, 16, 95, 130, 133, 250, 122, 32, 29, 209], boxes = {};      // 201: Unown
  for (let b = 1; b <= p.n; b++) boxes[b] = Array.from({length: p.cap}, (_, i) => !gen1 && i % 13 === 12 ? {egg: true, s: 175, nick: T('EGG', 'イ'), lv: 5, dv: 0} : {s: kinds[(i + b) % kinds.length], nick: names[(i + b) % names.length], lv: 2 + (i * 5 + b) % 99, dv: i % 5 === 2 ? 0x2AAA : rnd(65536), item: !gen1 && i % 7 < 2 && b % 2 ? [146, 78, 163, 70][i % 4] : 0});
  if (what === 'some') return save(kind, {name: T('Ash K.', 'サトシ'), party: party.slice(0, 3), boxes: {2: boxes[2].slice(0, 7), 5: boxes[5].slice(0, 1)}, cur: 5, called: {2: T('TRADE ME', 'ポクッ')}});
  return save(kind, {name: T('WENDELL', 'ガパゴド'), party, boxes, cur: 3, money: 999999, coins: 9999, time: [gen1 ? 255 : 999, 59]});
}
module.exports = {save, running, example, bytesOf, letters: {...JP, ...BOTH}, P, F};
