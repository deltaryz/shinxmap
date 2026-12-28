// One game at a time: for all twelve games, everything on every map is that game's, and only that game's. versions.js webkit|chromium phone|desktop [shots]
// Expected values are worked out here from the data files and the save lists, not taken from the page's own per-game objects.
const L = require('./lib.js'), {ok} = L, fs = require('fs'), path = require('path'), [eng = 'webkit', dev = 'phone', shots] = process.argv.slice(2);
const {whole} = require('./tables.js'), US = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'}, NAME = {...US, green: 'Green', 'red-jp': 'Red', 'blue-jp': 'Blue', 'yellow-jp': 'Yellow', 'gold-jp': 'Gold', 'silver-jp': 'Silver', 'crystal-jp': 'Crystal'};
(async () => {
  for (const gen of ['gen1', 'gen2']) {
    const s = await L.start(eng, dev === 'phone', 1, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
    const games = gen === 'gen1' ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal'];
    const pick = async g => { await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g); };
    const opts = o => p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o);
    const G4 = gen === 'gen1' ? ['red', 'green', 'blue', 'yellow'] : games;
    for (const g of [...games, ...(gen === 'gen1' ? ['red-jp', 'green', 'blue-jp', 'yellow-jp'] : ['gold-jp', 'silver-jp', 'crystal-jp'])]) {
      const raw = whole(g), jp = !US[g], NAME = !jp ? US : gen === 'gen2' ? {...US, [g]: US[g.slice(0, -3)]} : {red: 'Red', green: 'Green', blue: 'Blue', yellow: 'Yellow', [g]: g === 'green' ? 'Green' : US[g.slice(0, -3)]};
      if (jp) { await p.evaluate(g => { setVersion(g); }, g); await p.waitForFunction(g => kanto.game.game === g, g); } else await pick(g); await opts({on: true, full: true});
      const r = await p.evaluate(([raw, g, NAME, G2]) => {
        const $$ = q => [...document.querySelectorAll('#info ' + q)], bad = [], n = {maps: 0, tables: 0, rows: 0, items: 0, trainers: 0, moves: 0, gifts: 0, goods: 0, trades: 0}, others = Object.values(NAME).filter(x => x !== NAME[g]);
        const dash = s => s.replace('-', '\u2013'), dex = raw.dex, sexless = t => t.replace(/[\u2640\u2642]/g, '').replace(/\s+/g, ' ').trim();
        const nice = q => sexless(({NIDORAN_M: 'Nidoran', NIDORAN_F: 'Nidoran', MR_MIME: 'Mr. Mime', FARFETCHD: "Farfetch'd"})[q] || q.replace(/_/g, ' ').toLowerCase().replace(/(^|[^a-z'])([a-z])/g, (_, a, b) => a + b.toUpperCase()));
        const rows = sec => $$(`[data-s=${sec}] .mon`).filter(e => e.querySelector('i')).map(e => [e.querySelector('input[data-k^=own]').dataset.k.slice(3), e.querySelector('i').textContent, ...[...e.querySelectorAll('small')].map(q => q.textContent)].join());
        const want = l => l.map(e => [dex[e[0]], e[1].toFixed(1) + '%', 'Lv ' + dash(e[2]), 'catch ' + (e[3] === null ? '?' : e[3])].join());
        const same = (m, what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push([m.n, what, JSON.stringify(a).slice(0, 160), JSON.stringify(b).slice(0, 160)]); };
        // every option of the rows of buttons in a section, as [labels, rows]
        const walk = (sec, kinds, seen = []) => { if (!kinds.length) return [[seen.join('/'), rows(sec)]]; const [k, ...rest] = kinds, vals = $$(`[data-s=${sec}] input[data-pick=${k}]`).map(i => i.value); if (!vals.length) return walk(sec, rest, seen); return vals.flatMap(v => { document.querySelector(`#info [data-s=${sec}] input[data-pick=${k}][value="${v}"]`).click(); return walk(sec, rest, [...seen, k + v]); }); };
        for (const [id, m] of Object.entries(raw.maps)) {
          kanto.open(+id); n.maps++; const e = m.e[g], check = (sec, kinds, opts) => { const got = walk(sec, kinds), all = opts.map(l => JSON.stringify(want(l))); n.tables += got.length; n.rows += got.reduce((a, q) => a + q[1].length, 0);
            for (const q of got) if (!all.includes(JSON.stringify(q[1]))) bad.push([m.n, sec + ' ' + q[0], JSON.stringify(q[1]).slice(0, 200)]); for (const [i, w] of all.entries()) if (!got.some(q => JSON.stringify(q[1]) === w)) bad.push([m.n, sec + ' lacks table ' + i, w.slice(0, 200)]); };
          if (!G2) { const f = [m.water && raw.rods.old, m.water && raw.rods.good, e.r.length && e.r].filter(Boolean); same(m, 'sections', ['grass', 'surf', 'fish'].map(q => !!$$(`[data-s=${q}]`).length), [!!e.g[1].length, !!e.s[1].length, !!f.length]); if (e.g[1].length) check('grass', [], [e.g[1]]); if (e.s[1].length) check('surf', [], [e.s[1]]); if (f.length) check('fish', ['rod'], f); same(m, 'rates', $$(':is([data-s=grass], [data-s=surf]) > h3 + .rate').map(q => q.textContent), [e.g, e.s].filter(q => q[1].length && q[0]).map(q => `Rate ${+(q[0] * 100 / 256).toFixed(1)}%`)); }
          else {
            const sw = k => [e[k], e['s' + k]].filter(Boolean); if (sw('g').length) check('grass', ['swarm', 'time'], sw('g').flatMap(q => q.filter(Boolean).map(t => t[1]))); if (sw('s').length) check('surf', ['swarm'], sw('s').map(q => q[1])); if (sw('r').length) check('fish', ['swarm', 'rod', 'time'], sw('r').flat(2)); if (e.tree) check('tree', ['tree'], e.tree); if (e.rock) check('rock', [], [e.rock[0]]); if (e.bug) check('bug', [], [e.bug]);
            same(m, 'sections', ['grass', 'surf', 'fish', 'tree', 'rock', 'bug', 'roam'].map(q => !!$$(`[data-s=${q}]`).length), [e.g || e.sg, e.s || e.ss, e.r || e.sr, e.tree, e.rock, e.bug, e.roam].map(Boolean)); if (e.roam) same(m, 'roamers', $$('[data-s=roam] .mon b').map(q => q.textContent), e.roam);
          }
          const at = q => $$(q).map(b => b.dataset.at), items = m.vi.filter(i => i[2] !== 'NO_ITEM'); same(m, 'items', at('[data-s=items] [data-at]'), items.map(i => i[0] + ',' + i[1])); same(m, 'hidden items', at('[data-s=hidden] [data-at]'), m.hi.map(i => i[0] + ',' + i[1])); n.items += items.length + m.hi.length;
          const party = l => l.map(q => [sexless(q[0]), 'L' + q[1], ...q[2]].join()), shown = $$('[data-s=trainers] .tr').map(a => [...a.querySelectorAll('[data-party], .pk')].filter(q => q.matches('[data-party]') || !q.closest('[data-party]')).length && [...(a.querySelector('[data-party]') ? a.querySelectorAll('[data-party]') : [a])].map(d => [...d.querySelectorAll('.pk')].map(q => [sexless(q.querySelector('b').textContent), /L\d+/.exec(q.textContent)[0], ...[...q.querySelectorAll('li')].map(z => z.textContent)].join())));
          const teams = m.tr.filter((t, i) => !m.tr.slice(0, i).some(q => q.k === t.k && !(t.s && q.s) && JSON.stringify([q.p, q.re]) === JSON.stringify([t.p, t.re]))) /* one battle on several tiles is one trainer (delta) */.map(t => [party(t.p || []), ...(t.re || []).map(q => party(q.p))]); same(m, 'trainer teams', shown.map(q => q || [[]]), teams); n.trainers += teams.length; n.moves += teams.flat(2).length;
          const here = l => (l || []).filter(q => !q.v || q.v === g), pm = here(m.pm); same(m, 'gift and overworld Pokemon', $$('.won > span[id], [data-s=gifts] .mon1, [data-s=overworld] .mon1, [data-s=overworld] .trap').map(q => sexless(q.querySelector('[data-at]').textContent) + '@' + q.querySelector('[data-at]').dataset.at).sort(), pm.map(q => `${nice(q.n)} L${q.l}@${q.x},${q.y}`).sort()); n.gifts += pm.length;
          const sh = here(m.sh); same(m, 'shops', $$('.shop').map(q => [q.querySelector('button').textContent, ...[...q.querySelectorAll('li>span')].map(z => z.textContent)].join('|')), sh.map(q => [q.t, ...q.l.map(z => q.c ? `${z[1]} ${q.c}` : `\u00a5${z[1]}`)].join('|'))); same(m, 'prizes', $$('.shop .dex input[data-k^=own]').map(q => +q.dataset.k.slice(3)), sh.flatMap(q => q.l.filter(z => z[2]).map(z => dex[z[0]]))); n.goods += sh.reduce((a, q) => a + q.l.length, 0); n.trades += (m.td || []).length; same(m, 'trades', $$('[data-s=trades] .swap').length, (m.td || []).length);
          /* Blue the person: the event on Cinnabar Island */ const text = document.querySelector('#info').innerText.replace(/(?:Blue|Red|Yellow|Gold|Silver|Crystal)(?:'s House| Leaf| Teeth| Card| Scale| Wing| Apricorn| Berry|berry| Bottle)/gi, '').replace(/Blue talked to|Blue is in Viridian Gym/g, ''), names = m.tr.map(t => (t.c || '') + ' ' + (t.n || '')).join(' ') + raw.maps[id].m.flatMap(k => k.d.map(d => raw.maps[d[0]].n)).join(' ');
          for (const o of others) if (new RegExp(`\\b${o}\\b`).test(text) && !names.includes(o)) bad.push([m.n, 'names another game', o]); if (/\b(?:Red|Gold) and (?:Blue|Silver)\b/.test(text)) bad.push([m.n, 'names two games']); if (document.querySelector('#info [data-ver], #info .vh')) bad.push([m.n, 'version column']);
          if (bad.length > 5) break;
        }
        return {n, bad};
      }, [raw, g, NAME, gen === 'gen2']);
      ok(!r.bad.length && r.n.maps === Object.keys(raw.maps).length, `${NAME[g]}${jp ? ' (JP)' : ''}: every table, team, item, gift, trade and shop is that game's`, r.bad.length ? r.bad : r.n);
    }
    await p.evaluate(g => { setVersion(g); }, games[0]); await p.waitForFunction(g => kanto.game.game === g, games[0]);
    // the button row
    for (const width of dev === 'phone' ? [375, 320, 500, 812] : [1280, 800]) {
      await p.setViewportSize({width, height: width > 700 ? 600 : 629}); await p.waitForTimeout(120);
      const b = await p.evaluate(() => ({l: [...document.querySelectorAll('#menuBtn,#ver button,#pal button')].map(b => { const r = b.getBoundingClientRect(); return [b.innerText.trim(), Math.round(r.left), Math.round(r.right), Math.round(r.top), b.scrollWidth > b.clientWidth]; }), w: innerWidth}));
      ok(b.l.length === 5 + G4.length && b.l.every((q, i) => q[1] >= 0 && q[2] <= b.w && !q[4] && q[3] === b.l[0][3] || i && Math.abs(q[3] - b.l[0][3]) < 3 && q[2] <= b.w && !q[4]) && b.l.every((q, i) => !i || q[1] >= b.l[i - 1][2] - 1), `${width} px: menu, ${G4.length} games and four colors in one row`, b.l.map(q => q[0] + ' ' + (q[2] - q[1])).join(', '));
      ok(b.l.slice(1, 1 + G4.length).map(q => q[0]).join() === (width < 700 ? G4.map(g => NAME[g][0]) : G4.map(g => NAME[g])).join(), width < 700 ? 'one letter each' : 'full names'); if (shots) await s.shot(`versions_${eng}_${gen}_${width}`);
    }
    await p.setViewportSize(dev === 'phone' ? {width: 375, height: 629} : {width: 1280, height: 800});
    // changing the version keeps the map, the place, the zoom and the section
    await pick(games[0]); const place = gen === 'gen1' ? 'Route 25' : 'Route 32';
    const a = await p.evaluate(async n => { const m = kanto.game.list.find(m => m.n === n); kanto.open(m.id); await new Promise(f => setTimeout(f, 100)); const v = kanto.local; v.center(300, 200, 2); const t = document.querySelector('#info [data-s=trainers]'); const S = kanto.scroller(); S.scrollTop += t.getBoundingClientRect().top - S.getBoundingClientRect().top + 30; return [v.x, v.y, v.s, 30]; }, place);
    for (const g of [games[1], games[2], games[0]]) { await pick(g); await p.waitForTimeout(100); const b = await p.evaluate(() => { const v = kanto.local, S = kanto.scroller(), t = document.querySelector('#info [data-s=trainers]'); return [kanto.current.n, [v.x, v.y, v.s, S.getBoundingClientRect().top - t.getBoundingClientRect().top].map(q => Math.round(q))]; }); ok(b[0] === place && b[1].every((q, i) => Math.abs(q - a[i]) <= 1), `${place} stays open in ${NAME[g]}, same place, zoom and section`, b); }
    // what 2.3.0 stored: the file in `ver`, the game in the options, the trainer ID by file
    for (const [ver, chosen, want] of gen === 'gen1' ? [['rb', {rb: 'blue'}, 'blue'], ['rb', {}, 'red'], ['y', {rb: 'blue'}, 'yellow'], [null, {}, 'red'], [null, {rb: 'blue'}, 'blue']] : [['gs', {gs: 'silver'}, 'silver'], ['gs', {}, 'gold'], ['c', {gs: 'silver'}, 'crystal'], [null, {}, 'gold'], [null, {gs: 'silver'}, 'silver']]) {
      await p.evaluate(([k, ver, pick]) => { localStorage.clear(); localStorage.setItem(k === 'gen2.ver' ? 'kanto.ver' : 'gen2.ver', k === 'gen2.ver' ? 'rb' : 'gs'); if (ver) localStorage.setItem(k, ver); localStorage.setItem('shinxmap.v1.options', JSON.stringify({on: true, pick, id: {gs: 777, c: 888}})); localStorage.setItem('shinxmap.v1.save.' + (pick.rb || pick.gs || 'yellow'), '{"k":["own16","seen16"]}'); }, [gen === 'gen1' ? 'kanto.ver' : 'gen2.ver', ver, chosen]); await p.goto('about:blank'); await p.goto(s.url + (ver === 'gs' ? '#route-32' : '')); await p.waitForFunction(() => window.kanto && kanto.game);
      const q = await p.evaluate(() => [kanto.game.game, document.querySelector('#ver [aria-pressed=true]').dataset.v, kanto.myId(), kanto.current && kanto.current.n]); ok(q[0] === want && q[1] === want && (gen === 'gen1' || q[2] === (ver === 'c' ? 888 : 777)) && (ver !== 'gs' || q[3] === 'Route 32'), `stored ${ver} ${JSON.stringify(chosen)} opens ${NAME[want]}`, q);
    }
    ok(s.sent.filter(q => /data\//.test(q[0])).length > 0 && !s.errors.length && !s.external.length, 'no script errors, nothing external', s.errors.slice(0, 3)); await s.end();
  }
  L.done();
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
