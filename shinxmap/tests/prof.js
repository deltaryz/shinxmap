// Where the time goes, on every part of the site: loading, switching, dragging, zooming, open maps, panes, exports, rest. A report, it changes nothing on the site and judges nothing; prof_report.js makes the tables.
// node tests/prof.js ENGINE DEVICE GAME GROUPS MODE [SLOWER]
//   ENGINE  chromium | webkit | node (the same page and the same gestures in jsdom, with real canvases of @napi-rs/canvas: no layout, no painting, no compositor)
//   DEVICE  phone (500 x 839 CSS px, dpr 3, iPhone at 75% page zoom) | ipad (1180 x 712 CSS px, dpr 2, which calls itself a Macintosh) | desktop (1280 x 800 at 110% browser zoom)
//   GAME    red | crystal | any other one
//   GROUPS  load,switch,drag,zoom,sheet,panes,export,rest (some of them with commas, or all); names: a zoom in over the step where the names of exits come, at the busiest towns, each on a page opened for it, as the first time after loading, and `names go`: out again over that step (not in all). In its notes: how many names came, or began to go, in the worst frame, over how many frames, and how many frames painted only what had changed
//           pan: one finger over a busy town where the names of exits and the completion numbers show (tracker on, a third ticked), at .5 and 1 canvas pixels a map pixel, slow and fast: `first time`, `back`, `again`, and `glide`, a flick and what follows, there and back (not in all). Every frame notes what came and went in it; ../scratch_mock/pan/compare.js lists the longest with their causes
//   MODE    time   what every function takes, in every frame: the scripts are served with a stopwatch around their functions. The only one WebKit has
//           trace  Chromium's own record of an untouched page: script by sampling, style, layout, painting, raster, garbage collection, decoding. In Node the sampling profiler and the collector
//           count  how often each function, loop body and branch ran (V8, exact), and the calls to the canvas. The times of this run mean nothing
//           alloc  bytes made by each function (sampled every 8 KB, also what was thrown away)
//   OPTS='{"loop":true}'  options stored before the start; TAG=name goes into the name of the file; ONLY='names go': only the phases with this in their name (a pattern)
//   SLOWER  4 or 6: the processor that much slower, Chromium only
// node tests/prof.js list [webkit|chromium|node]    the commands of a whole run, in order, one a line
// Writes one JSON into OUT (default ../scratch_mock/prof/out). Needs playwright for the browsers; for node jsdom and @napi-rs/canvas on NODE_PATH. SITE=folder: another build. NET=100,8: every answer of the server 100 ms late and 8 Mbit/s (load only, default 0). HEADED=1: a window
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), http = require('http');
const [ENG, DEV = 'phone', GAME = 'red', GROUPS = 'all', MODE = 'time', SLOWER = '1'] = process.argv.slice(2), SITE = path.resolve(process.env.SITE || path.join(__dirname, '../site')), OUT = path.resolve(process.env.OUT || path.join(__dirname, '../../scratch_mock/prof/out'));
const pad = DEV === 'ipad', phone = DEV === 'phone' || pad, gen = /gold|silver|crystal/.test(GAME) ? 'gen2' : 'gen1', ALL = ['load', 'switch', 'drag', 'zoom', 'sheet', 'panes', 'export', 'rest', 'names', 'pan'], groups = GROUPS === 'all' ? ALL.filter(g => g !== 'names' && g !== 'pan') : GROUPS.split(','), sleep = t => new Promise(f => setTimeout(f, t)), SKIA = 'Skia carries out the drawing';
const SIZE = pad ? {W: 1180, H: 712, dpr: 2, sw: 820, sh: 1180} : phone ? {W: 500, H: 839, dpr: 3, sw: 375, sh: 812} : {W: 1164, H: 727, dpr: 1.1, sw: 1164, sh: 727}, UA = pad ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

/* ---------- reading the scripts: which function a place in a file belongs to, and where its loops are ---------- */
/* the source with everything that is no code (strings, comments, patterns, the text of templates) as blanks, at the same places */
function bare(src) {
  const out = src.split(''), blank = (a, b) => { for (let i = a; i < b; i++) if (out[i] !== '\n') out[i] = ' '; }, deep = []; let i = 0, last = '', word = '';
  const text = () => { const a = i; while (i < src.length) { if (src[i] === '\\') { i += 2; continue; } if (src[i] === '`') { i++; blank(a, i); last = ')'; return; } if (src[i] === '$' && src[i + 1] === '{') { i += 2; blank(a, i); deep.push(0); last = '('; return; } i++; } blank(a, i); };
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const a = i; while (i < src.length && src[i] !== '\n') i++; blank(a, i); continue; }
    if (c === '/' && d === '*') { const a = i; i = src.indexOf('*/', i + 2) + 2; blank(a, i); continue; }
    if (c === '\'' || c === '"') { const a = i++; while (src[i] !== c) i += src[i] === '\\' ? 2 : 1; i++; blank(a, i); last = ')'; continue; }
    if (c === '`') { out[i] = ' '; i++; text(); continue; }
    if (c === '/' && (!last || /[(,=:[!&|?{};+\-*%<>~^]/.test(last) || /^(return|typeof|case|in|of)$/.test(word))) { const a = i++; let set = false; while (src[i] !== '/' || set) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; i++; } i++; while (/[a-z]/.test(src[i])) i++; blank(a, i); last = ')'; continue; }
    if (deep.length && c === '{') deep[deep.length - 1]++; if (deep.length && c === '}') { if (!deep[deep.length - 1]) { deep.pop(); out[i] = ' '; i++; text(); continue; } deep[deep.length - 1]--; }
    if (/[\w$]/.test(c)) { let w = ''; while (/[\w$]/.test(src[i] || '')) w += src[i++]; word = w; last = 'a'; continue; }
    if (!/\s/.test(c)) { last = c; word = ''; } i++;
  }
  return out.join('');
}
const closing = (s, i) => { let n = 0; for (; i < s.length; i++) { if ('([{'.includes(s[i])) n++; else if (')]}'.includes(s[i]) && !--n) return i; } return s.length; };
/* {fns: [{name, a, b}] functions and methods of the file itself, what lies inside one belongs to it; loops: [{at: start of the body, line, text}]} */
function read(src) {
  const s = bare(src), fns = [], loops = [], lineAt = [0]; for (let i = 0; i < s.length; i++) if (s[i] === '\n') lineAt.push(i + 1);
  for (const q of s.matchAll(/^(?:async )?function\*? *([\w$]+)/gm)) { const args = closing(s, s.indexOf('(', q.index)); fns.push({name: q[1], a: q.index, b: closing(s, s.indexOf('{', args)) + 1}); }
  for (const q of s.matchAll(/^ {2}(?:async |get |\*)?([\w$]+)\(/gm)) { if (/^(if|for|while|switch|return|do)$/.test(q[1])) continue; const args = closing(s, q.index + q[0].length - 1), open = /^\s*\{/.exec(s.slice(args + 1, args + 20)); if (open && !fns.some(f => f.a < q.index && f.b > q.index)) fns.push({name: q[1], a: q.index, b: closing(s, args + open[0].length) + 1, method: true}); }
  /* const a = x => ..., b = (y, z) => ... of the file itself */
  for (const q of s.matchAll(/^(?:const|let) /gm)) { let i = q.index + q[0].length, a = i; for (;;) { const c = s[i]; if (c === undefined || c === ',' || c === ';') { const m = /^\s*([\w$]+)\s*=\s*(?:async\s*)?(?:\(|[\w$]+\s*=>|function)/.exec(s.slice(a, i)); if (m && /=>|function/.test(s.slice(a, i))) fns.push({name: m[1], a, b: i}); a = i + 1; if (c !== ',') break; } if (c && '([{'.includes(c)) i = closing(s, i); i++; } }
  for (const q of s.matchAll(/\b(for|while|do)\b/g)) { if (s[q.index - 1] === '.') continue; let i; if (q[1] === 'do') i = q.index + 2; else { const o = s.indexOf('(', q.index); if (s.slice(q.index + q[1].length, o).trim()) continue; i = closing(s, o) + 1; } while (/\s/.test(s[i])) i++; if (s[i] === ';') continue;      // the end of do ... while
    let l = 0; while (lineAt[l + 1] <= q.index) l++; loops.push({at: i, line: l + 1, text: src.slice(q.index, Math.min(i, q.index + 90)).replace(/\s+/g, ' ').trim()}); }
  fns.sort((x, y) => x.a - y.a); return {src, fns, loops, lineAt};
}
const books = {}, bookOf = f => books[f] = books[f] || read(served(f).toString());
const place = (f, at) => { const q = bookOf(f).fns.find(q => q.a <= at && at < q.b); return q ? `${q.name} (${path.basename(f)})` : `top level (${path.basename(f)})`; };
/* a script's address -> its file in shared/, undefined for all others */
const fileOf = url => { const m = /shared\/([\w-]+\.js)/.exec(url || ''); return m && fs.existsSync(path.join(SITE, 'shared', m[1])) ? 'shared/' + m[1] : undefined; };

/* ---------- what the server sends: the site, with a stopwatch in its scripts for `time` ---------- */
const HOT = new Set('dot bytes placeName placeSize fates markOf savedSpot dressed nameIn kindsOf drawTrees drawMarker crosses near shows markPos crossed slot has hidden isBroken collide markBox $'.split(' '));      // called thousands of times in a frame: a stopwatch around them would measure itself. Their time is that of their caller
const PLAIN = new Set(['balls.js', 'moves.js', 'pass.js', 'pwa.js', 'fzstd.js', 'sav.js']), kept = new Map();      // these lie in a function of their own, whose names the stopwatch cannot see
function served(f) {
  if (kept.has(f)) return kept.get(f); let b = fs.readFileSync(path.join(SITE, f)); const n = path.basename(f);
  if (MODE === 'time' && /^shared\/[\w-]+\.js$/.test(f) && !PLAIN.has(n)) {
    const src = b.toString(), names = [...src.matchAll(/^(?:async )?function ([\w$]+)/gm)].map(q => q[1]).filter(q => !HOT.has(q));
    b = Buffer.from(src.replace(/^'use strict';/m, `'use strict'; __prof.file('${n}', {${names.map(q => `${q}: f => { ${q} = f; }`).join(', ')}}, {${names.join(', ')}});`) + `\n;${n === 'view.js' || n === 'anim.js' ? `__prof.methods('${n}', View.prototype);` : ''} __prof.fileEnd('${n}');\n`);
  }
  if (f === 'sw.js') b = Buffer.from(b.toString().replace(/'([\w./-]+)': '([0-9a-f]{64})'/g, (all, p, h) => { if (!fs.existsSync(path.join(SITE, p))) return all; const now = crypto.createHash('sha256').update(served(p)).digest('hex'); return `'${p}': '${now}'`; }));      // it takes only files with the right checksum
  kept.set(f, b); return b;
}
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/gzip', '.woff2': 'font/woff2', '.png': 'image/png'}, [LATE, MBIT] = (process.env.NET || '0,0').split(',').map(Number);
const serve = () => new Promise(done => {
  const srv = http.createServer(async (q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]).replace(/^\/shinxmap\//, ''); if (!f || f.endsWith('/')) f += 'index.html'; const real = path.join(SITE, f);
    if (!real.startsWith(SITE + path.sep) || !fs.existsSync(real) || fs.statSync(real).isDirectory()) { r.writeHead(404); return r.end(); }
    const b = served(f); if (LATE || MBIT) await sleep(LATE + (MBIT ? b.length / MBIT / 125 : 0)); r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600'}); r.end(b);
  }); srv.listen(0, '127.0.0.1', () => done(srv));
});

/* ---------- in the page, before its scripts ---------- */
/* Frames: from one requestAnimationFrame to the next. work: from its first callback until a message sent there arrives, that is behind script, style, layout and painting; after: script of timers and events behind that. Both hold up the next frame.
   Every function has its own time only, without that of the functions it calls (those without a stopwatch count as part of it) */
function PROBE(MODE) {
  const now = () => performance.now(), top = [], P = window.__prof = {on: false, frames: [], sum: {}, calls: {}, most: {}, spans: [], files: {}, notes: {}}; let last = 0, rec = null, t0 = 0;
  const turn = () => { const t = now(), k = top[top.length - 1]; if (k && P.on) { const d = t - last; P.sum[k] = (P.sum[k] || 0) + d; if (rec) { rec.parts[k] = (rec.parts[k] || 0) + d; if (rec.end) rec.after += d; else rec.script += d; } } last = t; return t; };
  const wrap = P.wrap = (f, k, note) => { const g = function (...a) { if (!P.on) return f.apply(this, a); turn(); top.push(k); P.calls[k] = (P.calls[k] || 0) + 1; const n = note && note.call(this, ...a); if (n) { P.notes[n] = (P.notes[n] || 0) + 1; if (rec) rec.notes[n] = (rec.notes[n] || 0) + 1; } try { return f.apply(this, a); } finally { turn(); top.pop(); } }; g.timed = true; return g; };
  const seen = () => { try { return G; } catch (e) { return null; } };
  /* what is worth knowing of a call: is it one that makes something, or finds it finished? */
  const NOTES = {
    tile: (i, j) => chunks.has(tileKey(i, j)) ? '' : 'new tile', chunk: (m, l, x, y, own) => chunks.has(chunkKey(m, l, x, y, own)) ? '' : 'new chunk', world: (l, inn) => chunks.has(worldKey(l, inn)) ? '' : 'new world canvas',
    blockPixels: (ts, pal, l) => G.tilesets[ts].lv[scheme + pal + l] ? '' : 'first shrink of a tileset', shades: (t, l) => t.sh && t.sh[l] ? '' : 'first count of a tileset\'s shades', tilePixels: t => t.px ? '' : 'tileset unpacked', tileSheet: (m, K, l) => chunks.has(sheetKey(m, K, l)) ? '' : 'new sheet of moving tiles',
    tagsOf: (m, s) => { const b = tagStore2.get(m.m), t = b && b.get(s); return t ? '' : 'names of a map arranged'; }, movingChunk: (m, R, l, x, y, f) => { const c = chunks.get(chunkKey(m, l, x, y, true)); return c && (c.f || 0) !== f ? 'moving tiles of a piece painted' : ''; },
    paint: function (c, ox) { return this.o.region && !ox && this.tiling() ? 'whole view painted, tiles not ready' : ''; }, trimChunks: () => chunkPx > CACHE_PX ? 'canvases dropped, store full' : '', prepare: () => 'prepare', renderInfo: () => 'text of a map written', placePics: () => 'pictures placed', drawPic: () => 'new picture',
  };
  P.file = (file, set, fns) => { P.files[file] = {a: now()}; if (MODE !== 'time') return; turn(); top.push(`first run of a script (${file})`); for (const n in set) if (typeof fns[n] === 'function' && !fns[n].timed) set[n](wrap(fns[n], `${n} (${file})`, NOTES[n])); };
  P.fileEnd = file => { P.files[file].b = now(); turn(); top.pop(); };
  P.methods = (file, proto) => { for (const n of Object.getOwnPropertyNames(proto)) if (n !== 'constructor' && typeof proto[n] === 'function' && !proto[n].timed && !['near', 'shows', 'markPos'].includes(n)) proto[n] = wrap(proto[n], `${n} (${file})`, NOTES[n]); };
  if (MODE === 'time') {
    const later = (k, name) => { const real = window[k]; window[k] = function (f, ...a) { return real.call(window, typeof f === 'function' ? wrap(f, top[top.length - 1] || name) : f, ...a); }; }; later('setTimeout', 'a timer'); P.raf = window.requestAnimationFrame.bind(window); later('requestAnimationFrame', 'a frame');
    const listen = EventTarget.prototype.addEventListener, map = new WeakMap(); EventTarget.prototype.addEventListener = function (t, f, ...a) { if (typeof f !== 'function' || f.mine) return listen.call(this, t, f, ...a); let g = map.get(f); if (!g) map.set(f, g = wrap(f, 'handlers of events')); return listen.call(this, t, g, ...a); };
    const drop = EventTarget.prototype.removeEventListener; EventTarget.prototype.removeEventListener = function (t, f, ...a) { return drop.call(this, t, map.get(f) || f, ...a); };
    JSON.parse = wrap(JSON.parse, 'JSON.parse'); const own = (o, k, name) => { if (o && o.prototype && o.prototype[k]) o.prototype[k] = wrap(o.prototype[k], name || k); };
    own(window.HTMLCanvasElement, 'toDataURL'); own(window.CanvasRenderingContext2D, 'getImageData'); own(window.CanvasRenderingContext2D, 'putImageData');
    const span = (o, k, name) => { if (!o || !o[k]) return; const f = o[k]; o[k] = function (...a) { const s = {k: name(this, a), a: now()}, r = f.apply(this, a); P.spans.push(s); const end = () => { s.b = now(); }; r.then(end, end); return r; }; };
    span(window, 'fetch', (o, a) => 'fetch ' + String(a[0].url || a[0]).split('?')[0].replace(/^.*\/shinxmap\//, '')); span(window.Response && Response.prototype, 'arrayBuffer', () => 'read the answer'); span(window.Response && Response.prototype, 'text', () => 'unpack (gunzip) and make a string'); span(window.HTMLCanvasElement && Object.prototype, 'none', () => '');
  }
  if (MODE === 'count' && window.CanvasRenderingContext2D) { const p = CanvasRenderingContext2D.prototype; P.canvas = {}; for (const k of ['drawImage', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'measureText', 'fill', 'stroke', 'clip', 'putImageData', 'getImageData', 'createImageData', 'setTransform', 'save']) { const f = p[k]; if (f) p[k] = function (...a) { P.canvas[k] = (P.canvas[k] || 0) + 1; return f.apply(this, a); }; } const f = Object.getOwnPropertyDescriptor(p, 'font'); if (f && f.set) Object.defineProperty(p, 'font', {...f, set(v) { P.canvas['font set'] = (P.canvas['font set'] || 0) + 1; f.set.call(this, v); }}); const make = Document.prototype.createElement; Document.prototype.createElement = function (t, ...a) { P.canvas['made: ' + String(t).toLowerCase()] = (P.canvas['made: ' + String(t).toLowerCase()] || 0) + 1; return make.call(this, t, ...a); }; }

  const raf = P.raf || (P.raf = window.requestAnimationFrame.bind(window)), post = new MessageChannel(); let nr = 0;
  const heard = () => { if (rec && !rec.end) { rec.end = now(); rec.work = rec.first ? rec.script : rec.end - rec.start; } }; heard.mine = true; post.port1.onmessage = heard;
  const tick = t => {
    if (!P.on) return; raf(tick); if (rec) { heard(); rec.gap = t - rec.t; P.frames.push(rec); }
    rec = {t, start: now(), end: 0, work: 0, script: 0, after: 0, gap: 0, parts: {}, notes: {}}; if (MODE === 'trace') performance.mark('pf:' + nr++); post.port2.postMessage(0);
    const g = seen(); if (g && !P.usable && window.region_drawn && region_drawn()) P.usable = now(); if (g && P.usable && !P.idle && window.kanto && kanto.idle) P.idle = now(); if (P.watch) P.watch();
  };
  P.start = name => { P.frames = []; P.sum = {}; P.calls = {}; P.notes = {}; P.spans = []; if (P.canvas) for (const k in P.canvas) delete P.canvas[k]; P.on = true; t0 = last = now(); rec = {t: t0, start: t0, end: 0, work: 0, script: 0, after: 0, gap: 0, parts: {}, notes: {}, first: true};      // up to the first frame: script only, the rest of that time may be waiting
     if (MODE === 'trace') performance.mark('ps:' + name); raf(tick); };
  /* the frames with much in them whole, of the others the sums */
  P.stop = name => {
    P.on = false; if (MODE === 'trace') performance.mark('pe:' + name); if (rec) { heard(); rec.last = true; P.frames.push(rec); rec = null; } const r1 = n => Math.round(n * 100) / 100, round = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r1(v)]).filter(q => q[1] >= .05).sort((a, b) => b[1] - a[1]));
    return {name, at: t0, ms: r1(now() - t0), frames: P.frames.map(f => { const o = {t: r1(f.start - t0), gap: r1(f.gap), work: r1(f.work), after: r1(f.after), script: r1(f.script)}; if (f.last) o.last = true; if (f.first) o.first = true; if (Object.keys(f.notes).length) o.notes = f.notes; if (f.work + f.after > 4 || f.gap > 25) o.parts = round(f.parts); return o; }), sum: round(P.sum), calls: P.calls, notes: P.notes, spans: P.spans.map(s => ({k: s.k, a: r1(s.a - t0), b: r1((s.b || now()) - t0)})), canvas: P.canvas && {...P.canvas}};
  };
  if (window.__profLoad) P.start('load');
}

/* ---------- in the page, after its scripts: hands ---------- */
function HANDS() {
  if (window.H) return; const raf = () => new Promise(f => __prof.raf(f)), rest = t => new Promise(f => { const a = performance.now(), go = () => performance.now() - a >= t ? f() : __prof.raf(go); go(); });
  const finger = (v, t, i, x, y, mouse) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50 + i, pointerType: mouse ? 'mouse' : 'touch', isPrimary: !i, button: 0, buttons: t === 'pointerup' ? 0 : 1, clientX: b.left + x, clientY: b.top + y})); };
  window.H = {raf, rest,
    /* until nothing moves and nothing waits, for some frames, and then as long as ahead() still builds */
    async calm(more = 0, most = 6000) { const a = performance.now(); for (let n = 0; n < 4 && performance.now() - a < most;) { await raf(); n = window.kanto && kanto.idle ? n + 1 : 0; } if (more) await rest(more); },
    /* a finger going over the map, n frames; dx, dy: CSS pixels a frame; let go in motion */
    async drag(v, n, dx, dy) { const phone = matchMedia('(pointer:coarse)').matches; let x = v.w * (dx < 0 ? .8 : .2), y = v.h * (dy < 0 ? .75 : .3), left = n; while (left > 0) { finger(v, 'pointerdown', 0, x, y, !phone); const m = Math.min(left, Math.max(8, Math.floor(Math.min(Math.abs(v.w * .6 / (dx || .01)), Math.abs(v.h * .5 / (dy || .01)))))); for (let i = 0; i < m; i++) { await raf(); x += dx; y += dy; finger(v, 'pointermove', 0, x, y, !phone); } finger(v, 'pointerup', 0, x, y, !phone); left -= m; x -= m * dx; y -= m * dy; } },
    async pinch(v, from, to, n = 24) { const at = (t, d) => { finger(v, t, 0, v.w / 2 - d / 2, v.h / 2); finger(v, t, 1, v.w / 2 + d / 2, v.h / 2); }; at('pointerdown', from); for (let i = 1; i <= n; i++) { await raf(); at('pointermove', from + (to - from) * i / n); } at('pointerup', to); await H.calm(); },
    async wheel(v, dy) { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: dy, ctrlKey: true, clientX: b.left + v.w * .4, clientY: b.top + v.h * .5})); await H.calm(); },
    async button(v, z) { document.querySelector(`#${v === region ? 'regionZoom' : 'mapZoom'} [data-z=${z}]`).click(); await H.calm(); },
    towns: () => G.list.filter(m => m.out && isTown(m)).sort((a, b) => b.m.length - a.m.length),
    /* jump there: k canvas pixels a map pixel */
    jump(m, k) { region.stop(); region.easing = null; region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / region.d); region.dirty(true); },
    maps() { const l = G.list, by = f => l.slice().sort((a, b) => f(b) - f(a))[0], pick = [by(m => m.pw * m.ph), H.towns()[0], by(m => m.tr.length), by(m => m.pm.length + m.sh.length + m.vi.length + m.xt.length)]; return [...new Set(pick)]; },
    async type(id, text) { const e = document.getElementById(id); for (let i = 1; i <= text.length; i++) { e.value = text.slice(0, i); e.dispatchEvent(new Event('input', {bubbles: true})); await rest(120); } await H.calm(400); },
    async scroll(e, by, n) { for (let i = 0; i < n; i++) { await raf(); const was = e.scrollTop; e.scrollTop += by; if (e.scrollTop === was) break; } await rest(100); },
  };
}

/* the group `names`: from one step below the one where the names of exits come, over it; `names go`: from that step out again. rested: 2.5 s there first, so that what is prepared at rest is there; or at once; or once more on the same page */
const NAMES = ['Goldenrod City', 'Saffron City', 'Celadon City', 'Cerulean City'].filter(n => gen === 'gen2' || n[0] !== 'G').flatMap(n => [false, true].flatMap(goes => ['button', 'pinch', 'wheel'].flatMap(way => [[true, 'first time, rested'], [false, 'first time, at once'], [null, 'again']].map(([rested, said]) => ['names', `${goes ? 'names go' : 'exits come in'}, ${way}, ${said}`, async ([, way, , goes]) => {
  /* what the last frame showed: name -> is it still whole, or not on its way out yet? The same for a build that lets all go at once */
  const names = () => { const c = region.cast, m = new Map(); if (c && c.last) { for (const q of Object.values(c.last.gone).flat()) m.set(q.key, q.stay ? 1 : q.fade); for (const q of Object.values(c.last.live).flat()) m.set(q.key, 1); } else if (region.fades) for (const [k, e] of region.fades.by) m.set(k, e.out ? e.a : 1); return m; };
  let had = names(), most = 0, went = 0, last = 0, first = 0, nr = 0, part = 0; __prof.watch = () => { nr++; const l = names(); let n = 0, g = 0; for (const k of l.keys()) if (!had.has(k)) n++; for (const [k, a] of had) if (a === 1 && l.has(k) && l.get(k) < 1) g++; if (n || g) { last = nr; first = first || nr; } most = Math.max(most, n); went = Math.max(went, g); had = l; if (region.landed && region.landed.part) part++; };
  if (way === 'button') await H.button(region, goes ? 'out' : 'in'); else if (way === 'pinch') await (goes ? H.pinch(region, 212, 100, 14) : H.pinch(region, 100, 212, 14)); else await H.wheel(region, goes ? 120 : -120); await H.raf(); __prof.watch = null;
  Object.assign(__prof.notes, {'new names in the worst frame': most, 'names that begin to go in the worst frame': went, 'frames from the first name to the last': last - first + 1, 'frames that painted only what had changed': part}); __prof.notes[`pixels a tile: ${(region.s * 16).toFixed(1)}`] = 1;
}, [n, way, rested, goes], async ([n, , rested, goes]) => { const l = []; for (let k = 1 / 16; k <= 4; k = stepUp(k)) l.push(k); const at = l.find(k => k / region.d * 16 >= SHOW.exits); H.jump(G.list.find(m => m.out && m.n === n), goes ? at : stepDown(at)); if (rested === false) { await H.raf(); await H.raf(); } else await H.calm(2500); }, rested !== null]))));

/* the group `pan`. What the frame before has shown against the one before that goes into the notes of that frame */
const PAN = [[.5, 'step below 1:1'], [1, '1:1']].flatMap(([k, at]) => [['slow', -3, -2, 110], ['fast', -15, -9, 60]].flatMap(([how, dx, dy, n], i) => [['pan, first time', 1], ['pan, back', -1], ['pan, again', 1], ['glide', -1], ['glide', 1]].filter(q => i || q[0] !== 'glide').map(([what, way], nr) => ['pan', `${what}, ${how}, ${at}`, async ([, , , dx, dy, n, glide]) => {
  const v = region, seen = () => { const m = new Map(); if (v.fades) for (const [k, e] of v.fades.by) if (!e.out) m.set(k, e.kind === 'places' ? e.q.text + '|' + (e.q.count || '') : ''); return m; }, size = () => v.g2 && !v.g2.canvas.hidden ? v.g2.canvas.width + 'x' + v.g2.canvas.height : ''; let had = seen(), glow = size(), most = 0;
  const look = () => { const f = __prof.frames[__prof.frames.length - 1]; if (!f) return; const now = seen(), g = size(), add = (k, n) => { if (n) { f.notes[k] = (f.notes[k] || 0) + n; __prof.notes[k] = (__prof.notes[k] || 0) + n; } }; let come = 0, go = 0, places = 0, numbers = 0; for (const [k, t] of now) { const o = had.get(k); if (o === undefined) t ? places++ : come++; else if (o !== t) numbers++; } for (const [k, t] of had) if (!now.has(k)) t ? places++ : go++; add('names that came', come); add('names that went', go); add('names of places with their numbers that came or went', places); add('numbers that changed', numbers); if (g !== glow) add('red glow in another size', 1); had = now; glow = g; most = Math.max(most, chunkPx); };
  __prof.watch = look; const finger = (t, x, y) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + x, clientY: b.top + y})); };
  let left = glide ? 7 : n; while (left > 0) { let x = v.w / 2 - dx * 11, y = v.h / 2 - dy * 11; finger('pointerdown', x, y); const m = Math.min(left, 22); for (let i = 0; i < m; i++) { await H.raf(); finger('pointermove', x += dx, y += dy); } left -= m; finger(glide ? 'pointerup' : 'pointercancel', x, y); }
  if (glide) { await H.raf(); for (let i = 0; i < 240 && v.anim; i++) await H.raf(); } await H.raf(); look(); __prof.watch = null; __prof.notes['MB of map pictures at the most'] = Math.round(most * 4 / 1e5) / 10;
}, [k, nr, gen === 'gen2' ? 'Goldenrod City' : 'Saffron City', dx * way, dy * way, n, what === 'glide'], async ([k, nr, town]) => {
  if (!nr) { if (!opts.on) { writeSave(G.game, new Set(G.list.flatMap(m => [...things(m), ...fights(m), ...mine(m)]).filter((q, i) => i % 3 === 0).flat())); setOpt({on: true}); } const m = G.list.find(m => m.out && m.n === town); H.jump(m, k); await H.calm(2500); } else await H.calm(900);
}, !nr])));

/* ---------- what is done: [group, phase, function in the page, its argument, prepare: a step before that is not measured, fresh: on a page opened for it] ---------- */
const other = {red: ['yellow', 'blue'], crystal: ['gold', 'silver']}[GAME] || (gen === 'gen1' ? ['red', 'yellow'] : ['crystal', 'gold']);
const to = g => g.replace('-jp', '');
const STEPS = [...NAMES, ...PAN,
  ['switch', 'switch game, first time', async v => { document.querySelector(`#ver [data-v=${v}]`).click(); const a = performance.now(); while (G.game !== v && performance.now() - a < 9000) await H.raf(); await H.calm(600); closeBubble(); }, to(other[0])],
  ['switch', 'switch game, first time', async v => { document.querySelector(`#ver [data-v=${v}]`).click(); const a = performance.now(); while (G.game !== v && performance.now() - a < 9000) await H.raf(); await H.calm(600); closeBubble(); }, to(other[1])],
  ...[0, 1, 0, 1].map(i => ['switch', 'switch game, again', async v => { document.querySelector(`#ver [data-v=${v}]`).click(); await H.calm(300); closeBubble(); }, to(other[i])]),
  ...['gray', 'green', 'gbc', 'sgb'].map(p => ['switch', 'switch palette, first time', async p => { document.querySelector(`#pal [data-v=${p}]`).click(); await H.calm(500); }, p, async () => { if (region.s * region.d !== .5) { H.jump(H.towns()[0], .5); await H.calm(900); } }]),
  ...['gray', 'gbc', 'sgb'].map(p => ['switch', 'switch palette, again', async p => { document.querySelector(`#pal [data-v=${p}]`).click(); await H.calm(300); }, p]),
  ...[[.5, 'below 12 px a tile'], [1, 'over 12 px a tile']].flatMap(([k, said]) => [0, 1, 2].flatMap(i => [
    ['drag', `drag, first 1.5 s after a jump, ${said}`, async ([i, k]) => { H.jump(H.towns()[i], k); await H.drag(region, 90, i % 2 ? 9 : -9, i < 2 ? 5 : -6); await H.calm(); }, [i, k], async () => { await H.calm(300); }],
    ['drag', `drag, later, ${said}`, async i => { await H.drag(region, 90, i % 2 ? -9 : 9, i < 2 ? -5 : 6); await H.calm(); }, i, async () => { await H.calm(1200); }]])),
  ...[0, 1].flatMap(i => { const there = async i => { H.jump(H.towns()[i], .5); await H.calm(1500); }; return [
    ['zoom', 'zoom, buttons', async () => { for (const z of ['in', 'in', 'out', 'out', 'out', 'in']) { await H.button(region, z); await H.rest(150); } }, i, there], ['zoom', 'zoom, wheel', async () => { for (const d of [-120, -120, 120, 120, 120, -120]) { await H.wheel(region, d); await H.rest(150); } }, i, there],
    ['zoom', 'zoom, pinch', async () => { for (const [a, b] of [[80, 230], [230, 80], [230, 60], [60, 230]]) { await H.pinch(region, a, b); await H.rest(150); } }, i, there]]; }),
  ['zoom', 'zoom, whole region and back', async () => { await H.button(region, 'fit'); await H.rest(300); for (const z of ['in', 'in', 'in']) await H.button(region, z); }, 0, async () => { await H.calm(1000); }],
  ...[0, 1, 2, 3].flatMap(i => [
    ['sheet', 'open a map, first time', async i => { const m = H.maps()[i]; if (m) { openMap(m.id, null, true); await H.calm(400); } }, i, async i => { if (!i) { H.jump(H.towns()[0], .5); } await H.calm(700); }],
    ['sheet', 'open map: drag', async () => { if (cur) { await H.drag(local, 40, -7, -4); await H.drag(local, 40, 7, 4); await H.calm(); } }, i, async () => { if (cur) { local.center(cur.pw / 2, cur.ph / 2, 2 / local.d); await H.calm(700); } }],
    ['sheet', 'open map: zoom', async () => { if (cur) { for (const z of ['in', 'out', 'out']) { await H.button(local, z); await H.rest(100); } await H.pinch(local, 80, 200); await H.pinch(local, 200, 80); } }, i],
    ['sheet', 'text beside the map: scroll', async () => { if (cur) await H.scroll(scroller(), 45, 60); }, i],
    ['sheet', 'close a map', async () => { if (cur) { closeSheet(); await H.calm(300); } }, i]]),
  ...[1, 2].flatMap(i => [['sheet', 'open a map, again', async i => { openMap(H.maps()[i % H.maps().length].id, null, true); await H.calm(300); }, i], ['sheet', 'close a map', async () => { closeSheet(); await H.calm(300); }, i]]),
  ['panes', 'tracker on', async () => { $('oTrack').checked = true; $('oTrack').onchange(); const a = performance.now(); while (!info && performance.now() - a < 9000) await H.raf(); await H.calm(600); }, 0, async () => { H.jump(H.towns()[0], .5); await H.calm(1200); }],
  ['panes', 'open a map with the tracker on', async () => { openMap(H.maps()[2 % H.maps().length].id, null, true); await H.calm(400); }],
  ['panes', 'ticks on a map', async () => { const l = [...$('info').querySelectorAll('input[data-k]')].filter(i => !i.disabled).slice(0, 8); for (const i of l) { if (!i.isConnected) continue; i.click(); await H.rest(350); } await H.calm(500); }],
  ['panes', 'close a map with the tracker on', async () => { closeSheet(); await H.calm(400); }],
  ['panes', 'completion pane: open', async () => { $('compBtn').click(); await H.calm(500); }],
  ['panes', 'completion pane: a category unfolds', async () => { for (const c of ['mon', ...[...document.querySelectorAll('#cList section')].map(s => s.dataset.c).filter(c => c !== 'mon').slice(0, 2)]) { const b = document.querySelector(`#cList [data-c="${c}"] h3 button`); if (b && b.getAttribute('aria-expanded') === 'false') { b.click(); await H.calm(500); } } }],
  ['panes', 'completion pane: scroll', async () => { await H.scroll($('compBody'), 60, 90); }],
  ['panes', 'completion pane: ticks', async () => { const l = [...$('compBody').querySelectorAll('li input[data-k]')].filter(i => !i.disabled).slice(3, 8); for (const i of l) { if (i.isConnected) i.click(); await H.rest(400); } await H.calm(500); }],
  ['panes', 'completion pane: filter typed', async () => { await H.type('cFind', 'pikachu'); await H.type('cFind', ''); $('cFind').value = ''; $('cFind').dispatchEvent(new Event('input', {bubbles: true})); await H.calm(500); }],
  ['panes', 'completion pane: close', async () => { $('compClose').click(); await H.calm(500); }],
  ['panes', 'list of maps: open', async () => { $('menuBtn').click(); await H.calm(900); }],
  ['panes', 'list of maps: search typed', async () => { await H.type('search', 'route 1'); await H.type('search', 'gym'); }],
  ['panes', 'list of maps: close', async () => { closeMenu(); await H.calm(400); }],
  ['export', 'import a save', async b64 => { await loadReader(); const d = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), q = shinxSave.read(d, 'a.sav'); imp = {saves: q.saves, s: null, g: null}; choose(0); if (!imp.g) imp.g = G.game; await H.calm(200); await applyImport(false); await H.calm(200); closeImport(); await H.calm(700); }, () => Buffer.from(require('./report_saves.js').example(require('./report_saves.js').F.kindOf(GAME), 'full').d).toString('base64')],
  ...[0, 1, 2].map(i => ['export', 'export a map as an image', async i => { const m = H.maps()[i]; if (m) { const r = await exportFile(m); window.__size = [r.plan.W, r.plan.H, r.blob.size]; await H.calm(200); } }, i]),
  ['export', 'export the image of a save', async () => { await H.raf(); if (reportOf(G.game)) await reportFile(); await H.calm(200); }], ['export', 'export the image of a save', async () => { await H.raf(); if (reportOf(G.game)) await reportFile(); await H.calm(200); }],
  ['rest', 'at rest, moving tiles on the overworld', async () => { await H.rest(4000); }, 0, async () => { H.jump(G.list.find(m => m.n === (GEN2 ? 'Olivine City' : 'Vermilion City')), 1); await H.calm(2500); }],
  ['rest', 'at rest, nothing moves (below 1:1)', async () => { await H.rest(2000); }, 0, async () => { H.jump(H.towns()[0], .5); await H.calm(2500); }],
  ['rest', 'at rest, moving tiles on an open map', async () => { await H.rest(4000); }, 0, async () => { openMap(G.list.find(m => m.n === (GEN2 ? 'Olivine City' : 'Vermilion City')).id, null, true); await H.calm(1500); }],
];

/* ---------- a browser ---------- */
const drawn = () => { window.region_drawn = () => { try { return !!region.drawn && region.maps.length > 0; } catch (e) { return false; } }; };
async function browser() {
  const pw = require('playwright'), srv = await serve(), url = `http://127.0.0.1:${srv.address().port}/shinxmap/`, br = process.env.BROWSER_WS ? await pw[ENG].connect(process.env.BROWSER_WS) : await pw[ENG].launch({headless: !process.env.HEADED}), errors = [];
  const context = async sw => {
    const ctx = await br.newContext({viewport: {width: SIZE.W, height: SIZE.H}, screen: {width: SIZE.sw, height: SIZE.sh}, deviceScaleFactor: SIZE.dpr, serviceWorkers: sw ? 'allow' : 'block', ...(phone ? {hasTouch: true, isMobile: true, userAgent: UA} : {})});
    if (pad) await ctx.addInitScript(() => { let wide = 0; Object.defineProperty(window, 'outerWidth', {configurable: true, get: () => wide || 1180, set: v => { wide = v; }}); Object.defineProperty(navigator, 'maxTouchPoints', {value: 5}); });      // as delta's iPad says it
    await ctx.addInitScript(`if (location.pathname.includes('/shinxmap/gen')) { try { if (!localStorage.getItem('${gen === 'gen2' ? 'gen2' : 'kanto'}.ver')) localStorage.setItem('${gen === 'gen2' ? 'gen2' : 'kanto'}.ver', '${GAME}'); ${process.env.OPTS ? `if (!localStorage.getItem('shinxmap.v1.options')) localStorage.setItem('shinxmap.v1.options', ${JSON.stringify(process.env.OPTS)});` : ''} } catch (e) {} window.__profLoad = ${groups.includes('load')}; (${drawn})(); (${PROBE})('${MODE}'); }`);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/Service Worker|willReadFrequently/.test(m.text())) errors.push(m.text()); }); return {ctx, page};
  };
  const cdp = async (ctx, page) => ENG === 'chromium' ? (async s => (m, a) => s.send(m, a))(await ctx.newCDPSession(page)) : null, slow = async send => { if (+SLOWER > 1) { if (!send) throw new Error('SLOWER is for chromium only'); await send('Emulation.setCPUThrottlingRate', {rate: +SLOWER}); } };
  return {errors, browser: `${ENG} ${br.version()}`,
    async load(way) {                                       // way: cold (a new browser context, nothing stored) or warm (the service worker has the site, the page is opened again)
      const {ctx, page} = await context(way === 'warm'); await page.goto(url + 'index.html'); if (way === 'warm') { await page.goto(url + gen + '/index.html'); await page.waitForFunction(() => window.kanto && kanto.idle); await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => 0)).catch(() => {}); await page.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, {timeout: 15000}).catch(() => { errors.push('no service worker took over: warm is the browser\'s own store'); }); await page.goto(url + 'index.html'); await sleep(300); }
      const send = await cdp(ctx, page); await slow(send); return {page, send, go: async () => { await page.goto(url + gen + '/index.html', {waitUntil: 'commit'}); await page.waitForFunction(() => window.__prof && __prof.idle, null, {timeout: 60000}); await page.waitForTimeout(1200); }, evaluate: (f, a) => page.evaluate(f, a), end: () => ctx.close()};
    },
    async open(ready) { const {ctx, page} = await context(false), send = await cdp(ctx, page); await page.goto(url + 'index.html'); await ready(send); await page.goto(url + gen + '/index.html'); await page.waitForFunction(() => window.kanto && kanto.game && kanto.idle, null, {timeout: 60000}); await page.evaluate(() => { __prof.on && __prof.stop(''); if (typeof closeBubble === 'function') closeBubble(); }); await page.waitForTimeout(1500); await page.evaluate(HANDS); await slow(send); return {page, send, evaluate: (f, a) => typeof f === 'string' ? page.evaluate(`(${f})(${JSON.stringify(a === undefined ? null : a)})`) : page.evaluate(f, a), end: () => ctx.close()}; },
    traceStart: page => br.startTracing(page, {categories: ['-*', 'blink.user_timing', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.cpu_profiler']}),
    traceStop: async () => JSON.parse((await br.stopTracing()).toString()).traceEvents,
    end: async () => { await Promise.race([br.close(), sleep(4000)]); srv.close(); }};
}

/* ---------- no browser: jsdom and Skia ---------- */
async function node() {
  const {JSDOM, VirtualConsole} = require('jsdom'), K = require('@napi-rs/canvas'), vm = require('vm'), {PerformanceObserver, performance: perf} = require('perf_hooks'), I = require('inspector'), errors = [], none = () => {}, {W, H} = SIZE;
  K.GlobalFonts.registerFromPath(path.join(SITE, 'shared/fonts/grotesk.woff2'), 'Grotesk'); K.GlobalFonts.registerFromPath(path.join(SITE, 'shared/fonts/inter.woff2'), 'Inter');
  const session = new I.Session(); session.connect(); const send = (m, a) => m.startsWith('Emulation') ? null : new Promise((ok, no) => session.post(m, a, (e, r) => e ? no(new Error(m + ': ' + e.message)) : ok(r))), pauses = []; new PerformanceObserver(l => { for (const e of l.getEntries()) pauses.push({a: e.startTime, ms: e.duration, kind: {1: 'MinorGC', 4: 'MajorGC', 2: 'MinorMS', 8: 'incremental step', 16: 'weak callbacks'}[e.detail.kind] || String(e.detail.kind)}); }).observe({entryTypes: ['gc']});
  /* reading pixels makes Skia carry out all drawing before it: under a name of its own */
  function skiaWork(p, f) { return p && p.on && MODE === 'time' ? p.wrap(f, SKIA)() : f(); }
  async function make() {
    const con = new VirtualConsole(); con.on('jsdomError', e => errors.push(String(e.detail && e.detail.stack || e).slice(0, 300))); const html = fs.readFileSync(path.join(SITE, gen, 'index.html'), 'utf8'), files = [...html.matchAll(/<script src="\.\.\/(shared\/[\w-]+\.js)/g)].map(q => q[1]).filter(f => !/(pass|pwa)\.js$/.test(f));
    const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link[^>]*>/g, ''), {url: `http://localhost/shinxmap/${gen}/index.html`, runScripts: 'outside-only', virtualConsole: con}), w = dom.window, d = w.document, bodyOf = u => { const f = new URL(u, w.location.href).pathname.replace('/shinxmap/', ''); return fs.existsSync(path.join(SITE, f)) ? served(f) : null; };
    const media = q => q.split(',').some(l => [...l.matchAll(/\(([\w-]+): ?([^)]+)\)/g)].every(([, k, v]) => ({'min-width': W >= parseFloat(v), 'max-width': W <= parseFloat(v), 'min-height': H >= parseFloat(v), 'max-height': H <= parseFloat(v), orientation: v === (W > H ? 'landscape' : 'portrait'), hover: v === (phone ? 'none' : 'hover'), pointer: v === (phone ? 'coarse' : 'fine')}[k] || false))); class Watch { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
    /* frames 60 times a second, by the clock, and one is left out if the one before took too long. Behind it Skia carries out what was drawn, as the browser would when it paints */
    let asked = [], id = 0, due = 0, beat = 0; const TICK = 1000 / 60, vsync = () => { due = 0; const t = perf.now(); beat = Math.max(beat + 1, Math.floor(t / TICK + .1)); const l = asked; asked = []; for (const [, f] of l) try { f(t); } catch (e) { errors.push(String(e.stack).slice(0, 400)); } const p = w.__prof; for (const q of ['regionCanvas', 'mapCanvas']) { const c = d.getElementById(q); if (c && c.real && c.wet && c.width) { c.wet = false; skiaWork(p, () => c.plain.getImageData(0, 0, 1, 1)); } } }, frame = f => { asked.push([++id, f]); if (!due) { const t = perf.now(); due = setTimeout(vsync, Math.max(0, Math.max(beat + 1, Math.floor(t / TICK) + 1) * TICK - t)); } return id; };
    Object.defineProperty(w, 'performance', {value: {now: () => perf.now(), mark: none, getEntriesByType: () => []}});
    Object.assign(w, {fetch: async u => { const b = bodyOf(u.url || u); return new Response(b, {status: b ? 200 : 404}); }, Response, Blob, File: class extends Blob {}, DecompressionStream, TextEncoder, TextDecoder, structuredClone, MessageChannel: class { constructor() { const o = {onmessage: null}; this.port1 = o; this.port2 = {postMessage: () => setImmediate(() => o.onmessage && o.onmessage({}))}; } }, early: {}, shinxApp: {back: () => null, hush: none, touched: () => true, noLinks: false}, shinxPass: {waiting: () => false, take: async () => []}, scrollTo: none, Path2D: K.Path2D, ImageData: K.ImageData, ResizeObserver: Watch, IntersectionObserver: Watch, requestAnimationFrame: frame, cancelAnimationFrame: i => { asked = asked.filter(q => q[0] !== i); },
      matchMedia: q => ({matches: media(q), media: q, addEventListener: none, removeEventListener: none, addListener: none}), PointerEvent: class extends w.MouseEvent { constructor(t, o) { super(t, o); for (const k of ['pointerId', 'pointerType', 'isPrimary']) Object.defineProperty(this, k, {value: o[k]}); } }, CanvasRenderingContext2D: class {}});
    for (const [k, v] of [['innerWidth', W], ['innerHeight', H], ['devicePixelRatio', SIZE.dpr], ['screen', {width: SIZE.sw, height: SIZE.sh}]]) Object.defineProperty(w, k, {value: v, configurable: true}); Object.defineProperty(w.navigator, 'userAgent', {value: (phone ? UA : 'node') + (process.env.GECKO ? ' Gecko/20100101 Firefox/153.0' : '')}); if (pad) { Object.defineProperty(w, 'outerWidth', {value: W, configurable: true}); Object.defineProperty(w.navigator, 'maxTouchPoints', {value: 5}); } Object.defineProperty(d, 'fonts', {value: Object.assign([], {ready: Promise.resolve(), load: async () => [], addEventListener: none})}); Object.defineProperty(w.URL, 'createObjectURL', {value: () => 'blob:x'}); Object.defineProperty(w.URL, 'revokeObjectURL', {value: none});
    if (process.env.GECKO || process.env.CHROME) Object.defineProperty(w.navigator, 'vendor', {value: process.env.GECKO ? '' : 'Google Inc.'});      // jsdom says it is Apple's: COPIES in view.js
    Object.defineProperty(d, 'hidden', {value: false, configurable: true}); const E = w.Element.prototype, Q = w.HTMLElement.prototype, sizes = {bar: 56, mapRow: 48, region: H, regionCanvas: H}, get = (o, k, f) => Object.defineProperty(o, k, {configurable: true, get: f}); get(E, 'clientWidth', () => W); get(E, 'clientHeight', function () { return this === d.documentElement ? H : sizes[this.id] || (this.id === 'body' || this.id === 'compBody' ? H - 110 : 40); }); get(E, 'scrollHeight', () => 20000); get(Q, 'offsetWidth', () => W); get(Q, 'offsetHeight', function () { return sizes[this.id] || 40; }); for (const k of ['offsetX', 'offsetY']) get(w.MouseEvent.prototype, k, function () { return k === 'offsetX' ? this.clientX : this.clientY; });
    d.elementFromPoint = () => null; E.getBoundingClientRect = () => ({left: 0, top: 0, x: 0, y: 0, width: 52, height: 52, right: 52, bottom: 52}); E.getAnimations = () => []; E.animate = () => ({cancel: none}); E.scrollTo = E.scrollIntoView = none; E.setPointerCapture = none;
    const C = w.HTMLCanvasElement.prototype, real = c => c.real || (c.real = K.createCanvas(300, 150)); for (const k of ['width', 'height']) Object.defineProperty(C, k, {configurable: true, get() { return real(this)[k]; }, set(v) { real(this)[k] = Math.max(1, v); }});
    C.getContext = function () { if (this.pen) return this.pen; const c = this, x = this.plain = real(this).getContext('2d'), p = w.__prof, tally = k => { if (MODE === 'count' && p) p.canvas[k] = (p.canvas[k] || 0) + 1; }; if (MODE === 'count' && p) p.canvas = p.canvas || {}; return this.pen = new Proxy(x, {get(o, k) { if (k === 'canvas') return c; const v = o[k]; if (typeof v !== 'function') return v; return x['$' + String(k)] || (x['$' + String(k)] = (...a) => { c.wet = true; if (MODE === 'count') tally(k); if (k === 'drawImage') { if (w.__ice && /^(region|map)Canvas$/.test(c.id)) if (!a[0].getContext) w.__ice.pieces++; else { const n = a[0].width + 'x' + a[0].height; w.__ice.copies[n] = (w.__ice.copies[n] || 0) + 1; } a[0] = a[0].real || a[0].picture || a[0]; } return k === 'getImageData' ? skiaWork(w.__prof, () => v.apply(o, a)) : v.apply(o, a); }); }, set(o, k, v) { if (k === 'font' && MODE === 'count') tally('font set'); o[k] = v; return true; }}); };
    /* GECKO=1: the page takes this for Firefox (ICE in store.js). ice: the pictures that are there, the copies out of a canvas onto the window's own, by size of what they come from */
    if (process.env.GECKO) { const ice = w.__ice = {live: 0, px: 0, most: 0, pieces: 0, copies: {}}; class ImageBitmap { constructor(c) { this.real = c; ice.live++; ice.px += c.width * c.height; ice.most = Math.max(ice.most, ice.px); } get width() { return this.real ? this.real.width : 0; } get height() { return this.real ? this.real.height : 0; } close() { if (!this.real) return; ice.live--; ice.px -= this.width * this.height; this.real = null; } }
      w.OffscreenCanvas = function (W, H) { const e = d.createElement('canvas'); e.width = W; e.height = H; e.transferToImageBitmap = function () { const q = K.createCanvas(e.width, e.height); q.getContext('2d').drawImage(real(e), 0, 0); const x = real(e).getContext('2d'); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, e.width, e.height); x.restore(); return new ImageBitmap(q); }; return e; }; w.OffscreenCanvas.prototype.transferToImageBitmap = none; }
    C.toDataURL = function () { return real(this).toDataURL('image/png'); }; C.toBlob = function (f) { skiaWork(w.__prof, () => { real(this).getContext('2d').getImageData(0, 0, 1, 1); return real(this).encode('png'); }).then(b => f(new Blob([b]))); };
    w.Image = function () { const e = d.createElement('img'); Object.defineProperty(e, 'src', {set(u) { const b = u.startsWith('data:') ? Buffer.from(u.split(',')[1], 'base64') : bodyOf(u); if (b) K.loadImage(b).then(i => { e.picture = i; for (const k of ['width', 'height']) Object.defineProperty(e, k, {value: i[k], configurable: true}); if (e.onload) e.onload(); }); }}); return e; };
    w.localStorage.setItem(`${gen === 'gen2' ? 'gen2' : 'kanto'}.ver`, GAME); if (process.env.OPTS) w.localStorage.setItem('shinxmap.v1.options', process.env.OPTS); const c = dom.getInternalVMContext(), run = (code, filename) => vm.runInContext(code, c, {filename: filename || 'prof'}); run(`(${drawn})(); (${PROBE})('${MODE}')`);
    const evaluate = async (f, a) => { const r = await run(`(${f})(${JSON.stringify(a === undefined ? null : a)})`); return r === undefined ? r : JSON.parse(JSON.stringify(r)); };
    return {evaluate, send, scripts() { for (const f of files) run(served(f).toString(), 'http://localhost/shinxmap/' + f); for (const f of ['fzstd.js', 'sav.js']) run(`{ ${served('shared/' + f)}\n}`, f); }, end: async () => { w.close(); }};
  }
  const until = async (p, f, most = 60000) => { for (let t = perf.now(); !await p.evaluate(f); await sleep(8)) if (perf.now() - t > most) throw new Error('waited too long for ' + f + ' ' + errors.slice(0, 3)); };
  return {errors, browser: `node ${process.version}, V8 ${process.versions.v8}, jsdom`, pauses, clock: () => perf.now(),
    async load(way) { const p = await make(); return {...p, go: async () => { await p.evaluate(() => { __prof.start('load'); }); p.scripts(); await until(p, () => !!__prof.idle); await sleep(1200); }}; },
    async open(ready) { const p = await make(); await ready(send); p.scripts(); await until(p, () => !!(window.kanto && kanto.game && kanto.idle)); await sleep(1500); await p.evaluate(HANDS); return p; }, end: async () => {}};
}

/* ---------- what Chromium and Node hand out -> sums by function ---------- */
/* one coverage result: calls, times through a loop body, branches taken (blocks with a count of their own that are no loop), and the largest loops */
function counted(result) {
  const by = {}, loops = []; let blind = 0;
  for (const s of result) {
    const f = fileOf(s.url); if (!f) continue; const {fns, loops: all} = bookOf(f), starts = new Set(all.map(l => l.at)), fs2 = s.functions.slice().sort((a, b) => (a.ranges[0].endOffset - a.ranges[0].startOffset) - (b.ranges[0].endOffset - b.ranges[0].startOffset)), get = at => { const k = place(f, at); return by[k] = by[k] || {calls: 0, inner: 0, loops: 0, branches: 0}; };
    for (const q of s.functions) { if (!q.isBlockCoverage && q.ranges[0].count && q.ranges[0].startOffset) blind++; const [r, ...blocks] = q.ranges, mine = fns.find(g => g.a <= r.startOffset && r.startOffset < g.b); if (!r.count && !blocks.length) continue; const o = get(r.startOffset), src = bookOf(f).src, own = mine && r.endOffset >= mine.b - 2 && (mine.method || r.startOffset - mine.a < 60 && r.endOffset - r.startOffset > (mine.b - mine.a) * .5); if (r.startOffset || r.endOffset < src.length) { if (own) o.calls += r.count; else o.inner += r.count; } for (const b of blocks) { let i = b.startOffset; while (/\s/.test(src[i])) i++; if (!starts.has(i)) get(b.startOffset).branches += b.count; } }
    for (const l of all) { const q = fs2.find(q => q.ranges[0].startOffset <= l.at && l.at < q.ranges[0].endOffset); if (!q) continue; let r = q.ranges[0]; for (const b of q.ranges) if (b.startOffset <= l.at && l.at < b.endOffset && b.endOffset - b.startOffset <= r.endOffset - r.startOffset) r = b; if (!r.count) continue; get(l.at).loops += r.count; loops.push({at: `${path.basename(f)}:${l.line}`, fn: place(f, l.at), n: r.count, text: l.text}); }
  }
  for (const k in by) { const q = by[k]; if (!q.calls && !q.inner && !q.loops && !q.branches) delete by[k]; } return {by, blind, loops: loops.sort((a, b) => b.n - a.n).slice(0, 25)};
}
/* the function of the site a frame of a stack belongs to */
const siteFn = c => { const f = fileOf(c.url); if (!f) return null; const at = (bookOf(f).lineAt[c.lineNumber] || 0) + Math.max(0, c.columnNumber); return place(f, at); };
function heaped(head) {                                     // bytes by the nearest function of the site up the stack
  const by = {}; let all = 0, out = 0; const walk = (n, up) => { const k = siteFn(n.callFrame) || up, b = n.selfSize || 0; all += b; if (b) { if (k) by[k] = (by[k] || 0) + b; else out += b; } for (const c of n.children || []) walk(c, k); }; walk(head, null); return {by, all, none: out};
}
/* samples: [{t: ms, node}], nodes: id -> {callFrame, parent}. The site's function, and what of the browser it was in */
function sampler(nodes) { const memo = new Map(); return id => { if (memo.has(id)) return memo.get(id); let n = nodes.get(id), k = null; const leaf = n && n.callFrame.functionName; for (let q = n; q && !k; q = nodes.get(q.parent)) k = q.callFrame.functionName === 'skiaWork' ? SKIA : siteFn(q.callFrame); const r = /^\((garbage collector|idle|program|root)\)$/.test(leaf) ? leaf : k || (n && !/\((idle|root|program)\)/.test(leaf) ? 'not of the site' : leaf); memo.set(id, r); return r; }; }
/* Chromium's record -> per phase the frames, each with ms by kind of work and by function */
function traced(events) {
  const marks = events.filter(e => /user_timing/.test(e.cat) && /^p[sfe]:/.test(e.name)); if (!marks.length) throw new Error('the record has no marks: no phases in it'); const {pid, tid} = marks[0], mine = events.filter(e => e.pid === pid), main = mine.filter(e => e.tid === tid);
  const KIND = {MinorGC: 'garbage collection, small', MajorGC: 'garbage collection, large', 'V8.GCScavenger': '', UpdateLayoutTree: 'style', RecalculateStyles: 'style', Layout: 'layout', PrePaint: 'before painting', Paint: 'painting (list of commands)', Layerize: 'layers', Commit: 'commit', UpdateLayer: 'layers', CompositeLayers: 'layers', ParseHTML: 'HTML', ParseAuthorStyleSheet: 'CSS', EvaluateScript: 'script', FunctionCall: 'script', 'v8.compile': 'compiling', 'V8.CompileCode': 'compiling', RunMicrotasks: 'script', TimerFire: 'script', EventDispatch: 'script', FireAnimationFrame: 'script', 'Decode Image': 'decoding pictures', 'Decode LazyPixelRef': 'decoding pictures', HitTest: 'hit test', IntersectionObserverController_computeIntersections: 'observers', 'ThreadControllerImpl::RunTask': 'other work of the browser', RunTask: 'other work of the browser'};
  const spans = main.filter(e => e.ph === 'X' && KIND[e.name]).sort((a, b) => a.ts - b.ts || (b.dur || 0) - (a.dur || 0)), pieces = [], open = []; let at = 0;      // each moment belongs to the innermost of them
  const put = t => { const o = open[open.length - 1]; if (o && t > at) pieces.push([at, t, KIND[o.name]]); at = Math.max(at, t); }; for (const e of spans) { while (open.length && open[open.length - 1].ts + (open[open.length - 1].dur || 0) <= e.ts) { const o = open[open.length - 1]; put(o.ts + (o.dur || 0)); open.pop(); } put(e.ts); at = e.ts; open.push(e); } while (open.length) { const o = open[open.length - 1]; put(o.ts + (o.dur || 0)); open.pop(); }
  const others = mine.filter(e => e.ph === 'X' && e.tid !== tid && /^(RasterTask|ImageDecodeTask|Decode Image|GPUTask|Rasterize Paint)$/i.test(e.name)).concat(events.filter(e => e.ph === 'X' && e.pid !== pid && e.name === 'GPUTask'));
  const nodes = new Map(), samples = []; for (const p of mine.filter(e => e.name === 'Profile' && e.args.data && e.args.data.startTime)) { let t = p.args.data.startTime; for (const c of mine.filter(e => e.name === 'ProfileChunk' && e.id === p.id).sort((a, b) => a.ts - b.ts)) { const {cpuProfile: q = {}, timeDeltas = []} = c.args.data; for (const n of q.nodes || []) nodes.set(p.id + '/' + n.id, {callFrame: n.callFrame, parent: n.parent === undefined ? undefined : p.id + '/' + n.parent}); (q.samples || []).forEach((id, i) => { t += timeDeltas[i] || 0; if (p.tid === tid) samples.push([t, p.id + '/' + id]); }); } } samples.sort((a, b) => a[0] - b[0]);
  const who = sampler(nodes), phases = [], within = (list, a, b, f) => { let lo = 0, hi = list.length; while (lo < hi) { const m = lo + hi >> 1; if (f(list[m]) < a) lo = m + 1; else hi = m; } const l = []; for (let i = Math.max(0, lo - 1); i < list.length && f(list[i]) < b; i++) l.push([list[i], i]); return l; };
  let from = null; const add = (o, k, n) => { o[k] = (o[k] || 0) + n; }; for (const e of marks.sort((a, b) => a.ts - b.ts)) {
    if (e.name.startsWith('ps:')) from = {name: e.name.slice(3), a: e.ts, f: []}; else if (e.name.startsWith('pf:') && from) from.f.push(e.ts); else if (e.name.startsWith('pe:') && from) {
      const p = {name: from.name, ms: (e.ts - from.a) / 1000, frames: [], kinds: {}, fns: {}, off: {}, gc: []}, l = [from.a, ...from.f, e.ts];
      for (let i = 0; i + 1 < l.length; i++) { const a = l[i], b = l[i + 1], f = {t: (a - from.a) / 1000, gap: (b - a) / 1000, busy: 0, kinds: {}, parts: {}}; for (const [q] of within(pieces, a, b, q => q[0])) { const n = (Math.min(b, q[1]) - Math.max(a, q[0])) / 1000; if (n > 0) { add(f.kinds, q[2], n); add(p.kinds, q[2], n); f.busy += n; } }
        for (const [q, j] of within(samples, a, b, q => q[0])) { if (q[0] < a) continue; const n = Math.min(b, samples[j + 1] ? samples[j + 1][0] : q[0]) - q[0], k = who(q[1]); if (n <= 0 || /^\((idle|root)\)$/.test(k)) continue; add(f.parts, k, n / 1000); add(p.fns, k, n / 1000); } if (i + 2 === l.length) f.last = true; if (!i) f.first = true; if (f.busy < 4 && f.gap < 25) { delete f.kinds; delete f.parts; } p.frames.push(f); }
      for (const q of others) if (q.ts >= from.a && q.ts < e.ts) add(p.off, q.name === 'GPUTask' ? 'GPU process' : q.name, (q.dur || 0) / 1000); for (const q of main) if (/^(Minor|Major)GC$/.test(q.name) && q.ts >= from.a && q.ts < e.ts) p.gc.push({kind: q.name, ms: (q.dur || 0) / 1000, freed: q.args && q.args.usedHeapSizeBefore ? q.args.usedHeapSizeBefore - q.args.usedHeapSizeAfter : null}); phases.push(p); from = null;
    }
  }
  return phases;
}
/* the same from Node's sampling profiler, for one phase */
function sampled(profile, base) {
  const nodes = new Map(); for (const n of profile.nodes) nodes.set(n.id, {callFrame: n.callFrame, parent: undefined}); for (const n of profile.nodes) for (const c of n.children || []) nodes.get(c).parent = n.id; const who = sampler(nodes), fns = {}, l = []; let t = profile.startTime; profile.samples.forEach((id, i) => { t += profile.timeDeltas[i]; const d = (profile.timeDeltas[i + 1] || 0) / 1000, k = who(id); if (/^\((idle|root|program)\)$/.test(k) || d <= 0) return; fns[k] = (fns[k] || 0) + d; l.push([t / 1000 - base, k, d]); }); return {fns, l};
}

/* ---------- a run ---------- */
async function run() {
  if (!['chromium', 'webkit', 'node'].includes(ENG) || !['time', 'trace', 'count', 'alloc'].includes(MODE) || groups.some(g => !ALL.includes(g))) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); process.exit(2); }
  if (ENG === 'webkit' && MODE !== 'time') { console.log('WebKit has only `time`'); process.exit(2); }
  const t0 = Date.now(), B = ENG === 'node' ? await node() : await browser(), out = [], offset = Number(process.hrtime.bigint() / 1000n) / 1000 - performance.now();
  const measured = async (p, name, go, begin = true) => {
    const {send} = p, r = {name}; let c0 = 0; if (B.clock) c0 = B.clock();
    if (MODE === 'count') await send('Profiler.takePreciseCoverage'); if (MODE === 'alloc') await send('HeapProfiler.startSampling', {samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true}); if (MODE === 'trace' && ENG === 'node') await send('Profiler.start');
    if (begin) await p.evaluate(n => { __prof.start(n); }, name); await go(); const m = await p.evaluate(n => __prof.stop(n), name);
    if (MODE === 'count') { Object.assign(r, counted((await send('Profiler.takePreciseCoverage')).result)); r.canvas = m.canvas; r.frames = m.frames.length; } else if (MODE === 'alloc') { Object.assign(r, heaped((await send('HeapProfiler.stopSampling')).profile.head)); r.ms = m.ms; r.frames = m.frames.length; } else Object.assign(r, m);
    if (MODE === 'trace' && ENG === 'node') { const q = sampled((await send('Profiler.stop')).profile, offset); r.fns = q.fns; for (const f of r.frames) { const a = m.at + f.t, b = a + (f.gap || f.work); f.parts = {}; for (const [t, k, d] of q.l) if (t >= a && t < b) f.parts[k] = (f.parts[k] || 0) + d; f.busy = f.work + f.after; } }
    if (B.pauses) { await sleep(5); if (Array.isArray(r.frames)) for (const f of r.frames) { const a = m.at + f.t, b = a + (f.gap || f.work), l = B.pauses.filter(q => q.a >= a && q.a < b); if (l.length) f.gc = Math.round(l.reduce((n, q) => n + q.ms, 0) * 10) / 10; } r.gc = B.pauses.filter(q => q.a >= c0).map(({kind, ms}) => ({kind, ms})); B.pauses.length = 0; } return r;
  };
  /* counting has to begin before the scripts are compiled: a function compiled earlier has no counters inside */
  const ready = async send => { if (MODE === 'count') { await send('Profiler.enable'); await send('Profiler.startPreciseCoverage', {callCount: true, detailed: true}); } if (MODE === 'alloc') await send('HeapProfiler.enable'); if (MODE === 'trace' && ENG === 'node') { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', {interval: 200}); } };
  if (groups.includes('load')) for (const way of ENG === 'node' ? ['cold'] : ['cold', 'warm']) for (let i = 0; i < (MODE === 'time' ? 4 : 1); i++) {
    const p = await B.load(way), name = `load, ${way}`; await ready(p.send);
    if (MODE === 'trace' && ENG === 'chromium') await B.traceStart(p.page); const r = await measured(p, name, p.go, false);
    r.steps = await p.evaluate(() => { const paint = {}; for (const e of performance.getEntriesByType('paint')) paint[e.name] = Math.round(e.startTime); return {paint, usable: __prof.usable, idle: __prof.idle, files: __prof.files, resources: performance.getEntriesByType('resource').map(e => [e.name.split('?')[0].replace(/^.*\/shinxmap\//, ''), Math.round(e.startTime), Math.round(e.responseEnd), e.decodedBodySize || 0])}; });
    if (ENG === 'node' && r.at) { r.steps.usable -= r.at; r.steps.idle -= r.at; } if (MODE === 'trace' && ENG === 'chromium') { const [q] = traced((await B.traceStop()).map(e => /^p[se]:/.test(e.name) ? {...e, name: e.name.slice(0, 3) + name} : e)); out.push({...q, steps: r.steps}); } else out.push(r); await p.end();
  }
  const steps = STEPS.filter(s => groups.includes(s[0]) && (!process.env.ONLY || new RegExp(process.env.ONLY).test(s[1]))); if (steps.length) {
    let p = await B.open(ready); if (MODE === 'trace' && ENG === 'chromium') await B.traceStart(p.page);
    const plain = []; for (const [, name, f, arg, first, fresh] of steps) { if (fresh && plain.length) { if (MODE === 'trace' && ENG === 'chromium') out.push(...traced(await B.traceStop())); await p.end(); p = await B.open(ready); if (MODE === 'trace' && ENG === 'chromium') await B.traceStart(p.page); } const a = typeof arg === 'function' ? arg() : arg; if (first) await p.evaluate(first, a); if (name.includes('palette') && await p.evaluate(p => document.querySelector(`#pal [data-v=${p}]`).disabled, a)) continue; plain.push(await measured(p, name, () => p.evaluate(`async a => { await H.raf(); await (${f})(a); }`, a))); }      // inside of a frame, as a tap would be
    if (MODE === 'trace' && ENG === 'chromium') out.push(...traced(await B.traceStop())); else out.push(...plain); await p.end();
  }
  await B.end(); let rev = ''; try { rev = require('child_process').execSync('git rev-parse --short HEAD', {cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore']}).toString().trim(); } catch (e) { /* no git there */ }
  const version = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(SITE, 'shared/store.js'), 'utf8'))[1], name = `${ENG}.${DEV}.${GAME}.${GROUPS.replace(/,/g, '+')}.${MODE}${+SLOWER > 1 ? '.x' + SLOWER : ''}${process.env.TAG ? '.' + process.env.TAG : ''}.json`; fs.mkdirSync(OUT, {recursive: true});
  fs.writeFileSync(path.join(OUT, name), JSON.stringify({engine: ENG, browser: B.browser, device: DEV, game: GAME, groups, mode: MODE, slower: +SLOWER, net: process.env.NET || '', version, revision: rev, cpu: `${(os.cpus()[0] || {}).model || os.arch()} x ${os.cpus().length}`, when: new Date().toISOString(), took: Math.round((Date.now() - t0) / 1000), errors: B.errors.slice(0, 20), phases: out}));
  const bad = !out.length || out.some(p => MODE === 'time' && !p.frames.length); console.log(`${bad ? 'FAIL' : 'PASS'} ${name}: ${out.length} phases in ${Math.round((Date.now() - t0) / 1000)} s${B.errors.length ? `, ${B.errors.length} errors on the page: ${B.errors[0]}` : ''}`); process.exit(bad ? 1 : 0);
}
/* everything once. count and alloc do not depend on the machine: phone only. Three at a time: node tests/prof.js list | xargs -P 3 -I{} sh -c '{}' */
const PARTS = ['load,switch', 'drag', 'zoom', 'sheet', 'panes', 'export,rest'];
function list(which) {
  const l = [], add = (e, d, m, s = '') => { for (const g of ['red', 'crystal']) for (const p of PARTS) l.push(`node tests/prof.js ${e} ${d} ${g} ${p} ${m}${s ? ' ' + s : ''}`); };
  if (which !== 'node') { if (which !== 'chromium') add('webkit', 'phone', 'time'); if (which !== 'webkit') { add('chromium', 'phone', 'trace', '4'); add('chromium', 'phone', 'time', '4'); add('chromium', 'desktop', 'trace'); add('chromium', 'desktop', 'time'); add('chromium', 'phone', 'count'); add('chromium', 'phone', 'alloc'); } } else { for (const m of ['time', 'trace', 'count', 'alloc']) add('node', 'phone', m); add('node', 'desktop', 'time'); }
  console.log(l.join('\n'));
}
module.exports = {read, bare, counted, traced, node, browser, STEPS};
if (require.main === module) { if (ENG === 'list') list(process.argv[3]); else run().catch(e => { console.log('FAIL ' + (e.stack || e)); process.exit(1); }); }
