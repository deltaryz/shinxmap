// FireRed and LeafGreen: the moving tiles as the page's own code draws them, and the place for sprites between the layers, against pictures tests/gen3_anim.py made from the ROM's video memory. No browser.
// python3 tests/gen3_anim.py ROM POKEFIRERED OUT; node tests/gen3_anim.js OUT [pixels|steps|cost]      all of it, some minutes, or one part. pixels: every picture against the ROM; steps: steps on screen, sprites, switches; cost: what a step paints and what it keeps in memory
const fs = require('fs'), {page, context} = require('./page.js'), {ok, done} = require('./lib_ok.js'), [OUT, only] = process.argv.slice(2);
if (!OUT) { console.error('node tests/gen3_anim.js OUT [pixels|steps|cost]'); process.exit(2); }
const R = JSON.parse(fs.readFileSync(OUT + '.json')), raw = fs.readFileSync(OUT + '.bin'), pics = new Uint32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), CELL = 16, CHUNK = 512;

/* a canvas that holds pixels: whole numbers of pixels, scaled by the nearest one, one rectangle as a clip. Lines and text leave nothing; rectangles have one color of their own */
const work = {copies: 0, px: 0, over: 0}, views = [], side = img => views.some(v => v.aside && v.aside.canvas === img);      // over: what lies over a moving tile is copied back from a second canvas
function canvas(w = 0, h = 0) {
  const c = {dots: new Uint32Array(w * h), className: '', style: {}, setAttribute() {}, get width() { return w; }, set width(v) { w = v; c.dots = new Uint32Array(w * h); }, get height() { return h; }, set height(v) { h = v; c.dots = new Uint32Array(w * h); }}, ctx = context(c), saved = []; let m = [1, 0, 0], clip = null, rect = null;
  const put = (x, y, W, H, color, img) => {                      // color(i, j): of a pixel of the target rectangle
    const X = Math.round(x * m[0] + m[1]), Y = Math.round(y * m[0] + m[2]), X1 = Math.round((x + W) * m[0] + m[1]), Y1 = Math.round((y + H) * m[0] + m[2]), [a, b, e, f] = clip || [0, 0, w, h], x0 = Math.max(X, a, 0), y0 = Math.max(Y, b, 0), x1 = Math.min(X1, e, w), y1 = Math.min(Y1, f, h);
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const v = color((i + .5 - X) / (X1 - X), (j + .5 - Y) / (Y1 - Y)), al = v >>> 24; if (al === 255) c.dots[j * w + i] = v; else if (al) { const u = c.dots[j * w + i], q = s => Math.round(((v >>> s & 255) * al + (u >>> s & 255) * (255 - al)) / 255); c.dots[j * w + i] = (0xff000000 | q(16) << 16 | q(8) << 8 | q(0)) >>> 0; } }
    if (c.window && x1 > x0 && y1 > y0) { side(img) ? work.over++ : work.copies++; work.px += (x1 - x0) * (y1 - y0); }
  };
  Object.assign(ctx, {setTransform: (a, b, c, d, e, f) => { m = [a, e, f]; }, save() { saved.push([m, clip]); }, restore() { [m, clip] = saved.pop(); }, translate(x, y) { m = [m[0], m[1] + x * m[0], m[2] + y * m[0]]; }, scale(k) { m = [m[0] * k, m[1], m[2]]; }, rotate() {}, clearRect() {}, setLineDash() {}, fill() {}, stroke() {}, strokeRect() {}, fillText() {}, strokeText() {}, beginPath() { rect = null; }, rect(...a) { rect = a; }, roundRect() {}, clip() { clip = rect && [rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]]; },
    createLinearGradient: () => ({addColorStop() {}}), fillRect(x, y, W, H) { put(x, y, W, H, () => 0xff00ff00); }, drawImage(img, ...a) { const [sx, sy, sw, sh, x, y, W, H] = a.length === 8 ? a : [0, 0, img.width, img.height, a[0], a[1], a[2] ?? img.width, a[3] ?? img.height];
      if (img.solid && m[0] === 1 && sw === W && sh === H && !clip) { const X = Math.round(x + m[1]), Y = Math.round(y + m[2]), i0 = Math.max(0, -X), i1 = Math.min(W, w - X), j1 = Math.min(H, h - Y), j0 = Math.max(0, -Y); if (i1 <= i0 || j1 <= j0) return; for (let j = j0; j < j1; j++) { const s = (sy + j) * img.width + sx; c.dots.set(img.dots.subarray(s + i0, s + i1), (Y + j) * w + X + i0); } if (c.window) { side(img) ? work.over++ : work.copies++; work.px += (i1 - i0) * (j1 - j0); } return; }      // the same, faster
      put(x, y, W, H, (u, v) => img.dots[(sy + Math.floor(v * sh)) * img.width + sx + Math.floor(u * sw)], img); },
    createImageData: (W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)}), getImageData: (x, y, W, H) => { const d = new Uint32Array(W * H); for (let j = 0; j < H; j++) d.set(c.dots.subarray((y + j) * w + x, (y + j) * w + x + W), j * W); return {width: W, height: H, data: new Uint8ClampedArray(d.buffer)}; },
    putImageData(img, x, y, sx = 0, sy = 0, W = img.width, H = img.height) { const s = new Uint32Array(img.data.buffer); for (let j = 0; j < H && y + sy + j < h; j++) c.dots.set(s.subarray((sy + j) * img.width + sx, (sy + j) * img.width + sx + Math.min(W, w - x - sx)), (y + sy + j) * w + x + sx); }});
  c.getContext = (_, o) => { if (o && o.alpha === false) c.solid = true; return ctx; }; return c;
}
const p = page('gen3/frlg'), run = p.run; p.box({canvas});
run(`document.createElement = () => canvas(); G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered'); setMode(); opts.inside = true; layRegion(true); opts.world = opts.details = true`);
const list = run('G.list'), byC = Object.fromEntries(list.map(m => [m.c, m])), page_ = {motion: run('motion'), moving: run('movingChunk'), chunk: run('chunk'), trim: run('trimChunks')}, region = run('region'), local = run('local'), beats = run('beats'), opts = run('opts');
views.push(region, local);
const hold = (v, W, H, d = 1) => { v.c = canvas(W, H); v.c.window = true; v.ctx = v.c.getContext('2d'); v.w = W / d; v.h = H / d; v.d = d; v.aside = v.small = v.spare = undefined; };
const open = m => { local.maps = [m]; run('cur = local.maps[0]'); Object.assign(local, {X0: 0, Y0: 0, W: m.pw, H: m.ph, hover: null, press: null}); local.o.hidden = null; }, shut = () => { run('cur = null'); };
const at = (l, f) => { let i = 0; while (i + 1 < l.length && l[i + 1][0] <= f) i++; return l[i][1]; }, same = (a, b) => { if (a.length !== b.length) return -2; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };

const does = part => !only || only === part;
if (does('pixels') || does('steps')) {
  /* ---------- 1: which maps move, and when. The frames of the ROM's code against turn() ---------- */
  if (does('pixels')) { const moves = new Set(R.moves), wrong = []; let turns = 0; for (const m of list) for (const level of [0, 4]) {
    const M = page_.motion(m, level); if (!!M !== moves.has(m.c)) { wrong.push([m.n, !!M]); continue; } if (!M) continue;
    const B = R.blocks[R.pair[m.c]], used = [...new Set(m.blk.map(v => v & 1023))].filter(b => B[b]), change = new Set(used.flatMap(b => B[b][2].slice(1).map(q => q[0])));
    for (let f = 1; f < R.frames; f++) if (f % M.K.n && M.turn(f) !== M.turn(f - 1) !== change.has(f)) { wrong.push([m.n, f]); break; }      // where a round begins again a step may paint nothing
    turns += change.size; }
    ok(!wrong.length, `${moves.size} maps move and ${list.length - moves.size} do not, each in exactly the frames in which it does in the ROM`, wrong.length ? wrong.slice(0, 5) : turns + ' changes in ' + R.frames + ' frames'); }

  /* ---------- 2: pixels ---------- */
  /* a map as the ROM shows it in this frame: blocks that move from the pictures, the others from the still picture, which gen3_pixels.js compares with the ROM */
  const still = new Map(), want = (m, f) => {
    let s = still.get(m); if (!s) { const W = m.pw, px = new Uint32Array(W * m.ph); for (let cy = 0; cy * CHUNK < m.ph; cy++) for (let cx = 0; cx * CHUNK < W; cx++) { const c = page_.chunk(m, 0, cx, cy); for (let y = 0; y < c.height; y++) px.set(c.dots.subarray(y * c.width, (y + 1) * c.width), (cy * CHUNK + y) * W + cx * CHUNK); } still.clear(); still.set(m, s = {px, now: new Map(), out: px.slice()}); }
    const B = R.blocks[R.pair[m.c]]; for (let i = 0; i < m.blk.length; i++) { const q = B[m.blk[i] & 1023]; if (!q) continue; const k = at(q[2], f); if (s.now.get(i) === k) continue; s.now.set(i, k); const from = (q[0] + k) * 256, x = i % m.w * 16, y = (i / m.w | 0) * 16; for (let j = 0; j < 16; j++) s.out.set(pics.subarray(from + j * 16, from + j * 16 + 16), (y + j) * m.pw + x); }
    return s.out;
  };
  const shrink = (px, w, h, level) => { const f = 1 << level, W = w >> level, H = h >> level, out = new Uint32Array(W * H), half = f * f >> 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const c = px[(y * f + j) * w + x * f + i]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; } out[y * W + x] = (0xff000000 | (b + half) >> 2 * level << 16 | (g + half) >> 2 * level << 8 | (r + half) >> 2 * level) >>> 0; } return out; };
  const differs = (m, level, f, px) => { const M = page_.motion(m, level), W = m.pw >> level; for (let cy = 0; (cy * CHUNK << level) < m.ph; cy++) for (let cx = 0; (cx * CHUNK << level) < m.pw; cx++) { const c = page_.moving(m, M, level, cx, cy, f); for (let y = 0; y < c.height; y++) for (let x = 0, a = y * c.width, b = (cy * CHUNK + y) * W + cx * CHUNK; x < c.width; x++) if (c.dots[a + x] !== px[b + x]) return [m.n, level, f, cx * CHUNK + x, cy * CHUNK + y]; } return null; };
  if (does('pixels')) { const bad = [], pairs = {}, names = []; let frames = 0, n = 0; for (const c of R.moves) (pairs[R.pair[c]] = pairs[R.pair[c]] || []).push(byC[c]);
    for (const [key, l] of Object.entries(pairs)) {       // few and small maps that together have every moving block of the pair
      const left = new Set(Object.keys(R.blocks[key]).map(Number)), has = new Map(l.map(m => [m, new Set(m.blk.map(v => v & 1023))]));
      while (left.size) {
        const m = l.map(m => [[...has.get(m)].filter(b => left.has(b)).length / (m.w * m.h) ** .5, m]).sort((a, b) => b[0] - a[0])[0][1]; has.get(m).forEach(b => left.delete(b)); names.push(m.n);
        const M = page_.motion(m, 0), used = [...has.get(m)].filter(b => R.blocks[key][b]), when = [...new Set(used.flatMap(b => R.blocks[key][b][2].map(q => q[0])))].filter(f => f <= M.K.n + 64).sort((a, b) => a - b);
        for (const f of when) { const d = differs(m, 0, f, want(m, f)); frames++; n += m.pw * m.ph; if (d) { bad.push(d); break; } } page_.trim();
      }
    }
    ok(!bad.length && Object.keys(pairs).length === 23, `every moving block of ${Object.keys(pairs).length} pairs of tilesets on ${names.length} maps, each step of a whole round one after the other, every pixel`, bad.length ? bad.slice(0, 4) : `${frames} pictures, ${n} pixels`); }
  if (does('pixels')) { const bad = []; let n = 0; for (const c of R.moves) { const m = byC[c]; for (const f of [1, 2, 8, 97, 411, 1283, 0]) { const px = want(m, f); for (const level of [0, 1, 2, 3, 4]) { const d = differs(m, level, f, level ? shrink(px, m.pw, m.ph, level) : px); n++; if (d) bad.push(d); } } page_.trim(); }
    ok(!bad.length, `all ${R.moves.length} maps that move, at 1:1 to 1:16, in 7 frames in any order, back to the still picture`, bad.length ? bad.slice(0, 4) : n + ' pictures'); }

  if (does('steps')) {
  /* ---------- 3: a step on screen is the same as the frame painted whole, also under marks, frames and sprites ---------- */
  const steps = (v, title, d, sprites) => { const bad = []; let some = 0; for (const f of [1, 2, 8, 9, 16, 17, 18, 24, 32, 33, 34, 40, 639, 640, 641, 642, 700, 1290]) { v.q = false; if (f === 1) { beats.held = 700; v.draw(0); }
      const was = v.c.dots.slice(); beats.held = f; v.q = false; work.copies = work.px = 0; v.patch(f, v.s * v.d); const got = v.c.dots.slice(); v.draw(0); const i = same(got, v.c.dots); if (i >= 0) bad.push([f, i % v.c.width, i / v.c.width | 0]); some += same(was, got) >= 0; } beats.held = null; ok(!bad.length && some > 4, title, bad.length ? bad.slice(0, 4) : `${some} of 18 steps change something`); };
  const look = (v, m, x, y, s) => Object.assign(v, {s: s / v.d, x: (v === region ? m.rx : 0) + x, y: (v === region ? m.ry : 0) + y, fitted: false, stale: false, still: null, ring: null, pulse: null});
  shut(); region.hover = region.press = null; opts.lines = true; const verm = region.maps.find(m => m.c === 'VERMILION_CITY');
  for (const [d, s] of [[1, 1], [1, 2], [1.5, 3], [3, 3]]) { hold(region, 563, 900, d); look(region, verm, 100, 200, s); steps(region, `overworld at ${s}:1, ${d} canvas pixels to a CSS pixel: a step gives the picture painted whole`); }
  for (const [c, s] of [['ROUTE21_NORTH', 1], ['VERMILION_CITY', 2], ['CELADON_CITY', 1], ['ONE_ISLAND_KINDLE_ROAD_EMBER_SPA', 1]]) { hold(local, 563, 700, 1.5); const m = byC[c]; open(m); look(local, m, -8, -8, s); steps(local, `${m.n}, open, at ${s}:1: the same`); }

  /* ---------- 4: sprites between the layers ---------- */
  const over = (m, X, Y, f) => {                            // does the ROM draw the upper layer over a sprite at this pixel of the map? The still tiles
    const b = m.blk[(Y >> 4) * m.w + (X >> 4)] & 1023, bits = R.over[R.pair[m.c]][b]; return !!bits && !!(parseInt(bits.substr((Y & 15) * 4 + (X & 8 ? 2 : 0), 2), 16) >> 7 - (X & 7) & 1); };
  const RED = 0xff0000ff, dummy = (x, y, h = 16, high = false) => ({x: x * 16, y: y * 16, w: 16, h, high, px: new Uint32Array(16 * h).fill(RED)}), box = (v, m, q, k) => { const x0 = (v === region ? m.rx : 0) + q.x - v.x, y0 = (v === region ? m.ry : 0) + q.y - v.y; return [Math.round(x0 * k), Math.round(y0 * k)]; };
  const between = run('G.between'); let found = {};
  { /* on every map: the first blocks a sprite is partly behind, and one beside with nothing above */
    const bad = []; let part = 0, free = 0, whole = 0, n = 0; opts.lines = false;
    for (const m of list) { const l = [], w = m.w; let a = 0, b = 0; for (let i = 0; i < m.blk.length && (a < 6 || b < 2); i++) { const x = i % w, y = i / w | 0; let c = 0; for (let j = 0; j < 256; j++) c += over(m, x * 16 + (j & 15), y * 16 + (j >> 4)); if (c ? a < 6 : b < 2) { l.push(dummy(x, y)); c ? a++ : b++; c === 256 ? whole++ : c ? part++ : free++; if (c && c < 256 && !found[m.c]) found[m.c] = [x, y]; } }
      if (l.length) l.push({...l[0], high: true}); m.m.length && 0;
      for (const q of l) { between.clear(); between.set(m.id, [q]); open(m); const marks = m.m; m.m = []; hold(local, 48, 48, 1); look(local, m, q.x - 16, q.y - 16, 1); beats.held = 0; local.q = false; local.draw(0); between.clear(); const got = local.c.dots.slice(); local.draw(0); m.m = marks; n++;
        for (let i = 0; i < 48 * 48; i++) { const x = i % 48 - 16, y = (i / 48 | 0) - 16, inn = x >= 0 && y >= 0 && x < 16 && y < 16, w = inn && (q.high || !over(m, q.x + x, q.y + y)) ? RED : local.c.dots[i]; if (got[i] !== w) { bad.push([m.n, q.x >> 4, q.y >> 4, x, y]); break; } } } }
    ok(!bad.length && part > 500 && free > 500, 'a dummy sprite under the upper layer shows just where the ROM lets it, beside it whole, and `high` whole everywhere', bad.length ? bad.slice(0, 4) : `${n} places on ${list.length} maps: ${part} partly covered, ${whole} wholly, ${free} free`); }
  { /* a tree top and the ground beside it, on the overworld at 1:1 to 3:1, a person of 16 x 32 half under a tree */
    const m = region.maps.find(m => m.c === 'VERMILION_CITY'), whole = byC.VERMILION_CITY; let trees = []; for (let y = 1; y < m.h; y++) for (let x = 0; x < m.w; x++) { let up = 0, low = 0; for (let j = 0; j < 256; j++) { up += over(whole, x * 16 + (j & 15), y * 16 - 16 + (j >> 4)); low += over(whole, x * 16 + (j & 15), y * 16 + (j >> 4)); } if (up > 60 && up < 250 && !low) trees.push([x, y]); }
    const [x, y] = trees[0], q = dummy(x, y - 1, 32), bad = []; shut(); region.maps.forEach(m => { m.was = m.m; m.m = []; });
    for (const k of [1, 2, 3]) { hold(region, 300, 300, 1); look(region, m, q.x - 40, q.y - 40, k); beats.held = 0; between.clear(); region.q = false; region.draw(0); const bare = region.c.dots.slice(); between.set(m.id, [q]); region.draw(0); const [X, Y] = box(region, m, q, k); let red = 0;
      for (let j = 0; j < 32 * k; j++) for (let i = 0; i < 16 * k; i++) { const c = over(whole, q.x + (i / k | 0), q.y + (j / k | 0)), at = (Y + j) * 300 + X + i, w = c ? bare[at] : RED; red += !c; if (region.c.dots[at] !== w) { bad.push([k, i, j]); break; } } if (!red || red === 512 * k * k) bad.push([k, red]); }
    ok(!bad.length && trees.length > 3, 'someone 32 pixels tall with his head behind a roof or tree top of Vermilion City, on the overworld at 1:1, 2:1 and 3:1', bad.length ? bad.slice(0, 4) : [x, y]); region.maps.forEach(m => { m.m = m.was; }); }
  { /* over water, half in the water, and under steam: a step gives the picture painted whole */
    opts.lines = true; const sea = [], B = R.blocks[R.pair.VERMILION_CITY]; verm.blk.forEach((v, i) => { if (B[v & 1023]) sea.push(i); }); between.clear(); between.set(verm.id, sea.filter((_, i) => i % 7 === 0).map(i => ({...dummy(i % verm.w, i / verm.w | 0), px: new Uint32Array(256).map((_, j) => (j + (j >> 4)) % 3 ? RED : 0)}))); shut();
    for (const k of [1, 2]) { hold(region, 563, 900, 1); look(region, verm, 100, 250, k); steps(region, `sprites on the water of Vermilion City, overworld at ${k}:1: a step gives the picture painted whole`); }
    const m = byC.MT_EMBER_RUBY_PATH_B3F, S = R.over[R.pair[m.c]], hot = R.blocks[R.pair[m.c]], l = []; m.blk.forEach((v, i) => { if (hot[v & 1023] && S[v & 1023] !== undefined) l.push(dummy(i % m.w, i / m.w | 0)); }); between.clear(); between.set(m.id, l); open(m); hold(local, m.pw, Math.min(m.ph, 900), 1); look(local, m, 0, 0, 1); steps(local, `${l.length} sprites under the steam of ${m.n}: the same`);
    beats.held = 40; local.q = false; local.draw(0); const a = local.c.dots.slice(); beats.held = 56; local.draw(0); ok(l.length > 5 && same(a, local.c.dots) >= 0, '  and the steam moves in front of them'); between.clear(); beats.held = null; }

  /* ---------- 5: switches, reduced motion, a hidden tab ---------- */
  { const m = byC.ROUTE21_NORTH, R1 = region.maps.find(q => q.c === 'ROUTE21_NORTH'), calm = run('calm'), doc = run('document'), both = () => [region.moving(), local.moving()].join(); beats.held = null; hold(region, 563, 900, 1); look(region, R1, 0, 0, 1); hold(local, 563, 700, 1); open(m); look(local, m, 0, 0, 1);
    ok(both() === 'true,true', 'both switches on: both views move'); opts.world = false; const a = both(); opts.world = true; opts.details = false; const b = both(); opts.details = true; ok(a === 'false,true' && b === 'true,false', '  each switch stops its own view', [a, b]);
    calm.matches = true; ok(both() === 'false,false', '  reduced motion stops both'); const shot = v => { v.q = false; v.draw(1e6); return v.c.dots.slice(); }, quiet = shot(local); calm.matches = false; beats.held = 0; const zero = shot(local); beats.held = null; opts.details = false; const off = shot(local); opts.details = true; ok(same(quiet, zero) < 0 && same(off, zero) < 0, '  and what stands still then is the still picture');
    local.mv = true; const open1 = local.running(); doc.hidden = true; const hid = local.running(); doc.hidden = false; ok(open1 && !hid, 'nothing runs in a hidden tab'); shut(); region.mv = true; const on = region.running(); look(region, R1, 0, 0, .5); ok(on && !region.moving() && !region.running(), 'the overworld stands still below 1:1, as in Gen 1 and 2'); }
}
}

/* ---------- 6: what it costs ---------- */
if (does('cost')) { console.log('\ncopies and pixels per step on the window, by what changes (copies of moving pieces + of what lies over them); memory of canvases. Before: no steps at all');
  const mb = n => (n * 4 / 1048576).toFixed(1) + ' MB', chunksPx = () => run('chunkPx'), clear = () => { run('for (const [k, c] of chunks) { c.width = c.height = 0; } chunks.clear(); chunkPx = 0'); };
  const names = {1: 'water', 2: 'flowers', 8: 'sand'}, line = (v, title) => {
    const F = [[8, 7], [17, 16], [18, 17]], out = []; for (const [f, was] of F) { beats.held = was + 640; v.q = false; v.draw(0); work.copies = work.px = work.over = 0; beats.held = f + 640; v.patch(f + 640, v.s * v.d); out.push([work.copies, work.px, work.over]); }
    clear(); v.aside = undefined; beats.held = 0; v.draw(0); const still = chunksPx(); clear(); beats.held = 704; v.draw(0); beats.held = 705; v.patch(705, v.s * v.d); let sheet = 0; for (const [k, c] of run('chunks')) if (k.startsWith('sheet')) sheet += c.width * c.height; const all = chunksPx(), size = v.c.width * v.c.height, T = 59.7275, rate = [T / 8, T / 16, T / 16], avg = out.reduce((a, q, i) => a + q[1] * rate[i], 0);
    console.log(`${title}\n    ${out.map(([c, px, o], i) => `${['sand', 'water', 'flowers'][i]} ${c}+${o} copies ${(px / 1000).toFixed(1)}k px (${(px / size * 100).toFixed(1)}%)`).join(', ')}; ${(avg / 1e6).toFixed(2)}M px a second\n    canvases ${mb(still)} -> ${mb(all)}, of it sheets ${mb(sheet)}, second window canvas ${v.aside ? mb(v.aside.canvas.width * v.aside.canvas.height) : 'none'}`); };
  const worst = (v, k, W, H) => { let best = [-1]; for (const m of region.maps.filter(m => m.out)) { const M = page_.motion(m, 0); if (!M) continue; let n = 0; for (const l of M.squares.values()) n += l.length; if (n / (m.w * m.h) * Math.min(m.pw * m.ph, W * H) > best[0]) best = [n / (m.w * m.h) * Math.min(m.pw * m.ph, W * H), m]; } return best[1]; };
  shut(); opts.lines = true; opts.inside = true; for (const [W, H, d, who] of [[563, 1218, 1.5, 'iPhone 12 mini'], [1125, 2436, 3, 'iPhone 12 mini, retina'], [1920, 1080, 1, 'computer']]) {
    hold(region, W, H, d); for (const c of ['VERMILION_CITY', 'ROUTE21_NORTH']) for (const s of [1, 2, 3]) { const m = region.maps.find(q => q.c === c); Object.assign(region, {s: s / d, x: m.rx + m.pw / 2 - W / s / 2, y: m.ry + m.ph / 2 - H / s / 2}); line(region, `${who} ${W}x${H}, overworld ${m.n} ${s}:1`); }
  }
  { const g = page('gen2'); g.box({canvas}); g.run('document.createElement = () => canvas()'); g.load('crystal'); g.run('setScheme("gbc", true); opts.inside = true; layRegion(true); opts.world = true; opts.lines = true'); const v = g.run('region'), b = g.run('beats'); views.push(v);      // the yardstick: Gen 2 by the same code
    for (const s of [1, 2, 3]) { hold(v, 563, 1218, 1.5); const m = v.maps.find(m => m.n === 'Route 41'), M = g.run('motion')(m, 0), most = [0, 0, 0]; Object.assign(v, {s: s / 1.5, x: m.rx + m.pw / 2 - 563 / s / 2, y: m.ry + m.ph / 2 - 1218 / s / 2}); b.held = 1; v.q = false; v.draw(0); let px = 0, steps = 0; for (let f = 2; f <= M.K.n + 1; f++) { work.copies = work.px = work.over = 0; b.held = f; v.patch(f, v.s * v.d); if (work.px) steps++; px += work.px; if (work.px > most[1]) most.splice(0, 3, work.copies, work.px, work.over); }
      console.log(`for comparison, Gen 2, iPhone 12 mini 563x1218, overworld Route 41 ${s}:1\n    the largest step ${most[0]}+${most[2]} copies ${(most[1] / 1000).toFixed(1)}k px, ${(steps * 59.7275 / M.K.n).toFixed(1)} steps and ${(px * 59.7275 / M.K.n / 1e6).toFixed(2)}M px a second`); } }
  for (const s of [.5, .25, .125, .0625]) { hold(region, 563, 1218, 1.5); Object.assign(region, {s: s / 1.5, x: 0, y: 0}); beats.held = 700; clear(); region.q = false; region.draw(0); console.log(`overworld 1:${1 / s}: ${region.moving() || region.on.length ? 'MOVES' : 'stands still, 0 copies, nothing more in memory'}`); }
  const big = list.filter(m => page_.motion(m, 0)).sort((a, b) => b.w * b.h - a.w * a.h)[0]; open(big); for (const [W, H, d, who] of [[563, 900, 1.5, 'iPhone 12 mini'], [1920, 980, 1, 'computer']]) { hold(local, W, H, d); for (const s of [.5, 1, 2]) { Object.assign(local, {s: s / d, x: big.pw / 2 - W / s / 2, y: big.ph / 2 - H / s / 2}); line(local, `${who}, largest map that moves, ${big.n} ${big.w}x${big.h}, open, ${s >= 1 ? s + ':1' : '1:' + 1 / s}`); } } shut();
  { clear(); const t0 = performance.now(); let kinds = 0, bytes = 0, px = 0, most = 0; const p2 = page('gen3/frlg'); p2.box({canvas}); p2.run(`document.createElement = () => canvas(); G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered')`); const kindsOf = p2.run('kindsOf'), sheet = p2.run('tileSheet'), times = [], seen = new Set();
    for (const m of p2.run('G.list')) { if (seen.has(m.t.join())) continue; seen.add(m.t.join()); const t = performance.now(), K = kindsOf(m, 1); if (!K) continue; const t1 = performance.now(), c = sheet(m, K, 0), t2 = performance.now(); times.push([t1 - t, t2 - t1]); kinds += K.list.length; for (const q of K.list) bytes += q.pictures.length * q.pictures[0].length; px += c.width * c.height; most = Math.max(most, c.width * c.height); }
    const max = i => Math.max(...times.map(q => q[i])).toFixed(1), sum = i => times.reduce((a, q) => a + q[i], 0).toFixed(0); console.log(`all ${times.length} pairs of tilesets that move: ${kinds} kinds of pieces, ${(bytes / 1048576).toFixed(1)} MB of pictures as numbers, sheets ${mb(px)} in all, the largest ${mb(most)}; working out the pieces of one pair takes ${max(0)} ms at most (${sum(0)} in all), its sheet ${max(1)} (${sum(1)}), in Node`); }
}
done();
