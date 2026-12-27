// A ticked trainer marks the team as seen (delta), an unticked one takes back what it added. usage: teams_seen.js webkit|chromium phone|desktop
const L = require('./lib.js'), {ok} = L, [, , eng = 'webkit', form = 'phone'] = process.argv;
(async () => {
  for (const [gen, game] of [['gen1', 'red'], ['gen1', 'yellow'], ['gen2', 'gold'], ['gen2', 'crystal']]) {
    const s = await L.start(eng, form === 'phone', 2, gen + '/index.html'), p = s.page;
    const r = await p.evaluate(async game => {
      const nap = f => new Promise(q => setTimeout(q, f)); if (G.game !== game) await setVersion(game); setOpt({on: true}); refresh(); for (let i = 0; i < 100 && !master; i++) await nap(50); writeSave(game, new Set()); syncChecks();
      const num = new Map(master.dex.map((n, i) => [n, i + 1])), seen = () => [...checks()].filter(k => /^seen/.test(k)).map(k => +k.slice(4)).sort((a, b) => a - b).join(), want = (...l) => [...new Set(l.flat().map(q => num.get(q[0])))].sort((a, b) => a - b).join();
      const box = k => document.querySelector(`#info input[data-k="${k}"]`), out = {n: 0, bad: []}, all = G.list.flatMap(m => m.tr.map(t => [m, t])).filter(q => q[1].k);
      for (const [m, t] of all.filter(q => !q[1].re)) { writeSave(game, new Set()); cur && cur.id === m.id ? syncChecks() : kanto.open(m.id); out.n++; box(t.k).click(); const a = seen(); box(t.k).click(); /* asked for again: a tick that settles something writes the rows anew */ if (a !== want(t.p || []) || checks().size) out.bad.push([m.n, t.k, a, want(t.p || []), [...checks()]]); }
      const go = (m, l = []) => { writeSave(game, new Set(l)); kanto.open(m.id); syncChecks(); }, res = {};
      // two teams that share a species; one that was seen or caught before stays
      const one = all.filter(q => !q[1].re && q[1].p); for (const [m, t] of one) { const u = m.tr.find(u => u !== t && u.k && u.k !== t.k && !u.re && u.p.some(a => t.p.some(b => a[0] === b[0]))); if (!u) continue; go(m); box(t.k).click(); box(u.k).click(); box(t.k).click(); res.share = [seen(), want(u.p)]; go(m, ['seen' + num.get(t.p[0][0])]); box(t.k).click(); box(t.k).click(); res.before = [seen(), String(num.get(t.p[0][0]))]; break; }
      const rival = all.find(q => q[1].re && /^Player chose|^Depends/.test(q[1].re[0].t)); if (rival) { const [m, t] = rival, teams = [t, ...t.re], gift = G.list.flatMap(m => m.pm).filter(p => p.t === 'gift' && ['Squirtle', 'Bulbasaur', 'Charmander', 'Totodile', 'Cyndaquil', 'Chikorita'].includes(plain(species(p.n))));
        go(m); box(t.k).click(); res.none = [seen(), want(teams[0].p.filter(a => teams.every(q => q.p.some(b => b[0] === a[0]))))]; res.rival = gift.map(g => { go(m, [g.k]); box(t.k).click(); const a = seen(), i = teams.findIndex(q => want(q.p) === a), beats = {Squirtle: 'Bulbasaur', Bulbasaur: 'Charmander', Charmander: 'Squirtle', Totodile: 'Chikorita', Cyndaquil: 'Totodile', Chikorita: 'Cyndaquil'}[plain(species(g.n))]; return i >= 0 && a.split(',').map(Number).some(n => { const b = num.get(beats); return n >= b && n < b + 3; }); }); }
      const ph = all.find(q => q[1].re && q[1].re[0].t === 'Phone rematch'); if (ph) { const [m, t] = ph; go(m); box(t.k).click(); const a = seen(); box('r2:' + t.k).click(); res.phone = [[a, seen()].join('|'), [want(t.p), want(t.p, t.re[0].p)].join('|')]; }
      return {...out, res};
    }, game);
    ok(!r.bad.length && r.n > 100, `${game}: ${r.n} trainers, the tick marks exactly the team, unticking takes it back`, r.bad.slice(0, 3));
    for (const [k, v] of Object.entries(r.res)) ok(k === 'rival' ? v.length === 3 && v.every(Boolean) : v[0] === v[1], `${game}: ${({share: 'what another ticked trainer shows stays', before: 'what was seen before stays', none: 'rival, starter unknown: only what every team has', rival: 'rival, starter ticked: that team', phone: 'a rematch has its own team'})[k]}`, v);
    ok(!s.errors.length, `${game}: no errors`, s.errors.slice(0, 3)); await s.end();
  }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
