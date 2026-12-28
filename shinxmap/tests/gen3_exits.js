// FireRed and LeafGreen without a browser: every exit, every place and every line of the page's own data and code. What the ROM says about them: gen3_rom.py
// node tests/gen3_exits.js [REPORT.txt]      REPORT.txt: every exit without a way back, with its reason
const fs = require('fs'), {page} = require('./page.js'), {ok, done} = require('./lib_ok.js'), p = page('gen3/frlg'), {run} = p, get = q => JSON.parse(run(`JSON.stringify(${q})`));
/* some exits are there in one of the two states of a map only (gen3_states.js): each map in the state that has them all, which is the second, but for the current on Seafoam Islands B3F */
{ const maps = JSON.parse(fs.readFileSync(require('path').join(process.env.SITE || __dirname + '/../site', 'gen3/frlg/data/frlg.json'))).maps; p.kept.set('shinxmap.v1.alt.frlg', JSON.stringify(Object.fromEntries(Object.values(maps).filter(m => m.alt).map(m => [m.c, m.m.some(k => k.on === 0) ? 0 : 1])))); }
run(`G = only(prepare(JSON.parse(readFile('gen3/frlg/data/frlg.json'))), 'firered'); setMode(); opts.inside = true; layRegion(true)`);
const M = new Map(get('G.list.map(m => ({id: m.id, c: m.c, n: m.n, w: m.w, h: m.h, out: m.out, up: m.up, m: m.m, at: m.rx === undefined ? null : m.part ? [m.part.rx / 16, m.part.ry / 16, m.part.w, m.part.h] : [m.rx / 16, m.ry / 16, m.w, m.h], slug: slug(m), where: whereIs(m.id)}))').map(m => [m.id, m])), all = [...M.values()], by = c => all.find(m => m.c === c);
const exits = all.flatMap(m => m.m.map(k => ({m, k}))), kinds = {}; for (const {k} of exits) kinds[k.k] = (kinds[k.k] || 0) + 1; const ROOMS = all.filter(m => !m.at);
ok(all.length === 415 && all.filter(m => m.out).length === 71, '415 maps, 71 of them outdoors'); console.log('     ' + exits.length + ' exits: ' + JSON.stringify(kinds));

/* what an exit has to be */
const inside = (m, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.w && y < m.h;
const odd = exits.filter(({m, k}) => !['warp', 'lift', 'hole', 'script', 'edge'].includes(k.k) || !k.d.length || new Set(k.d.map(d => d[0])).size !== k.d.length || k.c.some(c => !inside(m, ...c)) || k.d.some(([t, x, y]) => !M.has(t) || !inside(M.get(t), x, y)) || !k.c.length && !k.n || k.k === 'edge' && !'NESW'.includes(k.dir));
ok(!odd.length, 'each starts and ends on a tile of a map', odd.slice(0, 5).map(q => q.m.n));
const twice = all.filter(m => { const l = m.m.flatMap(k => k.c.map(c => c.join())); return new Set(l).size !== l.length; }); ok(!twice.length, 'no tile has two exits', twice.map(m => m.n));

/* the way back: a door goes back to the door it came from. Else a reason */
const REASON = [[({k}) => k.k === 'hole', 'a fall'], [({k}) => k.k === 'script', 'a script: ' ], [({m}) => ['BRUNOS', 'AGATHAS', 'LANCES'].some(n => m.c.includes(n)) || /LORELEIS_ROOM|INDIGO_PLATEAU_POKEMON_CENTER_1F/.test(m.c), 'the door shuts behind the player'],  [({m}) => m.c === 'POKEMON_LEAGUE_CHAMPIONS_ROOM', 'the way out is only through the credits'], [({m}) => /LOST_CAVE/.test(m.c), 'a maze: other doors lead back'], [({m}) => m.c === 'TRAINER_TOWER_ROOF', 'the elevator only goes down to the lobby']];
const report = [], none = []; let pairs = 0;
for (const q of exits) for (const [t, x, y] of q.k.d) {
  const o = M.get(t), back = o.m.some(k => k.d.some(d => d[0] === q.m.id) && k.c.some(c => Math.abs(c[0] - x) + Math.abs(c[1] - y) <= 1)); if (back) { pairs++; continue; }
  const why = REASON.find(r => r[0](q)); const l = `${q.m.n} ${JSON.stringify(q.k.c)} ${q.k.k} to ${o.n} ${x},${y}`; if (why) report.push(`${l}: ${why[1]}${q.k.k === 'script' ? q.k.n : ''}`); else none.push(l);
}
ok(!none.length, `${pairs} ways have a way back at their end, ${report.length} others a reason`, none); if (process.argv[2]) fs.writeFileSync(process.argv[2], report.join('\n') + '\n');
const edges = exits.filter(q => q.k.k === 'edge'), lone = edges.filter(({m, k}) => { const [t, x, y] = k.d[0]; return !M.get(t).m.some(q => q.k === 'edge' && q.d[0][0] === m.id && q.c[0].join() === [x, y].join() && q.d[0].slice(1).join() === k.c[0].join()); }); ok(!lone.length, `${edges.length} map edges, each the same crossing from both sides`, lone.map(q => q.m.n));

/* from Pallet Town, by the exits alone */
const seen = new Set([by('PALLET_TOWN').id]), todo = [...seen]; while (todo.length) for (const k of M.get(todo.pop()).m) for (const [t] of k.d) if (!seen.has(t)) { seen.add(t); todo.push(t); }
ok(seen.size === all.length, 'from Pallet Town every map can be reached', all.filter(m => !seen.has(m.id)).map(m => m.n)); { const dead = all.filter(m => { const s = new Set([m.id]), l = [m.id]; while (l.length) for (const k of M.get(l.pop()).m) for (const [t] of k.d) if (!s.has(t)) { s.add(t); l.push(t); } return !s.has(by('PALLET_TOWN').id); }); ok(!dead.length, '  and from every map there is a way back to it', dead.map(m => m.n)); }
const lift = exits.filter(q => q.k.k === 'lift').map(q => `${q.m.n}: ${q.k.d.length}`).sort(); ok(lift.join() === 'Celadon Mart Elevator: 5,Rocket Hideout Elevator: 3,Silph Co Elevator: 11,Trainer Tower Elevator: 1', 'the four elevators and their floors', lift);
const ferry = c => (by(c).m.find(k => k.n === 'Seagallop Ferry') || {d: []}).d.length; ok(ferry('VERMILION_CITY') === 9 && ferry('ONE_ISLAND_HARBOR') === 7 && ferry('NAVEL_ROCK_HARBOR') === 1, 'the ferry: nine places from Vermilion City, seven from an island, one from an event island');

/* places, frames, names */
const box = m => m.at, near = (a, b, g) => a[0] < b[0] + b[2] + g && b[0] < a[0] + a[2] + g && a[1] < b[1] + b[3] + g && b[1] < a[1] + a[3] + g, inn = all.filter(m => !m.out && m.at), out = all.filter(m => m.out), frames = get('G.frames.map(f => f.map(n => n / 16))'), clash = [];
for (const [i, a] of inn.entries()) { for (const b of [...inn.slice(i + 1), ...out]) if (near(box(a), box(b), 2)) clash.push([a.n, b.n]); }
for (let i = 0; i < out.length; i++) for (const b of out.slice(i + 1)) if (near(box(out[i]), box(b), 0)) clash.push([out[i].n, b.n]);
ok(!clash.length, `nothing overlaps, and two tiles lie between any two of the ${inn.length} interiors and between them and the ${out.length} outdoor maps`, clash.slice(0, 5)); ok(ROOMS.map(m => m.n).sort().join() === 'Colosseum 2P,Colosseum 4P,Trade Center,Union Room', '  only the rooms of the Cable Club have no place', ROOMS.map(m => m.n));
const holds = (f, b) => b[0] >= f[0] && b[1] >= f[1] && b[0] + b[2] <= f[0] + f[2] && b[1] + b[3] <= f[1] + f[3], stray = frames.filter((f, i) => inn.concat(out).some(m => near(f, box(m), 2) && !holds(f, box(m))) || frames.some((g, j) => j !== i && near(f, g, 2)) || inn.filter(m => holds(f, box(m))).length < 2); ok(!stray.length, `${frames.length} frames, each two tiles from everything else`, stray);
const side = m => m.at[0] >= 426, parent = m => M.get(m.up[0]), far = inn.filter(m => side(m) !== side(parent(m))); ok(!far.length, 'interiors of the Sevii Islands stand with the Sevii Islands, those of Kanto in Kanto', far.map(m => m.n));
ok(new Set(all.map(m => m.n)).size === 415 && new Set(all.map(m => m.slug)).size === 415, 'each map has a name and a link of its own'); const long = all.filter(m => /[_]|undefined|\s\s/.test(m.n)); ok(!long.length, '  written out', long.map(m => m.n)); ok(all.filter(m => !m.out && !m.where).length === 3, 'each interior says where it is; for the rooms of the Cable Club the page does', all.filter(m => !m.out && !m.where).map(m => m.n));

/* the list and the lines, by the page's code */
const rows = get('menuRows().map(r => [r.m.c, r.name, r.text])'); ok(rows.length === 415 && rows.filter(r => r[2].includes('silph')).length === 12 && rows.filter(r => /in every/.test(r[2])).length >= 3, 'the list has every map, and "silph" finds twelve', [rows.length, rows.filter(r => r[2].includes('silph')).length, rows.filter(r => /in every/.test(r[2])).length]);
run('Object.assign(region, {x: region.X0, y: region.Y0, s: 1, d: 1, w: region.W, h: region.H})'); const lines = run('linesOf().length'), len = get('linesOf().map(l => Math.hypot(l[0] - l[2], l[1] - l[3]) / 16)'); run('opts.lines = true; drawInside(region, region.ctx)'); const drawn = run('G.near.length');
ok(run('G.lines.length') === lines && drawn > 300 && lines - drawn === 24, `${lines} lines, ${drawn} of them always there`, [lines, drawn]);
{ const q = get('G.near.map(l => Math.hypot(l[0] - l[2], l[1] - l[3]) / 16)').sort((a, b) => a - b); console.log(`     length in tiles: half of them under ${q[q.length >> 1].toFixed(1)}, mean ${(q.reduce((a, b) => a + b) / q.length).toFixed(1)}, longest ${q[q.length - 1].toFixed(0)}`); }

/* a tap on every exit goes where it says: the page's own hit test on the open map, then follow() */
let miss = []; run('$("chooser").hidden = true');
for (const {m, k} of exits) { if (!k.c.length) continue; const i = m.m.indexOf(k); p.box({q: [m.id, i]}); const r = get(`(() => { openMap(q[0], null, true); const v = local, k = cur.m[q[1]]; Object.assign(v, {x: 0, y: 0, s: 4, w: 1e6, h: 1e6}); const [x, y] = v.markPos(k), h = v.hit(x, y, false); if (!h || h.mark !== k) return 'other'; if (k.d.length > 1) return 'chooser'; follow(k, false); return [cur.id, stack.length]; })()`); if (r === 'other' || Array.isArray(r) && (r[0] !== k.d[0][0] || r[0] !== m.id && r[1] !== 1)) miss.push([m.n, k.c, r]); }
ok(!miss.length, 'a tap on each exit goes to its map', miss.slice(0, 5));
/* and on the overworld with the interiors shown, with a mouse */
miss = []; run('hideSheet(); layRegion(true)'); for (const {m, k} of exits) { if (!k.c.length || !m.at) continue; p.box({q: [m.id, m.m.indexOf(k)]}); const r = run(`(() => { const v = region, k = G.maps[q[0]].m[q[1]]; Object.assign(v, {x: G.maps[q[0]].rx - 200, y: G.maps[q[0]].ry - 200, s: 2, d: 1, w: 1e5, h: 1e5}); const h = v.hit(...v.markPos(k), false); return h && h.mark === k; })()`); if (!r) miss.push([m.n, k.c, k.k]); }
ok(!miss.length, 'and a click on the overworld finds each of them too', miss.slice(0, 8));
done();
