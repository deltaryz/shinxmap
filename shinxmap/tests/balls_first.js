// The files of the catch rates per ball as part of the first load: no row of a map may change its height when they arrive.
//   balls_first.js webkit|chromium [phone|desktop]      the real thing: a direct link, files that are late, never come or are missing, the switch of the option
//   balls_first.js node      the same steps on jsdom (NODE_PATH as for dom.js), the heights of the rows made up: 52 px, with balls 71
const fs = require('fs'), path = require('path'), {ok, done} = require('./lib_ok.js'), SITE = process.env.SITE || path.join(__dirname, '../site'), [eng = 'webkit', dev = 'phone'] = process.argv.slice(2), sleep = t => new Promise(f => setTimeout(f, t));
const FILES = ['balls.js', 'balls.json', 'balls.png'], MAPS = {gen1: ['#route-12', 'Route 12'], gen2: ['#route-38', 'Route 38']}, nameOf = u => new URL(u, 'http://x/').pathname.split('/').pop();
/* in the page before its scripts: every state of the text, by when it was written, and every line of the loading screen, with none of them "Reticulating splines…" */
const watch = () => {
  Math.random = () => .5;
  const s = window.seen = {rows: [], lines: [], t0: performance.now(), up: 0}, now = () => Math.round(performance.now() - s.t0);
  const start = () => {
    const box = document.getElementById('info'), st = document.getElementById('status'), look = () => { const n = box.querySelectorAll('.mon').length, b = box.querySelectorAll('.mon.bl').length, l = s.rows[s.rows.length - 1]; if (n && (!l || l.n !== n || l.b !== b)) s.rows.push({t: now(), n, b}); };
    new MutationObserver(look).observe(box, {childList: true, subtree: true});
    new MutationObserver(() => { const p = st.querySelector('.load p'), t = p && p.textContent; if (t && s.lines[s.lines.length - 1] !== t) s.lines.push(t); if (!p && !s.up) s.up = now(); }).observe(st, {childList: true, subtree: true, characterData: true});
  };
  if (document.getElementById('status')) start(); else { const m = new MutationObserver(() => { if (document.getElementById('status')) { m.disconnect(); start(); } }); m.observe(document, {childList: true, subtree: true}); }
};
/* late: {file: ms, 0 for never there (404), Infinity for no answer} */
async function inNode(gen, options, late, hash) {
  const asked = [], heads = []; let w; const wait = n => late[n] === Infinity ? new Promise(() => {}) : sleep(late[n] || 1), plain = n => n.replace('.gz', '');
  const s = await require('./dom.js').start(gen, options, {hash, before: (win, html) => {
    w = win; const fetch = w.fetch; w.fetch = async (u, o) => { const n = plain(nameOf(u)); asked.push([nameOf(u), performance.now()]); if (n in late) { await wait(n); if (late[n] === 0) return new Response('', {status: 404}); } return fetch(u, o); };
    w.Image = function () { const i = w.document.createElement('img'); let u = ''; Object.defineProperty(i, 'src', {set(v) { u = v; const n = nameOf(v); if (/^data/.test(v)) return; asked.push([n, performance.now()]); wait(n).then(() => late[n] === 0 ? i.onerror() : i.onload()); }, get: () => u}); return i; };
    const add = w.document.head.append; w.document.head.append = function (e) { if (e.tagName === 'LINK') { heads.push(nameOf(e.href) + ' ' + e.rel + ' ' + e.as); return; } if (e.tagName !== 'SCRIPT') return add.call(this, e); const n = nameOf(e.src); asked.push([n, performance.now()]); wait(n).then(() => { if (late[n] === 0) return e.onerror(); w.eval(fs.readFileSync(path.join(SITE, 'shared', n), 'utf8')); e.onload(); }); };
    w.HTMLCanvasElement.prototype.toDataURL = () => 'data:,'; w.eval(/<script>([\s\S]*?)<\/script>/.exec(html)[1]); heads.push(...asked.map(q => q[0]));      // the head of the page itself
    /* a layout just good enough: the rows below each other in a window of 600 px */
    const info = w.document.getElementById('info'), body = w.document.getElementById('body'), old = w.Element.prototype.getBoundingClientRect, rect = (y, h) => ({left: 0, right: 400, width: 400, x: 0, top: y, y, bottom: y + h, height: h}); let top = 0; for (const e of [info, body]) Object.defineProperty(e, 'scrollTop', {get: () => top, set: v => { top = Math.max(0, v); }});
    w.Element.prototype.getBoundingClientRect = function () { if (this === info || this === body) return rect(0, 600); if (!info.contains(this)) return old.call(this); const own = this.closest('.mon, .tr, h3') || this.closest('section'); let y = -top; for (const e of info.querySelectorAll('.toc, #prog, .mon, .tr, h3')) { const h = e.className === 'toc' ? e.childElementCount ? 64.3 : 33 : e.id === 'prog' ? e.querySelectorAll('li').length * 22.4 : e.tagName === 'H3' ? 30 : e.classList.contains('bl') ? 71 : e.querySelector('.balls') ? 100 : e.classList.contains('mon') ? 52 : 80; if (e === own || own && own.contains(e)) return rect(y, h); y += h; } return rect(y, 10); };
    const css = fs.readFileSync(path.join(SITE, 'shared/app.css'), 'utf8').match(/:root\{(--ball-[^}]*)\}/)[1]; add.call(w.document.head, Object.assign(w.document.createElement('style'), {textContent: `:root{${css}} #info{padding:0px}`})); Object.defineProperty(info, 'clientWidth', {get: () => 347});      // place() in balls.js works only with these
    w.eval(`(${watch})()`);
  }}); return {run: (f, a) => s.page.evaluate(f, a), asked, heads, errors: s.errors, end: s.end};
}
let S = null;
async function inBrowser(gen, options, late, hash) {
  const L = require('./lib.js'); S = S || await L.start(eng, dev === 'phone', 3, 'gen1/index.html'); await S.page.close().catch(() => {});
  const phone = dev === 'phone', ctx = await S.br.newContext(phone ? {screen: {width: 375, height: 629}, viewport: {width: 375, height: 629}, deviceScaleFactor: 3, hasTouch: true, isMobile: true} : {viewport: {width: 1280, height: 800}}), p = await ctx.newPage(), asked = [], errors = []; p.on('pageerror', e => errors.push(String(e)));
  p.on('request', q => { if (/\?v=/.test(q.url())) asked.push([nameOf(q.url()), performance.now()]); }); let game = 0; p.on('requestfinished', q => { if (/^(rb|gs)\.json/.test(nameOf(q.url())) && !game) game = performance.now(); });
  await p.route(/\/(rb|gs)\.json\.gz\?/, async r => { await sleep(400); r.continue().catch(() => {}); });      // so that what is asked for beside it can be told from what comes after it
  await p.route(/\/shared\/balls\./, async r => { const n = nameOf(r.request().url()).replace('.gz', ''); if (late[n] === Infinity) return; if (late[n] === 0) return r.fulfill({status: 404, body: ''}); if (late[n]) await sleep(late[n]); r.continue().catch(() => {}); });
  await p.addInitScript(o => { try { if (o && !localStorage.getItem('shinxmap.v1.options')) localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); } catch (e) { /* about:blank */ } }, options); await p.addInitScript(watch);
  await p.goto(S.url.replace('gen1', gen) + hash); await p.waitForFunction(() => window.kanto && kanto.game && !loader.on, null, {timeout: 20000});
  return {run: (f, a) => p.evaluate(f, a), asked, errors, early: () => FILES.every(f => asked.some(([n, t]) => n.replace('.gz', '') === f && t < game)), end: () => ctx.close()};
}
const open = eng === 'node' ? inNode : inBrowser, state = p => p.run(() => ({rows: seen.rows, lines: seen.lines, up: seen.up, cur: cur && cur.n, here: !!balls, warm: loader.on}));
/* the first row whose upper edge is in sight, and where it is */
const first = p => p.run(() => { const s = scroller().getBoundingClientRect(), l = [...$('info').querySelectorAll('.mon')], e = l.find(q => q.getBoundingClientRect().top >= s.top - .5); return {i: l.indexOf(e), name: e.querySelector('b').textContent, y: e.getBoundingClientRect().top, high: l.reduce((a, q) => a + q.getBoundingClientRect().height, 0), top: scroller().scrollTop}; });
const where = (p, i) => p.run(i => { const l = [...$('info').querySelectorAll('.mon')]; return {name: l[i].querySelector('b').textContent, y: l[i].getBoundingClientRect().top, high: l.reduce((a, q) => a + q.getBoundingClientRect().height, 0), bl: l.filter(q => q.classList.contains('bl')).length, n: l.length}; }, i);
/* so far down that the third row is cut by the upper edge */
const scroll = p => p.run(() => { const l = $('info').querySelectorAll('.mon'), s = scroller(); s.scrollTop = 0; s.scrollTop = l[2].getBoundingClientRect().top - s.getBoundingClientRect().top + 20; });
/* how far the balls of each row are from a whole pixel of the screen, by where the row stands now: right after the text was written whole, after one more tick and its rewrite in part, and later */
const offBy = p => p.run(async () => {
  const r = realRatio(), most = () => Math.max(...[...$('info').querySelectorAll('.mon.bl')].filter(e => e.getBoundingClientRect().height).map(e => { const y = (e.querySelector('.nl').getBoundingClientRect().bottom + 3 + scroller().scrollTop + parseFloat(/,\s*(-?[\d.]+)px/.exec(e.querySelector('.balls').style.transform)[1])) * r; return Math.abs(y - Math.round(y)); })), wait = () => new Promise(f => setTimeout(f, 120)), out = {};
  written = {}; renderInfo(cur); out.whole = most(); await wait(); out['whole, later'] = most(); const i = $('info').querySelector('.dex input[data-k^=own]'); i.click(); redraw(); out.part = most(); await wait(); out['part, later'] = most(); $('info').querySelector('.dex input[data-k^=own]').click(); return out;
});
const until = async (p, f, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await p.run(f)) return true; await sleep(30); } return false; };
/* on a phone the rows have to grow, or this would prove nothing. On a computer they have room for the balls as they are */
const stays = async (p, what, act, f) => { await until(p, () => !!master); await sleep(60); await scroll(p);      // the totals above the rows get a line more with that file, whatever the balls do
  const a = await first(p); await act(); await until(p, f); await sleep(eng === 'node' ? 60 : 300); const b = await where(p, a.i); ok(b.name === a.name && Math.abs(b.y - a.y) < .5 && (dev === 'desktop' || Math.abs(b.high - a.high) > 5), what, `${a.name}, row ${a.i + 1}: ${a.y.toFixed(1)} -> ${b.y.toFixed(1)} px, all rows ${a.high.toFixed(0)} -> ${b.high.toFixed(0)} px high`); return b; };
(async () => {
  for (const [gen, [hash, map]] of Object.entries(MAPS)) {
    let p = await open(gen, {on: true}, {}, hash), q = await state(p); const n = f => p.asked.filter(a => a[0].replace('.gz', '') === f).length; await sleep(300); q = await state(p);
    ok(q.cur === map && q.rows.length === 1 && q.rows[0].b > 0 && q.rows[0].b === q.rows[0].n, `${gen}, direct link: the first text of ${map} has the balls, and it is the only one`, q.rows);
    ok(FILES.every(f => q.lines.some(l => l.includes(f))), '  a line of the loading screen for each file', q.lines.filter(l => /balls/.test(l))); ok(FILES.every(f => n(f) === 1), '  each asked for once', p.asked.map(a => a[0]).filter(f => /balls/.test(f)));
    if (eng === 'node') ok(p.heads.includes('balls.json.gz') && p.heads.includes('balls.js preload script') && p.heads.includes('balls.png preload image'), "  the page's head asks for all three", p.heads); else ok(p.early(), '  all three asked for before the game data were there');
    { const o = await offBy(p); ok(Object.values(o).every(v => v < .02), '  the balls stand on whole pixels as soon as the text is written, whole or in part', o); }
    ok(!p.errors.length, '  no script errors', p.errors); await p.end();

    p = await open(gen, {on: true}, {'balls.json': 1100}, hash); await sleep(300); q = await state(p); ok(q.cur === map && q.rows.length === 1 && q.rows[0].b === q.rows[0].n && q.rows[0].t > 1000, `${gen}, balls.json 1.1 s late: the page waits, one text, with balls`, q.rows); await p.end();

    p = await open(gen, {on: true}, {'balls.json': 6000}, hash); q = await state(p); ok(q.cur === map && !q.here && q.rows.length === 1 && q.rows[0].b === 0 && q.rows[0].t >= 1500 && q.rows[0].t < 5900, `${gen}, balls.json 6 s late: the page goes on without it`, q.rows); ok(q.lines.some(l => l === 'Loading balls.json'), '  and said what it was waiting for', q.lines.slice(-3));
    const b = await stays(p, '  they arrive: the first row in sight stays where it is', () => {}, () => !!balls && !!document.querySelector('.mon.bl')); ok(b.bl === b.n, '  and all rows have balls', [b.bl, b.n]); await p.end();

    for (const f of FILES) { p = await open(gen, {on: true}, {[f]: 0}, hash); await sleep(200); q = await state(p); ok(q.cur === map && !q.here && q.rows.length === 1 && q.rows[0].b === 0, `${gen}, ${f} missing: the page is there without`, q.rows); ok(!p.errors.length, '  no script errors', p.errors); if (f === 'balls.js') q.t = q.rows[0].t; await p.end(); }

    p = await open(gen, {on: true, balls: false}, {}, hash); await sleep(200); q = await state(p); ok(q.cur === map && !p.asked.some(a => /^balls\./.test(a[0])) && !(p.heads || []).some(h => /balls/.test(h)) && !q.lines.some(l => /balls/.test(l)), `${gen}, option off: none of it is asked for`);
    const flip = (id, on) => p.run(([id, on]) => { renderOpts(); const i = $(id); if (i.checked !== on) i.click(); }, [id, on]), on = () => !!balls && !!document.querySelector('.mon.bl'), off = () => !document.querySelector('.mon.bl');
    await stays(p, '  switched on, files not there yet: the first row in sight stays', () => flip('oBalls', true), on); await stays(p, '  off again', () => flip('oBalls', false), off); await stays(p, '  on again, files there', () => flip('oBalls', true), on); ok(!p.errors.length, '  no script errors', p.errors); await p.end();
  }
  if (S) await S.end(); done();
})().catch(e => { console.error(e); process.exit(1); });
