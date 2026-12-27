"""Does the host send every file as it is?   python3 tests/host_check.py [https://wendy.monster/shinxmap/]
Exit 1 when one of the files in sw.js is missing or changed on the way (minified, a script put in, an old copy), or a .gz is sent with a Content-Encoding. A browser then never stores that version: the page works, but only with a network."""
import hashlib, re, sys, urllib.request
from pathlib import Path

S = Path(__file__).resolve().parent.parent / 'site'; url = (sys.argv[1:] or ['https://wendy.monster/shinxmap/'])[0].rstrip('/') + '/'; bad = 0
worker = (S / 'sw.js').read_text(); files = dict(re.findall(r"^  '([^']+)': '(\w{64})',$", worker, re.M)); files['sw.js'] = hashlib.sha256(worker.encode()).hexdigest()
for f, want in files.items():
    try:
        with urllib.request.urlopen(urllib.request.Request(url + f + '?check', headers={'Accept-Encoding': 'gzip, deflate, br' if f.endswith('.gz') else 'identity', 'User-Agent': 'curl/8'}), timeout=30) as r: enc, kind, got = r.headers.get('Content-Encoding'), r.headers.get('Content-Type'), r.read()
        same = hashlib.sha256(got).hexdigest() == want; good = same and not enc; say = f'{len(got)} bytes, {"same" if same else "NOT the same"}, Content-Type {kind}, Content-Encoding {enc or "none"}'
    except OSError as e: good, say = False, e
    bad += not good; print('PASS' if good else 'FAIL', f, say)
sys.exit(bad > 0)
