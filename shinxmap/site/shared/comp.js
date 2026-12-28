/* shinxmap, 12 of 13: the completion pane (#comp), a list of everything in the game on screen, by category.
   Ticks go to the game on screen and to no other. Merged games are only read: they change the numbers, the Pokemon filter and the letters behind a name.
   A category is written when it is opened, see parts(). `mark0` is what was done at that moment, for the filter: a row does not vanish under the finger. */
'use strict';
const unfolded = new Set(), folded = new Set(); let rows = [], sets = {}, mark0 = {}, paneTop = 0;
const compBtn = () => { $('compBtn').hidden = !opts.on; };
const sliding = () => todo.length > 0 || clearing > 0 || !$('comp').hidden && $('comp').getAnimations({subtree: true}).some(a => a.playState === 'running');
/* the games of the region on screen: a US and a Japanese game cannot trade */
const mates = () => GAMES.filter(g => isJP(g) === isJP(G.game)), merged = () => mates().filter(g => g === G.game || opts.merge.includes(g));
const nameList = l => l.map(shortName).join(', ');
const filterNow = () => opts.f || (opts.hide ? 'miss' : 'all');

/* ---------- opening and closing; the browser history entry has menu: 3 (nav.js) ---------- */
function showPane() {
  level = 3; $('comp').hidden = false; $('comp').classList.remove('leaving'); $('tip').hidden = true; $('region').inert = $('bar').inert = true; blockSheet(); region.stop(); local.stop();
  snapshot0(); renderPane(paneTop); if (matchMedia('(hover:hover)').matches) $('cFind').focus({preventScroll: true}); else if (byKey) $('compClose').focus();
}
function hidePane() {
  $('cFind').blur(); paneTop = $('compBody').scrollTop; level = 0; region.beat(); local.beat(); todo = []; $('comp').hidden = true; $('comp').classList.add('leaving'); afterFrame(clearPane); $('bar').inert = false; blockSheet(); $('region').inert = !!cur;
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
  const out = {}, add = (m, of, k, x, y, n, el, hid, sub) => { if (k) (out[k] = out[k] || []).push({m, x, y, n, el, hid, of, sub}); };
  for (const m of G.list) {
    m.vi.forEach((i, j) => add(m, 'i', m.vk[j], i[0], i[1], nm(itemName(i[2]))));
    m.hi.forEach((i, j) => add(m, 'i', m.hk[j], i[0], i[1], nm(itemName(i[2])), '', true));
    m.xt.forEach((i, j) => add(m, 'i', m.xk[j], i[1], i[2], nm(itemName(i[3]))));
    m.tr.forEach(t => add(m, 't', t.k, t.x, t.y, `<i>${t.id}</i>${rich(trainerName(t))}`, 't' + t.id));
    m.pm.forEach((p, i) => add(m, 'pm', p.k, p.x, p.y, `${rich(species(p.n))} L${p.l}`, 'p' + i));
    m.td.forEach((t, i) => add(m, 'pm', t.k, t.x, t.y, `${rich(species(t.want))} for ${rich(species(t.get))}`, 'd' + i));
    m.ev.forEach((e, i) => add(m, 'ev', e.k, ...e.at, told(e.t), 'q' + i, false, told(e.n)));
  }
  return G.spots = out;
}
function homes() {                                          // dex number -> [{m, x, y, el}], one per map
  if (G.homes) return G.homes;
  const out = {};
  for (const m of G.list) {
    const at = {}; m.pm.forEach((p, i) => { for (const n of p.sp || [p.n]) at[dexOf(n)] = {m, x: p.x, y: p.y, el: 'p' + i}; }); m.td.forEach((t, i) => { for (const n of [t.get, t.evo]) at[dexOf(n)] = {m, x: t.x, y: t.y, el: 'd' + i}; });
    const wild = new Set(monsOf(m, false)); for (const n of monsOf(m)) (out[n] = out[n] || []).push(at[n] && !wild.has(n) ? at[n] : {m});
  }
  for (const l of Object.values(out)) l.sort((a, b) => byName2(a.m, b.m));
  return G.homes = out;
}
function shows() {                                          // dex number -> [{m, x, y, el, who}]: the trainers who have it, one per map
  if (G.shows) return G.shows;
  const out = {}, num = new Map(master.dex.map((n, i) => [n, i + 1])); for (const m of G.list) for (const t of m.tr) for (const n of new Set([t, ...(t.re || [])].flatMap(q => (q.p || []).map(p => num.get(p[0]))))) { const l = out[n] = out[n] || []; if (!l.some(q => q.m === m)) l.push({m, x: t.x, y: t.y, el: 't' + t.id, who: trainerName(t)}); }
  for (const l of Object.values(out)) l.sort((a, b) => byName2(a.m, b.m)); return G.shows = out;
}
const byName2 = (a, b) => abc(a.n, b.n) || a.id - b.id;
const pickSpot = ({m, x, y, el}) => {
  const same = cur === m, at = x === undefined ? null : [m.id, x, y];
  if (same || depth > DEEP) closePane(); else hidePane();
  if (!same) openMap(m.id, at, false);
  else if (at) { const X = (x + .5) * CELL, Y = (y + .5) * CELL; if (!wide.matches) jump(0); local.fly(X, Y, Math.max(local.s, 1.5)); local.pulse = {x: X, y: Y, t: performance.now()}; pick(x, y); }
  if (el && wide.matches) showEntry(el);
};

/* ---------- the categories. A row: {goal: keys, one is enough; k: key of its checkbox, dex: number for two of them; of: how many the choice has, when it counts once; n: name as HTML; at: spots; sub: text below} ---------- */
/* on no map: what it evolves from, or whose egg it is */
const origin = i => { const [from, words, item] = master.from[GEN2 ? 2 : 1][i], n = rich(master.dex[from - 1]); return words ? `Evolves from ${n} ${words}${item ? ' ' + nm(item) : ''}` : `Hatches from an egg of ${n}`; };
/* a species to see and not to have: only a Seen box, and who shows it */
function seenRow(i) {
  const at = shows()[i] || [], by = master.by[G.game][i]; return {dex: i, only: true, goal: ['seen' + i], of: 1, n: dexName(i), at, sub: at.length > 1 ? `Trainers on ${at.length} maps` : at.length ? `${rich(at[0].who)}, ${esc(at[0].m.n)}` : by ? esc(by.join(', ')) : ''};
}
const dexName = i => `<i>${String(i).padStart(3, '0')}</i>${rich(master.dex[i - 1])}`;
/* [rows, rows this game cannot have, goals, rows only to be seen] */
function species0() {
  const g = G.game, full = fullOn(), can = full ? master.ob : master.own, own = new Set(can[g]), goals = dexGoals(merged(), full), l = goals.flatMap(q => q.map(i => [i, q])), at = homes();
  const other = i => { const has = q => q !== g && can[q].includes(i), l = mates().filter(has), l1 = l.length ? l : Object.keys(SAVES).filter(q => has(q) && isJP(q) === isJP(g)); return nameList(l1.length ? l1 : Object.keys(SAVES).filter(q => has(q) && !isJP(q))); };
  const row = ([i, q]) => ({dex: i, goal: q.map(n => 'own' + n), of: q.length, n: dexName(i), at: at[i] || [], sub: !own.has(i) ? other(i) : at[i] ? '' : origin(i)});
  const mine = l.filter(q => own.has(q[0])).map(row), more = [], away = []; if (!full) {
    const had = new Set(goals.flat()), here = new Set(master.see[g]); for (const i of [...new Set(merged().flatMap(q => master.see[q]))].sort((a, b) => a - b)) if (!had.has(i)) here.has(i) ? more.push(seenRow(i)) : away.push({...seenRow(i), sub: nameList(merged().filter(q => master.see[q].includes(i)))});
    if (filterNow() === 'miss') {                           // a choice that is made leaves the list, but Seen may still want the others
      const saw = i => got({goal: ['seen' + i], dex: i}, mark0), lack = new Set(seenGoals(merged(), false).filter(([q, n]) => q.filter(saw).length < n).flatMap(q => q[0]));
      for (const r of mine) if (r.of > 1 && got(r, mark0) && lack.has(r.dex) && !saw(r.dex) && !fateOf('seen' + r.dex)) more.push(seenRow(r.dex)); more.sort((a, b) => a.dex - b.dex);
    }
  }
  return [mine, [...l.filter(q => !own.has(q[0])).map(row), ...away], goals.map(q => q.map(n => 'own' + n)), more];
}
const keyRow = (goal, of) => k => { const at = (spots()[k] || []).filter(q => q.of === of).filter((q, i, l) => l.findIndex(p => p.m === q.m) === i); return {k, goal, of: goal.length, n: at[0].n, at, hid: at[0].hid, sub: at[0].sub}; };
const keyRows = (l, of = 'i') => l.flatMap(k => k.split('|').map(keyRow(k.split('|'), of)));
const special = () => G.list.flatMap(m => goals(m, [...m.pm, ...m.td].map(p => p.k)));
function category(id) {                                     // {name, goals for the count, groups: [heading, rows, map]}
  const n = info[G.key].n, full = fullOn(), f = id => itemsOf(G.key, id, full);
  if (id === 'lost') return {name: 'Missed', n: fates().lost.size, groups: lostRows};
  if (id === 'mon') { const [a, b, count, more] = species0(); return {name: 'Pok\u00e9mon', count, groups: () => [['', a], ['Only seen', more], ['Not in ' + SAVES[G.game], b]]}; }
  if (id === 'pm') { const l = special(); return {name: 'Gift, trade and overworld Pok\u00e9mon', count: l, groups: () => byMap(l.flatMap(q => q.map(keyRow(q, 'pm'))))}; }
  if (id === 'ev') return {name: 'Events', count: n.e.map(k => [k]), groups: () => byMap(keyRows(n.e, 'ev'))};
  const [name, list, lack] = {i: ['Map items', full ? n.i.flatMap(k => k.split('|')) : n.i, 'i'], key: ['Key items', f('key')], hm: ['HMs', f('hm')], out: ['Story items', f('out')], t: ['Trainers', trainersOf(G.key, full), 't']}[id];
  return {name, count: list.map(k => k.split('|')), groups: () => lack ? [...byMap(keyRows(list, lack)), ...(full ? [['Not in ' + SAVES[G.game], master.no[G.game][lack].map(([n, m, l, c]) => ({n: `${lack === 'i' ? nm(itemName(n)) : rich(n)}${c ? ` \u00d7${c}` : ''}`, sub: `${esc(m)} \u00b7 ${nameList(l)}`, at: []}))]] : [])] : [['', keyRows(list).map(r => ({...r, sub: r.at.length === 1 ? esc(r.at[0].m.n) : ''}))]]};
}
const byMap = l => { const by = new Map(); for (const r of l) { const m = r.at[0].m; if (!by.has(m)) by.set(m, []); by.get(m).push(r); } return [...by].sort((a, b) => byName2(a[0], b[0])).map(([m, q]) => [m.n, q, m]); };
const CATS = () => ['mon', 'pm', 'i', 'key', 'hm', 'out', 't', 'ev'];
/* "Missed" (delta): what fates().lost marks, from all of them together, last in the list and in no total. There only while something is missed; not under Have, nor among hits, where its rows stand in their own category.
   A row ticked in it stays, as elsewhere, until it is written again: `missed` is what was in it then. With nothing missed any more it goes at once */
let missed = new Set();
const catsNow = () => [...CATS(), ...(fates().lost.size && filterNow() !== 'have' && !findNow().length ? ['lost'] : [])];
function lostRows() {
  const of = id => category(id).groups().flatMap(q => q[1]).filter(r => r.goal && missed.has(mine1(r)[0]));
  return [['', of('mon')], ...byMap(['pm', 'i', 'key', 'hm', 'out', 't', 'ev'].flatMap(of).map(r => r.at.length === 1 && r.sub === esc(r.at[0].m.n) ? {...r, sub: ''} : r))];
}

/* ---------- the filter box. Every word in the name of a thing and one of its maps, or the number of a species. While it is used every category with a hit is open, but for those folded by hand (`folded`) ---------- */
const findNow = () => fold($('cFind').value).split(' ').filter(Boolean), isOpen = id => findNow().length ? !folded.has(id) : unfolded.has(id);
const bare = h => fold(plain(h.replace(/<i>.*?<\/i>/g, '').replace(/<svg.*?aria-label="(\w+)".*?<\/svg>/g, ' $1').replace(/<[^>]*>|&#?\w+;/g, ''))).replace('pokemon center', 'pokemon center pokecenter');
const fits = (r, words) => { if (r.dex && words.length === 1 && +words[0] === r.dex) return true; const l = bare(r.n) + (r.hid ? ' hidden ' : ' ') + (r.at.length ? '' : bare(r.sub || '')); return words.every(w => l.includes(w)); };      // not by place (delta): the list of maps does that
$('cFind').addEventListener('input', () => { folded.clear(); renderPane($('compBody').scrollTop); });
$('cFind').addEventListener('keydown', e => { const b = $('compBody').querySelector('li button'); if (e.key === 'Enter' && b && findNow().length && !e.isComposing) { e.preventDefault(); b.click(); } });
$('compBody').addEventListener('touchmove', () => $('cFind').blur(), {passive: true});

/* ---------- what is done ---------- */
/* another game's progress is read from storage each time and never kept or written */
const readOnly = g => { if (broken && done[g]) return done[g]; try { return new Set(JSON.parse(peek(SAVE + g)).k); } catch (e) { return new Set(); } };
const reread = () => { sets = {}; for (const g of merged()) sets[g] = g === G.game ? checks() : readOnly(g); };
function snapshot0() { if (!G) return; reread(); mark0 = {}; for (const g in sets) mark0[g] = new Set(sets[g]); }
const got = (r, s) => r.goal.some(k => r.dex ? Object.values(s).some(q => q.has(k)) : all(k, s[G.game]));
const mine1 = r => r.only ? r.goal : r.dex ? ['own' + r.dex] : [r.k];      // the row's own keys, where goal holds those of the whole choice
/* a row that is nothing to do any more: blocked by a choice or missed. With other games merged it may still come from one of those */
const over1 = r => !r.goal || r.dex && merged().length > 1 ? '' : fateOf(mine1(r)[0]);
const tallyOf = (l, dex) => [l.filter(goal => got({goal, dex}, sets)).length, l.length];

/* ---------- HTML ---------- */
function numbers() {
  const l = merged(), full = fullOn(); if (l.length === 1) return `<div class="quick">${fourHtml(four(G.game, sets[G.game]))}</div>`;
  const cell = ([a, b]) => `<td${a === b ? ' class="full"' : ''}>${a}/${b}</td>`, mons = dexGoals(l, full), any = (k, i) => l.some(g => sets[g].has(k + i));
  return `<table><thead><tr><td></td>${['Items', 'Trainers', 'Seen', 'Caught', 'Events'].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${l.map(g => `<tr><th scope="row">${shortName(g)}</th>${four(g, sets[g], full).map(cell).join('')}</tr>`).join('')}<tr class="sum"><th scope="row" colspan="3">${l.map(shortName).join(' + ')}</th>${cell(seenTally(seenGoals(l, full), i => any('seen', i)))}${cell([mons.filter(q => q.some(i => any('own', i))).length, mons.length])}<td></td></tr></tbody></table>`;
}
const letters = i => merged().filter(g => g !== G.game).map(g => { const s = sets[g], st = s.has('own' + i) ? 'caught' : s.has('seen' + i) ? 'seen' : ''; return st ? `<b class="${st}" role="img" aria-label="${SAVES[g]}: ${st}">${SAVES[g][0]}</b>` : ''; }).join('');
const rowSig = r => r.dex ? fateOf('own' + r.dex) + fateOf('seen' + r.dex) : fateOf(r.k);
const rowHtml = r => { rows.push(r); return (r.head ? `<li class="one">${r.head}</li>` : '') + liHtml(r, rows.length - 1); };
function liHtml(r, i) {
  r.sig = rowSig(r); const by = r.goal && shutBy(mine1(r)[0]), lost = r.goal && isLost(mine1(r)[0]), state = by ? 'Blocked by ' + esc(by) : lost ? 'Missed' : '', name = plain(r.n.replace(/<i>.*?<\/i>|<\/?x-name>/g, '').replace(/<svg.*?aria-label="(\w+)".*?<\/svg>/g, ' ($1)')), broken = r.hid && isBroken(r.k), small = r.hid || r.sub || state || r.where ? `<small>${[r.where, broken ? BROKEN : r.hid ? 'Hidden' : '', r.sub, state].filter(Boolean).join(' \u00b7 ')}</small>` : '', text = `<span>${r.n}</span>${broken ? '' : small}`;
  const boxes = r.only ? tick('seen' + r.dex, 'Seen ' + name, 'Seen') + '<span class="ck void" aria-hidden="true"><b></b><span>Caught</span></span>' : r.dex ? tick('seen' + r.dex, 'Seen ' + name, 'Seen') + tick('own' + r.dex, 'Caught ' + name, 'Caught') : tick(r.k, name);
  const c = [r.goal && got(r, sets) ? 'done' : '', state ? by ? 'shut' : 'lost' : '', r.of > 1 ? 'of' : ''].filter(Boolean).join(' '); return `<li data-r="${i}"${c ? ` class="${c}"` : ''}>${r.dex ? '' : boxes}${broken ? `<div class="broken"><button type="button">${text}</button>${small}</div>` : r.at.length ? `<button type="button"${r.at.length > 1 ? ' aria-expanded="false"' : ''}>${text}</button>` : `<p>${text}</p>`}${r.dex ? `<em>${letters(r.dex)}</em>${boxes}` : ''}</li>`;
}
/* A list is written in parts of some 40 rows: the first at once, more than a screen of it, the others one by one, so that nothing waits for 400 rows */
const COUNT = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven'], PART = 40; let todo = [], pumping = 0;                // [[where, () => HTML]]
function parts(c) {
  const f = filterNow(), words = findNow(), out = [[]], groups = c.groups(), end = {lost: [], shut: []}; let n = 0;
  const show = (r, m) => {
    if (c.n) return true;
    if (words.length && !fits(r, words)) return false;
    if (f === 'all') return true; if (f === 'have') return !!r.goal && got({goal: mine1(r), dex: r.dex}, mark0);
    if (r.goal && got(r, mark0)) return false; const o = over1(r); if (o) end[o].push({...r, where: m ? esc(m.n) : ''}); return !o;      // Missing: what cannot be had any more stands below the rest
  };
  const lists = groups.map(([head, l, m]) => [head, l.filter(r => show(r, m)), m]); lists.push(['Missed', end.lost], ['Blocked by a choice', end.shut]);
  for (const [head, left, m] of lists) {
    if (!left.length) continue; left.forEach((r, i) => { r.head = r.of > 1 && (!i || left[i - 1].goal !== r.goal && left[i - 1].goal.join() !== r.goal.join()) ? 'One of ' + COUNT[r.of] : ''; });
    for (let i = 0; i < left.length; i += PART) { if (n >= PART) { out.push([]); n = 0; } const q = left.slice(i, i + PART); n += q.length; out[out.length - 1].push([i ? '' : head, q, m]); }
  }
  return out.filter(p => p.length).map(p => () => p.map(([head, l, m]) => `${head ? m ? `<h4><button type="button" data-map="${m.id}">${esc(head)}</button></h4>` : `<h4>${head}</h4>` : ''}<ul>${l.map(rowHtml).join('')}</ul>`).join(''));
}
function pump(more) {                                       // write one part, then as many as more() asks for
  clearTimeout(pumping); if (!todo.length) return;
  do { const [d, html] = todo.shift(); d.insertAdjacentHTML('beforeend', html()); } while (todo.length && more && more());
  if (todo.length) pumping = setTimeout(pump, 0);
}
const badge = c => { if (c.n) return `<em>${c.n}</em>`; const [a, b] = tallyOf(c.count, c.name === 'Pok\u00e9mon'); return `<em${a === b ? ' class="all"' : ''}>${a}/${b}</em>`; };
const section = (id, c = category(id)) => `<section data-c="${id}"><h3><button type="button" aria-expanded="${isOpen(id)}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg><span>${c.name}</span>${badge(c)}</button></h3><div></div></section>`;
function renderPane(at) {
  if (level !== 3 || !G) return; const top = at >= 0 ? at : $('compBody').scrollTop, g = G.game;
  $('compTitle').textContent = SAVES[g] + ' completion';
  if (!info) { $('cTop').textContent = ''; $('cList').innerHTML = '<p class="note" role="status">Loading</p>'; loadInfo().then(() => renderPane(paneTop), () => { if (level === 3) $('cList').innerHTML = '<p class="warn" role="alert">List did not load</p><div class="row"><button type="button" id="cAgain">Try again</button></div>'; }); return; }
  if (!sets[g] || merged().some(q => !sets[q])) snapshot0(); else reread(); rows = []; missed = new Set(fates().lost);
  const words = findNow(), cats = catsNow(), hits = new Map(cats.filter(id => words.length || unfolded.has(id)).map(id => [id, parts(category(id))]));
  $('cTop').innerHTML = `${broken ? `<p class="warn">${NOSAVE}</p>` : ''}<div class="line" role="group" aria-label="Merge"><span>Merge</span>${mates().map(q => `<label class="ck"><input type="checkbox" data-merge="${q}"${merged().includes(q) ? ' checked' : ''}${q === g ? ' disabled' : ''}><span>${shortName(q)}</span></label>`).join('')}</div>
<div id="cNum">${numbers()}</div>${sw('cFull', fullOn(), 'Full Completion Mode')}${radios(' show', 'Show', 'name="cShow"', [['all', 'All'], ['miss', 'Missing'], ['have', 'Have']].map(([v, text]) => ({v, text, on: v === filterNow()})))}`;
  $('cList').innerHTML = `${cats.map(id => words.length && !hits.get(id).length ? '' : section(id)).join('')}`;
  todo = cats.filter(id => isOpen(id) && hits.get(id).length).flatMap(id => { const d = $('compBody').querySelector(`[data-c=${id}] > div`); return hits.get(id).map(h => [d, h]); });
  $('cHits').textContent = words.length ? `${$('compBody').querySelectorAll('section').length} categories` : '';
  pump(() => $('compBody').scrollHeight < top + 2 * $('compBody').clientHeight); $('compBody').scrollTop = top;
}
function syncMissed() {                                      // it comes, goes or has other rows; those above it are not touched
  const body = $('compBody'), old = body.querySelector('[data-c=lost]'), on = catsNow().includes('lost'), {lost} = fates(), d0 = old && old.lastElementChild;
  if (!on) { if (old) { const at = old.contains(document.activeElement); todo = todo.filter(q => q[0] !== d0); old.remove(); if (at) body.querySelector('section:last-child h3 button').focus({preventScroll: true}); } return; }
  const now = new Set([...lost, ...(old ? [...missed].filter(has) : [])]); if (old && now.size === missed.size && [...now].every(k => missed.has(k))) return;
  missed = now; if (!old) $('cList').insertAdjacentHTML('beforeend', section('lost')); if (!isOpen('lost')) return;
  const d = body.querySelector('[data-c=lost] > div'), a = document.activeElement, k = d.contains(a) && a.dataset.k, top = body.scrollTop;
  todo = todo.filter(q => q[0] !== d); d.textContent = ''; todo.push(...parts(category('lost')).map(h => [d, h])); pump(() => body.scrollHeight < top + 2 * body.clientHeight); body.scrollTop = top;
  const i = k && d.querySelector(`input[data-k="${k}"]`); if (i) i.focus({preventScroll: true});
}
function syncPane() {                                       // after a tick here or in another tab: same rows, new state
  if (!info || !$('cNum')) return; reread(); const others = merged().length > 1;
  syncMissed(); $('cNum').innerHTML = numbers(); for (const s of $('compBody').querySelectorAll('section')) s.querySelector('h3 em').outerHTML = badge(category(s.dataset.c));
  for (const i of $('compBody').querySelectorAll('input[data-k]')) { i.checked = has(i.dataset.k); i.disabled = implied(i.dataset.k); }
  for (const l of $('compBody').querySelectorAll('li[data-r]')) {
    const r = rows[l.dataset.r]; if (r.goal && rowSig(r) !== r.sig) { const a = document.activeElement, k = l.contains(a) && a.dataset.k; l.outerHTML = liHtml(r, l.dataset.r); if (k) $('compBody').querySelector(`li[data-r="${l.dataset.r}"] input[data-k="${k}"]`).focus({preventScroll: true}); continue; }
    if (r.goal) l.classList.toggle('done', got(r, sets)); if (r.dex && others) l.querySelector('em').innerHTML = letters(r.dex);
  }
}
const redo = id => { snapshot0(); renderPane(); const el = id && $('compBody').querySelector(id); if (el) el.focus({preventScroll: true}); };
$('compBody').addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.k) return tickBox(i);
  if (i.id === 'cFull') { setOpt({full: i.checked}); if (cur) { freeze(); redraw(); } region.dirty(); local.dirty(); redo('#cFull'); }
  if (i.name === 'cShow') { setOpt({f: i.value}); redo('input[name=cShow]:checked'); }
  if (i.dataset.merge) { const l = [...$('compBody').querySelectorAll('[data-merge]:checked')].map(q => q.dataset.merge); setOpt({merge: [...opts.merge.filter(g => !mates().includes(g)), ...(l.length > 1 ? l : [])]}); redo(`[data-merge=${i.dataset.merge}]`); }
});
$('compBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'cAgain') return renderPane();
  if (b.dataset.map) return pickSpot({m: G.maps[b.dataset.map]});
  if (b.dataset.at) return pickSpot(rows[b.closest('li').dataset.r].at[b.dataset.at]);
  const s = b.closest('section'), li = b.closest('li');
  if (!li) {                                                // a category
    const id = s.dataset.c, on = !isOpen(id); if (findNow().length) on ? folded.delete(id) : folded.add(id); else on ? unfolded.add(id) : unfolded.delete(id); b.setAttribute('aria-expanded', on);
    const d = s.lastElementChild; todo = todo.filter(q => q[0] !== d); d.textContent = '';
    if (id === 'lost') missed = new Set(fates().lost);
    if (on) { todo.unshift(...parts(category(id)).map(h => [d, h])); pump(); } else s.scrollIntoView({block: 'nearest'}); return;
  }
  const at = rows[li.dataset.r].at; if (at.length === 1) return pickSpot(at[0]);
  const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on);      // on several maps: choose one
  if (on) li.insertAdjacentHTML('beforeend', `<div class="on">${at.map((q, i) => `<button type="button" data-at="${i}">${esc(q.m.n)}</button>`).join('')}</div>`); else li.lastElementChild.remove();
});
