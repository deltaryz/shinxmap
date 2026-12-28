// The site as an app: works without the server after one visit, and changes to a new version by itself.  pwa.js webkit|chromium phone|desktop. Under a minute.
// Its own server can stop, hang, change version or change only in part. The browser gets a real profile folder: a service worker is part of it. Every other test blocks them (lib.js).
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright'), {ok, done} = require('./lib_ok.js'), K = require('./pwa_kit.js'), F = require('./save_fixtures.js');
const [eng = 'webkit', dev = 'phone'] = process.argv.slice(2), phone = dev === 'phone', A = K.FIRST, [B, C, D] = ['9.0.1', '9.0.2', '9.0.3'], sleep = t => new Promise(f => setTimeout(f, t)), t0 = Date.now();
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/gzip', '.woff2': 'font/woff2', '.png': 'image/png'};
const web = {dir: K.copy(), worker: null, hang: false, port: 0, socks: new Set()};      // worker: the folder sw.js comes from when it is another one
const srv = http.createServer((q, r) => {
  if (web.hang) return; const p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/shinxmap\/$/, '/shinxmap/index.html'), f = path.join(p.endsWith('/sw.js') && web.worker || web.dir, p.replace(/^\/shinxmap\//, ''));
  if (!p.startsWith('/shinxmap/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache'}); r.end(fs.readFileSync(f));
});
srv.on('connection', s => { web.socks.add(s); s.on('close', () => web.socks.delete(s)); });
const drop = () => web.socks.forEach(s => s.destroy()), up = () => new Promise(f => srv.listen(web.port, '127.0.0.1', () => { web.port = srv.address().port; f(); })), down = () => new Promise(f => { srv.close(f); drop(); });

(async () => {
  for (const v of [B, C, D]) K.copy(v); await up(); const base = `http://127.0.0.1:${web.port}/shinxmap/`;
  const ctx = await pw[eng].launchPersistentContext(path.join(K.TMP, 'profile'), phone ? {screen: {width: 375, height: 629}, viewport: {width: 375, height: 629}, deviceScaleFactor: 2, hasTouch: true, isMobile: true} : {viewport: {width: 1280, height: 800}});
  const p = ctx.pages()[0] || await ctx.newPage(), errors = []; let loads = 0; p.on('domcontentloaded', () => loads++); p.on('pageerror', e => errors.push(String(e))); p.setDefaultTimeout(20000);
  const stores = () => p.evaluate(() => caches.keys()), only = v => p.waitForFunction(async v => { const l = await caches.keys(); return l.length === 1 && l[0].includes(` ${v} `); }, v).then(() => true, () => false);
  const game = v => p.waitForFunction(v => typeof VERSION !== 'undefined' && (!v || VERSION === v) && window.kanto && kanto.game && kanto.idle, v), at = () => p.evaluate(() => VERSION);
  const look = () => p.evaluate(() => { dispatchEvent(new Event('online')); }).catch(() => {}), waiting = () => p.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting).then(() => true, () => false);
  const show = on => p.evaluate(on => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => !on}); document.dispatchEvent(new Event('visibilitychange')); }, on).catch(() => {});      // it may reload at once
  const state = () => p.evaluate(() => { const r = l => l.map(n => +(+n).toFixed(2)); return {game: G.game, open: cur && cur.n, below: stack.map(q => q.c), region: r(region.view()), map: cur && r(local.view()), top: Math.round(scroller().scrollTop), keys: [...checks()].sort().join(), opts: JSON.stringify(opts)}; });
  const old = v => p.evaluate(v => performance.getEntriesByType('resource').map(e => (/\?v=(\d+\.\d[\d.]*)$/.exec(e.name) || [])[1]).filter(q => q && q !== v), v);

  // one visit to the front page
  await p.goto(base); if (!await p.evaluate(() => 'serviceWorker' in navigator)) { ok(false, 'this browser has no service workers here'); return done(); }
  await p.waitForFunction(() => navigator.serviceWorker.controller); ok(await only(A), 'one visit to the front page stores the site', await stores()); await sleep(1500); ok(loads === 1, 'no reload on the first visit', loads);
  const man = await p.evaluate(async () => { const u = document.querySelector('link[rel=manifest]').href, m = await (await fetch(u)).json(); return [new URL(m.start_url, u).href, new URL(m.scope, u).href, await Promise.all(m.icons.map(async i => { const e = new Image(); e.src = new URL(i.src, u); await e.decode(); return `${e.naturalWidth}x${e.naturalHeight}` === i.sizes; }))]; }); ok(man[0] === base && man[1] === base && man[2].length === 3 && man[2].every(Boolean), 'manifest: start, scope, icons', man);

  // the server is off
  await down(); await p.goto(base); ok(await p.evaluate(() => document.styleSheets.length === 1 && [...document.images].every(e => e.naturalWidth) && !!document.querySelector('.tips p:not([hidden])')), 'server off: the front page');
  await p.setInputFiles('input[data-to="gen1/index.html"]', {name: 'Red.sav', mimeType: 'application/octet-stream', buffer: Buffer.from(F.make('red').d)}); await p.waitForURL(/gen1\//); await game(); await p.click('#imp [data-do=replace]'); await p.waitForFunction(() => /imported/.test(document.querySelector('#imp').textContent)); await p.click('#imp [data-do=no]');
  ok(await p.evaluate(() => opts.on && checks().has('sav') && checks().size > 50 && $('imp').hidden), '  a save from the front page is imported');
  for (const [gen, l] of [['gen1', ['red', 'blue', 'yellow']], ['gen2', ['gold', 'silver', 'crystal']]]) {
    if (gen === 'gen2') { await p.goto(base + 'gen2/index.html'); await game(); }
    for (const v of gen === 'gen1' ? ['green', 'blue-jp', 'yellow-jp', 'red-jp'] : ['silver-jp', 'crystal-jp', 'gold-jp']) { await p.evaluate(v => { setVersion(v); }, v); await p.waitForFunction(v => kanto.game.game === v && kanto.info && kanto.idle, v); ok(await p.evaluate(() => !!master.own[G.game] && G.list.length > 200), `  ${v} without the server`); if (/^(red|gold)-jp/.test(v)) await p.evaluate(g => keepSide(g), v.slice(0, -3)); }
    for (const v of l) { await p.click(`#ver [data-v=${v}]`); await p.waitForFunction(v => kanto.game.game === v && kanto.info && kanto.idle, v); ok(await p.evaluate(async () => { const m = G.list.find(m => m.tr.length && m.out); openMap(m.id, null, true); const l = await readJson('data/tips.json'); return cur === m && $('info').querySelectorAll('section').length > 2 && Object.keys(l).length > 50 && document.fonts.check('400 12px Inter'); }), `  ${v}: a map opens, tooltips are there`); await p.click('#close'); await game(); }
  }
  const tick = () => p.evaluate(() => { const i = [...$('info').querySelectorAll('input[data-k]')].find(i => !i.checked && !i.disabled); i.click(); return i.dataset.k; });
  await p.evaluate(() => openMap(G.list.find(m => m.n === 'Route 32').id, null, true)); const k = await tick(); await p.reload(); await game(); ok(await p.evaluate(k => cur.n === 'Route 32' && checks().has(k), k), '  a tick and the open map are there after a reload', k);
  if (phone) { await p.evaluate(() => { window.shared = []; navigator.canShare = () => true; navigator.share = async q => { shared.push([q.files[0].name, q.files[0].size]); }; }); await p.click('#png'); await p.waitForFunction(() => window.shared.length); const f = await p.evaluate(() => shared[0]); ok(/route-32\.png$/.test(f[0]) && f[1] > 10000, '  Export PNG', f); }
  else { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#png')]), f = path.join(K.TMP, 'x.png'); await d.saveAs(f); ok(/route-32\.png$/.test(d.suggestedFilename()) && fs.statSync(f).size > 10000, '  Export PNG', d.suggestedFilename()); }
  await up();

  // a new version, first while the page is in use
  await p.goto(base + 'gen1/index.html'); await game(A); await p.click('#ver [data-v=yellow]'); await p.waitForFunction(() => kanto.game.game === 'yellow' && kanto.info);
  await p.evaluate(() => { setOpt({lines: false}); const m = n => G.list.find(m => m.n === n).id; region.center(1500, 2600, 1); openMap(m('Route 3'), null, true); openMap(m('Route 25'), null, false); $('info').scrollTop = $('body').scrollTop = 260; }); await tick(); await game();
  await p.click('#menuBtn'); web.dir = K.copy(B); let n = loads; await look(); ok(await waiting(), 'a new version arrives while the page is in use'); await show(false); await sleep(700); await show(true); await sleep(700); ok(loads === n && await at() === A, '  the list is open: no reload, not even when hidden');
  await p.click('#menuClose'); await game(); await sleep(600); ok(loads === n, '  touched: it waits'); const was = await state(); await show(false); await game(B); await p.waitForFunction(() => kanto.info); await sleep(300); const is = await state();
  const near = (a, b) => a && b && a.every((q, i) => Math.abs(q - b[i]) < 1.5); ok(['game', 'open', 'keys', 'opts'].every(q => is[q] === was[q]) && is.below.join() === was.below.join() && is.below.length === 1, '  hidden: the new one takes over; game, map, ticks and options are kept', [is.game, is.open, is.below]); ok(near(is.region, was.region) && near(is.map, was.map) && Math.abs(is.top - was.top) < 3, '  so are the places of both maps and of the text', [was.region, is.region, was.map, is.map, was.top, is.top]);
  ok(await p.evaluate(() => $('version').textContent) === B, '  Options shows the new version number'); ok(await only(B) && !(await old(B)).length, '  nothing of the old one is left', [await stores(), await old(B)]); await p.click('#back'); ok((await state()).open === 'Route 3', '  Back goes to the map before'); await sleep(1500); ok(loads === n + 1, '  one reload', loads - n);

  // nobody has touched it
  await p.goto(base + 'gen2/index.html'); await game(B); n = loads; web.dir = K.copy(C); await look(); await game(C); ok(await only(C) && !(await old(C)).length, 'untouched: the next one takes over at once', await stores()); await sleep(1500); ok(loads === n + 1, '  one reload', loads - n);

  // the server has the new sw.js and the old files
  n = loads; web.worker = K.copy(D); await look(); await sleep(1500); ok(loads === n && await at() === C && await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r.waiting; }), 'half changed server: the new version is refused'); await down(); await p.goto(base + 'gen1/index.html'); await game(C); ok(true, '  the old one works, also with the server off');
  await up(); await p.goto(base + 'gen1/index.html'); await game(C); web.dir = K.copy(D); web.worker = null; await look(); await game(D); ok(await only(D) && !(await old(D)).length, '  the rest follows: the new version is there by itself', await stores());

  // the server takes the call and never answers
  web.hang = true; drop(); const t = Date.now(); await p.goto(base + 'gen2/index.html', {waitUntil: 'commit'}); await game(D); const ms = Date.now() - t; ok(ms > 2500 && ms < 8000, 'server hangs: the page is there after 3 s', ms); web.hang = false; drop();
  n = loads; await sleep(2500); ok(loads === n, 'no reload loop'); ok(!errors.length, 'no script errors', errors); console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
  await Promise.race([ctx.close(), sleep(3000)]); K.gone(); done();
})().catch(e => { console.log('FAIL', e); K.gone(); process.exit(1); });
