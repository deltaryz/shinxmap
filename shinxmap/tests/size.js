// Acceptance 4. Bytes on disk, bytes fetched on first load, and packaging rules.
const L = require('./lib.js'), fs = require('fs'), path = require('path'), zlib = require('zlib');
(async () => {
  const at = process.argv[2] || 'gen1/index.html', s = await L.start('webkit', true, 3, at); await s.page.waitForTimeout(800);
  const root = path.join(__dirname, '../site'), files = fs.readdirSync(root, {recursive: true}).filter(f => fs.statSync(path.join(root, f)).isFile());
  const size = f => fs.statSync(path.join(root, f)).size, gz = b => zlib.gzipSync(b).length;
  const total = files.reduce((a, f) => a + size(f), 0), first = s.sent.reduce((a, x) => a + x[1], 0);
  const firstGz = [...new Set(s.sent.map(x => x[0].replace('/shinxmap/', '').replace(/(^|\/)$/, '$1index.html')))].reduce((a, f) => { const b = fs.readFileSync(path.join(root, f)); return a + (/\.(woff2|gz)$/.test(f) ? b.length : gz(b)); }, 0);
  console.log(files.map(f => `${size(f)} ${f}`).join('\n')); console.log(`total ${total} bytes; first load ${first} bytes, about ${firstGz} gzipped; the other version adds ${size(at === 'gen1/index.html' ? 'gen1/data/y.json.gz' : 'gen2/data/c.json.gz')}`);
  L.ok(!files.some(f => /\.(gb|gbc|sgb|sav|zip)$/i.test(f)), 'no ROM in site/');
  const logo = Buffer.from('ceed6666cc0d000b03730083000c000d', 'hex'); L.ok(!files.some(f => fs.readFileSync(path.join(root, f)).includes(logo)), 'no cartridge header bytes in any file');
  L.ok(!/(src|href)="\/|https?:\/\//.test(['index.html', 'gen1/index.html', 'gen2/index.html', ...files.filter(f => /shared.app.css|shared.(?!sav|fzstd)\w+.js$/.test(f))].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('').replace('<a href="https://github.com/deltaryz/shinxmap">', '').replace('<a href="https://deltaryz.com">', '').replace('<a href="https://bulbapedia.bulbagarden.net/wiki/Broken_hidden_items" target="_blank" rel="noopener"', '').replace(/<meta property="og:(url|image)" content="https:\/\/shinxmap\.net\/[\w.\/-]*(\?v=[\d.]+)?">/g, '')), 'relative URLs only, apart from the link preview, the two links of the front page and that of the broken hidden items'); L.ok(!s.external.length && !s.errors.length, 'no external requests or errors on load');
  await s.end(); L.done();
})().catch(e => { console.error(e); process.exit(1); });
