"""What delta submitted in the gap editor (gaptool) into the tree: sprite_holes.json, the data files it concerns, sw.js, SHA256SUMS. Run before every preview; then commit what it changed.

    curl -fo export.json https://wendy.monster/game/gaptool/export
    python3 gaps_sync.py export.json            # the same export again changes nothing
    python3 gaps_sync.py export.json check      # writes nothing: exit 1 when something would change
      --gaptool DIR     where apply.py, gaplib.py and game/public/queue.json are. Else ../../gaptool beside the repo, then the copies in ../scratch_mock/gaps/in; it says which
      --client ID       the page is public: submissions from a browser not seen before stop the sync. This takes it in from now on. Can stand more than once
      --known           goes on without the submissions of such browsers
      --rom-numbers     also takes the frames whose number apply.py is not certain of, under the number the ROM has for the same pixels

Needs what sprites_build.py needs. Everything is worked out in memory and compared with delta's masks pixel by pixel, first as the page would clear them from the new files. Only then files are written, sprite_holes.json last: a run that was cut off is made good by the next one.
The newest submission of a picture counts, by its number in the export. sprite_gaps.json remembers when the applied ones were sent, so an older export takes nothing back, and a hash of the browsers they came from.
Left out and listed: frames with an uncertain number, letters of Unown but A (the page shows no others), what is older than what is applied."""
import argparse, contextlib, hashlib, io, json, os, re, sys, traceback
from collections import Counter, defaultdict
from pathlib import Path

import anim_mon as A, pack, pwa, sprites_build as B

HERE = Path(__file__).resolve().parent; SITE = B.SITE; HOLES = HERE / 'sprite_holes.json'; DONE = HERE / 'sprite_gaps.json'; SUMS = HERE / 'SHA256SUMS'
FILES = {**B.FILES1, **B.FILES2}; ANI = ('crystal', 'crystal-jp'); NAMES = [B.flat(n) for n in A.NAMES]
PLACES = (HERE.parent.parent / 'gaptool', HERE.parent / 'scratch_mock/gaps/in')


class Stop(Exception): pass


def need(ok, *why):
    if not ok: raise Stop(' '.join(map(str, why)))


def called(key): g, n, f = key; return f'{g} {n}' + (f', frame {f}' if f else '')


def newest(export, pics, L, done, clients, known):
    """{picture: its newest submission}, those older than what is applied, browsers to remember"""
    need(isinstance(export, dict) and export.get('app') == 'gaptool' and isinstance(export.get('submissions'), list), 'this is not an export of the gap editor'); subs = export['submissions']
    for s in subs:
        need(isinstance(s, dict) and all(isinstance(s.get(k), t) for k, t in (('seq', int), ('id', str), ('time', str), ('client', str), ('mask', str))), 'a submission without seq, id, time, client or mask:', str(s)[:120])
        need(re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z', s['time']), 'submission', s['seq'], 'has the time', s['time'][:40])
    need(len({s['seq'] for s in subs}) == len(subs), 'two submissions have the same number (seq)')
    short = lambda c: hashlib.sha256(c.encode()).hexdigest()[:16]; came = Counter(s['client'] for s in subs); had = set(done.get('clients', [])) | {short(c) for c in clients}
    need(set(clients) <= set(came), '--client: nothing in the export is from', *set(clients) - set(came))
    if not had and len(came) == 1: had = {short(c) for c in came}      # the first run
    new = [c for c in came if short(c) not in had]
    need(known or not new, 'submissions from a browser not seen before. Is it delta? Then run again with', *(f'--client {c} ({came[c]} submissions)' for c in new), 'or with --known to go on without')
    last, old = {}, []
    for s in sorted(subs, key=lambda s: s['seq']):
        if s['client'] in new: continue
        need(s['id'] in pics, 'submission', s['seq'], 'is of a picture', s['id'], 'that queue.json does not know: is the copy of the gap editor older than the export?')
        try: L.from_mask(s['mask'], pics[s['id']][0] * pics[s['id']][1])
        except (AssertionError, ValueError) as e: raise Stop('submission', s['seq'], 'of', s['id'], 'has a damaged mask:', e)
        last[s['id']] = s
    for i, s in [*last.items()]:
        if s['time'] < done.get('applied', {}).get(i, ''): old.append(i); del last[i]
    return last, old, sorted(had)


def real_numbers(d, Q):
    """apply.py works out the numbers of the Crystal frames, the ROM has them: the same pixels. Puts those of the ROM into the places -> {place as the ROM has it: number apply.py gave}, only the uncertain ones"""
    P = Q.Pictures(d); roms = {}; known = {}; unsure = {}
    for i, l in d['places'].items():
        for p in l:
            g, n, f = p[:3]
            if not f or '-' in n: continue
            if (g, n) not in known:
                rom = roms.get(g) or roms.setdefault(g, A.Rom(g)); q = rom.read(NAMES.index(n)); known[g, n] = {tuple(A.whole(q[0], q[1], q[3][k - 1]).ravel().tolist()): k for k in A.used(q)}
            k = known[g, n].get(tuple(P.square((g, n, f))[1])); need(k, called((g, n, f)), 'of queue.json is no frame of the ROM')
            need(k == f or not p[6], called((g, n, f)), 'is frame', k, 'in the ROM, and queue.json calls its number certain')
            if not p[6]: unsure[g, n, k] = f
            p[2] = k; p[6] = 1
    return unsure


def grounds(text, ani, L):
    """{(game, name, which frame): [the raw entry, width, pixels, what the page clears]}, the last three worked out when asked for"""
    out = {}
    for f, t in text.items():
        d = json.loads(t); first = next(iter(d['p'].values()))
        for g, set_ in d['p'].items():
            for i, p in (enumerate(set_) if isinstance(set_, list) else ((int(i), p) for i, p in set_.items())): out[g, d['n'][i], 0] = ('still', p)
        if f != 'spr-c' or not ani: continue
        a = json.loads(ani)
        for g, l in (('crystal', dict(enumerate(a['l']))), ('crystal-jp', {int(i): e for i, e in a['v']['crystal-jp'].items()})):
            for i, e in l.items():
                own = d['p'].get(g, {}); p = own[i] if isinstance(own, list) else own.get(str(i), first[i])
                for j in range(1, len(e['f']) + 1): out[g, d['n'][i], j] = ('frame', p[:3], e, j)
    return out


def drawn(q, L):
    """as drawPic() in sprites.js -> width, pixels, the cleared ones"""
    if q[0] == 'still': w, h, t, *more = q[1]; px = L.unpack(t, w * h); clear, keep, mask = (more + [[], [], None])[:3] if len(more) < 3 else more
    else:
        _, p, e, j = q; w, pics = L.frames(e, p); h, px = w, pics[j]; clear, keep, mask = (e.get(k, {}).get(str(j), v) for k, v in (('h', []), ('k', []), ('m', None)))
    return w, px, L.from_mask(mask, w * h) if mask else L.ground(w, h, px, clear, keep)


def same(a, b):
    """can they be told apart without drawing them"""
    return a == b if a[0] == 'still' else a[1] == b[1] and all(a[2][k] == b[2][k] for k in ('n', 'at', 't')) and a[2]['f'][a[3] - 1] == b[2]['f'][b[3] - 1] and all(a[2].get(k, {}).get(str(a[3])) == b[2].get(k, {}).get(str(b[3])) for k in 'hkm')


def merged(Q, d, before, last, skip):
    """sprite_holes.json with the submissions in it -> the new one, the places applied {(game, name, frame): picture}"""
    old = json.loads(json.dumps(before)); had = old.pop('masks', {}); places = {**d, 'places': {i: [p for p in l if tuple(p[:3]) not in skip] for i, l in d['places'].items()}}; full = Q.Pictures; Q.Pictures = lambda _: full(d)      # it asks for the places of a submission there, for all others here
    try: H, masks, report = Q.apply(places, old, list(last.values()))
    finally: Q.Pictures = full
    halt = [called(q[:3]) for q in report['others changed'] if q[3].startswith('stops')]; need(not halt, 'the new gaps of the still picture cannot be carried into', *halt)
    places = {(p['game'], p['name'], p['frame']): p['id'] for p in report['places']}; out = defaultdict(lambda: defaultdict(dict))
    for g, l in had.items():
        for n, m in l.items():
            for f, q in m.items():
                if (g, n, int(f)) not in places: out[g][n][f] = q
    for g, l in masks.items():
        for n, m in l.items(): out[g][n].update(m)
    order = lambda o: {k: order(o[k]) for k in sorted(o, key=lambda k: (k.isdigit() and int(k), k))} if isinstance(o, dict) else o; H.pop('masks', None); H = json.loads(json.dumps(H))
    if out: H['masks'] = order(json.loads(json.dumps(out)))
    return H, places


def write(new):
    """all or nothing: first beside the old ones, then over them"""
    was = {p: p.read_bytes() if p.is_file() else None for p in new}; parts = {p: p.with_name(f'.{p.name}.new') for p in new}; done = []
    try:
        for p, b in new.items(): parts[p].write_bytes(b)
        for p in new: done.append(p); os.replace(parts[p], p)
    except BaseException:
        for p in done:
            if was[p] is None: p.unlink(missing_ok=True)
            else: p.write_bytes(was[p])
        raise
    finally:
        for t in parts.values(): t.unlink(missing_ok=True)


def main():
    a = argparse.ArgumentParser(); a.add_argument('export'); a.add_argument('check', nargs='?', choices=['check']); a.add_argument('--gaptool'); a.add_argument('--client', action='append', default=[]); a.add_argument('--known', action='store_true'); a.add_argument('--rom-numbers', action='store_true'); a = a.parse_args()
    tool = Path(a.gaptool).resolve() if a.gaptool else next((p for p in PLACES if (p / 'apply.py').is_file()), None); need(tool and all((tool / f).is_file() for f in ('apply.py', 'gaplib.py', 'game/public/queue.json')), 'no apply.py, gaplib.py and game/public/queue.json in', tool or ' or '.join(map(str, PLACES))); print('gap editor:', tool)
    sys.path.insert(0, str(tool)); sys.dont_write_bytecode = True; import apply as Q, gaplib as L
    try: export = json.loads(Path(a.export).read_text())
    except (OSError, ValueError) as e: raise Stop('cannot read the export:', e)
    d = json.loads((tool / 'game/public/queue.json').read_text()); before = json.loads(HOLES.read_text()); done = json.loads(DONE.read_text()) if DONE.is_file() else {}
    last, older, clients = newest(export, d['pics'], L, done, a.client, a.known); unsure = real_numbers(d, Q); where = {tuple(p[:3]): i for i, l in d['places'].items() for p in l}
    skip = {k for k, i in where.items() if i in last and ('-' in k[1] or k in unsure and not a.rom_numbers)}; H, places = merged(Q, d, before, last, skip); again, _ = merged(Q, d, H, last, skip); need(again == H and Q.written(again) == Q.written(H), 'the result is another one when it is applied twice')
    part = lambda o, s: (o.get(s), o['keep'].get(s), {n: m['0'] for n, m in o.get('masks', {}).get(s, {}).items() if '0' in m}); moving = lambda o: [o.get('frames'), *(part(o, s) for s in ANI), *({n: {f: q for f, q in m.items() if f != '0'} for n, m in o.get('masks', {}).get(s, {}).items()} for s in ANI)]
    files = [f for f, sets in FILES.items() if any(part(H, s) != part(before, s) for s in sets)]; ani = moving(H) != moving(before)
    at = lambda f: SITE / f'gen{1 if f in B.FILES1 else 2}/data/{f}.json'; old = {f: at(f).read_text() for f in FILES}; oldani = A.OUT.read_text(); text, newani = dict(old), oldani; B.HOLES = H
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        if files: text.update({p.stem: t for p, t in B.build(files).items()})
        if ani: newani = A.build(text['spr-c'])

    # as the page clears them now, against what delta sent
    now, was = grounds(text, newani, L), grounds(old, oldani, L); roms = {g: A.Rom(g) for g in ANI}; no = {}
    def numbers(g, n):                                       # those the frames of an entry have in the ROM
        if (g, n) not in no: no[g, n] = A.used(roms[g].read(NAMES.index(n)))
        return no[g, n]
    P = Q.Pictures(d)
    for (g, n, f), i in places.items():
        q = now.get((g, n, f and numbers(g, n).index(f) + 1)); need(q, called((g, n, f)), 'is not in the new files'); w, px, clear = drawn(q, L); want = L.from_mask(last[i]['mask'], d['pics'][i][0] * d['pics'][i][1])
        if f: want = P.widen((g, n, f), want); need(px == P.square((g, n, f))[1], called((g, n, f)), 'has other pixels in the new files')
        need(clear == want, called((g, n, f)), 'would not look as delta sent it:', len(clear ^ want), 'pixels differ')
    changed = []
    for k, q in now.items():
        if same(was[k], q): continue
        _, p0, c0 = drawn(was[k], L); _, p1, c1 = drawn(q, L); need(p0 == p1, k, 'has other pixels than before: are the ROMs or the builders others?')
        if c0 != c1: key = (*k[:2], k[2] and numbers(*k[:2])[k[2] - 1]); changed.append((key, len(c1 - c0), len(c0 - c1)))

    new = {}
    for f in files: new[at(f)] = text[f].encode()
    if ani: new[A.OUT] = newani.encode()
    for p in [*new]: new[p.with_name(p.name + '.gz')] = pack.packed(new[p])
    new = {p: b for p, b in new.items() if not p.is_file() or p.read_bytes() != b}; data = [p.relative_to(SITE).as_posix() for p in new if p.suffix == '.json']
    version = re.search(r"const VERSION = '([\d.]+)'", (SITE / 'shared/store.js').read_text())[1]; bad = [b for b in pwa.check(SITE, version) if not b.startswith('missing')]; need(not bad, *bad); new[SITE / 'sw.js'] = pwa.worker(SITE, version, new).encode()
    l = sorted('./' + p.relative_to(SITE).as_posix() for p in SITE.rglob('*') if p.is_file() and not p.name.startswith('.compacted_')); new[SUMS] = ''.join(f'{hashlib.sha256(new.get(SITE / f) or (SITE / f).read_bytes()).hexdigest()}  {f}\n' for f in l).encode()
    applied = {**done.get('applied', {}), **{i: last[i]['time'] for i in places.values()}}; new[DONE] = (json.dumps({'clients': clients, 'applied': dict(sorted(applied.items()))}, indent=1) + '\n').encode()
    if H != before: new[HOLES] = Q.written(H).encode()
    new = {p: b for p, b in new.items() if not p.is_file() or p.read_bytes() != b}

    kinds = {(g, n, int(f)) for g, l in H.get('masks', {}).items() for n, m in l.items() for f in m}; print(f'{len(export["submissions"])} submissions, {len(last)} pictures, {len(places)} places applied, {len(kinds & set(places))} of them as masks; version {version}')
    say = lambda head, l: l and print(f'\n{head}: {len(l)}\n  ' + '\n  '.join(l)); diff = lambda k, x, y: called(k) + ': ' + ', '.join(f'{v} px {t}' for v, t in ((x, 'cleared'), (y, 'no longer clear')) if v)
    say('changed as submitted', [diff(*q) for q in changed if q[0] in places]); say('changed along with their still picture, not judged by delta yet', [diff(*q) for q in changed if q[0] not in places])
    say('LEFT OUT, the number of the frame is not certain', [f'{g} {n}, frame {unsure[g, n, f]}' + (': the ROM has these pixels as ' + (f'frame {f} too' if f == unsure[g, n, f] else f'FRAME {f}')) for g, n, f in sorted(skip) if (g, n, f) in unsure])
    say('LEFT OUT, not on the page', [called(k) for k in sorted(skip) if k not in unsure]); say('LEFT OUT, a newer one of the same picture is applied', [' and '.join(called(k) for k, v in where.items() if v == i) for i in older])
    names = [p.relative_to(HERE).as_posix() for p in new if p.suffix != '.gz']
    if not new: print('\nnothing to change'); return 0
    if a.check: print('\nwould write:', ', '.join(names)); return 1
    write(new); print('\nwritten:', ', '.join(names)); print('Commit these.' if data or HOLES in new else 'No picture has changed.'); return 0


if __name__ == '__main__':
    try: sys.exit(main())
    except Stop as e: sys.exit('STOPPED, nothing was written: ' + ' '.join(map(str, e.args)))
    except Exception as e: traceback.print_exc(); sys.exit(f'STOPPED, nothing was changed: {type(e).__name__}: {e}')
