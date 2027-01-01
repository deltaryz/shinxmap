# shinxmap 2.19.97

Interactive map reference for Pokemon Red, Green, Blue, Yellow, Gold, Silver and Crystal (Japanese and US), with a page for FireRed and LeafGreen that is not linked yet. A static site: plain HTML, CSS and JavaScript, no framework, no build step for the page, no external requests, no ROM. Publish `site/` as it is.

- Rules for working here, design rules and the test budget: `../AGENTS.md`.
- Data formats, storage keys and the game rules behind each mark: `notes/details.md`. How the map is drawn and the traps of the browsers: `notes/drawing.md`. FireRed and LeafGreen: `notes/frlg.md`. What was tried or replaced: `notes/history.md`.
- Every correctness check, every error found and its fix, what each test guards, what is not checked: `notes/checks.md`. New checks and errors go in there too.
- What the ROM audit found and what it left to decide: `notes/audit-2.4.34.md`. The second one, against running ROMs, saves and guides: `notes/audit-2.md`; its sources: `notes/sources.md`.
- Every event with its map, text and flag: `notes/events.md`. Their signs, and those of locks, obstacles and services, on real maps: `notes/mechanics_png/`.
- What each shop, trade and missable mark rests on: `notes/evidence-2.3.0.md`.

## Files

| Path | What it is |
|---|---|
| `site/index.html` | front page: pick a game or a save file |
| `site/gen1/`, `site/gen2/` | one page per generation: `index.html`, `data/*.json`, their gzip copies `*.json.gz` (what the page loads; the plain ones are the fallback) and `textfont.png` (the game's letters, made by `title_font.py`) |
| `site/gen3/frlg/` | FireRed and LeafGreen with a button for each, all maps with their exits, moving tiles and the second state of 44 maps and nothing else yet, on no menu and not in the offline store: `index.html`, `frlg.js` (what differs from the shared scripts) and `data/frlg.json` (`frlg_build.py`) |
| `site/gen1/data/tips.json`, `site/gen2/data/tips.json` | one line on every item and move, for the tooltip. Loaded when a mouse or the Tab key is first used, or a finger while "Show descriptive tooltips" is on |
| `site/gen1/data/rg.json`, `bj.json`, `yj.json`, `site/gen2/data/gsj.json`, `cj.json`, `site/shared/jp.json` | the Japanese games: only what differs from `rb.json`, `y.json`, `gs.json`, `c.json`, `saves.json`, `comp.json` and `tips.json`. Written by `jp.py`, put together by `change()` in `data.js` |
| `site/gen1/data/spr-rb.json`, `spr-rg.json`, `spr-y.json`, `site/gen2/data/spr-g.json`, `spr-s.json`, `spr-c.json` | the front pictures of the Pokemon and their colors in battle, one file per set. Only that of the open game is loaded. Written by `sprites_build.py` |
| `site/gen2/data/ani-c.json` | the other frames of Crystal's pictures and their times, for row hover or sprite tap. Loaded in idle time with a mouse, otherwise on first interaction. Written by `anim_mon.py` |
| `site/gen1/data/mon.json`, `site/gen2/data/mon.json`, `site/gen1/textfont-jp.png`, `site/gen2/textfont-jp.png` | what the image of a save needs: types, moves, items, growth, gender, shiny colors, egg and Unown; the kana of the Japanese games. Loaded with the first such image. Written by `report_build.py` |
| `site/gen1/data/names-rb.json`, `names-y.json`, `site/gen2/data/names-gs.json`, `names-c.json`, `site/gen3/frlg/data/names-frlg.json` | where the names of exits stand on the overworld, worked out beforehand. Written by `names_build.js` with the page's own code |
| `site/shared/types.png` | the icons of the types in the image of a save, from Emerald |
| `site/shared/app.css` | the style of all three pages, one section per part of the page |
| `site/shared/*.js` | the page script, see below |
| `site/sw.js` | the service worker: offline use and updates. Written by `pwa.py` from `sw.template.js` |
| `site/manifest.json`, `site/screenshots/` | what an installed app looks like |
| `*.py` | read the ROMs and decompilations, write the JSON |
| `build_report.json`, `saves_report.json` | what the build found, left out and why |
| `SHA256SUMS` | checksums of `site/` |
| `tests/` | browser tests (Playwright) and data checks (Python) |

The page script is fifteen plain files that share one global scope and load in this order:

| File | Part |
|---|---|
| `store.js` | localStorage: options, checked keys, what a map counts |
| `data.js` | the data of one game, names |
| `view.js` | map pixels, zoom steps, `View` (one canvas you can pan and zoom) |
| `anim.js` | the tiles that move, as in the games |
| `draw.js` | everything drawn over the pixels, and where the names on a map go |
| `sprites.js` | the pictures of the Pokemon, beside their names in the text, in the completion pane and in the exported image |
| `info.js` | the data of an open map as HTML |
| `mech.js` | locks, events, obstacles, services, prerequisites: on the map and as HTML |
| `nav.js` | open and close a map, list of maps, browser history |
| `options.js` | options, backups, the five numbers |
| `import.js` | the import dialog |
| `export.js` | "Export PNG" on an open map |
| `report.js` | "Export PNG" in the completion pane: team and boxes of the imported save as an image |
| `comp.js` | the completion pane |
| `main.js` | ticking, the tooltip, buttons on top, resizing, start |

`balls.js` (chances of a catch and their rows, "Show per-ball catch rates") is loaded only when that option is on, with `balls.json` and `balls.png`: `askBalls()` in `info.js`. As the option is on by default they are part of the first load: the page's head asks for them, `setVersion()` waits for them. `moves.js` (the animation of Crystal's pictures under a mouse) comes with `ani-c.json`: `askMoves()` in `sprites.js`; with "Continuous sprite animations" on, without waiting for a mouse or a tap.

`gen3/frlg/frlg.js` loads before `main.js`, on its own page only. `sav.js` and `fzstd.js` load with the first save file, `pass.js` hands a file from the front page to a game page, `pwa.js` registers `sw.js` and picks the moment a new version takes over (all three pages).

## From the ROM to the page
`build.py` (Gen 1) and `gsc_export.py` (Gen 2) write one JSON per pair of games: `rb`, `y`, `gs`, `c`. `only(file, game)` in `data.js` makes the data of one game from it, and nothing after that asks for a version. `save_build.py` writes `shared/saves.json`, the table between save bytes and checked keys. `comp_build.py` writes `shared/comp.json`: species per game, on its maps, within reach of one save, by trading, the choices among them, how those on no map are had, HMs, key items and story items. `rules.py`, used by all of them, holds the choices (also which stones a save gets only once), what shows that something was missed, and what needs an event or a second cartridge.

The Japanese games go through the same code: `jp.py` gives it their disassemblies and ROMs in place of the US ones and stores the differences to the US files; `jp2.py` is its Gen 2 part. `crystal_sym.py` makes the symbol file of the Japanese Crystal, which has no disassembly. `notes/details.md`, "Japanese games".

### Inputs for a data build
None of these are in git (`../.gitignore`). They go in the repo root, the folder above this one, except `sym/`:

- `pokemon_red.gb`, `pokemon_blue.gb`, `pokemon_yellow.gb`; `gsc/pokemon_gold.gbc`, `gsc/pokemon_silver.gbc`, `gsc/pokemon_crystal.gbc` (1.0)
- pret disassemblies: `pokered/`, `pokeyellow/`, `gsc/pokegold/`, `gsc/pokecrystal/`; the same Gen 1 ones once more, complete, in `gsc/gen1/pokered/` and `gsc/gen1/pokeyellow/`
- `jp_src/`: `pokegreen/`, `pokeblue/`, `pokeyellow-jp/`, `pokesilver/` (Narishma's disassemblies, commits in `COMMITS.txt`), `pokesilver-symbols/` and `roms/`, the Japanese ROMs. Read as text and bytes, never part of the site
- `pokered_ref/`: `item_constants.asm`, `map_constants.asm`, `move_constants.asm`, `pokemon_constants.asm` and `tileset_constants.asm` from pokered's `constants/`
- `shinxmap/sym/`: `red`, `yellow`, `gold`, `silver` and `crystal` `.sym.gz`, the gzipped symbol files of those disassemblies; `crystal-jp.sym.gz` from `crystal_sym.py`

`../old-renderer/` is in git: the build imports its ROM reader and takes the fonts from it.

### Commands

    python3 build.py --no-fonts     # data only
    python3 build.py                # also subsets the fonts (needs fonttools, brotli)
    python3 sprites_build.py        # only the pictures of the Pokemon (`spr-*.json`), from the ROMs, each compared with the disassembly. `check` only compares, `sheet FOLDER` draws them
    python3 gaps_sync.py EXPORT.json   # before every preview: what delta submitted in the gap editor into `sprite_holes.json`, the `spr-*.json` and `ani-c.json` concerned, `sw.js`, `SHA256SUMS`; prints what changed and what was left out. Half a minute; stops before it writes anything. `check` only compares. The export: `curl -fo EXPORT.json https://wendy.monster/game/gaptool/export`
    python3 anim_mon.py             # only `ani-c.json`, the animated pictures of Crystal, from both ROMs and `anim_times.json`; after changes to `sprite_holes.json`. `check` only compares, `list` prints lengths, `gaps FOLDER` and `pick FOLDER NUMBERS`: white areas in the frames
    python3 report_build.py         # only `mon.json` and `textfont-jp.png`, from the ROMs, the tables compared in all 13 games. `check` only compares
    python3 type_icons.py FOLDER     # only `site/shared/types.png`, from `graphics/types` of pret/pokeemerald
    python3 ball_icons.py           # only `site/shared/balls.png`, the balls beside the catch rates
    python3 balls_build.py          # only `site/shared/balls.json` for the catch rates, from the ROMs: base HP, Heavy Ball, how often each level comes. After changes to wild tables; after it `pwa.py`. `check` only compares
    python3 anim.py                 # only the moving tiles (`an` in the map files), from the ROMs: seconds. `check` only compares
    python3 interiors.py            # only the places of the interiors on the overworld, after a change in its tables: seconds, no ROM needed. `check` only compares
    python3 interiors.py export problem.json; python3 solve_interiors.py problem.json best.json; python3 interiors.py use best.json
                                    # packs the interiors without a frame anew (minutes, 8 processes, needs gcc), only after a change of the framed blocks or the rules
    python3 tests/interiors_report.py [FOLDER]      # how long their lines are, before and after, and pictures
    python3 mechanics.py            # only locks, events, obstacles, services, prerequisites, after a change of its lists: seconds; save_build.py after it. `check` only compares, `list` prints them, `events` writes notes/events.md
    python3 save_build.py           # after build.py
    python3 comp_build.py           # after save_build.py
    python3 tips.py                 # last: the tooltips and notes/tooltips.md; exit 1 when a name has no line. `check` only compares
    python3 jp.py                   # after all of these: the Japanese games. `check` compares every table with the bytes of the seven ROMs (`jp_check.py`, `jp2_check.py`) and the files with a new build; `revs`: what the earlier revisions show differently. Some minutes each
    python3 frlg_build.py ROM POKEFIRERED SEVII site/gen3/frlg/data/frlg.json      # FireRed and LeafGreen, from FireRed (USA) 1.0, the whole of pokefirered and the places of the Sevii groups: 15 seconds. `check` behind it only compares, `report` lists what is left out and why
                                    # which maps and their names: `frlg_maps.py`; exits: `frlg_exits.py`; maps with two states: `frlg_states.py`, `python3 frlg_states.py POKEFIRERED` lists them; places of the interiors: `frlg_place.py`, `frlg_mirror.py`, `frlg_places.json`
    python3 frlg_mirror.py best.json; python3 frlg_place.py use best.json      # Kanto's interiors anew, as near to their places on the Gen 1 page as they fit, after a change of maps or of the large blocks in `frlg_place.py`: 6 minutes, 5 processes. `frlg_mirror.py report` compares them with that page
    python3 frlg_place.py export problem.json; python3 solve_interiors.py problem.json best.json; python3 frlg_place.py use best.json
                                    # packs those of the Sevii Islands anew (4 minutes, 8 processes), after a change of maps, exits or frames. After either: frlg_build.py, then names_build.js. `frlg_place.py check` only compares
    NODE_PATH=../.tools/canvas/node_modules node names_build.js      # after any change to maps, names, fonts or the arranging in draw.js: the names of the overworld, about 25 minutes, needs @napi-rs/canvas. Then pack.py
    python3 pack.py                 # the .gz copies again, after a change by hand to a JSON file; the scripts above write their own
    python3 pack.py check           # fails when a .gz is not its JSON

## What the browser stores
`shinxmap.v1.options`, `shinxmap.v1.save.<game>`, `shinxmap.v1.at.<game>`, `shinxmap.v1.undo`, `shinxmap.v1.report.<game>` (team, boxes and numbers of the last imported save, for its image), `shinxmap.v1.report.undo` (the one before), `shinxmap.tips` (numbers of the trainer tips already shown on the front page), `kanto.ver`, `kanto.region` (`us` or `jp`, used last), `kanto.pal`, `gen2.ver`, `gen2.region`, `gen2.pal`. `<game>` is `red`, `blue`, `yellow` for the US games, `red-jp`, `green`, `blue-jp`, `yellow-jp`, `gold-jp`, `silver-jp` for the Japanese ones. Never rename a storage key or renumber a checked key: people's progress and backups depend on them.

## Tests
How much to run: "Test budget" in `../AGENTS.md`. Playwright has to be on NODE_PATH.

    node tests/suite.js release           # every feature once, WebKit phone, plus the desktop page load
    node tests/suite.js tracker more      # only these; replaces their lines in last_run.txt
    node tests/suite.js full              # both engines, both sizes, both generations
    node tests/same.js webkit phone OLD_SITE      # two builds look and read the same
    node tests/render.js webkit phone gen2        # where the time goes when a map is drawn (SITE=folder for another build)
    node tests/pan.js webkit phone gen2           # what a drag costs per frame, the glide after a flick, chunk memory (SITE=folder for another build)
    node tests/zoomcost.js webkit phone gen2      # zooming: every frame moves, the next step is ready beforehand, right picture at the end (add all: with everything shown)
    node tests/changecost.js webkit phone gen2    # changing maps: lean layout, the ring is drawn over a stored picture, finished tiles survive opening a map (add all: with everything shown)
    node tests/menucost.js webkit phone gen2    # menus: the list keeps its buttons, a map's data rewritten in part equals a page written whole, the pane closes at once
    node tests/anim.js webkit phone gen2  # moving tiles: tables, pixels, page. `node tests/anim.js data`: only the tables, no browser
    node tests/gb.js check                # the recording anim_rom.json.gz against the ROMs' own code (`write` renews it)
    node tests/animperf.js webkit phone gen2      # what moving tiles cost at rest, panning and pinching (SITE=folder for another build)
    node tests/sameexport.js chromium OLD_SITE    # the exported images of two builds have the same pixels
    node tests/sav.js                     # every save format, good and damaged; 3 minutes
    node tests/fossils.js                 # the Pokemon from the fossils after an import, half a minute; `page` adds the summary and the rows on the page (jsdom on NODE_PATH)
    python3 tests/emu/fossils.py red      # the same in the running game; also blue, yellow (PyBoy)
    node tests/report.js                  # the image of a save, 13 games, made-up saves, good and damaged: what is read, kept and drawn. With @napi-rs/canvas on NODE_PATH also its layout, 1 minute; `draw FOLDER [GAME ...]` writes examples. No browser
    node tests/rods.js                    # how often the rods bite, in the code of the Gen 1 ROMs, against page and image. No browser, needs the ROMs
    node tests/mechanics.js               # locks, events, obstacles, services, prerequisites on every map of all twelve games, their ticks, totals and saves. No browser (tests/page.js)
    python3 tests/mechanics_check.py      # their places and flags against the six ROMs; no script clears the flag of an event again
    node tests/complete.js                # 100% in every number one save can fill, with every way to choose, events included, by hand and from a save; Seen and Caught with the traded species too. No browser
    python3 tests/signs.py                # their signs on real maps into notes/mechanics_png/. No browser, needs matplotlib and fonttools
    python3 tests/audit/gen1.py           # every value of Red, Blue and Yellow against the three ROMs, exit 1 when one differs (add all: every line)
    python3 tests/audit/gen2.py           # the same for Gold, Silver and Crystal, `gold-jp` and `silver-jp`; one game: `gold-jp`
    python3 tests/full_reach.py           # the most one save can have, per game and for every way to choose, worked out from the decompilations
    node tests/fate.js webkit phone gen1  # choices, blocked and missed things, every way to choose gives N/N (add shots: screenshots)
    node tests/comp.js webkit phone gen1  # the completion pane. `node tests/comp.js node`: only the headings of a species and where their buttons lead, all 13 games, no browser, seconds (add print: three species in Red and Crystal)
    node tests/missed.js webkit phone gen1  # Missed in the completion pane, all games (add shots: screenshots). `node tests/missed.js node gen1`: without a browser, needs jsdom 22 on NODE_PATH (tests/dom.js), some minutes
    node tests/trade.js webkit phone gen1 # Trade required, Unobtainable, Merge in the pane, all games (add shots: screenshots). `trade.js node`: the counts of every pair, three and four games, plain Node; `trade.js dom gen1`: the pane without a browser, needs jsdom 22 on NODE_PATH
    python3 tests/carry.py OLD_SITE       # a full save of an older version stays full, no key lost or counted twice
    node tests/region.js webkit phone     # Japanese and US games: the bubble, progress, saves, backups and links apart, in both generations; also desktop, chromium
    node tests/tips.js chromium desktop   # tooltips: a line for every name in all twelve games, place, clicks, Tab; phone: nothing on touch with the option off
    node tests/options.js webkit phone    # the options of all games: headings and their order, the tooltips of the switches under a finger, a mouse, Tab; pictures in tests/shots/options_menu_*. Also chromium, desktop; `node`: without a browser
    node tests/taps.js webkit phone gen1  # "Show descriptive tooltips": first and second tap in the text of a map, at 375 and 500 px (add shots: pictures at 500 px in tests/shots/); also gen2, desktop. `taps.js node`: every button on every map of all games, jsdom on NODE_PATH, some minutes
    node tests/taps_map.js webkit phone gen1  # the same on the picture of an open map; also gen2, firered, desktop. `taps_map.js node GAME`: every thing and exit of every map. OLD=folder of 2.19.56: with the option off every tap as there, picture and text
    node tests/balls.js webkit phone      # catch rates per ball: option on and off, columns, one line, row heights, pictures in tests/shots/; also desktop, chromium. `balls.js worst webkit`: the longest rows, made up and real, in every size, with pictures
    node tests/balls.js node [OLD_SITE]   # the same chances against brute force and the code of the ROMs, no browser, some minutes; OLD_SITE: with the option off every page is byte for byte the same
    node tests/loop.js webkit phone       # "Continuous sprite animations": all in sight play, each frame when due, round after round; scrolling, closed, hidden, reduced motion, remembered. Also chromium, desktop; `node`: without a browser, jsdom on NODE_PATH
    node tests/moves.js webkit            # Crystal's animated pictures under a real mouse, some 40 seconds; also chromium, crystal-jp. `moves.js node`: without a browser, every frame against the ROM, needs jsdom and @napi-rs/canvas on NODE_PATH
    python3 tests/gaps.py EXPORT.json     # gaps_sync.py on a copy of the tree: twice, made-up masks as the page draws them (gaps_page.js), an older export, damaged ones, a write that fails. Five minutes, no browser; jsdom and @napi-rs/canvas on NODE_PATH
    node tests/pane_pics.js webkit phone gen2   # the pictures in the completion pane: one real pixel each, only near the window, no row jumps, opening; also desktop, chromium, gen1. `node` instead: all 13 games and the row heights, jsdom and @napi-rs/canvas on NODE_PATH
    python3 tests/emu/picanim.py check 4  # their frames and times in the running game, all 251, the Unown and the Egg; some minutes. `write` renews `anim_times.json`
    node tests/balls_first.js webkit phone   # its files as part of the first load: a direct link, files late or missing, the switch; rows do not jump. also desktop, chromium; `node` instead of a browser: jsdom on NODE_PATH
    node tests/dodge.js [GAME [list]]     # names of an open map that would lie under its buttons lie beside them: every exit one can arrive at, dragging, cost. No browser, a minute a game; @napi-rs/canvas on NODE_PATH for the real letters
    node tests/dodge_page.js webkit phone red      # the same on the page, with taps; also desktop, chromium, node; pictures in tests/shots
    node tests/bottom.js [OLD_SITE]       # an open map ends at the lower edge of its window; what the buttons lie over, counted for all games. No browser, some minutes; GAME=red before it: one game
    node tests/balls_dom.js [gen1|gen2]   # its switches and columns on every map without a browser, needs jsdom 22 and @napi-rs/canvas on NODE_PATH
    node tests/audit/labels.js            # what the page says on every map of all six games
    python3 tests/water_reach.py          # fishing, surfing, grass, trees and rocks are on the page exactly where a player gets to a tile for them; open cases are in KEEP
    python3 tests/emu/rods.py gold        # the game's own check for a rod, from every tile in reach, against the page; one game, about a minute
    python3 tests/emu/treetiles.py gold   # the same for Headbutt: the game's own check for a tree, Gen 2; under a minute
    python3 tests/emu/ends.py gold        # every Pokemon that stands on a map: won, lost and run from, then looked for again, against the line on the page; 5 to 10 minutes
    python3 tests/emu/run.py 3 OUT        # the running games (PyBoy) against the page: wild, fishing, trees, trainers, sight, items, shops, gifts, trades, ways; 3 at a time, hours
    ONLY='Route 3$' python3 tests/emu/gen1.py yellow trainers      # one game, one part, some maps; gen2.py for the others
    python3 -I tests/emu/saves.py FOLDER  # saves: what the importer reads equals the box under CONTINUE in the game, and the ticks agree with each other
    python3 -I tests/emu/jp_saves.py      # twelve Gen 1 cartridges (US, and every Japanese revision) save in the game; the importer reads each save in 28 kinds of file against the game's memory. About ten minutes, or one: `"green 1.0"`
    python3 -I tests/emu/jp_saves2.py     # the same for Gold and Silver (US, and both Japanese revisions) and the US Crystal, 7 cartridges; one: `"gold-jp 1.0"`
    python3 -I tests/emu/jp_shared.py red-jp      # Japanese Red and Green: hidden coins and items that share a flag, picked up in the game; also green
    python3 -I tests/ref/veekun.py FOLDER # wild tables against PokeAPI's CSV files; bulba.py: Bulbapedia, serebii.py: Serebii. Differences are questions, not errors
    python3 tests/gen3_rom.py ROM POKEFIRERED HASHES.json      # FireRed and LeafGreen: sizes, warps and neighbors of every map against the ROM, and a hash of its pixels for the next one
    node tests/gen3_pixels.js OVERWORLD.png SAFFRON.png HASHES.json      # what the page draws, every map at every step, against pictures made from the ROM by other programs. No browser, 30 seconds
    python3 tests/gen3_anim.py ROM POKEFIRERED OUT      # its moving tiles: the ROM's own routines run frame by frame, against tileset_anims.c and the page's data; layer types of all blocks; writes OUT.json and OUT.bin for the next one. 40 seconds
    node tests/gen3_anim.js OUT           # what the page draws of them against the ROM's video memory, a step against the whole frame, dummy sprites between the layers, switches. No browser, some minutes; `pixels`, `steps` or `cost` (what a step paints and keeps in memory) behind it: one part
    python3 tests/gen3_states.py ROM POKEFIRERED OUT.json      # maps with two states: runs the scripts of all maps from the ROM's bytes and compares every state a map can have; a hash of the pixels of both for the next one. 10 seconds
    node tests/gen3_states.js OUT.json    # what the page draws of both, there and back, the overworld, exits, lines, storage, what a swap costs. No browser, 15 seconds; `ALT=1` before gen3_anim.js: the moving tiles of the second states
    node tests/gen3_exits.js [REPORT.txt]      # every exit: its way back or the reason it has none, all maps reached from Pallet Town, nothing overlaps, names, list, lines, a tap on each. No browser
    node tests/over.js webkit phone       # a save of the other generation imported on an open page: the right page opens with it
    node tests/arranged.js same webkit phone red      # names of the overworld from the file against the page's own arranging: missing, elsewhere, over each other, every map and step. `cost`: ms a frame before and after; `node GAME RATIO`: without a browser, needs @napi-rs/canvas; 1.1 is a browser at 110%, 1.125 an iPhone at 75%
    node tests/drawcost.js webkit phone red           # where the time of a frame goes, draw() part by part, while dragging and zooming. A report. `node phone red`: without a browser
    node tests/still.js node phone red [OLD_SITE]  # while names come and go only what changes is painted, and it is the same picture. Games of gen 1 and 2
    node tests/tiles.js node phone red     # in a drag and a glide markers and lines come out of tiles, or a picture that stands in for them: the same as painted. Also webkit, and `ipad` for `phone`
    node tests/ipadzoom.js node            # page zoom and narrow windows on an iPad, by measured numbers; a Mac and an iPhone. Also webkit
    node tests/density.js node phone       # an open map always has the screen's full resolution. Also ipad, desktop, webkit
    node tests/ipad.js node gold           # the same on a large screen: no frame paints the whole map, and at rest all tiles are made. Also webkit, then nearly alone on the machine
    node tests/haze.js node phone crystal  # zooming out to where no exit has a name: all fade together, as one picture. Also webkit, chromium, firefox
    node tests/fox.js node desktop crystal # what Firefox gets (pictures instead of canvases, prof.js with GECKO=1) against what all others get: the same pixels, nothing copied from a canvas, nothing left over. Node only
    BEFORE=folder node tests/foxtime.js crystal 3   # in a real Firefox: times of drags and zooms in two builds, memory, the same picture
    node tests/once.js node phone red [OLD_SITE]   # a flight to a known scale (buttons, a jump) places names and things once; the last frame is the picture at rest; what comes in between. A table of the cost, with OLD_SITE before and after. Also webkit, chromium (SLOWER=4), desktop
    node tests/early.js [SITE]            # nothing the browser may call between two scripts reads a variable of a later one. No browser, seconds
    node tests/ripple.js node red         # the loading screen, tilesets ahead of time, a map that opens in pieces. No browser, alone on the machine, or its times mean nothing
    node tests/loops.js                   # colored exits and lines of the open map against the data and the image, all games; `names`: where names stand, taps, the buttons. No browser
    node tests/loops.js taps [OLD_SITE]   # a tap on or beside every exit and thing of all games, against an older build; what lies under the buttons. No browser, some minutes
    node tests/loops.js dots [OLD_SITE]   # the squares of the overworld on a touch screen: 3 px furthest out, growing without a jump; with a mouse as in an older build; the counts behind the names of places. No browser, some minutes
    node tests/loops.js zoom [SITE [GAME]]  # every frame of a zoom by the rules in fades.js: names fade in 160 ms, have one size per zoom step, take its places when it is reached, none is missing or jumps; reduced motion. Alone on the machine, or its times mean nothing. No browser, 1 to 2 minutes a game; `-` as SITE: this one
    node tests/loops.js slide [SITE [GAME]]  # the same rules for names that slide out from under the name of a place: at rest at every step, dragged, under a trembling finger, in a pinch. No browser, a minute
    node tests/loops.js film [SITE [GAME]]  # labelzoom.js, the browser's test of the same, on a stand-in page: a fast and a slow machine. No browser, 1 to 2 minutes a game
    node tests/loops.js glide [SITE [GAME]]  # its drag right after the zooms, let go at 25 speeds, on a clock of its own: the same frames in every run. No browser, some minutes
    node tests/labelzoom.js webkit phone gen1 [cost]  # the same on a real page with real events, a drag and reduced motion too, or what the frames cost; also gen2, gen3/frlg, desktop, chromium
    node tests/loops.js pixels OLD_SITE   # images and pixels against an older build, moving tiles under lines and names; `cost OLD_SITE`: what a frame costs. No browser, needs @napi-rs/canvas on NODE_PATH, some minutes
    node tests/labels.js webkit phone gen1       # the buttons at several sizes, lines, names and layers on and off, taps, moving tiles; also gen2, gen3/frlg, desktop, chromium
    node tests/gen3.js webkit phone       # that page: opens, zooms, moving water, doors, elevator, ferry, search, lines and interiors on and off, the alternate map, offers only what it has, is nowhere on the others; also desktop, chromium
    python3 tests/edges_check.py          # also parity2, more_check, gen1_regress, fly_reach, unreachable, unreachable2
    node tests/pwa_sim.js                 # sw.js and pwa.js with a made-up browser around them; no browser, 15 seconds
    node tests/pwa.js webkit phone        # the site with its server off, hanging, half changed and on a new version; also desktop, chromium
    python3 tests/host_check.py URL       # after publishing: every file arrives as it is. One that does not keeps browsers from storing the version
    python3 -I tests/release_check.py     # last: checksums, version, links, leftovers, nothing private

`tests/emu/` needs `pyboy` 2.9 (`pip install --target ../.tools/pylib pyboy==2.9.0`, or on `PYTHONPATH`) and the inputs of a data build; the first state of each game goes to `../.tools/emu/`. No network.

Each test says at its top what it checks and which arguments it takes. `suite.js` writes `tests/last_run.txt`.

## Release
0. `python3 gaps_sync.py EXPORT.json` with a fresh export.
1. Set the version in `build.py`, `store.js`, this file and `?v=` in the four `index.html`.
2. `python3 pwa.py site VERSION`, again after any later change to a file in `site/`. Run the tests, then write `SHA256SUMS`.
3. Commit on `main`. Wendy publishes and commits `live`.
