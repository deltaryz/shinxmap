// A flight to a known scale (buttons, keys, a jump to a map) places names and things once, for its end: View.castNow() in draw.js.
// node tests/once.js ENGINE DEVICE GAME [OLD_SITE]     ENGINE: chromium | webkit | node (jsdom and @napi-rs/canvas on NODE_PATH, no browser)   DEVICE: phone | desktop   OLD_SITE: a build from before, for the numbers beside it
// In Node a frame is the script and the drawing of Skia without a graphics chip, on this machine: good for before and after, not for a phone. In a browser: late = more than 25 ms after the one before
// SLOWER=4: a slower processor (chromium). SHOTS=folder: frames on the way (node). ONLY=numbers: only the measuring, ONLY=pictures: all but that
const path = require('path'), fs = require('fs'), {spawnSync} = require('child_process'), {ok, done} = require('./lib_ok.js');
const [eng = 'node', dev = 'phone', game = 'red', old] = process.argv.slice(2), here = path.resolve(process.env.SITE || path.join(__dirname, '../site')), slower = process.env.SLOWER || '1';

function kit(steady) {
  /* steady: a clock that goes on by Q.tick ms per frame, however long that takes here, so that a slow machine sees the same frames. 'node' always, 'browser' for the pictures: there the browser's own frames drive it */
  const real = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window); if (steady) { let t = real(), from = t, l = [], id = 0; const go = () => { t += Q.tick; from = real(); const now = l; l = []; for (const [, f] of now) f(t); }; performance.now = () => t + Math.min(Q.tick - 1, real() - from); window.requestAnimationFrame = f => { if (!l.length) steady === 'node' ? setTimeout(go, 1) : realRaf(go); l.push([++id, f]); return id; }; window.cancelAnimationFrame = n => { const q = l.find(q => q[0] === n); if (q) q[1] = () => {}; }; }
  const raf = () => new Promise(f => requestAnimationFrame(f)), Q = window.Q = {tick: 1000 / 60, raf, n: {}, frames: [], on: false}, add = k => { Q.n[k] = (Q.n[k] || 0) + 1; };
  Q.calm = async (more = 0) => { for (let n = 0; n < 4;) { await raf(); n = kanto.idle ? n + 1 : 0; } if (more) { const a = Date.now(); while (Date.now() - a < more) await raf(); } };      // real time: what is prepared at rest waits for timers
  /* how often names are placed, and what stands on the maps is painted, both only for the window itself or a picture for it */
  { const f = placeNames; placeNames = (v, ...a) => { if (Q.on && Q.in && v.w < 1e6) add('names'); return f(v, ...a); }; const g = heldPlaces; heldPlaces = (...a) => { if (Q.on) add('names'); const was = Q.in; Q.in = false; try { return g(...a); } finally { Q.in = was; } }; const h = slideNames; slideNames = (...a) => { if (Q.on && Q.in) add('slides'); return h(...a); }; }
  { const f = regionWork; regionWork = (...a) => { if (Q.on && Q.in) add('things'); return f(...a); }; const g = drawMapOverlay; drawMapOverlay = (v, c) => { if (Q.on && Q.in && !v.dots && !v.used && v.pass !== 'signs') add('things'); return g(v, c); }; const h = ongoing; ongoing = (v, ...a) => { if (Q.on && Q.in && !v.o.region) add('names'); return h(v, ...a); }; }
  { const f = View.prototype.draw; View.prototype.draw = function (...a) { if (!Q.on || this !== Q.v) return f.apply(this, a); Q.in = true; const t = real(); try { f.apply(this, a); } finally { Q.in = false; } if (steady) this.ctx.getImageData(0, 0, 1, 1); Q.frames.push({ms: real() - t, k: this.s * this.d, cast: !!this.cast}); if (Q.shot) Q.shot(this); }; }
  Q.town = i => G.list.filter(m => m.out && isTown(m)).sort((a, b) => b.m.length - a.m.length)[i];
  Q.jump = async (i, k) => { const m = Q.town(i); region.stop(); region.easing = null; region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / region.d); await Q.calm(900); };
  Q.press = async (v, f) => { await Q.calm(700); Q.v = v; Q.n = {}; Q.frames = []; Q.gaps = []; let last = 0, go = true; const tick = t => { if (last) Q.gaps.push(t - last); last = t; if (go) requestAnimationFrame(tick); }; requestAnimationFrame(tick); await raf(); if (steady) { for (const q of v.veils || []) q.ctx.getImageData(0, 0, 1, 1); for (const c of chunks.values()) c.getContext('2d').getImageData(0, 0, 1, 1); for (let i = 0; i < 3; i++) { v.dirty(true); await raf(); v.ctx.getImageData(0, 0, 1, 1); } } Q.on = true; f(); /* Skia draws late: what was asked for before the press is done first */ await Q.calm(); Q.on = go = false; return {n: Q.n, frames: Q.frames, gaps: Q.gaps.slice(0, Q.frames.length + 1)}; };
  Q.pixels = v => v.ctx.getImageData(0, 0, v.c.width, v.c.height).data.slice();
  /* how many pixels at rest differ from the same view placed and painted from nothing */
  Q.fresh = v => { const a = Q.pixels(v); v.slides = v.fades = v.tags = v.landed = null; v.dirty(); v.dropTiles(); v.draw(performance.now()); const b = Q.pixels(v); let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
  Q.moves = [
    ['whole map from 1:2', region, 0, .5, () => region.button('fit')], ['whole map from 2:1', region, 0, 2, () => region.button('fit')], ['+ from 1:2', region, 0, .5, () => region.button('in')], ['- from 1:1', region, 1, 1, () => region.button('out')], ['+ from the whole map', region, -1, 0, () => region.button('in')],
    ['jump to a town from the whole map', region, -1, 0, () => { const m = Q.town(1); region.fly(m.rx + m.pw / 2, m.ry + m.ph / 2, 1); }]];
  Q.before = async i => { const [, , t, k] = Q.moves[i]; if (cur) { closeSheet(); await Q.calm(300); } if (t < 0) { region.stop(); region.farthest(); region.dirty(); await Q.calm(900); } else await Q.jump(t, k); };
  Q.open = async () => { openMap(Q.town(0).id, null, true); await Q.calm(500); local.center(cur.pw / 2, cur.ph / 2, 1 / local.d); await Q.calm(700); };
}
async function page(site, steady = eng === 'node' && 'node') {
  process.env.SITE = site; const argv = process.argv; process.argv = [argv[0], 'prof.js', eng, dev, game, 'zoom', 'plain', slower]; const file = require.resolve('./prof.js'); delete require.cache[file]; const P = require(file), B = await (eng === 'node' ? P.node() : P.browser()), p = await B.open(async () => {}); process.argv = argv;
  const run = (f, a) => p.evaluate(f, a); await run(kit, steady); await run(() => { kanto.hold(0); }); return {run, end: async () => { await p.end?.(); await B.end?.(); }};
}
const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1] || 0;
async function numbers(run) {
  const out = {}, put = (name, r) => { const w = r.frames.map(f => f.ms); out[name] = {names: r.n.names || 0, things: r.n.things || 0, frames: w.length, ms: +w.reduce((a, b) => a + b, 0).toFixed(1), middle: +mid(w).toFixed(2), worst: +Math.max(...w).toFixed(1), ...eng === 'node' ? {'over 16.7': w.filter(q => q > 16.7).length} : {}, ...eng === 'node' ? {} : {late: r.gaps.filter(g => g > 25).length, 'longest gap': +Math.max(...r.gaps).toFixed(1)}}; };
  const n = await run(() => Q.moves.length); for (let i = 0; i < n; i++) for (const again of [1, 0]) { await run(i => Q.before(i), i); const r = await run(i => Q.press(Q.moves[i][1], Q.moves[i][4]), i); if (!again) put(await run(i => Q.moves[i][0], i), r); }
  await run(() => Q.open()); for (const z of ['in', 'out', 'in', 'in', 'fit']) put('open map ' + (z === 'in' ? '+' : z === 'out' ? '-' : 'whole'), await run(z => Q.press(local, () => local.button(z)), z)); return out;
}
(async () => {
  if (process.env.NUMBERS) { const p = await page(here); fs.writeFileSync(process.env.NUMBERS, JSON.stringify(await numbers(p.run))); await p.end(); process.exit(0); }
  const said = `${eng} ${dev} ${game}: `, measure = site => { const f = path.join(require('os').tmpdir(), `once-${process.pid}.json`), r = spawnSync(process.execPath, [__filename, eng, dev, game], {env: {...process.env, SITE: path.resolve(site), NUMBERS: f}, encoding: 'utf8'}); if (!fs.existsSync(f)) throw new Error(r.stdout + r.stderr); const j = JSON.parse(fs.readFileSync(f)); fs.unlinkSync(f); return j; };
  if (process.env.ONLY !== 'pictures') {
  if (old) { console.log(said + 'before'); console.table(measure(old)); } const now = measure(here); console.log(said + 'now'); console.table(now);
  ok(Object.values(now).every(q => q.names <= 1), said + 'names are placed once for each press', Object.fromEntries(Object.entries(now).map(([k, q]) => [k, q.names]))); ok(Object.values(now).every(q => q.things <= 3), said + 'things are painted for the start, the end and the frame at rest, not on the way', Object.fromEntries(Object.entries(now).map(([k, q]) => [k, q.things])));
  }
  if (process.env.ONLY === 'numbers') return done();
  const {run, end} = await page(here, eng === 'node' ? 'node' : 'browser'), shots = process.env.SHOTS;
  const check = async (name, v, f, no) => {
    /* the names of the last frame on the way and those at rest: nothing comes, goes, or moves by more than the picture does */
    const r = await run(`async () => { const v = ${v}, seen = []; const f = View.prototype.castNames; View.prototype.castNames = function (c, x) { f.call(this, c, x); seen.push({s: this.s, x: this.x, y: this.y, names: c.names, things: c.things, l: Object.values(c.last.live).flat().map(q => [String(q.key && q.key.id !== undefined ? q.key.id : q.text || q.l), ...(q.cx !== undefined ? [q.cx, q.cy, q.w] : [(nameBox(q)[0] + nameBox(q)[2]) / 2, (nameBox(q)[1] + nameBox(q)[3]) / 2, nameBox(q)[2] - nameBox(q)[0]]), q.fade]), gone: Object.values(c.last.gone).flat().length}); };
      await Q.press(v, ${f}); View.prototype.castNames = f; const last = seen[seen.length - 1], e = [...(v.fades ? v.fades.by.values() : [])], at = e.map(e => e.q.cx !== undefined ? [e.q.cx, e.q.cy, e.q.w] : [(nameBox(e.q)[0] + nameBox(e.q)[2]) / 2, (nameBox(e.q)[1] + nameBox(e.q)[3]) / 2, nameBox(e.q)[2] - nameBox(e.q)[0]]);
      let far = 0; for (const q of last ? last.l : []) far = Math.max(far, Math.min(1e3, ...at.map(p => Math.hypot(p[0] - q[1], p[1] - q[2]) + Math.abs(p[2] - q[3])))); const edge = e => at[e] && (([x, y, w]) => x + w / 2 < 1.5 || y < 12 || x - w / 2 > v.w - 1.5 || y > v.h - 12)(at[e]); return {frames: seen.length, had: last && last.l.length, left: e.length, rim: at.filter((q, i) => edge(i)).length, gone: last && last.gone, names: last && last.names, things: last && last.things, far: +far.toFixed(2), pale: last ? last.l.filter(q => q[4] < 1).length : 0, wide: Math.max(v.w, v.h), ratio: last ? Math.abs(v.s / last.s - 1) : 0, shift: last ? +(Math.hypot(v.x + v.w / 2 / v.s - last.x - v.w / 2 / last.s, v.y + v.h / 2 / v.s - last.y - v.h / 2 / last.s) * v.s).toFixed(2) : 0, half: e.filter(e => e.a < 1 || e.out || e.old.length).length, fresh: Q.fresh(v), cast: !!v.cast}; }`);
    if (no) return ok(r.frames > 1 && r.frames < 7 && !r.fresh && !r.half && !r.cast, `${said}${name}, ${no} ms a frame: it still ends with everything placed, the same as from nothing`, r);
    ok(r.frames > 5 && r.names === 1 && r.things === 1 && !r.gone && !r.pale && Math.abs(r.had - r.left) <= r.rim && r.far < 1.5 + r.wide * r.ratio && !r.cast, `${said}${name}: the last frame on the way has all names of the rest, full and in their places`, r); ok(!r.fresh, `${said}${name}: at rest the same as placed and painted from nothing`, r.fresh);
  };
  const n = await run(() => Q.moves.length); for (let i = 0; i < n; i++) { await run(i => Q.before(i), i); await check(await run(i => Q.moves[i][0], i), 'region', `Q.moves[${i}][4]`); }
  await run(() => Q.open()); for (const z of ['in', 'in', 'out', 'fit']) await check('open map ' + z, 'local', `() => local.button('${z}')`);
  await run(async () => { closeSheet(); await Q.calm(300); });
  /* a machine that manages 4 or 5 frames for a flight: the names may not all be there in the last of them, at rest they are */
  await run(() => { Q.tick = 100; }); for (let i = 0; i < n; i++) { await run(i => Q.before(i), i); await check(await run(i => Q.moves[i][0], i), 'region', `Q.moves[${i}][4]`, 100); }
  await run(() => Q.open()); for (const z of ['in', 'in', 'out', 'fit']) await check('open map ' + z, 'local', `() => local.button('${z}')`, 100);
  await run(async () => { closeSheet(); await Q.calm(300); Q.tick = 1000 / 60; });
  /* something comes in between */
  const between = {
    'a finger': () => Q.finger('pointerdown', 0, 200, 300), 'two fingers': () => { Q.finger('pointerdown', 0, 150, 300); Q.finger('pointerdown', 1, 250, 300); Q.finger('pointermove', 1, 262, 300); }, 'the wheel': () => { const b = region.c.getBoundingClientRect(); region.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: -120, ctrlKey: true, clientX: b.left + 200, clientY: b.top + 300})); }};
  await run(() => { Q.finger = (t, i, x, y) => { const b = region.c.getBoundingClientRect(); region.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 70 + i, pointerType: 'touch', isPrimary: !i, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: b.left + x, clientY: b.top + y})); }; });
  for (const [name, f] of Object.entries(between)) {
    const r = await run(`async () => { await Q.jump(0, .5); Q.v = region; region.button('fit'); for (let i = 0; i < 6; i++) await Q.raf(); const was = !!region.cast; (${f})(); Q.n = {}; Q.frames = []; Q.on = true; await Q.raf(); await Q.raf(); Q.on = false; const o = {was, cast: !!region.cast, names: Q.n.names || 0, frames: Q.frames.length}; for (const i of [...region.pts.keys()]) Q.finger('pointerup', i - 70, 200, 300); await Q.calm(300); o.fresh = Q.fresh(region); return o; }`);
    ok(r.was && !r.cast && r.names >= 1, `${said}${name} in between: placed for real in the next frame`, r);
  }
  const many = await run(async () => { await Q.jump(0, .5); for (const z of ['in', 'in', 'out', 'out', 'out', 'fit', 'in', 'fit']) { region.button(z); for (let i = 0; i < 7; i++) await Q.raf(); } await Q.calm(300); const a = Q.fresh(region); region.button('fit'); await Q.raf(); await Q.raf(); region.button('in'); for (let i = 0; i < 4; i++) await Q.raf(); region.dirty(); await Q.raf(); await Q.raf(); const cast = !!region.cast; await Q.calm(300); return {a, b: Q.fresh(region), cast, left: !!region.cast}; });
  ok(!many.a && !many.b && many.cast && !many.left, said + 'pressed again before it is there, and changed on the way: at rest as from nothing', many);
  if (shots) {
    const {createCanvas} = require('@napi-rs/canvas'); fs.mkdirSync(shots, {recursive: true});
    for (const i of [1, 5, 2]) { await run(i => Q.before(i), i); const name = (await run(i => Q.moves[i][0], i)).replace(/[^\w+-]+/g, '-'); const l = await run(async i => { const l = [], keep = [1, 3, 5, 7, 9, 12, 16, 22, 99]; let n = 0; Q.shot = v => { n++; if (keep.includes(n)) l.push([n, v.s * v.d, v.c.width, v.c.height, v.ctx.getImageData(0, 0, v.c.width, v.c.height).data]); Q.end = [n, v]; }; await Q.press(Q.moves[i][1], Q.moves[i][4]); Q.shot = null; const v = region; l.push([Q.end[0], v.s * v.d, v.c.width, v.c.height, v.ctx.getImageData(0, 0, v.c.width, v.c.height).data]); Q.kept = l; return l.map(q => q.slice(0, 4)); }, i);
      for (const [nr, [n, k, w, h]] of l.entries()) { let d = ''; for (let at = 0; at < w * h * 4; at += 393216) d += await run(([nr, at]) => { const q = Q.kept[nr][4].subarray(at, at + 393216); let o = ''; for (let i = 0; i < q.length; i += 8190) o += btoa(String.fromCharCode(...q.subarray(i, i + 8190))); return o; }, [nr, at]); const c = createCanvas(w, h), x = c.getContext('2d'), m = x.createImageData(w, h); m.data.set(Buffer.from(d, 'base64')); x.putImageData(m, 0, 0); fs.writeFileSync(path.join(shots, `${game}-${dev}-${name}-${String(n).padStart(2, '0')}.png`), c.toBuffer('image/png')); } }
  }
  await end(); done();
})().catch(e => { console.error(e); process.exit(1); });
