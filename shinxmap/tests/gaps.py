"""gaps_sync.py on a copy of the tree: python3 tests/gaps.py EXPORT.json. Five minutes, no browser. Needs the ROMs; jsdom and @napi-rs/canvas on NODE_PATH for the pictures as the page draws them
An export twice, newer submissions as masks (made up: stills, frames, colored pixels), the older export again, the masks taken back, damaged and strange exports, a write that fails half way."""
import copy, hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

X = Path(__file__).resolve().parent.parent; EXPORT = json.loads(Path(sys.argv[1]).read_text()); T = Path(tempfile.mkdtemp()); S = T / 'shinxmap'; fails = 0
for p in X.parent.iterdir():
    if p.name != 'shinxmap' and not p.name.startswith(('core.', '.git')): (T / p.name).symlink_to(p)
shutil.copytree(X, S, ignore=shutil.ignore_patterns('__pycache__', 'shots', '.pw', '.compacted_*'))
sys.path[:0] = [str(X)]; import gaps_sync as Y
TOOL = next(p for p in Y.PLACES if (p / 'apply.py').is_file()); sys.path.insert(0, str(TOOL)); sys.dont_write_bytecode = True; import apply as Q, gaplib as L
D = json.loads((TOOL / 'game/public/queue.json').read_text()); P = Q.Pictures(D); AT = {k: q[0] for k, q in P.at.items()}


def ok(v, what, *more):
    global fails; fails += not v; print('ok  ' if v else 'FAIL', what, *(more if not v else ()), flush=True)


def tree(): return {p.relative_to(S).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in S.rglob('*') if p.is_file() and '__pycache__' not in p.parts}


def sync(e, *more, code=None):
    f = T / 'e.json'; f.write_text(e if isinstance(e, str) else json.dumps(e)); r = subprocess.run([sys.executable, *(['-c', code] if code else [S / 'gaps_sync.py']), f, '--gaptool', TOOL, *more], capture_output=True, text=True, cwd=S); return r.returncode, r.stdout + r.stderr


def run(*a): r = subprocess.run([sys.executable, *a], capture_output=True, text=True, cwd=S); return r.returncode == 0, (r.stdout + r.stderr)[-600:]


def add(e, key, mask, client=None, **more):
    e = copy.deepcopy(e); i = AT[key]; l = e['submissions']; w, h, _ = P.cut(i); k = max(s['seq'] for s in l) + 1
    l.append({'seq': k, 'id': i, 'v': 9, 'time': f'2030-01-01T00:{k // 60:02}:{k % 60:02}.000Z', 'uid': 'x', 'client': client or l[0]['client'], 'mask': L.to_mask(mask, w * h), **more}); return e


def ground(key): return L.ground(*P.cut(AT[key]))


# ---- twice ----
c, out = sync(EXPORT); ok(c == 0, 'the export goes in', out); one = tree(); c, out = sync(EXPORT); ok(c == 0 and 'nothing to change' in out and tree() == one, 'the same again: nothing to change, every file as it was', out)
ok(sync(EXPORT, 'check')[0] == 0, 'check: exit 0')
for a in (['sprites_build.py', 'check'], ['anim_mon.py', 'check'], ['pack.py', 'check']): ok(*run(*a[:1], *a[1:])[:1], ' '.join(a))

# ---- masks ----
colored = lambda key: min(k for k, v in enumerate(P.cut(AT[key])[2]) if v == 3); made = {}; e = EXPORT
def mask(key, m):
    global e; made[key] = m; e = add(e, key, m)
mask(('gold', 'yanma', 0), ground(('gold', 'yanma', 0)) | {colored(('gold', 'yanma', 0))})              # had seeds
mask(('red', 'mankey', 0), ground(('red', 'mankey', 0)) | {colored(('red', 'mankey', 0))})
mask(('crystal', 'psyduck', 0), ground(('crystal', 'psyduck', 0)) | {colored(('crystal', 'psyduck', 0))})      # its frames had its seeds
mask(('crystal', 'celebi', 7), ground(('crystal', 'celebi', 7)) | {colored(('crystal', 'celebi', 7))})
mask(('crystal', 'pikachu', 1), set(range(len(P.cut(AT['crystal', 'pikachu', 1])[2]))) - {colored(('crystal', 'pikachu', 1))})      # nearly all of it
for g in ('crystal', 'crystal-jp'): mask((g, 'jynx', 1), ground((g, 'jynx', 1)) | ({colored((g, 'jynx', 1))} if g == 'crystal' else set()))      # one in each game
mask(('crystal', 'geodude', 0), ground(('crystal', 'geodude', 0)))                                    # a newer one that takes its gap back: seeds, none
c, out = sync(e); two = tree(); ok(c == 0, 'made-up masks go in', out); H = json.loads((S / 'sprite_holes.json').read_text()); kept = {(g, n, int(f)) for g, l in H['masks'].items() for n, m in l.items() for f in m}
ok({k for k in made if k[1] not in ('geodude', 'jynx')} | {('crystal', 'jynx', 1)} <= kept and ('crystal', 'geodude', 0) not in kept and 'geodude' not in H['crystal'] and 'yanma' not in H['gold'], 'the newer submission of a picture counts, seeds give way to a mask', kept); ok({n.split('/')[-1] for n in two if two[n] != one.get(n) and n.endswith('.json')} == {'spr-rb.json', 'spr-g.json', 'spr-c.json', 'ani-c.json', 'sprite_holes.json', 'sprite_gaps.json'}, 'only the files concerned are written')
c, out = sync(e); ok(c == 0 and tree() == two, 'the same again with masks: nothing changes', out)
for a in (['sprites_build.py', 'check'], ['anim_mon.py', 'check'], ['pwa.py', 'site', Y.re.search(r"const VERSION = '([\d.]+)'", (S / 'site/shared/store.js').read_text())[1], 'check']): ok(run(*a)[0], ' '.join(a))
ok(all(hashlib.sha256((S / 'site' / f).read_bytes()).hexdigest() == h for h, f in (l.split('  ') for l in (S / 'SHA256SUMS').read_text().splitlines())), 'SHA256SUMS fits')
want = {}; last = {s['id']: s for s in e['submissions']}; ani = json.loads((S / 'site/gen2/data/ani-c.json').read_text()); spr = json.loads((S / 'site/gen2/data/spr-c.json').read_text())
for (g, n, f), i in AT.items():
    if i not in last or '-' in n or f and not P.at[g, n, f][4]: continue
    w, h, px = P.cut(i); m = L.from_mask(last[i]['mask'], w * h); at = 0
    if f:
        m = P.widen((g, n, f), m); w, px = P.square((g, n, f)); h = w; k = spr['n'].index(n); en = ani['v'].get(g, {}).get(str(k), ani['l'][k]); q = spr['p'][g]; p = q[k] if isinstance(q, list) else q.get(str(k), spr['p']['crystal'][k]); at = L.frames(en, p)[1].index(px, 1)
    want.setdefault(g, {}).setdefault(n, {})[at] = [w, h, ''.join('4' if k in m else str(v) for k, v in enumerate(px))]
(T / 'want.json').write_text(json.dumps(want)); r = subprocess.run(['node', S / 'tests/gaps_page.js', T / 'want.json'], capture_output=True, text=True, env={**os.environ, 'SITE': str(S / 'site')}); print(r.stdout[-5000:] if r.returncode else r.stdout.splitlines()[-2:]); ok(r.returncode == 0, 'the page clears in each picture and frame exactly what was submitted', r.stderr[-1500:])
c, out = sync(EXPORT); ok(c == 0 and tree() == two and 'a newer one of the same picture is applied' in out, 'the older export afterwards takes nothing back', out)

# ---- what has to stop ----
bad = json.loads(json.dumps(e)); bad['submissions'][5]['id'] = '000000000000'; cut = json.loads(json.dumps(e)); cut['submissions'][5]['mask'] = 'AAAA'; some = ('gold', 'pichu', 0); strange = add(e, some, ground(some) | {colored(some)}, client='stranger')
for name, x, say in (('not JSON', '{"app": "gaptool", "subm', 'cannot read'), ('another file', {'a': 1}, 'not an export'), ('an unknown picture', bad, 'does not know'), ('a mask of the wrong size', cut, 'damaged mask'), ('another browser', strange, '--client stranger')):
    c, out = sync(x); ok(c != 0 and 'STOPPED, nothing' in out and say in out and tree() == two, f'{name}: stops with a message, nothing is written', out[-500:])
c, out = sync(strange, '--known'); ok(c == 0 and tree() == two, '--known: without the submissions of the other browser', out)
half = add(e, some, ground(some) | {colored(some)}); c, out = sync(half, code="import os, sys\nreal = os.replace; n = [0]\ndef f(a, b):\n    n[0] += 1\n    if n[0] == 4: raise OSError('disk')\n    real(a, b)\nos.replace = f; sys.path.insert(0, '.'); import gaps_sync; gaps_sync.main()"); ok(c != 0 and 'disk' in out and tree() == two, 'a write that fails at the fourth file: all as before', out[-500:])

# ---- back ----
c, out = sync(add(add(e, ('crystal', 'celebi', 7), ground(('crystal', 'celebi', 7))), ('red', 'mankey', 0), ground(('red', 'mankey', 0)))); H = json.loads((S / 'sprite_holes.json').read_text()); ok(c == 0 and 'celebi' not in H['masks']['crystal'] and 'red' not in H['masks'], 'a mask taken back by a newer submission is gone', out)
shutil.rmtree(T); print('FAILED' if fails else 'all passed', fails or ''); sys.exit(bool(fails))
