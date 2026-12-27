/* shinxmap: keeps one whole version of the site in this browser. Written by pwa.py from sw.template.js, do not edit.
   A version is stored under a name of its own and only used once every file has arrived with the right checksum, so a broken or mixed download never replaces one that works. shared/pwa.js decides when a new version takes over. */
'use strict';
const VERSION = '@VERSION@', BUILD = '@BUILD@';
const PAGES = ['index.html', 'gen1/index.html', 'gen2/index.html'], PATIENCE = 3000;      // ms a page may take before the stored one is shown
const FILES = {
@FILES@
};
const ROOT = new URL('./', location.href).pathname, MINE = `shinxmap ${ROOT} `, STORE = MINE + VERSION + ' ' + BUILD;      // other sites may live on the same host
const TYPES = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', gz: 'application/gzip', png: 'image/png', woff2: 'font/woff2'};
/* of each JSON the gzip copy or the plain one, whichever readJson() in data.js asks for in this browser */
const GZ = 'DecompressionStream' in self, WANT = new Set(Object.keys(FILES).filter(f => GZ ? !FILES[f + '.gz'] : !f.endsWith('.gz')));

/* ---------- filling the store ---------- */
const sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(n => n.toString(16).padStart(2, '0')).join('');
const right = async (f, b) => { const s = await sum(b); return s === FILES[f] || f.endsWith('.gz') && s === FILES[f.slice(0, -3)]; };      // a server may have unpacked a .gz on the way
const others = async () => (await caches.keys()).filter(n => n.startsWith(MINE) && n !== STORE);
async function ask(f) {                                     // past every cache; a server that never answers ends the try
  const c = new AbortController(), t = setTimeout(() => c.abort(), 60000);
  try { const r = await fetch(`${ROOT}${f}?v=${FILES[f].slice(0, 12)}`, {cache: 'no-store', signal: c.signal}); if (!r.ok) throw new Error(`${f}: ${r.status}`); return await r.arrayBuffer(); } finally { clearTimeout(t); }
}
/* what is there already stays, so a download that broke off goes on where it was, and a file that did not change is taken from the version before */
async function fill() {
  const store = await caches.open(STORE), there = new Set((await store.keys()).map(q => new URL(q.url).pathname)), left = [...WANT].filter(f => !there.has(ROOT + f)); if (!left.length) return;
  const old = await Promise.all((await others()).map(n => caches.open(n))); let failed = null;
  const one = async f => {
    let b = null; for (const o of old) { const r = await o.match(ROOT + f), q = r && await r.arrayBuffer(); if (q && await right(f, q)) { b = q; break; } }
    if (!b) { b = await ask(f); if (!await right(f, b)) throw new Error(`${f} is not the one of ${VERSION}`); }
    await store.put(ROOT + f, new Response(b, {headers: {'content-type': TYPES[f.split('.').pop()]}}));
  };
  await Promise.all(Array.from({length: 6}, async () => { while (left.length && !failed) try { await one(left.shift()); } catch (e) { failed = e; } }));
  if (failed) throw failed;
  if ((await (await caches.open(STORE)).keys()).length < WANT.size) throw new Error('incomplete');
}
const who = c => new Promise(ok => { const m = new MessageChannel(), t = setTimeout(() => ok(null), 2000); m.port1.onmessage = e => { clearTimeout(t); ok(e.data); }; c.postMessage({do: 'who'}, [m.port2]); });
/* older versions go once no open page needs their files any more */
async function tidy() {
  const names = await others(), open = names.length ? await clients.matchAll({type: 'window'}) : []; if (!open.length) return;
  for (const a of await Promise.all(open.map(who))) if (!a || a.version !== VERSION || a.build && a.build !== BUILD) return;
  if (registration.installing || registration.waiting) return;      // one of them is being filled
  await Promise.all(names.map(n => caches.delete(n)));
}

addEventListener('install', e => e.waitUntil(fill()));      // when this fails the version before goes on, and the next look tries again
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('message', e => {
  const what = e.data && e.data.do;
  if (what === 'take') skipWaiting();
  if (what === 'who') e.ports[0].postMessage({version: VERSION, build: BUILD});
  if (what === 'hello') e.waitUntil(fill().catch(() => {}).then(tidy).catch(() => {}));      // a store the browser has emptied is filled again
});

/* ---------- answering ---------- */
const stored = async f => { try { return await (await caches.open(STORE)).match(ROOT + f); } catch (e) { return undefined; } };
/* pages: the network first. The stored one when that fails, or is not all there after PATIENCE */
function page(q, f) {
  return new Promise(done => {
    const kept = stored(f), old = other => kept.then(r => { if (r) done(r); else if (other) done(other); }), t = setTimeout(old, PATIENCE);
    (async () => {
      const r = await fetch(q); if (r.type === 'opaqueredirect') return done(r);
      const b = await r.arrayBuffer(), h = new Headers(r.headers); for (const k of ['content-encoding', 'content-length']) h.delete(k);
      const got = new Response(b, {status: r.status, statusText: r.statusText, headers: h}); return r.ok ? done(got) : old(got);
    })().catch(() => old(Response.error())).finally(() => clearTimeout(t));
  });
}
/* files: v is the version the page belongs to. One that is still open from before finds its own as long as they are kept, all others come from the network */
async function file(q, f, v) {
  let r; if (v === VERSION) r = await stored(f);
  else try { for (const n of await others()) if (!r && n.startsWith(`${MINE}${v} `)) r = await (await caches.open(n)).match(ROOT + f); } catch (e) { /* the network, then */ }
  return r || fetch(q);
}
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(ROOT)) return;
  const f = u.pathname.slice(ROOT.length).replace(/(^|\/)$/, '$1index.html'), v = u.searchParams.get('v') || '';
  if (q.mode === 'navigate') { if (PAGES.includes(f)) e.respondWith(page(q, f)); }
  else if (WANT.has(f)) e.respondWith(file(q, f, /^\d+\.\d/.test(v) ? v : VERSION));      // a few are asked for without a version
});
