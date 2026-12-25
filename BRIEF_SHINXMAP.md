# shinxmap: Johto + GSC Kanto (follow-up to regionmap)

## delta, verbatim
"ok now do GSC johto+kanto. this one should have color toggle as well since GS could run in game boy mode. put all the maps on like wendy.monster/shinxmap/kanto and /johto. the whole project is now called "shinxmap" and the mascot is a shiny shinx, because that yellow works against the purple background and shinx is cute."

Her original request for the Kanto map (BRIEF.md) applies here too, especially: "Every gameplay-accessible map should be discoverable by just clicking around the region and the warp tiles within it."

## Inputs
gsc/pokemon_gold.gbc, pokemon_silver.gbc, pokemon_crystal.gbc (1.0). Full matching decomps in gsc/pokegold and gsc/pokecrystal, read only. Full Gen 1 decomps in gsc/gen1/ this time (last round you had to use GitHub).
Current site: regionmap/ v1.1.0. I changed it since you built it: trainer taps have finger-sized reach, scroll to the team and keep it lit; hamburger list of all maps with filter (tests/trainer.js, tests/menu.js). Keep all of that, for GSC too. delta likes the current design, so extend it, don't restyle it.

## Deliver
shinxmap/site/, static, relative URLs, no ROMs: `/` (small landing page: mascot, name, choose Kanto or Johto), `/kanto/`, `/johto/`. Share code instead of forking it. Leave regionmap/ alone. I will redirect the old /kanto/ URL.
- /kanto/: game toggle RB, Y, GS, C. /johto/: GS, C. My reading of her request; same place in every version on one page.
- GS and C each use their own ROM's maps, warps, items, trainers, wild data. GS mode shows Gold and Silver columns where they differ. Default for /johto/ is GS.
- Color toggle for GS: gray, green, SGB, GBC, each as the real game shows it on that hardware. Default GBC for GSC, SGB for Gen 1 as now. Crystal only runs on GBC: show the other modes disabled with a short reason, don't fake them. GBC uses day palettes, with the correct per-map exceptions (dark caves, indoor, special tileset palettes).
- Johto and Kanto are only joined by warps/scripts/boat/train: crossing over must open the destination map, on the other page if needed, with the version and color kept and Back still working sensibly. Deep links per map would solve this.
- Region view = all connected outdoor maps. Check whether connections agree, as they did in Gen 1. If a group is disconnected or overlaps (islands, lakes, National Park, Route 40/41, Mt Silver), place it sensibly and mark it, don't silently drop it.
- Modal per map: grass wilds by morning/day/night, surf, rods, headbutt and rock smash, swarms, bug contest where they apply, plus roamers; visible items, hidden items, berry/apricorn trees, item balls; trainers with party, moves, held items where data has them, sight lines from the real range; phone rematch teams labelled as such. Scripted gifts and static encounters if you can get them cleanly from the decomp.
- Known issue in the Gen 1 data: gym leader and E4 movesets ignore special_moves.asm (RB) and Yellow's equivalent, so they are wrong. Fix it now in Gen 1, and get GSC right from the start.
- Yellow's SGB mode uses the RB palettes. Switch it to Yellow's own SGB palettes.
- Mascot: a cute shiny Shinx, small original pixel art (yellow where a normal Shinx is blue; check a reference for the ear, tail and foreleg markings). Use it on the landing page, as the favicon/apple-touch-icon, and small in the top bar or map list if it fits at 375 px. It has to read as a Shinx at 32 px. Page titles: "shinxmap".
- Top bar at 375 CSS px must fit hamburger, 4 games and 4 colors on /kanto/. It is full already with 2 games, so rethink it (two rows, or a compact picker), 44 px targets.
- Same constraints as before: iPhone 12 mini, iOS 17.5.1, limited memory, no page zoom, no background-attachment:fixed, bundled fonts, palette in BRIEF.md. Load only the selected version's data.

## Acceptance
Same four checks as BRIEF.md, for all of RB, Y, GS, C: reachability across both pages with every unreachable map explained; data parity against the decomp for wilds, trainers, items and warps; region pixels for one GS and one C map checked against an independent decode; phone and desktop interaction tests in WebKit and Chromium including trainer.js and menu.js, cross-region travel, and Gen 1 regression (Gen 1 data unchanged except the fixes above). Look at your screenshots, including the mascot at 32 px and large. Report sizes and anything you could not verify.
Build only, Wendy publishes. Split independent checks in parallel, each under about a minute. Use checkpoints, this is a big one.
