/* shinxmap, 7 of 15: the data beside or below an open map, as HTML text. With the tracker off no checkbox and no data-row is written at all. */
'use strict';
/* the names of items and moves, each its own element: the tooltip looks for these (main.js). told(): a sentence with such names in it, G.nm lists them (tips.py). Magnet Train, Charcoal maker and Thunder Badge are none */
const nm = s => `<x-name>${esc(s)}</x-name>`;
const told = s => { const l = G.nm || []; return l.length ? s.split(G.nmx || (G.nmx = new RegExp(`\\b(${l.map(n => n.replace(/\./g, '\\.')).join('|')})\\b(?! Train| maker| Badge)`))).map((t, i) => i % 2 ? nm(t) : esc(t)).join('') : esc(s); };
/* ---------- tables ---------- */
/* "Show per-ball catch rates": balls.js, its numbers and its pictures. With the option on they are part of the first load: the page's head asks for them, setVersion() in main.js waits for them. Else they come when it is switched on. Until they are there, and without them, the rows are as they are without the option */
let balls = null, ballsAsked = null, ballKind = '', ballTable = [], safari = false;      // ballKind and ballTable: what the table being written is, and its rows
const ballsLeft = new Set();                                // the files still on their way, for the bar of the loading screen
/* null: nothing to wait for. Else a promise, kept when all are there or one has failed; the next call after that tries again */
function askBalls(game = G.game) {
  if (!opts.balls || balls || !PICS[game]) return null; if (ballsAsked) return ballsAsked; const asked = early.balls; early.balls = null;
  const got = (f, p) => { ballsLeft.add(f); hear(`Loading ${f}`); return p.then(v => { ballsLeft.delete(f); hear(`Loaded ${f}`); return v; }); }, sheet = new URL(`../shared/balls.png?v=${VERSION}`, location.href).href;
  return ballsAsked = Promise.all([got('balls.json', readJson('../shared/balls.json', asked, undefined, 0)), got('balls.js', script('balls.js')), got('balls.png', new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = sheet; }))]).then(([d]) => { shinxBalls.start(d, sheet); balls = shinxBalls; if (cur && opts.balls) keepRow(redraw); }).catch(() => { ballsAsked = null; });
}
/* with "Show per-ball catch rates" another text (balls.js), else exactly the one from before there was the option */
const mon = e => { const b = opts.balls && balls ? balls.row(e, ballKind, ballTable) : '', c = 'mon' + withSlot() + (b && ' bl'); return `<div${opts.on ? cls('own' + dexOf(e[0]), c) : ` class="${c}"`}>${slot(e[0])}<div>${b || `<b>${rich(species(e[0]))}</b><i>${e[1].toFixed(1)}%</i><br><small>Lv ${e[2].replace('-', '\u2013')}</small><small>catch ${e[3] === null ? '?' : e[3]}</small>`}</div>${dexCheck(e[0])}</div>`; };
/* checkboxes. With the tracker off all of these return nothing. */
const cls = (k, c = '') => { const l = [c, has(k) ? 'done' : fateOf(k), back2(k) ? 'was' : ''].filter(Boolean).join(' '); return ` data-row="${k}"${l ? ` class="${l}"` : ''}`; };
const tick = (k, name, text = '', fate = fateOf(k)) => !opts.on || !k ? '' : `<label class="ck"><input type="checkbox" data-k="${esc(k)}"${fate ? ` class="${fate}"` : ''} aria-label="${esc(name + (fate ? fateSay(k) : ''))}"${has(k) ? ' checked' : ''}${implied(k) ? ' disabled' : ''}>${text ? `<span>${text}</span>` : ''}</label>`;
const fateSay = k => shutBy(k) ? ', blocked by ' + shutBy(k) : isLost(k) ? ', missed' : '';
const dexCheck = n => { const i = dexOf(n), s = plain(species(n)); return opts.on && i ? `<div class="dex">${tick('seen' + i, 'Seen ' + s, 'Seen')}${tick('own' + i, 'Caught ' + s, 'Caught')}</div>` : ''; };
const allDone = n => `<p class="note all">All done (${n})</p>`;
/* a list without its hidden rows: rows is [key, html] */
const listed = (rows, wrap = h => h) => { const left = rows.filter(q => !hidden(q[0])); return left.length || !rows.length ? wrap(left.map(q => q[1]).join('')) : allDone(rows.length); };
const mons = l => listed(l.map(e => ['own' + dexOf(e[0]), mon(e)]));
/* one wild table: [encounter rate, rows]. The rate belongs behind the section title (delta), so table() only notes it and ratedTitle() writes it. */
let shownRate = '';
const table = ([rate, l] = [0, []], kind = '') => { ballKind = safari ? 'safari' : kind; ballTable = l; shownRate = rate ? ratePct(rate) : ''; return `<div class="cols"><div>${l.length ? mons(l) : ''}</div></div>`; };
const ratedTitle = (name, html, note, rate = shownRate) => `<h3>${name}</h3>${rate ? `<i class="rate">Rate ${rate}</i>` : ''}${note ? `<p class="note">${note}</p>` : ''}${html}`;
const team = p => p.map(p => `<div class="pk${withSlot()}">${slot(p[0])}<b>${rich(p[0])}</b> L${p[1]}${p[3] ? ` <em>holds ${nm(p[3])}</em>` : ''}<ul>${p[2].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
/* rematches: r2:<key>, r3:<key> ... beside the key of the first battle. They have checkboxes but no part in any total. */
const again = t => t.k ? (t.re || []).filter(q => q.t === 'Phone rematch').map((q, i) => `r${i + 2}:${t.k}`) : [];
const rowKey = t => t.k ? [t.k, ...again(t)].join('|') : t.k;
/* in the text a trainer is done when what the battle brings is taken as well */
const cardKey = (m, t) => t.k ? [...new Set([rowKey(t), ...wonFrom(m, t).map(q => q.k)])].join('|') : t.k;
const wonList = (m, t) => { const l = wonFrom(m, t); return l.length ? `<div class="items won"><span class="prize">Reward:</span>${l.map(q => { const n = q.mon ? species(q.n) : itemName(q.n), h = item(q.k === t.k ? undefined : q.k, plain(n), `${q.x},${q.y}`, (q.mon ? `${rich(n)} L${q.l}` : nm(n)) + mark(m, q.k)); return q.mon ? `${slot(q.n)}<span id="p${q.i}">${h}</span>${dexCheck(q.n)}` : h; }).join('')}</div>` : ''; };
// Rival starter -> the player's original choice, not the rival's evolution. The rival takes the one that beats the player's.
const playerStarter = q => ({Totodile: 'Cyndaquil', Croconaw: 'Cyndaquil', Feraligatr: 'Cyndaquil', Chikorita: 'Totodile', Bayleef: 'Totodile', Meganium: 'Totodile', Cyndaquil: 'Chikorita', Quilava: 'Chikorita', Typhlosion: 'Chikorita'})[plain(q.p[q.p.length - 1][0])];
/* the box of a trainer, or one for each battle: behind the name when there is room, else below it, always at the right edge (delta) */
function battles(t) {
  const who = `#${t.id} ${plain(trainerName(t))}`, more = again(t); if (!more.length) return tick(t.k, who);
  return opts.on ? `<div class="again">${[t.k, ...more].map((k, i) => tick(k, `${who}, ${i ? 'rematch ' + i : 'first battle'}`, i + 1)).join('')}</div>` : '';
}
const teamAt = {};                                          // which team of a trainer is open
function teams(m, t) {                                      // one team at a time, with a switch when there are more
  const l = [{p: t.p || [], n: t.n, t: t.th}, ...(t.re || [])]; if (l.length === 1) return team(l[0].p);
  const id = `${G.key}-${m.id}-${t.id}`, kind = l[1].t, keys = [t.k, ...again(t)];
  const phone = kind === 'Phone rematch', name = (q, i) => kind === 'Depends on your starter' ? playerStarter(q) : kind === 'The second grunt' ? `Grunt ${i + 1}` : phone ? i ? `Rematch ${i}` : 'First' : t.th ? q.t : `Team ${i + 1}`;
  const next = opts.on && phone && t.k ? Math.max(0, keys.findIndex(k => !has(k))) : 0, at = Math.min(teamAt[id] === undefined ? next : teamAt[id], l.length - 1);   // tracking: the first battle left
  const short = phone && l.length > 3;
  return `${kind === 'Depends on your starter' ? '<p class="note">Player’s starter</p>' : ''}${tabs(radios(' teams', kind === 'Depends on your starter' ? 'Player’s starter' : 'Team', `name="team-${id}" data-team="${id}"`, l.map((q, i) => ({v: i, on: i === at, say: name(q, i), text: short ? i + 1 : t.th ? q.t.split(' ').pop() : name(q, i)}))), l.map((q, i) => `<div data-party="${i}"${i === at ? '' : ' hidden'}>${t.th ? `<h5>${esc(q.t)}</h5>` : ''}${q.n && q.n !== t.n ? `<h5>${esc(q.n)}</h5>` : ''}${team(q.p)}</div>`).join(''))}`;
}
/* a row of choices: options are {v: value, text, on: chosen, say: spoken name when the text is only a letter or a number} */
const radios = (cls, label, attrs, options) => `<div class="days${cls}" role="radiogroup" aria-label="${label}">${options.map(o => `<label><input type="radio" ${attrs} value="${o.v}"${o.say ? ` aria-label="${o.say}"` : ''}${o.on ? ' checked' : ''}><span${o.say ? ' aria-hidden="true"' : ''}>${o.text}</span></label>`).join('')}</div>`;
/* tabs and what they switch, as one box: the choices are its top row. Boxes can be nested (rod, then time of day). */
const tabs = (bar, body) => `<div class="tabs">${bar}${body}</div>`;
const HOURS = ['Morning', 'Day', 'Night'];
/* variants of one table (time of day, rod, swarm, tree) share one row of radio buttons; the choice is kept in opts.v and holds on every map.
   data: what each option would show, null when it does not exist here. Equal data everywhere: shown once, no row. */
const VARIANTS = {time: ['Time of day', HOURS], rod: ['Rod', ['Old Rod', 'Good Rod', 'Super Rod']], swarm: ['Swarm', ['No swarm', 'Swarm']], tree: ['Tree', ['Rare', 'Good', 'Bad']]};
const hourNow = () => { const h = new Date().getHours(); return h >= 4 && h < 10 ? 0 : h >= 10 && h < 18 ? 1 : 2; };
function variants(id, kind, data, show) {
  const [label, names] = VARIANTS[kind], keys = data.map(d => JSON.stringify(d)), here = names.map((n, i) => i).filter(i => data[i] != null);
  if (!here.length) return '';
  if (here.every(i => keys[i] === keys[here[0]])) return (kind === 'rod' ? `<h4>${here.map(i => nm(names[i])).join(', ')}</h4>` : '') + show(here[0]);
  const v = opts.v[kind], want = Number.isInteger(v) ? v : kind === 'time' ? hourNow() : 0, at = here.includes(want) ? want : here.filter(i => i < want).pop() ?? here[0];
  return tabs(radios(' pick', label, `name="${kind}-${id}" data-pick="${kind}"`, here.map(i => ({v: i, on: i === at, text: kind === 'rod' ? nm(names[i]) : (kind === 'tree' ? tier(i) : '') + names[i]}))), show(at));
}
const byTime = (e, id, key) => variants(id, 'time', HOURS.map((n, i) => e[key] && e[key][i]), i => table(e[key][i]));
/* CheckEncounterRoamMon, the same in all three games: 25 of 256 encounters for each one that is on this route. Level 40, catch rate 3 */
const roamers = e => [0, e.roam.map(n => [n, 25 / 2.56, '40', 3])];
const grassName = m => (GEN2 ? !m.cave : m.t === 0 || m.t === 3 || m.t === 23) ? 'Grass' : 'Wild Pok\u00e9mon';
function gen2Wild(m, h) {
  const e = m.e, sec = (id, name, html, note, rate) => h.push(`<section data-s="${id}">${ratedTitle(name, html, note, rate)}</section>`);
  if (e.bug) sec('bug', 'Bug-Catching Contest', table([0, e.bug], 'bug'), 'Tuesday, Thursday, Saturday');
  const SWARM = `<p class="note">After ${m.sw}\u2019s phone call</p>`;
  const swarm = (id, normal, key, show) => variants(id, 'swarm', [e[normal], e[key]], i => (i ? SWARM : '') + show(i ? key : normal));
  if (e.g || e.sg) sec('grass', grassName(m), swarm('grass', 'g', 'sg', k => byTime(e, 'grass', k)));
  if (e.s || e.ss) sec('surf', 'Surfing', swarm('surf', 's', 'ss', k => table(e[k])));
  const rod = (k, i) => { const at = [0, 0, 1].map(t => e[k][i] && [0, e[k][i][t]]); return variants('fish', 'time', at, t => table(at[t], 'fish')); };      // fish know only day and night
  if (e.r || e.sr) sec('fish', 'Fishing', swarm('fish', 'r', 'sr', k => variants('fish', 'rod', [0, 1, 2].map(i => e[k][i]), i => rod(k, i))), '', '50%');
  if (e.tree) sec('tree', nm('Headbutt') + ' trees', variants('tree', 'tree', [1, 0, 0].map((j, i) => [i, e.tree[j]]), i => { const t = table([0, e.tree[i ? 0 : 1]]); shownRate = ['80%', '50%', '10%'][i]; return t; }));
  if (e.rock) sec('rock', nm('Rock Smash'), table([0, e.rock[0]]), '', '40%');
  if (e.roam) sec('roam', 'Roaming', table(roamers(e)), 'While on this route, after Burned Tower');
}
const item = (k, name, at, html, to) => { const b = `<button type="button" ${to ? `data-go="${to}"` : `data-at="${at}"`}>${html}</button>`; return opts.on && k ? `<span${cls(k, 'it')}>${tick(k, name)}${b}</span>` : b; };
/* what depends on the day of the week; maps with a lot of it get one radio button per day */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
let today = null;
function weekRows(m, day) {
  return listed(m.wk.filter(w => day === undefined || w.d.includes(day)).map(w => [w.k, `<div${opts.on && w.k ? cls(w.k, 'wk') : ' class="wk"'}>${day === undefined ? `<b>${w.d.map(d => DAYS[d]).join(', ')}${w.w ? ', ' + w.w : ''}</b>` : w.w ? `<b>${w.w[0].toUpperCase() + w.w.slice(1)}</b>` : ''}<div class="items xt">${/ L\d+$/.test(w.t) ? slot(w.t.replace(/ L\d+$/, '')) : ''}${item(w.k, w.t, w.at.join(), told(w.t), w.to)}</div>${w.n ? `<p class="note">${told(w.n)}</p>` : ''}${w.l ? `<ul>${w.l.map(l => `<li>${nm(l[0])}<span>\u00a5${l[1]}</span></li>`).join('')}</ul>` : ''}</div>`]));
}
function week(m) {
  if (!m.wkr) return `<section data-s="week"><h3>Weekday</h3>${weekRows(m)}</section>`;
  if (today === null) today = new Date().getDay();
  return `<section data-s="week"><h3>Weekday</h3>${tabs(radios('', 'Day', 'name="day"', DAYS.map((d, i) => ({v: i, on: i === today, say: d, text: d[0]}))), `<div id="day">${weekRows(m, today)}</div>`)}</section>`;
}
/* ---------- shops, trades, gifts, overworld Pokemon, what can be missed ---------- */
const mark = (m, k) => { const q = markOf(m, k); return q ? missIcon(...q) : ''; };
const missLine = (q, of = '') => q ? `<p class="miss">${missIcon(q[0])}<span>${of}${told(q[1])}</span></p>` : '';      // of: whom it is about, as HTML
/* rows: [key, name]. One line per reason; names only when a list has more than one. */
function missNote(m, rows) {
  const by = new Map(); for (const [k, n] of rows) { const q = !hidden(k) && markOf(m, k); if (!q) continue; const t = q.join('|'); by.set(t, [...(by.get(t) || []), n]); }
  return [...by].map(([t, l]) => { const [kind, text] = t.split('|'); return by.size > 1 || kind === 'shut' ? missLine([kind, text[0].toLowerCase() + text.slice(1)], [...new Set(l)].map(nm).join(', ') + ': ') : missLine([kind, text]); }).join('');
}
/* what has to come first, or the only time of day: the name in front when the list has more than one row */
const condNote = (m, rows) => rows.filter(([k]) => m.cd[k] && !hidden(k)).map(([k, n]) => `<p class="note">${rows.length > 1 ? `${nm(n)}: ${told(m.cd[k][0].toLowerCase() + m.cd[k].slice(1))}` : told(m.cd[k])}</p>`).join('');
const condLine = (m, k) => m.cd[k] ? `<p class="note">${told(m.cd[k])}</p>` : '';
const dexRow = n => opts.on || picsOn() ? `<div class="mon${withSlot()}">${slot(n)}<b>${rich(species(n))}</b>${dexCheck(n)}</div>` : '';
function shopList(m) {
  const cost = (q, n) => q.c ? `${n} ${q.c}` : `\u00a5${n}`;
  return `<section data-s="shops"><h3>Shops</h3><div class="shops">${m.sh.map((q, i) => `<div class="shop" id="s${i}"><header><button type="button" data-at="${q.at}">${q.t}</button>${q.w && !(q.mi && q.mi[1] === q.w.replace(/^Until/, 'Gone after')) ? `<span>${told(q.w)}</span>` : ''}</header>${missLine(q.mi)}<ul>${q.l.map(([n, p, l, note]) => `<li${l && picsOn() ? ' class="wp"' : ''}>${l ? slot(n) : ''}<b>${l ? `${rich(species(n))} L${l}` : nm(itemName(n))}${note ? `<small>${told(note)}</small>` : ''}</b><span>${cost(q, p)}</span>${l ? dexCheck(n) : ''}</li>`).join('')}</ul></div>`).join('')}</div></section>`;
}
const STAT = GEN2 ? ['HP', 'Attack', 'Defense', 'Speed', 'Sp. Atk', 'Sp. Def'] : ['HP', 'Attack', 'Defense', 'Speed', 'Special'];
const stats = n => picsOn() ? `<div class="wp">${slot(n)}${statsOf(n)}</div>` : statsOf(n), statsOf = n => `<p class="ty"><b>${rich(species(n))}</b> ${G.st[n][1].join(', ')}</p><dl class="st" aria-label="Base stats">${G.st[n][0].map((v, i) => `<div><dt>${STAT[i]}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const entry = (k, id, c, html) => `<article class="tr${c && ' ' + c}${has(k) ? ' done' : fateOf(k) && ' ' + fateOf(k)}${back2(k) ? ' was' : ''}"${opts.on && k ? ` data-row="${esc(k)}"` : ''} id="${id}">${html}</article>`;
const tradeList = m => `<section data-s="trades"><h3>Trades</h3>${listed(m.td.map((t, i) => { const say = `Gives ${species(t.get)}, wants ${species(t.want)}`; return [t.k, entry(t.k, 'd' + i, 'swap', `<header><button type="button" data-at="${t.x},${t.y}" aria-label="Show this trade on the map">${signIcon('trade')}</button><b>${rich(say)}</b>${tick(t.k, 'Trade: ' + plain(say))}</header>${missLine(markOf(m, t.k))}${stats(t.get)}${t.evo ? stats(t.evo) : ''}<ul class="facts">${[`Nickname ${t.nick}`, ...t.f].map(x => `<li>${told(x)}</li>`).join('')}</ul>${dexCheck(t.get)}${t.evo && opts.on ? dexRow(t.evo) : ''}`)]; }))}</section>`;
function pmList(m, gift) {
  const l = m.pm.map((p, i) => [p, i]).filter(([p]) => (p.t === 'gift') === gift && !p.by), traps = l.filter(([p]) => p.h === TRAP);
  const rate = p => opts.balls && balls ? balls.stationary(p) : '';
  const row = ([p, i]) => { const n = species(p.n); return hidden(p.k) ? null : entry(p.k, 'p' + i, (gift ? 'mon1 gift' : 'mon1 stationary') + (isFled(p.k) ? ' lost' : '') + withSlot(), `${slot(p.n)}<header><button type="button" data-at="${p.x},${p.y}">${rich(n)} L${p.l}</button>${p.h ? `<span>${told(p.h)}</span>` : ''}${isFled(p.k) ? tick(p.k, plain(n) + ', fought and not caught').replace('<input ', '<input class="fled" ') : tick(p.k, plain(n))}</header>${rate(p)}${missLine(markOf(m, p.k))}${p.sp ? opts.on || picsOn() ? p.sp.map(dexRow).join('') : `<p class="note">${p.sp.map(rich).join(', ')}</p>` : p.t === 'battle' ? '' : dexCheck(p.n)}`); };
  const rows = l.filter(q => !traps.includes(q)).map(row), left = rows.filter(q => q !== null), h = [left.length || !rows.length ? left.join('') : allDone(rows.length)];
  if (traps.length) {
    const chips = l => l.map(([p, i]) => [p.k, `<span class="trap" id="p${i}">${slot(p.n)}${item(p.k, `${p.n}, floor trap ${p.x},${p.y}`, `${p.x},${p.y}`, `${rich(species(p.n))} L${p.l}`)}</span>`]), kinds = [...new Set(traps.map(([p]) => p.n))], all = [...new Set(traps.map(([p]) => `${plain(species(p.n))} L${p.l}`))].join('\\a '), ow = q => `<div class="items ow" style="--all:&quot;${esc(all)}&quot;">${q}</div>`;      // --all: every label, for app.css to make all buttons as wide as the widest
    const odds = [...new Map(traps.filter(([p]) => !hidden(p.k)).map(([p]) => [`${p.n}|${p.l}`, p])).values()].map(p => { const b = rate(p); return b ? `<div class="trap-odds"><b>${rich(species(p.n))} L${p.l}</b>${b}</div>` : ''; }).join('');
    h.push(`<h4>Floor traps</h4>${missLine(traps.map(([p]) => markOf(m, p.k)).find(Boolean))}${listed(chips(traps), ow)}${odds}${opts.on ? kinds.map(dexRow).join('') : ''}`);
  }
  return `<section data-s="${gift ? 'gifts' : 'overworld'}"><h3>${gift ? 'Gift Pok\u00e9mon' : 'Overworld Pok\u00e9mon'}</h3><div class="trs">${h.join('')}</div></section>`;
}
/* gifts are there once, trees grow back every day: a section each (delta) */
function extras(m, tree) {
  const row = (i, j) => { const K = m.xk[j], [k, x, y, n] = i, t = k === 'tree' ? 'Tree: ' : 'Gift: '; return [K, item(K, t + itemName(n), `${x},${y}`, t + nm(itemName(n)) + mark(m, K))]; };
  const weekly = new Set((m.wk || []).map(w => w.k)), list = m.xt.map((i, j) => [i, j]).filter(([i, j]) => (i[0] === 'tree') === tree && !weekly.has(m.xk[j]) && !i.by);      // weekday gifts have their own section
  if (!list.length) return '';
  const names = list.map(([i, j]) => [m.xk[j], itemName(i[3])]);
  return `<section data-s="${tree ? 'fruit' : 'extra'}"><h3>${tree ? 'Trees' : 'Gifts'}</h3>${missNote(m, names)}${condNote(m, names)}${listed(list.map(q => row(...q)), h => `<div class="items xt">${h}</div>`)}</section>`;
}
/* the six hidden items of Red (JP) and Green that share a flag: their keys name them, as they have no number of their own (the coins that share one do not count). The link is no part of the button beside it */
const isBroken = k => /^x:\w+:hidden:(?!COINS_)/.test(k);
const BROKEN = 'Broken hidden item (<a href="https://bulbapedia.bulbagarden.net/wiki/Broken_hidden_items" target="_blank" rel="noopener" aria-label="Info on broken hidden items, Bulbapedia, new tab">info</a>)';
const brokenRow = (k, html) => isBroken(k) ? `<div class="broken">${html}<small><span>${BROKEN}</span></small></div>` : html;
const hiddenLabel = (k, n) => `${n} (${isBroken(k) ? 'broken hidden item' : 'hidden'})`;      // on the maps
function renderInfo(m) {
  const e = m.e, h = [], key = []; askBalls(); safari = !GEN2 && m.id >= 217 && m.id <= 220;      // init_battle_variables.asm: SAFARI_ZONE_EAST to SAFARI_ZONE_CENTER
  if (m.m.some(k => k.c.length && k.k !== 'edge' && k.k !== 'hole')) key.push(['#ffd23f', 'door or warp']);
  if (m.m.some(k => k.k === 'edge')) key.push(['#ff5fa2', 'map edge']);
  if (m.m.some(k => k.k === 'hole')) key.push(['#ff5fa2', 'hole']);
  if (m.tr.length) key.push(['#ff7800', m.tr.some(t => t.s) ? 'trainer and sight line' : 'trainer']);
  if (m.td.length) key.push([, 'trade', signIcon('trade')]);
  if (m.sh.length) key.push([, 'shop', signIcon('shop')]);
  key.push(...mechLegend(m));
  if (m.vi.length) key.push(['#5a96ff', 'item']);
  if (m.hi.length) key.push(['#ff3b3b', 'hidden item']);
  for (const k of new Set(m.xt.filter(i => !i.by).map(i => XT[i[0]].join('|')))) key.push(k.split('|'));
  for (const t of ['gift', 'wild']) if (m.pm.some(p => !p.by && (p.t === 'gift') === (t === 'gift'))) key.push([PM[t][0], PM[t][2]]);
  if (m.tr.some(t => t.fl)) key.push([, 'Trainer-Fly glitch tile', FLYICON]);
  if (opts.hb && m.hb && myId() !== null) for (const t of TIERS) key.push([, t[0].toLowerCase() + ' tree', tierIcon(t[2])]);
  const marks = [...new Set([...Object.keys(m.mi), ...placed(m)])].map(k => markOf(m, k)).concat(m.sh.map(q => q.mi)); for (const k of ['gone', 'one', 'shut', 'lost']) if (marks.some(q => q && q[0] === k)) key.push([, MISS[k][2], missIcon(k)]);
  h.push(`<p class="key">${key.map(k => `<span>${k[2] || `<i style="border-color:${k[0]}"></i>`}${k[1]}</span>`).join('')}</p>`, opts.on ? '<div id="prog"></div>' : '', '<nav class="toc" aria-label="On this map"></nav>');

  h.push(preList(m), eventList(m));
  if (GEN2) gen2Wild(m, h); else {
  if (e.g[1].length) h.push(`<section data-s="grass">${ratedTitle(grassName(m), table(e.g))}</section>`);
  if (e.s[1].length) h.push(`<section data-s="surf">${ratedTitle('Surfing', table(e.s))}</section>`);
  if (m.water || e.r.length) {
    const rods = [m.water ? G.rods.old : null, m.water ? G.rods.good : null, e.r.length ? e.r : null];
    h.push(`<section data-s="fish">${ratedTitle('Fishing', variants('fish', 'rod', rods, i => table([rodRate(i, rods[i]), rods[i]])))}</section>`);
  }
  }

  const items = (l, ks, c) => listed(l.map((i, j) => [ks[j], brokenRow(ks[j], item(ks[j], itemName(i[2]), `${i[0]},${i[1]}`, nm(itemName(i[2])) + mark(m, ks[j])))]), h => `<div class="items ${c}">${h}</div>`), notes = (l, ks) => missNote(m, l.map((i, j) => [ks[j], itemName(i[2])]));
  if (m.tr.length) {
    h.push(`<section data-s="trainers"><h3>Trainers</h3>` + listed(m.tr.map(t => [cardKey(m, t),
      entry(cardKey(m, t), 't' + t.id, '', `${t.fl ? '<div class="hf"><div>' : ''}<header><button type="button" data-at="${t.x},${t.y}" aria-label="Show number ${t.id} on the map">${t.id}</button><b>${rich(trainerName(t))}</b>${t.fl ? '' : battles(t)}</header>${t.fl ? `<p class="fly"><button type="button" data-at="${t.fl[0]},${t.fl[1]}">${FLYICON}Trainer-Fly glitch tile</button>${t.fl[3] ? `<span>#${t.fl[3].join(', #')} sees it too</span>` : ''}</p></div>${battles(t)}</div>` : ''}${missLine(markOf(m, t.k))}${condLine(m, t.k)}${wonList(m, t)}` +
      teams(m, t))]), h => `<div class="trs">${h}</div>`) + '</section>');
  }
  if (m.vi.length) h.push(`<section data-s="items"><h3>Items</h3>${notes(m.vi, m.vk)}${items(m.vi, m.vk, '')}</section>`);
  if (m.hi.length) h.push(`<section data-s="hidden"><h3>Hidden items</h3>${notes(m.hi, m.hk)}${items(m.hi, m.hk, 'hid')}</section>`);
  h.push(lockList(m), obList(m), serveList(m));
  if (m.sh.length) h.push(shopList(m));
  if (m.td.length) h.push(tradeList(m));
  if (m.pm.some(p => p.t === 'gift' && !p.by)) h.push(pmList(m, true));
  if (m.pm.some(p => p.t !== 'gift')) h.push(pmList(m, false));
  if (m.xt.length) h.push(extras(m, false), extras(m, true));
  if (m.wk) h.push(week(m));

  // an exit shows its own tile on this map, the tile on the map goes through (delta); only an exit without a tile opens the other map from here. What leads to the same map is no exit (delta)
  // the line over an exit is only about that one: those with a line come after the others, each in a block of its own, and what is through a gate house at the very bottom (delta)
  const ways = new Map([['', []]]), noteOf = k => k.n || (k.k === 'lift' ? 'Elevator' : ''), rank = n => !n ? 0 : /^Through /.test(n) ? 2 : 1;
  m.m.forEach((k, i) => { const b = k.d.map((d, j) => d[0] === m.id ? '' : `<button type="button" class="${k.k}" ${k.c.length ? `data-at="${k.c[k.c.length >> 1]}"` : `data-way="${i},${j}"`}><i></i>${esc(G.maps[d[0]].n)}</button>`).join(''), n = noteOf(k); if (b) ways.set(n, [...ways.get(n) || [], `<div class="to">${b}</div>`]); });
  h.push(`<section data-s="ways"><h3>Exits</h3><div class="ways">${[...ways].filter(q => q[1].length).sort((a, b) => rank(a[0]) - rank(b[0])).map(([n, l]) => `<div>${n ? `<p>${told(n)}</p>` : ''}${l.join('')}</div>`).join('')}</div></section>`);
  writeParts(m, h.filter(Boolean));
  const toc = $('info').querySelector('.toc'); toc.textContent = '';
  for (const s of $('info').querySelectorAll('section[data-s]')) {   // from what was really rendered
    const t = s.querySelector('h3'), b = document.createElement('button'); t.tabIndex = -1; b.type = 'button'; b.dataset.to = s.dataset.s; b.textContent = t.textContent; toc.append(b);
  }
  progress(m); if (balls) balls.place(true);                // last: the balls stand on whole pixels of the screen, and what is above the rows moves them by parts of one
}
/* Laying out a long list of trainers takes far longer than making its HTML. So on the same map only the parts that differ from what was last written are replaced; each part is one element */
let written = {};
/* A map that opens on a phone: the text is all there at once, but what lies far below the window is laid out in the frames after the first, BRIEF characters of HTML at a time. brief: show() in nav.js is at it */
const BRIEF = 6000; let brief = false, tail = [], tailLater = 0;
function shorten(h) {
  cancelAnimationFrame(tailLater); tail = []; const l = $('info').children; let n = 0; h.forEach((t, i) => { if (i > 3 && n > BRIEF && l[i]) { l[i].toggleAttribute('data-wait', true); tail.push([l[i], t.length]); } n += t.length; });
  const next = () => { let n = 0; while (tail.length && n < BRIEF) { const [e, k] = tail.shift(); e.removeAttribute('data-wait'); n += k; } if (tail.length) tailLater = requestAnimationFrame(next); }; if (tail.length) tailLater = requestAnimationFrame(() => { tailLater = requestAnimationFrame(next); });
}
/* before anything below is looked for. The rows with balls get their final form here, as renderInfo() could not measure those that waited */
function wholeText() { if (!tail.length) return; cancelAnimationFrame(tailLater); for (const [e] of tail.splice(0)) e.removeAttribute('data-wait'); if (balls) balls.place(true); }
function writeParts(m, h) {
  letGo();
  const old = [...$('info').children], same = written.m === m && old.length === h.length;
  if (same) h.forEach((t, i) => { if (t !== written.h[i]) old[i].outerHTML = t; }); else { $('info').innerHTML = h.join(''); if (brief) shorten(h); }
  for (const e of $('info').querySelectorAll('.on')) e.classList.remove('on');
  written = {m, h, sig: markSig(m)};
}
function progress(m) {
  if (!opts.on || !$('prog')) return;
  if (!master) loadInfo().then(() => { if (cur === m) progress(m); }, () => {});
  const n = mineGone(m), out = [];
  for (const [l, one, many] of [[things(m), 'item', 'items'], [fights(m), 'trainer', 'trainers'], ['seen', 'Pok\u00e9mon seen', 'Pok\u00e9mon seen'], [mine(m), 'Pok\u00e9mon caught', 'Pok\u00e9mon caught'], [events(m), 'event', 'events']]) if (l.length) { const [a, b] = l === 'seen' ? master ? sawOf(m) : [0, 0] : some(l); if (!b) continue; out.push(`<li${a === b ? ' class="full"' : ''}>${a} of ${b} ${b === 1 ? one : many}</li>`); }
  $('prog').innerHTML = `${out.length ? `<ul>${out.join('')}</ul>` : ''}${broken ? `<p class="warn">${NOSAVE}</p>` : ''}${opts.hide && n ? `<button type="button" id="reveal" aria-pressed="${reveal}">${reveal ? 'Hide' : 'Show'} completed items (${n})</button>` : ''}`;
}
const NOSAVE = 'Browser not saving, progress lost on close';
const mineGone = m => { const w = monsOf(m, false).map(i => 'own' + i), row = new Map(m.tr.map(t => [t.k, rowKey(t)])); return [...new Set([...placed(m), ...mechKeys(m)]), ...w].filter(k => isGone(row.get(k) || k)).length; };
