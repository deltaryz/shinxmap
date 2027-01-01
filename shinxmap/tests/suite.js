// Runs the browser tests in lanes: suite.js release | full | NAME... [lanes=2] [site=FOLDER]
// release: every feature once, WebKit on phone size, plus the page load on desktop. full: both engines, both sizes. NAME: that test in its release form.
// Tests run on a frozen copy of the site, so editing during a run does no harm. Each lane keeps one browser open. Writes last_run.txt.
const {spawn} = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const gens = (n, a = '') => ['gen1', 'gen2'].map(g => `${n} webkit phone ${g}${a}`);
const RELEASE = [...gens('zoom', ' 3'), 'history webkit phone', 'reach yellow webkit', 'reach gold webkit', 'reach crystal webkit', 'reach red webkit', 'gen2 webkit phone gold a', 'gen2 webkit phone crystal a', 'gen2 webkit phone gold b', 'gen2 webkit phone crystal b',
  'phone webkit', 'menu webkit phone', 'versions webkit phone', 'over webkit phone', 'arranged same webkit phone red', 'arranged same webkit phone crystal', 'region webkit phone', 'region webkit desktop', ...gens('more'), ...gens('import'), ...gens('toc'), ...gens('tracker'), 'status webkit gen1', 'status webkit gen2', ...gens('comp'), ...gens('fate'), ...gens('missed'), ...gens('trade'), ...gens('anim'), ...gens('entrance'), 'trainer webkit phone', ...gens('all'), ...gens('interiors'), ...gens('labels'), 'labels webkit phone gen3/frlg', ...gens('labelzoom'), 'labelzoom webkit phone gen3/frlg', ...gens('ported'), ...gens('export', ' quick'), 'roambtn webkit', 'roam webkit', 'headbutt webkit phone',
  'spot webkit', 'fit webkit', ...gens('zoomcost', ' all'), ...gens('changecost', ' all'), ...gens('menucost'), 'front webkit phone', 'fonts_first webkit phone', 'resize chromium desktop gen1', 'pwa webkit phone', 'first webkit', ...gens('packed'), 'size gen1/index.html', 'size gen2/index.html', 'desktop chromium', 'tips webkit phone', 'options webkit phone', 'options webkit desktop', ...gens('taps'), 'taps chromium desktop gen1', ...gens('taps_map'), 'taps_map webkit phone firered', 'taps_map chromium desktop gen1', 'tips chromium desktop', 'balls webkit phone', 'balls webkit desktop', 'balls worst webkit', 'balls_first webkit phone', 'balls_first webkit desktop', 'stuck webkit phone gen1', 'stuck webkit phone gen2', 'stuck webkit phone gen3/frlg', 'moves webkit', 'loop webkit phone', 'loop webkit desktop', 'haze webkit phone crystal', 'batch webkit phone red', 'batch webkit phone crystal', 'still webkit phone crystal', 'still webkit phone red', 'tiles webkit phone crystal', 'tiles webkit phone red', 'tiles webkit ipad gold', 'density webkit phone', 'density webkit ipad', 'density webkit desktop', 'ipadzoom webkit', 'jitter webkit phone crystal', 'jitter webkit phone red', 'pane_pics webkit phone gen1', 'pane_pics webkit phone gen2', 'pane_pics webkit desktop gen2', 'once webkit phone red', 'once webkit phone crystal', 'once webkit desktop crystal', 'dodge_page webkit phone red', 'dodge_page webkit phone crystal', 'dodge_page webkit phone firered', 'dodge_page webkit desktop red', 'ipad webkit gold', 'ipad webkit red'];
const ALONE = /^(ipad|tiles webkit ipad)\b/;                     // two large pages at once are more than most machines have room for: these run one by one when the lanes are empty
const swap = (l, a, b) => l.filter(q => a.test(q)).map(q => q.replace(a, b));
const FULL = [...new Set([...RELEASE, 'zoom webkit phone gen2 3 hd', 'zoom webkit desktop gen2 2', 'wide webkit gen1', 'wide webkit gen2', ...swap(RELEASE, /webkit phone(?=( gen\d)?( 3)?( (gold|crystal) [ab])?$)/, 'webkit desktop').map(q => q.replace(/ 3$/, '')),
  ...swap(RELEASE.filter(q => !/^size/.test(q)), /webkit/, 'chromium'), ...swap(RELEASE, /webkit phone/, 'chromium desktop').map(q => q.replace(/ 3$/, '')), 'desktop webkit', 'export webkit desktop gen1 quick', 'export webkit desktop gen2 quick', 'export chromium desktop gen1 quick', 'export chromium desktop gen2 quick', 'wide chromium gen1', 'wide chromium gen2'])];
const args = process.argv.slice(2), set = k => (args.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1), names = args.filter(a => !a.includes('='));
const all = names[0] === 'release' ? RELEASE : names[0] === 'full' ? FULL : names.flatMap(n => { const l = RELEASE.filter(q => q === n || q.split(' ')[0] === n); return l.length ? l : [n]; });
module.exports = {RELEASE, FULL};
if (require.main === module) (async () => {
  const pw = require('playwright');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'suite-')), site = path.join(tmp, 'site'), t0 = Date.now(), done = [], queue = all.filter(q => !ALONE.test(q)); let bad = 0;
  fs.cpSync(set('site') || path.join(__dirname, '../site'), site, {recursive: true});
  const lane = async () => {
    const open = {};                                                             // one browser per engine, started when needed
    for (let q; (q = queue.shift());) {
      const [name, ...rest] = q.split(' '), eng = rest.includes('chromium') ? 'chromium' : 'webkit', t = Date.now(); let out = '';
      if (!open[eng] || !open[eng].process() || open[eng].process().exitCode !== null) { for (const b of Object.values(open)) await b.close().catch(() => {}); for (const k in open) delete open[k]; open[eng] = await pw[eng].launchServer(); }
      const kid = spawn(process.execPath, [path.join(__dirname, name + '.js'), ...rest], {env: {...process.env, SITE: site, BROWSER_WS: open[eng].wsEndpoint()}});
      kid.stdout.on('data', d => out += d); kid.stderr.on('data', d => out += d); const stop = setTimeout(() => kid.kill('SIGKILL'), 400000), code = await new Promise(r => kid.on('close', r)); clearTimeout(stop);
      const n = k => out.split('\n').filter(l => l.startsWith(k)).length, line = `${name}.js ${rest.join(' ')} | exit ${code} | ${Math.round((Date.now() - t) / 1000)}s | pass ${n('PASS')} | fail ${n('FAIL')}`;
      done.push(line); console.log(line); if (code !== 0) { bad++; const l = out.split('\n').filter(l => l && !/^PASS|^Skipping/.test(l)), no = l.filter(l => /^FAIL/.test(l)); console.log([...no.slice(0, 20), ...no.length > 20 ? [`... and ${no.length - 20} more`] : [], ...l.filter(l => !/^FAIL/.test(l)).slice(-20)].map(l => '    ' + l.slice(0, 700)).join('\n')); await open[eng].close().catch(() => {}); delete open[eng]; }
    }
    for (const b of Object.values(open)) await b.close().catch(() => {});
  };
  await Promise.all(Array.from({length: +set('lanes') || 2}, lane)); queue.push(...all.filter(q => ALONE.test(q))); await lane(); fs.rmSync(tmp, {recursive: true, force: true});
  console.log(`${done.length} tests, ${bad} failed, ${((Date.now() - t0) / 60000).toFixed(1)} minutes`);
  if (!set('site')) {                                                            // a rerun of single tests replaces only their lines
    const f = path.join(__dirname, 'last_run.txt'), whole = names[0] === 'release' || names[0] === 'full', by = new Map((whole || !fs.existsSync(f) ? [] : fs.readFileSync(f, 'utf8').split('\n').filter(Boolean)).concat(done).map(l => [l.split(' | ')[0], l]));
    fs.writeFileSync(f, [...by.values()].sort().join('\n') + '\n');
  }
  process.exit(bad ? 1 : 0);
})();
