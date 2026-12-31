// The text of a map that opens on a phone is laid out in pieces (shorten() in info.js). No browser: jsdom and @napi-rs/canvas on NODE_PATH, as for prof.js.
//   node tests/half_text.js red|crystal|...     every map: once all of it is there, the text is that of a map written whole, to the letter; how many frames that takes; and whatever looks for something further down finds the whole text
const {ok, done, shadesOff} = require('./lib_ok.js'), game = process.argv[2] || 'red'; process.argv = [process.argv[0], 'prof.js', 'node', 'phone', game, 'zoom', 'plain', '1'];
(async () => {
  const B = await require('./prof.js').node(), p = await B.open(async () => {});
  await p.evaluate(() => { kanto.hold(0); window.T = {late: () => document.querySelectorAll('#info [data-wait]').length, text: () => $('info').innerHTML.replace(/<span class="sp"([^>]*?)(?: style="[^"]*")?>.*?<\/span>/g, '<span class="sp"$1></span>'), calm: async () => { for (let i = 0, n = 0; i < 400 && n < 3; i++) { await H.raf(); n = kanto.idle ? n + 1 : 0; } }}; });
  const all = await p.evaluate(async () => { const bad = [], r = {maps: G.list.length, split: 0, frames: 0, slowest: ''}; for (const m of G.list) { kanto.open(m.id); const n = T.late(); if (n) r.split++; let f = 0; while (T.late() && f < 200) { await H.raf(); f++; } if (f > r.frames) { r.frames = f; r.slowest = m.n; } const a = T.text(); written = {}; renderInfo(m); const b = T.text(); if (T.late() || a !== b) { const i = [...a].findIndex((c, i) => c !== b[i]); bad.push([m.n, a.slice(Math.max(0, i - 60), i + 60), b.slice(Math.max(0, i - 60), i + 60)]); } } return {...r, bad: bad.length, first: bad.slice(0, 2)}; });
  ok(all.split > 10 && !all.bad, `${game}: the text in pieces ends as the text written whole, on every map`, all); ok(all.frames <= 30, `${game}: and that within half a second of 60 frames each`, [all.frames, all.slowest]);
  const off = await p.evaluate(`async () => { const bad = [], f = ${shadesOff}; let n = 0; for (const m of G.list.filter(m => m.tr.length > 4).slice(0, 40)) { kanto.open(m.id); await T.calm(); n += document.querySelectorAll('#info .sp img').length; bad.push(...f()); } return [n, ...bad.slice(0, 5)]; }`); ok(off[0] > 100 && off.length === 1, `${game}: every shadow lies under its picture`, off);
  const ways = await p.evaluate(async () => {
    const m = G.list.filter(m => { kanto.open(m.id); return T.late() > 1; }).sort((a, b) => b.tr.length + b.vi.length - a.tr.length - a.vi.length)[0], out = {}, last = () => [...$('info').querySelectorAll('section[data-s]')].pop(); out.map = m.n;
    /* each on a map just opened, while most of it still waits */
    const as = async (name, f) => { await T.calm(); closeSheet(); await T.calm(); written = {}; openMap(m.id, null, true); const before = T.late(); await f(); out[name] = [before, T.late()]; };
    await as('button of the last section', () => { [...$('info').querySelectorAll('.toc button')].pop().click(); });
    await as('a thing tapped on the map', () => { const q = entries(m).slice(-1)[0]; showThing(q); });
    await as('a thing tapped on the overworld', () => { closeSheet(); written = {}; const q = entries(m).slice(-1)[0]; openMap(m.id, null, true); showThing(q); });
    await as('another game keeps the section', () => { toSection([last().dataset.s, 5]); });
    await as('the section at the top edge', () => { sectionAt(); });
    out.back = await (async () => { await T.calm(); closeSheet(); await T.calm(); written = {}; from = null; show(m.id, null, {c: keyOf(m), top: 900}); return T.late(); })();
    /* the text is written again while a part still waits: nothing stays hidden */
    await as('an option changes', async () => { setOpt({tenths: !opts.tenths}); refresh(); await T.calm(); }); await as('the tracker is switched on', async () => { setOpt({on: true}); refresh(); await T.calm(); setOpt({on: false}); refresh(); });
    await as('another map right after', async () => { openMap(G.list.find(q => q !== m && q.tr.length < 2).id, null, true); await T.calm(); });
    return out;
  });
  const {map, back, ...rest} = ways; ok(Object.values(rest).every(([a, b]) => a > 1 && b === 0), `${game}, ${map}: whatever looks further down meets the whole text`, rest); ok(back === 0, `${game}: back to a map that was scrolled: the whole text at once`, back);
  await p.end(); done();
})().catch(e => { console.error(e); process.exit(1); });
