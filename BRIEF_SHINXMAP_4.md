# shinxmap phase 4: shops, trades, missables

delta, verbatim: "Add the mart shop gc stuff to the data tables. Give the trade npcs their own map legend color and a data section with the pokemon stats. Special icon for missable next to anything that exists behind a point of no return. Don't bother with the cinnabar coast or puzzles"

She asked this about Gen 1. Do both generations where the data exists, all from the decomps per version, and keep it to what is listed here.

- Shops: a section per map with stock and prices for marts, department store floors, vending machines, Game Corner coins and prizes (Pokemon with level, TMs, items, coin cost). Per version. Gen 2: stock that changes with story progress or weekday says when, and weekday stock uses the phase 2 weekday section. Marked with whatever clerk or counter position is known.
- Trade NPCs: own legend color and marker, tappable like trainers, scrolling to a trade section: wanted and given Pokemon, nickname, level rule, and the received Pokemon's stats: base stats and types, plus DVs, OT, ID, held item, gender requirement where the game fixes them. State clearly what is random or copied from the traded one. In Gen 1 check for unused trades in the table and leave them out.
- Gift and static Pokemon (Eevee, Lapras, fossils, Snorlax and so on): make sure these are listed with level and how to get them, if not already. Same section style.
- Missable icon: next to every item, trainer, trade, gift or Pokemon that can become permanently unavailable, in lists and on the map, with one line saying after what (example: SS Anne after it leaves). Derive from scripts: point of no return, one-of-two choices (dojo, fossils, starters), one-time static encounters that can be knocked out, trainers or items removed by events. Separate "gone for good" from "choose one" in the wording. Do not mark things that only move or reset. Give the evidence script per entry in the report. An icon legend entry, and a non-color cue.
- Checkboxes for trades, gifts, prizes where one-time, keyed to event flags so save import covers them. Extend the import from phase 3.

Acceptance: counts against the decomp tables for shops, prizes and trades, every missable with its evidence, import still correct, all earlier tests pass, screenshots looked at on phone and desktop. Build only, Wendy publishes.

## Healers (added by delta)

delta, verbatim: "“Healer” square for any nurse joy or npc who does the same"

- Own legend color and marker for every Pokemon Center nurse and every NPC that heals the party, both generations, per version. Tappable like the other markers.
- Find them from the scripts, not from a remembered list. A search for HealParty is a starting point: it gives Red's mom, the Silph Co 9F woman, and Route 26's heal house, but also hits that are not healers you can use (Hall of Fame, story scenes, after-battle heals). Nurses use a separate text command or script, so search for those as well.
- Healing that is not an NPC (Pokemon Tower 5F purified zone, Elm's healing machine) gets the same color with a label saying what it is.
- If a healer only works at some point in the story or only once, say when in its entry.
- Report the list with the script for each, and the ones you excluded and why.

- New sections (shops, trades, gifts) must appear in the phase 2 table of contents.

### Healers: correction from delta, overrides the healer section above

delta, verbatim: "I don’t think healer really needs a whole data section that can just be a colored map tile with a legend label and that’s it imo"

- Colored tile plus a "Healer" legend label only. No data section, no table of contents entry, no tap target, no per-healer entry or note on the site.
- The purified zone and Elm's machine use the same tile and the same label.
- Still find them from the scripts and list them, with exclusions, in the report.

- Crystal's Celebi (Ilex Forest, level 30) stays as a plain overworld Pokemon entry. delta: no reason to write out the GS Ball steps.

## Overworld Pokemon label (from delta's question)
delta asked of the purple "standing Pokemon" square in Victory Road 2F: "is that voltorb" (it is Moltres). The label and a bare number do not tell the reader. So:
- Show the Pokemon's name on the map marker, the way items do, and call the legend entry "overworld Pokémon" in both generations, on every map and in the data heading.
- Pokemon disguised as item balls (Voltorb, Electrode in the Power Plant) are the same category; say in the entry that it looks like an item ball.
- Check the Gen 2 list: Route 29's Rattata looks like the catching tutorial and Lapras in Union Cave comes back weekly, so "one time only" must be per entry from the scripts, and tutorials that cannot be caught must go.
- Gen 1's two Snorlax (Routes 12 and 16) are scripted battles and have no marker in 2.0.1. Add them, and look for other scripted one-time battles missed the same way (Pokemon Tower's Marowak, for example, which cannot be caught).

## Scope rule (delta, overrides anything wordier above)
delta, verbatim: "this is mostly a map reference not a granular how to for every single micro feature". Show what is there and where. No walkthrough steps or explanatory paragraphs on the site; a short label or one short line where a reader would otherwise be misled. Details and evidence go in the report, not the page.
Also delta: "we assume the player already knows How, they are just referencing What".

- Small label fix: rooms shared by every Pokemon Center (Pokemon Center 2F, Time Capsule, Trade Center, Colosseum and so on) are labelled "In Cherrygrove City", which is just the first center found. Say "In every Pokémon Center". Same check for Gen 1's link rooms.

- The hamburger menu status from phase 3 (two totals: site-only and save imported) must stay right when gifts and trades are added: new obtainable species and optional one-time gifts raise the site-only totals, story hand-outs do not.

Run one browser test lane at a time: parallel lanes crashed the sandbox in phase 3 (limit 3 GB, 256 processes).
