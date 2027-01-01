// An open map has one canvas pixel for each of the screen's, whatever "Use retina resolution" says (delta); the overworld has half as many each way without it. Turning the option while a map is open leaves that map as it is, to the pixel, and at rest both views stand on whole steps.
// node tests/density.js ENGINE phone|ipad|desktop [GAME]     ENGINE: node | webkit | chromium
const {ok, done} = require('./lib_ok.js'), [eng = 'node', dev = 'phone', game = 'crystal'] = process.argv.slice(2);
(async () => {
  const argv = process.argv; process.argv = [argv[0], 'prof.js', eng, dev, game, 'zoom', 'plain', '1']; const P = require('./prof.js'), B = await (eng === 'node' ? P.node() : P.browser()), p = await B.open(async () => {}); process.argv = argv;
  const r = await p.evaluate(async () => {
    const out = [], real = devicePixelRatio * pageZoom(), calm = async () => { await H.calm(400); }, shot = () => local.ctx.getImageData(0, 0, local.c.width, local.c.height).data, turn = on => { setOpt({hd: on}); region.resize(region.w, region.h); layoutPane(); local.dirty(); }; kanto.hold(0);
    const look = what => { const near = v => { const k = v.s * v.d; return v.fitted || (k >= 1 ? Math.abs(k - Math.round(k)) < 1e-6 : Math.abs(Math.log2(k) - Math.round(Math.log2(k))) < 1e-6); }; out.push({what, real, hd: opts.hd, local: local.d, region: region.d, want: dense() && !opts.hd ? real / 2 : real, width: local.c.width, css: local.w, whole: near(local) && near(region)}); };
    for (const m of [G.list.find(m => m.out && isTown(m) && m.n.startsWith('Goldenrod')) || H.towns()[0], G.list.find(m => /Mart$/.test(m.n))]) {
      turn(false); openMap(m.id, null, true); await calm(); await calm(); look(m.n); const at = JSON.stringify(local.view()), a = shot(); turn(true); await calm(); look(m.n + ', option on'); const b = shot(); let off = a.length === b.length ? 0 : -1; if (!off) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) off++;
      out[out.length - 1].off = off; out[out.length - 1].stays = JSON.stringify(local.view()) === at; for (const z of ['in', 'out']) { await H.button(local, z); await calm(); look(`${m.n}, button ${z}`); } turn(false); closeSheet(); await calm(); look('closed again');
    }
    return out;
  });
  for (const q of r) ok(q.local === q.real && Math.abs(q.region - q.want) < 1e-9 && q.width === Math.ceil(q.css * q.real - .01) && q.whole && !q.off && q.stays !== false, `${game}, ${dev}: ${q.what}: open map ${q.local}, overworld ${q.region} canvas pixels to a CSS pixel${q.off === undefined ? '' : ', the same picture of the open map as before'}`, q);
  ok(!B.errors.length, 'no script errors', B.errors.slice(0, 3)); await B.end(); done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
