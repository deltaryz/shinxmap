"""Red, Blue and Yellow running in PyBoy, for the second audit: loads any map at any tile and lets the game's own code answer.
Knows addresses (sym/), nothing about rules. A new game is played once by button presses and kept in ../.tools/emu/."""
import io, os, sys
from pathlib import Path
HERE = Path(__file__).resolve().parents[2]; ROOT = HERE.parent; KEEP = ROOT / '.tools/emu'; KEEP.mkdir(parents=True, exist_ok=True)
sys.path[:0] = [str(HERE / 'tests/audit'), str(ROOT / '.tools/pylib')]
from pyboy import PyBoy
from rom1 import Rom1
FACE = {'down': 0, 'up': 4, 'left': 8, 'right': 12}


class Emu:
    def __init__(self, ver):
        self.ver = ver; self.R = Rom1(ver); self.W = self.R.ram
        self.pb = PyBoy(str(ROOT / f'pokemon_{ver}.gb'), window='null', sound_emulated=False, cgb=False, log_level='ERROR'); self.pb.set_emulation_speed(0)
        self.M = self.pb.memory; self.r = self.pb.register_file; self.hooks = {}
        f = KEEP / f'{ver}.state'
        if not f.exists(): self.newgame(); b = io.BytesIO(); self.pb.save_state(b); f.write_bytes(b.getvalue())
        self.base = f.read_bytes(); self.load(self.base)

    # ---- plumbing
    def load(self, b): self.pb.load_state(io.BytesIO(b))
    def save(self): b = io.BytesIO(); self.pb.save_state(b); return b.getvalue()
    def adr(self, n):
        """label -> (bank, address)"""
        o = self.R.sym[n]; return (0, o) if o < 0x4000 else (o >> 14, 0x4000 + (o & 0x3FFF))
    def hook(self, n, f, off=0): b, a = self.adr(n) if isinstance(n, str) else n; self.pb.hook_register(b, a + off, lambda _: f(), None)
    def get(self, n, i=0): return self.M[self.W[n] + i]
    def put(self, n, v, i=0): self.M[self.W[n] + i] = v
    def bytes(self, n, k): a = self.W[n]; return bytes(self.M[a:a + k])
    def tick(self, n=1): self.pb.tick(n, False)
    def newgame(self):
        for i in range(500):
            self.pb.button('start' if i < 40 else 'a', 4); self.tick(20)
            if i > 60 and i % 5 == 0: self.pb.button('down', 4); self.tick(12)
            if self.get('wCurMap') == 38 and i > 260 and self.get('wJoyIgnore') == 0:
                for _ in range(30): self.pb.button('b', 4); self.tick(30)
                x = self.get('wXCoord'); self.pb.button_press('right'); self.tick(40); self.pb.button_release('right'); self.tick(20)
                if self.get('wXCoord') != x: return
        raise SystemExit('no bedroom')

    # ---- the overworld
    def enter(self, m, x, y, last=None, ready=True, setup=None):
        """load map m with the player on x, y, as the game does after a warp, from the bedroom's state"""
        self.load(self.base); h = self.R.header[m]
        if setup: setup()
        p = self.W['wOverworldMap'] + (h['w'] + 6) * (1 + y // 2) + x // 2 + 1
        for n, v in (('wCurMap', m), ('wXCoord', x), ('wYCoord', y), ('wXBlockCoord', x & 1), ('wYBlockCoord', y & 1), ('wDestinationWarpID', 255), ('wCurrentTileBlockMapViewPointer', p & 255)): self.put(n, v)
        self.put('wCurrentTileBlockMapViewPointer', p >> 8, 1)
        if last is not None: self.put('wLastMap', last)
        self.go('EnterMap')
        if ready: self.settle()
    def settle(self, limit=90):
        for _ in range(limit):
            self.tick()
            if self.get('wJoyIgnore') == 0: break
        self.tick(4)
    def go(self, n, regs={}, ret=None):
        """jump to a label with a fresh stack; ret: a stub address to return to"""
        b, a = self.adr(n); sp = 0xDFFF - 1
        if ret: sp -= 2; self.M[sp] = ret & 255; self.M[sp + 1] = ret >> 8
        if b: self.M[0x2000] = b; self.M[self.W['hLoadedROMBank']] = b
        j = self.STUB + 4                                     # through "ei; jp": a frame may end inside an interrupt, with interrupts off
        for i, v in enumerate((0xFB, 0xC3, a & 255, a >> 8)): self.M[j + i] = v
        self.r.SP = sp; self.r.PC = j
        for k, v in regs.items(): setattr(self.r, k, v)
    STUB = 0xDEF0                                            # unused bytes between the box data and the stack
    def call(self, n, regs={}, frames=600, each=None, irq=True):
        """run one routine from the state as it is, to its ret. each(i): called every frame, for the buttons. True when it came back"""
        s = self.STUB; self.M[s] = 0x18; self.M[s + 1] = 0xFE
        ie = self.M[0xFFFF]
        if not irq: self.M[0xFFFF] = 0
        self.go(n, regs, s)
        for i in range(frames):
            if each: each(i)
            self.tick()
            if self.r.PC == s:
                self.M[0xFFFF] = ie; return True
        self.M[0xFFFF] = ie; return False
    def shot(self, f): self.pb.tick(1, True); self.pb.screen.image.resize((480, 432)).save(f)


if __name__ == '__main__':
    import time
    for v in ('red', 'blue', 'yellow'):
        t = time.time(); e = Emu(v); print(v, 'state', time.time() - t); t = time.time(); e.enter(1, 20, 20); e.tick(60); print('enter', time.time() - t, [hex(e.r.PC), e.get('wCurMap'), e.get('wXCoord'), e.get('wYCoord')]); e.shot(ROOT / f'.tools/emu/{v}.png'); e.pb.stop(False)
