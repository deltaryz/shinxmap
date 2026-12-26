// 100% in one save: with Full Completion Mode off, every way to choose and everything reachable ticked, every number is full in all six games, events included.
// 100% there is, in delta's words, "everything that can be done in a single save without any multiplayer or newgaming".
// Plain Node, no browser: complete.js. What a player can reach: full_reach.py (species, items, choices), mechanics_check.py and notes/events.md (events).
const {page} = require('./page.js'), F = require('./save_fixtures.js'), fs = require('fs'), path = require('path');
require('../site/shared/sav.js'); const T = JSON.parse(fs.readFileSync(path.join(__dirname, '../site/shared/saves.json')));
let fails = 0; const ok = (q, what, more) => { if (!q) fails++; console.log(q ? 'PASS' : 'FAIL', what, q ? '' : JSON.stringify(more).slice(0, 900)); };
const TOTAL = {red: [213, 124], blue: [213, 124], yellow: [218, 129], gold: [305, 199], silver: [305, 199], crystal: [355, 206]};      // items, species: worked out in full_reach.py
const FILE = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};
for (const [gen, games] of [['gen1', ['red', 'blue', 'yellow']], ['gen2', ['gold', 'silver', 'crystal']]]) {
  const p = page(gen), js = c => JSON.parse(p.run(`JSON.stringify(${c})`));
  for (const g of games) {
    p.load(g); p.run('setOpt({on: true, hide: false, full: false, all: true}); G.full = undefined; setMode();');
    /* every goal by itself: what is on the maps, in the menu's lists and in the dex, without what a choice shuts out and what needs a second cartridge */
    const r = js(`(() => {
      const n = info[G.key].n, f = master.f[G.key], ch = G.ch.filter(c => !c.e), never = new Set(G.nv || []), option = o => [...o.k, ...[...o.d, ...o.f].flatMap(i => ['seen' + i, 'own' + i])], chosen = new Set(ch.flatMap(c => c.o.flatMap(option)));
      const base = new Set([...n.i.flatMap(k => k.split('|')), ...f.key, ...f.hm, ...f.out, ...n.t, ...n.e, ...master.own[G.game].flatMap(i => ['seen' + i, 'own' + i]), ...G.list.flatMap(placed)].filter(k => !chosen.has(k) && !never.has(k)));
      const picks = ch.reduce((l, c) => l.flatMap(q => c.o.map(o => [...q, o])), [[]]), bad = [], full = q => q[0] === q[1] && q[1] > 0;
      const look = () => { reread(); return {four: four(G.game, checks()), cats: CATS().map(id => { const c = category(id); return [id, ...tallyOf(c.count, id === 'mon')]; }), maps: G.list.map(m => [m.n, ...tally(m)]).filter(q => q[1] !== q[2])}; };
      for (const q of picks) { writeSave(G.game, new Set([...base, ...q.flatMap(option)])); const s = look(); if (!s.four.every(full) || !s.cats.every(c => full(c.slice(1))) || s.maps.length || CATS().some(id => (opts.f = 'miss', snapshot0(), parts(category(id)).length))) bad.push([q.map(o => o.n), s.four, s.cats, s.maps.slice(0, 3)]); if (G.list.some(m => m.ev.some(e => fateOf(e.k)))) bad.push([q.map(o => o.n), 'an event is blocked or missed']); }
      opts.f = null; const last = look(), multi = [...n.i.flatMap(k => k.split('|')), ...n.t, ...n.e, ...G.list.flatMap(placed)].filter(k => never.has(k)), without = n.e.map(k => { const s = new Set(checks()); s.delete(k); const was = checks(); writeSave(G.game, s); const t = four(G.game, checks())[4]; writeSave(G.game, was); return [k, t[0] === t[1] - 1 || altOn(k, was)]; }).filter(q => !q[1]);
      writeSave(G.game, new Set()); const none = look(); return {picks: picks.length, bad, four: last.four, cats: last.cats, none: none.four.map(q => q[0]), without, events: [n.e.length, new Set(n.e).size, G.list.reduce((a, m) => a + m.ev.length, 0)], multi, inChoice: n.e.filter(k => chosen.has(k))}; })()`);
    ok(!r.bad.length, `${g}: ${r.picks} ways to choose, each 100%: ${r.four.map(q => q.join('/')).join(', ')} (items, trainers, seen, caught, events)`, r.bad.slice(0, 2));
    ok(r.four[0][1] === TOTAL[g][0] && r.four[2][1] === TOTAL[g][1] && r.four[3][1] === TOTAL[g][1] && ['i', 'key', 'hm', 'out'].reduce((a, id) => a + r.cats.find(c => c[0] === id)[2], 0) === TOTAL[g][0] && r.cats[0][2] === TOTAL[g][1], `${g}: ${TOTAL[g][0]} items and ${TOTAL[g][1]} species, in the menu and in the pane`, r);
    ok(r.cats.some(c => c[0] === 'ev') && r.none.every(q => q === 0) && !r.without.length && r.events.every(q => q === r.events[0]) && r.four[4][1] === r.events[0], `${g}: each of the ${r.events[0]} events counts once, and without it the number is not full`, r);
    ok(!r.multi.length, `${g}: nothing that needs a second player is counted`, r.multi);
    ok(!r.inChoice.length, `${g}: no event belongs to a choice`, r.inChoice);
    /* the pane: a species that is on no map says where it comes from, in both modes; the count beside a map does not know it */
    p.run(`var tipLines = JSON.parse(readFile('${gen}/data/tips.json'))`); const rows = js(`[false, true].map(full => { setOpt({full}); snapshot0(); const [a, b, count] = species0(), away = a.filter(r => !r.at.length), html = [...a, ...b].map((r, i) => liHtml(r, i)).join(''), out = {n: count.length, away: away.length, mute: away.filter(r => !/^(Evolves from|Hatches from an egg of) \\w/.test(plain(r.sub))).map(r => r.dex), both: a.filter(r => r.at.length && r.sub).map(r => r.dex), nowhere: b.filter(r => r.dex !== 151 && r.dex !== 251 && !r.sub).map(r => r.dex), bad: /undefined|null|NaN/.test(html) || [...html.matchAll(/<x-name>(.*?)<\\/x-name>/g)].some(q => !tipLines[q[1]]), find: away.every(r => fits(r, ['from']))}; setOpt({full: false}); return out; })`);
    ok(rows.every(q => q.away > 25 && !q.mute.length && !q.both.length && !q.nowhere.length && !q.bad && q.find) && rows[0].n === TOTAL[g][1] && rows[1].n === (gen === 'gen1' ? 151 : 251), `${g}: ${rows[0].away} species on no map, each with a line on how to get it; ${rows[1].n} in Full Completion Mode`, rows);
    /* the same from a save: every flag of an event as the game leaves it, all at once */
    const m = F.make(g), t = T[FILE[g]], flags = k => k in t.alt ? t.alt[k][0] : [k]; for (const k of t.n.e) if (k in t.no) F.bit(m, 'e', +t.no[k].slice(1), false); else for (const q of flags(k)) F.bit(m, q[0], +q.slice(1), true);
    F.sign(m.d, m.l); const keys = globalThis.shinxSave.keys(globalThis.shinxSave.read(m.d).saves[0], t), ev = js(`(() => { writeSave(G.game, new Set(${JSON.stringify([...keys])})); const q = four(G.game, checks())[4]; writeSave(G.game, new Set()); return q; })()`);
    ok(ev[0] === ev[1] && ev[1] === r.events[0], `${g}: a save with all of them done gives ${ev.join('/')} events`, ev);
  }
}
/* merged games: each total can be reached, and is no less than that of one game. Whatever was chosen in each game does it, but for Ninetales: with Crystal, where Flareon takes no choice, it has to come from Silver's one Fire Stone */
for (const [gen, games] of [['gen1', ['red', 'blue', 'yellow']], ['gen2', ['gold', 'silver', 'crystal']]]) {
  const p = page(gen); for (const g of games) p.load(g); const r = JSON.parse(p.run(`JSON.stringify((() => { const games = ${JSON.stringify(games)}, sets = [games.slice(0, 2), [games[0], games[2]], games.slice(1), games], bad = [], n = [];
    const ways = g => { const one = master.one[g], alone = master.own[g].filter(i => !one.some(s => s.includes(i))); return [0, 1, 2, 3].map(j => new Set([...alone, ...one.map(s => s[j % s.length])])); };
    for (const l of sets) { const goals = dexGoals(l, false), every = goals.flat(); n.push(goals.length); if (new Set(every).size !== every.length || new Set(every).size !== new Set(l.flatMap(g => master.own[g])).size || l.some(g => dexGoals([g], false).length > goals.length)) bad.push([l, 'goals']);
      let picks = [[]]; for (const g of l) picks = picks.flatMap(q => ways(g).map(s => [...q, s])); const lacks = picks.map(q => goals.filter(o => !o.some(i => q.some(s => s.has(i)))).join('+')), rest = [...new Set(lacks)].filter(Boolean); if (!lacks.includes('') || rest.join() !== (l.includes('silver') && l.includes('crystal') ? '38' : '')) bad.push([l, rest]); }
    return {n, bad}; })())`)); ok(!r.bad.length, `${games.join(', ')} merged: every total can be reached, ${r.n.join(', ')} species`, r.bad.slice(0, 3));
}
/* what can be lost for good with Kenya's mail has its mark, the event, the TM50 and the HP Up: in the text, on the map, in the exported image; and no more once it is done */
const p = page('gen2'), js = c => JSON.parse(p.run(`JSON.stringify(${c})`));
for (const g of ['gold', 'silver', 'crystal']) {
  p.load(g); p.run('setOpt({on: true, hide: false, full: false, all: true}); G.full = undefined; setMode(); writeSave(G.game, new Set());');
  const q = js(`(() => { const m = G.list.find(m => m.n === 'Route 31'), e = m.ev[0], html = () => { cur = m; written = {}; freeze(); renderInfo(m); return $('info').innerHTML; }, sec = h => h.split('data-s="events"')[1].split('</section>')[0];
    const draw = () => { const v = {maps: [m], marks: [], x: 0, y: 0, s: 2, w: m.pw * 2, h: m.ph * 2, o: {}, glow: []}; drawMapOverlay(v, document.createElement('canvas').getContext('2d')); return v.glow.length; };
    const a = html(), ga = draw(), x = JSON.stringify(exportSections(m)), marked = G.list.flatMap(m => markedEvents(m).map(e => m.n)); setKeys({[e.k]: true}); const b = html(), gb = draw(); writeSave(G.game, new Set()); 
    const item = (map, name) => { const m = G.list.find(m => m.n === map), k = m.xk[m.xt.findIndex(i => i[3] === name)], look = () => { cur = m; written = {}; freeze(); renderInfo(m); return /class="miss".*mail is lost/.test($('info').innerHTML.split('data-s="extra"')[1].split('</section>')[0]); }, was = look(); setKeys({[k]: true}); const now = look(); writeSave(G.game, new Set()); return [was, now, JSON.stringify(exportSections(m)).includes('mail is lost')].join(); };
    return {on: sec(a), off: sec(b), ga, gb, x: x.includes('mail is lost'), marked, items: [item('Route 31', 'TM50 Nightmare'), item('Route 35 Goldenrod Gate', 'HP Up')]}; })()`);
  ok(/class="miss".*mail is lost/.test(q.on) && !/class="miss"/.test(q.off) && q.ga - q.gb === 1 && q.items.every(i => i === 'true,false,true') && q.x && q.marked.join() === 'Route 31', `${g}: Kenya's mail, TM50 and HP Up are marked as missable until they are done`, q);
}
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
