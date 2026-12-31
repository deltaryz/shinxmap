// The gzip copies of the map data: used when they can be, the plain JSON when not, and the same data either way.  packed.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib'), {ok} = L, fs = require('fs'), path = require('path'), zlib = require('zlib');
const [eng = 'webkit', dev = 'phone', gen = 'gen1'] = process.argv.slice(2), SITE = process.env.SITE || path.join(__dirname, '../site'), first = gen === 'gen1' ? 'rb' : 'gs', other = gen === 'gen1' ? ['y', 'yellow'] : ['c', 'crystal'];
(async () => {
  const s = await L.start(eng, dev === 'phone', 3, gen + '/index.html'), raw = f => fs.readFileSync(path.join(SITE, f)), base = s.url.replace(/gen\d.*/, '');
  await s.page.close();      // one page at a time: two lanes of WebKit with two pages each go over the sandbox's 256 threads
  // one fresh page per case: how the .gz files are answered, what the page then asked for, and all data it ended up with
  const open = async (gz, before) => {
    const ctx = await s.br.newContext({viewport: {width: 375, height: 629}}), p = await ctx.newPage(), asked = [], errors = [];
    p.on('pageerror', e => errors.push(String(e)));
    p.on('request', q => { const m = q.url().match(/([\w-]+\.json(\.gz)?)\?v=/); if (m && m[1] !== 'manifest.json') asked.push(m[1]); });      // the manifest of the app is no map data
    if (gz) await p.route(/\.gz\?/, r => gz(r, new URL(r.request().url()).pathname.replace('/shinxmap/', '')));
    if (before) await p.addInitScript(before);
    await p.addInitScript(() => localStorage.setItem('shinxmap.v1.options', '{"on":true}'));
    await p.goto(s.url); await p.waitForFunction(() => window.kanto && kanto.game && kanto.master);
    await p.click(`#ver [data-v=${other[1]}]`); await p.waitForFunction(v => kanto.game.game === v && !!balls, other[1]);      // the catch rates per ball are on by default
    const got = await p.evaluate(async other => { const h = async v => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(v))))].join();
      return [await h(kanto.game.list), await h(kanto.master), await h(await readJson(`data/${other}.json`)), await h(await (await fetch(`data/${other}.json`)).json())]; }, other[0]);
    await ctx.close(); return {asked, errors, got};
  };
  const names = [first, other[0], 'saves', 'comp', 'balls'].map(n => n + '.json'), has = (l, n) => l.includes(n), count = (l, n) => l.filter(q => q === n).length;
  const a = await open(); ok(names.every(n => has(a.asked, n + '.gz') && !has(a.asked, n)), 'the copies are used, no plain file is asked for', a.asked);
  ok(count(a.asked, first + '.json.gz') === 1 && a.asked[0] === first + '.json.gz', "the page's head asks for the data, once", a.asked); ok(!a.errors.length && a.got[2] === a.got[3], 'an unpacked copy is its JSON');
  const same = r => !r.errors.length && r.got.join() === a.got.join(), plain = r => names.every(n => has(r.asked, n));
  const old = await open(null, () => { delete window.DecompressionStream; }); ok(same(old) && plain(old) && !old.asked.some(n => n.endsWith('.gz')), 'without DecompressionStream: the plain files only', old.asked);
  ok(count(old.asked, first + '.json') === 1, "and its head asks for the plain file, once");
  for (const [what, how] of [['copies missing (404)', r => r.fulfill({status: 404, body: ''})], ['request broken off', r => r.abort()], ['copies cut short', (r, f) => r.fulfill({body: raw(f).subarray(0, raw(f).length >> 1)})],
    ['copies damaged', (r, f) => { const b = Buffer.from(raw(f)); for (let i = 3000; i < 3100; i++) b[i] ^= 0x5a; return r.fulfill({body: b}); }], ['an error page with status 200', r => r.fulfill({contentType: 'text/html', body: '<!doctype html><p>no'})]]) {
    const r = await open(how); ok(same(r) && plain(r), what + ': the plain files, same data', r.errors); }
  const un = await open((r, f) => r.fulfill({contentType: 'application/json', body: zlib.gunzipSync(raw(f))})); ok(same(un) && !names.some(n => has(un.asked, n)), 'copies unpacked on the way (Content-Encoding): not unpacked twice', un.asked);
  ok(!s.errors.length, 'no script errors', s.errors); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
