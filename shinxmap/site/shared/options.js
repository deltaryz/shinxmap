/* shinxmap, 10 of 15: the options screen, backups and the five numbers above the list. */
'use strict';
/* ---------- options ---------- */
/* the tooltips of the switches (delta), one line each: id: text. sw() puts it on the switch, main.js shows it: to a mouse and the keyboard as over a name, to a finger with the tap that switches */
const SAYS = {
  oTree: 'Headbutt encounters are determined with your Trainer ID',
  oVig: 'Highlighted objects darken the map around them',
  oHd: 'Render at full screen resolution, may reduce performance',
  oLoop: 'Only affects games with animated sprites (Crystal)',
  oSpot: 'Marks where you last saved, from an imported save',
};
const sw = (id, on, text) => `<label class="sw"${SAYS[id] ? ` data-line="${SAYS[id]}"` : ''}><span>${text}</span><input type="checkbox" role="switch" id="${id}"${on ? ' checked' : ''}><i></i></label>`;
/* a part of the options under a heading of its own */
const group = (id, name, l) => `<section class="group" id="${id}"><h3>${name}</h3>${l.join('')}</section>`;
/* in every game, also where no picture moves, with the pictures off or with reduced motion (delta): the setting holds for Crystal */
const animOpts = () => group('animOpts', 'Animation', [sw('oWorld', opts.world, 'Animate world map'), sw('oDetails', opts.details, 'Animate map details screen'), sw('oLoop', opts.loop, 'Continuous sprite animations')]);
/* every game with progress, imported or ticked by hand: what the import window shows, always in view, and a reset that asks for the name (delta) */
const wipeOf = g => `<div class="wipe" data-g="${g}"><b>${SAVES[g]}</b>${facts((spotOf(g) || {}).of)}<div class="quick"></div><details><summary>Reset ${SAVES[g]}</summary><p class="note">Type ${SAVES[g]} to erase</p><div class="row"><input class="wText" type="text" aria-label="Type ${SAVES[g]} to erase" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><button type="button" class="wGo" disabled>Erase ${SAVES[g]}</button></div></details></div>`;
const wipeNumbers = () => { for (const d of $('optBody').querySelectorAll('.wipe')) d.querySelector('.quick').innerHTML = fourHtml(four(d.dataset.g, kept(d.dataset.g))); };
/* Safari itself, not the browsers that name it too, and not from the Home Screen */
const SAFARI = /safari/i.test(navigator.userAgent) && !/chrom|android|crios|fxios|edg|opr|opt\/|duckduckgo|gsa\//i.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches;
let pasted = null, said = ''; $('version').textContent = VERSION;      // the one in store.js, which every release renumbers
function renderOpts() {
  const g = G.game, h = [];
  if (broken) h.push(`<p class="warn">${NOSAVE}</p>`);
  if (GEN2) {
    h.push(sw('oTree', opts.hb, 'Headbutt scores'));
    if (opts.hb) h.push(`<div class="sub"><label class="id">Trainer ID<input id="oId" type="text" inputmode="numeric" maxlength="5" placeholder="0 to 65535" value="${myId() === null ? '' : myId()}"></label><p id="idBad" class="warn" role="status"></p></div>`);
  }
  h.push(sw('oVig', opts.vig, 'Selection vignette'));
  h.push(sw('oSpr', opts.spr, 'Display Pok\u00e9mon sprites'));
  if (dense()) h.push(sw('oHd', opts.hd, 'Use retina resolution'));
  if (!mouse.matches) h.push(sw('oSmall', opts.small, 'Small buttons'));
  h.push(group('detOpts', 'Details', [sw('oBalls', opts.balls, 'Show per-ball catch rates'), opts.balls ? sw('oTenths', opts.tenths, 'Show decimals in catch rates') : '', touchy() ? sw('oTips', opts.tips, 'Show descriptive tooltips') : '']), animOpts());
  h.push('<section class="group" id="trackOpts"><h3>Progress tracker</h3>');                          // also while tracking is off (delta)
  h.push(sw('oHide', opts.hide, 'Hide completed items')); if (spotOf(g)) h.push(sw('oSpot', opts.spot, 'Save position'));
  h.push(`<h4>Save file</h4><div class="row"><label class="file">Import save<input type="file" id="iFile"></label>${undoOf() ? '<button type="button" id="iUndo">Undo import</button>' : ''}</div>`);
  h.push(`<h4>Backup</h4>${SAFARI ? '<p class="note">Safari can clear progress after 7 days of use without a visit here. Home Screen apps exempt.</p>' : ''}<div class="row"><button type="button" id="bCopy">Copy</button><button type="button" id="bSave">Download</button><button type="button" id="bLoad" aria-expanded="${pasted !== null}">Restore</button></div>`);
  if (pasted !== null) h.push(`<div id="paste"><textarea id="bText" aria-label="Backup text" placeholder="Paste a backup" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea><label class="file">Choose a file<input type="file" id="bFile" accept=".json,.txt,application/json,text/plain"></label><div id="bInfo"></div></div>`);
  h.push(`<p id="bSaid" role="status">${esc(said)}</p>`);
  const active = Object.keys(SAVES).filter(q => kept(q).size); h.push(`${active.length ? `<div id="active"><h4>Active Progress</h4>${active.map(wipeOf).join('')}</div>` : ''}</section>`);
  $('optBody').innerHTML = h.join(''); if (!info && $('optBody').querySelector('.wipe')) loadInfo().then(wipeNumbers, () => {}); else wipeNumbers();
  if (pasted) checkPaste();
}
const counts = l => Object.keys(SAVES).map(g => [g, (l[g] || []).filter(k => k !== 'sav').length]).filter(q => q[1]).map(q => `${SAVES[q[0]]} ${q[1]}`).join(', ');
const backup = () => { const saves = {}; for (const g of Object.keys(SAVES)) saves[g] = [...(broken && done[g] || readSave(g))].sort(); return JSON.stringify({app: 'shinxmap', v: 1, date: new Date().toISOString().slice(0, 10), saves}); };
function readBackup(t) {
  let b; try { b = JSON.parse(t.trim()); } catch (e) { return 'Incomplete backup'; }
  if (!b || b.app !== 'shinxmap' || !b.saves || typeof b.saves !== 'object') return 'Not a shinxmap backup';
  if (b.v !== 1) return 'Backup from a newer version';
  const out = {};
  for (const g of Object.keys(SAVES)) { if (isJP(g) && b.saves[g] === undefined) continue; const l = b.saves[g] === undefined ? [] : b.saves[g]; if (!Array.isArray(l) || !l.every(k => typeof k === 'string' && KEY.test(k))) return `${SAVES[g]} part damaged`; out[g] = l; }      // a backup from an older version has not all Japanese games: theirs stay as they are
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
  else if (id === 'oSmall') { setOpt({small: i.checked}); relayout(); }
  else if (id === 'oVig') setOpt({vig: i.checked});
  else if (id === 'oWorld') { setOpt({world: i.checked}); region.dirty(); }
  else if (id === 'oSpr') { setOpt({spr: i.checked}); wantPics(true); if (cur) redraw(); }
  else if (id === 'oLoop') { setOpt({loop: i.checked}); loopNow(); }
  else if (id === 'oBalls') { setOpt({balls: i.checked}); askBalls(); keepRow(refresh); }
  else if (id === 'oTenths') { setOpt({tenths: i.checked}); keepRow(refresh); }
  else if (id === 'oTips') setOpt({tips: i.checked});
  else if (id === 'oDetails') { setOpt({details: i.checked}); local.dirty(); }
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
    if (ok || !t) { setOpt({id: {...opts.id, [G.game]: ok ? +t : null}}); region.dirty(); local.dirty(); if (cur) redraw(); }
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
    const t = backup(), name = `shinxmap-${new Date().toISOString().slice(0, 10)}`;
    if (shinxApp.noLinks) {                                 // Restore reads both kinds
      const no = () => say('Download was blocked. Use Copy.'), f = [['.json', 'application/json'], ['.txt', 'text/plain']].map(([end, type]) => new File([t], name + end, {type})).find(f => navigator.canShare && navigator.canShare({files: [f]}));
      if (f) { shinxApp.hush(); navigator.share({files: [f]}).catch(e => { if (e.name !== 'AbortError') no(); }); } else no();
      return;
    }
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([t], {type: 'application/json'})); shinxApp.hush();
    a.href = u; a.download = name + '.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  if (b.id === 'iUndo') undoImport();
  if (b.id === 'bLoad') { pasted = pasted === null ? '' : null; said = ''; renderOpts(); (pasted === null ? $('bLoad') : $('bText')).focus(); }
  if (b.id === 'bGo') { const n = readBackup(pasted); if (typeof n === 'string') return; for (const g of Object.keys(n)) { writeSave(g, new Set(n[g])); drop(AT + g); keepReport(g, null); } drop(UNDO); drop(REPORT + 'undo'); lastUndo = lastReport = null; ats = {}; pasted = null; said = broken ? '' : 'Restored.'; refresh(); }
  if (b.className === 'wGo' && !b.disabled) { const g = b.closest('.wipe').dataset.g; writeSave(g, new Set()); drop(AT + g); keepReport(g, null); ats = {}; said = broken ? '' : `${SAVES[g]} erased.`; refresh(); }
});
/* ---------- the five numbers on top of the list ----------
   shared/saves.json (save_build.py) names the items and trainers, shared/comp.json (comp_build.py) the species and what no map holds.
   Items, trainers, events: everything one cartridge and one save can do, a choice once. Seen and Caught: the 150 or 249 species the games' own diploma asks for */
const ROAMERS = {243: 'Raikou', 244: 'Entei', 245: 'Suicune'};
let info = null, master = null, infoing = null;
/* shared/jp.json (jp.py): the same for the Japanese games, again only what differs; and the lines that differ in data/tips.json of this page */
let tipsJP = null;
function addJapanese(info, master, jp) {
  const all = (to, l) => { for (const [k, q] of Object.entries(l)) to[k] = 'd' in q ? change(to[q.of], q.d) : to[q.of]; }, {from, ...of} = jp.comp;
  all(info, jp.saves); for (const [k, l] of Object.entries(of)) all(master[k], l); Object.assign(master.from[1], from); tipsJP = jp.tips[GEN2 ? 2 : 1];
}
const loadInfo = () => infoing || (infoing = Promise.all(['saves', 'comp', 'jp'].map(f => readJson(`../shared/${f}.json`))).then(l => { addJapanese(...l); master = l[1]; return info = l[0]; }, e => { infoing = null; throw e; }));
/* Mew and Celebi are not in the games' own check for the diploma */
const LEFT = [151, 251], maxDex = g => isGen1(g) ? 151 : 251, dexList = g => Array.from({length: maxDex(g)}, (_, i) => i + 1).filter(i => !LEFT.includes(i));
/* which options of a choice (master.ch) a save may have taken, by their first species: the one whose own key is ticked, else those of which a species is caught, else none.
   Caught two: one came by trade, and no save says which. The one that was there before stays first (`firstOf`, until the page is closed), so that no tick moves another row */
const firstOf = new Map();
function takenOf(g, o, c) {
  const q = o.find(q => q[0].some(k => c.has(k))), l = (q ? [q] : o.filter(q => q[1].some(i => c.has('own' + i)))).map(q => q[1][0]), id = g + o[0][1][0], was = firstOf.get(id);
  if (l.includes(was)) l.sort((a, b) => (b === was) - (a === was)); firstOf.set(id, l[0]); return l;
}
/* what these games give without anybody else: [[dex numbers], how many of them]. ticks: game -> its Set of keys. Several games trade with each other (delta): then with what evolves when traded, and with one pick each.
   A choice nobody has made yet is one list for each stage; of a choice with every pick used only the options taken are here, each by itself, as is all of it when the picks are enough.
   Choices of two games that share an option are one: Gold's Fire Stone makes an Arcanine or a Flareon, Silver's a Ninetales or a Flareon. An option without a key is a species the one Eevee or the one stone makes: no choice where one of the games has such stones without end (Crystal) */
function dexGoals(games, ticks = {}) {
  const from = games.length > 1 ? master.ob : master.own, any = o => o.every(q => !q[0].length), endless = games.some(g => !master.ch[g].some(any)), free = new Set(), out = []; let pools = [];
  for (const g of games) {
    const c = ticks[g] || new Set(), part = new Set(master.ch[g].flatMap(o => o.flatMap(q => q[1]))); for (const i of from[g]) if (!part.has(i)) free.add(i);
    for (const o of master.ch[g]) {
      if (any(o) && endless) { for (const i of o.flatMap(q => q[1])) free.add(i); continue; }
      const j = takenOf(g, o, c), p = {o: new Map(o.map(q => [q[1][0], q[1]])), of: j.length ? [j] : [], left: j.length ? 0 : 1}, same = pools.filter(q => [...q.o.keys()].some(i => p.o.has(i)));
      for (const q of same) { for (const [i, l] of q.o) p.o.set(i, l); p.of.push(...q.of); p.left += q.left; } pools = [...pools.filter(q => !same.includes(q)), p];
    }
  }
  for (const p of pools) {                                  // more than one caught: some of them were traded over. Each game then took another one, as far as that is possible
    const set = p.of.reduce((l, of) => l.flatMap(s => of.map(i => new Set([...s, i]))), [new Set()]).sort((a, b) => b.size - a.size)[0], rest = [...p.o.values()].filter(l => !free.has(l[0])), took = rest.filter(l => set.has(l[0])), n = took.length + p.left;
    if (!p.left || n >= rest.length) for (const i of (p.left ? rest : took).flat()) free.add(i); else for (const s of rest[0].keys()) out.push([rest.map(l => l[s]).sort((a, b) => a - b), n]);
  }
  return [...[...free].map(i => [[i], 1]), ...out].sort((a, b) => a[0][0] - b[0][0]);
}
/* the others: they take somebody outside these games */
const tradeDex = (games, ticks) => { const l = new Set(dexGoals(games, ticks).flatMap(q => q[0])); return dexList(games[0]).filter(i => !l.has(i)); };
/* a category of master.f: key items, HMs, story items. Not: what no intended play gives, an event, the Mobile Adapter, a broken hidden item. That stands under Unobtainable, in no total */
const neverIn = (f, k) => isBroken(k) || (master.nv[f] || []).includes(k), countable = f => k => !neverIn(f, k);
const itemsOf = (f, id) => master.f[f][id].filter(countable(f)), mapItems = f => info[f].n.i.filter(countable(f)), trainersOf = f => info[f].n.t.filter(countable(f));
const itemList = g => { const f = FILE[g]; return [...new Set([...mapItems(f), ...['key', 'hm', 'out'].flatMap(id => itemsOf(f, id))])]; };
const share = (l, c) => [l.filter(k => k.split('|').some(q => c.has(q))).length, l.length];
const dexTally = (g, w, ...sets) => { const l = dexList(g); return [l.filter(i => sets.some(c => c.has(w + i))).length, l.length]; };
function four(g, c) {                                       // [[done, all] for items, trainers, seen, caught, events]
  const {n, alt} = info[FILE[g]]; return [share(itemList(g), c), share(trainersOf(FILE[g]), c), dexTally(g, 'seen', c), dexTally(g, 'own', c), [n.e.filter(k => c.has(k) || altOn(k, c, alt)).length, n.e.length]];
}
const fourHtml = l => l.map(([a, b], i) => `<div${a === b ? ' class="all4"' : ''}><b>${a}/${b}</b> <span>${['Items', 'Trainers', 'Seen', 'Caught', 'Events'][i]}</span></div>`).join('');
function quick() {
  const q = $('quick'), on = opts.on && !!info; q.hidden = !on; if (!on) return;
  q.setAttribute('aria-label', SAVES[G.game] + ' progress'); q.innerHTML = fourHtml(four(G.game, checks()));
}
