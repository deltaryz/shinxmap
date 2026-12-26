#!/usr/bin/env python3
"""Runs the emulator checks side by side: run.py JOBS OUTFOLDER [gen1|gen2] [game ...] [part ...], for example `run.py 3 /tmp/emu gen2 wild trainers`.
Longest parts first. One log per game and part; exit 1 when one differs."""
import subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
HERE = Path(__file__).resolve().parent; jobs, out = int(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); want = sys.argv[3:]
PARTS = {'gen1': 'trainers sight wild hidden rods items talk mons trades warps edges shops'.split(), 'gen2': 'trainers talk sight wild fish trees items hidden warps edges shops mons trades'.split()}
GAMES = {'gen1': ('red', 'blue', 'yellow'), 'gen2': ('gold', 'silver', 'crystal')}; ALL = {'gen1', 'gen2', *GAMES['gen1'], *GAMES['gen2'], *PARTS['gen1'], *PARTS['gen2']}
if set(want) - ALL: sys.exit(f'unknown: {sorted(set(want) - ALL)}')
pick = lambda x, l: not set(want) & set(l) or x in want
todo = [(g, v, p) for g in GAMES if pick(g, GAMES) for p in PARTS[g] if pick(p, PARTS['gen1'] + PARTS['gen2']) for v in GAMES[g] if pick(v, GAMES['gen1'] + GAMES['gen2'])]
for g, m in (('gen1', 'emu1'), ('gen2', 'emu2')):           # the first state of each game once, before several processes ask for it
    for v in {v for a, v, _ in todo if a == g}: subprocess.run([sys.executable, '-c', f'import sys; sys.path.insert(0, {str(HERE)!r}); import {m}; {m}.Emu({v!r})'], check=True, stdin=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def one(q):
    g, v, p = q; t = time.time(); f = out / f'{v}_{p}.txt'
    with open(f, 'w') as o: c = subprocess.run([sys.executable, '-u', str(HERE / f'{g}.py'), v, p], stdout=o, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL).returncode
    l = [x for x in f.read_text().splitlines() if x.startswith(v + ' {')]; print(f'{v:8}{p:10}{"ok" if c == 0 else "DIFFERENT" if l else "BROKEN":10}{time.time() - t:6.0f} s  {l[-1] if l else ""}', flush=True); return c
with ThreadPoolExecutor(jobs) as ex: r = list(ex.map(one, todo))
sys.exit(any(r))
