#!/usr/bin/env python3
"""Japanese Red and Green: hidden things that share one flag, picked up in the running game. python3 -I tests/emu/jp_shared.py [red-jp|green]
Each is picked up alone, from the same save. Two that set the same bit are one thing to the game: who takes the first finds nothing at the second."""
import io, json, sys
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import jp_saves as S
ver = (sys.argv[1:] or ['red-jp'])[0]; rom = [r for v, _, r in S.ROMS if v == ver][-1]; A = S.addresses(ver); main = 0x259E - A['wPokedexOwned']
D = json.loads((S.HERE / 'site/gen1/data/rb.json').read_text())['maps']; NAME = {m['n']: (int(i), m) for i, m in D.items()}
ram, _, want = S.play(ver, rom); assert S.again(rom, ram, ver)
word = lambda d, a: d[a] | d[a + 1] << 8; x, y = want['pos'][1:]; W0 = word(ram, main + A['wCurrentTileBlockMapViewPointer']) - (4 + 7) - (y >> 1) * 10 - (x >> 1)      # where the game keeps the map


def start(m, x, y):
    """the same save, standing on another tile, nothing hidden taken"""
    d = bytearray(ram); put = lambda l, *v: d.__setitem__(slice(main + A[l], main + A[l] + len(v)), bytes(v)); i, q = NAME[m]; w = q['w']; p = W0 + w + 7 + (y >> 1) * (w + 6) + (x >> 1)
    put('wCurMap', i); put('wYCoord', y); put('wXCoord', x); put('wYBlockCoord', y & 1); put('wXBlockCoord', x & 1); put('wCurrentTileBlockMapViewPointer', p & 255, p >> 8); put('wPlayerCoins', 0, 0); put('wNumBagItems', 1); put('wBagItems', 69, 1, 255)
    put('wObtainedHiddenItemsFlags', *[0] * 14); put('wObtainedHiddenCoinsFlags', 0, 0); put('wFossilItem', 0); put('wLastMap', 0); put('wCurMapTileset', q['t'])
    put('wEventFlags', *[0] * 320); put('wStatusFlags1', 0); put('wDestinationMap', i)
    d[0x3594] = ~sum(d[0x2598:0x3594]) & 255; return bytes(d)


def take(m, x, y):
    for dx, dy, k in ((0, 1, 'up'), (0, -1, 'down'), (-1, 0, 'right'), (1, 0, 'left')):
        if x + dx < 0 or y + dy < 0: continue
        pb = S.PyBoy(str(rom), window='null', sound_emulated=False, ram_file=io.BytesIO(start(m, x + dx, y + dy)), log_level='CRITICAL', cgb=False); pb.set_emulation_speed(0); M = pb.memory
        look = lambda: (M[A['wPlayerCoins']] * 256 + M[A['wPlayerCoins'] + 1], [M[A['wBagItems'] + 2], M[A['wBagItems'] + 3]] if M[A['wNumBagItems']] > 1 else None, tuple(f'c{i}' for i in range(16) if M[A['wObtainedHiddenCoinsFlags'] + i // 8] >> i % 8 & 1) + tuple(f'h{i}' for i in range(256) if M[A['wObtainedHiddenItemsFlags'] + i // 8] >> i % 8 & 1 and (i < 112 or i > 247)))
        S.go_on(pb, lambda: M[A['wNumBagItems']] == 1 and M[A['wBagItems']] == 69 and (M.__setitem__(A['wCurMapTileset'], M[A['wCurMapTileset']] & 0x7F) or True))      # without that bit the game reads the header of the map anew
        for i in range(10): pb.button('b', 4); pb.tick(16, False)
        was = look(); there = (M[A['wCurMap']], M[A['wXCoord']], M[A['wYCoord']])
        if k != 'down': pb.button(k, 2); pb.tick(30, False)      # he faces down already: another press would be a step
        for _ in range(3): pb.button('a', 4); pb.tick(50, False)
        now = look(); pb.tick(1, True); pb.screen.image.save('/tmp/jp_shared.png'); pb.stop(save=False)
        if now != was: return f'{now[0]:x} coins' if now[0] else f'item {now[1][0]}', [f for f in now[2] if f not in was[2]]
    return None, there


if __name__ == '__main__':
    COINS = [(0, 8), (1, 16), (3, 11), (3, 14), (4, 12), (9, 12), (9, 15), (16, 14), (10, 16), (11, 7), (15, 8), (12, 15)]
    ITEMS = [('Rocket Hideout B3F', 27, 17), ('Route 13', 16, 13), ("Copycat's House 2F", 0, 6), ('Cerulean Cave 1F', 14, 11), ('Cerulean Cave B1F', 27, 3), ('Pok\u00e9mon Mansion B1F', 1, 9)]
    for a in (COINS, ITEMS):
        by = defaultdict(list)
        for q in a:
            m, x, y = ('Game Corner', *q) if len(q) == 2 else q; got, f = take(m, x, y); by[tuple(f)].append((m, x, y, got)); print(m, x, y, got, f, flush=True)
        two = {k: [q[:3] for q in v] for k, v in by.items() if len(v) > 1}; print('sharing:', two, flush=True)
        want = {('c4',): [(4, 12), (9, 12)], ('c6',): [(9, 15), (16, 14)], ('c9',): [(11, 7), (15, 8)]} if a is COINS else {('h255',): [q[1:] for q in ITEMS]}      # as the page has it: three choices of coins; six things on the last bit of the fossil's byte
        if {k: [q[1:] for q in v] for k, v in two.items()} != want: sys.exit('FAIL, the page has ' + str(want))
    print('PASS')
