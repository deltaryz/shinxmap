"""The Japanese Gold, Silver and Crystal as versions of the Gen 2 pipeline: gold-jp, silver-jp in site/gen2/data/gsj.json, crystal-jp in cj.json. jp.py runs it and stores the differences to gs.json and c.json.

Sources: jp_src/pokesilver (Narishma's disassembly), its symbol files in jp_src/pokesilver-symbols, delta's own ROMs. The disassembly is read as text, nothing of it is run; the symbol files belong to its builds, whose sha1 is that of the ROMs.
Shown is Rev 1. Names are those of the US games, by number: species, moves, items, trainer classes and the trainers. Nicknames and Original Trainers of traded Pokemon are the kana in Latin letters (NICKS).
python3 jp.py check runs jp2_check.py too.
Crystal has no disassembly of its own. Its ROM is the authority: crystal_sym.py finds the places in it, jp2_check.py walks every script in both ROMs. The text the readers need is that of the US game, since the scripts are the same; for the maps in OWN,
where they are not, it is that of jp_src/pokecrystal-mobile (a translation back into the US game), each command of which jp2_check.py lays beside the ROM.
What asks for the Mobile Adapter or its service: the maps are drawn, what was handed out there is left out (delta), only the GS Ball and Celebi keep their line.
The Communication Center and its office are two maps of the ROM drawn from one block layout, each with the other room in it that nobody can enter there: one page (join(), delta)."""
import atexit, hashlib, json, re, shutil, tempfile
from pathlib import Path

import gsc_build, gsc_export, gsc_rom
from gsc_extract import Gsc
from gsc_rom import ROOT, US
from gsc_track import event_ids

HERE = Path(__file__).resolve().parent
SRC = ROOT / 'jp_src'
VERS = {'gold-jp': ('pokesilver', 'gold', 1), 'silver-jp': ('pokesilver', 'silver', 1), 'crystal-jp': ('crystal-jp', 'crystal', 0)}      # version: folder, name in the files, last revision
FILES = {'gsj': ('gs', ('gold-jp', 'silver-jp')), 'cj': ('c', ('crystal-jp',))}           # data file -> the US file it is stored against, its games
NICKS = dict(zip('きんにく ブルブル ビリー ドンドコ カケアシ プッチー ナオキ コンタ ゲン ミサコ デンジ キヨミ ドリス ポール てつまる モリオ'.split(),
                 'KINNIKU BURUBURU BILLY DONDOKO KAKEASHI PUCCHII NAOKI KONTA GEN MISAKO DENJI KIYOMI DORIS PAUL TETSUMARU MORIO'.split(), strict=True))
trees = {}
# Crystal: maps whose people, doors or scripts are not those of the US game
OWN = {'GOLDENROD_POKECENTER_1F': 'GoldenrodPokecenter1F', 'GOLDENROD_CITY': 'GoldenrodCity', 'DAY_CARE': 'DayCare', 'BATTLE_TOWER_1F': 'BattleTower1F', 'BATTLE_TOWER_BATTLE_ROOM': 'BattleTowerBattleRoom', 'BATTLE_TOWER_HALLWAY': 'BattleTowerHallway', 'BATTLE_TOWER_OUTSIDE': 'BattleTowerOutside'}
OLD = {'buttonsound': 'promptbutton', 'refreshscreen': 'reanchormap', 'reloadmappart': 'refreshmap', 'return': 'endcallback', 'prioritysjump': 'sdefer', 'jump': 'sjump'}      # commands that had another name when that text was written
ADAPTER = 'Mobile Adapter only'


def own(f):
    """the text of one of those maps, with today's names of the commands and without the notes behind them"""
    t = '\n'.join(l.split(';')[0].rstrip() for l in (SRC / 'pokecrystal-mobile/maps' / f'{f}.asm').read_text().split('\n'))
    return re.sub(rf'^(\t)({"|".join(OLD)})\b', lambda h: h[1] + OLD[h[2]], t, flags=re.M)


def lay(j, m, N):
    """N, the names of places in the Japanese Crystal, takes the labels of a map in OWN: people, squares and signs in the order both have them"""
    t = own(OWN[m]); H = j.header[m]
    for k, word, at in (('coord', 'coord_event', 3), ('bg', 'bg_event', 3), ('obj', 'object_event', 11)):
        l = [[q.strip() for q in a.split(',')] for a in re.findall(rf'^\t{word}\s+(.*)', t, re.M)]; assert len(l) == len(H[k]), (m, k)
        for q, o in zip(l, H[k]):
            old = [n for n, p in N.items() if p == o['script'] >= 0x4000 and n.split('.')[0] not in re.findall(r'^(\w+):', t, re.M)]; assert N.setdefault(q[at], o['script']) == o['script'], (m, q[at])
            for n in old: del N[n]


def tree(folder):
    """a copy of what the readers open, with the item names of the US games: the same items by number (jp2_check.py), and the readers look for the English ones"""
    if folder == 'crystal-jp' and folder not in trees:
        top = Path(tempfile.mkdtemp(prefix='shinx-jp2-')); atexit.register(shutil.rmtree, top, True); to = trees[folder] = top / 'pokecrystal'; us = gsc_rom.SOURCES['crystal'][0]
        for d in ('constants', 'data', 'maps', 'engine', 'home', 'macros'): shutil.copytree(us / d, to / d, ignore=lambda at, l: [n for n in l if (Path(at) / n).is_file() and not n.endswith('.asm')])
        for f in OWN.values(): (to / f'maps/{f}.asm').write_text(own(f))
        t = (to / 'constants/map_constants.asm').read_text(); now = re.sub(r'(map_const GOLDENROD_POKECENTER_1F,)\s*5,\s*4\b', r'\1 16, 16', t); assert now != t; (to / 'constants/map_constants.asm').write_text(now)
    elif folder not in trees:
        top = Path(tempfile.mkdtemp(prefix='shinx-jp2-')); atexit.register(shutil.rmtree, top, True); to = trees[folder] = top / folder
        for d in ('constants', 'data', 'maps', 'engine', 'home', 'macros'): shutil.copytree(SRC / folder / d, to / d, ignore=lambda at, l: [n for n in l if (Path(at) / n).is_file() and not n.endswith('.asm')])
        shutil.copy(ROOT / 'gsc/pokegold/data/items/names.asm', to / 'data/items/names.asm')
    return trees[folder]


def ready(rev=None):
    """makes the versions known to the readers. rev: {version: revision}, else the last one"""
    from crystal_sym import OUT, ROM, SHA
    for ver, (folder, name, last) in VERS.items():
        if folder == 'crystal-jp': assert hashlib.sha1(ROM.read_bytes()).hexdigest() == SHA; gsc_rom.SOURCES[ver] = (tree(folder), ROM, SHA, OUT); continue
        r = (rev or {}).get(ver, last); rom = SRC / f'roms/{name}-jp-1{r}.gbc'; b = rom.read_bytes(); sha = hashlib.sha1(b).hexdigest()
        want = re.search(rf'^(\w{{40}}) \*?poke{name}{"11" if r else ""}\.gbc$', (SRC / folder / 'roms.sha1').read_text(), re.M)[1]; assert sha == want and b[0x14C] == r and b[0x14A] == 0, rom.name
        gsc_rom.SOURCES[ver] = (tree(folder), rom, sha, SRC / f'{folder}-symbols/poke{name}{"11" if r else ""}.sym')


class Build(gsc_build.Build):
    @property
    def ONLY(self):
        if not self.crystal: return {}
        e = event_ids(self); quentin, ball = (f'e{e[n]}' for n in ('EVENT_BEAT_CAMPER_QUENTIN', 'EVENT_GOT_GS_BALL_FROM_GOLDENROD_POKEMON_CENTER'))      # without an adapter Quentin only talks
        return {'ROUTE_45': {quentin: ADAPTER}, 'GOLDENROD_POKECENTER_1F': {ball: 'Event only'}, 'ILEX_FOREST': {'x:ILEX_FOREST:static:CELEBI': 'Event only'}}
    @property
    def UNUSED(self): return {'DAY_CARE': {f"e{event_ids(self)['EVENT_GOT_ODD_EGG']}"}} if self.crystal else {}      # the Egg Ticket: given with the adapter, taken by the service, which sent the Odd Egg
    def exits(self):
        out = super().exits()
        if self.crystal:
            l = [k for k in out['BATTLE_TOWER_OUTSIDE'] if k['d'][0][0] == 'BATTLE_TOWER_1F']; assert len(l) == 2 and 'CheckMobileAdapterStatusSpecial\n\tiftrue .doorsopen\n\tchangeblock 8, 8, $2C\n' in own('BattleTowerOutside')
            for k in l: k['n'] = ADAPTER
        return out
    TRADE = dict(size=16, nick=(3, 4), dv=7, item=9, id=10, ot=(12, 3), sex=15)

    def english(self):
        e = self.en = Gsc(US(self.ver)); self.species, self.moves, self.items, self.classes = e.species, e.moves, e.items, e.classes
        self.char = {}
        for c, v in re.findall(r'^\s*charmap\s+"([^"<]+)",\s*\$(\w\w)', (SRC / 'pokesilver/constants/charmap.asm').read_text().split('newcharmap')[0], re.M): self.char[int(v, 16)] = c
    def kana(self, p, n):
        b = self.rom[p:p + n]; return ''.join(self.char[c] for c in b[:b.index(0x50) if 0x50 in b else n])
    def text(self, p, n=99): return NICKS[self.kana(p, n)] if self.trade(0) <= p < self.trade(7 if self.crystal else 6) else super().text(p, n)
    def party(self, cls, num): return self.en.party(cls, num)[0], super().party(cls, num)[1]
    def order(self, l):
        """a map has the number it has in the US file, what only this game has comes after them"""
        n = {m['c']: int(i) for i, m in json.loads((HERE / f'site/gen2/data/{"c" if self.crystal else "gs"}.json').read_text())['maps'].items()}
        assert n.keys() <= set(l) and sorted(n.values()) == list(range(len(n))); return sorted(l, key=lambda m: (n.get(m, len(n)), m == OFFICE, m))      # the office last: it is joined to the Center, and no number is left open


def join(d):
    """puts the office into the page of the Communication Center, whose picture already shows it: the same blocks, tileset and palettes. The door between them leads from one tile of the page to another"""
    by = {m['c']: i for i, m in d['maps'].items()}; a, b = by[CENTER], by[OFFICE]; c, o = d['maps'][a], d['maps'].pop(b); assert int(b) == len(d['maps']) and all(c[k] == o[k] for k in ('w', 'h', 't', 'b', 'sgb', 'gbc', 'nite', 'cave'))
    assert {k for k, v in o.items() if v and v != {'crystal-jp': {}}} <= {'n', 'c', 'w', 'h', 't', 'b', 'sgb', 'gbc', 'm', 'up'}, 'something in the office is not carried over'
    assert not any(q[0] == int(b) for i, m in d['maps'].items() if i != a for k in m['m'] for q in k['d']) and all(m.get('up', [0])[0] != int(b) for m in d['maps'].values())
    for k in c['m'] + o['m']: k['d'] = [[int(a) if q[0] == int(b) else q[0], *q[1:]] for q in k['d']]
    c['m'] += o['m']; c['n'] = 'Goldenrod Pokémon Communication Center'


CENTER, OFFICE = 'GOLDENROD_POKECENTER_1F', 'POKECOM_CENTER_ADMIN_OFFICE_MOBILE'
NEW = {'cj': {'MOBILE_TRADE_ROOM', 'MOBILE_BATTLE_ROOM'}}      # maps the US game cannot be entered in
# maps of another tileset or size, or with other doors: the Center, the city and the Underground's way up to it, the Battle Tower's shut door, the rooms upstairs behind doors one step apart, the word rooms behind the puzzles (one tileset for all)
MOVED = {'cj': {'GOLDENROD_POKECENTER_1F', 'GOLDENROD_CITY', 'GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES', 'BATTLE_TOWER_OUTSIDE', 'POKECENTER_2F', 'TRADE_CENTER', 'COLOSSEUM', *(f'RUINS_OF_ALPH_{n}_WORD_ROOM' for n in ('KABUTO', 'OMANYTE', 'AERODACTYL', 'HO_OH'))}}


def full(rev=None):
    """{key: the whole map file}, saves.json and comp.json of the Japanese games"""
    import anim, comp_build as C, interiors, mechanics as M, save_build as S
    from jp import plain
    ready(rev); gsc_export.Build = Build; out, report = {}, {}
    for key, (us, vers) in FILES.items():
        base = json.loads((HERE / f'site/gen2/data/{us}.json').read_text()); d = plain(gsc_export.export(key, list(vers), None, report))
        if key == 'cj': join(d)
        B = base['maps']; new = [i for i in d['maps'] if i not in B]; by = {m['c']: i for i, m in d['maps'].items()}; other = {i for i, m in d['maps'].items() if i in B and any(m.get(k) != B[i].get(k) for k in ('n', 'c', 'w', 'h', 't', 'up', 'm'))}
        assert B.keys() <= d['maps'].keys() and all(d[k] == base[k] for k in ('region', 'size', 'inset', 'roam', 'dex')) and {d['maps'][i]['c'] for i in new} == NEW.get(key, set()) and {d['maps'][i]['c'] for i in other} == MOVED.get(key, set()), (key, new, [d['maps'][i]['c'] for i in other])
        d['inn'], d['frames'] = base['inn'], base['frames']      # the same maps with the same doors stand where those of the US games stand
        if key == 'cj':
            center, city = int(by[CENTER]), int(by['GOLDENROD_CITY'])
            d['inn'], d['frames'] = interiors.beside(d, base, [center], {center}, (city, 14.5, 27.5))
        d['an'] = anim.gen2(key, d['tilesets']); M.FILES[key] = (2, None, gsc_rom.SOURCES[vers[0]][0], vers); M.PICS[key] = M.PICS[us]; M.ROCKS_IN[key] = M.ROCKS_IN[us]; M.put(key, d); out[key] = plain(d)
    gsc_export.Build = gsc_build.Build
    saves, left = {}, {}; S.MADE = out
    for key, (us, vers) in FILES.items(): q, _, left[key] = S.whole(S.gen2, key, gsc_rom.SOURCES[vers[0]][0]); saves[key] = plain(q)
    at = saves['cj']['maps']; assert list(at.values()).count(OFFICE) == 1; at.update({k: CENTER for k, c in at.items() if c == OFFICE})      # a save made in the office: the same tile of the one page
    return out, saves, plain(C.work(out, saves, plain(left), None, {k: ('gen2', gsc_rom.SOURCES[v[0]][0], v) for k, (_, v) in FILES.items()}, (tuple(VERS),))), report
