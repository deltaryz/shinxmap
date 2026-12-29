// FireRed and LeafGreen without a browser: the page's own drawing code gives every pixel of a picture made from the ROM by another program, at every step from 1:1 down to 1/16, and the parts of the page agree with each other.
// node tests/gen3_pixels.js OVERWORLD.png SAFFRON.png HASHES.json      the whole overworld with its edge of 4 tiles (any background), the whole of Saffron City, 66 x 55 tiles, and what tests/gen3_rom.py wrote: a hash of every map
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto'), {page} = require('./page.js'), {ok, done} = require('./lib_ok.js');
if (process.argv.length < 5) { console.error('node tests/gen3_pixels.js OVERWORLD.png SAFFRON.png HASHES.json'); process.exit(2); }

/* 8 bit RGB without interlacing, as Pillow writes it. One number per pixel, as on a canvas */
function png(file) {
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts = []; if (b[24] !== 8 || b[25] !== 2 || b[28]) throw new Error(file + ': not a plain RGB picture');
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o); if (b.toString('latin1', o + 4, o + 8) === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + n)); o += n + 12; }
  const d = zlib.inflateSync(Buffer.concat(parts)), row = w * 3, px = new Uint32Array(w * h); let up = new Uint8Array(row), now = new Uint8Array(row);
  for (let y = 0, o = 0; y < h; y++) {
    const f = d[o++]; for (let i = 0; i < row; i++) { const a = i > 2 ? now[i - 3] : 0, u = up[i], c = i > 2 ? up[i - 3] : 0, p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); now[i] = d[o++] + [0, a, u, a + u >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]; }
    for (let x = 0; x < w; x++) px[y * w + x] = (0xff000000 | now[x * 3 + 2] << 16 | now[x * 3 + 1] << 8 | now[x * 3]) >>> 0; [up, now] = [now, up];
  }
  return {w, h, px};
}
/* shrunk as the page has to: each pixel the rounded average of a square, 0 where the square is background */
function shrink({w, h, px}, level, back) {
  const f = 1 << level, W = w >> level, H = h >> level, out = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, l = 0, none = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const c = px[(y * f + j) * w + x * f + i]; none += c === back; r += c & 255; g += c >> 8 & 255; l += c >> 16 & 255; } const n = f * f, q = v => Math.floor((v + n / 2) / n); out[y * W + x] = none === n ? 0 : (0xff000000 | q(l) << 16 | q(g) << 8 | q(r)) >>> 0; }
  return {w: W, h: H, px: out};
}
/* a canvas that really holds pixels, for what the drawing code does: whole pictures and parts of them, never scaled */
function canvas(w = 0, h = 0) {
  const c = {px: new Uint32Array(w * h), get width() { return w; }, set width(v) { w = v; c.px = new Uint32Array(w * h); }, get height() { return h; }, set height(v) { h = v; c.px = new Uint32Array(w * h); }}, ctx = {canvas: c, imageSmoothingEnabled: false};
  const lay = (from, row, sx, sy, W, H, x, y) => { for (let j = Math.max(0, -y); j < H && y + j < h; j++) for (let i = Math.max(0, -x); i < W && x + i < w; i++) { const v = from[(sy + j) * row + sx + i]; if (v >>> 24) c.px[(y + j) * w + x + i] = v; } };
  ctx.createImageData = (W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)});
  ctx.putImageData = (img, x, y, sx = 0, sy = 0, W = img.width, H = img.height) => lay(new Uint32Array(img.data.buffer), img.width, sx, sy, W, H, x + sx, y + sy);
  ctx.drawImage = (img, ...a) => { const [sx, sy, sw, sh, x, y, W, H] = a.length === 8 ? a : [0, 0, img.width, img.height, ...a]; if (sw !== W || sh !== H) throw new Error(`scaled: ${a}`); lay(img.px, img.width, sx, sy, W, H, x, y); };
  ctx.fillRect = (x, y, W, H) => { for (let j = Math.max(0, y); j < Math.min(h, y + H); j++) for (let i = Math.max(0, x); i < Math.min(w, x + W); i++) c.px[j * w + i] = 0xff00ff00; };      // the outlines and frames: any color of their own will do
  c.getContext = () => ctx; return c;
}

const p = page('gen3/frlg'), run = p.run, [want, city] = process.argv.slice(2, 4).map(png); p.box({canvas});
run(`document.createElement = () => canvas(); G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered'); setMode(); opts.inside = false; layRegion(false)`);
const list = JSON.parse(run(`JSON.stringify(region.maps.map(m => ({id: m.id, c: m.c, n: m.n, rx: m.rx, ry: m.ry, pw: m.pw, ph: m.ph, slug: slug(m)})))`)), whole = run('G.list.find(m => m.part).id');
ok(list.length === 71 && run('region.W') === want.w && run('region.H') === want.h, '71 maps, and the overworld is as large as the picture', [list.length, run('region.W'), run('region.H')]);

/* view.ground() for one window after the other, as while panning; back: what the picture has where no map is */
function compare(view, pic, k, back) {
  let bad = 0, drawn = 0, first = null; const size = 900;
  p.box({view: run(view)}); for (let y = 0; y < pic.h; y += size) for (let x = 0; x < pic.w; x += size) {
    const c = canvas(Math.min(size, pic.w - x), Math.min(size, pic.h - y)); p.box({ctx: c.getContext(), at: [x / k, y / k, c.width / k, c.height / k]}); run(`Object.assign(view, {x: at[0], y: at[1], s: ${k}, d: 1, w: at[2] * ${k}, h: at[3] * ${k}}); view.ground(ctx, ${k}, levelOf(${k})); trimChunks()`);
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const got = c.px[j * c.width + i], w = pic.px[(y + j) * pic.w + x + i]; drawn += got !== 0; if (got !== (w === back ? 0 : w)) { bad++; first = first || [x + i, y + j, got.toString(16), w.toString(16)]; } }
  }
  return {bad, drawn, first};
}
const back = want.px[0], area = list.reduce((a, m) => a + m.pw * m.ph, 0); ok(want.w * want.h - want.px.reduce((a, v) => a + (v === back), 0) === area, 'the background color of the picture is nowhere on a map');
for (const level of [0, 1, 2, 3, 4]) { const r = compare('region', level ? shrink(want, level, back) : want, 1 / (1 << level), level ? 0 : back); ok(!r.bad && r.drawn === area / 4 ** level, `overworld at 1:${1 << level}, every pixel`, r); }
run(`local.maps = [G.maps[${whole}]]; local.W = local.maps[0].pw; local.H = local.maps[0].ph`);
ok(run('local.W') === city.w && run('local.H') === city.h, 'the open Saffron City is the whole one', [city.w, city.h]);
for (const level of [0, 1, 2, 3, 4]) { const r = compare('local', level ? shrink(city, level, -1) : city, 1 / (1 << level), -1); ok(!r.bad && r.drawn === city.w * city.h / 4 ** level, `  at 1:${1 << level}, every pixel`, r); }
const part = list.find(m => m.c === 'SAFFRON_CITY'); let off = 0; for (let y = 0; y < part.ph; y++) for (let x = 0; x < part.pw; x++) off += want.px[(part.ry + y) * want.w + part.rx + x] !== city.px[(y + 7 * 16) * city.w + x + 10 * 16]; ok(!off, 'the part on the overworld begins at tile 10, 7 of the whole one');

/* what a tap finds and opens */
run('Object.assign(region, {x: 0, y: 0, s: 1, w: region.W, h: region.H}); region.pts.clear()');
const wrong = list.filter(m => { p.box({q: [m.rx + m.pw / 2, m.ry + m.ph / 2]}); run('{ const h = region.hit(q[0], q[1], true); openMap(h.area.id, null, true, h.spot); }'); return run('cur.c') !== m.c || run('cur.n') !== m.n || run('local.maps[0] === cur') !== true; }).map(m => m.n);
ok(!wrong.length, 'a tap on the middle of each map opens that map', wrong); run(`openMap(${part.id}, null, true)`); ok(run('cur.pw') === 1056 && run('cur.ph') === 880 && run("$('find').hidden") === false, 'Saffron City opens whole and can be shown on the overworld');
ok(new Set(list.map(m => m.slug)).size === 71 && list.every(m => run(`location.hash = '#${m.slug}'; fromHash().c`) === m.c), 'each map has a link of its own');

/* the options are those of the whole site: what this page switches off stays on for the others */
const OPTS = 'shinxmap.v1.options', all = {on: true, hide: true, roam: true, layers: true, id: {gold: 7}, merge: ['gold', 'silver'], vig: true}; p.kept.clear(); p.kept.set(OPTS, JSON.stringify(all)); run('opts = readOpts()');
ok(!run('opts.on || opts.all || opts.roam'), 'tracker, layers and roamers are off here'); run('setOpt({vig: false})');
const {lines, labels, names, rooms, vig, world, details, hd, small, ...rest} = JSON.parse(p.kept.get(OPTS)), {vig: _, ...before} = all; ok(vig === false && JSON.stringify(rest) === JSON.stringify(before), 'and changing an option here keeps what the other pages have stored', p.kept.get(OPTS));
/* every map, open: at full size against the hash of a picture made from the ROM by another program, then each step against the full size shrunk */
{ const want = JSON.parse(fs.readFileSync(process.argv[4])), ids = JSON.parse(run('JSON.stringify(G.list.map(m => [m.id, m.c]))')), wrong = []; let all = 0;
  const same = run(`G.list.filter(m => m.looks).map(m => m.id)`), hit = {};      // maps with two states: one of the two is the bare layout of the ROM, and gen3_states.js has both
  for (const [id, c, again] of [...ids.map(q => [...q, false]), ...ids.filter(q => same.includes(q[0])).map(q => [...q, true])]) {
    if (again) { run(`openMap(${id}, null, true); $('altBtn').onclick()`); }
    run(`local.maps = [G.maps[${id}]]; local.W = local.maps[0].pw; local.H = local.maps[0].ph`); const W = run('local.W'), H = run('local.H'); let one;
    for (const level of [0, 1, 2, 3, 4]) {
      if (!level) {
        const to = canvas(W, H); p.box({view: run('local'), ctx: to.getContext(), at: [W, H]}); run('Object.assign(view, {x: 0, y: 0, s: 1, d: 1, w: at[0], h: at[1]}); view.ground(ctx, 1, 0); trimChunks()'); one = {w: W, h: H, px: to.px.map(v => v >>> 0)};
        const rgb = Buffer.alloc(W * H * 3); to.px.forEach((v, i) => { rgb[i * 3] = v; rgb[i * 3 + 1] = v >> 8; rgb[i * 3 + 2] = v >> 16; }); const right = crypto.createHash('sha256').update(rgb).digest('hex') === want[c]; if (same.includes(id)) hit[c] = (hit[c] || 0) + right; else if (!right) wrong.push(c); all += W * H;
      } else { const r = compare('local', shrink(one, level, -1), 1 / (1 << level), -1); if (r.bad) wrong.push(`${c} 1:${1 << level}`); }
    }
  }
  for (const [c, n] of Object.entries(hit)) if (!n) wrong.push(c + ': neither state');
  run(`localStorage.removeItem('shinxmap.v1.alt.frlg')`);
  ok(!wrong.length && ids.length === Object.keys(want).length, `all ${ids.length} maps, open, every pixel at every step`, wrong.length ? wrong : all + ' pixels at 1:1'); }
/* the interiors on the overworld: the two smallest steps, one canvas for all of them, against each room drawn alone. A frame or an outline covers nothing of a room */
{ run('layRegion(true)'); let bad = [], n = 0; for (const level of [3, 4]) { const all = run(`world(${level}, true)`), rooms = JSON.parse(run('JSON.stringify(region.maps.filter(m => !m.out).map(m => [m.id, m.rx - region.X0, m.ry - region.Y0]))'));
    for (const [id, x, y] of rooms) { run(`local.maps = [G.maps[${id}]]`); const one = run(`chunk(G.maps[${id}], ${level}, 0, 0)`), W = one.width, H = one.height; n++; for (let j = 0, on = true; on && j < H; j++) for (let i = 0; i < W; i++) if (all.px[((y >> level) + j) * all.width + (x >> level) + i] !== one.px[j * W + i]) { bad.push([id, level]); on = false; break; } } }
  ok(!bad.length && n === 2 * 340, 'the 340 interiors with a place are on the overworld as they are open', bad.slice(0, 5)); ok(run('region.maps.length') === 411, '  and 411 maps in all', run('region.maps.length')); run('opts.inside = false; layRegion(false)'); }
run(`store.set('ver', 'x'); store.set('pal', 'x')`); ok([...p.kept.keys()].join() === OPTS, 'nothing else is stored', [...p.kept.keys()]);
done();
