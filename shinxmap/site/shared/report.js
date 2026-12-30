/* shinxmap, 13 of 15: "Export PNG" in the completion pane, the team and the boxes of the last save imported for the game on screen as one image, with the player's name as its title.
   Everything in it was in that save (holds() in sav.js, kept by import.js), or follows from it as in the game: PP, the HP DV, gender, what is missing to the next level. Without such a save there is no button.
   The looks are those of the exported maps (export.js), the pictures those of sprites.js, always in whole steps: the team at 5, the boxes at 1 */
'use strict';
const KINDS = {Normal: '#8f8f7a', Fire: '#d9622b', Water: '#3f74d8', Grass: '#3f9a45', Electric: '#c79a12', Ice: '#3fa3b5', Fighting: '#a8342c', Poison: '#8c3f9c', Ground: '#a8842f', Flying: '#7a6fd0', Psychic: '#d4487a', Bug: '#7f9420', Rock: '#8a7430', Ghost: '#5c4a8a', Dragon: '#5a35d8', Dark: '#5f4c40', Steel: '#71799a'};      // the colors of the types
const FAINT = '#7f7594', TRACK = '#2b2b31', SHEET = 1920;      // SHEET: how wide the image is
let monFile = null; const askMons = () => monFile || (monFile = readJson('data/mon.json').catch(e => { monFile = null; throw e; }));      // report_build.py
/* the letters from $80 on in the font of the Japanese games; the marks of ga and pa are letters of their own, above the line */
const KANA = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフホマミムメモヤユヨラルレロワヲンッャュョィあいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょー゜゛？！。ァゥェ', KANA2 = '×．／ォ♀0123456789';
const PKMN = {'\u1d3e\u1d37': 'PK', '\u1d39\u1d3a': 'MN'}, signsOf = s => String(s).match(/\u1d3e\u1d37|\u1d39\u1d3a|[^]/gu) || [];      // the two letters that are one in the games

/* ---------- what follows from the numbers in the save ---------- */
const expAt = (g, n) => Math.max(0, g === 3 ? Math.floor(6 * n ** 3 / 5) - 15 * n * n + 100 * n - 140 : g === 4 ? Math.floor(4 * n ** 3 / 5) : g === 5 ? Math.floor(5 * n ** 3 / 4) : n ** 3);
const dvsOf = v => { const a = v >> 12, d = v >> 8 & 15, s = v >> 4 & 15, c = v & 15; return [(a & 1) << 3 | (d & 1) << 2 | (s & 1) << 1 | c & 1, a, d, s, c, c]; };
/* one Pokemon of the record, with what the tables say about it. dex 0: a number that is no Pokemon, left by a glitch */
function knownMon([s, nick, lv, dv, item, exp, moves, pp, stats], T) {
  if (s === -1) return {egg: true, name: 'Egg'};
  const dex = GEN2 ? s > 0 && s < 252 ? s : 0 : T.i[s] || 0, [, a, d, v, c] = dvsOf(dv), base = dex ? master.dex[dex - 1] : !GEN2 && s > 0 && s < T.i.length ? 'MissingNo.' : `No. ${s}`, ratio = GEN2 && dex ? T.s[dex - 1] : 255;
  const sex = ratio === 255 || /[\u2642\u2640]/.test(base) ? '' : ratio === 0 || ratio !== 254 && ratio < (a << 4 | v) ? '\u2642' : '\u2640', letter = GEN2 && dex === 201 ? Math.floor(((a >> 1 & 3) << 6 | (d >> 1 & 3) << 4 | (v >> 1 & 3) << 2 | c >> 1 & 3) / 10) : -1;
  const m = {dex, letter, name: base + (letter < 0 ? '' : ' ' + String.fromCharCode(65 + letter)) + (sex && ' ' + sex), nick: nick || base, lv, shiny: GEN2 && d === 10 && v === 10 && c === 10 && !!(a & 2), item: item ? G.game.startsWith('crystal') && T.oc[item] || T.o[item] || `No. ${item}` : ''};
  if (!moves) return m;
  const g = dex ? T.g[dex - 1] : -1, lo = dex && expAt(g, lv), hi = dex && expAt(g, lv + 1), next = !!dex && lv > 0 && lv < 100 && exp >= lo && exp < hi;
  return {...m, stats, dvs: dvsOf(dv), types: dex ? T.y[dex - 1].map(i => T.t[i]) : [], left: next ? hi - exp : 0, part: next ? (exp - lo) / (hi - lo) : lv === 100 ? 1 : 0,
    moves: moves.map((n, i) => { if (!n) return null; const q = T.m[n - 1]; return q ? {name: q[0], type: T.t[q[1]], pow: q[2], pp: q[3] + (pp[i] >> 6) * Math.min(7, Math.floor(q[3] / 5))} : {name: `No. ${n}`}; }).filter(Boolean)};
}
/* its picture. The palettes of shiny ones, the egg of Gold and Silver and the letters of Unown are in mon.json */
function facePic(m, T) {
  const of = k => T[k][T.like[k][G.game] || G.game], set = picSets[G.game], own = GEN2 && scheme !== 'gray' && scheme !== 'green' && !!(set.c[scheme] || set.c.all);
  if (m.egg) { if (set.at.has('egg')) return monPic('Egg'); const [pic, ink] = of('egg'); return drawPic(pic, own ? ink : picInk(set, 0)); }
  if (!m.dex) return null; const i = m.dex - 1; if (!(m.shiny && own) && m.letter < 1) return monPic(master.dex[i]);
  return drawPic(m.letter > 0 ? of('un')[m.letter - 1] : set.sets[set.p][i] || set.first[i], m.shiny && own ? ['ffffff', ...of('sh')[i], '000000'] : picInk(set, i));
}

/* ---------- drawing ---------- */
/* a line of text, al: l, r or m. col null: only its width. max: smaller where it would be wider */
function writeAt(ctx, text, x, y, px, col, w = 500, al = 'l', max = 0) {
  const parts = String(text).split(/(\u1d3e\u1d37|\u1d39\u1d3a)/).filter(Boolean), go = (x, col, px) => parts.reduce((at, p) => at + (PKMN[p] ? write1(ctx, PKMN[p], at, y, px * .62, col, 600) + px * .06 : write1(ctx, p, at, y, px, col, w)), x) - x;
  let q = go(0, null, px); while (max && q > max && px > 8) q = go(0, null, --px);
  if (col) go(al === 'r' ? x - q : al === 'm' ? x - q / 2 : x, col, px); return q;
}
const starAt = (ctx, x, y, r) => { ctx.fillStyle = INK.head; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * q, y - Math.cos(a) * q); } ctx.closePath(); ctx.fill(); };
const gauge = (ctx, x, y, w, h, part, col) => { box(ctx, x, y, w, h, h / 2, TRACK); if (part > 0) box(ctx, x, y, Math.max(h, w * Math.min(1, part)), h, h / 2, col); };
/* a picture around a place, in whole steps; cast: with the shadow of putPic(). That is drawn on a small canvas of its own: on one this large it can cost a tenth of a second each */
function stick(ctx, c, x, y, n, cast = true) {
  if (!c) return; const w = c.width * n, h = c.height * n, X = Math.round(x - w / 2), Y = Math.round(y - h / 2); ctx.imageSmoothingEnabled = false; if (!cast) { ctx.drawImage(c, X, Y, w, h); return; }
  const o = document.createElement('canvas'); o.width = w + 4 * n; o.height = h + 4 * n; const q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.shadowColor = 'rgba(0,0,0,.48)'; q.shadowOffsetX = q.shadowOffsetY = 2 * n; q.shadowBlur = n; q.drawImage(c, 0, 0, w, h); ctx.drawImage(o, X, Y); o.width = o.height = 0;
}
const bandAt = (ctx, y, title, note) => { raised(ctx, 0, y, SHEET, 44, INK.bar, 16); const n = writeAt(ctx, title, 16, y + 30, 24, INK.title, 700); writeAt(ctx, note, 16 + n + 28, y + 30, 20, INK.dim); };
/* the letter of the title font for a sign: [its place, the mark above it], undefined for one it does not have */
function tileOf(c) {
  if (isJP(G.game)) { const [q, mark] = c.normalize('NFD'), i = KANA.indexOf(q), j = KANA2.indexOf(q); return i >= 0 ? [i, mark === '\u3099' ? 101 : mark === '\u309a' ? 100 : 0] : j >= 0 ? [113 + j, 0] : q === '\u2642' ? [111, 0] : undefined; }
  const i = '():;[]'.indexOf(c), j = GEN2 ? 'ÄÖÜäöü'.indexOf(c) : -1, k = /^[a-z]$/.test(c) ? c.charCodeAt(0) - 65 : i >= 0 ? 26 + i : j >= 0 ? 64 + j : CODES(c === 'é' ? 'É' : c) ?? {'\u1d3e\u1d37': 97, '\u1d39\u1d3a': 98, '?': 102, '!': 103, '&': GEN2 ? 105 : undefined, '\u2642': 111, '×': 113, '/': 115, ',': 116, '\u2640': 117}[c]; return k === undefined ? undefined : [k, 0];
}
/* the box of the exported maps, with the player's name */
function titleBox(ctx, name, font, kana) {
  const t = 40, n = SHEET / t, H = 5 * t, tile = (img, i, x, y, k) => ctx.drawImage(img, i % 16 * 8, (i >> 4) * 8, 8, 8, x, y, k, k); ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SHEET, H);
  for (let i = 0; i < n; i++) for (const [r, l, mid, e] of [[0, 128, 129, 130], [4, 132, 129, 133]]) tile(font, i ? i === n - 1 ? e : mid : l, i * t, r * t, t);
  for (let r = 1; r < 4; r++) { tile(font, 131, 0, r * t, t); tile(font, 131, (n - 1) * t, r * t, t); }
  const l = signsOf(name), at = l.map(tileOf), marked = at.some(q => q && q[1]), k = 72, x = Math.round((SHEET - l.length * k) / 2), y = Math.round((H - k) / 2) + (marked ? 14 : 0), img = isJP(G.game) ? kana : font;      // a mark stands above its letter: both together in the middle. Only its lower half is drawn, the upper one is white and would cover the border
  l.forEach((c, i) => { const q = at[i]; if (/\s/.test(c)) return; if (q && img) { tile(img, q[0], x + i * k, y, k); if (q[1]) ctx.drawImage(img, q[1] % 16 * 8, (q[1] >> 4) * 8 + 4, 8, 4, x + i * k, y - k / 2, k, k / 2); } else writeAt(ctx, c, x + (i + .5) * k, y + k * .86, k * .95, '#000', 700, 'm'); });
}
/* one of the team, 960 wide */
const TALL = 320;
function teamCard(ctx, m, x0, y0, T, top) {
  const L = x0 + 24, X = L + 316, R = x0 + 932; stick(ctx, facePic(m, T), L + 145, y0 + 160, 5); if (m.egg) { writeAt(ctx, m.name, X, y0 + 48, 36, INK.head, 700); return; }
  const lv = writeAt(ctx, 'L' + m.lv, R, y0 + 48, 32, INK.lv, 700, 'r'), n = writeAt(ctx, m.nick, X, y0 + 48, 36, INK.head, 700, 'l', R - X - lv - 60); if (m.shiny) starAt(ctx, X + Math.min(n, R - X - lv - 60) + 24, y0 + 35, 12);
  if (m.left) writeAt(ctx, `${m.left.toLocaleString('en')} to L${m.lv + 1}`, R, y0 + 82, 18, INK.dim, 500, 'r'); let x = X + writeAt(ctx, m.name, X, y0 + 84, 22, INK.text, 600) + 14;
  for (const t of m.types) { const w = write1(ctx, t, 0, 0, 17, null, 600) + 18; box(ctx, x, y0 + 63, w, 26, 6, KINDS[t]); write1(ctx, t, x + 9, y0 + 82, 17, '#fff', 600); x += w + 8; }
  gauge(ctx, X, y0 + 98, R - X, 7, m.part, '#4a8cff');
  m.stats.forEach((v, i) => { const y = y0 + 138 + i * 31, best = v === top[i], c = best ? INK.head : INK.text; writeAt(ctx, STAT[i], X, y, 19, INK.dim); writeAt(ctx, v, X + 134, y, 21, c, 600, 'r', 54); gauge(ctx, X + 146, y - 12, 94, 10, v / top.high, best ? INK.head : '#7d6aa8'); writeAt(ctx, 'DV ' + m.dvs[i], X + 252, y, 15, FAINT); });
  const M = X + 318; if (m.moves.length) { writeAt(ctx, 'Pow', R - 52, y0 + 122, 13, FAINT, 500, 'r'); writeAt(ctx, 'PP', R, y0 + 122, 13, FAINT, 500, 'r'); }
  m.moves.forEach((q, i) => { const y = y0 + 142 + i * 39; writeAt(ctx, q.name, M, y, 20, INK.move, 600, 'l', R - 100 - M); if (q.type) box(ctx, M, y + 7, 34, 5, 2, KINDS[q.type]); if (q.pp === undefined) return; writeAt(ctx, q.pow > 1 ? q.pow : '\u2013', R - 52, y, 18, INK.text, 500, 'r'); writeAt(ctx, q.pp, R, y, 18, INK.dim, 500, 'r'); });
  if (m.item) { const n = writeAt(ctx, 'Item', M, y0 + 300, 19, INK.dim); writeAt(ctx, m.item, M + n + 12, y0 + 300, 20, INK.text, 600, 'l', R - M - n - 12); }
}
/* everything, from top to bottom. Returns the height; paint false: only that */
function drawReport(ctx, r, T, {font, kana, logo}, paint) {
  const team = r.p.map(q => knownMon(q, T)), boxes = r.x.map(([i, name, l]) => ({i, name, l: l.map(q => knownMon(q, T))})); let y = 200;
  if (paint) {
    titleBox(ctx, r.n || shortName(G.game).toUpperCase(), font, kana); const edge = (y, h) => { ctx.fillStyle = INK.edge; ctx.fillRect(0, y, SHEET, h); }, bar = y + LID, tw = logo ? logo.width * 2 + 40 : 0; edge(y, LID); raised(ctx, 0, bar, SHEET, 68, tintOf(G.game), 0);      // the dark line under the title is that of the maps
    if (logo) { raised(ctx, SHEET - tw, bar, tw, 68, INK.tile, 0); ctx.fillStyle = INK.edge; ctx.fillRect(SHEET - tw - 4, y, 4, LID + 72); stick(ctx, logo, SHEET - tw / 2, bar + 34, 2, false); } edge(bar + 68, 4); writeAt(ctx, gameSaid(), (SHEET - tw) / 2, bar + 47, 36, '#fff', 700, 'm');
  }
  y += LID + 72;
  const place = r.w === null ? null : placeOf(r.w), n = v => v.toLocaleString('en'), facts = [['Play time', `${r.t[0]}h ${String(r.t[1]).padStart(2, '0')}m`], ['Badges', `${r.b} of ${GEN2 ? 16 : 8}`], ['Seen', n(r.s)], ['Caught', n(r.c)], ...(r.m === null ? [] : [['Money', '\u00a5' + n(r.m)]]), ...(r.o === null ? [] : [['Coins', n(r.o)]]), ...(place ? [[r.f ? 'Location' : 'Last saved', place.n]] : [])];
  if (paint) { const cw = place ? 1500 / (facts.length - 1) : SHEET / facts.length; facts.forEach(([a, b], i) => { const x = Math.round(i * cw), w = place && i === facts.length - 1 ? SHEET - x : cw; if (i) { ctx.fillStyle = INK.line; ctx.fillRect(x, y + 14, 1, 78); } writeAt(ctx, a, x + w / 2, y + 42, 20, INK.dim, 500, 'm'); writeAt(ctx, b, x + w / 2, y + 80, 31, i < 2 ? INK.head : INK.text, 700, 'm', w - 28); }); }
  y += 106;
  if (team.length) {
    const l = team.filter(m => m.stats), top = Array.from(STAT, (_, i) => l.length > 1 ? Math.max(...l.map(m => m.stats[i])) : -1); top.high = Math.max(1, ...l.flatMap(m => m.stats).filter(v => v < 1000)) / .95;      // the best of the team in yellow. A stat ends at 999 in the games: a larger one, left by a glitch, does not set the scale
    if (paint) { bandAt(ctx, y, 'Party', `${team.length} of 6`); team.forEach((m, i) => { const x = i % 2 * 960, y0 = y + 44 + (i >> 1) * TALL; teamCard(ctx, m, x, y0, T, top); ctx.fillStyle = INK.line; if (i % 2) ctx.fillRect(959, y0, 1, TALL); if (i > 1) ctx.fillRect(x + 20, y0, 920, 1); }); }
    y += 44 + Math.ceil(team.length / 2) * TALL;
  }
  for (const b of boxes) {
    const plain = !b.name || /^(BOX|ボックス)\s*\d+$/i.test(b.name.normalize('NFKC')); if (paint) bandAt(ctx, y, 'Box ' + b.i, `${plain ? '' : b.name + ' \u00b7 '}${b.l.length} of ${r.z}`); y += 54;
    for (let i = 0; i < b.l.length; i += 6) {
      const row = b.l.slice(i, i + 6), high = row.some(m => m.item) ? 86 : 66; if (paint && i % 12 === 0) { ctx.fillStyle = '#19191d'; ctx.fillRect(8, y, SHEET - 16, high); }
      if (paint) row.forEach((m, k) => {
        const x = k * 320, X = x + 84; stick(ctx, facePic(m, T), x + 44, y + high / 2, 1); if (m.egg) { writeAt(ctx, m.name, X, y + high / 2 + 7, 20, INK.name, 600); return; }
        const at = y + (m.item ? 0 : (high - 66) / 2), w = writeAt(ctx, m.nick, X, at + 29, 20, INK.name, 600, 'l', 200); if (m.shiny) starAt(ctx, X + w + 14, at + 22, 7);
        const s = writeAt(ctx, m.name, X, at + 52, 17, INK.text); writeAt(ctx, 'L' + m.lv, X + s + 10, at + 52, 17, INK.lv); if (m.item) writeAt(ctx, m.item, X, at + 74, 15, INK.dim);
      });
      y += high;
    }
    y += 14;
  }
  return y;
}
async function reportCanvas() {
  const game = G.game, r = reportOf(game); if (!r) throw new Error('no save');
  const [T, font, logo, kana] = await Promise.all([askMons(), titleFont(), credit(), isJP(game) ? art('textfont-jp.png').catch(() => null) : null, loadInfo(), askPics(game), ...[500, 600, 700].map(w => document.fonts.load(F(20, w)))]); if (G.game !== game) throw new Error('another game');
  const c = document.createElement('canvas'); c.width = c.height = 1; const ctx = c.getContext('2d', {alpha: false}), H = drawReport(ctx, r, T, {}, false);
  c.width = SHEET; c.height = H; ctx.fillStyle = INK.back; ctx.fillRect(0, 0, SHEET, H); drawReport(ctx, r, T, {font, kana, logo}, true); return c;
}
/* a browser that runs out of room gives an empty canvas or no file: then once more */
async function reportFile() {
  const name = `shinxmap-${G.game.replace(/^green$/, 'green-jp')}-save.png`;
  for (let i = 0; i < 2; i++) { const c = await reportCanvas(); try { const px = c.getContext('2d').getImageData(SHEET >> 1, 1, 1, 1).data, blob = px[0] > 200 && await new Promise(f => c.toBlob(f, 'image/png')); if (blob && blob.size > 1000) return {blob, name}; } finally { c.width = c.height = 0; } drawnPics.clear(); }
  throw new Error('no image');
}
/* from renderPane(): there only with something to draw */
function syncReport() { const b = $('rep'); if (!b) return; b.hidden = !reportOf(G.game); b.classList.remove('failed'); }
if ($('rep')) $('rep').onclick = () => exportMap($('rep'), reportFile);
