// Contents list: every map of every version, with the tracker off, and with half of everything done and hidden, and shown again.
// Entries must equal the rendered headings and each must land on its heading. usage: toc.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, [eng = 'chromium', dev = 'phone', gen = 'gen1'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 1, gen + '/index.html'), p = s.page;
  await p.emulateMedia({reducedMotion: 'reduce'}); await p.sleep(400);      // or the first jump still glides
  for (const v of gen === 'gen1' ? ['red', 'yellow'] : ['gold', 'crystal']) {
    await p.evaluate(v => document.querySelector(`#ver [data-v=${v}]`).click(), v); await p.waitForFunction(v => kanto.game && kanto.game.game === v, v); await p.waitForTimeout(200);
    for (const mode of ['off', 'hide']) {
      const r = await p.evaluate(async ({mode}) => {
        const G = kanto.game, save = G.game, bad = [], out = {maps: 0, jumps: 0, small: 0, empty: 0, shown: 0};
        const every = [...new Set(Object.values(G.maps).flatMap(m => [...(m.vk || []), ...(m.hk || []), ...(m.xk || []), ...[...m.tr, ...m.pm, ...m.td].map(t => t.k)]))].filter((k, i) => i % 2 || /^t/.test(k));
        localStorage.setItem('shinxmap.v1.options', JSON.stringify({on: mode === 'hide', hide: mode === 'hide'}));
        localStorage.setItem('shinxmap.v1.save.' + save, JSON.stringify({k: [...every, ...Object.values(G.dex).filter(n => n % 2).map(n => 'own' + n)]}));
        window.dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'}));
        const $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)];
        const check = (m, jump) => {
          const a = all('#info .toc button').map(b => b.textContent), b = all('#info section h3').map(h => h.textContent);
          if (JSON.stringify(a) !== JSON.stringify(b) || !a.length || $('#info').firstElementChild !== $('#info .key') || !$('.toc').previousElementSibling.matches('#info > .key, #info > .key + #prog') || new Set(all('#info section[data-s]').map(q => q.dataset.s)).size !== a.length) bad.push([m.n, a, b]);
          for (const q of all('#info section[data-s]')) if (q.children.length < 2) bad.push([m.n, 'empty section', q.dataset.s]);
          if (!jump) return;
          const box = kanto.scroller();
          for (const e of all('#info .toc button')) {
            const w = e.getBoundingClientRect(); if (w.height < 30 || w.right > innerWidth + 1) out.small++;
            e.click(); const h = document.activeElement, r = h.getBoundingClientRect(), B = box.getBoundingClientRect(), end = box.scrollTop + box.clientHeight >= box.scrollHeight - 2; out.jumps++;
            if (h.textContent !== e.textContent || r.top < B.top || r.bottom > B.bottom || !(end || r.top - B.top < 40)) bad.push([m.n, 'jump', e.textContent, r.top - B.top, end]);
            box.scrollTop = 0;
          }
        };
        for (const m of Object.values(G.maps)) {
          kanto.open(m.id); check(m, true); out.maps++;
          if (mode === 'hide') { out.empty += all('.all').length; const b = $('#reveal'); if (b) { out.shown++; b.click(); check(m, false); if (all('#info .all').length) bad.push([m.n, 'still empty after show']); $('#reveal').click(); check(m, false); } }
          if (bad.length > 3) break;
        }
        return {...out, bad};
      }, {mode});
      ok(!r.bad.length && !r.small, `${v} ${mode}: contents equal the headings and every entry lands on its heading`, JSON.stringify(r).slice(0, 600));
    }
  }
  ok(!s.errors.length, 'no console errors', s.errors.slice(0, 4)); await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
