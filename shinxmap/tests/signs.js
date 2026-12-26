// Writes what the page draws over a map as shapes, for signs.py: signs.js WIDTHS.json OUT. No browser: tests/page.js runs the site's own drawing code and writes down each call.
const {page} = require('./page.js'), fs = require('fs'), path = require('path'), [widths, out] = process.argv.slice(2), W = JSON.parse(fs.readFileSync(widths));
/* sign, game, map, which list and entry stands in the middle, color scheme. ONLY=ball|fossil: some of them */
const SHOTS = [['lock', 'red', 'Silph Co 5F', 'lk', 1], ['lock_checkpoint', 'red', 'Route 23', 'lk', 6], ['event', 'gold', 'Ruins of Alph Kabuto Chamber', 'ev', 0], ['switch', 'red', 'Pok\u00e9mon Mansion 1F', 'lk', 4], ['barrier', 'red', 'Victory Road 1F', 'ob', 0], ['boulder', 'crystal', 'Ice Path B1F', 'ob', 0], ['rock', 'gold', 'Cianwood City', 'ob', 0], ['heal', 'red', 'Viridian Pok\u00e9mon Center', 'sv', 0], ['serve', 'gold', 'Goldenrod Underground', 'sv', 0],
  ['ball_sgb', 'red', 'Mt Moon 1F', 'vi', 3], ['ball_gbc', 'red', 'Mt Moon 1F', 'vi', 3, 'gbc'], ['ball_day', 'gold', 'Route 32', 'vi', 0], ['ball_dark', 'crystal', 'Dark Cave Violet Entrance', 'vi', 0], ['fossil', 'red', 'Mt Moon B2F', 'pi', 0], ['voltorb', 'yellow', 'Power Plant', 'pi', 2], ['amber', 'blue', 'Museum 1F', 'pi', 0]].filter(q => !process.env.ONLY || new RegExp(process.env.ONLY).test(q[0]));
const SIZES = {phone: [375, 300], desktop: [1000, 640]}, done = [];
const pathOf = l => l.map(([k, ...a]) => { if (k === 'moveTo') return `M${a}`; if (k === 'lineTo') return `L${a}`; if (k === 'closePath') return 'Z'; if (k === 'rect') return `M${a[0]} ${a[1]}h${a[2]}v${a[3]}h${-a[2]}Z`;
  const [x, y, r, from, to] = a; if (Math.abs(to - from) > 6) return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; return `M${x + r * Math.cos(from)} ${y + r * Math.sin(from)}A${r} ${r} 0 0 1 ${x + r * Math.cos(to)} ${y + r * Math.sin(to)}`; }).join('');
/* one line for each shape: outline, transform [scale, x, y, upside down], fill or line color, line width, ends, opacity */
const shapes = ops => ops.flatMap(o => {
  const d = q => q.d || pathOf(q.ops || q), one = (path, fill, m = o.m, wide = o.lineWidth) => ({d: path, m, fill: fill ? o.fillStyle : null, line: fill ? null : o.strokeStyle, w: wide, cap: o.lineCap || 'butt', join: o.lineJoin || 'miter', a: o.globalAlpha}), rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
  if (o.k === 'fillRect' || o.k === 'strokeRect') return one(rect(...o.a), o.k === 'fillRect'); if (o.k === 'fill' || o.k === 'stroke') return one(d(o.a[0]), o.k === 'fill');
  if (o.k === 'drawImage') { const [px, X, Y, w] = o.a; return px.map(q => ({...one(rect(X + q.a[0] * w / 16, Y + q.a[1] * w / 16, w / 16, w / 16), true), fill: q.fillStyle, crisp: 1})); }
  /* text as outlines of the site's font */
  const px = parseFloat(/([\d.]+)px/.exec(o.font)[1]), w = W[parseInt(o.font) >= 700 ? 700 : 600], z = px / 1000, text = [...String(o.a[0])], [s, x, y] = o.m; let at = o.a[1] - (o.textAlign === 'center' ? text.reduce((n, c) => n + (w[c] || w['?'])[0], 0) * z / 2 : 0); const base = o.a[2] + (o.textBaseline === 'middle' ? px * .35 : 0);
  return text.flatMap(c => { const [n, p] = w[c] || w['?'], g = one(p, o.k === 'fillText', [s * z, x + at * s, y + base * s, 1], o.lineWidth / z); at += n * z; return p ? g : []; });
});
const pages = {};
for (const [sign, game, map, list, i, colors = 'sgb'] of SHOTS) for (const [size, [w, h]] of Object.entries(SIZES)) {
  const gen = ['gold', 'silver', 'crystal'].includes(game) ? 'gen2' : 'gen1', p = pages[gen] || (pages[gen] = page(gen)); p.load(game); p.box({Buffer0: n => Buffer.alloc(n), measure: (t, f) => [...t].reduce((n, c) => n + (W[parseInt(f) >= 700 ? 700 : 600][c] || W[600]['?'])[0], 0) * parseFloat(/([\d.]+)px/.exec(f)[1]) / 1000}); p.run('setOpt({on: true, all: true}); writeSave(G.game, new Set()); ats = {};' + `scheme = '${colors}';`);
  const r = p.run(`(() => { const m = G.list.find(m => m.n === ${JSON.stringify(map)}), q = m.${list}[${i}], [x, y] = Array.isArray(q) ? q : middle(q.b || (q.at ? [...q.at, 1, 1] : [...q.c[0], 1, 1])), fit = Math.min(${w} / m.pw, ${h} / m.ph), s = clamp(fit, ${size === 'phone' ? 1.5 : 2}, 3), v = local;
    const put = (at, full, win) => full <= win ? (full - win) / 2 : clamp(at - win / 2, 0, full - win); Object.assign(v, {maps: [m], marks: m.m, s, w: ${w}, h: ${h}, d: 1, x: put(x * 16 + 8, m.pw, ${w} / s), y: put(y * 16 + 8, m.ph, ${h} / s), glow: [], used: undefined, dots: undefined, tint: undefined, turn: undefined, hot: null, picked: null}); cur = m;
    const c = document.createElement('canvas').getContext('2d'); c.measureText = t => ({width: measure(String(t), c.font)}); drawMapOverlay(v, c);
    const px = tilePixels(G.tilesets[m.t]), ink = inks(palKey(m)), mask = ink.length - 1, rgb = Buffer0(m.pw * m.ph * 3); for (let b = 0; b < m.w * m.h; b++) for (let j = 0; j < 1024; j++) { const q = ink[px[m.blk[b] * 1024 + j] & mask], o = (((b / m.w | 0) * 32 + (j >> 5)) * m.pw + b % m.w * 32 + (j & 31)) * 3; rgb[o] = q & 255; rgb[o + 1] = q >> 8 & 255; rgb[o + 2] = q >> 16 & 255; }
    return {ops: c.ops, rgb, pw: m.pw, ph: m.ph, x: v.x, y: v.y, s}; })()`);
  const name = `${sign}_${size}`; fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(shapes(r.ops))); fs.writeFileSync(path.join(out, name + '.rgb'), r.rgb); done.push({name, w, h, pw: r.pw, ph: r.ph, x: r.x, y: r.y, s: r.s, map, game});
}
fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(done));
