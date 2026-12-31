"""One line on what each item and move does, for the tooltip: site/gen1/data/tips.json and site/gen2/data/tips.json, {name: line}. Run last, after comp_build.py.

    python3 tips.py            # write both files, their .gz copies and notes/tooltips.md; exit 1 when a name on the page has no line
    python3 tips.py check      # write nothing, only compare

Gen 2: the games' own descriptions, joined to one line (own()). GEN2 replaces those that say nothing or are wrong.
Gen 1 has no descriptions. Moves are put together from data/moves/moves.asm (gen1_move()), the rest is written in GEN1 and MOVE1.
build.py and gsc_export.py call mentioned() for the names inside sentences ("Frieda gives Poison Barb"), mechanics.py again with its own lines."""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parent; SITE = HERE / 'site'
P1 = [ROOT / 'gsc/gen1' / g for g in ('pokered', 'pokeyellow')]; P2 = [ROOT / 'gsc' / g for g in ('pokecrystal', 'pokegold')]
FILES = {1: ('rb', 'y'), 2: ('gs', 'c')}; GAMES = {1: ('red', 'blue', 'yellow'), 2: ('gold', 'silver', 'crystal')}

# ---- Gen 1 ------------------------------------------------------------------
PUMP = 'Meant to raise the critical hit rate, but cuts it to a quarter.'      # core.asm CriticalHitTest: shifts the wrong way
GEN1 = {
    'Antidote': 'Cures poison.', 'Burn Heal': 'Heals a burn.', 'Ice Heal': 'Thaws a frozen Pokémon.', 'Awakening': 'Wakes a sleeping Pokémon.', 'Parlyz Heal': 'Cures paralysis.', 'Full Heal': 'Cures any status problem.',
    'Potion': 'Restores 20 HP.', 'Super Potion': 'Restores 50 HP.', 'Hyper Potion': 'Restores 200 HP.', 'Max Potion': 'Restores all HP.', 'Full Restore': 'Restores all HP and cures any status problem.',
    'Fresh Water': 'Restores 50 HP.', 'Soda Pop': 'Restores 60 HP.', 'Lemonade': 'Restores 80 HP.', 'Revive': 'Revives a fainted Pokémon with half its HP.', 'Max Revive': 'Revives a fainted Pokémon with all its HP.',
    'Ether': 'Restores 10 PP of one move.', 'Max Ether': 'Restores all PP of one move.', 'Elixer': 'Restores 10 PP of every move.', 'Max Elixer': 'Restores all PP of every move.', 'PP Up': 'Raises the maximum PP of one move.',
    'HP Up': 'Raises the HP of one Pokémon.', 'Protein': 'Raises the Attack of one Pokémon.', 'Iron': 'Raises the Defense of one Pokémon.', 'Carbos': 'Raises the Speed of one Pokémon.', 'Calcium': 'Raises the Special of one Pokémon.', 'Rare Candy': 'Raises a Pokémon by one level.',
    'X Attack': 'Raises Attack in battle.', 'X Defend': 'Raises Defense in battle.', 'X Speed': 'Raises Speed in battle.', 'X Special': 'Raises Special in battle.', 'X Accuracy': 'The user’s moves never miss in this battle.', 'Dire Hit': PUMP, 'Guard Spec.': 'Keeps the foe from lowering stats in this battle.',
    'Fire Stone': 'Evolves Vulpix, Growlithe and Eevee.', 'Water Stone': 'Evolves Poliwhirl, Shellder, Staryu and Eevee.', 'Thunderstone': 'Evolves Pikachu and Eevee.', 'Leaf Stone': 'Evolves Gloom, Weepinbell and Exeggcute.', 'Moon Stone': 'Evolves Nidorina, Nidorino, Clefairy and Jigglypuff.',
    # the balls: ItemUseBall, notes/details.md, "Per-ball catch rates"
    'Poké Ball': 'Catches wild Pokémon. Damage stops helping below 1/3 HP.', 'Poké Balls': 'Catch wild Pokémon.', 'Great Ball': 'Beats an Ultra Ball above about 44% HP. Damage stops helping below 1/2 HP.', 'Ultra Ball': 'Loses to a Great Ball above about 44% HP. Damage stops helping below 1/3 HP.', 'Safari Ball': 'Catches like an Ultra Ball at full HP. Only for the Safari Zone.', 'Master Ball': 'Catches any wild Pokémon without fail.', 'Safari Balls': 'Catch Pokémon in the Safari Zone.',
    'Repel': 'Keeps weaker wild Pokémon away for 100 steps.', 'Super Repel': 'Keeps weaker wild Pokémon away for 200 steps.', 'Max Repel': 'Keeps weaker wild Pokémon away for 250 steps.', 'Escape Rope': 'Leads out of a cave, back to the last Pokémon Center.', 'Poké Doll': 'Ends a battle with a wild Pokémon.', 'Nugget': 'Sells for ¥5000.',
    'Coins': 'For the games and prizes of the Game Corner. Coin Case needed.', 'Coin Case': 'Holds up to 9999 coins.', 'Exp.All': 'Shares Exp. Points with the whole party.', 'Itemfinder': 'Tells whether a hidden item is nearby.', 'Town Map': 'Shows the map of Kanto.', 'Bicycle': 'Moves twice as fast as walking.', 'Bike Voucher': 'Pays for the Bicycle in Cerulean City.',
    'Old Rod': 'Fishes for Magikarp, level 5.', 'Good Rod': 'Fishes for Goldeen and Poliwag, level 10.', 'Super Rod': 'Fishes for Pokémon that differ from place to place.', 'Poké Flute': 'Wakes sleeping Pokémon, also a Snorlax in the way.',
    'Dome Fossil': 'Revived as Kabuto in the lab on Cinnabar Island.', 'Helix Fossil': 'Revived as Omanyte in the lab on Cinnabar Island.', 'Old Amber': 'Revived as Aerodactyl in the lab on Cinnabar Island.',
    'Oak’s Parcel': 'A delivery for Prof. Oak, who then gives the Pokédex.', 'S.S. Ticket': 'Lets the player board the S.S. Anne in Vermilion City.', 'Silph Scope': 'Reveals the ghosts in Pokémon Tower.', 'Card Key': 'Opens the doors in Silph Co.', 'Lift Key': 'Runs the elevator in the Rocket Hideout.', 'Secret Key': 'Opens the gym on Cinnabar Island.', 'Gold Teeth': 'The Safari Zone Warden gives HM04 Strength for them.',
}
GEN1["Oak's Parcel"] = GEN1.pop('Oak’s Parcel')
# moves that data/moves/moves.asm alone does not explain. {t} type, {p} power
MOVE1 = {
    'Pay Day': '{t} attack, power {p}. Pays twice the user’s level in money.', 'Cut': '{t} attack, power {p}. Cuts down small trees outside battle.', 'Fly': '{t} attack, power {p}, on the 2nd turn. Flies to a town outside battle.',
    'Surf': '{t} attack, power {p}. Crosses water outside battle.', 'Strength': '{t} attack, power {p}. Pushes boulders outside battle.', 'Flash': 'Lowers the foe’s accuracy. Lights up dark caves outside battle.',
    'Dig': '{t} attack, power {p}, on the 2nd turn. Leaves caves outside battle.', 'Teleport': 'Ends a wild battle. Outside, returns to the last Pokémon Center.', 'Roar': 'Ends a wild battle. Fails against Trainers.', 'Whirlwind': 'Ends a wild battle. Fails against Trainers.',
    'Softboiled': 'Restores half the user’s HP. Outside battle, gives HP to another Pokémon.', 'Recover': 'Restores half the user’s maximum HP.', 'Rest': 'Restores all HP and cures status problems, then sleeps for 2 turns.',
    'SonicBoom': 'Always does 20 damage.', 'Dragon Rage': 'Always does 40 damage.', 'Seismic Toss': 'Does as much damage as the user’s level.', 'Night Shade': 'Does as much damage as the user’s level.', 'Psywave': 'Does random damage, up to 1.5 times the user’s level.', 'Super Fang': 'Halves the foe’s HP.',
    'Counter': 'Returns a Normal or Fighting attack with twice the damage.', 'Quick Attack': '{t} attack, power {p}. Strikes first.', 'Swift': '{t} attack, power {p}. Never misses.', 'Struggle': '{t} attack, power {p}, once all PP are gone. Hurts the user.',
    'Dream Eater': '{t} attack, power {p}, on a sleeping foe. Restores HP.', 'Toxic': 'Poisons the foe. The damage grows every turn.', 'Focus Energy': PUMP,
}
EFFECT1 = {
    'NO_ADDITIONAL_EFFECT': '', 'TWO_TO_FIVE_ATTACKS_EFFECT': '{t} attack, power {p}. Hits 2 to 5 times.', 'ATTACK_TWICE_EFFECT': '{t} attack, power {p}. Hits twice.', 'TWINEEDLE_EFFECT': '{t} attack, power {p}. Hits twice, 20% chance to poison.',
    'FREEZE_SIDE_EFFECT2': '30% chance to freeze.', 'BURN_SIDE_EFFECT1': '10% chance to burn.', 'BURN_SIDE_EFFECT2': '30% chance to burn.', 'FREEZE_SIDE_EFFECT1': '10% chance to freeze.', 'PARALYZE_SIDE_EFFECT1': '10% chance to paralyze.', 'PARALYZE_SIDE_EFFECT2': '30% chance to paralyze.',
    'POISON_SIDE_EFFECT1': '20% chance to poison.', 'POISON_SIDE_EFFECT2': '40% chance to poison.', 'FLINCH_SIDE_EFFECT1': '10% chance to make the foe flinch.', 'FLINCH_SIDE_EFFECT2': '30% chance to make the foe flinch.', 'CONFUSION_SIDE_EFFECT': '10% chance to confuse.',
    'ATTACK_DOWN_SIDE_EFFECT': '33% chance to lower Attack.', 'DEFENSE_DOWN_SIDE_EFFECT': '33% chance to lower Defense.', 'SPEED_DOWN_SIDE_EFFECT': '33% chance to lower Speed.', 'SPECIAL_DOWN_SIDE_EFFECT': '33% chance to lower Special.',
    'RECOIL_EFFECT': 'The user takes a quarter of the damage.', 'DRAIN_HP_EFFECT': 'Restores half the damage as HP.', 'JUMP_KICK_EFFECT': 'Hurts the user when it misses.', 'HYPER_BEAM_EFFECT': 'The user rests on the next turn.',
    'CHARGE_EFFECT': '{t} attack, power {p}. Prepares for a turn first.', 'TRAPPING_EFFECT': '{t} attack, power {p}. The foe cannot move for 2 to 5 turns.', 'THRASH_PETAL_DANCE_EFFECT': '{t} attack, power {p}, for 3 or 4 turns. Confuses the user after.',
    'RAGE_EFFECT': '{t} attack, power {p}. Goes on by itself, Attack rises with every hit taken.', 'EXPLODE_EFFECT': '{t} attack, power {p}. The user faints.', 'OHKO_EFFECT': 'Knocks out in one hit. Fails against faster foes.',
    'ATTACK_UP1_EFFECT': 'Raises the user’s Attack.', 'ATTACK_UP2_EFFECT': 'Sharply raises the user’s Attack.', 'DEFENSE_UP1_EFFECT': 'Raises the user’s Defense.', 'DEFENSE_UP2_EFFECT': 'Sharply raises the user’s Defense.', 'SPEED_UP2_EFFECT': 'Sharply raises the user’s Speed.',
    'SPECIAL_UP1_EFFECT': 'Raises the user’s Special.', 'SPECIAL_UP2_EFFECT': 'Sharply raises the user’s Special.', 'EVASION_UP1_EFFECT': 'Makes the user harder to hit.', 'ATTACK_DOWN1_EFFECT': 'Lowers the foe’s Attack.', 'DEFENSE_DOWN1_EFFECT': 'Lowers the foe’s Defense.',
    'DEFENSE_DOWN2_EFFECT': 'Sharply lowers the foe’s Defense.', 'SPEED_DOWN1_EFFECT': 'Lowers the foe’s Speed.', 'ACCURACY_DOWN1_EFFECT': 'Lowers the foe’s accuracy.',
    'SLEEP_EFFECT': 'Puts the foe to sleep.', 'POISON_EFFECT': 'Poisons the foe.', 'PARALYZE_EFFECT': 'Paralyzes the foe.', 'CONFUSION_EFFECT': 'Confuses the foe.', 'LEECH_SEED_EFFECT': 'Takes HP from the foe every turn and gives it to the user.', 'DISABLE_EFFECT': 'Blocks a random move of the foe for a few turns.',
    'MIST_EFFECT': 'Keeps the foe from lowering the user’s stats.', 'HAZE_EFFECT': 'Resets all stat changes and cures the foe’s status problem.', 'LIGHT_SCREEN_EFFECT': 'Halves the damage of special attacks.', 'REFLECT_EFFECT': 'Halves the damage of physical attacks.',
    'BIDE_EFFECT': 'Takes hits for 2 or 3 turns, then returns twice the damage.', 'METRONOME_EFFECT': 'Uses a random move.', 'MIRROR_MOVE_EFFECT': 'Uses the foe’s last move.', 'MIMIC_EFFECT': 'Copies one of the foe’s moves for this battle.', 'TRANSFORM_EFFECT': 'Turns the user into a copy of the foe.',
    'CONVERSION_EFFECT': 'Gives the user the foe’s types.', 'SUBSTITUTE_EFFECT': 'Makes a decoy with a quarter of the user’s HP.', 'SPLASH_EFFECT': 'Has no effect.',
}

# ---- Gen 2: replaced lines, the rest is the games' own text -------------------
APRICORN = 'Kurt in Azalea Town makes a {} Ball from this.'
GEN2 = {
    # say nothing about the use
    'Fire Stone': GEN1['Fire Stone'], 'Water Stone': GEN1['Water Stone'], 'Thunderstone': GEN1['Thunderstone'], 'Leaf Stone': GEN1['Leaf Stone'], 'Moon Stone': GEN1['Moon Stone'], 'Sun Stone': 'Evolves Gloom and Sunkern.',
    'Red Apricorn': APRICORN.format('Level'), 'Blu Apricorn': APRICORN.format('Lure'), 'Ylw Apricorn': APRICORN.format('Moon'), 'Grn Apricorn': APRICORN.format('Friend'), 'Wht Apricorn': APRICORN.format('Fast'), 'Blk Apricorn': APRICORN.format('Heavy'), 'Pnk Apricorn': APRICORN.format('Love'),
    'Up-Grade': 'Evolves Porygon when it is traded holding this.', 'Basement Key': 'Opens the locked door in the Goldenrod Underground.', 'Clear Bell': 'Opens the way into the Tin Tower, to Suicune.', 'Rainbow Wing': 'Lets the player meet Ho-Oh on top of the Tin Tower.', 'Silver Wing': 'Lets the player meet Lugia in the Whirl Islands.',
    'GS Ball': 'Show this to Kurt, then bring it to the shrine in Ilex Forest.', 'Mystery Egg': 'An Egg from Mr. Pokémon to bring to Prof. Elm.', 'Red Scale': 'Mr. Pokémon gives the Exp.Share for this.', 'Squirtbottle': 'Waters the odd tree on Route 36, a Sudowoodo.', 'Blue Card': 'Saves the points of Buena’s Password on the radio.',
    'Star Piece': 'A hunk of red gem. Sells for a high price.', 'Big Pearl': 'A big, beautiful pearl. Sells for a high price.', 'SlowpokeTail': 'Very tasty. Sells for a high price.', 'Stardust': 'Pretty, red sand. Sells for a high price.',      # the games say "Sell high." (delta)
    'Pearl': 'A beautiful pearl. Sells for a low price.', 'TinyMushroom': 'An ordinary mushroom. Sells for a low price.',
    'Nugget': 'Sells for ¥5000.', 'Coins': 'For the games and prizes of the Game Corner. Coin Case needed.', 'Bicycle': 'Moves twice as fast as walking.',
    # wrong or half the truth
    'Secretpotion': 'Medicine for the sick Ampharos in the Olivine Lighthouse.', 'Dragon Fang': 'Does nothing when held. The Dragon Scale has its effect.', 'Dragon Scale': 'Powers up Dragon moves when held. Evolves Seadra when traded.', 'Metal Coat': 'Powers up Steel moves when held. Evolves Onix and Scyther when traded.', 'King’s Rock': 'May make the foe flinch when held. Evolves Poliwhirl and Slowpoke when traded.',
    'Love Ball': 'Catches better when the wild Pokémon is the same species and gender.', 'Moon Ball': 'Meant for Moon Stone evolvers, but catches like a Poké Ball.', 'Fast Ball': 'Catch rate × 4 on Magnemite, Grimer and Tangela only, a bug.',
    'Poké Ball': 'Catches wild Pokémon at their own catch rate.', 'Great Ball': 'Catch rate × 1.5, up to 255.', 'Ultra Ball': 'Catch rate × 2, up to 255.', 'Park Ball': 'Catch rate × 1.5, up to 255. Only for the Bug-Catching Contest.', 'Lure Ball': 'Catch rate × 3, up to 255, on Pokémon hooked by a Rod.',
    'Heavy Ball': 'Catch rate −20 below 102.4 kg, +20 from 204.8, +30 from 307.2, +40 from 409.6.', 'X Accuracy': GEN1['X Accuracy'],
    'Roar': 'Ends a wild battle, or makes a Trainer switch Pokémon.', 'Whirlwind': 'Ends a wild battle, or makes a Trainer switch Pokémon.', 'Spikes': 'Hurts foes when they switch in.', 'Foresight': 'Ignores evasiveness. Normal and Fighting moves then hit Ghosts.',
    'Curse': 'Raises Attack and Defense, lowers Speed. A Ghost curses the foe instead.', 'Tri Attack': 'An attack that may paralyze, burn or freeze.', 'DragonBreath': 'An attack that may cause paralysis.', 'Steel Wing': 'An attack that may raise the user’s Defense.', 'Twister': 'An attack that may cause flinching.', 'Twineedle': 'Jabs the foe twice and may poison it.',
    'Rolling Kick': 'An attack that may cause flinching.', 'Skull Bash': '1st turn: Raises Defense. 2nd turn: Attack.', 'Rapid Spin': 'An attack that also gets rid of Spikes, Leech Seed and Wrap.', 'Sandstorm': 'Hurts both sides for 5 turns, except Rock, Ground and Steel.', 'Swagger': 'Confuses the foe, but sharply raises its Attack.',
    # what the move does outside battle
    'Cut': 'Normal attack, power 50. Cuts down small trees outside battle.', 'Fly': 'Flying attack, power 70, on the 2nd turn. Flies to a town outside battle.', 'Surf': 'Water attack, power 95. Crosses water outside battle.', 'Strength': 'Normal attack, power 80. Pushes boulders outside battle.', 'Flash': 'Lowers the foe’s accuracy. Lights up dark caves outside battle.',
    'Whirlpool': 'Water attack, power 15, traps 2-5 turns. Crosses whirlpools outside battle.', 'Waterfall': 'Water attack, power 80. Climbs waterfalls outside battle.', 'Headbutt': 'May make the foe flinch. Shakes Pokémon out of trees outside battle.', 'Rock Smash': 'May lower Defense. Breaks rocks outside battle.', 'Dig': '1st turn: Burrow. 2nd turn: Attack. Leaves caves outside battle.',
    'Teleport': 'Ends a wild battle. Outside, returns to the last Pokémon Center.', 'Sweet Scent': 'Lowers the foe’s evasiveness. Attracts wild Pokémon outside battle.',
}
GEN2["King's Rock"] = GEN2.pop('King’s Rock')

key = lambda n: re.sub('[^a-z0-9]', '', n.replace('#', 'poke').replace('é', 'e').lower()).replace('psychicm', 'psychic')
bare = lambda n: re.sub(r'^([TH]M\d\d|\d+) ', '', n)      # as in main.js: a TM is its move, 20 Coins are Coins


def gen1_moves(paths=P1):
    import extract      # puts the old tool on sys.path, which gen1_moves.py needs
    from gen1_moves import show
    out = {}; mine = {key(n): t for n, t in MOVE1.items()}; texts = [re.sub(r'\n+', '\n', (p / 'data/moves/moves.asm').read_text()) for p in paths]; assert len(set(texts)) == 1
    high = set(re.findall(r'db (\w+)', (paths[0] / 'data/battle/critical_hit_moves.asm').read_text()))
    for p in paths:                                         # Swift: the US games ask for its effect first. In the Japanese ones that is only reached when the foe has a Substitute, so it misses as others do
        t = (p / 'engine/battle/core.asm').read_text(); t = t[:t.index('cp SWIFT_EFFECT')].split('cp DREAM_EATER_EFFECT')[-1]; late = 'CheckTargetSubstitute' in t; assert late == (p not in P1)
        if late: mine[key('Swift')] = '{t} attack, power {p}.'
    for n, e, p, t in re.findall(r'^\tmove (\w+),\s*(\w+),\s*(\d+), (\w+),', texts[0], re.M):
        name = show(n); d = dict(t=t.replace('_TYPE', '').capitalize(), p=p); line = mine.get(key(name)) or EFFECT1[e]
        if not line or '%' in line[:4] or e in ('RECOIL_EFFECT', 'DRAIN_HP_EFFECT', 'JUMP_KICK_EFFECT', 'HYPER_BEAM_EFFECT') and key(name) not in mine: line = '{t} attack, power {p}. ' + (line or ('Critical hits are frequent.' if n in high else ''))
        out[name] = line.format(**d).strip()
    return out


def own(lines):
    """A description of the game as one sentence of plain text"""
    s = ''
    for l in lines:
        l = l.replace('@', '').strip()
        if s.endswith('-') and re.match(r'type|level|strike|colored', l): s += l
        elif s.endswith('-'): s = s[:-1] + l
        else: s += (('. ' if re.match(r'2nd turn', l) else ' ') if s else '') + l
    s = s.replace('SPCL.DEF', 'Special Defense').replace('SPCL. ATK', 'Special Attack').replace('ATK', 'Attack').replace('SPCL.', 'Special').replace('MR.#MON', 'Mr. #MON').replace('S.S.AQUA', 'S.S. Aqua').replace('#MON', 'Pokémon').replace('# DOLL', 'Poké Doll').replace(' & ', ' and ')
    s = re.sub(r'(\d)HP\b', r'\1 HP', s).replace('HOLD', 'when held').replace('1 BTL', 'one battle')
    s = re.sub(r"\b(?!HP|PP|KO|EXP\b)[A-Z]{2,}\b", lambda h: h[0].capitalize(), s).replace('EXP.', 'Exp.').replace('exp. points', 'Exp. Points').replace("'", '’')
    s = re.sub(r'\.? \(([^()]*)\)\.?$', r' (\1).', s)
    return s if s.endswith('.') else s + '.'


def gen2_names():
    """{key: name} of all items and moves, spelled as gsc_extract.py does"""
    from gsc_extract import cap
    return {key(n): cap(n).replace('# ', 'Poké ') for p in P2 for f in ('items', 'moves') for n in re.findall(r'li "(.*?)"', (p / f'data/{f}/names.asm').read_text()) if not re.match(r'TERU|\?|TM|HM', n)}


def gen2_own():
    """{key: line} from both decompilations. They have to say the same, apart from typing (SPELLING)"""
    out = {}
    for p in P2:
        for f in ('items', 'moves'):
            names = re.findall(r'li "(.*?)"', (p / f'data/{f}/names.asm').read_text()); t = (p / f'data/{f}/descriptions.asm').read_text(); order = re.findall(r'^\tdw (\w+)', t, re.M); say = {}
            for labels, body in re.findall(r'^((?:\w+:+\n)+)((?:\t(?:db|next).*\n)+)', t, re.M):
                for l in re.findall(r'\w+', labels): say[l] = own(re.findall(r'"(.*?)"', body))
            for n, l in zip(names, order):
                if say[l] == '?.': continue
                if key(n) in out and out[key(n)] != say[l]: assert key(n) in SPELLING, (n, out[key(n)], say[l])
                out.setdefault(key(n), say[l])
    return out


SPELLING = {'guardspec', 'xspecial', 'expshare', 'brickpiece', 'mirrorcoat'}      # Crystal typed these anew; its line counts


def lines(gen):
    """{key: (line, 'game' or 'written')}"""
    if gen == 1: return {key(n): (t, 'written') for n, t in {**GEN1, **gen1_moves()}.items()}
    out = {k: (t, 'game') for k, t in gen2_own().items()}; assert all(key(n) in out or n == 'Coins' for n in GEN2), [n for n in GEN2 if key(n) not in out]
    return {**out, **{key(n): (t, 'written') for n, t in GEN2.items()}}


# ---- the names on the page ----------------------------------------------------


def title(n):
    """itemName() in data.js"""
    if not re.fullmatch('[A-Z0-9_]+', n): return n
    s = re.sub(r"(^|[^a-z'])([a-z])", lambda h: h[1] + h[2].upper(), n.replace('_', ' ').lower())
    return re.sub('^Guard Spec$', 'Guard Spec.', re.sub('^(Pp|Hp) ', lambda h: h[0].upper(), s).replace('Poke ', 'Poké ')).replace('Thunder Stone', 'Thunderstone')


def sentences(d):
    for c in d.get('ch') or []: yield from (o['n'] for o in c['o'])
    for m in d['maps'].values():
        yield from (m.get('cd') or {}).values()
        yield from (v[1] for v in (m.get('mi') or {}).values())
        for w in m.get('wk') or []: yield w['t']; yield w.get('n')
        for p in m.get('pm') or []: yield p.get('h')
        for t in m.get('td') or []: yield from t['f']
        for s in m.get('sh') or []: yield s.get('w'); yield s['mi'][1] if s.get('mi') else ''; yield from (q[3] for q in s['l'] if len(q) > 3)
        for k in m['m']: yield k.get('n')
        for l in m.get('lk') or []: yield l['t']
        for e in m.get('ev') or []: yield e['t']; yield e['n']
        for s in m.get('sv') or []: yield s['t']; yield s['n']; yield s.get('x')


def mentioned(d, gen):
    """The names of items and moves inside the sentences of a map file, longest first: info.js looks for exactly these"""
    known = [*GEN1, *gen1_moves()] if gen == 1 else [*gen2_names().values(), 'SquirtBottle']; found = set()
    known = sorted({n for n in known if n != 'Coins'}, key=lambda n: (-len(n), n)); R = re.compile(r'\b(?:[TH]M\d\d )?(?:' + '|'.join(map(re.escape, known)) + r')\b(?! Train| maker| Badge)')      # Magnet Train, Charcoal maker, Thunder Badge
    for s in sentences(d): found.update(R.findall((s or '').replace('Lake of Rage', '')))      # the lake is not the move
    return sorted(found, key=lambda n: (-len(n), n))


def japanese(paths, maps):
    """{name: line} for the Japanese games where it is another one. Every name on their maps needs a line in the file of the US games"""
    us, jp, have = gen1_moves(), gen1_moves(paths), json.loads((SITE / 'gen1/data/tips.json').read_text()); names = {}
    for d in maps: names |= on_page(d)
    lack = sorted(n for n in names if n != 'No Item' and n not in have); assert not lack, lack
    return {n: t for n, t in jp.items() if t != us[n]}


def japanese2(maps):
    """the same for the Japanese games of Gen 2: no line is another one, since the numbers in the code and the tables they rest on are the same (jp2_check.py). Every name needs its line"""
    have = json.loads((SITE / 'gen2/data/tips.json').read_text()); names = {n for d in maps for n in on_page(d)}; lack = sorted(n for n in names if n != 'No Item' and n not in have); assert not lack, lack
    return {}


def on_page(d):
    out = {}; put = lambda n, w: out.setdefault(bare(title(n)), w)
    for m in d['maps'].values():
        for i in m['vi'] + m['hi']: put(i[2], 'item')
        for i in m.get('xt') or []: put(i[3], 'gift')
        for s in m.get('sh') or []: [put(q[0], 'shop') for q in s['l'] if not (len(q) > 2 and q[2])]
        for w in m.get('wk') or []: [put(l[0], 'shop') for l in w.get('l') or []]
        for t in m['tr']:
            for p in [q for r in [t, *t.get('re', [])] for q in r.get('p') or []]:
                for x in p[2]: put(x, 'move')
                if len(p) > 3 and p[3]: put(p[3], 'held')
    for n in d['nm']: put(n, 'sentence')
    return out


BALLS = {1: ('Poké Ball', 'Great Ball', 'Ultra Ball', 'Safari Ball'), 2: ('Poké Ball', 'Great Ball', 'Ultra Ball', 'Park Ball', 'Fast Ball', 'Heavy Ball', 'Lure Ball')}      # in the wild rows, ballsFor() in balls.js
def shown(gen):
    """Every item and move name of the page: {name: where}"""
    out = {}
    for f in FILES[gen]: out = {**on_page(json.loads((SITE / f'gen{gen}/data/{f}.json').read_text())), **out}
    return {**{n: 'ball' for n in BALLS[gen]}, **{n: w for n, w in out.items() if n != 'No Item'}}


def main(write):
    bad = 0; note = ['# Tooltips: what each item and move says', '', 'Made by `tips.py`, do not edit here. Change a line in `tips.py` (`GEN1`, `MOVE1`, `EFFECT1`, `GEN2`) and run it again.', '']
    for gen in FILES:
        L = lines(gen); names = shown(gen); lack = sorted(n for n in names if key(n) not in L); bad += len(lack)
        if lack: print(f'gen{gen}: no line for', lack); continue
        out = {n: L[key(n)][0] for n in sorted(names)}; long = [n for n, t in out.items() if len(t) > 78 or '\n' in t or '{' in t or '#' in t]; bad += len(long)
        if long: print(f'gen{gen}: not one short line', long)
        p = SITE / f'gen{gen}/data/tips.json'; text = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
        if write:
            from pack import pack
            p.write_text(text); pack(p)
        elif not p.is_file() or p.read_text() != text: print(p.name, f'of gen{gen} is not what tips.py writes'); bad += 1
        print(f'gen{gen}: {len(out)} names, longest line {max(map(len, out.values()))}, {sum(L[key(n)][1] == "written" for n in out)} written')
        for what, kind in (('written', 'written for shinxmap'), ('game', 'the games’ own text, joined to one line')):
            for w, head in ((0, 'items'), (1, 'moves')):
                l = [n for n in out if L[key(n)][1] == what and (key(n) in MOVES[gen]()) == bool(w)]
                if l: note += [f'## Gen {gen}, {head}: {kind} ({len(l)})', '', *(f'- **{n}**: {out[n]}' for n in l), '']
    if write and not bad: (HERE / 'notes/tooltips.md').write_text('\n'.join(note))
    return bad


MOVES = {1: lambda: {key(n) for n in gen1_moves()}, 2: lambda: {key(n) for n in re.findall(r'li "(.*?)"', (P2[0] / 'data/moves/names.asm').read_text())}}
if __name__ == '__main__': sys.exit(bool(main(sys.argv[1:] != ['check'])))
