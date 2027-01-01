// What the page's own code clears in pictures and frames, against a list: node tests/gaps_page.js WANT.json. Called by tests/gaps.py. No browser; jsdom and @napi-rs/canvas on NODE_PATH, SITE=folder
// WANT: {game: {name: {"0": [width, height, pixels 0 to 3, 4 is clear], "1": ... by number in ani-c.json}}}
const path = require('path'), fs = require('fs'), {ok, done} = require('./lib_ok.js'), want = JSON.parse(fs.readFileSync(process.argv[2])); process.env.SITE = path.resolve(process.env.SITE || path.join(__dirname, '../site'));
(async () => {
  const wait = n => new Promise(f => setTimeout(f, n)); process.argv = [process.argv[0], 'prof.js', 'node', 'desktop', 'crystal', 'zoom', 'plain']; const p = await (await require('./prof.js').node()).open(async () => {}), run = p.evaluate;
  await run(() => { document.head.append = function (e) { if (e.tagName !== 'SCRIPT') return Node.prototype.appendChild.call(this, e); fetch(e.src).then(r => r.text()).then(t => { (0, eval)(t); e.onload(); }); }; });
  await run(() => {
    const real = drawPic; window.drawn = [];      // what show() and strip() in moves.js and monPic() ask for, as it comes out
    window.drawPic = (q, ink) => { const c = real(q, ['ffffff', 'aa0000', '00aa00', '000000']), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = ''; for (let k = 0; k < d.length; k += 4) s += !d[k + 3] ? 4 : d[k] > 250 ? 0 : d[k] > 100 ? 1 : d[k + 1] > 100 ? 2 : 3; drawn.push([q[2], s]); return real(q, ink); };
  });
  const gens = Object.keys(want).filter(g => g.startsWith('crystal')); let n = 0;      // the page of the other generation has the same drawPic(): those pictures go through it as they stand in the file
  for (const [g, names] of Object.entries(want)) if (!gens.includes(g)) { const gen = /^(red|blue|yellow|green)/.test(g) ? 1 : 2, files = fs.readdirSync(path.join(process.env.SITE, `gen${gen}/data`)).filter(f => /^spr-.*json$/.test(f)).map(f => JSON.parse(fs.readFileSync(path.join(process.env.SITE, `gen${gen}/data`, f)))), d = files.find(f => f.p[g]);
    for (const [name, l] of Object.entries(names)) { const i = d.n.indexOf(name), got = await run(q => { drawn = []; drawPic(q, ['ffffff', 'aa0000', '00aa00', '000000']); return drawn[0][1]; }, d.p[g][i]); n++; ok(got === l[0][2], `${g} ${name}`); } }
  for (const g of gens) {
    await run(g => setVersion(g), g); for (let i = 0; i < 500 && !await run(g => G.game === g && kanto.idle, g); i++) await wait(20); await run(() => askPics(G.game).then(() => askMoves()).then(() => { setOpt({loop: false, spr: true}); cur = G.list[0]; }));
    for (const [name, l] of Object.entries(want[g])) {
      const got = await run(async name => {
        drawnPics.clear(); drawn = []; const still = monPic(name), at = picSets[G.game].at.get(name), of = moves.framesOf(at), out = {still: drawn[0][1], strip: {}, show: {}}, sort = to => { for (const [px, s] of drawn) { const f = of.all.indexOf(px); if (f > 0) to[f] = s; } };
        drawn = []; of.drawn = null; moves.strip({of, name, ink: picInk(picSets[G.game], at), still, u: 1}, () => false); sort(out.strip);
        drawn = []; const e = document.createElement('span'); e.className = 'sp'; e.dataset.p = name; const i = document.createElement('img'); i.pic = still; e.append(i); $('info').append(e); moves.play(e, name, true); const p = moves.plays.find(p => p.id === name); if (p) { const end = performance.now() + 9000; while (moves.plays.includes(p) && performance.now() < end) await new Promise(f => setTimeout(f, 20)); } sort(out.show); e.remove(); return out;
      }, name);
      for (const [f, [, , s]] of Object.entries(l)) { n++; if (f === '0') ok(got.still === s, `${g} ${name}`); else ok(got.strip[f] === s && got.show[f] === s, `${g} ${name}, frame ${f} of ani-c.json: once (show) and without end (strip)`, [got.strip[f] === s, got.show[f] === s, Object.keys(got.show).join()]); }
    }
  }
  ok(n > 0, `${n} pictures`); done();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
