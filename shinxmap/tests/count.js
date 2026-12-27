// Pokemon of a map count by species, seen and caught apart (delta): against the Seen and Caught boxes and the teams on the page, map by map. count.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'desktop', gen = 'gen1'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 1, gen + '/index.html'), p = s.page;
  for (const g of gen === 'gen1' ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal']) for (const full of [false, true]) {
    await p.evaluate(([g, full]) => { document.querySelector(`#ver [data-v=${g}]`).click(); setOpt({on: true, hide: false, full}); }, [g, full]); await p.waitForFunction(g => kanto.game.game === g, g);
    await p.evaluate(() => loadInfo()); const r = await p.evaluate(full => {
      reread(); writeSave(G.game, new Set()); const num = new Map(master.dex.map((n, i) => [n, i + 1])), bad = [], few = [], box = document.createElement('div'), sum = l => l.reduce((a, b) => a + b, 0); let caught = 0, seen = 0; for (const m of G.list) for (const t of m.tr) for (const q of [t, ...(t.re || [])]) for (const [n] of q.p || []) if (!num.get(n) || teamDex(n) !== num.get(n)) bad.push(['no number', n]);
      for (const m of G.list) {
        const own = new Set(mine(m).flat().map(k => +k.slice(3))), saw = new Set(sights(m).flatMap(q => q[0])), a = mine(m).length, b = sawOf(m)[1]; caught += a; seen += b;
        const want = new Set(monsOf(m)), teams = new Set([...want, ...m.tr.flatMap(t => [t.p, ...(t.re || []).map(q => q.p)]).flatMap(l => l || []).map(q => num.get(q[0])), ...m.pm.map(q => dexOf(q.n))].filter(Boolean));
        if ([...want].some(i => !own.has(i)) || own.size !== want.size) bad.push([m.n, 'caught', own.size, want.size]);
        if ([...teams].some(i => !saw.has(i)) || saw.size !== teams.size) bad.push([m.n, 'seen', saw.size, teams.size]);
        if (b < a || a > want.size || b > teams.size || full && (a !== want.size || b !== teams.size)) bad.push([m.n, a, b]);
        if (a !== want.size || b !== teams.size) few.push(`${m.n} ${b}/${teams.size} ${a}/${want.size}`);
        const c = checks(), keys = [...new Set([...teams])]; writeSave(G.game, new Set([...keys.map(i => 'seen' + i), ...[...want].map(i => 'own' + i)])); reread(); const [x, y] = some(mine(m)), [z, w] = sawOf(m); if (x !== y || z !== w) bad.push([m.n, 'not complete with everything', x, y, z, w]); writeSave(G.game, new Set()); reread();
      }
      return {bad, few, caught, seen};
    }, full);
    ok(!r.bad.length, `${g}${full ? ', Full Completion Mode' : ''}: every map counts its species, ${r.seen} seen and ${r.caught} caught`, r.bad.slice(0, 8)); if (!full) console.log('  one of several:', r.few.join('; ')); else ok(!r.few.length, `${g}: each one counts in Full Completion Mode`, r.few.slice(0, 5));
  }
  { const r = await p.evaluate(async () => { setOpt({full: false}); kanto.open(G.list.find(m => m.tr.length > 2).id); await new Promise(f => setTimeout(f, 400)); const text = () => [...document.querySelectorAll('#prog li')].map(e => e.textContent), a = text(); master = null; infoing = null; renderInfo(cur); const b = text(); for (let i = 0; i < 50 && !master; i++) await new Promise(f => setTimeout(f, 100)); await new Promise(f => setTimeout(f, 100)); return [a, b, text()]; });
    ok(r[0].some(q => /seen$/.test(q)) && !r[1].some(q => /seen$/.test(q)) && r[1].length === r[0].length - 1 && r[2].join() === r[0].join(), 'a map opened before the list of species has loaded gets its seen line after it', r); }
  if (gen === 'gen2') { await p.evaluate(() => { setOpt({full: false}); kanto.open(G.list.find(m => m.n === 'Team Rocket Base B1F').id); }); await p.waitForTimeout(400); const t = await p.locator('#prog li').allTextContents(); ok(t.includes('0 of 8 Pok\u00e9mon seen') && t.includes('0 of 3 Pok\u00e9mon caught'), 'the 22 floor traps are three species', t); await p.screenshot({path: `count_${dev}.png`}); }
  await s.end();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
