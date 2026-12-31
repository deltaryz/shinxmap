/* shinxmap, 11 of 15: importing a save file. sav.js does the reading and loads when the first file is chosen; nothing is stored before a button is pressed. */
'use strict';
/* ---------- save files. The reader (sav.js) loads when the first file is chosen ---------- */
const AT = 'shinxmap.v1.at.', UNDO = 'shinxmap.v1.undo', drop = k => { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } };
let ats = {}, lastUndo = null, imp = null, asked = 0;
const spotOf = g => { if (ats[g] === undefined) { const v = parse(AT + g, v => v && typeof v === 'object' && Array.isArray(v.r)); ats[g] = v || null; } return ats[g]; };
/* shinxmap.v1.report.<game>: what holds() in sav.js read in the last save imported, for report.js; .report.undo: {g, r: the one before it}. On this device only: no backup has it, and it goes with the progress it came with. Kept in memory where there is no room for it */
const REPORT = 'shinxmap.v1.report.', isReport = v => !!v && v.v === 1 && Array.isArray(v.p) && Array.isArray(v.x) && Array.isArray(v.t); let reports = {}, lastReport = null;
const readReport = (k, ok) => { try { const v = JSON.parse(localStorage.getItem(k)); return ok(v) ? v : null; } catch (e) { return null; } }, reportOf = g => reports[g] === undefined ? reports[g] = readReport(REPORT + g, isReport) : reports[g];
const keep = (k, v) => { drop(k); if (v) try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* no room: progress comes first */ } }, keepReport = (g, r) => { reports[g] = r; keep(REPORT + g, r); };
const undoOf = () => lastUndo || (lastUndo = parse(UNDO, v => v && SAVES[v.g] && Array.isArray(v.k)));
const placeOf = n => GEN2 ? info ? byName(info[G.key].maps[n]) : undefined : G.maps[n];

const script = f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `../shared/${f}?v=${VERSION}`; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(f)); }; document.head.append(s); });
const loadReader = () => Promise.all([loadInfo(), window.fzstd || script('fzstd.js'), window.shinxSave || script('sav.js')]);
async function takeFiles(files) {
  const me = ++asked; imp = null; card('Import save', '<p>Reading</p>', [['no', 'Cancel']]);
  const fail = t => { if (me === asked) card('Import save', `<p class="warn" role="alert">${esc(t)}</p>`, [['no', 'Close']]); };
  try { await loadReader(); } catch (e) { return fail('Save reader did not load, check connection'); }
  const saves = []; let error = null;
  for (const f of files.slice(0, 20)) {
    let d; try { if (f.size > shinxSave.MAX) { error = error || shinxSave.SAY.big; continue; } d = new Uint8Array(await f.arrayBuffer()); } catch (e) { error = error || 'Unreadable file'; continue; }
    if (me !== asked) return;
    if (d[0] === 123 && d.length < 1e6 && /"app":\s*"shinxmap"/.test(new TextDecoder().decode(d))) { error = error || 'shinxmap backup, use Restore'; continue; }
    let q; try { q = shinxSave.read(d, f.name); } catch (e) { q = {saves: [], error: shinxSave.SAY.broken}; }
    saves.push(...q.saves); error = error || q.error;
  }
  if (me !== asked) return;
  if (!saves.length) return fail(error);
  imp = {saves, s: null, g: null}; if (saves.length === 1) choose(0); else pickSave();
}
const clock = s => `${s.time[0]}:${String(s.time[1]).padStart(2, '0')}`, titled = s => s.hint ? SAVES[s.hint] : s.games.map(g => SAVES[g]).join(' or ');
const pickSave = () => card('Which save?', `<div class="saves">${imp.saves.map((s, i) => `<button type="button" data-save="${i}"><b>${titled(s)}</b><span>${esc([s.name, `${s.badges} badge${s.badges === 1 ? '' : 's'}`, clock(s)].filter(Boolean).join(', '))}</span></button>`).join('')}</div>`, [['no', 'Cancel']]);
function choose(i) { const s = imp.s = imp.saves[i]; imp.g = s.games.length === 1 ? s.games[0] : s.hint; summary(); }
const found = g => new Set([...shinxSave.keys(imp.s, info[FILE[g]]), 'sav']), kept = g => broken && done[g] || readSave(g);
/* who the save belongs to: [name, badges, play time], kept with the position until the game is reset */
const facts = l => Array.isArray(l) ? `<dl>${['Trainer', 'Badges', 'Play time'].map((n, i) => [n, l[i]]).filter(q => q[1] !== '' && q[1] != null).map(q => `<div><dt>${q[0]}</dt><dd>${esc(String(q[1]))}</dd></div>`).join('')}</dl>` : '';
function summary() {
  const {s, g} = imp, v = g || s.games[0], gen2 = !isGen1(v), h = [];
  if (s.games.length > 1) h.push(radios('', 'Which game?', 'name="impGame"', s.games.map(q => ({v: q, on: q === g, text: SAVES[q]}))));
  h.push(`${facts([s.name, s.badges, clock(s)])}<div class="quick">${fourHtml(four(v, found(v)))}</div>`);
  if (s.from === 'backup') h.push('<p class="warn">Main copy damaged, using backup copy</p>');
  if (gen2 !== GEN2) h.push(`<p>Goes to the Gen ${gen2 ? 2 : 1} map.</p>`);
  const full = g && kept(g).size, off = !g;
  card(g ? SAVES[g] : `${s.games.slice(0, -1).map(q => SAVES[q]).join(', ')} or ${SAVES[s.games[s.games.length - 1]]}?`, h.join(''), full ? [['merge', 'Merge', off], ['replace', 'Replace', off], ['no', 'Cancel']] : [['replace', 'Import', off], ['no', 'Cancel']]);
}
function card(title, html, buttons) {
  const first = $('imp').hidden; $('imp').hidden = false; $('menu').inert = $('comp').inert = $('sheet').inert = $('region').inert = $('bar').inert = true; $('tip').hidden = true;
  $('imp').innerHTML = `<div class="card"><h3 id="impTitle" tabindex="-1">${esc(title)}</h3>${html}<div class="acts">${buttons.map(([id, t, off]) => `<button type="button" data-do="${id}"${off ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`;
  if (first || !$('imp').contains(document.activeElement)) $('impTitle').focus({preventScroll: true});
}
function closeImport() {
  asked++; imp = null; $('imp').hidden = true; $('imp').textContent = ''; $('menu').inert = $('comp').inert = false;
  $('sheet').inert = $('bar').inert = level > 0; $('region').inert = level > 0 || !!cur;
}
async function applyImport(merge) {
  const {s, g} = imp, v = FILE[g], old = kept(g), next = found(g); const told = info[v].is || {};
  for (const k of old) if (merge || /^r\d:/.test(k) && !told[k]) next.add(k);        // Replace keeps the rematches a save cannot tell
  lastUndo = {g, k: [...old], at: spotOf(g), id: myId(g), on: opts.on, hb: opts.hb}; put(UNDO, JSON.stringify(lastUndo));
  writeSave(g, next); ats[g] = {p: s.pos, r: s.roam, of: [s.name, s.badges, clock(s)]}; put(AT + g, JSON.stringify(ats[g]));
  setOpt({on: true, ...(!isGen1(g) ? {id: {...opts.id, [g]: s.id}, hb: opts.hb || lastUndo.id !== s.id} : {})});      // a new trainer: the scores of the headbutt trees go on (delta). The same one again: as it was left
  let now = null; try { now = s.holds(); } catch (e) { /* damaged */ } lastReport = {g, r: reportOf(g)}; keep(REPORT + 'undo', lastReport); keepReport(g, now);
  said = ''; imp = null; if (!GAMES.includes(g)) { store.set('ver', g, !GEN2); if (goOver(g)) return; }
  imported(g); if (GAMES.includes(g) && g !== G.game) await setVersion(g);
  refresh();
}
const imported = g => card(`${SAVES[g]} imported`, broken ? `<p class="warn">${NOSAVE}</p>` : '', [['undo', 'Undo'], ['no', 'Done']]);
/* a save of the other generation: its page opens at that game and says there what was imported (delta). Not where nothing can be stored: the progress would be gone */
const LANDED = 'shinxmap.imported', goOver = g => { if (broken || !/\/gen[12]\/(index\.html)?$/.test(location.pathname)) return false; try { sessionStorage.setItem(LANDED, g); } catch (e) { return false; } closeImport(); location.href = `../gen${GEN2 ? 1 : 2}/index.html`; return true; };
function landed() { let g = null; try { g = sessionStorage.getItem(LANDED); sessionStorage.removeItem(LANDED); } catch (e) { /* private mode */ } if (g && G && g === G.game) imported(g); }
function undoImport() {
  const u = undoOf(); if (!u) return;
  writeSave(u.g, new Set(u.k.filter(k => typeof k === 'string' && KEY.test(k)))); ats = {}; if (u.at) put(AT + u.g, JSON.stringify(u.at)); else drop(AT + u.g);
  const was = lastReport || readReport(REPORT + 'undo', v => !!v && !!v.g); keepReport(u.g, was && was.g === u.g && isReport(was.r) ? was.r : null); lastReport = null; drop(REPORT + 'undo');
  const id = !isGen1(u.g) ? {...opts.id, [u.g]: u.id ?? null} : opts.id;
  lastUndo = null; drop(UNDO); setOpt({id, on: !!u.on, ...(typeof u.hb === 'boolean' ? {hb: u.hb} : {})}); said = 'Import undone.'; refresh();
}
$('imp').addEventListener('change', e => { if (e.target.name === 'impGame') { imp.g = e.target.value; summary(); const r = $('imp').querySelector('input:checked'); if (r) r.focus({preventScroll: true}); } });
$('imp').addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === $('imp')) return closeImport(); if (!b || b.disabled) return;
  if (b.dataset.save) return choose(+b.dataset.save);
  const d = b.dataset.do; if (d === 'no') closeImport(); else if (d === 'undo') { undoImport(); closeImport(); } else applyImport(d === 'merge');
});
const dropped = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragover', e => { if (dropped(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; document.body.classList.add('drag'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
addEventListener('drop', e => { if (!dropped(e)) return; e.preventDefault(); document.body.classList.remove('drag'); const l = [...e.dataTransfer.files]; if (l.length && G) takeFiles(l); });
