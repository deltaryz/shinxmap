#!/usr/bin/env python3
"""The importer against real cartridges: every Gen 1 game and region, played in the emulator and saved by the game itself.
python3 -I tests/emu/jp_saves.py [part of a ROM name]      needs the ROMs (pokemon_*.gb, jp_src/roms/) and PyBoy; writes nothing into the project
1. A new game is played through its opening into the bedroom. Known values are put into its memory: flags, items, badges, Pokedex, team, box. Then START, SAVE, yes: the game writes the save, with its own checksum.
2. The save as it is, and the memory of that moment, go into every container the importer reads (tests/save_fixtures.js, tests/emu/jp_saves.js). What the importer says has to be what the memory holds.
   The addresses come from ram/wram.asm of the disassemblies and from sym/, not from sav.js.
3. The cartridge starts again with that save, and the box under CONTINUE opens the same game."""
import gzip, io, json, random, re, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parents[2]; ROOT = HERE.parent; sys.path[:0] = [str(ROOT / '.tools/pylib')]
from pyboy import PyBoy
JP = lambda n, r: ROOT / 'jp_src/roms' / f'Pocket Monsters - {n} (Japan){f" (Rev {r})" if r else ""} (SGB Enhanced).gb'
ROMS = [(v, f'{v} (US)', ROOT / f'pokemon_{v}.gb') for v in ('red', 'blue', 'yellow')] + [(v, f'{v} 1.{r}', JP(n, r)) for v, n, top in (('red-jp', 'Aka', 1), ('green', 'Midori', 1), ('blue-jp', 'Ao', 0), ('yellow-jp', 'Pikachu', 3)) for r in range(top + 1)]
FOLDER = {'red-jp': 'pokegreen', 'green': 'pokegreen', 'blue-jp': 'pokeblue', 'yellow-jp': 'pokeyellow-jp'}
N = dict(NAME_LENGTH=6, NUM_POKEMON=151, BAG_ITEM_CAPACITY=20, NUM_BADGES=8, SPRITE_SET_LENGTH=11, MAX_WARP_EVENTS=32, MAX_BG_EVENTS=16, MAX_OBJECT_EVENTS=16, PC_ITEM_CAPACITY=50, NUM_CITY_MAPS=11, MAX_HIDDEN_ITEMS=112, MAX_HIDDEN_COINS=16, NUM_EVENTS=2560, PARTY_LENGTH=6, WILDDATA_LENGTH=21)


def addresses(ver):
    """label -> address. The Japanese ones: ram/wram.asm added up from the flags of events, which the scripts in the ROM read at $D6C6"""
    if ver not in FOLDER:
        return {m[3]: int(m[2], 16) for m in (re.match(r'(\w\w):(\w{4}) (\w+)$', l.strip()) for l in gzip.open(HERE / 'sym' / f"{'yellow' if ver == 'yellow' else 'red'}.sym.gz", 'rt')) if m}
    t = (ROOT / 'jp_src' / FOLDER[ver] / 'ram/wram.asm').read_text(); t = t[t.index('wPokedexOwned::'):t.index('wSerialEnemyDataBlock::')] if 'wSerialEnemyDataBlock::' in t else t[t.index('wPokedexOwned::'):]
    at, out = 0, {}; num = lambda e: eval(re.sub(r'\$(\w+)', r'0x\1', e), {'__builtins__': {}}, N)
    for l in t.splitlines():
        l = l.split(';')[0].strip(); m = re.match(r'(\w+)::?\s*(.*)', l)
        if m: out[m[1]] = at; l = m[2].strip()
        if 'wEventFlags' in out and out['wEventFlags'] < at: break      # what follows is not needed
        if l == 'UNION': top = at; end = at; continue
        if l in ('NEXTU', 'ENDU'): end = max(end, at); at = top if l == 'NEXTU' else end; continue
        q = l.split(None, 1)
        if not q: continue
        at += {'db': 1, 'dw': 2}[q[0]] if len(q) == 1 else num(q[1]) if q[0] == 'ds' else (num(q[1]) + 7) // 8 if q[0] == 'flag_array' else 11 if q[0] == 'map_connection_struct' else sys.exit(f'{ver}: {l}')
    base = 0xD6C6 - out['wEventFlags']; out = {k: v + base for k, v in out.items()}; own = out['wPokedexOwned']
    out['wPartyCount'] = own - (8 + 6 * 44 + 12 * 6); out['wPlayerName'] = out['wPartyCount'] - 6; end = 0xD6C6 + 320
    return out | dict(time=end + (own + 0x702 - end))        # the play time: checked below against the clock the game itself moves


cart = lambda M: b''.join(bytes([*M[k, 0xA000:0xBFFF], M[k, 0xBFFF]]) for k in range(4))      # a slice up to $C000 is out of bounds for PyBoy


def play(ver, rom):
    old = ver in FOLDER; A = addresses(ver); pb = PyBoy(str(rom), window='null', sound_emulated=False, ram_file=io.BytesIO(bytes(0x8000)), log_level='CRITICAL', cgb=False); pb.set_emulation_speed(0); M = pb.memory
    at = lambda: (M[A['wXCoord']], M[A['wYCoord']]); x = (3, 6)      # where the game puts the player
    for i in range(150):
        for k in ('a', 'a', 'start', 'a', 'a'): pb.button(k, 6); pb.tick(16, False)
        if M[A['wCurMap']] != 38 or M[A['wPlayerName']] in (0, 0x50): continue      # B at the first menu goes back to the title
        for k in 'bbbb': pb.button(k, 6); pb.tick(16, False)
        for d in ('right', 'down'): pb.button(d, 16); pb.tick(36, False)
        if at() != x and M[A['wPlayerName']] not in (0, 0x50): break
    pos = [M[A['wCurMap']], M[A['wXCoord']], M[A['wYCoord']]]
    if tuple(pos[1:]) == x: pb.tick(1, True); pb.screen.image.save('/tmp/jp_saves.png')
    assert pos[0] == 38 and tuple(pos[1:]) != x, (ver, 'not in the bedroom, or cannot walk', pos, x)
    rnd = random.Random(str(rom.name)); fill = lambda l, n: [M.__setitem__(A[l] + i, rnd.randrange(256) & rnd.randrange(256)) for i in range(n)]
    keep = [M[A['wEventFlags'] + i] for i in range(320)]
    fill('wEventFlags', 320); fill('wToggleableObjectFlags' if 'wToggleableObjectFlags' in A else 'wMissableObjectFlags', 28); fill('wObtainedHiddenItemsFlags', 14); fill('wObtainedHiddenCoinsFlags', 2); fill('wCompletedInGameTradeFlags', 2)
    M[A['wEventFlags'] + (0x24F >> 3)] &= 0x7F               # EVENT_IN_SAFARI_ZONE: the game would be over at once
    M[A['wEventFlags'] + 4] |= 0x20                          # the Pokedex is there: the menu gets its line
    M[A['wObtainedBadges']] = 0b01011011; M[A['wNumHoFTeams']] = rnd.randrange(2); M[A['wPlayerStarter']] = 0x54 if ver.startswith('yellow') else rnd.choice([0xB0, 0xB1, 0x99])
    for i in range(19): o = rnd.randrange(256) & (127 if i == 18 else 255); M[A['wPokedexOwned'] + i] = o; M[A['wPokedexSeen'] + i] = o | rnd.randrange(256) & (127 if i == 18 else 255)
    n = 6 if old else 11; p = A['wPartyCount']; team = [0x54, 0x99, 0x24]; M[p] = 3
    for i, s in enumerate([*team, 255]): M[p + 1 + i] = s
    for i, s in enumerate(team):
        for j in range(44): M[p + 8 + 44 * i + j] = 0
        M[p + 8 + 44 * i] = s; M[p + 8 + 44 * i + 2] = 20; M[p + 8 + 44 * i + 33] = 12 + i; M[p + 8 + 44 * i + 35] = 30; M[p + 8 + 44 * i + 8] = 33; M[p + 8 + 44 * i + 29] = 20
        for k in (0, 1):
            for j in range(n): M[p + 272 + (k * 6 + i) * n + j] = 0x50 if j > 3 else 0x81 + i + j
    pb.tick(10, False)
    pb.button('start', 6); pb.tick(60, False)
    for _ in range(3): pb.button('up', 6); pb.tick(20, False)
    for _ in range(40):
        pb.button('a', 6); pb.tick(30, False); ram = cart(M); lo, hi = (0x2598, 0x3594) if old else (0x2598, 0x3523)
        if ram[lo] not in (0, 255) and ~sum(ram[lo:hi]) & 255 == ram[hi]: break
    else:
        pb.tick(1, True); pb.screen.image.save('/tmp/jp_saves.png'); sys.exit(f'{rom.name}: the game did not save, /tmp/jp_saves.png')
    pb.tick(200, False); ram = cart(M); w = bytes(M[0xC000:0xE000])
    bits = lambda l, n: [i for i in range(n) if M[A[l] + i // 8] >> i % 8 & 1]; own = [i + 1 for i in bits('wPokedexOwned', 151)]
    clock = A.get('wPlayTimeHours') or next((a for a in range(A['wEventFlags'] + 320, 0xDA80) if clocked(pb, a)), None)
    want = dict(id=M[A['wPlayerID']] * 256 + M[A['wPlayerID'] + 1], badges=5, own=own, seen=sorted(set(own) | {i + 1 for i in bits('wPokedexSeen', 151)}), pos=pos, hof=M[A['wNumHoFTeams']] > 0, start=M[A['wPlayerStarter']], name=[M[A['wPlayerName'] + i] for i in range(6)],
                e=bits('wEventFlags', 2560), o=bits('wToggleableObjectFlags' if 'wToggleableObjectFlags' in A else 'wMissableObjectFlags', 224), h=bits('wObtainedHiddenItemsFlags', 112), c=bits('wObtainedHiddenCoinsFlags', 16), n=bits('wCompletedInGameTradeFlags', 16), s=bits('wStatusFlags1', 64), ship=M[A['wSSAnne2FCurScript']], clock=clock)
    off = clock - A['wPlayerName'] if clock else None; want['time'] = [w[clock - 0xC000], w[clock - 0xC000 + 2]] if clock else None
    pb.stop(save=False); return ram, w, want


def clocked(pb, a):
    """hours, a mark, minutes, seconds, frames: the place where the frames and seconds move as a clock does"""
    M = pb.memory; q = M[a + 3], M[a + 4]
    if q[0] > 59 or q[1] > 59 or M[a + 2] > 59: return False
    pb.tick(30, False); r = M[a + 3], M[a + 4]; pb.tick(30, False); s = M[a + 3], M[a + 4]; f = lambda q: q[0] * 60 + q[1]
    return f(r) - f(q) in (29, 30, 31) and f(s) - f(r) in (29, 30, 31)


def again(rom, ram, ver):
    """the cartridge starts with the save and goes on in the bedroom"""
    A = addresses(ver); pb = PyBoy(str(rom), window='null', sound_emulated=False, ram_file=io.BytesIO(ram), log_level='CRITICAL', cgb=False); pb.set_emulation_speed(0); M = pb.memory
    go_on(pb, lambda: M[A['wCurMap']] == 38 and M[A['wObtainedBadges']] == 0b01011011); was = M[A['wXCoord']], M[A['wYCoord']]
    for d in ('right', 'left', 'down', 'up'):
        pb.button(d, 20); pb.tick(50, False)
        if (M[A['wXCoord']], M[A['wYCoord']]) != was: pb.stop(save=False); return True
    pb.stop(save=False); return False


def go_on(pb, loaded):
    """from the title through CONTINUE. The save is in memory as soon as the menu is up, two more presses start the game"""
    for i in range(200):
        pb.button('start' if i % 2 and i < 24 else 'a', 6); pb.tick(16, False)
        if loaded(): break
    for i in range(4): pb.button('a', 6); pb.tick(60, False)
    for i in range(8): pb.button('b', 4); pb.tick(30, False)


if __name__ == '__main__':
    bad = 0
    with tempfile.TemporaryDirectory() as tmp:
        for ver, name, rom in ROMS:
            if len(sys.argv) > 1 and sys.argv[1] not in name: continue
            if not rom.exists(): print('--', name, 'no ROM here'); continue
            ram, w, want = play(ver, rom); on = again(rom, ram, ver); f = Path(tmp)
            (f / 'ram').write_bytes(ram); (f / 'wram').write_bytes(w); (f / 'want.json').write_text(json.dumps(dict(want, ver=ver, title=rom.read_bytes()[0x134:0x144].decode('latin1'))))
            r = subprocess.run(['node', str(HERE / 'tests/emu/jp_saves.js'), tmp], capture_output=True, text=True); bad += r.returncode != 0 or not on
            print(f"{'ok  ' if not r.returncode and on else 'FAIL'} {name}: {r.stdout.strip()}{r.stderr[-600:]}{'' if on else ' the game does not continue with it'}", flush=True)
    sys.exit(bool(bad))
