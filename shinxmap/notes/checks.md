# Log of correctness checks

Every check of the site against something outside it, every error found, and what is still open. As of 2.8.1, `cabe04e`, 2026-12-27.

**To add an entry:** one row in "Checks" with the next number (date, version, what against what, exact count, result, commit) and one row per error in "Data errors" or "Display and behavior" (found by which check, or "reported"; version; commit). Move a line out of "Open" once it is settled.

How to read it:
- Dates are those of the commits (UTC). Commits are on `main`. "live" marks a fix that was first made on the branch `live` and ported later.
- "reported" means a person saw it on the page. "C12" means check 12 found it. "Not recorded" means no source says who found it.
- "This machine" marks numbers from run logs in `../.tools`, which are not in git. Numbers from the private work journal say so. All others are in the commit or note named.
- Design changes (colors, spacing, wording by taste) are not errors and not listed.

## Open

| What | Where | Evidence |
|---|---|---|
| Does a badge in a save prove that its Gym Leader is beaten? | Save import | Only edited saves differ (C24). Leaders are not ticked from badges |
| On a first visit the map data is downloaded twice: by the page, then by `sw.js` for its store (`no-store`, another `?v=`) | Service worker, since 2.9.0 | Node, real head script and `sw.js`, 12-27: `rb.json.gz` 84,981 bytes or `gs.json.gz` 149,532 bytes twice. `tests/twice.js` in a browser on doritobox, Gen 1: 21 files, 470,025 bytes twice. Left for the version after 2.10.0 |
| Thin black line across the overworld on an iPhone after it slept | iOS Safari | Same edge on delta's phone around plain see-through labels on a test page, 2026-12-27: Safari darkens the last row of a see-through layer that ends within a device pixel. 2.5.22 and 2.5.23 missed that; 2.9.3 makes the layer of the top bar end on a whole pixel. Waiting for delta to confirm (B20) |

## Checks

### Before the first audit

| No. | Date, version | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C1 | before 2.0.1; map of Gen 1 only, 1.0.0 | Clicking through the page against all maps in the ROM; data and overworld pixels against the older map tool | Red, Blue, Yellow; every map the page does not reach has a reason | Passed. 9 doors per version can never be used and got no marker. Exact counts are not on record | `../regionmap/README.md`, not in git |
| C2 | 12-25, 2.0.1 | Same for Gen 2: page against the asm text, pixels against an independent decode, roamer table (16 routes) row by row | All maps of Gold/Silver and Crystal; 13 and 16 maps left out, each with a reason | 31 browser runs passed (job report). The decompilations build ROMs with the same SHA-1 as ours | `7f0b35e`, `tests/parity2.py`, `pixels2.py`, `unreachable2.py`, `roam.js` |
| C3 | 12-25, 2.1.0 | Map edge markers against tiles a player can reach | Now 78 edges in each Gen 1 file, 142 in each Gen 2 file | Many markers on tiles nobody can reach (D3) | `607285f`, `tests/edges_check.py` |
| C4 | 12-25, 2.1.0 | Trainer Fly tiles played in the emulator, with trainers said to be one tile short as a control | 39 tiles in Red/Blue, 39 in Yellow | All work | `607285f`, `tests/fly_proof.py`, `fly_reach.py` |
| C5 | 12-25, 2.1.0 | Headbutt scores against the game's own `GetTreeScore` in the emulator | 729 trees in Gold/Silver, 720 in Crystal, 10 Trainer IDs each | All equal | `607285f`, `tests/headbutt_rom.py`, `headbutt.js` |
| C6 | 12-25, 2.2.0 | Save reader against a second decoder; made-up saves in every format: good, cut, damaged, wrong game | 71 browser runs; 12 public Gambatte states of Red; private save files | Passed. No real file for some formats, see "Not checked" | `6d61c8b`, `tests/sav.js`, `sav_check.py`, `gqs_check.py` |
| C7 | 12-25, 2.3.0 | Shops, prizes, trades, gifts, healers and missable marks against the decompilations' tables | Evidence for each missable mark: 124 Red/Blue, 120 Yellow, 136 Gold/Silver, 140 Crystal (counts of the current file) | 95 browser runs. Missing and wrong entries D4 to D7 | `00ebcfe`, `tests/more_check.py`, `evidence-2.3.0.md` |
| C8 | 12-25, 2.4.0 | One game at a time: every map shows only what is in that game | All maps, six games | Passed | `2efe8fd`, `tests/versions.js` |
| C9 | 12-25, 2.4.1 | Closed map borders: is the border shut, and is the gate named the way through | 2 noted edges per Gen 1 file, 24 per Gen 2 file | The false "no way across" is gone (D8) | `0039319`, `tests/edges_check.py` |
| C10 | 12-25, 2.4.14 | Text of every map page, old build against new | 8,978 and 8,977 texts | Script and count only in the private journal | `8ea07c5` |
| C11 | 12-25, 2.4.26 | Exported image against the page, map by map | `export.js` can do every map of every version; the release run does every sixth map of one version | 43 browser tests passed; one display error (B12) | `8a6fc7d` |
| C12 | 12-25, 2.4.27 | Completion pane: ticking everything gives N/N; entries of one game compared with the others | Six games, both modes | D12 to D14 | `d8ba65e`, `tests/comp.js` |
| C13 | 12-25, 2.4.28 to 2.4.33 | Six speed sessions: new build against old, same text and same pixels | Every zoom step and color scheme in `same.js`; often only its quick form | No difference kept. No check of game data | `d9c404c` to `e9eba93`, `tests/same.js` |

### First audit and after

| No. | Date, version | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C14 | 12-25, 2.4.34 | **First audit:** every value of the data against the six ROMs, read by separate code | 103,907 Red, 103,913 Blue, 107,093 Yellow, 177,666 Gold, 177,718 Silver, 209,267 Crystal: 879,564 values | D13 to D25; what was missing on the page came in 2.4.36, D29 to D34 | `df19798`, `audit-2.4.34.md` |
| C15 | 12-25, 2.4.34 | Labels: what the page says against the data | 222 maps in Red and Blue, 223 Yellow, 355 Gold and Silver, 372 Crystal | D26, D27 | `df19798`, `tests/audit/labels.js` |
| C16 | 12-25, 2.4.36 | The audit extended to gifts, coins and times of day; a full save of 2.4.34 stays full | Six games | D29 to D34; no tick lost | `8494d0d`, `tests/carry.py` |
| C17 | 12-25, 2.4.38 | Compressed copies against their JSON, here and on the host | All 6 data files of that version | Equal; the published copies too (journal) | `48b04ae`, `pack.py check`, `tests/packed.js`, `host_check.py` |
| C18 | 12-25, 2.4.41 | Tooltip for every item and move name on the page | 591 lines now: 228 Gen 1, 363 Gen 2. 301 are the games' own text, 290 written here from the move data and code | Every name has one. Texts that say what the game does not do were replaced | `4677086`, `tooltips.md`, `tests/tips.js` |
| C19 | 12-26, 2.4.46 | Totals one save can reach, against the decompilations, for every way to choose | Six games | Totals changed to what is possible (D36) | `16de51d`, `tests/full_reach.py`, `fate.js` |
| C20 | 12-26, 2.5.0 and 2.5.42 | Places of the interiors: free, named, a line for each door | All maps of the four files | Passed. 59 of 59 and 61 of 61 browser tests | `7b647e4`, `352339b`, `tests/interiors_check.py`, `interiors.js` |
| C21 | 12-26, 2.5.29 | Moving tiles against the ROMs' own code on a small processor written for it | Every tileset, all six games | Equal. The first release run had 2 failures: one a flaw of the new test, one the flaky `ported.js` | `8502d78`, `tests/gb.js`, `anim.js` |

### Second audit, locks and events, totals

| No. | Date, version | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C22 | 12-26, 2.5.45 to 2.8.0 | **Second audit:** the page against the six games running in PyBoy | Table below | Wrong: C23 and D45. What did not come up is listed in `audit-2.md` | `b215431`, `6db9c0c`, `ae0634e`, `b895efb` |
| C23 | 12-26, 2.5.49; Crystal at 2.8.0 | **Sight lines and pickups:** every beam walked in the emulator, every hidden item faced | Sight: 2,180 Red, 2,180 Blue, 2,143 Yellow, 1,354 Crystal values. Gold and Silver not run | D37 to D39 | `629df3a`, again as `34d9304`; Crystal `6db9c0c` |
| C24 | 12-26, 2.5.50 | **Save import:** ticks against each other and against the box under CONTINUE in the game | 206 files, 86 readable, 88 saves; 54 cartridge saves shown by the game. From public projects and private save files | 54 of 54 equal. 2 of 88 contradict themselves, both edited. One false find (D40) | `bbeab34`, `b215431`, `tests/emu/saves.py` |
| C25 | 12-26, 2.5.51 to 2.8.0 | **Guides:** PokeAPI, Bulbapedia (124 pages), Serebii (71 route pages) | PokeAPI: wild tables of all six games; the others wild, items, Bulbapedia also trainers | Gen 1 against PokeAPI: 0 differ. Gen 2: 134 differ, every case run was the guide's error; not every one of the 134 is (swapped equal slots, one area for five Whirl Islands maps). One point for Bulbapedia: fishing nobody can reach (D42) | `b215431`, `audit-2.md`, `sources.md` |
| C26 | 12-26, 2.6.0 | **Locks, events, obstacles, services, prerequisites** and their flags against the ROM bytes | Now 3,393 checks; per file 71, 70, 31, 36 locks and 8, 9, 29, 29 events (Red/Blue, Yellow, Gold/Silver, Crystal) | First browser run 53 of 61 (journal), then 61 of 61. Fixed before release: B24, B25 | `8e511a9`, `321dfb8`, `b9a87aa`, `tests/mechanics_check.py`, `mechanics.js` |
| C27 | 12-26, 2.6.0 | Can every event be done in one save, does any script clear its flag | All events, six games | Yes; one can be lost for good (D35) | `23b0180`, `events.md`, `tests/complete.js` |
| C28 | 12-26, 2.7.0 and 2.8.0 | **Totals of one save:** Caught and Seen worked out from the decompilations and ticked on the page's scripts | Every way to choose: 36 in Red and in Blue, 144 in Gold. Caught 124, 124, 129, 199, 199, 206. Seen 145, 145, 146, 236, 235, 238 (Red, Blue, Yellow, Gold, Silver, Crystal) | D36, D41 | `0de9745`, `3ff6317`, `tests/full_reach.py`, `complete.js` |
| C29 | 12-26, 2.8.0 | Pictures of items and obstacles against the sprites and objects in the ROMs | Part of C26: 121 Red, 121 Blue, 122 Yellow, 142 Gold, 142 Silver, 182 Crystal | Equal | `3ff6317`, `tests/mechanics_check.py` |

C22 in compared values. "all": every entry the page has.

| | Red | Blue | Yellow | Gold | Silver | Crystal |
|---|---|---|---|---|---|---|
| wild | all 1,530 | all 1,536 | all 1,554 | sample 1,245 | sample 1,254 | sample 1,127 |
| fishing | all 561 | all 561 | all 439 | sample 475 | sample 475 | sample 427 |
| headbutt, Rock Smash | - | - | - | sample, not counted | sample, not counted | sample, not counted |
| trainers | all 5,337 | all 5,323 | all 5,124 | all 4,374 | all 4,374 | all 4,467 |
| items on the ground | all 416 | all 416 | all 432 | all 414 | all 414 | all 534 |
| hidden items | all 189 | all 189 | all 192 | all 261 | all 261 | all 255 |
| shops | all 188 | all 188 | all 192 | all 424 | all 424 | all 424 |
| gifts, coins, machines | all 94 | all 94 | all 94 | 24 of 133 gifts | not run | 6 gifts |
| trades | all 27 | all 27 | all 21 | all 49 | all 49 | all 57 |
| standing and given Pokemon | all 75 | all 75 | all 75 | all 117 | all 117 | 120 of 129 |
| doors, holes | all 2,361 | all 2,361 | all 2,373 | all 3,515 | not run | all 3,669 |
| map edges | all 228 | all 228 | all 228 | all 351 | all 351 | all 351 |

"all trainers" compares what came up: 8 in Red and Blue, 18 in Yellow, 86 in Gold and Silver and 92 in Crystal start by script or need a story state and did not fight in the full run.

### 2.8.1

None of these has run in a browser yet.

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C30 | 12-27 | **Can it be reached:** every fishing, Surf, grass, Rock Smash and Headbutt table against the tiles in reach, then the games' own check for a rod and for a tree | Tiles: 4,660 checks. Rod: 8,765 looks each in Red and Blue, 7,662 Yellow, 18,066 each in Gold and Silver, 4,686 Crystal. Tree: 6,048 looks in each Gen 2 game (looks: this machine) | D42 to D44. After that 0 differ. S.S. Anne bow stays: the rod works there | `2834f95`, `25b70f4`, `tests/water_reach.py`, `emu/rods.py`, `emu/treetiles.py` |
| C31 | 12-27 | **Lost battles:** every standing Pokemon won, lost and run from in the game, then looked for again | 14 each in Red, Blue and Yellow, 30 each in Gold and Silver, 32 in Crystal: 134 (this machine) | One wrong line (D45); all others hold | `2834f95`, `tests/emu/ends.py` |
| C32 | 12-27 | All checks without a browser on the final data, and reading the history for this file | C14 again: 104,064 Red, 104,070 Blue, 107,264 Yellow, 177,444 Gold, 177,496 Silver, 209,339 Crystal, 879,677 values (this machine). Also `parity2` (14,393), `more_check`, `gen1_regress`, `edges_check`, `full_reach`, `mechanics_check`, `interiors_check`, `mechanics.js`, `complete.js`, `carry` | 0 differ. Reading the history found the rival labels (D46) | `25b70f4` |

### 2.10.0, Japanese games

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C33 | 12-27 | **Japanese tables:** what the site shows of Red, Green, Blue and Yellow against the bytes of the four ROMs; the files against a new build; what the page puts together against the generator | 2,020 checks, 38,515 bytes | 0 differ | `jp.py check`, `jp_check.py`, `tests/jp_same.js` |
| C34 | 12-27 | **Earlier Japanese revisions** against the last one | Red 1.0, Green 1.0, Yellow 1.0, 1.1, 1.2. Blue has one | The site would show the same | `jp.py revs` |
| C35 | 12-27 | **US games unchanged by the Japanese ones:** data files, and the text of every map, export and total against 2.9.5, in Node | All maps of six games | Data the same byte for byte, text the same | `git diff`, this machine |
| C36 | 12-27 | **Gen 1 saves:** the game saves in the emulator, the importer reads the save as 28 kinds of file, compared with the game's memory | 12 cartridges (US Red, Blue, Yellow; every Japanese revision), 336 files; 300 cut, blank or damaged ones | 336 as in memory, none in the wrong region. Red, Blue and Green ask which game for 16 of 28. All damaged ones refused. The containers were made here, not by the emulators they belong to | `tests/emu/jp_saves.py` |
| C37 | 12-27 | **Hidden coins and items of Japanese Red and Green** that share a flag, picked up in the game | Red and Green: 3 pairs of coins, 6 items | As the page says | `tests/emu/jp_shared.py` |
| C38 | 12-28 | **Broken hidden items:** pages, map labels, image text and completion list of all ten games in Node, before and after | Red (JP) and Green: 6 each. The other eight games: not a character differs | As asked | `region.js` in the browser, 2.10.1 |

### Japanese Gold and Silver, on 2.10.1

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C39 | 12-28 | **Japanese Gold and Silver, tables, scripts and code** against the bytes of the ROMs and against the US sources; the files against a new build; what the page puts together against the generator | 12,438 checks: 736 maps, 4,536 scripts, 324 code files, 19,942 lines of code | 0 differ from the ROMs. Every difference to the US games is on the list in `details.md` | `jp.py check`, `jp2_check.py`, `tests/jp_same.js` |
| C40 | 12-28 | **Second reader:** every value of both games against the ROMs, by code apart from the generator | 177,395 Gold (JP), 177,455 Silver (JP) | 0 differ | `tests/audit/gen2.py all` |
| C41 | 12-28 | **Revision 1.0** against 1.1 | Gold and Silver (JP) | The site would show the same | `jp2_check.py revs` |
| C42 | 12-28 | **Nothing else changed:** a full US build; text of every map and export and the totals against 2.10.1, in Node | US data of six games; text of ten games | US data the same byte for byte, text the same. Blue (JP) and Yellow (JP) only as in D49 | this machine |
| C43 | 12-28 | **Gen 2 saves:** the game saves in the emulator, the importer reads the save as 27 or 28 kinds of file, compared with the game's memory | 7 cartridges (US Gold, Silver, Crystal; Gold and Silver (JP) 1.0 and 1.1) | All as in memory after B27, none in the wrong region. Gold and Silver ask which game for 16 of 28. The containers were made here, not by the emulators | `tests/emu/jp_saves2.py` |

### Japanese Crystal, on 2.11.0

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C44 | 12-28 | **Japanese Crystal, tables, scripts and code** against the bytes of the ROM and against the US game; the files against a new build; what the page puts together against the generator | 7,251 checks: 388 maps, 2,392 scripts, 981 routines (65,922 bytes), 110 of them different and read | 0 differ from the ROM. Every difference to the US game is on the list in `details.md` | `jp.py check`, `jp2_check.py`, `crystal_sym.py check` |
| C45 | 12-28 | **Second reader:** every value against the ROM, by code apart from the generator | 204,042 values | 0 differ | `tests/audit/gen2.py` |
| C46 | 12-28 | **Nothing else changed:** a full US build; page text, export text and totals of the other twelve games against 2.11.0, in Node | 26,880 texts, tracker, Full Completion Mode and ticks on and off | US data the same byte for byte, `gsj.json` too. Text the same but for the Not in lists of Gold and Silver (JP), which name Crystal (JP) now | this machine |
| C47 | 12-28 | **Japanese Crystal saves:** the game saves in the emulator, the importer reads the save as 30 kinds of file, compared with the game's memory; the cartridge goes on from that save | 1 cartridge | All as in memory, all as Crystal (JP). The containers were made here, not by the emulators | `tests/emu/jp_saves2.py crystal-jp` |
| C48 | 12-28 | **Missed in the completion pane** against the lists of `rules.py` in the data: fresh page, each choice, a tick and its undo, ticks in the category, filter, search, import and undo, another tab, change of game and region | All thirteen games, by hand and from a save, both modes. In Node with a document (jsdom), no layout | Every key that can be missed is one row in one category; the number is that of the rows. A choice never appears | `tests/missed.js node` |
| C49 | 12-28 | **Communication Center and office on one page:** the second reader takes the page apart into the two maps of the ROM again and compares blocks, doors and people of both | 204,042 values, as many as with two pages (C45) | 0 differ. The other data files are the same byte for byte | `tests/audit/gen2.py crystal-jp`, `mechanics.js` |
| C50 | 12-28 | **Merged games:** Pokémon and Trade required of every pair, all three and all four games against what each way to choose gives, by key and by species caught, also with everything traded to and fro | 23 sets of both regions, every way or some 4,000 of them | Fresh: Red + Blue 146 and 0, Red + Yellow and Blue + Yellow 146 and 3, all three 150 and 0; Gold + Silver 225 and 17, with Crystal 227 and 19, all three 232 and 17 | `tests/trade.js node` |
| C51 | 12-28 | **Trade required and Unobtainable in the pane:** place, numbers, a choice made and taken back, filter, search, fossils, merge, an old `full` | All thirteen games; the choices in Red, Gold and Silver. In Node with a document (jsdom), no layout | Each species in one category, nothing Unobtainable in another number. Number of each map against 2.12.4: the same but for the six maps with a broken item, one less each | `tests/trade.js dom`, `complete.js` |
| C52 | 12-28 | **Maps against 2.12.4:** text of each map page, marks, exported text, keys and count, tracker on and off, in Node | All thirteen games, 52,108 values | The same, but for the count of the six maps with a broken item in Red (JP) and Green, one less each | `tests/page.js` on both versions, script not kept |
| C53 | 12-28 | **Event things on the maps against 2.12.4:** Goldenrod Center, Quentin, the Day-Care in Crystal and Crystal (JP), tracker on and off, in Node | 4 states | Equal; `region.js` had expected them with the tracker on as well | `tests/region.js` |
| C55 | 12-28 | **"Seen in N battles"** (2.13.2) in Trade required against the teams of all trainers, each battle counted once however many tiles start it | Every row of a fresh Red, Blue, Yellow, Gold and Crystal, in Node | 0 differ | script not kept |
| C56 | 12-28 | **Browser runs for the release**, on doritobox: the whole suite on the tracker alone; after the FireRed page was merged and after the new wording only what those changes touch | 68 tests, then `comp`, `trade`, `missed`, `gen3`, `gen3_pixels`, `history`, `pwa`, `front` | All pass. The whole suite was not run again on the merged tree | `tests/last_run.txt` |
| C57 | 12-28 | **File names of saves** (2.13.3) as they are sold in English, French, German, Spanish, Italian, Japanese and Korean, and as people and emulators change them, against the game they suggest | 52 names on made-up Red, Gold and Green (JP) saves | All as expected. Before, `Pokemon20-20Red20Version` and the French, Spanish and Italian names of several games suggested nothing | `tests/sav.js` |

### FireRed and LeafGreen, first page, on 2.12.4

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C54 | 12-28 | **Pixels:** the page's drawing code, in Node, against the overworld picture delta approved and the whole Saffron City, both drawn from the ROM by other programs | 71 maps, 29,995,264 pixels, and 929,280 of Saffron City; at 1:1, 1:2, 1:4, 1:8 and 1:16 | 0 differ | `tests/gen3_pixels.js` |

### FireRed and LeafGreen, all maps and exits, on 2.13.2

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C58 | 12-28 | **Maps against the ROM**, by a program that shares nothing with the build: sizes, warps with their ends, neighbors, and the pixels the page draws | 415 maps, 1,290 warps, 58,394,368 pixels at 1:1 and the four smaller steps; the 71 outdoor maps once more against the picture delta approved | 0 differ | `tests/gen3_rom.py`, `tests/gen3_pixels.js` |
| C59 | 12-28 | **Exits among themselves:** way back or the reason for none, reach from Pallet Town and back to it, taps, lines, places | 1,148 exits, 1,221 ways with a way back, 103 with a reason, 340 interiors, 49 frames | All reached, nothing overlaps. Found on the way: marks of a closed border on the same tile as the gate door at Routes 6 and 8, now beside it | `tests/gen3_exits.js` |

### FireRed and LeafGreen, moving tiles and layers, on 2.14.0

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C60 | 12-28 | **Moving tiles, data:** the ROM's own routines, run instruction by instruction, against `tileset_anims.c` with the repository's pictures, and against the page's data | 6 tilesets, 7 pairs of routines, 3,849 frames each | 0 differ. The game copies one tile too many of the last water picture; no map shows it | `tests/gen3_anim.py` |
| C61 | 12-28 | **Layer types** against the ROM | 10,155 blocks of 61 tilesets | 0 differ: 4,664 normal, 5,488 covered, 3 split | `tests/gen3_anim.py` |
| C62 | 12-28 | **Moving tiles, pixels:** the page's drawing code, in Node, against pictures from the video memory those routines leave behind; which maps move and when | Every moving block of 23 pairs of tilesets over a whole round at 1:1 (4,574 pictures); all 92 maps at five steps in 7 frames; a step on screen against the whole frame, 11 views | 0 differ, 92 maps move, 323 do not | `tests/gen3_anim.js` |
| C63 | 12-28 | **Between the layers:** dummy sprites against the upper layer in the ROM | 3,128 places on 415 maps, a person of 16 x 32 at three steps, sprites on water and under steam | 0 differ | `tests/gen3_anim.js` |
| C64 | 12-28 | **The still picture** and the data of 2.14.0 | C58 again; all fields but the new ones | Unchanged | `tests/gen3_rom.py`, `tests/gen3_pixels.js` |

### FireRed and LeafGreen, maps with two states, on 2.15.0

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C65 | 12-28 | **Which maps can change:** every script of every map read from the ROM as bytes; those that run when a map is loaded run with a new game's flags and with every answer to their questions; those that change something later followed on every way. By a program that shares nothing with the build | 24,946 commands of 425 maps, all 533 `setmetatile` and 4 `setmaplayoutindex` found and run, as many as in the source; 415 maps loaded 4,631 times; the 27 calls of the C function that sets blocks, counted in ROM and source | 44 maps have two states; the first is that of a new game, the second one the ROM has, with all that lasts. The others have one, or change for a moment: the counters of 19 Pokémon Centers 2F, of the Joyful Game Corner and of the Trainer Tower Lobby | `tests/gen3_states.py` |
| C66 | 12-28 | **Pixels of both states**, the page's drawing code in Node against the ROM; there and back again | 44 maps, both states, 1:1 to 1:16; the overworld from 1:8 on after swaps in place against a new picture | 0 differ. In Five Isle Meadow both states look the same: the door does not change its look when it opens | `tests/gen3_states.js` |
| C67 | 12-28 | **Exits and lines** of both states, what is stored, nonsense in the storage | 11 exits in one state only, each against the behavior of its tile in the ROM; all 1,148 exits in the states that have them | As in 2.15.0, and gone in the other state | `tests/gen3_states.py`, `.js`, `gen3_exits.js` |
| C68 | 12-28 | **Moving tiles** in the second states | C62 again with all 44 maps in the second state, the blocks that are in no layout of the first states added to the pictures from the ROM | 0 differ. Vermilion Gym stands still with its beams off, 91 maps move | `tests/gen3_anim.py`, `ALT=1 tests/gen3_anim.js` |
| C69 | 12-28 | **What did not change:** data of 2.15.0; still and moving pixels | All fields but `b` of 17 maps, `alt` and `on`; C54, C58, C59, C62 and C63 again | Equal. The 17 maps show another state than in 2.15.0 before the button is used, that of a new game | `gen3_rom.py`, `gen3_pixels.js`, `gen3_anim.js` |

### Lines, names and buttons for what lies over a map, on 2.16.1

| No. | Date | What against what | Coverage | Result | Source |
|---|---|---|---|---|---|
| C70 | 12-28 | **Colored exits of the open map** against the data and against the image: which, their colors, both ends, arrow or frame, no line missing in any window | 14 games. Gen 1: 34 exits on 3 maps each; Gold and Silver, both regions, and Crystal: 66 on 12; Crystal (JP): 68 on 13; FireRed: 37 on 4, in both states | Equal. No map has more than 16 colors | `tests/loops.js` |
| C71 | 12-28 | **Names of exits and things**: over no thing, exit or other name, inside the map, the same while dragging, a tap on one goes where its exit goes; the same on the overworld, with the names of the places; worked out in pieces and in one go | All maps of 14 games; Red, Crystal and FireRed at ten steps, on the overworld at five | 0 wrong. At 16 px a tile the open map leaves out 0 to 2 of 100 names of exits, the overworld as many; at 10.7, the usual step of an iPhone, 2 to 9 of 100 | `tests/loops.js names` |
| C72 | 12-28, again at 2.17.10 | **What did not change**, real pixels in Node (Skia) against 2.16.1: exported images; open maps without such exits, but for the names; the overworld up to 8 px a tile without any names, those of places too, with a mouse | 2 games of Gen 1 and Gen 2 each: 79 images, 1,144 views; FireRed 408 views; 20 views of the overworld each of Red, Gold and FireRed | Equal | `tests/loops.js pixels` |
| C73 | 12-28 | **Moving tiles** under lines and names: a step on the screen against the frame painted whole | Tin Tower 7F, the only such map with moving tiles, 504 steps; the overworld at two places each in Red, Gold and FireRed | Nothing left behind. Single pixels on the edge of a slanted line differ by up to 17 of 255, on the overworld by up to 13, there in 2.16.1 too | `tests/loops.js pixels` |
| C74 | 12-28 | **Taps on an open map** (again at 2.17.10) with names on, against 2.16.1: on every exit, trainer, sign and item and at 32 places around each, finger and mouse, at three steps; the same with the names of the map before still there. And where the buttons lie, as a map opens and on arrival at each exit, in four upright windows | All maps of 14 games | Equal; a name gets only what meant nothing before. No exit or thing under the buttons. The tree of the first full run of 2.17.0 fails both | `tests/loops.js taps` |
| C75 | 12-28 | **Squares of the overworld** without a mouse: width, outline included, of one exit, map edge, trainer, item, hidden item and Pokemon each, from furthest out in steps of 1% to 10.9 px a tile; with a mouse every rectangle and line, and all taps, against the build before. **Counts behind the names of places** for layers, names and tracking on and off | 14 games, a phone and a tablet, with and without interiors; no browser | 3 px furthest out, on one line up to the frame or marker, no step of 1% changes a width by more than 0.11 px, none makes it smaller. With a mouse, and taps: equal. FireRed: exits as before, none below 6 px a tile. Counts: with tracking and names on, layers or not; with names off none | `tests/loops.js dots` |
| C76 | 12-28, 2.17.10 | **Names in every frame of a zoom**, by the rules in `tests/fades.js`, written down there again and not taken from the page: opacity (160 ms from nothing to all, no faster and no slower; one that changes over is there in full all the time), one size per zoom step, places, which names, names of places at the top of their map, reduced motion. Buttons, presses in a row, fit, wheel, pinch, a drag right after, fingers trembling by 3% at 5, 6, 7 and 10 px a tile; both maps, phone and desktop, names prepared or not, this machine and one 6 times slower | Red and Crystal 294 zooms a window, FireRed 180; 28,000 frames together | None missing for a frame, none over the name of a place, none jumps without a crossfade; names there as soon as their border is crossed; at the end all as on a page opened there. On this machine Crystal on a desktop was still arranging 5 frames after the end when nothing was prepared. The build before fails (B36 to B38) | `loops.js zoom`; `labelzoom.js` in a browser: C77 |
| C77 | 12-28, 2.17.10 | **The browser's own test of C76 on a stand-in page**, its events and the same rules, with drags: 60 frames a second, one after the other, and with a frame every 90 ms; on a fast machine and on one 6 times slower with a frame every 70 ms | Red, Crystal, FireRed, phone and desktop, 129 films a window | Zooms all by the rules, no script errors, the same frames on both machines (B39 found). The drag in Red at Celadon City failed in 3 of 10 passes, because its glide followed the real clock: B40 and a tolerance of the test, see C81. Its events have fixed times since. On doritobox `labelzoom.js` passed, 143 of 143 each: WebKit phone Gen 1 and Gen 2, Chromium desktop Gen 1 | `loops.js film`, `labelzoom.js` |
| C78 | 12-28, 2.17.10 | **Names sliding out from under the name of a place**: at rest at every step, dragged in four directions, slow and fast, under a trembling finger, in a pinch | Red, Crystal and FireRed, five towns each: 946 names at rest, 14,968 frames in motion | At rest 45 slid by up to 56 px, none left out that had a free place in reach; in motion none under a name, none jumps, none to and fro (B36 found) | `loops.js slide` |
| C79 | 12-28, 2.17.10 | **Do the rules find faults?** C76 to C78 against this build with one thing broken each, and against the build before | fades of 1 and of 400 ms; no sliding, and sliding up to 90 px; no slack under fingers; names 1 px smaller; exits from 6.8 px a tile on; the fixes of B38 and B39 taken out; the build before all four fixes | Each one fails. The first form of the rules let the late exits through (90 of 100 names in time were enough); it asks for 98 now | `loops.js zoom`, `slide`, `film` with SITE |
| C80 | 12-29, 2.17.10 | **Headings of an open species in the completion pane** against the data, worked out apart from the page: which headings, their order, the places under each, and where every button leads (map, section, rod) | 13 games, every species, 11,000 buttons; clicks on the rows in jsdom, Red and Gold, with the map closed and open | All equal; six faults put in on purpose all fail | `comp.js node` |
| C81 | 12-29, after 2.17.13 | **The drag right after the zooms, let go at 25 speeds**, frames, events and what a frame may spend all on a clock of the test's own | Red, Crystal, FireRed, two towns each, phone and desktop, 116 drags a window, some 10,000 frames each | None missing, none jumps; the same frames in every run. 2.17.10, whose `draw.js` 2.17.13 has too, fails in every run, always at the same frames (B40). Two of the three names of C77 were right on the page: Celadon Hotel gave way to Celadon Chief House, with its fade, where they overlap by 0.006 px, and the rules in `fades.js` only saw an overlap from 0.05 px on. Within 0.05 px of touching they now take either | `loops.js glide` |
| C82 | 12-29, 2.17.30 | **Trainers in the exported image:** number in a square, rematches with a line above, no "First"; and the new layout of the Safari Zone | By eye on delta's choices: Route 32 (Crystal), Route 13 (Yellow, a number of two digits). At 2.17.27 every map with phone rematches in Crystal and every map with ten or more trainers in Yellow exported without an error. `interiors.py check` for the positions | Good. Full suite on doritobox 74 of 74 |
| C83 | 12-30, 2.18.0 | **Pictures of the Pokemon:** each one from the ROMs against the disassembly; text of every map switched off against 2.17.30; layout of every exported image (pictures there, nothing over anything, nothing cut off, sizes of phone and computer), in Node | All thirteen games, tracker on and off | Good. JP Crystal's Jynx has nothing to compare with. Found on the way: Route 32 and 34 of Crystal had no room beside the map on a phone. The page in a browser: not yet run |
| C84 | 12-30, 2.18.12 | **How often the rods bite in Gen 1:** the code of the ROMs, found byte for byte (Old Rod: no roll; Good and Super Rod: bit 0 no bite, two bits a slot, all again for one that is not there; Yellow: its own roll of 1/2), and the size of every Super Rod group, against page and image of every map with fishing | Seven games, 12 ROMs with the revisions; 33 maps with a Super Rod group in Red, Green and Blue; 96 or 97 rates a game | All equal: 100%, 33.3%, and 33.3%, 42.9% or 50% by 2, 3 or 4 slots (9, 5 and 19 maps); Yellow 50%. No group of a Japanese or US game has a species twice, so its rows are its slots | `rods.js` |
| C85 | 12-30, 2.19.0 | **The image of a save:** made-up saves, written by the layout tables of the disassemblies, against what is read, kept and drawn: names, team, boxes, eggs, the open box from its own place, the backup copy, six kinds of savestates; undo, second import, reset, backup, no room; layout (nothing cut off, over another or between pixels); damaged saves with a fitting checksum | 13 games, three saves each; 300 damaged ones | Good, in Node. The page in WebKit, phone and desktop, all 13 games: good (`report_brief/probe/`). Found before release: the mark over a kana covered the border of the title; a glitched stat ran into its label. Korean saves have no image | `report.js` |
| C86 | 12-30, 2.19.0 | **The probe of C83 itself:** 14 texts of Crystal and its "between pixels" | The numbers of all maps again, from 2.17.30, against the page of 2.18.2 | The texts were equal, the numbers wrong: the probe switched the tracker without `setMode()`, so 7 maps with things of events (Crystal 3, JP 4) depended on what was open before. Places are now compared within 1/64 CSS pixel, as WebKit rounds. Its numbers for Team Rocket Base B1F (2.18.9) and the 33 fishing maps of Gen 1 (2.18.12) are new, changed on purpose | `sprites_brief/probe/sprites.js` |
| C87 | 12-30, 2.19.0 | **Layout of every exported map again** after the shadows, wider gaps, dark lines and rod rates of 2.18.7 to 2.18.13: pictures there, nothing over anything, out of its column or cut off, size limits | 13 games, every map with anything listed, for phone and computer: 5,784 plans, in Node | None wrong. Not in a browser | not in `tests/` |
| C88 | 12-31, after 2.19.17 | **Names of exits on the overworld arranged beforehand** (`names_build.js`) against the page's own arranging: missing, elsewhere, over each other, on every map and in windows with the names of places; nothing ticked, tracker on, a third ticked, a third hidden, without interiors, a save in a town | 13 games and FireRed, every zoom step of a phone and a desktop window, two games on screens with 1.31 pixels, one each at 1.1 and 3: in Node with the real letters. The zoom and slide rules (C76, C78) in Red and Crystal with letters of other widths | Nothing over anything. With nothing ticked 61 of 144,301 names stand elsewhere and none is missing, a desktop browser at 110% zoom left out: that has 24 of 483 fewer at its smallest step with names. Tracker on: 6 in 1,000 elsewhere; a third ticked and hidden: 26 in 1,000 elsewhere, 7 in 10,000 fewer. A drag makes as many jumps as before. Found on the way: names of places took another size where a CSS pixel has more than one canvas pixel (32 names at 10.7 pixels a tile), and names under the wider names of places with counts vanished; both fixed. Browser and times: not yet | `tests/arranged.js` |
| C89 | 12-31, after 2.19.21 | **The same at the zooms of a browser and with the exits' names one pixel further out**: 80, 90, 100, 110, 125, 150, 175%, an iPhone at 75% (1.125 canvas pixels), phones with a ratio of 2.625, two zooms that are not in the file (Firefox at 110%, Windows at 125% with the browser at 110%); tracker on, a third ticked, a third hidden | Red and Crystal at all of them, the other 12 at 110% and the iPhone's; ticks in 13 games. In Node with the real letters | 2.19.21 left out names at the smallest step: 110% 38 of 483 (Red) and 48 of 671 (Crystal), iPhone at 75% 21 of 478 and 25 of 669, 80% 9 and 16, 90% 6 and 11, single ones at 125 and 67%, with the tracker on up to 3 maps a step. Now no map has fewer names than the page finds by itself, in 54 reports with 255,618 names and 150 more with ticks: 80 names gave way to another of the same map, 515 are there besides | `tests/arranged.js` |
| C90 | 12-31, 2.19.27 | **The release suite** ran on 2.19.26: 76 of 77 passed. `history.js` found an error in the console, the file with the names given up while the page was left. 2.19.27 is that build with the error caught | `history.js`, `over.js`, `import.js` (Gen 1) and `front.js` again on 2.19.27 | All four good; `last_run.txt` holds the later run of `history.js`, the others are from 2.19.26 | `suite.js` |
| C91 | 12-31, 2.19.42 | **The release suite** ran on 2.19.41: one of 80 failed. `packed.js` (WebKit, phone, Gen 1) found an error while loading: a font arriving before `info.js` had run made `placePics()` read a variable not there yet. 2.19.42 asks for the map first | The whole suite again on 2.19.42 | All 80 good | `suite.js` |
| C92 | 12-31, after 2.19.42 | **Smooth on a phone** (details.md): the picture at rest against the build before, 28 a game after zooms, drags and jumps; frames of nine zooms against painting everything; ten changes that throw layers away; loading screen, tilesets ahead of time, a map that opens, reduced motion; FireRed and LeafGreen, 415 maps and the overworld at five steps against the build before | Red and Crystal, phone size, in Node with a canvas. Computers and FireRed keep the old way of drawing | At rest 0 pixels differ. On the way the mean distance is at most 3.9 of 255. Calls of the canvas in the middle frame of a zoom, before and after: buttons 409 and 243 (Red), 491 and 245 (Crystal); pinch 756 and 359, 697 and 312; whole region 3,005 and 448, 3,899 and 186. The slowest frames of a zoom and all of a drag are as before. The run found that Crystal gave up the layer of the whole region just when a zoom went there. Not in a browser, not on an iPhone | `veils.js`, `ripple.js`, `early.js`, `../scratch_mock/smooth/perframe.js`, `frlg_same.js` |
| C93 | 12-31, after 2.19.43 | **Animated pictures of Crystal** in the running game (PyBoy): a wild battle with each Pokemon and each of the 26 Unown, the Egg on its stats page, the screen read in every sixtieth of a second against the frames put together from the ROM; then the page's own frames against those, pixel by pixel | 251 Pokemon, 26 letters, the Egg; 823 frames with the Japanese Jynx. Hover, leave, early and later second hover, several at once, ticks, palette, reduced motion, other games in Node | The game showed no other picture and no other order. The page: 0 pixels differ. Not in a browser yet | `tests/emu/picanim.py check`, `tests/moves.js node` |
| C94 | 12-31, 2.19.67 | **The release suite** ran on 2.19.67: 103 of 104 passed. `options.js` on a computer, "the keyboard brings it up too", failed by the test: the switch had the focus already. Corrected, that run passed again. The checks below that say no browser has run them (options, the loop, `taps_map.js`, `gen2.js`) are in this run. With the loop on, scrolling the completion pane on a slowed phone (Chromium, x4) is late in two thirds of the frames in one round and in none in the next; cause open, the option is off by default. |
| C95 | 01-01, 2.19.78 | **The release suite** ran on 2.19.78: 111 of 117 passed. Six failed and were known at the release. `stamps.js` (Red, Crystal): while the map moves, names copied from prepared pictures differ from written ones by up to 56 of 255 on some pixels; the next build writes them again. `all.js` (both generations), "pans drawn from tiles only": one to three, after a change of version up to ten, frames of a small pan paint the whole window, the picture is right. `zoomcost.js` (both), "twice": one frame of a zoom shows the same place again, the picture is right. `all.js` and `zoomcost.js` of Gen 1 fail the same way on 2.19.77. New: `resize.js`, an empty canvas in 24 of 24 steps of a changing window before, in none now (Chromium and WebKit on a computer). |
| C96 | 01-01, 2.19.82 | **The release suite** ran on 2.19.82: 118 of 124 passed, six of them after three tests were corrected (see below). `all.js` (both generations, "pans") and `zoomcost.js` (both, "twice") fail as on 2.19.78 (C95), the picture is right. `tiles.js webkit ipad gold` was ended by the limit of 400 s with 23 passed and none failed. New: `once.js` (Red, phone), "things are painted for the start, the end and the frame at rest": an opened map, drawn at full density since 2.19.79, paints its things four or five times in a zoom with slow frames, three were allowed; 2.19.78 passes. One repaint too many, the picture is right. Opened maps cost more in software WebKit for it: the worst frame of a zoom went from 25 to 72 ms, both measured side by side; not measured on a phone. Corrected tests: `ported.js` counted the gradients of the ring's new shadow as the target focus; `stuck.js` zoomed an opened map by half as much as it meant to, so its drag ran into the edge; `ipadzoom.js` read the screen after changing its size. `gen3.js` is not in the suite: it passes in Chromium on a computer; in WebKit two checks of the toggle fail after a reload (also in 2.19.81, on a phone), open. |
| C97 | 01-01, 2.19.86 | **The release suite** ran on 2.19.86, six lanes instead of three, 27 minutes: 119 of 125 passed. Five of those (`roam.js`, `packed.js` of Gen 2, `loop.js` on a phone, `once.js` of Crystal on both) failed on the full machine, or for a missing folder beside the tests, and passed in a run of their own. Known from C96, the picture is right: `all.js` (both), "pans"; `zoomcost.js` (both), "twice"; `once.js` (Red, phone), an opened map; `tiles.js webkit ipad gold`, ended by the limit of 400 s with none failed. Also passed, not in the suite: `haze.js` (WebKit phone and iPad, Chromium and Firefox on a computer), `import.js` and `region.js` in Chromium, and in Firefox and Chromium the map comes to rest after each of 15 wheel steps. `foxtime.js` in a Firefox without a graphics chip: drags as before, the middle frame of most zooms takes two to three times as long; on delta's computer, with one, it is clearly smoother than 2.19.82. |

## Data errors

| No. | Games | Wrong or missing | Found by | Fixed in |
|---|---|---|---|---|
| D1 | Yellow | Catch rate of Dragonair in the Safari Zone Center: 45 in the older map tool, 27 in the game | C1 | 1.0.0, not in git |
| D2 | Red, Blue, Yellow | Leaders, Elite Four and rivals without their special moves; Yellow without its own Super Game Boy colors | known gap of 1.0.0 | 2.0.1, `7f0b35e` |
| D3 | all | Map edge markers on tiles nobody can reach. Gen 2: 48 of 142 (journal). Markers changed on 14 maps in Red/Blue, 16 in Yellow, 38 in each Gen 2 file | not recorded | 2.1.0, `607285f` |
| D4 | Gold, Silver, Crystal | The catching lesson's Rattata on Route 29 shown as an encounter | review of 2.2.0 | 2.3.0, `00ebcfe` |
| D5 | Red, Blue, Yellow | Snorlax on Routes 12 and 16 missing | review of 2.0.1 | 2.3.0, `00ebcfe` |
| D6 | Red, Blue, Yellow | Rival battles on Route 22, in Pokémon Tower and Silph Co. 7F, and the Champion missing | review of 2.1.0 | 2.3.0, `00ebcfe` |
| D7 | all | Rooms shared by all Pokémon Centers said to be in one city; things bought again and again counted as one-time gifts | rooms: review of 2.1.0; prizes: reported | 2.3.0, `00ebcfe` |
| D8 | Gold, Silver, Crystal | "No way across" where a gate or Ilex Forest is the way: Route 15 and other borders, 20 maps per file. The old test skipped edges with a note | reported (Route 15), then C9 | 2.4.1, `0039319` |
| D9 | Crystal | The move tutor's entry pointed to a slot machine inside instead of the tutor outside | reported | 2.4.1, `0039319` |
| D10 | Red | Blue's Game Boy Color palette instead of its own | not recorded | 2.4.4, `32d202c` live, `b7d0ee7` |
| D11 | Gold, Silver, Crystal | Sailor Jeff (S.S. Aqua) without a missable mark: looked up by tile, and two people share it | not recorded | 2.4.13, `7b0ac1f` live, `8ea07c5` |
| D12 | Gold, Silver, Crystal | The Trainer House's daily battle counted as a one-time trainer | C12 | 2.4.27, `d8ba65e` |
| D13 | Gold, Silver | Both wings in both places. Gold: Rainbow Wing in the Radio Tower, Silver Wing in Pewter City; Silver the other way round | C12, C14 | pane 2.4.27, maps 2.4.34, `df19798` |
| D14 | Crystal | Six of Kurt's seven Balls missing | C12, C14 | 2.4.34, `df19798` |
| D15 | Yellow | Jessie & James missing, four battles | C14 | 2.4.34, `df19798` |
| D16 | Red, Blue, Yellow | Hidden coins of the Game Corner missing: 12 spots, 240 coins (one removed again, D39) | C14 | 2.4.34, `df19798` |
| D17 | Red, Blue | Special move of all eight Gym Leaders one Pokemon too early | C14 | 2.4.34, `df19798` |
| D18 | Red, Blue, Yellow | A known move taught twice, an earlier one lost: 154 Pokemon in Red and Blue, 125 in Yellow | C14 | 2.4.34, `df19798` |
| D19 | Gold, Silver, Crystal | Trainers of the Blackthorn (5) and Fuchsia Gym (4) without a missable mark | C14 | 2.4.34, `df19798` |
| D20 | all | What a lost battle does to Snorlax, Sudowoodo, Ho-Oh and Lugia: they are gone after any battle. The page said Sudowoodo stays when the player runs, and nothing about losing | C14 | 2.4.34, `df19798`; clearer in 2.4.37, `ae933f8` live |
| D21 | Gold, Silver, Crystal | "Taken there by the story" for Abra, the contest, the S.S. Aqua and the Battle Tower | C14 | 2.4.34, `df19798` |
| D22 | Red, Blue | Super Game Boy colors of 116 indoor maps | C14 | 2.4.34, `df19798` |
| D23 | Red, Blue, Yellow | Encounter rate shown as the raw number out of 256 (25 is 9.8%) | C14 | 2.4.34, `df19798` |
| D24 | Red, Blue, Yellow | Spelling of Vicegrip, Guard Spec., Thunderstone, Double-Edge, Poké Flute | C14 | 2.4.34, `df19798` |
| D25 | Red, Blue, Yellow | 19 TMs in the completion pane without their move | C14 | 2.4.34, `df19798` |
| D26 | Gold, Silver, Crystal | "Pokemon Fan Club" without its accent | C15 | 2.4.34, `df19798` |
| D27 | all | Seven lines that spoke to the reader instead of about the player | C15 | 2.4.34, `df19798` |
| D28 | Gold, Silver, Crystal | "About half" for a fishing bite; it is exactly 50% | not recorded | 2.4.14, `0d32b6e` live |
| D29 | Red, Blue, Yellow | About 40 things handed over by people only in the pane, not on the maps | C14 | 2.4.36, `8494d0d` |
| D30 | Red, Blue, Yellow; Gold, Silver, Crystal | Vending machines: one of three marked on Celadon Mart Roof, one of four on 6F in Celadon and in Goldenrod | C14; Gen 2 during its fix | 2.4.36, `8494d0d`; Gen 2 2.4.38, `48b04ae` |
| D31 | Gold, Silver, Crystal | Night-only and other times of day not said: Keith, Dirk, Jaime (Crystal), TM03 | C14 | 2.4.36, `8494d0d` |
| D32 | Gold, Silver, Crystal | The man who gives 18 coins in Celadon missing | C14 | 2.4.36, `8494d0d` |
| D33 | all | Conditions not said: healer in Silph Co. 9F, move tutor, the last rival battles | C14 | 2.4.36, `8494d0d` |
| D34 | Red, Blue, Yellow | "Pokecenter" and "Pokemon Tower" | C14 | 2.4.36, `8494d0d` |
| D35 | Gold, Silver, Crystal | Kenya's mail can be lost for good, and TM50 and an HP Up with it: no mark | C27 | event 2.6.0, `23b0180`; the two items 2.7.0, `0de9745` |
| D36 | all | Totals without Full Completion Mode were not what one save can do. 2.4.46: choices counted once. 2.7.0: evolving, breeding, HMs, key items and story items added | rule decided for each version; numbers from C19, C28 | `16de51d`, `0de9745` |
| D37 | Red, Blue, Yellow | Sight of 26 trainers (25 in Yellow) one tile too long to the right or downward: `TrainerEngage` drops the sign of the distance | C23 | 2.6.0, `34d9304` |
| D38 | Red, Blue, Yellow | Hidden Nugget past the edge of the Safari Zone Gate, counted in the totals | C23 | 2.6.0, `34d9304` |
| D39 | Red, Blue, Yellow | Hidden coins under a slot machine (Game Corner 12,15), counted in the totals | C23 | 2.6.0, `34d9304` |
| D40 | Crystal | Importer found a Red or Blue save inside a Crystal cartridge dump that is not there | C24 | 2.6.0, `bbeab34` |
| D41 | Gold, Silver, Crystal | Seen: rival's starter matched to the wrong starter of the player, so wrong species were blocked. The labels had the same error, see D46 | C28 | 2.8.0, `3ff6317` |
| D42 | all | Fishing where nobody can cast a rod. Red, Blue: Routes 4, 14, 16, Cerulean Cave 2F, Silph Co. 1F. Yellow: the same without the cave. Gold, Silver: Cerulean City, Goldenrod City, National Park (also in the contest), Routes 4, 14, 16, 18, Whirl Island SE. Crystal: Goldenrod City, Routes 14, 16, 18, Whirl Island SE | C25, C30 | 2.8.1, `2834f95` |
| D43 | Gold, Silver, Crystal | Rock Smash in Slowpoke Well B1F, where there is no rock | review of ideas for new features, C30 | 2.8.1, `2834f95` |
| D44 | Gold, Silver, Crystal | Headbutt on Routes 45 and 46, where there is no tree | C30 | 2.8.1, `25b70f4` |
| D45 | Red, Blue, Yellow | "Disappears after" for Zapdos, Articuno, Moltres, Mewtwo, Voltorb and Electrode: they stay after a lost battle | C22, C31 | 2.8.1, `2834f95` |
| D46 | Gold, Silver, Crystal | Rival teams labelled with the wrong starter of the player, all three rotated: 12 rival entries with 36 teams per game, on 7 maps, also in the exported image. The Totodile team is for a player who chose Cyndaquil, the Chikorita team for Totodile, the Cyndaquil team for Chikorita (`CherrygroveRivalSceneNorth` in `maps/CherrygroveCity.asm`). Came in with 2.2.39, `a4e8c4f`; `tests/ported.js` expected the same wrong labels, so it passed | C32 | 2.8.1, `cabe04e` |
| D47 | Gold, Silver, Crystal | One battle that several tiles start was drawn and listed once per tile, with a number each: 11 trainers per game on 9 maps (rival, Lance, grunts and executives of Team Rocket). Ticks and totals already counted it once | delta, Cherrygrove City | 2.8.4 |
| D48 | all | "One battle only, unless lost" and "One battle only, disappears after" were not clear. Now "Disappears when defeated, caught, or player runs", "Disappears when defeated or caught" and "Disappears after the battle, win or lose", by what the running games did (C31). Audit texts before 2.8.6 have the old words | delta | 2.8.6 |
| D49 | Blue (JP), Yellow (JP) | Traded Pokemon "Evolves into GENGAR right away", also GOLEM and MACHAMP, in capitals | C42, first build | with Gold and Silver (JP); the three names in small letters |

D42 to D44 took no species' last place away and changed no total of the menu. The tick keys of D38 (`h16`, in Yellow `h53`) and D39 (`c11`) are not used again.

## Display and behavior

| No. | Wrong | Found by | Fixed in |
|---|---|---|---|
| B1 | Panning slow: the map was drawn twice to sharpen it | not recorded | 2.2.20, `75270e1` live |
| B2 | Wrong canvas size when Safari on the iPhone zooms the page | not recorded | 2.2.24, 2.2.25, `2e0b026`, `da9ef7a` live |
| B3 | iPhone zoomed into text boxes and could not zoom out | not recorded; not tested on a real one | 2.2.26, `a27e668` live |
| B4 | The map jumped back after a fling, and tiles were rebuilt all the time on computers | not recorded | 2.2.30, `1a22a04` live |
| B5 | Weekday gifts listed twice | not recorded | 2.2.35, `857316b` live |
| B6 | Seen and Caught in the summary were 0/0 | reported | 2.2.44, `52aa8ae` live |
| B7 | Fit did not show all of Johto and Kanto on a phone | not recorded | 2.4.1, `13e5e23` |
| B8 | A stored choice of Silver or Blue was not used without a stored game | not recorded | 2.4.3, `b5e6c56` |
| B9 | A progress line where nothing can be counted | not recorded | 2.4.3, `c8846f1` live |
| B10 | Lines that only said something is absent | not recorded | 2.3.1, `4a3b0c6` live; the rest 2.4.7, `b7d0ee7` |
| B11 | Long names ran out of the title bar of the exported image | export test while it was built | before release, `a1f740b` |
| B12 | "Export PNG" was 30 px high to tap on phones, 44 is the rule | C11, release run | 2.4.26, `8a6fc7d` |
| B13 | Totals moved when something no save can prove was ticked | C12 | 2.4.27, `d8ba65e` |
| B14 | An import switched Full Completion Mode on | rule set for 2.4.46 | 2.4.46, `16de51d` |
| B15 | The missable warning stayed after the thing was done, or was already lost | reported | 2.4.49, `819ce98` |
| B16 | The front page broke when opened without the last slash | not recorded | 2.5.24, `6b693eb` |
| B17 | Dashed lines of Mt Moon Square not one per warp; labels in the exported image away from their tiles | not recorded | 2.5.29, `8502d78` |
| B18 | A finger on an item of an open map did not lead to its entry, a click did | not recorded | 2.5.34, `31045d0` |
| B19 | Labels covered missable signs; Fit on an open map split pixels | not recorded | 2.5.41, `911a50a` |
| B20 | Black line across the overworld on an iPhone | reported | tried in 2.5.22, `b64d651`, and 2.5.23, `97d66d9`; open |
| B21 | Empty space on maps with nothing to track | not recorded | 2.5.45, `4f4f5f8` |
| B22 | A seller who goes away said so twice | not recorded | 2.5.49, `517cc38` |
| B23 | Switching the interiors on or off moved the map | not recorded | 2.5.51, `387440d` |
| B24 | Script error when completed items were shown again | C26, browser run | before release of 2.6.0, `321dfb8` |
| B25 | New texts without tooltips and with Moomoo Milk and SecretPotion misspelled | C26, browser run | before release of 2.6.0, `321dfb8` |
| B26 | Boulders 4 px off their tile | reported | 2.6.1, `08e982e` |
| B27 | SameBoy savestate of Gold or Silver in RetroArch: the save inside was read, not the memory of the moment | C43 | with Gold and Silver (JP) |
| B28 | Japanese Gold, Silver or Crystal save whose main copy is gone altogether: read from the backup copy without the line that says so | `kid.js` | with Gold and Silver (JP) |
| B29 | Script error in the completion pane with games merged, one of them with two options of the same choice caught (a starter traded over) | `comp.js`, full suite | before release of Trade required |
| B30 | Rows moved to Trade required at each tick, so a second finger could miss its box | `comp.js`, full suite | before release of Trade required; they move when the ticking pauses |
| B31 | After Back, X or Escape the page and the browser's history no longer agreed: the back gesture skipped or repeated maps. The part of B30's fix in `comp.js` was a function `settle()`, and the one of that name in `nav.js` was gone with it | `history.js`, `phone.js`, full suite on WebKit | before release of Trade required; renamed `moveRows()`. `back.js` and `release_check.py` now look for such pairs |
| B32 | A tap on a marker could mean the name of another exit: names were asked first, and until the first frame of a map they were still those of the map before | `reach.js`, full suite on WebKit | before release of 2.17.0; names are asked last, and only those of this map |
| B33 | The new buttons for layers and names lay over exits on a phone, 101 of 703 in Red as a map opens (15 before), among them the only one of every elevator: a tap there switched the layers off | `phone.js`, `trainer.js`, `labels.js`, full suite on WebKit | before release of 2.17.0; the row has a strip of its own below the map (`stripNow()`) |
| B34 | All names of the overworld were gone for a frame just before a zoom ended: the scale is then within a millionth of its step, and `regionTags()` looked for names kept under that very number instead of the step's. Longer when the next step was not worked out yet | delta; `loops.js zoom` finds it in the build before | before release of 2.17.1; kept by the step (`stepAt()`), and the names there are stay until the new ones are ready |
| B35 | A name that stands away from its exit, with a line to it, kept its distance in pixels during a zoom while the map under it shrank or grew: Saffron City's, 140 to 270 px away, slid over the map by up to 24 px in a frame and then moved by the rest when the scale had settled | `labelzoom.js`, first browser run, FireRed on a phone. `loops.js zoom` had measured against the exit only | before release of 2.17.2; the line grows and shrinks with the map (`tagsHere()`), and both tests measure it against the map |
| B36 | A name whose own place was 1 to 5 px clear of the name of a place was hidden while that came past, and stayed hidden if the map stopped there | C78 | before release of 2.17.10; it keeps its place (`slideNames()`) |
| B37 | A name in the middle of a crossfade vanished in one frame, at up to 90% opacity, when its new place lay above the window's edge while the old one was still inside | C76, C78 | before release of 2.17.10; the old one fades to its end (`fadeNames()`) |
| B38 | The name of a place flashed at up to 50% opacity for some 10 frames before a zoom arrived, where a neighbor takes its room at the end: Celadon Mansion 3F and Route 7 in FireRed; under two fingers for a frame, on top of that neighbor | C76, C77 | before release of 2.17.10; it only comes if it keeps its place where the zoom ends (`heldPlaces()`) |
| B39 | The old one of two in a crossfade jumped onto the new one, 29 px, when both lay below the same name of a place: MysteryBerry in Goldenrod City, 40% opacity gone in a frame | C77 | before release of 2.17.10; an old one stays where it was (`alongside()`) |
| B40 | In a drag or glide a name that has slid out from under the name of a place jumped up to 25 px in one frame: Full Restore in Red, from the marker of the exit to Underground Path Route 5 on to the name of that exit. Both had the same key, so it counted as lying against the same thing, along which a name moves without a crossfade | C77, C81 | after 2.17.13, not numbered yet; a sign has a key of its own (`slideNames()`) |
| B41 | On phones the exported image of Crystal's Route 34 was a strip of 320 x 10083, over the limit of 8192, the name of the game cut off: with pictures no layout fitted, as only as many columns as without pictures, or more, were tried. The last try is now fewer columns | `tests/export.js`, release run of 2.19.0 | 2.19.6 |
| B42 | With catch rates per ball the second line of balls lay up to 0.49 real pixels beside a whole one on delta's iPhone size (2.25 real pixels to a CSS pixel), and at 110% browser zoom every ball after the first up to 0.44: the distances between them, 2, 4 and 12 px, are no whole number of pixels there | `balls.js`, first browser run | after 2.19.39, not numbered yet; the distances are rounded to real pixels too, each column begins at the 64th of a pixel nearest to one (`place()` in `balls.js`) |
| B43 | `placePics()` could run (fonts, size of the text) before `info.js` had declared `balls`: ReferenceError in the console, seen once | `packed.js`, webkit phone gen1, 2.19.41 | 2.19.42; it asks for the game first, `early.js` looks for others |
| B44 | While the map was dragged by a finger the names of places moved by parts of a pixel and the map by whole ones: they, and what had slid out of their way, shook by up to a pixel in most frames (delta). In the same family a half faded name of an open map jumped 0.6 to 1.1 px for a frame (Pokémon Mansion 1F and 3F, Seafoam Islands B1F). At least since 2.19.67 | `jitter.js` | after 2.19.68; the part of a pixel stays the same during a drag (`onGrid()` in `view.js`) |
| B45 | Letters whose foot lay exactly between two pixels were put on one or the other by the last digit of the sum, another one in each frame: up to 88 of 100. Few names, always the same ones at a zoom step. Seen in Skia, inferred for Safari | `jitter.js` | after 2.19.68; `HAIR` in `draw.js` |
| B48 | After a flight whose last names came in late, the copy below them (B46) stayed on screen at rest; in WebKit such a copy is some hundred to some thousand color values off what is painted | `once.js` in WebKit at 100 ms a frame; in Node since it spoils the copy on purpose | after 2.19.68; `landedBy()` in `view.js`, `drawNames()`: one more frame paints everything, the names stay as placed |
| B47 | With the corner of the map exactly on half a pixel the ground of a map and its labels were rounded to different sides, on some maps and not on others: those labels lay a whole canvas pixel off, in a drag only in some of the frames | `jitter.js`, `batch.js` against 2.19.68 | after 2.19.68; `onGrid()` never leaves half a pixel |
| B46 | After a flight whose names came in a few a frame, names were placed and everything painted again in each of these frames | `once.js` in WebKit, `jitter.js` | after 2.19.68; `landedOn()` in `view.js` |

`517cc38` (2.5.49) also undid the page files of the second audit's first fix in git by mistake. `34d9304` put them back before anything was published.

## Automated tests

### Data, without a browser

| File in `tests/` | Protects against |
|---|---|
| `audit/gen1.py`, `audit/gen2.py` (`rom1.py`, `rom2.py`, `common.py`) | any value that differs from the ROMs; `common.py` holds the list of tables left out on purpose |
| `parity2.py`, `more_check.py` | Gen 2 data, shops, trades, marks that differ from the asm text |
| `gen3_rom.py`, `gen3_pixels.js` | FireRed and LeafGreen: wrong pixels, sizes, warps or neighbors, a shared function renamed without `frlg.js`, options of the other pages overwritten |
| `gen3_anim.py`, `gen3_anim.js` | FireRed and LeafGreen: wrong frames or timing, something in front of the water painted over, a step that differs from the whole frame, sprites on the wrong side of a layer |
| `gen3_states.py`, `gen3_states.js` | FireRed and LeafGreen: a map that can change without a button, a wrong block in one of its two states, a swap that leaves something of the other one on the overworld or among the exits |
| `loops.js` (`loops_px.js`, `loops_zoom.js`, `fades.js`) | an exit to the same map without its color, page and image drawing differently, names over things or over each other, a changed image, a trail under moving tiles; names that are missing for a frame, jump (also in a glide at any speed, `glide`), flicker, have two sizes, lie under the name of a place or fade with reduced motion; `cost` measures |
| `gen3_exits.js` | FireRed and LeafGreen: an exit that leads nowhere or cannot be tapped, a map nobody gets to, interiors on top of each other |
| `gen1_regress.py` | changes in Gen 1 data nobody asked for, since 1.0.0 |
| `edges_check.py`, `water_reach.py` | edge markers nobody can cross; encounters and marked trees nobody can reach |
| `unreachable.py`, `unreachable2.py` | maps left out although something leads there |
| `fly_reach.py`, `fly_proof.py` | Trainer Fly tiles that cannot be reached or do not work |
| `headbutt_rom.py` | writes the game's own tree scores for `headbutt.js` |
| `mechanics_check.py`, `mechanics.js` | locks, events, obstacles, services in the wrong place or with the wrong flag; their ticks, totals, saves |
| `full_reach.py`, `complete.js` | totals one save cannot reach |
| `trade.js node` | merged games: a species under Trade required that one of them gives, or the other way round |
| `carry.py` | lost, doubled or reused tick keys |
| `report.js` (`report_saves.js`) | the image of a save: wrong or invented values, a record kept or lost at the wrong time, text cut off or over another |
| `rods.js` | bite rates of the Gen 1 rods that differ from the ROMs |
| `sav.js`, `sav_check.py`, `gqs_check.py` (`save_fixtures.js`, `sav_dump.js`) | save formats read wrong, damaged files accepted |
| `fossils.js`, `emu/fossils.py` | the Pokemon from a fossil ticked too early or not at all after an import; other numbers changed by it |
| `kid.js` | glitched, cheated or merely lived-in saves refused or ticked differently |
| `jp_same.js` (`tables.js`) | Japanese tables put together wrong by the page |
| `emu/jp_saves.py`, `emu/jp_saves2.py`, `emu/jp_shared.py` | saves read as the wrong game or region; hidden items whose flags are shared |
| `gb.js` | moving tiles that differ from the ROMs' code |
| `balls.js`, `balls_dom.js` | chances of a catch that are not those of the games' code; a page that changes with the option off; balls out of line, on 2 + 1 lines or over the edge |
| `interiors_check.py`, `interiors_report.py` | interiors on top of each other; the report only measures |
| `evidence.py`, `signs.py`, `signs.js` | write evidence and pictures, no pass or fail |
| `release_check.py`, `host_check.py` | wrong checksums, version or links, missing test runs, private data; compressed files changed by the host |
| `emu/gen1.py`, `emu/gen2.py`, `emu/run.py` (`emu1.py`, `emu2.py`) | data that differs from the running games |
| `emu/rods.py`, `emu/treetiles.py`, `emu/ends.py`, `emu/saves.py` | fishing and Headbutt where the game says no; wrong "one battle" lines; saves read differently from the game |
| `ref/veekun.py`, `ref/bulba.py`, `ref/serebii.py` | lists differences from guides: questions, not errors |

### In a browser

| File in `tests/` | Protects against |
|---|---|
| `suite.js`, `run.sh`, `lib.js`, `page.js` | run the others or help them; `page.js` runs the page's scripts without a browser |
| `audit/labels.js`, `versions.js` | text that differs from the data; things of another game |
| `reach.js`, `entrance.js`, `ways.js`, `spot.js` | doors, exits, "Show on map" and the saved position leading to the wrong place |
| `tracker.js`, `status.js`, `comp.js`, `fate.js` | lost ticks, wrong numbers, choices and missed things |
| `trade.js` | a species in two categories or none, something Unobtainable in a total, a choice that does not move |
| `region.js` | the JP and US bubble; progress, saves, backups or links of one region ending up in the other; the broken hidden items: only the six, their link beside the button, 44 px, no overflow at 320 px |
| `import.js`, `front.js` | import and its undo, import from the front page |
| `more.js`, `all.js`, `headbutt.js`, `roam.js`, `roambtn.js`, `fruit.js` | shops, trades and marks; everything on the overworld; tree scores; roamers; tree pictures |
| `trainer.js`, `toc.js`, `menu.js`, `history.js`, `hover.js`, `picked.js`, `tips.js` | taps and clicks, contents, list of maps, Back, tooltips |
| `phone.js`, `desktop.js`, `gen2.js`, `wide.js`, `zoom.js`, `fit.js`, `ported.js` | gestures, layout, zoom steps, old live fixes |
| `fled.js` | a one-time Pokemon that got away looks like a caught one |
| `count.js` | a map counts a species twice, or not at all, as seen or caught |
| `export.js`, `sameexport.js` | exported images that lack something or change |
| `interiors.js`, `anim.js`, `pixels2.js` with `pixels2.py` | interiors and their lines, moving tiles, map pixels |
| `same.js` | a build that looks or reads different from an older one |
| `first.js`, `size.js`, `packed.js` | slow or empty first picture, size, compressed data |
| `back.js` | the browser's back button after the page's own Back, X and Escape, in Node with jsdom; that no function is in two scripts |
| `pwa.js` | the installed app: server off, hanging, half changed, a new version; nothing lost in the reload, no loop. `pwa_sim.js` does the same without a browser |
| `pan.js`, `zoomcost.js`, `changecost.js`, `menucost.js` | wrong pictures and wasted work |
| `dodge.js`, `dodge_page.js` | a name left under the buttons of an open map without need, or moved onto something; names that jump while the map is dragged; a tap on a name that does not do what its exit or item does |
| `once.js` | names or things placed more than once in a flight, a last frame that is not the picture at rest, a flight that does not give way to a finger |
| `early.js` | an observer, a font or a frame that comes between two scripts and reads a variable of a later one (`balls` in `placePics()`, seen in `packed.js` on 2.19.41). Only in Node |
| `ripple.js` | the loading screen, tilesets ahead of time, a map that opens on a phone in pieces; reduced motion. Only in Node |
| `moves.js` | Crystal's animated pictures: wrong frames or times, a repeat or a start too early, a layout that moves, a canvas beside the picture, something that runs at rest, a finger or another game that starts one. Also in Node |
| `render.js`, `perf.js`, `animperf.js`, `insidecost.js`, `twice.js` | measure only |
| `look.js`, `shoot.js`, `crop.js`, `edges.js` | screenshots only |

Last full release run: 61 of 61 at 2.8.0 (`128d3a1`, `last_run.txt`). `ways.js`, `fruit.js`, `hover.js` and `picked.js` are not part of the release run.
| `labels.js` | buttons over each other or outside the window at nine sizes, a layer or a name that stays when it is switched off, a tap on a name that goes nowhere, a trail under moving tiles |
| `still.js` | a frame of the ripple that paints only what changes and is not the same picture as with all names written; a drag, pinch or press in the middle of it that starts it anew or leaves a name out; other pixels at rest than an older build after the same zooms |
| `tiles.js` | a frame of a drag or glide whose marks, lines or glow out of finished tiles, or out of the picture that stands in for missing ones, are not those painted, soft edges aside |
| `ipadzoom.js` | Safari's page zoom on an iPad, a window beside another one, one after the other: another zoom than measured, canvases with more or fewer pixels than the window really has; anything but 1 on a Mac |
| `density.js` | an open map with another number of canvas pixels than the screen's, or that changes with "Use retina resolution" |
| `ipad.js` | on a window of 2360 x 1424 canvas pixels: a frame of a drag that paints the whole map, more than one picture to stand in, much bare ground; tiles that are not made at rest; other pixels at rest than painted from nothing |
| `batch.js` | names that begin to come or to go unevenly, or not all within `RIPPLE` ms (read from the page), or 6 new pieces of the map's picture, or dearer ones than `BITE`, in one frame of a zoom on the overworld; a ripple that does not go from the middle outwards; a name that moves or goes once it is there; something that still runs at rest; other pixels at rest than an older build after the same zooms |
| `jitter.js` | a name that shakes against the map while it is dragged, by less than a pixel too; letters that change their pixels in a drag; a half faded name that jumps; something that runs on at rest; names or things placed or painted again while the last names come in after a flight |
| `stuck.js` | a finger whose end never came and that still counts (both maps, completion pane); a pinch, drag or tap that moves the map otherwise than in an older build; a step forward that opens a closed list, options or pane |
| `labelzoom.js` (`fades.js`) | the same faults of names in a zoom or a drag as `loops.js zoom`, on a real page with real events |

### Known to be flaky, failing or wrong

| Test | What |
|---|---|
| `ported.js` | Expected the wrong rival labels until 2.8.1 (D46). Its vignette check fails in Chromium on phone size since 2.4.46 or earlier. In WebKit it failed now and then: 2.5.6 (4 reruns passed) and 2.5.29. Cause found 12-27: the third look came from the page's stored picture when the frame before had already been drawn. The test now has every look painted whole |
| `size.js`, `packed.js`, `gen2.js` b | Failed by the test's own fault, corrected 12-27: `size.js` knew only the old address of the link previews (shinxmap.net since 2.8.18), `packed.js` took `manifest.json` for map data (2.9.0), `gen2.js` expected colors 36 px wide and no Start page link (2.9.1) |
| `gen2.js` gold b | "Show on map lands on Saffron" fails when the flight is still running after 0.9 s |
| `phone.js` | "Pan follows the finger" can fail once on a busy machine |
| `pan.js` | Failed in 2.5.50 and 2.5.51 by the test's own fault. Corrected in `f7d7055` |
| all in WebKit | Two browsers with several pages can crash in the small test machine |
| `emu/run.py` for Gen 2 | Full runs end with known leftovers, named in `audit-2.md`: story fights, Crystal sight of people who are not there, Celebi, Suicune, Lapras, Route 31 to Dark Cave |
| `release_check.py` | Accepts `last_run.txt` whatever version it is from. It passes on 2.8.1 with the runs of 2.8.0 |

## Not checked

| What | State |
|---|---|
| "Show alternate map" in a browser | `tests/gen3.js` has the checks (place on phone and desktop, keyboard, there and back, overworld, loading again); ran in WebKit and Chromium, phone and desktop, on 12-28 |
| The moving tiles of FireRed and LeafGreen in a browser | `tests/gen3.js` ran in WebKit and Chromium, phone and desktop, on 12-28. How smooth they are on an iPhone 12 mini is not measured, only what they paint (`gen3_anim.js cost`) |
| The FireRed and LeafGreen page with interiors and exits in a browser | `tests/gen3.js` ran in WebKit and Chromium, phone and desktop, on 12-28. How smooth it is on an iPhone 12 mini is not measured |
| 2.8.1 in a browser | 21 affected test runs passed (ported, export, headbutt, gen2, comp, tracker, fate, packed, versions, desktop, audit/labels); `ported.js` needed a rerun for its vignette check. Not the full suite |
| 2.8.4 in a browser | 10 affected test runs passed, WebKit: versions, tracker, fate, mechanics, export gen2 quick, gen2 crystal a, picked phone and desktop, desktop, and a check of the 11 trainers. Not the full suite, not Chromium |
| 2.8.5 in a browser | 13 affected test runs passed, WebKit: won gen1 phone and gen2 desktop, versions, tracker, fate, mechanics, more, comp, export quick (both), gen2 gold a, desktop, picked. `won.js` is new, `more.js` and `versions.js` were changed to look for rewards at the trainer. Not the full suite, not Chromium |
| 2.8.8 in a browser | The new export: every map of all six games, WebKit (Red, Blue, Yellow and Crystal on a phone, Gold and Silver on a computer), a sixth of Crystal in Chromium; `won.js`. Not the full suite |
| 2.8.9 in a browser | Pokemon of a map by species: `count.js` (new) on every map of all six games, `complete.js`, `fate.js`, `mechanics.js`, `tracker.js`, `versions.js`, `desktop.js`, `menucost.js`, WebKit. Not the full suite |
| 2.8.10 in a browser | Exits with a line of their own come last: `ways.js` on every map (Gen 1 phone, Gen 2 phone and desktop), `history.js`, `phone.js`, `export.js` Gen 2 quick, WebKit. Not the full suite. 2.8.11, without the lines under weekdays and between exits: `ways.js`, `desktop.js` and `versions.js`. 2.8.12, items after trainers: `toc.js`, `versions.js`, `desktop.js`, `won.js`, `tracker.js` and `export.js` quick, both generations |
| 2.8.13 in a browser | The first view as far out as it goes: `interiors.js`, `zoom.js`, `first.js`, `anim.js`, `phone.js`, `desktop.js`, `wide.js`, `size.js`, `spot.js`, `picked.js`, `entrance.js`; `interiors.js`, `zoom.js` and `desktop.js` were changed for it. Not the full suite, not `roam.js` |
| 2.8.14 in a browser | Colors of the export only: `export.js` quick, both generations in WebKit, Gen 2 in Chromium, and two images equal to the ones delta picked. Not the full suite |
| 2.8.16 in a browser | A cross for one-time Pokemon fought and not caught: `fled.js` (new, every such Pokemon in all six games), `fate.js`, `tracker.js`, `import.js`, `more.js`, `comp.js`, WebKit. Not the full suite |
| 2.8.17, Node and WebKit | Saves after everyday play, glitches and cheat devices: `kid.js` (new, made-up saves). Anything in party, boxes, bag, PC and daycare gives the same ticks. Refused until now, or the older backup copy taken: Pokemon numbered 0 or 255 in the party, a Pokedex or money filled with 255; in savestates also levels over 100. 231 real files with the old and the new reader: 2 more read, the rest equal. `sav.js` all parts, `import.js` WebKit phone. Not the full suite |
| 2.8.18 | Addresses of the link previews only. No browser tests; every file on shinxmap.net compared with the published copy |
| 2.8.19 in a browser | Prerequisite of the Game Corner in Gen 1 and the tooltip of Coins: `mechanics.js`, `more.js`, `tips.js`, `export.js` quick, WebKit. `tips.js` passes in Gen 1; in Gen 2 its 6 failures are older and the test's own (Magnet Train, Charcoal maker, Lake of Rage, the gift Tyrogue read as names). Not the full suite |
| 2.8.20 in a browser | The same line for the Game Corners of Goldenrod and Celadon in Gen 2: `mechanics.js`, `more.js`, `tips.js` (the 6 old failures of 2.8.19 and no other), `export.js` quick, WebKit. Not the full suite |
| 2.8.21 | Tooltips of six HMs in Gen 2 with type and power, from `moves.asm`: `tips.js` WebKit desktop (the 6 old failures and no other). Kurt as a service: `mechanics.js`, `more.js` phone, `export.js` quick, WebKit; place and conditions read in `KurtsHouse.asm`. Not the full suite |
| 2.8.22 | Nine more services: `mechanics.js`, `more.js` phone, `export.js` quick, `tips.js` desktop, all WebKit (the 6 old failures of `tips.js` and no other); places, days and conditions read in the disassemblies. Not the full suite |
| 2.8.23 | The missable line stands under each trainer it is about, no longer once above the list: `fate.js` phone, `more.js` phone and Gen 1 desktop, `export.js` quick, all WebKit. Not the full suite |
| 2.8.24 | The palette button Green is called GB: `phone.js` WebKit, a screenshot of the bar. Not the full suite |
| 2.8.25 | Wording of six Gen 2 tooltips ("Sells for a high price."): `tips.js` WebKit desktop, the 6 old failures and no other. Not the full suite |
| 2.8.26 | In a narrow window the wheel zooms over the map, no longer only with Ctrl: `desktop.js` WebKit and Chromium with five new checks, `zoom.js` WebKit desktop and phone Gen 1, `phone.js` WebKit. Not the full suite |
| 2.8.27 | Ticking a trainer marks the team as seen: new `teams_seen.js` (every trainer with one team in Red, Yellow, Gold and Crystal; rivals, a rematch, unticking), `fate.js`, `complete.js`, `more.js`, `comp.js`, `tracker.js`, `status.js`, `won.js`, `fled.js`, `versions.js`, WebKit phone. `more.js` and `tracker.js` now expect the seen keys. Not the full suite |
| 2.8.28 | Number buttons of trainers in two columns: old and new measured in Firefox 160 on doritobox at zoom 80, 87 and 110 percent (same width in both columns, no shift after the column break); `more.js` Gen 1 phone and Gen 2 desktop, `desktop.js`, WebKit. Not the full suite |
| App (`sw.js`, `pwa.js`), 2.9.0 | `pwa.js` 29 each in WebKit and Chromium, phone and desktop; `pwa_sim.js` 39; more, export (quick), front, history, tracker, menu, phone, desktop, import. Not the full suite. Never seen on a real iPhone: launch from the Home Screen, status bar, the share sheet for a backup and an image, switching versions after the phone slept |
| Start page in the menu for everyone, 2.9.1 | history, menu, desktop, phone, `pwa.js` (WebKit phone). Not the full suite |
| Filter field right above the list, 2.9.2 | menu, history, tracker, comp, roambtn, desktop, phone, `pwa.js` (WebKit phone). Not the full suite |
| Layer of the top bar ends on a whole pixel, 2.9.3 | menu, phone, zoom, roambtn, desktop (WebKit); same picture with and without it. Not the full suite |
| Version number in Options, 2.9.4 | `pwa.js` (WebKit phone and Chromium desktop: the number shown is the new one after an update), menu, more, phone, desktop. Not the full suite |
| More space above Progress tracker in Options, 2.9.5 | menu, phone. Not the full suite |
| Japanese games, 2.10.0 | Full release suite on doritobox; before it `region.js` 62 each in WebKit (phone, desktop) and Chromium desktop, `pwa.js` Chromium desktop, `export.js` WebKit desktop, `tips.js` in WebKit (phone, desktop) and Chromium desktop. The bubble never on a real phone. Save files written by the emulators themselves: none. Without a browser: `sav.js`, `kid.js`, `mechanics.js`, `complete.js`, `pwa_sim.js`. New: `region.js`; changed: `versions.js`, `export.js`, `pwa.js`, `lib.js` |
| Coins in the "choose one" lines of the Game Corner in Red (JP) and Green, 2.10.0 | `Coins` added to `nm` of `rg.json` by `jp.py`. The name check of `tips.js` run in Node over the text of every map in all ten games: no other name is unmarked. The six old Gen 2 failures were the test's own and are fixed there. `tips.js` passes in the browser |
| Japanese Gold and Silver | Never in a browser yet: `region.js` (Gen 2 part), `versions.js`, `tips.js`, `export.js`, `pwa.js`, `size.js`. Without a browser: `mechanics.js`, `complete.js`, `kid.js`, `sav.js`. Of the emulator tests only the saves. Trades, wild Pokemon, trainers: ROM tables. TCRF refuses this machine, its list of differences is not compared |
| Trainer Fly tiles of the Japanese games | Worked out like the US ones, not played |
| Totals of the Japanese games | `complete.js` only; `full_reach.py` reads the US sources |
| Broken hidden items, 2.10.1 | `region.js` (WebKit phone and desktop, Chromium desktop), `size.js` both, `export.js` quick and `comp.js` Gen 1 WebKit phone, menu, `tips.js` Chromium desktop. Not the full suite |
| Sight in Gold and Silver, tile of arrival in Silver | Never in the emulator, only against the ROM tables |
| Gold and Silver (JP), 2.11.0 | Full release suite on doritobox: 63 of 64; `export.js` Gen 2 quick failed because the test left Gold (JP) on and then expected Crystal. Test fixed, run again and passed. Also `region.js` (Chromium desktop) and `export.js` Gen 2, all maps of five games (Chromium desktop). The bubble in Gen 2 never tested on a real phone |
| Crystal (JP) and Missed, 2.12.0 | Full release suite on doritobox: 66 of 66. Also Chromium desktop: `missed.js` both generations, `region.js`. The bubble on Crystal never tested on a real phone |
| Filter box and gap under open lists, 2.12.4 | Not the full suite. On doritobox, final code: `comp.js` WebKit phone both generations and Chromium desktop Gen 1, `missed.js` WebKit phone Gen 1; the gap measured at 14 px in all eight lists of Red. On the build before the gap: `comp.js` Chromium desktop Gen 2, `missed.js` WebKit phone Gen 2, `region.js` WebKit phone; earlier builds of the box: `menucost.js`, `history.js`, `menu.js`, `size.js` |
| Crystal (JP) | Never in a browser yet: `region.js`, `versions.js`, `export.js`, `pwa.js`, `tips.js`, `size.js`. Without a browser: `sav.js`, `kid.js`, `mechanics.js`, `complete.js`, `pwa_sim.js`. In the emulator only the saves. The mobile rooms were read, not entered; what the Mobile Adapter opens cannot be played |
| Trade required and Unobtainable | Full suite on doritobox, second run: 56 of 68. The history was broken (B31), `region.js` and `missed.js` expected the wrong thing. After these fixes not in a browser yet: the whole suite |
| Missed in the completion pane | Never in a browser yet: `missed.js`, `comp.js`, `fate.js`. How it looks, touch, scrolling |
| Gifts in Gen 2 | 24 of 133 in Gold, 6 in Crystal, none in Silver in the emulator |
| Wild Pokemon, fishing, trees in Gen 2 | Emulator: only the places where a guide disagreed. The rest: ROM tables and PokeAPI |
| Story fights | Teams from the ROM only. 10 in Crystal could not be reached at all; Jessie & James never fought |
| Roamers, swarms by phone, Bug-Catching Contest played through | Only read from tables and scripts |
| The story from start to end | Never played. What goes away is checked flag by flag |
| Animated pictures on a real Game Boy Color | Times are PyBoy's. Where the game is just on the edge of needing one more sixtieth for a frame, the hardware may differ by that |
| Collision | Only where walks and reach tests touch it. "In reach" is our own flood fill; `rods.py` and `treetiles.py` start from the tiles it finds |
| Locks, events, prerequisites | Places and flags against the ROM; their effect was not played |
| Missable marks | Read from scripts, except the standing Pokemon (C31) and 45 marks of Gym trainers run in the emulator |
| Celebi | Its event does not exist on the English cartridge; started by hand for C31 |
| Tooltips | The 290 lines written here were not tested move by move in the game |
| Save formats without a real file | rzip, Goomba, mGBA PNG, SameBoy, Delta; live memory of BGB and VBA; Japanese Gold, Silver and Crystal, Korean. Japanese Gen 1: the saves are real, the containers were made here |
| Savestates against the game | The importer reads them; only cartridge saves were shown by the game |
| Colors against real hardware | From ROM and boot ROM tables only |
| A real iPhone | No automated test. Smooth panning and the share sheet were confirmed by hand (journal) |
| GameFAQs, TCRF, Data Crystal | Refuse this machine, not used |
| Lines, names, growing dots and the new buttons, 2.17.0 | First full suite on doritobox: 57 of 66 (B32, B33; `labels.js` and `headbutt.js` expected the wrong thing). After these fixes not in a browser yet. Safari's own drawing of slanted lines and times on an iPhone: never |
| Fades, sizes, sliding of names, 2.17.10 | By Node (C76 to C79). On doritobox `labelzoom.js` (C77), `labels.js` three times and `zoomcost.js` with everything shown, both generations, passed; then the full suite, 74 of 74. The drag in C77 was B40, fixed after it: by Node (C81), not in a browser yet. A name within about 35 px of the window's edge that trembling fingers shake by 10 px or more can flicker faintly (10 to 40% opacity), because beside a name of a place it has room in some frames only: seen on one name in FireRed, left as it is |
| Headings in the completion pane, 2.17.10 | By Node and jsdom (C80). In a browser on doritobox with `comp.js`, in the full suite; on a real phone not yet |

## Gaps in this log

- 2.0.1 to 2.2.x were put into git afterwards from release copies, without build scripts and tests. How many values C1 to C6 compared is on record only where stated.
- For many live fixes no source says who found them; they say "not recorded".
- Failed runs were mostly not kept: `last_run.txt` holds the last result of each test. The only committed failures are the two of 2.5.29.
- Counts of C7 and C26 are those of the current files, not of the day.
- `AGENTS.md` and `TODO.md` name tests and versions as they were at the time; where they differ from `suite.js` or git, this file follows git.

## 2.19.48 — 2026-12-31, tap/row animation and delta’s gap picks
- `tests/moves.js node`: passed, including 823 animation frames against ROM and 1,942 sprite slots; row-name hover, tap, no restart while active, 500 ms cooldown.
- `tests/moves.js chromium`: passed in local Chromium 1260 (explicit executable; installed Playwright expected absent 1259). WebKit was unavailable locally; no WebKit result claimed.
- `tests/moves_touch.js`: passed with actual Playwright touchscreen taps at phone viewport/DPR 3. Found and fixed the old hover-only CSS pointer-events gate. Lazy load, taps, cooldown, tracker unaffected, cancelled touch gesture, no script errors.
- `sprites_build.py`, `anim_mon.py check`: generated/verified. Delta’s gap picks and Victreebel vine/head gap recorded in sprite_holes.json, not patched in generated data.
- Earlier 2.19.46 remote full suite was 81 tests / 10 failures, mostly old expected page text after balls-on default; not represented as a clean run or investigated as part of this small patch. Raw report remains in shinxtest/suite.txt on doritobox. Remote broad file discovery encountered permission denials; do not retry denied paths.
- Preview deployed as 2.19.48; live HTTP verified version and new row-hover helper. `release_check.py` was not green: SHA list was regenerated afterwards; build_report remains from 2.19.47 and full-release browser test record remains old. This is a focused preview patch, not a production release.

- 2.19.49: Overworld catch odds and adaptive 2× sprites (`tests/overworld_balls.js`, WebKit on doritobox): Red Articuno on 500/375 CSS-px phones and desktop, decimals/off switch, uncatchable Marowak excluded; Crystal Lake of Rage includes Heavy Ball and duplicate floor traps share one odds row per species/level. No browser script errors. `balls_build.py check` matched the ROMs.

- 2.19.50: **Dragonair and the whole row** (`tests/moves.js node`, passed; `tests/moves_touch.js` passed in WebKit on doritobox): the ground inside Dragonair's tail is clear in every frame; a tap on the picture, name, row, Seen, Caught or their words plays the row once and leaves the ticks right, also when it is the first tap and the frames are not there yet; every Seen and Caught box of every map of Crystal leads to the picture of its own Pokemon.
- **Tests for "catch rates per ball" on by default**: `versions.js` compares every wild row with the option on with the same row without it, and that one with the data. `export.js`, `tracker.js`, `packed.js`, `balls_dom.js`, `balls_page.js` had the option off in mind. `first`, `size`, `fate`, `kid`, `mechanics` read nothing of it.
- `labels.js`, FireRed, "Vermilion City at 1:1 moved 1 of 12": the test. Vermilion Gym stands below the city since 2.19.47, its beams turn every 2 frames, all of them at least 34 canvas pixels below the window; the 12 steps were over at frame 24, the water turns at 17, 33, ... Now only steps of the place itself count; what a neighbor changes meanwhile is still compared.
- `zoomcost.js` lets one frame a zoom show the same place again: the one painted as ever right after a frame from finished layers (`rough` or `extra` before it, neither after it).

- After 2.19.50, not in a browser yet: **the files of the catch rates are part of the first load** (`tests/balls_first.js node`, passed; the site before fails it 20 times): direct link, `balls.json` 1.1 s and 6 s late, each file missing, option off, switched on, off and on. Heights are made up there; real ones need the browser part.
- **Pictures in the completion pane** (`tests/pane_pics.js node`, passed; its browser part not run yet): 13 games, every row of a Pokemon against its name, on whole real pixels, put in and taken out while scrolling, filter, option, palette, Crystal by mouse, tap and tick; no name takes another line at 375, 500 and 1280 px. `balls_first.js` asks for growing rows on phones only: on a computer they have room for the balls as they are.
- **Pokemon from the fossils after an import** (delta): `tests/fossils.js page` in Node, seven games, 29 made-up saves each with and without the top bit of the lab's byte, savestates in four formats, 400 random saves each, the numbers in the summary and on the page before and after; the site before fails it. `tests/emu/fossils.py` in Red, Blue and Yellow (US): the game's own code does every step and writes the save, 54 checks each. The Japanese games were compared by their source: the same routines, key items and layout. Not in a browser.
- `pane_pics.js`, browser part: "rows in the window have theirs" counts the rows really in the window (5 on a phone in Red), before it wanted more than 5. The picture stands 3 px further from the name (delta), no name takes another line by it.
- **An open map ends at the lower edge of its window** (delta; `tests/bottom.js`, all 13 games and FireRed): replaces the strip of B33 for maps larger than the window. The wide layout is the same to the last digit.
- Release run of 2.19.50 on doritobox, 79 of 81: `menucost.js` (WebKit, phone, both generations), "rewritten in part equals a page written whole", differed in the shift of the balls to whole pixels. The test was right, and the page **written whole** was the wrong one: `place()` ran before the section buttons and the totals above the rows were filled in, so the rows then moved by parts of a pixel (up to half of one). On a phone the new height of the pane set it right before the next frame, in the wide layout nothing did. `renderInfo()` now calls it last. `balls_first.js` checks it (`node`: 0.1 and 0.5 px before, 0 now); `menucost.js` stays as strict as it was.
- **A flight places everything once** (delta): `tests/once.js` in Node, Red and Crystal, phone and desktop, and FireRed by a copy of it: nine presses each, the last frame on the way against the picture at rest, that against one placed and painted from nothing, a finger, two fingers and the wheel in between, presses in a row, a change on the way. `labelzoom.js` and `loops.js zoom` hold names against the rules for every scale, which the buttons no longer follow: they now turn the wheel there. No browser yet.
- `comp.js`, filter by number and accents: `find()` read the first `span` of a row, the slot of its picture since 2.19.52. The page was right.
- Pictures at rest after presses, 36 views each of Red and Crystal, against the build before: 27 the same in each game, 9 with a name on another side. There the older one shows what is left of the way it came (`slideNames()` lets a name keep its side); placed from nothing both have the same picture in all 72, and the new one has it at once. A second leftover is the pen: after a view at 1:1 outlines kept round corners at the next steps. After a flight the pen is now that of the picture of its end, so nothing changes in the last frame. `veils.js` with OLD_SITE begins without both in either build.
- **Names beside the buttons** (delta): `tests/dodge.js`, all 13 games and FireRed, four upright windows, every exit one can arrive at; dragged 2 px a frame, back, and with a trembling finger. `loops.js slide` and `zoom` hold open maps with the row of buttons against the rules in `fades.js`. `dodge_page.js` in Node, Red, Crystal, FireRed. No browser yet.
- `labelzoom.js` webkit phone gen2 on 2.19.56, reduced motion, open Goldenrod City: "Route 34" moved beside the buttons onto "Goldenrod Underground / Switch Room Entrances". That one had no free place, stayed half below the buttons, and the others did not know. A fault of the page, not of the rule. `dodge.js` let exactly that pass and does not any more. The same frames in Node: `../scratch_mock/pair/calm.js`, window 375 x 330.
- `dodge_page.js` takes one exit for FireRed: of its 1,116 exits only a few lie under a button with their name beside it, one to five by the height of the window (`../scratch_mock/pair/count.js`).
- Release run of 2.19.51, two failures: `trainer.js` (Silph Co 5F, item at 21,16) and `labels.js` (Saffron Gym, first colored exit 11,15). Worked out from the sizes of the page (`../scratch_mock/dodge/why487.js`): both taps landed on the button for the names, which lies over the lower edge of a large map since then; 4,6 was still lit from the tap before. The page did what it should. `trainer.js` now taps the name of an item that is below a button, `labels.js` takes a colored exit in the free part of the window: these have no name.
- "Show descriptive tooltips": `tests/taps.js node`, all 13 games: every button and samples of the names on every map, first tap against what a mouse gets, second against a tap with the option off. `tips.js` (phone) now has the option off, `balls_page.js` and `ways.js` tap twice. No browser yet.
- The same on the picture: `tests/taps_map.js node`, and with `OLD=` the site of 2.19.56 every tap with the option off, on the picture and in the text. `trainer.js`, `picked.js`, `more.js`, `dodge_page.js` tap twice on things on a phone. No browser yet.
- After 2.19.57, not in a browser yet: **performance pass 1** (details.md). `veils.js` went with the zoom layers. `export.js` now makes a browser that is out of room by giving an empty canvas (there is no `toBlob()` to fail any more), `sameexport.js` compares pixels. Node: `../scratch_mock/perf1/tests.sh`, numbers in `HOWTO.md` there.
- Release run of 2.19.59, five failures of 96, looked at in Node (`../scratch_mock/five/`); all of them pass in the browser since (tracker twice, balls, interiors, once three times):
  - `tracker.js` (WebKit, phone, both generations): the test. It runs with reduced motion, where the text of a map is never split. Without the shadow styles of the picture slots its text is the same as before the performance pass to the letter (`calm_html.js`), so these are all that is new in what it compares. It now leaves them out; `shadesOff()` in `lib_ok.js` checks that every shadow lies under its picture.
  - `balls.js` (WebKit, phone), 12 of 718: probably the same, the log had lost the lines. It took out what is in a slot, not the slot's own style. It now does, waits until the page is idle, and `suite.js` prints the FAIL lines first.
  - The page did have a fault there: a section that had waited for its turn kept an empty `class=""`. It now waits by the attribute `data-wait`, which goes without a trace. `half_text.js` (Node): every map ends as one written whole; section buttons, taps on both maps, a change of game or option, and going back all meet the whole text.
  - `interiors.js` (WebKit, phone, gen2), Mt Mortar 1F Inside: the test. The name "Mt Mortar 1F Outside" makes room for the buttons and reaches 16 canvas pixels over the edge of the map onto the grid: the same 102 pixels of 144,152 in Node, Crystal, canvas 375 x 331. The grid is now compared without names, still exactly. Open maps do not use the copied background.
  - `once.js` (WebKit, desktop, Crystal): the test. It wants more than 5 frames of a flight and got 4 or 5. For the pictures browsers now have the steady clock Node had, and flights at 100 ms a frame have to end with every name full, in place and as from nothing. The numbers table still runs in real time.
- `sameexport.js` in WebKit: 2.19.58 against itself gives the same 8 and 8 other pictures as against pass 1, with the same hashes. A fault of the test, not of the page; why WebKit gives two pictures is not known. Each build is now asked twice (old, new, new, old), and a picture of the new one has to be one the old one gave. If it fails it names the rows. Not run in a browser yet.
- After 2.19.59: **performance pass 2** (details.md). The release suite on doritobox passed 96 of 96 on the tree of 18:48 UTC; `covers()` in `view.js` is newer (18:58) and has only been through Node. Node, all passed: `ripple moves pane_pics early report loops half_text balls_first arranged gen3_exits dodge bottom balls_dom complete mechanics pwa_sim comp`, `once.js` for Red, Crystal, Yellow, a computer, and with each of the eight changes taken back. `../scratch_mock/perf2/sky_same.js`: the striped ground against the gradient at 44 places a game, one step of 255 at most; `gen3_same.js`: the same for FireRed.
- `loops.js glide`, "the same frames when filmed again", fails in places also on the site before both passes, with the same hash of all frames. A fault of that check, not looked into.
- After 2.19.61: **Continuous animations** (`tests/loop.js node`, passed): off, on, remembered, every frame when due over several rounds, a tick, a palette, scrolling, hidden, closed, the pane over a map, reduced motion, pictures off, Gold, Crystal (JP). Layout and scrolling are made up there; no browser yet. `tests/prof.js`: `moves.js` did not load in the mode `time` (a stopwatch for functions out of its reach), so profiles of Crystal before this have no animation in them; `OPTS=` stores options before the start.
- After 2.19.64: with the option on a map starts its pictures without waiting for WebKit's IntersectionObserver (`seek()` in `moves.js`; `loop.js node` with an observer that says nothing fails on the site before). Strips are made once a frame, 3 ms in all. A mouse that stands still after a finger counts for nothing (`madeUp()`). Node only so far.
- The mouse WebKit makes up lights no tile any more with the tooltips off either, nor at the spot of an earlier tap (`madeUp()` in `main.js`); `taps_map.js` with `OLD=` compares the taps without it.
- After 2.19.65: headings and tooltips in the options (`tests/options.js node`, 13 games and FireRed; `loop.js node` too). Where the bubble lies, real taps and the pictures `options_menu_*` need a browser: not run yet.
- Full suite on 2.19.65, three failures, all of them of the tests: `gen2.js` (phone) tapped a trainer on the picture once, now twice like `trainer.js`. `loop.js`, "pane closed: the map goes on", looked before the next frame, in which `under()` looks up who is covered; it waits now. `taps_map.js` on a computer, "a mouse over it: its tooltip": a finger had tapped before, and a browser that says `any-hover: none` (inferred: no mouse on the test machine) has every later mouse taken for a made-up one by `madeUp()`. Shown in Node with four steps of a mouse; the test now says that there is a mouse, and prints what the browser said. Without a finger before no mouse is ever left out.
- After 2.19.67: **a few new names a frame** (`tests/batch.js`; `fades.js` holds every filmed frame against the limit too). Node: all 13 games and FireRed, busiest towns, every step, button, wheel and pinch, prepared or not; real pixels after the same zooms as in 2.19.67 for Red and Crystal. In 2.19.67 the worst frame had 51 to 106 new names. Two names on the border of two maps may share 2 pixels, one of each, then as before. `prof.js`, group `names`: the first zoom over that step on a page opened for it. No browser yet.
- After 2.19.73: **everything in small batches** (details.md, "The ripple"). `fades.js` now knows names that wait to go, 2 in and 2 out a frame, and frames in which pieces are made and no name comes; it and `batch.js` switch off `changedUnits()`, as they see names by what is painted, and `still.js` holds the real frames against that, pixel for pixel. Node only, no browser yet. Times in Node here say something about the usual frame only: single frames stall for 50 ms in any function.
- After 2.19.74: **the moving frame** (details.md, same name). `scratch_mock/pan/oracle.js` holds every name of every frame (drags, glides, wheel, buttons; Red, Crystal, FireRed, Crystal with a tracker) against 2.19.74. `still.js` with `SPOIL=1` gives the copy below the names other pixels, as WebKit does, and then finds the fault of 2.19.74 in Node as well. `loops_zoom.js`, `batch.js`, `fades.js` switch off `stamped()`, as they see names by what is written; `stamps.js` held the copied ones against that, until they were taken out again after 2.19.77. `ripple.js`: the names of an open map are all there at once. Node only, no browser yet.
- After 2.19.77: **large screens** (details.md, same name). `ipad.js node gold` on 2.19.77: 16, 48 and 8 of 120 frames painted whole in the three phases, 84 to 95 when dragged right after a zoom; now 0 in all. Node only, no browser yet.
- After 2.19.79: **Firefox** (details.md, same name). `tests/fox.js` runs the same drags, wheel and buttons as Firefox and as any other browser, in Node with a stand-in for `OffscreenCanvas`. It found three faults while this was made: on a desktop a map that never came to rest after a zoom (Goldenrod City, 0.5 to 1; `pieceOn()`), a helper that had the name of one in `main.js`, so that no picture was ever given back, and the small pictures of things, which were still canvases. No Firefox has run this yet; `tests/foxtime.js` is for that, its parts in the page were tried in the stand-in only.
- After 2.19.79: **names that all go** (`tests/haze.js`). `fades.js` knows the picture: what is on it moves with the map, and its opacity falls by the same rule as that of a name. A first version made a second picture in the same zoom, as names at the edges of maps (10 px) and the others (6 px) went at different moments.
- After 2.19.82: **the gap editor** (details.md, same name). `tests/gaps.py`: 73 submissions of 2027-01-01 and made-up masks (stills, frames, colored pixels, Jynx in both games); what `monPic()`, `show()` and `strip()` draw equals delta's mask in 71 pictures and frames, in Node. Every run of `gaps_sync.py` makes the same comparison with the new files before it writes. Numbers of all Crystal frames in the editor's queue against the ROM: the certain ones are right, 20 uncertain ones are not. `APPLY.md` of the editor names `show()` only; `strip()` (continuous animations) draws frames too. No browser has shown these pictures yet.
