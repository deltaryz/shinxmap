#!/usr/bin/env python3
"""Plays every Trainer Fly tile in PyBoy: fly_proof.py red|yellow SYMFILE WORKDIR. Needs pyboy; SYMFILE comes from building the decomp.
For each tile: load the map, step onto the tile, press Start on every frame of the step. Works = the menu opens on the tile, and the
trainer still walks up once the menu is closed (so he was already in sight). Trainers we call one tile short are run as a control."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from extract import A, Game, ROOT, OUTSIDE_TILESETS
from gen1_track import FACE, Keys, fly_tiles
from pyboy import PyBoy
ver, symf, work = sys.argv[1:4]; ONLY = sys.argv[4:]
S = {}
for l in open(symf):
    q = l.split()
    if len(q) == 2 and ':' in q[0]: b, a = q[0].split(':'); S[q[1]] = (int(b, 16), int(a, 16))
W = lambda n: S[n][1]
pb = PyBoy(str(ROOT / f'pokemon_{ver}.gb'), window='null', sound_emulated=False, cgb=False); pb.set_emulation_speed(0); M = pb.memory
seen = {'menu': None, 'engage': None}; goal = {}
def on_menu(_):
    if seen['menu'] is None: seen['menu'] = (M[W('wXCoord')], M[W('wYCoord')], seen['engage'] is not None)
def on_engage(_):
    if seen['engage'] is None: seen['engage'] = (M[W('wSpriteIndex')], M[W('wXCoord')], M[W('wYCoord')])
def on_load(_):
    if not goal: return
    x, y = goal['at']; p = W('wOverworldMap') + (goal['w'] + 6) * (1 + y // 2) + x // 2 + 1
    M[W('wCurrentTileBlockMapViewPointer')] = p & 255; M[W('wCurrentTileBlockMapViewPointer') + 1] = p >> 8; M[W('wYCoord')] = y; M[W('wXCoord')] = x
pb.hook_register(S['DisplayStartMenu'][0], W('DisplayStartMenu'), on_menu, None)
pb.hook_register(S['EngageMapTrainer'][0], W('EngageMapTrainer'), on_engage, None)
a = W('LoadDestinationWarpPosition')
while pb.memory[a] != 0xC9: a += 1
pb.hook_register(0, a, on_load, None)
base = Path(work) / f'{ver}_room.state'
if not base.exists():                                        # new game, default names, until the bedroom takes input
    for i in range(400):
        pb.button('start' if i < 40 else 'a', 4); pb.tick(20)
        if i > 60 and i % 5 == 0: pb.button('down', 4); pb.tick(12)
        if M[W('wCurMap')] == 38 and i > 260 and M[W('wJoyIgnore')] == 0:
            for _ in range(30): pb.button('b', 4); pb.tick(30)
            x = M[W('wXCoord')]; pb.button_press('right'); pb.tick(40); pb.button_release('right'); pb.tick(20)
            if M[W('wXCoord')] != x: break
    else: sys.exit('no bedroom')
    with open(base, 'wb') as f: pb.save_state(f)
def load(f):
    f.seek(0); pb.load_state(f)
import io
def enter(g, m, at, surf, beaten, up=0):
    """walk onto the stairs with their target changed"""
    goal.clear()
    with open(base, 'rb') as f: load(f)
    goal.update(at=(at[0], at[1] - up), w=g.maps[m]['hdr']['width_blocks']); wy, wx = M[W('wWarpEntries')], M[W('wWarpEntries') + 1]
    for k in beaten: M[W('wEventFlags') + k // 8] |= 1 << k % 8
    M[W('wWarpEntries') + 2] = 0; M[W('wWarpEntries') + 3] = m
    if g.const[m] == 'ROUTE_17': pb.button_press('b')           # the slope pulls you down unless a button is held
    for _ in range(60):
        x, y = M[W('wXCoord')], M[W('wYCoord')]
        if M[W('wCurMap')] == m: break
        d = 'up' if y > wy else 'down' if y < wy else 'left' if x > wx else 'right'
        pb.button_press(d); pb.tick(18); pb.button_release(d); pb.tick(2)
    for _ in range(150): M[W('wGrassRate')] = M[W('wWaterRate')] = 0; pb.tick(2)       # no wild battle while the map fades in
    goal.clear()
    if surf: M[W('wWalkBikeSurfState')] = 2
    M[W('wGrassRate')] = 0; M[W('wWaterRate')] = 0
    if ver == 'yellow' and 'wPikachuOverworldStateFlags' in S: pass
    if g.const[m] == 'ROUTE_17' and M[W('wYCoord')] != at[1] and up < 6: return enter(g, m, at, surf, beaten, up + 1)      # it still slides a little first
    assert (M[W('wCurMap')], M[W('wXCoord')], M[W('wYCoord')]) == (m, *at), (g.name(m), at, M[W('wCurMap')], M[W('wXCoord')], M[W('wYCoord')])
    f = io.BytesIO(); pb.save_state(f); return f
def step(f, way, tile, t):
    """walk one tile holding the direction, Start pressed t frames in (None: never); returns (menu, engage) and who comes after the menu closes"""
    load(f); seen.update(menu=None, engage=None); pb.button_release('b'); pb.button_press(way)
    for i in range(60):
        if t is not None and i == t: pb.button_press('start')
        if t is not None and i == t + 3: pb.button_release('start')
        if (M[W('wXCoord')], M[W('wYCoord')]) == tile: pb.button_release(way)
        pb.tick()
        if seen['menu'] or seen['engage']: break
    pb.button_release(way); pb.button_release('start'); menu, eng = seen['menu'], seen['engage']
    if menu and menu[:2] == tile and not eng:
        for i in range(40):
            pb.button_press('b'); pb.tick(10); hill = M[W('wCurMap')] == 28 and i > 3        # Route 17: keep B held or the slope takes over
            if not hill: pb.button_release('b'); pb.tick(2)
            if seen['engage']: break
        pb.button_release('b')
        return menu, None, seen['engage']
    return menu, eng, None
NAME = {(0, 1): 'down', (0, -1): 'up', (-1, 0): 'left', (1, 0): 'right'}; WAY = dict(S=(0, 1), N=(0, -1), W=(-1, 0), E=(1, 0))
g = Game(ver); K = Keys(g); bad = n = ctl = 0
for m in sorted(g.reached):
    yes, no = fly_tiles(g, m); objs = [o for o in g.maps[m]['objs'] if not o['flags'] & 0x80 and o['flags'] & 0x40]
    if not yes and not no or ONLY and g.name(m) not in ONLY: continue
    keys = K.trainers(m); facing = [t[3] for t in A.get_trainers_for_map(g.rom, m, cfg=g.cfg)]
    todo = [(i, p, WAY[d], o, True) for i, p, d, o in yes]
    for i, s, why in no:
        if why in ('sight is one tile short', 'faces down'):       # control: the last tile he sees, stepped onto from outside
            fx, fy = FACE[facing[i - 1]]; o = objs[i - 1]; todo.append((i, (o['x'] + fx * s, o['y'] + fy * s), (-fx, -fy), [], False))
    for i, tile, (dx, dy), others, want in todo:
        at = (tile[0] - dx, tile[1] - dy); surf = g.cell(m, *at) == 0x14 or g.cell(m, *tile) == 0x14
        if not want and not (0 <= at[0] < g.maps[m]['w'] and 0 <= at[1] < g.maps[m]['h'] and all(g.cell(m, *q) in g.walkable(m) or g.cell(m, *q) == 0x14 for q in (at, tile)) and not any((z['x'], z['y']) in (at, tile) for z in g.maps[m]['objs'])): continue
        beat = [int(k[1:]) for j, k in enumerate(keys, 1) if j in others or not want and j != i and k[0] == 'e']
        f = enter(g, m, at, surf, beat); way = NAME[dx, dy]
        plain = step(f, way, tile, None)[1]; idx = objs[i - 1]['i']; ok = []
        for t in range(0, 40):
            menu, eng, after = step(f, way, tile, t)
            if menu and menu[:2] == tile and not menu[2] and after and after[0] == idx and after[1:] == tile: ok.append(t)
        good = bool(ok) == want and (plain == (idx, *tile) or not want or g.const[m] == 'ROUTE_17')      # facing down he never even sees his last tile; on Route 17 the slope moves you on
        n += want; ctl += not want; bad += not good
        print('ok  ' if good else 'FAIL', g.name(m), f'#{i}', tile, way, 'works on frames' if ok else 'never works', f'{ok[0]}-{ok[-1]}' if ok else '', '' if want else '(control)', '' if good else (plain, idx, step(f, way, tile, 20)), flush=True)
print('==', ver, n, 'tiles', ctl, 'controls', bad, 'failed'); sys.exit(bool(bad))
