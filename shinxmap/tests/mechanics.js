// Locks, events, obstacles, services, prerequisites: places, links between map and text, checkboxes, totals, the order of the text, saves. Plain Node, no browser: mechanics.js
// The lists themselves are compared with the ROMs in mechanics_check.py.
const {page} = require('./page.js'), F = require('./save_fixtures.js'), fs = require('fs'), path = require('path');
require('../site/shared/sav.js'); const T = JSON.parse(fs.readFileSync(path.join(__dirname, '../site/shared/saves.json')));
let fails = 0; const ok = (q, what, more) => { if (!q) fails++; console.log(q ? 'PASS' : 'FAIL', what, q ? '' : JSON.stringify(more).slice(0, 600)); };
const LOCKS = {red: 71, blue: 71, yellow: 70, gold: 31, silver: 31, crystal: 36}, EVENTS = {red: 8, blue: 8, yellow: 9, gold: 29, silver: 29, crystal: 29}, FILE = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};
const ORDER = ['pre', 'events', 'bug', 'grass', 'surf', 'fish', 'tree', 'rock', 'roam', 'items', 'hidden', 'trainers', 'locks', 'obstacles', 'service', 'shops', 'trades', 'gifts', 'overworld', 'extra', 'fruit', 'week', 'ways'];
const HELP = `
  var html = m => { cur = m; written = {}; freeze(); renderInfo(m); return $('info').innerHTML; };
  var at = n => G.list.find(m => m.n === n); var reset = (k = []) => { writeSave(G.game, new Set(k)); };
  var sums = () => G.list.reduce((a, m) => { const t = tally(m); return [a[0] + t[0], a[1] + t[1]]; }, [0, 0]);`;
for (const [gen, games] of [['gen1', ['red', 'blue', 'yellow']], ['gen2', ['gold', 'silver', 'crystal']]]) {
  const p = page(gen), run = c => p.run(c), js = c => JSON.parse(run(`JSON.stringify(${c})`)); run(HELP);
  for (const g of games) {
    p.load(g); run('setOpt({on: true, hide: false, full: false, all: true}); G.full = undefined; setMode(); reset(); ats = {}');
    const n = js('[G.list.reduce((a, m) => a + m.lk.length, 0), G.list.reduce((a, m) => a + m.ev.length, 0)]'); ok(n[0] === LOCKS[g] && n[1] === EVENTS[g], `${g}: ${n[0]} locks, ${n[1]} events`, n);
    /* every map, written as the page writes it */
    const bad = js(`(() => { const bad = [], order = ${JSON.stringify(ORDER)}; for (const m of G.list) {
      const h = html(m), secs = [...h.matchAll(/data-s="(\\w+)"/g)].map(q => order.indexOf(q[1])); if (secs.includes(-1) || secs.some((q, i) => i && q < secs[i - 1])) bad.push([m.n, 'order', secs]);
      const rows = [...m.lk.map((l, i) => ['l' + i, cellsOf(l.b), l.k, l.t]), ...m.ev.map((e, i) => ['q' + i, [e.at], e.k, e.t]), ...m.ob.map((o, i) => ['o' + i, cellsOf(boxOf(o)), undefined, obName(o)]), ...m.sv.map((s, i) => ['v' + i, s.c, undefined, s.t])];
      for (const [id, cells, k, name] of rows) {
        const b = h.split('<button').filter(q => q.includes('id="' + id + '"')); if (b.length !== 1) { bad.push([m.n, id, 'buttons', b.length]); continue; }
        const to = /data-at="(\\d+),(\\d+)"/.exec(b[0]).slice(1).map(Number); if (!cells.some(c => c[0] === to[0] && c[1] === to[1])) bad.push([m.n, id, 'leads to', to]);
        if (cells.some(c => c[0] < 0 || c[1] < 0 || c[0] >= m.w * 2 || c[1] >= m.h * 2)) bad.push([m.n, id, 'outside the map']);
        for (const [x, y] of cells) { const e = entries(m).find(q => q.x === x && q.y === y && q.el === id); if (!e || !e.label.includes(name)) bad.push([m.n, id, 'cannot be clicked', x, y]); if (!partsAt(m, [[x, y]]).some(q => q[0].includes(name))) bad.push([m.n, id, 'no tooltip', x, y]); }
        if ((h.includes('data-k="' + k + '"')) !== !!k) bad.push([m.n, id, 'checkbox', k]);
      }
      if (/undefined|NaN|\\[object/.test(h.replace(/data-k="[^"]*"/g, ''))) bad.push([m.n, 'text', /.{30}(undefined|NaN|\\[object).{30}/.exec(h)[0]]);
      if (/<h3>Healer|After a phone call/.test(h)) bad.push([m.n, 'old text']);
    } return bad.slice(0, 5); })()`); ok(!bad.length, `${g}: every map: sections in order, each thing with one button to its place and back`, bad);
    /* the line around what was clicked: all tiles of a door */
    const box = js(`(() => { const bad = []; for (const m of G.list) { cur = m; local.maps = [m]; for (const l of m.lk) for (const [x, y] of cellsOf(l.b)) { const first = entries(m).find(q => q.x === x && q.y === y); if (first.b !== l.b) continue; pick(x, y); const q = local.picked; if ([q.x0, q.y0, q.x1 - q.x0 + 1, q.y1 - q.y0 + 1].join() !== l.b.join() || !pickedBox(local)) bad.push([m.n, l.t, x, y, q]); } } return bad.slice(0, 4); })()`); ok(!box.length, `${g}: a click on any tile of a lock marks the whole of it`, box);
    const hover = js(`(() => { const bad = []; for (const m of G.list) { local.maps = [m]; local.x = local.y = 0; local.s = 2; local.marks = []; for (const l of m.lk) for (const [x, y] of cellsOf(l.b)) { const h = local.pick((x + .5) * 32, (y + .5) * 32); if (!h || !h.mark && (h.x !== x || h.y !== y) || !h.label.includes(l.t)) bad.push([m.n, l.t, x, y, h && h.label]); } } return bad.slice(0, 4); })()`); ok(!hover.length, `${g}: the mouse finds every tile of a lock`, hover);
    /* totals */
    const all = js(`(() => { reset(); const a = sums(), ev = G.list.reduce((n, m) => n + m.ev.length, 0), rest = G.list.reduce((n, m) => n + things(m).length + fights(m).length + mine(m).length, 0); const only = new Set(G.list.flatMap(m => m.ev.map(e => e.k)));
      const known = new Set([...G.list.flatMap(m => placed(m)), ...only]), locks = [...new Set(G.list.flatMap(m => m.lk.map(l => l.k)))].filter(k => k && !known.has(k)); reset(locks); const b = sums(), f = kanto.four(); reset([...only]); return {a, ev, rest, locks: locks.length, b, f, ticked: sums(), five: kanto.four()}; })()`);
    ok(all.a[1] === all.rest + all.ev && all.a[0] === 0, `${g}: events count on the maps, ${all.ev} of ${all.a[1]}`, all); ok(all.locks > 5 && all.b[0] === 0 && all.f.every(q => q[0] === 0), `${g}: ${all.locks} ticked locks change no total`, all);
    ok(all.five[4][0] === EVENTS[g] && all.five[4][1] === EVENTS[g] && all.ticked[0] >= EVENTS[g], `${g}: all events ticked: ${all.five[4].join('/')} in the menu`, all);
    const pane = js(`(() => { reset([G.list.flatMap(m => m.ev)[0].k]); snapshot0(); const c = category('ev'), l = c.groups(), rows = l.flatMap(q => q[1]); return {cats: CATS(), n: tallyOf(c.count), rows: rows.length, bad: rows.filter(r => r.at.length !== 1 || !r.sub || !r.at[0].el || !entries(r.at[0].m).some(e => e.el === r.at[0].el && e.k === r.k)).length, html: liHtml(rows[0], 0), miss: (opts.f = 'miss', parts(c).map(f => f()).join('').split('<li').length - 1), have: (opts.f = 'have', parts(c).map(f => f()).join('').split('<li').length - 1)}; })()`);
    ok(pane.cats.includes('ev') && pane.n[0] === 1 && pane.n[1] === EVENTS[g] && pane.rows === EVENTS[g] && !pane.bad && /<small>/.test(pane.html) && pane.miss === EVENTS[g] - 1 && pane.have === 1, `${g}: Events in the completion pane, with the line below, a place each, and the filter`, pane);
    ok(js(`(() => { opts.f = null; $('cFind').value = ${JSON.stringify(gen === 'gen1' ? 'parcel' : 'kabuto puzzle')}; const n = parts(category('ev')).map(f => f()).join('').split('<li').length - 1; $('cFind').value = ''; return n; })()`) === 1, `${g}: the search box finds an event`);
    /* an item and its doors are one checkbox */
    const key = gen === 'gen1' ? ['Silph Co 5F', 'Card Key', 'Silph Co 11F'] : ['Goldenrod Underground Warehouse', 'Card Key', 'Radio Tower 3F'];
    const same = js(`(() => { const [a, name, b] = ${JSON.stringify(key)}, m = at(a), l = at(b).lk.find(l => l.t === name), k = [...m.vi.map((i, n) => [itemName(i[2]), m.vk[n]]), ...m.xt.map((i, n) => [itemName(i[3]), m.xk[n]])].find(q => q[0] === name)[1]; reset(); const off = has(l.k); setKeys({[k]: true}); const on = /checked/.test(html(at(b)).split('data-k="' + l.k + '"')[1].split('>')[0]); setKeys({[l.k]: false}); return [k === l.k, off, on, has(k)]; })()`); ok(same.join() === 'true,false,true,false', `${g}: the Card Key and its doors are one tick`, same);
    /* several ways to open one lock */
    const alt = js(`(() => { const out = {}; for (const [k, l] of Object.entries(G.alt)) { reset(l[0].slice(1)); const a = has(k); reset(l[0]); out[k] = [a, has(k), implied(k), checks().has(k)]; } return out; })()`); ok(Object.values(alt).length > 0 && Object.values(alt).every(q => q.join() === 'false,true,true,false'), `${g}: ${Object.keys(alt).length} locks and events follow what they are made of`, alt);
    const shut = js(`(() => { reset(Object.values(G.alt)[0][0]); const k = Object.keys(G.alt)[0], m = G.list.find(m => mechKeys(m).includes(k)); return /checked disabled/.test(html(m).split('data-k="' + k + '"')[1].split('>')[0]); })()`); ok(shut, `${g}: such a checkbox cannot be cleared on its own`);
    /* hidden when completed, and brought back */
    const hide = js(`(() => { const m = G.list.find(m => m.ev.length && m.lk.some(l => l.k)); reset(mechKeys(m)); setOpt({hide: true}); const h = html(m), n = mineGone(m); setOpt({hide: false}); reset(); return [m.n, !/id="[lq]\\d+" data-at/.test(h.replace(/<span[^>]*><button[^>]*id="l\\d+"/g, '')) || m.lk.some(l => !l.k), n >= new Set(mechKeys(m)).size]; })()`); ok(hide[1] && hide[2], `${g}: completed ones hide and are in the number of the button that shows them`, hide);
    /* nothing without the tracker */
    ok(js(`(() => { setOpt({on: false}); const l = G.list.filter(m => m.lk.length || m.ev.length).map(html); setOpt({on: true}); return l.some(h => /checkbox|data-row/.test(h)); })()`) === false, `${g}: tracker off: no checkbox`);
    /* the drawing: every map with one of them, at five scales, with the picture of the game for boulders */
    const draw = js(`(() => { let n = 0; for (const m of G.list) if (m.lk.length || m.ev.length || m.ob.length || m.sv.length) for (const s of [.25, .5, 1, 2, 4]) for (const used of [undefined, []]) { const c = document.createElement('canvas').getContext('2d'); drawMapOverlay({maps: [m], marks: [], x: 0, y: 0, s, w: m.pw * s, h: m.ph * s, o: {}, used, glow: []}, c); n += c.ops.filter(o => o.k === 'drawImage').length; } return n; })()`); ok(draw > 0, `${g}: drawn at five scales, ${draw} pictures of boulders and rocks`, draw);
    const ink = js(`(() => { const bad = new Set(), was = scheme; for (const q of Object.keys(G.palettes)) { scheme = q; for (const m of G.list) for (const o of m.ob) if (G.spr[o.t]) for (const f of spriteOf(o.t, m).ctx.ops) if (!/^#[0-9a-f]{6}$/i.test(f.fillStyle)) bad.add(q + ' ' + f.fillStyle); } scheme = was; return [Object.keys(G.palettes).length, ...bad]; })()`); ok(ink.length === 1 && ink[0] > 0, `${g}: boulders and rocks have real colors in all ${ink[0]} color schemes`, ink);
    /* the exported image lists the same */
    const ex = js(`(() => { const bad = [], names = {pre: 'Prerequisites', events: 'Events', locks: 'Locks', obstacles: 'Obstacles', service: 'Service'}; for (const m of G.list) { const s = exportSections(m).map(q => q.title), h = html(m); for (const [k, t] of Object.entries(names)) if (s.includes(t) !== h.includes('data-s="' + k + '"')) bad.push([m.n, t]); } return bad; })()`); ok(!ex.length, `${g}: the same sections in an exported image`, ex.slice(0, 4));
    if (gen === 'gen2') { const sw = js(`G.list.filter(m => m.sw).map(m => { cur = m; opts.v = {swarm: 1}; const h = html(m), e = exportSections(m); opts.v = {}; return [m.n, h.includes('After ' + m.sw + '\\u2019s phone call'), JSON.stringify(e).includes('after ' + m.sw)]; })`); ok(sw.length === (g === 'crystal' ? 3 : 6) && sw.every(q => q[1] && q[2]), `${g}: who calls about each swarm`, sw); }
    const pre = js(`G.list.filter(m => m.pr.length).map(m => [m.n, html(m).indexOf('data-s="pre"'), html(m).search(/data-s="(events|grass|surf|items|trainers)"/)])`); ok(pre.length === {red: 7, blue: 7, yellow: 7, gold: 17, silver: 17, crystal: 13}[g] && pre.every(q => q[1] > 0 && (q[2] < 0 || q[1] < q[2])), `${g}: prerequisites on ${pre.length} maps, above everything else`, pre);
    /* a made-up save: one flag at a time */
    const kind = g, blank = () => { const m = F.make(kind); for (const k of Object.keys(m.bits)) for (const i of m.bits[k]) F.bit(m, k, i, false); return m; }, read = m => { F.sign(m.d, m.l); const r = globalThis.shinxSave.read(m.d).saves; if (r.length !== 1) throw new Error('save not read'); return new Set(globalThis.shinxSave.keys(r[0], T[FILE[g]])); };
    const t = T[FILE[g]], none = blank(), empty = read(none), mech = js('[...new Set(G.list.flatMap(mechKeys))]'), wrong = [];
    for (const k of mech) { if (empty.has(k) !== (k in t.no)) wrong.push([k, 'without its flag']); if (k[0] === 'x') continue; const m = blank(); F.bit(m, k[0], +k.slice(1), true); for (const q of t.need[k] || []) if (q[0] !== 'b') F.bit(m, q[0], +q.slice(1), true); if (!read(m).has(k)) wrong.push([k, 'with its flag']); }
    for (const [k, l] of Object.entries(t.or)) for (const f of l) { const m = blank(); F.bit(m, 'e', +f.slice(1), true); if (!read(m).has(k)) wrong.push([k, 'door ' + f]); }
    for (const [k, f] of Object.entries(t.no)) { const m = blank(); F.bit(m, 'e', +f.slice(1), true); if (read(m).has(k)) wrong.push([k, 'still on ' + f]); }
    ok(!wrong.length, `${g}: ${mech.length} keys from a save, flag by flag, ${Object.values(t.or).flat().length} doors that prove their key, ${Object.keys(t.no).length} flags that go off`, wrong);
    ok(mech.every(k => run('KEY').test(k)), `${g}: a backup keeps every new key`);
  }
}
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
