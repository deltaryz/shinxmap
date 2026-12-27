/* the site as an app: registers ../sw.js, looks for new versions, and picks the moment one takes over. All three pages load it, right after pass.js. Without service workers nothing here happens.
   A new version is complete before this page hears of it. It takes over at once while nobody has touched the page since it opened or came back, else when the page is hidden or comes back; never during a dialog, an import or an export. */
(() => {
'use strict';
const tag = document.currentScript.src, V = new URL(tag).searchParams.get('v'), ROOT = new URL('../', tag).href, BACK = 'shinxmap.v1.back', TOOK = 'shinxmap.v1.took', LATER = 15 * 60000;
const session = (k, v) => { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k)); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } return null; };
const alone = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;
document.documentElement.classList.toggle('app', alone);      // app.css: the way back to the front page
const app = window.shinxApp = {
  state: null,                                              // main.js: () => what a reload would lose
  back() { const v = session(BACK); session(BACK, null); return v && Date.now() - v.at < 864e5 ? v : null; },      // read once
  touched: () => touched,
  quiet: 0,                                                 // until then a download may still be starting
  hush() { app.quiet = performance.now() + 1e4; },
  /* a Home Screen app on an iPhone or iPad: a download link there replaces the app by a preview nobody gets out of. The share sheet can save files */
  noLinks: navigator.standalone === true,
};
if (alone && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

let sw = null; try { sw = navigator.serviceWorker; } catch (e) { /* blocked */ } if (!sw) return;
let reg = null, build = null, had = !!sw.controller, touched = false, picking = false, leaving = false, due = null, retry = 0, looked = 0;

/* ---------- is somebody in the middle of something ---------- */
const isFile = e => !!(e.target && e.target.matches && e.target.matches('input[type=file]')), open = id => { const e = document.getElementById(id); return !!e && !e.hidden; };
for (const t of ['pointerdown', 'touchstart', 'keydown', 'wheel', 'drop']) addEventListener(t, e => { if (e.isTrusted) { touched = true; picking = false; } }, {capture: true, passive: true});
for (const t of ['click', 'change']) addEventListener(t, e => { if (isFile(e)) picking = true; }, true);      // the window for choosing a file is up, and then the file is on its way
addEventListener('cancel', e => { if (isFile(e)) picking = false; }, true);
const busy = () => picking || shinxPass.busy || shinxPass.waiting() || performance.now() < app.quiet || document.body.classList.contains('drag') || !!document.querySelector('[aria-busy=true]') || ['imp', 'menu', 'comp', 'chooser', 'shot'].some(open);

/* ---------- taking over ---------- */
const ask = w => new Promise(ok => { const m = new MessageChannel(), t = setTimeout(() => ok(null), 3000); m.port1.onmessage = e => { clearTimeout(t); ok(e.data); }; w.postMessage({do: 'who'}, [m.port2]); });
const mixed = () => typeof VERSION !== 'undefined' && VERSION !== V;      // the server was changed while this page was loading
const mine = r => !!r && r.version === V && !mixed() && (!build || build === r.build);      // this page came from the network and is that version already
function go() {
  if (leaving || busy() || touched && !document.hidden) return;
  if (due) reload(); else if (reg && reg.waiting && reg.active) reg.waiting.postMessage({do: 'take'});      // on to controllerchange, in every open page
}
async function ready() { const w = reg.waiting; if (w && reg.active && mine(await ask(w))) w.postMessage({do: 'take'}); else go(); }
function reload() {
  const l = session(TOOK); if (l && l[0] === due && Date.now() - l[1] < 60000) return; session(TOOK, [due, Date.now()]);      // never twice in a row for the same version
  const s = app.state && app.state(); if (s) session(BACK, {...s, at: Date.now()});
  leaving = true; setTimeout(() => { leaving = false; }, 1e4); location.reload();
}
sw.addEventListener('controllerchange', async () => {
  const first = !had; had = true; const r = await ask(sw.controller);
  if (first || mine(r)) { if (r && r.version === V) build = r.build; return hello(); }
  due = r ? r.build : 'new'; go();
});
sw.addEventListener('message', e => { if (e.data && e.data.do === 'who' && e.ports[0]) e.ports[0].postMessage({version: mixed() ? 'mixed' : V, build}); }); if (sw.startMessages) sw.startMessages();
const hello = () => { if (sw.controller) sw.controller.postMessage({do: 'hello'}); };
if (sw.controller) ask(sw.controller).then(r => { if (r && r.version === V && !due) build = r.build; });

/* ---------- looking for a new version ---------- */
function follow(w) {
  if (!w || w.followed) return; w.followed = true; let whole = false;
  w.addEventListener('statechange', () => {
    if (w.state === 'installed') { whole = true; ready(); }
    if (w.state === 'redundant' && !whole) { clearTimeout(retry); retry = setTimeout(look, 60000); }      // did not arrive whole, or the server was half changed
  });
}
async function look() {
  looked = Date.now();
  try {
    const r = await sw.register(ROOT + 'sw.js', {scope: ROOT, updateViaCache: 'none'}); if (!r) return;
    if (r !== reg) { reg = r; r.addEventListener('updatefound', () => follow(r.installing)); }
    follow(r.installing); hello(); if (r.waiting) ready();
    if (r.active) await r.update();
  } catch (e) { /* no network, or not allowed here */ }
}
const again = () => { touched = false; go(); look(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) go(); else again(); });
addEventListener('pagehide', () => { leaving = true; }); addEventListener('pageshow', e => { leaving = false; if (e.persisted) again(); });
addEventListener('online', look); addEventListener('focus', () => { if (Date.now() - looked > 60000) look(); }); setInterval(look, LATER);
if (document.readyState === 'complete') look(); else addEventListener('load', () => setTimeout(look, 300));      // the map comes first
})();
