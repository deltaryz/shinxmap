/* shinxmap, 1 of 11: what the browser remembers. Options, checked keys per game, and what a map counts.
   These files are plain scripts that share one global scope and load in this order: store, data, view, draw, info, nav, options, import, export, comp, main.
   Only main.js starts anything. Both pages (gen1/, gen2/) use all of them; <body data-gen> tells them apart. */
'use strict';
const VERSION = '2.4.44', GEN2 = document.body.dataset.gen === '2';
const $ = id => document.getElementById(id);
const CELL = 16, CHUNK = 512, CACHE_PX = matchMedia('(pointer:coarse)').matches ? 14e6 : 64e6;   // 56 MB of canvases for iPhone Safari, 256 MB on a computer: rebuilding them while panning is slow
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DESKTOP = !matchMedia('(pointer:coarse)').matches;   // everything on the map: on by default here, off on phones and tablets (delta)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KIND = {warp: '#ffd23f', lift: '#ffd23f', script: '#ffd23f', edge: '#ff5fa2', hole: '#ff5fa2'};
/* the last game and colors, per page. Losing these does not matter, so a refusal is ignored; progress goes through put() below, which reports it */
const store = {
  key: (k, gen2 = GEN2) => (gen2 ? 'gen2.' : 'kanto.') + k,
  get(k) { try { return localStorage.getItem(store.key(k)); } catch (e) { return null; } },
  set(k, v, gen2) { try { localStorage.setItem(store.key(k, gen2), v); } catch (e) { /* private mode */ } },
};

/* ---------- options and progress, shared by both pages ----------
   shinxmap.v1.options       {on, hide, hb, roam, spot, id: {game: trainer ID}}; full: Full Completion Mode, null until it is set by hand; merge: [games]; f: filter of the pane; until 2.3.0 also pick: {file: game}, and id by file
   shinxmap.v1.save.<game>   {"k": [keys]}; keys name bits of the game's own save (README), seen25 and own25 are dex numbers; sav: a save file was imported
   shinxmap.v1.at.<game>     {p: [map, x, y], r: [[species, map]]} from that file.   shinxmap.v1.undo: what the last import changed */
const SAVES = {red: 'Red', blue: 'Blue', yellow: 'Yellow', gold: 'Gold', silver: 'Silver', crystal: 'Crystal'};
const FILE = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};      // the data file of each game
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
  /* layers: everything on the map, set by hand. Until 2.4.43 only `all`, whose false was also written when nobody had touched the button */
  const layers = typeof o.layers === 'boolean' ? o.layers : o.all === true ? true : null;
  return {on: !!o.on, hide: !!o.hide, hb: !!o.hb, roam: !!o.roam, spot: o.spot !== false, vig: o.vig !== false, hd: !!o.hd, layers, all: layers === null ? DESKTOP : layers, full: typeof o.full === 'boolean' ? o.full : null, merge: Array.isArray(o.merge) ? o.merge.filter(g => SAVES[g]) : [], f: ['all', 'miss', 'have'].includes(o.f) ? o.f : null, v: plainObj(o.v), pick: plainObj(o.pick), id: plainObj(o.id)};
}
const done = {};                                            // game -> Set of keys
let opts = readOpts();
function readSave(g) { const v = parse(SAVE + g, v => v && Array.isArray(v.k)); return done[g] = v ? new Set(v.k.filter(k => typeof k === 'string' && KEY.test(k))) : broken && done[g] || new Set(); }
const writeSave = (g, set) => { done[g] = set; return put(SAVE + g, JSON.stringify({k: [...set].sort()})); };
const setOpt = o => { opts = {...(broken ? opts : readOpts()), ...o}; put(OPTS, JSON.stringify(opts)); };
/* Full Completion Mode: what the player chose; before a choice it is on as soon as any game has an imported save */
const imported = () => Object.keys(SAVES).some(g => done[g] ? done[g].has('sav') : /"sav"/.test(peek(SAVE + g) || ''));
const fullOn = () => opts.full === null ? imported() : opts.full;
const checks = () => done[G.game] || readSave(G.game);      // the game on screen is the tracked game
const all = (k, set) => k.split('|').every(q => set.has(q));  // a row can stand for several keys
const has = k => opts.on && !!k && all(k, checks());
let gone = null, reveal = false;                      // what was complete when this map was opened
const hidden = k => opts.on && opts.hide && !reveal && !!k && isGone(k);
const isGone = k => !!gone && all(k, gone);
const back2 = k => opts.on && opts.hide && reveal && isGone(k) && has(k);   // brought back by "Show completed items"
const LIME = '#b6f23c', FLY = '#00e5ff';
const placed = m => m.keys || (m.keys = [...new Set([...(m.vk || []), ...(m.hk || []), ...m.xk, ...[...m.tr, ...m.pm, ...m.td].map(t => t.k)].filter(Boolean))]);
/* what a map counts: things you do once (choose one of several: one thing), without what comes back daily or weekly (m.rp) and without shops */
const goals = (m, l) => Object.values(l.filter(k => k && !m.rp.includes(k)).reduce((o, k) => { const q = m.mi[k], g = q && q[0] === 'one' ? q[1] : k; if (!(o[g] = o[g] || []).includes(k)) o[g].push(k); return o; }, {}));
const fights = m => m.fk || (m.fk = goals(m, [...m.tr, ...m.pm.filter(p => p.t === 'battle')].map(t => t.k)));
const things = m => m.ok || (m.ok = goals(m, [...(m.vk || []), ...(m.hk || []), ...m.xk]));                    // items, hidden items, gifts
const mine = m => m.pk || (m.pk = [...goals(m, [...m.pm.filter(p => p.t !== 'battle'), ...m.td].map(p => p.k)), ...monsOf(m, false).map(i => ['own' + i])]);      // Pokemon: gifts, trades, standing ones, species in this game's wild tables
const some = l => { const c = checks(); return [l.filter(q => q.some(k => c.has(k))).length, l.length]; };
const tally = m => [things(m), fights(m), mine(m)].map(some).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
const dexOf = n => G.dex[n];
function monsOf(m, all = true) {                             // dex numbers in the wild tables; all: also gifts, trades, prizes and overworld Pokemon
  const out = new Set(), walk = v => { if (Array.isArray(v)) typeof v[0] === 'string' && v.length > 2 && typeof v[1] === 'number' ? out.add(dexOf(v[0])) : v.forEach(walk); else if (v && typeof v === 'object') Object.entries(v).forEach(([k, q]) => { if (k === 'roam') q.forEach(n => out.add(dexOf(n))); else walk(q); }); };
  walk(m.e); if (!GEN2 && m.water) walk(G.rods);
  if (all) for (const n of [...m.pm.filter(p => p.t !== 'battle').flatMap(p => p.sp || [p.n]), ...m.td.flatMap(t => [t.get, t.evo]), ...m.sh.flatMap(q => q.l.filter(r => r[2]).map(r => r[0]))]) out.add(dexOf(n));
  out.delete(undefined); return [...out];
}
