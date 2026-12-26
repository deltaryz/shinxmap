#!/usr/bin/env python3
"""Saves from the internet: what the importer reads against what the game itself shows, and against the story.
python3 -I tests/emu/saves.py FILE_OR_FOLDER...      prints numbers only: no names, IDs or file names (a file is called by the first 6 digits of its SHA-256)
1. The game starts with the save as its cartridge RAM; the box under CONTINUE shows badges, species owned and time: the same as the site's reading.
2. The ticks agree with each other: badge and Leader, the Hall of Fame and eight badges, owned and seen, one of a choice. A cheated save can break
   these, so single ones are listed as ODD; more than a quarter of the saves fails."""
import hashlib, io, json, re, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parents[2]; ROOT = HERE.parent; sys.path[:0] = [str(ROOT / '.tools/pylib')]
from pyboy import PyBoy
FILE = {'red': 'gen1/data/rb', 'blue': 'gen1/data/rb', 'yellow': 'gen1/data/y', 'gold': 'gen2/data/gs', 'silver': 'gen2/data/gs', 'crystal': 'gen2/data/c'}
DATA = {v: json.loads((HERE / 'site' / (f + '.json')).read_text()) for v, f in FILE.items()}
LEAD = ['LEADER', 'BROCK', 'MISTY', 'LT.SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI']
files = [p for a in sys.argv[1:] for p in (sorted(q for q in Path(a).rglob('*') if q.is_file()) if Path(a).is_dir() else [Path(a)])]
ROM = {v: ROOT / (f'pokemon_{v}.gb' if v in ('red', 'blue', 'yellow') else f'gsc/pokemon_{v}.gbc') for v in FILE}
bad = 0; seen = set(); done = dict(files=0, read=0, saves=0, shown=0, odd=0, refused={})
def ok(c, who, what, more=''):
    global bad
    if not c: bad += 1; print('DIFF', who, what, more)
def story(c, who, what, more=''):
    if not c: done['odd'] += 1; print('ODD', who, what, more)
def text(pb, crystal):
    """the tile map as text, digits and capitals"""
    a = 0xC4A0 if crystal else 0xC3A0; m = [pb.memory[a + i] for i in range(360)]; f = lambda c: chr(c - 0x80 + 65) if 0x80 <= c < 0x9A else str(c - 0xF6) if c >= 0xF6 else ':' if c in (0x9C, 0x6D) else ' '
    return [''.join(map(f, m[i:i + 20])) for i in range(0, 360, 20)]
def shown(ver, ram):
    pb = PyBoy(str(ROM[ver]), window='null', sound_emulated=False, ram_file=io.BytesIO(ram), log_level='CRITICAL', **({} if ver in ('gold', 'silver', 'crystal') else {'cgb': False})); pb.set_emulation_speed(0); out = None
    for i in range(420):
        pb.button('start' if i % 2 and i < 24 else 'a', 8); pb.tick(20, False); t = text(pb, ver == 'crystal')
        l = ' '.join(t); h = re.search(r'BADGES\s+(\d+).*?DEX\s+(\d+).*?TIME(?:\s+(\d+):\s?(\d\d))?', l)      # a clock that ran over: the game puts question marks for the time
        if h and (h[3] or i % 9 == 8): out = tuple(int(x) for x in h.groups() if x); break
    pb.stop(save=False); return out
for p in files:
    d = p.read_bytes(); who = hashlib.sha256(d).hexdigest()[:6]
    if who in seen or p.suffix in ('.json', '.md', '.csv'): continue
    seen.add(who); done['files'] += 1; r = json.loads(subprocess.run(['node', str(HERE / 'tests/sav_dump.js'), str(p)], capture_output=True, text=True).stdout or '[{"error":"crash","saves":[]}]')[0]
    if not r['saves']: done['refused'][r['error']] = done['refused'].get(r['error'], 0) + 1; ok(r['error'] != 'crash', who, 'the reader crashed'); print('--', who, len(d), 'bytes:', r['error']); continue
    done['read'] += 1
    for s in r['saves']:
        done['saves'] += 1; ver = s['games'][0] if len(s['games']) < 3 else 'red'; keys = s['keys'] if isinstance(s['keys'], list) else list(s['keys']); K = set(keys); D = DATA[ver]; gen2 = ver in ('gold', 'silver', 'crystal'); w = (who, '/'.join(s['games']))
        story(set(s['own']) <= set(s['seen']), w, 'owned but not seen', sorted(set(s['own']) - set(s['seen'])))
        ok(len(keys) == len(K), w, 'a key twice')
        lead = [t for m in D['maps'].values() for t in m['tr'] if 'Gym' in m['n'] and t['c'].upper() in LEAD]
        won = len({t['k'] for t in lead if t['k'] in K}); story(won == s['badges'], w, 'badges and Leaders beaten', (s['badges'], won, len(lead)))
        story(not s['hof'] or s['badges'] >= 8, w, 'Hall of Fame without eight badges', s['badges'])
        for m in D['maps'].values():
            one = [k for k, v in m.get('mi', {}).items() if v[1].lower().startswith('choose one')] if isinstance(m.get('mi'), dict) else []; story(len([k for k in one if k in K]) < 2 or len(one) > 3, w, 'two of one choice', (m['n'], [k for k in one if k in K]))
        line = ''
        if s['from'] == 'save' and s['lang'] == 'int' and len(d) >= 32768 and len(r['saves']) == 1 and not d[:4] == b'PK\3\4':
            got = shown(ver, d[:32768].ljust(32768, b'\0')); mine = (s['badges'], len(s['own']), *s['time'])[:len(got or ())]; line = 'game shows' if got else 'not the plain image'
            if got: done['shown'] += 1; ok(got == mine, w, 'the box under CONTINUE: badges, species, hours, minutes', (got, mine))
        print('ok' if not bad else '..', *w, len(d), 'bytes', s['from'], s['lang'], 'badges', s['badges'], 'owned', len(s['own']), 'seen', len(s['seen']), 'ticks', len(K), 'Hall of Fame' if s['hof'] else '', line, flush=True)
ok(done['odd'] * 4 <= done['saves'], 'all', 'too many saves that contradict themselves: a wrong flag, not cheats')
print(done); print(f'{bad} different'); sys.exit(bool(bad))
