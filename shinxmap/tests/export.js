// "Export PNG": every map in every version. export.js webkit|chromium phone|desktop gen1|gen2 [quick | folder for sample images]; quick: one version, every sixth map and the samples
// Per map: an image without gaps, no text outside it or on top of other text, and the same facts as the page shows (all times, rods, swarms and trees). Then the button itself.
const L = require('./lib.js'), {ok} = L, fs = require('fs'), path = require('path'), [eng = 'webkit', dev = 'phone', gen = 'gen1', last] = process.argv.slice(2), quick = last === 'quick', dir = quick ? null : last, G1 = gen === 'gen1';
const SAMPLES = G1 ? ['Route 25', 'Route 23', 'Route 20', 'Safari Zone East', 'Celadon Gym', 'Pokemon Tower 7F', 'Celadon Mart 2F', "Red's House 2F", 'Cinnabar Lab Trade Room'] : ['Route 32', 'Route 27', 'Route 26', 'Route 41', 'National Park', 'Goldenrod Game Corner', 'Celadon Gym', "Player's House 2F", 'Route 45'];
(async () => {
  const s = await L.start(eng, dev === 'phone', 2, gen + '/index.html'), p = s.page; await p.emulateMedia({reducedMotion: 'reduce'}); const sizes = [];
  await p.evaluate(() => { localStorage.setItem('shinxmap.v1.options', JSON.stringify({on: true, hide: true, hb: true, id: {gold: 5, silver: 5, crystal: 5}})); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); });      // nothing of this may show
  for (const g of (G1 ? ['red', 'blue', 'yellow'] : ['gold', 'silver', 'crystal']).slice(quick ? 2 : 0)) {
    await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), g); await p.waitForFunction(g => kanto.game.game === g, g);
    const ids = await p.evaluate(([quick, names]) => kanto.game.list.filter((m, i) => !quick || i % 6 === 0 || names.includes(m.n)).map(m => m.id), [quick, SAMPLES]), n = ids.length, sum = {maps: 0, bad: [], off: [], over: [], miss: [], extra: [], big: null, small: null};
    for (let from = 0; from < n; from += 20) {
      const r = await p.evaluate(async ([part, area]) => {
        const out = [], P = CanvasRenderingContext2D.prototype, real = P.fillText, squash = t => t.replace(/\s+/g, ' ').trim();
        for (const m of part.map(id => kanto.game.maps[id])) {
          const o = {n: m.n, bad: [], off: [], over: [], miss: [], extra: []}, texts = []; out.push(o);
          P.fillText = function (t, x, y) { const w = this.measureText(t).width, q = this.getTransform(), h = parseFloat(this.font.match(/([\d.]+)px/)[1]); if (this.textAlign === 'left') texts.push([t, q.a * x + q.e, q.d * (y - h * .7) + q.f, q.a * (x + w) + q.e, q.d * y + q.f]); return real.call(this, t, x, y); };
          let c, plan; try { ({c, plan} = await exportCanvas(m, area)); } catch (e) { o.bad.push(String(e)); continue; } finally { P.fillText = real; }
          for (const t of texts) if (t[1] < 0 || t[2] < 0 || t[3] > c.width + .5 || t[4] > c.height) o.off.push(t[0]);
          texts.sort((a, b) => a[2] - b[2]); for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length && texts[j][2] < texts[i][4]; j++) if (texts[i][1] < texts[j][3] - .5 && texts[j][1] < texts[i][3] - .5) o.over.push(texts[i][0] + ' / ' + texts[j][0]);
          const X = c.getContext('2d'), look = (x, y, w, h) => { const d = new Uint32Array(X.getImageData(x, y, w, h).data.buffer); return new Set(d).size; };
          if (c.width !== plan.W || c.height !== plan.H || c.width * c.height > area) o.bad.push('size');
          if (look(0, 0, c.width, plan.bar) < 2 || look(0, plan.bar, c.width, m.ph * plan.s) < 2) o.bad.push('blank');
          { const d = X.getImageData(0, c.height - 4, c.width, 4).data; let top = 0; for (let i = 0; i < d.length; i++) if (i % 4 < 3) top = Math.max(top, d[i]); if (top > 80 && exportSections(m).length) o.bad.push('cut off at the bottom'); } o.size = [plan.s, c.width, c.height]; c.width = c.height = 0;
          // the page, tracker off, in every state of its switches
          const was = opts, mine = new Set(exportSections(m).flatMap(q => q.cells.flat()).flatMap(l => l[0] === 'mon' ? [l.slice(1).join('|')] : l.slice(1)).map(squash)), seen = new Set(), box = document.getElementById('info');
          const states = kanto.game.st && document.body.dataset.gen === '2' ? [0, 1, 2].flatMap(time => [0, 1, 2].flatMap(rod => [0, 1].map(swarm => ({time, rod, swarm, tree: rod})))) : [0, 1, 2].map(rod => ({rod}));
          for (const v of states) { opts = {...opts, on: false, v}; renderInfo(m); for (const q of box.querySelectorAll('svg.sx')) q.replaceWith(q.getAttribute('aria-label') === 'male' ? '\u2642' : '\u2640');
            const put = (q, f = e => e.textContent) => { for (const e of box.querySelectorAll(q)) seen.add(squash(f(e))); };
            put('.mon', e => [e.children[0], e.children[1], e.children[2], e.children[3]].map((x, i) => x.textContent.replace(i === 2 ? /^Lv / : i === 3 ? /^catch / : '', '')).join('|')); put('.items button'); put('.pk>b'); put('.pk li'); put('.pk em'); put('.tr:not(.mon1):not(.swap) header b'); put('.tr.swap header b'); put('.shop li>b', e => [...e.childNodes].filter(x => x.nodeName !== 'SMALL').map(x => x.textContent).join('')); put('.shop li small'); put('.shop li>span'); put('.shop header button'); put('.facts li'); put('.st dt'); put('.st dd'); put('.wk li span'); }
          opts = was; const traps = q => q.replace(/ L(\d+)$/, '');
          for (const q of seen) if (q && !mine.has(q) && !mine.has(traps(q))) o.miss.push(q);
          for (const l of exportSections(m).flatMap(q => q.cells.flat())) if (l[0] === 'mon' && !seen.has(l.slice(1).join('|')) || l[0] === 'moves' && l.slice(1).some(x => !seen.has(squash(x))) || l[0] === 'dot' && !seen.has(squash(l[1]))) o.extra.push(l.join('|'));
        } return out; }, [ids.slice(from, from + 20), dev === 'phone' ? 9e6 : 16e6]);
      for (const o of r) { sum.maps++; for (const k of ['bad', 'off', 'over', 'miss', 'extra']) if (o[k].length) sum[k].push([o.n, ...o[k].slice(0, 4)]); if (o.size) { const a = o.size[1] * o.size[2]; sizes.push([a, g, o.n, ...o.size]); } }
    }
    ok(sum.maps === n && !sum.bad.length, `${g}: ${n} maps, an image each, not blank, not cut off`, sum.bad.slice(0, 5)); ok(!sum.off.length, `${g}: no text outside the image`, sum.off.slice(0, 5)); ok(!sum.over.length, `${g}: no text over other text`, sum.over.slice(0, 5));
    ok(!sum.miss.length, `${g}: everything the page lists is in the image`, sum.miss.slice(0, 6)); ok(!sum.extra.length, `${g}: nothing the page does not list`, sum.extra.slice(0, 6));
  }
  sizes.sort((a, b) => a[0] - b[0]); console.log('smallest', JSON.stringify(sizes[0]), 'largest', JSON.stringify(sizes[sizes.length - 1]), 'tallest', JSON.stringify(sizes.reduce((a, b) => b[5] > a[5] ? b : a)));
  // the button
  const game = G1 ? 'yellow' : 'crystal', open = n => p.evaluate(n => { const m = kanto.game.list.find(m => m.n === n); kanto.open(m.id); return m.n; }, n);
  await open(SAMPLES[0]); const said = await p.evaluate(() => { const b = document.querySelector('#png'), r = b.getBoundingClientRect(); return [b.textContent, r.width > 60 && r.left >= 0 && r.right <= innerWidth]; }); ok(said[0] === 'Export PNG' && said[1], 'one small button', said);
  const want = `shinxmap-${game}-${G1 ? 'route-25' : 'route-32'}.png`;
  if (dev === 'phone') {
    await p.evaluate(() => { window.shared = []; navigator.canShare = q => !!(q.files && q.files.length); navigator.share = async q => { shared.push([q.files[0].name, q.files[0].type, q.files[0].size, Object.keys(q).join()]); }; });
    await p.locator('#png').tap(); await p.waitForFunction(() => window.shared.length, null, {timeout: 30000}); const q = await p.evaluate(() => shared[0]); ok(q[0] === want && q[1] === 'image/png' && q[2] > 10000 && q[3] === 'files', 'phone: the share sheet gets the file', q); ok(await p.locator('#shot').isHidden(), 'and nothing else opens');
    await p.evaluate(() => { navigator.share = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await p.waitForFunction(() => !document.querySelector('#png').hasAttribute('aria-busy')); await p.locator('#png').tap(); await p.waitForFunction(() => { const i = document.querySelector('#shot img'); return i && i.complete && i.naturalWidth; }, null, {timeout: 30000});
    const c = await p.evaluate(() => { const i = document.querySelector('#shot img'), q = getComputedStyle(i); return [q.webkitTouchCallout, q.webkitUserSelect || q.userSelect, i.naturalWidth, i.getBoundingClientRect().width <= innerWidth]; }); ok((c[0] === undefined || c[0] === 'default') && c[1] !== 'none' && c[2] >= 1200 && c[3], 'refused: the image itself, which can be pressed and held', c); await s.shot(`${eng}_${dev}_${gen}_shot`);
    await p.keyboard.press('Escape'); ok(await p.locator('#shot').isHidden() && await p.evaluate(() => !!kanto.current), 'Escape closes only the image');
    await p.evaluate(() => { navigator.share = async () => { throw new DOMException('no', 'AbortError'); }; }); await p.waitForFunction(() => !document.querySelector('#png').hasAttribute('aria-busy')); await p.locator('#png').tap(); await p.waitForFunction(() => !document.querySelector('#png').hasAttribute('aria-busy'), null, {timeout: 30000}); ok(await p.locator('#shot').isHidden(), 'share sheet closed by hand: nothing happens');
  } else { const [d] = await Promise.all([p.waitForEvent('download', {timeout: 30000}), p.locator('#png').click()]), b = await L.fileBytes(d); ok(d.suggestedFilename() === want && b.readUInt32BE(16) >= 1200, 'desktop: a plain download', [d.suggestedFilename(), b.readUInt32BE(16), b.readUInt32BE(20), b.length]); }
  // a browser that refuses large canvases
  const small = await p.evaluate(async () => { const real = CanvasRenderingContext2D.prototype.getImageData, b = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (f, ...a) { this.width * this.height > 3e6 ? f(null) : b.call(this, f, ...a); }; try { const r = await exportFile(kanto.current); return [r.plan.W * r.plan.H, r.plan.s, r.blob.size]; } finally { HTMLCanvasElement.prototype.toBlob = b; } }); ok(small[0] <= 3e6 && small[2] > 5000, 'no room for the large image: a smaller one', small);
  if (dir) { fs.mkdirSync(dir, {recursive: true}); for (const n of SAMPLES) { const b = await p.evaluate(async n => { const m = kanto.game.list.find(m => m.n === n); if (!m) return null; const r = await exportFile(m), a = new Uint8Array(await r.blob.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode(...a.subarray(i, i + 32768)); return [r.name, btoa(t)]; }, n); if (b) fs.writeFileSync(path.join(dir, b[0]), Buffer.from(b[1], 'base64')); else console.log('no map', n); } }
  ok(!s.errors.length && !s.external.length, 'no script errors, nothing from other sites', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
