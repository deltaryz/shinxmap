// Tapping on or near a trainer square scrolls to that team and keeps it lit. node trainer.js [engine] [phone|desktop]
const {start, ok, done} = require('./lib');
(async () => {
  const eng = process.argv[2] || 'chromium', phone = process.argv[3] !== 'desktop', s = await start(eng, phone), p = s.page, wait = t => p.waitForTimeout(t);
  const hit = q => phone ? p.touchscreen.tap(...q) : p.mouse.click(...q);
  const twice = async (...q) => { await hit(...q); if (phone && await p.evaluate(() => !!held)) { await p.sleep(120); await hit(...q); } };      // a finger: the first tap on a thing shows its bubble (taps_map.js)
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
      await wait(400); await twice(q); await wait(150); await p.evaluate(async t => { const b = document.getElementById('body'); let y = -1, n = 0, end = performance.now() + 4000; const there = () => { const q = document.getElementById('t' + t).getBoundingClientRect().top - b.getBoundingClientRect().top; return q >= 0 && q < 60 || b.scrollTop + b.clientHeight >= b.scrollHeight - 2; };
        while ((n < 4 || !there()) && performance.now() < end) { await new Promise(f => setTimeout(f, 60)); n = b.scrollTop === y ? n + 1 : 0; y = b.scrollTop; } }, t);
      const r = await p.evaluate(t => { const b = document.getElementById('body'), B = b.getBoundingClientRect(), q = document.getElementById('t' + t).getBoundingClientRect(), end = b.scrollTop + b.clientHeight >= b.scrollHeight - 2;
        return {lit: [...document.querySelectorAll('.tr.on')].map(x => x.id).join(), head: q.top >= B.top && q.top < B.bottom - 40, near: q.top - B.top < 60 || end, open: kanto.current && kanto.current.n}; }, t);
      if (r.lit !== 't' + t || !r.head || !r.near || r.open !== name) bad.push([t, q, r]);
    }
    ok(ids.length && !bad.length, `${name}: ${ids.length - bad.length}/${ids.length} trainers scroll to their team and light it`, bad);
    // the button in the panel lights its entry as the tile does, the one before goes dark, and the panel stays where it is (on a phone it goes to the map, as before)
    const click = q => p.evaluate(async q => { const b = document.querySelector('#info ' + q); b.scrollIntoView({block: 'center'}); const el = kanto.scroller(), y = el.scrollTop; b.click(); await new Promise(f => setTimeout(f, 1500)); return {lit: [...document.querySelectorAll('#info .on')].map(x => x.id || x.dataset.at), moved: el.scrollTop - y, top: el.scrollTop}; }, q);
    const [a, b] = [await click(`#t${ids[0]} header button`), await click(`#t${ids[1]} header button`)], still = r => phone ? r.top === 0 : Math.abs(r.moved) < 1;
    ok(a.lit.join() === 't' + ids[0] && b.lit.join() === 't' + ids[1] && still(a) && still(b), `${name}: a trainer picked in the panel is lit, alone, without scrolling to it`, [a, b]);
    const item = await p.evaluate(() => { const b = document.querySelector('#info .items button[data-at]'); return b && b.dataset.at; }); if (item) { const c = await click(`.items button[data-at="${item}"]`); ok(c.lit.join() === item && still(c), `${name}: an item too`, c); }
    await s.shot(`${eng}_${phone ? 'phone' : 'desktop'}_trainer_${id}`);
    if (phone) await p.tap('#close'); else await p.click('#close'); await wait(150);
  }
  // an item tapped or clicked on the map: its button in the panel is lit and on screen (delta: on phones too), also with a trainer beside it
  for (const name of ['Viridian Forest', 'Mt Moon 1F', 'Pok\u00e9mon Tower 5F', 'Silph Co 5F']) {
    const l = await p.evaluate(n => { const m = kanto.game.list.find(m => m.n === n); kanto.open(m.id); const all = [...m.vi, ...m.hi].map(i => [i[0], i[1]]), busy = q => entries(m).some(e => e.x === q[0] && e.y === q[1]), near = q => entries(m).some(e => Math.abs(e.x - q[0]) + Math.abs(e.y - q[1]) === 1); return all.filter(q => !busy(q)).sort((a, b) => near(b) - near(a)).slice(0, 4); }, name); await wait(600); const bad = [];
    for (const [x, y] of l) {
      const q = await p.evaluate(([x, y]) => { kanto.scroller().scrollTop = 0; const v = kanto.local; v.stop(); v.center(x * 16 + 8, y * 16 + 8, 1.5); const b = v.c.getBoundingClientRect(), at = [b.left + (x * 16 + 8 - v.x) * v.s, b.top + (y * 16 + 8 - v.y) * v.s]; if (document.elementFromPoint(...at) === v.c) return at;      /* the row of buttons lies over a large map: the item's name has moved beside them and takes the tap */
        do { v.q = false; v.draw(performance.now()); } while (v.fading || v.tags && v.tags.late); const q = dodge(v, wordsHere(v), false).things.find(q => Math.hypot(b.left + q.at[0] - at[0], b.top + q.at[1] - at[1]) < 2); return q ? [b.left + q.x, b.top + q.y] : at; }, [x, y]); await wait(250); await twice(q); await p.sleep(1200);
      const r = await p.evaluate(() => { const l = [...document.querySelectorAll('#info .on')], B = kanto.scroller().getBoundingClientRect(), q = l[0] && l[0].getBoundingClientRect(); return {lit: l.map(e => e.dataset.at || e.id).join(' '), seen: !!q && q.top >= B.top && q.bottom <= B.bottom, open: kanto.current && kanto.current.n}; }); if (r.lit !== `${x},${y}` || !r.seen || r.open !== name) bad.push([x, y, r]);
    }
    ok(l.length && !bad.length, `${name}: ${l.length - bad.length}/${l.length} items light their button and scroll to it`, bad); if (phone) await p.tap('#close'); else await p.click('#close'); await wait(150);
  }
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); done();
})();
