# shinxmap: details

Reference per topic: data formats, storage keys, game rules behind the marks. Overview: `../README.md`.

## One game at a time (2.4.0)
Six buttons, three per page. Red and Blue share `rb.json`, Gold and Silver `gs.json`; a file is fetched once. `only(file, game)` in `data.js` makes the data of one game from it: own `e` (wild tables), `pm` and `sh` (entries with `v` of the other game are left out), everything heavy shared. Nothing after that asks for a version. `G.game` is the game on screen and the tracked one, `G.key` the file.
Stored: `kanto.ver` and `gen2.ver` hold the game. Up to 2.3.1 they held the file and `options.pick` the game; `lastGame()` still reads that. A page without a stored game of its own goes by `options.pick` too. Changing the version keeps the open map, position, zoom and the section under the top edge. Checked for every map of all six games by `tests/versions.js`.

## Sources
- Gen 1: as in `../regionmap/README.md`, plus `gen1_moves.py` (gym, Elite Four and rival special moves; Yellow's SpecialTrainerMoves) and Yellow's own SGB palettes.
- Gen 2: the ROMs in `../gsc`, with addresses from `sym/*.sym.gz`. The decomps `pokegold` and `pokecrystal` were built and gave the same SHA-1 as the ROMs. Gold and Silver are checked to have the same maps, people and tiles, so one file serves both. Entries that differ carry `v` (Ho-Oh and Lugia's levels, prizes).
- Files: `gsc_rom.py` headers, `gsc_place.py` layout, `gsc_extract.py` names, parties, scripts and wild tables, `gsc_build.py` exits and palettes, `gsc_export.py` JSON.

- Files added in 2.1.0: `gen1_track.py` flags of trainers and items, Trainer Fly tiles; `gsc_track.py` flags; `gsc_week.py` weekday rows; `gen1_reach.py`, `gsc_reach.py` where the player can walk.

## Encounters nobody can get (2.8.1)
delta: "remove anything literally inaccessible". The build leaves out a table of the ROM when the flood fill (`gen1_reach.py`, `gsc_reach.py`) reaches no tile to use it from: fishing needs land with water in front (`fishing()`; nobody fishes while surfing), Rock Smash a rock (`rocks()`), Headbutt a tree next to a tile in reach, on land or on water (`trees()`). In Gen 1 the shore tiles $32 and $48 count as water for a rod, as in `IsNextTileShoreOrWater`. What was left out stands in `build_report.json` under `out_of_reach`, and by hand in `LEFT_OUT` of `tests/audit/common.py`, so the audits notice any other change.

## Shops, trades, Pokemon, missable (2.3.0)
From `gen1_more.py` and `gsc_more.py`, for each map. What each entry rests on: `notes/evidence-2.3.0.md`.
- `sh` shops: `{at, also, t, w, c, v, mi, l:[[name, price, level, note]]}`; `c` coins or points instead of money, `v` one version only, `w` when, `also` more tiles of the same shop (vending machines, the Mt Moon seller by day). Weekday stock stays in `wk`.
- `td` trades: `{x, y, k, want, get, nick, f:[lines], evo}`. Base stats and types are in the top level `st`.
- `cd` `{key: condition}`: time of day, species caught, or what has to be done first. `hw`: until when the healers of a map work. `n` of a weekday row: the same for that row.
- Gen 1 `xt`/`xk` hold what people hand over since 2.4.36 (`GIFTS` in `gen1_more.py`), with the keys the completion pane had before. HMs, key items and the Gym Leaders' TMs have categories of their own in the completion pane, as in Gen 2.
- Map names say Pokémon Center and Pokémon Tower since 2.4.36; links with `pokecenter` still open (`fromHash()` in `nav.js`).
- `pm` Pokemon: `{t: gift|wild|battle, x, y, n, l, k, h, v, sp}`. `battle` is the ghost Marowak: a fight, never caught. `v`: Ho-Oh and Lugia have one entry per version under one key.
- `hl` healer tiles: `mechanics.py` puts them at the head of `sv`. `mi`: key -> `[gone|one, line]`. "Disappears after the battle, win or lose": gone after a loss too; "Disappears when defeated, caught, or player runs": only a loss leaves it there; "Disappears when defeated or caught": a loss leaves it there and so does running, or one cannot run (floor traps, red Gyarados) (`tests/emu/ends.py`). `rp`: keys that come back daily or weekly.
- Marks: yellow triangle with "!" and a throbbing red glow is missable, white diamond with "1" is choose one, without glow, while nothing of the choice is ticked. A struck diamond is blocked by a choice, a red X is missed. On a map the glow is a second canvas (`View.drawGlow()`, `canvas.glow`), painted only when the map is; it throbs by CSS opacity, so a map at rest draws nothing. Checked entries have no glow. Things that only move or reset are not marked.
- Teams: one at a time (`re`; with tracking on, a phone trainer opens on the first battle not ticked), chosen in the row above. `th` is the heading of the first one when each has its own. Phone rematches are matched by trainer name: for Parry and some others the first battle is not number 1 in the game's list.
- One battle on several tiles (same key, same teams, no sight line) is one entry of `m.tr` with one number; the other tiles are in its `also`, `stands(m)` gives all of them (`prepare()` in `data.js`). The data files keep a line per tile. Twins stay two: two people, with a team in an order of their own.
- What winning a battle brings belongs to the trainer (delta): `REWARDS` in `data.js` lists the keys, read from the scripts of the games; `prepare()` puts the trainer in `by` of the gift. Under the name in the text and the export, orange on the map, not in the sections for gifts. Keys, ticks and totals are as before. Out: the Nuggets on Routes 24 and 25 (given before that battle), Clair's TM24 (Dragon's Den first), gifts after a phone call, and what somebody else gives later.

## Locks, events, obstacles, services, prerequisites
All lists are written by hand in `mechanics.py`, which works on the finished map files; the format stands at its top. `tests/mechanics_check.py` finds each door, guard, boulder, rock and service again in the ROMs, and each flag where the game sets it.
- A lock opens one place that could not be walked through. An event makes something else appear, change or become available. A flag is never in both lists (`make()` stops). An event without a lasting flag is not listed.
- A door that takes an item has the key of that item, so both are one tick. The flags of the open doors prove the item in an import (`or` in saves.json).
- `alt` `{key: [[keys]]}`: a lock or event that is also ticked when all keys of one group are (a gate of the Cinnabar quiz and its trainer, a badge guard and the Gym Leader, the five Kimono Girls). Its checkbox is then on and cannot be cleared by itself. Worked out in `altOn()`, nothing of it is stored.
- `no` in saves.json: flags that are on from the start of the game and cleared by the event (Bill, Misty, Blue).
- New keys: flags no other thing had, and `x:<MAP>:lock:<WHAT>`, `x:<MAP>:event:<WHAT>`. No older key changed.
- Events count on the maps, in the menu and as a category of the completion pane; in both modes, all can be reached with one save. Locks count nowhere (delta).
- Without a checkbox: the doors and switches of the Pokémon Mansion and of the Goldenrod Underground switch room (they open and shut again), and all obstacles (they are back after leaving the map).
- An event that can be lost for good is removed, unless something else that counts is lost with it (delta): then it has the missable mark, `miss=` in `mechanics.py`. The only one is Kenya's mail on Route 31, see `notes/events.md`; TM50 and the HP Up go with it and have the same mark (`lost()`). Events that shut each other out would count once, like the starters (`ch`, `rules.py`); there are none.
- An event on the tile of a trainer, Pokémon or gift has no sign of its own; the text leads there.

## App: offline and updates
`site/sw.js` is written by `pwa.py SITE_DIR VERSION` from `sw.template.js`: the version and the SHA-256 of every file. `shared/pwa.js` registers it and decides when a new version takes over.
- Store: one cache per version, `shinxmap <root> <version> <build>`; build = checksum of the list, so a change under the same number is a new version too. It is filled past the HTTP cache and used only when every file has the right checksum. Files that did not change are copied from the version before; a download that broke off goes on where it was. Of each JSON only the copy this browser asks for (`.gz` or plain). Not stored: screenshots, link preview.
- Answers: pages from the network, the stored one on an error or after 3 s. Files whose `?v=` is the stored version, or that have none, from the store; other versions from their own cache while that exists, else from the network.
- Looks for a new version at the start, on coming back, going online, on focus, every 15 minutes, and a minute after one did not arrive whole. It takes over at once while the page is untouched since it opened or came back, else when it is hidden or comes back. Not while a dialog, list or pane is open, a file is being chosen, an export runs or a download is starting. A page that came from the network as the new version already does not reload.
- Before the reload, `shinxApp.state()` in `main.js` puts both views, the maps below, the scroll position, open teams and the weekday into sessionStorage `shinxmap.v1.back` (read once); the open map itself is in the history entry. `shinxmap.v1.took` stops a second reload for the same version within a minute.
- The old cache goes when every open page says that it is the new version.
- iPhone and iPad from the Home Screen (`navigator.standalone`): files leave through the share sheet, since a download link opens a preview without a way back. "Start page" in the menu is the way back there. Safari and the Home Screen app do not share storage: progress moves with a backup.
- `manifest.json` has no `.gz`. Icons: `../mascot/homeicon/pwa_icons.py`.

## Front page import
`shared/pass.js` hands the files chosen on the front page to `gen1/` or `gen2/`: IndexedDB `shinxmap`, store `pass`, plus a sessionStorage flag. Both are deleted when read; a hand-over older than 2 minutes is ignored.
- **A save of the other generation on an open page** (`goOver()`, `landed()` in import.js, delta): a file dropped or picked on the Gen 2 page that holds a Gen 1 save, and the other way round, is imported into its own game as always; then the page of that generation opens with the game and shows the result. A flag in sessionStorage says which one.

## Progress tracker
All in the browser's localStorage. The switch is above the Options button, its settings at the bottom of the options, also while it is off. Off by default; off leaves no trace in the page and keeps the data.
- `shinxmap.v1.options`: `{on, hide, hb, roam, spot, vig, lines, names, labels, rooms, world, details, hd, all, layers, merge, f, v:{time,rod,swarm,tree}, id:{gold,silver,crystal}}`. Trainer IDs saved before 2.4.0 sit under `gs` and `c` and are read when the game has none of its own.
- `shinxmap.v1.save.<red|blue|yellow|gold|silver|crystal>`: `{"k":[...]}`, the checked keys. Unreadable data is kept under `<name>.damaged`.
- Keys are the game's own numbers, so a save file maps to them directly: Gen 1 `e` event flag, `o` toggle object, `h` hidden item, `c` hidden coin; Gen 2 `e` event flag, `t` fruit tree, `n` trade. `seen<number>` and `own<number>` are National Dex numbers. `x:<MAP>:<kind>:<WHAT>` is used where the game keeps no dependable flag; `build_report.json` lists these under `no_flag`. Never renumber or reuse a key. Added in 2.3.0: Gen 1 `n` trades; `r2:<key>` to `r5:<key>`, the rematch teams of the trainer with that key, in no total, and a row is done only with all of them. Added in 2.2.0: `sav` (a save file was imported), `s3` `s4` `s5` (the rods, Gen 1).
- `shinxmap.v1.at.<game>`: `{p:[map,x,y], r:[[species, "group.map"]]}` from the imported save. `shinxmap.v1.undo`: what the last import replaced.
- `shinxmap.v1.report.<game>` (2.19.0): what `holds()` in `sav.js` read in the last imported save, for its image, 6 to 8 kB with all boxes full. `{v:1, n: name, t:[h,m], b: badges, s: seen, c: caught, m: money, o: coins, w: map, f: 1 from a savestate, z: size of a box, p: [team], x: [[box, name, [...]]]}`, one Pokemon `[species, nickname, level, DVs, item, exp, moves, pp, stats]`, in a box the first five, an egg `[-1]`. Money or coins null: no valid number. `shinxmap.v1.report.undo`: `{g, r}`, the record before the last import. Older versions do not know these keys. A backup does not have them; restoring one or resetting a game drops them. Merge and Replace both keep that of the newest save. No room: progress comes first, the record then lasts until the page is closed.
- Backup text: `{"app":"shinxmap","v":1,"date":...,"saves":{game:[keys]}}`. Restore replaces all six saves.
- The count beside a map name: items, hidden items, gifts, trades, trainers, events, gift and overworld Pokemon and every species in the game's tables. Not in it: rematches, shop goods, prizes, daily and weekly things (`rp`). A choice counts as one. Nothing Unobtainable counts (`never()` in `store.js`).
- "Hide completed" freezes what was complete when a map opens, so nothing disappears under the finger.

## The five numbers
On top of the list and in the completion pane, only with the tracker on. The lists are in `shared/saves.json` (`n`) and `shared/comp.json` (`f`), the exclusions with reasons in `saves_report.json`.
- Items, trainers, events: everything one cartridge and one save can do, without a second player, a second cartridge or an event. Seen and Caught: out of 150 and 249, the species the games' own diploma asks for (`dexList()`); Mew and Celebi ticked do not move them.
  - What one save can have by catching, gifts, trades with the game's own people, prizes, evolving and, in Gen 2, breeding (`own` in `shared/comp.json`) is the category Pokémon: Red and Blue 124, Yellow 129, Gold and Silver 199, Crystal 206.
  - A choice is one goal (`ch` in `shared/comp.json`, from `ch` in the map files) until an option is taken, then the options not taken are under Trade required. A starter's three stages are three goals. Gen 1 also: the one Eevee.
  - Gold and Silver have one Fire, Water, Leaf and Thunderstone each, from Bill's grandfather. So one of Arcanine (Silver: Ninetales) and Flareon; of Poliwrath, Cloyster, Starmie and Vaporeon; of Vileplume, Victreebel and Exeggutor; of Raichu and Jolteon. More only by Mystery Gift, which takes a second player. In Crystal Alan, Tully, Gina and Dana find such stones again and again, so nothing is left out. Moon Stones: five in Gen 1 for at most four species, every week in Gen 2; Sun Stones from the Bug-Catching Contest.
  - Crystal's Odd Egg is no choice for the total: all six can be bred.
  - Items: also key items, HMs and story items. Out: shops and things that come back, and Crystal's two GS Balls (`nv`). Trainers count once; rival teams by starter are one.
  - `s` in the choices, which species of the others are still seen, comes from `shown()` in `rules.py`: teams, phone rematches included; the rival by the player's starter; in Gen 1 also what opens the Pokedex, which sets the seen flag (`DisplayPokedex`): the PC in Bill's House, the zoo sign, the balls in the dojo.
  - `tests/full_reach.py` works the numbers out from the decompilations, for every way to choose; `tests/complete.js` ticks them on the page's own scripts.
- The totals are fixed: what a save cannot prove (Gen 2: the S.S. Aqua trainers, most rival battles, Red, what Elm's aide hands over) is counted and left to tick by hand. Until 2.4.26 those counted only once ticked, so the total moved.
- Ticking a trainer marks the team as seen (delta, 2.8.27): `teamSeen()` in `main.js`. A rematch has its own team; both teams of "The second grunt"; of a rival's teams the one for the ticked starter, else what all have. Unticking takes back what that tick had added, unless another ticked trainer shows it or it is caught; after a reload the Seen ticks stay. Trainers ticked before 2.8.27 are not gone through again.
- Until 2.12.4 there was a Full Completion Mode (`opts.full`). A stored `full` is ignored and falls away with the next option that is saved; ticks and keys are the same.

## Choices, blocked and missed (2.4.46)
`rules.py` writes three lists into each map file; `fates()` in `store.js` works out the states from them and the ticks each time. Nothing of it is stored.
- `ch` choices: `[{o: [{n: name, k: [keys], d: [species], f: [species it becomes], s: [species of the others still seen]}], e, v}]`, `v` for one game of the file only. With one option ticked the others are blocked; `e` marks a choice that blocks nothing (Odd Egg: all six can be bred).
- `ms` missed: `[{p: [proof], k: [keys], s, h}]`. A proof is a key, `a&b`, or `own>1`. `s`: only with an imported save, `h`: only without one, because the game sets those flags itself or a save does not hold them.
- `fled`: an imported save says that a one-time battle was fought, and the species is not caught: the box of that Pokemon and its mark on the map are a red cross instead of a tick (delta). Only for species with no other source, so not for floor traps, the Power Plant's Voltorb or the red Gyarados. Of Gen 1's two Snorlax each one fought gets it; with one caught neither does, since the save does not tell which. Ticked by hand it stays a tick. Caught is the Pokedex flag, so one that came by trade later turns the cross into a tick.
- `nv`: keys that need an event, the Mobile Adapter or a Mystery Gift. Counted nowhere, listed under Unobtainable. With the tracker on they are not on the maps (delta; `setMode()` in `data.js`), so their rows name the map and are no link; without it the maps show everything. The broken hidden items stay on the maps.
- A Pokemon that can be had another way is neither blocked nor missed.
- "Hide completed" hides blocked things and keeps missed ones. Under Missing both stand at the end of their category with a heading.
- Without a trace in a save, so never called missed after an import: Gym trainers, the first trip of the S.S. Aqua, the rival in the Burned Tower (Gold, Silver), Raikou and Entei, shops that close.

## Completion pane (2.4.27)
`site/shared/comp.js`, `#comp`, `level` 3, history state `menu: 3`. The button `#compBtn` exists only with the tracker on: in the bar on wide screens, above the stack button on phones (hidden there while a map is open).
- Ticks go to the game on screen, chosen in the top bar; the title names it. Merged games (`opts.merge`) are read from storage each time and never written.
- An open map counts species, seen and caught apart (delta): `mine()` is what can be caught there (wild, gifts, trades, prizes, overworld), `sights()` adds the teams. A species counts once however often it is there. Of a choice one is enough, of a rival's teams as many as the shortest has. The number on a map's label adds items, trainers, caught and events, not seen.
- No row moves while somebody is ticking: a tick changes boxes and numbers at once, the rows it moves, adds or removes follow 600 ms after the last tick, touch or scroll (`later()`, `moveRows()` in `comp.js`; `kanto.idle` waits for it). The row ticked last stays where it is, or the first on screen (`anchor()`).
- Merged: Seen and Caught are the union, over the species of all chosen games. Trainers and items get one line of numbers per game and are not combined. A letter behind a species is another merged game that has seen (outline) or caught (filled) it; the checkboxes are the game on screen.
- Categories: Pokemon, gifts/trades/overworld Pokemon (in no total of the menu), map items, key items, HMs, story items, trainers, events, Trade required, Unobtainable. Items in the menu is the sum of the four item categories.
- Missed (delta): the last one, only while `fates().lost` holds something, with their number and in no total. Its rows are those of the other categories, species first, then by map; they stay in their own category too. Not there under Have; a search finds them in their own category only. `syncMissed()` writes it after each tick without touching what is above it. A row ticked in it stays until the list is written again, the category goes with the last one. Every key in `ms` has one row in one category (`tests/missed.js`). At most by hand / from a save: Red, Green and Blue 101 / 106, Yellow 100 / 105, Gold and Silver 95 / 91, Crystal 97 / 95, the same in the Japanese games.
- An open species has a heading per way to get it, its places below (delta): `HEADINGS()`, `waysOf()`. In the order of the map pages, but with names of their own: Walking is Grass and Wild Pokémon in one, fishing is Old Rod, Good Rod and Super Rod, Gift and Overworld stand without "Pokémon". The headings of the pages stay as they are.
  - A place stands under every way that works there. In Gen 1 the Old Rod and the Good Rod catch the same in all water, so all of it is listed.
  - A button opens the map at that section; under a rod it chooses that rod there, as a tap on it would, and like that it holds on every map (`opts.v.rod`). Gifts, trades and overworld Pokémon open at their tile. A species with one place in all has no headings: its row opens the map.
- A species on no map has a line on how to get it (`from` in `shared/comp.json`, from the games' evolution tables): "Evolves from Gloom with Leaf Stone", "Hatches from an egg of Pikachu". Without a place there is no link.
- Pokémon and Trade required (delta), `dexGoals()` and `tradeDex()` in `options.js`: together the 150 or 249, each species in one of them.
  - One game: Trade required has version exclusives, trade evolutions, what comes only from Gen 1, and the options of a choice that is made. The line below says what blocked it, which games have it or how it evolves, and which trainers show it. Its boxes are plain, not crossed out: a trade still brings it. The gifts themselves (category Gift, trade and overworld Pokémon, maps) stay blocked as before.
  - Taken is the option whose key is ticked, else the one of which a species is caught. With several caught no save says which came by trade: the one that was there first stays (until the page is closed), after that the first in the list.
  - Merged games trade with each other: trade evolutions and what any of them has are in Pokémon. Each game has one pick of a choice: "Two of three" while a pick is open, then the options nobody took go to Trade required. With as many picks as options there is no choice. Trade required is not there while it is empty.
  - Crystal finds stones again and again, so a merge with Crystal has no choice of stones: Silver's Vulpix can evolve there.
  - `syncChoices()` writes the open lists again when a tick makes or undoes a choice; the ticked row stays in place on the screen.
- Unobtainable (delta), `neverRows()`: Mew and Celebi, the broken hidden items of Red (JP) and Green, `nv`. Its number is its own.
- Items: of two fossils (and of two coins on one flag in Red (JP) and Green) the one not taken leaves the list, the pair counts one.
- Yellow has no Raichu: the starter refuses the stone and there is no wild Pikachu.
- One flag can be two rows: the Executive in Radio Tower 5F and his Basement Key.
- The search in the pane goes by name, number, "hidden" and, for a species on no map, how to get it. Not by place (delta): the list of maps does that.
- The filter goes by what was done when it was set, so a ticked row stays. With "Hide completed items" it starts on Missing.
- No `content-visibility` on the rows: WebKit left them blank.
- `gs.json` holds both wings in Pewter City and Radio Tower 5F; the fifth field of their `xt` row names the game (`only()` in `data.js` and `comp_build.py` read it).

## Data audit (2.4.34)
`tests/audit/` reads all six ROMs with code of its own (`rom1.py`, `rom2.py`: tables, script bytecode, a small Z80 tracer) and compares every value of the site's JSON. Decompilations give only names and addresses. `labels.js` compares what the page says with the JSON. All three exit 1 on a difference; what differs for a reason stands beside its reason in `KEEP`, `NOT_GIFT` and the comments.
- Gen 1 trainer moves follow `WriteMonMoves`: a move the Pokemon knows is not taught again. LoneMoves counts the Pokemon from 0.
- `Rate` on the page is a percentage in both generations. The Gen 1 JSON keeps the game's number out of 256.
- Hidden coins of the Game Corner stand with the hidden items, keys `c0` to `c10`. `c11` (12,15, where the slot machine answers) and the Nugget past the edge of the Safari Zone Gate (`h16`, Yellow `h53`) cannot be picked up and are left out since audit 2; their keys are not used again. The spot worth 40 pays 20, a jump to the wrong line in the game.
- Yellow: Jessie & James are one battle per place, class ROCKET, numbers 42 to 45, drawn at Jessie. Their squares ask only for their own flag, so they are never missable.
- Red and Blue's Super Game Boy colors indoors are those of the last town, as in Yellow.

## Japanese games (2.10.0)
Red and Green (`rg.json`), Blue (`bj.json`) and Yellow (`yj.json`), last revisions (1.1, 1.0, 1.3). `jp.py revs`: the earlier ones show the same.

- `jp.py` runs the readers of the US games on Narishma's disassemblies and the ROMs. The same code on the US sources gives `rb.json` and `y.json` byte for byte. `diff()` stores what differs, `change()` in `data.js` puts it back: `-` and `+` for entries of a list, `~` for keys, `@` for places in a list.
- A game's file is made from the text of the US file, so the US one is loaded too. `shared/jp.json` holds the same for `saves.json`, `comp.json` and three tooltips, `addJapanese()` in `options.js`.
- Ids: `red-jp`, `green`, `blue-jp`, `yellow-jp`. The plain names always meant US and still do.
- Bubble: `openBubble()` in `main.js`. Opens with every tap on a game and when a mouse is over one. `side` is the region used last (`kanto.region`); Green never changes it. The listeners that close it only watch, so the touch that closes it does its work. Both regions of a game are loaded when it opens.
- Completion: Merge offers the games of the region on screen, since a US and a Japanese game cannot trade.
- Backup: the same format with four more games. Older versions skip them. A backup without them leaves their progress alone.
- Red and Green number the hidden items and coins wrongly: the search in `FindHiddenItemOrCoinsIndex` does not count an entry whose row fits and whose column does not. Three pairs of coins in the Game Corner share a flag, so only one of each pair can be had. Six hidden items use bit 255, which is the top bit of `wFossilItem`: one of them at a time, until a fossil is given to the lab on Cinnabar Island. No save shows them, they are ticked by hand. Seen in the running game (`emu/jp_shared.py`).
- Those six say "Broken hidden item (info)" (delta): on the page and in the completion pane; on the map "(broken hidden item)", in the image "Broken hidden item (1 of 6 at a time)", both without a link. `isBroken()` in `info.js` knows them by their keys, `x:<MAP>:hidden:<ITEM>`; the coins have such keys too and are left out. `info` links to Bulbapedia, the only link of a map page that leaves the site; nothing is loaded from there before a click. It stands beside the button, never in it; in the pane the button reaches over the row below the link.
- Colors: all four modes exist. Red and Green have SGB palettes of their own (`...@green`). On a Game Boy Color none of the four is a color game; the console picks by title: Red red, Blue blue, Green green, Yellow yellow (`GBC` in `jp.py`).
- Names: items, moves, places and people as in the US games. Nicknames of traded Pokemon are the kana written in Latin letters.

### Gold and Silver
One file, `gsj.json`, against `gs.json`; last revision (1.1). `jp2_check.py revs`: 1.0 shows the same. `jp2.py` runs the Gen 2 pipeline on Narishma's `pokesilver` and the ROMs, `jp.py` stores the differences. Ids `gold-jp` and `silver-jp`, storage as in Gen 1; the region used last is `gen2.region`, apart from that of the Gen 1 page.

What the pages show differently from the US games:
- Phanpy and Donphan are in Gold, Teddiursa and Ursaring in Silver, the other way round than in the US games: Routes 28 and 45, Victory Road, Mt Silver, Silver Cave, at every time of day. The lists of what a game does not have follow.
- In the morning no Quagsire in the grass of Routes 10, 13, 14, 15, 26 and 27 and no Wooper on Route 32; no Jigglypuff on Route 46 at any time. Raticate, Hoppip, Skiploom, Zubat and Rattata are more common instead. In Silver also Raticate for Doduo on Route 27 (morning, day) and Doduo for Raticate on Route 26 (night).
- PokéFan Alex on Route 13: Magikarp L58 with a Berry instead of Seaking L29.
- Nicknames and trainers of six traded Pokemon, the kana in Latin letters.
- Seven tiles are drawn differently: Johto outdoors 8, 9, 24, 25, Kanto outdoors 67 to 69. Blocks, collision, palettes and moving tiles are the same.

Different in the game and not on the site: 9 boxes of 30 (the Lucky Number looks at all of them), no daylight saving, prize rooms without the Pokedex look-up, Magikarp's length in mm, text and names of people. Trainers have the names of the US games.

Saves: the Japanese Gold and Silver layout is a table of shifted pieces (`GSJ` in `sav.js`), position and roamers included. A cartridge save does not say Gold or Silver, a savestate does.

### Crystal
`cj.json` against `c.json`, id `crystal-jp`, one revision, Game Boy Color only. Its item, trainer and event keys are those of US Crystal.

What the pages show differently from US Crystal:

| Where | Japanese game |
|---|---|
| Goldenrod City | Goldenrod Pokémon Communication Center (16 x 16 blocks) in place of the Pokémon Center: other blocks, door and underground entrance |
| Communication Center | nurse at 7,7; stairs 0,15; door to the admin office 0,6, on the other side 0,31 and 1,31; GS Ball at 6,15, "Event only"; no Eon Mail and Revive (Mystery Gift in the US game) |
| Pokémon Center 2F | other blocks, two more doors: Mobile Trade Room and Mobile Battle Room, both new maps |
| Ilex Forest | Celebi "Event only" |
| Ruins of Alph, four word rooms | other words, so other blocks and tiles |
| Day Care | no Odd Egg. The Egg Ticket and the egg came from the mobile service |
| Battle Tower Outside | the door is marked "Mobile Adapter only", the Battle Tower is not among the services |
| Route 45 | Camper Quentin battles only with the Mobile Adapter: under Unobtainable; with that line on the map while the tracker is off |
| Route 13 | PokéFan Alex: Magikarp L58 instead of Seaking L29, as in Gold and Silver (JP) |
| Trades | seven nicknames and trainers, the kana in Latin letters |

Wild Pokemon, fishing, trees, items, shops, roamers: the same. A few tiles are drawn differently.

- The ROM is the authority. No disassembly of it exists; `pokecrystal-mobile` is a translation back into the US game. `crystal_sym.py` finds the places of the US symbols in the ROM (`sym/crystal-jp.sym.gz`), `OWN` in `jp2.py` names the maps read from `pokecrystal-mobile` and lays them on the ROM. `jp2_check.py` compares both with the ROM and holds the list of routines that differ and were read (`READ`).
- Left out on purpose (delta): Trade Corner, News Machine, phone service, Egg Ticket, what the Battle Tower gives.
- The Communication Center and its admin office are two maps of the ROM with the same blocks, tileset and palettes, each with the other room in it where nobody can enter it. They are one page (delta): `join()` in `jp2.py` stops when the pictures differ or the office holds more than doors. The door between them is a warp of the page to itself, like the pads in Saffron Gym: a mark on both sides, no exit. `11.21` in `saves.json` names the Center, so a save made in the office stands on its tile.
- The Communication Center stands in the nearest free place south of Goldenrod City (`beside()` in `interiors.py`); no other interior moved.
- Totals as in US Crystal, but 378 trainers, not 379 (Quentin). GS Ball, Celebi and Quentin are under Unobtainable.
- Merge offers it to Gold (JP) and Silver (JP).
- Saves: `CRJ` in `sav.js`, position, roamers and savestates included. A Japanese Crystal save goes to `crystal-jp` alone. What was imported into US Crystal before stays there. The cartridge has 64 KB of save memory; the importer reads the first half, the second is for the Mobile Adapter.

## FireRed and LeafGreen
`site/gen3/frlg/`: all 415 maps a player can be on, their exits, the interiors around the overworld. Tiles, moving ones included, and exits only: no items, people, encounters or story.
- **Buttons:** all four of the overworld and the row of an open map work here as well. `opts.all` stays off, finished tiles know no GBA blocks: `layersTo()` sets `layers` alone.
- **Page:** the shared scripts are used as they are. `frlg.js` loads before `main.js` and puts its own functions in the place of some of theirs, by name: `prepare`, `only`, `chunk`, `world`, `kindsOf`, `motion`, `tileSheet`, `View.prototype.things`, `linesOf`, `drawInside`, `menuRows`, `show`, `renderInfo`, `layoutPane`, `findOnRegion`, `readOpts`, `put`, `renderOpts`, `readJson`, `takeFiles`. `data-gen="2"` because maps go by name there, as in Gen 2. Controls without data are in one hidden block at the end of `index.html`.
- **Data** (`frlg_build.py`), numbers little-endian, base64: `tilesets`: `g` tiles, 32 bytes each, two pixels to a byte, the left one in the low half; `m` blocks of 16 x 16 pixels, 8 words each, four tiles of the lower layer, then four of the upper (bits 0-9 tile, 10 and 11 mirrored, 12-15 palette); `p` palettes of 16 colors, 5 bits each for red, green, blue; `l` the layer type of each block, 2 bits, the first in the lowest; `an`, `ag` moving tiles, see below. A map has a pair of tilesets `t`: tiles and blocks from 640 and palettes from 7 on are the second one's. `b`: the map's words as in the ROM, bits 0-9 the block, the others where one can walk; a number instead: the same as that map. `region`: places of the outdoor maps in blocks, `inn`: of the interiors, `frames`: around the houses with several rooms, `size`: of the outdoor part.
- **Exits** `m`, as in Gen 1 and 2: `k` kind (`warp`, `lift`, `hole`, `script`, `edge`), `c` its tiles, `d` where to (map, x, y), `dir` of a map edge, `n` a note. `far`: ferries and trips of the story; their lines are drawn only under the mouse, except those of the ferry from Vermilion City.
- **Moving tiles:** six tilesets name a routine of `src/tileset_anims.c` (`MOVES` in `frlg_build.py`): General (flowers; water, currents and shores of land; shores of sand), Celadon City and Silph Co (fountains), Mt. Ember (steam), Vermilion Gym (doors), Celadon Gym (flowers). `an`: [first tile, tiles, every so many frames, frame of the first copy, [picture of each step]], `ag`: their pictures, 32 bytes a tile, one entry after the other. Frames count from the loading of the map; before the first copy the tiles show their own pictures, and that is the still picture. 92 of the 415 maps move, 61 of them outdoors. The flat ponds of Route 22 and Ruin Valley stand still in the game too.
- **How they are drawn:** `anim.js` as it is; a GBA has the frame rate of a Game Boy. `kindsOf()` makes pieces of a tile, half a block or a block, with both layers in one picture, so nothing in front of the water is ever painted twice. As in Gen 1 and 2 the overworld moves at 1:1 and closer, an open map at every step. `warm()` prepares the tilesets one by one while the overworld lies still.
- **Layers, for sprites:** the upper layer of a block covers people and items, but for type 1 (`covered`), where it lies under them (`DrawMetatile()` in `field_camera.c`). On ground of the heights 4, 6, 8, 10, 12, 13 and 14 a sprite is in front of all (`sElevationToPriority`). `G.between`: map id -> list of `{x, y, w, h, px, high}` in pixels of the map; `drawBetween()` draws them under exits, lines and names, less what covers them. Empty so far. Not in it: doors, tall grass and the like, which the game draws as sprites of their own.
- **What is an exit** (`frlg_exits.py`): a warp of the game's list that stands on a tile that sets it off and that a player can walk, surf or fall to. Doors several tiles wide are one exit. Every `warp` in the scripts is listed there by hand with its place and goal; the build stops when one is missing. 256 warps stand on tiles that do nothing (the outer tiles of a wide doorway, where one arrives): no mark.
- **Borders closed by a gatehouse** (Saffron City with Routes 5 to 8, Routes 22 and 23): the mark stands beside the gate and names it.
- **Left out** (`OUT` in `frlg_maps.py`, a reason with each): four unfinished Sevii isles, four houses nothing leads to, the Record Corner of Ruby and Sapphire, and the copy of Saffron City the routes border on.
- **Maps with two states** (`frlg_states.py`): 44, each with a button "Alt" ("Show alternate map" to a screen reader) beside the zoom row of the open map. The first is what a new game has, from the scripts that run when a map is loaded; the second everything that lasts and can change, all at once. What only lasts a moment, or happens under one's feet, is in `MOMENTS` there with its reason and has no button. The build stops at a script that sets blocks and stands in neither list. `alt` in the data: `b` pairs of index and word, only the blocks that differ, `t` other tilesets. An exit with `on` is there in that state only, 0 or 1: ten doors in the second, the current of Seafoam Islands B3F in the first.
  - In the ROM 17 of these maps lie in their second state, and a script puts the barrier or the closed door there first: Viridian Mart, Game Corner, Rocket Hideout B1F and B4F, Silph Co 2F to 11F, Victory Road 1F to 3F. Until 2.15.0 the page showed them like that.
  - `twoLooks()` gives a map `looks`; `wear()` puts one of them on: the map's own `t`, `blk` and `m` are then that look's, so everything else sees a map like any other. `changeLook()` drops the pieces of that map and repairs its place on the small pictures of the overworld. `kindsOf()` prepares both looks at once.
  - Kept: `shinxmap.v1.alt.frlg`, {name of the map: 0 or 1}, what the open map last showed; the overworld shows the same. **Save import:** `firstLook(m)` is the one place that decides what a map shows that nobody has used the button on.
  - Trainer Tower 1F to 8F have a third room, for knockout battles, that the page does not show. Seafoam's boulders are hidden by the script of Route 20, the only way there, not by the new game.
- **Saffron City:** the routes lead to a part of the city, 48 x 40, that the game keeps as a map of its own. The whole one, 66 x 55, does not fit between them. `cut` says where the part lies in it: the overworld shows the part, opening it the whole. Its exits lie on the overworld where they are in the whole one, three gates just outside the part.
- **Names:** those of the game's region map, `NAMES` in `frlg_maps.py` for the houses it has no name for. Floors, halves of routes and Safari Zone areas stand behind them.
- **Places:** Kanto by its connections. Route 6 and Saffron City disagree by 12 blocks; the city's side is used. Viridian Forest is 6 blocks too wide for its place beside Route 2 and stands above Pewter City. The Sevii groups were packed by hand (`sevii.json`, not in git).
- **Interiors:** `frlg_place.py` uses the rules of `interiors.py` and the solver as it is, once for Kanto and once for the Sevii Islands, which keep to their own side of column 426. `frlg_places.json` keeps the answer. The four rooms of the Cable Club belong to every Pokémon Center: no place, no door, a line in the list says so.
- **Options** are shared with the other pages: `frlg.js` switches off what has no data here and writes only the ones it shows.

## Save import
`shared/sav.js` reads bytes and returns a description; it knows no DOM and never writes. It and `fzstd.js` (fzstd 0.1.1, MIT) load when the first file is chosen. The file stays in the browser. Formats go by content, not by name. The name only preselects Red or Blue, Gold or Silver, and among the Japanese games Red, Green or Blue, Gold or Silver.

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

- Languages: English, French, German, Italian and Spanish share one layout. Japanese (Gen 1, Gold/Silver, Crystal) and Korean (Gold/Silver) use the offsets of PKHeX `SAV1Offsets.cs`, `SAV2Offsets.cs`. Japanese Crystal was read from real files, Japanese Red, Green, Blue and Yellow from saves the games wrote in the emulator (`emu/jp_saves.py`); the others only from made-up ones. Korean names are not shown. In a savestate of a Korean game the save inside it is used.
- Japanese Gen 1: the layout alone tells the region, whatever the file is called. Yellow is known by its starter. Red, Green and Blue write the same save: only the title in a savestate (mGBA, SameBoy, BGB, VBA) or a Goomba file tells them apart, else the page asks. Gambatte writes no title.
- Checks: the game's own checksum, plus party, names, clock and Pokedex must make sense. Gen 2: if the main copy fails, the backup copy is used and the summary says so (not Korean). A savestate's live memory is used first; Gen 2 memory only at a known place, since it looks just like a damaged save.
- Savestates that are not compressed have no checksum of any kind, so a flipped bit in one cannot be noticed. Gen 1's own checksum has 8 bits.
- ROM hacks that keep the original layout pass as the original game.
- A save cannot tell (Gen 2): fruit trees, weekly and daily things, shops and prizes, the 19 S.S. Aqua trainers (they battle again on every trip), most rival battles and Red. Those stay unticked.
- Gen 1: beating a Gym Leader marks the whole gym in the save. Items hidden at the start (Silph Scope, Lift Key) and the S.S. Anne rival need a second condition (`need` in saves.json). The Elite Four comes from the Hall of Fame.
- By value (`is` in saves.json): the Red and Blue starter, and Crystal's rematches. Crystal counts each phone trainer's won battles (`w<Name>FightCount`); a count of n proves teams 2 to n. The last team leaves no trace, Gold and Silver keep no count at all: those are ticked by hand, and Replace keeps them.
- Saved position and Gen 2 roamers appear on the map ("Save position" in the options hides them).

## The way in
"Show on map" and the subtitle use the outdoor door the player came in by. It is carried from map to map (`from` in `nav.js`), kept in each history entry, and dropped when a map is opened from the list or a link. A map with its own doors to the outside goes by those. The four maps shared by every Pokemon Center (Center 2F, Trade Center, Colosseum, Time Capsule) have no place without it: the button is hidden and the subtitle says "In every Pokemon Center". Other maps with several entrances then use the nearest one.

## Rows of choices
Time of day, rod, swarm or not, and headbutt tree share one component (`variants()` in `info.js`). An option without data is left out; if all options hold the same data it is shown once without a row. The choice is stored in `options.v` and holds on every map. Before the first choice the time row follows the clock (morning 4 to 10, day 10 to 18, night).

## Map edge markers
On the crossing with the shortest walk between the doors of the two maps, then the widest; only tiles the player can reach, on both sides. Plain "reachable" is not enough: some cliff tops are walkable. Where the border is fenced off along its whole length, the note names the gate house (or Ilex Forest) the player goes through and the mark sits where the road meets the border (`gate_way()`). `tests/edges_check.py` checks both kinds, the noted ones by walking with and without the named map.

## Names, lines and the buttons for them
**Overworld**, a column above the zoom buttons, which have the corner: interiors (`#roomBtn`), connections (`#lineBtn`, `opts.lines`), names (`#nameBtn`, `opts.names`), layers (`#allBtn`, `layered()`). On a window up to 460 px high the four lie in a row left of the zoom buttons. All are remembered, all are on at first. Layers and names are independent (delta):

| Layers | Names | What is there |
|---|---|---|
| on | on | everything, with a name for all that has one |
| on | off | markers and lines, no text; the numbers of trainers stay |
| off | on | the picture and the names of the places; while progress is tracked with the counts behind them (delta), bare without |
| off | off | the picture. Moving tiles, outlines of the interiors, roamers and the saved position (without its words) stay |

The counts are a part of the name: with the names off there are none, layers on or off.

**Open map**, one row: Alt (FireRed only), layers (`#showBtn`) and names (`#labelBtn`, `opts.labels`) as a pair, zoom. Layers off leaves the picture alone, names too, and nothing to tap (`onlyMap`, `dressed()`); it is never stored and on again with every map that opens. The names button is not there on a map without any (`wordy()`). The colored lines follow the layers only, not `opts.lines`.

In an upright window the row has a strip of 54 px of its own below the map (`strip`, `stripNow()` in nav.js, the bottom of the view's `pad`), and the pane is that much taller; on FireRed, where it has the whole window already, the map keeps clear of it. Without it the row lies over doors, which most rooms have in the middle of the last row. Not in the wide layout and not up to 460 px of height: there is room beside the buttons, and none is out of reach. The left corner was tried: 22 exits of Crystal could never be tapped.

A tap (`hit()`) means the exit, trainer, sign or item within reach, as without names. The name of an exit is asked last and gets only what nothing else claims.

- **Colored exits** (`loopsOf()`, `drawLoops()` in draw.js, for the page and the image): exits that lead to another place on the same map. Both ends and the line have one color of `HUES`, one-way ones end in a frame or, at another exit, an arrow; all that lead to one tile share a color. Lines lie under everything else and take no taps. Below 14 px a tile they keep their width; the image never has less than 16, so it is the same as before. The 15th color, `#ffe14d`, is close to the yellow of other exits (`#ffd23f`): one pair in each Saffron Gym. Changing it changes the image.
- **Places of the names** (`thingNames()`, `exitWork()`): the image's own code. `tagsOf()` keeps them per map and zoom step, counted from the corner of the map, so a drag only moves them. On the page a name of an exit that would cover something is left out (`spare`); the image has them all. The overworld looks at every ninth place only where there is none at the exit itself (`'some'`).
- **On the overworld** (`regionTags()`) every map has its names inside its own edges, so no two maps get in each other's way and each is worked out by itself. The names of the places go first (`placesTaken()`), then things from 7 px a tile on, then exits from 6 (map edges from 10), as their markers. The most a frame spends on new ones is 3 ms while something moves (in a zoom on those of the step it goes to) and 12 at rest: `exitWork()` stops after each name and goes on in the next frame. `nextNames()` prepares the surroundings and the next steps.
- **Arranged beforehand, overworld only** (`names_build.js`, delta: what can be baked should be, the page only moves what does not fit). `data/names-rb.json`, `names-y.json`, `names-gs.json`, `names-c.json` hold what `roomyWork()` finds with nothing ticked, or an arrangement with more names where there is one (looked for with wider names of places, and with none), for every map at the 73 steps of screens with 1, 1.25, 1.5, 1.75, 2, 2.5, 2.625, 2.75, 3 and 3.5 pixels, 1, 2 and 3 also with "Use retina resolution", of a browser at 67, 75, 80, 90 and 110% on screens of 1 and 2 pixels, and of an iPhone at 75, 85 and 115% (`RATIOS`). Only choices are kept, three characters a name: which exit, where its lines break, the number of its place (`spotAt()`). Positions come from the letters as the browser measures them. Where they stand does not depend on the window: what does (names of places at the top, sliding, fades) is worked out in every frame as before.
- `nudgeWork()` begins with these and looks at each name once. One that would cover something is arranged anew by `exitWork()`, alone, between the others: other letters, another screen (nearest step), the mark of a save, headbutt trees. The names left out for want of room are tried again only when something on the map is hidden or gone, a name of a place or a warning sign too, or the step is not in the file (0.2%). **Missing names are not fine** (delta): if one still finds no place, the page arranges that map by itself and takes that if it has more names. So a zoom nobody thought of (Firefox rounds 110% to 109.09) costs time on some maps, never names. So a tick moves the names it has to and no others. Counts make the names of places wider: a name of an exit under one looks for room beside it first, and stays where it was (then `slideNames()` moves it) only if there is none. The names of things are still placed by the page (`thingNames()`, a tenth of the time).
- `placesTaken()` takes from the same file whose names of places lie on a map, and no longer looks at all names of the region. Only at the steps the file has: at a step between, other names of places give way.
- The name of an exit at the side of its map ends in one line with the frame of the exit's tile, one pixel outside the map (delta): `brimmed()`, the same for names from the file and those the page arranges; not in images.
- Nothing waits for the file (`askArranged()`). Until it is there, without it, and for the second state of a map of FireRed, the page arranges all names itself. `tests/arranged.js` compares both. Open maps and images do not use it.
- **While the scale changes** (buttons, wheel, pinch, both maps) the names have the size, places and line breaks of one zoom step, the level (`levelNow()`, `tags.level`): when the zoom comes to another step, all of them take that step's arrangement right then (delta), each map as soon as it is worked out (`heldTags()`, `ongoing()`); no frame is without. In between they stay at their tiles (`tagsHere()`); a line to an exit grows and shrinks with the map. At the end of a zoom nothing is left to change.
- Under two fingers a level turns only once the scale is 5% past its step (`DEBOUNCE`), so trembling at a step changes nothing.
- **Which names are shown follows every frame** (delta). Borders in pixels a tile, overworld (`SHOW`): exits 6, map edges 10, things 7, names of places in full and with their counts 5, short and bare below. Open map (`OPEN`): things 12, exits always. The name of a place comes and goes with the room on its map (`roomFor()`). Under two fingers a kind turns only 5% past its border (5.7 and 6.3 for exits). A zoom that knows its end (button, wheel, after a pinch) turns right on the border, and never away from what it will be (`shownNow()`). At rest there is no such memory: what is shown depends on the scale alone.
- **Which name of a place gives way to another** is decided when a level is reached and holds until the next (`heldPlaces()`, `tags.out`). A name that would come on the way but gives way where the zoom ends does not come at all (B38).
- A name that comes between two levels takes the place arranged for the step the zoom ends at, or for one within a factor of 2.1, if that is there, or a plain one right at its exit or thing (`someplace()`, `plainTags()`: one set a map for all scales, 0.1 ms each; `nextNames()` prepares them at rest). More than 4 ms in one frame go over to the next.
- **Sizes**, one for all names of exits and things in a frame, that of the level (`wordSize()`, delta). Overworld: half a tile, 11 to 15 px, less 2 (`LESS`), so 9 to 13. Open map: half a tile, 11 to 15 px, but at steps below 10.7 px a tile `6 + tile * 15 / 32`, at least 8 (delta): 8.5 at 5.3, where a phone shows a town whole, 11 at the next step. Images are never that small. `Saved here` and roamers 10. Names of places: 10 to 13 far out, then 14, interiors 11 below 1:1, and in between two steps evenly from one size to the other (`placeSize()`, delta).
- A name on an open map smaller than 11 px takes taps as far around it as an exit does (20 px a finger, 3 the mouse), still last of all (`tagAt()`).
- They are drawn in every frame (`drawNames()` on the overworld, `drawTags()` on an open map), not into the finished tiles.
- **Names of places are pinned to the top of their map** (delta), in the middle of what the window shows of it (`placeName()`). When only a part of a map is there, the name moves along the edge of the window.
- **Sliding** (`slideNames()`, delta): nothing lies under the name of a place. A name of an exit or a thing that one comes over moves up, down, left or right, whichever is nearest, at most 56 px (`SLIDE`), and gets a line to its tiles when it ends up away from them. A smaller name in its way there is pushed on once in the same direction, or passed. It is left out only where no place within 56 px is free. The side it took is kept as long as it works, up to a fifth further (67 px), so nothing flips to and fro. Worked out anew in every frame from where the name would be without; a name 1 to 5 px clear of the other keeps its place (B36). While it lies against the same thing it moves along with that; from one to another it crossfades, and the marker of an exit and the name of that exit are two things (B40).
- **Fades** (`fadeNames()`, delta): what comes or goes does so in 160 ms (`FADE`), linear, from the opacity it has. A name that takes another place, size or line break changes over in the same time, both parts together always at full opacity. The old part stays where it was (B39), also when the new place lies outside the window (B37). No fade for what the window's edge uncovers or covers (names of places do fade there), for what only moves, at the first arrangement of a game or a map, when the window of an open map changes, or with reduced motion: there every change is at once, with the same names in the same places.
- `covered()` asks the same code, so nothing is kept clear for names that are off.

## Pictures of the Pokemon (2.18.0)
`site/shared/sprites.js`, data from `sprites_build.py`. The front picture of each game, Crystal's first frame, Unown A, from the game's own ROM.

- Sets: Red/Blue and Blue (JP); Red (JP)/Green; Yellow; Gold; Silver; Crystal. The Japanese Gold has 7 pictures of its own, Silver 11, Crystal its Jynx (also other colors).
- Colors: as on the battle screen under the palette picked on top. SGB and Yellow on GBC: the palette of the species. Red, Green and Blue on GBC: the one palette the console gives them. Gen 2: the two colors of the species between white and black.
- The ground is cleared from the edges, so white inside stays, but for the gaps in `sprite_holes.json`, see below.
- On the page `slot()` in `info.js` leaves an empty place, `placePics()` fills it, sizes it and moves the picture to whole real pixels. `picStep()`: the whole step nearest to a row of 52 CSS pixels, with a lean to 2 (delta): 1 on a desktop, 2 at 2x and on an iPhone at 75%, 3 on one at 100%.
- Panels under 400 px: Seen above Caught, to keep room for the name. Floor traps: a picture at every button, in the order of the game's trap numbers (row by row), all buttons as wide as the widest (`--all`, delta). Pictures have a shadow, 2 of their pixels to the right and down, on the page and in the image (delta).
- Option `spr`, on by default. Off, the text is that of 2.17.30. If the file does not load, the text goes without until the game is picked again or the network is back.

## Export PNG
`site/shared/export.js`. One image per open map: title bar, map, a bar with the game's name, then a grid with everything the page lists, in the site's fonts on near black (delta; the page itself is purple). `INK` picks the look from `LOOKS`: `black` is in use, `purple` (2.8.8 to 2.8.13) and `plain` (up to 2.8.7) are kept but not used.

- `exportSections(m)` is the content, as lines of `[kind, text ...]`, from the same data as `info.js`. A new kind of data on the page has to be added in both; `tests/export.js` compares them for every map.
- All times, rods, swarms and trees are in the image. Tables that are equal are shown once, under both names.
- The map is `chunk()` at a whole-number scale with `drawMapOverlay()` on top, called with the tracker and the headbutt scores off: no ticks, no Trainer ID, no saved position, no glow.
- Order: wild, surfing, fishing and the like, Trainers, Overworld Pokemon, Items, Hidden items, then the rest (delta). The page has its own order.
- Pictures (2.18.0, delta): always there, whatever the switch on the page says. Teams, overworld and gift Pokemon at 2 pixels for one, rows of tables, floor traps, prizes and trades at 1. A place is 56 of its pixels wide (`SLOT`), so it takes more of the layout the smaller the text is. Without the file of pictures there is no image, only the failed button.
- Levels of teams, overworld and gift Pokemon, prizes and floor traps in the color of the levels in the tables (`INK.lv`; delta).
- The Trainer-Fly tile stands at the right end of the trainer's row, on a line of its own only where it does not fit (delta).
- Size: `planOf()` finds the size without pictures and `exportPlan()` fits the pictures in: beside a tall map one column if its text stays readable (at least 1/4000 of the height per unit; delta), else as many as before, or more. Where that fails (routes full of rematches) the map may be two steps larger, then the image 1.45 times, up to 16 million pixels, and last with fewer columns than before (Crystal, Route 34 on phones).
- Limits: the largest scale (6 to 1) that stays within 8192 pixels a side and 9 million pixels in total on phones, 16 million on computers (iPhone Safari allows 16.7 million). If the canvas still comes out blank or gives no file, it tries again with half the area.
- No empty strips: the map is as wide as the image. A map taller than wide gets the text at its right instead of below.
- The game's bar is in the game's color, with `shinxmap.net` (`credit.png`, made by `../mascot/credit.py`) in a black tile at the right end, and mirrored at the left end where there is room. The logo grows in whole steps only, and the bar and the game's name are sized to it (delta). The name has the region behind it, `RED (US)`. A bar too narrow for logo and name at one step takes the step below (`NARROW`). Dark lines of 2 pixels: under the bar, over it where it lies under the map, and beside the tiles. An image without the logo is still made if `credit.png` does not load.
- Phones get the share sheet with the file. Without one, the image opens in `#shot`, the one place where press and hold works. Computers download it.

## Export PNG in the completion pane (2.19.0)
`site/shared/report.js`, data from `report_build.py`. The last save imported for the game on screen as one image, 1920 wide, the player's name in the game's letters as its title. Only what the save holds, or what follows from it as in the game.

- No record, no button (`syncReport()`): nothing imported since 2.19.0, a Korean save, a reset, a restored backup.
- Worked out: largest PP with PP Ups, the HP DV, gender, shiny (Gen 2, from the DVs), the letter of an Unown, what is missing to the next level. Types, power and names come from the ROMs. Best stat of a team of two or more in yellow.
- Party cards (2.19.8, delta): raised and sunk like the buttons of the page. The stats end 2 pixels above the last row of moves (`low`). With an item, that comes first and the rows are lower, five in the same height.
- Types: the icons of Emerald's summary screen (delta), `types.png`, made by `type_icons.py` with more contrast than on the GBA, at 2 pixels for one. Without the file, words in a box.
- Unown is black, and so is the ground of the text and of the images: `rim()` in `sprites.js` puts a line of one pixel (#968eac) around it, on the page, in the image of a map and in the image of a save. No other Pokémon gets one.
- **Gaps the outline closes** (delta): white is cleared from the edges of a picture (`drawPic()`), so white behind an arm or a tail that the outline shuts in stayed. `sprite_holes.json` lists those delta picked, one pixel in each, by set: Red and Blue, Yellow, Japanese Red and Green so far. `keep` is the opposite, pixels where an outline is open and the white behind it is part of the drawing (Rapidash's tail). `sprites_build.py` puts both into the pictures; new ones only from delta.
- An egg shows no species, nickname or level. Empty boxes are left out. The name of a box only where the player changed it.
- A number that is no Pokemon: "MissingNo." (Gen 1) or "No. 240", without a picture. Stats above 999 do not set the scale of the bars.
- Shiny ones in the palette of the ROM, with a star. The palettes of SGB, GBC and the gray ones as in the exported maps.
- Kana in the title are the games' own letters (`textfont-jp.png`); in nicknames the font of the device.
- A savestate has the open box (Gen 1) or none (Gen 2) unless the cartridge's memory is in the same file.
- Shadows are drawn on a small canvas per picture (`stick()`): on the whole image each took a tenth of a second in Node.

## Rods (Gen 1)
`rodRate()` in `data.js`, out of 256. Old Rod: always. Good Rod: a bite 1/3 of the time. Super Rod in Red, Green, Blue: with a group of b slots b / (4 + b); rows equal slots, no group has a species twice (`tests/rods.js`). In Yellow 1/2, rolled after the slot.

## Fly glitch tiles (Trainer Fly; Red, Blue, Yellow)
A tile counts when a trainer sees it although he was off screen one step earlier (4 tiles away, 5 for one who faces left; one who faces down never sees that far), the player can reach the tile and the one before it, nobody stands there, and Fly or Dig works on the map. If another trainer also sees the way, the entry says which. Trainers with a sight of 4 that fail are listed with the reason in `build_report.json` (`fly_no`). Each tile was played in an emulator: `tests/fly_proof.py`.

## Headbutt (Gold, Silver, Crystal)
`GetTreeScore`: x and y count from the border, 4 tiles outside the map; `((xy + x + y) / 5) % 10` minus the last digit of the Trainer ID. 0 rare, 1 to 4 good, 5 to 9 bad. Only trees the player can stand next to are marked, only on maps with a table.

## Item and move tooltips (2.4.41)
`tips.py` writes `tips.json` per generation: `{name as on the page: line}`, without `TM28 ` or a count in front (`nameAt()`, `placeLine()` in `main.js`). All lines, for reading over: `notes/tooltips.md`.
- Gen 2 uses the games' own descriptions. Replaced where they say nothing (stones, Apricorns, key items) or are not what the game does: Dragon Fang has no effect and the Dragon Scale has it; Love, Moon and Fast Ball (`docs/bugs_and_glitches.md` of pokecrystal, the same code in pokegold); Spikes hurt on switching in.
- Gen 1 has none. Damage, type and chances come from `data/moves/moves.asm` and `engine/battle/effects.asm`; Red, Blue and Yellow share them. Focus Energy and Dire Hit cut the critical hit rate to a quarter.
- In the page every name is an `<x-name>` (`nm()` in `info.js`), moves of teams are the `.pk li`. Names inside sentences are listed in `nm` of the map file (`mentioned()`) and marked by `told()`. `mechanics.py` makes `nm` again with its own lines. Not marked: Magnet Train, Charcoal maker, Thunder Badge (the text after the name, in `told()` and `mentioned()`) and Lake of Rage. A new text with a name in it: use one of the two; `tests/tips.js` finds the ones that do not.
- One tooltip, `#tip`, one function, `showTip()`, also for the labels on the map.

## Per-ball catch rates
Option `balls`, off by default, and below it `tenths` ("Show decimals in catch rates"), there only while the first is on. Off, the text is byte for byte that of before and nothing is loaded. On, `askBalls()` in `info.js` fetches `balls.js`, `balls.json`, `balls.png`; until they are there the rows stay as they are. Only wild rows, not the Pokemon standing on a map, not exported images. FireRed has no such option: its page has a menu of its own and no wild tables.

- **Which balls:** Poke, Great, Ultra. Safari Zone: Safari Ball only, one number, no bait or rock. Contest: Park Ball only. Gen 2 also the Fast Ball on the species it works on, the Heavy Ball where it adds something, the Lure Ball in the fishing groups. Not Moon, Love, Level, Friend, Master (delta). There is no picture of a Park Ball: it has that of the Poke Ball.
- **Two numbers:** full HP and no status, then 1 HP and asleep or frozen. One number if both read the same. Whole percents, one decimal below 10. 100% only if nothing can go wrong, else at most 99 (99.9).
- **Mean** over the levels of the row, each weighted by how often it comes (`lv` in `balls.json`: slots, the 0 to 4 levels Gen 2 adds when surfing, the contest's draw), and the 16 HP DVs, all as likely.
- **Gen 1** (`ItemUseBall`, the same in all games): Rand1 up to 255, 200 (Great), 150 (Ultra, Safari), drawn again until it fits, less 25 for sleep and freezing; below 0 is a catch, above the catch rate a miss; then Rand2 against max HP * 255 / 12 (Great: 8) / (HP / 4), all rounded down. So a Great Ball beats an Ultra Ball above about 44% HP, and damage stops helping below 1/3 of the HP (Great: 1/2).
- **Gen 2** (`PokeBallEffect`): (rate * (3 max - 2 HP) / 3 max + 10 for sleep or freezing + 1) / 256. Burn, poison and paralysis add nothing, a bug. The Fast Ball works only on Magnemite, Grimer and Tangela, a bug.
- **Heavy Ball:** the weights are read from the ROM as the game does. In the US Crystal it looks for some of them in the wrong bank: Tauros gets +40 there. For Kadabra and Sunflora it reads on into the memory of the screen, so there is no fixed answer; no Heavy Ball is shown. The Japanese Crystal has the code of the Japanese Gold and does not do that.
- **Rows** (delta): name, levels and encounter rate on the first line, always one line, in smaller letters where it has to be; the balls below. `place()` sets the columns for the whole pane: equal, as wide as the widest text there can be, so the nth ball has the same x in every row. Three balls stand on one line or below each other, never 2 + 1; four on one line or 2 x 2; more in rows of three. Seen stands above Caught in the whole pane where more balls fit then, or where the longest names would have to be smaller beside them. Rows of four (with decimals: all) may be tighter where that keeps them on one line. Distances: `--ball-*` at the top of that part of `app.css`.
- Everything between balls and lines is a whole number of real pixels at every zoom of the browser. Browsers lay out in 64ths of a pixel and round down, so `place()` writes the width of every column by itself (`--b3` to `--b6`, `--b4t`), the distance to the next one included: no error adds up.
- Rows are written with the text of the map and measured once then; nothing runs in a frame.

## Things that lie on the map
- A visible item is drawn as the Poke Ball of the game, under its outline, on its tile. All of them are balls in the ROMs. `pi` in the map files lists the others: `[x, y, 'ball', 'fossil' or 'amber', key]`: starters, Eevee, the dojo, the Voltorb and Electrode of the Power Plant, the Dragon Fang, the fossils. The Old Amber lies beside the scientist who gives it: picture on its tile, outline and label on his.
- `PICS` in `mechanics.py`; `tests/mechanics_check.py` compares every object with one of these sprites in all six ROMs. Without an entry on the site, so without a picture: the zoo's Voltorb and fossil, in Yellow a ball in Cerulean City and the rival's Eevee.
- Gen 1: the colors of the map, like the boulders. Gen 2: palette 0 (`PAL_OW_RED`) of `MapObjectPals`, `spr.b`. The Electrode of the Rocket base have a sprite of their own and stay an outline.
- `picOf()` in `mech.js` looks a picture up once per map and color scheme; a dot (tiny on the overworld) has none.

## Boulders and rocks, Gen 2
- Their colors are palette 7 (`PAL_OW_ROCK`) of `MapObjectPals`, read from the ROMs by `sprites()` in `mechanics.py`: the day set, or the night set on maps with `nite`.
- Ice Path is nearly black in the game too. All its maps have `PALETTE_NITE` in their header (`data/maps/maps.asm`), so the night set holds at every hour (`ReplaceTimeOfDayPals`). Its own Ice Path palette covers only the background; `LoadMapPals` still takes the objects from `MapObjectPals`. The night set for rocks is (12,9,15), (8,4,5), (0,0,0) of 31.

## The interiors around the overworld (2.5.0)
- `interiors.py` gives every interior a place, from the finished map files: buildings near their door, the floors of one building in a framed block. `python3 interiors.py` writes `inn` (id: tile x, y) and `frames` into the four map files, `build.py` calls it too, `interiors.py check` only compares. Two maps on one spot, or a name that does not exist, stop the build. Move something by hand in `MOVE`: nothing else moves.
- The interiors without a frame stand where `interiors_places.json` has them: `solve_interiors.py` packs all of them at once as near to their doors as they fit, the frames and outdoor maps stay. Cost: the square of each line's length in tiles, as `linesOf()` draws it. Rules: 2 tiles between any two, no two names on one spot at 1:1, nothing further out than before. One spot for both files of a generation, except the five in `APART`, which stand much nearer in Crystal. `build.py` only reads the file. A changed frame that runs into one of them stops the build: pack again (README).
- `MOVE` counts from the packed place. Tried: a lower bound from pricing every tile (LP), 27% below the result and so no proof; the search ends in the same place from many seeds.
- Not placed: Pokemon Center 2F, Trade Center, Colosseum, Time Capsule. They belong to every Center.
- The button (`#roomBtn`, `opts.inside`): `opts.rooms` is null until it is used, `INSIDE` in store.js is what counts until then. Off is the overworld without interiors and lines, with the dashed lines of the insets.
- `linesOf()` makes one line per pair of warps, `drawLit()` the yellow ones: only those of the warp under the mouse.
- The page opens as far out as the overworld goes, all of it in the middle (`farthest()`, delta): the smallest step, or the exact fit on screens where that step is still too large. With the interiors the world is larger, so the scale can differ from the one without. `clamp()` lets the outdoor world stand in the middle where it fits (`region.core`).
- At 1/16 and 1/8 all outdoor maps are one canvas and all interiors another (`world()`). Shrunk blocks come from counted shades (`shades()`), dots from a list per map (`drawDots()`).
- Neighboring outdoor maps round the same whole number, so they share an edge at every scale: no gap and no outline (delta). Interiors have a thin outline.
- Behind an open map is grid paper that does not move (`drawPaper()`), not in the PNG export.

## Zoom
Both maps rest only on whole steps, counted in canvas pixels per map pixel: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Anything between is a gesture or an animation, with one exception: the Fit button shows the map at exactly the scale where it fits (`View.fitted`), kept while panning and resizing; the next zoom goes back to whole steps. It may go below 1/16, the smallest step, when the overworld needs that (Gen 2 on a phone): minus then does nothing, plus goes to 1/16. On screens with a pixel ratio of 2 or more one canvas pixel is 2x2 screen pixels (`density()`), or 1x1 with "Use retina resolution" (`opts.hd`). `realRatio()` and `pageZoom()` allow for Safari's page zoom on iPhones. `tests/zoom.js` checks it.

## Drawing speed (2.4.28)
Map pixels come from chunks: canvases of up to 512 x 512 px, one per map, step and place, kept up to `CACHE_PX`, least recently used out first.
- First use costs, repeats do not. The script of a repeated region frame takes 0.2 ms in the sandbox, the rest is the browser painting. Caching name widths, marker positions or the order of names would gain nothing.
- A tileset is decoded when it is first drawn (`tilePixels()`), its shrunk blocks are made per palette and step (`blockPixels()`). Full size has no such table: `chunk()` takes the pixels straight from the tiles.
- Every chunk is put together in one shared buffer (`sketch`) and lives on a canvas without alpha, so the browser does not have to blend it.
- The head of `gen1/index.html` and `gen2/index.html` asks for the data of the last game before the scripts load (`window.early`); `load()` takes the answer. A wrong guess costs one request. Its address has a `?v=` like the others.
- The host sends files as they are, never compressed. So beside every `NAME.json` lies `NAME.json.gz` (2.4.38, `pack.py`, called by the three build scripts), about a fifth of the bytes. `readJson()` in `data.js` unpacks it with DecompressionStream (Safari 16.4 and up) and takes the plain file when the browser cannot, or when the copy is missing or damaged. It looks at the first two bytes, so a host that sends Content-Encoding and has the browser unpack it does no harm. After a change by hand to a JSON file: `python3 pack.py`. `tests/packed.js` checks every way, `pack.py check` and `tests/release_check.py` fail when a copy is not its JSON, `tests/host_check.py` looks at the published copies.
- Panning (2.4.29): `ahead()` builds the chunks just outside the window between frames, on the side the map is heading for, all round once it rests (150 ms later). A move or glide that changes nothing, at the edge or on a map that fits, draws nothing.
- The glide runs inside the frame that `dirty()` asked for, so its position is on screen in the same frame. It goes on from the last position a frame has shown: `drawn` holds it.
- The glow of missable signs lies on a canvas only as large as the signs need. One as large as the window made a desktop frame with a sign twice as long. On a phone 375 px wide it keeps the window's size: 562.5 canvas pixels are rounded up to 563, the browser squeezes them by one screen pixel, and only a canvas of the same size stays exactly on the map.
- A repeated drag frame has no part left that stands out.
- Tried and left out: chunks of 256 px (frames that reach new ground: worst 9.9 to 3.7 ms in Chromium, no gain in WebKit, and Fit would get other pixels at the seams); `willReadFrequently` chunks (first draw 32 to 18 ms in the sandbox's WebKit, which paints without a graphics card; on an iPhone they may be sent to the graphics card again in every frame, so only with a real device); one shared picture for all small maps (57 draws at 1/16, but the first draw there costs no more than a repeat).
- Zooming (2.4.31): `ahead()` also builds the chunks of the steps above and below once the map rests, and during a zoom those of the step it is heading for (`nextStep()`). Before, up to 36 canvases were made inside the frames in which the level changes, the longest frames of a zoom. Fit from close up crosses several steps in 420 ms and still builds some on the way.
- A flight (`fly()`), a zoom to a step (`settle()`) and a glide take their next position in `frame()`, the frame that shows it, and their first frame already moves. Before, each position was shown one frame late and the first frame stood still.
- Not done: keeping Everything Mode's overlays during a zoom. Dots and lines keep their thickness at every scale, so a stretched copy looks different.
- Measure with `tests/render.js` and `tests/pan.js`, prove equal looks with `tests/same.js`. `tests/zoomcost.js` proves that no zoom frame is drawn twice or has to build chunks (Fit excepted).

## Moving tiles
`anim.py` writes `an` into the map files, `site/shared/anim.js` shows it. The format is in the docstring of `anim.py`.

- Gen 1 (`UpdateMovingBgTiles`): water every 20 frames, or every 21 with a flower one frame later, rotated a pixel right four times and left four times. Which tilesets: byte 11 of the header.
- Gen 2 (`_AnimateTileset`): one command of the tileset's list per frame, so not everything changes in the same frame, and a round is 8 times the length of the list. On a Game Boy Color color 0 of the water palette also goes 0, 1, 2, 1, for every tile with that palette. Flowers have other pictures there.
- All counters start at 0 when a map is opened. Frame 0 is the still picture. In the first round a tile keeps its picture from the tileset until its first turn, so the first round differs from the others.
- Not moving, on purpose: the trees of Ilex Forest (in Crystal only while Celebi is there, in Gold and Silver never) and the flicker of dark caves (only without Flash; the maps show them lit).
- Where: an open map at every step, the overworld from one canvas pixel per map pixel up and only while no map is open (delta). Switches: `world`, `details`. Never with reduced motion, on a hidden page, or in the export, which uses the still chunks.
- One clock per view (`View.t0`), so neighbors on the overworld run in step.
- How: `kindsOf()` sorts the moving cells of a tileset, `motion()` gives the rectangles of one map, `tileSheet()` holds all their pictures in the map's colors. A step at rest is `View.patch()`: only the rectangles that changed are copied to the window. Where marks or names lie over them, those are painted again on a canvas aside and only these spots are copied back. Everything else is `draw()` with chunks of their own (`movingChunk()`).
- That canvas has one box as its clip. A clip of all the spots, over 200 at sea in Gen 2, took WebKit 100 ms a step instead of 20 in the sandbox.
- Between two steps there is only a timer, set to the next frame in which something changes.
- `kanto.idle` does not wait for moving tiles. `kanto.hold(n)` stops them at frame n, 0 is the still picture, null lets them run. `tests/lib.js` holds at 0 in every test unless `start()` gets `moving` = true.
- `tests/gb.js` runs the games' own code on a small Game Boy processor; `tests/anim.js` compares every tileset with it.

## Changing maps
Where the time goes (2.4.32): the browser's layout of the data is the largest part of opening a map, far more than any script. The map's own pixels and `renderInfo()` take a few ms each.
- `.trs` is a multi-column box only where it has two columns. With `columns:1` WebKit laid the trainers out several times: 45 to 27 ms of layout on the longest maps of a phone, 86 to 54 ms for all of `show()`; on ordinary maps no clear difference. Chromium gains a tenth. The old box also rounded its height up to a whole pixel, so in WebKit what follows a list now stands less than 1 px higher.
- The ring after "Show on map" or a door: at full strength (175 to 1600 ms) only its surroundings change, `focusBox()`. Once two frames in a row differ in nothing else (`this.ring`), `draw()` stores them without the ring (`this.still`) and from then on puts that picture back and draws the ring on it. Vignette and shadows over the whole window were the largest part of these frames. Clipping to the surroundings instead was left out: in WebKit lines bleed one pixel out of a clip, more with every frame.
- The ring asks for frames with `dirty(true)`, so finished tiles stay. `ahead()` waits until it is over: building meanwhile made the ring jerky in WebKit (gaps of 180 instead of 115 to 140 ms in the sandbox, with everything shown).
- Closing a map keeps the overworld's tiles, unless completed things are hidden: which ones is decided when a map is opened.
- Tried and left out, no measurable gain in either engine: building the next map's pixels while the finger is still down; laying out a long list's end after the first frame; not drawing the overworld under a phone's open map (its work only moved to closing, 33 to 43 ms after a color change).
- `tests/changecost.js` keeps these true.

## Menus
Where the time goes (2.4.33): laying out rows, and taking them away again, costs far more than making them. So menus keep what is there and put off what nobody sees yet.
- The list of maps: `menuRows()` makes the buttons once per game, sorted with one `Intl.Collator` (`abc`; `localeCompare()` with options took up to 50 ms for the list). `filterMenu()` adds and removes only what differs. The first 30, or as many as fill the window, show at once, the others are `hidden` and `unveil()` shows them 40 at a time, 300 ms after the last letter. All are in the page from the start.
- The data of a map: `renderInfo()` makes the HTML of every part, `writeParts()` replaces only the parts that differ from what was last written for this map. A part is exactly one element. State a player changes on the page (ticks, team, day) has to be in the HTML as well, or a part that is kept would show something else than a new one.
- `blockSheet()`: making an open map `inert` under a menu restyles everything in it, so it happens one frame after the menu has come or gone. `show()` lifts it at once.
- The completion pane: hiding hundreds of rows costs WebKit as much as removing them. Closing moves the pane out of the window (`.leaving`), `clearPane()` removes the rows afterwards, 4 ms at a time.
- Ticks on a phone, where the open map or the pane covers the whole overworld (`covered()`): it is drawn again 300 ms after the last tick (`behind`) instead of in the frame of each one.
- Tried and left out: no hidden tick in unchecked boxes (`::after`), `contain` or simpler boxes for the rows of the pane (no clear gain; the checkboxes and their labels are two thirds of a row), moving the list of maps out of the window like the pane (no gain).
- `tests/menucost.js` keeps these true.

## Everything on the overworld
The Berry and Apricorn trees are part of the map pixels since 2.4.53 (`plant()` in view.js), at every zoom step and in the export.

On by default everywhere (2.4.52; from 2.4.44 on computers only): `opts.layers` is null until the button is used, `opts.all` is worked out from it.

The stack button (`#allBtn`, `opts.all`) draws each visible map's own overlay on the overworld (`drawAll()`), 2.3.0's shops, trades, healers, overworld Pokemon and missable marks included. Under 7 px a tile everything is a dot, exits too: nothing is hidden by zoom while it is on. With a mouse `thingAt()` names what is under it; a tap or click opens the place.

Its speed (2.4.30): a frame had up to 3600 small rectangles or 700 outlines, the same ones as in the frame before. Up to 12 px a tile, map and overlay are now kept together in finished tiles of 256 x 256 canvas pixels (`View.onTiles()`, `tile()`; none where there is only background, `inUse()`), in the same store and under the same limit as the chunks. A pan only moves them; names, glow and the focus ring are drawn on top in every frame.
- A frame is painted directly (`paint()`) when the scale has just changed, after any change of content, and while more than three tiles are missing. `ahead()` makes the tiles between frames.
- `dirty()` means "the content may have changed" and throws the tiles away. Only what merely moves the picture calls `dirty(true)`. New code that changes what is shown needs nothing but `dirty()`.
- During a pan everything on the map keeps the part of a pixel it had when the pan began (`hold`) and moves by whole pixels with the map. `center()` and a new scale take the exact position again, so a map at rest there looks as before.
- `patch()` paints only the surroundings of what is under the mouse.
- From 12 px a tile on there are no tiles: little is in the window then.
- A dot is 6 CSS pixels wide with its dark edge, at every scale (`dotSize`). Without a mouse (the test of "Small buttons", `mouse` in store.js) it has 3 furthest out and grows in line with the scale (delta) up to the size of what takes its place, outline included (`sizeAt()`): a filled tile of 7 px and an item's frame of 9 at 7 px a tile, the marker of an exit, 11.5, at 6, of a map edge at 10. Furthest out is `View.far()`: the smallest step, or the fit where that is smaller, so it differs with window, game and interiors. A finished tile is only a part of the window and takes it from there (`part()`). The white dots of missable things have 4, without a mouse 2 growing to 4. Tree scores have a size of their own. FireRed draws no exit before it is a marker (`opts.all` is off there). What a finger hits stayed as large (`thingAt()`).
- Tried and left out: ready pictures for sight tiles (200 of them 1.6 to 1.3 ms in Chromium, other pixels), a stored order of the names (0.01 ms).
- WebKit without a graphics card pays for every copied pixel (27 ms for a phone's window), so in the sandbox its frames get no shorter, on a desktop even a little longer, although the script takes a third or less. That is why empty tiles are left out: with tiles of 512 px, sea included, a desktop frame took twice as long there. Only a real iPhone can show the difference.
- `tests/all.js` compares tiles with a direct painting after every kind of change; `tests/pan.js ... all` measures.

## Target focus
`drawFocus()` is shared by both canvases and runs after all overlays: a ring with the two `--drop` shadow layers and a neutral black vignette around the target (clear center, .32 at 18% of the gradient, .46 from 50%; reach 75% of the farthest corner). 175 ms in, 1500 ms hold, 600 ms out, starting with the camera flight. Reduced motion keeps the ring still. Nothing is drawn or scheduled once it is over. The option "Selection vignette" (`vig`, on by default) leaves out the vignette only.

## Wide layout
From 1100 px wide, 560 px high and landscape: map left, data right. The media query is in `app.css` and as `wide` in `nav.js`; keep them the same.

## Colors
- GBC: day palettes, with each map's fixed time of day and Crystal's special tilesets. Caves that need Flash use the colors Flash gives.
- GS on DMG and SGB: gray, green, and the SGB palette the game picks. Crystal only runs on a GBC, so its other modes are off.

## Layout
- Kanto's own connections disagree by one block between Celadon City and Route 7, so that one join is one block (32 px) off. Nothing overlaps.
- Dashed boxes are outdoor maps with no direct connection, placed near their entrance: Ruins of Alph, National Park, Olivine Port, Vermilion Port, Mt Moon Square, Tin Tower Roof, Battle Tower Outside (Crystal).
- Left out, with the reason per map from `tests/unreachable2.py`: 13 of 368 in GS, 16 of 388 in Crystal. They are unused beta maps and Crystal's Japan-only mobile rooms. Crystal (JP) has those rooms and leaves out 13.

## Roamers
16 routes. A move picks a neighbour, or 1 time in 8n (n neighbours) any of the 16. A walk (not a jump) never picks `wRoamMons_LastMap`, the map the player was on 2 maps ago; the hint says so. The hint gives 1 in 8n for the tapped route. That is the base chance: when the route from 2 maps ago is one of the neighbours, the game rolls again and a jump gets likelier (certain on Route 39, which has one neighbour). A jump never lands on the map the player is on. Checked row by row against `data/wild/roammon_maps.asm`.

## Mascot
The Shinx is drawn by delta since 2.4.42 (`../mascot/mascot.png`, 44 x 44; `mascot-4x.png` is it four times larger; `shinx.py` no longer makes it), the rest by Wendy. Source `../mascot/`; `mascot-4x.png`, `title-20x.png` (the title in the games' text font), `icon-180d.png` (home screen; drawn by delta in Affinity since 2.4.45, the scripts in `../mascot/homeicon` no longer make it), `embed-256.png` (link preview), `favicon-16.png` and `favicon-32.png` (new in 2.4.43, no longer from `tail_favicon.py`; `embed-256.png` is the whole Shinx five times larger since 2.6.1) are copied unchanged from `../releases/live`.

The roamer button's Suicune sprite (HGSS party icon, two frames, 4 times larger) is `suicune-icon-4x.png` and `suicune-icon-2-4x.png`, also copied unchanged.

