# Second audit (base 2.5.45 to 2.8.0)

The first audit (`audit-2.4.34.md`) read the ROMs with code of its own. This one lets the games run (PyBoy 2.9.0, `tests/emu/`), reads saves other people made and compares guides. Sources and their faults: `sources.md`. The six ROMs have the checksums in pret's `roms.sha1` (Crystal is 1.0).

How the running games are used: a state with a strong party is made once per game, the player is put on a map through the game's own map loading, and the game's own routine or a button press does the rest. Forced random numbers go through every encounter slot. Pictures: none, only memory is compared.

## Wrong and fixed, most serious first

| Games | Where | Game | The site had | Commit |
|---|---|---|---|---|
| Red, Blue, Yellow | sight of 26 trainers (25 in Yellow) with a long range | One tile less to the right (4 at most) and downward (3 at most) than the header says, because `TrainerEngage` works out the distance without a sign and a trainer still past the screen edge gets a huge one. Every beam walked in the emulator: 2,180 / 2,180 / 2,143 values | the full range | `34d9304` |
| Red, Blue, Yellow | hidden Nugget, Safari Zone Gate 10,1 | Lies past the edge of the map (10 tiles wide), nothing there can be faced | a checkbox, counted in the totals | `34d9304` |
| Red, Blue, Yellow | hidden coins, Game Corner 12,15 | The slot machine on the same tile comes earlier in the list and answers instead. Bulbapedia has 11 spots too | a checkbox, counted in the totals | `34d9304` |
| saves | cartridge dump of a Crystal save | One Gen 2 save | also a Gen 1 save that is not there, found by chance inside the first one | `bbeab34` |

The two removed tick keys are listed in `tests/carry.py` (GONE); no other key changed, none is used again.

## Checked in the running games

"all": every entry the page has for that game was run; numbers are compared values. The few that did not come up stand below the table.

| | Red | Blue | Yellow | Gold | Silver | Crystal |
|---|---|---|---|---|---|---|
| wild, every slot, rate and level | all 1,530 | all 1,536 | all 1,554 | sample 1,245 | sample 1,254 | sample 1,127 |
| fishing | all 561 | all 561 | all 439 | sample 475 | sample 475 | sample 427 |
| headbutt and rock smash | - | - | - | sample | sample | sample |
| trainers: team, moves, class, flag | all 5,337 | all 5,323 | all 5,124 | all 4,374 | all 4,374 | all 4,467 |
| sight | all 2,180 | all 2,180 | all 2,143 | not run | not run | all 1,354 |
| items on the ground | all 416 | all 416 | all 432 | all 414 | all 414 | all 534 |
| hidden items | all 189 | all 189 | all 192 | all 261 | all 261 | all 255 |
| shops | all 188 | all 188 | all 192 | all 424 | all 424 | all 424 |
| gifts, coins, vending machines | all 94 | all 94 | all 94 | 24 of 133 gifts | not run | 6 gifts |
| trades | all 27 | all 27 | all 21 | all 49 | all 49 | all 57 |
| Pokemon that stand there or are given | all 75 | all 75 | all 75 | all 117 | all 117 | 120 of 129 |
| doors, holes: tile of arrival | all 2,361 | all 2,361 | all 2,373 | all 3,515 | not run | all 3,669 |
| map edges | all 228 | all 228 | all 228 | all 351 | all 351 | all 351 |

No value of the page is wrong in any of these, apart from the table above. What did not come up is listed next, never counted as agreeing.

Not reached by the test, or differences that are the test's:
- Gen 1: 8 trainers in Red and Blue and 18 in Yellow fight by script, not by talking (rivals, Giovanni in Silph Co, Jessie & James, the quiz guards of Cinnabar Gym). They stand by name in `SCRIPTED` of `gen1.py`. The static audit covers their teams.
- Gen 2: 86 trainers in Gold and Silver and 92 in Crystal need a story state before they fight; every other one agrees. A search for that state on a part of Crystal's maps reached most of them and found no difference; 10 stayed out of reach (Fast Ship, Radio Tower, Lake of Rage, Bruno, Eusine, Joey).
- Crystal sight: 47 of the trainers do not look at all in a new game. 42 are only there during a story event, 5 are twins who share a flag. Every beam that does look has the length the page shows.
- Crystal Pokemon: Celebi (its event does not exist on the English cartridge), Suicune (starts by script) and Lapras (swims about, missed; met in Gold and Silver).
- Gen 2 gifts: the check needs hours for a whole game, so only a part ran, with every one agreeing but one not reached: the Pink Bow on Route 29 needs a badge and a second flag at once.
- Gold and Crystal doors: Route 31 to Dark Cave, because a phone call comes in on that spot in a new game. The doors of the Elite Four and the stairs of Mahogany Mart are shut in a new game; where they lead agrees.
- Gen 2 doors that lead back to wherever the player came from (tiles: Crystal 2 of 1225, Gold 2 of 1181) have no fixed target, so the check does not judge them.
- Four shop lists per Gen 2 game hang on a story flag or the time of day; the check finds the state for each.
- Blue's House in Gen 1 holds an item that is empty in the ROM (the page hides it). The second tile of a wide door lands beside the tile named.
- Cycling Road (Gen 1 Route 18 to 17, Gen 2 Route 17 north): the slope moves the player back at once, so that one edge is read a moment too late.

The Gen 2 wild sample is not random: all places where a guide disagrees with the page (Routes 4, 8, 9, 17, 18, 31, 33, 35 to 39, 41, 43, 45, Burned Tower, Ice Path 1F, National Park, Tohjo Falls, Dark Cave, Mt. Mortar B1F, Silver Cave Room 1, Whirl Islands NE, Ilex Forest, Azalea Town). No value differs.

**Lost battles** (Red, Blue and Yellow, played through to a blackout): the flag stays unset and the Pokemon is still there for Zapdos, Articuno, Moltres, Mewtwo and every Voltorb and Electrode of the Power Plant. Both Snorlax lose their sprite before the battle. Since 2.8.1 `tests/emu/ends.py` plays all of them in all six games, see below.

## Since 2.4.34

| Topic | Checked by |
|---|---|
| Gen 1 gifts, vending machines | emulator, talk and shops, all three games |
| Jessie & James | teams: static audit. The fights start by script, not run |
| night-only notes | the talk check looks at the hour the game gives the item, Gen 2 |
| Leaders ending their Gym's trainers | emulator, 45 marks |
| completion totals, items out of reach | `tests/full_reach.py`, `tests/audit/gen1.py`, `tests/water_reach.py` |
| room layout, exits, map names, labels, warnings, animations | page tests: `tests/suite.js`, `tests/audit/labels.js` (doritobox) |

## Saves

206 files opened: 86 readable, with 88 saves, from GitHub projects of save tools and emulators and the private folder. They range from the first minutes to a full Pokedex, all six games, cartridge saves and savestates.

- Importer against the box under CONTINUE in the game (badges, species owned, hours, minutes): 54 cartridge saves, 0 different.
- Ticks against each other (badge and Leader, story order): 86 of 88 agree. The other two contradict themselves: 8 badges and no Leader beaten (Red or Blue), 16 badges but Blue not marked (Crystal; the game always sets both). Both are edited saves.
- Refused: 108 files that are no save of these games (tables, Gen 3, other games), 8 damaged ones (4 are made up by a save editor's tests and nearly empty), 1 empty, 3 archives to unpack first.

Nothing from the saves themselves is written here or in the tests.

## `tests/pan.js`, WebKit phone, Gen 1

"After a drag or a glide the picture is right" failed in 2.5.50 and 2.5.51: the test's fault. Without `all` it wants the two pictures to be equal in every pixel, which holds only while not everything is shown, but showing everything has become the default. What differed: the soft edges of the thin connection lines and marks cut by the window's edge, nothing one can see (looked at in Chromium). The test now switches that off itself and passes in both engines (WebKit gen 1, Chromium gen 1 and 2, phone). It still prints for each gesture whether the last frame differs from the same picture drawn again, and that from a picture from nothing.

## Guides

| Guide | Compared | Result |
|---|---|---|
| PokeAPI (veekun) | wild tables, all six | Gen 1: 0 differ. Gen 2: 134 differ. Every case run in the emulator is veekun's error. (Corrected 12-30: not all 134 are errors. Some only have two slots of the same chance swapped, which nobody can see, and Whirl Islands 1F is one area there for five maps.) Route 45 rods are level 10, levels of Yanma on Route 35, Whirl Islands NE, NW and SE given SW's water |
| Bulbapedia, 124 pages | wild, trainers, items | Gen 1 wild: 3 per game, only the grouping. Gen 2 wild: 33, 33, 24. Its level ranges skip a slot: Dark Cave Dunsparce, Route 35 Yanma, Route 38 Snubbull, Mt. Mortar Marill, Tohjo Falls Golbat, Crystal Route 24 Venonat. Trainers: order of some teams, shared rooms. Items: agree; 14 coin entries are the 11 spots and 3 gifts |
| Serebii, 71 route pages | wild, items | Gen 1 chances of the second to fourth slot 5 points off on most routes. Wrong Super Rod Poliwhirl on Routes 30, 31, 35, rods on Route 41, no Stantler at night on Route 36. Items on the wrong map: Route 40 Max Ether, Route 27 Moon Stone. (Corrected 12-30: HP Up on Route 35 and TM07 on Route 9 are right there.) Many hidden items missing |
| StrategyWiki | looked at only | No coordinates or rates |
| GameFAQs, TCRF, Data Crystal | not used | Answer 403 to this machine |

One difference where the guide has a point: Bulbapedia leaves out fishing at Cerulean City, Goldenrod City, National Park and Routes 4, 16 and 18 in Gold and Silver. The tables are in the ROM, but nobody can stand at that water. Left out since 2.8.1.

## Labels

All sentences with "only", "gone", "after" or "once" read against the scripts. One claimed too much: "One battle only, disappears after" in Gen 1, corrected in 2.8.1.

## Not checked

| What | Why |
|---|---|
| Sight in Gold and Silver, tile of arrival in Silver, most gifts in Gen 2 | Time; the parts are written (`sight`, `warps`, `talk`) and stand under Full runs. The static audit covers them |
| Gen 2 wild, fishing and trees of the undisputed places | Hours; static audit and veekun cover them |
| Roaming Pokemon, swarms by phone, the Bug-Catching Contest played through | No emulator check written. Static audit only |
| Things that go away with the story | Only flags per person, not a story played from start to end |
| Collision | Only what the walks touch, and the reach tests |
| Savestates in the emulator | The importer reads them, but only cartridge saves can be loaded for the box under CONTINUE |
| Page text, layout, exits, animations | Needs a browser: doritobox |

## Answered by delta, done in 2.8.1

**1. Encounters nobody can get: "yes remove anything literally inaccessible".** The build works them out from the tiles in reach. `tests/emu/rods.py` asked the games' own check for a rod on every tile in reach, looking all four ways: 0 differences in all six.

| Games | Left out |
|---|---|
| Red, Blue | fishing on Routes 4, 14, 16, Cerulean Cave 2F, Silph Co. 1F |
| Yellow | fishing on Routes 4, 14, 16, Silph Co. 1F (no table for Cerulean Cave 2F) |
| Gold, Silver | fishing in Cerulean City, Goldenrod City, National Park (also during the contest), on Routes 4, 14, 16, 18, Whirl Island SE; Rock Smash in Slowpoke Well B1F; Headbutt on Routes 45 and 46 |
| Crystal | fishing in Goldenrod City, on Routes 14, 16, 18, Whirl Island SE; Rock Smash in Slowpoke Well B1F; Headbutt on Routes 45 and 46 (Cerulean City, National Park and Route 4 had no fishing on the page) |

No species lost its last place or came down to a single one, and no total changed. Surfing, grass and cave floor: every table on the page has a tile in reach.

**2. "One battle only": "accurately reflect what they actually do pls".** Won, lost and run from in the running games, then looked for again:

| Pokemon | Won | Lost | Ran | Line |
|---|---|---|---|---|
| Gen 1 Zapdos, Articuno, Moltres, Mewtwo, Voltorb, Electrode | gone | still there | gone | One battle only, unless lost (changed) |
| Gen 1 Snorlax, both | gone | gone | gone | One battle only, disappears after |
| Gen 2 Snorlax, Sudowoodo, Ho-Oh, Lugia | gone | gone | gone | One battle only, disappears after |
| Crystal Suicune, Celebi (event started by hand) | gone | gone | cannot run | One battle only, disappears after |
| Gen 2 red Gyarados | gone | still there | cannot run | One battle only, unless lost |
| Gen 2 floor traps, Rocket base B1F | gone | still there | cannot run | One battle each, unless lost |
| Gen 2 Electrode, Rocket base B2F | gone | still there | still there | Gone once caught or beaten |

Headbutt was added to the rule after the first commit of 2.8.1: both routes have a table and not one tree. `tests/emu/treetiles.py` asked the games' own check for a tree on every tile in reach. Fishing at the S.S. Anne bow stays (delta): the Old Rod works at 11,4 facing right, a wall tile with the number of a shore tile.

## Question for delta

Should a badge in a save also tick its Gym Leader?

## Full runs on doritobox

No network. Needed: `pyboy==2.9.0` in `.tools/pylib`, the ROMs, `sym/` and the decompilations under `gsc/`. From `shinxmap/`:

    python3 tests/emu/run.py 3 ../.tools/emu_out gen2 gold      # the same with silver, crystal; each is one part
    python3 tests/emu/run.py 3 ../.tools/emu_out gen1
    node tests/audit/labels.js
    node tests/suite.js full
    node tests/sav.js

`run.py` prints one line per game and part and ends with 1 when one differs. The save check needs the save folders, which stay on this machine:

    python3 -I tests/emu/saves.py ../saves_web ../saves_ref
