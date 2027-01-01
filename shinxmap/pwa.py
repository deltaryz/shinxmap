"""Writes SITE/sw.js, the service worker that keeps the site for use without a network: sw.template.js with the version and the checksum of every file.

    python3 pwa.py SITE_DIR VERSION          # after the version was set in the pages and store.js, before SHA256SUMS. The same files give the same sw.js
    python3 pwa.py SITE_DIR VERSION check    # writes nothing, exit 1 when sw.js does not fit the files

Exit 1 also when a page, store.js or a picture of manifest.json does not fit. After any change to a file in SITE this has to run again: browsers refuse a version whose checksums are wrong."""
import hashlib, json, re, struct, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = re.compile(r'sw\.js|SHA256SUMS|screenshots/.*|shared/embed-.*|gen3/.*|(.*/)?\..*')      # not stored: itself, pictures only shops and link previews show, and Gen 3 as long as no page leads there: it needs a network
KINDS = ('html', 'js', 'css', 'json', 'gz', 'png', 'woff2')      # a file the host does not send would keep every version from arriving
PAGES = ('index.html', 'gen1/index.html', 'gen2/index.html', 'gen3/frlg/index.html')      # these have to be of one version


def worker(site, version, new={}):
    """new: {path: bytes} that are not written yet"""
    files = {p.relative_to(site).as_posix(): hashlib.sha256(new.get(p) or p.read_bytes()).hexdigest() for p in site.rglob('*') if p.is_file()}
    files = {f: files[f] for f in sorted(files) if not OUT.fullmatch(f) and f.rsplit('.', 1)[-1] in KINDS}; listing = '\n'.join(f"  '{f}': '{h}'," for f, h in files.items())
    text = (HERE / 'sw.template.js').read_text()
    for k, v in (('@VERSION@', version), ('@BUILD@', hashlib.sha256(listing.encode()).hexdigest()[:12]), ('@FILES@', listing)):
        assert text.count(k) == 1, k; text = text.replace(k, v)
    return text


def check(site, version):
    """What does not fit, as a list of lines. A picture that is not there yet starts with 'missing'"""
    bad = []
    for p in PAGES:
        t = (site / p).read_text(); v = set(re.findall(r'\?v=(\d+\.[\d.]+)', t))
        if v != {version}: bad.append(f'{p} asks for version {", ".join(sorted(v)) or "none"}, not {version}')
        for need in ('rel="manifest"', 'shared/pwa.js?v='):
            if need not in t: bad.append(f'{p} has no {need}')
    if f"const VERSION = '{version}'" not in (site / 'shared/store.js').read_text(): bad.append(f'store.js is not {version}')
    m = json.loads((site / 'manifest.json').read_text())
    for i in m['icons'] + m['screenshots']:
        f = site / i['src'].split('?')[0]
        if not f.is_file(): bad.append(f'missing: {i["src"]}, {i["sizes"]}'); continue
        size = '%dx%d' % struct.unpack('>II', f.read_bytes()[16:24])
        if size != i['sizes']: bad.append(f'{i["src"]} is {size}, manifest.json says {i["sizes"]}')
    return bad


if __name__ == '__main__':
    site, version = Path(sys.argv[1]).resolve(), sys.argv[2]; bad = check(site, version); text = worker(site, version)
    if sys.argv[3:] == ['check']:
        if not (site / 'sw.js').is_file() or (site / 'sw.js').read_text() != text: bad.append('sw.js does not fit the files: run pwa.py')
    elif all(b.startswith('missing') for b in bad): (site / 'sw.js').write_text(text); print(f'sw.js: {version}, {text.count(chr(10) + "  " + chr(39))} files')
    print('\n'.join(bad), end='\n' if bad else ''); sys.exit(any(not b.startswith('missing') for b in bad) or sys.argv[3:] == ['check'] and bool(bad))
