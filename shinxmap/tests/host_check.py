"""Does the host send the .gz copies as they are?   python3 tests/host_check.py [https://wendy.monster/shinxmap/]
Exit 1 when one is missing, changed, or sent with a Content-Encoding. The page works even then: it takes what the browser has unpacked, or the plain file."""
import sys, urllib.request
from pathlib import Path

S = Path(__file__).resolve().parent.parent / 'site'; url = (sys.argv[1:] or ['https://wendy.monster/shinxmap/'])[0].rstrip('/') + '/'; bad = 0
for p in sorted(S.rglob('*.json.gz')):
    f = p.relative_to(S).as_posix()
    try:
        with urllib.request.urlopen(urllib.request.Request(url + f + '?check', headers={'Accept-Encoding': 'gzip, deflate, br', 'User-Agent': 'curl/8'}), timeout=30) as r: enc, kind, got = r.headers.get('Content-Encoding'), r.headers.get('Content-Type'), r.read()
        good = got == p.read_bytes() and not enc; say = f'{len(got)} bytes, {"same" if got == p.read_bytes() else "NOT the same"}, Content-Type {kind}, Content-Encoding {enc or "none"}'
    except OSError as e: good, say = False, e
    bad += not good; print('PASS' if good else 'FAIL', f, say)
sys.exit(bad > 0)
