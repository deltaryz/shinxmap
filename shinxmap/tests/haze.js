// Zooming out to a step without names of exits: no ripple, all that go fade together, as one picture (hazeOf() in draw.js). tests/haze.js node | webkit | chromium | firefox [phone|ipad|desktop] [crystal|red]
// By button, wheel and two fingers, at each step: all names are in the picture in one frame, it is gone FADE ms later and its canvas given back, no exit's name is written meanwhile; at a step where only some go there is no picture and the ripple takes its time; at the end the same pixels as painted anew.
const {ok, done} = require('./lib_ok.js'), [eng = 'node', dev = 'phone', game = 'crystal'] = process.argv.slice(2);
process.argv = [process.argv[0], 'prof.js', eng, dev, game, 'zoom', 'plain', '1'];
function kit() {
  const v = region, raf = () => new Promise(f => requestAnimationFrame(f)), T = window.T = {}, calm = async () => { for (let n = 0; n < 5;) { await raf(); n = kanto.idle ? n + 1 : 0; } }; let made = [], wrote = 0, on = false;
  const real = hazeOf; hazeOf = (w, now, l) => { const was = on; on = false; try { return real(w, now, l); } finally { on = was; made.push({n: l.things.length + l.exits.length, places: l.places.length, now, c: w.haze && w.haze.c}); } }; const e = drawExitNames; drawExitNames = (c, l) => { if (on) wrote += l.length; return e(c, l); };
  const hash = () => { const d = new Uint32Array(v.ctx.getImageData(0, 0, v.c.width, v.c.height).data.slice().buffer); let h = 7; for (let i = 0; i < d.length; i++) h = Math.imul(h, 31) + d[i] | 0; return h; };
  T.go = async ([way, up]) => {
    const m = G.list.find(m => m.out && m.n === (GEN2 ? 'Goldenrod City' : 'Saffron City')), l = []; for (let k = 1 / 16; k <= 4; k = stepUp(k)) l.push(k); let at = l.find(k => k / v.d * CELL >= SHOW.exits); for (let i = 0; i < up; i++) at = stepUp(at); kanto.hold(0); v.stop(); v.easing = null; v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, at / v.d); await calm(); made = []; const before = v.shownNow.exits.length, frames = []; let gone = 0;
    const draw = View.prototype.draw; v.draw = function (now, ...a) { wrote = 0; on = true; try { draw.call(this, now, ...a); } finally { on = false; } frames.push({t: now, wrote, haze: !!v.haze, a: v.haze ? v.haze.a : 0, stays: v.cast && v.cast.last ? Object.values(v.cast.last.gone).flat().filter(q => q.stay && q.a).length : v.fades ? [...v.fades.by.values()].filter(e => e.stay && e.kind !== 'places').length : 0}); };
    const finger = (t, i, x, y) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 50 + i, pointerType: 'touch', isPrimary: !i, button: 0, clientX: b.left + x, clientY: b.top + y})); }, two = (t, d) => { finger(t, 0, v.w / 2 - d / 2, v.h / 2); finger(t, 1, v.w / 2 + d / 2, v.h / 2); };
    if (way === 'button') v.button('out'); else if (way === 'wheel') v.step(v.w * .4, v.h * .5, -1); else { two('pointerdown', 220); for (let i = 1; i <= 12; i++) { await raf(); two('pointermove', 220 - i * 9); } two('pointerup', 112); } await calm(); delete v.draw;
    const k = v.s * v.d, was = hash(); v.fades = v.tags = v.landed = null; v.dirty(); v.dropTiles(); v.draw(performance.now()); await calm(); const l2 = frames.filter(f => f.haze), i = frames.findIndex(f => f.haze); await new Promise(f => setTimeout(f, 120));
    return {before, k, last: CELL * v.s < SHOW.exits, made: made.map(q => [q.n, q.places]), most: Math.max(0, ...made.map(q => q.c ? q.c.width : 0)), ms: l2.length ? Math.round(l2[l2.length - 1].t - l2[0].t) : 0, falls: l2.every((f, i) => !i || f.a < l2[i - 1].a + 1e-9), wrote: i < 0 ? -1 : Math.max(...frames.slice(i).map(f => f.wrote)), stays: Math.max(0, ...frames.slice(Math.max(0, i)).map(f => f.stays)), left: !!v.haze, same: was === hash()};
  };
}
(async () => {
  const P = require('./prof.js'), B = await (eng === 'node' ? P.node() : P.browser()), p = await B.open(async () => {}); await p.evaluate(kit);
  for (const way of ['button', 'wheel', 'pinch']) for (const up of [0, 1]) {
    const r = await p.evaluate(a => T.go(a), [way, up]), said = `${dev}, ${game}, ${way} out ${up ? 'one step closer' : 'over the last step with names'}: `;
    if (r.last) { ok(r.before > 9 && r.made.length === 1 && r.made[0][0] > r.before * (way === 'pinch' ? .4 : .8) && (way === 'pinch' || !r.wrote) && !r.stays, `${said}${r.made[0] && r.made[0][0]} names in one picture, in one frame, and ${way === 'pinch' ? 'none waits after that (those at the edges of maps and things went before, under the fingers)' : 'none written after that'}`, r); ok(r.falls && r.ms <= 160 && !r.left && r.most <= 1, '  it only gets paler, is gone in 160 ms, and its canvas given back', r); }
    else ok(!r.made.length, said + 'some stay, no picture', r); ok(r.same, '  at rest as painted anew');
  }
  ok(!B.errors.length, 'no script errors', B.errors.slice(0, 3)); await p.end?.(); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
