/* shinxmap, 1 of 15: what the browser remembers. Options, checked keys per game, and what a map counts.
   These files are plain scripts that share one global scope and load in this order: store, data, view, anim, draw, sprites, info, mech, nav, options, import, export, report, comp, main.
   Only main.js starts anything. Both pages (gen1/, gen2/) use all of them; <body data-gen> tells them apart. */
'use strict';
const VERSION = '2.19.86', GEN2 = document.body.dataset.gen === '2';
const $ = id => document.getElementById(id);
/* Firefox sends a canvas that is copied from to the graphics chip again at every copy, changed or not (bugzilla 2097484): half the time of a frame. A picture made with transferToImageBitmap() stays there. So on Firefox, and only there, what is finished is kept as such a picture: easel(), frozen() and giveBack() in view.js */
const ICE = /Gecko\/\d/.test(navigator.userAgent) && typeof OffscreenCanvas === 'function' && !!OffscreenCanvas.prototype.transferToImageBitmap;
const CELL = 16, CHUNK = 512, CACHE_PX = matchMedia('(pointer:coarse)').matches ? Math.min(28e6, Math.max(14e6, 5 * screen.width * screen.height * devicePixelRatio ** 2)) : ICE ? Math.min(64e6, Math.max(32e6, 5 * screen.width * screen.height * devicePixelRatio ** 2)) : 64e6;   // five screens full: 56 MB of canvases on an iPhone 12 mini, 77 on an iPad, 112 at the most; 256 on a computer, there 128 in Firefox, which has each picture twice, in main memory and on the chip (more only where five screens are more). With less the map in view is thrown out and made anew in every frame
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KIND = {warp: '#ffd23f', lift: '#ffd23f', script: '#ffd23f', edge: '#ff5fa2', hole: '#ff5fa2'};
/* the last game and colors, per page. Losing these does not matter, so a refusal is ignored; progress goes through put() below, which reports it */
const INSIDE = true;                                       // the interiors stand around the overworld until the button is used
const store = {
  key: (k, gen2 = GEN2) => (gen2 ? 'gen2.' : 'kanto.') + k,
  get(k) { try { return localStorage.getItem(store.key(k)); } catch (e) { return null; } },
  set(k, v, gen2) { try { localStorage.setItem(store.key(k, gen2), v); } catch (e) { /* private mode */ } },
};

/* ---------- options and progress, shared by both pages ----------
   shinxmap.v1.options       {on, hide, hb, roam, spot, world, small: low buttons on a phone, details: moving tiles on the overworld and on an open map, spr: pictures of the Pokemon in the text, loop: those with an animation (Crystal) play without end, balls: catch rates per ball, tenths: those with a decimal, tips: the bubble at the first tap of a finger in the text or on the picture of an open map, rooms: the button for the interiors, null until it is used, id: {game: trainer ID}}; merge: [games]; f: filter of the pane; until 2.3.0 also pick: {file: game}, and id by file; until 2.19.47 also full, which is ignored
   A game without a region in its name is the US one; the Japanese ones are red-jp, green, blue-jp, yellow-jp, gold-jp, silver-jp and crystal-jp. kanto.region and gen2.region: us or jp, the one used last on that page (main.js)
   shinxmap.v1.save.<game>   {"k": [keys]}; keys name bits of the game's own save (README), seen25 and own25 are dex numbers; sav: a save file was imported
   shinxmap.v1.report.<game>, shinxmap.v1.report.undo: the team and boxes of that file, for the exported image (import.js)
   shinxmap.v1.at.<game>     {p: [map, x, y], r: [[species, map]]} from that file.   shinxmap.v1.undo: what the last import changed */
const SAVES = {red: 'Red', blue: 'Blue', yellow: 'Yellow', 'red-jp': 'Red (JP)', green: 'Green (JP)', 'blue-jp': 'Blue (JP)', 'yellow-jp': 'Yellow (JP)', gold: 'Gold', silver: 'Silver', crystal: 'Crystal', 'gold-jp': 'Gold (JP)', 'silver-jp': 'Silver (JP)', 'crystal-jp': 'Crystal (JP)'};
const FILE = {red: 'rb', blue: 'rb', yellow: 'y', 'red-jp': 'rg', green: 'rg', 'blue-jp': 'bj', 'yellow-jp': 'yj', gold: 'gs', silver: 'gs', crystal: 'c', 'gold-jp': 'gsj', 'silver-jp': 'gsj', 'crystal-jp': 'cj'};      // the data file of each game
const BASE = {rg: 'rb', bj: 'rb', yj: 'y', gsj: 'gs', cj: 'c'};      // the Japanese files hold only what differs from these (jp.py)
const isJP = g => FILE[g] in BASE, isGen1 = g => ['rb', 'y'].includes(BASE[FILE[g]] || FILE[g]), both = v => v + '-jp' in SAVES, shortName = g => SAVES[g].replace(' (JP)', '');
const OPTS = 'shinxmap.v1.options', SAVE = 'shinxmap.v1.save.', KEY = /^(?:sav|s\d{1,3}|(?:seen|own)\d{1,3}|(?:r[2-9]:)?(?:[eohctn]\d{1,4}|x:[A-Z0-9_]+:[a-z]+:[A-Z0-9_,]+))$/;
let broken = false;                                         // storage refused a read or a write
function peek(k) { try { return localStorage.getItem(k); } catch (e) { broken = true; return null; } }
function put(k, v) {
  const was = broken;
  try { localStorage.setItem(k, v); broken = localStorage.getItem(k) !== v; } catch (e) { broken = true; }
  if (was && !broken) for (const g of Object.keys(done)) writeSave(g, done[g]);      // saving works again: catch up
  return !broken;
}
const parse = (k, ok) => { const t = peek(k); if (t === null) return null; try { const v = JSON.parse(t); if (ok(v)) return v; } catch (e) { /* damaged */ } put(k + '.damaged', t); return null; };
const plainObj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
function readOpts() {
  const o = parse(OPTS, v => v && typeof v === 'object') || {};
  /* layers: everything on the map, on until it is switched off by hand (delta). Until 2.4.43 only `all`, whose false was also written when nobody had touched the button */
  const layers = typeof o.layers === 'boolean' ? o.layers : o.all === true ? true : null;
  return {on: !!o.on, hide: !!o.hide, hb: !!o.hb, roam: !!o.roam, spot: o.spot !== false, vig: o.vig !== false, lines: o.lines !== false, labels: o.labels !== false, names: o.names !== false, world: o.world !== false, details: o.details !== false, spr: o.spr !== false, loop: !!o.loop, balls: o.balls !== false, tenths: !!o.tenths, tips: o.tips !== false, hd: !!o.hd, small: !!o.small, layers, all: layers !== false, rooms: typeof o.rooms === 'boolean' ? o.rooms : null, inside: typeof o.rooms === 'boolean' ? o.rooms : INSIDE, merge: Array.isArray(o.merge) ? o.merge.filter(g => SAVES[g]) : [], f: ['all', 'miss', 'have'].includes(o.f) ? o.f : null, v: plainObj(o.v), pick: plainObj(o.pick), id: plainObj(o.id)};
}
/* the layers button of the overworld: off, there is nothing but the picture of the map (delta). FireRed has it too, though no `all` */
const layered = () => opts.layers !== false; let layersTo = on => ({all: on, layers: on});
const done = {};                                            // game -> Set of keys
let opts = readOpts();
const mouse = matchMedia('(hover:hover) and (pointer:fine)');      // the buttons are low already
const touchy = () => !mouse.matches || navigator.maxTouchPoints > 0 || matchMedia('(any-pointer:coarse)').matches;      // a finger can come, also beside a mouse
const soft = () => !mouse.matches && !calm.matches;         // on a screen for fingers the pictures in the text of a map that opens come in a short ripple
const sizes = () => document.documentElement.classList.toggle('low', opts.small && !mouse.matches); sizes();
function readSave(g) { fate = null; const v = parse(SAVE + g, v => v && Array.isArray(v.k)); return done[g] = v ? new Set(v.k.filter(k => typeof k === 'string' && KEY.test(k))) : broken && done[g] || new Set(); }
const writeSave = (g, set) => { fate = null; done[g] = set; return put(SAVE + g, JSON.stringify({k: [...set].sort()})); };
const setOpt = o => { opts = {...(broken ? opts : readOpts()), ...o}; put(OPTS, JSON.stringify(opts)); setMode(); sizes(); };
const checks = () => done[G.game] || readSave(G.game);      // the game on screen is the tracked game
const all = (k, set) => k.split('|').every(q => set.has(q) || altOn(q, set));  // a row can stand for several keys
const has = k => opts.on && !!k && all(k, checks());
let gone = null, reveal = false;                      // what was complete when this map was opened
const hidden = k => opts.on && opts.hide && !reveal && !!k && isGone(k);
const isGone = k => !!gone && !!k && all(k, gone);      // no key: a lock the game keeps no flag for
/* ---------- blocked and missed: worked out from the ticks (G.ch and G.ms, made by rules.py), never stored ---------- */
let fate = null;                                            // {g, shut: key -> name of what was chosen instead, made: keys of settled choices, lost: keys, sig}
const NONE = {shut: new Map(), made: new Set(), lost: new Set(), fled: new Set(), sig: ''};
function fates() {
  if (!opts.on || !G) return NONE; if (fate && fate.g === G) return fate;
  const c = checks(), own = n => c.has('own' + n), shut = new Map(), made = new Set(), lost = new Set(), fled = new Set(), block = (k, by) => { if (!c.has(k)) shut.set(k, by); };
  for (const {o, e} of G.ch || []) {
    if (e) continue;                                        // the Odd Egg: any of them can still be bred
    const took = o.map(q => q.k.some(k => c.has(k))), has1 = o.map((q, i) => took[i] || [...q.d, ...q.f].some(own)), other = (l, i) => { const j = l.findIndex((y, j) => y && j !== i); return j < 0 ? null : j; };
    if (has1.some(Boolean)) for (const q of o) for (const k of q.k) made.add(k);
    o.forEach((q, i) => {
      const a = other(took, i), b = a === null ? other(has1, i) : a; if (b === null) return;
      if (a === null ? !has1[i] : !took[i]) for (const k of q.k) block(k, o[b].n);
      if (!has1[i]) for (const n of [...q.d, ...q.f]) { block('own' + n, o[b].n); if (!o[b].s.includes(n)) block('seen' + n, o[b].n); }
    });
  }
  const yes = p => p.split('&').every(k => k === 'own>1' ? [...c].filter(q => q.startsWith('own')).length > 1 : c.has(k));
  for (const r of G.ms || []) if (!(c.has('sav') ? r.h : r.s) && r.p.some(yes)) for (const k of r.k) if (!c.has(k) && !shut.has(k)) lost.add(k);
  /* a battle that comes once with a species found nowhere else, fought in an imported save and the species not caught (delta): defeated, fled from or lost to. The game does not say which */
  if (c.has('sav')) for (const r of G.ms || []) if (r.s && !r.k.some(k => c.has(k))) for (const k of r.p.flatMap(p => p.split('&'))) if (c.has(k)) fled.add(k);
  return fate = {g: G, shut, made, lost, fled, sig: [...shut.keys(), '-', ...made, '-', ...lost, '-', ...fled].join()};
}
const shutBy = k => k ? fates().shut.get(k.split('|')[0]) : undefined, isLost = k => !!k && fates().lost.has(k.split('|')[0]), isFled = k => !!k && fates().fled.has(k);
const fateOf = k => shutBy(k) ? 'shut' : isLost(k) ? 'lost' : '';
/* the mark of an entry as it stands: [gone, one, shut or lost, line], or undefined. A choice that has been made needs no mark, nor does what was taken or beaten in time (delta) */
function markOf(m, k) {
  const q = m.mi[k], by = shutBy(k); if (by) return ['shut', 'Blocked by ' + by]; if (!q) return undefined;
  if (isLost(k) || isFled(k)) return ['lost', q[1]];
  return fates().made.has(k) || q[0] === 'gone' && has(k) ? undefined : q;
}
const markSig = m => fates().sig + '|' + Object.keys(m.mi).filter(has).join();      // what the marks on the page of a map were worked out from
const back2 = k => opts.on && opts.hide && reveal && isGone(k) && has(k);   // brought back by "Show completed items"
const LIME = '#b6f23c', FLY = '#00e5ff';
const placed = m => m.keys || (m.keys = [...new Set([...(m.vk || []), ...(m.hk || []), ...m.xk, ...[...m.tr, ...m.pm, ...m.td].map(t => t.k)].filter(Boolean))]);
/* key of a choice -> the choice, which counts once */
const choiceOf = k => { if (!G.sets) { G.sets = new Map(); (G.ch || []).forEach((c, i) => { for (const o of c.o) for (const q of o.k) G.sets.set(q, 'choice' + i); }); } return G.sets.get(k); };
/* what a map counts: things you do once (choose one of several: one thing), without what comes back daily or weekly (m.rp), without shops and without what is Unobtainable */
const never = k => isBroken(k) || !!G.nv && G.nv.includes(k);
const goals = (m, l) => Object.values(l.filter(k => k && !m.rp.includes(k) && !never(k)).reduce((o, k) => { const g = choiceOf(k) || k; if (!(o[g] = o[g] || []).includes(k)) o[g].push(k); return o; }, {}));
const fights = m => m.fk || (m.fk = goals(m, [...m.tr, ...m.pm.filter(p => p.t === 'battle')].map(t => t.k)));
const things = m => m.ok || (m.ok = goals(m, [...(m.vk || []), ...(m.hk || []), ...m.xk]));                    // items, hidden items, gifts
/* Pokemon count by species, however often they are on the map (delta). Of a choice, and of what an egg can hatch into, one is enough. [groups, each a list of what one way gives; free: what everyone gets] */
function kinds(m) {
  const one = {}, free = new Set(monsOf(m, false)), add = (g, l) => (one[g] = one[g] || []).push(l);
  for (const p of [...m.pm.filter(p => p.t !== 'battle' && !never(p.k)).map(p => [p.k, p.sp || [p.n]]), ...m.td.map(t => [t.k, [t.get, t.evo]])]) { const l = p[1].map(dexOf).filter(Boolean), g = choiceOf(p[0]); if (g) add(g, l); else if (l.length > 1 && m.pm.some(q => q.k === p[0] && q.sp)) l.forEach(i => add(p[0], [i])); else l.forEach(i => free.add(i)); }
  for (const q of m.sh) for (const r of q.l) if (r[2]) free.add(dexOf(r[0]));
  free.delete(undefined); return [Object.values(one), free];
}
const mine = m => m.pk || (m.pk = (([one, free]) => [...[...free].map(i => ['own' + i]), ...one.map(l => [...new Set(l.flat())]).filter(l => !l.some(i => free.has(i))).map(l => l.map(i => 'own' + i))])(kinds(m)));      // species to catch here
/* species to see here: those, and the teams. A rival has one of several teams: of what only some ways show, as many as the shortest way shows. [[dex numbers], how many of them]. Needs master */
const EVERY = ['Phone rematch', 'The second grunt'];         // teams that all come, one after another
function sights(m) {
  if (m.sk) return m.sk; const [one, free] = kinds(m), ways = [...one], team = p => (p || []).map(q => teamDex(q[0])).filter(Boolean);
  for (const p of m.pm) if (p.t === 'battle') free.add(dexOf(p.n));
  for (const t of m.tr) { if (never(t.k)) continue; const l = [t.p, ...(t.re || []).map(q => q.p)].map(team); if (l.length === 1 || EVERY.includes(t.re[0].t)) l.flat().forEach(i => free.add(i)); else ways.push(l); }
  free.delete(undefined); const some1 = new Set(ways.flat(2).filter(i => !free.has(i)));
  for (const w of ways) for (const i of w[0]) if (w.every(l => l.includes(i))) { free.add(i); some1.delete(i); }
  let need = 0; if (some1.size) { let all = [[]]; for (const w of ways) all = all.flatMap(a => w.map(l => [...a, l])); const apart = all.filter(a => new Set(a.map(l => l.join())).size === a.length), n = (apart.length ? apart : all).map(a => new Set(a.flat().filter(i => some1.has(i))).size); need = Math.min(...n); }      // a rival never has the player's own starter
  return m.sk = [...[...free].map(i => [[i], 1]), ...(need ? [[[...some1], need]] : [])];
}
const some = l => { const c = checks(); return [l.filter(q => q.some(k => all(k, c))).length, l.length]; };
const sawOf = m => { const c = checks(); return sights(m).reduce(([a, b], [l, n]) => [a + Math.min(n, l.filter(i => all('seen' + i, c)).length), b + n], [0, 0]); };
const tally = m => [things(m), fights(m), mine(m), events(m)].map(some).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
const dexOf = n => G.dex[n];
/* the same for a name in a team: from the list of all species, since G.dex has only those of this game's own places. That list (master, comp.json) comes a moment after the page */
let nums = null; const teamDex = n => (nums = nums || new Map(master.dex.map((n, i) => [n, i + 1]))).get(n);
function monsOf(m, all = true) {                             // dex numbers in the wild tables; all: also gifts, trades, prizes and overworld Pokemon
  const out = new Set(), walk = v => { if (Array.isArray(v)) typeof v[0] === 'string' && v.length > 2 && typeof v[1] === 'number' ? out.add(dexOf(v[0])) : v.forEach(walk); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, q]) => { if (k === 'roam') q.forEach(n => out.add(dexOf(n))); else walk(q); }); };
  walk(m.e); if (!GEN2 && m.water) walk(G.rods);
  if (all) for (const n of [...m.pm.filter(p => p.t !== 'battle').flatMap(p => p.sp || [p.n]), ...m.td.flatMap(t => [t.get, t.evo]), ...m.sh.flatMap(q => q.l.filter(r => r[2]).map(r => r[0]))]) out.add(dexOf(n));
  out.delete(undefined); return [...out];
}
