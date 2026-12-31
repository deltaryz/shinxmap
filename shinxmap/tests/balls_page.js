// The browser part of balls.js, which starts it. Nothing here is part of the site: the made-up rows are written into an open page.
const L = require('./lib.js'), {shadesOff} = require('./lib_ok.js'), fs = require('fs');
/* 500: delta's iPhone at 75% page zoom, 2.25 real pixels for each CSS px. 1920_110: what a 1920 px wide window has left at 110% */
const box = (w, h, dpr) => ({viewport: {width: w, height: h}, screen: {width: w, height: h}, deviceScaleFactor: dpr});
const SIZES = {phone: [['500', 500, 839, 2.25], ['375', 375, 629, 3], ['320', 320, 568, 2]], desktop: [['1920', 1920, 1000, 1], ['1920_110', 1745, 909, 1.1], ['1280', 1280, 800, 1]]};
const open = (eng, dev, [, w, h, dpr], gen, tall = h) => L.start(eng, dev === 'phone' ? box(w, tall, dpr) : {...box(w, tall, dpr), isMobile: false, hasTouch: false, userAgent: undefined}, dpr, gen + '/index.html');
const show = async (p, game, map, v = {}) => { await p.evaluate(g => { if (kanto.game.game !== g) setVersion(g); }, game); await p.waitForFunction(g => kanto.game.game === g, game); await p.evaluate(([map, v]) => { setOpt({v: {...opts.v, ...v}}); kanto.open(kanto.game.list.find(q => q.n === map).id); }, [map, v]); await p.waitForTimeout(700); await p.waitForFunction(() => kanto.idle, null, {timeout: 8000}); };
/* without the pictures: what is in their slots, and the shadow in the style of these. shadesOff() looks after that */
/* the switch of the menu itself, while the map stays open */
const flip = async (p, id, on) => { await p.evaluate(([id, on]) => { renderOpts(); const i = $(id); if (i && i.checked !== on) i.click(); }, [id, on]); if (id === 'oBalls' && on) await p.waitForFunction(() => balls && document.querySelector('.mon.bl')); await p.waitForTimeout(250); };
const heights = p => p.evaluate(() => [...document.querySelectorAll('#info section .cols .mon')].map(e => e.getBoundingClientRect().height)), text = p => p.evaluate(() => $('info').innerHTML.replace(/<span class="sp"([^>]*?)(?: style="[^"]*")?>.*?<\/span>/g, '<span class="sp"$1></span>').replace(/ style=""/g, ''));      // an empty style is left on every input by Playwright's own screenshot, which hides the caret for its duration
/* where everything in the wild rows stands */
const look = p => p.evaluate(() => {
  const r = realRatio(), info = $('info'), R = e => e.getBoundingClientRect(), down = scroller().scrollTop, unit = parseFloat(info.style.getPropertyValue('--bp')) * r;
  const rows = [...info.querySelectorAll('.mon.bl')].filter(e => R(e).width).map(e => {
    const q = R(e), nl = e.querySelector('.nl'), n = R(nl), dex = e.querySelector('.dex'), d = dex && R(dex), side = d && d.top < n.bottom ? d.left : q.right, l = [...e.querySelectorAll('.ball')].map(b => { const t = R(b.querySelector('span')), o = R(b), s = R(b.querySelector('s')); return {x: o.left, y: o.top, low: o.bottom, end: t.right, pic: [s.left, s.top + down]}; });
    const gaps = []; l.forEach((b, i) => { const next = l[i + 1]; if (next && Math.abs(next.y - b.y) < 1) gaps.push(next.x - b.end); }); const last = Math.max(...l.map(b => b.end));
    return {name: nl.textContent, n: l.length, height: q.height, font: parseFloat(getComputedStyle(nl).fontSize), line: n.height, over: n.right - side, free: side - last, gap: Math.min(...gaps, 99), out: Math.max(last - q.right, q.left - l[0].x, Math.max(...l.map(b => b.low)) - q.bottom), lines: new Set(l.map(b => Math.round(b.y))).size, x: l.map(b => b.x - q.left), snap: l.flatMap(b => [b.x, b.y + down, ...b.pic]).map(v => Math.abs(v * r - Math.round(v * r))), text: [...e.querySelectorAll('.ball')].map(b => b.textContent)};
  });
  return {rows, unit, stack: info.classList.contains('stack'), four: info.classList.contains('four'), every: info.classList.contains('every'), wide: document.documentElement.scrollWidth - innerWidth, inner: info.clientWidth, side: info.scrollWidth - info.clientWidth};
});
function check(ok, what, q, before) {
  const {rows} = q, some = f => rows.filter(f).slice(0, 3).map(r => `${r.name}: ${r.n} balls, line ${r.over.toFixed(1)} over, ${r.free.toFixed(1)} free, gap ${r.gap.toFixed(1)}, ${r.out.toFixed(1)} out`), run = some(r => r.over > .3 || r.free < 0 || r.out > .3 || r.gap < 1);
  ok(rows.length > 0 && !run.length && q.wide <= 0 && q.side <= 0, `${what}: nothing overlaps or runs out of its row`, run.length ? run : `${rows.length} rows, smallest gap ${Math.min(...rows.map(r => r.gap)).toFixed(1)} px`);
  ok(rows.every(r => Math.abs(r.line - 21) < .6), '  the first line is one line', `smallest letters ${Math.min(...rows.map(r => r.font))} px, else 15`);
  const count = {}; for (const r of rows) { const k = `${r.n} balls on ${r.lines}`; count[k] = (count[k] || 0) + 1; } ok(rows.every(r => r.n !== 3 || r.lines !== 2), '  three balls never as 2 + 1', count);
  const groups = q.four ? [rows.filter(r => r.n === 4), rows.filter(r => r.n !== 4)] : [rows], off = groups.map(l => { const at = []; for (const r of l) for (const [i, x] of r.x.filter((x, i) => !r.x.slice(0, i).some(y => Math.abs(x - y) < .5)).entries()) (at[i] = at[i] || []).push(x); return Math.max(0, ...at.map(a => Math.max(...a) - Math.min(...a))); });
  ok(off.every(d => d < .3), '  the nth ball has the same x in every row', q.four ? 'rows of four have columns of their own' : 'the same for all'); ok(Math.abs(q.unit - Math.round(q.unit)) < .01 && rows.every(r => r.snap.every(d => d < .08)), '  the balls are made of whole real pixels and stand on whole ones', [q.unit, Math.max(...rows.flatMap(r => r.snap)).toFixed(3)]);
  if (before) { const more = rows.map((r, i) => r.height - before[i]), one = more.filter((_, i) => rows[i].lines === 1); ok(before.length === rows.length && one.every(d => d < .6), '  a row with its balls on one line is no higher than without the option', `${one.length ? Math.max(...one).toFixed(1) : '-'} px, the others up to ${Math.max(...more).toFixed(1)}`); }
}
/* the longest rows of a game, over all maps */
const longest = p => p.evaluate(() => {
  const all = [], put = (m, l, kind) => { for (const e of l) all.push({m: m.n, e, l, kind: !GEN2 && m.id >= 217 && m.id <= 220 ? 'safari' : kind}); };
  const walk = (m, o, k) => { if (!Array.isArray(o)) { if (o && typeof o === 'object') for (const [a, b] of Object.entries(o)) walk(m, b, k || a); } else if (Array.isArray(o[0]) && typeof o[0][0] === 'string' && typeof o[0][2] === 'string') put(m, o, {r: 'fish', sr: 'fish', bug: 'bug'}[k] || ''); else o.forEach(x => walk(m, x, k)); };
  for (const m of G.list) { walk(m, m.e, ''); if (!GEN2 && m.water) for (const k of ['old', 'good']) put(m, G.rods[k], 'fish'); }
  const had = new Set(), rows = all.map(q => ({...q, h: balls.row(q.e, q.kind, q.l)})).filter(q => !had.has(q.h) && had.add(q.h)), d = document.createElement('div'); d.className = 'mon'; d.style.cssText = 'position:fixed;left:0;top:0;display:block;visibility:hidden'; d.innerHTML = rows.map(q => `<div>${q.h}</div>`).join(''); document.body.append(d);
  [...d.children].forEach((e, i) => { const l = [...e.querySelectorAll('.ball span')].map(s => s.getBoundingClientRect().width); Object.assign(rows[i], {line: e.querySelector('.nl').getBoundingClientRect().width, text: l.reduce((a, b) => a + b, 0), n: l.length}); }); d.remove();
  const top = f => [...rows].sort((a, b) => f(b) - f(a)).slice(0, 2), out = []; for (const [why, l] of [['longest first line', top(q => q.line)], ['longest ball texts of three', top(q => q.n === 3 ? q.text : 0)], ['most balls', top(q => q.n * 1000 + q.line)], ['most balls but one', top(q => q.n === 4 ? q.text : 0)]]) for (const q of l) if (!out.some(o => o.h === q.h)) out.push({why, ...q}); return out;
});
/* puts rows in place of the first wild table of the page: made up, before two ordinary ones, or real */
const fill = (p, made, real) => p.evaluate(([made, real]) => {
  const at = $('info').querySelector('section .cols:has(.mon) > div'), [low, high] = opts.tenths ? ['88.8', '100.0'] : ['89', '100'], had = [...at.children].slice(0, 2).map(e => e.outerHTML), t = document.createElement('div'); let h = '';
  if (made) {
    for (const n of [3, 4, 5, 6]) for (const on of [false, true]) {
      t.innerHTML = had[0]; const e = t.firstChild, b = e.querySelector('.balls'), one = b.firstChild; e.classList.toggle('done', on); e.querySelector('.nl b').textContent = 'WWWWWWWWWW'; e.querySelector('.nl small').textContent = 'Lv 100\u2013100'; e.querySelector('.nl i').textContent = '100.0%'; b.className = 'balls n' + n;
      b.replaceChildren(...Array.from({length: n}, (_, i) => { const q = one.cloneNode(true); q.querySelector('s').style.setProperty('--i', [0, 1, 2, 6, 5, 4][i]); q.querySelector('span').innerHTML = `${low}<u>\u2013</u>${high}%`; return q; })); for (const i of e.querySelectorAll('input')) i.toggleAttribute('checked', on); h += e.outerHTML;
    } h += had.join('');
  } else for (const q of real) { ballKind = q.kind; ballTable = q.l; h += mon(q.e); }
  for (const s of [...$('info').children]) if (!s.contains(at)) s.remove(); at.innerHTML = h; at.closest('section').id = 'worst'; written = {}; scroller().scrollTop = 0;
}, [made, real]);
async function worst(eng, ok) {
  const real = {}; fs.mkdirSync(L.SHOTS, {recursive: true});
  for (const [dev, sizes] of Object.entries(SIZES)) for (const size of sizes) for (const [gen, games, map] of [['gen1', ['red', 'blue', 'yellow'], 'Route 12'], ['gen2', ['gold', 'silver', 'crystal'], 'Route 38']]) {
    const s = await open(eng, dev, size, gen, dev === 'phone' ? 1500 : size[2]), p = s.page; await p.evaluate(() => { setOpt({on: true}); refresh(); });
    for (const game of games) {
      await show(p, game, map); await flip(p, 'oBalls', false); const before = Math.max(...await heights(p)); await flip(p, 'oBalls', true);
      if (!real[game]) { await flip(p, 'oTenths', false); real[game] = await longest(p); console.log(`     ${game}, the longest rows there are:`); for (const q of real[game]) console.log(`       ${q.why}: ${q.e[0]} Lv ${q.e[2]} ${q.e[1].toFixed(1)}%, ${q.m}${q.kind && ', ' + q.kind}, ${q.n} balls, first line ${q.line.toFixed(1)} px`); }
      for (const tenths of [false, true]) for (const made of game === games[0] ? [true, false] : [false]) {
        await flip(p, 'oTenths', tenths); await fill(p, made, real[game]); await p.waitForTimeout(300); const q = await look(p), name = `balls_worst_${size[0]}_${made ? 'madeup_' + gen : game}${tenths ? '_decimals' : ''}`; check(ok, `${size[0]} ${made ? 'made up, ' + gen : game}${tenths ? ', decimals' : ''}`, q);
        console.log(`     without the option a row is ${before.toFixed(1)} px high, with it ${[...new Set(q.rows.map(r => `${r.n} balls ${r.height.toFixed(1)} on ${r.lines} line${r.lines > 1 ? 's' : ''}`))].join(', ')}`); await p.locator('#worst').screenshot({path: `${L.SHOTS}/${name}.png`}); console.log(`     picture ${name}.png`);
        await p.evaluate(() => { written = {}; renderInfo(cur); }); await p.waitForTimeout(150);
      }
    }
    ok(!s.errors.length && !s.external.length, `${size[0]} ${gen}: no script errors`, s.errors.slice(0, 3)); await s.end();
  }
}
const MAPS = {gen1: [['red', 'Route 12'], ['red', 'Safari Zone Center'], ['yellow', 'Route 4']], gen2: [['gold', 'Route 32', {rod: 1}], ['silver', 'Lake of Rage', {rod: 2}], ['gold', 'National Park (Bug Contest)'], ['crystal', 'Route 38'], ['crystal', 'Mt Silver Outside']]};
exports.MAPS = MAPS;
exports.run = async (mode, arg, only, ok) => {
  if (mode === 'worst') return worst(arg || 'webkit', ok); const eng = mode, dev = arg || 'phone', fits = new Set();
  for (const size of SIZES[dev]) for (const [gen, maps] of Object.entries(MAPS)) {
    const s = await open(eng, dev, size, gen), p = s.page, asked = () => s.sent.some(q => /\/balls\./.test(q[0])); let first = true;
    /* the option is on by default: a page that has it off from the start, and what that one asks for */
    await p.evaluate(() => localStorage.setItem('shinxmap.v1.options', '{"balls":false}')); await p.goto('about:blank'); s.sent.length = 0; await p.goto(s.url); await p.waitForFunction(() => window.kanto && kanto.game && kanto.idle);
    for (const track of [true, false]) {
      await p.evaluate(on => { setOpt({on}); refresh(); }, track);
      for (const [game, map, v] of maps) {
        await show(p, game, map, v); const what = `${size[0]} ${game} ${map}${track ? ', tracker' : ''}`, was = await text(p), before = await heights(p); if (first) ok(!asked() && !/class="ball/.test(was), `${what}: with the option off nothing is loaded`);
        await flip(p, 'oBalls', true); if (first) { ok(asked() && await p.evaluate(m => cur && cur.n === m, map), '  switched on it works at once, the map stays open'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('shinxmap.v1.options')).balls === true), '  and is remembered'); }
        for (const tenths of [false, true]) {
          await flip(p, 'oTenths', tenths); const q = await look(p), of = n => (q.rows.find(r => r.n === n) || {lines: '-'}).lines; check(ok, what + (tenths ? ', decimals' : ''), q, before); if (map !== 'Safari Zone Center') fits.add([size[0], track ? 'tracker' : 'no tracker', tenths ? 'decimals' : 'whole', `3 balls: ${of(3)}`, `4: ${of(4)}`, `5: ${of(5)}`, q.stack ? 'stacked' : '-', q.four ? 'fours tight' : q.every ? 'all tight' : '-', q.inner].join(' | '));
          if (size[0] === '500' && !tenths) ok(q.rows.every(r => r.n > 4 || r.lines === 1), '  on delta\u2019s iPhone up to four balls stand on one line', `least room to the right ${Math.min(...q.rows.map(r => r.free)).toFixed(1)} px`);
          if (tenths) ok(q.rows.every(r => r.text.every(t => t.replace('%', '').split('\u2013').every(n => /^\d+\.\d$/.test(n)))), '  every number has one decimal'); await s.shot(`balls_${eng}_${size[0]}_${game}_${map.replace(/\W/g, '')}${track ? '_tracker' : ''}${tenths ? '_decimals' : ''}`);
        }
        if (first && dev === 'desktop') {
          await p.evaluate(() => document.querySelector('.ball').scrollIntoView({block: 'center'})); await p.waitForTimeout(200); await p.locator('.ball').nth(1).hover(); await p.waitForFunction(() => document.querySelector('#tip.line:not([hidden])'), null, {timeout: 4000}).catch(() => {});
          const [got, want] = await p.evaluate(async () => [$('tip').hidden ? '' : $('tip').textContent, (await (await fetch('data/tips.json')).json())['Great Ball']]); ok(got === want, '  hovering a ball shows its line', got); await p.mouse.move(2, 2);
        }
        if (first && dev === 'phone') { const up = () => p.evaluate(() => !!document.querySelector('#tip.line:not([hidden])')), b = p.locator('.ball').first(); await b.tap(); await p.waitForFunction(() => !document.querySelector('#tip').hidden, null, {timeout: 4000}).catch(() => {}); const first = await up(); await b.tap(); await p.sleep(200); ok(first && !await up(), '  the first tap on a ball shows its line, the second closes it'); }
        await flip(p, 'oTenths', false); await flip(p, 'oBalls', false); const now = await heights(p), then = await text(p), at = [...was].findIndex((c, i) => then[i] !== c), other = now.length !== before.length ? `${before.length} rows, now ${now.length}` : now.map((h, i) => h - before[i]).filter(d => Math.abs(d) >= .01).map(d => d.toFixed(3)).slice(0, 5).join(); ok(then === was && !other, '  switched off again everything is as before, text and heights', then === was && !other ? undefined : [then === was ? 'the text is the same' : [was.slice(Math.max(0, at - 60), at + 80), then.slice(Math.max(0, at - 60), at + 80)], other || 'the heights are the same']); const off = await p.evaluate(shadesOff); ok(!off.length, '  every shadow lies under its picture', off.slice(0, 5)); first = false;
      }
    }
    ok(!s.errors.length && !s.external.length, `${size[0]} ${gen}: no script errors, nothing from outside`, s.errors.slice(0, 3)); await s.end();
  }
  console.log('     on how many lines the balls stand, whether Seen and Caught are stacked, width of the text:'); for (const f of fits) console.log('       ' + f);
};
