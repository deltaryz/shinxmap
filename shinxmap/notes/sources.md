# Sources outside this project

What was used for the second audit (`audit-2.md`), what each one is good for, and where it is wrong. The ROM decides; a source only says where to look.

## ROM layout and engine
| Source | Good for | Careful |
|---|---|---|
| <https://github.com/pret/pokered>, <https://github.com/pret/pokeyellow>, <https://github.com/pret/pokegold>, <https://github.com/pret/pokecrystal> | Names, addresses, scripts, constants. Each builds a ROM byte for byte; `roms.sha1` holds the checksums. The six ROMs here have exactly these (Crystal is 1.0, `pokecrystal.gbc`) | Comments are written by people. `inaccessible` in `hidden_events.asm` is right about the Nugget of the Safari Zone Gate, but the coins under the slot machine (Game Corner 12,15) have no such comment. Labels can be named after a neighboring thing. Lines move between versions of the repository |
| <https://github.com/pret/pokecrystal/blob/master/docs/bugs_and_glitches.md>, the same file in pokegold | List of about 100 bugs of the engine: which Balls do nothing, Clair's second TM24, fishing on top of people | Only Gen 2, and only what was noticed |
| <https://github.com/pret/pokecrystal/blob/master/docs/map_event_scripts.md>, <https://github.com/pret/pokered/wiki> | How map scripts, events and trainer headers are built | Describes the current repository, with labels newer than ours |
| <https://github.com/pret/pokeemerald>, `graphics/types` and `src/pokemon_summary_screen.c` | Icons of the types and which palette each uses | Read by `type_icons.py`; not compared with a ROM |
| <https://gbdev.io/pandocs/> | Hardware: memory banks, cartridge RAM, the clock of MBC3 | Nothing about the games |
| <https://github.com/LIJI32/SameBoy/blob/master/BESS.md>, <https://github.com/mgba-emu/mgba> (`serialize.h`) | Savestate formats of the importer | Only states made by newer versions of the emulators |
| <https://docs.pyboy.dk/> | The emulator of `tests/emu/` | Colors and sound differ from a Game Boy; not used for either |
| <https://datacrystal.tcrf.net/>, <https://tcrf.net/> | RAM maps, unused content | Answer 403 to this machine, not used |

## Mechanics
| Source | Good for | Careful |
|---|---|---|
| <https://www.dragonflycave.com/mechanics/gen-i-capturing>, `gen-ii-capturing` | Catch formula, read from the code, with its errors | Rounds to percent |
| <https://glitchcity.wiki/wiki/Trainer_escape_glitch> | That a trainer can be just past the screen | Does not give the rule for sight at the edge of the screen; the code does (`TrainerEngage`) |
| <https://github.com/kwsch/PKHeX> | Save layouts of many languages | Not a source for what happens in the game |

## Places, Pokemon, items
| Source | Good for | Wrong or different |
|---|---|---|
| <https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv> (veekun's tables) | All wild tables of the six games in one file. Gen 1 agrees with the ROMs completely | Gen 2 has 134 tables that differ. The cases checked in the emulator are its errors, swapped slots of the same chance and the single Whirl Islands 1F area are not: see `audit-2.md` |
| <https://bulbapedia.bulbagarden.net/> (through its `api.php`) | Items, trainers, wild tables per place, and which places have no spot to fish | Order of some teams; level ranges that skip a slot; the page answers 403 to scripts, the API does not |
| <https://www.serebii.net/pokearth/> | Items per route with the way to get them | Gen 1 chances of the second to fourth slot are shifted by 5 points on most routes |
| <https://strategywiki.org/> | Order of the story, words for places | Written for players: no coordinates, no rates |
| GameFAQs | Old guides | Answers 403 to this machine, not used |
