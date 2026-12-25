"""Trainer moves as the game sets them; the old trainer_reader teaches known moves twice and has no special moves.
learned() follows WriteMonMoves in engine/pokemon/evos_moves.asm, the rest ReadTrainer in engine/battle/read_trainer_party.asm.

Red/Blue: LoneMoves (gym leaders, third move of one Pokemon, counted from 0), TeamMoves (Elite Four, third move of the fifth), champion rival in code.
Yellow: SpecialTrainerMoves (class, id, then Pokemon / slot / move)."""
import re
from functools import lru_cache
from trainer_reader import _load_learnsets, _load_trainer_parties, _move_to_display

# gym map -> wGymLeaderNo set by its script just before the leader battle
GYMS = ['PEWTER_GYM', 'CERULEAN_GYM', 'VERMILION_GYM', 'CELADON_GYM', 'FUCHSIA_GYM', 'SAFFRON_GYM', 'CINNABAR_GYM', 'VIRIDIAN_GYM']
LEADERS = ['BROCK', 'MISTY', 'LT_SURGE', 'ERIKA', 'KOGA', 'SABRINA', 'BLAINE', 'GIOVANNI']


@lru_cache(None)
def tables(src, rom):
    t = (src / 'data/trainers/special_moves.asm').read_text()
    ids = lambda f, pat: re.findall(pat, (src / f).read_text(), re.M)
    cls = ids('constants/trainer_constants.asm', r'^\s*trainer_const\s+(\w+)'); mv = ids('constants/move_constants.asm', r'^\s*const\s+(\w+)')
    row = lambda x: [z.strip() for z in x.split(',')]
    if 'SpecialTrainerMoves' not in t:
        lone = [row(x) for x in re.findall(r'^\s*db (\d+, \w+)', t.split('TeamMoves')[0], re.M)]
        team = [row(x) for x in re.findall(r'^\s*db ([A-Z]\w+,\s*\w+)', t.split('TeamMoves:')[1], re.M)]
        assert bytes(v for n, m in lone for v in (int(n), mv.index(m))) + bytes(v for c, m in team for v in (cls.index(c), mv.index(m))) in rom, 'special moves not in ROM'
        return cls, lone, dict(team)
    sp, cur, blob = {}, None, b''
    for x in re.findall(r'^\s*db ([^;\n]+)', t.split('SpecialTrainerMoves:')[1], re.M):
        r = row(x)
        if r == ['0']: blob += b'\0'; cur = None
        elif len(r) == 2: cur = sp.setdefault((cls.index(r[0]), int(r[1])), []); blob += bytes((cls.index(r[0]), int(r[1])))
        elif len(r) == 3: cur.append((int(r[0]), int(r[1]), r[2])); blob += bytes((int(r[0]), int(r[1]), mv.index(r[2])))
    assert blob in rom, 'SpecialTrainerMoves not in ROM'
    return cls, None, sp


def show(move): return {'VICEGRIP': 'Vicegrip'}.get(move) or _move_to_display(move)


def learned(ver, species, level):
    """level 1 moves, then every move up to this level that is not known yet; with four known the first one goes"""
    d = _load_learnsets(ver)[species.upper()]; out = list(d['start'])
    for lv, mv in d['levelup']:
        if lv <= level and mv not in out: out = (out if len(out) < 4 else out[1:]) + [mv]
    return [show(x) for x in out]


def fix_party(g, m, c, num, party):
    cls, lone, sp = tables(g.src, g.rom); name, raw = cls[c], _load_trainer_parties(g.ver)[c][num - 1]
    party = [dict(p, moves=learned(g.ver, s, l)) for p, (s, l) in zip(party, raw, strict=True)]
    def put(i, slot, move):
        mv = party[i - 1]['moves'] + [None] * 4; mv[slot - 1] = show(move); party[i - 1]['moves'] = [x for x in mv[:4] if x]
    if lone is None:
        for i, slot, move in sp.get((c, num), []): put(i, slot, move)
        return party
    const = g.const[m]
    if const in GYMS and LEADERS[GYMS.index(const)] == name: i, move = lone[GYMS.index(const)]; put(int(i) + 1, 3, move)
    elif name in sp: put(5, 3, sp[name])
    elif name == 'RIVAL3':
        put(1, 3, 'SKY_ATTACK'); put(6, 3, {'Venusaur': 'MEGA_DRAIN', 'Charizard': 'FIRE_BLAST', 'Blastoise': 'BLIZZARD'}[party[5]['species']])
    return party
