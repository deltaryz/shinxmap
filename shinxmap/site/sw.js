/* shinxmap: keeps one whole version of the site in this browser. Written by pwa.py from sw.template.js, do not edit.
   A version is stored under a name of its own and only used once every file has arrived with the right checksum, so a broken or mixed download never replaces one that works. shared/pwa.js decides when a new version takes over. */
'use strict';
const VERSION = '2.17.18', BUILD = '7bb28cce014e';
const PAGES = ['index.html', 'gen1/index.html', 'gen2/index.html'], PATIENCE = 3000;      // ms a page may take before the stored one is shown
const FILES = {
  'gen1/data/bj.json': 'bf1358acdfa76c61f7866a54939aa76febf0d6a5e88f2075c138636e67eb6857',
  'gen1/data/bj.json.gz': 'c98ec92ad45ab1b10b1b040b5d91d0b7f9343255294b94ba087316650a5bf429',
  'gen1/data/rb.json': '8418ad0bc6e285286b66d321d6e1f041deb8c5b70c57e16265125985dab203ab',
  'gen1/data/rb.json.gz': 'ebfd60bc8533ff23bd6940ac56994401247c36e5ff29662d5316f9daf277dff2',
  'gen1/data/rg.json': 'd2dc4b1871ab820e616d1aa203187737ebad86a0e961cf1123c9a65e94e262e0',
  'gen1/data/rg.json.gz': 'a9a685d1deacca071d647ae4a928310e8888a872d46f75e72973e790dae66dfb',
  'gen1/data/tips.json': 'e1350f79ff770efb3e4508b7ea5210c02adbc0c311473f6e52f39b3d247faa41',
  'gen1/data/tips.json.gz': '3ac215df80d8e1a00027931cc56f59724478d9b641bccc295bed872bca3b4253',
  'gen1/data/y.json': '3e17196b1b0227b982f5efdc8d16da8932261d330347987733bc6df82ec2ce85',
  'gen1/data/y.json.gz': '062d5c9f9a73b85b58b68fe27e2639aaf6f83772d8c16e26feacb1c321eddd79',
  'gen1/data/yj.json': '2d50bb6bf794c190104cfc0a912c68b58f80223625010c38e146dfaa07d094b0',
  'gen1/data/yj.json.gz': 'fe8d57780d9870c9c3465c4a0373c4d163e12396550e93eb28ccc47f8e0b8630',
  'gen1/index.html': '6d00d71fbb47f1c9104639cad7fc5c75eedda2c5b5b035232e5e6270963f344e',
  'gen1/textfont.png': 'cbf06268b45c35c10821820e043da5843e784d67adcc78a91fe6dabfa944428d',
  'gen2/data/c.json': 'bbb6152a4dd203eb9b51387161ba1b65b2dca5d23e2897ffcc353b12be50e2a2',
  'gen2/data/c.json.gz': '4e2f9d54356037ea31e523f84e1f0ad5e28c330ebec870883574d6bb284249b2',
  'gen2/data/cj.json': '882158ff26f912daf102be2b4a4528ac0051db24bca47e259417cd3ba82a45a6',
  'gen2/data/cj.json.gz': '5d82e9b73b26bd0e8c895321c07d61ce50d068ff74f7eb8d4539a6281345f5a3',
  'gen2/data/gs.json': '615966afee1a68d1715e0192b4a79e91f83a53dee9e06ad1adeb820c3a8c1d48',
  'gen2/data/gs.json.gz': 'd49458a851e22876b13b44efdc76882a464343520a205af2ecab2d0090959ba3',
  'gen2/data/gsj.json': 'b3de4dc9d6009a4de29c54bf94634c8aca182cde5f80a4ec9e2f07e9e2688244',
  'gen2/data/gsj.json.gz': 'c96cd30c825e73b8ce23fc574521ad95711886127ed8aab3e5aac975c79b8e42',
  'gen2/data/tips.json': '9ffd590802578b2370d3fe089198b4456db75d32e991d573a715054d8fb8ff0d',
  'gen2/data/tips.json.gz': '4010de97f965e6647fab4a8e839458f3cea0b972def171a652773cfbb9a6cff6',
  'gen2/index.html': '91f5725279688f70617f88508159e177d7b187e024a1f5df4ec7b58c2e1ed90a',
  'gen2/textfont.png': '094f5d6cb33f0ea1dc32b9775da90195be3978ea40a13d096ede6b02bf11ebe0',
  'index.html': 'a8ce993821aef3e3e5b5e549a151405000139d182b4eac28fc6fdf0772563a80',
  'manifest.json': 'd6bad71d0150dad29e5322c050e0ba8edc25fc75d4cf1a249db6bd7fc656cb20',
  'shared/anim.js': 'b9c8c8f6091feb6d0ef5640e00843d60f6e1faca5b948b5eb5f410a75558ed97',
  'shared/app.css': '1bf5a07307525004fc879b0fe9715c96d7d54a3efec843dd6a41fd45af63f7f7',
  'shared/comp.js': 'c01baed3cf83bf598a7265265c29f612ad6a1838b120500602ba302d64799438',
  'shared/comp.json': '6c91345a48121d7ac91a0573137b9eac3f992ac733c2af8553455e62b0910c90',
  'shared/comp.json.gz': '168976d425de080833329266569c85790f6e2c9d70c117d7a654c29cf9665e29',
  'shared/credit.png': 'dabc64e205845e54b0710d8ef414284911fe10ab4f4bc52639a61fa5f9295aec',
  'shared/data.js': 'c9774110f1881c0984a1c6fc822041f3707c1e56e9f22a4462bd6864915213f0',
  'shared/draw.js': '4c6a00dcd246f27ac946d0e894e5ad237537595af365edf2ec48f68338ca4ee9',
  'shared/export.js': 'b4ab33dd4f32516885b9c9d87a5202176108efa9b9754c947ddaf8c452aa2a64',
  'shared/favicon-16.png': '036bbfc78ba1f86bd0c7719fb30ea8ab16841726fb2a868c1c31b5079b6ebf9d',
  'shared/favicon-32.png': 'a84e71ca47dea229931a4e9d12139e8b39916ac030232b7f08f6b32d879a1aba',
  'shared/fonts/grotesk.woff2': '348b9146ab97a1bb4782db7d261e425dec65f399c2d6071e4561cd0ab7cc98b0',
  'shared/fonts/inter.woff2': '16aad3a61d3b3e07f2fbe9c5800fc3c169abfacc181718abf95c4a42ec32ef07',
  'shared/fzstd.js': '23f92d7f8bb98fa85c398c698382ad00f1c1343ff8050af03ca49475ce36722e',
  'shared/icon-180d.png': '17a0968ad9a14b84e5707c5a942a283fd56f06dfd89eb359404bb7b8a1f098c5',
  'shared/icon-192.png': '246998a73a2708f121a8c701f455e6a23500dac9d1c1496023cfcd0919d8b8b3',
  'shared/icon-512.png': 'f82da75d2db61ebdc2d8884e75d403a63959b64022c76e1fb8e9cc655fb09776',
  'shared/icon-maskable-512.png': '52660c8e3c62c6998e73288c9d244760ae6aecf723adf3a5d76ca5b2bec59e4a',
  'shared/import.js': '90760e0bcebbe2b4df16fc75e8c26fe2c5e1fb402a5b1546453da50e714fd6c1',
  'shared/info.js': 'f9b02e39885946cb48b132fe2b5a81e274885be72cb01282fcee7a0fec9f7311',
  'shared/jp.json': '4c70b0b511bbf8788157f3f503719195b2005840d4c083dfbafd8453b46f6806',
  'shared/jp.json.gz': '67bdde5be046d76b0ef7115172511c7bb78d33930556f057a8dbf95d059d3f8d',
  'shared/main.js': 'dabfa962f489a29f44f66016253d148781d3749a71af7a60e22f981cb0b25542',
  'shared/mascot-4x.png': '5815616141c6c1566e7ffd6de3ab581adc04d2be2488e3a112a0f736bfc923ea',
  'shared/mech.js': '71d5bec22aba2a28c8ebe6c41e9a367668a1001429c4108143f580b78cda7f2f',
  'shared/nav.js': 'c5c26aac18fcbf0aa4e9f886560ff14608ffa4425a33be33228e9262fb83c151',
  'shared/options.js': '62b5c8c283c8d22b97a58ac174b2f938040ac689454a5f359408d99d62fde71f',
  'shared/pass.js': 'c0b70618d3d09e80043415ac520e2ac59f73c86c9eb8a3d6029a02729a5817ef',
  'shared/pwa.js': 'bfc522e2ebe9bb592c9fe10abcaf84f0a6e6f19c2c2b863eef54e72196bfa3fe',
  'shared/sav.js': 'c6705960668ba7cb33fa053b9e11f542225ffc2859790830722ad2cb6aed29fc',
  'shared/saves.json': '5ba35e1b866431ab00e62226e7049f00401ded9872c7c5787c3055cc941ad9e2',
  'shared/saves.json.gz': 'f11cca880837570656920462f949dbe5ba156c7a3679f5707ab88aa556bdba8b',
  'shared/store.js': 'c4b0a5e692e665d227352af0635ef133076cafb394acdac4311b2256007ab216',
  'shared/suicune-icon-2-4x.png': '60fbc7cc7eaf726a97df500fbdbdb28409db062f448ef3fe94deccd23d57d974',
  'shared/suicune-icon-4x.png': '3c27fbff844a60bc98a797bc06ef72b3cddad453b22f99395c514d1b2c873b35',
  'shared/title-20x.png': '3603136b0bf12886bb7cf04e797e331cb5edbbf44a787741c59c07838afc60e8',
  'shared/view.js': 'c0ae7c3517fd3b4bf3f21203f95fe64ecdb33381569537a54d0acde22378f3cf',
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
