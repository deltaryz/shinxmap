// Shared helpers. Needs playwright on NODE_PATH. Serves site/ from a subpath, as the real host does (a folder other than the front page is a 404).
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright');
const SITE = process.env.SITE || path.join(__dirname, '../site'), SHOTS = path.join(__dirname, 'shots');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png'};
exports.SHOTS = SHOTS;
/* the largest difference of two pictures of the screen, 0 to 255 */
exports.apart = (page, a, b) => page.evaluate(async l => { const [p, q] = await Promise.all(l.map(async t => { const i = new Image(); i.src = 'data:image/png;base64,' + t; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; })); if (p.length !== q.length) return 255; let d = 0; for (let k = 0; k < p.length; k++) d = Math.max(d, Math.abs(p[k] - q[k])); return d; }, [a, b].map(q => q.toString('base64')));
// phone: true, or an object with other context settings
// The moving tiles stand still in every test (kanto.hold(0): the picture of frame 0) unless moving is true: they never end, and a picture taken twice has to be the same. tests/anim.js looks after them. The names of the overworld are all there in the first frame, not a few in every one: tests/labels.js has them as they come
exports.start = async (engine = 'webkit', phone = true, dpr = 3, at = 'gen1/index.html', desk = 1, site = SITE, moving = false) => {
  const sent = [];
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    const f = path.join(site, p.replace(/^\/shinxmap(\/|$)/, '/') + (/^\/shinxmap\/?$/.test(p) ? 'index.html' : ''));
    if (!/^\/shinxmap(\/|$)/.test(p) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    const b = fs.readFileSync(f); sent.push([p, b.length]);
    r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); r.end(b);
  });
  await new Promise(r => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`, url = base + '/shinxmap/' + at;
  const br = process.env.BROWSER_WS ? await pw[engine].connect(process.env.BROWSER_WS) : await pw[engine].launch();
  { const make = br.newContext.bind(br); br.newContext = o => make({serviceWorkers: 'block', ...o}); }      // the files as they are on disk, every time: the store of sw.js is for tests/pwa.js
  const ctx = await br.newContext(phone ? {screen: {width: 375, height: 629}, viewport: {width: 375, height: 629}, deviceScaleFactor: dpr, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', ...phone} : {viewport: {width: 1280, height: 800}, deviceScaleFactor: desk});
  const page = await ctx.newPage(), sleep = page.waitForTimeout.bind(page), errors = [], external = [];
  // a wait of 100 ms or more ends as soon as nothing on the page moves or waits to be drawn (kanto.idle); page.sleep() waits the full time
  page.sleep = sleep;
  page.waitForTimeout = t => t < 100 ? sleep(t) : page.evaluate(t => new Promise(done => { const t0 = performance.now(); let calm = 0; const look = () => { calm = window.kanto && kanto.idle ? calm + 1 : 0; calm > 2 || performance.now() - t0 >= t ? done() : setTimeout(look, 16); }; look(); }), t).catch(() => sleep(t));
  const media = page.emulateMedia.bind(page); page.emulateMedia = async o => { await media(o); if (o.reducedMotion) await page.waitForFunction(q => matchMedia(`(prefers-reduced-motion: ${q})`).matches, o.reducedMotion); };      // in force before the test goes on
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/willReadFrequently|Service Worker registration blocked/.test(m.text()))  // caused by the test: reading pixels, and Playwright's own line for a blocked service worker
      errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', q => { if (!q.url().startsWith(base) && !/^(data|blob):/.test(q.url())) external.push(q.url()); });
  if (!moving) await page.addInitScript(() => { let k; Object.defineProperty(window, 'kanto', {configurable: true, get: () => k, set: v => { k = v; if (k.hold) k.hold(0); const tags = window.regionTags; if (tags) window.regionTags = v => tags(v); }}); });      // also after a reload
  /* the bubble of a game would lie over what a test touches next. Only tests/region.js wants it */
  if (!exports.bubble) await page.addInitScript(() => addEventListener('click', e => { if (e.target.closest && e.target.closest('#ver')) setTimeout(() => { if (typeof closeBubble === 'function') closeBubble(); }, 0); }));
  await page.goto(url); if (at.startsWith('gen')) await page.waitForFunction(() => window.kanto && kanto.game);
  await page.waitForTimeout(300);
  return {page, br, srv, errors, external, sent, url, shot: n => page.screenshot({path: path.join(SHOTS, n + '.png')}),
    end: async () => { await Promise.race([br.close(), new Promise(f => setTimeout(f, 3000))]); srv.close(); }};
};
let fails = 0;
exports.ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)) + ']')); if (!c) fails++; };
exports.done = () => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); };
exports.fileBytes = async d => { const f = path.join(require('os').tmpdir(), `down-${process.pid}-${Date.now()}`); await d.saveAs(f); const b = fs.readFileSync(f); fs.unlinkSync(f); return b; };      // a download, also from the shared browser of suite.js
exports.fileText = async d => (await exports.fileBytes(d)).toString();
