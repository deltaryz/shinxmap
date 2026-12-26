// The moving tiles: anim.js webkit|chromium phone|desktop gen1|gen2, or anim.js data (only part 1, for both generations, without a browser).
// 1. `an` of the map files against what the ROMs' own code does to the tiles (gb.js; with `data` run live where the ROMs are, else as recorded in anim_rom.json.gz): every tileset, every frame of two rounds and a bit
// 2. the pixels of one map per tileset, in every color scheme, in every frame where something changes and the one before, against the ROM's tiles
// 3. the page: a step on screen = the same frame painted whole, frame 0 = the still picture, speed, when it runs and when not, both switches
const [eng, form, gen] = process.argv.slice(2), fs = require('fs'), path = require('path'), {play, replay, roms, FILES} = require('./gb.js'); let fails = 0;
const L = eng !== 'data' ? require('./lib.js') : {ok: (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + '  [' + (typeof x === 'string' ? x : JSON.stringify(x)) + ']'); if (!c) fails++; }, done: () => { console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0); }}, {ok} = L, SITE = process.env.SITE || path.join(__dirname, '../site');
const live = eng === 'data' && roms(), ROM = {}, num = k => parseInt(k), same = (a, b) => a.c === b.c && Object.keys(a.t).every(k => a.t[k] === b.t[k]);
function tables(gen) {
  for (const [f, games] of Object.entries(FILES[gen])) {
    const d = JSON.parse(fs.readFileSync(path.join(SITE, gen, 'data', f + '.json'))), keys = Object.keys(d.tilesets), nums = [...new Set(keys.map(num))], bad = [], found = []; let looked = 0;
    for (const game of games) for (const t of nums) for (const cgb of gen === 'gen1' ? [0] : [0, 1]) {
      const an = d.an[t], n = an ? an.n : 168, N = 2 * n + 9, r = live ? play(game, t, !!cgb, N) : replay(game, t, cgb), at = {}, wrong = r.out.length === N ? [] : ['a round of another length'], used = new Set(); let color = 0, moves = false; ROM[[game, t, cgb]] = {n, r};
      for (const k of keys) if (num(k) === t) for (const id of Buffer.from(d.tilesets[k].b, 'base64')) if (id < 0x60) used.add(id);
      const gfx = Buffer.from(d.tilesets[keys.find(k => num(k) === t)].g, 'base64'), pics = Buffer.from(an ? an.g : '', 'base64'), pic = (b, i) => b.subarray(i * 16, i * 16 + 16).toString('hex');
      const roof = id => gen === 'gen2' && id >= 0x0a && id <= 0x1b && keys.some(k => num(k) === t && k.includes('r'));      // painted over by the roofs of a town, and never moving
      for (let i = 1; i <= Math.min(N, r.out.length); i++) {
        const now = r.out[i - 1], f = (i - 1) % n + 1;
        if (an) { for (const [w, id, a, b = a] of an.w) if (w === f) at[id] = pic(pics, cgb ? b : a); if (cgb) for (const [w, c] of an.p || []) if (w === f) color = c; }
        for (const id of used) { if (id * 16 + 16 > gfx.length) continue; if (now.t[id] !== r.still[id]) moves = true; else if (roof(id)) continue; looked++; if ((at[id] || pic(gfx, id)) !== now.t[id]) wrong.push(`frame ${i} tile ${id.toString(16)}`); }
        if (now.c !== color) wrong.push(`frame ${i} color`); if (now.c) moves = true;
        if (an && i > 2 * n && !same(now, r.out[i - n - 1])) wrong.push(`frame ${i} is not frame ${i - n}`);
      }
      if (wrong.length) bad.push([game, t, cgb, ...wrong.slice(0, 3)]); if (moves && !an) bad.push([game, t, 'moves in the game only']); if (an && game === games[0] && cgb === (gen === 'gen1' ? 0 : 1)) found.push(`${t}: ${n}`);
    }
    ok(!bad.length && looked > 1e4 && found.length > 5, `${games.join(' and ')}: ${nums.length} tilesets move as the ROM's own code moves them, frame by frame`, bad.length ? bad.slice(0, 5) : 'frames of a round: ' + found.join(', '));
    // a fruit tree lets the ground through and is painted into the still picture: it must not stand on anything that moves
    let trees = 0; const on = []; for (const m of Object.values(d.maps)) for (const [k, x, y] of m.xt || []) if (k === 'tree') { trees++; const T = d.tilesets[m.t], an = d.an[num(m.t)], b = Buffer.from(T.b, 'base64'), q = Buffer.from(T.p || '', 'base64'), blk = Buffer.from(m.b, 'base64'); for (let j = 0; j < 4; j++) { const X = x * 2 + (j & 1), Y = y * 2 + (j >> 1), i = blk[(Y >> 2) * m.w + (X >> 2)] * 16 + (Y & 3) * 4 + (X & 3); if (an && (an.w.some(w => w[1] === b[i]) || an.p && q[i] === 3)) on.push([m.n, x, y]); } }
    ok(!on.length && (gen === 'gen1' || trees > 20), `${games.join(' and ')}: no fruit tree on a moving tile`, trees + ' trees' + (on.length ? ' ' + JSON.stringify(on.slice(0, 5)) : ''));
  }
}
if (eng === 'data') { console.log(live ? 'with the ROMs' : 'no ROMs here: with the recording'); tables('gen1'); tables('gen2'); L.done(); } else (async () => {
  tables(gen); const G1 = gen === 'gen1', phone = form === 'phone', s = await L.start(eng, phone, phone ? 3 : 1, gen + '/index.html', 1, SITE, true), p = s.page, ev = (f, a) => p.evaluate(f, a), wait = f => p.waitForFunction(f, undefined, {timeout: 20000}), calm = () => wait(() => kanto.idle);
  const to = async g => { await ev(g => { if (kanto.game.game !== g) document.querySelector(`#ver [data-v=${g}]`).click(); }, g); await p.waitForFunction(g => kanto.game && kanto.game.game === g, g); await calm(); }, hold = async n => { await ev(n => kanto.hold(n), n); await calm(); };
  const options = async o => { await ev(o => { localStorage.setItem('shinxmap.v1.options', JSON.stringify(o)); dispatchEvent(new StorageEvent('storage', {key: 'shinxmap.v1.options'})); }, o); await calm(); };
  // ---------- 2: pixels ----------
  await hold(0);
  for (const games of Object.values(FILES[gen])) for (const game of games) {
    await to(game); const sets = await ev(() => Object.keys(G.an).filter(t => G.list.some(m => parseInt(m.t) === +t))), bad = []; let n = 0;
    for (const t of sets) for (const cgb of G1 ? [0] : [0, 1]) {
      const {n: round, r} = ROM[[game, t, cgb]], still = {t: r.still, c: 0}, at = i => i ? r.out[i - 1] : still, frames = new Set([0]); for (let i = 1; i <= 2 * round; i++) if (!same(at(i), at(i - 1))) frames.add(i - 1).add(i);
      const states = [...frames].map(i => [i, Object.fromEntries(Object.entries(at(i).t).filter(([k, v]) => v !== r.still[k])), at(i).c]);
      const l = await ev(([t, states, cgb]) => {
        const out = [], was = scheme, l = G.list.filter(m => parseInt(m.t) === +t), moving = new Set(G.an[t].w.map(w => w[1]));
        const kinds = m => { const T = G.tilesets[m.t], b = bytes(T.b), q = T.p && bytes(T.p), s = new Set(); for (const k of m.blk) for (let i = 0; i < 16; i++) { const id = b[k * 16 + i]; if (moving.has(id)) s.add(id); else if (cgb && q && q[k * 16 + i] === 3) s.add('color'); } return s.size; };
        const m = l.map(m => [kinds(m), m]).sort((a, b) => b[0] - a[0] || a[1].w * a[1].h - b[1].w * b[1].h)[0][1], T = G.tilesets[m.t], B = bytes(T.b), P = T.p && bytes(T.p), g = bytes(T.g);      // the map with the most kinds of moving tiles, and of those the smallest
        const w = Math.min(m.w, 16), h = Math.min(m.h, 16), cells = [];
        for (let y = 0; y < h * 4; y++) for (let x = 0; x < w * 4; x++) { const i = m.blk[(y >> 2) * m.w + (x >> 2)] * 16 + (y & 3) * 4 + (x & 3); cells.push([x * 8, y * 8, B[i], P ? P[i] : 0]); }
        for (const sc of Object.keys(G.palettes)) {
          if (+(!!P && sc === 'gbc') !== cgb) continue; scheme = sc; const ink = inks(palKey(m)), R = motion(m, 0), skip = new Set(); if (!R || !kinds(m)) { out.push([sc, 0, !R && !kinds(m) ? '' : 'moving or not? ' + m.n, 0]); continue; }      // no map with the Dojo's tiles has water
          for (const [f, tiles, c0] of states) {
            const W = w * 32, got = new Uint32Array(movingChunk(m, R, 0, 0, 0, f).getContext('2d').getImageData(0, 0, W, h * 32).data.buffer); let n = 0;
            cells.forEach(([X, Y, id, pal], i) => {
              if (skip.has(i)) return; const hex = tiles[id], byte = q => hex ? parseInt(hex.substr(q * 2, 2), 16) : g[id * 16 + q], hue = cgb ? pal : 0; let wrong = 0;
              for (let v = 0; v < 8; v++) for (let u = 0, lo = byte(v * 2), hi = byte(v * 2 + 1); u < 8; u++) { const c = (lo >> 7 - u & 1) + 2 * (hi >> 7 - u & 1); if (got[(Y + v) * W + X + u] !== ink[hue * 4 + (c || (hue === 3 ? c0 : 0))]) wrong++; }
              if (wrong && !f && !moving.has(id)) skip.add(i); else n += wrong;      // a fruit tree or another picture that is no tile
            });
            out.push([sc, f, n ? `${m.n}: ${n} pixels` : '', skip.size / cells.length]);
          }
        }
        scheme = was; return out;
      }, [t, states, cgb]);
      n += l.length; bad.push(...l.filter(q => q[2]).map(q => [t, ...q])); if (l.some(q => q[3] > .1)) bad.push([t, 'left out', Math.max(...l.map(q => q[3]))]);
    }
    ok(n > 100 && !bad.length, `${game}: the pixels of ${sets.length} tilesets in every color scheme are the ROM's`, bad.length ? bad.slice(0, 5) : n + ' pictures');
  }
  // ---------- 3: the page ----------
  const [game, wet, dry] = G1 ? ['yellow', 'Route 20', 'Celadon Mart 1F'] : ['crystal', 'Route 41', 'Violet Mart']; await to(game);
  const open = async n => { await ev(n => kanto.open(G.list.find(q => q.n === n).id), n); await wait(() => !!kanto.current); await calm(); }, close = async () => { await ev(() => closeSheet()); await wait(() => !kanto.current); await calm(); };
  const over = async (n, k) => { await ev(([n, k]) => { const m = G.list.find(q => q.n === n); region.stop(); region.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / region.d); region.pulse = null; }, [n, k]); await calm(); };
  await ev(() => {
    window.pix = v => { const {width: w, height: h} = v.c, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(v.c, 0, 0); return x.getImageData(0, 0, w, h).data; };
    window.diff = (a, b) => { let n = 0, most = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; most = Math.max(most, Math.abs(a[i] - b[i])); } return [n, most]; };
    window.settled = async v => { const t = performance.now(); do await new Promise(f => setTimeout(f, 30)); while (performance.now() - t < 4000 && (v.q || v.tiling() && (!v.hold || v.tilesIn(0, 0, 0, 0).some(q => !chunks.has(tileKey(...q)))))); };
    /* paints the frames l one after the other the quick way, and each of them whole for comparison */
    window.steps = async (n, l) => {
      const v = kanto[n], out = [], P = View.prototype, real = P.covered; let was = null, moved = 0, spots = 0, quick = 0; const patch = P.patch; P.covered = function (...a) { const r = real.apply(this, a); spots += r.length; return r; }; P.patch = function (...a) { quick++; return patch.apply(this, a); };
      try { beats.held = l[0]; v.draw(performance.now()); await settled(v); v.draw(performance.now()); for (const f of l.slice(1)) { await settled(v); beats.held = f; v.tick(performance.now()); const a = pix(v); v.draw(performance.now()); const b = pix(v); out.push(diff(a, b)); if (was && diff(was, b)[0]) moved++; was = b; } } finally { P.covered = real; P.patch = patch; }
      return {out, moved, spots, quick, k: v.s * v.d, tiles: !!v.stamps};
    };
  });
  const frames = [1, 20, 21, 41, 63, 84, 105, 147, 170, 200, 260], steps = async (what, v, l = frames) => { const r = await ev(([v, l]) => steps(v, l), [v, l]), bad = r.out.filter(q => q[0]); ok(!bad.length && r.moved > 1 && r.quick > 1, `${what}: a step on screen is the frame painted whole`, `${r.k} canvas pixels per map pixel, ${r.quick} quick steps, ${r.moved} with a change, ${r.spots} spots under marks${r.tiles ? ', finished tiles' : ''}${bad.length ? ', WRONG [values, largest] ' + JSON.stringify(bad.slice(0, 4)) : ''}`); return r; };
  await options({all: true, on: true, hb: true, id: {crystal: 7}}); await hold(1); await open(wet); let spots = 0;
  for (const k of [4, 3, 2, 1, .5, .25]) { await ev(k => { local.stop(); local.center(local.W * .4, local.H * .5, k / local.d); local.pulse = null; }, k); await calm(); spots += (await steps('open map', 'local')).spots; }
  ok(spots > 0, 'and some of it lies under marks', spots); await close();
  const busy = await ev(() => region.maps.filter(m => m.m.length > 3 && motion(m, 0)).sort((a, b) => b.m.length - a.m.length).slice(0, 2).map(m => m.n));
  for (const [n, k] of [[wet, 1], [busy[0], 1], [busy[1], 1], [wet, 2], [busy[0], 2], [wet, 3]]) { await over(n, k); await steps('overworld at ' + n, 'region'); }
  await over(wet, 1); const side = await ev(n => { const w = kanto.game.list.find(m => m.n === n); region.center(w.rx, w.ry + w.ph / 2, region.s); beats.held = 63; region.draw(performance.now()); let bad = 0; const maps = region.on.length; for (const [m, R] of region.on) region.eachChunk(m, region.s * region.d, 0, (x, y) => { const c = chunks.get(chunkKey(m, 0, x, y, true)); if (c && (c.f || 0) !== 63) bad++; }); return {maps, bad}; }, wet); ok(side.maps > 1 && !side.bad, 'maps side by side show the same frame', side);
  const zero = n => ev(async n => { const v = kanto[n], now = performance.now(); beats.held = 0; v.draw(now); await settled(v); v.draw(now); const a = pix(v), still = !v.mv; beats.held = null; v.t0 = now + 1e6; v.draw(now); await settled(v); v.draw(now); const b = pix(v), r = {still, moving: v.mv, diff: diff(a, b)}; v.t0 = performance.now(); return r; }, n);
  let z = await zero('region'); ok(z.still && z.moving && z.diff[1] < 3, 'overworld: frame 0 is the still picture (finished tiles may round a color by 2)', z); await hold(null); await open(wet); z = await zero('local'); ok(z.still && z.moving && !z.diff[0], 'open map: frame 0 is the still picture', z);
  // time, against the clock of the page and the number as printed in the books
  await hold(null); await ev(() => { local.t0 = performance.now(); local.draw(local.t0); }); const l = await ev(() => new Promise(f => { const l = [], real = View.prototype.patch; View.prototype.patch = function (n, k) { l.push([n, performance.now() - this.t0]); return real.call(this, n, k); }; setTimeout(() => { View.prototype.patch = real; f(l); }, 5000); })), late = l.map(([f, t]) => t * 59.7275 / 1000 - f);
  ok(l.length > 5 && Math.min(...late) > -.1 && late.sort((a, b) => a - b)[late.length >> 1] < 4, '59.7275 frames a second, no step too early', {steps: l.slice(0, 6).map(q => q[0]), late: late.map(q => Math.round(q * 10) / 10).slice(-5)});
  /* what either view paints within the time, and how often the page asks for a frame */
  const count = ms => ev(ms => new Promise(f => { const n = {region: 0, local: 0, asked: 0}, P = View.prototype, {draw, patch} = P, r = window.requestAnimationFrame; for (const [k, g] of [['draw', draw], ['patch', patch]]) P[k] = function (...q) { n[this === region ? 'region' : 'local']++; return g.apply(this, q); }; window.requestAnimationFrame = g => { n.asked++; return r.call(window, g); }; setTimeout(() => { P.draw = draw; P.patch = patch; window.requestAnimationFrame = r; f(n); }, ms); }), ms);
  const runs = async (what, v) => { const c = await count(1500); ok(c[v] > 1 && !c[v === 'local' ? 'region' : 'local'], what, c); }, rests = async (what, wake = 1000) => { await p.sleep(wake); const c = await count(1500); ok(!c.local && !c.region && !c.asked, what, c); };
  await runs('the open map runs, the overworld behind it does not', 'local'); ok(await ev(() => kanto.idle), 'idle does not wait for moving tiles');
  await ev(() => { local.center(local.W / 2, local.H / 2, .25 / local.d); }); await runs('an open map also runs further out', 'local');
  await p.emulateMedia({reducedMotion: 'reduce'}); await rests('reduced motion: it stands still and costs nothing'); ok(await ev(() => !local.mv), 'with the still picture'); await p.emulateMedia({reducedMotion: 'no-preference'}); await p.sleep(500); await runs('and goes on afterwards', 'local');
  const hidden = h => ev(h => { if (h) Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); else delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }, h);
  await hidden(true); await rests('page hidden: nothing'); await hidden(false); await p.sleep(3500); await runs('page back: it goes on', 'local'); await close();
  await over(wet, 1); await p.sleep(2000); await runs('overworld at 1:1 runs', 'region');
  await ev(() => region.c.dispatchEvent(new WheelEvent('wheel', {deltaY: -5, bubbles: true, cancelable: true}))); await p.sleep(300); await runs('also after a turn of the mouse wheel', 'region');
  await over(wet, .5); await rests('overworld at 1:2: nothing', 2500); ok(await ev(() => !region.mv), 'and the still picture');
  await open(dry); await rests('a map without moving tiles: nothing', 2500); await close();
  const press = async id => { await ev(id => { renderOpts(); const e = document.getElementById(id); e.checked = !e.checked; e.dispatchEvent(new Event('change', {bubbles: true})); }, id); await calm(); }, names = {oWorld: 'Animate world map', oDetails: 'Animate map details screen'};
  ok(await ev(n => { renderOpts(); return Object.entries(n).every(([id, t]) => { const e = document.getElementById(id); return e.checked && e.closest('label').textContent.trim() === t; }); }, names), 'two switches, both on');
  await over(wet, 1); await p.sleep(1500); await press('oWorld'); await rests('Animate world map off: nothing', 2500); await open(wet); await runs('the open map still runs', 'local');
  await press('oDetails'); await rests('Animate map details screen off: nothing', 2500); await press('oWorld'); await rests('nor does the overworld behind it, switched on again'); await close(); await runs('which runs once the map is closed', 'region'); await press('oWorld');
  await p.reload(); await p.waitForFunction(() => window.kanto && kanto.game); await calm(); ok(await ev(() => !kanto.opts.world && !kanto.opts.details), 'both are remembered'); await press('oWorld'); await press('oDetails'); ok(await ev(() => { const o = JSON.parse(localStorage.getItem('shinxmap.v1.options')); return kanto.opts.world && kanto.opts.details && o.world !== false && o.details !== false; }), 'and switched on again');
  await options({on: false}); await ev(() => { openMenu(); showOptions(); }); await p.sleep(600); ok(await ev(n => Object.keys(n).every(id => document.getElementById(id).getClientRects().length + document.getElementById(id).closest('label').getClientRects().length > 0), names), 'both are there with the tracker off'); await s.shot(`anim_opts_${form}_${gen}`);
  ok(!s.errors.length, 'no script errors', s.errors.slice(0, 3)); await s.end(); L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
