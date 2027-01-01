// While a finger moves the overworld, or it glides, what stands on the maps comes out of finished tiles, and where one is missing out of a picture of them all (fill() in view.js). Each such frame has to be the same picture as painted whole: thin lines and the borders of markers may have softer or harder edges (audit-2.md), so a small part of the color values may be off by more than 3. The red glow has to have the same spots.
// node tests/tiles.js ENGINE DEVICE GAME     ENGINE: node (jsdom and @napi-rs/canvas on NODE_PATH) | webkit | chromium   DEVICE: phone | ipad   GAME: of gen 1 or 2
const {ok, done, openPage, steady} = require('./lib_ok.js'), [eng = 'node', dev = 'phone', game = 'red'] = process.argv.slice(2);
function kit() {
  const T = window.T = {n: null}, v = region, raf = () => new Promise(f => requestAnimationFrame(f)), get = () => v.ctx.getImageData(0, 0, v.c.width, v.c.height);
  { const f = View.prototype.onTiles; View.prototype.onTiles = function (k) {
    const n = T.n; f.call(this, k); if (!n || this !== v || !this.stirs || !this.grain) return; const h = this.hold, l = this.tilesIn(0, 0, 0, 0), gone = l.filter(q => !chunks.has(q[2])), bare = gone.some(q => !this.stoodIn || !this.stoodIn(q, k)), kind = bare ? 'bare' : gone.length ? 'stood' : 'tiled'; n[kind]++; if (bare || this.coarse || n[kind] % n.each !== 1) return;      // coarse: pieces of the map itself are still to come
    const a = get(), glow = this.glow, stamps = this.stamps, spots = l => [...new Set(l.filter(([x, y, r]) => x > -r && y > -r && x < v.w + r && y < v.h + r).map(q => q.map(z => z.toFixed(2)).join()))].sort().join(' '); let more = 60; do { this.coarse = false; this.glow = []; this.paint(this.ctx); } while (this.coarse && --more); this.coarse = false; const b = get(), o = this.glow; if (spots(o) !== spots(glow)) n.glow++;
    let off = 0; for (let i = 0; i < a.data.length; i++) if (Math.abs(a.data[i] - b.data[i]) > 3) off++; n.off[kind] = Math.max(n.off[kind], off / a.data.length); this.glow = glow; this.stamps = stamps; this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.putImageData(a, 0, 0);
  }; }
  const finger = (t, x, y) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + x, clientY: b.top + y})); }, calm = async () => { for (let n = 0; n < 6;) { await raf(); n = kanto.idle ? n + 1 : 0; } };
  T.go = async ([town, k, dx, dy, steps, each, rested]) => {
    const m = G.list.find(m => m.out && m.n === town); v.stop(); v.easing = v.pulse = null; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); await calm(); if (rested) for (let i = 0; i < 400 && (!v.hold || lacking(v.tilesIn(0, 0, 0, 0))); i++) await raf(); const n = T.n = {each, tiled: 0, stood: 0, bare: 0, glow: 0, off: {tiled: 0, stood: 0}};
    for (const s of [1, -1]) { let x = v.w / 2 - s * dx * steps / 2, y = v.h / 2 - s * dy * steps / 2; finger('pointerdown', x, y); for (let i = 0; i < steps; i++) { await raf(); finger('pointermove', x += s * dx, y += s * dy); } finger('pointerup', x, y); for (let i = 0; i < 90 && (v.anim || i < 3); i++) await raf(); }
    T.n = null; await calm(); return n;
  };
}
(async () => {
  const {B, p} = await openPage(eng, dev, game); await p.evaluate(steady, eng === 'node' ? 4 : 0); await p.evaluate(kit);
  if (dev === 'ipad') await p.evaluate(() => { setOpt({hd: true}); region.resize(region.w, region.h); }); let stood = 0;
  for (const town of ['Saffron City', 'Cerulean City'].map(t => /gold|silver|crystal/.test(game) ? t.replace('Saffron', 'Goldenrod') : t)) for (const k of dev === 'ipad' ? [.5, 1, 2] : [.5, 1]) for (const [how, dx, dy, n] of [['slow', -2.6, -1.9, 60], ['fast', 14.3, 9.2, 24]]) for (const rested of [true, false]) {
    const r = await p.evaluate(a => T.go(a), [town, k, dx, dy, n, 4, rested]); stood += r.stood; ok(r.tiled + r.stood > r.bare && r.off.tiled < .003 && r.off.stood < .004 && !r.glow, `${game}, ${town} at ${k}, ${how}, ${rested ? 'rested' : 'at once'}: ${r.tiled} frames out of tiles, ${r.stood} with the picture that stands in, ${r.bare} with a strip still bare: the same as painted, but for soft edges (${(r.off.tiled * 100).toFixed(3)} and ${(r.off.stood * 100).toFixed(3)} % of the color values)`, r); }
  ok(stood > 0, 'there were frames with a picture that stands in', stood); ok(!B.errors.length, 'no script errors', B.errors.length ? B.errors.slice(0, 3) : undefined); await p.end?.(); await Promise.race([B.end?.(), new Promise(f => setTimeout(f, 3000))]); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
