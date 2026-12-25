// Acceptance 1. Explore the live page by clicking markers only, pressing Back to return. usage: reach.js red|yellow|gold|crystal [engine]
const L = require('./lib.js'), fs = require('fs'), path = require('path');
(async () => {
  const game = process.argv[2] || 'red', ver = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'}[game], g2 = ver === 'gs' || ver === 'c', s = await L.start(process.argv[3] || 'webkit', true, 1, g2 ? 'gen2/index.html' : 'gen1/index.html');
  const rep = JSON.parse(fs.readFileSync(path.join(__dirname, '../build_report.json'))), rom = g2 ? rep.gen2[ver].unreached : rep.unreached[ver];
  await s.page.tap(`#ver [data-v=${game}]`); await s.page.waitForFunction(v => kanto.game.game === v, game);
  await s.page.evaluate(() => {
    const $ = id => document.getElementById(id), G = kanto.game;
    const T = window.T = {seen: {}, bad: [], clicks: 0, back: 0, deepest: 0, done: false};
    const click = (c, x, y, mouse) => { T.clicks++; const b = c.getBoundingClientRect();
      for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 5, pointerType: mouse ? 'mouse' : 'touch', isPrimary: true, clientX: b.left + x, clientY: b.top + y})); };
    const hit = (v, k, scale) => { const m = G.maps[k.from], r = v.o.region; let x = 0, y = 0; for (const c of k.c) { x += c[0] + .5; y += c[1] + .5; }
      v.stop(); v.center((r ? m.rx : 0) + x / k.c.length * 16, (r ? m.ry : 0) + y / k.c.length * 16, scale); click(v.c, ...v.markPos(k), r); };   // on the overworld only a mouse follows a door, a finger opens the place
    // click a marker once per destination it offers; visit() runs while that destination is open
    function* use(v, k, scale, leave, where) {
      const want = k.d.map(d => d[0]);
      for (let i = 0; i < want.length; i++) {
        hit(v, k, scale);
        const multi = !$('chooser').hidden;
        if (multi !== want.length > 1 || multi && $('chooserList').children.length !== want.length) T.bad.push(['chooser', G.maps[k.from].n, k.k]);
        if (multi) $('chooserList').children[i].click();
        const got = kanto.current && kanto.current.id;
        if (got !== want[i] || $('title').textContent !== G.maps[want[i]].n) T.bad.push([G.maps[k.from].n, k.k, k.c[0], 'got', got, 'want', want[i]]);
        else if (!(got in T.seen)) { T.seen[got] = where; yield* inside(got); }
        yield leave();
      }
    }
    function* inside(id) {
      T.deepest = Math.max(T.deepest, kanto.depth);
      for (const k of kanto.local.marks.slice()) yield* use(kanto.local, k, 1.375, () => { T.back++; $('back').click(); if (kanto.current.id !== id) T.bad.push(['back', id]); }, 'marker in ' + G.maps[id].n);
    }
    function* all() {
      const v = kanto.region, close = () => $('close').click();
      for (const k of v.marks) yield* use(v, k, 1, close, 'region marker in ' + G.maps[k.from].n);
      for (const m of v.maps) { v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .12); click(v.c, (m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s);
        if (!kanto.current || kanto.current.id !== m.id) T.bad.push(['area', m.n]); else if (!(m.id in T.seen)) { T.seen[m.id] = 'region area'; yield* inside(m.id); } yield close(); }
    }
    const it = all(), step = () => { const t = performance.now(); while (performance.now() - t < 200) if (it.next().done) { T.done = true; return; } setTimeout(step, 0); };
    step();
  });
  const t0 = Date.now();
  await s.page.waitForFunction(() => T.done, null, {timeout: 100000, polling: 500}).catch(() => {});
  const r = await s.page.evaluate(() => ({...T, names: Object.fromEntries(kanto.game.list.map(m => [m.id, m.n]))}));
  const n = Object.keys(r.seen).length, total = Object.keys(r.names).length;
  L.ok(r.done, 'walk finished', `${((Date.now() - t0) / 1000).toFixed(0)} s, ${r.clicks} canvas clicks, ${r.back} backs, deepest chain ${r.deepest}`);
  L.ok(!r.bad.length, 'every marker opened exactly the destinations the ROM gives it', r.bad.slice(0, 5));
  L.ok(n === total, `${n} maps reached by clicking markers, ${total} in the site`, Object.keys(r.names).filter(k => !(k in r.seen)).map(k => r.names[k]));
  L.ok(n + Object.keys(rom).length === ({rb: 248, y: 249, gs: 368, c: 388})[ver], 'reached + listed unreachable = every ROM map id', `${n} + ${Object.keys(rom).length}`);
  L.ok(!s.errors.length, 'no console errors', s.errors.slice(0, 3));
  fs.writeFileSync(path.join(__dirname, `reach_${ver}.json`), JSON.stringify({how: Object.fromEntries(Object.entries(r.seen).map(([k, v]) => [r.names[k], v])), unreachable: rom}, null, 1));
  await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
