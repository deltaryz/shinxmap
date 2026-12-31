/* shinxmap: "Show per-ball catch rates". Loaded with balls.json (balls_build.py) and balls.png (ball_icons.py) only while the option is on, see askBalls() in info.js.
   row() writes a wild row when the text of a map is written, place() then sets columns and sizes for all rows at once. Nothing here runs in a frame. The rules: notes/details.md, "Per-ball catch rates" */
'use strict';
(root => {
/* ---------- the chances, as the games work them out ---------- */
const HP = (base, dv, level) => Math.floor((base + dv) * 2 * level / 100) + level + 10;      // the same in both generations, without stat experience
/* ItemUseBall, one code in all Gen 1 games. Rand1 is drawn again until it is in the ball's range, so every number in it is as likely. down: asleep or frozen */
const RANGE = {'Pok\u00e9 Ball': 256, 'Great Ball': 201, 'Ultra Ball': 151, 'Safari Ball': 151};
function chance1(ball, rate, max, hp, down) {
  const n = RANGE[ball], less = down ? 25 : 0, w = Math.floor(Math.floor(max * 255 / (ball === 'Great Ball' ? 8 : 12)) / Math.max(1, hp >> 2));
  return (less + Math.min(n - less, rate + 1) * (w > 255 ? 1 : (w + 1) / 256)) / n;      // Rand1 below 25: caught at once. Else Rand1 - 25 may not be above the catch rate, nor Rand2 above w
}
/* PokeBallEffect, the same in Gold, Silver and Crystal. First what the ball makes of the catch rate; heavy: from balls.json */
const top = v => Math.min(255, v), TIMES = {'Pok\u00e9 Ball': c => c, 'Great Ball': c => top(c + (c >> 1)), 'Park Ball': c => top(c + (c >> 1)), 'Ultra Ball': c => top(c * 2), 'Lure Ball': c => top(c * 3), 'Fast Ball': c => top(c * 4), 'Heavy Ball': (c, heavy) => top(c + heavy)};
function chance2(ball, rate, max, hp, down, heavy = 0) {
  let m = max * 3, h = hp * 2; if (m > 255) { m = m >> 2 & 255; h = h >> 2 & 255 || 1; }      // one byte each: wrong above 341 HP, which no wild one has
  return (top((Math.floor(TIMES[ball](rate, heavy) * (m - h & 255) / m) & 255 || 1) + (down ? 10 : 0)) + 1) / 256;      // only sleep and freezing count, a bug
}
/* [full HP and healthy, 1 HP and asleep or frozen] of one ball: the mean over the levels of the row, each as often as it comes, and the 16 HP DVs, all as likely. levels: [[level, share]] */
function rates(gen, ball, rate, base, levels, heavy, fixedDV) {
  const f = gen === 1 ? chance1 : chance2, sum = [0, 0]; let n = 0;
  for (const [level, share] of levels) for (let d = 0; d < (fixedDV === undefined ? 16 : 1); d++, n += share) { const max = HP(base, fixedDV ?? d, level); sum[0] += share * f(ball, rate, max, max, false, heavy); sum[1] += share * f(ball, rate, max, 1, true, heavy); }
  return sum.map(v => v / n);
}
/* which balls a row has. kind: fish, bug (the contest), safari or nothing */
const ballsFor = (gen, kind, name, heavy) => kind === 'safari' ? ['Safari Ball'] : kind === 'bug' ? ['Park Ball'] : ['Pok\u00e9 Ball', 'Great Ball', 'Ultra Ball', ...(gen === 1 ? [] : [['Magnemite', 'Grimer', 'Tangela'].includes(name) && 'Fast Ball', heavy > 0 && 'Heavy Ball', kind === 'fish' && 'Lure Ball'].filter(Boolean))];
/* whole percents, below 10 one decimal; tenths: always one. 100 only when nothing can go wrong */
const show = (p, tenths) => { const v = p * 100, sure = p > 1 - 1e-9; return sure ? tenths ? '100.0' : '100' : tenths || v < 9.95 ? Math.min(99.9, v).toFixed(1) : String(Math.min(99, Math.round(v))); };
/* the levels of a row, l the numbers of all Pokemon in its table, us the US file of the game. lv: the part of balls.json for this generation, which has the rows whose levels are not all as likely */
const levelsOf = (lv, dex, range, percent, us, l) => { const [a, b = a] = range.split('-').map(Number), k = `${dex}|${range}|${percent}`, w = a === b ? null : lv[k] || lv[`${k}|${us}.${[...l].sort((x, y) => x - y).join('.')}`]; return Array.from({length: b - a + 1}, (_, i) => [a + i, w ? w[i] : 1]).filter(q => q[1]); };
if (typeof module === 'object') { module.exports = {HP, chance1, chance2, rates, ballsFor, show, levelsOf}; return; }

/* ---------- a row ---------- */
const SHEET = ['Pok\u00e9 Ball', 'Great Ball', 'Ultra Ball', 'Safari Ball', 'Fast Ball', 'Heavy Ball', 'Lure Ball'];      // balls.png. No picture of a Park Ball: it takes that of the Poke Ball
let data = null; const known = new Map();
function row(e, kind, table) {
  if (e[3] === null) return ''; const gen = GEN2 ? 2 : 1, dex = dexOf(e[0]), file = FILE[G.game], levels = levelsOf(data.lv[gen], dex, e[2], e[1], BASE[file] || file, table.map(q => dexOf(q[0])));
  return `<div class="nl"><b>${rich(species(e[0]))}</b><small>Lv ${e[2].replace('-', '\u2013')}</small><i>${e[1].toFixed(1)}%</i></div>${odds(e[0], dex, e[3], levels, kind)}`;
}
function stationary(p) {
  const dex = dexOf(p.n), rate = data.catch?.[FILE[G.game]]?.[dex - 1];
  // The Red Gyarados has fixed DVs $ea/$aa, i.e. HP DV 0 (BATTLETYPE_FORCESHINY).
  return p.t === 'wild' && p.l > 0 && rate != null ? odds(p.n, dex, rate, [[p.l, 1]], '', p.h?.startsWith('Always shiny') ? 0 : undefined) : '';
}
function odds(name, dex, rate, levels, kind, dv) {
  const gen = GEN2 ? 2 : 1, file = FILE[G.game], id = [file, kind, dex, rate, opts.tenths, levels, dv].join(); let h = known.get(id);
  if (!h) {
    const heavy = gen === 2 && data.heavy[file][dex] || 0, l = ballsFor(gen, kind, name, heavy);
    h = `<div class="balls n${l.length}">${l.map(b => {
      const [low, high] = rates(gen, b, rate, data.hp[gen][dex - 1], levels, heavy, dv).map(p => show(p, opts.tenths)), one = low === high || kind === 'safari';      // no HP and no status in the Safari Zone
      return `<div class="ball" role="img" data-tip="${b}" aria-label="${b}, ${one ? '' : low + ' to '}${one ? low : high}%"><s style="--i:${Math.max(0, SHEET.indexOf(b))}"></s><span>${one ? '' : low + '<u>\u2013</u>'}${one ? low : high}%</span></div>`;
    }).join('')}</div>`; known.set(id, h);
  }
  return h;
}

/* ---------- columns and sizes ----------
   The same columns in every row. They are as wide as the widest text there can be, so they are the same on every map; what they need is worked out from the widths of a few letters, measured once */
const LINE = 15, LONG = 240, PAD = 16, GAP = 12, BOX = 28;      // app.css: size of the first line; about as wide as the longest there is, Tentacool with two levels; the padding of a row, both sides; between its parts; a checkbox and the space to its word
let ink = null, wrote = '', settled = false; const names = new Map();
function measure() {
  const p = document.createElement('div'), l = ['0', '.', '<u>\u2013</u>', '%']; p.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden';
  p.innerHTML = `<div class="balls" style="display:block">${l.map(t => `<span style="display:inline-block">${t}</span>`).join('')}</div><div class="dex"><span>Seen</span><span>Caught</span></div>`; document.body.append(p);
  const [digit, dot, dash, percent, seen, caught] = [...p.querySelectorAll('span')].map(e => e.getBoundingClientRect().width), css = getComputedStyle(document.documentElement), px = n => parseFloat(css.getPropertyValue(n)); p.remove();
  const of = t => { let w = 0; for (const c of t) w += c === '.' ? dot : c === '\u2013' ? dash : c === '%' ? percent : digit; return w; };
  ink = {of, seen, caught, gap: px('--ball-gap'), text: px('--ball-text'), gapT: px('--ball-gap-tight'), textT: px('--ball-text-tight')};
}
function place(again) {
  if (settled && !again) return;        // renderInfo() has just done it
  const box = $('info'), r = realRatio(), unit = Math.max(1, Math.round(17 * r / 18)) / r;
  const staticSize = unit + 'px'; if (box.style.getPropertyValue('--static-bp') !== staticSize) { box.style.setProperty('--static-bp', staticSize); box.style.setProperty('--static-bh', Math.ceil(Math.max(17, 18 * unit) * r - .01) / r + 'px'); }
  const rows = [...box.getElementsByClassName('bl')]; if (!rows.length) { box.classList.remove('stack', 'four', 'every'); wrote = ''; return; }
  const css = getComputedStyle(box), inner = box.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight); if (!(inner > 0)) return;
  if (!ink) measure(); const up = v => Math.ceil(v * r - .01) / r, near1 = v => Math.max(1, Math.round(v * r)) / r, gap = near1(ink.gap), gapT = near1(ink.gapT);      // the distances too are whole real pixels, or the second ball of a row is off
  const pics = rows[0].classList.contains('wp'), track = !!rows[0].querySelector('.dex'), all = inner - 2 - PAD - (pics ? FRAME * picStep(r) / r + GAP : 0), under = !pics && innerWidth < 350;      // under: Seen and Caught stand below the text
  let text = Math.max(...(opts.tenths ? ['88.8\u2013100.0%'] : ['88\u2013100%', '8.8\u20138.8%']).map(ink.of)); const met = new Set(); for (const e of box.querySelectorAll('.bl .ball')) { const t = e.textContent; if (!met.has(t)) { met.add(t); text = Math.max(text, ink.of(t)); } }
  const w = up(18 * unit + ink.text + text), wT = up(18 * unit + ink.textT + text), near = track && !under ? GAP - gapT : 0;      // near: how much closer the last ball may come to the checkboxes when it is tight
  const roomy = (n, room) => n * w + (n - 1) * gap <= room, tight = (n, room) => n * wT + (n - 1) * gapT <= room + near;
  /* Seen beside Caught, or the two of them stacked when more balls fit then or the long first lines would be made smaller */
  const stacked = BOX + ink.caught + GAP, narrow = pics && inner < 400, beside = all - (!track || under ? 0 : narrow ? stacked : stacked + BOX + ink.seen + GAP), more = all - stacked + 4;
  const fits = (n, room) => roomy(n, room) || (n === 4 || opts.tenths) && tight(n, room), many = rows.some(e => !e.querySelector('.n1')), good = room => many ? fits(3, room) + (GEN2 && fits(4, room)) : 0;
  const stack = track && pics && !narrow && (good(more) > good(beside) || beside < LONG), room = stack ? more : beside;
  /* tight only where that keeps a row on one line: rows of four by themselves, with tenths every row. Else 3 under each other, 4 as 2 x 2, more in rows of 3 */
  const every = !!opts.tenths && !roomy(3, room) && tight(3, room), four = !every && !roomy(4, room) && tight(4, room), can = n => every ? tight(n, room) : roomy(n, room), two = can(2) ? 2 : 1, three = can(3) ? 3 : two;
  /* browsers lay out in 64ths of a pixel and round down: a column of 78 2/9 px would put the third ball a tenth of a real pixel off. So every column begins at the 64th nearest to its real pixel, the distance to the next one is part of it */
  const at64 = v => Math.round(v * 64) / 64, cols = (n, w, gap) => Array.from({length: n}, (_, i) => at64(i * (w + gap) + (i < n - 1 ? w + gap : w)) - at64(i * (w + gap)) + 'px').join(' '), wide = n => every ? cols(n, wT, gapT) : cols(n, w, gap), high = up(Math.max(17, 18 * unit)), bh = at64(high);
  const vars = {'--bp': unit + 'px', '--bh': bh + 'px', '--bg2': at64(high + near1(2)) - bh + 'px', '--bt': Math.floor(Math.round((high - 18 * unit) * r) / 2) / r + 'px', '--b3': wide(can(3) ? 3 : 1), '--b4': wide(can(4) ? 4 : two), '--b5': wide(can(5) ? 5 : three), '--b6': wide(can(6) ? 6 : three), '--b4t': cols(4, wT, gapT)};
  const sig = JSON.stringify([vars, stack, four, every]); if (sig !== wrote) { wrote = sig; for (const [k, v] of Object.entries(vars)) box.style.setProperty(k, v); for (const [k, on] of Object.entries({stack, four, every})) box.classList.toggle(k, on); }
  /* first all are measured, then all are written: the first line in one line, smaller where it has to be, and the balls on whole pixels of the screen */
  const lines = rows.map(e => e.querySelector('.nl')), down = scroller().scrollTop, at = lines.map(e => e.getBoundingClientRect()), snap = v => (Math.round(v * r) / r - v).toFixed(3) + 'px';
  lines.forEach((e, i) => {
    const t = e.textContent; let full = names.get(t); if (!full && at[i].width) names.set(t, full = at[i].width * LINE / (parseFloat(e.style.fontSize) || LINE));
    const size = full > room ? Math.floor(LINE * room / full * 50) / 50 + 'px' : ''; if (e.style.fontSize !== size) e.style.fontSize = size;
    const move = `translate(${snap(at[i].left)},${snap(at[i].bottom + 3 + down)})`, b = e.nextSibling; if (b.moved !== move) b.style.transform = b.moved = move;
  });
  if (again && (!pics || picSize === `${FRAME * picStep(r) / r}px` && box.classList.contains('tight') === narrow)) { settled = true; queueMicrotask(() => { settled = false; }); }      // placePics() comes before that, as the text has changed
}
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { ink = null; names.clear(); wrote = ''; placePics(); });
root.shinxBalls = {row, stationary, place, start: (d, sheet) => { data = d; document.documentElement.style.setProperty('--balls', `url("${sheet}")`); }};
})(typeof window === 'object' ? window : globalThis);
