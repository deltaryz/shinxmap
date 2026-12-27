// A Pokemon met in one battle only: fought in an imported save and not caught, its box is a red cross; caught, or ticked by hand, a tick (delta). fled.js webkit|chromium phone|desktop gen1|gen2
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen1'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 2, gen + '/index.html'), p = s.page;
  for (const g of gen === 'gen1' ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal']) {
    await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g);
    const r = await p.evaluate(async () => {
      const bad = [], names = [], own1 = r => r.k[0], wait = n => new Promise(f => setTimeout(f, n));
      for (const r of G.ms.filter(r => r.s)) {
        const keys = r.p[0].split('&'), seen = own1(r).replace('own', 'seen'); names.push(G.list.flatMap(m => m.pm).find(q => q.k === keys[0]).n + (keys.length > 1 ? ' x' + keys.length : ''));
        for (const k of keys) {
          const m = G.list.find(m => m.pm.some(q => q.k === k)), other = keys.filter(q => q !== k);
          const look = async (set, hide = false) => { setOpt({on: true, hide, full: false}); writeSave(G.game, new Set(set)); if (cur) closeSheet(); await wait(30); kanto.open(m.id); await wait(60); const e = document.getElementById('p' + m.pm.findIndex(q => q.k === k)); if (!e) return 'hidden'; const [i, , c] = e.querySelectorAll('input'), tickShown = getComputedStyle(i, '::after').visibility === 'visible', red = getComputedStyle(i).borderColor === 'rgb(255, 90, 95)'; return `${red && !tickShown ? 'X' : i.checked && tickShown && !red ? 'V' : !i.checked && !red ? '-' : '?'}${c.classList.contains('lost') ? 'X' : c.checked ? 'V' : '-'}${(markOf(m, k) || ['none'])[0]}${e.classList.contains('lost') ? ' lost' : ''}`; };
          const want = async (what, a, b) => { if (a !== b) bad.push([m.n, what, a, b]); };
          await want('untouched', await look(['sav']), '--gone'); await want('by hand', await look([k, seen]), 'V-none');
          await want('fought', await look(['sav', k, seen]), other.length ? 'X-lost lost' : 'XXlost lost'); await want('all fought', await look(['sav', ...keys, seen]), 'XXlost lost');
          await want('caught', await look(['sav', ...keys, seen, own1(r)]), 'VVnone'); await want('hide completed keeps it', await look(['sav', ...keys, seen], true), 'XXlost lost'); await want('hidden once caught', await look(['sav', ...keys, seen, own1(r)], true), 'hidden');
          await look(['sav', ...keys, seen], true); const e = document.getElementById('p' + m.pm.findIndex(q => q.k === k)); e.querySelector(`input[data-k=${own1(r)}]`).click(); await wait(60); const f = document.getElementById('p' + m.pm.findIndex(q => q.k === k)); if (!f || f.querySelector('input').classList.contains('fled') || !f.querySelector('input').checked) bad.push([m.n, 'ticking Caught turns the cross into a tick']);
        }
      }
      writeSave(G.game, new Set(['sav', ...G.list.flatMap(m => m.pm).filter(q => q.t === 'wild').map(q => q.k)])); const only = new Set(G.ms.filter(r => r.s).flatMap(r => r.p[0].split('&'))); for (const k of fates().fled) if (!only.has(k)) bad.push([k, 'has another source']);
      return {bad, names};
    });
    ok(!r.bad.length && r.names.length >= 4, `${g}: a cross when fought and not caught, a tick when caught or by hand`, r.bad.length ? r.bad.slice(0, 6) : r.names);
  }
  await p.evaluate(() => { setOpt({hide: false}); const r = G.ms.find(r => r.s && r.p[0].includes('&')) || G.ms.find(r => r.s), k = r.p[0].split('&'); writeSave(G.game, new Set(['sav', ...k, r.k[0].replace('own', 'seen')])); if (cur) closeSheet(); kanto.open(G.list.find(m => m.pm.some(q => q.k === k[k.length - 1])).id); }); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-s=overworld]').scrollIntoView()); await p.waitForTimeout(200); await p.screenshot({path: `fled_${gen}_${dev}.png`});
  ok(!s.errors.length, 'no console errors', s.errors); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
