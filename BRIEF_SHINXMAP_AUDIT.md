# shinxmap: game data correctness audit (last task)

delta, verbatim (2026-12-25): "add a 'game data correctness audit' that concerns both the data and its labeling in the gui at the end, cross reference all six roms"

Two halves, for Red, Blue, Yellow, Gold, Silver and Crystal separately:

1. Data. Read the facts out of each of the six ROMs with code that shares nothing with the site's exporters, and compare every value the site holds: wild tables, rates, levels, fishing, headbutt, rock smash, swarms, contest, roamers; trainers with teams, moves, positions, sight, rematches; items, hidden items, gifts, trades, overworld Pokemon, shops, prices, coin prizes; doors, map edges, holes, connections; palettes; healers; Fly glitch tiles; weekday events; missable marks. Use the decompilations for script logic (what sets or clears an event) and tie each back to bytes in the ROM.
2. Labels. For each game, read what the page actually shows (all maps, legend, tooltips, sections, chips, checkboxes, menu counts) and check that the words mean what the data says: right name and version, right category, right count, right "only", "after", "gone" and "choose one" wording, nothing listed under the wrong game, nothing the games contradict.

Known example of what to look for: Sailor Jeff (FAST_SHIP_B1F) had no missable mark because the exporter looked objects up by tile and Teacher Shirley stands on the same one. Hunt for the whole class: lookups by position or name, two objects on one tile, flags shared by several people, things that come back, story battles that cannot be skipped, version differences between Gold and Silver or Red and Blue hidden by a shared file.

For every category also check the other direction: things in the ROM that the site does not show at all. List them; add only what fits delta's rule "this is mostly a map reference not a granular how to".

Fix clear errors with evidence (ROM offset or source line). List judgement calls for delta instead of deciding. Report counts checked per game and category, every mismatch and what was done. No filler text on the page.

Build only, Wendy publishes. The comparison code stays in tests/ so it can be run again.

## Found in phase 6 (2.4.27), not fixed on the maps
- Crystal, Kurt's House: none of the apricorn balls are listed. The script uses `verbosegiveitemvar`, which gsc_more.py/gsc_export.py do not read. Gold and Silver have them.
- Gold and Silver share one entry list for the wings, so both games show both wings at both places. Gold: Rainbow Wing at Radio Tower 5F, Silver Wing in Pewter City. Silver: the other way round (`checkver` in both scripts). comp_build.py has the right split in OFF.
