// The exported image of a map has the same pixels in two builds: sameexport.js webkit|chromium OLD_SITE [NEW_SITE]. Eight maps with moving tiles per generation, while the open map runs in the new one.
// For a change that must leave the export alone, such as the moving tiles. OLD_SITE needs the same export.js and draw.js, or it compares those.
// In WebKit one and the same site gave two pictures of every map (2.19.58 against itself: all 16 differ, each side with the same hash every time; why is not known, perhaps the first session). So each build is asked twice, old new new old, and an image of the new one has to be one that the old one gave too.
const L = require('./lib.js'), {ok} = L, path = require('path'), [eng, old, now = path.join(__dirname, '../site')] = process.argv.slice(2);
const MAPS = {gen1: ['Route 20', 'Route 21', 'Pallet Town', 'Viridian Forest', 'Cerulean Gym', 'Vermilion Dock', 'Victory Road 1F', 'Indigo Plateau'], gen2: ['Route 41', 'Route 27', 'New Bark Town', 'Ilex Forest', 'Goldenrod City', 'Whirl Island B1F', 'Olivine Port', 'National Park']};
(async () => {
  for (const [gen, names] of Object.entries(MAPS)) {
    const r = {old: {}, new: {}, errors: []}; for (const [k, site] of [['old', old], ['new', now], ['new', now], ['old', old]]) {
      const s = await L.start(eng, false, 1, gen + '/index.html', 1, site, true), p = s.page; await p.waitForFunction(() => kanto.idle);
      const got = await p.evaluate(async names => { const out = {}; for (const n of names) { const m = G.list.find(q => q.n === n); if (!m) continue; kanto.open(m.id); await new Promise(f => setTimeout(f, 700)); const {blob} = await exportFile(cur), i = await createImageBitmap(blob), cv = new OffscreenCanvas(i.width, i.height), x = cv.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, rows = i.width * 4 * 64, l = []; for (let o = 0; o < d.length; o += rows) l.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', d.subarray(o, o + rows)))].slice(0, 6).map(q => q.toString(16).padStart(2, '0')).join('')); out[n] = [[i.width, ...l], !!local.mv, local.f]; } return out; }, names);
      for (const n in got) (r[k][n] = r[k][n] || []).push(got[n]); if (k === 'new') r.errors.push(...s.errors); await s.end();
    }
    /* where two of them differ: the width, or the bands of 64 rows. null: nowhere */
    const apart = (a, b) => a[0] !== b[0] || a.length !== b.length ? 'another size' : (l => l.length ? 'rows ' + l.map(i => (i - 1) * 64).join(' ') : null)(a.map((q, i) => q === b[i] ? 0 : i).filter(Boolean)), olds = n => (r.old[n] || []).map(q => q[0]);
    const l = Object.keys(r.new), bad = l.flatMap(n => r.new[n].filter(q => olds(n).every(o => apart(o, q[0]))).map(q => [n, ...olds(n).map(o => apart(o, q[0]))])), self = l.filter(n => olds(n).length > 1 && apart(...olds(n))).length;
    ok(l.length > 5 && !bad.length, `${gen}: ${l.length} exported images have the same pixels${self ? `, one of the two pictures the old site itself gives for ${self} of them` : ''}`, bad.length ? bad : l.join(', ')); ok(l.some(n => r.new[n].some(q => q[1] && q[2] > 0)), `${gen}: while the open map was running`, l.map(n => r.new[n].map(q => q[2]).join('/')).join(' ')); ok(!r.errors.length, 'no script errors', r.errors.slice(0, 3));
  }
  L.done();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
