# shinxmap: FireRed and LeafGreen

The third page, `site/gen3/frlg/`. On no menu and not in the offline store until delta says so. What is there: all 415 maps a player can be on, their exits, the interiors around the overworld, moving tiles, the second state of 44 maps. Tiles and exits only: no items, people, encounters or story. 

Contents: The two games · How the page replaces shared functions · Order of work · Next step: wild encounters · Data · Exits · Moving tiles · Maps with two states · Sprites between the layers · Places · Checks

## The two games
- **Two games** (2.19.82): every map, block and exit is the same in both; under LEAFGREEN pokefirered has nothing in `data/maps` but the prizes of Celadon City. So there is one file, one set of map objects, one set of looks, and `names-frlg.json` serves both (`readJson` in `frlg.js`). The game shown last is in `shinxmap.v1.ver.frlg`. What will differ goes into `only()`.

## How the page replaces shared functions
The shared scripts are used as they are. All scripts of a page share one global scope, and the shared ones declare their replaceable functions so that a name can be assigned again. `frlg.js` loads last but one, before `main.js`, and puts its own functions in the place of some of theirs, by name. `main.js` then starts the page with whatever the names mean. There is no list of hooks and no test for "is this FireRed" in the shared code.

| Replaced | Why |
|---|---|
| `prepare`, `only` | unpack `frlg.json` into the map objects the others expect: `c`, `n`, `w`, `h`, `pw`, `ph`, `rx`, `ry`, `out`, `m`, and empty lists for all that is not known yet (`bare()`) |
| `SAVES`, `FILE`, `store.get`, `store.set`, `readJson`, `takeFiles` | the two games, one file, where the last game is kept, which files there are not |
| `chunk`, `world` | 16 x 16 blocks of two layers with 16 palettes instead of Game Boy tiles |
| `kindsOf`, `motion`, `tileSheet`, `warming` | what `anim.js` asks about moving tiles |
| `View.prototype.things` | sprites between the layers, then the shared one |
| `linesOf`, `drawInside` | no lines for far ferries, none to a door that is not there now |
| `menuRows`, `show`, `findOnRegion` | the Cable Club, the "Alt" button, the two Saffron Cities |
| `renderInfo`, `layoutPane` | an open map has no text below it and the whole window |
| `readOpts`, `layersTo`, `put`, `renderOpts` | options are shared with the other pages: here what has no data is off, and only what this page shows is written |

Rules for it:
- Keep the older function if you only add: `const rows = menuRows; menuRows = () => { ... rows() ... }`.
- Renamed in `site/shared/`, a function has to be renamed here. Nothing fails at load: the page then uses the Game Boy one. `tests/gen3_pixels.js` and `tests/early.js` find out.
- A shared function that is called while the scripts load, before `frlg.js`, cannot be replaced.
- `inStore()`, `rhythm()`, `flyToMap()` are shared helpers this file uses. Same rule.
- `data-gen="2"`: maps go by name (`c`) as in Gen 2 and towns are marked in the data. Code that means Gold, Silver and Crystal by it has to ask for something else before it runs here.
- Controls without data are in one hidden block at the end of `index.html`; the shared scripts look them up by id and would stop without them.
- Firefox: see the known gap in drawing.md.
- **Buttons:** all four of the overworld and the row of an open map work here as well. `opts.all` stays off, finished tiles know no GBA blocks: `layersTo()` sets `layers` alone.

## Order of work
delta's plan of 2027-01-01 (`shinxmap_frlg_plan.md` in the workspace has the details, it is not in git; `shinxmap_frlg_todo.md` is older). Each step is checked against the ROM before the next one begins, and nothing goes live without delta's go.

1. FireRed and LeafGreen as two games, same maps, separate progress: the toggle is there (2.19.82), progress comes with step 7.
2. Wild encounters. 3. Items, hidden ones included. 4. Trainers and rematches. 5. Shops, prizes, trades, gifts, static Pokemon, the roaming beast, move tutors. 6. Locks and reach. 7. Tracker and completion pane. 8. Save import. 9. Sprites, tooltips, export, offline, a full check in an emulator, the link in the menu.

The data of 2 to 5 can be read from the ROM side by side; the page parts touch the same files and go one at a time. 6 needs 2 to 5, 7 needs 6, 8 needs 7. Left out: weather, unused maps.

## Next step: wild encounters, for both games
Nothing of this is built. By plan step 2: grass, surfing, three rods, Rock Smash, 132 tables a game; the Safari Zone; Altering Cave (9 tables, only 1 without an event); held items.

1. **Extract** in `frlg_build.py`, or better a file of its own beside it (`frlg_wild.py`), from the ROM's `gWildMonHeaders`, with pokefirered (`src/data/wild_encounters.json`, `src/wild_encounter.c`) as the names and the check. Both games: until now only FireRed (USA) 1.0 was read, and that LeafGreen's maps are the same comes from the decompilation. For wild Pokemon a LeafGreen ROM is needed, a question for delta if there is none.
2. **Format**: that of the other pages, so that the shared code can read it: in the file `e: {firered: {kind: tables}, leafgreen: {...}}` for each map, as in `gs.json`, and `m.e` the part of the game on screen (`only()` in `data.js`). Who reads it: `renderInfo()` in `info.js`, `exportSections()` in `export.js`, `waysOf()` in `comp.js`, the count beside a name in `store.js`. Look there before inventing anything. Slot chances of Gen 3 are other ones (grass 20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1; read them from the code, not from here), levels are ranges, the encounter rate is per map.
3. **What differs between the two games** goes into `only(d, game)` in `frlg.js`, today `{...d, game}`. It must not copy the map objects for each game: the pieces, looks and arranged names hang on them. Set `m.e` on the map objects there are, and look for what was worked out from the older one (`G.rows`, the counts). The `looks` of a map share its encounters.
4. **Text**: `renderInfo` and `layoutPane` are replaced here so that an open map has no text. Both have to go, or the shared ones be called, with the pane, the wide layout (`app.css`, `wide` in `nav.js`) and the hidden controls of `index.html` (rods, time of day stays away). `bare()` gives the empty lists for everything else, so the other sections stay away by themselves.
5. **Names and numbers of species**: `DEX` and everything that counts ends at 251. Look for 150, 249 and 251 in `data.js`, `options.js`, `comp.js`, `comp_build.py`, `balls.js`, `sprites.js`. The tracker stays off (`OFF`), so totals can wait for step 7.
6. **Options** that now have data: take them out of `OFF`, add them to `MINE` and to `renderOpts`. `balls` and `tips` need Gen 3 tables of their own; leave them off.
7. **Reach**: a table nobody can use stays away, as in the other games ("Encounters nobody can get"): by tile, not by a list. Until step 6 of the plan there is no flood fill here; the words of `b` have the collision and `frlg_exits.py` knows what a player can walk or surf to.
8. **Checks**: all tables against the ROM's bytes, in a test beside `tests/gen3_rom.py`, then every row on the page against the data (`versions.js` does it for the others), both games, and `gen3_pixels.js`, as nothing in the picture may change.
9. **Also**: the overworld's layers use the dots of things (`opts.all` is off here because finished tiles know no blocks of a GBA). Not needed for wild Pokemon, but for items: `tileStep()` takes the ground from `ground1()`, which goes through the replaced `chunk()`; what then is really missing has to be tried, before another way is built. `nextPictures()` is off here too (`G.between`).

## Data
- **Data** (`frlg_build.py`), numbers little-endian, base64: `tilesets`: `g` tiles, 32 bytes each, two pixels to a byte, the left one in the low half; `m` blocks of 16 x 16 pixels, 8 words each, four tiles of the lower layer, then four of the upper (bits 0-9 tile, 10 and 11 mirrored, 12-15 palette); `p` palettes of 16 colors, 5 bits each for red, green, blue; `l` the layer type of each block, 2 bits, the first in the lowest; `an`, `ag` moving tiles, see below. A map has a pair of tilesets `t`: tiles and blocks from 640 and palettes from 7 on are the second one's. `b`: the map's words as in the ROM, bits 0-9 the block, the others where one can walk; a number instead: the same as that map. `region`: places of the outdoor maps in blocks, `inn`: of the interiors, `frames`: around the houses with several rooms, `size`: of the outdoor part.

## Exits
- **Exits** `m`, as in Gen 1 and 2: `k` kind (`warp`, `lift`, `hole`, `script`, `edge`), `c` its tiles, `d` where to (map, x, y), `dir` of a map edge, `n` a note. `far`: ferries and trips of the story; their lines are drawn only under the mouse, except those of the ferry from Vermilion City.
- **What is an exit** (`frlg_exits.py`): a warp of the game's list that stands on a tile that sets it off and that a player can walk, surf or fall to. Doors several tiles wide are one exit. Every `warp` in the scripts is listed there by hand with its place and goal; the build stops when one is missing. 256 warps stand on tiles that do nothing (the outer tiles of a wide doorway, where one arrives): no mark.
- **Borders closed by a gatehouse** (Saffron City with Routes 5 to 8, Routes 22 and 23): the mark stands beside the gate and names it.
- **Left out** (`OUT` in `frlg_maps.py`, a reason with each): four unfinished Sevii isles, four houses nothing leads to, the Record Corner of Ruby and Sapphire, and the copy of Saffron City the routes border on.

## Moving tiles
- **Moving tiles:** six tilesets name a routine of `src/tileset_anims.c` (`MOVES` in `frlg_build.py`): General (flowers; water, currents and shores of land; shores of sand), Celadon City and Silph Co (fountains), Mt. Ember (steam), Vermilion Gym (doors), Celadon Gym (flowers). `an`: [first tile, tiles, every so many frames, frame of the first copy, [picture of each step]], `ag`: their pictures, 32 bytes a tile, one entry after the other. Frames count from the loading of the map; before the first copy the tiles show their own pictures, and that is the still picture. 92 of the 415 maps move, 61 of them outdoors. The flat ponds of Route 22 and Ruin Valley stand still in the game too.
- **How they are drawn:** `anim.js` as it is; a GBA has the frame rate of a Game Boy. `kindsOf()` makes pieces of a tile, half a block or a block, with both layers in one picture, so nothing in front of the water is ever painted twice. As in Gen 1 and 2 the overworld moves at 1:1 and closer, an open map at every step. `warm()` prepares the tilesets one by one while the overworld lies still.
- **In the code**: anim.js does the work: when a map moves, for how long, what a step paints. Here is only what it asks for: the kinds of moving pieces, where they are, and their pictures. Now and then the game copies the next picture over a few tiles (`an`), counting from the moment a map is loaded; before the first copy the tiles show their own, which is the still picture. A GBA has exactly the frame rate of a Game Boy (HZ). A piece is all of a block, half of it or one tile, both layers at once: what stands in front of the water is part of the water's picture. So nothing is drawn over it later that could flicker.

## Maps with two states
- **Maps with two states** (`frlg_states.py`): 44, each with a button "Alt" ("Show alternate map" to a screen reader) beside the zoom row of the open map. The first is what a new game has, from the scripts that run when a map is loaded; the second everything that lasts and can change, all at once. What only lasts a moment, or happens under one's feet, is in `MOMENTS` there with its reason and has no button. The build stops at a script that sets blocks and stands in neither list. `alt` in the data: `b` pairs of index and word, only the blocks that differ, `t` other tilesets. An exit with `on` is there in that state only, 0 or 1: ten doors in the second, the current of Seafoam Islands B3F in the first.
  - In the ROM 17 of these maps lie in their second state, and a script puts the barrier or the closed door there first: Viridian Mart, Game Corner, Rocket Hideout B1F and B4F, Silph Co 2F to 11F, Victory Road 1F to 3F. Until 2.15.0 the page showed them like that.
  - `twoLooks()` gives a map `looks`; `wear()` puts one of them on: the map's own `t`, `blk` and `m` are then that look's, so everything else sees a map like any other. `changeLook()` drops the pieces of that map and repairs its place on the small pictures of the overworld. `kindsOf()` prepares both looks at once.
  - Kept: `shinxmap.v1.alt.frlg`, {name of the map: 0 or 1}, what the open map last showed; the overworld shows the same. **Save import:** `firstLook(m)` is the one place that decides what a map shows that nobody has used the button on.
  - Trainer Tower 1F to 8F have a third room, for knockout battles, that the page does not show. Seafoam's boulders are hidden by the script of Route 20, the only way there, not by the new game.

## Sprites between the layers
- **Layers, for sprites:** the upper layer of a block covers people and items, but for type 1 (`covered`), where it lies under them (`DrawMetatile()` in `field_camera.c`). On ground of the heights 4, 6, 8, 10, 12, 13 and 14 a sprite is in front of all (`sElevationToPriority`). `G.between`: map id -> list of `{x, y, w, h, px, high}` in pixels of the map; `drawBetween()` draws them under exits, lines and names, less what covers them. Empty so far. Not in it: doors, tall grass and the like, which the game draws as sprites of their own.
- **In the code**: G.between: the id of a map -> its sprites, each drawn over the ones before it. {x, y: its upper left corner in pixels of the map, w, h, px: Uint32Array of canvas colors, 0 where one sees through; high: nothing covers it}. In the game a sprite stands behind the upper layer of a block, but for blocks of the type `covered` (1), whose two layers both lie under it. On ground of the heights 4, 6, 8, 10, 12, 13 and 14, a bridge for one, it stands in front of all: `high`. The map has both layers in one picture, so what covers a sprite is cut out of the sprite. That costs one copy per sprite in the window, and moving tiles under it or in front of it cost what they cost without it. After a change: region.dirty(), local.dirty()

## Places
- **Saffron City:** the routes lead to a part of the city, 48 x 40, that the game keeps as a map of its own. The whole one, 66 x 55, does not fit between them. `cut` says where the part lies in it: the overworld shows the part, opening it the whole. Its exits lie on the overworld where they are in the whole one, three gates just outside the part.
- **Names:** those of the game's region map, `NAMES` in `frlg_maps.py` for the houses it has no name for. Floors, halves of routes and Safari Zone areas stand behind them.
- **Places:** Kanto by its connections. Route 6 and Saffron City disagree by 12 blocks; the city's side is used. All of Kanto stands as on the Gen 1 page (delta, 12-31): FireRed's outdoor maps are those of Red and Blue, 1.2 times as wide and 1 / .9 times as high. Viridian Forest is 10 tiles too wide for the place it has there beside Route 2 and stands north-west of Pewter City, its gates below it (`FOREST`). The four areas of the Safari Zone stand below Route 15, each exit of Center opposite that of its neighbor (`SAFARI`). The Sevii groups were packed by hand (`sevii.json`, not in git) and stand as one square right of Kanto, 14 tiles off its last interior, Pokémon Tower (`SEVII_AT` in `frlg_build.py`, 66 tiles further down since 2.19.47).
- **Interiors:** `frlg_place.py`, on the rules of `interiors.py`. `frlg_places.json` keeps the places; `frlg_place.py check` works them out again and compares.
  - Kanto: every interior has a place that corresponds to its own on the Gen 1 page. In `frlg_place.py` by hand: `INSIDE`, how the maps of a block stand, in the order and direction of Gen 1, and `BIG`, where the large blocks stand. `frlg_mirror.py BEST.json` finds the places of the others around them, as near to those of Gen 1 as they fit. FireRed's houses are larger, so not each can have its own: `frlg_mirror.py report` lists how far off each one is and which neighbors are on another side. `kanto below` in the file: Pokémon Centers whose floors stand below each other. Other blocks of two maps stand side by side in one frame.
  - The Sevii Islands are not in Gen 1: `solve_interiors.py` packs them near their doors, on their own side of column 524 (`BORDER`). Their places in the file count from that column, so they move with it as one piece; `sevii frames` are the maps of their large blocks. When the square moves up or down (`SEVII_AT`), those numbers have to move too.
  - After any move the names of the overworld are arranged anew (`names_build.js`, `names-frlg.json`).
  - The four rooms of the Cable Club belong to every Pokémon Center: no place, no door, a line in the list says so.

## Checks
Commands with their inputs are in `../README.md`, "Tests" (`gen3_*.py`, `gen3_*.js`, `gen3.js`). They need a FireRed (USA) 1.0 ROM, the whole of pokefirered and `sevii.json`, none of which are in git or in the workspace of every worker. `gen3_exits.js`, `early.js`, `loops.js` with `GAME=firered` and `gen3.js` need only the site.
