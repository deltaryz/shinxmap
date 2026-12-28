// The save reader on made-up saves (save_fixtures.js): every format with a good, a cut, a damaged and a wrong file. Node only: node tests/sav.js [red|gold|crystal|...|rest]; all of it takes about 3 minutes
const F = require('./save_fixtures.js'), {ok, done} = require('./lib.js'), fs = require('fs'), path = require('path'), S = path.join(__dirname, '../site/shared/');
globalThis.fzstd = require(S + 'fzstd.js'); require(S + 'sav.js'); const R = globalThis.shinxSave, {T, V} = require('./tables.js');
const game = k => k === 'greenJP' ? 'green' : /^(red|blue|yellow)JP$/.test(k) ? k.replace('JP', '-jp') : k.replace(/JP|KR/, ''), keys = (s, g = s.games[0]) => R.keys(s, T[V[g]]).sort(), read = (d, n = 'file.bin') => { try { return R.read(d, n); } catch (e) { return {saves: [], error: 'THREW ' + e.stack.slice(0, 200), threw: true}; } };
const right = (s, m) => { const w = F.expect(m, T[V[game(m.kind)]]); return !!s && s.games.includes(game(m.kind)) && JSON.stringify(keys(s, game(m.kind))) === JSON.stringify(w) && s.name === m.name && s.id === 12345 && s.badges === m.badges && s.time.join() === m.time.join() && s.own.join() === m.own.join() && s.hof === m.hof; };
const sameKeys = (s, l) => l.some(m => JSON.stringify(keys(s, game(m.kind))) === JSON.stringify(F.expect(m, T[V[game(m.kind)]])));

const flat = F.cat, z = n => new Uint8Array(n), FF = n => z(n).fill(255);
const raw = {  // whole-file shapes of plain cartridge memory
  'plain 32 KB (.sav .srm .sa1 .ram)': d => d, 'padded to 64 KB': d => flat(d, FF(0x8000)), 'padded to 128 KB with zeros': d => flat(d, z(0x18000)), 'mirrored to 64 KB': d => flat(d, d),
  ...Object.fromEntries([4, 8, 12, 16, 20, 24, 40, 44, 48, 0x50, 512].map(n => [`clock footer of ${n} bytes`, d => flat(d, F.noise(n))])), ...Object.fromEntries([16, 64, 128, 256, 512, 0x54, 0x1000].map(n => [`header of ${n} bytes`, d => flat(F.noise(n), d)])),
  'RetroArch rzip, deflate': d => F.rzip(d), 'RetroArch rzip, deflate, small chunks': d => F.rzip(d, 1, 4096), 'RetroArch rzip, Zstandard': d => F.rzip(d, 2), 'gzip': d => new Uint8Array(F.zlib.gzipSync(d)), 'zip': d => F.zip([['readme.txt', F.asc('hello')], ['folder/game.srm', d]]), 'zip, stored': d => F.zip([['a.sav', d]], 0),
  'gzip in a zip': d => F.zip([['a.sav.gz', new Uint8Array(F.zlib.gzipSync(d))]]),
};
const state = {mGBA: m => F.mgba(m), 'mGBA PNG': m => F.png(['gbAs', F.zlib.deflateSync(F.mgba(m))]), 'mGBA PNG, save data only': m => F.png(['gbAx', F.cat(F.le(2), F.le(m.d.length), F.zlib.deflateSync(m.d))]), 'RetroArch + mGBA': m => F.rastate(F.mgba(m)), 'RetroArch + mGBA, rzip': m => F.rzip(F.rastate(F.mgba(m))),
  SameBoy: m => F.sameboy(m), 'RetroArch + SameBoy': m => F.rastate(F.sameboy(m, 16)), Gambatte: m => F.gambatte(m), 'RetroArch + Gambatte': m => F.rastate(F.gambatte(m)), BGB: m => F.bgb(m), 'VBA on a Color': m => F.vba(m), 'VBA on a Game Boy': m => F.vba(m, false)};

const part = process.argv[2], kinds = !part ? Object.keys(F.L).filter(k => !['blue', 'silver', 'greenJP', 'blueJP'].includes(k)) : part === 'rest' ? [] : [part];
function trio(name, m, wrap, checked) {
  const good = wrap(m), a = read(good); ok(a.saves.length === 1 && right(a.saves[0], m), `${m.kind}, ${name}: read`, a.error || a.saves.length);
  // cut short at 12 places: refused, or everything it needs was still there
  let bad = 0, said = new Set(); for (let i = 1; i <= 12; i++) { const r = read(good.slice(0, Math.floor(good.length * i / 13))); if (r.threw || r.saves.some(s => !sameKeys(s, [m]))) bad++; if (!r.saves.length) said.add(r.error); } ok(!bad, `${m.kind}, ${name}: cut`, [...said].join(' | '));
  // damaged: 40 single bytes and 10 blocks. Checksums guard every format except bare memory in a savestate
  let wrong = 0; for (let i = 0; i < 50; i++) { const b = good.slice(), p = F.rnd(b.length); if (i < 40) b[p] ^= 1 + F.rnd(255); else b.set(F.noise(Math.min(300, b.length - p)), p); const r = read(b); if (r.threw || (checked && r.saves.some(s => !sameKeys(s, [m])))) wrong++; } ok(!wrong, `${m.kind}, ${name}: damaged${checked ? '' : ' (no crash; the format has no checksum)'}`, wrong);
  const o = {...m, d: F.noise(0x8000)}, w = read(name.startsWith('VBA') || state[name] ? wrap({...o, kind: m.kind}) : wrap(o)); ok(!w.saves.length && !!w.error, `${m.kind}, ${name}: another game's save`, w.error);
}
for (const k of kinds) for (const [n, w] of Object.entries(raw)) if (k === 'red' || k === 'redJP' || k === 'gold' || k === 'crystal' || n.startsWith('plain')) trio(n, F.make(k, {hof: k === 'gold', ship: /^red/.test(k)}), m => w(m.d), true);
for (const k of ['red', 'yellow', 'redJP', 'greenJP', 'blueJP', 'yellowJP', 'gold', 'crystal'].filter(k => kinds.includes(k) || !part && /JP/.test(k) || part === 'redJP' && /^(green|blue)JP/.test(k))) for (const [n, w] of Object.entries(state)) { if (n === 'VBA on a Game Boy' && k === 'crystal') continue; trio(n, F.make(k), w, /PNG|rzip/.test(n) || /^VBA/.test(n)); }
const two = k => !['red', 'redJP', 'yellowJP', 'goldKR'].includes(k);
if (part && part !== 'rest') done();
// the cartridge's own checks, byte by byte
for (const k of ['red', 'redJP', 'yellowJP', 'gold', 'crystal', 'goldJP', 'crystalJP', 'goldKR']) {
  const m = F.make(k), [a, b] = m.l.sum[0]; let bad = 0, backup = 0, none = 0;
  for (let i = 0; i < 400; i++) { const d = m.d.slice(), p = a + F.rnd(b - a); d[p] ^= 1 << F.rnd(8); const r = read(d); if (!r.saves.length) none++; else if (r.saves.length === 1 && r.saves[0].from === 'backup' && right(r.saves[0], m)) backup++; else bad++; }
  ok(!bad && (two(k) ? backup === 400 : none === 400), `${k}: 400 single damaged bits, ${two(k) ? 'the backup copy takes over and is named' : 'always refused'}`, {bad, backup, none});
}
for (const k of ['gold', 'crystal']) { const m = F.make(k), d = m.d.slice(); d[m.l.e] ^= 1; for (const p of k === 'gold' ? [0x0C70, 0x7E40] : [0x1300]) d[p] ^= 4; const r = read(d); ok(!r.saves.length && r.error === R.SAY.broken, `${k}: both copies damaged`, r.error); }
// the main copy is older than nothing: a good main copy wins even if the backup differs
{ const m = F.make('crystal'), n = F.make('crystal'), d = m.d.slice(); d.set(n.d.subarray(0x1208, 0x1F10), 0x1208); const r = read(d); ok(r.saves.length === 1 && r.saves[0].from === 'save' && right(r.saves[0], m), 'crystal: the main copy goes first'); }
// Goomba: several games in one file
for (const color of [true, false]) {
  const l = [F.make('red'), F.make('gold'), F.make('yellow')], f = F.goomba(l, color), n = color ? 'Goomba Color' : 'Goomba', r = read(f); ok(r.saves.length === 3 && l.every(m => r.saves.some(s => right(s, m) && s.hint === m.kind)), `${n}: three games in one file, told apart by title`, r.saves.map(s => s.hint));
  let bad = 0; for (let i = 1; i < 12; i++) { const q = read(f.slice(0, Math.floor(f.length * i / 12))); if (q.threw || q.saves.some(s => !sameKeys(s, l))) bad++; } ok(!bad, `${n}: cut`); bad = 0; for (let i = 0; i < 60; i++) { const d = f.slice(); d[F.rnd(20000)] ^= 1 + F.rnd(255); const q = read(d); if (q.threw || q.saves.some(s => !sameKeys(s, l))) bad++; } ok(!bad, `${n}: damaged`, bad);
  const w = read(F.goomba([F.other('red')], color)); ok(!w.saves.length, `${n}: another game's save`, w.error); const gz = read(F.zip([['goomba.sav', f]])); ok(gz.saves.length === 3, `${n}: in a zip`);
}
for (const [n, d] of [['random', F.noise(3000)], ['zeros', z(40000)], ['one long run', FF(32768)], ['text', F.asc('abcabcabcabcabc hello '.repeat(900))], ['save', F.make('gold').d]]) ok(Buffer.compare(Buffer.from(R.lzo(F.lzo(d), 0, F.lzo(d).length, 0x20000)), Buffer.from(d)) === 0, `LZO: ${n}`);
for (const [n, d] of [['random', F.noise(70000)], ['zeros', z(400000)], ['text', F.asc('the quick brown fox '.repeat(4000))]]) for (const o of [{level: 9}, {level: 1}, {level: 0}, {strategy: F.zlib.constants.Z_FIXED}, {strategy: F.zlib.constants.Z_HUFFMAN_ONLY}]) ok(Buffer.compare(Buffer.from(R.inflate(new Uint8Array(F.zlib.deflateRawSync(d, o)))), Buffer.from(d)) === 0, `inflate: ${n} ${JSON.stringify(o)}`);
// which game: Red or Blue, Gold or Silver come from the name or the title, never decided silently
{ const m = F.make('red'); for (const [n, h] of [['Pokemon Red.sav', 'red'], ['Pokemon - Blue Version.srm', 'blue'], ['save.dat', null], ['Pokemon Red and Blue.zip', null]]) { const s = read(m.d, n).saves[0]; ok(s.games.join() === 'red,blue' && s.hint === h, `asks Red or Blue, "${n}" suggests ${h}`); }
  const y = read(F.make('yellow').d, 'Pokemon Red.sav').saves[0]; ok(y.games.join() === 'yellow' && y.hint !== 'red', 'a wrong file name does not turn Yellow into Red'); const g = read(F.make('silver').d, 'Pokemon Silver.sa1').saves[0]; ok(g.games.join() === 'gold,silver' && g.hint === 'silver', 'Gold or Silver');
  // the Japanese games: the region is in the layout of the save. Red, Green or Blue is not in it, only in the title that a savestate and a Goomba file carry
  for (const [k, l, h] of [['redJP', 'red-jp,green,blue-jp', null], ['greenJP', 'red-jp,green,blue-jp', null], ['blueJP', 'red-jp,green,blue-jp', null], ['yellowJP', 'yellow-jp', null]]) { const m = F.make(k), s = read(m.d, 'save.dat').saves[0]; ok(s && s.games.join() === l && s.hint === h, `${k}: ${l}`, s && [s.games, s.hint]); }
  for (const [n, h] of [['Pocket Monsters - Aka (Japan) (Rev 1).sav', 'red-jp'], ['Pocket Monsters - Midori (Japan).sav', 'green'], ['Pokemon Green.srm', 'green'], ['Pocket Monsters - Ao (Japan).sav', 'blue-jp'], ['Pokemon Blue.sav', 'blue-jp'], ['\u30dd\u30b1\u30c3\u30c8\u30e2\u30f3\u30b9\u7dd1.sav', 'green'], ['Pokemon Red and Green.sav', null]]) { const s = read(F.make('greenJP').d, n).saves[0]; ok(s.hint === h, `Japanese save "${n}" suggests ${h}`, s.hint); }
  { const s = read(F.make('red').d, 'Pocket Monsters - Midori (Japan).sav').saves[0], j = read(F.make('redJP').d, 'Pokemon Yellow (USA).sav').saves[0]; ok(s.games.join() === 'red,blue' && s.hint === null, 'a US save called Midori stays a US save'); ok(j.games.join() === 'red-jp,green,blue-jp' && j.hint === null, 'a Japanese save called Yellow (USA) stays a Japanese one'); }
  for (const k of ['redJP', 'greenJP', 'blueJP', 'yellowJP']) for (const [n, w] of [['mGBA', F.mgba], ['SameBoy', F.sameboy], ['BGB', F.bgb], ['VBA', F.vba], ['Goomba', m => F.goomba([m])]]) { const s = read(w(F.make(k)), 'x').saves[0]; ok(s && s.games.join() === game(k), `${n}: ${k} is known by its title`, s && s.games); }
  { const s = read(F.gambatte(F.make('greenJP')), 'x').saves[0]; ok(s && s.games.join() === 'red-jp,green,blue-jp' && s.hint === null, 'Gambatte writes no title: the page asks', s && s.games); }
  { const l = [F.make('red'), F.make('greenJP'), F.make('yellowJP')], r = read(F.zip(l.map((m, i) => [`game${i}.sav`, m.d]))); ok(r.saves.length === 3 && l.every(m => r.saves.some(s => right(s, m))), 'zip with a US and two Japanese saves'); }
  const t = read(F.mgba(F.make('silver')), 'x.ss0').saves[0]; ok(t.games.join() === 'silver' && t.from === 'state', 'a savestate knows its game by the title'); }
// a savestate of the title screen: memory holds nothing yet, the save inside it is used
{ const m = F.make('red'), s = F.gambatte(m), at = Buffer.from(s).indexOf('wram') + 8; s.fill(0, at, at + 0x8000); const r = read(s); ok(r.saves.length === 1 && right(r.saves[0], m) && r.saves[0].from === 'save', 'savestate at the title screen: falls back to the save in it'); }
{ const l = [F.make('red'), F.make('gold'), F.make('crystal')], r = read(F.zip(l.map((m, i) => [`game${i}.sav`, m.d]))); ok(r.saves.length === 3 && l.every(m => r.saves.some(s => right(s, m))), 'zip with three saves'); }
// refused, each with its own words
const rom = z(0x8000); rom.set([0xCE, 0xED, 0x66, 0x66, 0xCC, 0x0D, 0x00, 0x0B], 0x104);
const locked = F.zip([['a.sav', F.make('red').d]]); locked[6] |= 1; locked[Buffer.from(locked).lastIndexOf(Buffer.from([0x50, 0x4b, 1, 2])) + 8] |= 1;
for (const [n, d, e] of [['an empty file', z(0), 'empty'], ['32 KB of zeros', z(0x8000), 'none'], ['32 KB of 255', FF(0x8000), 'none'], ['noise', F.noise(0x8000), 'none'], ['a game', rom, 'rom'], ['a picture', F.png(), 'png'], ['7z', F.cat([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], z(99)), 'archive'], ['RAR', F.asc('Rar!\x1a\x07 and more'), 'archive'], ['a zip with a password', locked, 'locked'], ['a file over the limit', z(R.MAX + 1), 'big'], ['a tiny gzip that unpacks to 40 MB', new Uint8Array(F.zlib.gzipSync(z(40 << 20))), 'big'], ['a cut Red save', F.make('red').d.slice(0, 0x2A00), 'cut'], ['a cut Gold save', F.make('gold').d.slice(0, 0x2A00), 'cut'], ['text', F.asc('hello world '.repeat(900)), 'none']]) { const t = Date.now(), r = read(d); ok(!r.saves.length && r.error === R.SAY[e], `refuses ${n}`, `${r.error} ${Date.now() - t} ms`); }
done();
