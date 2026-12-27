// What winning a battle brings is part of that trainer (delta): in the text, on the map in orange, in the exported image, and in no other section. won.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen2'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 2, gen + '/index.html'), p = s.page, set = o => p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o);
  for (const g of gen === 'gen1' ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal']) {
    await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g); await set({on: true});
    const r = await p.evaluate(() => {
      const bad = [], all = [];
      for (const m of kanto.game.list) {
        /* the other wing is a gift in Pewter City, from a man without a battle */ const l = m.tr.flatMap(t => wonFrom(m, t).map(q => [t, q])), some = [...m.xk, ...m.pm.map(p => p.k)].filter(k => REWARDS.has(k));
        if (some.length !== l.length && m.n !== 'Pewter City') bad.push([m.n, 'not with a trainer', some]);
        if (!l.length) continue;
        kanto.open(m.id); const e = exportSections(m);
        for (const [t, q] of l) {
          const n = q.mon ? `${plain(species(q.n))} L${q.l}` : plain(itemName(q.n)), a = document.getElementById('t' + t.id), hit = [...document.querySelectorAll('#info button')].filter(b => b.textContent.trim().endsWith(n) && !b.closest('.shop'));
          all.push(`${m.n}: ${plain(trainerName(t))}, ${n}`);
          if (hit.length !== 1 || !a.contains(hit[0])) bad.push([m.n, n, hit.length]);
          if (q.k !== t.k && !a.querySelector(`input[data-k="${q.k}"]`)) bad.push([m.n, n, 'no box']);
          const tr = e.find(x => x.title === 'Trainers').cells.filter(c => c.some(l => l[0] === 'won' && plain(l[1]) === 'Reward: ' + n));
          if (tr.length !== 1 || e.some(x => /^Gift/.test(x.title) && x.cells.flat().some(l => String(l[1]).includes(n)))) bad.push([m.n, n, 'export']);
        }
      }
      return {bad, all};
    });
    ok(!r.bad.length && r.all.length > 8, `${g}: ${r.all.length} rewards, each under its trainer and nowhere else`, r.bad.length ? r.bad : r.all);
  }
  const [map, name] = gen === 'gen1' ? ['Celadon Gym', 'TM21 Mega Drain'] : ['Violet Gym', 'TM31 Mud-Slap'];
  const look = await p.evaluate(([map, name]) => {
    const m = kanto.game.list.find(m => m.n === map), P = CanvasRenderingContext2D.prototype, text = P.fillText, rect = P.fillRect, out = []; let bg; kanto.open(m.id);
    P.fillRect = function (...a) { bg = this.fillStyle; return rect.apply(this, a); }; P.fillText = function (t, ...a) { if (t === name) out.push(bg); return text.call(this, t, ...a); };
    try { drawMapOverlay({maps: [m], marks: [], x: 0, y: 0, s: 2, w: m.pw * 2, h: m.ph * 2, o: {}, glow: []}, document.createElement('canvas').getContext('2d')); } finally { P.fillText = text; P.fillRect = rect; }
    return out;
  }, [map, name]);
  ok(look.join() === '#c25400', 'its name on the map is orange', look);
  // hide completed: the card stays until both are ticked
  await set({on: true, hide: true}); const k = await p.evaluate(() => { const m = kanto.current, t = m.tr.find(t => wonFrom(m, t).length); return [t.id, t.k, wonFrom(m, t)[0].k, m.id]; });
  const tick = k => p.evaluate(k => document.querySelector(`#info input[data-k="${k}"]`).click(), k), again = async () => { await p.click('#close'); await p.waitForTimeout(500); await p.evaluate(id => { kanto.open(id); }, k[3]); await p.waitForTimeout(600); };
  await again(); await tick(k[1]); await again(); ok(await p.locator('#t' + k[0]).count() === 1, 'beaten, reward not taken: still in the list');
  await tick(k[2]); await again(); ok(await p.locator('#t' + k[0]).count() === 0, 'both ticked: gone from the list');
  await set({on: true, hide: false}); await p.evaluate(id => document.getElementById(id).scrollIntoView(), 't' + k[0]); await p.waitForTimeout(500); await p.screenshot({path: `won_${gen}_${dev}.png`});
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
