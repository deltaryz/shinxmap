"""What balls.js needs to know for "Show per-ball catch rates": site/shared/balls.json with its .gz, from the ROMs of all thirteen games.

    python3 -W ignore balls_build.py          # writes the file. Needs the ROMs of README.md, "Inputs for a data build"
    python3 -W ignore balls_build.py check    # writes nothing: exit 1 when the file is not the one of a new build

{hp: {1: [base HP by Pokedex number - 1], 2: ...}, all games of a generation agree; catch: {file: [base catch rate in the same order]}; heavy: {file of a game (FILE in store.js): {Pokedex number: what a Heavy Ball adds to the catch rate}}, only where it adds something;
 lv: {generation: {"number|levels|percent of a row": how often each level from the lowest to the highest comes, as shares}}, only where these are not all alike}. A row in the page is found by these three. Few rows share them and differ in their levels: theirs have the US file of the game and the numbers of all Pokemon of the table behind them, sorted, as in "21|13-17|34.8|rb.16.21.43". When that does not tell them apart either, the build stops.
Levels: the slots of the wild tables with their chances. Surfing in Gen 2 adds 0 to 4 levels, in 35, 30, 20, 10 and 5 percent of the battles (ChooseWildEncounter); the contest takes a random byte modulo the number of levels (ChooseWildEncounter_BugContest).
The Heavy Ball reads the weight as HeavyBallMultiplier does. The US Crystal takes the bank of the Pokedex entry from the species number without subtracting 1, so for numbers 64, 128 and 192 (Kadabra, Tauros, Sunflora) it reads other bytes than their weight.
Where that search for the end of a name leaves the ROM (LOST) it goes on in the memory of the screen, and what it finds there is no fixed number: no bonus is claimed. The Japanese Crystal has the code of the Japanese Gold and Silver, without this bug."""
import json, math, re, sys

import numpy as np

import build as B, extract, jp, jp2, pack
from gsc_extract import Gsc
from report_build import D1, DEX, SITE, agree, rom_of, table, word

G2 = {'gold': 'gs', 'silver': 'gs', 'crystal': 'c', 'gold-jp': 'gsj', 'silver-jp': 'gsj', 'crystal-jp': 'cj'}
US = {v: 'y' if v.startswith('yellow') else 'rb' for v in D1} | {v: 'c' if v.startswith('crystal') else 'gs' for v in G2}; LOST = []
far = lambda bank, a: bank * 0x4000 + a - 0x4000


def stats1(v, byte=1):
    rom = rom_of(v); s = table(rom, 150, 28); at = [s + i * 28 for i in range(150)]
    mew = [s + 150 * 28] if v.startswith('yellow') else [p for p in range(0x4000, 0x8000) if rom[p:p + 6] == bytes([151, 100, 100, 100, 100, 100])]; assert len(mew) == 1
    return [rom[p + byte] for p in at + mew]


def stats2(v, byte=1): rom = rom_of(v); s = table(rom, 251, 32); return [rom[s + i * 32 + byte] for i in range(251)]


def code(rom, start):
    """HeavyBallMultiplier: (its place in the ROM). It is the only code in bank 3 that begins like this"""
    l = [h.start() for h in re.finditer(start, rom[0xc000:0x10000], re.S)]; assert len(l) == 1, l; return 0xc000 + l[0]


def heavy(v):
    rom, out = rom_of(v), {}; crystal, japan = v == 'crystal', v.endswith('-jp')
    if crystal:
        p = code(rom, rb'\xfa..\x21..\x3d\x5f\x16\x00\x19\x19\x3e.\xcd'); t = far(rom[p + 13], word(rom, p + 4))
        q = code(rom, rb'\xe5\xd5\xfa..\x07\x07\xe6\x03\x21..\x16\x00\x5f\x19\x7e\xd1\xe1\xc9'); b = 0xc000 + word(rom, q + 10) - 0x4000; banks = rom[b:b + 4]
        entry = lambda n: far(banks[n >> 6], word(rom, t + (n - 1) * 2))      # n, not n - 1
    elif japan:
        p = code(rom, rb'\xfa..\x21..\xfe\x64\x38.\xd6\x63\x21..\x3d\x5f\x16\x00\x19\x19\x3e.\xcd'); one, two = word(rom, p + 4), word(rom, p + 13); k = rom[p + 22]
        entry = lambda n: far(k, word(rom, far(k, one if n < 100 else two) + ((n if n < 100 else n - 99) - 1) * 2))
    else:
        p = code(rom, rb'\xfa..\x3d\x21..\x5f\x16\x00\x19\x19\x07\x07\xe6\x03\xc6.\x57\x3e.\xcd'); k, t = rom[p + 17], far(rom[p + 20], word(rom, p + 5))
        entry = lambda n: far(k + (n - 1 >> 6), word(rom, t + (n - 1) * 2))
    for n in range(1, 252):
        a = entry(n); end = (a // 0x4000 + 1) * 0x4000
        while a < end and rom[a] != 0x50: a += 1
        if a >= end - 5: assert crystal and n in (64, 128, 192); LOST.append(n); continue
        a += 1
        if japan: w = rom[a + 2]
        else: h = word(rom, a + 2) >> 1; w = (h - (h >> 4) - (h >> 5) & 0xffff) >> 8      # pounds to kilograms
        add = -20 if w < 4 else next(q for top, q in ((8, 0), (12, 20), (16, 30), (255, 40)) if w < top)
        if add > 0: out[str(n)] = add
    return out


W, flat = B.W, lambda n: re.sub('[^A-Z]', '', n.upper().replace('\u2642', 'M').replace('\u2640', 'F')); NUM = {flat(n): i for i, n in enumerate(DEX[:151], 1)}
MORE = [p * 255 // 100 for p in (35, 65, 85, 95)] + [256]; MORE = [b - a for a, b in zip([0] + MORE, MORE)]      # `percent` is * $ff / 100


def note(into, dex, name, pct, by, table):
    lo, hi = min(by), max(by); l = [by.get(v, 0) for v in range(lo, hi + 1)]; k = math.gcd(*l); l = [v // k for v in l]
    if lo == hi: return
    had = into.setdefault(f'{dex}|{lo}-{hi}|{pct:g}', {}); table = '.'.join([US[name[0]], *map(str, sorted(table))]); assert had.setdefault(table, l) == l, (name, dex, lo, hi, pct, table)


def levels1(into, v):
    y = v.startswith('yellow'); land, rod = jp.wild(extract.SOURCES[v][0], y) if v in jp.VERS else B.WILD[v][:2]; s = '_b' if v == 'blue' else ''
    for ps, k in [(w.get(t + s) or [], {}) for w in land.values() for t in ('grass', 'water')] + [(ps, dict(yellow_sr=y)) for ps in rod.values()]:
        share = W._SLOT_WEIGHTS if len(ps) == 10 else W._SR_YELLOW_WEIGHTS if y and k and len(ps) == 4 else [1] * len(ps)      # as summarize_pairs()
        l = W.summarize_pairs(ps, **k); all = [NUM[flat(e['name'])] for e in l]
        for e in l:
            by = {}
            for (lv, n), q in zip(ps, share):
                if n == e['name']: by[lv] = by.get(lv, 0) + q
            note(into, NUM[flat(e['name'])], (v, e['name']), e['pct'], by, all)


def levels2(into, v):
    class Read(jp2.Build if v.endswith('-jp') else Gsc):
        def _sum(self, rows):
            rows = list(rows); out = super()._sum(rows); surf = len(rows) == 15; names = {self.species[s]: s for s, _, _ in rows}
            for name, pct, _, _ in out:
                by = {}
                for i, (s, lv, pc) in enumerate(rows):
                    if s == names[name]: by[lv] = by.get(lv, 0) + round(pc * 256) * (MORE[i % 5] if surf else 1)
                note(into, names[name], (v, name), round(pct / 5, 1) if surf else pct, by, names.values())
            return out
    g = Read(v); g.wild(); groups = {M['fish'] for M in g.maps.values() if M['fish']}
    for k in sorted(groups | {6, 7}): g.fish(k)
    p = g.sym['ContestMons']; q, all = p, []
    while g.rom[q] != 0xFF: all.append(g.rom[q + 1]); q += 4
    while g.rom[p] != 0xFF: pc, s, lo, hi = g.rom[p:p + 4]; n = hi - lo + 1; note(into, s, (v, 'contest'), pc, {lo + i: len(range(i, 256, n)) for i in range(n)}, all); p += 4


def levels():
    out = {'1': {}, '2': {}}; jp.ready(); jp2.ready()
    for v in D1: levels1(out['1'], v)
    for v in G2: levels2(out['2'], v)
    res = {}
    for g, rows in out.items():
        res[g] = {}
        for k, had in sorted(rows.items()):
            for table, l in had.items() if len({tuple(l) for l in had.values()}) > 1 else [(None, next(iter(had.values())))]:
                if len(set(l)) > 1: res[g][k + (f'|{table}' if table else '')] = l
    return res


def main(write):
    by = {}
    for v, f in G2.items(): q = heavy(v); assert by.setdefault(f, q) == q, v
    stat = lambda a, b, name: {'1': agree({v: stats1(v, a) for v in D1}, name), '2': agree({v: stats2(v, b) for v in G2}, name)}
    files1 = dict(zip(D1, ('rb', 'rb', 'y', 'rg', 'rg', 'bj', 'yj'))); catch = {}
    for files, stats, byte in ((files1, stats1, 8), (G2, stats2, 9)):
        for v, f in files.items(): q = stats(v, byte); assert catch.setdefault(f, q) == q, v
    d = {'hp': stat(1, 1, 'HP'), 'catch': catch, 'heavy': by, 'lv': levels()}; text = json.dumps(d, separators=(',', ':')); p = SITE / 'shared/balls.json'
    if write: p.write_text(text); pack.pack(p); print(len(text), 'bytes', {f: len(q) for f, q in by.items()}, {g: len(q) for g, q in d['lv'].items()}, 'leaves the ROM:', LOST); return 0
    same = p.is_file() and p.read_text() == text; print('balls.json', 'is' if same else 'is NOT', 'what the ROMs say'); return not same


if __name__ == '__main__': sys.exit(main(sys.argv[1:] != ['check']))
