/* shinxmap, 2 of 15: the map data of one game (see build.py for the format) and how its names are written. */
'use strict';
/* ---------- data ---------- */
let G = null, scheme = 'sgb', tapped = -1e3;

function bytes(s) { const t = atob(s), out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out; }

/* the color index, 0-3 plus 4 times the tile's palette, of every pixel of every block. Worked out when a tileset is first drawn */
function tilePixels(t) {
  if (t.px) return t.px;
  const blocks = bytes(t.b), gfx = bytes(t.g), pal = t.p ? bytes(t.p) : null; t.n = blocks.length / 16;
  const px = new Uint8Array(t.n * 1024);
  for (let b = 0; b < t.n; b++) for (let i = 0; i < 16; i++) {
    const g = blocks[b * 16 + i] * 16, hue = pal ? pal[b * 16 + i] << 2 : 0, at = b * 1024 + (i >> 2) * 256 + (i & 3) * 8;
    for (let y = 0; y < 8; y++) {
      const lo = gfx[g + y * 2], hi = gfx[g + y * 2 + 1];
      for (let x = 0; x < 8; x++) px[at + y * 32 + x] = hue | (hi >> (7 - x) & 1) << 1 | (lo >> (7 - x) & 1);
    }
  }
  return t.px = px;
}

/* what winning a battle brings, from the one beaten or in the same scene, with no other condition: part of that trainer, in the text and in orange on the map (delta). By key. Read in the scripts of the games: the Gym Leaders' TMs, TM28 of the Rocket in Cerulean City, HM05 of Sage Li, Kate's Soft Sand, Basement Key, Rainbow Wing, Silver Wing, Clear Bell, Kiyo's Tyrogue.
   Not: the Nuggets on Routes 24 and 25 (given before that battle), Clair's TM24 (Dragon's Den first), what comes after a phone call */
const REWARDS = new Set(GEN2 ? ['e8', 'e9', 'e10', 'e11', 'e12', 'e13', 'e14', 'e20', 'e97', 'e112', 'e120', 'e121', 'e220', 'e221', 'e1395'] : ['e80', 'e118', 'e190', 'e358', 'e424', 'e600', 'e664', 'e864', 'o6', 'o7']);
const wonFrom = (m, t) => [...m.xt.map((i, j) => ({k: m.xk[j], n: i[3], x: i[1], y: i[2], by: i.by})), ...m.pm.map((p, i) => ({...p, i, mon: true}))].filter(q => q.by === t);
const numbered = m => m.tr.forEach((t, i) => { t.id = i + 1; for (const q of t.also || []) q.id = t.id; });
function prepare(d) { for (const work = preparing(d);;) { const q = work.next(); if (q.done) return q.value; } }
const asEver = prepare;                                     // FireRed has its own
function* preparing(d) {
  for (const m of Object.values(d.maps)) { for (const k of ['sh', 'td', 'pm', 'hl', 'xt', 'xk', 'lk', 'ev', 'ob', 'sv', 'pr', 'pi']) m[k] = m[k] || []; m.mi = m.mi || {}; m.cd = m.cd || {}; m.rp = m.rp || []; }
  for (const m of Object.values(d.maps)) if (m.vk) { const ok = m.vi.map(i => i[2] !== 'NO_ITEM'); m.vk = m.vk.filter((_, i) => ok[i]); m.vi = m.vi.filter((_, i) => ok[i]); }   // Blue's House: Daisy and the map on the table
  for (const t of Object.values(d.tilesets)) t.lv = {};     // the shrunk blocks, see blockPixels()
  d.list = []; const all = Object.keys(d.maps).length;
  for (const [id, m] of Object.entries(d.maps)) {
    yield [`Preparing ${m.n}`, .5 + .1 * d.list.length / all];
    m.id = +id; m.blk = bytes(m.b); m.b = null;
    m.pw = m.w * 32; m.ph = m.h * 32;
    /* one battle that several tiles start (the rival, Lance, grunts in Team Rocket's base) is one trainer with one number on all of them (delta). Twins stay two: two people, each with a team in an order of their own */
    m.tr = m.tr.filter((t, i) => { const a = t.k && m.tr.slice(0, i).find(q => q.k === t.k && !(t.s && q.s) && JSON.stringify([q.p, q.re]) === JSON.stringify([t.p, t.re])); if (a) (a.also = a.also || []).push(t); return !a; });
    numbered(m);
    const from = (x, y, k) => REWARDS.has(k) && m.tr.find(t => [t, ...(t.also || [])].some(q => q.x === x && q.y === y));
    for (const [j, i] of m.xt.entries()) { const t = from(i[1], i[2], m.xk[j]); if (t) i.by = t; } for (const p of m.pm) { const t = from(p.x, p.y, p.k); if (t) p.by = t; }
    for (const k of m.m) k.from = m.id;
    d.list.push(m);
  }
  for (const [id, p] of Object.entries(d.region)) Object.assign(d.maps[id], {out: true, rx: p[0] * 32, ry: p[1] * 32});
  d.frames = d.frames.map(l => l.map(n => n * CELL));
  for (const [id, p] of Object.entries(d.inn)) Object.assign(d.maps[id], {rx: p[0] * CELL, ry: p[1] * CELL});      // the interiors around them (interiors.py)
  return d;
}

/* One file can hold two games with the same maps. Each game gets its own map objects, with its own wild tables, prizes and
   Pokemon only; blocks, tiles and everything else heavy is shared. Nothing further down has to ask which version it is. */
function only(d, game) {
  const mine = l => l.filter(q => !q.v || q.v === game), here = m => m.xt.map(i => !i[4] || i[4] === game), maps = {};
  for (const [id, m] of Object.entries(d.maps)) {
    const ok = here(m); maps[id] = {...m, e: m.e[game], pm: mine(m.pm), sh: mine(m.sh), xt: m.xt.filter((_, i) => ok[i]), xk: m.xk.filter((_, i) => ok[i])};
  }
  return {...d, game, maps, ch: (d.ch || []).filter(c => !c.v || c.v === game), list: d.list.map(m => maps[m.id])};
}
/* With the tracker on, what no intended play gives (d.nv: an event, the Mobile Adapter) is not on the maps, only under Unobtainable (delta). Without it the maps show everything. m.every: all of it */
function setMode() {
  const every = !opts.on; if (!G || G.whole === every) return; G.whole = every; G.spots = G.homes = G.shows = fate = null;
  for (const m of G.list) {
    m.spots = m.keys = m.fk = m.ok = m.pk = m.sk = null; if (!G.nv) continue;
    const a = m.every || (m.every = {tr: m.tr, pm: m.pm, xt: m.xt, xk: m.xk, mi: m.mi}), ok = k => every || !G.nv.includes(k);
    m.tr = a.tr.filter(t => ok(t.k)); if (m.tr.length < a.tr.length || every) numbered(m); m.pm = a.pm.filter(p => ok(p.k)); m.xt = a.xt.filter((_, i) => ok(a.xk[i])); m.xk = a.xk.filter(ok); m.mi = Object.fromEntries(Object.entries(a.mi).filter(q => ok(q[0])));
  }
}
/* What the page is at while a game loads, one line per thing, for the bar and the line on the screen (loader in main.js). Nothing waits for them. telling(line, part): part of the whole that is done, 0 to 1 */
let telling = null; const hear = (line, part) => { if (telling) telling(line, part); };
/* lets the browser paint, and take a touch, in the middle of long work. A timer would wait 4 ms each time */
let post = null; const posted = [], breath = () => new Promise(ok => { if (typeof MessageChannel !== 'function') return setTimeout(ok); if (!post) { post = new MessageChannel(); post.port1.onmessage = () => posted.shift()(); } posted.push(ok); post.port2.postMessage(0); });
/* work: a generator that yields [line, part] before each thing it does. 8 ms at a time; stops for good after `most` ms, or when gone() */
async function inSlices(work, most = Infinity, gone = () => false) {
  const t0 = performance.now(); let t = t0; for (;;) { const q = work.next(); if (q.done) return q.value; const now = performance.now(); if (now - t0 > most || gone()) return; if (now - t > 8) { hear(...q.value); await breath(); t = performance.now(); } }
}
/* the bytes of an answer as they come. The size is only known when the server sends the file as it is */
async function bytesOf(r, name, share) {
  const code = r.headers && r.headers.get('content-encoding'), all = !code || code === 'none' || code === 'identity' ? +(r.headers && r.headers.get('content-length')) || 0 : 0, kb = n => Math.ceil(n / 1024); if (!r.body || !r.body.getReader) return r.arrayBuffer();
  const from = r.body.getReader(), l = []; let n = 0; for (;;) { const {done, value} = await from.read(); if (done) return new Blob(l).arrayBuffer(); l.push(value); n += value.length; hear(`Loading ${name}, ${kb(n)}${all ? ' of ' + kb(all) : ''} KB`, all ? .4 * share * Math.min(1, n / all) : 0); }
}
/* A JSON file of the site. The host sends files as they are, so beside each NAME.json lies a gzip copy (pack.py), unpacked here.
   A browser that cannot unpack, or a copy that does not arrive whole, gets the plain file. asked: the answer the page's head has asked for. keep: gets the text. loud: says how far it is, and moves the bar that much of its way (true: all of it, 0: only the line) */
async function readJson(path, asked, keep, loud) {
  const name = path.split('/').pop(), got = t => { const d = JSON.parse(t); if (keep) keep(t); return d; };
  if (window.DecompressionStream) try {
    const r = await (asked || fetch(`${path}.gz?v=${VERSION}`)); asked = null; if (!r.ok) throw new Error(r.status);
    const b = new Blob([await (loud !== undefined ? bytesOf(r, name + '.gz', loud) : r.arrayBuffer())]), [x, y] = new Uint8Array(await b.slice(0, 2).arrayBuffer()); if (loud !== undefined) hear(`Unpacking ${name}, ${Math.ceil(b.size / 1024)} KB`, .42 * loud);
    return got(await new Response(x === 0x1f && y === 0x8b ? b.stream().pipeThrough(new DecompressionStream('gzip')) : b).text());      // a server may have unpacked it on the way
  } catch (e) { asked = null; }
  const r = await (asked || fetch(`${path}?v=${VERSION}`)); if (!r.ok) throw new Error(r.status); return got(await r.text());
}
/* What a Japanese file changes in the US one (diff() in jp.py): '-' and '+' out of a list and to its end, '~' and '-' keys of an object, '@' entries of a list by number, anything else as it is */
function change(a, p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return p;
  if (Array.isArray(a) && ('-' in p || '+' in p)) { const no = new Set((p['-'] || []).map(q => JSON.stringify(q))); return [...a.filter(q => !no.has(JSON.stringify(q))), ...(p['+'] || [])]; }
  if ('~' in p || '-' in p) { const o = {...a}; for (const k of p['-'] || []) delete o[k]; for (const [k, v] of Object.entries(p['~'] || {})) o[k] = change(o[k], v); return o; }
  return '@' in p ? a.map((v, i) => i in p['@'] ? change(v, p['@'][i]) : v) : p;
}
/* d: the US file, read anew; p: the Japanese one. Its games take the places of those in the US file first */
function japanese(d, p) {
  const now = Object.fromEntries(Object.entries(p.as).map(([g, us]) => [us, g])), name = l => { for (const q of l || []) if (now[q.v]) q.v = now[q.v]; };
  for (const m of Object.values(d.maps)) { m.e = Object.fromEntries(Object.entries(p.as).map(([g, us]) => [g, m.e[us]])); if (p.gbc) m.gbc = p.gbc; name(m.sh); name(m.pm); for (const i of m.xt || []) if (now[i[4]]) i[4] = now[i[4]]; }
  name(d.ch); return change(d, p.d);
}
const files = {}, games = {}, texts = {};                   // texts: the US files as they came, the Japanese ones are made from them
const fileOf = f => {
  if (!files[f]) {
    const q = readJson(`data/${f}.json`, early[f], t => { texts[f] = t; }, true), of = BASE[f]; early[f] = null;      // the page's head has asked for one already
    files[f] = (of ? Promise.all([q, fileOf(of)]).then(([p]) => { hear(`Putting ${f}.json over ${of}.json`, .48); return japanese(JSON.parse(texts[of]), p); }) : q).then(d => prepare === asEver ? inSlices(preparing(d)) : prepare(d));
    files[f].catch(() => { files[f] = null; });
  }
  return files[f];
};
/* where the names of exits stand on the overworld, worked out beforehand (names_build.js, arrangedExits() in draw.js). Nothing waits for it: until it is there, or without it, the page works them all out itself */
const arranged = {};
function askArranged(game) {
  const f = BASE[FILE[game]] || FILE[game]; if (!arranged[f]) { arranged[f] = readJson(`data/names-${f}.json`, undefined, undefined, true); arranged[f].catch(() => { arranged[f] = null; }); }
  return arranged[f].then(({c, text, rows, games}) => ({c, text, runs: rows, of: games[game], rows: {}, at: new Map()}));
}
async function load(game) {
  const names = askArranged(game); names.catch(() => {}); const d = await fileOf(FILE[game]), g = games[game] || (games[game] = only(d, game)); names.then(q => { g.arranged ||= q; }, () => {}); return g;
}

/* ---------- words ---------- */
const abc = new Intl.Collator('en', {numeric: true}).compare;      // made once: localeCompare() with options makes one for every pair
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const MALE = '<svg class="sx" viewBox="0 0 12 12" role="img" aria-label="male"><circle cx="4.6" cy="7.4" r="3.2"/><path d="M7 5l3.6-3.6M7.6 1.2h3.2v3.2"/></svg>';
const FEMALE = '<svg class="sx" viewBox="0 0 12 12" role="img" aria-label="female"><circle cx="6" cy="4.2" r="3.2"/><path d="M6 7.4v4.2M4 9.6h4"/></svg>';
const rich = s => esc(s).replace(/\u2642/g, MALE).replace(/\u2640/g, FEMALE);
const plain = s => s.replace(/\u2642/g, ' (male)').replace(/\u2640/g, ' (female)');
const title = s => s.replace(/_/g, ' ').toLowerCase().replace(/(^|[^a-z'])([a-z])/g, (_, a, b) => a + b.toUpperCase());
const SPECIES = {NIDORAN_M: 'Nidoran\u2642', NIDORAN_F: 'Nidoran\u2640', MR_MIME: 'Mr. Mime', FARFETCHD: "Farfetch'd"};
const species = n => SPECIES[n] || title(n);
const itemName = n => /^[A-Z0-9_]+$/.test(n) ? title(n).replace(/^(Pp|Hp) /, x => x.toUpperCase()).replace('Poke ', 'Pok\u00e9 ').replace(/^Guard Spec$/, 'Guard Spec.').replace('Thunder Stone', 'Thunderstone').replace(/^X (\w)/, 'X $1') : n;
const trainerName = t => t.n ? `${t.c} ${t.n}` : t.c;
const isTown = m => GEN2 ? !!m.town && !/^Route /.test(m.n) : m.id < 11;
const XT = {tree: ['#5fd08a', 'berry or apricorn tree'], item: ['#5fd08a', 'gift']};
const PM = {gift: ['#5fd08a', '#1d5a34', 'gift Pok\u00e9mon'], wild: ['#b98cff', '#5b2f94', 'overworld Pok\u00e9mon'], battle: ['#b98cff', '#5b2f94', 'overworld Pok\u00e9mon']}, TRAP = 'Floor trap';
const ratePct = r => `${GEN2 ? r : +(r / 2.56).toFixed(1)}%`;      // Gen 1 keeps the encounter rate out of 256, as the game does
/* Gen 1: how often a rod gets a bite, out of 256. The Old Rod always. The others roll again, the bite too, for a slot that is not there: the Good Rod has 2 of 4, the Super Rod as many as the place has species. Yellow rolls for the bite alone */
const rodRate = (i, l = []) => { const n = i === 1 ? 2 : l.length; return i === 0 ? 256 : i === 2 && G.game.startsWith('yellow') ? 128 : 256 * n / (4 + n); };
const names = k => k.d.map(d => G.maps[d[0]].n);
const VERB = {warp: 'To', lift: 'Elevator to', edge: 'Walk to', hole: 'Fall to', script: 'To'};
const markLabel = k => k.d.length > 1 ? (k.k === 'lift' ? `Elevator: ${k.d.length} floors` : `${k.d.length} destinations`) : `${VERB[k.k]} ${names(k)[0]}`;
