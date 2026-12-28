// What a first visit to a map page downloads, and what of it twice: once for the page, once for the store of sw.js. Measures only.  twice.js webkit|chromium gen1|gen2
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), pw = require('playwright');
const [eng = 'webkit', gen = 'gen1'] = process.argv.slice(2), SITE = process.env.SITE || path.join(__dirname, '../site'), TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/gzip', '.woff2': 'font/woff2', '.png': 'image/png'}, sent = [];
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]).replace(/^\/shinxmap\//, ''), f = path.join(SITE, p); if (!q.url.startsWith('/shinxmap/') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  const b = fs.readFileSync(f); sent.push([p, b.length]); r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); r.end(b);
});
(async () => {
  await new Promise(f => srv.listen(0, '127.0.0.1', f)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'twice-')), ctx = await pw[eng].launchPersistentContext(dir, {viewport: {width: 375, height: 629}}), p = ctx.pages()[0] || await ctx.newPage();
  await p.goto(`http://127.0.0.1:${srv.address().port}/shinxmap/${gen}/index.html`); await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, {timeout: 30000}); await p.waitForTimeout(1500);
  const by = {}; for (const [f, n] of sent) (by[f] = by[f] || []).push(n); const sum = l => l.reduce((a, n) => a + n, 0), again = Object.entries(by).filter(q => q[1].length > 1), data = `${gen}/data/${gen === 'gen1' ? 'rb' : 'gs'}.json.gz`;
  console.log(`${data}: ${by[data].length} times, ${by[data][0]} bytes each`); console.log(`all: ${sent.length} requests, ${sum(sent.map(q => q[1]))} bytes; more than once: ${again.length} files, ${sum(again.map(q => sum(q[1].slice(1))))} bytes`); console.log(again.map(([f, l]) => `  ${l.length} x ${l[0]} ${f}`).join('\n'));
  await Promise.race([ctx.close(), new Promise(f => setTimeout(f, 3000))]); srv.close(); fs.rmSync(dir, {recursive: true, force: true}); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
