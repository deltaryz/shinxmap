"""Is site/ ready to publish? Checksums, version, links and icons, packaging, leftovers, the last browser runs, and nothing private from ../saves_ref.

    python3 -I tests/release_check.py        # prints no names or IDs"""
import hashlib, json, re, subprocess, sys
from pathlib import Path

X = Path(__file__).resolve().parent.parent; S = X / 'site'; W = X.parent; bad = 0


def ok(c, what, more=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', what, more)


sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
files = sorted(p for p in S.rglob('*') if p.is_file()); sums = dict(reversed(l.split('  ./')) for l in (X / 'SHA256SUMS').read_text().splitlines())
ok({str(p.relative_to(S)): sha(p) for p in files} == sums, 'SHA256SUMS is exactly site/', len(files))
sys.path.insert(0, str(X)); import pack; wrong = pack.check(S); ok(not wrong and len(list(S.rglob('*.json.gz'))) == 15, 'every .json.gz is its JSON', wrong or '')
import pwa; wrong = pwa.check(S, json.loads((X / 'build_report.json').read_text())['version']); ok(not wrong, 'pages, manifest.json and its pictures fit together', wrong or ''); ok((S / 'sw.js').is_file() and (S / 'sw.js').read_text() == pwa.worker(S, json.loads((X / 'build_report.json').read_text())['version']), 'sw.js fits the files (pwa.py)')
two = subprocess.run(['node', '-e', f'const {{clash}} = require({json.dumps(str(X / "tests/page.js"))}); console.log(JSON.stringify([...clash("gen1"), ...clash("gen2")]))'], capture_output=True, text=True, check=True).stdout.strip(); ok(two == '[]', 'no function is in two scripts of a page', two)
import tips; lack = [n for g in (1, 2) for n in tips.shown(g) if not json.loads((S / f'gen{g}/data/tips.json').read_text()).get(n)]; ok(not lack, 'every item and move name of the page has a tooltip', lack or '')
version = json.loads((X / 'build_report.json').read_text())['version']; pages = [S / 'index.html', S / 'gen1/index.html', S / 'gen2/index.html', S / 'gen3/frlg/index.html']
stamps = {v for p in pages for v in re.findall(r'\?v=(\d+\.[\d.]+)', p.read_text())} | set(re.findall(r"const VERSION = '([\d.]+)'", (S / 'shared/store.js').read_text())) | set(re.findall(r"^VERSION = '([\d.]+)'", (X / 'build.py').read_text(), re.M)) | set(re.findall(r'^# shinxmap ([\d.]+)', (X / 'README.md').read_text()))
ok(stamps == {version}, 'one version everywhere', version)
OUT = [f'<a href="{u}">' for u in ('https://github.com/deltaryz/shinxmap', 'https://deltaryz.com')]      # the line at the bottom of the front page: the only two links in the pages that leave the site. A third is written by info.js (BROKEN), size.js knows it
for p in pages:
    t = p.read_text()
    if p == pages[0]: ok(all(t.count(a) == 1 for a in OUT), 'index.html: source and deltaryz.com once each'); t = t.replace(OUT[0], '').replace(OUT[1], '')
    refs = [r.split('?')[0].split('#')[0] for r in re.findall(r'(?:href|src)="([^"]+)"', t)]
    ok(all(not re.match(r'\w+:|//|/', r) and ((p.parent / r).is_file() or (p.parent / r / 'index.html').is_file()) for r in refs if r), f'{p.relative_to(S)}: every link is relative and exists', len(refs))
    icons = re.findall(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>', t); ok(len(icons) == 3 and 'favicon-32.png' in icons[0] and 'favicon-16.png' in icons[1] and 'icon-180d.png' in icons[2], '  icons')
    live = W / 'releases/live' / p.relative_to(S)
    if live.exists(): meta = lambda t: re.findall(r'<meta (?:name="(?:description|twitter:\w+)"|property)[^>]*>', re.sub(r'\?v=[\d.]+', '', t).replace('Red, Green, Blue', 'Red, Blue')); ok(len(meta(t)) == 9 and meta(t) == meta(live.read_text()), '  same description and link preview as the live site')
    if live.exists(): bare = lambda l: [re.sub(r'\?v=[\d.]+', '', i) for i in l]; ok(bare(icons) == bare(re.findall(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>', live.read_text())), '  same icons as the live site')
for n in ('favicon-16.png', 'favicon-32.png', 'icon-180d.png', 'embed-256.png', 'mascot-4x.png', 'title-20x.png', 'suicune-icon-4x.png', 'suicune-icon-2-4x.png'):
    live = W / 'releases/live/shared' / n
    if live.exists(): ok(sha(live) == sha(S / 'shared' / n), f'{n} is the live one')
ok(not any(re.fullmatch(r'icon-180\w*\.png', p.name) and p.name != 'icon-180d.png' or p.name in ('icon-32.png', 'mascot-192.png', 'mascot-64.png', 'mascot.png', 'title.png', 'suicune-icon.png', 'suicune-icon-2.png') for p in files), 'images no page uses are gone')
ok({p.suffix for p in files} <= {'.html', '.js', '.css', '.json', '.png', '.woff2', '.gz'}, 'only web files, no ROM and no save')
ok(not [p for p in X.rglob('core.*')], 'no crash dumps')
last = [l.split(' | ') for l in (X / 'tests/last_run.txt').read_text().splitlines() if ' | ' in l]
want = json.loads(subprocess.run(['node', '-e', f'console.log(JSON.stringify(require({json.dumps(str(X / "tests/suite.js"))}).RELEASE))'], capture_output=True, text=True, check=True).stdout); ran = {l[0].replace('.js ', ' ') for l in last}
ok(set(want) <= ran and all(l[1] == 'exit 0' and l[4] == 'fail 0' and l[3] != 'pass 0' for l in last), 'every browser test of a release ran and passed', f'{len(last)} runs, {sum(int(l[3].split()[1]) for l in last)} assertions')

R = W / 'saves_ref'
if R.exists():
    mine = [p for p in R.iterdir() if p.is_file() and p.suffix != '.md']; every = [p for p in R.rglob('*') if p.is_file() and p.suffix != '.md']
    q = json.loads(subprocess.run(['node', str(X / 'tests/sav_dump.js'), *map(str, mine)], capture_output=True, text=True, check=True).stdout); saves = [s for r in q for s in r['saves']]
    ok(all(r['saves'] for r in q) and len(mine) >= 10, "delta's saves were read, so there is something to search for", len(mine))
    names = {s['name'] for s in saves}; ids = {s['id'] for s in saves}; hashes = {sha(p) for p in every}
    game = lambda v: bytes(0x80 + ord(c) - 65 if c.isupper() else 0xA0 + ord(c) - 97 for c in v if c.isalpha() and c.isascii())
    hits = []; seen = 0
    for p in X.rglob('*'):
        if not p.is_file(): continue
        d = p.read_bytes(); low = d.decode('latin1').lower(); seen += 1
        if sha(p) in hashes: hits.append((p.name, 'copy of a save'))
        if any(n.lower() in low or game(n) in d for n in names if len(n) > 2): hits.append((p.name, 'name'))
        if p.suffix not in ('.png', '.woff2', '.gz', '.pyc') and any(re.search(rf'(?<![\w.]){i}(?![\w.])', low) for i in ids): hits.append((p.name, 'ID'))
        if any(f.name.lower() in low for f in mine): hits.append((p.name, 'file name'))
    ok(all(len(n) > 2 for n in names) and not hits, f'nothing private in {seen} files', hits or '')
print('FAILED' if bad else 'all passed'); sys.exit(bad > 0)
