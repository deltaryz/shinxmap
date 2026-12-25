// screenshots: shoot.js ENGINE WxH|phone PAGE#MAP OUT [options JSON] [scroll]
const L = require('./lib.js'), [eng, size, at, out, o = '{}', y = '0', keys = '[]'] = process.argv.slice(2);
(async () => {
  const s = await L.start(eng, size === 'phone', 2, at.split('#')[0]), p = s.page;
  if (size !== 'phone') { const [w, h] = size.split('x').map(Number); await p.setViewportSize({width: w, height: h}); }
  await p.evaluate(([o, k]) => { localStorage.setItem('shinxmap.v1.options', o); for (const g of ['red', 'blue', 'yellow', 'gold', 'silver', 'crystal']) localStorage.setItem('shinxmap.v1.save.' + g, JSON.stringify({k: JSON.parse(k)})); }, [o, keys]);
  await p.goto('about:blank'); await p.goto(s.url + (at.includes('#') ? '#' + at.split('#')[1] : '')); await p.waitForFunction(() => window.kanto && kanto.game); await p.waitForTimeout(500);
  await p.evaluate(y => { kanto.scroller().scrollTop = y; }, +y); await p.waitForTimeout(150);
  await s.shot(out); console.log(JSON.stringify(s.errors)); await s.end();
})().catch(e => { console.error(e); process.exit(1); });
