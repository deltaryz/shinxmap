// FireRed and LeafGreen without a browser: "Show alternate map". Both looks of each map at every step against the ROM, there and back, what the overworld shows, lines and exits, what is stored, and what a swap costs.
// python3 tests/gen3_states.py ROM POKEFIRERED OUT.json; node tests/gen3_states.js OUT.json
const fs = require('fs'), crypto = require('crypto'), {page} = require('./page.js'), {ok, done} = require('./lib_ok.js'), KEY = 'shinxmap.v1.alt.frlg';
if (!process.argv[2]) { console.error('node tests/gen3_states.js OUT.json'); process.exit(2); }
const want = JSON.parse(fs.readFileSync(process.argv[2])), names = Object.keys(want); let painted = 0;      // pixels put on any canvas

/* a canvas that holds pixels, never scaled, as in gen3_pixels.js */
function canvas(w = 0, h = 0) {
  const c = {px: new Uint32Array(w * h), get width() { return w; }, set width(v) { w = v; c.px = new Uint32Array(w * h); }, get height() { return h; }, set height(v) { h = v; c.px = new Uint32Array(w * h); }}, ctx = {canvas: c, imageSmoothingEnabled: false};
  const lay = (from, row, sx, sy, W, H, x, y) => { for (let j = Math.max(0, -y); j < H && y + j < h; j++) for (let i = Math.max(0, -x); i < W && x + i < w; i++) { const v = from[(sy + j) * row + sx + i]; if (v >>> 24) { c.px[(y + j) * w + x + i] = v; painted++; } } };
  ctx.createImageData = (W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)});
  ctx.putImageData = (img, x, y, sx = 0, sy = 0, W = img.width, H = img.height) => lay(new Uint32Array(img.data.buffer), img.width, sx, sy, W, H, x + sx, y + sy);
  ctx.drawImage = (img, ...a) => { const [sx, sy, sw, sh, x, y, W, H] = a.length === 8 ? a : [0, 0, img.width, img.height, ...a]; if (sw !== W || sh !== H) throw new Error(`scaled: ${a}`); lay(img.px, img.width, sx, sy, W, H, x, y); };
  ctx.fillRect = (x, y, W, H) => { for (let j = Math.max(0, y); j < Math.min(h, y + H); j++) for (let i = Math.max(0, x); i < Math.min(w, x + W); i++) c.px[j * w + i] = 0xff00ff00; };
  c.getContext = () => ctx; return c;
}
const START = `document.createElement = () => canvas(); G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered'); setMode(); opts.inside = true; layRegion(true)`;
function start(stored) { const p = page('gen3/frlg'); if (stored !== undefined) p.kept.set(KEY, stored); p.box({canvas}); p.run(START); p.run(`$('altBtn').setAttribute = (k, v) => { $('altBtn')[k] = v; }`); return p; }
const p = start(), {run} = p, get = q => JSON.parse(run(`JSON.stringify(${q})`)), press = () => run(`$('altBtn').onclick()`), open = c => run(`openMap(G.list.find(m => m.c === '${c}').id, null, true)`), clear = () => run(`for (const c of chunks.values()) c.width = c.height = 0; chunks.clear(); chunkPx = 0`);

/* the open map as it is drawn, at a step */
function shot(level) {
  const W = run('cur.pw') >> level, H = run('cur.ph') >> level, c = canvas(W, H), k = 1 / (1 << level); p.box({ctx: c.getContext()});
  run(`Object.assign(local, {x: 0, y: 0, s: ${k}, d: 1, w: ${W * (1 << level)} * ${k}, h: ${H * (1 << level)} * ${k}}); local.ground(ctx, ${k}, levelOf(${k})); trimChunks()`); return {W, H, px: c.px};
}
const hash = ({px}) => { const b = Buffer.alloc(px.length * 3); px.forEach((v, i) => { b[i * 3] = v; b[i * 3 + 1] = v >> 8; b[i * 3 + 2] = v >> 16; }); return crypto.createHash('sha256').update(b).digest('hex'); };
function shrink({W, H, px}, level) {
  const f = 1 << level, w = W >> level, h = H >> level, out = new Uint32Array(w * h), n = f * f, q = v => Math.floor((v + n / 2) / n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const c = px[(y * f + j) * W + x * f + i]; r += c & 255; g += c >> 8 & 255; b += c >> 16 & 255; } out[y * w + x] = (0xff000000 | q(b) << 16 | q(g) << 8 | q(r)) >>> 0; }
  return out;
}
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/* ---------- the button ---------- */
{ const l = get('G.list.map(m => [m.c, (openMap(m.id, null, true), $("altBox").hidden), $("altBtn")["aria-pressed"]])'), on = l.filter(q => !q[1]).map(q => q[0]); ok(l.length === 415 && on.sort().join() === [...names].sort().join() && l.every(q => q[1] || q[2] === false), `the button is on the ${names.length} maps that have two states and on none of the other ${415 - names.length}, not pressed`, on.length); }

/* ---------- pixels: both looks, every step, and the first again. The view does not move ---------- */
{ const bad = []; let n = 0, moved = 0;
  for (const c of names) {
    open(c); const first = [0, 1, 2, 3, 4].map(shot);
    for (const i of [0, 1, 0]) {
      if (i || n && get('cur.look')) { run('Object.assign(local, {x: 5, y: 7, s: 2})'); press(); moved += get('[local.x, local.y, local.s]').join() !== '5,7,2'; }
      const one = shot(0); n += one.px.length; if (hash(one) !== want[c].looks[i]) bad.push(`${c} ${i}`); if (get('$("altBtn")["aria-pressed"]') !== (i === 1)) bad.push(c + ' pressed');
      for (const level of [1, 2, 3, 4]) if (!same(shot(level).px, shrink(one, level))) bad.push(`${c} ${i} 1:${1 << level}`);
      if (!i) for (const level of [0, 1, 2, 3, 4]) if (!same(shot(level).px, first[level].px)) bad.push(`${c} not back, 1:${1 << level}`);
    }
  }
  ok(!bad.length, `both looks of ${names.length} maps, open, and back again: every pixel as in the ROM, from 1:1 to 1:16`, bad.length ? bad.slice(0, 6) : n + ' pixels at 1:1'); ok(!moved, '  the window stays where it is, and its zoom'); }

/* ---------- the overworld: what is repaired in place is what a new picture would be ---------- */
{ const bad = []; let n = 0, most = 0;
  for (const inside of [true, false]) { clear(); run(`layRegion(${inside})`); const views = [3, 4].flatMap(l => (inside ? [false, true] : [false]).map(i => [l, i])), on = names.filter(c => run(`region.maps.some(m => m.c === '${c}')`)), pieces = () => get(`[...chunks.keys()].filter(k => !k.startsWith('world')).length`); n += on.length;
    const all = () => views.map(([l, i]) => run(`world(${l}, ${i})`).px.slice()), before = all();
    for (const back of [false, true]) {
      for (const c of on) { open(c); run('for (const m of region.maps.filter(m => m.looks)) chunk(m, 1, 0, 0)'); const k = pieces(); press(); most = Math.max(most, k - pieces()); }      // one after the other, on pictures that are there
      const got = all(); for (const [l, i] of views) run(`chunks.delete(worldKey(${l}, ${i}))`); all().forEach((q, v) => { if (!same(q, got[v])) bad.push([inside, back, views[v]]); if (same(q, before[v]) !== (back || !views[v][1] && !on.some(c => run(`G.list.find(m => m.c === '${c}' && m.out)`)))) bad.push(['before', inside, back, views[v]]); });
    } }
  ok(!bad.length && n > names.length, 'the overworld from 1:8 on, with and without interiors: every map swapped in place, and back, leaves the picture that a new one would be', bad.length ? bad.slice(0, 5) : n + ' maps'); ok(most === 1, '  and each swap drops the pieces of its own map only', most); clear(); run('layRegion(true)'); }

/* ---------- exits and lines ---------- */
{ const find = c => `G.list.find(m => m.c === '${c}')`, ways = c => get(`${find(c)}.m.length`), lines = () => get('linesOf().map(l => l.slice(0, 4).join()).sort()'), all = lines(), bad = [], rows = [];
  const DOORS = {CELADON_CITY_GAME_CORNER: [0, 1], THREE_ISLAND_DUNSPARCE_TUNNEL: [0, 1], MT_EMBER_EXTERIOR: [0, 1], SIX_ISLAND_RUIN_VALLEY: [0, 1], FIVE_ISLAND_MEADOW: [0, 1], SEVEN_ISLAND_HOUSE_ROOM1: [0, 1], POKEMON_LEAGUE_LORELEIS_ROOM: [0, 1], POKEMON_LEAGUE_BRUNOS_ROOM: [0, 1], POKEMON_LEAGUE_AGATHAS_ROOM: [0, 1], POKEMON_LEAGUE_LANCES_ROOM: [0, 1], SEAFOAM_ISLANDS_B3F: [1, 0]};
  for (const c of names) { const a = ways(c); open(c); const marks = get('local.marks.length'); press(); const b = ways(c), l = lines(), more = l.filter(q => !all.includes(q)).length, less = all.filter(q => !l.includes(q)).length, d = DOORS[c] || [0, 0]; if (b - a !== d[1] - d[0] || get('local.marks.length') - marks !== (DOORS[c] ? c === 'SEAFOAM_ISLANDS_B3F' ? get('local.marks.length') - marks : 1 : 0)) bad.push([c, a, b]); if (d[1] ? more < 1 || less : !d[0] && (more || less)) bad.push([c, 'lines', more, less]); if (d[0] || d[1]) rows.push(`${get('cur.n')} +${more} -${less}`); press(); if (lines().join() !== all.join()) bad.push([c, 'lines not back']); }
  ok(!bad.length, 'eleven maps have an exit in one state only; it comes and goes with its line, on all others nothing changes', bad.length ? bad.slice(0, 6) : rows.join(', '));
  /* from the other side: the stairs of the Hideout still lead up to the Game Corner */
  const up = get(`${find('ROCKET_HIDEOUT_B1F')}.m.some(k => k.d.some(d => d[0] === ${find('CELADON_CITY_GAME_CORNER')}.id))`); ok(up, '  the way back out of the Rocket Hideout is always there');
  /* a tap on the place */
  open('CELADON_CITY_GAME_CORNER'); const hit = () => get(`(() => { const v = local, k = cur.looks[1].m.find(k => k.on === 1); Object.assign(v, {x: 0, y: 0, s: 4, w: 1e6, h: 1e6}); const h = v.hit(...v.markPos(k), false); return !!h && h.mark === k; })()`), a = hit(); press(); const b = hit(); press(); ok(!a && b && !hit(), '  a tap on the stairs of the Game Corner finds them only when they are there', [a, b]); }

/* ---------- what is kept ---------- */
{ const {kept} = p, before = JSON.parse(kept.get(KEY)); ok(names.every(c => before[c] === 0) && Object.keys(before).length === names.length, 'what is stored: the state last shown, by the name of the map', kept.get(KEY).length + ' bytes for all maps');
  open('CELADON_CITY_GAME_CORNER'); press(); open('MT_EMBER_EXTERIOR'); press(); const looks = q => JSON.parse(q.run('JSON.stringify(G.list.filter(m => m.looks && m.look).map(m => m.c))')).sort().join(), two = 'CELADON_CITY_GAME_CORNER,MT_EMBER_EXTERIOR'; const again = start(kept.get(KEY)); ok(looks(p) === two && looks(again) === two, 'after loading again both maps, and only they, still show the other state', looks(again));
  const w = q => q.run('world(3, true)').px, l = q => q.run('linesOf().length'); clear(); ok(same(w(p), w(again)) && l(p) === l(again), '  on the overworld too, with the same lines', l(again)); again.run(`openMap(G.list.find(m => m.c === 'MT_EMBER_EXTERIOR').id, null, true)`); ok(again.run('$("altBtn")["aria-pressed"]') === true, '  and the button is pressed when one opens it');
  for (const junk of ['{', 'null', '[1,2]', '7', '{"MT_EMBER_EXTERIOR":2,"PALLET_TOWN":1,"__proto__":1}']) { let r; try { r = looks(start(junk)); } catch (e) { r = e.message; } ok(r === '', '  nonsense in the storage is nothing chosen: ' + junk, r); }
  const none = start(); ok(!none.kept.has(KEY), 'who never presses the button has nothing stored'); }

/* ---------- cost ---------- */
{ const rows = []; let peak = 0; clear(); run('world(3, true); world(4, true); world(3, false); world(4, false)');
  for (const c of names) { open(c); shot(0); const px = run('chunkPx'), ms = []; let n = 0; for (let i = 0; i < 6; i++) { painted = 0; const t = performance.now(); press(); ms.push(performance.now() - t); n = painted; shot(0); } peak = Math.max(peak, Math.abs(run('chunkPx') - px)); rows.push([c, ms.sort((a, b) => a - b)[3], n, run('cur.pw * cur.ph')]); }
  rows.sort((a, b) => b[1] - a[1]); console.log(`     a swap with all pictures of the overworld in memory, in Node: ${rows[0][1].toFixed(1)} ms at most (${rows[0][0]}), half of them under ${rows[22][1].toFixed(1)}; it paints ${Math.max(...rows.map(q => q[2]))} pixels at most on the overworld. More canvases than before: ${peak} pixels`); ok(!peak, 'a swap needs no more canvas memory than before');
  const bytes = get(`G.list.filter(m => m.looks).reduce((a, m) => a + m.looks[1].blk.byteLength, 0)`), d = JSON.parse(run(`readFile('gen3/frlg/data/frlg.json')`)); console.log(`     the second blocks take ${bytes} bytes in memory, ${Object.values(d.maps).reduce((a, m) => a + (m.alt ? JSON.stringify(m.alt).length : 0), 0)} in the file`); }
done();
