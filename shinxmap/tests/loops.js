// The open map's colored exits and lines, its names, and the buttons for what lies over a map (loopsOf(), exitPlaces(), tagsOf() in draw.js), without a browser. All games of Gen 1 and 2, FireRed with both states of its maps.
// node tests/loops.js                       lines: counts against the data, the same colors on page and image, none missing in any window; the switches. `names [GAME]` behind it: where the names of exits and things stand at every step, dragging, pinching, taps
// node tests/loops.js taps [OLD_SITE [GAME]] every exit, trainer, sign and item of all games: a tap on it and all around it means what it means without names, or in an older build (2.16.1: the last without names); a name only gets what nothing else claims, and never one of the map before. The buttons of an open map that leaves room for them lie over none of them in an upright window; scores of trees follow the layers
// node tests/loops.js dots [OLD_SITE [GAME]]       the squares of the overworld without a mouse: 3 pixels furthest out, growing in line with the scale, no jump where they become frames and markers; with a mouse, and for taps, as in an older build. The counts behind the names of places, layers on and off. A table of sizes at every step
// node tests/loops.js zoom [SITE [GAME]]       every frame of a zoom by buttons, wheel and pinch against the rules in fades.js: crossfades of 160 ms, one size for each step, none missing, none jumps, reduced motion; `-` as SITE: this one. An older build shows what was wrong with it
// node tests/loops.js slide [SITE [GAME]]      names under the name of a place, by the same rules: at rest at every step, dragged, under a trembling finger, in a pinch
// node tests/loops.js film [SITE [GAME]]       labelzoom.js, the test for the browser, without one: its own code on a stand-in page, on a fast and a slow machine
// node tests/loops.js glide [SITE [GAME]]      its drag right after the zooms, let go at 25 speeds, on a clock of its own: the same frames in every run
// node tests/loops.js pixels OLD_SITE [all] real pixels (needs @napi-rs/canvas on NODE_PATH; GEN=gen2 before it: one page only, GAME=gold: the images and open maps of one game, GAME=world: the overworld only. All of a page at once takes up to 3 GB of memory): images, the overworld, and the open map without what is new equal those of an older build; moving tiles under lines and names: a step on screen is the frame painted whole
// node tests/loops.js cost [OLD_SITE]       what a frame and a step of the moving tiles cost on the maps with the most, before and after. Skia on this machine, no phone times
const path = require('path'), fs = require('fs'), {ok, done} = require('./lib_ok.js'), [part = 'data', old, all] = process.argv.slice(2), NEW = process.env.SITE || path.join(__dirname, '../site');
const GAMES = {gen1: ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'], gen2: ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp'], 'gen3/frlg': ['firered']};
const kit = site => { process.env.SITE = site; delete require.cache[require.resolve('./page.js')]; return require('./page.js'); };      // page.js reads SITE once
function start(site, gen, more) {
  const p = kit(site).page(gen, more), {run} = p;
  p.game = g => { if (gen === 'gen3/frlg') run(`if (!G) { G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered'); setMode(); layRegion(true); }`); else p.load(g); run(`setSchemeNow('${gen === 'gen1' ? 'sgb' : 'gbc'}')`); return run('G'); };
  run(`var setSchemeNow = s => { scheme = s; }; opts = {...opts, on: false, hb: false, lines: true, details: true}`);
  /* the open map in a window of W x H CSS pixels, k canvas pixels per map pixel, around a point of the map */
  p.view = (m, W, H, d, k, x = m.pw / 2, y = m.ph / 2) => { const v = run('local'); run('cur = null'); p.box({mapNow: m}); run('cur = mapNow'); Object.assign(v, {maps: [m], marks: m.m.filter(q => q.c.length), X0: 0, Y0: 0, W: m.pw, H: m.ph, w: W, h: H, d, s: k / d, x: Math.round(x * k - W * d / 2) / k, y: Math.round(y * k - H * d / 2) / k, hover: null, press: null, pulse: null, picked: null, glow: [], slack: null, stale: true, ring: null, still: null}); v.o.hidden = null; return v; };
  return p;
}
/* what the data says, by a way of its own: every exit with one goal, a tile of its own map */
const own = m => m.m.filter(k => k.c.length && k.k !== 'edge' && k.d.length === 1 && k.d[0][0] === m.id && Number.isInteger(k.d[0][1]));
/* the names of one open map as the page keeps them, q: what tagsOf() gives */
const asKept = (m, q) => ({m: m.m, by: new Map([[m, q]])});
const looks = (run, m) => m.looks ? [0, 1].map(i => () => run('wear2')(m, i)) : [() => {}];

async function data() {
  const table = [];
  for (const [gen, games] of Object.entries(GAMES)) {
    const p = start(NEW, gen), {run} = p; run('var wear2 = (m, i) => { Object.assign(m, m.looks[i]); m.look = i; m.self = m.doors = null; }');
    for (const g of games) {
      const G = p.game(g), bad = [], names = new Set(); let maps = 0, exits = 0, lines = 0, both = 0, frame = 0, arrow = 0, moving = [], many = [], yellow = 0, most = [0], dup = 0; const loopsOf = run('loopsOf');
      for (const m of G.list) for (const wear of looks(run, m)) {
        wear(); const want = own(m), {loops, tint} = loopsOf(m); if (loopsOf(m).loops !== loops) bad.push([m.n, 'worked out twice']); many.push(...m.m.filter(k => k.k !== 'edge' && k.c.length && !want.includes(k) && k.d.some(d => d[0] === m.id)).map(() => m.n));
        if (tint.size !== want.length || want.some(k => !tint.has(k))) bad.push([m.n, 'exits without a color, or others with one', want.length, tint.size]);
        for (const l of loops) { const d = l.k.d[0]; if (l.x !== d[1] || l.y !== d[2] || !!l.to !== m.m.some(q => q !== l.k && q.c.some(c => c[0] === d[1] && c[1] === d[2])) || l.col !== tint.get(l.k) || l.both && l.col !== tint.get(l.to)) bad.push([m.n, 'line']); }
        for (const a of loops) for (const b of loops) if (!a.both && !b.both && (a.x === b.x && a.y === b.y) && a.col !== b.col) bad.push([m.n, 'one goal, two colors']);
        const n = new Set(loops.map(l => l.both ? l : l.x + ',' + l.y)).size; if (new Set(loops.map(l => l.col)).size !== Math.min(16, n)) bad.push([m.n, 'colors']); if (n > 16) dup++; if (!want.length) continue;
        if (!names.has(m)) { names.add(m); maps++; exits += want.length; lines += loops.length; both += loops.filter(l => l.both).length; arrow += loops.filter(l => !l.both && l.to).length; frame += loops.filter(l => !l.to).length; if (run('motion')(m, 0)) moving.push(m.n); if (loops.length > most[0]) most = [loops.length, m.n]; }

        /* the page and the export draw the same marks and lines in the same colors */
        const v = p.view(m, m.pw, m.ph, 1, 1); v.x = v.y = 0; const inks = f => { const c = kit(NEW).context({width: 9, height: 9}); c.setTransform = () => {}; f(c); return c.ops; }, colored = ops => ops.filter(q => q.k === 'stroke' && Math.abs(q.lineWidth - 16 * .11) < 1e-9).map(q => q.strokeStyle);
        v.tint = undefined; v.glow = []; const page = inks(c => v.things(c)), e = Object.assign(Object.create(run('View').prototype), {maps: [m], marks: v.marks, x: 0, y: 0, s: 1, d: 1, w: m.pw, h: m.ph, o: {}, glow: [], used: [], flush: true}), image = inks(c => run('drawLoops')(e, c));
        if (colored(page).join() !== colored(image).join() || colored(page).length !== loops.length) bad.push([m.n, 'page and image differ']);
        for (const k of want) if (v.tint.get(k) !== e.tint.get(k)) bad.push([m.n, 'mark']);
        /* "Show connections" is the overworld's; without its layers the open map has nothing on it */
        run('opts.lines = false'); if (JSON.stringify(inks(c => v.things(c))) !== JSON.stringify(page)) bad.push([m.n, 'connections off']); run('opts.lines = true'); v.tags = null;
        const tap = () => v.pick(...v.markPos(want[0]), true); if (!tap()) bad.push([m.n, 'tap']); run('onlyMap = true'); const drawn = inks(c => { v.mv = false; v.paint(c); }); if (tap() || v.covered(0, 0, 99, 99).length || drawn.some(q => /stroke|fillText/.test(q.k))) bad.push([m.n, 'layers off']); run('onlyMap = false');
        /* every window: a line is left out only where it is nowhere to be seen. At every step at least 1.5 pixels of color, 3 with the edge */
        for (const s of [1 / 24, 1 / 6, 1 / 3, 2 / 3, 1, 2, 5]) for (let i = 0; i < 6; i++) {
          Object.assign(v, {s, w: 375, h: 300}); v.x = (m.pw - 375 / s) * i / 5; v.y = (m.ph - 300 / s) * (i * 2 % 5) / 5; const ops = inks(c => run('drawLoops')(v, c)).filter(q => q.k === 'stroke'), seen = new Set(ops.slice(ops.length / 2).map(q => JSON.stringify(q.a[0].slice(0, 1))));
          if (ops.some((q, i) => q.lineWidth < (i < ops.length / 2 ? 3 : 1.5) || q.a[0].flat().some(n => typeof n === 'number' && !Number.isFinite(n)))) bad.push([m.n, s, 'thin or no number']);
          for (const l of loops) { const a = v.markPos(l.k), b = [((l.x + .5) * 16 - v.x) * s, ((l.y + .5) * 16 - v.y) * s]; let hit = false; for (let t = 0; t <= 400; t++) { const X = a[0] + (b[0] - a[0]) * t / 400, Y = a[1] + (b[1] - a[1]) * t / 400; if (X >= 0 && Y >= 0 && X <= 375 && Y <= 300) { hit = true; break; } } if (hit && !seen.has(JSON.stringify([['moveTo', ...a]]))) bad.push([m.n, s, 'a line in the window is missing']); }
        }
      }
      yellow = many.length; table.push({game: g, maps, exits, lines, both, arrow, frame, 'more than 16 colors': dup, 'moving tiles': moving.length, 'other exits to the same map': yellow, most: most.join(' ')});
      ok(maps && !bad.length, `${g}: ${exits} exits on ${maps} maps, each with its color, on the page as in the image, whatever the overworld's connections are; none with the layers off; no line missing in any window`, bad.length ? bad.slice(0, 5) : {moving, many: [...new Set(many)]});
    }
    /* no two of one name in the shared scope: page.js has run them as one script, where a second const is an error; functions and all kinds together here */
    const by = {}; for (const [, f] of fs.readFileSync(path.join(NEW, gen, 'index.html'), 'utf8').matchAll(/<script src="([\w./-]+\.js)/g)) if (!/(pass|pwa|frlg)\.js$/.test(f)) for (const [, q] of fs.readFileSync(path.join(NEW, gen, f), 'utf8').matchAll(/^(?:async )?(?:function\*?|const|let|class) *([\w$]+)/gm)) (by[q] ||= []).push(f); const two = Object.entries(by).filter(q => q[1].length > 1); ok(!two.length, `${gen}: no name twice in the shared scope, ${Object.keys(by).length} names`, two);
  }
  console.table(table);
}

/* the names. Boxes are worked out here again, from the data */
async function names(only) {
  const S = [1 / 24, 1 / 12, 1 / 6, 1 / 3, 2 / 3, 1, 4 / 3, 2, 3, 5], table = [];
  for (const [gen, games] of Object.entries(GAMES)) {
    if (only && !games.includes(only)) continue; const p = start(NEW, gen), {run} = p; run('var wear2 = (m, i) => { Object.assign(m, m.looks[i]); m.look = i; m.self = m.doors = null; }');
    for (const g of games.filter(g => !only || g === only)) {
      const G = p.game(g), bad = [], row = {game: g}, main = ['red', 'crystal', 'firered'].includes(g), tagsOf = run('tagsOf'), here = run('tagsHere'), V = p.view(G.list[0], 375, 340, 1.5, 1); let taps = 0, own2 = 0, still = 0, jump = 0;
      for (const s of main ? S : [2 / 3, 4 / 3]) { let n = 0, want = 0; for (const m of G.list) for (const wear of looks(run, m)) {
        wear(); const c = 16 * s, q = tagsOf(m, s, 1), {tint} = run('loopsOf')(m), exits = m.m.filter(k => k.c.length), mine = exits.filter(k => !tint.has(k)); want += mine.length; n += q.exits.length;
        const at = (x, y) => [x * c, y * c, x * c + c, y * c + c], hits = (a, b, air = .02) => a[0] < b[2] - air && b[0] < a[2] - air && a[1] < b[3] - air && b[1] < a[3] - air;
        const solid = [...run('entries')(m).map(q => at(q.x, q.y)), ...[...m.vi, ...m.hi].map(i => at(i[0], i[1])), ...m.xt.map(i => at(i[1], i[2])), ...exits.flatMap(k => k.c.length < 5 ? k.c.map(q => at(...q)) : [])], words = [...q.things.map(t => [t.x - t.w / 2, t.y - t.h / 2, t.x + t.w / 2, t.y + t.h / 2]), ...q.exits.map(t => t.a)];
        for (const [i, t] of q.exits.entries()) {      // at the side of the map a name goes as far out as the frame of its exit, one pixel (delta)
          const said = t.l.join(' '); if (tint.has(t.k)) bad.push([m.n, s, 'a name at a colored exit']); if (solid.some(b => hits(t.a, b))) bad.push([m.n, s, 'covers a thing', said]); if (words.some((b, j) => j !== q.things.length + i && hits(t.a, b))) bad.push([m.n, s, 'covers a name', said]); if (said !== run('exitText')(t.k)) bad.push([m.n, s, 'text', said]); if (Math.abs(t.px - (c > 10.66 ? Math.min(15, Math.max(11, c / 2)) : Math.max(8, 6 + c * 15 / 32))) > .01) bad.push([m.n, s, 'size', t.px]);
          if (t.a[2] - t.a[0] <= m.pw * s && (t.a[0] < Math.min(0, t.b[0]) - .01 || t.a[2] > Math.max(m.pw * s, t.b[2]) + .01) || t.a[3] - t.a[1] <= m.ph * s && (t.a[1] < -.01 || t.a[3] > m.ph * s + .01)) bad.push([m.n, s, 'outside the map', said]);
        }
        if (s >= 2 / 3 && (main || s > 1)) {                  // in the window: dragging moves all by the same, a tap on a name is a tap on its exit where nothing else is within reach
          const T = asKept(m, q), U = Object.create(V, {tags: {value: q}}); Object.assign(V, {maps: [m], s, d: 1.5, w: 375, h: 340, tags: T});
          for (const [fx, fy] of [[.2, .3], [.21, .31], [.8, .6]]) {
            V.x = m.pw * fx - 187 / s; V.y = m.ph * fy - 170 / s; const l = here(U), off = l.exits.map(e => { const o = q.exits.find(z => z.k === e.k); return [e.X - o.X + V.x * s, e.Y - o.Y + V.y * s]; }); if (off.some(o => Math.abs(o[0]) > .34 || Math.abs(o[1]) > .34 || Math.abs(o[0] - off[0][0]) > 1e-6 || Math.abs(o[1] - off[0][1]) > 1e-6)) still++;
            for (const e of l.exits) { const x = (e.a[0] + e.a[2]) / 2, y = (e.a[1] + e.a[3]) / 2; if (x < 0 || y < 0 || x > 375 || y > 340) continue; taps++; const h = V.hit(x, y, true); V.tags = null; const o = V.hit(x, y, true); V.tags = T; if (o ? !h || h.key !== o.key : !h || h.mark !== e.k) bad.push([m.n, 'tap on a name', e.l.join(' ')]); if (h && h.mark === e.k) own2++; }
          }
          let was = null; for (let i = 0; i <= 40; i++) { const l = here(Object.assign(Object.create(U), {x: 0, y: 0, s: s * (1 + i / 40), w: 1e5, h: 1e5})), now = l.exits.map(e => [e.X - e.mx, e.Y - e.my]); if (was) now.forEach((a, j) => { jump = Math.max(jump, Math.abs(a[0] - was[j][0]), Math.abs(a[1] - was[j][1])); }); was = now; }
        }
      } row[(16 * s).toFixed(1)] = `${n}/${want}`; }
      table.push(row); ok(!bad.length && !still && jump < 6, `${g}: names of exits cover no thing, exit or other name, stay on the map and move with it; ${taps} taps on the middle of one, ${own2} go through its exit, the others to what is within reach of the finger there`, bad.length || still ? [bad.length, still, ...bad.slice(0, 6)] : {'most a name moves against its exit from frame to frame of a pinch, px': +jump.toFixed(2)});
      /* the overworld: every name inside its own map, over no thing, exit, name of a place or other name; the same whether worked out in one go or a little in every frame */
      run('layRegion(true)'); const R = run('region'), box = q => [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2]; R.turnOf = 1; R.pad = () => [0, 0, 0, 0]; let said = 0, parts = 0, under = 0, slid = 0, gone = 0; const wrong = [], left = [];
      for (const s of main ? [3 / 8, 1 / 2, 2 / 3, 1, 2] : [2 / 3]) { const taken = run('placesTaken')(R, s), all = new Map(); for (const m of R.maps) {
        const c = 16 * s, q = tagsOf(m, s, 1, taken(m)), at = (x, y) => [x * c, y * c, x * c + c, y * c + c], hits = (a, b, air = .02) => a[0] < b[2] - air && b[0] < a[2] - air && a[1] < b[3] - air && b[1] < a[3] - air, words = [...q.things.map(box), ...q.exits.map(t => t.a)], names = taken(m).map(([x, y, w, h]) => box({x, y, w, h})); all.set(m, q);
        const solid = [...run('entries')(m).map(q => at(q.x, q.y)), ...[...m.vi, ...m.hi].map(i => at(i[0], i[1])), ...m.xt.map(i => at(i[1], i[2])), ...m.m.filter(k => k.c.length && k.c.length < 5 && c >= (k.k === 'edge' ? 10 : 6)).flatMap(k => k.c.map(q => at(...q)))]; said += words.length;
        for (const [i, b] of words.entries()) if (b[0] < Math.min(0, i < q.things.length ? 0 : b[2] - b[0] > m.pw * s ? -.9 : q.exits[i - q.things.length].b[0]) - .2 || b[1] < -.2 || b[2] > Math.max(m.pw * s, i < q.things.length ? 0 : b[2] - b[0] > m.pw * s ? m.pw * s + .9 : q.exits[i - q.things.length].b[2]) + .2 || b[3] > m.ph * s + .2 || words.some((a, j) => j !== i && hits(a, b)) || i >= q.things.length && solid.some(a => hits(a, b))) wrong.push([m.n, s, i < q.things.length ? q.things[i].text : q.exits[i - q.things.length].l.join(' ')]);
        if (main && s === 2 / 3) { run('tagStore2').delete(m.m); let r, n = 0; while (!(r = tagsOf(m, s, 1, taken(m), performance.now() + .05)) && n < 1e5) n++; parts = Math.max(parts, n); const plain = q => JSON.stringify([q.things.map(box), q.exits.map(e => e.a)]); if (plain(r) !== plain(q)) wrong.push([m.n, 'in parts']); }
        under += words.filter(b => names.some(a => hits(a, b))).length; }
        /* then all of it as one window shows it, at rest: what lies under the name of a place slides out, on nothing else; none is hidden that has a free place in reach */
        const [X, Y] = [R.X0 - 200, R.Y0 - 200], v = Object.assign(Object.create(R), {s, d: 1, x: X, y: Y, w: (R.W + 400) * s, h: (R.H + 400) * s, slides: null, tags: {by: all}}), ctx = kit(NEW).context({width: 9, height: 9}), places = run('placeNames')(v, ctx, 0, 0), all0 = run('wordsHere')(v), of = l => [...l.exits, ...l.things], edge = q => q.a ? q.a.slice() : box(q), home = new Map(of(all0).map(q => [q.key, edge(q)])), now = of(run('slideNames')(v, all0, places, 0, false)), at = now.map(edge), P = places.map(q => box({x: q.cx, y: q.cy, w: q.w, h: q.h})), hit = (a, b, air = -.05) => a[0] < b[2] + air && b[0] < a[2] + air && a[1] < b[3] + air && b[1] < a[3] + air;
        now.forEach((q, i) => { const text = q.text || q.l.join(' '); if (P.some(p => hit(p, at[i]))) left.push([s, text, 'under a name']); if (!q.slid) return; slid++; const o = at.findIndex((a, j) => j !== i && hit(a, at[i])); if (o >= 0) left.push([s, text, 'slid onto another']); if (Math.hypot(...q.slid) > 56.1) left.push([s, text, 'too far']); });
        const there = new Set(now.map(q => q.key)); for (const [key, a] of home) if (!there.has(key)) { gone++; const near = [...P, ...at, ...home.values()].filter(b => b !== a && hit(a, b, 60)); if ([[0, -1], [0, 1], [-1, 0], [1, 0]].some(([x, y]) => [...Array(28).keys()].some(n => { const b = [a[0] + x * n * 2, a[1] + y * n * 2, a[2] + x * n * 2, a[3] + y * n * 2]; return !near.some(c => hit(b, c, 2.5)); }))) left.push([s, a.map(Math.round).join(), 'hidden beside a free place']); }
      }
      ok(!wrong.length && said > 100, `${g}: overworld: ${said} names, each on its own map and over no thing, exit or other name`, wrong.length ? [wrong.length, ...wrong.slice(0, 6)] : {'most pieces for one map': parts}); ok(!left.length && slid > 0, `  ${slid} of them slide out from under the name of a place, ${gone} have no room for it and are hidden; in the end none lies under one`, left.length ? [left.length, ...left.slice(0, 6)] : {under});
      /* the dots: smaller without a mouse, drawn from the same lists; a tap reaches as far. FireRed has none: exits that would be dots are not drawn there */
      if (gen !== 'gen3/frlg') { const dots = n => { run(`dotSize = ${n}`); const c = kit(NEW).context({width: 9, height: 9}); Object.assign(R, {s: .25, d: 1, w: 900, h: 700, x: 0, y: 0, glow: [], mv: false, tags: null}); R.things(c); const size = {}; for (const q of c.ops) if (q.k === 'fillRect' && q.a[2] === q.a[3]) size[q.a[2]] = (size[q.a[2]] || 0) + 1; return size; }, far = () => R.marks.slice(0, 60).map(k => [2, 4, 6, 9].map(o => { const [x, y] = R.markPos(k), h = run('thingAt')(R, x + o, y, 20); return h && h.key; }).join()).join(), big = dots(6), a = far(), small = dots(3), b = far();
        const n = q => Object.values(q).reduce((x, y) => x + y, 0); ok(big[6] && n(small) === n(big) && Object.keys(small).every(q => +q < 11.5) && a === b, `${g}: as many dots without a mouse as with one, hit the same (their sizes: loops.js dots)`, [n(big), n(small)]); }
      /* its switches: layers and names are independent */
      const text = () => { const v = R, c = kit(NEW).context({width: 9, height: 9}); Object.assign(v, {s: 1, d: 1, w: 900, h: 700, x: G.size[0] * 10, y: G.size[1] * 10, glow: [], mv: false}); v.tags = run('regionTags')(v); v.things(c); run('drawNames')(v, c); const t = c.ops.filter(q => q.k === 'fillText' && !/^\d+$/.test(q.a[0])).map(q => q.a[0]); return [t.length, c.ops.length, t.every(q => G.list.some(m => m.n === q))]; };
      const set = (layers, names) => { run(`opts.layers = ${layers ? 'null' : 'false'}; opts.all = ${layers && gen !== 'gen3/frlg'}; opts.names = ${names}`); return text(); }, both = set(true, true), marks = set(true, false), places = set(false, true), none = set(false, false), hit = R.marks.slice(0, 400).some(k => { const h = R.hit(...R.markPos(k), false); return h && h.mark; }); set(true, true);
      ok(both[0] > places[0] && places[0] > 3 && places[2] && !marks[0] && marks[1] > none[1] && !none[0] && !hit, `${g}: overworld: layers and names: both; layers off: the names of the places only; names off: no text but the trainers' numbers; both off: neither, and no exit to tap`, {'texts, all that is drawn': [both, marks, places, none].map(q => q.slice(0, 2).join('/')).join('  ')});
    }
    const state = () => run('JSON.stringify([readOpts().labels, readOpts().names, readOpts().lines, layered(), onlyMap])'), o = state(); run(`cur = G.list[0]; $('labelBtn').onclick(); $('showBtn').onclick()`); const q = state(); run(`$('nameBtn').onclick(); $('lineBtn').onclick(); $('allBtn').onclick()`); const r = state(), kept = JSON.parse(p.kept.get('shinxmap.v1.options')); run('cur = null; show(G.list[0].id)');
    ok(o === '[true,true,true,true,false]' && q === '[false,true,true,true,true]' && r === '[false,false,false,false,true]' && [kept.labels, kept.names, kept.lines, kept.layers].every(q => q === false) && !('onlyMap' in kept) && run('onlyMap') === false, `${gen}: everything is on at first; each button is its own switch and remembered, but the layers of the open map: on again on every map that opens`, [o, q, r]);
  }
  for (const gen of Object.keys(GAMES)) {
    const html = fs.readFileSync(path.join(NEW, gen, 'index.html'), 'utf8'), l = [...html.matchAll(/<button[^>]*id="(roomBtn|lineBtn|nameBtn|allBtn|showBtn|labelBtn)"[^>]*>/g)], of = (t, k) => (new RegExp(` ${k}="([^"]*)"`).exec(t) || [])[1];
    ok(l.map(q => q[1]).join() === 'roomBtn,lineBtn,nameBtn,allBtn,showBtn,labelBtn' && l.every(q => of(q[0], 'title') && of(q[0], 'title') === of(q[0], 'aria-label')), `${gen}: interiors, connections, names, layers in this order; each title is its label`);
  }
  console.table(table);
}

async function taps(old, only) {
  for (const [gen, games] of Object.entries(GAMES)) {
    if (only && !games.includes(only)) continue; const p = start(NEW, gen), q = old && start(old, gen); for (const o of [p, q]) if (o) o.run('var wear2 = (m, i) => { Object.assign(m, m.looks[i]); m.look = i; m.self = m.doors = null; }');
    for (const g of games.filter(g => !only || g === only)) {
      const G = p.game(g), G0 = q && q.game(g), {run} = p, V = run('local'), W = q && q.run('local'), bad = [], n = {exits: 0, things: 0, taps: 0, 'on a name': 0, 'of these the name\'s': 0}; let last = null;
      const key = h => h && h.key, spots = m => [...m.m.filter(k => k.c.length).map(k => [k.c.reduce((a, c) => a + c[0], 0) / k.c.length, k.c.reduce((a, c) => a + c[1], 0) / k.c.length, k]), ...[...run('entries')(m).map(e => [e.x, e.y]), ...[...m.vi, ...m.hi].map(i => [i[0], i[1]]), ...m.xt.map(i => [i[1], i[2]])].map(a => [...a, null])];
      for (const [nr, m] of G.list.entries()) for (const [look, wear] of looks(run, m).entries()) {
        wear(); const m0 = q && G0.list[nr], all = spots(m); if (q) looks(q.run, m0)[look](); if (q && m0.n !== m.n) { bad.push([m.n, 'not the same map', m0.n]); continue; } n.exits += all.filter(a => a[2]).length; n.things += all.filter(a => !a[2]).length;
        for (const s of [1 / 3, 2 / 3, 4 / 3, 2]) {
          p.view(m, 375, 320, 1.5, s * 1.5); const tags = asKept(m, run('tagsOf')(m, s, 1)), before = last; last = tags; if (q) q.view(m0, 375, 320, 1.5, s * 1.5);
          for (const [x, y, k] of all) {
            V.x = (x + .5) * 16 - 187.5 / s; V.y = (y + .5) * 16 - 160 / s; if (q) { W.x = V.x; W.y = V.y; }
            for (const touch of [true, false]) for (const [dx, dy] of [[0, 0], ...[8, 14, 19, 26].flatMap(r => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4)]))]) {
              const X = 187.5 + dx, Y = 160 + dy; V.tags = null; const want = q ? W.hit(X, Y, touch) : V.hit(X, Y, touch); V.tags = tags; const got = V.hit(X, Y, touch), on = run('wordAt')(V, X, Y, touch ? 20 : 3), mine = on && run('wordHit')(V, on); n.taps++; if (on) n['on a name']++;
              if (want ? key(got) !== key(want) : on ? key(got) !== key(mine) || (on.a ? got.mark !== on.k : Math.abs(got.x + .5 - (on.at[0] / V.s + V.x) / 16) > 1 || Math.abs(got.y + .5 - (on.at[1] / V.s + V.y) / 16) > 1) : got) bad.push([m.n, s, x, y, touch ? 'finger' : 'mouse', [dx, dy].map(Math.round), key(got), 'want', key(want)]); if (!want && on) n['of these the name\'s']++;
              if (!dx && !dy && !want) bad.push([m.n, s, x, y, 'nothing there']);
              if (before && before.m !== m.m) { V.tags = before; if (key(V.hit(X, Y, touch)) !== key(want)) bad.push([m.n, s, x, y, 'a name of the map before']); }
            }
          }
        }
      }
      /* zoomed out, where the names are smaller: a finger on one, or as near to it as an exit may be missed by, still finds an exit or what is nearer; never less than an exit itself takes */
      { let tried = 0; const off = []; for (const m of G.list) { p.view(m, 375, 320, 1.5, .5); const q = run('tagsOf')(m, 1 / 3, 1), tags = asKept(m, q); V.tags = tags; V.x = V.y = 0; Object.assign(V, {w: m.pw / 3, h: m.ph / 3}); for (const {k, a} of q.exits) for (const [x, y] of [[(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], [(a[0] + a[2]) / 2, a[1] - 15], [(a[0] + a[2]) / 2, a[3] + 15], [a[0] - 15, (a[1] + a[3]) / 2], [a[2] + 15, (a[1] + a[3]) / 2]]) { V.tags = tags; tried++; const h = V.hit(x, y, true); V.tags = null; const o = V.hit(x, y, true); if (o ? !h || h.key !== o.key : !h || !h.mark) off.push([m.n, k.c[0], key(h), key(o)]); } }
        ok(tried > 100 && !off.length, `${g}: at 5.3 pixels a tile a tap on a name or 15 pixels beside it goes through an exit, unless it means a thing there`, off.length ? [off.length, ...off.slice(0, 5)] : tried); }
      ok(n.exits && !bad.length, `${g}: a tap on or beside an exit or a thing means what it does ${q ? 'in the older build' : 'without names'}; names get the rest`, bad.length ? [bad.length, ...bad.slice(0, 5)] : n);

      /* the page's own layout, on four windows: how a map opens, and how one arrives at each exit */
      const under = [], el = i => run(`$('${i}')`); el('mapRow').offsetHeight = 46; let seen = 0;
      for (const [w, h] of [[375, 629], [375, 553], [320, 568], [700, 962]]) { run('document.documentElement').clientHeight = h; for (const i of ['body', 'pane']) { el(i).clientWidth = w; el(i).clientHeight = h - 62; } V.o.hidden = null; V.fitted = false; p.box({devicePixelRatio: 3});
        for (const m of G.list) for (const a of [null, ...m.m.filter(k => k.c.length)]) { run('show')(m.id, a && [m.id, ...a.c[0]], null, null); for (const [x, y, k] of a ? spots(m).filter(q => q[2] === a) : spots(m)) { const X = ((x + .5) * 16 - V.x) * V.s, Y = ((y + .5) * 16 - V.y) * V.s; seen++; if (Y > V.h - 54 && Y < V.h - 8 && X > 0 && X < w && m.ph * V.s <= V.h - 54 + .5) under.push([m.n, w, x, y, a ? 'on arrival' : 'at first']); if (Y > V.h + .5 && a) under.push([m.n, w, x, y, 'outside']); } } }
      ok(seen && !under.length, `${g}: no exit or thing under the buttons of an open map that leaves room for them, and none outside the window on arrival, on four upright windows (larger maps: bottom.js)`, under.length ? [under.length, ...under.slice(0, 5)] : seen); run('cur = null');

      /* the overworld without layers: no scores, nothing they could move */
      if (g === 'gold' || g === 'crystal') { run('layRegion(true)'); run(`opts.id = {gold: 42, crystal: 42}`); const R = run('region'), m = R.maps.find(m => m.out && m.hb && m.hb.length > 3); R.pad = () => [0, 0, 0, 0];
        const look = (hb, on) => { run(`opts = {...opts, ...layersTo(${on}), hb: ${hb}}`); Object.assign(R, {s: 1, d: 1.5, w: 375, h: 600, x: m.rx + m.hb[0][0] * 16 - 187, y: m.ry + m.hb[0][1] * 16 - 300, glow: [], mv: false}); R.turnOf = (R.turnOf || 0) + 1; R.tags = run('regionTags')(R); const c = kit(NEW).context({width: 9, height: 9}); R.things(c); run('drawNames')(R, c); return JSON.stringify(c.ops); };
        ok(look(true, true) !== look(false, true) && look(true, false) === look(false, false), `${g}: scores of trees with the layers of the overworld, none without them`); run(`opts = {...opts, ...layersTo(true), hb: false}`); }
    }
  }
}

/* the squares of the overworld without a mouse: 3 pixels furthest out, then in line with the scale up to what stands there closer in. With a mouse, and under a finger, nothing is new. And the counts behind the names of places */
async function dots(old, only) {
  const table = [];
  for (const [gen, games] of Object.entries(GAMES)) {
    if (only && !games.includes(only)) continue; const p = start(NEW, gen), q = old && start(old, gen), G3 = gen === 'gen3/frlg';
    for (const g of games.filter(g => !only || g === only)) for (const inside of [true, false]) {
      const set = o => { const G = o.game(g), {run} = o; run(`opts.inside = ${inside}; opts.all = ${!G3}; opts.layers = null; opts.names = true; layRegion(${inside})`); const R = run('region'); Object.assign(R, {hover: null, press: null, pulse: null, slack: null, fitted: false, tags: null, mv: false, turnOf: (R.turnOf || 0) + 1}); R.pad = () => [54, 0, 0, 0]; return [G, R]; };
      const [G, R] = set(p), {run} = p, ops = (o, V, s) => { Object.assign(V, {s, glow: []}); const c = kit(NEW).context({width: 9, height: 9}); o.run('drawRegionThings')(V, c); return c.ops; };
      /* one of each kind, alone on its tile: [kind, map, x, y in tiles, exit] */
      const alone = (m, x, y, k) => [...run('entries')(m).map(e => [e.x, e.y]), ...[...m.vi, ...m.hi].map(i => [i[0], i[1]]), ...m.xt.map(i => [i[1], i[2]]), ...m.m.filter(e => e.c.length && e !== k).flatMap(e => e.c)].filter(a => Math.abs(a[0] - x) < .9 && Math.abs(a[1] - y) < .9).length === (k ? 0 : 1), picks = [], add = (kind, m, x, y, k) => { if (!picks.some(a => a[0] === kind) && alone(m, x, y, k)) picks.push([kind, m, x, y, k]); };
      for (const m of R.maps) { for (const t of m.tr) add('trainer', m, t.x, t.y); for (const i of m.vi) add('item', m, i[0], i[1]); for (const i of m.hi) add('hidden item', m, i[0], i[1]); for (const t of m.pm) add('Pokemon', m, t.x, t.y); for (const k of m.m) if (k.c.length) add(k.k === 'edge' ? 'map edge' : 'exit', m, k.c.reduce((a, c) => a + c[0], 0) / k.c.length, k.c.reduce((a, c) => a + c[1], 0) / k.c.length, k); }
      /* how wide what is drawn around that point is, outlines included */
      const size = (list, V, [, m, x, y]) => { const X = (m.rx + (x + .5) * 16 - V.x) * V.s, Y = (m.ry + (y + .5) * 16 - V.y) * V.s; let most = 0; for (const o of list) { const line = /stroke/.test(o.k) ? o.lineWidth : 0; let b = /Rect$/.test(o.k) ? o.a : null; if (!b && Array.isArray(o.a[0]) && o.a[0].length === 1) { const [n, a, c, w, h] = o.a[0][0]; b = n === 'rect' ? [a, c, w, h] : n === 'arc' ? [a - w, c - w, 2 * w, 2 * w] : null; } if (b && Math.abs(b[0] + b[2] / 2 - X) < .02 && Math.abs(b[1] + b[3] / 2 - Y) < .02) most = Math.max(most, b[2] + line); } return most; };
      for (const [win, w, h, d] of [['phone', 375, 629, 1.5], ['tablet', 1024, 768, 1]]) {
        const look = s => { const l = {}; for (const a of picks) { R.x = a[1].rx + a[2] * 16 - w / 2 / s; R.y = a[1].ry + a[3] * 16 - h / 2 / s; l[a[0]] = size(ops(p, R, s), R, a); } return l; };
        Object.assign(R, {w, h, d}); run('dotSize = 3'); const all = [...R.maps]; R.maps = all.filter(m => picks.some(a => a[1].id === m.id)); run('opts.inside = false; opts.lines = false'); const far = R.far(), top = 10.9 / 16, bad = [], steps = []; for (let s = far; s < top; s *= 1.01) steps.push(s); const l = steps.map(look), kinds = picks.map(a => a[0]), first = l.map(o => kinds.map(k => o[k])); let jump = 0;
        kinds.forEach((k, j) => { const at = i => first[i][j], end = k === 'map edge' ? 10 : /exit/.test(k) ? 6 : 7;
          if (G3) { steps.forEach((s, i) => { if (Math.abs(s * 16 - end) > .02 && (s * 16 < end ? at(i) : at(i) < 11.4)) bad.push([k, s * 16, at(i)]); }); return; }      // no exits there below that, as ever
          if (far * 16 < end && Math.abs(at(0) - 3) > 1e-6) bad.push([k, 'furthest out', at(0)]);
          for (let i = 1; i < steps.length; i++) { const n = at(i) - at(i - 1); jump = Math.max(jump, n); if (n < -1e-6 || n > 1) bad.push([k, +(steps[i] * 16).toFixed(2), at(i - 1), at(i)]); }
          const under = steps.map((s, i) => [s, at(i)]).filter(q => q[0] * 16 < end); if (under.length > 2) { const [a, b] = [under[0], under[under.length - 1]]; for (const [s, n] of under) if (Math.abs(n - a[1] - (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0])) > 1e-6) bad.push([k, 'not a line', s * 16, n]); } });
        ok(kinds.length >= (G3 ? 1 : 3) && !bad.length, G3 ? `${g}, ${win}${inside ? '' : ', without interiors'}: exits as before: markers from 6 px a tile on, map edges from 10, nothing below` : `${g}, ${win}${inside ? '' : ', without interiors'}: ${kinds.join(', ')}: 3 px furthest out, in line with the scale, never smaller on the way in, no jump`, bad.length ? [bad.length, ...bad.slice(0, 5)] : {'px a tile furthest out': +(far * 16).toFixed(2), 'most from 1% to the next': +jump.toFixed(2)});
        if (!G3 && inside && ['red', 'crystal'].includes(g)) for (const k of [far * d, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1].filter((k, i) => !i || k > far * d + 1e-6)) { const o = k / d * 16 < 11 ? look(k / d) : null; if (o) table.push({game: g, window: win, step: +k.toFixed(3), 'px a tile': +(k / d * 16).toFixed(2), ...Object.fromEntries(Object.entries(o).map(q => [q[0], +q[1].toFixed(1)]))}); }
        R.maps = all; run(`opts.inside = ${inside}; opts.lines = true`);
        if (q) { const [, W] = set(q); Object.assign(W, {w, h, d}); let same = 0, hits = 0; const off = []; for (const [o, V] of [[p, R], [q, W]]) { V.turnOf++; V.x = V.X0; V.y = V.Y0; ops(o, V, far); }      // the lists of dots are made in the first frame, which leaves other pens behind
          for (const s of [far, .05, .1, .2, .3, .37, .4, .43, .45, .6, .7]) { for (const V of [R, W]) { V.x = V.X0 + V.W * .4 - w / 2 / s; V.y = V.Y0 + V.H * .5 - h / 2 / s; }
            run('dotSize = 6'); q.run('dotSize = 6'); if (JSON.stringify(ops(p, R, s)) !== JSON.stringify(ops(q, W, s))) off.push([s, 'with a mouse']); same++; run('dotSize = 3'); q.run('dotSize = 3');
            for (const a of picks) for (const o of [0, 4, 9, 15, 20, 24]) { const at = V => [(a[1].rx + (a[2] + .5) * 16 - V.x) * s + o, (a[1].ry + (a[3] + .5) * 16 - V.y) * s], say = h => h && h.key; for (const touch of [true, false]) if (say(R.hit(...at(R), touch)) !== say(W.hit(...at(W), touch))) off.push([s, a[0], o, 'hit']); const t = o => o === p ? run('thingAt')(R, ...at(R), 20) : q.run('thingAt')(W, ...at(W), 20); if (say(t(p)) !== say(t(q))) off.push([s, a[0], o, 'thing']); hits += 3; } }
          ok(!off.length, `${g}, ${win}: with a mouse every rectangle and line as in the older build; what a finger or mouse hits too`, off.length ? off.slice(0, 5) : [same, hits]); }
      }
      if (!inside) continue;
      /* behind the names of places: a count while progress is tracked, whether the layers are on or not. The names button takes both away. FireRed tracks nothing */
      const say = (on, layers, names) => { run(`opts = {...opts, ...layersTo(${layers}), on: ${on && !G3}, names: ${names}}`); const m = R.maps.find(m => m.n === 'Pallet Town' || m.n === 'Cherrygrove City'); Object.assign(R, {s: 1, d: 1, w: 900, h: 700, x: m.rx + m.pw / 2 - 450, y: m.ry + m.ph / 2 - 350, glow: [], turnOf: R.turnOf + 1}); R.tags = run('regionTags')(R); const c = kit(NEW).context({width: 9, height: 9}); run('drawNames')(R, c); const t = c.ops.filter(o => o.k === 'fillText').map(o => o.a[0]), n = run('tally')(m); return {names: t.filter(q => G.list.some(m => m.n === q)).length, counts: t.filter(q => /^  \d+\/\d+$/.test(q)).length, rest: t.filter(q => !/^  \d+\/\d+$/.test(q) && !G.list.some(m => m.n === q)).length, own: t[t.indexOf(m.n) + 1] === `  ${n[0]}/${n[1]}`, marks: ops(p, R, 1).length}; };
      const r = [say(true, false, true), say(false, false, true), say(true, false, false), say(false, false, false), say(true, true, true), say(true, true, false)], [both, bare, hid, none, lit, dark] = r;
      ok(both.names > 0 && (G3 ? !both.counts : both.counts > 0 && both.own && lit.counts > 0) && !both.rest && both.marks === bare.marks && bare.names > 0 && !bare.counts && !bare.rest && [hid, none].every(q => !q.names && !q.counts && !q.rest && q.marks === bare.marks) && !dark.names && !dark.counts && lit.marks > both.marks, `${g}: layers off: names of places${G3 ? '' : ' with their counts while tracking, bare without'}; names off: neither, as with the layers on; no marks in any of the four`, r); run('opts = {...opts, ...layersTo(true), on: false, names: true}');
    }
  }
  if (table.length) console.table(table);
}

module.exports = {start, GAMES, own, NEW};
if (require.main === module) (async () => {
  if (part === 'data') await data(); else if (part === 'names') await names(old); else if (part === 'taps') await taps(old, all); else if (part === 'dots') await dots(old, all); else if (['zoom', 'slide', 'film', 'glide'].includes(part)) await require('./loops_zoom.js')[part](old, all); else await require('./loops_px.js')[part](old, all);
  done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
