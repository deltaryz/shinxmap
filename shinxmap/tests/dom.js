// A whole page in Node with a real document (jsdom 22 on NODE_PATH), without a browser: clicks, focus and rows work, layout, touch and pictures do not.
// start('gen1', {balls: false}) -> the second: options stored before the page starts. {page: {evaluate(f, arg)}, errors, end()}, as far as lib.js has them. The scripts run as on the site and read their files from site/.
const fs = require('fs'), path = require('path'), vm = require('vm'), {JSDOM, VirtualConsole} = require('jsdom'), {context} = require('./page.js'), SITE = process.env.SITE || path.join(__dirname, '../site');
exports.start = async (gen, options, {hash = '', before = none => {}} = {}) => {      // hash: a direct link to a map; before(window, html of the page): last changes to the window before the scripts run
  const errors = [], con = new VirtualConsole(); con.on('jsdomError', e => errors.push(String(e.detail || e))); con.on('error', (...a) => errors.push(a.join(' ')));
  const html = fs.readFileSync(path.join(SITE, gen, 'index.html'), 'utf8'), files = [...html.matchAll(/<script src="((?:\.\.\/)+shared\/[\w-]+\.js|[\w-]+\.js)/g)].map(q => path.join(SITE, gen, q[1])).filter(f => !/(pass|pwa)\.js$/.test(f));      // FireRed (gen3/frlg) has one of its own
  const dom = new JSDOM(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link[^>]*>/g, ''), {url: `http://localhost/${gen}/index.html${hash}`, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: con}), w = dom.window, none = () => {};
  const fetch = async u => { const f = path.join(SITE, new URL(u, w.location.href).pathname); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('', {status: 404}); };
  class Watch { observe() {} unobserve() {} disconnect() {} }
  Object.assign(w, {fetch, Response, Blob, DecompressionStream, TextEncoder, TextDecoder, structuredClone, early: {}, shinxApp: {back: () => null, hush: none}, shinxPass: {waiting: () => false, take: async () => []}, scrollTo: none, Path2D: class { rect() {} moveTo() {} lineTo() {} arc() {} closePath() {} addPath() {} },
    ResizeObserver: Watch, IntersectionObserver: Watch, ImageData: class { constructor(x, y) { this.width = x; this.height = y; this.data = new Uint8ClampedArray(x * y * 4); } }, matchMedia: q => ({matches: /reduced-motion: ?reduce/.test(q), media: q, addEventListener: none, removeEventListener: none, addListener: none})});
  Object.defineProperty(w.document, 'fonts', {value: {ready: Promise.resolve(), load: async () => [], addEventListener: none}});
  w.HTMLCanvasElement.prototype.getContext = function () { return this.ctx2 || (this.ctx2 = context(this)); }; w.Element.prototype.getAnimations = () => []; w.Element.prototype.scrollIntoView = none;
  if (options) w.localStorage.setItem('shinxmap.v1.options', JSON.stringify(options));
  before(w, html); const c = dom.getInternalVMContext(), run = code => vm.runInContext(code, c); vm.runInContext(files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n'), c, {filename: gen + '.js'});
  for (const f of ['fzstd.js', 'sav.js']) vm.runInContext(`{ ${fs.readFileSync(path.join(SITE, 'shared', f), 'utf8')}\n}`, c, {filename: f});      // what an import loads by a script tag, which jsdom does not fetch
  const page = {evaluate: (f, arg) => run(`(${f})(${JSON.stringify(arg)})`)};
  for (let i = 0; i < 400 && !run('!!G'); i++) await new Promise(r => setTimeout(r, 25)); if (!run('!!G')) throw new Error('no map data: ' + errors.slice(0, 3));
  return {page, errors, external: [], end: async () => w.close()};
};
