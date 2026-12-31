// The interiors around the overworld: interiors.js webkit|chromium phone|desktop gen1|gen2 [shots]
// Every interior has a free place and a line for each of its warps; one warp under the mouse lights its own lines only; the button; tooltips, clicks, layers, ticks,
// the saved position and Show on map; the first view; no gap and no line between outdoor maps at any zoom and density; the grid paper of an open map stays still.
const L = require('./lib.js'), {ok} = L, [eng = 'webkit', dev = 'phone', gen = 'gen1', shots] = process.argv.slice(2), phone = dev === 'phone', G1 = gen === 'gen1';
(async () => {
  const s = await L.start(eng, phone, 3, gen + '/index.html'), p = s.page, wait = t => p.waitForTimeout(t), press = q => phone ? p.tap(q) : p.click(q); await p.emulateMedia({reducedMotion: 'reduce'}); await wait(400);
  const far = () => p.evaluate(() => { window.farOut = () => { const [x, y] = region.mid(), [t, r, b, l] = region.pad(), s = region.s, all = region.W * s <= region.w - l - r + .5 && region.H * s <= region.h - t - b + .5; return {ok: all && Math.abs(s - Math.min(region.floor(), region.fitScale())) < 1e-9 && Math.hypot(x - region.X0 - region.W / 2, y - region.Y0 - region.H / 2) * s < 1, all, s, floor: region.floor(), fit: region.fitScale(), x, y}; }; return farOut(); });
  const f0 = await far(); ok(f0.ok, 'the page opens as far out as it goes, all of the overworld in the middle', f0);
  const first = await p.evaluate(() => ({k: region.s * region.d, on: opts.inside, pressed: $('roomBtn').getAttribute('aria-pressed'), at: region.mid()}));
  const b = await p.evaluate(() => [$('regionZoom'), document.querySelector('.pair'), $('roomBtn'), $('lineBtn'), $('nameBtn'), $('allBtn')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })), [zo, pr, ...sw] = b, [rm] = sw;
  ok(rm[2] - rm[0] >= 44 && rm[3] - rm[1] >= 44 && sw.every((q, i) => q[0] === rm[0] && q[2] - q[0] === rm[2] - rm[0] && (!i || q[1] >= sw[i - 1][3] && q[1] - sw[i - 1][3] <= 1.01)) && Math.abs(pr[0] - zo[0]) < .1 && pr[3] < zo[1] && Math.abs(pr[2] - zo[2]) < .1 && pr[1] >= 0 && zo[3] <= p.viewportSize().height, 'interiors, connections, names and layers are one column above the zoom strip, both edges in line', b);
  ok(first.on && first.pressed === 'true', 'the interiors are shown at first', first);

  for (const game of G1 ? ['red', 'yellow'] : ['gold', 'crystal']) {
    await press(`#ver [data-v=${game}]`); await p.waitForFunction(g => kanto.game.game === g, game); await wait(300);
    const r = await p.evaluate(() => {
      const inn = G.list.filter(m => !m.out), shown = region.maps, bad = [], none = [], lines = linesOf(), lack = [], over = [], cut = [];
      for (const m of inn) if (m.rx === undefined) { if (!everyCenter(m)) none.push(m.n); } else if (m.rx < region.X0 || m.ry < region.Y0 || m.rx + m.pw > region.X0 + region.W || m.ry + m.ph > region.Y0 + region.H) bad.push(m.n);
      shown.forEach((m, i) => shown.slice(i + 1).forEach(o => { if (!(m.out && o.out) && m.rx < o.rx + o.pw && o.rx < m.rx + m.pw && m.ry < o.ry + o.ph && o.ry < m.ry + m.ph) over.push([m.n, o.n]); }));
      for (const m of shown) for (const k of m.m) if (k.k !== 'edge' && k.c.length) for (const [id, x] of k.d) { const o = G.maps[id]; if (o !== m && o.rx !== undefined && x !== null && x !== undefined && !lines.some(l => (l[4] === k || l[5] === k) && [l[4], l[5]].every(q => !q || q === k || q.from === id))) lack.push([m.n, o.n]); }
      const near = ([x, y], m) => x >= m.rx && y >= m.ry && x <= m.rx + m.pw && y <= m.ry + m.ph; for (const l of lines) if (!near(l, G.maps[l[4].from]) || l[5] && !near([l[2], l[3]], G.maps[l[5].from])) cut.push(l.slice(0, 4));
      return {n: inn.length, shown: shown.length, lines: lines.length, frames: G.frames.length, none, bad, over, lack, cut, size: [region.W, region.H]};
    });
    ok(!r.none.length && !r.bad.length && !r.over.length && r.shown > 200, `${game}: every interior has a place inside the overworld, none on top of another`, r); ok(!r.lack.length && !r.cut.length && r.lines > 250, `${game}: a line for every warp, from warp to warp`, [r.lines, r.lack.slice(0, 5)]);
    if (game === 'red') ok(r.size.join() === '7040,6368', 'as large as the approved picture', r.size); if (game === 'gold') ok(r.size.join() === '12928,6112', 'as large as the approved picture', r.size);
  }
  await press(`#ver [data-v=${G1 ? 'red' : 'gold'}]`); await p.waitForFunction(g => kanto.game.game === g, G1 ? 'red' : 'gold'); await wait(300);

  // under the mouse
  const [town, shop] = G1 ? ['Celadon City', 'Celadon Gym'] : ['Goldenrod City', 'Goldenrod Dept. Store 1F'];
  const point = (of, to, scale) => p.evaluate(([of, to, scale]) => { const m = G.list.find(m => m.n === of), k = m.m.find(k => k.d.some(d => G.maps[d[0]].n === to)); region.stop(); region.center(m.rx + (k.c[0][0] + .5) * CELL, m.ry + (k.c[0][1] + .5) * CELL, scale / region.d); const q = region.markPos(k), r = region.c.getBoundingClientRect(); return [q[0] + r.left, q[1] + r.top]; }, [of, to, scale]);
  const lit = () => p.evaluate(() => { let n = 0; const real = drawLit, was = CanvasRenderingContext2D.prototype.lineTo, hot = region.hover, k = hot && (hot.mark || hot.exit); const own = k ? linesOf().filter(l => l[4] === k || l[5] === k).length : 0; region.ctx.lineTo = function (...q) { if (this.strokeStyle === LINK.lit) n++; return was.apply(this, q); }; drawHot(region, region.ctx, hot || {}); delete region.ctx.lineTo; region.dirty(); void real; return {lit: n, own, to: hot ? placesOf(region, hot).map(m => m.n) : [], tip: $('tip').hidden ? '' : $('tip').textContent, all: linesOf().length}; });
  if (!phone) {
    for (const [of, to] of [[town, shop], [shop, town]]) for (const k of [1 / 2, 1, 1 / 8]) {
      const q = await point(of, to, k); await wait(200); await p.mouse.move(q[0] - 1, q[1]); await p.mouse.move(...q); await wait(200); const h = await lit();
      ok(h.own >= 1 && h.lit === h.own && h.own < 5 && h.to.includes(to) && h.tip.includes(to), `${of}, 1/${1 / k}: the warp to ${to} lights its own line and outlines ${to}`, h);
      if (shots && k > .2) await s.shot(`interiors_${gen}_hover_${of === town ? 'out' : 'in'}_${k}`);
    }
    const q = await p.evaluate(n => { const m = G.list.find(m => m.n === n); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, .5); for (let y = 8; y < m.ph; y += 16) for (let x = 8; x < m.pw; x += 16) { const X = (m.rx + x - region.x) * region.s, Y = (m.ry + y - region.y) * region.s, h = region.pick(X, Y, false); if (h.area && h.x === undefined) return [X, Y]; } }, town);
    await p.mouse.move(q[0] - 1, q[1]); await p.mouse.move(...q); await wait(200); const h = await p.evaluate(() => { let n = 0; const was = drawLit; for (const l of [region.hover]) n += l.mark || l.exit ? 1 : 0; void was; return [n, region.hover.label]; }); ok(h[0] === 0 && h[1] === town, 'the mouse over a town, but over no warp, lights nothing', h);
    await p.mouse.move(5, 300); await wait(200);
  }

  // things inside: tooltip, click or tap, layers, ticks
  const pick = await p.evaluate(() => { const lone = (m, x, y) => partsAt(m, [[x, y]]).length === 1 && !m.m.some(k => k.c.some(c => Math.abs(c[0] - x) + Math.abs(c[1] - y) < 3)); for (const m of region.maps) if (!m.out) { const t = m.tr.find(t => lone(m, t.x, t.y)), i = m.vi.find(i => lone(m, i[0], i[1])); if (t && i) return {id: m.id, n: m.n, t: [t.x, t.y, 't' + t.id, t.k], i: [i[0], i[1], itemName(i[2])]}; } });
  const go = (x, y, k) => p.evaluate(([id, x, y, k]) => { const m = G.maps[id], X = m.rx + x * 16 + 8, Y = m.ry + y * 16 + 8; region.stop(); region.center(X, Y, k / region.d); const r = region.c.getBoundingClientRect(); return [(X - region.x) * region.s + r.left, (Y - region.y) * region.s + r.top]; }, [pick.id, x, y, k]);
  const hit = async q => { if (phone) await p.touchscreen.tap(...q); else { await p.mouse.move(q[0] - 1, q[1]); await p.mouse.move(...q); await wait(150); } };
  let q = await go(...pick.i.slice(0, 2), 1); await wait(200); await hit(q);
  if (!phone) { const t = await p.evaluate(() => $('tip').textContent); ok(t.startsWith(pick.i[2]), `tooltip of an item in ${pick.n}`, t); await p.mouse.down(); await p.mouse.up(); }
  await wait(500); ok(await p.evaluate(() => cur && cur.n) === pick.n, `a ${phone ? 'tap' : 'click'} on an interior opens it`, pick.n); if (!phone) ok(await p.evaluate(() => (document.querySelector('#info .on') || {}).textContent || '').then(t => t.includes(pick.i[2])), 'at the item that was clicked');
  await p.evaluate(() => closeSheet()); await wait(300);
  if (!phone) { const q = await point(shop, town, 1); await wait(200); await hit(q); await p.mouse.down(); await p.mouse.up(); await wait(400); ok(await p.evaluate(() => cur && cur.n) === town, 'a click on a door of an interior goes through', town); await p.evaluate(() => closeSheet()); await wait(300); }
  const hash = () => p.evaluate(() => { region.draw(performance.now()); const {c} = region, d = new Uint32Array(region.ctx.getImageData((c.width >> 1) - 60, (c.height >> 1) - 60, 120, 120).data.buffer); return d.reduce((h, q) => Math.imul(h, 31) + q | 0, 7); });
  await go(...pick.t.slice(0, 2), 1); await wait(200); const h0 = await hash(); await p.evaluate(() => { setOpt({all: false, layers: false}); region.dirty(); }); await wait(200); const h1 = await hash(); await p.evaluate(k => { setOpt({all: true, layers: true, on: true}); setKeys({[k]: true}); refresh(); }, pick.t[3]); await wait(200); const h2 = await hash(); ok(new Set([h0, h1, h2]).size === 3, 'layers and ticks change what an interior shows');
  await p.evaluate(k => { setKeys({[k]: false}); setOpt({on: false}); refresh(); }, pick.t[3]); await wait(200);
  const spot = await p.evaluate(id => { const m = G.maps[id], was = window.savedSpot, l = []; const real = you; setOpt({on: true}); localStorage.setItem('shinxmap.v1.at.' + G.game, JSON.stringify({p: [GEN2 ? Object.keys(info[G.key].maps).find(k => byName(info[G.key].maps[k]) === m) : m.id, 2, 3], r: []})); ats = {}; you = (c, x, y) => { l.push([x / region.s + region.x, y / region.s + region.y]); }; const me = savedSpot(); drawSaved(region, region.ctx, () => []); you = real; localStorage.removeItem('shinxmap.v1.at.' + G.game); ats = {}; setOpt({on: false}); void was; return {me: !!me, l, want: [m.rx + 40, m.ry + 56]}; }, pick.id).catch(e => String(e));
  ok(spot.l && spot.l.length === 1 && Math.hypot(spot.l[0][0] - spot.want[0], spot.l[0][1] - spot.want[1]) < .01, 'a position saved indoors stands in the interior itself', spot);

  // the glow of missable things moves along with a pan instead of being drawn again: the same picture as a new one, and at rest the usual layer
  const glow = await p.evaluate(async () => {
    const v = region, raf = () => new Promise(f => requestAnimationFrame(f)), b = v.c.getBoundingClientRect(), fire = (t, x, y) => v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: b.left + x, clientY: b.top + y}));
    setOpt({on: true, all: true}); v.dirty(); let at; for (const m of v.maps) if (!m.out) { v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, 1 / v.d); v.draw(performance.now()); if (v.glow.length) { at = m.n; break; } } if (!at) return null;
    for (let i = 0; i < 4; i++) await raf();
    const look = () => { const e = v.g2.canvas, [, x, y] = /translate\((-?[\d.]+)px(?:, ?(-?[\d.]+)px)?/.exec(e.style.transform), d = v.g2.getImageData(0, 0, e.width, e.height).data, out = []; for (let j = 0; j < v.h; j += 2) for (let i = 0; i < v.w; i += 2) { const X = Math.round((i - x) * v.d), Y = Math.round((j - (y || 0)) * v.d); out.push(X < 0 || Y < 0 || X >= e.width || Y >= e.height ? 0 : d[(Y * e.width + X) * 4 + 3]); } return out; };
    const same = (a, b) => a.filter((q, i) => Math.abs(q - b[i]) > 8).length; let x = v.w / 2, y = v.h / 2, kept = 0, off = 0, lit = 0; fire('pointerdown', x, y); fire('pointermove', x += 14, y); await raf(); await raf();
    for (let i = 0; i < 12; i++) { const was = v.glowAt; fire('pointermove', x += i < 6 ? 5 : -7, y += i % 2 ? 4 : -3); await raf(); await raf(); if (!v.glow.length) continue; if (was && v.glowAt === was) kept++; const a = look(); lit = Math.max(lit, a.filter(q => q > 60).length); v.glowAt = null; v.draw(performance.now()); off = Math.max(off, same(a, look())); }
    fire('pointercancel', x, y); await raf(); await raf(); const r1 = look(), size = v.g2.canvas.width + 'x' + v.g2.canvas.height, tr = v.g2.canvas.style.transform; v.draw(performance.now()); const r2 = look(); setOpt({on: false});
    return {at, kept, off, lit, rest: same(r1, r2) === 0 && !v.glowAt && size === v.g2.canvas.width + 'x' + v.g2.canvas.height && tr === v.g2.canvas.style.transform}; });
  ok(glow && glow.kept > 2 && glow.lit > 5 && glow.off === 0 && glow.rest, 'the glow moves with a pan, exactly as if drawn again, and is the usual one at rest', glow);

  // the button: off is the overworld without them, on again, remembered, nothing jumps
  await p.evaluate(n => { const m = G.list.find(m => m.n === n); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, 1 / 2 / region.d); }, town); await wait(200); const before = await p.evaluate(() => [...region.mid(), region.s]);
  { // Show connections: the faint lines only, the lit ones stay (delta)
    const count = () => p.evaluate(() => { const v = region, c = v.ctx, real = c.stroke, n = {faint: 0, lit: 0}, col = q => { c.save(); c.strokeStyle = q; const r = c.strokeStyle; c.restore(); return r; }, F = col(LINK.faint), Y = col(LINK.lit), k = v.marks.find(k => !G.maps[k.from].out && linesOf().some(l => l[4] === k || l[5] === k)), was = v.hover;
      v.stop(); v.pulse = null; v.hover = {mark: k, key: 'test'}; v.dropTiles(); const P = CanvasRenderingContext2D.prototype, s0 = P.stroke; P.stroke = function (...a) { if (this.strokeStyle === F) n.faint++; if (this.strokeStyle === Y) n.lit++; return s0.apply(this, a); }; v.paint(v.ctx); drawHot(v, v.ctx, v.hover); P.stroke = s0; v.hover = was; v.dirty(); return n; });
    const flip = () => p.evaluate(() => { const b = $('lineBtn'), was = b.getAttribute('aria-pressed') === 'true'; b.click(); return [was, JSON.parse(localStorage.getItem(OPTS)).lines]; });
    const a = await count(), f = await flip(), b = await count(), g = await flip(), c = await count();
    ok(f.join() === 'true,false' && g.join() === 'false,true' && a.faint > 20 && a.lit > 0 && b.faint === 0 && b.lit === a.lit && c.faint === a.faint, 'Show connections takes the faint lines away, not the lit ones', {a, b, c, f, g}); await wait(200);
  }
  await press('#roomBtn'); await wait(300); const off = await p.evaluate(() => ({on: opts.inside, n: region.maps.filter(m => !m.out).length, size: [region.X0, region.Y0, region.W, region.H], want: [0, 0, G.size[0] * 32, G.size[1] * 32], at: [...region.mid(), region.s], p: $('roomBtn').getAttribute('aria-pressed')}));
  ok(!off.on && !off.n && off.p === 'false' && off.size.join() === off.want.join() && off.at.every((q, i) => Math.abs(q - before[i]) < 1), 'off: the outdoor maps only, at the same spot', off); if (shots) await s.shot(`interiors_${gen}_${dev}_off`);
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await wait(400); await far(); const again = await p.evaluate(() => ({on: opts.inside, far: farOut()})); ok(!again.on && again.far.ok, 'off after a reload; the first view is as far out as it goes without the interiors as well', again);
  await press('#roomBtn'); await wait(200); ok(await p.evaluate(() => opts.inside && region.maps.some(m => !m.out)), 'on again');
  // the switch never moves the map (delta): from every corner, the middle and Fit, at every zoom, there and back; then a drag back in leaves no way out again
  const still = await p.evaluate(async () => { const v = region, bad = [], b = $('roomBtn'), at = () => [v.x, v.y, v.s], same = (a, b) => a.every((q, i) => Math.abs(q - b[i]) < 1e-6), frame = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); let n = 0, out = 0; const strict = () => { const k = v.slack; v.slack = null; const a = at(), f = v.fitted; v.clamp(); const r = same(a, at()); [v.x, v.y, v.s] = a; v.slack = k; return r; };
    for (const z of ['fit', 0, .125, .25, .5, 1, 2]) for (const [fx, fy] of z === 'fit' ? [[.5, .5]] : [[0, 0], [.5, 0], [1, 0], [0, .5], [.5, .5], [1, .5], [0, 1], [.5, 1], [1, 1]]) {
      if (!opts.inside) b.click(); v.slack = null; v.center(v.X0 + v.W * fx, v.Y0 + v.H * fy, z === 'fit' ? 0 : z, z === 'fit'); await frame(); const a = at(); n++;
      b.click(); const c = at(); await frame(); v.resize(v.w, v.h); await frame(); const d = at(); if (!same(a, c) || !same(a, d)) bad.push(['off', z, fx, fy, a, c, d]); if (!strict()) out++;
      b.click(); await frame(); const e = at(); if (!same(a, e)) bad.push(['on', z, fx, fy, a, e]); b.click();
      v.center(G.size[0] * 16, G.size[1] * 16, 1); if (v.slack) bad.push(['slack left in the middle', z, fx, fy]); v.x = -1e6; v.clamp(); if (!strict()) bad.push(['out again', z, fx, fy]); }
    if (!opts.inside) b.click(); return {n, out, bad: bad.length, first: bad.slice(0, 3)}; });
  ok(still.n === 55 && still.out > 5 && !still.bad, 'the switch never moves or zooms the map', still);
  await press('#regionZoom [data-z=fit]'); await wait(500); ok(await p.evaluate(() => { const [t] = region.pad(), v = region; return v.x <= v.X0 + 1e-6 && v.x + v.w / v.s >= v.X0 + v.W - 1e-6 && v.y + t / v.s <= v.Y0 + 1e-6 && v.y + v.h / v.s >= v.Y0 + v.H - 1e-6; }), 'Fit shows everything');

  // seams: where two outdoor maps touch there is neither background nor a line, whatever the scale, the place and the density
  const seams = await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 700; c.height = 700; const ctx = c.getContext('2d', {willReadFrequently: true}), out = G.list.filter(m => m.out), pairs = []; let looked = 0, seed = 5; const gaps = [], rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (const a of out) for (const b of out) { if (a.rx + a.pw === b.rx) { const lo = Math.max(a.ry, b.ry), hi = Math.min(a.ry + a.ph, b.ry + b.ph); if (hi > lo) pairs.push(['x', b.rx, lo, hi, a.n, b.n]); } if (a.ry + a.ph === b.ry) { const lo = Math.max(a.rx, b.rx), hi = Math.min(a.rx + a.pw, b.rx + b.pw); if (hi > lo) pairs.push(['y', b.ry, lo, hi, a.n, b.n]); } }
    for (const d of [1, 1.5, 2, 3]) for (let i = 0; i < 90; i++) {
      const [way, at, lo, hi, m, n] = pairs[i % pairs.length], k = i % 3 ? 2 ** (-4 + rnd() * 5) : [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2][i / 3 % 6], s = k / d, mid = lo + (hi - lo) * rnd(), X = way === 'x' ? at : mid, Y = way === 'x' ? mid : at;
      const v = Object.assign(Object.create(region), {s, d, w: 700 / d, h: 700 / d, x: X - 350 / k + (i % 2 ? rnd() / k : 0), y: Y - 350 / k + (i % 2 ? rnd() / k : 0)}); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 700, 700); v.ground(ctx, v.s * d, levelOf(k)); trimChunks();
      const e = Math.round((at - v[way]) * k), from = Math.max(0, Math.ceil((lo - (way === 'x' ? v.y : v.x)) * k) + 1), to = Math.min(700, Math.floor((hi - (way === 'x' ? v.y : v.x)) * k) - 1); if (to <= from || e < 3 || e > 696) continue;
      const px = way === 'x' ? ctx.getImageData(e - 3, from, 6, to - from).data : ctx.getImageData(from, e - 3, to - from, 6).data; looked++; for (let q = 3; q < px.length; q += 4) if (px[q] !== 255) { gaps.push([d, k, m, n, px[q]]); break; }
    }
    return {pairs: pairs.length, looked, gaps: gaps.slice(0, 5), n: gaps.length};
  }); ok(seams.looked > 250 && !seams.n, 'no background shows between two outdoor maps', seams);
  const strokes = await p.evaluate(() => { let n = 0; const real = region.ctx.strokeRect; region.ctx.strokeRect = function (x, y, w, h) { if (G.list.some(m => m.out && Math.abs(m.pw * region.s - w) < 1e-6 && Math.abs(m.ph * region.s - h) < 1e-6 && Math.abs((m.rx - region.x) * region.s - x) < 1e-6)) n++; return real.call(this, x, y, w, h); }; const all = opts.all; opts.all = false; region.dropTiles(); region.draw(performance.now()); opts.all = all; delete region.ctx.strokeRect; region.dirty(); return n; }); ok(strokes === 0, 'no outline around outdoor maps', strokes);

  // the interiors off: the dashed lines of the outdoor maps set aside go from their warps to the doors one comes out of; yellow under the mouse, with Show connections off too
  if (!G1) for (const game of ['gold', 'crystal']) {
    await press(`#ver [data-v=${game}]`); await p.waitForFunction(g => kanto.game.game === g, game); await wait(300);
    await press('#roomBtn'); await wait(400);
    const t = await p.evaluate(() => { setOpt({lines: true}); region.dirty(); const on = ([x, y], k) => { const m = G.maps[k.from]; return k.c.some(c => Math.abs(m.rx + (c[0] + .5) * CELL - x) <= CELL && Math.abs(m.ry + (c[1] + .5) * CELL - y) <= CELL); };
      return {shown: opts.inside || region.maps.some(m => !m.out), ways: tiesOf().map(l => [l[4], l[5]].map(k => G.maps[k.from].n).join(' > ')).sort(), off: tiesOf().filter(l => !on(l, l[4]) || !on([l[2], l[3]], l[5])).length, twice: tiesOf().length - new Set(tiesOf().map(l => l[4])).size, none: Object.keys(G.inset).filter(id => !tiesOf().some(l => l[4].from == id)).length}; });
    const want = ['Mt Moon Square > Route 3', 'Mt Moon Square > Route 4', 'National Park > Route 35', 'National Park > Route 36', 'Olivine Port > Olivine City', 'Ruins of Alph Outside > Route 32', 'Ruins of Alph Outside > Route 36', 'Tin Tower Roof > Ecruteak City', 'Vermilion Port > Vermilion City', ...game === 'crystal' ? ['Battle Tower Outside > Route 40'] : []].sort();
    ok(t.ways.join() === want.join() && !t.off && !t.none && !t.shown, `${game}, interiors off: every line goes from a warp to the door it leads to`, t);
    if (shots) for (const n of ['National Park', 'Tin Tower Roof', 'Mt Moon Square', 'Vermilion Port', 'Olivine Port']) { await p.evaluate(n => { const l = tiesOf().filter(l => G.maps[l[4].from].n === n), xs = l.flatMap(q => [q[0], q[2]]), ys = l.flatMap(q => [q[1], q[3]]), mid = a => (Math.min(...a) + Math.max(...a)) / 2; region.stop(); region.center(mid(xs), mid(ys), .5); }, n); await wait(500); await s.shot(`ties_${game}_${dev}_${n.replace(/\W+/g, '_')}`); }
    if (!phone) for (const lines of [true, false]) for (const end of [0, 2]) {
      const q = await p.evaluate(([lines, end]) => { setOpt({lines}); const l = tiesOf().find(l => G.maps[l[4].from].n === 'National Park'); region.stop(); region.center(l[end], l[end + 1], .5); const r = region.c.getBoundingClientRect(); return [(l[end] - region.x) * region.s + r.left, (l[end + 1] - region.y) * region.s + r.top]; }, [lines, end]);
      await wait(200); await p.mouse.move(q[0] - 1, q[1]); await p.mouse.move(...q); await wait(200);
      const n = await p.evaluate(() => { const c = region.ctx, real = c.lineTo, l = []; c.lineTo = function (...a) { if (c.strokeStyle === LINK.lit) l.push(a); return real.apply(this, a); }; region.draw(performance.now()); delete c.lineTo; return l.length; }); ok(n === 1, `${game}, interiors off, connections ${lines ? 'on' : 'off'}: the ${end ? 'door' : 'warp'} under the mouse lights its line`, n);
      if (shots && lines && !end) await s.shot(`ties_${game}_hover`);
    }
    await p.evaluate(() => { setOpt({lines: true}); region.dirty(); }); await press('#roomBtn'); await wait(400);
  }

  // back from another app: the canvas is made anew, the picture and the place stay
  if (phone) { const r = await p.evaluate(async () => { region.stop(); const raf = () => new Promise(f => requestAnimationFrame(f)), grab = () => { const {c, ctx} = region; return new Uint32Array(ctx.getImageData(0, 0, c.width, c.height).data.buffer).slice(); }, at = () => [region.x, region.y, region.s].join(); await raf(); region.draw(performance.now()); await new Promise(f => setTimeout(f, 1500)); region.draw(performance.now()); const a = grab(), was = at(); region.ctx.fillRect(0, 0, 99, 99);
      document.dispatchEvent(new Event('visibilitychange')); const b = grab(), same = at() === was; region.ctx.fillRect(0, 0, 99, 99); await new Promise(f => setTimeout(f, 400)); const soon = grab(); await new Promise(f => setTimeout(f, 2400)); const c = grab(), n = q => q.reduce((s, v, i) => s + (v !== a[i]), 0); return {b: n(b), soon: n(soon), c: n(c), same, on: getComputedStyle(document.querySelector('#region')).display !== 'none', seen: new Set(a).size}; });
    ok(!r.b && !r.soon && !r.c && r.same && r.on && r.seen > 20, 'back from another app: the same picture at once, and made anew a moment later', r); }

  // the grid paper, without the names: one that makes room for the buttons may reach over the edge of the map onto it (dodge() in draw.js)
  for (const n of G1 ? ['Celadon Mart Elevator', 'Rock Tunnel 1F'] : ['Goldenrod Dept. Store Elevator', 'Mt Mortar 1F Inside']) {
    await p.evaluate(n => kanto.open(G.list.find(m => m.n === n).id), n); await wait(500); if (shots) await s.shot(`interiors_${gen}_${dev}_paper_${n.replace(/\W+/g, '_')}`);
    const r = await p.evaluate(() => { const v = local, paper = () => { const {width: w, height: h} = v.c, d = new Uint32Array(v.ctx.getImageData(0, 0, w, h).data.buffer), x0 = Math.ceil((0 - v.x) * v.s * v.d) - 4, y0 = Math.ceil((0 - v.y) * v.s * v.d) - 4, x1 = (v.W - v.x) * v.s * v.d + 4, y1 = (v.H - v.y) * v.s * v.d + 4, l = new Map(); for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x++) if (x < x0 || y < y0 || x > x1 || y > y1) l.set(y * w + x, d[y * w + x]); return l; };
      const names = opts.labels; opts.labels = false; v.fades = v.slides = null; v.pulse = null; v.stop(); v.center(v.W / 2, v.H / 2, v.floor()); v.draw(0); const a = paper(), was = [v.x, v.y, v.s]; v.x += 13; v.y -= 9; v.draw(0); const b = paper(); [v.x, v.y, v.s] = was; v.s *= 1.37; v.draw(0); const c = paper(); v.s = was[2]; opts.labels = names; v.dirty(); let n = 0, bad = 0; for (const o of [b, c]) for (const [i, q] of o) if (a.has(i)) { n++; bad += a.get(i) !== q; } return {n, bad, colors: new Set(a.values()).size}; });
    ok(r.n > 1000 && !r.bad && r.colors === 2, `${n}: the grid stays where it is while the map moves and zooms`, r); await p.evaluate(() => closeSheet()); await wait(200);
  }
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
