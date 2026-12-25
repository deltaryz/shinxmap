// Shared helpers. Needs playwright on NODE_PATH. Serves site/ from a subpath, as the real host does (a folder other than the front page is a 404).
const http = require('http'), fs = require('fs'), path = require('path'), pw = require('playwright');
const SITE = process.env.SITE || path.join(__dirname, '../site'), SHOTS = path.join(__dirname, 'shots');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png'};
exports.SHOTS = SHOTS;
exports.start = async (engine = 'webkit', phone = true, dpr = 3, at = 'gen1/index.html', desk = 1) => {
  const sent = [];
  const srv = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]);
    const f = path.join(SITE, p.replace(/^\/shinxmap\//, '/') + (p === '/shinxmap/' ? 'index.html' : ''));
    if (!p.startsWith('/shinxmap/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    const b = fs.readFileSync(f); sent.push([p, b.length]);
    r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); r.end(b);
  });
  await new Promise(r => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`, url = base + '/shinxmap/' + at;
  const br = await pw[engine].launch();
  const ctx = await br.newContext(phone ? {viewport: {width: 375, height: 629}, deviceScaleFactor: dpr, hasTouch: true, isMobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'} : {viewport: {width: 1280, height: 800}, deviceScaleFactor: desk});
  const page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/willReadFrequently/.test(m.text()))  // that one is caused by the test reading pixels
      errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', q => { if (!q.url().startsWith(base) && !q.url().startsWith('data:')) external.push(q.url()); });
  await page.goto(url); if (at.startsWith('gen')) await page.waitForFunction(() => window.kanto && kanto.game);
  await page.waitForTimeout(300);
  return {page, br, srv, errors, external, sent, url, shot: n => page.screenshot({path: path.join(SHOTS, n + '.png')}),
    end: async () => { await Promise.race([br.close(), new Promise(f => setTimeout(f, 3000))]); srv.close(); }};
};
let fails = 0;
exports.ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x === undefined ? '' : '  [' + (typeof x === 'string' ? x : JSON.stringify(x)) + ']')); if (!c) fails++; };
exports.done = () => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); };
