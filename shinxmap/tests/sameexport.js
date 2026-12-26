// The exported image of a map is the same file in two builds: sameexport.js webkit|chromium OLD_SITE [NEW_SITE]. Eight maps with moving tiles per generation, while the open map runs in the new one.
// For a change that must leave the export alone, such as the moving tiles. OLD_SITE needs the same export.js and draw.js, or it compares those.
const L = require('./lib.js'), {ok} = L, crypto = require('crypto'), path = require('path'), [eng, old, now = path.join(__dirname, '../site')] = process.argv.slice(2);
const MAPS = {gen1: ['Route 20', 'Route 21', 'Pallet Town', 'Viridian Forest', 'Cerulean Gym', 'Vermilion Dock', 'Victory Road 1F', 'Indigo Plateau'], gen2: ['Route 41', 'Route 27', 'New Bark Town', 'Ilex Forest', 'Goldenrod City', 'Whirl Island B1F', 'Olivine Port', 'National Park']};
(async () => {
  for (const [gen, names] of Object.entries(MAPS)) {
    const r = {}; for (const [k, site] of [['old', old], ['new', now]]) {
      const s = await L.start(eng, false, 1, gen + '/index.html', 1, site, true), p = s.page; await p.waitForFunction(() => kanto.idle);
      r[k] = await p.evaluate(async names => { const out = {}; for (const n of names) { const m = G.list.find(q => q.n === n); if (!m) continue; kanto.open(m.id); await new Promise(f => setTimeout(f, 700)); const {blob} = await exportFile(cur), b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); out[n] = [btoa(s), !!local.mv, local.f]; } return out; }, names);
      r[k + 'Errors'] = s.errors; await s.end();
    }
    const l = Object.keys(r.new), sha = n => k => crypto.createHash('sha256').update(r[k][n][0]).digest('hex').slice(0, 12), bad = l.filter(n => r.old[n][0] !== r.new[n][0]);
    ok(l.length > 5 && !bad.length, `${gen}: ${l.length} exported images are the same file`, bad.length ? bad.map(n => [n, sha(n)('old'), sha(n)('new')]) : l.join(', ')); ok(l.some(n => r.new[n][1] && r.new[n][2] > 0), `${gen}: while the open map was running`, l.map(n => r.new[n][2]).join(' ')); ok(!r.newErrors.length, 'no script errors', r.newErrors.slice(0, 3));
  }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
