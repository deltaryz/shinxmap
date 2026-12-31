// Arranges the names of exits on the overworld beforehand: site/<gen>/data/names-*.json, read by arrangedExits() and arrangedPlaces() in draw.js. The page's own code does it (tests/page.js), with real letters (Skia), so the file holds what the page would find by itself with nothing ticked, or something with more names.
// Run it again after a change to map data, names, fonts, interiors, or to thingNames(), exitWork(), roomyWork(), placeNames() and the sizes in draw.js: the page checks for itself only that no name covers anything (nudgeWork()), but an exit that is new in the list of a map would shift the others' numbers.
//
//     NODE_PATH=../.tools/canvas/node_modules node names_build.js [JOBS]        all games; JOBS at a time, 6 if left out. Then pack.py, pwa.py
//     ... node names_build.js part GAME OUT.json                               one game
//     ... node names_build.js join FOLDER                                      the files from the parts
//
const fs = require('fs'), path = require('path'), zlib = require('zlib'), {spawn} = require('child_process'), HERE = __dirname, SITE = path.join(HERE, 'site');
const GAMES = {gen1: ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'], gen2: ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp'], 'gen3/frlg': ['firered']}, genOf = g => Object.keys(GAMES).find(k => GAMES[k].includes(g)), FILES = {'names-rb': ['red', 'blue', 'red-jp', 'green', 'blue-jp'], 'names-y': ['yellow', 'yellow-jp'], 'names-gs': ['gold', 'silver', 'gold-jp', 'silver-jp'], 'names-c': ['crystal', 'crystal-jp'], 'names-frlg': ['firered']};
const ZOOMS = [2 / 3, .75, .8, .9, 1.1], PHONES = [2.25, 2.55, 3.45];      // a browser's page zoom other than 1.25, 1.5, 1.75, on a screen of 1 and of 2 real pixels per CSS pixel; an iPhone's, 75, 85 and 115%. Firefox rounds these its own way: there the page looks for places itself where a name finds none
const RATIOS = [1, 2, 3, 1.25, 1.5, 1.75, 2.5, 2.625, 2.75, 3.5, ...ZOOMS, ...ZOOMS.map(z => 2 * z), ...PHONES], DENSE = [1, 2, 3];      // real pixels per CSS pixel; half as many are drawn from 2 on, but for "Use retina resolution"
const mark = n => String.fromCharCode(n < 57 ? n + 35 : n < 91 ? n + 36 : n + 70);
/* the scales the overworld rests at on those screens: [pixels a tile, canvas pixels per CSS pixel] */
function scales(limit, least) {
  const l = new Map(); for (const d of [...RATIOS.map(r => r >= 2 ? r / 2 : r), ...DENSE.filter(r => r >= 2)]) for (const k of [1 / 4, 1 / 2, ...Array(40).keys()].filter(Boolean)) { const c = 16 * k / d; if (c >= least && k <= limit(d) + 1e-9) if (!l.has(+c.toFixed(9))) l.set(+c.toFixed(9), d); }
  return [...l].sort((a, b) => a[0] - b[0]);
}
function open(game) {
  const K = require('@napi-rs/canvas'), {page} = require('./tests/page.js'), gen = genOf(game), p = page(gen), {run} = p;
  for (const [f, n] of [['grotesk', 'Grotesk'], ['inter', 'Inter']]) K.GlobalFonts.registerFromPath(path.join(SITE, 'shared/fonts', f + '.woff2'), n);
  p.box({newCanvas: () => K.createCanvas(8, 8)}); run('document.createElement = () => newCanvas()'); if (gen === 'gen3/frlg') run(`G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered')`); else p.load(game); run(`G.arranged = null; opts = {...opts, ...layersTo(true), names: true, inside: true, on: false, hide: false, hb: false}; setMode(); layRegion(true)`); const R = run('region'); R.turnOf = 1; return {p, run, R, G: run('G')};
}
function part(game, out) {
  const {run, R} = open(game), t0 = Date.now(), ink = run(`tagInk = document.createElement('canvas').getContext('2d')`), max = R.o.max, C = scales(d => Math.round(max * d), run('SHOW').exits);
  const [tagsOf, taken, spotAt, exitText, wordWide, SHOW, store, hits, nameBox] = ['tagsOf', 'placesTaken', 'spotAt', 'exitText', 'wordWide', 'SHOW', 'tagStore2', 'hits', 'nameBox'].map(run), cols = [], odd = []; let more = 0;
  for (const [c, d] of C) {
    const s = c / 16, col = {}, v = Object.assign(Object.create(R), {d}), opts = run('opts'), at = taken(v, s); for (const m of R.maps) at(m);
    /* with counts, as while progress is tracked, the names of places are wider: what they lie on then */
    run('takenKept = []'); opts.on = true; const at2 = taken(v, s), wide = new Map(R.maps.map(m => [m, at2(m)])); opts.on = false; run('takenKept = []'); const l = run('placeNames')({maps: R.maps, x: 0, y: 0, s, d, w: Infinity, h: Infinity}, ink, -Infinity, -Infinity);
    for (const m of R.maps) {
      let q = tagsOf(m, s, R.turnOf, at(m)); const all = m.m.filter(k => k.c.length && c >= SHOW[k.k === 'edge' ? 'edges' : 'exits'] && !run('loopsOf')(m).tint.has(k)).length;
      /* names without room: with other names of places, or none, the others may come to stand so that there is some. The arrangement with the most names is kept (delta: missing names are not fine), if it goes with the names of things as they are */
      if (q.exits.length < all) for (const p of [wide.get(m), []]) { store.delete(m.m); const q2 = tagsOf(m, s, R.turnOf, p); if (q2.exits.length > q.exits.length && !q2.exits.some(e => q.things.some(t => hits(e.a, nameBox(t))))) { q = {...q, exits: q2.exits}; more++; } }
      const x = m.rx * s, y = m.ry * s, who = l.filter(q => q.cx + q.w / 2 > x && q.cx - q.w / 2 < x + m.pw * s && q.cy + q.h / 2 > y && q.cy - q.h / 2 < y + m.ph * s).map(q => q.m); let codes = '';
      for (const e of q.exits) {      // the choices behind a name: the place that has exactly this box
        const n = e.l.map(t => t.split(' ').length), w = Math.max(...e.l.map(t => wordWide(ink, t, e.px) + 8)); let breaks = 0, at = 0, nr = 0; for (const k of n.slice(0, -1)) { at += k; breaks |= 1 << at - 1; }
        for (; nr < 137; nr++) { const [X, Y] = spotAt(nr, e.b, w, e.t, c, m.pw * s, m.ph * s); if (X === e.X && Y === e.Y) break; } if (nr === 137) { odd.push(`${m.n} ${c}: ${exitText(e.k)}`); continue; } codes += mark(m.m.indexOf(e.k)) + mark(breaks) + mark(nr);
      }
      col[m.id] = (!who.length ? '-' : who.length === 1 && who[0] === m ? '' : who.map(m => m.id).join()) + '|' + codes;
    }
    cols.push(col);
  }
  if (odd.length) throw new Error('no such place: ' + odd.slice(0, 5).join('; '));
  fs.writeFileSync(out, JSON.stringify({game, c: C.map(q => q[0]), ids: R.maps.map(m => m.id), cols})); console.log(game, C.length, 'scales,', R.maps.length, 'maps,', more, 'with more names than at first,', (Date.now() - t0) / 1000 | 0, 's');
}
/* what games have in common is there once: text: all columns; rows: map -> numbers of its columns, one for every scale, runs of the same as -1 - how often, number; games: map -> row */
function join(dir) {
  const pack = l => { const out = []; for (const n of l) { const p = out[out.length - 1]; if (p && p[0] === n) p[1]++; else out.push([n, 1]); } return out.flatMap(([n, k]) => k > 2 ? [-1 - k, n] : Array(k).fill(n)); };
  for (const [file, games] of Object.entries(FILES)) {
    const text = [], nr = new Map(), rows = [], rowNr = new Map(), once = (l, by, k, q) => { if (!by.has(k)) { by.set(k, l.length); l.push(q); } return by.get(k); }, out = {}; let c;
    for (const g of games) { const p = JSON.parse(fs.readFileSync(path.join(dir, g + '.json'))); if (c && c.join() !== p.c.join()) throw new Error('scales'); c = p.c; out[g] = Object.fromEntries(p.ids.map(id => { const l = p.cols.map(q => 1 + once(text, nr, q[id], q[id])); return [id, once(rows, rowNr, l.join(), pack(l))]; })); }
    const to = path.join(SITE, genOf(games[0]), 'data', file + '.json'), b = JSON.stringify({c, text, rows, games: out}), z = zlib.gzipSync(b, {level: 9}); fs.writeFileSync(to, b); console.log(path.relative(SITE, to), b.length, 'bytes, packed about', z.length);
  }
}
if (require.main === module) {
  const [a, b, c] = process.argv.slice(2);
  if (a === 'part') part(b, c); else if (a === 'join') join(b);
  else { const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'names-')), todo = Object.values(GAMES).flat(); let bad = 0, n = 0;
    const next = () => { const g = todo.shift(); if (!g) return; n++; spawn(process.execPath, [__filename, 'part', g, path.join(dir, g + '.json')], {stdio: 'inherit'}).on('exit', e => { bad += !!e; n--; next(); if (!n && !todo.length) { if (bad) process.exit(1); join(dir); fs.rmSync(dir, {recursive: true}); } }); }; for (let i = 0; i < (+a || 6); i++) next(); }
}
module.exports = {GAMES, FILES, genOf, open, scales};
