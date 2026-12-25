"""Second opinion on the save reader. Decodes plain cartridge saves (also inside zip) by itself, with offsets from the symbol files of the
decompilations (sym/*.sym.gz) and flag numbers from their constants, and compares every value with what site/shared/sav.js says.

    python3 -I tests/sav_check.py FILE_OR_FOLDER...        # prints no names or IDs
Real saves are not part of this package; the ones used are listed in ../saves_ref/web/SOURCES.md."""
import gzip, io, json, re, subprocess, sys, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent; SHARED = HERE.parent / 'site/shared'
DATA = json.loads((SHARED / 'saves.json').read_text())
CHARS = {0x7F: ' ', **{0x80 + i: chr(65 + i) for i in range(26)}, **{0xA0 + i: chr(97 + i) for i in range(26)}, **{0xF6 + i: str(i) for i in range(10)}}


def syms(name):
    out = {}
    for l in gzip.open(HERE.parent / 'sym' / f'{name}.sym.gz', 'rt'):
        m = re.match(r'(\w\w):(\w{4}) (\w+)$', l.strip())
        if m: out[m[3]] = (int(m[1], 16), int(m[2], 16))
    return out


def sram(sym, label): bank, a = sym[label]; return bank * 0x2000 + a - 0xA000


def bits(d, at, n): return {i for i in range(n) if d[at + i // 8] >> i % 8 & 1}


def number(b): return int.from_bytes(b, 'big')


def gen1(d, game):
    s = syms('yellow' if game == 'yellow' else 'red'); main, wmain = sram(s, 'sMainData'), s['wMainDataStart'][1]; name, chk = sram(s, 'sPlayerName'), sram(s, 'sMainDataCheckSum')
    if 255 - sum(d[name:chk]) % 256 != d[chk]: return None
    w = lambda l: main + s[l][1] - wmain
    return dict(name=d[name:name + 11], id=number(d[w('wPlayerID'):][:2]), badges=bin(d[w('wObtainedBadges')]).count('1'), time=[d[w('wPlayTimeHours')], d[w('wPlayTimeMinutes')]],
                own=bits(d, w('wPokedexOwned'), 151), seen=bits(d, w('wPokedexSeen'), 151), hof=d[w('wNumHoFTeams')] > 0, pos=[d[w('wCurMap')], d[w('wXCoord')], d[w('wYCoord')]],
                e=bits(d, w('wEventFlags'), 2560), o=bits(d, w('wToggleableObjectFlags'), 256), h=bits(d, w('wObtainedHiddenItemsFlags'), 112), c=bits(d, w('wObtainedHiddenCoinsFlags'), 16), s=bits(d, w('wStatusFlags1'), 64), n=bits(d, w('wCompletedInGameTradeFlags'), 16), ship=d[w('wSSAnne2FCurScript')] == 4, starter=d[w('wPlayerStarter')])


def gen2(d, game):
    s = syms('crystal' if game == 'crystal' else 'gold'); a, end, chk = sram(s, 'sGameData'), sram(s, 'sGameDataEnd'), sram(s, 'sChecksum')
    if sum(d[a:end]) & 0xffff != d[chk] | d[chk + 1] << 8 or d[a - 1] != 99: return None
    w = lambda l: a + s[l][1] - s['wGameData'][1]; roam = w('wRoamMon1'); step = 7
    r = [[d[roam + i * step], f'{d[roam + i * step + 2]}.{d[roam + i * step + 3]}'] for i in range(2 if game == 'crystal' else 3)]
    return dict(name=d[w('wPlayerName'):][:11], id=number(d[w('wPlayerID'):][:2]), badges=bin(d[w('wJohtoBadges')]).count('1') + bin(d[w('wKantoBadges')]).count('1'), time=[number(d[w('wGameTimeHours'):][:2]), d[w('wGameTimeMinutes')]],
                own=bits(d, w('wPokedexCaught'), 251), seen=bits(d, w('wPokedexSeen'), 251), hof=bool(d[w('wStatusFlags')] & 64), pos=[f"{d[w('wMapGroup')]}.{d[w('wMapGroup') + 1]}", d[w('wXCoord')], d[w('wYCoord')]],
                e=bits(d, w('wEventFlags'), 2048), n=bits(d, w('wTradeFlags'), 8), wins={k: d[w(k)] for k in s if game == 'crystal' and re.fullmatch(r'w\w+FightCount', k)}, roam=[q for q in r if q[0] in (243, 244, 245) and q[1] not in ('0.0', '255.255')])


# key of a phone trainer on the maps -> his counter in Crystal
COUNT = {t['k']: f"w{t['n'].title()}FightCount" for m in json.loads((HERE.parent / 'site/gen2/data/c.json').read_text())['maps'].values() for t in m['tr'] if any(r['t'] == 'Phone rematch' for r in t.get('re', []))}


def keys(q, T):
    has = lambda k: q['ship'] if k[0] == 'b' else int(k[1:]) in q.get(k[0], ())
    out = {k for k in T['k'] + T['gift'] if re.fullmatch(r'[a-z]\d+', k) and has(k) and all(has(n) for n in T['need'].get(k, []))}
    if 'starter' in q and T.get('is'): out |= {k for k in T['is'] if k.endswith({0xB0: ':CHARMANDER', 0xB1: ':SQUIRTLE', 0x99: ':BULBASAUR'}.get(q['starter'], '?'))}
    if q.get('wins'): out |= {k for k in T['is'] if q['wins'][COUNT[k.split(':', 1)[1]]] >= int(k[1])}
    out |= set(T['hof'] if q['hof'] else []); own = {i + 1 for i in q['own']}
    return out | {f'own{i}' for i in own} | {f'seen{i}' for i in own | {i + 1 for i in q['seen']}}


def images(p):
    d = p.read_bytes()
    if d[:2] != b'PK': return [d]
    z = zipfile.ZipFile(io.BytesIO(d)); return [z.read(i) for i in z.infolist() if 0 < i.file_size < 1 << 20]


def compare(files):
    dump = json.loads(subprocess.run(['node', str(HERE / 'sav_dump.js'), *map(str, files)], capture_output=True, check=True, text=True).stdout); good = bad = skipped = 0; result = {}
    for p, got in zip(files, dump):
        for i, g in enumerate(got['saves']):
            tag = f'{p.parent.name}/{p.name}'[:70] + f' #{i + 1}'
            if g['from'] != 'save' or g['lang'] != 'int': skipped += 1; print('SKIP', tag, g['from'], g['lang']); continue
            mine = [(gen1 if g['view'] in ('rb', 'y') else gen2)(d, g['games'][0]) for d in images(p) if len(d) >= 0x7A00]; mine = [m for m in mine if m and m['id'] == g['id'] and m['time'] == g['time']]
            if not mine: skipped += 1; print('SKIP', tag, 'not a plain save'); continue
            m = mine[0]; n = ''.join(CHARS.get(b, '?') for b in m['name'].split(b'\x50')[0]); T = DATA[g['view']]
            wrong = [k for k, a, b in [('badges', m['badges'], g['badges']), ('hof', m['hof'], g['hof']), ('own', sorted(i + 1 for i in m['own']), g['own']), ('pos', m['pos'], g['pos']), ('roam', m.get('roam', []), g['roam']), ('keys', sorted(keys(m, T)), g['keys'])] if a != b]
            if '?' not in n and n.strip() != g['name']: wrong.append('name')
            print('FAIL' if wrong else 'PASS', tag, g['games'][0], len(g['keys']), 'keys', wrong or ''); good += not wrong; bad += bool(wrong); result[p] = (g, keys(m, T))
    print(f'{good} saves agree, {bad} differ, {skipped} left out'); return result, bad


if __name__ == '__main__':
    files = [f for a in sys.argv[1:] for f in (sorted(Path(a).rglob('*')) if Path(a).is_dir() else [Path(a)]) if f.is_file() and f.suffix != '.md']
    _, bad = compare(files); sys.exit(bool(bad))
