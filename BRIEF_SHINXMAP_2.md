# shinxmap phase 2 (after the gen1/gen2 build)

## delta, verbatim
"Oh yeah give like, *everything* a checkbox. trainers, items, pokemon seen+caught. Have a global "enable progress tracker" that hides all the checkboxes when not in use. use cookies/localstorage to preserve what you've checked with a full reset button somewhere I won't press by accident. Give the trainer fly glitch tiles their own legend color. Headbutt trees get a color highlight but only when a "show headbutt score" toggle is on"

Extend shinxmap/, same constraints and look as before.

## Progress tracker
- Off by default, no trace of it in the UI while off, and turning it off never loses data.
- Checkboxes: trainers, visible items, hidden items (and berry/apricorn trees, gifts, whatever is listed as an item). Pokemon have two: seen and caught, tied to the species, so checking it in one table shows everywhere.
- Checked things should also look done on the map (dim the marker), and a map or region view should show how far along it is if that stays uncluttered.
- Separate progress per game, since they are separate saves: Red, Blue, Yellow, Gold, Silver, Crystal. Where two games share a view, let her pick which save she is tracking once, near the tracker toggle.
- delta: "Optional setting for the progress tracker "hide completed items" that just omits it from the page and the map render entirely". Off by default, applies to every kind of checkbox. Hidden trainers lose their square and sight line, and numbers of the remaining trainers must not change. A Pokemon counts as completed when caught, not when only seen. Timing, decided by delta: "How about they vanish the next time you open the modal". So a freshly checked thing stays in place, checked and dimmed, in the list and on that map, until the modal is next opened (Back or a warp to another map counts as opening that map). No undo popup needed. The region view may update as soon as the modal closes. Where a list is fully hidden, say "all done" with the count so it does not look like missing data. No effect while the tracker is off.
- delta: ""Show completed items" button on the page (only present when the global hide is active) that injects the completed stuff back, marked with a color to indicate that it is completed". It lives in the map modal, brings completed things back into both the lists and that map in one completed color (plus the checked box, so color is not the only cue), and flips to hide them again. Include the count, and leave it out when nothing on this map is completed. Per visit: opening a map starts hidden again.
- delta: "The page will initialize with the progress tracker and checkboxes disabled, and it's up to users to enable those features. It will remember the settings between page loads though". Persist every option: tracker on/off, hide completed, which save is tracked, headbutt toggle and trainer ID, roamer toggle, plus game and colors as now.
- Phase 3 will import a .sav and check things off from it (do not build that now). So key each trainer, item and gift by its event flag (or missable object flag) where the game has one, and list in the report anything that has none.
- Stable IDs from ROM data, not list order, so a later rebuild cannot shift her checks. Version the storage format.
- iOS Safari can delete script-written storage for sites not visited for a week of Safari use. Check the current rule. Provide a small backup: copy or download, and restore. If storage is unavailable, say so instead of silently losing checks.
- Reset: buried in the tracker settings, states which game it wipes, and needs a deliberate second action (type the game name or similar). Not reachable by a stray tap.

## Trainer fly tiles (gen1)
Own legend color for the tiles where the long range Trainer-Fly works: the tile where stepping puts you in the trainer's sight just as they scroll onto screen, so Start opens before they notice. Derive them from real sight range, facing, movement, obstructions and the screen size in the RB and Yellow source, and require a way to leave from there (Fly/Dig/Teleport). Cross-check against a published list of working trainers and report every mismatch. Do not present a tile as working if you only guess. A short note per trainer in the modal is enough explanation. If other variants (short range, etc.) are cleanly derivable, mention them in the report, don't add them.

## Headbutt (gen2)
"show headbutt score" toggle with a trainer ID field (0 to 65535, remembered). Highlights each headbutt tree in the region view and modals by score for that ID. Source: GetTreeScore and GetTreeMon in gsc/pokecrystal/engine/events/treemons.asm: score from tree coordinates and ID mod 10. Diff 0 = rare (80%), 1-4 = good (50%), 5-9 = bad (10%). Check that pokegold agrees and use the coordinate system the game uses (GetFacingTileCoord, border offset included). Only trees on maps with a headbutt table. Show each tier's species for that map. Three colors that read in every color mode and for colorblind users.
With the roamer toggle and this one, the options need a home: put them with the tracker toggle in one menu instead of crowding the top bar.

## Day of week (gen2)
delta: "The day of week stuff gets its own section in the data table". Every map with weekday-dependent content gets its own section in the modal listing day(s), time of day if it matters, what happens, and where on the map. Find them all from the decomp (every script that checks the weekday, in pokegold and pokecrystal separately), not from memory. Examples: Friday Lapras in Union Cave B2F, Bug Catching Contest days, the day-of-week siblings and their gifts, Goldenrod Underground shops and haircuts, Indigo Plateau rival, Mt Moon Square Clefairy. One-off gifts and items here get tracker checkboxes too. Report the list of scripts found, and any left out with the reason.

delta again: "If anything is like a shitton of data that's unique per day, just give it a row of radio buttons S M T W T F S that switch out the data below it". So: short entries are listed plainly, big per-day sets get that row (real radio group, defaults to today, full day names for screen readers).

## Acceptance
Check off, reload, switch games, back up, restore, reset, tracker off and on, on phone and desktop in WebKit and Chromium. All 10 last digits of the ID against an independent headbutt calculation over all trees. Fly tiles against the published list. All earlier tests still pass. Look at the screenshots. Build only, Wendy publishes.

## Table of contents in the map modal (added by delta)

delta, verbatim: "Add a table of contents to the data table at the very top that hot links all the sections (trainers, wild pokemon, items, exits, etc) - only show things present on this map"

- At the very top of the data table, for every map in both generations. Tapping an entry scrolls to that section inside the modal.
- Only sections that exist on this map in the selected version. Build it from the sections actually rendered, so sections added in later phases (day of week, shops, trades, gifts) appear without extra work.
- It must stay correct when the version changes and when "hide completed items" empties a section or "Show completed items" brings one back.
- Finger-sized on a phone, wraps instead of scrolling sideways, and the section heading must not end up hidden under a sticky header after the jump. Browser back and existing deep links must behave as before.
- Test: for every map in every version, the entries match the rendered sections exactly and each one lands on its heading.

## Navigation rule (delta)
The front page is a game selector. gen1/ and gen2/ have no on-page link back to it or to each other; the browser back button does that. Keep it so in every phase.

## Desktop modal: map left, data right (delta)

delta, verbatim: "Yeah in a landscape layout like that do map left data right. keep it as is for mobile". "Like that" was a 1920x1080 screenshot where the modal is capped at 920 px wide with the map stacked over the data and dead space on both sides.

- Wide landscape windows (about 1100 px and up): modal uses most of the window, map pane on the left at full modal height, legend and data on the right, scrolling on its own while the map stays put. Table of contents at the top of the data pane.
- Phones, including a phone turned sideways, and narrow windows keep the current stacked layout unchanged.
- The map must refit when the layout switches on resize. Trainer tap and table of contents jumps scroll the data pane only. Tapping an entry in the data that points at the map still works.
- Look at tall maps (Route 17), wide maps (Route 25), tiny interiors and large caves at 1920x1080, 1440x900 and 1280x720, both generations.
- delta, verbatim: "Keep some of the overworld map visible on the edges". So the wide modal is not full-bleed: leave a clear margin of the dimmed region map on all sides (roughly 5% of the width left and right, less top and bottom), and clicking that margin still closes the modal.

## Scope rule (delta, overrides anything wordier above)
delta, verbatim: "this is mostly a map reference not a granular how to for every single micro feature". Show what is there and where. No walkthrough steps or explanatory paragraphs on the site; a short label or one short line where a reader would otherwise be misled. Details and evidence go in the report, not the page.
Also delta: "we assume the player already knows How, they are just referencing What".
