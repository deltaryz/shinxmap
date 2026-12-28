"""The Japanese Gold and Silver as versions of the Gen 2 pipeline: gold-jp, silver-jp in site/gen2/data/gsj.json. jp.py runs it and stores the differences to gs.json.

Sources: jp_src/pokesilver (Narishma's disassembly), its symbol files in jp_src/pokesilver-symbols, delta's own ROMs. The disassembly is read as text, nothing of it is run; the symbol files belong to its builds, whose sha1 is that of the ROMs.
Shown is Rev 1. Names are those of the US games, by number: species, moves, items, trainer classes and the trainers. Nicknames and Original Trainers of traded Pokemon are the kana in Latin letters (NICKS).
python3 jp.py check runs jp2_check.py too.
For Crystal: a row in VERS and FILES, its own `made for` lists in mechanics.py (ROCKS_IN, sprites()), anim.gen2(), and its places in SOURCES."""
import atexit, hashlib, json, re, shutil, tempfile
from pathlib import Path

import gsc_build, gsc_export, gsc_rom
from gsc_extract import Gsc
from gsc_rom import ROOT, US

HERE = Path(__file__).resolve().parent
SRC = ROOT / 'jp_src'
VERS = {'gold-jp': ('pokesilver', 'gold', 1), 'silver-jp': ('pokesilver', 'silver', 1)}      # version: folder, name in the files, last revision
FILES = {'gsj': ('gs', ('gold-jp', 'silver-jp'))}           # data file -> the US file it is stored against, its games
NICKS = dict(zip('きんにく ブルブル ビリー ドンドコ カケアシ プッチー ナオキ コンタ ゲン ミサコ デンジ キヨミ'.split(),
                 'KINNIKU BURUBURU BILLY DONDOKO KAKEASHI PUCCHII NAOKI KONTA GEN MISAKO DENJI KIYOMI'.split(), strict=True))
trees = {}


def tree(folder):
    """a copy of what the readers open, with the item names of the US games: the same items by number (jp2_check.py), and the readers look for the English ones"""
    if folder not in trees:
        top = Path(tempfile.mkdtemp(prefix='shinx-jp2-')); atexit.register(shutil.rmtree, top, True); to = trees[folder] = top / folder
        for d in ('constants', 'data', 'maps', 'engine', 'home', 'macros'): shutil.copytree(SRC / folder / d, to / d, ignore=lambda at, l: [n for n in l if (Path(at) / n).is_file() and not n.endswith('.asm')])
        shutil.copy(ROOT / 'gsc/pokegold/data/items/names.asm', to / 'data/items/names.asm')
    return trees[folder]


def ready(rev=None):
    """makes the versions known to the readers. rev: {version: revision}, else the last one"""
    for ver, (folder, name, last) in VERS.items():
        r = (rev or {}).get(ver, last); rom = SRC / f'roms/{name}-jp-1{r}.gbc'; b = rom.read_bytes(); sha = hashlib.sha1(b).hexdigest()
        want = re.search(rf'^(\w{{40}}) \*?poke{name}{"11" if r else ""}\.gbc$', (SRC / folder / 'roms.sha1').read_text(), re.M)[1]; assert sha == want and b[0x14C] == r and b[0x14A] == 0, rom.name
        gsc_rom.SOURCES[ver] = (tree(folder), rom, sha, SRC / f'{folder}-symbols/poke{name}{"11" if r else ""}.sym')


class Build(gsc_build.Build):
    TRADE = dict(size=16, nick=(3, 4), dv=7, item=9, id=10, ot=(12, 3), sex=15)

    def english(self):
        e = self.en = Gsc(US(self.ver)); self.species, self.moves, self.items, self.classes = e.species, e.moves, e.items, e.classes
        self.char = {}
        for c, v in re.findall(r'^\s*charmap\s+"([^"<]+)",\s*\$(\w\w)', (self.src / 'constants/charmap.asm').read_text().split('newcharmap')[0], re.M): self.char[int(v, 16)] = c
    def kana(self, p, n):
        b = self.rom[p:p + n]; return ''.join(self.char[c] for c in b[:b.index(0x50) if 0x50 in b else n])
    def text(self, p, n=99): return NICKS[self.kana(p, n)] if self.trade(0) <= p < self.trade(6) else super().text(p, n)
    def party(self, cls, num): return self.en.party(cls, num)[0], super().party(cls, num)[1]


def full(rev=None):
    """{key: the whole map file}, saves.json and comp.json of the Japanese games"""
    import anim, comp_build as C, mechanics as M, save_build as S
    from jp import plain
    ready(rev); gsc_export.Build = Build; out, report = {}, {}
    for key, (us, vers) in FILES.items():
        base = json.loads((HERE / f'site/gen2/data/{us}.json').read_text()); d = plain(gsc_export.export(key, list(vers), None, report))
        assert d['maps'].keys() == base['maps'].keys() and all(d[k] == base[k] for k in ('region', 'size', 'inset', 'roam', 'dex')) and all(all(m[k] == base['maps'][i][k] for k in ('n', 'c', 'w', 'h', 't')) and m.get('up') == base['maps'][i].get('up') and m['m'] == base['maps'][i]['m'] for i, m in d['maps'].items()), key
        d['inn'], d['frames'] = base['inn'], base['frames']      # the same maps with the same doors stand where those of the US games stand
        d['an'] = anim.gen2(key, d['tilesets']); M.FILES[key] = (2, None, gsc_rom.SOURCES[vers[0]][0], vers); M.PICS[key] = M.PICS[us]; M.ROCKS_IN[key] = M.ROCKS_IN[us]; M.put(key, d); out[key] = plain(d)
    gsc_export.Build = gsc_build.Build
    saves, left = {}, {}; S.MADE = out
    for key, (us, vers) in FILES.items(): q, _, left[key] = S.whole(S.gen2, key, gsc_rom.SOURCES[vers[0]][0]); saves[key] = plain(q)
    return out, saves, plain(C.work(out, saves, plain(left), None, {k: ('gen2', gsc_rom.SOURCES[v[0]][0], v) for k, (_, v) in FILES.items()}, (tuple(VERS),))), report
