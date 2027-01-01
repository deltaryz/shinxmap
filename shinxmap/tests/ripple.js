// The loading screen, tilesets ahead of time, and a map that opens on a phone: tests/ripple.js node GAME (jsdom and @napi-rs/canvas on NODE_PATH, no browser)
const path = require('path'), {ok, done} = require('./lib_ok.js'), [eng = 'node', game = 'red'] = process.argv.slice(2); process.env.SITE = path.resolve(process.env.SITE || path.join(__dirname, '../site'));
process.argv = [process.argv[0], 'prof.js', 'node', 'phone', game, 'zoom', 'plain'];
(async () => {
  const p = await (await require('./prof.js').node()).open(async () => {}), run = p.evaluate, said = game + ': ';
  await run(() => { Math.random = () => .5; });      // no line says "Reticulating splines…", see the end
  /* ---------- loading: another game, of another file ---------- */
  const l = await run(async () => {
    const lines = [], bar = [], say = loader.say, box = []; loader.say = function (a, b) { say.call(this, a, b); lines.push(this.line.data); bar.push(this.part); box.push(document.querySelectorAll('#status .load p').length + ',' + this.line.parentNode.childNodes.length); };
    const other = GAMES.find(g => g !== G.game && FILE[g] !== FILE[G.game]), was = [G, scheme], t0 = performance.now(); let warm = 0; const real = warmUp; warmUp = async (...a) => { const t = performance.now(); await real(...a); warm = Math.max(warm, performance.now() - t); };
    const go = setVersion(other), up = document.querySelectorAll('#status .load').length, busy = kanto.idle; await go; const ms = performance.now() - t0, n = lines.length, end = $('status').textContent; loader.say = say;
    const real2 = G.list.map(m => m.n); let again = 0; loader.say = function (...a) { again++; return say.apply(this, a); }; await setVersion(was[0].game); await setVersion(other); loader.say = say; warmUp = real;
    return {lines, bar, box: [...new Set(box)], up, busy, end, ms, warm, n, names: real2, again, still: G.game === other};
  });
  const maps = l.lines.filter(q => / of | on |^Preparing /.test(q) && !/ KB/.test(q)), odd = maps.filter(q => !l.names.some(n => q.includes(n)));
  ok(l.up === 1 && !l.busy && !l.end && l.still, said + 'the loading screen is up at once for another game and gone after it', [l.up, l.end]);
  ok(l.n > 12 && new Set(l.lines).size > l.n * .8, `${said}${l.n} lines, one after the other`, l.lines.slice(0, 5)); ok(l.lines.some(q => /^Loading .*\.json\.gz, \d+/.test(q)) && l.lines.some(q => /^Unpacking .*json/.test(q)) && l.lines.some(q => /^(Shrinking|Coloring) /.test(q)), said + 'files with their size, then tilesets', [...new Set(l.lines.map(q => q.split(' ')[0]))]);
  ok(maps.length > 5 && !odd.length, said + 'every map named in a line is one of the game that loads', odd.slice(0, 5)); ok(l.bar.every((n, i) => !i || n >= l.bar[i - 1]) && l.bar[l.bar.length - 1] > .6, said + 'the bar only grows', l.bar.filter((_, i) => i % 8 === 0)); ok(l.box.join() === '1,1', said + 'one text node in one line'); ok(l.warm < 1100, said + 'at most a second for the tilesets', Math.round(l.warm));
  /* ---------- the rest while nobody touches the page ---------- */
  const c = await run(async () => {
    const t = [], real = coldJob && coldJob.work.next.bind(coldJob.work), wait = n => new Promise(f => setTimeout(f, n)); let touched = 0, n = 0; if (coldJob) coldJob.work = {next: () => { n++; if (performance.now() - stirred < 380) touched++; return real(); }};
    for (let i = 0; i < 5; i++) { dispatchEvent(new Event('pointerdown')); await wait(120); } const while1 = n; for (let i = 0; i < 1500 && coldJob; i++) await wait(20);
    const cold = []; for (const m of region.maps) for (const k of [1, 2, 3, 4]) if (!G.tilesets[m.t].lv[scheme + palKey(m) + k]) cold.push(m.n); return {touched, while1, n, left: !!coldJob, cold};
  }); ok(!c.touched && !c.left && !c.cold.length, said + 'the rest comes while nobody touches the page: then every tileset of the overworld is there', c);
  /* ---------- the same pixels as without it ---------- */
  const same = await run(() => { const bad = []; for (const m of region.maps.filter((m, i) => i % 9 === 0)) for (const k of [1, 2, 3, 4]) { const t = G.tilesets[m.t], a = t.lv[scheme + palKey(m) + k], keep = [t.lv, t.sh, t.px]; t.lv = {}; t.sh = t.px = null; const b = blockPixels(m.t, palKey(m), k); [t.lv, t.sh, t.px] = keep; if (a.length !== b.length || a.some((v, i) => v !== b[i])) bad.push(m.n + k); } return bad; }); ok(!same.length, said + 'and they are what they would be without', same);
  /* ---------- a map opens ---------- */
  const o = await run(async () => {
    const out = [], put = putPics, count = () => $('info').querySelectorAll('.sp img').length; let shares = []; putPics = (...a) => { const n = count(), early = picsWash && picsWash < 6; put(...a); if (early) shares.push(count() - n); };      // counted where they are placed: a sample per frame of the test's own can hold two of the page's
    await H.calm(900); for (const m of H.maps()) {
      const frames = [], draw = local.draw; const text = () => [...$('info').querySelectorAll('.sp')].length + '|' + $('info').textContent.length; local.draw = function (...a) { const was = drawWords; let f = null; drawWords = (ctx, l, ...a) => { f = [...l.things, ...l.exits].map(q => q.fade ?? 1); return was(ctx, l, ...a); }; draw.apply(this, a); drawWords = was; frames.push({pics: $('info').querySelectorAll('.sp img').length, names: f}); };
      shares = []; openMap(m.id, null, true); const start = text(), now = $('info').querySelectorAll('.sp img').length, all = $('info').querySelectorAll('.sp').length; const seen = [now]; for (let i = 0; i < 400 && !kanto.idle; i++) { await H.raf(); seen.push($('info').querySelectorAll('.sp img').length); } await H.calm(100); delete local.draw;
      const mid = frames.filter(f => f.names && f.names.some(a => a < 1)).length, c = local.c, look = () => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i += 4) h = Math.imul(h, 31) + d[i] + d[i + 1] * 256 + d[i + 2] * 65536 | 0; return h; }; kanto.hold(0); await H.calm(50); const a = look(); local.fades = null; local.dirty(); await H.calm(50); const b = look(); kanto.hold(null);
      out.push({n: m.n, all, now, last: seen[seen.length - 1], steps: Math.max(0, ...shares), shares, grows: seen.every((v, i) => !i || v >= seen[i - 1]), same: start === text(), mid, names: Math.max(0, ...frames.map(f => f.names ? f.names.length : 0)), come: new Set(frames.filter(f => f.names && f.names.length).map(f => f.names.length)).size, look: a === b}); closeSheet(); await H.calm(200);
    }
    putPics = put; return out;
  });
  for (const q of o) { ok(q.now <= 3 && q.steps <= 3 && q.grows && q.last === Math.max(q.last, q.now) && q.come <= 1, `${said}${q.n}: ${q.last} of ${q.all} pictures, some in every frame, slots and text there from the start`, q); }
  ok(o.every(q => q.same) && o.every(q => !q.mid) && o.some(q => q.names > 4) && o.every(q => q.look), said + 'the text stays as it was written, the names are all there in the first frame that shows any (delta: no ripple on an open map), and the map looks as if painted at once', o.map(q => [q.n, q.names, q.come, q.mid]));
  /* ---------- an opened map has all its names, whole, in the first frame it paints (delta: "fully visible and opaque as soon as it comes up"), from one to the next too ---------- */
  const first = await run(async () => {
    const out = [], was = drawWords, draw = local.draw, l = H.maps().filter(m => m.m.some(k => k.c.length)); let now = null, film = []; drawWords = (ctx, l, ...a) => { if (now) for (const q of [...l.things, ...l.exits]) now.push(q.fade ?? 1); return was(ctx, l, ...a); }; local.draw = function (...a) { now = []; draw.apply(this, a); film.push(now); now = null; };
    for (const m of [...l, ...l]) { film = []; const at = m.m.find(k => k.c.length).c[0]; openMap(m.id, [m.id, ...at], true); await H.calm(700); const names = film.filter(q => q.length); out.push([m.n, film[0].length, Math.max(...names.map(q => q.length)), Math.min(...names.map(q => Math.min(...q)))]); } delete local.draw; drawWords = was; closeSheet(); await H.calm(200); return out;
  }); ok(first.length > 3 && first.every(q => q[1] === q[2] && q[3] === 1) && first.some(q => q[1] > 3), said + 'an opened map has all its names in full in its first frame, from one map to the next too', first);
  /* ---------- reduced motion: all at once ---------- */
  const still = await run(async () => {
    Object.defineProperty(calm, 'matches', {configurable: true, get: () => true}); const out = [];
    for (const m of H.maps()) { let calls = 0, half = 0; const put = putPics; putPics = (...a) => { calls++; put(...a); if (picsLater) half++; }; openMap(m.id, null, true); await H.calm(100); putPics = put; out.push({n: m.n, soft: soft(), calls, half}); closeSheet(); await H.calm(100); }
    delete calm.matches; return out;
  }); ok(still.every(q => !q.soft && !q.half) && still.some(q => q.calls), said + 'with reduced motion pictures and names are there at once', still);
  /* ---------- "Reticulating splines…" for one line in ten: rolled once for each, also for a file that counts its KB; never for what went wrong ---------- */
  const sp = await run(async () => {
    const game = G.game, other = GAMES.find(g => g !== game && FILE[g] !== FILE[game]), real = Math.random, out = {}; let rolls = 0;
    const lines = [...Array(8)].flatMap((_, i) => [`Loading ${i}.json.gz, ${i + 1} of 90 KB`, `Loading ${i}.json.gz, 90 of 90 KB`, `Unpacking ${i}.json, 90 KB`, `Preparing map ${i}`]);      // 24 things in 32 lines
    for (const n of [.0999, .1]) { Math.random = () => { rolls++; return n; }; loader.show(); rolls = 0; const said = lines.map(l => { hear(l, 0); return [l, $('status').querySelector('.load p').textContent]; }); loader.end(); out[n] = {n: said.length, odd: said.filter(q => q[1] === 'Reticulating splines…').length, as: said.filter(q => q[0] === q[1]).length, rolls}; }
    Math.random = () => 0; loader.show(); rolls = 0; Math.random = () => { rolls++; return 0; }; for (const n of [10, 20, 30]) { loader.say(`Loading x.json.gz, ${n} of 30 KB`); loader.say('Loading y.js'); } out.count = [rolls, loader.line.data]; loader.end();
    const get = load; load = async () => { throw new Error('no'); }; await setVersion(G.game === game ? other : game); out.wrong = $('status').textContent; load = get; $('status').textContent = ''; Math.random = () => .5; if (G.game !== game) await setVersion(game); out.back = G.game === game; return out;
  });
  ok(sp['0.0999'].odd === sp['0.0999'].n && sp['0.1'].as === sp['0.1'].n, said + 'below 1 in 10 a line says "Reticulating splines…", else what is done', sp); ok(sp['0.0999'].rolls === 24 && sp['0.1'].rolls === 24 && sp.count[0] === 2, said + 'rolled once for each line', sp); ok(sp.wrong === 'The map data did not load.Try again' && sp.back, said + 'what went wrong is said as it is', sp.wrong);
  for (const g of ['gen1', 'gen2', 'gen3/frlg']) { const h = require('fs').readFileSync(path.join(process.env.SITE, g, 'index.html'), 'utf8'), q = /<p>Loading the scripts of the page<\/p><\/div><\/div>\n<script>(.*?)<\/script>/.exec(h), at = n => { const e = {textContent: 'Loading the scripts of the page'}; new Function('Math', 'document', q[1])({random: () => n}, {querySelector: s => s === '#status p' ? e : null}); return e.textContent; }; ok(q && at(.05) === 'Reticulating splines…' && at(.1) === 'Loading the scripts of the page', `${g}: so does the line that stands in the page`); }
  done();
})().catch(e => { console.error(e); process.exit(1); });
