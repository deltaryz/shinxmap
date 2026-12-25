// screenshots of the map pane around tiles: crop.js red|blue|yellow|gold|silver|crystal [["Route 8",39,8],...] OUT [scale]
const L = require('./lib.js'), [v, map, out, sc = '2'] = process.argv.slice(2);
(async () => {
  const s = await L.start('chromium', false, 1, (/gold|silver|crystal/.test(v) ? 'gen2' : 'gen1') + '/index.html'), p = s.page;
  await p.setViewportSize({width: 1280, height: 720}); await p.evaluate(v => document.querySelector(`#ver [data-v=${v}]`).click(), v); await p.waitForFunction(v => kanto.game.game === v, v);
  const list = JSON.parse(map);
  for (const [i, [n, X, Y]] of list.entries()) { await p.evaluate(([n, X, Y, z]) => { const m = Object.values(kanto.game.maps).find(m => m.n === n); kanto.open(m.id); kanto.local.center(X * 16 + 8, Y * 16 + 8, z); }, [n, X, Y, +sc]); await p.waitForTimeout(120); await p.locator('#pane').screenshot({path: require('path').join(L.SHOTS, `${out}${i}.png`)}); }
  await s.end();
})().catch(e => { console.error(e); process.exit(1); });
