// Copies of the site under other version numbers, each with its own sw.js. For pwa.js and pwa_sim.js.
const fs = require('fs'), os = require('os'), path = require('path'), {execFileSync} = require('child_process');
const SITE = process.env.SITE || path.join(__dirname, '../site'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-'));
exports.TMP = TMP; exports.FIRST = /const VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(SITE, 'shared/store.js'), 'utf8'))[1];
exports.PAGES = ['index.html', 'gen1/index.html', 'gen2/index.html'];
// what a release does (ship.sh): the version in the pages and store.js, then pwa.py. change: {file: text => text}
exports.copy = (version = exports.FIRST, change = {}) => {
  const d = path.join(TMP, `${version}-${Object.keys(change).length}`); if (fs.existsSync(d)) return d; fs.cpSync(SITE, d, {recursive: true});
  const edit = (f, how) => fs.writeFileSync(path.join(d, f), how(fs.readFileSync(path.join(d, f), 'utf8')));
  if (version !== exports.FIRST) for (const f of [...exports.PAGES, 'gen3/frlg/index.html', 'shared/store.js']) edit(f, t => t.replaceAll(exports.FIRST, version));
  for (const [f, how] of Object.entries(change)) edit(f, how);
  if (version !== exports.FIRST || Object.keys(change).length) execFileSync('python3', [path.join(__dirname, '../pwa.py'), d, version]); return d;
};
exports.gone = () => fs.rmSync(TMP, {recursive: true, force: true});
