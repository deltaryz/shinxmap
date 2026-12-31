#!/usr/bin/env python3
"""The three fossils in the running game, and what the importer says of the save the game writes after each step.
fossils.py red|blue|yellow; exit 1 on a difference. Needs pyboy in ../.tools/pylib, the ROMs, sym/ and node. The saves are the emulator's own, nothing is written into the project.
The fossil lies in the bag or the PC, is tossed and sold (in vain), handed over, waited for, refused by a full team and box, received into the team and into the box."""
import json, re, subprocess, sys
from emu1 import Emu, HERE
ver = sys.argv[1]; E = Emu(ver); R, M = E.R, E.M; LOOP = E.adr('OverworldLoop')[1]; LAB = 170; bad = 0
T = json.loads((HERE / 'site/shared/saves.json').read_text())['y' if ver == 'yellow' else 'rb']['lab']; GAVE = int(T['gave'][1:])
def ok(c, what, more=''):
    global bad
    bad += not c; print('PASS' if c else 'FAIL', f'{ver}: {what}', '' if c else more, flush=True)
def flag(i, on=None):
    a = E.W['wEventFlags'] + i // 8
    if on is not None: M[a] = M[a] | 1 << i % 8 if on else M[a] & ~(1 << i % 8) & 255
    return M[a] >> i % 8 & 1
def items(w, l):
    for i, v in enumerate([len(l), *(b for q in l for b in (q, 1)), 255]): E.put(w, v, i)
has = lambda w, i: i in [E.get(w, 1 + 2 * k) for k in range(E.get(w))]
owned = lambda d: E.get('wPokedexOwned', (d - 1) // 8) >> (d - 1) % 8 & 1
def play(n, key='a'):
    for i in range(n):
        if i % 8 == 0: E.pb.button(key, 3)
        E.tick()
def run(n, regs={}, frames=60, each=None):
    """one routine with interrupts, which end every frame somewhere in the V-blank: so count on time, not on where it stands"""
    s = E.STUB; M[s] = 0x18; M[s + 1] = 0xFE; E.go(n, regs, s)
    for i in range(frames):
        if each: each(i)
        E.tick()
def talk(): M[E.W['hTextID']] = 1; E.go('DisplayTextID', {}, LOOP)
def told():
    """the game saves; the site's reader on its cartridge RAM -> the rows it ticks"""
    keep = E.save(); run('SaveGameData' if 'SaveGameData' in R.sym else 'SaveSAVtoSRAM')
    M[0] = 0x0A; M[0x6000] = 1; ram = b''.join(bytes([*M[k, 0xA000:0xBFFF], M[k, 0xBFFF]]) for k in range(4)); E.load(keep)
    js = f"require('{HERE}/site/shared/sav.js'); const r = shinxSave.read(new Uint8Array(require('fs').readFileSync(0)), ''), T = require('{HERE}/site/shared/saves.json').{'y' if ver == 'yellow' else 'rb'}; console.log(JSON.stringify(r.saves.length === 1 ? shinxSave.keys(r.saves[0], T).filter(k => /FOSSIL_ROOM/.test(k)) : [r.error]))"
    return json.loads(subprocess.run(['node', '-e', js], input=ram, capture_output=True, check=True).stdout)
for k, (got, item, mon, dex) in T['of'].items():
    who = k.split(':')[-1]; got = int(got[1:])
    def start(box=0, team=1, where='wNumBagItems'):
        E.enter(LAB, 5, 3)
        for i in (GAVE, GAVE + 1, GAVE + 2, *(int(q[0][1:]) for q in T['of'].values())): flag(i, False)
        E.put('wOptions', 0xC1); items('wNumBagItems', [4]); items('wNumBoxItems', [20]); items(where, [4, item]); flag(got, True)
        for i in range(team): E.put('wCurPartySpecies', R.dex.index(25)); E.put('wCurEnemyLevel', 9); E.put('wMonDataLocation', 0x80); run('AddPartyMon', frames=20)
        assert E.get('wPartyCount') == team; E.put('wBoxCount', box)
        for i in range(box): E.put('wBoxCount', R.dex.index(25), 1 + i)
        E.put('wBoxCount', 255, 1 + box)
    start(); ok(told() == [], f'{who}: fossil in the bag', told())
    for i in (item, 20):                                     # the Potion shows that the way to toss works
        items('wNumBagItems', [4, i]); E.put('wCurItem', i); E.put('wWhichPokemon', 1); E.put('wItemQuantity', 1); run('TossItem_', {'HL': E.W['wNumBagItems']}, 400, lambda j: j % 8 or E.pb.button('a', 3)); ok(has('wNumBagItems', i) == (i == item), f"{who}: {'the fossil cannot be tossed' if i == item else 'a Potion can'}")
    E.put('wCurItem', item); run('IsKeyItem_'); ok(E.get('wIsKeyItem') == 1, f'{who}: a key item, which no shop buys')
    start(where='wNumBoxItems'); ok(told() == [], f'{who}: fossil in the PC')
    for room, (team, box) in (('team', (1, 0)), ('box', (6, 3))):
        start(box, team); talk(); play(1500); ok(flag(GAVE) and not has('wNumBagItems', item) and M[E.W['wFossilItem']] == item and M[E.W['wFossilMon']] == mon, f'{who}: handed over'); ok(told() == [], f'{who}: at the lab', told())
        flag(GAVE + 1, False); ok(told() == [], f'{who}: ready at the lab', told()); talk()
        for i in range(2400):
            if i % 8 == 0: E.pb.button('b' if E.get('wPartyCount') > team or E.get('wBoxCount') > box and box else 'a', 3)
            E.tick()
        ok(not flag(GAVE) and owned(dex) and (E.get('wPartyCount') == 2 if room == 'team' else E.get('wBoxCount') == box + 1), f'{who}: received, into the {room}', (flag(GAVE), owned(dex), E.get('wPartyCount'), E.get('wBoxCount'))); ok(told() == [k], f'{who}: ticked after that', told())
    start(20, 6); talk(); play(1500); flag(GAVE + 1, False); talk(); play(1800); ok(flag(GAVE) and not owned(dex) and E.get('wBoxCount') == 20, f'{who}: team and box full, the lab keeps it'); ok(told() == [], f'{who}: and it is not ticked', told())
    M[E.W['wPokedexOwned'] + (dex - 1) // 8] |= 1 << (dex - 1) % 8; ok(told() == [], f'{who}: also when the species is caught already', told())
print(ver, bad, 'different'); sys.exit(bool(bad))
