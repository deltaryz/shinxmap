// Zooming stays smooth: zoomcost.js webkit|chromium phone|desktop gen1|gen2 [all]    (SITE=folder for another build; all: with everything shown on the overworld)
// The first frame after a press already moves, no frame is drawn twice (but for names that still change over, 160 ms), the chunks of the next step are ready beforehand, the end is the picture drawn from nothing, memory stays within its limit.
const L = require('./lib.js'), {ok} = L, [eng, dev, gen, all] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, dev === 'phone', 3, gen + '/index.html'), p = s.page;
  if (all) { await p.evaluate(() => { localStorage.setItem('shinxmap.v1.options', JSON.stringify({all: true, hb: true, id: {crystal: 7}})); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }); await p.waitForTimeout(300); }
  const rows = await p.evaluate(async () => {
    const out = [], rest = t => new Promise(f => setTimeout(f, t)), look = v => { const d = new Uint32Array(v.ctx.getImageData(0, 0, v.c.width, v.c.height).data.buffer); let h = 7; for (let i = 0; i < d.length; i++) h = Math.imul(h, 31) + d[i] | 0; return h; };
    const forget = () => { region.dropTiles(); for (const c of chunks.values()) c.width = c.height = 0; chunks.clear(); chunkPx = 0; };
    const settled = async v => { while (v.anim || v.easing || v.q) await rest(20); await rest(200); for (let i = 0, n = -1, calm = 0; i < 40 && calm < 3; i++) { calm = n === chunks.size ? calm + 1 : 0; n = chunks.size; await rest(80); } };      // until nothing is built any more
    const zoom = async (v, name, go) => {
      await settled(v); const seen = [[v.x, v.y, v.s].join()], fades = [false], exact = [false], had = new Set(chunks.keys()), real = v.draw; let late = 0; v.draw = function (now) { const layers = this.rough || this.extra; fades.push(!!this.fading); for (const q of chunks.keys()) had.add(q); real.call(this, now); exact.push(layers && !this.rough && !this.extra); late += [...chunks.keys()].filter(q => !q.startsWith('tile|') && !had.has(q)).length; for (const q of chunks.keys()) had.add(q); seen.push([this.x, this.y, this.s].join()); };
      go(); while (v.anim || v.easing || v.q) await rest(10); delete v.draw; const again = seen.map((q, i) => i && q === seen[i - 1] && !fades[i] ? i : 0).filter(Boolean), after = again.filter(i => exact[i]).length, twice = again.length - Math.min(after, 1);
      v.pulse = null; v.dirty(); await settled(v); const [x, y, k] = [v.x, v.y, v.s], a = (v.dropTiles(), v.draw(0), look(v)); forget();      // painted directly both times: soft edges of tiles may differ, tests/all.js looks after those
      v.draw(0); const b = look(v); out.push([name, seen.length - 1, twice, late, a === b && x === v.x && y === v.y && k === v.s, chunkPx <= CACHE_PX]);
    };
    const wheel = (v, dy) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new WheelEvent('wheel', {bubbles: true, cancelable: true, deltaY: dy, ctrlKey: true, clientX: b.left + v.w / 2, clientY: b.top + v.h / 2})); };
    const both = async (v, name, k) => { v.stop(); v.center(v.W * .45, v.H * .42, k / v.d); for (const way of ['in', 'in', 'in', 'out', 'out']) await zoom(v, `${name} button ${way}`, () => v.button(way)); await zoom(v, name + ' wheel in', () => wheel(v, -120)); await zoom(v, name + ' wheel out', () => wheel(v, 120)); await zoom(v, name + ' fit', () => v.button('fit')); };
    await both(region, 'overworld', 1 / 8); let most = 0; region.center(region.W / 2, region.H / 2, 1 / region.d);
    for (let i = 0; i < 12; i++) { region.button(i % 6 < 3 ? 'in' : 'out'); await rest(200); most = Math.max(most, chunkPx); }      // pressed again before the flight is over
    await settled(region); out.push(['many presses in a row', 1, 0, 0, true, Math.max(most, chunkPx) <= CACHE_PX * 1.02]);
    kanto.open(kanto.game.list.find(m => m.n === (GEN2 ? 'Ilex Forest' : 'Viridian Forest')).id); await rest(600); await both(local, 'open map', 1); return out;
  });
  for (const [name, frames, twice, late, same, fits] of rows) ok(frames > 0 && !twice && (!late || /fit/.test(name)) && same && fits, name + (/fit/.test(name) ? ' (crosses several steps, may build some)' : ''), {frames, twice, late, same, fits});
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL ' + e); process.exit(1); });
