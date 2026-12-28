// Menus stay cheap and right: menucost.js webkit|chromium phone|desktop gen1|gen2    (SITE=folder for another build)
// The list keeps its buttons and finds what a plain search finds; choosing a time, rod, team or day, ticking and hiding rewrite only what differs, and the page then
// equals one written from scratch; the pane is gone at once and empty soon after; the page under a menu cannot be reached; ticks reach the overworld under an open map.
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen2'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 3, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
  const set = async o => { await p.evaluate(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); await p.waitForTimeout(1500); }; await set({on: true, all: true, v: {time: 1}, id: {gold: 7}});
  const r = await p.evaluate(async () => {
    const rest = t => new Promise(f => setTimeout(f, t)), idle = async () => { do await rest(30); while (!kanto.idle); }, out = {list: [], page: {}, wrong: []}, $q = q => document.querySelector(q);
    // the list against a search written without any of its helpers
    const words = t => t.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase(), names = () => [...$('list').children].map(b => b.dataset.map).join(), type = t => { $('search').value = t; $('search').dispatchEvent(new InputEvent('input', {bubbles: true})); };
    const plainSearch = t => { const w = words(t).split(' ').filter(Boolean), own = m => w.every(q => words(m.n).includes(q)); return G.list.filter(m => w.every(q => words(m.n + ' ' + whereIs(m.id)).includes(q))).sort((a, b) => own(b) - own(a) || a.n.localeCompare(b.n, 'en', {numeric: true})).map(m => m.id).join(); };
    show(G.list[5].id); openMenu(); const first = [...$('list').children]; for (const t of ['r', 'ro', 'route 3', 'city', 'pokemon c', 'zzz', 'pok\u00e9', '']) { type(t); if (names() !== plainSearch(t)) out.list.push(t); }
    out.kept = [...$('list').children].every((b, i) => b === first[i]) && first.length === G.list.length; out.now = [...document.querySelectorAll('#list [aria-current]')].map(b => +b.dataset.map).join() === String(G.list[5].id);
    out.counts = first.every(b => { const [a, n] = tally(G.maps[b.dataset.map]); return (b.querySelector('em') || {textContent: ''}).textContent === (n ? `${a}/${n}` : ''); });
    await idle(); $('list').scrollTop = 4000; const down = $('list').scrollTop; $('oTrack').click(); out.place = down > 3000 && $('list').scrollTop === down && !$q('#list em'); $('oTrack').click(); out.place = out.place && $('list').scrollTop === down; await idle(); out.blocked = $('sheet').inert; closeMenu(); $('scrim').click(); out.free = !!cur; await idle(); out.free = out.free && !$('sheet').inert; openMenu(); await idle(); $q(`#list [data-map="${G.list[9].id}"]`).click(); out.picked = !$('sheet').inert && cur === G.list[9]; await idle(); out.picked = out.picked && !$('sheet').inert;
    // the page of a map: state of boxes as attributes, then compared with the same page written whole
    const state = () => { const c = $('info').cloneNode(true), a = [...$('info').querySelectorAll('input')]; c.querySelectorAll('input').forEach((i, n) => i.toggleAttribute('checked', a[n].checked)); for (const e of c.querySelectorAll('[class]')) { const l = [...e.classList].sort().join(' '); l ? e.setAttribute('class', l) : e.removeAttribute('class'); } return c.innerHTML.replace(/ checked=""/g, ' checked'); };
    const same = what => { const a = state(); written = {}; renderInfo(cur); out.page[what] = (out.page[what] || 0) + 1; const b = state(); if (a !== b) { let i = 0; while (a[i] === b[i]) i++; out.wrong.push([what, cur.n, a.slice(i - 60, i + 60), b.slice(i - 60, i + 60)]); } };
    const maps = G.list.filter(m => m.tr.length || m.wk || m.pm.length || m.td.length).sort((a, b) => b.tr.length - a.tr.length).filter((m, i) => i < 12 || i % 9 === 0 || m.wkr), click = q => { const e = typeof q === 'string' ? $q(q) : q; if (e) e.click(); return !!e; };
    for (const m of maps) {
      show(m.id);
      for (const k of ['time', 'rod', 'swarm', 'tree']) { const trainers = $q('#info [data-s=trainers]'); if (click(`#info input[data-pick=${k}]:not(:checked)`)) { if ($q('#info [data-s=trainers]') !== trainers) out.wrong.push(['trainers written again', m.n]); same(k); } }
      if (click('#info input[data-team]:not(:checked)')) { click('#info input[data-pick]:not(:checked)'); same('team'); } if (click('#info input[name=day]:not(:checked)')) { redraw(); same('day'); }
      const boxes = [...$('info').querySelectorAll('input[data-k]')]; for (const i of [0, boxes.length >> 1, boxes.length - 1]) if (boxes[i]) boxes[i].click(); if (boxes.length) { redraw(); same('ticks'); if (boxes.length > 1) { $q('#info input[data-k]').click(); redraw(); same('tick taken back'); } }
      setOpt({hide: true}); refresh(); same('hide'); if (click('#reveal')) { same('show completed'); click('#reveal'); same('hide again'); } setOpt({hide: false}); refresh(); same('hide off');
      if (m.tr.length) { showEntry('t1'); redraw(); if ($('info').querySelector('.on')) out.wrong.push(['still lit', m.n]); }
    }
    // ticks under an open map are on the overworld afterwards
    const px = () => region.ctx.getImageData(0, 0, region.c.width, region.c.height).data.slice(), m = G.list.filter(m => outside(m)).sort((a, b) => b.tr.length - a.tr.length)[0]; closeSheet(); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, 1 / region.d); await idle(); const before = px(); show(m.id); await idle();
    for (const i of [...$('info').querySelectorAll('.trs input[data-k]')].slice(0, 6)) i.click(); await idle(); const after = px(); closeSheet(); region.dirty(); await idle(); const fresh = px(); out.changed = before.some((v, i) => v !== after[i]); out.fresh = Math.max(...Array.from({length: 40}, (_, j) => { let d = 0; for (let i = j; i < fresh.length; i += 40) d = Math.max(d, Math.abs(fresh[i] - after[i])); return d; }));
    // the pane
    for (const id of ['mon', 't']) unfolded.add(id); showPane(); await idle(); const rows = $('compBody').querySelectorAll('li').length; hidePane(); out.hidden = $('comp').hidden; showPane(); await idle(); out.again = rows > 200 && $('compBody').querySelectorAll('li').length === rows; hidePane(); await idle(); out.empty = !$('cList').firstChild && !$('cTop').firstChild;
    return out;
  });
  ok(!r.list.length, 'the filter finds what a plain search finds, in the same order', r.list); ok(r.kept && r.now && r.counts, 'the list keeps its buttons; current map and counts are right', [r.kept, r.now, r.counts]);
  ok(r.place, 'switching the tracker leaves the list where it was scrolled to'); ok(r.blocked && r.free && r.picked, 'an open map cannot be reached under the list, and can again afterwards', [r.blocked, r.free, r.picked]);
  ok(!r.wrong.length && r.page.ticks > 5, 'the data of a map, rewritten in part, equals a page written whole', r.wrong.length ? r.wrong.slice(0, 3) : r.page);
  ok(r.changed && r.fresh <= 8, 'ticks on an open map reach the overworld below it', [r.changed, r.fresh]); ok(r.hidden && r.again && r.empty, 'the pane closes at once, is emptied afterwards and complete when opened again', [r.hidden, r.again, r.empty]);
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL ' + e); process.exit(1); });
