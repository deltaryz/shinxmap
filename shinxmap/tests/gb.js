// A Game Boy processor, as small as it gets, and what the ROMs' own code does to the moving tiles with it: the independent reading for anim.js. No timing, no picture: memory only.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), ROOT = path.join(__dirname, '../..');
const FILES = {red: 'pokemon_red.gb', blue: 'pokemon_blue.gb', yellow: 'pokemon_yellow.gb', gold: 'gsc/pokemon_gold.gbc', silver: 'gsc/pokemon_silver.gbc', crystal: 'gsc/pokemon_crystal.gbc'};
class GB {
  constructor(game) {
    this.rom = fs.readFileSync(path.join(ROOT, FILES[game])); this.sym = {};      // Blue is laid out like Red as far as this goes; run() stops on anything else
    for (const l of zlib.gunzipSync(fs.readFileSync(path.join(__dirname, `../sym/${game === 'blue' ? 'red' : game}.sym.gz`))).toString().split('\n')) { const h = l.match(/^([0-9a-f]+):([0-9a-f]{4}) (\S+)/); if (h) this.sym[h[3]] = [parseInt(h[1], 16), parseInt(h[2], 16)]; }
    this.mem = new Uint8Array(65536); this.wram = Array.from({length: 8}, () => new Uint8Array(4096)); this.bank = 1; this.wb = 1; this.colors = []; this.r = new Uint8Array(8); this.f = {z: 0, n: 0, h: 0, c: 0};      // r: b c d e h l - a
  }
  rd(a) { return a < 0x4000 ? this.rom[a] : a < 0x8000 ? this.rom[this.bank * 0x4000 + a - 0x4000] : a >= 0xd000 && a < 0xe000 ? this.wram[this.wb][a - 0xd000] : this.mem[a]; }
  wr(a, v) {
    if (a < 0x8000) { if (a >= 0x2000 && a < 0x4000) this.bank = v || 1; return; }
    if (a >= 0xd000 && a < 0xe000) { this.wram[this.wb][a - 0xd000] = v; return; }
    if (a === 0xff70) this.wb = v & 7 || 1;
    if (a === 0xff69) { this.colors.push([this.mem[0xff68] & 63, v]); if (this.mem[0xff68] & 128) this.mem[0xff68] = 128 | this.mem[0xff68] + 1 & 63; return; }      // a byte of a background color
    this.mem[a] = v;
  }
  put(name, v, i = 0) { const [b, a] = this.sym[name]; if (a >= 0xd000 && a < 0xe000) this.wram[b || 1][a - 0xd000 + i] = v; else this.mem[a + i] = v; }
  w(a) { return this.rd(a) | this.rd(a + 1) << 8; }
  p16(i) { return this.r[i * 2] << 8 | this.r[i * 2 + 1]; }
  s16(i, v) { this.r[i * 2] = v >> 8; this.r[i * 2 + 1] = v; }
  get(i) { return i === 6 ? this.rd(this.p16(2)) : this.r[i]; }
  set(i, v) { if (i === 6) this.wr(this.p16(2), v & 255); else this.r[i] = v; }
  push(v) { this.sp = this.sp - 2 & 65535; this.wr(this.sp, v & 255); this.wr(this.sp + 1, v >> 8); }
  pop() { const v = this.w(this.sp); this.sp = this.sp + 2 & 65535; return v; }
  alu(op, v) {
    const a = this.r[7], f = this.f, c = f.c; let q;
    if (op < 2) { q = a + v + (op ? c : 0); f.h = +((a & 15) + (v & 15) + (op ? c : 0) > 15); f.c = +(q > 255); f.n = 0; }
    else if (op === 2 || op === 3 || op === 7) { q = a - v - (op === 3 ? c : 0); f.h = +((a & 15) - (v & 15) - (op === 3 ? c : 0) < 0); f.c = +(q < 0); f.n = 1; }
    else { q = op === 4 ? a & v : op === 5 ? a ^ v : a | v; f.h = +(op === 4); f.c = f.n = 0; }
    f.z = +!(q & 255); if (op !== 7) this.r[7] = q;
  }
  rot(op, v) { const f = this.f, c = f.c; let q; f.n = f.h = 0; if (op === 0) { q = v << 1 | v >> 7; f.c = v >> 7; } else if (op === 1) { q = v >> 1 | v << 7; f.c = v & 1; } else if (op === 2) { q = v << 1 | c; f.c = v >> 7; } else if (op === 3) { q = v >> 1 | c << 7; f.c = v & 1; } else if (op === 4) { q = v << 1; f.c = v >> 7; } else if (op === 5) { q = v >> 1 | v & 128; f.c = v & 1; } else if (op === 6) { q = v << 4 | v >> 4; f.c = 0; } else { q = v >> 1; f.c = v & 1; } q &= 255; f.z = +!q; return q; }
  /* runs a routine until it returns */
  run(name, regs = {}) {
    const [bank, at] = this.sym[name]; if (at >= 0x4000) this.bank = bank; this.sp = 0xcfe0; for (const [k, v] of Object.entries(regs)) k === 'a' ? this.r[7] = v : this.s16({bc: 0, de: 1, hl: 2}[k], v); this.push(0xfffe); this.pc = at;      // the stack where neither game keeps anything of this
    for (let n = 0; this.pc !== 0xfffe; n++) { if (n > 2e6) throw new Error(name + ' does not end'); this.one(); }
  }
  one() {
    const f = this.f, r = this.r, imm = () => this.rd(this.pc++), imm16 = () => { const v = this.w(this.pc); this.pc += 2; return v; }, o = imm(), x = o >> 6, y = o >> 3 & 7, z = o & 7, cond = i => [!f.z, !!f.z, !f.c, !!f.c][i], rel = ok => { const d = imm() << 24 >> 24; if (ok) this.pc += d; };
    if (x === 1 && o !== 0x76) return this.set(y, this.get(z)); if (x === 2) return this.alu(y, this.get(z));
    if (x === 0) switch (z) {
      case 0: if (y === 0) return; if (y === 1) { const a = imm16(); this.wr(a, this.sp & 255); return this.wr(a + 1, this.sp >> 8); } if (y === 3) return rel(true); if (y > 3) return rel(cond(y - 4)); break;
      case 1: if (y & 1) { const v = y === 7 ? this.sp : this.p16(y >> 1), q = this.p16(2) + v; f.n = 0; f.h = +((this.p16(2) & 4095) + (v & 4095) > 4095); f.c = +(q > 65535); return this.s16(2, q & 65535); } { const v = imm16(); if (y === 6) this.sp = v; else this.s16(y >> 1, v); return; }
      case 2: { const a = y < 4 ? this.p16(y >> 1) : this.p16(2); if (y & 1) r[7] = this.rd(a); else this.wr(a, r[7]); if (y > 3) this.s16(2, a + (y < 6 ? 1 : -1) & 65535); return; }
      case 3: { const d = y & 1 ? -1 : 1; if (y > 5) this.sp = this.sp + d & 65535; else this.s16(y >> 1, this.p16(y >> 1) + d & 65535); return; }
      case 4: { const v = this.get(y) + 1 & 255; this.set(y, v); f.z = +!v; f.n = 0; f.h = +!(v & 15); return; }
      case 5: { const v = this.get(y) - 1 & 255; this.set(y, v); f.z = +!v; f.n = 1; f.h = +((v & 15) === 15); return; }
      case 6: return this.set(y, imm());
      case 7: if (y < 4) { r[7] = this.rot(y, r[7]); f.z = 0; return; } if (y === 5) { r[7] = ~r[7]; f.n = f.h = 1; return; } if (y > 5) { f.c = y === 6 ? 1 : f.c ^ 1; f.n = f.h = 0; return; } break;
    }
    if (x === 3) {
      if (z === 6) return this.alu(y, imm()); if (o === 0xc3) { this.pc = imm16(); return; } if (o === 0xe9) { this.pc = this.p16(2); return; } if (o === 0xc9) { this.pc = this.pop(); return; } if (o === 0xcd) { const a = imm16(); this.push(this.pc); this.pc = a; return; }
      if (o === 0xcb) { const q = imm(), i = q & 7, b = q >> 3 & 7, v = this.get(i); if (q < 64) return this.set(i, this.rot(b, v)); if (q < 128) { f.z = +!(v >> b & 1); f.n = 0; f.h = 1; return; } return this.set(i, q < 192 ? v & ~(1 << b) : v | 1 << b); }
      if (z === 0 && y < 4) { if (cond(y)) this.pc = this.pop(); return; } if (z === 2 && y < 4) { const a = imm16(); if (cond(y)) this.pc = a; return; } if (z === 4 && y < 4) { const a = imm16(); if (cond(y)) { this.push(this.pc); this.pc = a; } return; }
      if (z === 1 && !(y & 1)) { const v = this.pop(); if (y < 6) this.s16(y >> 1, v); else { r[7] = v >> 8; f.z = v >> 7 & 1; f.n = v >> 6 & 1; f.h = v >> 5 & 1; f.c = v >> 4 & 1; } return; } if (z === 5 && !(y & 1)) return this.push(y < 6 ? this.p16(y >> 1) : r[7] << 8 | f.z << 7 | f.n << 6 | f.h << 5 | f.c << 4);
      if (z === 7) { this.push(this.pc); this.pc = y * 8; return; }
      switch (o) { case 0xe0: return this.wr(0xff00 + imm(), r[7]); case 0xf0: r[7] = this.rd(0xff00 + imm()); return; case 0xe2: return this.wr(0xff00 + r[1], r[7]); case 0xf2: r[7] = this.rd(0xff00 + r[1]); return; case 0xea: return this.wr(imm16(), r[7]); case 0xfa: r[7] = this.rd(imm16()); return;
        case 0xf8: { const d = imm(), s = this.sp; f.z = f.n = 0; f.h = +((s & 15) + (d & 15) > 15); f.c = +((s & 255) + d > 255); return this.s16(2, s + (d << 24 >> 24) & 65535); } case 0xf9: this.sp = this.p16(2); return; case 0xf3: case 0xfb: return; }
    }
    throw new Error(`opcode ${o.toString(16)} at ${this.pc.toString(16)}`);
  }
}
/* What the game itself shows: {still: the tiles as they are loaded, n: [states] from frame 1 on: {t: {tile: hex}, c: color of the palette 3 that stands in for its color 0}}. cgb: on a Game Boy Color */
const hex = (m, a, n = 16) => Buffer.from(m.subarray(a, a + n)).toString('hex');
exports.play = (game, tileset, cgb, frames) => {
  const g = new GB(game), g2 = /gold|silver|crystal/.test(game), S = g.sym, V = 0x9000, [tb, ta] = S.Tilesets, out = []; let color = 0;
  const all = () => { const t = {}; for (let i = 0; i < 128; i++) t[i] = hex(g.mem, V + i * 16); return t; };
  if (!g2) {
    const head = Array.from({length: 12}, (_, i) => g.rom[tb * 0x4000 + ta - 0x4000 + tileset * 12 + i]), gfx = head[0] * 0x4000 + (head[3] | head[4] << 8) - 0x4000;
    g.mem.set(g.rom.subarray(gfx, gfx + 0x600), V); g.put('hTileAnimations', head[11]); g.mem[0xff44] = 0x91;      // in the vertical blank
  } else {
    const head = Array.from({length: 15}, (_, i) => g.rom[tb * 0x4000 + ta - 0x4000 + tileset * 15 + i]);
    g.bank = head[0]; g.run('Decompress', {hl: head[1] | head[2] << 8, de: 0x8000}); g.mem.copyWithin(V, 0x8000, 0x8600);      // the first $60 tiles; the others lie in bank 1, which the lists never touch
    g.put('wTilesetAnim', head[9]); g.put('wTilesetAnim', head[10], 1); g.put('hCGB', cgb ? 1 : 0); g.mem[0xff47] = 0xe4;
    for (let i = 0; i < 64; i++) g.put('wBGPals1', i, i);      // every color its own number, to see which one is taken
    g.put('wTimeOfDayPalset', 0xaa);                          // night in every hour: what Flash makes of a dark cave (blind_lighting off)
  }
  const still = all();
  for (let f = 1; f <= frames; f++) {
    g.colors = []; if (g2) { g.r.fill(0); g.run('_AnimateTileset'); } else g.run('UpdateMovingBgTiles');
    for (const [at, v] of g.colors) { if (at !== 24 && at !== 25) throw new Error('another color changes: ' + at); if (at === 24) { if (v < 24 || v > 28) throw new Error('not of this palette'); color = (v - 24) / 2; } }
    out.push({t: all(), c: color});
  }
  return {still, out};
};
/* The same without ROMs, which are in no repository: anim_rom.json.gz is what play() gave for every tileset, written by `node tests/gb.js write` (`check` compares it with the ROMs).
   {pics: [tiles], runs: {"game tileset cgb": {still: [number of the picture], n: [[frame, color, [tile, picture]...]], frames}}}; from: a run that is the same */
const KEPT = path.join(__dirname, 'anim_rom.json.gz'), HEAD = {gen1: {rb: ['red', 'blue'], y: ['yellow']}, gen2: {gs: ['gold', 'silver'], c: ['crystal']}}; let kept = null;
exports.GB = GB; exports.FILES = HEAD; exports.roms = () => Object.values(FILES).every(f => fs.existsSync(path.join(ROOT, f)));
function record() {
  const pics = new Map(), runs = {}, seen = {}, no = h => { if (!pics.has(h)) pics.set(h, pics.size); return pics.get(h); };
  for (const [gen, files] of Object.entries(HEAD)) for (const [f, games] of Object.entries(files)) {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, `../site/${gen}/data/${f}.json`)));
    for (const game of games) for (const t of new Set(Object.keys(d.tilesets).map(k => parseInt(k)))) for (const cgb of gen === 'gen1' ? [0] : [0, 1]) {
      const frames = 2 * (d.an[t] ? d.an[t].n : 168) + 9, {still, out} = exports.play(game, t, !!cgb, frames), n = []; let was = still, c = 0;
      out.forEach((q, i) => { const l = Object.keys(q.t).filter(k => q.t[k] !== was[k]).map(k => [+k, no(q.t[k])]); if (l.length || q.c !== c) n.push([i + 1, q.c, ...l]); was = q.t; c = q.c; });
      const r = {frames, still: Object.values(still).map(no), n}, sig = JSON.stringify(r), key = `${game} ${t} ${cgb}`; runs[key] = seen[sig] ? {from: seen[sig]} : r; seen[sig] = seen[sig] || key;
    }
  }
  return {pics: [...pics.keys()], runs};
}
exports.replay = (game, t, cgb) => {
  kept = kept || JSON.parse(zlib.gunzipSync(fs.readFileSync(KEPT))); let r = kept.runs[`${game} ${t} ${+cgb}`]; if (r.from) r = kept.runs[r.from]; const still = Object.fromEntries(r.still.map((q, i) => [i, kept.pics[q]])), out = []; let now = {t: still, c: 0}, j = 0;
  for (let i = 1; i <= r.frames; i++) { if (j < r.n.length && r.n[j][0] === i) { const [, c, ...l] = r.n[j++]; now = {t: {...now.t, ...Object.fromEntries(l.map(([k, q]) => [k, kept.pics[q]]))}, c}; } out.push(now); } return {still, out};
};
if (require.main === module) { const d = JSON.stringify(record()); if (process.argv[2] === 'write') { fs.writeFileSync(KEPT, zlib.gzipSync(d, {level: 9})); console.log(fs.statSync(KEPT).size, 'bytes'); } else { const good = d === zlib.gunzipSync(fs.readFileSync(KEPT)).toString(); console.log(good ? 'PASS anim_rom.json.gz is what the ROMs do' : 'FAIL anim_rom.json.gz is not what the ROMs do'); process.exit(good ? 0 : 1); } }
