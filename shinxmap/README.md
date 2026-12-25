# shinxmap 2.4.1

Publish `site/` as it is. Relative URLs, bundled fonts, no external requests, no ROM.
`/` landing, `/gen1/` (Red, Blue, Yellow), `/gen2/` (Gold, Silver, Crystal; Johto and Kanto on one canvas).
Baseline: shinxmap 2.3.1 (branch `live`, `../releases/live`). `build_report.json` and `SHA256SUMS` identify this build.

    python3 build.py --no-fonts     # data only
    python3 build.py                # also subsets fonts (needs fonttools, brotli)
    python3 save_build.py           # after build.py: shared/saves.json and saves_report.json (what a save can prove, what is not counted and why)

`site/shared/app.js`, `app.css` and the three `index.html` files are hand-written. Both pages share them. The front page is the game selector: `gen1/` and `gen2/` have no on-page link back to it or to each other (delta's rule); the browser's back button does that. Each open map (and the open list) is one browser history entry, added only by a tap; closing a map steps back over its entries, so nothing is left behind. A map has its own link, e.g. `gen2/#saffron-city`.

## One game at a time (2.4.0)
Six buttons, three per page. Red and Blue share `rb.json`, Gold and Silver `gs.json`; a file is fetched once. `only(file, game)` in `app.js` makes the data of one game from it: own `e` (wild tables), `pm` and `sh` (entries with `v` of the other game are left out), everything heavy shared. Nothing after that asks for a version. `G.game` is the game on screen and the tracked one, `G.key` the file.
Stored: `kanto.ver` and `gen2.ver` hold the game. Up to 2.3.1 they held the file and `options.pick` the game; `lastGame()` still reads that. Changing the version keeps the open map, position, zoom and the section under the top edge. Checked for every map of all six games by `tests/versions.js`.

## Sources
- Gen 1: as in `../regionmap/README.md`, plus `gen1_moves.py` (gym, Elite Four and rival special moves; Yellow's SpecialTrainerMoves) and Yellow's own SGB palettes.
- Gen 2: the ROMs in `../gsc`, with addresses from `sym/*.sym.gz`. The decomps `pokegold` and `pokecrystal` were built and gave the same SHA-1 as the ROMs. Gold and Silver are checked to have the same maps, people and tiles, so one file serves both. Entries that differ carry `v` (Ho-Oh and Lugia's levels, prizes).
- Files: `gsc_rom.py` headers, `gsc_place.py` layout, `gsc_extract.py` names, parties, scripts and wild tables, `gsc_build.py` exits and palettes, `gsc_export.py` JSON.

- Files added in 2.1.0: `gen1_track.py` flags of trainers and items, Trainer Fly tiles; `gsc_track.py` flags; `gsc_week.py` weekday rows; `gen1_reach.py`, `gsc_reach.py` where the player can walk.

## Shops, trades, Pokemon, missable (2.3.0)
From `gen1_more.py` and `gsc_more.py`, for each map. What each entry rests on: `notes/evidence-2.3.0.md`.
- `sh` shops: `{at, at2, t, w, c, v, mi, l:[[name, price, level, note]]}`; `c` coins or points instead of money, `v` one version only, `w` when. Weekday stock stays in `wk`.
- `td` trades: `{x, y, k, want, get, nick, f:[lines], evo}`. Base stats and types are in the top level `st`.
- `pm` Pokemon: `{t: gift|wild|battle, x, y, n, l, k, h, v, sp}`. `battle` is the ghost Marowak: a fight, never caught. `v`: Ho-Oh and Lugia have one entry per version under one key.
- `hl` healer tiles: color and legend only, nothing to tap. `mi`: key -> `[gone|one, line]`. `rp`: keys that come back daily or weekly.
- Marks: white triangle with "!" is missable, diamond with "1" is choose one. Things that only move or reset are not marked.
- Teams: one at a time (`re`; with tracking on, a phone trainer opens on the first battle not ticked), chosen in the row above. `th` is the heading of the first one when each has its own. Phone rematches are matched by trainer name: for Parry and some others the first battle is not number 1 in the game's list.

## Front page import
`shared/pass.js` hands the files chosen on the front page to `gen1/` or `gen2/`: IndexedDB `shinxmap`, store `pass`, plus a sessionStorage flag. Both are deleted when read; a hand-over older than 2 minutes is ignored.

## Progress tracker
All in the browser's localStorage. The switch is above the Options button, its settings at the bottom of the options, also while it is off. Off by default; off leaves no trace in the page and keeps the data.
- `shinxmap.v1.options`: `{on, hide, hb, roam, spot, hd, all, v:{time,rod,swarm,tree}, id:{gold,silver,crystal}}`. Trainer IDs saved before 2.4.0 sit under `gs` and `c` and are read when the game has none of its own.
- `shinxmap.v1.save.<red|blue|yellow|gold|silver|crystal>`: `{"k":[...]}`, the checked keys. Unreadable data is kept under `<name>.damaged`.
- Keys are the game's own numbers, so a save file maps to them directly: Gen 1 `e` event flag, `o` toggle object, `h` hidden item, `c` hidden coin; Gen 2 `e` event flag, `t` fruit tree, `n` trade. `seen<number>` and `own<number>` are National Dex numbers. `x:<MAP>:<kind>:<WHAT>` is used where the game keeps no dependable flag; `build_report.json` lists these under `no_flag`. Never renumber or reuse a key. Added in 2.3.0: Gen 1 `n` trades; `r2:<key>` to `r5:<key>`, the rematch teams of the trainer with that key, in no total, and a row is done only with all of them. Added in 2.2.0: `sav` (a save file was imported), `s3` `s4` `s5` (the rods, Gen 1).
- `shinxmap.v1.at.<game>`: `{p:[map,x,y], r:[[species, "group.map"]]}` from the imported save. `shinxmap.v1.undo`: what the last import replaced.
- Backup text: `{"app":"shinxmap","v":1,"date":...,"saves":{game:[keys]}}`. Restore replaces all six saves.
- The count beside a map name: items, hidden items, gifts, trades, trainers, gift and overworld Pokemon and every species in the game's tables. Not in it: rematches, shop goods, prizes, daily and weekly things (`rp`). One of three starters counts as one.
- "Hide completed" freezes what was complete when a map opens, so nothing disappears under the finger.

## The four numbers
On top of the list, only with the tracker on, for the tracked game. The lists are in `shared/saves.json` (`n`), the exclusions with reasons in `saves_report.json`.
- Without a save: only what can be ticked on the site, so every total can be reached by hand. Items leave out key items, HMs, whatever is handed over in a scene, shops and things that come back. Trainers count once; rival teams by starter are one. Seen and Caught are the species with a checkbox in that game.
- With an imported save (key `sav` present): Seen and Caught out of 151 or 251, items include key items, HMs and hand-outs the save can prove. Things without a dependable flag count only once ticked by hand. Reset returns to the first mode; backup and restore keep it.

## Save import
`shared/sav.js` reads bytes and returns a description; it knows no DOM and never writes. It and `fzstd.js` (fzstd 0.1.1, MIT) load when the first file is chosen. The file stays in the browser. Formats go by content, not by name. The name only preselects Red or Blue, Gold or Silver.

| Format | Source | Real file read |
|---|---|---|
| Cartridge RAM (.sav .srm .sa1 .ram), any clock footer, header or padding | pokered, pokeyellow, pokegold, pokecrystal symbol files; the save is searched for, so extra bytes do not matter | yes: 32768, 31315, 32792, 32812, 32816, 65536 bytes |
| zip, gzip | RFC 1951, 1952, checksums verified | yes |
| 3DS Virtual Console (`sav.dat`) | plain cartridge RAM | yes (Yellow) |
| RetroArch rzip, v1 deflate, v2 Zstandard | libretro-common `streams/rzip_stream.c` | no |
| Goomba, Goomba Color, several games per file | goombasav `goombasav.h`, minilzo | no |
| mGBA state, in RetroArch's `RASTATE` | mGBA `serialize.h`, RetroArch `task_save.c` | yes |
| mGBA PNG | mGBA `serialize.c`, chunks gbAs, gbAx | no |
| SameBoy | SameBoy `BESS.md` | no |
| Gambatte | gambatte `statesaver.cpp` | yes: 12 Gambatte-Speedrun `.gqs` states of Red, live memory |
| BGB | not documented; name, size, data | layout and embedded save yes, live memory no |
| VBA (.sgm) | VBA-M `gb.cpp` | embedded save yes, live memory no |
| Delta | writes plain cartridge RAM | no |

Not read: 7z and RAR (unpack first), GBoy `.ggz`, GameShark files.

- Languages: English, French, German, Italian and Spanish share one layout. Japanese (Gen 1, Gold/Silver, Crystal) and Korean (Gold/Silver) use the offsets of PKHeX `SAV1Offsets.cs`, `SAV2Offsets.cs`. Japanese Crystal was read from real files; the others only from made-up ones. Korean names are not shown. In a savestate of a Japanese or Korean game the save inside it is used.
- Checks: the game's own checksum, plus party, names, clock and Pokedex must make sense. Gen 2: if the main copy fails, the backup copy is used and the summary says so (not Korean). A savestate's live memory is used first; Gen 2 memory only at a known place, since it looks just like a damaged save.
- Savestates that are not compressed have no checksum of any kind, so a flipped bit in one cannot be noticed. Gen 1's own checksum has 8 bits.
- ROM hacks that keep the original layout pass as the original game.
- A save cannot tell (Gen 2): fruit trees, weekly and daily things, shops and prizes, the 19 S.S. Aqua trainers (they battle again on every trip), most rival battles and Red. Those stay unticked.
- Gen 1: beating a Gym Leader marks the whole gym in the save. Items hidden at the start (Silph Scope, Lift Key) and the S.S. Anne rival need a second condition (`need` in saves.json). The Elite Four comes from the Hall of Fame.
- By value (`is` in saves.json): the Red and Blue starter, and Crystal's rematches. Crystal counts each phone trainer's won battles (`w<Name>FightCount`); a count of n proves teams 2 to n. The last team leaves no trace, Gold and Silver keep no count at all: those are ticked by hand, and Replace keeps them.
- Saved position and Gen 2 roamers appear on the map ("Save position" in the options hides them).

## The way in
"Show on map" and the subtitle use the outdoor door the player came in by. It is carried from map to map (`from` in `app.js`), kept in each history entry, and dropped when a map is opened from the list or a link. A map with its own doors to the outside goes by those. The four maps shared by every Pokemon Center (Center 2F, Trade Center, Colosseum, Time Capsule) have no place without it: the button is hidden and the subtitle says "In every Pokemon Center". Other maps with several entrances then use the nearest one.

## Rows of choices
Time of day, rod, swarm or not, and headbutt tree share one component (`variants()` in `app.js`). An option without data is left out; if all options hold the same data it is shown once without a row. The choice is stored in `options.v` and holds on every map. Before the first choice the time row follows the clock (morning 4 to 10, day 10 to 18, night).

## Map edge markers
On the crossing with the shortest walk between the doors of the two maps, then the widest; only tiles the player can reach, on both sides. Plain "reachable" is not enough: some cliff tops are walkable. Where the border is fenced off along its whole length, the note names the gate house (or Ilex Forest) the player goes through and the mark sits where the road meets the border (`gate_way()`). `tests/edges_check.py` checks both kinds, the noted ones by walking with and without the named map.

## Trainer Fly tiles (Red, Blue, Yellow)
A tile counts when a trainer sees it although he was off screen one step earlier (4 tiles away, 5 for one who faces left; one who faces down never sees that far), the player can reach the tile and the one before it, nobody stands there, and Fly or Dig works on the map. If another trainer also sees the way, the entry says which. Trainers with a sight of 4 that fail are listed with the reason in `build_report.json` (`fly_no`). Each tile was played in an emulator: `tests/fly_proof.py`.

## Headbutt (Gold, Silver, Crystal)
`GetTreeScore`: x and y count from the border, 4 tiles outside the map; `((xy + x + y) / 5) % 10` minus the last digit of the Trainer ID. 0 rare, 1 to 4 good, 5 to 9 bad. Only trees the player can stand next to are marked, only on maps with a table.

## Zoom
Both maps rest only on whole steps, counted in canvas pixels per map pixel: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Anything between is a gesture or an animation, with one exception: the Fit button shows the map at exactly the scale where it fits (`View.fitted`), kept while panning and resizing; the next zoom goes back to whole steps. On screens with a pixel ratio of 2 or more one canvas pixel is 2x2 screen pixels (`density()`), or 1x1 with "Use retina resolution" (`opts.hd`). `realRatio()` and `pageZoom()` allow for Safari's page zoom on iPhones. `tests/zoom.js` checks it.

## Everything on the overworld
The stack button (`#allBtn`, `opts.all`) draws each visible map's own overlay on the overworld (`drawAll()`), 2.3.0's shops, trades, healers, overworld Pokemon and missable marks included. Under 7 px a tile everything is a dot, exits too: nothing is hidden by zoom while it is on. With a mouse `thingAt()` names what is under it; a tap or click opens the place.

## Target focus
`drawFocus()` is shared by both canvases and runs after all overlays: a ring with the two `--drop` shadow layers and a neutral black vignette around the target (clear center, .32 at 18% of the gradient, .46 from 50%; reach 75% of the farthest corner). 175 ms in, 1500 ms hold, 600 ms out, starting with the camera flight. Reduced motion keeps the ring still. Nothing is drawn or scheduled once it is over.

## Wide layout
From 1100 px wide, 560 px high and landscape: map left, data right. The media query is in `app.css` and as `wide` in `app.js`; keep them the same.

## Colors
- GBC: day palettes, with each map's fixed time of day and Crystal's special tilesets. Caves that need Flash use the colors Flash gives.
- GS on DMG and SGB: gray, green, and the SGB palette the game picks. Crystal only runs on a GBC, so its other modes are off.

## Layout
- Kanto's own connections disagree by one block between Celadon City and Route 7, so that one join is one block (32 px) off. Nothing overlaps.
- Dashed boxes are outdoor maps with no direct connection, placed near their entrance: Ruins of Alph, National Park, Olivine Port, Vermilion Port, Mt Moon Square, Tin Tower Roof, Battle Tower Outside (Crystal).
- Left out, with the reason per map from `tests/unreachable2.py`: 13 of 368 in GS, 16 of 388 in Crystal. They are unused beta maps and Crystal's Japan-only mobile rooms.

## Roamers
16 routes. A move picks a neighbour, or 1 time in 8n (n neighbours) any of the 16. A walk (not a jump) never picks `wRoamMons_LastMap`, the map the player was on 2 maps ago; the hint says so. The hint gives 1 in 8n for the tapped route. That is the base chance: when the route from 2 maps ago is one of the neighbours, the game rolls again and a jump gets likelier (certain on Route 39, which has one neighbour). A jump never lands on the map the player is on. Checked row by row against `data/wild/roammon_maps.asm`.

## Mascot
Drawn by Wendy. Source `../mascot/`; `mascot-4x.png`, `title-20x.png` (the title in the games' text font), `icon-180d.png` (home screen), `embed-256.png` (link preview), `favicon-16.png` and `favicon-32.png` are copied unchanged from `../releases/live`.

The roamer button's Suicune sprite (HGSS party icon, two frames, 4 times larger) is `suicune-icon-4x.png` and `suicune-icon-2-4x.png`, also copied unchanged.

## Tests
Save import. No real save is shipped; the ones used are listed by URL in `../saves_ref/web/SOURCES.md`.

    node tests/sav.js                             # every format: good, cut, damaged, another game's; 3 minutes, or one of red gold crystal yellow ... rest
    python3 -I tests/sav_check.py FILE_OR_FOLDER  # a separate decoder against sav.js; prints no names
    python3 -I tests/gqs_check.py FILES.gqs       # the same for Gambatte states of Red, in story order
    tests/run.sh import.js webkit phone gen1      # in the browser
    node tests/spot.js webkit                     # pictures of the "Saved here" marker on the region
    node tests/status.js webkit gen1              # ticks everything in every game; must give N/N

Before publishing: `python3 -I tests/release_check.py` (checksums, version, links, icons, leftovers, `tests/last_run.txt`, nothing private).

Everything else:

How much to run: "Test budget" in `../AGENTS.md`. WebKit in a container without a graphics card needs `EGL_PLATFORM=surfaceless`, `LIBGL_DRIVERS_PATH` and `__EGL_VENDOR_LIBRARY_DIRS` with a json that names `libEGL_mesa.so.0`.

Browser tests need Playwright on NODE_PATH. Run them one at a time: two WebKits at once can take the machine down. Set `ulimit -c 0` first, a crashed browser leaves a dump of up to 5 GB.

    python3 tests/parity2.py                      # Gen 2 data against the asm text, separate parser
    python3 tests/more_check.py                   # shops, prizes, trades, rematches, healers, evidence against the asm text
    python3 tests/evidence.py                     # writes notes/evidence-2.3.0.md
    node tests/versions.js webkit phone           # all six games against the data files; button row; stored choices of older versions
    node tests/more.js webkit phone gen2          # shops, trades, marks, teams, two games' ticks, rematch import
    node tests/ported.js webkit phone gen2        # what came from the live hotfixes 2.2.36 to 2.2.52
    node tests/front.js webkit phone              # import from the front page
    node tests/all.js webkit phone gen1           # everything on the overworld
    node tests/zoom.js webkit phone gen1 3 hd      # whole zoom steps; pixel ratio, hd = retina option on
    python3 tests/gen1_regress.py                 # Gen 1 data against regionmap v1.1.0; lists moved edges
    python3 tests/unreachable2.py; python3 tests/unreachable.py
    python3 tests/edges_check.py; python3 tests/fly_reach.py
    python3 tests/fly_proof.py red|yellow SYM DIR    # needs pyboy and the .sym of a built decomp
    python3 tests/headbutt_rom.py tests/headbutt_rom.json     # needs pyboy; the game's own routine for every tree
    tests/run.sh headbutt.js webkit phone            # the site against that file
    tests/run.sh tracker.js webkit phone gen1        # engine, phone|desktop, gen1|gen2
    tests/run.sh wide.js webkit gen1
    tests/run.sh entrance.js webkit phone gen2
    node tests/toc.js webkit phone gen1              # every map; a few minutes
    node tests/edges.js gold '[["Route 8","E"]]' OUT   # picture of a join; crop.js and shoot.js take screenshots
    node tests/pixels2.js gold DIR; python3 tests/pixels2.py gs DIR     # also c
    tests/run.sh reach.js red|yellow|gold|crystal chromium      # clicks every marker
    tests/run.sh gen2.js webkit phone gold a      # engine, phone|desktop, gold|silver|crystal, half a|b
    node tests/history.js webkit phone             # browser back; engine, phone|desktop; takes a few minutes
    tests/run.sh roam.js|roambtn.js|phone.js|desktop.js|menu.js|trainer.js webkit
    tests/run.sh size.js gen1/index.html|gen2/index.html

`parity.py` and `dump.js` are the v1.1.0 Gen 1 comparisons and have not been adapted to the new folders; `gen1_regress.py` covers that.
