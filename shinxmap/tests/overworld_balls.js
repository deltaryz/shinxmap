// Stationary catches use the same switches as the wild tables, even without a wild table on that map.
const L = require('./lib.js'), assert = require('node:assert/strict');
const device = (width, height, deviceScaleFactor, phone = true) => ({viewport:{width,height},screen:{width,height},deviceScaleFactor,hasTouch:phone,isMobile:phone,userAgent:phone ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' : undefined});
const go = (p, action) => p.evaluate(action);
const show = (p, name) => p.evaluate(name => { kanto.open(G.list.find(q => q.n === name).id); }, name);
const card = '.stationary:has([data-p="articuno"])';
async function check(eng) {
  for (const [gen, dpr, layout, name] of [
    ['gen1', 2.25, device(500,839,2.25), '500'], ['gen1', 3, device(375,629,3), '375'],
    ['gen1', 1, device(1440,900,1,false), 'desktop'], ['gen2', 3, device(375,629,3), 'crystal']
  ]) {
    const s = await L.start(eng, layout, dpr, `${gen}/index.html`), p = s.page;
    try {
      await go(p, () => { setOpt({on:true}); refresh(); });
      if (gen === 'gen1') {
        await show(p, 'Seafoam Islands B4F');
        const e = p.locator(card); await e.locator('.balls .ball').first().waitFor(); await e.locator('.sp img').waitFor();
        await go(p, () => { setOpt({tenths:true}); redraw(); });
        assert.deepEqual(await e.locator('.ball span').allTextContents(), ['0.5–11.3%', '1.0–14.4%', '0.9–19.2%']);
        const layout = await e.evaluate(e => { const R = q => q.getBoundingClientRect(), r = R(e), im = e.querySelector('.sp img'), pic = R(im), header = R(e.querySelector('header')), note = R(e.querySelector('.miss')); return {scale: parseFloat(im.style.width) * realRatio() / im.pic.width / picStep(realRatio()), h:r.height, picH:pic.height, fits: pic.top >= r.top && pic.bottom <= r.bottom && pic.right < Math.min(header.left, note.left) && [...e.querySelectorAll('.ball,.ck')].every(q => R(q).right <= r.right && R(q).bottom <= r.bottom)}; });
        assert(layout.fits, JSON.stringify(layout)); assert.equal(await e.locator('input').count(), 3); if (name !== '375') assert(Math.abs(layout.scale - 2) < .01, JSON.stringify(layout)); console.log(name, layout);
        if (name === '500') await e.screenshot({path:'articuno-card.png'});
        await go(p, () => { setOpt({balls:false}); redraw(); }); assert.equal(await e.locator('.ball').count(), 0);
        await go(p, () => { setOpt({balls:true}); redraw(); });
        await show(p, 'Pokémon Tower 6F'); assert.equal(await p.locator('.stationary .ball').count(), 0);
      } else {
        await go(p, () => setVersion('crystal')); await p.waitForFunction(() => G.game === 'crystal');
        await show(p, 'Lake of Rage'); await p.locator('.stationary .ball').first().waitFor(); assert.equal(await p.locator('.stationary .ball').count(), 4); // includes Heavy Ball
        await show(p, await go(p, () => G.list.find(m => m.pm.some(q => q.h === TRAP)).n));
        await p.locator('.trap-odds .ball').first().waitFor(); assert.equal(await p.locator('.trap-odds').count(), 3);
      }
      assert.deepEqual(s.errors, []); console.log('PASS', name);
    } finally { await s.end(); }
  }
}
check(process.argv[2] || 'webkit').catch(e => { console.error(e); process.exitCode = 1; });
