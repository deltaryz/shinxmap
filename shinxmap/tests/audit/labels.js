// What the page says, for all six games: every map opened, its text read and compared with the data files (which gen1.py and gen2.py compare with the ROMs).
// Usage: node tests/audit/labels.js [chromium|webkit] [dump.json]     dump: every short text with the maps it stands on, for reading
const L = require('../lib.js'), {ok} = L, fs = require('fs'), path = require('path'), [eng = 'chromium', dump] = process.argv.slice(2);
const FILE = {red: 'rb', blue: 'rb', yellow: 'y', gold: 'gs', silver: 'gs', crystal: 'c'};
(async () => {
  const said = {};
  for (const gen of ['gen1', 'gen2']) {
    const s = await L.start(eng, false, 1, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'});
    for (const g of Object.keys(FILE).filter(g => (gen === 'gen2') === ['gold', 'silver', 'crystal'].includes(g))) {
      const raw = JSON.parse(fs.readFileSync(path.join(__dirname, `../../site/${gen}/data/${FILE[g]}.json`)));
      for (const m of Object.values(raw.maps)) { const ok = k => !(raw.nv || []).includes(k); m.xt = (m.xt || []).filter((_, i) => ok(m.xk[i])); m.xk = (m.xk || []).filter(ok); for (const q of ['tr', 'pm']) m[q] = (m[q] || []).filter(t => ok(t.k)); }      // Unobtainable: on no map with the tracker on
      await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g);
      await p.evaluate(() => { localStorage.setItem('shinxmap.v1.options', '{"on":true,"layers":false}'); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); });
      const r = await p.evaluate(([raw, g, G2]) => {
        const bad = [], n = {maps: 0, legend: 0, sections: 0, counts: 0, checkboxes: 0, names: 0, notes: 0, ways: 0}, said = {}, info = document.querySelector('#info'), $$ = q => [...info.querySelectorAll(q)];
        const say = (t, m) => { t = t.replace(/\s+/g, ' ').trim(); if (t) (said[t] = said[t] || new Set()).add(m.n); };
        const same = (m, what, a, b) => { a = [...a].sort().join(' | '); b = [...b].sort().join(' | '); if (a !== b) bad.push([m.n, what, 'shows ' + a.slice(0, 400), 'data ' + b.slice(0, 400)]); };
        const fit = t => t.normalize('NFD').toLowerCase().replace(/[^a-z0-9:]/g, ''), rows = new Map(menuRows().map(q => [q.m.id, q]));
        for (const [id, M] of Object.entries(raw.maps)) {
          const here = l => (l || []).filter(q => !q.v || q.v === g), e = M.e[g] || {}, mi = M.mi || {}, m = {...M, pm: here(M.pm), sh: here(M.sh), td: M.td || [], hl: M.hl || []}, rp = M.rp || [];
          const it = [...M.vi.map((i, j) => [M.vk[j], i[2], 'items', i[0], i[1]]).filter(q => q[1] !== 'NO_ITEM'), ...M.hi.map((i, j) => [M.hk[j], i[2], 'hidden', i[0], i[1]]), ...(M.xt || []).map((i, j) => [M.xk[j], i[3], i[0], i[1], i[2], i[4]]).filter(q => !q[5] || q[5] === g)];
          kanto.open(+id); n.maps++;
          // the title
          if (document.querySelector('#title').textContent.trim() !== M.n) bad.push([M.n, 'title', document.querySelector('#title').textContent]);
          // the legend
          const has = k => M.m.some(q => q.k === k && q.c.length), miss = [...Object.entries(mi).filter(([k]) => [...it, ...m.tr.map(t => [t.k]), ...m.pm.map(t => [t.k]), ...m.td.map(t => [t.k])].some(q => q[0] === k)).map(q => q[1]), ...m.sh.map(q => q.mi).filter(Boolean)].map(q => q[0]);
          const key = [...(M.m.some(q => q.c.length && !['edge', 'hole'].includes(q.k)) ? ['door or warp'] : []), ...(has('edge') ? ['map edge'] : []), ...(has('hole') ? ['hole'] : []), ...(m.tr.length ? [m.tr.some(t => t.s) ? 'trainer and sight line' : 'trainer'] : []), ...(m.td.length ? ['trade'] : []), ...(m.sh.length ? ['shop'] : []), 
            ...(it.some(q => q[2] === 'items') ? ['item'] : []), ...(it.some(q => q[2] === 'hidden') ? ['hidden item'] : []), ...(it.some(q => q[2] === 'tree') ? ['berry or apricorn tree'] : []), ...(it.some(q => q[2] === 'item') ? ['gift'] : []), ...(m.pm.some(q => q.t === 'gift') ? ['gift Pok\u00e9mon'] : []), ...(m.pm.some(q => q.t !== 'gift') ? ['overworld Pok\u00e9mon'] : []),
            ...(m.tr.some(t => t.fl) ? ['Trainer-Fly glitch tile'] : []), ...(miss.includes('gone') ? [MISS.gone[2]] : []), ...(miss.includes('one') ? [MISS.one[2]] : [])];
          const shown = $$('.key > span').map(q => q.textContent.trim()), own = mechLegend(kanto.game.maps[id]).map(q => q[1]); same(M, 'legend', shown, [...key, ...own]); n.legend += key.length; shown.forEach(t => say('legend: ' + t, M));
          // the sections
          const weekly = new Set((M.wk || []).map(w => w.k)), xt = it.filter(q => ['tree', 'item'].includes(q[2]) && !weekly.has(q[0])), land = M.t === 0 || M.t === 3 || M.t === 23;
          const sec = [M.pr && 'Prerequisites', M.ev && 'Events', ...(G2 ? [e.bug && 'Bug-Catching Contest', (e.g || e.sg) && (M.cave ? 'Wild Pok\u00e9mon' : 'Grass'), (e.s || e.ss) && 'Surfing', (e.r || e.sr) && 'Fishing', e.tree && 'Headbutt trees', e.rock && 'Rock Smash', e.roam && 'Roaming'] : [e.g[1].length && (land ? 'Grass' : 'Wild Pok\u00e9mon'), e.s[1].length && 'Surfing', (M.water || e.r.length) && 'Fishing']),
            it.some(q => q[2] === 'items') && 'Items', it.some(q => q[2] === 'hidden') && 'Hidden items', m.tr.length && 'Trainers', M.lk && 'Locks', M.ob && 'Obstacles', M.sv && 'Service', m.sh.length && 'Shops', m.td.length && 'Trades', m.pm.some(q => q.t === 'gift') && 'Gift Pok\u00e9mon', m.pm.some(q => q.t !== 'gift') && 'Overworld Pok\u00e9mon',
            xt.some(q => q[2] === 'item') && 'Gifts', xt.some(q => q[2] === 'tree') && 'Trees', M.wk && 'Weekday', 'Exits'].filter(Boolean);
          same(M, 'sections', $$('h3').map(q => q.textContent), sec); n.sections += sec.length;
          // checkboxes: one for each thing, two for each species
          const boxes = new Set($$('input[data-k]').flatMap(q => q.dataset.k.split('|')).filter(k => !/^(own|seen)/.test(k)));
          const want = new Set([...it.map(q => q[0]), ...m.tr.flatMap(t => [t.k, ...(t.re || []).filter(q => q.t === 'Phone rematch').map((q, i) => `r${i + 2}:${t.k}`)]), ...m.pm.map(q => q.k), ...m.td.map(q => q.k), ...[...M.lk || [], ...M.ev || []].map(q => q.k)].filter(Boolean));
          for (const w of M.wk || []) if (w.k && G2 && M.wkr) { want.delete(w.k); boxes.delete(w.k); }                       // one day at a time: today's only
          same(M, 'checkboxes', boxes, want); n.checkboxes += want.size;
          // the count beside the name in the list of maps
          const one = l => { const o = new Set(); for (const k of l) if (k && !rp.includes(k)) o.add(k); return o.size; }, wild = new Set(), walk = v => { if (Array.isArray(v)) typeof v[0] === 'string' && typeof v[1] === 'number' && v.length > 2 ? wild.add(raw.dex[v[0]]) : v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
          walk({...e, roam: 0}); (e.roam || []).forEach(q => wild.add(raw.dex[q])); if (!G2 && M.water) walk(raw.rods); wild.delete(undefined);
          const total = one(it.map(q => q[0])) + one([...m.tr, ...m.pm.filter(q => q.t === 'battle')].map(q => q.k)) + one([...m.pm.filter(q => q.t !== 'battle'), ...m.td].map(q => q.k)) + one((M.ev || []).map(q => q.k)) + wild.size, text = count(kanto.game.maps[id]).replace(/<.*?>/g, '');
          if (text !== (total ? '0/' + total : '')) bad.push([M.n, 'count in the list', text, total]); n.counts++;
          if (!rows.get(+id).el.textContent.startsWith(M.n)) bad.push([M.n, 'name in the list', rows.get(+id).el.textContent]);
          // names on the map: what a tap or a mouse finds there
          same(M, 'labels on the map', entries(kanto.game.maps[id]).filter(q => !/^[lqov]\d/.test(q.el)).map(q => `${q.x},${q.y} ${q.label.replace(/^#\d+ /, '')}`), [...m.tr.map(t => `${t.x},${t.y} ${plain(t.n ? t.c + ' ' + t.n : t.c)}`), ...m.td.map(t => `${t.x},${t.y} Trade: gives ${plain(species(t.get))}, wants ${plain(species(t.want))}`), ...m.pm.map(q => `${q.x},${q.y} ${plain(species(q.n))} L${q.l}`), ...m.sh.flatMap(q => [q.at, ...(q.also || [])].map(a => `${a} ${q.t}`))]); n.names += m.tr.length + m.td.length + m.pm.length + m.sh.length;
          same(M, 'item names', $$('[data-s=items] [data-at], [data-s=hidden] [data-at], [data-s=extra] [data-at], [data-s=fruit] [data-at]').map(q => q.dataset.at + ' ' + fit(q.textContent)), [...it.filter(q => !weekly.has(q[0]))].map(q => `${q[3]},${q[4]} ${fit((q[2] === 'tree' ? 'Tree: ' : q[2] === 'item' ? 'Gift: ' : '') + q[1])}`)); n.names += it.length;
          // what can be missed: every line belongs to something on this map in this game
          const lines = [...new Set($$('.miss').map(q => q.textContent.trim().replace(/^.*?: /, '').toLowerCase()))], may = new Set([...Object.values(mi), ...m.sh.map(q => q.mi).filter(Boolean)].map(q => q[1].replace(/^.*?: /, '').toLowerCase()));
          for (const t of lines) { n.notes++; if (!may.has(t)) bad.push([M.n, 'note', t, [...may]]); }
          // exits
          same(M, 'exits', $$('[data-s=ways] .to button').map(q => q.textContent.trim()), M.m.flatMap(k => k.d.filter(d => String(d[0]) !== id).map(d => raw.maps[d[0]].n))); n.ways += M.m.length;
          for (const q of $$('h3, h4, .note, .miss, header span, .shop header button, .shop small, .fly, dt, .wk b, .wk .items button, [data-s=ways] p, .tr li, .days span, #prog li, [data-s=trades] ul li, .again')) if (!q.closest('.pk') && !q.closest('label.ck')) say(q.tagName.toLowerCase() + ': ' + q.textContent, M);
          for (const q of info.querySelectorAll('[aria-label]')) if (!/^(#\d|Seen|Caught)/.test(q.getAttribute('aria-label'))) say('aria: ' + q.getAttribute('aria-label'), M);
          const word = /\b(you|your|yours|about|roughly|approx\w*|probably|maybe|undefined|null|NaN)\b/i.exec(info.innerText); if (word) bad.push([M.n, 'word', info.innerText.substr(Math.max(0, word.index - 40), 90)]);
        }
        return {n, bad, said: Object.entries(said).map(([t, l]) => [t, l.size, [...l].slice(0, 4)])};
      }, [raw, g, gen === 'gen2']);
      ok(!r.bad.length && r.n.maps === Object.keys(raw.maps).length, `${g}: titles, legend, sections, checkboxes, counts, names, notes and exits of every map`, r.bad.length ? r.bad.length + ' ' + JSON.stringify(r.bad.slice(0, 8)) : r.n); said[g] = r.said;
    }
    ok(!s.errors.length, gen + ': no errors', s.errors); await s.end();
  }
  if (dump) fs.writeFileSync(dump, JSON.stringify(said)); L.done();
})();
