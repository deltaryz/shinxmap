// The containers of jp_saves.py and jp_saves2.py: node tests/emu/jp_saves.js FOLDER with ram (32 KB the game wrote), all (what a larger cartridge holds), wram (8 KB of memory at that moment) and want.json (what that memory holds)
const fs = require('fs'), path = require('path'), S = path.join(__dirname, '../../site/shared/'), F = require('../save_fixtures.js'), {T, V} = require('../tables.js'); globalThis.fzstd = require(S + 'fzstd.js'); require(S + 'sav.js');
const dir = process.argv[2], R = globalThis.shinxSave, ram = new Uint8Array(fs.readFileSync(path.join(dir, 'ram'))), low = new Uint8Array(fs.readFileSync(path.join(dir, 'wram'))), w = JSON.parse(fs.readFileSync(path.join(dir, 'want.json'))), jp = /jp$|^green$/.test(w.ver);
const m = {kind: 'real', d: ram, title: w.title, low}, z = n => new Uint8Array(n);
const whole = {'.sav': d => d, 'padded to 64 KB': d => F.cat(d, z(0x8000).fill(255)), 'padded to 128 KB': d => F.cat(d, z(0x18000)), 'mirrored to 64 KB': d => F.cat(d, d), 'RTC of 44 bytes': d => F.cat(d, F.noise(44)), 'RTC of 48 bytes': d => F.cat(d, F.noise(48)), 'footer of 16 bytes': d => F.cat(d, F.noise(16)), 'header of 512 bytes': d => F.cat(F.noise(512), d),
  'rzip, deflate': d => F.rzip(d), 'rzip, Zstandard': d => F.rzip(d, 2), gzip: d => new Uint8Array(F.zlib.gzipSync(d)), zip: d => F.zip([['a/game.srm', d]]), 'gzip in a zip': d => F.zip([['a.sav.gz', new Uint8Array(F.zlib.gzipSync(d))]]), 'PNG with the save (mGBA)': d => F.png(['gbAx', F.cat(F.le(2), F.le(d.length), F.zlib.deflateSync(d))])};
if (fs.existsSync(path.join(dir, 'all'))) { const all = new Uint8Array(fs.readFileSync(path.join(dir, 'all'))); if (all.length > ram.length) Object.assign(whole, {'all 64 KB of the cartridge': () => all, '64 KB and a clock': () => F.cat(all, F.noise(48)), '64 KB, zip': () => F.zip([['a.sav', all]])}); }
const state = {mGBA: F.mgba, 'mGBA PNG': m => F.png(['gbAs', F.zlib.deflateSync(F.mgba(m))]), 'RetroArch mGBA': m => F.rastate(F.mgba(m)), 'RetroArch mGBA, rzip': m => F.rzip(F.rastate(F.mgba(m))), SameBoy: F.sameboy, 'RetroArch SameBoy': m => F.rastate(F.sameboy(m, 16)), Gambatte: F.gambatte, 'RetroArch Gambatte': m => F.rastate(F.gambatte(m)), BGB: F.bgb, 'VBA, Color': F.vba, 'VBA, Game Boy': m => F.vba(m, false), 'VBA in a zip': m => F.zip([['a.sgm', F.vba(m)]])};
const two = w.gen === 2; if (/^crystal/.test(w.ver)) delete state['VBA, Game Boy'];
const any = two ? /^crystal/.test(w.ver) ? [w.ver] : jp ? ['gold-jp', 'silver-jp'] : ['gold', 'silver'] : w.ver.startsWith('yellow') ? [w.ver] : jp ? ['red-jp', 'green', 'blue-jp'] : ['red', 'blue'], out = [], asks = [], bits = k => k in w ? new Set(w[k]) : null; let n = 0;
function check(name, file, titled, state) {
  n++; const r = R.read(file, 'file'), s = r.saves[0], bad = t => out.push(`${name}: ${t}`); if (r.saves.length !== 1) return bad(r.error || r.saves.length + ' saves');
  if (s.games.join() !== (titled ? w.ver : any.join())) bad('game ' + s.games); if (s.games.length > 1) asks.push(name); if (s.lang !== (jp ? 'jp' : 'int')) bad('region ' + s.lang); if ((s.from === 'state') !== state) bad('from ' + s.from);
  for (const k of ['id', 'badges', 'own', 'seen', 'pos', 'hof', ...(two ? ['roam'] : [])]) if (JSON.stringify(s[k]) !== JSON.stringify(w[k])) bad(`${k} ${JSON.stringify(s[k])} for ${JSON.stringify(w[k])}`.slice(0, 160));
  if (!w.time || Math.abs(s.time[0] * 60 + s.time[1] - w.time[0] * 60 - w.time[1]) > 1) bad('time ' + s.time + ' for ' + w.time); if (!s.name || /\?/.test(s.name)) bad('name');
  for (const k of two ? 'en' : 'eohcns') for (let i = 0; i < {e: two ? 2000 : 2560, o: 224, h: 112, c: 16, n: two ? 6 : 16, s: 64}[k]; i++) if (s.has(k + i) !== bits(k).has(i)) { bad(`flag ${k}${i}`); break; }
  /* the ticks: every plain key by its bit, the starter by its number */
  const t = T[V[w.ver]]; if (two) t.need = Object.fromEntries(Object.entries(t.need).map(([k, l]) => [k, l.filter(q => q[0] !== 'b')]));
  const keys = new Set(R.keys(s, t)), sure = q => /^b10513/.test(q) ? w.ship === 4 : bits(q[0]).has(+q.slice(1)), want = t.k.filter(k => /^[eohcns]\d+$/.test(k)).filter(k => bits(k[0]).has(+k.slice(1)) && (t.need[k] || []).every(sure));
  for (const k of t.k) if (/^[eohcns]\d+$/.test(k) && !t.hof.includes(k) && !(k in (t.or || {})) && keys.has(k) !== want.includes(k)) { bad('tick ' + k); break; }
  if (two) return;
  const first = {176: 'CHARMANDER', 177: 'SQUIRTLE', 153: 'BULBASAUR', 84: 'PIKACHU'}[w.start], got = [...keys].filter(k => /^x:OAKS_LAB:gift/.test(k)); if (first !== 'PIKACHU' && got.join() !== 'x:OAKS_LAB:gift:' + first) bad('starter ' + got);
}
for (const [k, f] of Object.entries(whole)) check(k, f(ram), false, false);
const TITLED = /mGBA|SameBoy|BGB|VBA/; for (const [k, f] of Object.entries(state)) check(k + ' state', f(m), TITLED.test(k), true);
for (const c of [true, false]) check(c ? 'Goomba Color' : 'Goomba', F.goomba([m], c), true, false);
/* damaged and cut: refused, or read rightly from what is whole. Gen 2 keeps a second copy: one damaged bit in the first, and it is the second that is read */
if (two) {
  const at = w.ver === 'crystal' ? [0x2009, 0x2B83, 0x1209] : w.ver === 'crystal-jp' ? [0x2009, 0x2AE3, 0x7209] : jp ? [0x2009, 0x2C8C, 0x7209] : [0x2009, 0x2D69, 0x0C6B], right = s => ['id', 'badges', 'own', 'seen', 'pos', 'roam'].every(k => JSON.stringify(s[k]) === JSON.stringify(w[k])) && Array.from({length: 2000}, (_, i) => s.has('e' + i)).every((q, i) => q === bits('e').has(i)); let odd = 0, both = 0;
  for (let i = 0; i < 200; i++) { const d = ram.slice(); d[at[0] + F.rnd(at[1] - at[0])] ^= 1 << F.rnd(8); const r = R.read(d, 'x').saves; if (r.length !== 1 || r[0].from !== 'backup' || !right(r[0])) odd++; d[at[2] + F.rnd(0x400)] ^= 1 << F.rnd(8); if (R.read(d, 'x').saves.length) both++; }
  if (odd) out.push(odd + ' damaged saves not read from the second copy'); if (both) out.push(both + ' read with both copies damaged');
  for (let i = 0x2A00; i < 0x8000; i += 0x5C0) { const r = R.read(ram.slice(0, i), 'x').saves; if (r.length && !r.every(right)) out.push('cut at ' + i); } if (R.read(z(0x8000), 'x').saves.length || R.read(z(0x8000).fill(255), 'x').saves.length) out.push('a blank save taken');
} else {
let odd = 0; for (let i = 0; i < 300; i++) { const d = ram.slice(), p = 0x2598 + F.rnd(jp ? 0xFFC : 0xF8B); d[p] ^= 1 << F.rnd(8); if (R.read(d, 'x').saves.length) odd++; } if (odd) out.push(odd + ' damaged saves taken'); if (R.read(ram.slice(0, 0x2A00), 'x').saves.length) out.push('a cut save taken'); if (R.read(z(0x8000), 'x').saves.length) out.push('a blank save taken');
}
console.log(`${n} files, ${w.own.length} caught, ${w.e.length} events, ${two ? w.n.length + ' trades' : w.h.length + ' hidden items'}; ${out.length ? 'WRONG ' + out.slice(0, 6).join(' | ') : 'all as in memory'}${asks.length ? `; asks which game for ${asks.length}` : ''}`); process.exit(out.length ? 1 : 0);
