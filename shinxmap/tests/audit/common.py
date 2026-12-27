"""Counting and reporting for the data audit: what was compared per game and kind, and every difference."""
import json
import re
from collections import Counter, OrderedDict
from pathlib import Path

HERE = Path(__file__).resolve().parents[2]
SITE = HERE / 'site'


def fold(s):
    """the same name in capitals, constants and the site's spelling"""
    s = str(s).replace('♂', ' m').replace('♀', ' f').replace('é', 'e')
    return re.sub('[^a-z0-9]', '', s.lower())


class Report:
    def __init__(self): self.n, self.bad, self.notes = OrderedDict(), [], []
    def ok(self, game, kind, n=1): self.n[game, kind] = self.n.get((game, kind), 0) + n
    def eq(self, game, kind, where, rom, site, n=1):
        """one comparison; n values in it"""
        self.ok(game, kind, n)
        if rom != site: self.bad.append((game, kind, where, rom, site)); return False
        return True
    def note(self, game, kind, text): self.notes.append((game, kind, text))
    def show(self, limit=12):
        games = list(OrderedDict.fromkeys(g for g, _ in self.n)); kinds = list(OrderedDict.fromkeys(k for _, k in self.n)); c = Counter((g, k) for g, k, *_ in self.bad)
        print(f"{'':34}" + ''.join(f'{g:>16}' for g in games))
        for k in kinds: print(f'{k:34}' + ''.join(f"{str(self.n.get((g, k), 0)) + (' / ' + str(c[g, k]) + ' bad' if c[g, k] else ''):>16}" for g in games))
        print(f"{'total':34}" + ''.join(f'{sum(v for (q, _), v in self.n.items() if q == g):>16}' for g in games))
        for (g, k), n in c.items():
            print(f'\n== {g}: {k}: {n} different')
            for q in [q for q in self.bad if q[:2] == (g, k)][:limit]: print('  ', q[2], '| ROM', q[3], '| site', q[4])
        for q in self.notes: print('note', *q)
        return len(self.bad)


def load(path): return json.loads((SITE / path).read_text())


# tables of the ROM nobody can use, so the page leaves them out (delta, 2.8.1). By hand, not from the build: tests/water_reach.py works them out by reach, tests/emu/rods.py asks the games
_1 = {'Route 4', 'Route 14', 'Route 16', 'Silph Co 1F'}; _2 = {'Goldenrod City', 'Route 14', 'Route 16', 'Route 18', 'Whirl Island SE'}; _hb = {'Route 45', 'Route 46'}; _gs = _2 | {'Cerulean City', 'National Park', 'National Park (Bug Contest)', 'Route 4'}
LEFT_OUT = {'red': {'fishing': _1 | {'Cerulean Cave 2F'}}, 'blue': {'fishing': _1 | {'Cerulean Cave 2F'}}, 'yellow': {'fishing': _1},
            'gold': {'fishing': _gs, 'rock smash': {'Slowpoke Well B1F'}, 'headbutt': _hb}, 'silver': {'fishing': _gs, 'rock smash': {'Slowpoke Well B1F'}, 'headbutt': _hb}, 'crystal': {'fishing': _2, 'rock smash': {'Slowpoke Well B1F'}, 'headbutt': _hb}}
