// While a finger moves the overworld, or it glides, its names are copied from small prepared pictures (stamped() in draw.js). Every such frame has to be the same picture as with all names written: three steps of a color off at the most, which is what laying half opaque pixels over each other twice may round.
// Also: how many were copied, that the pictures never take more than their 3 MB, and that one tick on the map (another turn) brings no old picture back.
// node tests/stamps.js ENGINE DEVICE GAME     ENGINE: node (jsdom and @napi-rs/canvas on NODE_PATH) | webkit | chromium   DEVICE: phone   GAME: of gen 1 or 2
// At 1:1 what stands on the maps comes out of finished tiles while the map moves. There thin lines and the borders of markers may have softer or harder edges, as at the step further out (audit-2.md): FEW = 4000 color values of 2.1 million may be off by more than 3. MOST=n in front: how far names may be off.
const path = require('path'), {ok, done} = require('./lib_ok.js'), [eng = 'node', dev = 'phone', game = 'red'] = process.argv.slice(2), MOST = +(process.env.MOST || 3);
function kit(node) {
  { let t = performance.now(), said = 0, l = [], id = 0; const real = window.requestAnimationFrame.bind(window), go = () => { t += 1000 / 60; said = 0; const now = l; l = []; for (const [, f] of now) f(t); }; performance.now = () => t + Math.min(15, said += .002); window.requestAnimationFrame = f => { if (!l.length) (node ? f => setTimeout(f, 4) : real)(go); l.push([++id, f]); return id; }; window.cancelAnimationFrame = n => { l = l.filter(q => q[0] !== n); }; }
  const T = window.T = {n: null}, v = region, raf = () => new Promise(f => requestAnimationFrame(f)), get = () => v.ctx.getImageData(0, 0, v.c.width, v.c.height);
  { const f = inkPut; inkPut = (...a) => { const r = f(...a); if (T.n) T.n[r ? 'copied' : 'written']++; return r; }; }
  { const f = stamped; stamped = (v, ctx, words, places, gone = NOGO) => {
    const n = T.n; if (!n || v !== region || ++n.nr % n.each) return f(v, ctx, words, places, gone); const before = get(); if (!f(v, ctx, words, places, gone)) return false; n.frames++; const a = get();
    ctx.putImageData(before, 0, 0); ctx.setTransform(v.d, 0, 0, v.d, 0, 0); drawWords(ctx, words, gone, faintOn(ctx)); for (const q of places) drawPlace(ctx, q.length ? q : [q]); ctx.globalAlpha = 1; const b = get(); let most = 0, off = 0; for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); if (d > most) most = d; if (d > 3) off++; } n.most = Math.max(n.most, most); n.off += off;
    ctx.putImageData(a, 0, 0); return true;
  }; }
  /* the same for what stands on the maps at 1:1, which comes out of finished tiles while the map moves (bed() in view.js). The red glow has to have the same spots */
  { const f = View.prototype.onTiles; View.prototype.onTiles = function (k) {
    const n = T.n; f.call(this, k); if (!n || this !== v || CELL * this.s < 12) return; const h = this.hold, all = this.tilesIn(0, 0, 0, 0).every(q => chunks.has(tileKey(...q))); n[all ? 'tiled' : 'painted']++; if (!all || ++n.nt % n.each) return;
    const a = get(), glow = this.glow, stamps = this.stamps, spots = l => [...new Set(l.filter(([x, y, r]) => x > -r && y > -r && x < v.w + r && y < v.h + r).map(q => q.map(z => z.toFixed(2)).join()))].sort().join(' '); this.glow = []; this.paint(this.ctx); const b = get(), o = this.glow; if (spots(o) !== spots(glow)) n.glow++;
    let most = 0, off = 0; for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); if (d > most) most = d; if (d > 3) off++; } n.tmost = Math.max(n.tmost, most); n.toff = Math.max(n.toff, off); this.glow = glow; this.stamps = stamps; this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.putImageData(a, 0, 0);
  }; }
  /* an empty slot is nobody's, whatever the place of the name */
  T.empty = () => { const keep = slate.nr.slice(); slate.nr.fill(0); const v = region, q = placesSteady(v, v.ctx, 0)[0], had = T.n; let used = 0; T.n = null; if (q) { q.two = undefined; stamped(v, v.ctx, NOGO, [q]); for (const o of q.two || []) for (const d of [0, .25]) if (inkPut(v.ctx, o, 10 + d, 10)) used++; } slate.nr.set(keep); T.n = had; return [!!q, used]; };
  const finger = (t, x, y) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + x, clientY: b.top + y})); }, calm = async () => { for (let n = 0; n < 6;) { await raf(); n = kanto.idle ? n + 1 : 0; } };
  T.go = async ([town, k, dx, dy, steps, each]) => {
    const m = G.list.find(m => m.out && m.n === town); v.stop(); v.easing = v.pulse = null; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); await calm(); const n = T.n = {nr: 0, each, frames: 0, copied: 0, written: 0, most: 0, off: 0, nt: 0, tiled: 0, painted: 0, tmost: 0, toff: 0, glow: 0};
    for (const s of [1, -1]) { let x = v.w / 2 - s * dx * steps / 2, y = v.h / 2 - s * dy * steps / 2; finger('pointerdown', x, y); for (let i = 0; i < steps; i++) { await raf(); finger('pointermove', x += s * dx, y += s * dy); } finger('pointerup', x, y); for (let i = 0; i < 90 && (v.anim || i < 3); i++) await raf(); }
    T.n = null; await calm(); n.kb = slate.ctx.reduce((s, c) => s + (c ? c.canvas.width * c.canvas.height / 256 : 0), 0); return n;
  };
  T.tick = on => { const l = G.list.flatMap(m => [...things(m), ...fights(m), ...mine(m)]); writeSave(G.game, new Set(l.filter((q, i) => i % 3 < on).flat())); setOpt({on: true}); v.dirty(); };
}
(async () => {
  const argv = process.argv; process.argv = [argv[0], 'prof.js', eng, dev, game, 'zoom', 'plain', '1']; const P = require('./prof.js'), B = await (eng === 'node' ? P.node() : P.browser()), p = await B.open(async () => {}); process.argv = argv; await p.evaluate(kit, eng === 'node');
  for (const [name, on] of [['nothing ticked', 0], ['a third ticked', 1], ['two thirds ticked', 2]]) { if (on) await p.evaluate(on => T.tick(on), on); for (const town of (on ? ['Saffron City'] : ['Saffron City', 'Cerulean City']).map(t => /gold|silver|crystal/.test(game) ? t.replace('Saffron', 'Goldenrod') : t)) for (const k of [.5, 1]) for (const [how, dx, dy, n] of [['slow', -2.6, -1.9, 60], ['fast', 14.3, 9.2, 24]]) {
    const r = await p.evaluate(a => T.go(a), [town, k, dx, dy, n, 4]); ok(r.frames > 4 && r.most <= MOST && r.copied > r.written && r.kb <= 3072, `${game}, ${town} at ${k}, ${how}, ${name}: ${r.frames} frames with copied names are the same as written ones (${r.most} at most); ${r.copied} copied, ${r.written} written, ${r.kb} KB`, r);
    if (k === 1) ok(r.tiled > r.painted && r.toff < 4000 && !r.glow, `  ${r.tiled} frames with what stands on the maps from tiles, ${r.painted} painted; the same picture but for soft edges (${r.toff} color values off)`); } }
  { const r = await p.evaluate(() => { region.stirs = true; try { return T.empty(); } finally { region.stirs = false; region.dirty(); } }); ok(r[0] && !r[1], 'an empty slot is taken for nobody\'s picture', r); }
  ok(!B.errors.length, 'no script errors', B.errors.length ? B.errors.slice(0, 3) : undefined); await p.end?.(); await Promise.race([B.end?.(), new Promise(f => setTimeout(f, 3000))]); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
