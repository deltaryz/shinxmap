#!/usr/bin/env python3
"""The importer against real cartridges, Gen 2: Gold and Silver of both regions (Japan: both revisions) and Crystal, played in the emulator and saved by the game itself. As jp_saves.py does it for Gen 1.
python3 -I tests/emu/jp_saves2.py [part of a ROM name]      needs the ROMs (gsc/pokemon_*.gbc, jp_src/roms/) and PyBoy; writes nothing into the project
1. A new game is played through its opening into the bedroom. Known values are put into its memory: flags, badges, Pokedex, team, roamers, trades. Then START, SAVE, yes: the game writes the save and its backup, with its own checksums.
2. The save as it is, and the memory of that moment, go into every container the importer reads (tests/save_fixtures.js, tests/emu/jp_saves.js). What the importer says has to be what the memory holds.
   The addresses come from the symbol files of the disassemblies, those of the Japanese Crystal from the code of its ROM (crystal_sym.py), not from sav.js.
3. The cartridge starts again with that save, and CONTINUE opens the same game."""
import gzip, io, json, random, re, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parents[2]; ROOT = HERE.parent; sys.path[:0] = [str(ROOT / '.tools/pylib')]
from pyboy import PyBoy
ROMS = [(v, f'{v} (US)', ROOT / f'gsc/pokemon_{v}.gbc') for v in ('gold', 'silver', 'crystal')] + [(f'{v}-jp', f'{v}-jp 1.{r}', ROOT / f'jp_src/roms/{v}-jp-1{r}.gbc') for v in ('gold', 'silver') for r in (0, 1)] + [('crystal-jp', 'crystal-jp', ROOT / 'jp_src/roms/crystal-jp.gbc')]


def addresses(ver, name):
    if ver == 'crystal-jp': sys.path[:0] = [str(HERE)]; from crystal_sym import memory; return memory()
    jp = ver.endswith('-jp'); f = ROOT / f"jp_src/pokesilver-symbols/poke{ver[:-3]}{'11' if name.endswith('1.1') else ''}.sym" if jp else HERE / f'sym/{ver}.sym.gz'; out = {}
    for l in (open(f) if jp else gzip.open(f, 'rt')):
        h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\w+)$', l.strip())
        if h: out.setdefault(h[3], int(h[2], 16))
    return out


SIZE = {'crystal-jp': 8}                                    # banks of cartridge memory: this one has 64 KB, the second half for the Mobile Adapter
cart = lambda M, n=4: b''.join(bytes([*M[k, 0xA000:0xBFFF], M[k, 0xBFFF]]) for k in range(n))
boot = lambda rom, ram: PyBoy(str(rom), window='null', sound_emulated=False, ram_file=io.BytesIO(ram), log_level='CRITICAL')


class Game:
    def __init__(s, ver, name, rom, ram): s.A = addresses(ver, name); s.pb = boot(rom, ram); s.pb.set_emulation_speed(0); s.M = s.pb.memory; s.ver = ver
    def key(s, k, wait=20, hold=4): s.pb.button(k, hold); s.pb.tick(wait, False)
    def at(s): a = s.A['wMapGroup']; return [s.M[1, a], s.M[1, a + 1], s.M[1, s.A['wXCoord']], s.M[1, s.A['wYCoord']]]
    def get(s, k, i=0): return s.M[1, s.A[k] + i]
    def put(s, k, v, i=0): s.M[1, s.A[k] + i] = v
    def fail(s, t): s.pb.tick(1, True); s.pb.screen.image.save('/tmp/jp_saves2.png'); sys.exit(f'{s.ver}: {t}, /tmp/jp_saves2.png')
    def walks(s):
        was = s.at()
        for d in ('left', 'right', 'down', 'up'):
            s.key(d, 50, 20)
            if s.at() != was: return True
        return False
    def saved(s):                                            # the mark on both ends and the sum the game writes last
        r, jp = cart(s.M), s.ver.endswith('-jp'); a, b, at = (0x2009, 0x2AE3, 0x2D0D) if s.ver == 'crystal-jp' else (0x2009, 0x2C8C, 0x2D0D) if jp else (0x2009, 0x2B83, 0x2D0D) if s.ver == 'crystal' else (0x2009, 0x2D69, 0x2D69)
        return r if r[0x2008] == 99 and sum(r[a:b]) & 0xFFFF == r[at] | r[at + 1] << 8 else None


def play(ver, name, rom):
    g = Game(ver, name, rom, bytes(0x2000 * SIZE.get(ver, 4))); A = g.A; rnd = random.Random(name)
    for i in range(1500):
        g.key('start' if i < 30 else 'a')
        if i > 40 and i % 9 == 0: g.key('down', 12)
        if i > 60 and i % 40 == 0 and g.at()[:2] == [24, 7] and g.get('wMapStatus') == 2:
            for _ in range(30): g.key('b')
            if g.walks(): break
    else: g.fail('no bedroom')
    fill = lambda k, n: [g.put(k, rnd.randrange(256) & rnd.randrange(256), i) for i in range(n)]
    pos = g.at(); n, m = (6, 6) if ver.endswith('-jp') else (11, 11); fill('wEventFlags', 250); g.put('wTradeFlags', rnd.randrange(64)); g.put('wJohtoBadges', 0b01011011); g.put('wJohtoBadges', 0b00100001, 1)
    g.put('wStatusFlags', g.get('wStatusFlags') & ~64 | rnd.randrange(2) << 6)
    for i in range(32): top = 7 if i == 31 else 255; o = rnd.randrange(256) & top; g.put('wPokedexCaught', o, i); g.put('wPokedexSeen', o | rnd.randrange(256) & top, i)
    team = [25, 155, 163]; g.put('wPartyCount', 3)
    for i, s in enumerate([*team, 255]): g.put('wPartyCount', s, 1 + i)
    for i, s in enumerate(team):
        for j in range(48): g.put('wPartyMons' if 'wPartyMons' in A else 'wPartyMon1', 0, 48 * i + j)
        p = lambda o, v: g.put('wPartyMons' if 'wPartyMons' in A else 'wPartyMon1', v, 48 * i + o); p(0, s); p(2, 33); p(23, 20); p(31, 12 + i); p(35, 30); p(37, 30)
        for k, w in (('wPartyMonOTs', n), ('wPartyMonNicknames', m)):
            for j in range(w): g.put(k, 0x50 if j > 3 else 0x81 + i + j, w * i + j)
    roam = []
    for i in range(2 if ver.startswith('crystal') else 3):
        a, b = rnd.choice([(10, 3), (2, 1), (10, 4), (5, 8)]); s = 243 + i; g.put(f'wRoamMon{i + 1}Species', s); g.put(f'wRoamMon{i + 1}Level', 40); g.put(f'wRoamMon{i + 1}MapGroup', a); g.put(f'wRoamMon{i + 1}MapNumber', b); roam.append([s, f'{a}.{b}'])
    g.pb.tick(10, False); g.key('start', 60)
    for _ in range(3): g.key('up', 20)
    for i in range(60):
        g.key('a', 30, 6)
        if g.saved() and i > 3: break
    else: g.fail('the game did not save')
    g.pb.tick(300, False); ram = g.saved() or g.fail('no save'); M = g.M; w = bytes([*M[0, 0xC000:0xCFFF], M[0, 0xCFFF]]) + bytes([M[1, 0xD000 + i] for i in range(0x1000)])
    bits = lambda k, n: [i for i in range(n) if g.get(k, i // 8) >> i % 8 & 1]; own = [i + 1 for i in bits('wPokedexCaught', 251)]
    want = dict(gen=2, id=g.get('wPlayerID') * 256 + g.get('wPlayerID', 1), badges=7, own=own, seen=sorted(set(own) | {i + 1 for i in bits('wPokedexSeen', 251)}), pos=[f'{pos[0]}.{pos[1]}', *g.at()[2:]], hof=bool(g.get('wStatusFlags') & 64), roam=roam, e=bits('wEventFlags', 2000), n=bits('wTradeFlags', 6), time=[g.get('wGameTimeHours') * 256 + g.get('wGameTimeHours', 1), g.get('wGameTimeMinutes')])
    ram = cart(M, SIZE.get(ver, 4)); g.pb.stop(save=False); return ram, w, want


def again(ver, name, rom, ram):
    """the cartridge starts with the save and goes on in the bedroom"""
    g = Game(ver, name, rom, ram)
    for i in range(300):
        g.key('start' if i % 2 and i < 24 else 'a')
        if g.at()[:2] == [24, 7] and g.get('wJohtoBadges') == 0b01011011 and g.get('wMapStatus') == 2: break
    for _ in range(12): g.key('b', 30)
    q = g.walks(); g.pb.stop(save=False); return q


if __name__ == '__main__':
    bad = 0
    with tempfile.TemporaryDirectory() as tmp:
        for ver, name, rom in ROMS:
            if len(sys.argv) > 1 and sys.argv[1] not in name: continue
            if not rom.exists(): print('--', name, 'no ROM here'); continue
            ram, w, want = play(ver, name, rom); on = again(ver, name, rom, ram); f = Path(tmp)
            (f / 'ram').write_bytes(ram[:0x8000]); (f / 'all').write_bytes(ram); (f / 'wram').write_bytes(w); (f / 'want.json').write_text(json.dumps(dict(want, ver=ver, title=rom.read_bytes()[0x134:0x144].decode('latin1'))))
            r = subprocess.run(['node', str(HERE / 'tests/emu/jp_saves.js'), tmp], capture_output=True, text=True); bad += r.returncode != 0 or not on
            print(f"{'ok  ' if not r.returncode and on else 'FAIL'} {name}: {r.stdout.strip()}{r.stderr[-600:]}{'' if on else ' the game does not continue with it'}", flush=True)
    sys.exit(bool(bad))
