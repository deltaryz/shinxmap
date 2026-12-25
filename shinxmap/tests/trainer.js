// Tapping on or near a trainer square scrolls to that team and keeps it lit. node trainer.js [engine] [phone|desktop]
const {start, ok, done} = require('./lib');
(async () => {
  const eng = process.argv[2] || 'chromium', phone = process.argv[3] !== 'desktop', s = await start(eng, phone), p = s.page, wait = t => p.waitForTimeout(t);
  const hit = q => phone ? p.touchscreen.tap(...q) : p.mouse.click(...q);
  const regionAt = (id, warp) => p.evaluate(([id, warp]) => { const v = kanto.region, m = kanto.game.maps[id]; v.stop(); let c;
    if (warp) { const k = v.marks.find(k => k.d[0][0] === warp); v.center(m.rx + k.c[0][0] * 16, m.ry + k.c[0][1] * 16, 1); c = v.markPos(k); }
    else { v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .3); c = [(m.rx + m.pw / 2 - v.x) * v.s, (m.ry + m.ph / 2 - v.y) * v.s]; }
    const b = v.c.getBoundingClientRect(); return [b.left + c[0], b.top + c[1]]; }, [id, warp]);
  for (const [name, id, warp] of [['Route 25', 36], ['Celadon Gym', 6, 134]]) {
    await hit(await regionAt(id, warp)); await wait(500);
    if (warp && phone) {                                        // a finger on a door of the overworld opens the place; go in from there
      ok(await p.evaluate(() => kanto.current && kanto.current.id) === id, 'a tap on the door opens the place');
      await hit(await p.evaluate(warp => { const v = kanto.local, k = v.marks.find(k => k.d[0][0] === warp); v.stop(); v.center(k.c[0][0] * 16 + 8, k.c[0][1] * 16 + 8, v.s); const b = v.c.getBoundingClientRect(), q = v.markPos(k); return [b.left + q[0], b.top + q[1]]; }, warp)); await wait(500);
    }
    ok(await p.evaluate(() => kanto.current && kanto.current.n) === name, 'opened ' + name);
    const ids = await p.evaluate(() => kanto.current.tr.map(t => t.id)); const bad = []; let lit = null;
    for (const t of ids) {
      const q = await p.evaluate(t => { kanto.scroller().scrollTop = 0; const v = kanto.local, k = kanto.current.tr.find(x => x.id === t); v.stop(); v.center(k.x * 16 + 8, k.y * 16 + 8, v.s);
        const b = v.c.getBoundingClientRect(); return [b.left + (k.x * 16 + 8 - v.x) * v.s, b.top + (k.y * 16 + 8 - v.y) * v.s]; }, t);
      await wait(400); await hit(q); await wait(150); await p.evaluate(async t => { const b = document.getElementById('body'); let y = -1, n = 0, end = performance.now() + 4000; const there = () => { const q = document.getElementById('t' + t).getBoundingClientRect().top - b.getBoundingClientRect().top; return q >= 0 && q < 60 || b.scrollTop + b.clientHeight >= b.scrollHeight - 2; };
        while ((n < 4 || !there()) && performance.now() < end) { await new Promise(f => setTimeout(f, 60)); n = b.scrollTop === y ? n + 1 : 0; y = b.scrollTop; } }, t);
      const r = await p.evaluate(t => { const b = document.getElementById('body'), B = b.getBoundingClientRect(), q = document.getElementById('t' + t).getBoundingClientRect(), end = b.scrollTop + b.clientHeight >= b.scrollHeight - 2;
        return {lit: [...document.querySelectorAll('.tr.on')].map(x => x.id).join(), head: q.top >= B.top && q.top < B.bottom - 40, near: q.top - B.top < 60 || end, open: kanto.current && kanto.current.n}; }, t);
      if (r.lit !== 't' + t || !r.head || !r.near || r.open !== name) bad.push([t, q, r]);
    }
    ok(ids.length && !bad.length, `${name}: ${ids.length - bad.length}/${ids.length} trainers scroll to their team and light it`, bad);
    await s.shot(`${eng}_${phone ? 'phone' : 'desktop'}_trainer_${id}`);
    if (phone) await p.tap('#close'); else await p.click('#close'); await wait(150);
  }
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); done();
})();
