// Firefox: how long the frames of a drag and of a zoom take, before and after. Needs playwright with its Firefox (npx playwright install firefox).
//   BEFORE=folder node tests/foxtime.js [GAME] [ROUNDS]      BEFORE: the site to compare with, AFTER: default this one. GAME: crystal. ROUNDS: 3, each site has a new browser in each, by turns
//   SIZE=1920x1080 DPR=1   HZ=200: as on delta's screen   HEADED=1: a window, needs a display, and on most machines the only way to the graphics chip
//   ACCEL=1: canvases on the chip (or what stands in for it) also where Firefox would not do so by itself   GPUMADE=1: our pictures are made there too, without willReadFrequently   PREFS='{"name": value}': others, as in about:config   OUT=file.json
// Two times of each frame: work, all its requestAnimationFrame callbacks together (what delta's profile shows: 4.7 / 20 / 30 ms), and gap, from one frame to the next. Then how long drawImage had in it, and how many copies came from canvases and from pictures. Last the memory of all processes of that Firefox, and how far both look the same at rest.
const fs = require('fs'), path = require('path'), pw = require('playwright'), {ok, done} = require('./lib_ok.js'), L = require('./lib.js'), E = process.env, [game = 'crystal', rounds = '3'] = process.argv.slice(2);
const here = path.resolve(E.AFTER || path.join(__dirname, '../site')), [W, H] = (E.SIZE || '1920x1080').split('x').map(Number), gen2 = /gold|silver|crystal/.test(game), gen = gen2 ? 'gen2' : 'gen1';
if (!E.BEFORE) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); process.exit(2); }
const prefs = {'privacy.reduceTimerPrecision': false, 'privacy.resistFingerprinting': false, 'layout.frame_rate': +(E.HZ || 200), ...E.ACCEL ? {'gfx.canvas.accelerated': true, 'gfx.canvas.accelerated.force-enabled': true, 'webgl.force-enabled': true, 'gfx.webrender.all': true} : {}, ...JSON.parse(E.PREFS || '{}')};
/* before the page's scripts: a stopwatch around frames and copies */
function watch(gpu) {
  const real = window.requestAnimationFrame.bind(window), T = window.T = {on: false, raf: real, work: new Map(), gaps: [], canvas: 0, picture: 0, copy: 0};
  window.requestAnimationFrame = f => real(t => { if (!T.on) return f(t); const a = performance.now(); try { f(t); } finally { T.work.set(t, (T.work.get(t) || 0) + performance.now() - a); } });
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C) { const d = C.prototype.drawImage; C.prototype.drawImage = function (s, ...a) { if (!T.on) return d.call(this, s, ...a); const t = performance.now(); d.call(this, s, ...a); T.copy += performance.now() - t; if (window.ImageBitmap && s instanceof ImageBitmap) T.picture++; else T.canvas++; }; }
  if (gpu && window.OffscreenCanvas) { const g = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (t, o) { return g.call(this, t, o ? {...o, willReadFrequently: false} : o); }; }
}
/* hands, in the page */
function hands() {
  const v = region, raf = () => new Promise(f => T.raf(f)), wait = n => new Promise(f => setTimeout(f, n)); T.calm = async () => { const t = performance.now(); for (let n = 0; n < 8 && performance.now() - t < 8000;) { await raf(); n = kanto.idle ? n + 1 : 0; } await wait(1200); };
  const m = G.list.find(m => m.out && m.n === (GEN2 ? 'Goldenrod City' : 'Saffron City')) || G.list.find(m => m.out);
  T.at = async k => { v.stop(); v.easing = null; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); await T.calm(); };
  const from = () => { T.work = new Map(); T.gaps = []; T.canvas = T.picture = T.copy = 0; T.on = true; }, to = () => { T.on = false; return {work: [...T.work.values()], gaps: T.gaps, canvas: T.canvas, picture: T.picture, copy: T.copy}; };
  const frames = async go => { let was = await raf(); while (go() !== false) { const t = await raf(); T.gaps.push(t - was); was = t; } }, lasts = (ms, t0 = performance.now()) => () => performance.now() - t0 < ms;
  /* in a circle by the clock, 1400 CSS pixels a second: the same way at any rate of frames */
  T.drag = async (k, ms) => {
    await T.at(k); const b = v.c.getBoundingClientRect(), X = v.w / 2, Y = v.h / 2, R = Math.min(X, Y) * .8, f = (t, a) => v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: b.left + X + R * Math.cos(a), clientY: b.top + Y + R * Math.sin(a)}));
    f('pointerdown', 0); from(); const t0 = performance.now(); await frames(() => { const t = performance.now() - t0; f('pointermove', t * 1.4 / R); return t < ms; }); const r = to(); f('pointercancel', 0); return r;
  };
  T.zoom = async (k, how, way) => {
    await T.at(k); from(); const b = v.c.getBoundingClientRect(); if (how === 'button') v.button(way > 0 ? 'in' : 'out'); else v.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: -120 * way, ctrlKey: true, clientX: b.left + v.w * .4, clientY: b.top + v.h * .5}));
    await frames(lasts(1000)); return to();
  };
  T.rest = async k => { await T.at(k); from(); await frames(lasts(3000)); return to(); };
}
/* all processes of that browser, MB, what they share counted once */
function memory(pid) {
  try {
    const up = {}, read = (p, f) => { try { return fs.readFileSync(`/proc/${p}/${f}`, 'utf8'); } catch (e) { return ''; } }; let n = 0;
    for (const p of fs.readdirSync('/proc').filter(p => /^\d+$/.test(p))) up[p] = read(p, 'stat').replace(/^.*\) \S /s, '').split(' ')[0];
    for (const p in up) { let q = p; while (q && q !== '0' && q !== String(pid)) q = up[q]; if (q === String(pid)) n += +(/^Pss:\s+(\d+)/m.exec(read(p, 'smaps_rollup')) || [0, 0])[1]; } return Math.round(n / 1024);
  } catch (e) { return 0; }
}
/* in the page: how many pixels of two pictures of the screen differ by more than 3 of 255 */
async function apart(l) {
  const [p, q] = await Promise.all(l.map(async t => { const i = new Image(); i.src = 'data:image/png;base64,' + t; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
  let n = 0, most = 0; for (let k = 0; k < p.length; k += 4) { const d = Math.max(Math.abs(p[k] - q[k]), Math.abs(p[k + 1] - q[k + 1]), Math.abs(p[k + 2] - q[k + 2])); if (d > 3) n++; most = Math.max(most, d); } return {percent: +(n * 400 / p.length).toFixed(3), most};
}
const PHASES = [...[.25, .5, 1, 2].map(k => [`drag at ${k}`, 'drag', k, 2500]), ...[['wheel', .5, 1], ['wheel', 1, -1], ['wheel', .5, -1], ['wheel', .25, 1], ['button', .5, 1], ['button', 1, -1], ['button', .5, -1]].map(([how, k, way]) => [`${how} ${way > 0 ? 'in' : 'out'} from ${k}`, 'zoom', k, how, way]), ['at rest at 1', 'rest', 1]];
(async () => {
  const sum = {}, mem = {before: [], after: []}, shots = {}, errors = []; let chip = '', version = '', same = [];
  for (let i = 0; i < +rounds; i++) for (const who of i % 2 ? ['after', 'before'] : ['before', 'after']) {
    const srv = await pw.firefox.launchServer({headless: !E.HEADED, firefoxUserPrefs: prefs}); E.BROWSER_WS = srv.wsEndpoint(); const s = await L.start('firefox', false, 1, 'index.html', +(E.DPR || 1), who === 'before' ? path.resolve(E.BEFORE) : here, true), p = s.page; version = s.br.version();
    await p.setViewportSize({width: W, height: H}); await p.addInitScript(`(${watch})(${!!E.GPUMADE}); try { localStorage.setItem('${gen2 ? 'gen2' : 'kanto'}.ver', '${game}'); } catch (e) {}`);
    await p.goto(s.url.replace('index.html', gen + '/index.html')); await p.waitForFunction(g => window.kanto && kanto.game && kanto.game.game === g && kanto.idle, game); await p.evaluate(() => { if (typeof closeBubble === 'function') closeBubble(); }); await p.evaluate(hands);
    chip = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : 'no WebGL'; });
    for (const [name, what, ...a] of PHASES) { const r = await p.evaluate(([w, a]) => T[w](...a), [what, a]), all = sum[name] ||= {}, q = all[who] ||= {work: [], gaps: [], canvas: 0, picture: 0, copy: 0}; for (const k in r) if (Array.isArray(r[k])) q[k].push(...r[k]); else q[k] += r[k]; }
    mem[who].push(memory(srv.process().pid));
    if (!i) { const l = shots[who] = []; await p.evaluate(() => { kanto.hold(0); }); for (const k of [.25, .5, 1]) { await p.evaluate(k => T.at(k), k); l.push((await p.screenshot()).toString('base64')); } if (who === 'after') for (let j = 0; j < 3; j++) same.push(await p.evaluate(apart, [shots.before[j], l[j]])); }
    errors.push(...s.errors.map(e => who + ': ' + e)); await s.end(); await srv.close(); console.log(`  round ${i + 1}, ${who} done`);
  }
  const at = (l, f) => l.length ? +l.sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * f))].toFixed(1) : 0, three = l => [.5, .9, .99].map(f => at(l, f)), row = l => l.map(n => n.toFixed(1).padStart(5)).join(' '), out = {};
  console.log(`\nFirefox ${version}, ${chip}, ${W}x${H} at ${E.DPR || 1}x, ${game}, ${JSON.stringify(prefs)}\n${''.padEnd(28)}work ms             gap ms             drawImage   copies a frame\n${''.padEnd(28)}  50%   90%   99%     50%   90%   99%  ms a frame   canvas  picture`);
  for (const [name] of PHASES) { out[name] = {}; for (const who of ['before', 'after']) { const q = sum[name][who], n = q.work.length || 1, r = out[name][who] = {frames: q.work.length, work: three(q.work), gap: three(q.gaps), copy: +(q.copy / n).toFixed(2), canvas: +(q.canvas / n).toFixed(1), picture: +(q.picture / n).toFixed(1)}; console.log(`${(who === 'before' ? name : '').padEnd(20)} ${who.padEnd(6)} ${row(r.work)}   ${row(r.gap)} ${r.copy.toFixed(2).padStart(10)} ${String(r.canvas).padStart(9)} ${String(r.picture).padStart(8)}`); } }
  console.log(`memory of all processes, MB: before ${mem.before.join(' ')}, after ${mem.after.join(' ')}\n`); if (E.OUT) fs.writeFileSync(E.OUT, JSON.stringify({version, chip, prefs, out, mem, same}));
  const drags = PHASES.filter(q => q[1] === 'drag').map(q => out[q[0]]), all = who => drags.reduce((n, q) => n + q[who].work[1], 0);
  ok(drags.every(q => q.after.canvas < 1 && q.after.picture > 1), 'in a drag next to nothing is copied from a canvas any more', drags.map(q => [q.before.canvas, q.after.canvas])); ok(all('after') < all('before'), `a slow frame (90%) of each of the four drags, together: ${all('before').toFixed(1)} ms before, ${all('after').toFixed(1)} after`);
  ok(same.length === 3 && same.every(q => q.percent < 1), 'the same picture at rest, but for soft edges', same); ok(!errors.length, 'no script errors', errors.slice(0, 4)); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
