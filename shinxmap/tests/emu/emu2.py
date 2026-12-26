"""Gold, Silver and Crystal running in PyBoy, for the second audit: loads any map at any tile, runs any script or routine, and lets the game's own code answer.
Knows addresses (sym/), nothing about rules. A new game is played once by button presses and kept in ../.tools/emu/."""
import gzip, io, re, sys
from collections import deque
from pathlib import Path
HERE = Path(__file__).resolve().parents[2]; ROOT = HERE.parent; KEEP = ROOT / '.tools/emu'; KEEP.mkdir(parents=True, exist_ok=True)
sys.path[:0] = [str(HERE / 'tests/audit'), str(ROOT / '.tools/pylib')]
from pyboy import PyBoy
STUB = 0x0070                                                # unused bytes between the interrupt vectors and the header: "jr -2", then "ei; jp nn"


class Emu:
    def __init__(self, ver):
        self.ver = ver; self.crystal = ver == 'crystal'; self.sym = {}
        for l in gzip.open(HERE / f'sym/{ver}.sym.gz', 'rt'):
            h = re.match(r'([0-9a-f]{2,3}):([0-9a-f]{4}) (\S+)$', l)
            if h: self.sym.setdefault(h[3], (int(h[1], 16), int(h[2], 16)))
        path = ROOT / f'gsc/pokemon_{ver}.gbc'; self.rom = path.read_bytes(); assert not any(self.rom[0x68:0x88])
        self.pb = PyBoy(str(path), window='null', sound_emulated=False, log_level='ERROR'); self.pb.set_emulation_speed(0); self.M, self.r = self.pb.memory, self.pb.register_file
        for i, v in enumerate((0x18, 0xFE, 0, 0, 0xFB, 0xC3, 0, 0)): self.M[0, STUB + i] = v
        self.rand = None
        f = KEEP / f'{ver}.state'
        if not f.exists(): self.newgame(); f.write_bytes(self.save())
        self.base = f.read_bytes(); self.load(self.base)
    def load(self, b): self.pb.load_state(io.BytesIO(b))
    def save(self): b = io.BytesIO(); self.pb.save_state(b); return b.getvalue()
    def tick(self, n=1): self.pb.tick(n, False)
    def W(self, n, i=0): b, a = self.sym[n]; a += i; return (b, a) if 0xD000 <= a < 0xE000 else a
    def get(self, n, i=0): return self.M[self.W(n, i)]
    def put(self, n, v, i=0): self.M[self.W(n, i)] = v
    def bytes(self, n, k, at=0): return bytes(self.M[self.W(n, at + i)] for i in range(k))
    def hook(self, n, f, off=0): b, a = self.sym[n] if isinstance(n, str) else n; self.pb.hook_register(b, a + off, lambda _: f(), None)
    def shot(self, f): self.pb.tick(1, True); self.pb.screen.image.resize((480, 432)).save(f)
    def randoms(self, *v):
        """from now on Random returns these values in turn, then the last one for ever; hRandomAdd and hRandomSub hold the same"""
        if self.rand is None:
            b, a = self.sym['Random']; self.old = [self.M[0, a + i] for i in range(3)]
            for i, q in enumerate((0x3E, 0, 0xC9)): self.M[0, a + i] = q
            def nxt():
                q = self.rand[0]; self.used += 1
                if len(self.rand) > 1: self.rand.popleft()
                self.M[0, a + 1] = q; self.put('hRandomAdd', q); self.put('hRandomSub', q)
            self.hook('Random', nxt)
        self.rand = deque(v); self.used = 0
    def newgame(self):
        for i in range(1500):
            self.pb.button('start' if i < 30 else 'a', 4); self.tick(20)
            if i > 40 and i % 9 == 0: self.pb.button('down', 4); self.tick(12)
            if i > 60 and i % 40 == 0:
                if (self.get('wMapGroup'), self.get('wMapGroup', 1)) == (24, 7) and self.get('wMapStatus') == 2:
                    for _ in range(30): self.pb.button('b', 4); self.tick(20)
                    x = self.get('wXCoord')
                    for d in ('left', 'right', 'left', 'right'):
                        self.pb.button_press(d); self.tick(40); self.pb.button_release(d); self.tick(20)
                        if self.get('wXCoord') != x: return
        self.shot(ROOT / '.tools/fail.png'); raise SystemExit('no bedroom')
    def idle(self): return self.get('wMapStatus') == 2 and self.get('wScriptRunning') == 0
    def enter(self, g, n, x, y, setup=None, wait=True):
        """what Script_warp does: load map g,n with the player on x, y. From the bedroom's state"""
        self.load(self.base); self.M[0xFF70] = 1
        if setup: setup()
        for k, v in (('wMapGroup', g), ('wXCoord', x), ('wYCoord', y), ('wDefaultSpawnpoint', 255), ('hMapEntryMethod', 0xF1), ('wMapStatus', 1), ('wScriptRunning', 0)): self.put(k, v)
        self.put('wMapGroup', n, 1)
        if wait: self.settle()
    def settle(self, limit=200):
        for i in range(limit):
            self.tick()
            if i > 8 and self.get('wMapStatus') == 2 and self.get('wEnabledPlayerEvents') == 255: return True
        return False
    def go(self, n, ret=None, **regs):
        b, a = self.sym[n] if isinstance(n, str) else n; sp = 0xDFFE if not self.crystal else 0xC0FE
        if ret is not None: sp -= 2; self.M[sp] = ret & 255; self.M[sp + 1] = ret >> 8
        if b: self.M[0x2000] = b; self.put('hROMBank', b)
        self.M[0xFF70] = 1; self.M[0, STUB + 6] = a & 255; self.M[0, STUB + 7] = a >> 8; self.r.SP = sp; self.r.PC = STUB + 4
        for k, v in regs.items(): setattr(self.r, k, v)
    def call(self, n, frames=600, irq=False, **regs):
        """run one routine from the state as it is, to its ret. True when it came back"""
        ie = self.M[0xFFFF]
        if not irq: self.M[0xFFFF] = 0
        self.go(n, STUB, **regs)
        for _ in range(frames):
            self.tick()
            if self.r.PC == STUB: break
        self.M[0xFFFF] = ie; return self.r.PC == STUB


if __name__ == '__main__':
    import time
    for v in sys.argv[1:] or ('gold', 'silver', 'crystal'):
        t = time.time(); e = Emu(v); print(v, f'{time.time() - t:.0f} s to the bedroom', [e.get(q) for q in ('wXCoord', 'wYCoord', 'wTimeOfDay', 'wPartyCount')]); t = time.time()
        e.enter(26, 1, 20, 8); print('enter', time.time() - t, [e.get('wMapGroup'), e.get('wMapGroup', 1), e.get('wXCoord'), e.get('wYCoord'), e.get('wMapStatus'), e.get('wScriptRunning')]); e.tick(60); e.shot(KEEP / f'{v}.png'); e.pb.stop(False)
