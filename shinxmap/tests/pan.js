// What panning costs: pan.js webkit|chromium phone|desktop gen1|gen2 [all] [OUT.json]    (SITE=folder for another build; all: with everything shown on the overworld)
// A finger drags the map in real frames, over ground never drawn before (new) and back again (seen), at each zoom step; then a flick and a push against the edge.
// work = ms per frame for the pointer event and the drawing; in Chromium painting included (one pixel is read back; in WebKit that alone would take 70 ms here).
// gap = ms from one frame to the next. Not phone times: compare two builds on the same machine, one browser at a time.
const L = require('./lib.js'), fs = require('fs'), [eng, dev, gen, ...rest] = process.argv.slice(2), all = rest[0] === 'all', out = rest[+all];
(async () => {
  const phone = dev === 'phone', s = await L.start(eng, phone, 3, gen + '/index.html'), p = s.page;
  if (!phone) { await p.setViewportSize({width: 2560, height: 1300}); await p.sleep(500); }
  const file = gen === 'gen1' ? 'yellow' : 'crystal';
  await p.evaluate(g => document.querySelector(`#ver [data-v=${g}]`).click(), file); await p.waitForFunction(g => kanto.game.game === g, file); await p.waitForTimeout(500);
  { await p.evaluate(all => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(all ? {all: true, hb: true, id: {crystal: 7}} : {layers: false}));      // everything is shown unless switched off
    dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); if (opts.all !== all) throw Error('opts.all'); }, all); await p.waitForTimeout(300); }
  const rows = await p.evaluate(async ([inside, flush, all]) => {
    const rows = {}, raf = () => new Promise(f => requestAnimationFrame(f)), rest = t => new Promise(f => setTimeout(f, t));
    const at = (l, q) => +l.slice().sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))].toFixed(2);
    const forget = () => { for (const c of chunks.values()) c.width = c.height = 0; chunks.clear(); chunkPx = 0; for (const t of Object.values(G.tilesets)) t.lv = {}; };
    let spent = 0, drawn = 0, path = [];
    for (const v of [region, local]) { const real = v.draw; v.draw = function (now) { const t = performance.now(); real.call(this, now); if (flush) this.ctx.getImageData(0, 0, 1, 1); spent += performance.now() - t; drawn++; path.push(this.x * this.s * this.d); }; }
    const finger = v => { const b = v.c.getBoundingClientRect(); return (type, x, y) => { const t = performance.now(); v.c.dispatchEvent(new PointerEvent(type, {bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: b.left + x, clientY: b.top + y})); spent += performance.now() - t; }; };
    /* n frames of dx, dy canvas pixels each; the finger may leave the canvas, it is captured. Returns [work, gap] per frame */
    const drag = async (v, n, dx, dy, end = 'pointercancel', quick = false) => {
      const f = finger(v), l = []; let x = v.w / 2, y = v.h / 2; f('pointerdown', x, y); f('pointermove', x += 12, y); await raf(); let last = await raf();
      for (let i = 0; i < n; i++) { spent = 0; f('pointermove', x += dx / v.d, y += dy / v.d); if (i === n - 1 && end === 'pointerup' && quick) break; const t = await raf(); await 0; l.push([spent, t - last]); last = t; }
      f(end, x, y); return l;
    };
    const row = (name, l) => { for (const [i, what] of ['work', 'gap'].entries()) { const q = l.map(z => z[i]); rows[`${name}: ${what}`] = [at(q, .5), at(q, .95), at(q, 1)]; } };
    const v = region; v.pulse = null;
    for (const k of [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2]) {
      if (Math.abs(v.snapped(k / v.d) * v.d - k) > 1e-6) continue;
      const l = {new: [], seen: []}, name = k < 1 ? '1/' + 1 / k : k;
      for (let r = 0; r < (flush ? 3 : 1); r++) {      // WebKit is slow here
        v.stop(); forget(); v.center(v.W * (.3 + r * .1), v.H * (.35 + r * .1), k / v.d); await raf(); await raf(); await rest(700);
        l.new.push(...await drag(v, 50, -24, -9)); await raf(); await raf(); l.seen.push(...await drag(v, 50, 24, 9)); await raf(); await raf();
      }
      row(`region ${name}, new`, l.new); row(`region ${name}, seen`, l.seen);
    }
    // a flick: how far the picture moves in each frame from the last ones under the finger on
    for (const quick of [false, true]) {                      // quick: the finger lifts before a frame has shown its last position
      v.center(v.W * .4, v.H * .45, 1 / v.d); await rest(300); path = []; await drag(v, 14, -24, 0, 'pointerup', quick); const from = path.length; while (v.anim) await raf(); await raf(); await raf();
      const steps = path.map((x, i) => i ? Math.round(x - path[i - 1]) : 0); rows['flick' + (quick ? ', lifted between frames' : '')] = [steps.slice(from - 2, from + 6).join(' '), 'frames', path.length - from];
    }
    // the picture after a gesture is the one drawn from nothing at that place, and memory stays within its limit on a long way
    const look = () => v.ctx.getImageData(0, 0, v.c.width, v.c.height).data, W = v.c.width, H = v.c.height;
    // with everything shown, soft edges on the seams of tiles may differ a little, and dots at the window's edge
    const differ = (a, b) => a.some((q, i) => { const x = (i >> 2) % W, y = (i >> 2) / W | 0; return all ? Math.abs(q - b[i]) > 80 && x > 40 && y > 40 && x < W - 40 && y < H - 40 : q !== b[i]; });
    const where = (a, b) => { let n = 0, far = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { const x = (i >> 2) % W, y = (i >> 2) / W | 0; n++; far = Math.max(far, Math.abs(a[i] - b[i])); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return n ? ` ${n} values by up to ${far} in ${x0},${y0} to ${x1},${y1}` : ' same'; };
    rows.wrong = [0]; let most = 0, step = 0;
    for (const k of [1 / 4, 1]) for (const end of ['pointercancel', 'pointerup']) { v.center(v.W * .5, v.H * .4, k / v.d); await rest(50); await drag(v, 9, -21, 13, end); while (v.anim || v.q) await raf(); const a = look(); v.draw(performance.now()); const b = look(); forget(); v.draw(performance.now()); const c = look(); if (differ(a, c)) rows.wrong[0]++;
      rows[`wrong at ${k}, ${end}`] = [where(a, b), where(b, c)]; }      // first: the gesture's last frame against the same picture drawn again, nothing forgotten; second: that one against a picture from nothing. Only the second blames the store of chunks
    for (const k of [1 / 2, 1]) for (let i = 0; i < 40; i++) { v.center(v.W * (.1 + i % 8 * .1), v.H * (.1 + (i >> 3) * .18), k / v.d); await rest(i % 8 ? 20 : 260); most = Math.max(most, chunkPx); }
    rows['memory: MB of chunks, limit'] = [Math.round(most * 4e-6), CACHE_PX * 4e-6];
    // against the edge: nothing can move
    v.center(v.X0 || 0, v.Y0 || 0, 1 / v.d); await raf(); await raf(); drawn = 0; await drag(v, 30, 12, 12); rows['edge: frames drawn of 30'] = [drawn];
    for (const n of inside) {
      const m = kanto.game.list.find(m => m.n === n); kanto.open(m.id); await rest(500); const w = local; w.pulse = null; const l = [];
      const k = w.snapped(2 / w.d); w.stop(); w.center(w.W / 2, w.H * .3, k); await rest(200); l.push(...await drag(w, 40, 0, -8)); l.push(...await drag(w, 40, 0, 8)); row(`${n}, step ${k * w.d}`, l);
    }
    return rows;
  }, [gen === 'gen1' ? ['Viridian Forest', 'Route 17'] : ['Ilex Forest', 'Route 32'], eng === 'chromium', all]);
  console.log(`${eng} ${dev} ${gen}: median, 95%, worst`); for (const [k, l] of Object.entries(rows)) console.log(k.padEnd(34), l.map(x => String(x).padStart(8)).join(''));
  if (out) fs.writeFileSync(out, JSON.stringify(rows));
  L.ok(!rows.wrong[0], 'after a drag or a glide the picture is right', Object.entries(rows).filter(q => q[0].startsWith('wrong'))); L.ok(rows['edge: frames drawn of 30'][0] < 5, 'a push against the edge draws nothing', rows['edge: frames drawn of 30']);
  const [mb, limit] = rows['memory: MB of chunks, limit']; L.ok(mb <= limit * 1.02, 'chunks stay within their limit', [mb, limit]);
  L.ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
