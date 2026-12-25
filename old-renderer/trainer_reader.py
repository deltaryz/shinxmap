#!/usr/bin/env python3
"""
Parse Gen 1 trainer party data from pokered/pokeyellow ASM source files.

Provides:
  get_trainer_class_name(class_id, version) -> str
  get_trainer_party(class_id, trainer_num, version) -> list of
      {'species': str, 'level': int, 'moves': [str, ...]}
"""

import re
from pathlib import Path
from functools import lru_cache

ROOT = Path(__file__).resolve().parent.parent  # pokered/ and pokeyellow/ are in the repo root

REPO_DIRS = {
    "red":    ROOT / "pokered",
    "blue":   ROOT / "pokered",
    "yellow": ROOT / "pokeyellow",
}

SPECIES_DISPLAY = {
    "NIDORAN_M": "Nidoran\u2642",
    "NIDORAN_F": "Nidoran\u2640",
    "MR_MIME":   "Mr. Mime",
    "FARFETCHD": "Farfetch'd",
}

def _species_to_display(name):
    if name in SPECIES_DISPLAY:
        return SPECIES_DISPLAY[name]
    return name.replace("_", " ").title()

_MOVE_SPECIAL = {
    "PSYCHIC_M": "Psychic", "SONICBOOM": "SonicBoom", "VICEGRIP": "Vise Grip",
    "BUBBLEBEAM": "BubbleBeam", "AURORA_BEAM": "Aurora Beam",
    "RAZOR_WIND": "Razor Wind", "SAND_ATTACK": "Sand-Attack",
    "DOUBLESLAP": "DoubleSlap", "COMET_PUNCH": "Comet Punch",
    "MEGA_PUNCH": "Mega Punch", "PAY_DAY": "Pay Day",
    "FIRE_PUNCH": "Fire Punch", "ICE_PUNCH": "Ice Punch",
    "THUNDERPUNCH": "ThunderPunch", "KARATE_CHOP": "Karate Chop",
    "DOUBLE_KICK": "Double Kick", "MEGA_KICK": "Mega Kick",
    "JUMP_KICK": "Jump Kick", "ROLLING_KICK": "Rolling Kick",
    "WING_ATTACK": "Wing Attack", "VINE_WHIP": "Vine Whip",
    "DOUBLE_EDGE": "Double-Edge", "TAKE_DOWN": "Take Down",
    "SKULL_BASH": "Skull Bash", "HORN_ATTACK": "Horn Attack",
    "FURY_ATTACK": "Fury Attack", "HORN_DRILL": "Horn Drill",
    "POISON_STING": "Poison Sting", "TAIL_WHIP": "Tail Whip",
    "THUNDER_WAVE": "Thunder Wave", "THUNDER_SHOCK": "ThunderShock",
    "THUNDERBOLT": "Thunderbolt", "ROCK_THROW": "Rock Throw",
    "ROCK_SLIDE": "Rock Slide", "WATER_GUN": "Water Gun",
    "HYDRO_PUMP": "Hydro Pump", "ICE_BEAM": "Ice Beam",
    "FIRE_BLAST": "Fire Blast", "FIRE_SPIN": "Fire Spin",
    "SOLAR_BEAM": "SolarBeam", "PETAL_DANCE": "Petal Dance",
    "HYPER_BEAM": "Hyper Beam", "RAZOR_LEAF": "Razor Leaf",
    "LEECH_SEED": "Leech Seed", "LEECH_LIFE": "Leech Life",
    "STUN_SPORE": "Stun Spore", "SLEEP_POWDER": "Sleep Powder",
    "POISON_POWDER": "PoisonPowder", "BODY_SLAM": "Body Slam",
    "DOUBLE_TEAM": "Double Team", "PIN_MISSILE": "Pin Missile",
    "SWORDS_DANCE": "Swords Dance", "POISON_GAS": "Poison Gas",
    "HYPER_FANG": "Hyper Fang", "SUPER_FANG": "Super Fang",
    "SELF_DESTRUCT": "Selfdestruct", "EGG_BOMB": "Egg Bomb",
    "MEGA_DRAIN": "Mega Drain", "SKY_ATTACK": "Sky Attack",
    "DRAGON_RAGE": "Dragon Rage", "FURY_SWIPES": "Fury Swipes",
    "TRI_ATTACK": "Tri Attack", "FOCUS_ENERGY": "Focus Energy",
    "DEFENSE_CURL": "Defense Curl", "MIRROR_MOVE": "Mirror Move",
    "HIGH_JUMP_KICK": "Hi Jump Kick", "NIGHT_SHADE": "Night Shade",
    "SOFTBOILED": "Soft-Boiled", "SWIFT": "Swift",
}

def _move_to_display(name):
    if not name or name == "NO_MOVE":
        return None
    if name in _MOVE_SPECIAL:
        return _MOVE_SPECIAL[name]
    return name.replace("_", " ").title()


@lru_cache(maxsize=4)
def _load_trainer_names(version):
    repo = REPO_DIRS[version]
    path = repo / "data/trainers/names.asm"
    names = []
    for line in path.read_text().splitlines():
        m = re.match(r'\s*li\s+"([^"]+)"', line)
        if m:
            names.append(m.group(1))
    return names


def get_trainer_class_name(class_id, version="red"):
    names = _load_trainer_names(version)
    idx = class_id - 1
    return names[idx] if 0 <= idx < len(names) else f"CLASS_{class_id}"


@lru_cache(maxsize=4)
def _load_trainer_parties(version):
    repo = REPO_DIRS[version]
    path = repo / "data/trainers/parties.asm"
    text = path.read_text()

    # Get class order from TrainerDataPointers table
    class_order = []
    in_table = False
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("TrainerDataPointers:"):
            in_table = True
            continue
        if in_table:
            m = re.match(r'\s*dw\s+(\w+)', line)
            if m:
                class_order.append(m.group(1))
            elif s and not s.startswith(";") and not s.startswith("table_width"):
                break

    # Parse each XxxData: block
    data_blocks = {}
    current_label = None
    current_entries = []

    def flush():
        if current_label:
            data_blocks[current_label] = list(current_entries)

    for line in text.splitlines():
        m_label = re.match(r'^(\w+Data):', line)
        if m_label:
            flush()
            current_label = m_label.group(1)
            current_entries = []
            continue
        if current_label is None:
            continue
        s = line.strip()
        if not s or s.startswith(";"):
            continue
        m_db = re.match(r'\s*db\s+(.+)', line)
        if not m_db:
            continue
        raw = m_db.group(1).split(";")[0].strip()
        parts = [p.strip() for p in raw.split(",") if p.strip()]
        if not parts or parts == ["0"]:
            continue

        if parts[0] in ("$FF", "0xFF"):
            party = []
            i = 1
            while i + 1 < len(parts):
                if parts[i] == "0" or parts[i+1] == "0":
                    break
                lvl_s = parts[i]
                try:
                    lvl = int(lvl_s) if not lvl_s.startswith("$") else int(lvl_s[1:], 16)
                except ValueError:
                    lvl = 0
                party.append((parts[i+1], lvl))
                i += 2
            if party:
                current_entries.append(party)
        else:
            try:
                lvl = int(parts[0]) if not parts[0].startswith("$") else int(parts[0][1:], 16)
            except ValueError:
                continue
            party = [(sp, lvl) for sp in parts[1:] if sp != "0"]
            if party:
                current_entries.append(party)

    flush()

    result = {}
    for idx, label in enumerate(class_order):
        entries = data_blocks.get(label, [])
        result[idx + 1] = entries
    return result


@lru_cache(maxsize=4)
def _load_learnsets(version):
    repo = REPO_DIRS[version]

    # Level-1 moves from base_stats/*.asm
    start_moves = {}
    renames = {"NIDORANM": "NIDORAN_M", "NIDORANF": "NIDORAN_F", "MRMIME": "MR_MIME"}
    for f in (repo / "data/pokemon/base_stats").glob("*.asm"):
        text = f.read_text()
        m = re.search(r'db\s+([\w,\s]+?)\s*;\s*level 1 learnset', text)
        if m:
            moves = [mv.strip() for mv in m.group(1).split(",")
                     if mv.strip() and mv.strip() != "NO_MOVE"]
            sp = f.stem.upper().replace("-", "_")
            sp = renames.get(sp, sp)
            start_moves[sp] = moves

    # Level-up moves from evos_moves.asm
    evos_path = repo / "data/pokemon/evos_moves.asm"
    learnsets = {}
    current_sp = None

    sp_renames = {"NIDORANM": "NIDORAN_M", "NIDORANF": "NIDORAN_F", "MRMIME": "MR_MIME"}

    for line in evos_path.read_text().splitlines():
        m_label = re.match(r'^(\w+)EvosMoves:', line)
        if m_label:
            sp_raw = m_label.group(1).upper()
            current_sp = sp_renames.get(sp_raw, sp_raw)
            learnsets[current_sp] = []
            continue
        if current_sp is None:
            continue
        m_lm = re.match(r'\s*db\s+(\d+),\s*(\w+)', line)
        if m_lm:
            learnsets[current_sp].append((int(m_lm.group(1)), m_lm.group(2)))

    all_sp = set(start_moves) | set(learnsets)
    return {sp: {"start": start_moves.get(sp, []),
                 "levelup": sorted(learnsets.get(sp, []), key=lambda x: x[0])}
            for sp in all_sp}


def _compute_moves(species, level, version):
    data = _load_learnsets(version).get(species.upper(), {"start": [], "levelup": []})
    moves = list(data["start"])
    for lv, mv in data["levelup"]:
        if lv > level:
            break
        if mv == "NO_MOVE":
            continue
        if len(moves) < 4:
            moves.append(mv)
        else:
            moves = moves[1:] + [mv]
    return [d for d in (_move_to_display(m) for m in moves) if d]


def get_trainer_party(class_id, trainer_num, version="red"):
    parties = _load_trainer_parties(version)
    class_parties = parties.get(class_id, [])
    idx = trainer_num - 1
    if idx < 0 or idx >= len(class_parties):
        return []
    return [{"species": _species_to_display(sp), "level": lvl,
             "moves": _compute_moves(sp, lvl, version)}
            for sp, lvl in class_parties[idx]]


if __name__ == "__main__":
    # Quick test for SS Anne 2F Rooms trainers
    # Gentleman=0x29=41, Fisher=0x0E=14, CooltrainerF=0x20=32
    for version in ("red", "yellow"):
        print(f"\n=== {version.upper()} ===")
        for cls_id, num in [(41, 1), (14, 1), (41, 2), (32, 1)]:
            name = get_trainer_class_name(cls_id, version)
            party = get_trainer_party(cls_id, num, version)
            print(f"\n{name} #{num}:")
            for p in party:
                print(f"  {p['species']:12s} L{p['level']:2d}  {', '.join(p['moves'])}")
