// The page's own scripts in plain Node, without a browser: for tests of what they work out and write, not of layout or touch.
// page('gen1') -> {run(code), load(game)}, a second argument is put in the window before the scripts run; page('gen3/frlg') has no load(). Elements are stand-ins that keep what is set on them; a canvas writes down what is drawn on it (ctx.ops).
const vm = require('vm'), fs = require('fs'), path = require('path'), SITE = process.env.SITE || path.join(__dirname, '../site');
class Path2D { constructor(d) { this.d = d; this.ops = []; } rect(...a) { this.ops.push(['rect', ...a]); } }
const STATE = ['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin'];
function context(canvas) {
  const ctx = {canvas, ops: [], globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px x', m: [1, 0, 0]}, stack = [];      // m: scale, x, y
  const put = (k, ...a) => ctx.ops.push({k, a, m: [...ctx.m], ...Object.fromEntries(STATE.map(s => [s, ctx[s]]))}); let now = [];
  for (const k of ['moveTo', 'lineTo', 'arc', 'rect', 'closePath']) ctx[k] = (...a) => { now.push([k, ...a]); };
  Object.assign(ctx, {beginPath() { now = []; }, save() { stack.push([ctx.m, STATE.map(s => ctx[s])]); }, restore() { const s = stack.pop(); ctx.m = s[0]; STATE.forEach((k, i) => { ctx[k] = s[1][i]; }); },
    translate(x, y) { const [s, a, b] = ctx.m; ctx.m = [s, a + x * s, b + y * s]; }, scale(x) { const [s, a, b] = ctx.m; ctx.m = [s * x, a, b]; }, setTransform(a, b, c, d, x, y) { ctx.m = [a, x, y]; }, rotate() {}, clip() {}, setLineDash() {},
    fill(p) { put('fill', p || [...now]); }, stroke(p) { put('stroke', p || [...now]); }, fillRect(...a) { put('fillRect', ...a); }, strokeRect(...a) { put('strokeRect', ...a); }, clearRect() {},
    fillText(...a) { put('fillText', ...a); }, strokeText(...a) { put('strokeText', ...a); }, drawImage(img, ...a) { put('drawImage', img.ctx ? img.ctx.ops : null, ...a); }, measureText: t => ({width: String(t).length * parseFloat(/([\d.]+)px/.exec(ctx.font)[1]) * .56}),
    createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}), putImageData() {}, getImageData: (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), createRadialGradient: () => ({addColorStop() {}}),
    createLinearGradient: () => ({addColorStop(at, col) { if (!(at >= 0 && at <= 1) || /NaN|undefined/.test(col)) throw new Error(`addColorStop(${at}, ${col})`); }})});      // as strict as a real one
  return ctx;
}
function element(id = '') {
  const set = new Set(), heard = {}, e = {id, dataset: {}, style: {setProperty() {}}, children: [], hidden: false, value: '', innerHTML: '', textContent: '', scrollTop: 0, offsetWidth: 400, offsetHeight: 40, clientWidth: 400, clientHeight: 600, width: 400, height: 600,
    classList: {add: (...a) => a.forEach(k => set.add(k)), remove: (...a) => a.forEach(k => set.delete(k)), toggle: (k, on = !set.has(k)) => { on ? set.add(k) : set.delete(k); return on; }, contains: k => set.has(k)},
    addEventListener(t, f) { (heard[t] ||= []).push(f); }, dispatchEvent(e) { for (const f of heard[e.type] || []) f(e); return true; }, removeEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, append() {}, prepend() {}, after() {}, before() {}, remove() {}, replaceChildren() {}, insertAdjacentHTML() {}, focus() {}, blur() {}, closest: () => null, matches: () => false, contains: () => false, scrollIntoView() {}, setPointerCapture() {},
    getAnimations: () => [], getBoundingClientRect: () => ({left: 0, top: 0, width: 400, height: 600, right: 400, bottom: 600}), getContext() { return e.ctx || (e.ctx = context(e)); }};
  const none = new Map(); e.querySelector = q => { if (!none.has(q)) none.set(q, q === '.load p' ? Object.assign(element(), {firstChild: {data: ''}}) : element()); return none.get(q); }; e.querySelectorAll = () => []; Object.defineProperty(e, 'firstElementChild', {get: () => null}); Object.defineProperty(e, 'lastElementChild', {get: () => null}); return e;
}
function page(gen, more = {}) {
  const ids = new Map(), kept = new Map(), html = fs.readFileSync(path.join(SITE, gen, 'index.html'), 'utf8'), files = [...html.matchAll(/<script src="([\w./-]+\.js)/g)].map(q => path.join(SITE, gen, q[1])).filter(f => !/(pass|pwa)\.js$/.test(f));
  const doc = Object.assign(element(), {body: Object.assign(element(), {dataset: {gen: /<body data-gen="(\d)"/.exec(html)[1]}}), documentElement: element(), head: element(), getElementById: id => { if (!ids.has(id)) ids.set(id, element(id)); return ids.get(id); }, createElement: () => element(), createTextNode: t => t, fonts: {ready: new Promise(() => {}), load: () => new Promise(() => {}), addEventListener() {}}, activeElement: null});
  doc.getElementById('ver').children = [...html.split('id="ver"')[1].split('</div>')[0].matchAll(/data-v="(\w+)"/g)].map(q => Object.assign(element(), {dataset: {v: q[1]}}));
  const box = {document: doc, console, Path2D, performance, URL, URLSearchParams, TextEncoder, TextDecoder, Blob, Uint8Array, atob, btoa, Intl, structuredClone, location: {href: 'http://x/' + gen + '/', search: '', hash: '', pathname: '/' + gen + '/', origin: 'http://x'}, history: {state: null, pushState() {}, replaceState() {}, back() {}, go() {}}, navigator: {userAgent: 'node', maxTouchPoints: 0},
    localStorage: {getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => { kept.delete(k); }}, matchMedia: () => ({matches: false, addEventListener() {}, addListener() {}}), ImageData: class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
    ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, MutationObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, queueMicrotask, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    innerWidth: 400, innerHeight: 700, devicePixelRatio: 1, scrollTo() {}, getComputedStyle: () => ({getPropertyValue: () => ''}), Image: class {}, early: {}, shinxApp: {back: () => null, hush() {}}, shinxPass: {waiting: () => false, take: async () => []}, fetch: () => new Promise(() => {}), screen: {width: 400, height: 700}};
  Object.assign(box, more); box.window = box.self = box.globalThis = box; const c = vm.createContext(box); vm.runInContext(files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n'), c, {filename: gen + '.js'});
  const run = code => vm.runInContext(code, c); box.readFile = f => fs.readFileSync(path.join(SITE, f), 'utf8');
  return {run, kept, box: more => Object.assign(box, more), load(game) { run(`{ const f = FILE['${game}'], j = n => JSON.parse(readFile(n)), d = n => j('${gen}/data/' + n + '.json'); G = games['${game}'] = games['${game}'] || only(prepare(BASE[f] ? japanese(d(BASE[f]), d(f)) : d(f)), '${game}'); info = j('shared/saves.json'); master = j('shared/comp.json'); addJapanese(info, master, j('shared/jp.json')); G.whole = undefined; setMode(); }`);
    const at = path.join(SITE, gen, 'data', `names-${run(`BASE[FILE['${game}']] || FILE['${game}']`)}.json`); if (!process.env.OWN && fs.existsSync(at)) { box.namesNow = JSON.parse(fs.readFileSync(at)); run(`{ const {c, text, rows, games} = namesNow; G.arranged = {c, text, runs: rows, of: games['${game}'], rows: {}, at: new Map()}; }`); } }};      // as askArranged() does; OWN=1: without the names arranged beforehand
}
/* the scripts of a page share one scope: a function of the same name in a later one silently replaces the first. -> [[name, file, file]]. pass.js and pwa.js keep theirs to themselves */
function clash(gen, site = SITE) {
  const by = {}; for (const [, f] of fs.readFileSync(path.join(site, gen, 'index.html'), 'utf8').matchAll(/<script src="\.\.\/shared\/([\w-]+\.js)/g)) if (!['pass.js', 'pwa.js'].includes(f)) for (const [, n] of fs.readFileSync(path.join(site, 'shared', f), 'utf8').matchAll(/^(?:async )?function\*? *([\w$]+)/gm)) (by[n] = by[n] || []).push(f);
  return Object.entries(by).filter(q => q[1].length > 1).map(([n, l]) => [n, ...l]);
}
module.exports = {page, element, context, clash};
