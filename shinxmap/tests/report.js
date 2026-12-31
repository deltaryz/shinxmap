// "Export PNG" of the completion pane (report.js): what sav.js reads of team and boxes, what import.js keeps of it, and the image. Made-up saves only (report_saves.js). No browser.
//   node tests/report.js             reading, storage, damaged saves in all 13 games. With @napi-rs/canvas on NODE_PATH also the layout of the image: nothing overlaps or is cut off
//   node tests/report.js draw FOLDER [GAME ...]      the example images (needs @napi-rs/canvas; this machine may have no font with kana for nicknames, the title has its own)
const fs = require('fs'), path = require('path'), R = require('./report_saves.js'), F = R.F, {page} = require('./page.js'), SITE = process.env.SITE || path.join(__dirname, '../site'); let K = null; try { K = require('@napi-rs/canvas'); } catch (e) { /* without */ }
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || x === undefined ? '' : '  [' + JSON.stringify(x).slice(0, 600) + ']')); if (!c) fails++; };
globalThis.fzstd = require(SITE + '/shared/fzstd.js'); require(SITE + '/shared/sav.js'); const {read} = globalThis.shinxSave;
const GAMES = {gen1: ['red', 'blue', 'yellow', 'red-jp', 'green', 'blue-jp', 'yellow-jp'], gen2: ['gold', 'silver', 'crystal', 'gold-jp', 'silver-jp', 'crystal-jp']}, ALL = [...GAMES.gen1, ...GAMES.gen2], genOf = g => GAMES.gen1.includes(g) ? 'gen1' : 'gen2';

/* the scripts of a page, with real canvases where there are any */
const pages = {};
async function start(gen) {
  if (pages[gen]) return pages[gen]; let more = {};
  if (K) { K.GlobalFonts.registerFromPath(path.join(__dirname, '../../old-renderer/fonts/Inter.ttf'), 'Inter'); K.GlobalFonts.registerFromPath(path.join(__dirname, '../../old-renderer/fonts/SpaceGrotesk.ttf'), 'Grotesk');
    class Img { set src(v) { K.loadImage(fs.readFileSync(path.join(SITE, gen, v.split('?')[0]))).then(i => { this.i = i; this.width = i.width; this.height = i.height; this.onload(); }, () => this.onerror()); } } more = {Image: Img, Path2D: K.Path2D, ImageData: K.ImageData}; }
  const p = page(gen, {...more, setTimeout, clearTimeout, Response, fetch: async u => new Response(fs.readFileSync(path.join(SITE, gen, u.split('?')[0])))}), doc = p.run('document'), el = doc.createElement; doc.fonts.load = async () => [];
  if (K) doc.createElement = t => { if (t !== 'canvas') return el(t); const c = K.createCanvas(1, 1), get = c.getContext.bind(c); c.getContext = () => { const x = get('2d'); if (!x.mine) { x.mine = true; const d = x.drawImage.bind(x); x.drawImage = (i, ...a) => d(i.i || i, ...a); } return x; }; return c; };
  p.box({shinxSave: globalThis.shinxSave}); await new Promise(f => setTimeout(f, 300)); return pages[gen] = p;      // the page opens its last game first
}

/* ---------- 1. what was put in comes out ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function wanted(m) {
  const o = m.o, gen1 = m.l.gen === 1, one = (q, team) => q.egg ? [-1] : [q.s, q.nick, q.lv, q.dv, gen1 ? 0 : q.item || 0, ...(team ? [q.exp || 0, [0, 1, 2, 3].map(i => (q.moves || [])[i] || 0), [0, 1, 2, 3].map(i => (q.pp || [])[i] || 0), q.stats.slice(0, gen1 ? 5 : 6)] : [])];
  const boxes = Object.entries(o.boxes || {}).filter(q => q[1].length).map(([i, l]) => [+i, gen1 ? '' : (o.called || {})[i] || (m.l.jp ? 'ボ' : 'BOX') + i, l.map(q => one(q))]);
  return {v: 1, n: o.name, t: o.time || m.time, b: m.badges, s: m.seen.length, c: m.own.length, m: o.money ?? 123456, o: o.coins ?? 9876, w: gen1 ? [].concat(o.map || 12)[0] : '24.3', f: 0, z: m.p.cap, p: (o.party || []).map(q => one(q, true)), x: boxes};
}
const held = (d, n = 'a.sav') => { const q = read(d, n); return q.saves.length === 1 ? q.saves[0].holds() : q; };
function reading() {
  for (const g of ALL) { const bad = []; for (const what of ['full', 'some', 'empty']) { const m = R.example(F.kindOf(g), what), a = held(m.d), w = wanted(m); if (!same(a, w)) bad.push([what, ...Object.keys(w).filter(k => !same(a[k], w[k])).map(k => [k, a[k], w[k]])]); } ok(!bad.length, `${g}: name, numbers, team and boxes of three saves`, bad); }
  /* the main copy damaged: from the backup */
  for (const k of ['gold', 'crystal', 'goldJP', 'crystalJP']) { const m = R.example(k, 'some'); m.d[m.l.name + 5] ^= 255; const a = held(m.d), w = wanted(m); ok(same(a, w), `${k}: the backup copy`, a); }
  /* savestates: with the cartridge RAM all boxes, without it the one in use (Gen 1) or none (Gen 2, which has none in memory) */
  for (const k of ['red', 'yellow', 'redJP', 'yellowJP', 'gold', 'crystal', 'goldJP', 'crystalJP']) {
    const m = R.running(R.example(k, 'some')), w = {...wanted(m), f: 1}, gen1 = m.l.gen === 1, bare = {...w, x: gen1 ? w.x.filter(b => b[0] === m.cur) : []}, bad = [], see = (n, d, w) => { const a = held(d); if (!same(a, w)) bad.push([n, ...Object.keys(w).filter(q => !same(a[q], w[q])).map(q => [q, a[q], w[q]])]); };
    see('mGBA', F.mgba(m), bare);
    for (const [n, f] of [['SameBoy', F.sameboy], ['Gambatte', F.gambatte], ['BGB', F.bgb], ['VBA', F.vba]]) see(n, f(m), w);
    { const q = read(F.png(['gbAs', F.zlib.deflateSync(F.mgba(m))], ['gbAx', F.cat(F.le(2), F.le(m.d.length), F.zlib.deflateSync(m.d))]), 'a.png').saves.filter(s => s.from === 'state'), a = q.length === 1 && q[0].holds(); if (!same(a, w)) bad.push(['mGBA PNG with its save data', q.length, a]); }
    ok(!bad.length, `${k}: savestates of six kinds`, bad);
  }
  { const m = F.make('goldKR'); ok(read(m.d).saves[0].holds() === null, 'a Korean save: nothing kept'); }
}

/* ---------- 2. what follows from it, worked out here by hand ---------- */
async function facts() {
  const T = async g => { const p = await start(genOf(g)); p.load(g); const t = await p.run('askMons()'); return (s, dv, more = []) => { p.box({Q: [s, 'X', 39, dv, 0, ...more], T1: t}); return p.run('knownMon(Q, T1)'); }; }, red = await T('red'), a = red(0x54, 0xAAAA, [60000, [85, 86, 43, 163], [15, 0xC0, 0xC0, 0x40], [90, 65, 45, 85, 52]]);
  ok(a.name === 'Pikachu' && a.left === 4000 && Math.abs(a.part - 681 / 4681) < 1e-9 && same(a.moves.map(m => [m.name, m.type, m.pow, m.pp]), [['Thunderbolt', 'Electric', 95, 15], ['Thunder Wave', 'Electric', 0, 32], ['Leer', 'Normal', 0, 48], ['Slash', 'Normal', 70, 24]]) && same(a.dvs, [0, 10, 10, 10, 10, 10]) && same(a.types, ['Electric']), 'Red, Pikachu at level 39: 4,000 to level 40, PP Ups, DVs', a);
  { const p = await start('gen1'); ok(same(p.run('[[3, 1], [3, 2], [3, 16], [5, 30], [4, 100], [0, 7], [3, 100]].map(q => expAt(...q))'), [0, 9, 2535, 33750, 800000, 343, 1059860]), 'experience at a level, all four curves', p.run('[[3, 1], [3, 2], [3, 16], [5, 30], [4, 100], [0, 7], [3, 100]].map(q => expAt(...q))')); }
  ok(red(0x1F, 0).name === 'MissingNo.' && red(0xF0, 0).name === 'No. 240' && red(0x2A, 0).name === 'Mr. Mime' && !red(0x54, 0x2AAA).shiny, 'Red: numbers that are no Pokemon; nothing is shiny');
  const c = await T('crystal'), q = [[25, 0xAAAA, 'Pikachu \u2642', true], [25, 0x7FFF, 'Pikachu \u2640', false], [25, 0x80F0, 'Pikachu \u2642', false], [1, 0x1AFA, 'Bulbasaur \u2640', false], [1, 0x2AAA, 'Bulbasaur \u2642', true], [29, 0, 'Nidoran\u2640', false], [113, 0xFFFF, 'Chansey \u2640', false], [106, 0, 'Hitmonlee \u2642', false], [81, 0x3AAA, 'Magnemite', true], [201, 0x2AAA, 'Unown I', true], [201, 0, 'Unown A', false], [201, 0xFFFF, 'Unown Z', false], [252, 0, 'No. 252', false]], bad = q.filter(([s, dv, n, sh]) => { const m = c(s, dv); return m.name !== n || m.shiny !== sh; });
  ok(!bad.length, 'Crystal: gender, shiny ones, letters of Unown', bad.map(q => [q, c(q[0], q[1])]));
}

/* ---------- 3. what the browser keeps ---------- */
async function storage() {
  for (const [g, h] of [['red', 'blue'], ['green', 'red-jp'], ['gold', 'crystal'], ['crystal-jp', 'gold-jp']]) {
    const gen = genOf(g), p = page(gen, {shinxSave: globalThis.shinxSave, setTimeout, clearTimeout, Response, fetch: async u => new Response(fs.readFileSync(path.join(SITE, gen, u.split('?')[0])))}), K1 = 'shinxmap.v1.report.', get = k => JSON.parse(p.kept.get(k) || 'null'), bad = [], see = (n, c, x) => { if (!c) bad.push([n, x]); }; p.load(g); p.run('refresh = () => {}; setVersion = async () => {};');
    const put = async (what, game = g, merge = false) => { const m = R.example(F.kindOf(game), what); p.box({S: read(m.d).saves[0], GG: game, M: merge}); await p.run('imp = {saves: [S], s: S, g: GG}; applyImport(M)'); return wanted(m); }, now = q => p.run(`reportOf('${q}')`), afresh = () => p.run('reports = {}; ats = {}; lastUndo = lastReport = null;');
    p.run(`writeSave('${g}', new Set(['own1']))`); see('nothing before', now(g) === null); let b = p.run('$("rep")'); b.hidden = false; p.run('syncReport()'); see('no button', b.hidden);
    const a = await put('full'); see('kept', same(get(K1 + g), a) && same(now(g), a)); p.run('syncReport()'); see('button', !b.hidden); afresh(); see('after a reload', same(now(g), a)); const size = p.kept.get(K1 + g).length;
    p.run('undoImport()'); see('undone', !p.kept.has(K1 + g) && !p.kept.has(K1 + 'undo') && now(g) === null && same([...p.run(`readSave('${g}')`)], ['own1']));
    const a2 = await put('full'), s = await put('some'); see('the second one', same(now(g), s)); afresh(); p.run('undoImport()'); see('undone after a reload: the first again', same(get(K1 + g), a2) && same(now(g), a2) && !p.kept.has(K1 + 'undo')); const e = await put('empty', g, true); see('merged: the one imported last', same(now(g), e));
    await put('some', h); see('another game', same(now(g), e) && now(h) && same(get(K1 + 'undo'), {g: h, r: null})); const text = p.run('backup()'); see('no backup has it', !text.includes('"p"') && !/SPARKY|ピカ/.test(text) && same(Object.keys(JSON.parse(text)), ['app', 'v', 'date', 'saves']));
    p.box({EV: {target: {closest: () => ({id: '', className: 'wGo', disabled: false, closest: () => ({dataset: {g: h}})})}, type: 'click'}}); p.run('$("optBody").dispatchEvent(EV)'); see('reset: that game only', !p.kept.has(K1 + h) && now(h) === null && same(now(g), e));
    p.box({TXT: text, EV: {target: {closest: () => ({id: 'bGo', className: ''})}, type: 'click'}}); p.run('pasted = TXT; $("optBody").dispatchEvent(EV)'); see('a backup restored: gone, with the position', ![...p.kept.keys()].some(k => k.startsWith(K1) || k.startsWith('shinxmap.v1.at.')), [...p.kept.keys()]);
    /* an import undone that an older version made: it left no report behind */
    p.kept.set('shinxmap.v1.undo', JSON.stringify({g, k: ['own4'], at: null, on: true, hb: false})); afresh(); p.run('undoImport()'); see('undo of an older version', now(g) === null && same([...p.run(`readSave('${g}')`)], ['own4']));
    /* no room: progress is saved all the same, and the image is there until the page is closed */
    const ls = p.run('localStorage'), set = ls.setItem; ls.setItem = (k, v) => { if (k.startsWith(K1)) throw new Error('QuotaExceededError'); set(k, v); }; const f = await put('full'); see('no room', !p.run('broken') && p.run(`readSave('${g}')`).size > 50 && same(now(g), f) && !p.kept.has(K1 + g)); ls.setItem = set;
    for (const t of ['', '{', '7', 'null', '{"v":2}', '{"v":1,"p":7}']) { p.kept.set(K1 + g, t); afresh(); if (now(g) !== null) bad.push(['damaged record', t]); }
    ok(!bad.length, `${g}: import, reload, undo, second import, merge, reset, backup, no room, damaged (${size} characters for a full save)`, bad);
  }
}

/* ---------- 4. the image ---------- */
/* everything it writes and draws, and what is wrong with it */
async function drawn(g, rec, out) {
  const p = await start(genOf(g)); p.load(g); p.box({REC: rec}); p.run('reports = {[G.game]: REC}; scheme = GEN2 ? "gbc" : "sgb"');
  const proto = Object.getPrototypeOf(K.createCanvas(1, 1).getContext('2d')), {fillText, drawImage} = proto, words = [], pics = [], bad = []; let size = [];
  proto.fillText = function (t, x, y) { const w = this.measureText(t).width, h = +/([\d.]+)px/.exec(this.font)[1]; if (String(t).trim()) words.push([String(t), x, y - h * .72, x + w, y + h * .02]); if (/undefined|NaN|null/.test(t)) bad.push(['text', t]); return fillText.call(this, t, x, y); };
  proto.drawImage = function (c, ...a) {      // on the image: a copy with its shadow, or the logo at its size. On a small canvas: the picture itself, in whole steps
    if (a.length === 4) { const k = a[2] / c.width; if (![1, 2, 5].includes(k) || a[3] !== c.height * k || this.imageSmoothingEnabled) bad.push(['step', k, a]); } if (a.length === 4 && this.canvas.width === 1920) pics.push(['logo', a[0], a[1], a[0] + a[2], a[1] + a[3]]); if (a.length === 2 && this.canvas.width === 1920) pics.push(['picture', a[0], a[1], a[0] + c.width, a[1] + c.height]); if (a[0] % 1 || a[1] % 1) bad.push(['between pixels', a]); return drawImage.call(this, c, ...a); };
  let c; try { c = await p.run('reportCanvas()'); size = [c.width, c.height]; } finally { proto.fillText = fillText; proto.drawImage = drawImage; }
  const all = [...words, ...pics]; for (const q of all) if (!(q[1] >= 0 && q[2] >= 0 && q[3] <= size[0] && q[4] <= size[1])) bad.push(['cut off', q]);
  all.sort((a, b) => a[2] - b[2]); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j][2] < all[i][4] - .5; j++) if (all[i][1] < all[j][3] - .5 && all[j][1] < all[i][3] - .5) bad.push(['overlap', all[i][0], all[j][0]]);
  if (size[1] > 8192 || size[0] * size[1] > 16e6) bad.push(['size', size]); const last = c.getContext('2d').getImageData(0, 0, 1, 1).data; if (last[0] < 200) bad.push(['no title']); const line = y => { const d = c.getContext('2d').getImageData(80, y, 1760, 1).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 60) return false; return true; }; if (!line(27)) bad.push(['the border of the title']);
  if (out) fs.writeFileSync(out, c.toBuffer('image/png')); c.width = c.height = 1; p.run('drawnPics.clear()'); return {bad, words: words.map(w => w[0]), pics: pics.length, size};
}
async function images() {
  if (!K) return console.log('SKIP the image: no @napi-rs/canvas on NODE_PATH');
  for (const g of ALL) {
    const bad = []; let line = ''; for (const what of ['full', 'some', 'empty']) { const m = R.example(F.kindOf(g), what), r = held(m.d), q = await drawn(g, r); if (q.bad.length) bad.push([what, q.bad.length, ...q.bad.slice(0, 4)]); const l = [...r.p, ...r.x.flatMap(b => b[2])], T = await (await start(genOf(g))).run('askMons()'), known = l.filter(([s]) => s === -1 || (genOf(g) === 'gen1' ? T.i[s] : s > 0 && s < 252)).length;
      if (q.pics !== known + 1) bad.push([what, 'pictures', q.pics, known + 1]); if (l.some(q => q[0] === -1) && q.words.some(w => /Togepi/.test(w))) bad.push([what, 'what is in the egg']); if (what === 'full') line = q.size.join(' x '); for (const w of ['Play time', 'Seen', 'Caught', 'Money', 'Coins', ...(what === 'empty' ? [] : ['Last saved'])]) if (!q.words.includes(w)) bad.push([what, 'missing', w]); }
    ok(!bad.length, `${g}: the images of three saves, the full one ${line}`, bad);
  }
  /* the longest place names, no name at all, every color scheme */
  for (const g of ['red', 'crystal', 'crystal-jp']) { const p = await start(genOf(g)), r = held(R.example(F.kindOf(g), 'some').d), bad = []; p.load(g); const all = p.run('GEN2 ? Object.keys(info[G.key].maps) : Object.keys(G.maps)').map(w => [w, (p.run('placeOf')(w) || {n: ''}).n]).sort((a, b) => b[1].length - a[1].length).slice(0, 4); for (const [w] of all) bad.push(...(await drawn(g, {...r, w})).bad); bad.push(...(await drawn(g, {...r, n: '', m: null, o: null, w: null})).bad); ok(!bad.length, `${g}: "${all[0][1]}" and a save without name, money and place`, bad.slice(0, 5)); }
}
/* ---------- 5. damaged saves whose checksum still fits: something is drawn, or refused, never an error ---------- */
async function damaged() {
  for (const g of ['red', 'yellow-jp', 'gold', 'crystal', 'silver-jp']) {
    const bad = []; let read1 = 0, refused = 0; for (let i = 0; i < 60; i++) {
      const m = R.example(F.kindOf(g), i % 2 ? 'full' : 'some'), d = m.d, l = m.l, team = l.party, box = m.p.act, hit = [[team, 430], [box, m.p.size], [l.name, 11], [0x4000, m.p.size], [m.p.cur, 1], [m.p.names || l.name, 60], [m.p.money, 3], [m.p.coins, 2]][i % 8]; for (let k = 0; k < 40; k++) d[hit[0] + F.rnd(hit[1])] = [F.rnd(256), 255, 0][k % 3]; F.sign(d, l);
      let r; try { const q = read(d, 'x.sav'); if (!q.saves.length) { refused++; continue; } r = q.saves[0].holds(); read1++; } catch (e) { bad.push([i, 'reading', String(e.stack).slice(0, 300)]); continue; }
      if (r && K) try { const q = await drawn(g, JSON.parse(JSON.stringify(r))); if (q.bad.length) bad.push([i, ...q.bad.slice(0, 3)]); } catch (e) { bad.push([i, 'drawing', String(e.stack).slice(0, 300)]); }
    } ok(!bad.length && read1 > 20, `${g}: 60 damaged saves, ${read1} drawn, ${refused} refused`, bad.slice(0, 4));
  }
}
(async () => {
  if (process.argv[2] === 'draw') { const [, , , out, ...games] = process.argv; fs.mkdirSync(out, {recursive: true}); for (const g of games.length ? games : ALL) for (const what of ['full', 'some', 'empty']) { const q = await drawn(g, held(R.example(F.kindOf(g), what).d), path.join(out, `${g}-${what}.png`)); console.log(g, what, q.size.join(' x '), q.bad.length); } process.exit(0); }
  reading(); await facts(); await storage(); await images(); await damaged(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
