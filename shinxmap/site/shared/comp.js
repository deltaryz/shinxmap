/* shinxmap, 14 of 15: the completion pane (#comp), a list of everything in the game on screen, by category.
   Ticks go to the game on screen and to no other. Merged games are only read: they change the numbers, the Pokemon filter and the letters behind a name.
   A category is written when it is opened, see parts(). `mark0` is what was done at that moment, for the filter: a row does not vanish under the finger. */
'use strict';
const unfolded = new Set(), folded = new Set(); let rows = [], sets = {}, mark0 = {}, paneTop = 0;
const compBtn = () => { $('compBtn').hidden = !opts.on; };
const sliding = () => todo.length > 0 || coming.length > 0 || clearing > 0 || settling > 0 || !$('comp').hidden && $('comp').getAnimations({subtree: true}).some(a => a.playState === 'running');
/* the games of the region on screen: a US and a Japanese game cannot trade */
const mates = () => GAMES.filter(g => isJP(g) === isJP(G.game)), merged = () => mates().filter(g => g === G.game || opts.merge.includes(g));
const nameList = l => l.map(shortName).join(', ');
const filterNow = () => opts.f || (opts.hide ? 'miss' : 'all');

/* ---------- opening and closing; the browser history entry has menu: 3 (nav.js) ---------- */
function showPane() {
  level = 3; sizePane(); $('comp').hidden = false; $('comp').classList.remove('leaving'); $('tip').hidden = true; $('region').inert = $('bar').inert = true; blockSheet(); region.stop(); local.stop();
  snapshot0(); renderPane(paneTop); if (matchMedia('(hover:hover)').matches) $('cFind').focus({preventScroll: true}); else if (byKey) $('compClose').focus();
}
function hidePane() {
  $('cFind').blur(); paneTop = $('compBody').scrollTop; level = 0; dropPane(); region.beat(); local.beat(); todo = []; coming = []; unsettle(); $('comp').hidden = true; $('comp').classList.add('leaving'); afterFrame(clearPane); $('bar').inert = false; blockSheet(); $('region').inert = !!cur;
  if (byKey) $('compBtn').focus({preventScroll: true});
}
/* hiding or removing hundreds of rows holds up the tap that closes the pane: it only leaves the window (.leaving), the rows go afterwards, a few ms at a time */
let clearing = 0;
function clearPane() {
  clearTimeout(clearing); clearing = 0; if (level === 3) return;
  const t = performance.now(); let l; while ((l = $('compBody').querySelector('li')) && performance.now() - t < 4) l.parentNode.remove();
  if (l) clearing = setTimeout(clearPane); else { $('cTop').textContent = $('cList').textContent = ''; $('comp').classList.remove('leaving'); }
}
function closePane() { hidePane(); const q = here(); if (q && q.menu) leave(1); }
$('compBtn').onclick = () => { if (G && !level) { if ($('cFind').value) { $('cFind').value = ''; paneTop = 0; } showPane(); record(3); } };
$('compClose').onclick = closePane; $('comp').addEventListener('click', e => { if (e.target === $('comp')) closePane(); });

/* ---------- where things are, for the game on screen ---------- */
function spots() {                                          // key -> [{m, x, y, n: name as HTML, el: its entry in the data of the map, hid, of: i, t, pm or ev, sub: text below}]. One flag can be two things: the Executive and his Basement Key
  if (G.spots) return G.spots;
  const out = {}, add = (m, of, k, x, y, n, el, hid, sub, pic) => { if (k) (out[k] = out[k] || []).push({m, x, y, n, el, hid, of, sub, pic}); };
  for (const m of G.list) {
    m.vi.forEach((i, j) => add(m, 'i', m.vk[j], i[0], i[1], nm(itemName(i[2]))));
    m.hi.forEach((i, j) => add(m, 'i', m.hk[j], i[0], i[1], nm(itemName(i[2])), '', true));
    m.xt.forEach((i, j) => add(m, 'i', m.xk[j], i[1], i[2], nm(itemName(i[3]))));
    m.tr.forEach(t => add(m, 't', t.k, t.x, t.y, `<i>${t.id}</i>${rich(trainerName(t))}`, 't' + t.id));
    m.pm.forEach((p, i) => add(m, 'pm', p.k, p.x, p.y, `${rich(species(p.n))} L${p.l}`, 'p' + i, false, '', p.n));
    m.td.forEach((t, i) => add(m, 'pm', t.k, t.x, t.y, `${rich(species(t.want))} for ${rich(species(t.get))}`, 'd' + i, false, '', t.get));      // the picture: what the player gets
    m.ev.forEach((e, i) => add(m, 'ev', e.k, ...e.at, told(e.t), 'q' + i, false, told(e.n)));
  }
  return G.spots = out;
}
/* the ways to get a species on a map, in the order of the sections on its page (info.js), with names of their own (delta): grass and caves are Walking, fishing goes by rod. dex number -> [[heading, spot]]. A spot without a tile opens the map at the section `sec`, with the rod `rod` chosen there */
const HEADINGS = () => [['Bug-Catching Contest'], ['Walking'], ['Surfing'], ...VARIANTS.rod[1].map(n => [n, nm(n)]), ['Headbutt trees', nm('Headbutt') + ' trees'], ['Rock Smash', nm('Rock Smash')], ['Roaming'], ['Shops'], ['Trades'], ['Gift'], ['Overworld']];
function waysOf(m) {
  const e = m.e, out = {}, add = (n, name, spot) => { const l = n && (out[n] = out[n] || []), q = l && l.find(q => q[0] === name); if (q) q[1] = spot; else if (l) l.push([name, spot]); };
  const wild = (sec, name, part, rod) => { for (const n of monsOf({e: part}, false)) add(n, name, {m, sec, rod}); };
  const rods = GEN2 ? [0, 1, 2].map(i => [e.r, e.sr].map(q => q && q[i])) : [m.water && G.rods.old, m.water && G.rods.good, e.r];
  wild('bug', 'Bug-Catching Contest', [e.bug]); wild('grass', 'Walking', [e.g, e.sg]); wild('surf', 'Surfing', [e.s, e.ss]); rods.forEach((q, i) => wild('fish', VARIANTS.rod[1][i], q, i)); wild('tree', 'Headbutt trees', [e.tree]); wild('rock', 'Rock Smash', [e.rock]); wild('roam', 'Roaming', {roam: e.roam || []});
  for (const q of m.sh) for (const r of q.l) if (r[2]) add(dexOf(r[0]), 'Shops', {m, sec: 'shops'});
  m.td.forEach((t, i) => { for (const n of [t.get, t.evo]) add(dexOf(n), 'Trades', {m, x: t.x, y: t.y, el: 'd' + i}); });
  m.pm.forEach((p, i) => { if (p.t !== 'battle') for (const n of p.sp || [p.n]) add(dexOf(n), p.t === 'gift' ? 'Gift' : 'Overworld', {m, x: p.x, y: p.y, el: 'p' + i}); });
  return out;
}
/* the places of an open row. Those of a species stand under each way to get it there (delta) */
function placesHtml(at) {
  const button = (q, i, j) => `<button type="button" data-at="${i}"${j === undefined ? '' : ` data-by="${j}"`}>${esc(q.m.n)}</button>`; if (!at[0].ways) return at.map((q, i) => button(q, i)).join('');
  return HEADINGS().map(([name, html = name]) => { const l = at.map((q, i) => { const j = q.ways.findIndex(w => w[0] === name); return j < 0 ? '' : button(q, i, j); }).join(''); return l && `<h5>${html}</h5>${l}`; }).join('');
}
function homes() { if (!G.homes) for (const work = homesWork(); !work.next().done;); return G.homes; }
function* homesWork() {                                     // dex number -> [{m, x, y, el, ways: see waysOf()}], one per map. In pieces for paneReady()
  const g = G, out = {}; if (g.homes) return;
  for (const m of g.list) {
    yield; if (G !== g) return;
    const at = {}; m.pm.forEach((p, i) => { for (const n of p.sp || [p.n]) at[dexOf(n)] = {m, x: p.x, y: p.y, el: 'p' + i}; }); m.td.forEach((t, i) => { for (const n of [t.get, t.evo]) at[dexOf(n)] = {m, x: t.x, y: t.y, el: 'd' + i}; });
    const wild = new Set(monsOf(m, false)), ways = waysOf(m); for (const n of monsOf(m)) (out[n] = out[n] || []).push({...(at[n] && !wild.has(n) ? at[n] : {m}), ways: ways[n]});
  }
  for (const l of Object.values(out)) l.sort((a, b) => byName2(a.m, b.m));
  g.homes = out;
}
function shows() {                                          // dex number -> [{m, x, y, el, who}]: the trainers who have it, one per map; its `k` holds their battles
  if (G.shows) return G.shows;
  const out = {}, num = new Map(master.dex.map((n, i) => [n, i + 1])); for (const m of G.list) for (const t of m.tr) for (const n of new Set([t, ...(t.re || [])].flatMap(q => (q.p || []).map(p => num.get(p[0]))))) { const l = out[n] = out[n] || Object.assign([], {k: new Set()}); l.k.add(t.k); if (!l.some(q => q.m === m)) l.push({m, x: t.x, y: t.y, el: 't' + t.id, who: trainerName(t)}); }
  for (const l of Object.values(out)) l.sort((a, b) => byName2(a.m, b.m)); return G.shows = out;
}
const byName2 = (a, b) => abc(a.n, b.n) || a.id - b.id;
const pickSpot = ({m, x, y, el, sec, rod}) => {
  const same = cur === m, turn = rod !== undefined && opts.v.rod !== rod;
  if (turn) setOpt({v: {...opts.v, rod}});      // as a tap on that rod
  const at = x === undefined ? null : [m.id, x, y];
  if (same || depth > DEEP) closePane(); else hidePane();
  if (!same) openMap(m.id, at, false);
  else if (turn) renderInfo(m);
  else if (at) { const X = (x + .5) * CELL, Y = (y + .5) * CELL; if (!wide.matches) jump(0); local.fly(X, Y, Math.max(local.s, 1.5)); local.pulse = {x: X, y: Y, t: performance.now()}; pick(x, y); }
  if (el && wide.matches) showEntry(el); if (sec) toSection([sec, -12]);
};

/* ---------- the categories. A row: {goal: keys, need: how many of them are enough, one when it is not there; k: key of its checkbox, dex: number for two of them; of: how many the choice has, when it counts once; n: name as HTML; at: spots; sub: text below; pic: the Pokemon of its picture, where dex does not say it} ---------- */
/* what it evolves from, or whose egg it is */
const origin = i => { const [from, words, item] = master.from[GEN2 ? 2 : 1][i], n = rich(master.dex[from - 1]); return words ? `Evolves from ${n} ${words}${item ? ' ' + nm(item) : ''}` : `Hatches from an egg of ${n}`; };
const dexName = i => `<i>${String(i).padStart(3, '0')}</i>${rich(master.dex[i - 1])}`;
/* the species, in rows: [without anybody else, by trade only]. An option of a choice is with the first as long as it can be picked */
function species0() {
  const g = G.game, l = merged(), at = homes(), lists = l.map(q => [q, new Set(dexGoals([q], sets).flatMap(p => p[0]))]);
  const other = i => { const has = q => q !== g && master.own[q].includes(i), all = Object.keys(SAVES).filter(has), us = all.filter(q => isJP(q) === isJP(g)); return nameList([mates().filter(q => has(q) && !l.includes(q)), mates().filter(has), us, all].find(q => q.length) || []); };
  /* an option a game took besides its first one is on no list of a single game: with others merged it may be here all the same. Then it comes from the games that have it ticked */
  const took = (q, i) => master.ch[q].some(o => { const p = o.find(p => p[1].includes(i)); return !!p && takenOf(q, o, sets[q]).includes(p[1][0]); });
  const alone = dexGoals(l, sets).flatMap(([q, need]) => q.map(i => { const on = lists.filter(p => p[1].has(i)).map(p => p[0]), by = on.length ? on : l.filter(q => took(q, i)), mine = by.includes(g); return {dex: i, goal: q.map(n => 'own' + n), need, of: q.length, n: dexName(i), at: mine && at[i] || [], sub: mine && at[i] ? '' : mine || !by.length ? origin(i) : nameList(by)}; }));
  const trade = tradeDex(l, sets).map(i => {
    const by = l.length === 1 && shutBy('own' + i), at = shows()[i] || [], who = at.length && at.k.size > 1 ? `Seen in ${at.k.size} battles` : at.length ? `${rich(at[0].who)}, ${esc(at[0].m.n)}` : '';
    return {dex: i, goal: ['own' + i], of: 1, n: dexName(i), at, sub: [by ? 'Blocked by ' + esc(by) : '', master.ob[g].includes(i) && !master.own[g].includes(i) ? origin(i) : other(i), who].filter(Boolean).join(' \u00b7 ')};
  });
  return [alone, trade];
}
/* Unobtainable: Mew and Celebi, what takes an event or the Mobile Adapter, the broken hidden items. Only the last are on a map (setMode in data.js): the others name theirs and lead nowhere */
function neverRows() {
  const off = G.list.filter(m => m.every).flatMap(m => { const a = m.every; return [...a.xk.map((k, j) => [k, nm(itemName(a.xt[j][3]))]), ...a.tr.map(t => [t.k, rich(trainerName(t))]), ...a.pm.map(p => [p.k, `${rich(species(p.n))} L${p.l}`, p.n])].filter(q => G.nv.includes(q[0])).map(([k, n, pic]) => ({k, pic, goal: [k], of: 1, n, at: [], sub: esc(m.n)})); });
  return [['', [...LEFT.filter(i => i <= maxDex(G.game)).map(i => ({dex: i, goal: ['own' + i], of: 1, n: dexName(i), at: [], sub: ''})), ...off]], ...byMap(info[G.key].n.i.filter(isBroken).map(k => keyRow([k], 'i')(k)))];
}
const keyRow = (goal, of, n = goal.length) => k => { const at = (spots()[k] || []).filter(q => q.of === of).filter((q, i, l) => l.findIndex(p => p.m === q.m) === i); return {k, goal, of: n, n: at[0].n, at, hid: at[0].hid, sub: at[0].sub, pic: at[0].pic}; };
const keyRows = (l, of = 'i') => l.flatMap(k => { const q = k.split('|'), left = q.filter(o => !shutBy(o)); return left.map(keyRow(q, of, left.length)); });      // an item not taken is nothing to track (delta)
const special = () => G.list.flatMap(m => goals(m, [...m.pm, ...m.td].map(p => p.k)));
const once = l => l.map(goal => ({goal}));
function category(id) {                                     // {name, count: what the number counts, as rows, groups: () => [heading, rows, map]}
  const n = info[G.key].n, f = id => itemsOf(G.key, id);
  if (id === 'lost') return {name: 'Missed', n: fates().lost.size, groups: lostRows};
  if (id === 'mon') return {name: 'Pok\u00e9mon', count: dexGoals(merged(), sets).map(([q, need]) => ({goal: q.map(i => 'own' + i), need, dex: true})), groups: () => [['', species0()[0]]]};
  if (id === 'tr') return {name: 'Trade required', count: tradeDex(merged(), sets).map(i => ({goal: ['own' + i], dex: true})), groups: () => [['', species0()[1]]]};
  if (id === 'no') { const l = neverRows(); return {name: 'Unobtainable', count: l.flatMap(q => q[1]), groups: () => l}; }
  if (id === 'pm') { const l = special(); return {name: 'Gift, trade and overworld Pok\u00e9mon', count: once(l), groups: () => byMap(l.flatMap(q => q.map(keyRow(q, 'pm'))))}; }
  if (id === 'ev') return {name: 'Events', count: once(n.e.map(k => [k])), groups: () => byMap(keyRows(n.e, 'ev'))};
  const [name, list, of] = {i: ['Map items', mapItems(G.key), 'i'], key: ['Key items', f('key')], hm: ['HMs', f('hm')], out: ['Story items', f('out')], t: ['Trainers', trainersOf(G.key), 't']}[id];
  return {name, count: once(list.map(k => k.split('|'))), groups: () => of ? byMap(keyRows(list, of)) : [['', keyRows(list).map(r => ({...r, sub: r.at.length === 1 ? esc(r.at[0].m.n) : ''}))]]};
}
const byMap = l => { const by = new Map(); for (const r of l) { const m = r.at[0].m; if (!by.has(m)) by.set(m, []); by.get(m).push(r); } return [...by].sort((a, b) => byName2(a[0], b[0])).map(([m, q]) => [m.n, q, m]); };
const CATS = () => ['mon', 'pm', 'i', 'key', 'hm', 'out', 't', 'ev', 'tr', 'no'];
/* "Missed" (delta): what fates().lost marks, from all of them together, last in the list and in no total. There only while something is missed; not under Have, nor among hits, where its rows stand in their own category.
   A row ticked in it stays, as elsewhere, until it is written again: `missed` is what was in it then. With nothing missed any more it goes, like every row that moves, when the ticking pauses */
let missed = new Set();
/* Trade required is there only while something is in it: merged games can give everything */
const catsNow = () => [...CATS().filter(id => id !== 'tr' || tradeDex(merged(), sets).length), ...(fates().lost.size && filterNow() !== 'have' && !findNow().length ? ['lost'] : [])];
function lostRows() {
  const of = id => category(id).groups().flatMap(q => q[1]).filter(r => missed.has(mine1(r)[0]));
  return [['', ['mon', 'tr'].flatMap(of).sort((a, b) => a.dex - b.dex)], ...byMap(['pm', 'i', 'key', 'hm', 'out', 't', 'ev'].flatMap(of).map(r => r.at.length === 1 && r.sub === esc(r.at[0].m.n) ? {...r, sub: ''} : r))];
}

/* ---------- the filter box. Every word in the name of a thing and one of its maps, or the number of a species. While it is used every category with a hit is open, but for those folded by hand (`folded`) ---------- */
const findNow = () => fold($('cFind').value).split(' ').filter(Boolean), isOpen = id => findNow().length ? !folded.has(id) : unfolded.has(id);
const bare = h => fold(plain(h.replace(/<i>.*?<\/i>/g, '').replace(/<svg.*?aria-label="(\w+)".*?<\/svg>/g, ' $1').replace(/<[^>]*>|&#?\w+;/g, ''))).replace('pokemon center', 'pokemon center pokecenter');
const baredOf = new Map(), bareOf = h => { let w = baredOf.get(h); if (w === undefined) { if (baredOf.size > 6000) baredOf.clear(); baredOf.set(h, w = bare(h)); } return w; };      // some 1500 names at every letter typed: each is worked out once
const fits = (r, words) => { if (r.dex && words.length === 1 && +words[0] === r.dex) return true; const l = bareOf(r.n) + (r.hid ? ' hidden ' : ' ') + (r.at.length ? '' : bareOf(r.sub || '')); return words.every(w => l.includes(w)); };      // not by place (delta): the list of maps does that
$('cFind').addEventListener('input', () => { folded.clear(); renderPane($('compBody').scrollTop, true); });
$('cFind').addEventListener('keydown', e => { const b = $('compBody').querySelector('li button'); if (e.key === 'Enter' && b && findNow().length && !e.isComposing) { e.preventDefault(); b.click(); } });
$('compBody').addEventListener('touchmove', () => $('cFind').blur(), {passive: true});

/* ---------- what is done ---------- */
/* another game's progress is read from storage each time and never kept or written */
const readOnly = g => { if (broken && done[g]) return done[g]; try { return new Set(JSON.parse(peek(SAVE + g)).k); } catch (e) { return new Set(); } };
const reread = () => { sets = {}; for (const g of merged()) sets[g] = g === G.game ? checks() : readOnly(g); };
function snapshot0() { if (!G) return; reread(); mark0 = {}; for (const g in sets) mark0[g] = new Set(sets[g]); }
const had = (r, s) => r.goal.filter(k => r.dex ? Object.values(s).some(q => q.has(k)) : all(k, s[G.game])), got = (r, s) => { const l = had(r, s); return l.length >= (r.need || 1) || r.dex > 0 && l.includes('own' + r.dex); };
const mine1 = r => r.dex ? ['own' + r.dex] : [r.k];      // the row's own keys, where goal holds those of the whole choice
/* shut or lost. A species is never shut here: the options not taken are under Trade required */
const fateIn = (r, k = mine1(r)[0]) => r.dex ? isLost(k) ? 'lost' : '' : fateOf(k);
/* a row that is nothing to do any more: blocked by a choice or missed. With other games merged a species may still come from one of those */
const over1 = r => r.dex && merged().length > 1 ? '' : fateIn(r);
const tallyOf = l => l.reduce(([a, b], r) => { const n = r.need || 1; return [a + Math.min(n, had(r, sets).length), b + n]; }, [0, 0]);

/* ---------- HTML ---------- */
function numbers() {
  const l = merged(); if (l.length === 1) return `<div class="quick">${fourHtml(four(G.game, sets[G.game]))}</div>`;
  const cell = ([a, b]) => `<td${a === b ? ' class="full"' : ''}>${a}/${b}</td>`, both = w => cell(dexTally(G.game, w, ...l.map(g => sets[g])));
  return `<table><thead><tr><td></td>${['Items', 'Trainers', 'Seen', 'Caught', 'Events'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${l.map(g => `<tr><th scope="row">${shortName(g)}</th>${four(g, sets[g]).map(cell).join('')}</tr>`).join('')}<tr class="sum"><th scope="row" colspan="3">${l.map(shortName).join(' + ')}</th>${both('seen')}${both('own')}<td></td></tr></tbody></table>`;
}
const letters = i => merged().filter(g => g !== G.game).map(g => { const s = sets[g], st = s.has('own' + i) ? 'caught' : s.has('seen' + i) ? 'seen' : ''; return st ? `<b class="${st}" role="img" aria-label="${SAVES[g]}: ${st}">${SAVES[g][0]}</b>` : ''; }).join('');
const rowSig = r => r.dex ? fateIn(r) + '-' + fateIn(r, 'seen' + r.dex) : fateOf(r.k);
const rowHtml = r => { rows.push(r); return (r.head ? `<li class="one">${r.head}</li>` : '') + liHtml(r, rows.length - 1); };
function liHtml(r, i) {
  r.sig = rowSig(r); const by = !r.dex && shutBy(r.k), lost = isLost(mine1(r)[0]), state = by ? 'Blocked by ' + esc(by) : lost ? 'Missed' : '', name = plain(r.n.replace(/<i>.*?<\/i>|<\/?x-name>/g, '').replace(/<svg.*?aria-label="(\w+)".*?<\/svg>/g, ' ($1)')), broken = r.hid && isBroken(r.k), small = r.hid || r.sub || state || r.where ? `<small>${[r.where, broken ? BROKEN : r.hid ? 'Hidden' : '', r.sub, state].filter(Boolean).join(' \u00b7 ')}</small>` : '', text = `<span>${r.n}</span>${broken ? '' : small}`;
  const boxes = r.dex ? [['seen', 'Seen'], ['own', 'Caught']].map(([k, t]) => tick(k + r.dex, `${t} ${name}`, t, fateIn(r, k + r.dex))).join('') : tick(r.k, name);
  const pic = r.dex ? master.dex[r.dex - 1] : r.pic, c = [got(r, sets) ? 'done' : '', state ? by ? 'shut' : 'lost' : '', r.of > 1 ? 'of' : ''].filter(Boolean).join(' '); return `<li data-r="${i}"${c ? ` class="${c}"` : ''}>${r.dex ? '' : boxes}${pic ? slot(pic) : ''}${broken ? `<div class="broken"><button type="button">${text}</button>${small}</div>` : r.at.length ? `<button type="button"${r.at.length > 1 ? ' aria-expanded="false"' : ''}>${text}</button>` : `<p>${text}</p>`}${r.dex ? `<em>${letters(r.dex)}</em>${boxes}` : ''}</li>`;
}
/* A list is written in parts of some 20 rows: the first at once, more than a screen of it, the others one by one, so that nothing waits for 400 rows */
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'], PART = 20, LOW = 44; let todo = [], coming = [], pumping = 0;                // LOW: no row is lower than that; [[where, () => HTML]]
function parts(c) {
  const f = filterNow(), words = findNow(), out = [[]], groups = c.groups(), end = {lost: [], shut: []}; let n = 0;
  const show = (r, m) => {
    if ('n' in c) return true;
    if (words.length && !fits(r, words)) return false;
    if (f === 'all') return true; if (f === 'have') return got({goal: mine1(r), dex: r.dex}, mark0);
    if (got(r, mark0)) return false; const o = over1(r); if (o) end[o].push({...r, where: m ? esc(m.n) : ''}); return !o;      // Missing: what cannot be had any more stands below the rest
  };
  const lists = groups.map(([head, l, m]) => [head, l.filter(r => show(r, m)), m]); lists.push(['Missed', end.lost], ['Blocked by a choice', end.shut]);
  for (const [head, left, m] of lists) {
    if (!left.length) continue; left.forEach((r, i) => { r.head = r.of > 1 && (!i || left[i - 1].goal.join() !== r.goal.join()) ? `${title(COUNT[r.need || 1])} of ${COUNT[r.of]}` : ''; });
    for (let i = 0; i < left.length; i += PART) { if (n >= PART) { out.push([]); n = 0; } const q = left.slice(i, i + PART); n += q.length; out[out.length - 1].push([i ? '' : head, q, m]); }
  }
  return out.filter(p => p.length).map(p => () => p.map(([head, l, m]) => `${head ? m ? `<h4><button type="button" data-map="${m.id}">${esc(head)}</button></h4>` : `<h4>${head}</h4>` : ''}<ul>${l.map(rowHtml).join('')}</ul>`).join(''));
}
function pump(more) {                                       // write one part, then as many as more() asks for
  clearTimeout(pumping); if (!todo.length) { if (!coming.length) return; bring(coming.shift()); if (!coming.length) tellHits(); }
  if (todo.length) do { const [d, html] = todo.shift(); d.insertAdjacentHTML('beforeend', html()); } while (todo.length && more && more());
  if (todo.length || coming.length) pumping = setTimeout(pump, 0);
}
/* coming: the categories a typed letter has not looked through yet. As soon as the hits fill the window the letter shows, the others come below, one at a time. Gives the least number of rows it has */
function bring(id) {
  const c = category(id), l = parts(c); if (!l.length) return 0; $('cList').insertAdjacentHTML('beforeend', section(id, c)); const d = $('cList').lastElementChild.lastElementChild; todo.push(...l.map(h => [d, h])); return (l.length - 1) * PART + 1;
}
const tellHits = () => { $('cHits').textContent = findNow().length ? `${$('compBody').querySelectorAll('section').length} categories` : ''; };      // for screen readers
const badge = c => { if ('n' in c) return `<em>${c.n}</em>`; const [a, b] = tallyOf(c.count); return `<em${a === b ? ' class="all"' : ''}>${a}/${b}</em>`; };
const section = (id, c = category(id)) => `<section data-c="${id}"><h3><button type="button" aria-expanded="${isOpen(id)}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg><span>${c.name}</span>${badge(c)}</button></h3><div></div></section>`;
function renderPane(at, typed = false) {      // typed: a letter in the filter box, nothing else has changed
  if (level !== 3 || !G) return; coming = []; if (settling) unsettle(); const top = at >= 0 ? at : $('compBody').scrollTop, high = $('compBody').clientHeight, g = G.game;
  $('compTitle').textContent = SAVES[g] + ' completion'; syncReport();
  if (!info) { $('cTop').textContent = ''; $('cList').innerHTML = '<p class="note" role="status">Loading</p>'; loadInfo().then(() => renderPane(paneTop), () => { if (level === 3) $('cList').innerHTML = '<p class="warn" role="alert">List did not load</p><div class="row"><button type="button" id="cAgain">Try again</button></div>'; }); return; }
  if (!sets[g] || merged().some(q => !sets[q])) snapshot0(); else reread(); rows = []; missed = new Set(fates().lost); shape = shapes();
  const words = findNow(), cats = catsNow(), need = top + (typed ? high + LOW : 2 * high);
  if (typed && words.length && $('cNum')) { $('cList').textContent = ''; todo = []; coming = cats.slice(); let n = 0; while (coming.length && n * LOW < need) n += bring(coming.shift()); if (!coming.length) tellHits(); pump(() => rows.length * LOW < need); if (top || $('compBody').scrollTop) $('compBody').scrollTop = top; paneReady(); return; }
  const of = new Map(cats.map(id => [id, category(id)])), hits = new Map(cats.filter(id => words.length || unfolded.has(id)).map(id => [id, parts(of.get(id))]));
  if (!typed || !$('cNum')) $('cTop').innerHTML = `${broken ? `<p class="warn">${NOSAVE}</p>` : ''}<div class="line" role="group" aria-label="Merge"><span>Merge</span>${mates().map(q => `<label class="ck"><input type="checkbox" data-merge="${q}"${merged().includes(q) ? ' checked' : ''}${q === g ? ' disabled' : ''}><span>${shortName(q)}</span></label>`).join('')}</div>
<div id="cNum">${numbers()}</div>${radios(' show', 'Show', 'name="cShow"', [['all', 'All'], ['miss', 'Missing'], ['have', 'Have']].map(([v, text]) => ({v, text, on: v === filterNow()})))}`;
  $('cList').innerHTML = `${cats.map(id => words.length && !hits.get(id).length ? '' : section(id, of.get(id))).join('')}`;
  todo = cats.filter(id => isOpen(id) && hits.get(id).length).flatMap(id => { const d = $('compBody').querySelector(`[data-c="${id}"] > div`); return hits.get(id).map(h => [d, h]); });
  tellHits(); pump(() => rows.length * LOW < need); if (top || $('compBody').scrollTop) $('compBody').scrollTop = top; paneReady();      // by the number of rows: asking for the height would lay out the page once more for every part
}
/* what the categories need when they are unfolded or searched for the first time, 3 ms at a time while the pane is open and nobody touches it */
let readyFor = null, readyLater = 0;
function* readyWork() { yield* homesWork(); for (const id of CATS()) { yield; if (id === 'tr' && !tradeDex(merged(), sets).length) continue; const l = category(id).groups(); yield; for (const [, rows] of l) for (const r of rows) { bareOf(r.n); if (!r.at.length) bareOf(r.sub || ''); yield; } } }
function paneReady() {
  if (readyFor === G) return; const g = readyFor = G, work = readyWork(); clearTimeout(readyLater); const go = () => {
    if (G !== g || level !== 3) { readyFor = null; return; } if (fingers.size || todo.length || settling) { readyLater = setTimeout(go, 200); return; }
    const t = performance.now(); while (performance.now() - t < 3) if (work.next().done) return; readyLater = setTimeout(go, 12);
  }; readyLater = setTimeout(go, 500);
}
function syncMissed(still) {                                 // it comes, goes or has other rows; those above it are not touched
  const body = $('compBody'), old = body.querySelector('[data-c=lost]'), on = catsNow().includes('lost'), {lost} = fates(), d0 = old && old.lastElementChild;
  if (!on) { if (old) { const at = old.contains(document.activeElement); todo = todo.filter(q => q[0] !== d0); old.remove(); if (at) body.querySelector('section:last-child h3 button').focus({preventScroll: true}); } return; }
  const now = new Set([...lost, ...(old ? [...missed].filter(has) : [])]); if (old && now.size === missed.size && [...now].every(k => missed.has(k))) return;
  missed = now; if (!old) $('cList').insertAdjacentHTML('beforeend', section('lost')); if (!isOpen('lost')) return;
  relist(['lost'], still);
}
/* No row moves while somebody is ticking (delta: no tick may be lost): a tick changes numbers and boxes at once, and the rows that it moves, adds or takes away follow when no finger has been down and nothing has scrolled for PAUSE ms */
const PAUSE = 600, fingers = new Set(); let hand = null, settling = 0;                 // hand: the box ticked last
const unsettle = () => { clearTimeout(settling); settling = 0; hand = null; };
const later = () => { clearTimeout(settling); settling = setTimeout(() => fingers.size ? later() : moveRows(), PAUSE); };
$('compBody').addEventListener('pointerdown', e => { if (e.isPrimary) fingers.clear(); fingers.add(e.pointerId); if (settling) later(); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { fingers.delete(e.pointerId); if (settling) later(); });
$('compBody').addEventListener('scroll', () => { if (settling) later(); }, {passive: true});
/* the row that stays where it is meanwhile: the one ticked last, or the first on screen if that one is not. Should it leave its category, the nearest one below it that stays. {c: category, k, y} */
function anchor() {
  const body = $('compBody'), b = body.getBoundingClientRect(), on = l => { const r = l.getBoundingClientRect(); return r.bottom >= b.top && r.top <= b.bottom; }, held = hand && hand.isConnected && hand.closest('li'), li = held && on(held) ? held : [...body.querySelectorAll('li[data-r]')].find(on); if (!li) return null;
  const s = li.closest('section'), c = s.dataset.c, l = [...s.querySelectorAll('li[data-r]')], n = l.indexOf(li), key = q => mine1(rows[q.dataset.r])[0], {lost} = fates(), stay = c === 'lost' ? null : new Set(category(c).groups().flatMap(q => q[1]).map(r => mine1(r)[0]));
  const q = [...l.slice(n), ...l.slice(0, n).reverse()].find(q => stay ? stay.has(key(q)) : lost.has(key(q)) || has(key(q))); return q ? {c, k: key(q), y: q.getBoundingClientRect().top} : null;
}
const rowAt = ({c, k}) => { const i = $('compBody').querySelector(`[data-c="${c}"] input[data-k="${k}"]`); return i && i.closest('li'); };
/* is there still something to write above that row? What came in above it later would push it away */
const above = t => { if (!t || !todo.length) return false; const li = rowAt(t); return li ? !!(todo[0][0].compareDocumentPosition(li) & 4) && !todo[0][0].contains(li) : todo.some(q => q[0].closest('section').dataset.c === t.c); };
/* open lists written again. The focus stays on its box */
function relist(ids, still) {
  const body = $('compBody'), top = body.scrollTop, need = top + body.clientHeight + LOW, a = document.activeElement, id = q => q.closest('section').dataset.c, of = body.contains(a) && a.dataset.k && ids.includes(id(a)) && id(a), k = of && a.dataset.k, late = [];
  for (const id of ids) { const d = body.querySelector(`[data-c="${id}"] > div`); if (!d || !isOpen(id)) continue; todo = todo.filter(q => q[0] !== d); d.textContent = ''; late.push(...parts(category(id)).map(h => [d, h])); }
  const box = () => { const l = [...body.querySelectorAll(`input[data-k="${k}"]`)]; return l.find(i => id(i) === of) || l[0]; };
  todo.unshift(...late); pump(() => body.querySelectorAll('li[data-r]').length * LOW < need || above(still) || k && !box()); body.scrollTop = top; if (k && box()) box().focus({preventScroll: true});
}
/* not called settle(): the scripts share one scope, and nav.js has a settle() that the back button needs */
function moveRows() {
  clearTimeout(settling); settling = 0; if (level !== 3 || !$('cNum')) return; const body = $('compBody'), still = anchor(); syncChoices(still); syncMissed(still); hand = null;
  for (const l of body.querySelectorAll('li[data-r]')) { const r = rows[l.dataset.r]; if (rowSig(r) === r.sig) continue; const a = document.activeElement, k = l.contains(a) && a.dataset.k; l.outerHTML = liHtml(r, l.dataset.r); if (k) body.querySelector(`li[data-r="${l.dataset.r}"] input[data-k="${k}"]`).focus({preventScroll: true}); }
  const li = still && rowAt(still); if (li) body.scrollTop += li.getBoundingClientRect().top - still.y;
}
/* what a choice changes in the lists: [the species, the pairs among the items] */
let shape = [];
const shapes = () => [JSON.stringify(dexGoals(merged(), sets)), mapItems(G.key).filter(k => k.includes('|')).flatMap(k => k.split('|')).filter(shutBy).join()];
function syncChoices(still) {
  const now = shapes(), ids = [...(now[0] !== shape[0] ? ['mon', 'tr'] : []), ...(now[1] !== shape[1] ? ['i'] : [])], body = $('compBody'); shape = now; if (!ids.length) return;
  if (findNow().length) { const k = body.contains(document.activeElement) && document.activeElement.dataset.k; renderPane(); pump(() => above(still)); const i = k && body.querySelector(`input[data-k="${k}"]`); if (i) i.focus({preventScroll: true}); return; }      // among hits any category can come or go
  const old = body.querySelector('[data-c=tr]'), on = catsNow().includes('tr'); if (!on && old) { todo = todo.filter(q => q[0] !== old.lastElementChild); old.remove(); } if (on && !old) body.querySelector('[data-c=no]').insertAdjacentHTML('beforebegin', section('tr'));
  if (ids.some(isOpen)) relist(ids, still);
}
function syncPane() {                                       // after a tick here or in another tab: same rows, new state
  if (!info || !$('cNum')) return; reread(); const others = merged().length > 1, body = $('compBody');
  $('cNum').innerHTML = numbers(); for (const s of body.querySelectorAll('section')) s.querySelector('h3 em').outerHTML = badge(category(s.dataset.c));
  for (const i of body.querySelectorAll('input[data-k]')) { i.checked = has(i.dataset.k); i.disabled = implied(i.dataset.k); }
  for (const l of body.querySelectorAll('li[data-r]')) { const r = rows[l.dataset.r]; l.classList.toggle('done', got(r, sets)); if (r.dex && others) l.querySelector('em').innerHTML = letters(r.dex); }
  hand ? later() : moveRows();
}
const redo = id => { snapshot0(); renderPane(); const el = id && $('compBody').querySelector(id); if (el) el.focus({preventScroll: true}); };
$('compBody').addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.k) { hand = i; return tickBox(i); }
  if (i.name === 'cShow') { setOpt({f: i.value}); redo('input[name=cShow]:checked'); }
  if (i.dataset.merge) { const l = [...$('compBody').querySelectorAll('[data-merge]:checked')].map(q => q.dataset.merge); setOpt({merge: [...opts.merge.filter(g => !mates().includes(g)), ...(l.length > 1 ? l : [])]}); redo(`[data-merge=${i.dataset.merge}]`); }
});
$('compBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'cAgain') return renderPane();
  if (b.dataset.map) return pickSpot({m: G.maps[b.dataset.map]});
  if (b.dataset.at) { const q = rows[b.closest('li').dataset.r].at[b.dataset.at]; return pickSpot(b.dataset.by ? q.ways[b.dataset.by][1] : q); }
  const s = b.closest('section'), li = b.closest('li');
  if (!li) {                                                // a category
    const id = s.dataset.c, on = !isOpen(id); if (findNow().length) on ? folded.delete(id) : folded.add(id); else on ? unfolded.add(id) : unfolded.delete(id); b.setAttribute('aria-expanded', on);
    const d = s.lastElementChild; todo = todo.filter(q => q[0] !== d); d.textContent = '';
    if (id === 'lost') missed = new Set(fates().lost);
    if (on) { todo.unshift(...parts(category(id)).map(h => [d, h])); pump(); } else s.scrollIntoView({block: 'nearest'}); return;
  }
  const at = rows[li.dataset.r].at; if (at.length === 1) return pickSpot(at[0]);
  const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on);      // on several maps: choose one
  if (on) li.insertAdjacentHTML('beforeend', `<div class="on">${placesHtml(at)}</div>`); else li.lastElementChild.remove();
});
