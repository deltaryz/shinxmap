/* shinxmap: keeps one whole version of the site in this browser. Written by pwa.py from sw.template.js, do not edit.
   A version is stored under a name of its own and only used once every file has arrived with the right checksum, so a broken or mixed download never replaces one that works. shared/pwa.js decides when a new version takes over. */
'use strict';
const VERSION = '2.19.67', BUILD = '5745632ba741';
const PAGES = ['index.html', 'gen1/index.html', 'gen2/index.html'], PATIENCE = 3000;      // ms a page may take before the stored one is shown
const FILES = {
  'gen1/data/bj.json': 'bf1358acdfa76c61f7866a54939aa76febf0d6a5e88f2075c138636e67eb6857',
  'gen1/data/bj.json.gz': 'c98ec92ad45ab1b10b1b040b5d91d0b7f9343255294b94ba087316650a5bf429',
  'gen1/data/mon.json': 'c17f40722dff8315f57c29cea1a51b2baae298b3969500193e959fd9cfabbc99',
  'gen1/data/mon.json.gz': 'd2ee183bee04bf145de5ab1652fa846f61fe60a7b5e41aedc17bffb84d72c809',
  'gen1/data/names-rb.json': '6256156211d3322de475ca6d0e70a8ba5e75d42bd95e63e009cf2a1436adec08',
  'gen1/data/names-rb.json.gz': '1e685b0aafb243aa3e6aaed8bd02a8fdaaa712eb503532b733f7a07cb8877151',
  'gen1/data/names-y.json': '171e295ffab19144b34e7927705122390c6010d315973ce8ed4b332721be8f94',
  'gen1/data/names-y.json.gz': '96a492dc9bde7a04caf6669a8db2d1753ac4e54470c777402de9e7526cbe5d2a',
  'gen1/data/rb.json': '244b7c1abb85662ad651578894bc07c2f0f3f1c7f570b75eeac7badae4490f3a',
  'gen1/data/rb.json.gz': '972ae2d1ced68d716284a2421553add9cc7b53ae78012cc2da19915faba38c3e',
  'gen1/data/rg.json': 'd2dc4b1871ab820e616d1aa203187737ebad86a0e961cf1123c9a65e94e262e0',
  'gen1/data/rg.json.gz': 'a9a685d1deacca071d647ae4a928310e8888a872d46f75e72973e790dae66dfb',
  'gen1/data/spr-rb.json': '8df52d814de0515031b69d0c2eaa42b6adcb14b7cdd1f05d4fd10fdf5f340e55',
  'gen1/data/spr-rb.json.gz': '41e41ad421246db02ea48abb8436149e38f6076e1f8dea575baaeb88379fb5b4',
  'gen1/data/spr-rg.json': '44a809eedd869264b098a6c0cb02a2fd3130fa831374f10476e6200a34dbdbae',
  'gen1/data/spr-rg.json.gz': '494242a33686ea2eca5e4e659bf73ec83b5d2ca43447658daa4893c59137ab88',
  'gen1/data/spr-y.json': 'cbaea77080281f9ccad60b41523790ad669c411fc78865d209b1a4ae0038d8f1',
  'gen1/data/spr-y.json.gz': 'b7ca0d408356b91cd54c80e2c208e6174a32ad0d8db6c581542de71aa4ae7599',
  'gen1/data/tips.json': '44f1d0b5c597cc224f29b74f70e83d8c8dfadb730a4b431bef564a412c6132dc',
  'gen1/data/tips.json.gz': '63b6e5b20d45c47efce4102a3ebccd34533722b48757343c53f139a5cbe2f866',
  'gen1/data/y.json': 'c4306336816e199396af40d0f057453c991fbaf4bb98d95e0895aaabaad3db9d',
  'gen1/data/y.json.gz': 'bd49ebfe87366ff85b770b09fc2ea53fff903fb63bbe936f0cc13cc9704f7fd1',
  'gen1/data/yj.json': '2d50bb6bf794c190104cfc0a912c68b58f80223625010c38e146dfaa07d094b0',
  'gen1/data/yj.json.gz': 'fe8d57780d9870c9c3465c4a0373c4d163e12396550e93eb28ccc47f8e0b8630',
  'gen1/index.html': '6ee88b05401d725ae889b05bb592ccad88ce3fee64669ed05c291b4040dd75c4',
  'gen1/textfont-jp.png': '30f9a19256bef4d21277cff40d066f0107c613c12a9aa2739905706955189948',
  'gen1/textfont.png': 'cbf06268b45c35c10821820e043da5843e784d67adcc78a91fe6dabfa944428d',
  'gen2/data/ani-c.json': '9f33ac7f3ba7cbc5da985c6d4861b98b97a8b0445d12bdbe55bb7fded62693e2',
  'gen2/data/ani-c.json.gz': 'b6bb1b0c2d0ae36376d2f6948641e3700516bd1ae363439f0e4db1795837d6a7',
  'gen2/data/c.json': 'bbb6152a4dd203eb9b51387161ba1b65b2dca5d23e2897ffcc353b12be50e2a2',
  'gen2/data/c.json.gz': '4e2f9d54356037ea31e523f84e1f0ad5e28c330ebec870883574d6bb284249b2',
  'gen2/data/cj.json': '882158ff26f912daf102be2b4a4528ac0051db24bca47e259417cd3ba82a45a6',
  'gen2/data/cj.json.gz': '5d82e9b73b26bd0e8c895321c07d61ce50d068ff74f7eb8d4539a6281345f5a3',
  'gen2/data/gs.json': '615966afee1a68d1715e0192b4a79e91f83a53dee9e06ad1adeb820c3a8c1d48',
  'gen2/data/gs.json.gz': 'd49458a851e22876b13b44efdc76882a464343520a205af2ecab2d0090959ba3',
  'gen2/data/gsj.json': 'b3de4dc9d6009a4de29c54bf94634c8aca182cde5f80a4ec9e2f07e9e2688244',
  'gen2/data/gsj.json.gz': 'c96cd30c825e73b8ce23fc574521ad95711886127ed8aab3e5aac975c79b8e42',
  'gen2/data/mon.json': 'f1c5a8cdc7d570b9ac78184dbc1cde85fccfdd88bf0fc4ff78c905a035117301',
  'gen2/data/mon.json.gz': 'b50fc84c278557194cb7dd563063112f1e52f969a8130ca317c949bd403ae3fe',
  'gen2/data/names-c.json': '455631482e24d671083add889916669dfdc89df77e2a0234323f0408e992ad47',
  'gen2/data/names-c.json.gz': '1e691945f046fa6b68a4946941556f375d0679e534eb2a112f020185fabe2826',
  'gen2/data/names-gs.json': 'c270f7e3b2642da92fc87779620980d9a9918b7aef9fb39f2864cacd600f7226',
  'gen2/data/names-gs.json.gz': 'fe05ded3a648fc8a5e5837c550560d1d3685ca01ace9d208b1dc0e4a581ac09e',
  'gen2/data/spr-c.json': '3910f1f28188c0f7a6fe25a5805acf91fbd9768edfc5f35fa3eda18317bcf781',
  'gen2/data/spr-c.json.gz': 'e3eda9679b98b86677a9fda333966808744a1adeb08e751f1cf4fb2f1825f7d6',
  'gen2/data/spr-g.json': '18d503b5050c60df0f4685401221908ce31526d49b1e3971133165251f137acc',
  'gen2/data/spr-g.json.gz': 'e1c29693c00616ef89ddaf60485083700354d745a1f3f2a56e660093226f21de',
  'gen2/data/spr-s.json': 'f5966e81dd4b17a85dea16ad457a13ba3dd8ff1764a4099ac05c42ec4f40a05e',
  'gen2/data/spr-s.json.gz': 'eed9c03c4f79b3baa87259b0b60c57da536911b9a3fedf7c47d48b2d2842c38d',
  'gen2/data/tips.json': '43dd441278a78c6d44fb13686f5cfdb650ea0637d15e176a9b88ebbeb501e657',
  'gen2/data/tips.json.gz': '1b26eff64cf9c56fcd82782b913aeae65fce81578899a4b1650271f6f8b4249e',
  'gen2/index.html': '03be790a92400b6158ba59321aefbcc25943d27d42956da98f150973c4b90a73',
  'gen2/textfont-jp.png': '4d171a263aa70fc8f9ad4575bb81ae492cc757d0548d2e51d8e07214c000c46f',
  'gen2/textfont.png': '094f5d6cb33f0ea1dc32b9775da90195be3978ea40a13d096ede6b02bf11ebe0',
  'index.html': '8666c5c46cbac0507ce3d1250b49d9c523a89efb7c96742a1f3f5af84217620c',
  'manifest.json': 'd6bad71d0150dad29e5322c050e0ba8edc25fc75d4cf1a249db6bd7fc656cb20',
  'shared/anim.js': '7ea1f6433c5abed2c27c114f6c58fb4812a28114053ec090d3bc5c5e631d75a2',
  'shared/app.css': '55156921ad21e8489b0a717cbc3f52f6b8ad199177299593939899dde0240398',
  'shared/balls.js': '2aad8cfb7398cdc40915b627bc3dc716537a15bf9d282e2696adc6d7f3dc9b97',
  'shared/balls.json': 'b4a29c4b66c8eae4a936726c9b2b429623d1a22f991871097548b9f1febf92f6',
  'shared/balls.json.gz': '1b85591ef46dcf75a2b26525c162dd8f910fe489a57b6431d9e4e0764d6e3448',
  'shared/balls.png': '4d57765da7f290c63070abb61cc30779c948396f52e860c39912b76249845afe',
  'shared/comp.js': '7ce516027e6532bf9409d7a2cec5511fbd624d0244f805bd558a7d390fa73ea8',
  'shared/comp.json': '6c91345a48121d7ac91a0573137b9eac3f992ac733c2af8553455e62b0910c90',
  'shared/comp.json.gz': '168976d425de080833329266569c85790f6e2c9d70c117d7a654c29cf9665e29',
  'shared/credit.png': 'dabc64e205845e54b0710d8ef414284911fe10ab4f4bc52639a61fa5f9295aec',
  'shared/data.js': '1a7d9865be0ffeea705d0d5242c32b773dc192ea61d164e35069250b4a8bc87f',
  'shared/draw.js': 'a960dc6b725bdab1a8a394521de5bd363c087dcf7c31ac5155b0fb06d4b74fea',
  'shared/export.js': '830bf878f8bc13442985d5ce9c2f0225e254ac62bcb762b6e0fee8a511ea3f05',
  'shared/favicon-16.png': '036bbfc78ba1f86bd0c7719fb30ea8ab16841726fb2a868c1c31b5079b6ebf9d',
  'shared/favicon-32.png': 'a84e71ca47dea229931a4e9d12139e8b39916ac030232b7f08f6b32d879a1aba',
  'shared/fonts/grotesk.woff2': '348b9146ab97a1bb4782db7d261e425dec65f399c2d6071e4561cd0ab7cc98b0',
  'shared/fonts/inter.woff2': '16aad3a61d3b3e07f2fbe9c5800fc3c169abfacc181718abf95c4a42ec32ef07',
  'shared/fzstd.js': '23f92d7f8bb98fa85c398c698382ad00f1c1343ff8050af03ca49475ce36722e',
  'shared/icon-180d.png': '17a0968ad9a14b84e5707c5a942a283fd56f06dfd89eb359404bb7b8a1f098c5',
  'shared/icon-192.png': '246998a73a2708f121a8c701f455e6a23500dac9d1c1496023cfcd0919d8b8b3',
  'shared/icon-512.png': 'f82da75d2db61ebdc2d8884e75d403a63959b64022c76e1fb8e9cc655fb09776',
  'shared/icon-maskable-512.png': '52660c8e3c62c6998e73288c9d244760ae6aecf723adf3a5d76ca5b2bec59e4a',
  'shared/import.js': '107e56d366c38cff2191c98844174b39fe82853261affa50ee3b5c9b7b14f923',
  'shared/info.js': '63bde7777312ae7ae0e29b192c2959129a7c858efd82ef510e8f7c0e3b020eae',
  'shared/jp.json': '4c70b0b511bbf8788157f3f503719195b2005840d4c083dfbafd8453b46f6806',
  'shared/jp.json.gz': '67bdde5be046d76b0ef7115172511c7bb78d33930556f057a8dbf95d059d3f8d',
  'shared/main.js': '958fa518501cfa8a59e8ec37f0577f704edf75f229c882b669c3f5a5083af81c',
  'shared/mascot-4x.png': '5815616141c6c1566e7ffd6de3ab581adc04d2be2488e3a112a0f736bfc923ea',
  'shared/mech.js': '9f1d0405feb3df478a936efb5dab600ff42973647f22b51fc7db2a194ff00223',
  'shared/moves.js': '0a01b2b8f4388692b27ea74c8338be081a518b4e90d0f593d635021f2ef46fa4',
  'shared/nav.js': '0869140225acb974047f5784a38ffdefa4636b3f96790531a97788b5bdbda6a6',
  'shared/options.js': 'f34b251e12a9a07884ba691a9c78c059a6ef7e865d8a7a3b1d3c0acfa4fca680',
  'shared/pass.js': 'c0b70618d3d09e80043415ac520e2ac59f73c86c9eb8a3d6029a02729a5817ef',
  'shared/pwa.js': 'bfc522e2ebe9bb592c9fe10abcaf84f0a6e6f19c2c2b863eef54e72196bfa3fe',
  'shared/report.js': '0c9ff6eea66a1ee9a60b80b45daf19c821284d048a4abea86f49ae26c05404ce',
  'shared/sav.js': '7f197fa0fdec60b61a3926e5476aa41ce19e0ae860b658d7784d2112bc06b6cb',
  'shared/saves.json': 'c89968c7cb1f3ff3a711fd312221d1d367c61dbd391dda51734559986af24b21',
  'shared/saves.json.gz': '077c07a3b965dec0ef5df2e8cae7a7869e0e5afde2d36050f7e792fb81244ee7',
  'shared/sprites.js': '900f81e529315bcd79f4e1596bba22c3a14807eff84a091334b55ac6a6bc0d25',
  'shared/store.js': 'fa0de27c08328b8decc8a78a3eb765409a5694b41d62fb6161c14081720cbaf4',
  'shared/suicune-icon-2-4x.png': '60fbc7cc7eaf726a97df500fbdbdb28409db062f448ef3fe94deccd23d57d974',
  'shared/suicune-icon-4x.png': '3c27fbff844a60bc98a797bc06ef72b3cddad453b22f99395c514d1b2c873b35',
  'shared/title-20x.png': '3603136b0bf12886bb7cf04e797e331cb5edbbf44a787741c59c07838afc60e8',
  'shared/types.png': '088ac681d8711fb73e6270a159094562d2f060f69da8d25360e311170c2c9238',
  'shared/view.js': '44c5d868041430d4cfb159b0f052046950c4ec03335d1dc142428a19092ee591',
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
