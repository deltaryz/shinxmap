// Parts `pixels` and `cost` of loops.js: the page's own drawing code on real canvases (Skia, @napi-rs/canvas), without a browser. Safari draws with CoreGraphics: edges of slanted lines are its own
const fs = require('fs'), path = require('path'), crypto = require('crypto'), {ok} = require('./lib_ok.js'), {start, GAMES, own, NEW} = require('./loops.js'), K = require('@napi-rs/canvas');
K.GlobalFonts.registerFromPath(path.join(__dirname, '../../old-renderer/fonts/Inter.ttf'), 'Inter'); const GROTESK = K.GlobalFonts.registerFromPath(path.join(NEW, 'shared/fonts/grotesk.woff2'), 'Grotesk');
require('v8').setFlagsFromString('--expose_gc'); const collect = require('vm').runInNewContext('gc');      // node does not know how large a canvas is
const hash = c => crypto.createHash('sha256').update(c.getContext('2d').getImageData(0, 0, c.width, c.height).data).digest('hex'), raw = c => new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer);
/* the scripts of a page with canvases that hold pixels, and images and fonts that arrive */
function paint(site, gen) {
  const dir = path.join(site, gen); class Picture { set src(u) { const i = new K.Image(); i.onload = () => this.onload(); i.onerror = () => this.onerror(); this.i = i; i.src = fs.readFileSync(path.join(dir, u.split('?')[0])); } get width() { return this.i.width; } get height() { return this.i.height; } }
  const p = start(site, gen, {ImageData: K.ImageData, Path2D: K.Path2D, Image: Picture}), {run} = p; run(`document.fonts = {load: async () => [], ready: Promise.resolve()}`);
  p.box({newCanvas: () => { const c = K.createCanvas(1, 1), x = c.getContext('2d'), draw = x.drawImage; x.drawImage = function (i, ...a) { return draw.call(this, i.i || i, ...a); }; return c; }}); run(`document.createElement = () => newCanvas()`); run(`{ const c = newCanvas(); c.width = c.height = TILE; slab.ctx = c.getContext('2d'); }`);
  p.shot = (m, W, H, d, k, x, y, f = 0) => { const v = p.view(m, W, H, d, k, x, y); run('beats').held = f; if (!v.real) { v.real = v.c = run('newCanvas()'); v.ctx = v.c.getContext('2d'); v.drawGlow = () => {}; v.o.over = null; } v.aside = v.small = v.spare = undefined; v.c.width = Math.ceil(W * d - .01); v.c.height = Math.ceil(H * d - .01); v.f = f; v.q = false; v.tags = null; v.draw(performance.now()); return v; };      // no names of the scale before (heldTags(), tagsNow())
  /* the overworld around a place, complete: names and finished tiles come little by little, and names fade in. mv: its water moves */
  p.world = (name, W, H, d, k, inside = true, mv = false) => { collect();
    const v = run('region'), m = run('G').list.find(m => m.n === name && m.out); if (!v.real) { v.real = v.c = run('newCanvas()'); v.ctx = v.c.getContext('2d'); v.drawGlow = () => {}; v.o.over = v.o.hidden = null; v.pts = new Map(); v.pad = () => [0, 0, 0, 0]; }
    run(`opts.inside = ${inside}; layRegion(${inside})`); run('beats').held = 1; v.moving = () => mv; Object.assign(v, {w: W, h: H, d, s: k / d, f: 1, drawn: {}}); v.x = Math.round(m.rx + m.pw / 2 - W / 2 / v.s); v.y = Math.round(m.ry + m.ph / 2 - H / 2 / v.s); v.aside = v.small = v.spare = undefined; v.c.width = Math.ceil(W * d - .01); v.c.height = Math.ceil(H * d - .01); v.stale = true; v.full(); return v;
  };
  run('View').prototype.full = function () { let n = 0; const go = () => { this.q = false; this.draw(performance.now(), true); }; do go(); while ((n++ < 2 || this.fading || this.tags && this.tags.late) && n < 5000); if (this.hold) { for (const f of this.missingTiles(run('CHUNK') / 2, 0, 0)) while (f() === false); go(); } };
  return p;
}
const PLACES = {gen1: ['Cerulean City', 'Vermilion City'], gen2: ['Goldenrod City', 'Olivine City'], 'gen3/frlg': ['Celadon City', 'Vermilion City']};
const STEPS = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 3, 5];

exports.paint = paint; exports.GROTESK = GROTESK;
exports.pixels = async (old, all) => {
  if (!old) throw new Error('node tests/loops.js pixels OLD_SITE [all]');
  for (const [gen, games] of Object.entries(GAMES)) { if (process.env.GEN && process.env.GEN !== gen) continue;
    const a = paint(old, gen), b = paint(NEW, gen);
    for (const g of (all ? games : [games[0], games[games.length - 1]].filter((q, i, l) => l.indexOf(q) === i)).filter(g => !process.env.GAME || process.env.GAME === g)) {
      const A = a.game(g), B = b.game(g), bad = []; let images = 0, tied = 0, bare = 0, on = 0;
      for (const [i, m] of B.list.entries()) {
        const n = A.maps[m.id], mine = own(m).length > 0; if (!mine && !all && i % 8) continue; collect();
        if (gen !== 'gen3/frlg' && (mine || i % (all ? 6 : 24) === 0)) { const [x, y] = [await a.run('exportCanvas')(n, 9e6), await b.run('exportCanvas')(m, 9e6)]; images++; if (mine) tied++; if (x.c.width !== y.c.width || x.c.height !== y.c.height || !Buffer.from(x.c.toBuffer('image/png')).equals(Buffer.from(y.c.toBuffer('image/png')))) bad.push([m.n, 'export']); x.c.width = x.c.height = y.c.width = y.c.height = 1; collect(); }
        for (const k of STEPS) { const at = [m.pw * .4, m.ph * .6], [one, two] = [[a, n], [b, m]].map(([p, m]) => { const v = p.run('local'); v.tagsNow = () => undefined; const h = hash(p.shot(m, 375, 340, 1.5, k, ...at).c); delete v.tagsNow; return h; }); if (mine) on += one !== two; else { bare++; if (one !== two) bad.push([m.n, k, 'open map']); } }
      }
      ok(!bad.length && bare > 20, `${g}: ${images} exported images, ${tied} of them with such exits, are the same files as before; ${bare} views of the open map without them, but for the names, the same pixels`, bad.length ? bad.slice(0, 5) : `${on} views with them differ`);
    }
    /* moving tiles below the lines: a step against the frame painted whole */
    for (const g of games.filter(g => !process.env.GAME || process.env.GAME === g)) { const G = b.game(g); for (const m of G.list) if (own(m).length && b.run('motion')(m, 0)) {
      const R = b.run('motion')(m, 0), turns = [...Array(2 * R.K.n).keys()].filter(f => f && R.turn(f) !== R.turn(f - 1)), res = []; let far = 0, off = 0, steps = 0, moved = 0, under = 0;
      for (const [W, H, d] of [[375, 340, 1.5], [900, 700, 1]]) for (const k of STEPS.slice(1)) for (const [x, y] of [[.5, .5], [.3, .35], [.7, .7]]) {
        collect(); const v = b.shot(m, W, H, d, k, m.pw * x, m.ph * y, 1), first = raw(v.c); if (!v.mv) throw new Error('nothing moves');
        for (const f of turns.slice(0, 12)) { b.run('beats').held = f; v.q = false; v.tick(performance.now()); const step = raw(v.c), at = [v.x, v.y]; v.draw(performance.now()); const whole = raw(v.c); steps++; let any = false; for (let i = 0; i < step.length; i++) { if (step[i] !== first[i]) any = true; if (step[i] !== whole[i]) { off++; for (const s of [0, 8, 16]) far = Math.max(far, Math.abs((step[i] >> s & 255) - (whole[i] >> s & 255))); } } moved += any; }
      }
      ok(moved > 50 && far <= 20 && off < steps / 10, `${g}: ${m.n}: ${steps} steps of the moving tiles under the lines, each the frame painted whole, but for single pixels on the edge of a slanted line`, {'pixels that differ': off, 'by at most': far, 'steps that show something': moved});
    } }
    if (process.env.GAME && process.env.GAME !== 'world') continue;
    /* the overworld without any names: those of places have other sizes and places than in 2.16.1 */
    for (const g of all ? games : [games[0]]) { a.game(g); b.game(g); const bad = []; let same = 0; if (gen !== 'gen3/frlg') for (const q of [a, b]) q.run('opts.all = true'); b.run('var tagsWere = regionTags, namesWere = placeNames; dotSize = 6; placeNames = () => []'); a.run(`var namesWere = drawNames; drawNames = (v, ctx) => { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; drawSaved(v, ctx, m => [(m.rx - v.x) * v.s, (m.ry - v.y) * v.s, m.pw * v.s, m.ph * v.s]); }`);
      for (const name of PLACES[gen]) for (const [d, k] of [[1, 1 / 8], [1, 1 / 4], [1.5, 1 / 4], [1, 1 / 2], [2, 1]]) for (const inside of [true, false]) { b.run('regionTags = () => ({by: new Map(), late: false})'); const one = hash(a.world(name, 700, 500, d, k, inside).c), two = hash(b.world(name, 700, 500, d, k, inside).c); b.run('regionTags = tagsWere'); same++; if (one !== two) bad.push([name, d, k, inside]); }
      b.run('dotSize = 3; placeNames = namesWere'); a.run('drawNames = namesWere');
      ok(!bad.length && same, `${g}: ${same} views of the overworld up to 8 pixels a tile, but for all names, the same pixels as before (with a mouse)`, bad);
      /* a dot without a mouse: 3 CSS pixels in all, 2 of them its color, wherever between the canvas pixels it lies */
      for (const d of [2, 3]) { const c = b.run('newCanvas()'), n = 20 * d; c.width = c.height = n; const x = c.getContext('2d'), least = []; for (const o of [0, .13, .25, .5, .8]) { x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, 20, 20); b.run('dot')(x, 10 + o, 10 + o, '#ff0000'); const px = [...raw(c)]; least.push([px.filter(q => q === 0xff0000ff).length / d / d, px.filter(q => q >>> 24).length / d / d]); } ok(least.every(q => q[0] >= 2.2 && q[1] >= 9 && q[1] <= 16), `${g}: dots without a mouse at ${d} pixels a CSS pixel: full color and size at every place`, least.map(q => q.map(n => +n.toFixed(1)).join('/')).join(' ')); }
      /* tiles and whole frames: the finished tiles show the names where the frame painted at once has them */
      const v = b.world(PLACES[gen][0], 700, 500, 1, .5); if (v.hold) { const one = raw(v.c), t = v.tiling; v.tiling = () => false; v.full(); const two = raw(v.c); v.tiling = t; let far = 0; for (let i = 0; i < one.length; i++) if (one[i] !== two[i]) for (const s of [0, 8, 16]) far = Math.max(far, Math.abs((one[i] >> s & 255) - (two[i] >> s & 255))); ok(far <= 64, `${g}: finished tiles with names equal the frame painted at once, but for see-through sight tiles, as ever (a name missing or cut off would be over 100)`, {'by at most': far}); }
    }
    /* moving water below the overworld's names */
    for (const g of games.slice(0, 1)) { b.game(g); if (gen !== 'gen3/frlg') b.run('opts.all = true'); let far = 0, steps = 0, moved = 0, names = 0;
      for (const name of PLACES[gen]) for (const [W, H, d, k] of [[375, 560, 1.5, 1], [375, 560, 2, 2], [900, 600, 1, 1 / 2], [900, 600, 1, 1], [900, 600, 1, 1 / 4], [375, 560, 3, 1]]) { const v = b.world(name, W, H, d, k, true, true); names += [...v.tags.by.values()].reduce((n, q) => n + q.things.length + q.exits.length, 0); if (!v.on.length) continue;
        let first = raw(v.c); for (let f = 2; f < 90; f++) { if (!v.on.some(([, R]) => R.turn(f) !== R.turn(v.f))) continue; b.run('beats').held = f; v.q = false; v.tick(performance.now()); const step = raw(v.c); v.q = false; v.draw(performance.now(), true); const whole = raw(v.c); steps++; let any = false; for (let i = 0; i < step.length; i++) { any = any || step[i] !== first[i]; if (step[i] !== whole[i]) for (const s of [0, 8, 16]) far = Math.max(far, Math.abs((step[i] >> s & 255) - (whole[i] >> s & 255))); } moved += any; first = whole; if (steps % 12 === 0) break; } }
      ok(moved > 10 && far <= 13 && names > 50, `${g}: overworld: ${steps} steps of the moving tiles under ${names} names, each the frame painted whole (edges of slanted lines differ by up to 13 of 255, in 2.16.1 too)`, {'by at most': far, moved});
    }
  }
};

/* the same frames in both builds; the canvas is read back, so that the time holds the painting */
exports.cost = async old => {
  const mid = l => l.sort((a, b) => a - b)[l.length >> 1].toFixed(1), top = l => l.sort((a, b) => a - b)[l.length * .95 | 0].toFixed(1), rows = [], time = (v, f) => { const t = performance.now(); v.q = false; f(); v.ctx.getImageData(0, 0, 1, 1); return performance.now() - t; };
  for (const [gen, g, open, over] of [['gen1', 'red', ['Saffron Gym'], ['Celadon City']], ['gen2', 'crystal', ['Saffron Gym', 'Tin Tower 7F'], ['Goldenrod City']], ['gen3/frlg', 'firered', ['Saffron Gym'], ['Celadon City']]]) {
    const row = {}; for (const [what, site] of [...(old ? [['before', old]] : []), ['now', NEW]]) {
      const p = paint(site, gen), G = p.game(g); if (gen !== 'gen3/frlg') p.run('opts.all = true'); const put = (key, k, v) => { (row[key] ||= {})[`${what}, ${k}`] = v; };
      for (const name of open) for (const [win, W, H, d, k] of [['phone', 375, 340, 3, 2], ['desktop', 1400, 900, 1, 2]]) {
        const m = G.list.find(m => m.n.startsWith(name)), v = p.shot(m, W, H, d, k, m.pw / 2, m.ph / 2, 1), key = `${g}, ${name}, ${win}`, R = v.mv && p.run('motion')(m, 0), l = [], s = []; v.draw(performance.now(), true);
        for (let i = 0; i < 80; i++) { v.x += (i % 2 ? 1 : -1) / k; l.push(time(v, () => v.draw(performance.now(), true))); } put(key, 'frame', mid(l)); if (R) for (let f = 2, last = 1; f < 9 * R.K.n && s.length < 40; f++) if (R.turn(f) !== R.turn(last)) { last = f; p.run('beats').held = f; s.push(time(v, () => v.tick(performance.now()))); } if (s.length) put(key, 'step', mid(s));
      }
      for (const name of over) for (const [win, W, H, d, k] of [['phone', 375, 667, 3, 2], ['phone', 375, 667, 3, 3], ['desktop', 1400, 900, 1, .5], ['desktop', 1400, 900, 1, 1]]) {
        const v = p.world(name, W, H, d, k), key = `${g}, overworld, ${win}, ${(16 * k / d).toFixed(1)} px/tile`, l = [], n = []; for (let i = 0; i < 60; i++) { v.x += (i % 2 ? 1 : -1) / k; l.push(time(v, () => v.draw(performance.now(), true))); } put(key, 'frame', mid(l));
        v.pts.set(1, {}); for (let i = 0; i < 60; i++) { v.x += 12 / v.s; n.push(time(v, () => v.draw(performance.now(), true))); } v.pts.clear(); put(key, 'into the new', mid(n)); put(key, 'the slowest of 20', top(n));
      }
    }
    for (const [key, q] of Object.entries(row)) rows.push({where: key, ...q});
  }
  console.table(rows); ok(rows.length > 10, 'measured');
};
