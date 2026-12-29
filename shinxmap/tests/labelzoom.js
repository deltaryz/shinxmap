// The names on the maps in every frame of a zoom or a drag, on a real page: buttons, wheel, pinch, a finger. The rules are in fades.js: crossfades of 160 ms, one size for each zoom step, names of places at the top of their map, the others sliding out from under them; none missing for a frame, none jumping, none to and fro. The same without a browser, with more ways to zoom: loops.js zoom and slide
// The frames come on a clock of their own, whatever the machine does meanwhile: requestAnimationFrame is taken over while filming, the next frame is called as soon as the one before is done and is told that 1/60 s has gone by (PASSES: or 90 ms, a slow phone). The page's own look at the clock (performance.now(), for what it may spend in one frame) goes on by 1/50 ms each time it is asked, so that too runs out at the same point everywhere. So a zoom has the same frames on every machine, and every one of them is judged
// The same setup() without a browser: node tests/loops.js film
// node tests/labelzoom.js webkit|chromium phone|desktop gen1|gen2|gen3/frlg [cost]      (SITE=folder: another build; cost: only the times, nothing can fail. Chromium is slowed down 4 times for it)
const [eng = 'webkit', dev = 'phone', gen = 'gen1', only] = process.argv.slice(2), phone = dev === 'phone', rules = require('./fades.js');
const PLACES = {gen1: ['Celadon City', 'Vermilion City'], gen2: ['Goldenrod City', 'Olivine City'], 'gen3/frlg': ['Celadon City', 'Saffron City']}, WAYS = ['button in', 'button out', 'button out', 'button in', 'wheel in', 'wheel out', 'pinch in', 'pinch out', 'drag'];
const ACROSS = ['button out', 'button in', 'wheel out', 'wheel in', 'pinch out', 'pinch in', 'pinch that trembles'];      // from the step above the borders at 6 and 7 pixels a tile, down and up again; the last one stays at 6 for a while
const PASSES = [[1000 / 60, false], [1000 / 60, true], [90, true]];      // milliseconds from frame to frame; one after the other, or with a rest in which the next names are prepared
const title = (which, name, way, [step, quick]) => `${name}, ${which === 'local' ? 'open' : 'overworld'}, ${way}${quick ? ', one after the other' : ''}${step > 20 ? ', few frames' : ''}: names by the rules in every frame`;
/* few frames are no fault, but the zoom must have been there: another scale at the end, names to follow, and on the way the frames this clock gives the shortest zoom (140 ms). Only a small open map in a large window that is at its last step already, or that a drag cannot move far (room: false), stays as it is */
const good = (r, step) => r.followed > 0 && (r.drag ? !r.room || r.frames > 15 : !r.room || r.zoomed && r.between >= Math.max(2, Math.floor(140 / step) - 1)) && !r.wrong && (!r.across || r.crossed > 0);
/* runs in the page, after the one of fades.js */
function setup() {
  const real = window.requestAnimationFrame.bind(window), rest = t => new Promise(f => setTimeout(f, t)); let line = null, clock = 0, step = 0, told = 0, pace = 7;      // line: who waits for the next frame while filming. told, pace: the time a finger's events say, and how much later each is: how far the map glides on after a drag depends on nothing else, so that is the same on every machine too
  window.requestAnimationFrame = f => line ? line.push(f) : real(f);
  /* the next frame; an error in it goes to the page's errors, as it would by itself. Then timers and events have their turn */
  const raf = async () => { if (!line) return new Promise(f => real(f)); const l = line; line = []; clock += step; for (const f of l) try { f(clock); } catch (e) { setTimeout(() => { throw e; }, 0); } await rest(0); };
  const finger = (v, t, i, x, y) => { const b = v.c.getBoundingClientRect(), e = new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50 + i, pointerType: 'touch', isPrimary: !i, clientX: b.left + x, clientY: b.top + y}); if (line) Object.defineProperty(e, 'timeStamp', {value: told += pace}); v.c.dispatchEvent(e); };
  const ways = {
    'button in': async v => v.button('in'), 'button out': async v => v.button('out'),
    'wheel in': async v => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: -120, ctrlKey: true, clientX: b.left + v.w * .4, clientY: b.top + v.h * .5})); },
    'wheel out': async v => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: 120, ctrlKey: true, clientX: b.left + v.w * .4, clientY: b.top + v.h * .5})); }
  };
  for (const [name, from, to] of [['pinch in', 80, 165], ['pinch out', 165, 80]]) ways[name] = async v => { const at = (t, d) => { finger(v, t, 0, v.w / 2 - d / 2, v.h / 2); finger(v, t, 1, v.w / 2 + d / 2, v.h / 2); }; at('pointerdown', from); for (let i = 1; i <= 16; i++) { at('pointermove', from + (to - from) * i / 16); await raf(); } at('pointerup', to); };
  ways['pinch that trembles'] = async v => { const D = 150, s0 = v.s, at = (t, s) => { const d = D * s / s0; finger(v, t, 0, v.w / 2 - d / 2, v.h / 2); finger(v, t, 1, v.w / 2 + d / 2, v.h / 2); }; at('pointerdown', s0); for (let i = 1; i <= 26; i++) { at('pointermove', i < 7 ? s0 * (6 / 16 / s0) ** (i / 6) : 6 / 16 * (1 + .03 * [1, -1, .4, -.7, 0][i % 5])); await raf(); } at('pointerup', s0); };
  ways.drag = async v => { const x = v.w * .7, y = v.h * .7, by = i => [x - i * v.w / 60, y - i * v.h / 70]; finger(v, 'pointerdown', 0, x, y); for (let i = 1; i <= 26; i++) { finger(v, 'pointermove', 0, ...by(i)); await raf(); } finger(v, 'pointerup', 0, ...by(26)); };
  /* one zoom: its frames [what seen() gives, with ms], from the one before to the last after it. ms: from frame to frame; 0: as the browser gives them, for the times. apart: ms between two events of a finger, the less the faster the glide */
  window.film = async (v, way, ms = 1000 / 60, apart = 7) => {
    while (v.q) await rest(5);                              // a frame asked for before comes by the browser's clock
    const out = [], busy = () => v.q || v.anim || v.easing || v.pts.size; step = ms; pace = apart; if (ms) { line = []; clock = performance.now(); v.turn = null; }      // turn: the wheel counts real time between two turns, and these come sooner
    const own = Object.getOwnPropertyDescriptor(performance, 'now'); let asked = 0; if (ms) Object.defineProperty(performance, 'now', {configurable: true, writable: true, value: () => clock + (asked += .02)});
    v.draw = function (now, ...a) { let took = 0; const f = seen(this, now, () => { const t = performance.now(); View.prototype.draw.call(this, now, ...a); took = performance.now() - t; }); out.push({...f, ms: took, now}); };
    try {
      v.pulse = null; v.dirty(true); await raf(); if (!ms) await raf(); out.splice(0, out.length - 1); out.drag = way === 'drag'; out.room = way === 'drag' ? v.W * v.s > v.w * 1.4 || v.H * v.s > v.h * 1.4 : / in$/.test(way) ? v.s < v.limits()[1] - 1e-6 : v.s > v.floor() + 1e-6; await ways[way](v);
      for (let n = 0, calm = 0; calm < 2; n++) { if (n > 3000) throw new Error(way + ' never ends'); if (busy()) { calm = 0; await raf(); } else { calm++; await rest(60); } }      // twice: a timer may ask for one more frame
    } finally { if (ms) { if (own) Object.defineProperty(performance, 'now', own); else delete performance.now; } delete v.draw; const l = line || []; line = null; for (const f of l) real(f); }
    return out;
  };
  window.zoomFound = (v, l) => ({...judge(v, l, {calm: calm.matches}), room: l.room, drag: l.drag});
}
module.exports = {setup, good, title, PLACES, WAYS, ACROSS, PASSES};
if (require.main === module) (async () => {
  const L = require('./lib.js'), {ok} = L, s = await L.start(eng, phone, 3, gen + '/index.html', 1, undefined, true), p = s.page;
  if (gen === 'gen2') { await p.evaluate(() => document.querySelector('#ver [data-v=crystal]').click()); await p.waitForFunction(() => kanto.game.game === 'crystal'); await p.evaluate(() => closeBubble()); } await p.sleep(1500); await p.evaluate(rules); await p.evaluate(setup); if (only === 'cost') await p.evaluate(() => { seen.off = true; });
  const names = PLACES[gen], cost = []; let stuck = 0, zooms = 0, slid = 0, faded = 0;
  if (only === 'cost' && eng === 'chromium') await (await s.page.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', {rate: 4});
  for (const which of only === 'cost' ? ['region'] : ['region', 'local']) for (const name of names) for (const [step, quick] of only === 'cost' ? [[0, false], [0, true]] : PASSES) {
    await p.evaluate(async ([which, name, k]) => { const m = kanto.game.list.find(m => m.n === name); if (which === 'local') { kanto.open(m.id); await new Promise(f => setTimeout(f, 700)); const v = kanto.local; v.stop(); v.pulse = null; v.center(m.pw / 2, m.ph / 2, k / v.d); } else { const v = kanto.region; v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); } }, [which, name, phone ? 2 : 1]); await p.sleep(1500);
    for (const way of WAYS) {
      if (only === 'cost' && way === 'drag') continue; const r = await p.evaluate(async ([which, way, step]) => { const v = kanto[which], l = await film(v, way, step); return {...zoomFound(v, l), ms: l.slice(1).map(f => f.ms), gap: l.slice(2).map((f, i) => f.now - l[i + 1].now)}; }, [which, way, step]);
      slid += r.slid; faded += r.faded; if (!r.drag) zooms++; if (!r.room && !r.drag) stuck++; if (only !== 'cost') ok(good(r, step), title(which, name, way, [step, quick]), {...r, ms: undefined, gap: undefined}); if (only === 'cost') cost.push(...r.ms.map((q, i) => [q, r.gap[i - 1] || 0])); if (!quick) await p.sleep(1200);
    }
    if (which === 'region' && only !== 'cost' && name === names[0]) { await p.evaluate(([name, k]) => { const m = kanto.game.list.find(m => m.n === name), v = kanto.region; v.stop(); v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); }, [name, phone ? 1 : .5]); await p.sleep(1500);
      for (const way of ACROSS) { const r = await p.evaluate(async ([way, step]) => { const v = kanto.region; return {...zoomFound(v, await film(v, way, step)), across: true}; }, [way, step]); ok(good(r, step), title(which, name, way, [step, quick]) + ', across 6 and 7 pixels a tile', r); if (!quick) await p.sleep(600); } }
    if (which === 'local') { await p.evaluate(() => closeSheet()); await p.sleep(400); }
  }
  if (only === 'cost') { const at = (i, q) => +cost.map(l => l[i]).sort((a, b) => a - b)[cost.length * q | 0].toFixed(1); console.log('overworld, ms a frame while zooming, script and drawing calls: middle, of 20 the slowest, of 100 the slowest:', at(0, .5), at(0, .95), at(0, .99), '; from frame to frame:', at(1, .5), at(1, .95), at(1, .99), `(${cost.length} frames)`); }
  /* the sizes delta asked for: 2 pixels less on the overworld, but for the names of places; an open map smaller where it is seen from far */
  if (only !== 'cost') { const r = await p.evaluate(name => { const m = kanto.game.list.find(m => m.n === name), v = kanto.region, q = [...regionTags(v).by.values()].flatMap(t => [...t.things, ...t.exits]).map(q => q.px), t = tagsOf(m, v.s, 1); return [CELL * v.s, [...new Set(q)], [...new Set([...t.things, ...t.exits].map(q => q.px))]]; }, names[1]); const px = Math.min(15, Math.max(11, r[0] / 2)); ok(r[1].length === 1 && Math.abs(r[1][0] - px + 2) < .01 && r[2].length === 1 && Math.abs(r[2][0] - (r[0] > 10.66 ? px : Math.max(8, 6 + r[0] * 15 / 32))) < .01, 'names of things and exits: on the overworld 2 pixels smaller than on an open map, which has them smaller itself below 10.7 pixels a tile', r); }
  /* reduced motion: every name there at once, all other rules as above */
  if (only !== 'cost') { ok(slid > 0 && faded > 0, 'names slid out from under the name of a place, and some changed over', {slid, faded}); await p.emulateMedia({reducedMotion: 'reduce'}); await p.sleep(300); for (const which of ['region', 'local']) { await p.evaluate(async ([which, name, k]) => { const m = kanto.game.list.find(m => m.n === name); if (which === 'local') { kanto.open(m.id); await new Promise(f => setTimeout(f, 700)); } const v = kanto[which]; v.stop(); v.pulse = null; if (which === 'local') v.center(m.pw / 2, m.ph / 2, k / v.d); else v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); }, [which, names[0], phone ? 2 : 1]); await p.sleep(800);
    for (const way of ['button out', 'button in', 'pinch out', 'pinch in', 'drag']) { const r = await p.evaluate(async ([which, way]) => { const v = kanto[which]; return zoomFound(v, await film(v, way)); }, [which, way]); ok(r.followed > 0 && !r.wrong && !r.faded, `reduced motion, ${which === 'local' ? 'open map' : 'overworld'}, ${way}: no fades, the rest by the rules`, r); } } }
  if (only !== 'cost') ok(stuck <= zooms / 8, 'nearly all had room to zoom', [stuck, zooms]);
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
