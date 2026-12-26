// 100% in one save: with Full Completion Mode off, every way to choose and everything reachable ticked, every number is full in all six games, events included.
// 100% there is, in delta's words, "everything that can be done in a single save without any multiplayer or newgaming".
// Plain Node, no browser: complete.js. What a player can reach: full_reach.py (species, items, choices), mechanics_check.py and notes/events.md (events).
const {page} = require('./page.js'), F = require('./save_fixtures.js'), fs = require('fs'), path = require('path');
require('../site/shared/sav.js'); const T = JSON.parse(fs.readFileSync(path.join(__dirname, '../site/shared/saves.json')));
let fails = 0; const ok = (q, what, more) => { if (!q) fails++; console.log(q ? 'PASS' : 'FAIL', what, q ? '' : JSON.stringify(more).slice(0, 900)); };
const FILE = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};
for (const [gen, games] of [['gen1', ['red', 'blue', 'yellow']], ['gen2', ['gold', 'silver', 'crystal']]]) {
  const p = page(gen), js = c => JSON.parse(p.run(`JSON.stringify(${c})`));
  for (const g of games) {
    p.load(g); p.run('setOpt({on: true, hide: false, full: false, all: true}); G.full = undefined; setMode();');
    /* every goal by itself: what is on the maps, in the menu's lists and in the dex, without what a choice shuts out and what needs a second cartridge */
    const r = js(`(() => {
      const n = info[G.key].n, ch = G.ch, never = new Set(G.nv || []), option = o => [...o.k, ...o.d.flatMap(i => ['seen' + i, 'own' + i])], chosen = new Set(ch.flatMap(c => c.o.flatMap(option)));
      const base = new Set([...n.i.flatMap(k => k.split('|')), ...n.t, ...n.e, ...master.sp[G.game].flatMap(i => ['seen' + i, 'own' + i]), ...G.list.flatMap(placed)].filter(k => !chosen.has(k) && !never.has(k)));
      const picks = ch.reduce((l, c) => l.flatMap(q => c.o.map(o => [...q, o])), [[]]), bad = [], full = q => q[0] === q[1] && q[1] > 0;
      const look = () => { reread(); return {four: four(G.game, checks()), cats: CATS().map(id => { const c = category(id); return [id, ...tallyOf(c.count, id === 'mon')]; }), maps: G.list.map(m => [m.n, ...tally(m)]).filter(q => q[1] !== q[2])}; };
      for (const q of picks) { writeSave(G.game, new Set([...base, ...q.flatMap(option)])); const s = look(); if (!s.four.every(full) || !s.cats.every(c => full(c.slice(1))) || s.maps.length) bad.push([q.map(o => o.n), s.four, s.cats, s.maps.slice(0, 3)]); if (G.list.some(m => m.ev.some(e => fateOf(e.k)))) bad.push([q.map(o => o.n), 'an event is blocked or missed']); }
      const last = look(), multi = [...n.i.flatMap(k => k.split('|')), ...n.t, ...n.e, ...G.list.flatMap(placed)].filter(k => never.has(k)), without = n.e.map(k => { const s = new Set(checks()); s.delete(k); const was = checks(); writeSave(G.game, s); const t = four(G.game, checks())[4]; writeSave(G.game, was); return [k, t[0] === t[1] - 1 || altOn(k, was)]; }).filter(q => !q[1]);
      writeSave(G.game, new Set()); const none = look(); return {picks: picks.length, bad, four: last.four, cats: last.cats, none: none.four.map(q => q[0]), without, events: [n.e.length, new Set(n.e).size, G.list.reduce((a, m) => a + m.ev.length, 0)], multi, inChoice: n.e.filter(k => chosen.has(k))}; })()`);
    ok(!r.bad.length, `${g}: ${r.picks} ways to choose, each 100%: ${r.four.map(q => q.join('/')).join(', ')} (items, trainers, seen, caught, events)`, r.bad.slice(0, 2));
    ok(r.cats.some(c => c[0] === 'ev') && r.none.every(q => q === 0) && !r.without.length && r.events.every(q => q === r.events[0]) && r.four[4][1] === r.events[0], `${g}: each of the ${r.events[0]} events counts once, and without it the number is not full`, r);
    ok(!r.multi.length, `${g}: nothing that needs a second player is counted`, r.multi);
    ok(!r.inChoice.length, `${g}: no event belongs to a choice`, r.inChoice);
    /* the same from a save: every flag of an event as the game leaves it, all at once */
    const m = F.make(g), t = T[FILE[g]], flags = k => k in t.alt ? t.alt[k][0] : [k]; for (const k of t.n.e) if (k in t.no) F.bit(m, 'e', +t.no[k].slice(1), false); else for (const q of flags(k)) F.bit(m, q[0], +q.slice(1), true);
    F.sign(m.d, m.l); const keys = globalThis.shinxSave.keys(globalThis.shinxSave.read(m.d).saves[0], t), ev = js(`(() => { writeSave(G.game, new Set(${JSON.stringify([...keys])})); const q = four(G.game, checks())[4]; writeSave(G.game, new Set()); return q; })()`);
    ok(ev[0] === ev[1] && ev[1] === r.events[0], `${g}: a save with all of them done gives ${ev.join('/')} events`, ev);
  }
}
/* the one event that can be lost for good has its mark: in the text, on the map, in the exported image; and no more once it is done */
const p = page('gen2'), js = c => JSON.parse(p.run(`JSON.stringify(${c})`));
for (const g of ['gold', 'silver', 'crystal']) {
  p.load(g); p.run('setOpt({on: true, hide: false, full: false, all: true}); G.full = undefined; setMode(); writeSave(G.game, new Set());');
  const q = js(`(() => { const m = G.list.find(m => m.n === 'Route 31'), e = m.ev[0], html = () => { cur = m; written = {}; freeze(); renderInfo(m); return $('info').innerHTML; }, sec = h => h.split('data-s="events"')[1].split('</section>')[0];
    const draw = () => { const v = {maps: [m], marks: [], x: 0, y: 0, s: 2, w: m.pw * 2, h: m.ph * 2, o: {}, glow: []}; drawMapOverlay(v, document.createElement('canvas').getContext('2d')); return v.glow.length; };
    const a = html(), ga = draw(), x = JSON.stringify(exportSections(m)), marked = G.list.flatMap(m => markedEvents(m).map(e => m.n)); setKeys({[e.k]: true}); const b = html(), gb = draw(); writeSave(G.game, new Set()); return {on: sec(a), off: sec(b), legend: [/missable/.test(a), /missable/.test(b)], ga, gb, x: x.includes('mail is lost'), marked}; })()`);
  ok(/class="miss".*mail is lost/.test(q.on) && !/class="miss"/.test(q.off) && q.legend.join() === 'true,false' && q.ga === 1 && q.gb === 0 && q.x && q.marked.join() === 'Route 31', `${g}: Kenya's mail is marked as missable until it is delivered`, q);
}
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
