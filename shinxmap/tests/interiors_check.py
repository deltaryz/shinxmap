"""The places of the interiors: the files are up to date, a block moved by hand moves alone, and what cannot stand there stops the build.

    python3 tests/interiors_check.py        # about 20 seconds"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import interiors as I

bad = 0


def ok(c, what, more=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', what, more)


def gen1():
    l = I.layouts(); return next(l)[2]


now = {}
for p, d, l in I.layouts():
    now[p.stem] = l; ok(all(d.get(k) == v for k, v in l.result().items()), f'{p.name} holds the places worked out here', len(l.at) - len(l.out))
    left = [m['n'] for i, m in l.m.items() if i not in l.at]; ok(len(left) == (2 if l.gen == 1 else 4), '  only the rooms every Pokemon Center shares have none', left)
for a, b in (('rb', 'y'), ('gs', 'c')):
    ids = {now[a].key(i): i for i in now[a].m}; same = [i for i in now[b].at if i not in now[b].out and now[b].key(i) in ids]; moved = [now[b].m[i]['n'] for i in same if now[b].at[i] != now[a].at[ids[now[b].key(i)]]]
    ok(len(moved) < len(same) / 10, f'{b} keeps the places of {a}', f'{len(same) - len(moved)} of {len(same)}, not: {moved}')
    lone = {now[b].called(i) for i in now[b].singles() if i in same}; own = {f'{n} ({b})' for n in I.APART[now[b].gen]}; ok({now[b].called(i) for i in now[b].singles() if now[b].m[i]['n'] in moved} == own and own <= lone, f'  of those without a frame only the ones in APART stand elsewhere in {b}', sorted(own))
for n, l in now.items(): ok(all(l.at[i] == l.place[i] for i in l.at if i not in l.singles()), f'{n}: outdoor maps and framed blocks stand where they stood')
bad_places = I.faults(I.places()); ok(not bad_places, 'the interiors without a frame keep their padding, the room for their names and the limits of the map', bad_places[:5])
base = now['rb']; gym = base.by['Celadon Gym']; x, y = base.at[gym]
I.MOVE[1] = [('Celadon Gym', 'Celadon Gym', -1, 1)]; l = gen1(); ok(l.at[gym] == (x - 1, y + 1) and all(l.at[i] == q for i, q in base.at.items() if i != gym), 'a block moved by hand moves alone')
floors = [base.by[f'Rock Tunnel {f}'] for f in ('1F', 'B1F')]
I.MOVE[1] = [('Rock Tunnel B1F', 'Rock Tunnel B1F', 0, -5)]; l = gen1(); ok(all(l.at[i] == (base.at[i][0], base.at[i][1] - 5) for i in floors), 'all floors of a block move together')
for what, row in (('on top of another interior', ('Celadon Gym', 'Celadon Mart 1F', 0, 0)), ('on top of an outdoor map', ('Celadon Gym', 'Celadon City', 0, 0)), ('into the frame of another block', ('Celadon Hotel', 'Mt Moon B1F', 30, 5)), ('with a name no map has', ('Celadon Gim', 'Celadon City', 0, 0))):
    I.MOVE[1] = [row]
    try: gen1(); ok(False, f'{what}: the build stops')
    except SystemExit as e: ok(str(e).startswith('interiors.py: '), f'{what}: the build stops', str(e).splitlines()[0])
print('FAILED' if bad else 'all passed'); sys.exit(bad > 0)
