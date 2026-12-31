/* shinxmap save reader: bytes in, a description out. No DOM, no network, never writes. Loaded when an import starts; also runs in node (tests).
   Layouts and formats: README, "Save import". A Japanese Crystal and the Korean games count as the US ones. Offsets are cartridge RAM offsets of the English games (bank * 0x2000 + address - 0xA000). */
(root => {
'use strict';
const MAX = 16 << 20, u16 = (d, p) => d[p] | d[p + 1] << 8, u32 = (d, p) => (d[p] | d[p + 1] << 8 | d[p + 2] << 16 | d[p + 3] << 24) >>> 0;
const text = (d, p, n) => { let s = ''; for (let i = p; i < p + n && i < d.length; i++) s += String.fromCharCode(d[i]); return s; };
class Bad extends Error {}

/* ---------- inflate (RFC 1951), with a cap on the output ---------- */
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
function tree(len) {
  const count = new Uint16Array(16), at = new Uint16Array(16), sym = new Uint16Array(len.length);
  for (const l of len) count[l]++; count[0] = 0;
  let left = 1; for (let i = 1; i < 16; i++) { left = left * 2 - count[i]; if (left < 0) throw new Bad('pack'); at[i] = at[i - 1] + count[i - 1]; }
  len.forEach((l, i) => { if (l) sym[at[l]++] = i; });
  return {count, sym};
}
let fixed = null;
function inflate(d, p = 0, cap = MAX) {
  let out = new Uint8Array(Math.min(cap, Math.max(1 << 15, (d.length - p) * 4))), n = 0, hold = 0, have = 0;
  const bits = k => { while (have < k) { if (p >= d.length) throw new Bad('pack'); hold |= d[p++] << have; have += 8; } const v = hold & (1 << k) - 1; hold >>>= k; have -= k; return v; };
  const code = t => { let c = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { c |= bits(1); const k = t.count[l]; if (c - k < first) return t.sym[i + c - first]; i += k; first = first + k << 1; c <<= 1; } throw new Bad('pack'); };
  const room = k => { if (n + k > cap) throw new Bad('big'); if (n + k > out.length) { const o = new Uint8Array(Math.min(cap, Math.max(n + k, out.length * 2))); o.set(out); out = o; } };
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2);
    if (type === 0) {
      hold = have = 0; if (p + 4 > d.length) throw new Bad('pack');
      const k = u16(d, p); if (k !== (~u16(d, p + 2) & 0xffff) || p + 4 + k > d.length) throw new Bad('pack');
      room(k); out.set(d.subarray(p + 4, p + 4 + k), n); n += k; p += 4 + k; continue;
    }
    let lt, dt;
    if (type === 1) { if (!fixed) fixed = [tree(Array.from({length: 288}, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), tree(new Array(30).fill(5))]; [lt, dt] = fixed; }
    else if (type === 2) {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, l = new Array(19).fill(0), all = [];
      for (let i = 0; i < nc; i++) l[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3);
      const ct = tree(l);
      while (all.length < nl + nd) { const s = code(ct); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] : 0; if (v === undefined) throw new Bad('pack'); for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r; r--) all.push(v); } }
      if (all.length > nl + nd) throw new Bad('pack');
      lt = tree(all.slice(0, nl)); dt = tree(all.slice(nl));
    } else throw new Bad('pack');
    for (;;) {
      let s = code(lt);
      if (s < 256) { room(1); out[n++] = s; continue; }
      if (s === 256) break;
      if ((s -= 257) > 28) throw new Bad('pack');
      const k = LB[s] + bits(LX[s]), q = code(dt); if (q > 29) throw new Bad('pack');
      const back = DB[q] + bits(DX[q]); if (back > n) throw new Bad('pack');
      room(k); for (let i = 0; i < k; i++, n++) out[n] = out[n - back];
    }
  }
  const r = out.subarray(0, n); r.end = p; return r;        // end: where the packed data stops, its checksum follows
}
const be32 = (d, p) => (d[p] << 24 | d[p + 1] << 16 | d[p + 2] << 8 | d[p + 3]) >>> 0;
const TAB = Uint32Array.from({length: 256}, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? i >>> 1 ^ 0xedb88320 : i >>> 1; return i; });
const crc = (d, a = 0, b = d.length) => { let c = -1; for (let i = a; i < b; i++) c = TAB[(c ^ d[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
const adler = d => { let a = 1, b = 0; for (let i = 0; i < d.length; i++) { a += d[i]; if (a >= 65521) a -= 65521; b += a; if (b >= 65521) b -= 65521; } return (b << 16 | a) >>> 0; };
function zlib(d, p, cap) {
  if ((d[p] & 15) !== 8 || (d[p] << 8 | d[p + 1]) % 31 || d[p + 1] & 32) throw new Bad('pack');
  const r = inflate(d, p + 2, cap); if (r.end + 4 > d.length || be32(d, r.end) !== adler(r)) throw new Bad('pack'); return r;
}
function gunzip(d) {
  let p = 10; const f = d[3], skip = () => { while (p < d.length && d[p]) p++; p++; };
  if (d[2] !== 8) throw new Bad('pack'); if (f & 4) p += 2 + u16(d, p); if (f & 8) skip(); if (f & 16) skip(); if (f & 2) p += 2;
  const r = inflate(d, p); if (r.end + 8 > d.length || u32(d, r.end) !== crc(r)) throw new Bad('pack'); return r;
}

/* ---------- LZO1X, as Goomba's saves are packed (minilzo) ---------- */
function lzo(d, p, end, cap) {
  const out = new Uint8Array(cap); let n = 0, state = 0;
  const byte = () => { if (p >= end) throw new Bad('pack'); return d[p++]; };
  const lits = k => { if (p + k > end || n + k > cap) throw new Bad('pack'); while (k--) out[n++] = d[p++]; };
  const copy = (back, k) => { if (back > n || n + k > cap) throw new Bad('pack'); while (k--) { out[n] = out[n - back]; n++; } };
  const long = base => { let k = 0, b; while (!(b = byte())) { k += 255; if (k > cap) throw new Bad('pack'); } return base + k + b; };
  if (d[p] > 17) { const k = byte() - 17; lits(k); state = k < 4 ? k : 4; }
  for (;;) {
    const t = byte(); let k, back, s;
    if (t < 16) {
      if (state === 0) { lits(t ? t + 3 : long(18)); state = 4; continue; }
      s = t & 3; const h = byte();
      if (state === 4) { back = 0x801 + (t >> 2) + (h << 2); k = 3; } else { back = 1 + (t >> 2) + (h << 2); k = 2; }
    } else if (t < 32) {
      k = t & 7 ? (t & 7) + 2 : long(9); const q = byte() | byte() << 8; s = q & 3; back = 0x4000 + ((t & 8) << 11) + (q >> 2);
      if (back === 0x4000) return out.subarray(0, n);       // end mark
    } else if (t < 64) { k = t & 31 ? (t & 31) + 2 : long(33); const q = byte() | byte() << 8; s = q & 3; back = 1 + (q >> 2); }
    else { s = t & 3; k = (t >> 5) + 1; back = 1 + (t >> 2 & 7) + (byte() << 3); }
    copy(back, k); if (s) lits(s); state = s;
  }
}

/* ---------- containers: a file -> the plain images inside it ---------- */
const GOOMBA = 0x57a731d8;
function unpack(d, name, out, room, depth = 0) {
  if (depth > 4 || out.length > 300) return;
  const next = (b, n) => { room.n -= b.length; if (room.n < 0) throw new Bad('big'); unpack(b, n, out, room, depth + 1); };
  if (u32(d, 0) === 0x04034b50 && d.length > 30) return unzip(d, next);
  if (d[0] === 0x1f && d[1] === 0x8b) return next(gunzip(d), name);
  if (text(d, 0, 6) === '#RZIPv' && d[7] === 35) return next(rzip(d), name);
  if (u32(d, 0) === 0x474e5089) return png(d, b => next(b, name));
  if (text(d, 0, 6) === '7z\xbc\xaf\x27\x1c' || text(d, 0, 4) === 'Rar!') throw new Bad('archive');
  out.push({d, name});
  if (u32(d, 0) === GOOMBA) for (const b of goomba(d)) out.push(b);
}
function unzip(d, next) {
  let e = d.length - 22; while (e >= 0 && u32(d, e) !== 0x06054b50) e--;
  if (e < 0) throw new Bad('pack');
  let p = u32(d, e + 16), fail = null, got = 0;
  for (let i = Math.min(u16(d, e + 10), 200); i; i--) {
    if (u32(d, p) !== 0x02014b50) throw new Bad('pack');
    const how = u16(d, p + 10), sum = u32(d, p + 16), size = u32(d, p + 20), nl = u16(d, p + 28), at = u32(d, p + 42), n = text(d, p + 46, nl), locked = u16(d, p + 8) & 1;
    p += 46 + nl + u16(d, p + 30) + u16(d, p + 32);
    if (!size || /\/$/.test(n)) continue;
    try {
      if (locked) throw new Bad('locked');
      const s = at + 30 + u16(d, at + 26) + u16(d, at + 28); if (u32(d, at) !== 0x04034b50 || s + size > d.length) throw new Bad('pack');
      const b = d.subarray(s, s + size); if (how !== 0 && how !== 8) throw new Bad('pack');
      const r = how ? inflate(b) : b; if (crc(r) !== sum) throw new Bad('pack'); next(r, n.split('/').pop()); got++;
    } catch (x) { if (!(x instanceof Bad)) throw x; fail = x; }    // one bad entry does not spoil the others
  }
  if (!got && fail) throw fail;
}
function rzip(d) {                                          // libretro-common/streams/rzip_stream.c: 1 is deflate, 2 is Zstandard
  const v = d[6], chunk = u32(d, 8), total = u32(d, 12); let p = 20, n = 0;
  if ((v !== 1 && v !== 2) || u32(d, 16) || !total || total > MAX || !chunk || chunk > MAX) throw new Bad('pack');
  const out = new Uint8Array(total);
  while (n < total) {
    const k = u32(d, p); p += 4; if (!k || p + k > d.length) throw new Bad('pack');
    const want = Math.min(chunk, total - n); let b;
    if (v === 1) b = zlib(d, p, want); else { if (!root.fzstd) throw new Bad('pack'); try { b = root.fzstd.decompress(d.subarray(p, p + k), new Uint8Array(want)); } catch (e) { throw new Bad('pack'); } }
    if (b.length !== want) throw new Bad('pack');
    out.set(b, n); n += want; p += k;
  }
  return out;
}
function png(d, next) {                                     // mGBA: chunk gbAs is the state, gbAx is {tag, size, zlib}
  let found = false;
  for (let p = 8; p + 12 <= d.length;) {
    const k = be32(d, p), t = text(d, p + 4, 4), at = p + 8; if (at + k + 4 > d.length) break;
    if (/^gbA[sx]$/.test(t) && crc(d, p + 4, at + k) !== be32(d, at + k)) throw new Bad('pack');
    if (t === 'gbAs') { next(zlib(d, at)); found = true; } else if (t === 'gbAx') { next(zlib(d, at + 8)); found = true; }
    p = at + k + 4;
  }
  if (!found) throw new Bad('png');
}
function goomba(d) {                                        // goombasav.h: id, then {size, type, unpacked, frames, checksum, title[32]} entries
  const out = [];
  for (let p = 4, i = 0; i < 64 && p + 48 <= d.length; i++) {
    const size = u16(d, p), type = u16(d, p + 2); if (size < 48 || type > 5 || p + size > d.length) break;
    if (type === 1 || type === 0) { try { const r = lzo(d, p + 48, p + size, 0x20000), u = u32(d, p + 4); if (size <= u && r.length !== u) throw new Bad('pack'); out.push({d: r, name: text(d, p + 16, 32).split('\0')[0], packed: true}); } catch (e) { if (!(e instanceof Bad)) throw e; out.push({bad: true}); } }
    p += size;
  }
  return out;
}

/* ---------- layouts ----------
   seg: [from, to, where it is in this layout]; from and to are English offsets. sum: [parts, stored at, bits]. */
const G1 = {fam: 'gen1', name: 0x2598, own: 0x25A3, seen: 0x25B6, dex: 151, money: 0x25F3, badge: 0x2602, id: 0x2605, map: 0x260A, y: 0x260D, x: 0x260E, hof: 0x284E, tog: 0x2852, hid: 0x299C, coin: 0x29AA, flags: 0x29D4, trade: 0x29E3, starter: 0x29C3, bag: 0x25C9, pc: 0x27E6, lab: 0x29BB, ev: 0x29F3, hour: 0x2CED, min: 0x2CEF, sec: 0x2CF0, party: 0x2F2C, mon: 44, end: 0x3524};
const GS = {fam: 'gs', id: 0x2009, name: 0x200B, hour: 0x2053, min: 0x2055, sec: 0x2056, status: 0x23D9, badge: 0x23E4, trade: 0x24ED, ev: 0x261F, map: 0x2868, y: 0x286A, x: 0x286B, party: 0x288A, own: 0x2A4C, seen: 0x2A6C, dex: 251, roam: 0x2B82, mon: 48, end: 0x2D6C};
const CR = {fam: 'c', id: 0x2009, name: 0x200B, hour: 0x2052, min: 0x2054, sec: 0x2055, status: 0x23DA, badge: 0x23E5, trade: 0x24EE, ev: 0x2600, map: 0x2843, y: 0x2845, x: 0x2846, party: 0x2865, own: 0x2A27, seen: 0x2A47, dex: 251, roam: 0x2B5D, mon: 48, end: 0x2D10};
const same = [[0, 0x8000, 0]];
const GSJ = [[0x2009, 0x2011, 0x2009], [0x2053, 0x2058, 0x2034], [0x23D9, 0x271F, 0x23BA], [0x2868, 0x29B0, 0x281C], [0x2A4C, 0x2A8C, 0x29CE], [0x2B82, 0x2B97, 0x2AE6]];      // names of 6 bytes instead of 11, so everything lies closer together (pokegold11.sym of pokesilver-symbols)
const CRJ = [[0x2009, 0x2011, 0x2009], [0x2052, 0x2057, 0x2034], [0x23DA, 0x2700, 0x23BC], [0x2843, 0x298D, 0x27F8], [0x2A27, 0x2A67, 0x29AA], [0x2B5D, 0x2B6B, 0x2AC2]];      // the same in Crystal, from the addresses its code reads and writes
const SRAM = [
  {o: G1, lang: 'int', seg: same, sum: [[[0x2598, 0x3523]], 0x3523, 8]},
  {o: G1, lang: 'jp', sum: [[[0x2598, 0x3594]], 0x3594, 8], end: 0x3595, seg: [[0x2598, 0x259E, 0x2598], [0x25A3, 0x25F6, 0x259E], [0x2601, 0x2B33, 0x25F7], [0x2CED, 0x2CF2, 0x2CA0], [0x2F2C, 0x3000, 0x2ED5]]},
  {o: GS, lang: 'int', seg: same, sum: [[[0x2009, 0x2D69]], 0x2D69, 16], mark: [0x2008, 0x2D6B]},
  {o: GS, lang: 'int', backup: true, end: 0x7E70, mark: [0x7E38, 0x7E6F], sum: [[[0x15C7, 0x17ED], [0x3D96, 0x3F40], [0x0C6B, 0x10E8], [0x7E39, 0x7E6D], [0x10E8, 0x15C7]], 0x7E6D, 16],
    seg: [[0x2009, 0x222F, 0x15C7], [0x222F, 0x23D9, 0x3D96], [0x23D9, 0x2856, 0x0C6B], [0x2856, 0x288A, 0x7E39], [0x288A, 0x2D69, 0x10E8]]},
  {o: CR, lang: 'int', seg: same, sum: [[[0x2009, 0x2B83]], 0x2D0D, 16], mark: [0x2008, 0x2D0F]},
  {o: CR, lang: 'int', backup: true, end: 0x1F10, mark: [0x1208, 0x1F0F], sum: [[[0x1209, 0x1D83]], 0x1F0D, 16], seg: [[0x2009, 0x2B83, 0x1209]]},
  {o: GS, lang: 'jp', mark: [0x2008, 0x2D0F], end: 0x2D10, sum: [[[0x2009, 0x2C8C]], 0x2D0D, 16], seg: GSJ},
  {o: CR, lang: 'jp', mark: [0x2008, 0x2D0F], end: 0x2D10, sum: [[[0x2009, 0x2AE3]], 0x2D0D, 16], seg: CRJ},
  {o: GS, lang: 'kr', mark: [0x2008, 0x2DAD], end: 0x2DAE, sum: [[[0x2009, 0x2DAB]], 0x2DAB, 16], seg: [[0x2009, 0x2016, 0x2009], [0x2053, 0x2058, 0x204D], [0x23D9, 0x23E6, 0x23D1], [0x261F, 0x271F, 0x25F7], [0x288A, 0x2900, 0x28CC], [0x2A4C, 0x2A8C, 0x2A8E]]},
];
/* the same data while the game runs, counted from $D000 (pokered.sym, pokegold.sym, pokecrystal.sym, pokegold11.sym). Yellow is Red one byte earlier; the search finds both. */
const LIVE1 = [{o: G1, seg: [[0x2598, 0x25A3, 0x158], [0x25A3, 0x2D2C, 0x2F7], [0x2F2C, 0x30C0, 0x163]], team: 0x163, len: 11},
  {o: G1, lang: 'jp', seg: [[0x2598, 0x259E, 0x11D], [0x25A3, 0x25F6, 0x27B], [0x2601, 0x2B33, 0x2D4], [0x2CED, 0x2CF2, 0x97D], [0x2F2C, 0x3042, 0x123]], team: 0x123, len: 6}];      // the Japanese games: names of 6 bytes instead of 11, so everything lies closer together (their ram/wram.asm)
const LIVE2 = [{o: GS, seg: [[0x2009, 0x2D69, 0x1A1]]}, {o: GS, lang: 'jp', seg: GSJ.map(([a, b, c]) => [a, b, c - 0x2009 + 0x1B3])}, {o: CR, seg: [[0x2009, 0x2B83, 0x47B]]}, {o: CR, lang: 'jp', seg: CRJ.map(([a, b, c]) => [a, b, c - 0x2009 + 0x48C])}];
const reader = (d, base, L) => o => { for (const s of L.seg) if (o >= s[0] && o < s[1]) return d[base + s[2] + o - s[0]]; return undefined; };
const kana = c => c >= 5 && c <= 0x48 || c >= 0x70 && c !== 0x7E, latin = c => c >= 0x7F && c < 0xD7 || c >= 0xE0;

/* does this look like a real save? Checksums are short, so the content has to agree. live: no checksum at all, so be strict.
   loose: the file starts where a save starts. Then, and where Gen 2's marks and two-byte checksum hold, what glitches and cheats leave in it is let through:
   an edited clock, money that is no number, Pokemon numbered 0 or 255, a Pokedex filled with 255 (tests/kid.js) */
function sane(A, L, live, loose) {
  const o = L.o, g = i => A(o.party + i), n = g(0), big = o.dex > 200, any = loose || !live && !!L.mark;
  if (n > 6 || g(1 + n) !== 255 || (live && !n)) return false;
  if (!any && !live) for (let i = 0; i < n; i++) { const s = g(1 + i); if (!s || s === 255) return false; }
  if (!any && (A(o.min) > 59 || A(o.sec) > 59)) return false;
  const last = big ? 31 : 18, spare = big ? 0xf8 : 0x80; if (!any && !live && (A(o.own + last) | A(o.seen + last)) & spare) return false;
  const top = L.lang === 'jp' ? 6 : 11; let e = 0; while (e < top && A(o.name + e) !== 0x50) e++;
  if (!e || e === top || !A(o.name)) return false;
  if (!big && !any && !live) for (let i = 0; i < 3; i++) { const b = A(o.money + i); if ((b & 15) > 9 || b >> 4 > 9) return false; }
  if (!live) return true;
  if (e > 7) return false; for (let i = 0; i < e; i++) if (!latin(A(o.name + i)) && !((!big || L.lang === 'jp') && kana(A(o.name + i)))) return false;
  for (let i = 0; i < n; i++) { const s = g(1 + i), v = g(8 + i * o.mon + (big ? 31 : 33)); if (s !== 253 && g(8 + i * o.mon) !== s || !v) return false; }   // 253 is an egg
  let own = 0; for (let i = 0; i <= last; i++) { const b = A(o.own + i); if (b & ~A(o.seen + i)) return false; own |= b; }
  return !!own;
}

/* ---------- finding saves in an image ---------- */
/* Crystal's backup, and the Japanese one, is the main copy moved as a whole, so one block fits both layouts. The other copy's marks tell which it is */
function twin(d, b, L) {
  if (L.o !== CR || L.lang !== 'int') return false;
  const mark = p => d[p] === 99 && d[p + 0xD07] === 127, p = b + L.mark[0], backup = mark(p + 0xE00) || !mark(p - 0xE00) && p === 0x1208;
  return backup !== !!L.backup;
}
function findSram(d) {                                      // the image may start anywhere: headers, savestates, padding
  const s = new Uint16Array(d.length + 1), hits = []; let odd = false; for (let i = 0, t = 0; i < d.length; i++) { t = t + d[i] & 0xffff; s[i + 1] = t; }
  for (const L of SRAM) {
    const [parts, stored, bits] = L.sum, first = Math.min(...parts.map(q => q[0]), L.mark ? L.mark[0] : 1e9), end = L.end || L.o.end, party = L.mark ? 0 : L.lang === 'jp' ? 0x2ED5 : 0x2F2C;
    for (let b = -first; b + end <= d.length; b++) {
      if (L.mark ? d[b + L.mark[0]] !== 99 || d[b + L.mark[1]] !== 127 : d[b + party] > 6 || d[b + party + 1 + d[b + party]] !== 255) continue;
      const A = reader(d, b, L); let t = 0; for (const [p, q] of parts) t += s[b + q] - s[b + p];
      const ok = bits === 8 ? (~t & 255) === d[b + stored] : (t & 0xffff) === u16(d, b + stored);
      if (twin(d, b, L)) continue;
      if (sane(A, L, false, !b)) hits.push({d, b, L, A, ok}); else if (!b && (ok || L.mark)) odd = true;
    }
  }
  const all = hits.filter(h => h.ok), good = all.filter(h => { if (h.L.lang !== 'jp' || h.L.o === G1) return true; h.spare = h.b >= 0x5200 && (d[h.b - 0x5200 + 0x2008] === 99 || d.length < h.b + 0x8000); return !h.spare || !all.some(q => q.L === h.L && q.b === h.b - 0x5200); });                      // as the game does: the backup only when the main copy fails
  const inside = h => h.L.o === G1 && good.some(q => q.L.mark && h.b + 0x2598 >= q.b && h.b + 0x3524 <= q.b + 0x8000);      // Gen 1's checksum is one byte: now and then a stretch of a Gen 2 save passes for a Gen 1 save (notes/audit-2.md)
  return {out: good.filter(h => !inside(h)).filter(h => !h.L.backup || !good.some(q => !q.L.backup && q.L.o === h.L.o && q.b === h.b)), broken: odd || hits.some(h => !h.ok && (h.L.mark || sane(h.A, h.L, true)))};
}
/* where $D000 is in a savestate. Gen 2 keeps its data in the same order in memory and in the save, so a damaged save would pass for memory: only known places count */
function liveBases(d) {
  const out = new Set(), put = p => { if (p >= 0 && p + 0x1000 <= d.length) out.add(p); };
  const mgba = p => { const m = u32(d, p); if (m >= 0x00400000 && m <= 0x004000ff) put(p + 0x5400); };           // mgba serialize.h: WRAM at 0x4400
  mgba(0);
  if (text(d, 0, 7) === 'RASTATE') for (let p = 8; p + 8 <= d.length;) { const k = u32(d, p + 4), t = text(d, p, 4); if (t === 'MEM ') mgba(p + 8); if (t === 'END ') break; p += 8 + (k + 7 & ~7); }
  for (let e = d.length - 4, i = 0; e > 8 && i < 0x20000; e--, i++) if (d[e] === 66 && text(d, e, 4) === 'BESS')          // SameBoy BESS.md; RetroArch puts 16 bytes before and more after
    for (const base of [0, 16, 32]) for (let p = base + u32(d, e - 4), k = 0; p + 8 <= e && k < 40; k++) { const t = text(d, p, 4), n = u32(d, p + 4); if (!/^[A-Z0-9 ]{4}$/.test(t)) break; if (t === 'CORE' && n >= 0xD0) put(base + u32(d, p + 8 + 0x9C) + 0x1000); if (t === 'END ') break; p += 8 + n; }
  for (let p = 0; p + 0x2000 < d.length; p++) {
    if ((d[p] | 32) === 119 && (d[p + 1] | 32) === 114 && (d[p + 2] | 32) === 97 && (d[p + 3] | 32) === 109 && !d[p + 4]) {   // "wram": Gambatte (24 bits, big endian), BGB (32 bits, little endian)
      const g = d[p + 5] << 16 | d[p + 6] << 8 | d[p + 7], k = u32(d, p + 5); if (g === 0x8000 || g === 0x2000) put(p + 8 + 0x1000); if (k === 0x8000 || k === 0x2000) put(p + 9 + 0x1000);
    }
    if (p < 0x8000 || d[p] || d[p + 3]) continue;           // VBA gb.cpp: $8000-$FFFF, size, cartridge RAM, then on a Color 16 KB VRAM and WRAM
    const r = u32(d, p); if (r === 0x8000 || r === 0x10000 || r === 0x20000) { put(p - 0x3000); put(p + 4 + r + 0x5000); }
  }
  return out;
}
function findLive(d) {
  const out = [], bases = liveBases(d);
  for (const L of LIVE2) for (const b of bases) { const A = reader(d, b, L); if (sane(A, L, true)) out.push({d, b, L, A, live: true}); }
  /* the names of a team end within their length: tells a US team from a Japanese one where both would do */
  const named = (p, len) => { let k = 0; for (let i = 0; i < d[p] * 2; i++) { const q = p + 8 + 264 + ((i & 1) * 6 + (i >> 1)) * len; let e = 0; while (e < len && d[q + e] !== 0x50) e++; if (e && e < len) k++; } return k; };
  for (let p = LIVE1[1].team, e = d.length - 0xA00; p < e; p++) {
    const n = d[p]; if (!n || n > 6 || d[p + 1 + n] !== 255 || d[p + 8] !== d[p + 1]) continue;
    const l = LIVE1.filter(L => p >= L.team).map(L => ({d, b: p - L.team, L, A: reader(d, p - L.team, L), live: true})).filter(h => sane(h.A, h.L, true)).sort((a, b) => named(p, b.L.len) - named(p, a.L.len)); if (l.length) out.push(l[0]);
  }
  return out;
}

/* ---------- reading one ---------- */
const EN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ():;[]abcdefghijklmnopqrstuvwxyzàèéùÀÁÄÖÜäöüÈÉÌÍÑÒÓÙÚáìíñòóúº'], EN2 = {0x7F: ' ', 0xDF: "'", 0xE0: "'", 0xE1: 'PK', 0xE2: 'MN', 0xE3: '-', 0xE6: '?', 0xE7: '!', 0xE8: '.', 0xE9: '&', 0xEA: 'é', 0xEF: '\u2642', 0xF1: '\u00d7', 0xF2: '.', 0xF3: '/', 0xF4: ',', 0xF5: '\u2640'};
const JP = {5: 'ガギグゲゴザジズゼゾダヂヅデド', 0x19: 'バビブボ', 0x26: 'がぎぐげござじずぜぞだぢづでど', 0x3A: 'ばびぶべぼ', 0x40: 'パピプポぱぴぷぺぽ', 0x70: '「」『』・…ぁぇぉ', 0x7F: '\u3000アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフホマミムメモヤユヨラルレロワヲンッャュョィあいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょー゜゛？！。ァゥェ', 0xEF: '♂', 0xF1: '×．／ォ♀0123456789'};
const jpMap = {}; for (const [k, s] of Object.entries(JP)) [...s].forEach((c, i) => { jpMap[+k + i] = c; });
function nameOf(h) {
  const {A, L} = h, raw = []; if (L.lang === 'kr') return '';
  for (let i = 0; i < 11; i++) { const c = A(L.o.name + i); if (c === 0x50 || c === undefined) break; raw.push(c); }
  const jp = L.lang === 'jp' || !raw.every(latin);
  return raw.map(c => jp ? jpMap[c] || '?' : EN[c - 0x80] || EN2[c] || (c >= 0xF6 ? String(c - 0xF6) : '?')).join('').trim();
}
const TITLES = [['POKEMON RED', 'red'], ['POKEMON GREEN', 'green'], ['POKEMON BLUE', 'blue'], ['POKEMON YELLOW', 'yellow'], ['POKEMON_GLD', 'gold'], ['POKEMON_SLV', 'silver'], ['PM_CRYSTAL', 'crystal']];
const titleOf = n => { const t = TITLES.find(q => String(n).startsWith(q[0])); return t ? t[1] : null; };
function titleIn(d) {                                       // savestates carry the cartridge title
  const seen = new Set();
  for (let p = 0; p + 10 < d.length; p++) if (d[p] === 80 && (d[p + 1] === 79 || d[p + 1] === 77)) for (const [t, g] of TITLES) if (text(d, p, t.length) === t) seen.add(g);
  return seen.size === 1 ? [...seen][0] : null;
}
/* the game a file name speaks of, in the languages the games came out in, Portuguese and Chinese: only a hint, picked beforehand. Spaces may be missing or stand there as %20 */
const WORDS = [[/yellow|giall|jaune|gelb|amarill|amarel|pikachu|\u30d4\u30ab\u30c1\u30e5\u30a6|\ud53c\uce74\uce04|[\u9ec4\u9ec3]/, 'yellow'], [/crystal|cristal|kristal|\u30af\u30ea\u30b9\u30bf\u30eb|\u6c34\u6676|\ud06c\ub9ac\uc2a4\ud0c8/, 'crystal'], [/silver|\bargent[oe]?\b|silber|\bplata\b|\bprata\b|\beun\b|[\u9280\u94f6\uc740]/, 'silver'], [/gold|\b(?:oro?|ouro|geum)\b|[\u91d1\uae08]/, 'gold'],
  [/\b(?:red|ross[oa]|rouge|rot(?:e[nrs]?)?|roj[oa]|vermelh[oa])\b|[\u8d64\u7ea2\u7d05]/, 'red'], [/\b(?:blue?|bleue?|blau(?:e[nrs]?)?|azul)\b|[\u9752\u84dd\u85cd]/, 'blue'], [/\b(?:green|midori|verde|verte?|gruen|grune?)\b|\u307f\u3069\u308a|[\u7dd1\u7da0\u7eff]/, 'green']];
const WORDS_JP = [...WORDS, [/\baka\b|\u3042\u304b/, 'red'], [/\bao\b|\u3042\u304a/, 'blue'], [/\bkin\b|\u304d\u3093/, 'gold'], [/\bgin\b|\u304e\u3093/, 'silver']], JPID = {red: 'red-jp', green: 'green', blue: 'blue-jp', yellow: 'yellow-jp', gold: 'gold-jp', silver: 'silver-jp', crystal: 'crystal-jp'};
const plainName = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^\p{L}]+/gu, ' ').replace(/version[es]?|edi(?:tion|cion|zione|cao)/g, ' ').replace(/\b(?:pokemon|pocketmonsters?|poke|pkmn)(?=[a-z])/g, ' ');
const guess = (n, words, can) => { const s = plainName(n), l = [...new Set(words.filter(q => can(q[1]) && q[0].test(s)).map(q => q[1]))]; return l.length === 1 ? l[0] : null; };
function describe(h, img, fname) {
  const {A, L} = h, o = L.o, bit = (base, i) => !!(A(base + (i >> 3)) >> (i & 7) & 1), list = base => { const r = []; for (let i = 0; i < o.dex; i++) if (bit(base, i)) r.push(i + 1); return r; };
  let games = o.fam === 'gs' ? ['gold', 'silver'] : ['crystal'];
  if (o.fam === 'gen1') { const s = A(o.starter); games = s === 0x54 ? ['yellow'] : s === 0xB0 || s === 0xB1 || s === 0x99 ? ['red', 'blue'] : ['red', 'blue', 'yellow']; }
  /* a Japanese save: what no file says itself is which of Red, Green and Blue, or of Gold and Silver, it is from. Only the cartridge title in a savestate or Goomba file does, a file name is a hint */
  const jp = L.lang === 'jp', id = g => jp ? JPID[g] : g; if (jp) games = [...games.slice(0, 1), ...(games[0] === 'red' ? ['green'] : []), ...games.slice(1)].map(id);
  const title = [img.packed ? titleOf(img.name) : h.live || h.d.length > 0x10100 ? titleIn(h.d) : null].map(id).find(t => games.includes(t)) || null;
  const num = (p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + A(p + i); return v; };
  let badges = 0; for (let b = A(o.badge) | (o.fam === 'gen1' ? 0 : A(o.badge + 1) << 8); b; b >>= 1) badges += b & 1;
  const at = A(o.map), pos = at === undefined ? null : [o.fam === 'gen1' ? at : `${at}.${A(o.map + 1)}`, A(o.x), A(o.y)], roam = [];
  if (o.roam && A(o.roam) !== undefined) for (let i = 0; i < (o.fam === 'gs' ? 3 : 2); i++) { const p = o.roam + i * 7, s = A(p); if (s >= 243 && s <= 245 && A(p + 2) && A(p + 2) !== 255) roam.push([s, `${A(p + 2)}.${A(p + 3)}`]); }
  const own = list(o.own), seen = [...new Set([...list(o.seen), ...own])].sort((a, b) => a - b);
  return {
    games: title ? [title] : games, hint: title || [img.name, fname].map(n => id(guess(n, jp ? WORDS_JP : WORDS, q => games.includes(id(q))))).find(t => t) || null, name: nameOf(h), id: num(o.id, 2), badges, time: [o.fam === 'gen1' ? A(o.hour) : num(o.hour, 2), Math.min(59, A(o.min))], own, seen,
    from: h.live ? 'state' : L.backup || h.spare ? 'backup' : 'save', lang: L.lang || 'int', file: img.name || fname, hof: o.fam === 'gen1' ? A(o.hof) > 0 : !!(A(o.status) & 64), pos, roam,
    has(k) {                                                // does the save say this key is done? undefined: it cannot tell
      const n = +k.slice(1), base = {e: o.ev, o: o.tog, h: o.hid, c: o.coin, n: o.trade, s: o.flags}[k[0]]; if (base === undefined || A(base + (n >> 3)) === undefined) return undefined;
      return bit(base, n);
    },
    byte: p => A(p),
    revived: T => o.lab ? revived(A, o, T, bit, h.live && at === T.room) : [],
  };
}
/* The Pokemon from the fossils of Gen 1: the lab clears its own flags when it hands one over, so what is left is that the item is gone. T: lab in saves.json, {gave: flag, room: the lab's map, of: {key: [flag of getting the item, item, Pokemon as the game numbers it, in the Pokedex]}}.
   No fossil can be tossed, sold or used, so one that was given, is in neither list and is not at the lab came back as a Pokemon, and that sets its bit in the Pokedex. Any doubt: nothing.
   The top bit of the item at the lab is not part of it: Red and Green (JP) keep a hidden item there (jp.py).
   live: a running game in that room. The item goes a text before the flag comes, so the one chosen last says nothing there */
function revived(A, o, T, bit, live) {
  const list = (p, cap) => { const n = A(p), l = []; if (!(n <= cap) || A(p + 1 + 2 * n) !== 255) return null; for (let i = 0; i < n; i++) l.push(A(p + 1 + 2 * i)); return l.includes(255) || l.includes(0) ? null : l; };
  const bag = list(o.bag, 20), pc = list(o.pc, 50), all = Object.entries(T.of), item = A(o.lab) & 127, mon = A(o.lab + 1), got = q => bit(o.ev, +q[0].slice(1)), there = bit(o.ev, +T.gave.slice(1));
  if (!bag || !pc || there && !all.some(([, q]) => q[1] === item && q[2] === mon && got(q)) || got(all[0][1]) && got(all[1][1])) return [];      // the first two are the pair of Mt Moon, of which a game gives one
  return all.filter(([, q]) => got(q) && !bag.includes(q[1]) && !pc.includes(q[1]) && !((there || live) && q[2] === mon) && bit(o.own, q[3] - 1)).map(q => q[0]);
}

/* ---------- the team and the boxes, for the picture of a save (report.js) ----------
   Offsets in the cartridge RAM of a game of that language, checked against the symbol files. cur: the box in use has a place of its own, `act`; the copy among the others is an old one.
   list: number of Pokemon, their species, 255; then the Pokemon, the names of their trainers, their own names */
const HOLD = {
  gen1: {int: {name: 0x2598, money: 0x25F3, coins: 0x2850, party: 0x2F2C, cur: 0x284C, act: 0x30C0, step: 0x462, per: 6, boxes: 12, cap: 20, len: 11}, jp: {name: 0x2598, money: 0x25EE, coins: 0x2846, party: 0x2ED5, cur: 0x2842, act: 0x302D, step: 0x566, per: 4, boxes: 8, cap: 30, len: 6}},
  gs: {int: {name: 0x200B, money: 0x23DB, coins: 0x23E2, party: 0x288A, cur: 0x2724, called: 0x2727, act: 0x2D6C, step: 0x450, per: 7, boxes: 14, cap: 20, len: 11}, jp: {name: 0x200B, money: 0x23BC, coins: 0x23C3, party: 0x283E, cur: 0x2705, called: 0x2708, act: 0x2D10, step: 0x54A, per: 6, boxes: 9, cap: 30, len: 6}},
  c: {int: {name: 0x200B, money: 0x23DC, coins: 0x23E3, party: 0x2865, cur: 0x2700, called: 0x2703, act: 0x2D10, step: 0x450, per: 7, boxes: 14, cap: 20, len: 11}, jp: {name: 0x200B, money: 0x23BE, coins: 0x23C5, party: 0x281A, cur: 0x26E2, called: 0x26E5, act: 0x2D10, step: 0x54A, per: 6, boxes: 9, cap: 30, len: 6}},
};
/* where these offsets are while the game runs: [from, to, place]. Gen 1 has the box in use in memory, Gen 2 only in the cartridge RAM */
const RUNS = {gen1: {int: [[0x2598, 0x25A3, 0x158], [0x25A3, 0x2D2C, 0x2F7], [0x2F2C, 0x30C0, 0x163], [0x30C0, 0x3522, 0xA80]], jp: [[0x2598, 0x259E, 0x11D], [0x259E, 0x2CD5, 0x27B], [0x2ED5, 0x302D, 0x123], [0x302D, 0x3593, 0x9B2]]},
  gs: {int: [[0x2009, 0x2D69, 0x1A1]], jp: [[0x2009, 0x2C8C, 0x1B3]]}, c: {int: [[0x2009, 0x2B83, 0x47B]], jp: [[0x2009, 0x2AE3, 0x48C]]}};
const lettersOf = (get, p, n, jp) => { let s = ''; for (let i = 0; i < n; i++) { const c = get(p + i); if (c === 0x50 || c === undefined) break; s += jp ? jpMap[c] || '?' : c === 0xE1 ? '\u1d3e\u1d37' : c === 0xE2 ? '\u1d39\u1d3a' : EN[c - 0x80] || EN2[c] || (c >= 0xF6 ? String(c - 0xF6) : '?'); } return s.trim(); };
/* the Pokemon of a list, null when there is none there. [species as the game numbers it, name, level, DVs, held item, exp, moves, PP bytes, stats], a box has the first five; an egg is [-1] and nothing of what is in it */
function monsAt(get, p, T, gen1, party) {
  const n = get(p), cap = party ? 6 : T.cap, size = party ? gen1 ? 44 : 48 : gen1 ? 33 : 32, at = p + cap + 2, names = at + cap * (size + T.len), out = []; if (!(n <= cap) || get(p + 1 + n) !== 255) return null;
  const two = q => get(q) << 8 | get(q + 1), four = q => [0, 1, 2, 3].map(i => get(q + i));
  for (let i = 0; i < n; i++) {
    const q = at + i * size, egg = !gen1 && get(p + 1 + i) === 253; if (get(q) === undefined) return null; if (egg) { out.push([-1]); continue; }
    const m = [get(q), lettersOf(get, names + i * T.len, T.len - 1, T.len === 6), get(q + (gen1 ? party ? 33 : 3 : 31)), two(q + (gen1 ? 27 : 21)), gen1 ? 0 : get(q + 1)];
    if (party) m.push(get(q + (gen1 ? 14 : 8)) << 16 | two(q + (gen1 ? 15 : 9)), four(q + (gen1 ? 8 : 2)), four(q + (gen1 ? 29 : 23)), Array.from({length: gen1 ? 5 : 6}, (_, k) => two(q + (gen1 ? 34 : 36) + k * 2))); out.push(m);
  }
  return out;
}
/* what the browser keeps of a save besides the ticks: {v, n: name, t: [hours, minutes], b: badges, s, c: seen and caught, as the game counts them, m: money, o: coins, w: map, f: 1 from a running game, z: room in a box, p: team, x: [[box, name, Pokemon]], without empty ones}. null: a Korean save, whose names nobody here can read.
   images: everything the file held. The other boxes of a running game are in its cartridge RAM, if that is there too */
function holds(h, q, images) {
  const lang = h.L.lang || 'int', o = h.L.o, gen1 = o.fam === 'gen1', T = (HOLD[o.fam] || {})[lang]; if (!T) return null;
  const runs = RUNS[o.fam][lang], own = h.live ? p => { for (const s of runs) if (p >= s[0] && p < s[1]) return h.d[h.b + s[2] + p - s[0]]; return undefined; } : h.L.backup ? h.A : p => h.d[h.b + p];
  const bits = p => { let n = 0; for (let i = 0; i < Math.ceil(o.dex / 8); i++) for (let b = h.A(p + i); b; b >>= 1) n += b & 1; return n; }, num = (p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + own(p + i); return v; };
  const bcd = (p, n) => { let v = 0; for (let i = 0; i < n; i++) { const b = own(p + i); if (b >> 4 > 9 || (b & 15) > 9) return null; v = v * 100 + (b >> 4) * 10 + (b & 15); } return v; };      // a cheat can leave what is no number
  let ram = h.live ? null : p => h.d[h.b - (h.spare ? 0x5200 : 0) + p];
  if (h.live) for (const {d} of images) { const s = d && findSram(d).out.find(s => s.L.o === o && (s.L.lang || 'int') === lang && Array.from({length: T.len}, (_, i) => i).every(i => (s.L.backup ? s.A(T.name + i) : s.d[s.b + T.name + i]) === own(T.name + i)) && s.A(o.id) === h.A(o.id) && s.A(o.id + 1) === h.A(o.id + 1)); if (s) { ram = p => s.d[s.b - (s.spare ? 0x5200 : 0) + p]; break; } }
  const sel = own(T.cur), cur = sel & 127, boxes = [];
  for (let i = 0; i < T.boxes; i++) {
    const used = i === cur, get = used && gen1 && h.live ? own : ram; if (!get || !used && gen1 && !(sel & 128)) continue;      // before the first change of boxes Gen 1 has nothing in the others, not even zeros
    const l = monsAt(get, used ? T.act : (i < T.per ? 0x4000 : 0x6000) + T.step * (i % T.per), T, gen1, false); if (l && l.length) boxes.push([i + 1, T.called ? lettersOf(own, T.called + i * 9, 8, lang === 'jp') : '', l]);
  }
  const known = v => v === undefined || Number.isNaN(v) ? null : v;
  return {v: 1, n: lettersOf(own, T.name, T.len - 1, lang === 'jp'), t: q.time, b: q.badges, s: bits(o.seen), c: bits(o.own), m: known(gen1 ? bcd(T.money, 3) : num(T.money, 3)), o: known(gen1 ? bcd(T.coins, 2) : num(T.coins, 2)), w: q.pos ? q.pos[0] : null, f: h.live ? 1 : 0, z: T.cap, p: monsAt(own, T.party, T, gen1, true) || [], x: boxes};
}

/* ---------- the way in ---------- */
const SAY = {
  none: 'No Red, Green, Blue, Yellow, Gold, Silver or Crystal save found', empty: 'Empty file', big: 'File too large', broken: 'Damaged save or ROM hack', cut: 'Incomplete save, end missing',
  archive: 'Unpack 7z and RAR first', locked: 'Zip has a password', rom: 'Game file, not a save', pack: 'Damaged compressed file', png: 'No savestate in this picture',
};
function read(d, fname = '') {
  const no = why => ({saves: [], error: SAY[why] || SAY.pack}); if (!d.length) return no('empty'); if (d.length > MAX) return no('big');
  const imgs = [], saves = [], ids = new Set(), saw = {};
  try { unpack(d, fname, imgs, {n: MAX}); } catch (e) { if (!(e instanceof Bad)) throw e; return no(e.message); }
  for (const img of imgs) {
    if (img.bad) { saw.pack = true; continue; }
    const b = img.d; if (b.length > 0x150 && u32(b, 0x104) === 0x6666edce && u32(b, 0x108) === 0x0b000dcc) { saw.rom = true; continue; }
    if (b.length < 0x1000) continue;
    let hits = findLive(b); if (!hits.length) { const s = findSram(b); hits = s.out; if (s.broken) saw.broken = true; }
    if (!hits.length && short(b)) saw.cut = true;
    for (const h of hits) {
      const q = describe(h, img, fname); q.holds = () => holds(h, q, [img, ...imgs]); const key = [q.games, q.name, q.id, q.time, q.own.length, q.seen.length, finger(h)].join('|');
      if (!ids.has(key)) { ids.add(key); saves.push(q); }   // the same save twice: mirrored dumps, padded files
    }
  }
  return saves.length ? {saves, error: null} : no(['broken', 'cut', 'pack', 'rom'].find(k => saw[k]) || 'none');
}
/* cut off before the checksum, but it starts like a save: Gen 2's mark, or a Gen 1 name */
function short(b) {
  if (b.length >= 0x3524) return false; if (b[0x2008] === 99 && b.length < 0x2D6C) return true;
  let e = 0; while (e < 11 && b[0x2598 + e] !== 0x50) { const c = b[0x2598 + e]; if (c === undefined || !latin(c) && !kana(c)) return false; e++; }
  return e > 0 && e < 8;
}
function finger(h) { const o = h.L.o; let s = 0; for (let i = 0; i < (o.fam === 'gen1' ? 320 : 256); i++) s = Math.imul(s, 31) + h.A(o.ev + i) | 0; return s; }

/* the keys to check for one save. T: that view's part of saves.json */
function keys(save, T) {
  const yes = q => { const h = /^b(\d+)(>?)=(\d+)$/.exec(q); if (!h) return save.has(q); const b = save.byte(+h[1]); return h[2] ? b >= +h[3] : b === +h[3]; };
  const out = T.k.filter(k => save.has(k) && (T.need[k] || []).every(yes));
  if (save.hof) out.push(...T.hof);
  for (const [k, l] of Object.entries(T.is || {})) if (l.every(yes)) out.push(k);
  if (T.lab) out.push(...save.revived(T.lab));
  for (const [k, l] of Object.entries(T.or || {})) if (l.some(q => save.has(q)) && !out.includes(k)) out.push(k);      // the open door proves its key
  for (const [k, q] of Object.entries(T.no || {})) if (!save.has(q)) out.push(k);      // on from the start of the game, cleared by the event
  for (const n of save.seen) out.push('seen' + n); for (const n of save.own) out.push('own' + n);
  return out;
}
root.shinxSave = {MAX, read, keys, SAY, inflate, lzo};
})(typeof globalThis !== 'undefined' ? globalThis : self);
