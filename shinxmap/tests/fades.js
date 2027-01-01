// The rules for the names on the maps, frame by frame, for loops_zoom.js (no browser) and labelzoom.js (browser). No test by itself.
// setup() runs in the page. It writes down what the page really paints: every name, the old ones of a crossfade too, with box, size and opacity. judge() holds the frames of a film against the rules of delta, written down here again and not taken from the page:
//  - opacity: no name gains or loses more of it from one frame to the next than its share of 160 ms (missing, flashing, jumping without a crossfade: all of that is this one), and no less: a fade is not longer either. A name that changes over from one place, size or line break to another has all its opacity all the time
//  - size: all names of exits and things in a frame have one, that of the zoom step the scale has come to. Two fingers have 5% of slack. Names of places have the size the scale says, evenly between two steps
//  - which: on the overworld exits from 6 pixels a tile on, those at a map's edge from 10, things from 7; on an open map things from 12, exits always. Names of places with the room there is, in full from 5 on. No name comes and goes without the scale having moved
//  - names of places lie at the top of their map, in the middle of what the window shows of it, and nothing that is there to stay lies under one: it slides out, 56 pixels at most (a side once taken: a fifth further), and is hidden only where no place within that is free
//  - on an open map a name that would lie under the floating buttons is moved beside them (dodge() in draw.js), up to 230 pixels, onto no other name. What is moved never lies under one. That none is left there without need: dodge.js
//  - at most 2 names begin to come in one frame of the overworld, 6 with those that only come over the edge of the window, and at most 2 begin to go; the others wait, as they are: nothing is missing or stays too long as long as at least one comes and one goes in every frame (none come while the map gets new pieces, for 12 frames at most). Not with reduced motion
// What the page leaves on the canvas because it has not changed (changedUnits() in draw.js) is painted all the same here, or this would not see it. That both are the same picture: still.js
//  - reduced motion: no fades, all else as above
module.exports = function setup() {
  const FADE = 160, SLACK = 1.05, NEAR = 1.06, TILE = 16, SLIDE = 56, EDGE = 20, MOST = 6, SPAN = (typeof RIPPLE === 'number' ? RIPPLE : 650) - 160, LULL = 4, FROM = {region: {exits: 6, edges: 10, things: 7}, local: {exits: 0, edges: 0, things: 12}}, FULL = 5;
  const ids = new Map(), id = o => { if (!ids.has(o)) ids.set(o, 'e' + ids.size); return ids.get(o); }, clip = (x, a, b) => Math.max(a, Math.min(b, x)), ink = document.createElement('canvas').getContext('2d');
  /* ---- what is painted ---- */
  let names = null, live = null; if (typeof stamped === 'function') stamped = () => false; if (typeof changedUnits === 'function') changedUnits = () => null;
  const put = (key, kind, q, text, box, tile) => { (names[key] ||= []).push({kind, text, px: q.px, a: q.fade === undefined ? 1 : q.fade, box, tile, far: !!q.far, slid: q.slid || null, stop: q.stop ? id(q.stop.is) + ' ' + (q.stop.way >> 3) : '', push: q.stop ? q.stop.way & 1 : 0, live: !live || live.has(q), m: q.m}); };
  const kindOf = q => q.k.k === 'edge' ? 'edges' : 'exits', boxOf = q => q.a ? q.a.slice() : [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2], tileOf = q => q.at ? q.at.slice() : [q.mx, q.my];
  { const real = drawThingName; drawThingName = (c, q, ...a) => { if (names) put('t' + q.key, 'things', q, q.text, boxOf(q), tileOf(q)); return real(c, q, ...a); }; }
  { const real = drawExitNames; drawExitNames = (c, l) => { if (names) for (const q of l) put(id(q.k), kindOf(q), q, q.l.join('\n'), boxOf(q), tileOf(q)); return real(c, l); }; }
  { const real = drawPlace; drawPlace = (c, l) => { if (names) for (const q of l) put('p' + q.m.id, 'places', q, q.text + q.count, [q.cx - q.w / 2, q.cy - q.h / 2, q.cx + q.w / 2, q.cy + q.h / 2], null); return real(c, l); }; }
  { const real = fadeNames; fadeNames = (v, c, now, l, top) => { if (names && now !== undefined) live = new Set(Object.values(l).flat()); return real(v, c, now, l, top); }; }
  /* one frame: draw() is what paints it. all: every name arranged for it, where it would be without the names of places */
  window.seen = (v, t, draw) => {
    if (window.seen.off) { draw(); return {names: {}, t, s: v.s}; }      // for measuring times
    names = {}; live = null; try { draw(); } finally { var got = names; names = null; }
    const region = !!v.o.region, [x, y] = v.spot || [v.x, v.y], all = v.tags && (region || v.dressed()) ? wordsHere(Object.assign(Object.create(v), {x, y})) : {things: [], exits: []};      // spot: where the ground of this frame was painted from, less than a canvas pixel from where the finger has it (onGrid())
    return {names: got, t, s: v.s, x, y, w: v.w, h: v.h, d: v.d, top: region ? v.pad()[0] : 0, fingers: v.pts.size > 1, to: v.easing ? v.easing.s : v.anim && v.anim.s || null, late: !!(v.tags && v.tags.late), wait: new Set(region && v.waits ? [...v.waits].map(k => typeof k === 'string' ? 't' + k : k.from !== undefined ? id(k) : 'p' + k.id) : []), stays: new Set(!region ? [] : (v.cast ? v.cast.last ? Object.values(v.cast.last.gone).flat().filter(q => q.stay).map(q => q.key) : [] : v.fades ? [...v.fades.by].filter(([, e]) => e.stay).map(q => q[0]) : []).map(k => typeof k === 'string' ? 't' + k : k.from !== undefined ? id(k) : 'p' + k.id)), busy: !!v.busy, buttons: !region && v.o.floats ? v.o.floats(v) : [],
      all: [...all.things.map(q => ['t' + q.key, 'things', q.text, boxOf(q)]), ...all.exits.map(q => [id(q.k), kindOf(q), q.l.join(' '), boxOf(q)])]};
  };
  /* ---- the rules ---- */
  const step = k => { k *= 1 + 2e-6; return k >= 1 ? Math.floor(k) : Math.max(1 / 16, 2 ** Math.floor(Math.log2(k))); }, next = k => k < 1 ? k * 2 : k + 1;
  const steps = f => { const l = f.fingers ? [f.s / SLACK, f.s * SLACK] : [f.s, f.to === null ? f.s : f.to], a = step(Math.min(...l) * f.d * (f.to === null ? 1 : 1 - 1e-5)), b = step(Math.max(...l) * f.d), out = []; for (let k = a; k <= b + 1e-9; k = next(k)) out.push(k / f.d); return out; };      // those it may have come to
  const letters = (s, region) => { const c = TILE * s; return region ? clip(c / 2, 11, 15) - 2 : c > 10.66 ? clip(c / 2, 11, 15) : Math.max(8, 6 + c * 15 / 32); };
  const full = s => s * TILE >= FULL - 1e-6;
  const sizeAt = (m, s) => full(s) ? !m.out && s < .9999 ? 11 : 14 : clip(8 + s * 40, 10, 13);
  const size = (m, s, d) => { const k = s * d, a = step(k), b = next(a); return k <= a * (1 + 2e-6) ? sizeAt(m, s) : sizeAt(m, a / d) + (sizeAt(m, b / d) - sizeAt(m, a / d)) * Math.log(k / a) / Math.log(b / a); };
  const said = (m, s) => (full(s) || !m.out ? m.n : isTown(m) ? m.n.replace(/ (City|Town|Island|Plateau)$/, '') : m.n.replace('Route ', '')) + (full(s) && opts.on && tally(m)[1] ? `  ${tally(m).join('/')}` : '');
  const wide = (t, px) => { ink.font = '700 14px Grotesk, Inter, sans-serif'; return ink.measureText(t).width * px / 14 + 8; };
  const room = (m, s, d) => { const px = size(m, s, d), w = wide(said(m, s), px), h = px + 5; return !m.out ? w <= m.pw * s * (full(s) ? 1.5 : 1) && h <= m.ph * s / 2 : full(s) || isTown(m) || w <= m.pw * s + 2 && h <= m.ph * s + 2; };
  /* does a rule hold about here? Fingers have their slack, and a zoom that knows its end never turns away from what will be there */
  const near = (f, rule, want) => (f.fingers ? [f.s / NEAR, f.s, f.s * NEAR] : [f.s / 1.002, f.s, f.s * 1.002, f.to || f.s]).some(s => rule(s) === want);
  const hits = (a, b, air = -.05) => a[0] < b[2] + air && b[0] < a[2] + air && a[1] < b[3] + air && b[1] < a[3] + air, mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], move = (b, x, y) => [b[0] + x, b[1] + y, b[2] + x, b[3] + y];
  const home = (q, f, g) => { const x = ((q.tile[0] / f.s + f.x) - g.x) * g.s - q.tile[0], y = ((q.tile[1] / f.s + f.y) - g.y) * g.s - q.tile[1]; return move(q.box, x, y); };
  const within = (b, a, box) => { const x = ((box[0] + box[2]) / 2 / b.s + b.x - a.x) * a.s, y = ((box[1] + box[3]) / 2 / b.s + b.y - a.y) * a.s, w = (box[2] - box[0]) / 2 + 2, h = (box[3] - box[1]) / 2 + 2; return x > w && y > h && x < a.w - w && y < a.h - h; };      // was it in the window of the frame before, whole? What the edge uncovers is no part of the ripple
  const inside = (b, f, air) => b[2] > air && b[3] > air && b[0] < f.w - air && b[1] < f.h - air;
  const share = (m, f) => { const x = (m.rx - f.x) * f.s, y = (m.ry - f.y) * f.s; return [Math.max(x, 0), Math.max(y, f.top), Math.min(x + m.pw * f.s, f.w), Math.min(y + m.ph * f.s, f.h), x, y]; };      // what the window shows of a map
  const placeBox = (m, f, s) => { const g = {...f, s}, [x0, y0, x1, y1] = share(m, g), px = size(m, s, f.d), w = wide(said(m, s), px), h = px + 5, cx = clip((x0 + x1) / 2, w / 2 + 2, f.w - w / 2 - 2), y = y0 + (m.out ? clip((m.ph * s - h) / 2, 0, 6) : 0); return x1 - x0 < 14 || y1 - y0 < 8 ? null : [cx - w / 2, y, cx + w / 2, y + h]; };
  const at = (f, s) => ({...f, s, x: f.x + f.w / 2 / f.s - f.w / 2 / s, y: f.y + (f.top + (f.h - f.top) / 2) * (1 / f.s - 1 / s)});      // the same view at a step, around its middle

  const winning = (v, g, s, air) => { const on = new Map(); for (const m of v.maps.slice().sort((a, b) => isTown(b) - isTown(a) || a.id - b.id)) { const box = placeBox(m, g, s); if (box && room(m, s, g.d) && ![...on.values()].some(q => hits(box, q, air))) on.set(m, box); } return on; };      // towns first, then in their order, none over another

  /* o: {calm: with reduced motion} -> {bad: [[rule, frame, ...]], numbers} */
  window.judge = (v, l, o = {}) => {
    let dry = 0;      // frames in a row in which names wait and none comes
    /* how many may begin to come or go in this frame: as many as it takes to have all done RIPPLE ms after the first, one in 1/60 s at least, one more for what is left over. rest: how many still wait. Names that join in at the end give it a third more, and nothing else makes it longer */
    /* do names wait longer than the ripple takes? Counted anew for those that join in */
    let until = 0, waited = 0; const slow = (n, t, i) => { if (!n) { waited = 0; return; } if (!waited) until = t + SPAN + LULL * 17; else if (n >= waited) until = Math.max(until, t + SPAN * .3); waited = n; if (t > until + 34) log('the ripple takes too long', i, n, Math.round(t - until)); };
    const l0 = l[l.length - 1], runs = {}, quota = (way, n, rest, t) => { const q = runs[way] || (runs[way] = {end: 0, t: 0, left: 0}), all = n + rest; if (!q.left || t - q.t > 1000) { q.end = t + SPAN; q.t = t - 1000 / 60; } else if (all > q.left && q.end - t < SPAN * .3 + 17) q.end = t + SPAN * .3; if (n) q.begun = true; const dt = t - q.t, most = t >= q.end - 17 ? all : Math.ceil(Math.max(dt * .06, all * dt / (q.end - 17 - q.t))) + 1; q.t = t; q.left = rest; return most; };
    const region = !!v.o.region, bad = [], n = {frames: l.length, followed: 0, faded: 0, changed: 0, crossed: 0, slid: 0, hidden: 0, far: 0}, turns = new Map(), sides = new Map(), log = (rule, i, ...a) => bad.push([rule, i, ...a.map(q => typeof q === 'number' ? +q.toFixed(3) : q)]), sum = q => (q || []).reduce((s, q) => s + q.a, 0), living = q => (q || []).find(q => q.live), from = FROM[region ? 'region' : 'local'], still = (i, j) => { const c = l.slice(i, j + 1); return Math.max(...c.map(f => f.s)) / Math.min(...c.map(f => f.s)) < 1.09 && Math.hypot(l[i].x - l[j].x, l[i].y - l[j].y) * l[j].s < 12; };
    /* shaken: by 10 pixels or more, back and forth, in the last frames: what fits beside a name that stands still at the window's edge is then another matter in every frame. A steady drag is not that */
    const shaken = (key, i) => { const h = l.slice(Math.max(0, i - 8), i + 1).map(f => (f.all.find(q => q[0] === key) || [])[3]).filter(Boolean); return [0, 1].some(k => { const p = h.map(q => q[k]); let turns = 0, was = 0; for (let j = 1; j < p.length; j++) { const d = Math.sign(p[j] - p[j - 1]); if (d && was && d !== was) turns++; was = d || was; } return turns > 1 && Math.max(...p) - Math.min(...p) >= 10; }); };
    for (const f of l) f.home = new Map(f.all.filter(q => inside(q[3], f, EDGE)).map(q => [q[0], q[3]]));      // whose own place is well in the window: at its edge names come and go with every move
    for (let i = 0; i < l.length; i++) {
      const b = l[i], a = l[i - 1], labels = [], places = [], levels = steps(b);
      for (const [key, parts] of Object.entries(b.names)) {
        if (parts.filter(q => q.live).length > 1) log('there twice', i, key); if (sum(parts) > 1.003) log('more than all of it', i, key, sum(parts));
        for (const q of parts) { if (q.a < 1) n.faded++; if (o.calm && (q.a !== 1 || !q.live)) log('fades with reduced motion', i, key, q.a); if (q.live) (q.kind === 'places' ? places : labels).push([key, q]); if (q.kind === 'places') { const want = size(q.m, b.s, b.d); if (Math.abs(q.px - want) > .02) log('size of a place', i, key, q.px, want); } }
      }
      /* one size, of a step the scale has come to */
      const sizes = [...new Set(labels.map(([, q]) => q.px.toFixed(3)))]; if (sizes.length > 1) log('more than one size', i, sizes.join()); for (const px of sizes) if (!levels.some(s => Math.abs(letters(s, region) - px) < .01)) log('size of another step', i, +px, b.s * TILE);
      /* names of places: at the top of the map, in the middle; the right words; only with room, and always but for another one */
      for (const [key, q] of places) {
        const m = q.m, [x0, y0, x1] = share(m, b), w = q.box[2] - q.box[0], h = q.box[3] - q.box[1], y = y0 + (m.out ? clip((m.ph * b.s - h) / 2, 0, 6) : 0), x = clip((x0 + x1) / 2, w / 2 + 2, b.w - w / 2 - 2);
        if (Math.abs(q.box[1] - y) > .1 || Math.abs((q.box[0] + q.box[2]) / 2 - x) > .1) log('not at the top of its map', i, m.n, q.box[1], y); if (!near(b, s => room(m, s, b.d), true)) log('a place without room', i, m.n, b.s * TILE);
        if (![b.s / NEAR, b.s, b.s * NEAR].some(s => said(m, s) === q.text)) log('short or in full', i, q.text, b.s * TILE);
      }
      /* which one gives way to another is decided when a step is reached, and holds until the next */
      const winners = {}; if (region && opts.names) for (const m of v.maps) if (!living(b.names['p' + m.id]) && placeBox(m, b, b.s) && !near(b, s => room(m, s, b.d), false)) {
        if (b.wait.has('p' + m.id)) continue; const other = (b.fingers || b.to !== null ? levels : [...levels, b.s]).some(k => (winners[k] ||= [-.05, .05].map(air => winning(v, at(b, k), k, air))).some(w => !w.has(m))); if (!other && !(a && !living(a.names['p' + m.id]) && (!placeBox(m, a, a.s) || i < l.length - 1 && steps(a).some(s => levels.includes(s))))) log('a place is missing', i, m.n, b.s * TILE);
      }
      for (const [key, q] of labels) {
        n.followed++; if (!near(b, s => TILE * s >= from[q.kind] - 1e-6, true)) log('stays too long', i, q.text, b.s * TILE);
        if (region) { const p = places.find(([, p]) => hits(q.box, p.box)); if (p) log('under the name of a place', i, q.text, p[1].text); }
        if (q.slid) { const far = Math.hypot(...q.slid); n.slid++; n.far = Math.max(n.far, far); if (far > (region ? SLIDE * 1.2 : 230) + .1) log('slid too far', i, q.text, far); if (b.buttons.some(r => hits(q.box, r))) log('moved below a button', i, q.text); const o = labels.find(([k, o]) => k !== key && hits(q.box, o.box, region ? -.05 : -1.1)); if (o) log('slid onto another name', i, q.text, o[1].text); }
        const way = q.stop.split(' ')[1] || '', s = sides.get(key); if (!s) sides.set(key, [[i, way]]); else if (s[s.length - 1][1] !== way) { s.push([i, way]); if (s.length > 2 && way && s[s.length - 3][1] === way && s[s.length - 2][1] && i - s[s.length - 3][0] < 20 && still(s[s.length - 3][0], i) && s.slice(-3).every(q => l[q[0]].home.has(key)) && !shaken(key, i)) log('to and fro', i, q.text); }
      }
      /* arranged, but not there: only under the name of a place, and only without a free place within reach */
      const kept = v.maps.filter(m => b.wait.has('p' + m.id)).map(m => placeBox(m, b, b.s)).filter(Boolean);      // the name of a place that waits has its room already
      const has = new Set(labels.map(q => q[0])); for (const [key, kind, text, box] of b.all) if (!has.has(key) && !b.wait.has(key)) {
        if (!inside(box, b, 0)) continue; n.hidden++; if (![...places.map(q => q[1].box), ...kept].some(p => hits(box, p, 5.1))) { log('left out for nothing', i, text); continue; }
        const free = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([x, y]) => { for (let r = 0; r <= SLIDE * .8; r += 2) { const q = move(box, x * r, y * r); if (q[0] >= 0 && q[1] >= b.top && q[2] <= b.w && q[3] <= b.h && ![...places, ...labels].some(([, p]) => hits(q, p.box, 3)) && !b.all.some(([k, , , p]) => k !== key && hits(q, p, 3))) return true; } return false; }); if (free && !b.wait.size) log('hidden beside a free place', i, text);
      }
      if (!a) continue;
      if (region && !o.calm) { const l = Object.keys(b.names).filter(k => !a.names[k]), n = l.length, soft = l.filter(k => b.names[k].every(q => q.a < 1) && within(b, a, b.names[k][0].box)).length; slow(b.wait.size, b.t, i); const some = quota('in', n, Math.max(b.wait.size, Object.keys(l0.names).filter(k => !b.names[k]).length), b.t); if (n > MOST + some || soft > some) log('too many at once', i, n, soft, b.wait.size); dry = b.wait.size && !n ? dry + 1 : 0; if (dry && (!b.busy || dry > LULL + 1)) log('waits for nothing', i, n, b.wait.size);
        const full = (f, k) => (f.names[k] || []).some(q => q.a >= .999 && f.stays.has(k)), went = [...a.stays].filter(k => full(a, k) && b.names[k] && b.names[k].length === 1 && !b.stays.has(k) && sum(b.names[k]) < .999).length; if (went > quota('out', went, b.stays.size, b.t) && b.stays.size) log('too many go at once', i, went); if (a.stays.size > 2 && b.stays.size && [...a.stays].every(k => full(b, k)) && b.stays.size >= a.stays.size && [...b.stays].every(k => a.stays.has(k)) && !Object.keys(a.names).some(k => sum(a.names[k]) > .999 && b.names[k] && !b.stays.has(k) && sum(b.names[k]) < .999)) log('none goes', i, b.stays.size); for (const k of b.wait) if (a.names[k]) log('taken away again to wait', i, k); }
      /* opacity from frame to frame */
      const dt = b.t - a.t, most = Math.max(dt, 16) / FADE + .02, least = Math.min(1, dt / FADE), z = Math.abs(Math.log(b.s / a.s)), pan = Math.hypot(b.x - a.x, b.y - a.y) * b.s, jumped = Math.abs(b.x - a.x) > a.w / a.s || Math.abs(b.y - a.y) > a.h / a.s;
      const same = (p, q) => {      // p of a, q of b: the same name in the same place?
        if (p.kind === 'places') return p.text === q.text; if (p.text !== q.text || Math.abs(p.px - q.px) > .02) return false;
        const f = p.far && q.far ? b.s / a.s : 1, [px, py] = mid(p.box), [qx, qy] = mid(q.box), d = Math.hypot(qx - q.tile[0] - (px - p.tile[0]) * f, qy - q.tile[1] - (py - p.tile[1]) * f), slid = p.slid || q.slid; return d <= 3.2 + 60 * z + (slid ? 11 + (p.stop && p.stop === q.stop ? pan + z * 400 : 0) : 0);      // one that slides follows what it lies against
      };
      const shown = (q, f, g) => { if (!q.tile) { const [x0, y0, x1, y1] = share(q.m, g); return x1 > x0 && y1 > y0; } const [x, y] = mid(q.box), X = ((q.tile[0] / f.s + f.x) - g.x) * g.s + (x - q.tile[0]), Y = ((q.tile[1] / f.s + f.y) - g.y) * g.s + (y - q.tile[1]), w = (q.box[2] - q.box[0]) / 2, h = (q.box[3] - q.box[1]) / 2, air = 3 + 60 * z + (q.far ? z * 200 : 0); return inside([X - w, Y - h, X + w, Y + h], g, air); };      // was it, or would it be, in the other window?
      if (!o.calm) for (const key of new Set([...Object.keys(a.names), ...Object.keys(b.names)])) {
        const A = a.names[key] || [], B = b.names[key] || [], p = living(A), q = living(B);
        for (const q of B) { const was = Math.max(0, ...A.filter(p => same(p, q)).map(p => p.a)); if (q.a - was > most && !jumped && shown(q, b, a)) log(A.length ? 'jumps' : 'is there at once', i, q.text, was, q.a, q.kind); if (q.live && p && B.length === 1 && q.a < Math.min(1, sum(A) + least) - .004) log('fades too slowly', i, q.text, was, q.a); }
        for (const p of A) { const is = Math.max(0, ...B.filter(q => same(p, q)).map(q => q.a)); if (p.a - is > most && !jumped && shown(p, a, b)) log(B.length ? 'jumps away' : 'is gone at once', i, p.text, p.a, is, p.kind); }
        if (p && q && sum(A) > .999 && sum(B) < .997) log('thin while it changes over', i, q.text, sum(B)); if (p && q && !same(p, q)) n.changed++;
        if (!q && A.length && B.length && !b.stays.has(key) && sum(B) > sum(A) - (p || a.stays.has(key) ? Math.min(dt, 16) : dt) / FADE + .004) log('goes too slowly', i, B[0].text, sum(A), sum(B));
      }
      /* there or not: turns of one name need a scale that has moved, or the name has to have moved in the window itself: far from the fingers a little scale moves it a lot, and names of places stand still at the edge. Or the fingers were lifted and the zoom goes on to where this kind is not shown */
      const faint = (key, i, j) => { const h = l.slice(Math.max(0, i - 1), j + 1).map(f => sum(f.names[key])); return Math.max(...h) - Math.min(...h) <= .15; };      // turned back before anyone could see it
      const carried = (key, i, j) => { const h = l.slice(i, j + 1).map(f => f.home.get(key)).filter(Boolean); return h.length > 1 && [0, 1].some(k => Math.max(...h.map(q => q[k])) - Math.min(...h.map(q => q[k])) >= 10); };
      for (const key of new Set([...Object.keys(a.names), ...Object.keys(b.names)])) { const p = living(a.names[key]), q = living(b.names[key]); if (!!p === !!q || !(p ? shown(p, a, b) : shown(q, b, a)) || (p || q).m && !(placeBox(p ? p.m : q.m, a, a.s) && placeBox(p ? p.m : q.m, b, b.s)) || !(p || q).m && [a, b].some(f => f.all.some(q => q[0] === key) !== f.home.has(key) || !f.all.some(q => q[0] === key) && near(f, s => TILE * s >= from[(p || q).kind], true) && !(p || q).slid && !inside(home(p || q, p ? a : b, f), f, EDGE))) continue; n.crossed++; let since = i; while (q && since && l[since - 1].wait.has(key)) since--; const t = turns.get(key) || []; turns.set(key, [...t, since]);      // one that waited has turned when it was first wanted
        if (t.length) { const c = l.slice(t[t.length - 1], i + 1).map(f => f.s); if (Math.max(...c) / Math.min(...c) < 1.045 && still(t[t.length - 1], i) && i - t[t.length - 1] < 40 && !carried(key, t[t.length - 1], i) && !shaken(key, i) && !faint(key, t[t.length - 1], i) && !(p && !p.m && l.slice(t[t.length - 1], i).some(f => f.fingers) && b.to !== null && TILE * b.to < from[p.kind])) log('comes and goes', i, (p || q).text, (p || q).kind, b.s * TILE); } }
    }
    const e = l[l.length - 1]; if (e) for (const [key, parts] of Object.entries(e.names)) if (parts.length !== 1 || parts[0].a !== 1 || !parts[0].live) log('not finished at the end', l.length - 1, key);
    const settled = l.findIndex((f, i) => l.slice(i).every(q => q.s === f.s));
    return {...n, far: +n.far.toFixed(1), settled, between: l.filter(f => f.s !== l[0].s && f.s !== e.s).length, zoomed: Math.abs(Math.log(e.s / l[0].s)) > .1, wrong: bad.length, bad: bad.slice(0, o.most || 6), rules: [...new Set(bad.map(q => q[0]))]};
  };
};
