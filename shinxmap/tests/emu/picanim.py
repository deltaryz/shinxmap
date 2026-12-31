#!/usr/bin/env python3
"""How long the running Crystal shows each frame of the animated front pictures: a wild battle with every Pokemon and all 26 Unown, the screen read in every sixtieth of a second and laid beside the frames anim_mon.py puts together from the ROM.
    picanim.py write [JOBS]     # anim_times.json for anim_mon.py; about ten minutes with 4 jobs
    picanim.py check [JOBS]     # the same, nothing written: exit 1 when a time or a picture differs
    picanim.py some 25 130.3 251      # prints single ones: number from 0, a letter behind the point; 251 is the Egg, on its own page about to hatch
Also exit 1 when the screen ever shows a picture that is none of the frames, or frames in another order than the script's."""
import json, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[2]), str(Path(__file__).resolve().parent)]
import numpy as np
import anim_mon as A
E = ROM = None


def begin():
    """a Mewtwo and battle scenes on"""
    global E, ROM, CMD
    from emu2 import Emu
    E = Emu('crystal'); ROM = A.Rom('crystal'); CMD = {n: i for i, n in enumerate(re.findall(r'^\s*const (\w+)_command', (A.B.ROOT / 'gsc/pokecrystal/macros/scripts/events.asm').read_text(), re.M))}
    for k, v in (('wCurPartyLevel', 100), ('wCurPartySpecies', 150), ('wMonType', 0)): E.put(k, v)
    script(CMD['givepoke'], 150, 100, 0, 0, CMD['end'])
    for i in range(500):
        if i % 6 == 0: E.pb.button('b', 3)
        E.tick()
    assert E.get('wPartyCount') == 1; E.put('wOptions', E.get('wOptions') & 0x78 | 1); E.put('wUnlockedUnowns', 15); E.now = {}
    def note(k): E.now.setdefault(k, []).append(E.t)
    for k in ('AnimateFrontpic', 'SetUpPokeAnim', 'PokeAnim_Finish'): E.hook(k, lambda k=k: note(k))
    E.letter = 0; E.hook('GetAnimatedFrontpic', lambda: E.put('wUnownLetter', E.letter) if E.letter else None); E.start = E.save()


def script(*b):
    for i, v in enumerate(b): E.M[0, 0x78 + i] = v
    E.put('wScriptBank', 0); E.put('wScriptPos', 0x78); E.put('wScriptPos', 0, 1); E.put('wScriptMode', 1); E.put('wScriptRunning', 255)


def same(a, c):
    """a: 0 to 3, c: colors of the screen. Each of the four stands for one color"""
    q = set(zip(a.ravel().tolist(), c.ravel().tolist())); return len(q) == len({x for x, _ in q}) == len({y for _, y in q})


def one(job):
    if E is None: begin()
    i, letter, level = job; n, t, cmd, frames = ROM.read(i, letter); x, y = A.START[n]; size = n * 8; E.load(E.start); E.now.clear(); E.t = 0; E.letter = letter + 1 if i == A.UNOWN else 0; egg = i == 251
    if egg:
        E.put('wPartySpecies', 253); E.put('wPartyMon1Species', 175); E.put('wPartyMon1Happiness', 1); E.put('wCurPartyMon', 0); E.put('wMonType', 0); E.put('wCurPartySpecies', 253); E.put('wMenuCursorY', 1); E.put('hSCX', 0); E.put('hSCY', 0)      # the bedroom is scrolled
        E.go('StatsScreenInit', 0x70)
    else: script(CMD['loadwildmon'], i + 1, level, CMD['startbattle'], CMD['end'])
    left = 0 if egg else 96; box = (slice(y * 8, y * 8 + size), slice(left + x * 8, left + x * 8 + size)); shots = {}
    while E.t < 1500:
        E.t += 1; E.pb.tick(1, True)
        if 'SetUpPokeAnim' in E.now or egg and E.t > 5: c = np.asarray(E.pb.screen.ndarray)[..., :3].astype(int); shots[E.t] = (c[..., 0] << 16 | c[..., 1] << 8 | c[..., 2])[box]
        if 'PokeAnim_Finish' in E.now and E.t > E.now['PokeAnim_Finish'][0] + 3: break
    else: return job, 'never ended', None
    pics = [A.whole(n, t)] + [A.whole(n, t, f) for f in frames]; pics = [p[:, ::-1] for p in pics] if egg else pics      # the page of a Pokemon shows it the other way round
    calls = E.now['SetUpPokeAnim']; play = calls[1 if egg else 2]; end = E.now['PokeAnim_Finish'][0]; order = [f for f, _ in A.runs(A.script(n, t, cmd, frames))]; seen = []; at = 0; names = {}
    first = calls[(2 if egg else 3)]                          # the first turn of the script is on the screen
    for s in sorted(shots):
        if s < first: continue
        key = shots[s].tobytes()
        if key not in names: names[key] = [k for k, p in enumerate(pics) if k in order + [0] and same(p, shots[s])]
        seen.append((s, names[key]))
    if any(not l for _, l in seen): return job, f'a picture that is no frame, {[s - first for s, l in seen if not l][:5]} after the start of {end - first}', None
    out = []; k = 0; ends = [*order, 0] if order[-1] else order
    for s, l in seen:                                        # along the script: the same picture under two numbers goes by the order
        if out and ends[k] in l: out[-1][1] += 1
        elif not out and ends[0] in l: out.append([ends[0], 1])
        elif out and k + 1 < len(ends) and ends[k + 1] in l: k += 1; out.append([ends[k], 1])
        else: return job, f'{l} after {out}, script {order}', None
    if k != len(ends) - 1: return job, f'ends at {k} of {ends}', None
    # the last: up to the turn in which the script is over
    total = end - first + 1; out[-1][1] = total - sum(d for _, d in out[:-1]); out = out[:len(order)]; return job, '', out


def main():
    what, *rest = sys.argv[1:]
    if what == 'some':
        for q in rest:
            i, l = (q.split('.') + ['0'])[:2]; job, bad, got = one((int(i), int(l), 20)); print(A.NAMES[int(i)], l, bad or got, 'script', A.runs(A.turns(ROM.read(int(i), int(l))[2])))
        return
    jobs = [(i, 0, 20) for i in range(252)] + [(A.UNOWN, l, 20) for l in range(1, 26)]; out, bad = {}, []
    with ProcessPoolExecutor(int(rest[0]) if rest else 4) as ex:
        for (i, l, _), why, got in ex.map(one, jobs, chunksize=4):
            if why: bad.append(f'{A.NAMES[i]} {l}: {why}'); print(bad[-1], flush=True)
            else: out[f'{i}.{l}' if i == A.UNOWN else str(i)] = [v for q in got for v in q]
    if what == 'write' and not bad: A.TIMES.write_text('{\n' + ',\n'.join(f'"{k}":{json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + '\n}\n')
    if what == 'check': old = json.loads(A.TIMES.read_text()); bad += [f'{k}: {old.get(k)} is now {v}' for k, v in out.items() if old.get(k) != v]
    print('\n'.join(bad)); print(len(out), 'measured,', len(bad), 'wrong'); sys.exit(bool(bad))


if __name__ == '__main__': main()
