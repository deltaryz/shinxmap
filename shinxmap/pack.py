"""The gzip copies of the JSON in site/: the host sends files as they are, so the page fetches NAME.json.gz and unpacks it (readJson() in data.js).

    python3 pack.py            # write a NAME.json.gz beside every NAME.json in site/; build.py, save_build.py and comp_build.py do it for the files they write
    python3 pack.py check      # exit 1 when one is missing, left over, damaged or not the same as its JSON"""
import gzip, sys, zlib
from pathlib import Path

SITE = Path(__file__).resolve().parent / 'site'


def packed(b): return gzip.compress(b, 9, mtime=0)            # no time in it: the same JSON gives the same file


def pack(*paths):
    for p in paths:
        if p != SITE / 'manifest.json': p.with_name(p.name + '.gz').write_bytes(packed(p.read_bytes()))


def check(site=SITE):
    """What is wrong, as a list of lines"""
    bad = []
    for p in sorted(site.rglob('*.json')):
        if p == site / 'manifest.json': continue      # the browser reads that one itself
        z = p.with_name(p.name + '.gz'); name = z.relative_to(site)
        if not z.is_file(): bad.append(f'{name} is missing'); continue
        try: same = gzip.decompress(z.read_bytes()) == p.read_bytes()
        except (OSError, EOFError, zlib.error) as e: bad.append(f'{name} is damaged: {e}'); continue
        if not same: bad.append(f'{name} is not {p.name}')
    return bad + [f'{z.relative_to(site)} has no JSON' for z in sorted(site.rglob('*.gz')) if not z.with_suffix('').is_file()]


if __name__ == '__main__':
    if sys.argv[1:] == ['check']:
        bad = check(); print('\n'.join(bad) or 'every .gz matches its JSON'); sys.exit(bool(bad))
    pack(*SITE.rglob('*.json'))
