// both sides of every map join, marked tile boxed: edges.js red|blue|yellow|gold|silver|crystal '[["Route 8","E"],...]' OUT
const L = require('./lib.js'), [v, list, out] = process.argv.slice(2);
(async () => {
  const s = await L.start('chromium', false, 1, (/gold|silver|crystal/.test(v) ? 'gen2' : 'gen1') + '/index.html'), p = s.page;
  await p.evaluate(v => document.querySelector(`#ver [data-v=${v}]`).click(), v); await p.waitForFunction(v => kanto.game.game === v, v);
  const png = await p.evaluate(async list => {
    const R = 7, C = 6, W = (2 * R + 1) * 16, S = document.createElement('canvas'); S.width = C * (W + 6); S.height = Math.ceil(list.length / C) * (W + 18);
    const X = S.getContext('2d'), M = Object.values(kanto.game.maps), D = {N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0]}; X.font = '12px sans-serif';
    list.forEach(([n, dir], i) => {
      const m = M.find(m => m.n === n), e = m.m.find(q => q.k === 'edge' && q.dir === dir), [x, y] = e.c[0], [t, tx, ty] = e.d[0], [dx, dy] = D[dir], ox = i % C * (W + 6), oy = Math.floor(i / C) * (W + 18) + 14;
      X.save(); X.beginPath(); X.rect(ox, oy, W, W); X.clip();
      const put = (id, cx, cy, px, py) => { const q = kanto.game.maps[id]; for (let a = 0; a * 512 < q.w * 32; a++) for (let b = 0; b * 512 < q.h * 32; b++) { let c = null; try { c = kanto.chunk(q, 0, a, b); } catch (e) { S.err = String(e); } if (c) X.drawImage(c, px - cx * 16 + a * 512, py - cy * 16 + b * 512); } };
      const px = ox + R * 16, py = oy + R * 16; put(t, tx, ty, px + dx * 16, py + dy * 16); X.save(); X.beginPath(); X.rect(px - x * 16, py - y * 16, m.w * 32, m.h * 32); X.clip(); put(m.id, x, y, px, py); X.restore();
      X.lineWidth = 3; X.strokeStyle = 'red'; X.strokeRect(px, py, 16, 16); X.strokeStyle = 'blue'; X.strokeRect(px + dx * 16, py + dy * 16, 16, 16); X.restore();
      X.fillStyle = '#fff'; X.fillText(`${n} ${dir} ${x},${y}${e.n ? ' *' : ''}`, ox + 2, oy - 3);
    });
    return [S.toDataURL(), S.err];
  }, JSON.parse(list));
  console.log(png[1]); require('fs').writeFileSync(require('path').join(L.SHOTS, out + '.png'), Buffer.from(png[0].split(',')[1], 'base64'));
  await s.end();
})().catch(e => { console.error(e); process.exit(1); });
