// Names stay where they are on the map while it is dragged (delta: "some of the labels get jittery while panning around", one of them without end), and nothing goes on at rest.
// node tests/jitter.js all [GAME]                         no browser: every game, overworld and open map, slow and fast drags over the edges of the window and back. No name shakes against the map, no half faded one jumps, letters are never on the edge between two pixels, a frame drawn again is the same, it comes to rest; and after a flight names and things are not placed and painted again while the last names come in, on a slow machine
// node tests/jitter.js ENGINE DEVICE GAME                 ENGINE: node (jsdom and @napi-rs/canvas on NODE_PATH) | webkit | chromium. Real letters: every name that stays at its tile has the very same pixels in every frame of a drag
// SITE=folder: another build. 2.19.68 fails both parts. MAPS=n: only every n-th map of the overworld (all: 40)
const path = require('path'), {ok, done} = require('./lib_ok.js'), a = process.argv.slice(2), here = path.resolve(process.env.SITE || path.join(__dirname, '../site'));

function all(one) {
  const {GAMES} = require('./loops.js'), {stage, touch} = require('./loops_zoom.js'), W = 500, H = 839, each = +process.env.MAPS || 40;
  for (const [gen, games] of Object.entries(GAMES)) for (const g of games.filter(q => !one || q === one)) {
    const st = stage(here, gen, g, 2.25, false), {run, G, frame, p} = st, shaken = [], jumps = [], edge = [], restless = [], n = {drags: 0, frames: 0, names: 0, slid: 0};
    const said = []; for (const w of ['region', 'local']) { const c = run(w).ctx, f = c.fillText; c.fillText = (t, x, y) => { said.push([t, x, y]); f(t, x, y); }; }
    const drag = (v, tag, steps) => {
      const names = new Map(), text = new Map(); let X = 250, Y = 420, last = null; n.drags++; touch(v, st.now(), 'down', 1, X, Y); touch(v, st.now(), 'move', 1, X += 10, Y); frame(v);
      for (const [dx, dy] of steps) {
        touch(v, st.now(), 'move', 1, X += dx, Y += dy); said.length = 0; const f = frame(v); if (!f) { last = null; continue; } n.frames++;
        const k = f.s * f.d, gx = Math.round(-f.x * k), gy = Math.round(-f.y * k), now = new Map();      // where ground() has the corner of all maps, in canvas pixels
        for (const [key, l] of Object.entries(f.names)) {
          const o = l.map(q => ({x: (q.box[0] + q.box[2]) / 2 * f.d - gx, y: (q.box[1] + q.box[3]) / 2 * f.d - gy, a: q.a, live: q.live, slid: q.slid, tile: q.tile, text: q.text.replace(/\n/g, ' ')})), was = last && last.get(key); now.set(key, o); n.names += o.length; if (!was) continue; if (o[0].slid) n.slid++;
          let e = names.get(key); if (!e) names.set(key, e = {turns: 0, way: [0, 0], text: o[0].text});
          /* shakes: goes one way, then the other, in frame after frame. By less than two pixels: over to another side of something is a decision, and has a crossfade */
          if (o.length === 1 && was.length === 1) for (const i of [0, 1]) { const d = i ? o[0].y - was[0].y : o[0].x - was[0].x; if (Math.abs(d) > .02 && Math.abs(d) < 2) { if (e.way[i] && e.way[i] !== Math.sign(d)) e.turns++; e.way[i] = Math.sign(d); } }
          if (o.length === 1 && was.length === 1 && o[0].tile && !o[0].slid && !was[0].slid || o.length > 1) for (const q of o) if (!(q.live && o.length > 1) && q.a > .05) { const d = Math.min(...was.map(p => Math.hypot(p.x - q.x, p.y - q.y))); if (d > .3) jumps.push([...tag, q.text, +d.toFixed(2), 'pixels', o.length > 1 ? 'the old one of a crossfade' : '']); }
        }
        last = now;
        /* a browser has these places in single precision. dy: where it takes the foot of the letters from, some half CSS pixels up or down */
        for (const [t, x, y] of said) { const ry = Math.fround(y) * f.d - gy, key = [t, Math.round((Math.fround(x) * f.d - gx) / 4), Math.round(ry / 4)].join('|'); let e = text.get(key); if (!e) text.set(key, e = []); e.push(ry); }
      }
      for (const e of names.values()) if (e.turns > 5) shaken.push([...tag, e.text, e.turns, 'times to and fro']);
      for (const [key, l] of text) if (l.length > 30 && Math.max(...l) - Math.min(...l) < .01) for (let b = 0; b < 8; b += .5) { let turns = 0; for (let i = 1; i < l.length; i++) if (Math.round(l[i] + b * v.d) !== Math.round(l[i - 1] + b * v.d)) turns++; if (turns > 5) { edge.push([...tag, key.split('|')[0], turns, 'of', l.length]); break; } }
      let i = 0; for (; i < 60 && (frame(v) || v.q); i++); v.up({pointerId: 1, timeStamp: st.now()}, 'pointercancel'); for (; i < 120 && (frame(v) || v.q); i++); if (i >= 60) restless.push([...tag, 'does not come to rest', i]);
      const shot = () => { v.dirty(true); const f = frame(v); return f && Object.entries(f.names).map(([k, l]) => k + l.map(q => [...q.box.map(n => n.toFixed(3)), q.a]).join()).join('|'); }, first = shot(); for (let j = 0; j < 3; j++) if (shot() !== first) { restless.push([...tag, 'another picture when drawn again']); break; }
    };
    const open = (v, x, y, k) => { v.w = 0; v.grain = v.landed = v.tags = v.fades = v.slides = v.waits = null; v.resize(W, H); v.stop(); v.easing = null; v.pts.clear(); v.center(x, y, k / v.d); v.dirty(true); for (let i = 0; i < 300 && (frame(v) || v.q); i++); }, run1 = (n, x, y) => Array.from({length: n}, () => [x, y]);
    const some = G.list.filter(m => m.rx !== undefined && m.m.some(k => k.c.length)), radio = some.filter(m => /^Radio Tower [12]F$/.test(m.n)), maps = [...new Set([...radio, ...some.filter((m, i) => i % each === 0)])], v = run('region'); run('cur = null');
    for (const m of maps) for (const k of [1, 2, 3]) for (const [name, X, Y, steps] of [['left edge', 30, H * .5, run1(80, .7, .13)], ['right edge', W - 30, H * .4, run1(80, -.7, .11)], ['top edge', W * .45, 40, [...run1(50, .17, .7), ...run1(30, -.4, -1.3)]], ['middle', W / 2, H / 2, [...run1(60, .44, .89), ...run1(20, -3.3, 2.6)]]]) {
      open(v, m.rx + m.pw / 2, m.ry + m.ph / 2, k); v.x -= (X - W / 2) / v.s; v.y -= (Y - H / 2) / v.s; v.clamp(); v.dirty(true); for (let i = 0; i < 60 && (frame(v) || v.q); i++); drag(v, ['overworld', m.n, k, name], steps);
    }
    const o = run('local'), few = G.list.filter(m => m.m.some(k => k.c.length)), picked = [...new Set([...few.filter(m => /^(Pok.mon Mansion [13]F|Seafoam Islands B1F|Radio Tower 2F)$/.test(m.n)), ...few.filter((m, i) => i % (each * 3) === 0)])];
    for (const m of picked) for (const k of [2, 3, 4]) for (const [name, steps] of [['down', [...run1(60, .21, 1.7), ...run1(30, -.21, -1.7)]], ['right', [...run1(60, 1.9, .3), ...run1(30, -1.9, -.3)]], ['fast', run1(40, -6.3, 7.1)]]) {
      p.box({mapNow: m}); run('cur = mapNow'); Object.assign(o, {maps: [m], marks: m.m.filter(q => q.c.length), X0: 0, Y0: 0, W: m.pw, H: m.ph}); open(o, m.pw / 2, m.ph / 2, k); drag(o, ['open map', m.n, k, name], steps);
    }
    run('cur = null');
    const show = l => l.length ? [l.length, ...l.slice(0, 6)] : undefined; ok(!shaken.length && n.names > 5e4 && n.slid > 100, `${g}: ${n.drags} drags, ${n.frames} frames: no name shakes against the map`, show(shaken) || n); ok(!jumps.length, '  none at its tile and no half faded one jumps', show(jumps)); ok(!edge.length, '  the letters of every name stay on the same pixels', show(edge)); ok(!restless.length, '  it comes to rest, and a frame drawn again is the same', show(restless));
    /* after a flight: the names that still wait come in over a picture that is there already */
    const bad = [], P = run('View').prototype, paint = P.paint; let names = 0, things = 0, late = 0; p.box({onPlaces: () => { names++; }}); run('{ const f = placeNames; placeNames = (v, ...a) => { if (v.w < 1e6) onPlaces(); return f(v, ...a); }; }'); P.paint = function (...q) { if (this === v && !q[3]) things++; return paint.apply(this, q); };
    const big = G.list.filter(m => m.out && run('isTown')(m)).sort((a, b) => b.m.length - a.m.length).slice(0, 5); for (const m of big) for (const each of [33, 75]) for (const [k, way] of [[.25, 'in'], [.5, 'in'], [1, 'in'], [2, 'out']]) {      // ms a frame. From .25 the names of exits begin to come: their ripple, by the clock, lasts longer than the flight
      open(v, m.rx + m.pw / 2, m.ry + m.ph / 2, k); for (let i = 0; i < 80; i++) frame(v); names = things = 0; v.button(way); let i = 0, after = 0; for (; i < 200 && (v.q || !i); i++) { const f = frame(v, 40, each); if (!v.cast && !v.anim && f) after++; } if (after > 1) late++; if (names > 1 || things > 1 || i >= 200) bad.push([m.n, k, way, 'placed', names, 'painted', things, 'frames after it', after]);
    }
    P.paint = paint; ok(!bad.length && late > 2, `  after a button names are placed once and the map is painted once at rest, however late the last ones come (${late} times)`, bad.length ? bad : late);
  }
}

/* ---------- real letters ---------- */
function kit() {
  const raf = () => new Promise(f => requestAnimationFrame(f)), T = window.T = {}; let film = null;
  const calm = async () => { for (let n = 0; n < 4;) { await raf(); n = kanto.idle ? n + 1 : 0; } };
  const note = (key, box, text) => { if (film) film.now.push([key, box, text]); };
  const whole8 = (v, m) => (m.rx - v.x) * v.s > 2 && (m.ry - v.y) * v.s > v.pad()[0] + 2 && (m.rx + m.pw - v.x) * v.s < v.w - 2 && (m.ry + m.ph - v.y) * v.s < v.h - 2;
  { const f = drawExitNames; drawExitNames = (c, l) => { for (const q of l) if ((q.fade ?? 1) === 1 && !q.slid) note(q.k, q.a, q.l.join(' ')); return f(c, l); }; const g = drawThingName; drawThingName = (c, q, ...a) => { if ((q.fade ?? 1) === 1 && !q.slid) note(q.key, [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2], q.text); return g(c, q, ...a); }; const h = drawPlace; drawPlace = (c, l) => { const [q] = l, m = q.m, v = region; if (l.length === 1 && (q.fade ?? 1) === 1 && whole8(v, m)) note(m, [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2], q.text); return h(c, l); };
    /* names that are copied while the map moves: as if each were written */
    if (typeof stamped === 'function') { const s = stamped; stamped = (v, ctx, words, places, gone) => { const was = film; if (!s(v, ctx, words, places, gone)) return false; if (was && v === was.v) { was.now = []; for (const q of words.exits) if (q.fade === 1 && !q.slid) note(q.k, q.a, q.l.join(' ')); for (const q of words.things) if (q.fade === 1 && !q.slid) note(q.key, [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2], q.text); for (const l of places) { const q = l.row ? l : l[0], m = q.m; if ((l.row || l.length === 1) && q.fade === 1 && whole8(v, m)) note(m, [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2], q.text); } } return true; }; } }
  { const f = View.prototype.draw; View.prototype.draw = function (...a) {
    if (!film || this !== film.v) return f.apply(this, a); film.now = []; f.apply(this, a); film.frames++; const {ctx, c, d} = this, [x, y] = this.spot, k = this.s * d, gx = Math.round(-x * k), gy = Math.round(-y * k);
    for (const [key, b, text] of film.now) {
      const at = b.map((n, i) => (n * d - (i % 2 ? gy : gx))), X = Math.ceil(at[0] - .01) + 1, Y = Math.ceil(at[1] - .01) + 1, w = Math.floor(at[2] + .01) - 1 - X, h = Math.floor(at[3] + .01) - 1 - Y; if (X + gx < 0 || Y + gy < 0 || X + gx + w > c.width || Y + gy + h > c.height || w < 4 || h < 4) continue;
      const p = ctx.getImageData(X + gx, Y + gy, w, h).data; let e = film.by.get(key); if (!e) film.by.set(key, e = {text, n: 0, changes: 0, most: 0, last: null}); e.n++; if (e.last !== null) { let most = e.last.length === p.length ? 0 : 255; for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i] - e.last[i]); if (d > most) most = d; } if (most > 8) e.changes++; e.most = Math.max(e.most, most); } e.last = p;      // 8 steps of a color: a name that is copied now and written then, over a map that comes out of a tile now and is painted then, may differ by a few; a letter a part of a pixel further by 50 and more
    }
  }; }
  const finger = (v, t, x, y) => { const b = v.c.getBoundingClientRect(); v.c.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, pointerId: 61, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + x, clientY: b.top + y})); };
  T.go = async ([name, k, open]) => {
    const m = G.list.find(m => m.n === name); if (!m) return null; let v = region; if (open) { openMap(m.id, null, true); await calm(); v = local; const at = m.m.filter(q => q.c.length).map(q => q.c[0]), near = ([x, y]) => at.filter(([a, b]) => Math.hypot(a - x, b - y) < 9).length, [x, y] = at.sort((a, b) => near(b) - near(a))[0]; v.center((x + .5) * CELL, (y + .5) * CELL, k / v.d); } else v.center(m.rx + m.pw / 2, m.ry + m.ph / 2, k / v.d); v.pulse = null; await calm(); for (let i = 0; i < 20; i++) await raf();
    let x = v.w / 2, y = v.h / 2; finger(v, 'pointerdown', x, y); finger(v, 'pointermove', x += 12, y); await raf(); film = {v, by: new Map(), frames: 0, now: []}; for (let i = 0; i < 60; i++) { finger(v, 'pointermove', x += i < 40 ? .44 : -1.3, y += i < 40 ? .89 : -.6); await raf(); await raf(); } const {by, frames} = film; film = null; finger(v, 'pointercancel', x, y); await calm(); let rest = 0; const f = v.draw; v.draw = function (...a) { rest++; return f.apply(this, a); }; for (let i = 0; i < 40; i++) await raf(); delete v.draw; if (open) { closeSheet(); await calm(); }
    const l = [...by.values()].filter(e => e.n > 20); return {frames, names: l.length, rest, bad: l.filter(e => e.changes > 2).map(e => [e.text, e.changes, 'changes in', e.n, 'frames, by', e.most])};
  };
}
async function real([eng, dev, game]) {
  process.env.SITE = here; const argv = process.argv; process.argv = [argv[0], 'prof.js', eng, dev, game, 'zoom', 'plain', '1']; const P = require('./prof.js'), B = await (eng === 'node' ? P.node() : P.browser()), p = await B.open(async () => {}); process.argv = argv; await p.evaluate(kit); await p.evaluate(() => { kanto.hold(0); });
  const gen2 = /gold|silver|crystal/.test(game), maps = gen2 ? [['Radio Tower 2F', 'Goldenrod City'], ['Goldenrod City', 'Ecruteak City']] : [['Celadon City', 'Pokémon Mansion 1F'], ['Celadon City', 'Saffron City']]; for (const open of [false, true]) for (const m of maps[+open]) { const r = []; for (const k of open ? [3, 4, 5] : [1, 2, 3]) r.push([k, await p.evaluate(a => T.go(a), [m, k, open])]); const bad = r.filter(([, q]) => !q || q.bad.length || q.rest || q.frames < 20); ok(!bad.length && r.reduce((s, [, q]) => s + q.names, 0) > 2, `${eng} ${dev} ${game}, ${open ? 'open map' : 'overworld'}, ${m}: ${r.reduce((s, [, q]) => s + (q ? q.names : 0), 0)} names keep their pixels while the map is dragged, nothing drawn at rest`, bad.length ? bad.map(([k, q]) => [k, q && {...q, bad: [q.bad.length, ...q.bad.slice(0, 5)]}]) : undefined); }
  ok(!B.errors.length, '  no script errors', B.errors.length ? B.errors.slice(0, 3) : undefined); await p.end?.(); await Promise.race([B.end?.(), new Promise(f => setTimeout(f, 3000))]);
}
(async () => { if (!a.length || a[0] === 'all') all(a[1]); else await real(a); done(); })().catch(e => { console.log('FAIL', e); process.exit(1); });
