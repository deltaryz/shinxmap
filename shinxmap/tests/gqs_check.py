"""Second opinion on Gambatte .gqs states of Red: reads work RAM by symbol, without sav.js, and compares. Files in story order: progress may only grow.

    python3 -I tests/gqs_check.py FILE.gqs...        # prints no names or IDs"""
import json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); import sav_check as C
s = C.syms('red'); T = C.DATA['rb']; bad = 0; before = set()
files = sys.argv[1:]; res = json.loads(subprocess.run(['node', str(HERE / 'sav_dump.js'), *files], capture_output=True, text=True, check=True).stdout)
for f, q in zip(files, res):
    d = Path(f).read_bytes(); i = d.index(b'wram\0') + 5; assert int.from_bytes(d[i:i + 3], 'big') == 0x8000; W = d[i + 3:]
    w = lambda l: s[l][1] - 0xC000; b = lambda l, n: C.bits(W, w(l), n)
    p = dict(own=b('wPokedexOwned', 151), seen=b('wPokedexSeen', 151), hof=W[w('wNumHoFTeams')] > 0, e=b('wEventFlags', 2560), o=b('wToggleableObjectFlags', 256), h=b('wObtainedHiddenItemsFlags', 112), c=b('wObtainedHiddenCoinsFlags', 16), s=b('wStatusFlags1', 8), ship=W[w('wSSAnne2FCurScript')] == 4)
    k = C.keys(p, T); j = q['saves'][0]
    good = len(q['saves']) == 1 and j['from'] == 'state' and k == set(j['keys']) and [W[w('wCurMap')], W[w('wXCoord')], W[w('wYCoord')]] == j['pos'] and [W[w('wPlayTimeHours')], W[w('wPlayTimeMinutes')]] == j['time'] and bin(W[w('wObtainedBadges')]).count('1') == j['badges'] and C.number(W[w('wPlayerID'):][:2]) == j['id'] and before <= k
    print('PASS' if good else 'FAIL', Path(f).name, len(k), 'keys'); bad += not good; before = k
sys.exit(bad > 0 or not files)
