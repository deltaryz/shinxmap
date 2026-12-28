// site/sw.js and shared/pwa.js in plain Node with a made-up browser around them: what is stored, what is answered, when the page reloads. No browser, 15 seconds. tests/pwa.js does it in a real one.
const vm = require('vm'), fs = require('fs'), path = require('path'), {ok, done} = require('./lib_ok.js'), K = require('./pwa_kit.js'), sleep = t => new Promise(f => setTimeout(f, t));
const ORIGIN = 'https://x.test', ROOT = '/shinxmap/', A = K.FIRST, B = '9.0.1', C = '9.0.2';

/* ---------- the browser's half: one store for all workers, a server whose folder can be changed file by file ---------- */
const kept = new Map(), web = {dir: null, over: {}, mode: 'ok', sent: []};
const key = q => new URL(typeof q === 'string' ? q : q.url, ORIGIN).pathname;
const cache = m => ({match: async q => { const r = m.get(key(q)); return r && r.clone(); }, put: async (q, r) => { m.set(key(q), r); }, keys: async () => [...m.keys()].map(k => ({url: ORIGIN + k}))});
const caches = {keys: async () => [...kept.keys()], open: async n => { if (!kept.has(n)) kept.set(n, new Map()); return cache(kept.get(n)); }, delete: async n => kept.delete(n)};
const fetch = async (q, o = {}) => {
  const p = key(q).slice(ROOT.length) || 'index.html'; web.sent.push(p); if (web.mode === 'off') throw new TypeError('no network');
  if (web.mode === 'hang') return new Promise((f, no) => { if (o.signal) o.signal.addEventListener('abort', () => no(new Error('aborted'))); });
  const f = path.join(web.over[p] || web.dir, p); return fs.existsSync(f) ? new Response(fs.readFileSync(f), {headers: {'content-encoding': 'none', 'x-from': 'network'}}) : new Response('no', {status: 404});
};
function worker(dir, more = {}) {
  const on = {}, box = {caches, fetch, crypto, Response, Headers, URL, AbortController, MessageChannel, setTimeout, clearTimeout, console, location: new URL(ORIGIN + ROOT + 'sw.js'), registration: {}, skipWaiting() { box.skipped = true; }, clients: {claim: async () => {}, matchAll: async () => box.pages || []}, addEventListener: (t, f) => { on[t] = f; }, DecompressionStream, ...more};
  if (more.DecompressionStream === null) delete box.DecompressionStream; box.self = box; vm.runInContext(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), vm.createContext(box));
  const fire = (t, e = {}) => { let p; on[t]({waitUntil: q => { p = q; }, respondWith: q => { p = q; }, ...e}); return p; };
  return {box, install: () => fire('install'), say: (d, ports) => fire('message', {data: d, ports}), get: (u, mode = 'no-cors') => fire('fetch', {request: {url: ORIGIN + u, method: 'GET', mode}})};
}
const text = async r => (await r).text(), names = () => [...kept.keys()], page = answer => ({postMessage: (d, [port]) => { if (answer) port.postMessage(answer); }});

/* ---------- the page's half ---------- */
function open(V, {controller = null, hidden = false} = {}) {
  const doc = new EventTarget(), win = new EventTarget(), sw = new EventTarget(), ids = Object.fromEntries(['imp', 'menu', 'comp', 'chooser', 'shot'].map(k => [k, {hidden: true}])), s = {reloads: 0, ids, sw, doc, win, shown: new Map()};
  const speaker = (version, build) => ({state: 'activated', said: [], postMessage(d, l) { this.said.push(d.do); if (d.do === 'who') l[0].postMessage({version, build}); }});
  const reg = new EventTarget(); Object.assign(reg, {active: null, waiting: null, installing: null, updates: 0, update: async () => { reg.updates++; }});
  Object.assign(sw, {controller: controller && speaker(...controller), register: async (u, o) => { s.asked = [u, o]; return reg; }}); if (controller) reg.active = sw.controller;
  Object.assign(doc, {hidden, readyState: 'complete', currentScript: {src: `${ORIGIN}${ROOT}shared/pwa.js?v=${V}`}, documentElement: {classList: {toggle() {}}}, body: {classList: {contains: () => false}}, querySelector: () => s.export ? {} : null, getElementById: k => ids[k]});
  const box = {addEventListener: win.addEventListener.bind(win), document: doc, navigator: {serviceWorker: sw}, URL, MessageChannel, performance, Date, setTimeout, clearTimeout, setInterval() {}, matchMedia: () => ({matches: false}), shinxPass: {busy: false, waiting: () => false}, location: {reload: () => { s.reloads++; }}, sessionStorage: {getItem: k => s.shown.has(k) ? s.shown.get(k) : null, setItem: (k, v) => s.shown.set(k, v), removeItem: k => s.shown.delete(k)}};
  box.window = box; vm.runInContext(fs.readFileSync(path.join(K.copy(), 'shared/pwa.js'), 'utf8').replace('if (e.isTrusted)', 'if (true)'), vm.createContext(box));
  /* a new version arrives, and what the browser does when it is told to take over */
  s.arrive = async (version, build) => { const w = speaker(version, build), say = w.postMessage.bind(w); w.on = []; w.addEventListener = (t, f) => w.on.push(f); w.state = 'installing'; reg.installing = w; reg.active = reg.active || (sw.controller || null); reg.dispatchEvent(new Event('updatefound'));
    w.postMessage = (d, l) => { say(d, l); if (d.do === 'take') { reg.waiting = null; reg.active = sw.controller = w; w.state = 'activated'; sw.dispatchEvent(new Event('controllerchange')); } }; w.state = 'installed'; reg.installing = null; reg.waiting = w; w.on.forEach(f => f()); await sleep(60); return w; };
  s.touch = () => win.dispatchEvent(new Event('pointerdown')); s.see = async on => { doc.hidden = !on; doc.dispatchEvent(new Event('visibilitychange')); await sleep(60); }; s.reg = reg; return s;
}

(async () => {
  const a = K.copy(), b = K.copy(B), c = K.copy(C, {'shared/fzstd.js': t => t + '\n// changed\n'}), listed = [...fs.readFileSync(path.join(a, 'sw.js'), 'utf8').matchAll(/^ {2}'([^']+)': '/gm)].map(q => q[1]);
  ok(listed.includes('gen2/data/c.json.gz') && listed.includes('gen1/index.html') && listed.includes('shared/pwa.js') && !listed.some(f => /^sw\.js|screenshots|embed/.test(f)), 'the list holds the site without screenshots and link preview', listed.length);
  // first visit
  web.dir = a; const one = worker(a); await one.install(); const S = names(); ok(S.length === 1 && S[0].includes(A), 'the first install stores one version', S);
  const has = [...kept.get(S[0]).keys()].map(k => k.slice(ROOT.length)); ok(has.length === listed.length - listed.filter(f => f.endsWith('.gz')).length && has.includes('gen1/data/rb.json.gz') && !has.includes('gen1/data/rb.json') && has.includes('manifest.json'), 'of each JSON only the gzip copy', has.length);
  web.mode = 'off'; const miss = []; for (const f of has) { const r = await one.get(`${ROOT}${f}?v=${A}`, K.PAGES.includes(f) ? 'navigate' : 'no-cors'); if (!Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(path.join(a, f)))) miss.push(f); } ok(!miss.length, 'no network: every file, byte for byte', miss);
  ok((await text(one.get(ROOT, 'navigate'))).includes('Trainer Tips') && (await text(one.get(ROOT + 'gen2/index.html#route-30', 'navigate'))).includes('data-gen="2"') && (await one.get(ROOT + 'shared/title-20x.png')).status === 200, '  the front page without a file name, a link to a map, a file without a version');
  ok(one.get('/other/index.html', 'navigate') === undefined && one.get(ROOT + 'sw.js') === undefined && one.get(ROOT + 'gen3/', 'navigate') === undefined, 'anything else is left to the browser');
  web.mode = 'ok'; web.sent = []; await one.get(`${ROOT}shared/main.js?v=${A}`); ok(!web.sent.length, 'files of the stored version do not use the network'); const net = await one.get(ROOT + 'gen1/index.html', 'navigate'); ok(net.headers.get('x-from') === 'network' && !net.headers.get('content-encoding'), 'pages do');
  web.mode = 'hang'; let t = Date.now(); const slow = await one.get(ROOT + 'gen1/index.html', 'navigate'); t = Date.now() - t; ok(t > 2800 && t < 3600 && (await slow.text()).includes(`v=${A}`), 'a server that hangs: the stored page after 3 s', t);
  web.mode = 'ok'; web.dir = K.TMP; ok((await text(one.get(ROOT + 'gen1/index.html', 'navigate'))).includes('data-gen="1"'), 'a server that has lost the page (404): the stored one');
  // half changed: new sw.js and pages, old scripts
  web.dir = a; web.over = {'index.html': b, 'gen1/index.html': b}; const two = worker(b); let failed = null; await two.install().catch(e => { failed = e.message; }); ok(/is not the one of/.test(failed), 'a half changed server: the new version is refused', failed);
  web.mode = 'off'; ok((await text(one.get(`${ROOT}shared/store.js?v=${A}`))).includes(`'${A}'`) && (await text(one.get(ROOT, 'navigate'))).includes(`v=${A}`), '  the old one still works without a network');
  web.mode = 'ok'; web.dir = b; web.over = {}; web.sent = []; await two.install(); ok(new Set(web.sent).size <= 4 && web.sent.every(f => [...K.PAGES, 'shared/store.js'].includes(f)), 'later it arrives; only what changed is loaded', web.sent);
  const N = names(); ok(N.length === 2 && [...kept.get(N[1])].length === has.length && (await text(two.get(`${ROOT}shared/store.js?v=${B}`))).includes(`'${B}'`), 'both are whole, side by side', N); web.sent = [];
  ok((await text(two.get(`${ROOT}shared/store.js?v=${A}`))).includes(`'${A}'`) && !web.sent.length, 'a page still open from before gets its own files'); web.sent = []; await one.get(`${ROOT}shared/store.js?v=7.7.7`); ok(web.sent.length === 1, 'a version not stored comes from the network');
  two.box.pages = [page({version: B, build: null}), page({version: A, build: null})]; await two.say({do: 'hello'}); ok(names().length === 2, 'the old version stays while a page of it is open'); two.box.pages = [page({version: B}), page(null)]; await two.say({do: 'hello'}); ok(names().length === 2, '  or one that does not answer');
  two.box.pages = [page({version: B})]; two.box.registration.installing = {}; await two.say({do: 'hello'}); ok(names().length === 2, '  or while another version is arriving'); two.box.registration.installing = null; await two.say({do: 'hello'}); ok(names().length === 1 && names()[0].includes(B), 'then it goes', names());
  kept.get(names()[0]).delete(ROOT + 'shared/app.css'); await two.say({do: 'hello'}); ok(kept.get(names()[0]).has(ROOT + 'shared/app.css'), 'a file the browser has thrown away is fetched again');
  // damaged on the way, broken off in the middle
  web.dir = c; web.over = {'shared/fzstd.js': b}; const three = worker(c); await three.install().catch(() => {}); const part = names().find(n => n.includes(C)); ok(part && kept.get(part).size < has.length, 'broken off: what has arrived is kept apart'); web.over = {}; web.mode = 'hang'; web.sent = [];
  web.mode = 'ok'; await three.install(); ok(kept.get(part).size === has.length && !web.sent.includes('gen2/data/c.json.gz'), '  and it goes on from there', web.sent);
  // a server that unpacks the .gz, a browser that cannot
  kept.clear(); const gz = require('zlib'), real = fs.readFileSync; web.dir = a; const four = worker(a, {fetch: async (q, o) => { const r = await fetch(q, o), p = key(q); return p.endsWith('.gz') ? new Response(gz.gunzipSync(Buffer.from(await r.arrayBuffer()))) : r; }}); await four.install(); ok(kept.values().next().value.size === has.length, 'copies unpacked on the way are accepted');
  kept.clear(); const five = worker(a, {DecompressionStream: null}); await five.install(); const old = [...kept.values().next().value.keys()]; ok(old.length === has.length && old.includes(ROOT + 'gen1/data/rb.json') && !old.some(f => f.endsWith('.gz')), 'without DecompressionStream: only the plain JSON');

  // ---- the page
  let p = open(A); await sleep(50); ok(p.asked[0] === `${ORIGIN}${ROOT}sw.js` && p.asked[1].scope === ORIGIN + ROOT, 'registers from any page with the root as scope', p.asked); p.sw.controller = {postMessage: (d, l) => { if (l) l[0].postMessage({version: A, build: 'a'}); }}; p.sw.dispatchEvent(new Event('controllerchange')); await sleep(60); ok(!p.reloads, 'first visit: no reload');
  p = open(A, {controller: [A, 'a']}); await sleep(50); await p.arrive(B, 'b'); ok(p.reloads === 1, 'untouched: a new version takes over at once'); await p.see(false); await p.see(true); ok(p.reloads === 1, '  once');
  p = open(A, {controller: [A, 'a']}); await sleep(50); p.touch(); const w = await p.arrive(B, 'b'); ok(!p.reloads && !w.said.includes('take'), 'touched: it waits'); await p.see(false); ok(p.reloads === 1, '  until the page is hidden');
  p = open(A, {controller: [A, 'a']}); await sleep(50); p.ids.imp.hidden = false; await p.arrive(B, 'b'); await p.see(false); await p.see(true); ok(!p.reloads, 'a dialog is open: not even then'); p.ids.imp.hidden = true; p.export = true; await p.see(false); await p.see(true); ok(!p.reloads, '  nor during an export'); p.export = false; await p.see(false); ok(p.reloads === 1, '  the next time after that');
  p = open(A, {controller: [A, 'a']}); await sleep(50); const e = new Event('click'); Object.defineProperty(e, 'target', {value: {matches: () => true}}); p.win.dispatchEvent(e); await p.arrive(B, 'b'); await p.see(false); await p.see(true); ok(!p.reloads, 'the window for choosing a file is up: no reload'); p.touch(); await p.see(false); ok(p.reloads === 1, '  closed again without a file: the next time');
  p = open(B, {controller: [A, 'a']}); await sleep(50); p.touch(); const v = await p.arrive(B, 'b'); ok(v.said.includes('take') && !p.reloads, 'the page came from the network and is the new version already: no reload');
  p = open(A, {controller: [A, 'a']}); await sleep(50); await p.arrive(A, 'z'); ok(p.reloads === 1, 'other files under the same number: reload');
  p = open(A, {controller: [A, 'a']}); await sleep(50); p.shown.set('shinxmap.v1.took', JSON.stringify(['b', Date.now()])); await p.arrive(B, 'b'); ok(!p.reloads, 'never twice in a row for the same version');
  K.gone(); done();
})().catch(e => { console.log('FAIL', e); K.gone(); process.exit(1); });
