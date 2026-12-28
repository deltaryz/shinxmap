/* Made-up saves and the files emulators and flash carts wrap them in. No real save is used.
   Offsets come from pokered.sym, pokegold.sym, pokecrystal.sym and PKHeX's SAV1Offsets.cs and SAV2Offsets.cs (Japanese, Korean); written down here again on purpose, not imported from sav.js. */
const zlib = require('zlib');
let seed = 7; const rnd = n => (seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff, (seed >>> 8) % n);
const L = {
  red: {gen: 1, name: 0x2598, own: 0x25A3, seen: 0x25B6, money: 0x25F3, badge: 0x2602, id: 0x2605, map: 0x260A, y: 0x260D, x: 0x260E, flags: 0x29D4, hof: 0x284E, o: 0x2852, h: 0x299C, c: 0x29AA, st: 0x29C3, ship: 0x2911, e: 0x29F3, n: 0x29E3, hour: 0x2CED, party: 0x2F2C, sum: [[0x2598, 0x3523]], at: 0x3523},
  gold: {gen: 2, name: 0x200B, id: 0x2009, hour: 0x2053, st: 0x23D9, badge: 0x23E4, n: 0x24ED, e: 0x261F, map: 0x2868, y: 0x286A, x: 0x286B, party: 0x288A, own: 0x2A4C, seen: 0x2A6C, roam: 0x2B82, sum: [[0x2009, 0x2D69]], at: 0x2D69, mark: [0x2008, 0x2D6B]},
  crystal: {gen: 2, name: 0x200B, id: 0x2009, hour: 0x2052, st: 0x23DA, badge: 0x23E5, n: 0x24EE, e: 0x2600, wins: 0x2580, map: 0x2843, y: 0x2845, x: 0x2846, party: 0x2865, own: 0x2A27, seen: 0x2A47, roam: 0x2B5D, sum: [[0x2009, 0x2B83]], at: 0x2D0D, mark: [0x2008, 0x2D0F]},
  redJP: {gen: 1, name: 0x2598, own: 0x259E, seen: 0x25B1, money: 0x25EE, badge: 0x25F8, id: 0x25FB, map: 0x2600, y: 0x2603, x: 0x2604, flags: 0x29CA, hof: 0x2844, o: 0x2848, h: 0x2992, c: 0x29A0, st: 0x29B9, ship: 0x2907, e: 0x29E9, n: 0x29D9, hour: 0x2CA0, party: 0x2ED5, sum: [[0x2598, 0x3594]], at: 0x3594, jp: true},
  goldJP: {gen: 2, name: 0x200B, id: 0x2009, hour: 0x2034, st: 0x23BA, badge: 0x23C5, n: 0x24CE, e: 0x2600, map: 0x281C, y: 0x281E, x: 0x281F, party: 0x283E, own: 0x29CE, seen: 0x29EE, roam: 0x2AE6, sum: [[0x2009, 0x2C8C]], at: 0x2D0D, mark: [0x2008, 0x2D0F], jp: true},
  crystalJP: {gen: 2, name: 0x200B, id: 0x2009, hour: 0x2034, st: 0x23BC, badge: 0x23C7, n: 0x24D0, e: 0x25E2, wins: 0x2562, map: 0x27F8, y: 0x27FA, x: 0x27FB, party: 0x281A, own: 0x29AA, seen: 0x29CA, roam: 0x2AC2, sum: [[0x2009, 0x2AE3]], at: 0x2D0D, mark: [0x2008, 0x2D0F], jp: true},
  goldKR: {gen: 2, name: 0x200B, id: 0x2009, hour: 0x204D, st: 0x23D1, badge: 0x23DC, e: 0x25F7, party: 0x28CC, own: 0x2A8E, seen: 0x2AAE, sum: [[0x2009, 0x2DAB]], at: 0x2DAB, mark: [0x2008, 0x2DAD], kr: true},
};
L.blue = L.red; L.yellow = L.red; L.silver = L.gold; L.silverJP = L.goldJP; L.greenJP = L.blueJP = L.yellowJP = L.redJP;
function sign(d, l) { let t = 0; for (const [a, b] of l.sum) for (let i = a; i < b; i++) t += d[i]; if (l.gen === 1) d[l.at] = ~t & 255; else { d[l.at] = t & 255; d[l.at + 1] = t >> 8 & 255; d[l.mark[0]] = 99; d[l.mark[1]] = 127; } return d; }
/* a save with random progress. Returns the bytes and what is in them */
function make(kind, o = {}) {
  const l = L[kind], d = new Uint8Array(0x8000), g1 = l.gen === 1, dex = g1 ? 151 : 251, set = (base, i) => { d[base + (i >> 3)] |= 1 << (i & 7); };
  const bits = {e: [], o: [], h: [], c: [], n: [], s: []}, name = o.name || 'TESTER';
  for (const [k, n] of g1 ? [['e', 2560], ['o', 230], ['h', 54], ['c', 12], ['n', 10]] : [['e', 2000], ['n', 7]]) if (l[k]) for (let i = 0; i < n; i++) if (rnd(3) === 0) { set(l[k], i); bits[k].push(i); }
  if (g1) for (const i of [3, 5, 48, 51]) { set(l.flags, i); bits.s.push(i); }
  const wins = []; if (l.wins) for (let i = 0; i < 28; i++) { wins.push(rnd(5)); d[l.wins + i] = wins[i]; }          // Crystal's 28 counters of won phone battles, wJackFightCount and on
  const own = [], seen = []; for (let i = 1; i <= dex; i++) if (rnd(2)) { set(l.seen, i - 1); seen.push(i); if (rnd(2) || !own.length) { set(l.own, i - 1); own.push(i); } }
  if (l.jp) d.set([0x80, 0x81, 0x82, 0x50], l.name); else [...name].forEach((c, i) => { d[l.name + i] = c.charCodeAt(0) - 65 + 0x80; }), d[l.name + name.length] = 0x50;
  d[l.id] = 0x30; d[l.id + 1] = 0x39; d[l.badge] = 0b10110101; if (!g1) d[l.badge + 1] = 0b11;
  const time = [g1 ? 41 : 300, 17]; if (g1) d.set([41, 0, 17, 5], l.hour); else d.set([1, 44, 17, 5], l.hour);
  if (g1) { d.set([0x12, 0x34, 0x56], l.money); d[l.st] = {yellow: 0x54, yellowJP: 0x54}[kind] || 0xB1; d[l.hof] = o.hof ? 1 : 0; d[l.ship] = o.ship ? 4 : 1; } else if (o.hof) d[l.st] |= 64;
  if (l.map) { if (g1) d[l.map] = 12; else d.set([24, 3], l.map); d[l.y] = 9; d[l.x] = 5; }
  if (l.roam) { d.set([243, 40, 10, 3], l.roam); d.set([244, 40, 2, 1], l.roam + 7); if (!l.wins) d.set([245, 40, 255, 255], l.roam + 14); }
  const P = l.party, size = g1 ? 44 : 48; d.set([3, 25, 36, 99, 255], P); [25, 36, 99].forEach((s, i) => { d[P + 8 + i * size] = s; d[P + 8 + i * size + (g1 ? 33 : 31)] = 20 + i; });
  sign(d, l);
  if (kind === 'crystal') { d.copyWithin(0x1209, 0x2009, 0x2B83); d[0x1208] = 99; d[0x1F0F] = 127; d[0x1F0D] = d[l.at]; d[0x1F0E] = d[l.at + 1]; }
  if (kind === 'gold' || kind === 'silver') { for (const [a, b, to] of [[0x2009, 0x222F, 0x15C7], [0x222F, 0x23D9, 0x3D96], [0x23D9, 0x2856, 0x0C6B], [0x2856, 0x288A, 0x7E39], [0x288A, 0x2D69, 0x10E8]]) d.copyWithin(to, a, b); d[0x7E38] = 99; d[0x7E6F] = 127; d[0x7E6D] = d[l.at]; d[0x7E6E] = d[l.at + 1]; }
  if (l.jp && l.gen === 2) d.copyWithin(0x7208, 0x2008, 0x2D10);
  return {d, kind, l, bits, own, seen, time, name: l.jp ? 'アイウ' : l.kr ? '' : name, wins, start: g1 ? d[l.st] : null, badges: g1 ? 5 : 7, hof: !!o.hof, ship: !!o.ship};
}
/* one flag of a made save on or off. Sign it again afterwards */
function bit(m, k, i, on) { const at = m.l[k === 's' ? 'flags' : k] + (i >> 3), q = 1 << (i & 7); if (on) m.d[at] |= q; else m.d[at] &= ~q; m.bits[k] = m.bits[k].filter(n => n !== i); if (on) m.bits[k].push(i); }
/* the keys the site should tick for it, worked out from what was put in */
function expect(m, T) {
  const has = k => (m.bits[k[0]] || []).includes(+k.slice(1)), out = T.k.filter(k => /^[eohcns]\d+$/.test(k) && has(k) && (T.need[k] || []).every(q => q[0] === 'b' ? m.ship : has(q)));
  /* values instead of bits: the starter's index number, and a counter that has reached n */
  const is = q => { const h = /^b(\d+)(>?)=(\d+)$/.exec(q), at = +h[1]; if (at === 0x29C3) return m.start === +h[3]; if (!h[2] || at < 0x2580 || at > 0x259B) throw new Error(q); return (m.wins[at - 0x2580] || 0) >= +h[3]; };
  out.push(...Object.entries(T.or || {}).filter(([, l]) => l.some(has)).map(q => q[0]), ...Object.entries(T.no || {}).filter(q => !has(q[1])).map(q => q[0]));      // an open door proves its key; a flag that goes off
  out.push(...Object.entries(T.is || {}).filter(([, l]) => l.every(is)).map(q => q[0]));
  return [...new Set([...out, ...(m.hof ? T.hof : []), ...m.seen.map(n => 'seen' + n), ...m.own.map(n => 'own' + n)])].sort();
}

/* ---------- wrappers ---------- */
const cat = (...l) => new Uint8Array(Buffer.concat(l.map(b => Buffer.from(b)))), le = (v, n = 4) => Uint8Array.from({length: n}, (_, i) => Math.floor(v / 2 ** (8 * i)) & 255), asc = s => Uint8Array.from(s, c => c.charCodeAt(0));
const be = (v, n = 4) => le(v, n).reverse(), noise = n => Uint8Array.from({length: n}, () => rnd(256));
const TITLE = {red: 'POKEMON RED', blue: 'POKEMON BLUE', yellow: 'POKEMON YELLOW', gold: 'POKEMON_GLDAAUE', silver: 'POKEMON_SLVAAXE', crystal: 'PM_CRYSTAL', redJP: 'POKEMON RED', greenJP: 'POKEMON GREEN', blueJP: 'POKEMON BLUE', yellowJP: 'POKEMON YELLOW', goldJP: 'POKEMON_GLDAAUJ', silverJP: 'POKEMON_SLVAAXJ', crystalJP: 'PM_CRYSTAL'};
const rzip = (b, v = 1, chunk = 131072) => { const parts = []; for (let i = 0; i < b.length; i += chunk) { const c = v === 1 ? zlib.deflateSync(b.subarray(i, i + chunk)) : zlib.zstdCompressSync(b.subarray(i, i + chunk)); parts.push(le(c.length), c); } return cat(asc('#RZIPv'), [v, 35], le(chunk), le(b.length, 8), ...parts); };
function zip(files, how = 8) {
  const local = [], dir = []; let at = 0;
  for (const [n, b] of files) { const c = how ? zlib.deflateRawSync(b) : Buffer.from(b), head = cat(le(20, 2), le(0, 2), le(how, 2), le(0, 4), le(zlib.crc32(b)), le(c.length), le(b.length), le(n.length, 2), le(0, 2)); local.push(le(0x04034b50), head, asc(n), c); dir.push(le(0x02014b50), le(20, 2), head, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(at), asc(n)); at += 30 + n.length + c.length; }
  const d = cat(...dir); return cat(...local, d, le(0x06054b50), le(0, 4), le(files.length, 2), le(files.length, 2), le(d.length), le(at), le(0, 2));
}
const pngChunk = (t, b) => { const q = cat(asc(t), b); return cat(be(b.length), q, be(zlib.crc32(q))); };
const png = (...l) => cat([137, 80, 78, 71, 13, 10, 26, 10], pngChunk('IHDR', cat(be(160), be(144), [8, 6, 0, 0, 0])), ...l.map(q => pngChunk(...q)), pngChunk('IDAT', zlib.deflateSync(Buffer.alloc(144 * 641))), pngChunk('IEND', []));
/* the console's memory while the game of save m is running: 32 KB, or 8 KB before the Color */
function wram(m, big = true) {
  if (m.low) { const w = new Uint8Array(big ? 0x8000 : 0x2000); w.set(m.low); return w; }      // taken from a running game (tests/emu/jp_saves.js)
  const w = new Uint8Array(big ? 0x8000 : 0x2000), y = m.kind === 'yellow' ? 1 : 0, cp = (to, a, b) => w.set(m.d.subarray(a, b), to);
  if (m.l === L.redJP) { cp(0x111D, 0x2598, 0x259E); cp(0x127B, 0x259E, 0x2CD5); cp(0x1123, 0x2ED5, 0x302D); } else if (m.l.gen === 1) { cp(0x1158 - y, 0x2598, 0x25A3); cp(0x12F7 - y, 0x25A3, 0x2D2C); cp(0x1163 - y, 0x2F2C, 0x30B4); } else if (m.l === L.goldJP) cp(0x11B3, 0x2009, 0x2C8C); else if (m.l === L.crystalJP) cp(0x148C, 0x2009, 0x2AE3); else if (m.kind === 'crystal') cp(0x147B, 0x2009, 0x2B83); else cp(0x11A1, 0x2009, 0x2D69);
  return w;
}
const title = m => { const t = new Uint8Array(16); t.set(asc(m.title || TITLE[m.kind]).subarray(0, 16)); return t; };
const mgba = m => { const s = new Uint8Array(0x11800); s.set(le(0x00400003)); s.set(title(m), 0x10); s.set(wram(m), 0x4400); return s; };                  // mgba include/mgba/internal/gb/serialize.h
const rastate = b => { const pad = n => new Uint8Array((8 - n % 8) % 8); return cat(asc('RASTATE'), [1], asc('MEM '), le(b.length), b, pad(b.length), asc('END '), le(0)); };   // RetroArch tasks/task_save.c
function sameboy(m, front = 0) {                             // SameBoy BESS.md
  const w = wram(m), body = cat(noise(500), w, m.d), core = new Uint8Array(0xD0); core.set([1, 0, 1, 0]); core.set(asc('CC  '), 4); core.set(le(w.length), 0x98); core.set(le(500), 0x9C); core.set(le(m.d.length), 0xA8); core.set(le(500 + w.length), 0xAC);
  const blocks = cat(asc('NAME'), le(4), asc('TEST'), asc('INFO'), le(18), title(m), [0, 0], asc('CORE'), le(0xD0), core, asc('END '), le(0)); return cat(new Uint8Array(front), body, blocks, le(body.length), asc('BESS'), new Uint8Array(front));
}
const field = (n, b) => cat(asc(n), [0], be(b.length, 3), b);
const gambatte = m => cat([0xff, 2], be(0, 3), field('cc', be(1234, 4)), field('sram', m.d), field('wram', wram(m)), field('hram', noise(127)));              // gambatte statesaver.cpp
const bgbField = (n, b) => cat(asc(n), [0], le(b.length), b);
const bgb = m => cat(bgbField('BGB', asc('1.6.4')), bgbField('romname', title(m)), bgbField('SRAM', m.d), bgbField('WRAM', wram(m)), bgbField('PC', le(0x150, 2)));   // name, 0, size, data; not documented by its author, seen in a real BGB 1.0 file
function vba(m, cgb = true) {                                // VBA-M gb.cpp gbWriteSaveState
  const mem = new Uint8Array(0x8000), w = wram(m, true); mem.set(w.subarray(0, 0x2000), 0x4000); mem.set(noise(0x20)); const s = cat(le(12), title(m), noise(0x9000), [0], mem, le(0x8000), m.d);
  return new Uint8Array(zlib.gzipSync(cgb ? cat(s, noise(0x4000), w, noise(0x80)) : cat(s, noise(0x80))));
}
/* LZO1X packer that uses every kind of match, so the whole unpacker is exercised */
function lzo(d) {
  const out = [], seen = new Map(); let i = 0, lit = 0, first = true;
  const flush = end => {                                    // literals d[lit..end)
    let n = end - lit; if (!n) return false; if (n < 4 && !first) { out[out.last] |= n; out.push(...d.subarray(lit, end)); }
    else { if (first && n <= 238) out.push(n + 17); else if (n <= 18) out.push(n - 3); else { out.push(0); n -= 18; while (n > 255) { out.push(0); n -= 255; } out.push(n); } out.push(...d.subarray(lit, end)); }
    first = false; return true;
  };
  const run = (v, max, base) => { if (v <= max) return [base | v]; const r = [base]; v -= max; while (v > 255) { r.push(0); v -= 255; } r.push(v); return r; };
  while (i < d.length - 3) {
    const h = d[i] | d[i + 1] << 8 | d[i + 2] << 16, j = seen.get(h); seen.set(h, i);
    if (j === undefined || i - j > 0xbfff || (first && i === lit)) { i++; continue; }
    let k = 3; while (i + k < d.length && d[j + k] === d[i + k]) k++; const back = i - j; if (back > 0x4000 && k < 4) { i++; continue; }
    flush(i);
    if (k <= 8 && back <= 0x800) { const b = back - 1; out.last = out.length; out.push(k - 1 << 5 | (b & 7) << 2, b >> 3); }
    else if (back <= 0x4000) { const r = run(k - 2, 31, 32), b = back - 1 << 2; out.push(...r); out.last = out.length; out.push(b & 255, b >> 8); }
    else { const b = back - 0x4000, r = run(k - 2, 7, 16 | (b & 0x4000) >> 11), q = (b & 0x3fff) << 2; out.push(...r); out.last = out.length; out.push(q & 255, q >> 8); }
    i += k; lit = i;
  }
  flush(d.length); out.push(17, 0, 0); return Uint8Array.from(out);
}
const goomba = (list, color = true) => { const parts = [le(0x57a731d8)]; for (const m of list) { const c = lzo(m.d), size = 48 + c.length, pad = (4 - size % 4) % 4, t = new Uint8Array(32); t.set(title(m)); parts.push(le(size + pad, 2), le(1, 2), le(color ? m.d.length : c.length), le(0), le(0x1234), t, c, new Uint8Array(pad)); } parts.push(new Uint8Array(4)); const b = cat(...parts), out = new Uint8Array(Math.max(0x10000, b.length)); out.set(b); return out; };   // goombasav.h
/* some other game's save in the same wrapper */
const other = kind => { const m = make(kind); m.d = noise(0x8000); return m; };
const kindOf = g => ({'red-jp': 'redJP', green: 'greenJP', 'blue-jp': 'blueJP', 'yellow-jp': 'yellowJP', 'gold-jp': 'goldJP', 'silver-jp': 'silverJP', 'crystal-jp': 'crystalJP'})[g] || g;      // the kind of make() for a game of the page
module.exports = {kindOf, L, make, sign, bit, expect, rnd, noise, cat, le, asc, rzip, zip, png, mgba, rastate, sameboy, gambatte, bgb, vba, lzo, goomba, other, wram, zlib};
