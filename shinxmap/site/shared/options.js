/* shinxmap, 8 of 12: the options screen, backups and the four numbers above the list. */
'use strict';
function hbBox() {
  if (!GEN2 || !G) return;
  const on = opts.hb && !!cur && !!(cur.hb && cur.hb.length); $('hbBox').hidden = !on; if (!on) return;      // over the open map, when it has trees
  $('hbBox').innerHTML = myId() === null ? 'Needs Trainer ID (options)' : TIERS.map((t, i) => `<span>${tierIcon(t[2])}${t[0]} ${['80%', '50%', '10%'][i]}</span>`).join('');
}

/* ---------- options ---------- */
const sw = (id, on, text) => `<label class="sw"><span>${text}</span><input type="checkbox" role="switch" id="${id}"${on ? ' checked' : ''}><i></i></label>`;
/* every game with progress, imported or ticked by hand: what the import window shows, always in view, and a reset that asks for the name (delta) */
const wipeOf = g => `<div class="wipe" data-g="${g}"><b>${SAVES[g]}</b>${facts((spotOf(g) || {}).of)}<div class="quick"></div><details><summary>Reset ${SAVES[g]}</summary><p class="note">Type ${SAVES[g]} to erase</p><div class="row"><input class="wText" type="text" aria-label="Type ${SAVES[g]} to erase" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><button type="button" class="wGo" disabled>Erase ${SAVES[g]}</button></div></details></div>`;
const wipeNumbers = () => { for (const d of $('optBody').querySelectorAll('.wipe')) d.querySelector('.quick').innerHTML = fourHtml(four(d.dataset.g, kept(d.dataset.g))); };
/* Safari itself, not the browsers that name it too, and not from the Home Screen */
const SAFARI = /safari/i.test(navigator.userAgent) && !/chrom|android|crios|fxios|edg|opr|opt\/|duckduckgo|gsa\//i.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches;
let pasted = null, said = '';
function renderOpts() {
  const g = G.game, h = [];
  if (broken) h.push(`<p class="warn">${NOSAVE}</p>`);
  if (GEN2) {
    h.push(sw('oTree', opts.hb, 'Headbutt scores'));
    if (opts.hb) h.push(`<div class="sub"><label class="id">Trainer ID<input id="oId" type="text" inputmode="numeric" maxlength="5" placeholder="0 to 65535" value="${myId() === null ? '' : myId()}"></label><p id="idBad" class="warn" role="status"></p></div>`);
  }
  h.push(sw('oLines', opts.lines, 'Show connections'));
  h.push(sw('oVig', opts.vig, 'Selection vignette'));
  h.push(sw('oWorld', opts.world, 'Animate world map'));
  h.push(sw('oDetails', opts.details, 'Animate map details screen'));
  if (dense()) h.push(sw('oHd', opts.hd, 'Use retina resolution'));
  h.push('<section id="trackOpts"><h3>Progress tracker</h3>');                          // also while tracking is off (delta)
  h.push(sw('oHide', opts.hide, 'Hide completed items')); if (spotOf(g)) h.push(sw('oSpot', opts.spot, 'Save position'));
  h.push(`<h4>Save file</h4><div class="row"><label class="file">Import save<input type="file" id="iFile"></label>${undoOf() ? '<button type="button" id="iUndo">Undo import</button>' : ''}</div>`);
  h.push(`<h4>Backup</h4>${SAFARI ? '<p class="note">Safari can clear progress after 7 days of use without a visit here. Home Screen apps exempt.</p>' : ''}<div class="row"><button type="button" id="bCopy">Copy</button><button type="button" id="bSave">Download</button><button type="button" id="bLoad" aria-expanded="${pasted !== null}">Restore</button></div>`);
  if (pasted !== null) h.push(`<div id="paste"><textarea id="bText" aria-label="Backup text" placeholder="Paste a backup" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea><label class="file">Choose a file<input type="file" id="bFile" accept=".json,.txt,application/json,text/plain"></label><div id="bInfo"></div></div>`);
  h.push(`<p id="bSaid" role="status">${esc(said)}</p>`);
  const active = Object.keys(SAVES).filter(q => kept(q).size); h.push(`${active.length ? `<div id="active"><h4>Active Progress</h4>${active.map(wipeOf).join('')}</div>` : ''}</section>`);
  $('optBody').innerHTML = h.join(''); if (!info && $('optBody').querySelector('.wipe')) loadInfo().then(wipeNumbers, () => {}); else wipeNumbers();
  if (pasted) checkPaste();
}
const counts = l => Object.keys(SAVES).map(g => [g, l[g].filter(k => k !== 'sav').length]).filter(q => q[1]).map(q => `${SAVES[q[0]]} ${q[1]}`).join(', ');
const backup = () => { const saves = {}; for (const g of Object.keys(SAVES)) saves[g] = [...(broken && done[g] || readSave(g))].sort(); return JSON.stringify({app: 'shinxmap', v: 1, date: new Date().toISOString().slice(0, 10), saves}); };
function readBackup(t) {
  let b; try { b = JSON.parse(t.trim()); } catch (e) { return 'Incomplete backup'; }
  if (!b || b.app !== 'shinxmap' || !b.saves || typeof b.saves !== 'object') return 'Not a shinxmap backup';
  if (b.v !== 1) return 'Backup from a newer version';
  const out = {};
  for (const g of Object.keys(SAVES)) { const l = b.saves[g] === undefined ? [] : b.saves[g]; if (!Array.isArray(l) || !l.every(k => typeof k === 'string' && KEY.test(k))) return `${SAVES[g]} part damaged`; out[g] = l; }
  return out;
}
function checkPaste() {
  const box = $('bInfo'); if (!pasted.trim()) { box.innerHTML = ''; return; }
  const b = readBackup(pasted);
  if (typeof b === 'string') { box.innerHTML = `<p class="warn" role="alert">${b}</p>`; return; }
  const now = {}; for (const g of Object.keys(SAVES)) now[g] = [...(broken && done[g] || readSave(g))];
  box.innerHTML = `<p class="note">${[['Backup', counts(b)], ['Now', counts(now)]].filter(q => q[1]).map(q => `${q[0]}: ${q[1]}.`).join('<br>')}</p><button type="button" id="bGo">Replace all progress</button>`;
}
const say = t => { said = t; if ($('bSaid')) $('bSaid').textContent = t; };
$('optBody').addEventListener('change', e => {
  const i = e.target, id = i.id;
  if (id === 'oHd') { setOpt({hd: i.checked}); relayout(); }
  else if (id === 'oVig') setOpt({vig: i.checked});
  else if (id === 'oWorld') { setOpt({world: i.checked}); region.dirty(); }
  else if (id === 'oDetails') { setOpt({details: i.checked}); local.dirty(); }
  else if (id === 'oLines') { setOpt({lines: i.checked}); refresh(); }
  else if (id === 'oHide') { setOpt({hide: i.checked}); refresh(); }
  else if (id === 'oTree') { setOpt({hb: i.checked}); refresh(); if (i.checked && myId() === null) $('oId').focus(); return; }
  else if (id === 'oSpot') { setOpt({spot: i.checked}); refresh(); }
  else if (id === 'iFile') { const l = [...i.files]; i.value = ''; if (l.length) takeFiles(l); return; }
  else if (id === 'bFile') { const f = i.files[0]; if (f) f.text().then(t => { pasted = t; if ($('bText')) { $('bText').value = t; checkPaste(); } }, () => say('Unreadable file')); return; }
  else return;
  const again = $(id); if (again) again.focus({preventScroll: true});
});
$('optBody').addEventListener('input', e => {
  const i = e.target;
  if (i.id === 'oId') {
    const t = i.value.trim(), ok = /^\d{1,5}$/.test(t) && +t <= 65535; $('idBad').textContent = t && !ok ? '0 to 65535' : '';
    if (ok || !t) { setOpt({id: {...opts.id, [G.game]: ok ? +t : null}}); hbBox(); region.dirty(); local.dirty(); if (cur) redraw(); }
  }
  if (i.className === 'wText') { const w = i.closest('.wipe'); w.querySelector('.wGo').disabled = i.value.trim().toLowerCase() !== SAVES[w.dataset.g].toLowerCase(); }
  if (i.id === 'bText') { pasted = i.value; checkPaste(); }
});
$('optBody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'bCopy') {
    const t = backup(), old = () => { const a = document.createElement('textarea'); a.value = t; a.readOnly = true; $('optBody').append(a); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch (err) { /* not allowed */ } a.remove(); say(ok ? 'Copied.' : 'Copying was blocked. Use Download.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => say('Copied.'), old); else old();
  }
  if (b.id === 'bSave') {
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([backup()], {type: 'application/json'}));
    a.href = u; a.download = `shinxmap-${new Date().toISOString().slice(0, 10)}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  if (b.id === 'iUndo') undoImport();
  if (b.id === 'bLoad') { pasted = pasted === null ? '' : null; said = ''; renderOpts(); (pasted === null ? $('bLoad') : $('bText')).focus(); }
  if (b.id === 'bGo') { const n = readBackup(pasted); if (typeof n === 'string') return; for (const g of Object.keys(SAVES)) { writeSave(g, new Set(n[g])); drop(AT + g); } drop(UNDO); lastUndo = null; ats = {}; pasted = null; said = broken ? '' : 'Restored.'; refresh(); }
  if (b.className === 'wGo' && !b.disabled) { const g = b.closest('.wipe').dataset.g; writeSave(g, new Set()); drop(AT + g); ats = {}; said = broken ? '' : `${SAVES[g]} erased.`; refresh(); }
});
/* ---------- the four numbers on top of the list ----------
   shared/saves.json (save_build.py) names the items and trainers, shared/comp.json (comp_build.py) the species and what no map holds.
   Off: what can be ticked on the maps with one cartridge and one save, a choice once. Full Completion Mode: everything, 151 or 251 species */
const ROAMERS = {243: 'Raikou', 244: 'Entei', 245: 'Suicune'};
let info = null, master = null, infoing = null;
const loadInfo = () => infoing || (infoing = Promise.all(['saves', 'comp'].map(f => readJson(`../shared/${f}.json`))).then(l => { master = l[1]; return info = l[0]; }, e => { infoing = null; throw e; }));
const dexList = (g, full) => full ? Array.from({length: FILE[g] === 'rb' || FILE[g] === 'y' ? 151 : 251}, (_, i) => i + 1) : master.sp[g];
/* what Seen and Caught count: lists of dex numbers, one of each is enough. A choice (master.one) is one list, unless another of the merged games has the species without one */
function dexGoals(games, full) {
  const l = [...new Set(games.flatMap(g => dexList(g, full)))].sort((a, b) => a - b); if (full) return l.map(i => [i]);
  const free = new Set(games.flatMap(g => master.sp[g].filter(i => !master.one[g].some(s => s.includes(i))))), sets = games.flatMap(g => master.one[g]), used = new Set(), out = [];
  for (const i of l) { if (used.has(i)) continue; const q = free.has(i) ? [i] : sets.find(s => s.includes(i)).filter(n => !free.has(n) && !used.has(n)); q.forEach(n => used.add(n)); out.push(q); }
  return out;
}
const itemList = (g, full) => { const f = master.f[FILE[g]], n = info[FILE[g]].n.i; return full ? [...new Set([...n.flatMap(k => k.split('|')), ...f.key, ...f.hm, ...f.out])] : n; };
const share = (l, c) => [l.filter(k => k.split('|').some(q => c.has(q))).length, l.length];
function four(g, c, full = fullOn()) {                      // [[done, all] for items, trainers, seen, caught]
  const mons = dexGoals([g], full), of = w => mons.map(q => q.map(i => w + i).join('|')); return [itemList(g, full), info[FILE[g]].n.t, of('seen'), of('own')].map(l => share(l, c));
}
const fourHtml = l => l.map(([a, b], i) => `<div${a === b ? ' class="all4"' : ''}><b>${a}/${b}</b> <span>${['Items', 'Trainers', 'Seen', 'Caught'][i]}</span></div>`).join('');
function quick() {
  const q = $('quick'), on = opts.on && !!info; q.hidden = !on; if (!on) return;
  q.setAttribute('aria-label', SAVES[G.game] + ' progress'); q.innerHTML = fourHtml(four(G.game, checks()));
}
