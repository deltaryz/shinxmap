# shinxmap: delta's answers to the audit's open points

Base: live 2.4.34 (main df19798, branch live f295934). Next version 2.4.35. Build only, Wendy publishes. Leave the finished copy in releases_worker/gifts-site with gifts.SHA256SUMS.
Delta's words: "1 gifts on map everywhere / 2 nights only yes / 3 mark them all / 4 fix / 5 always say 'pokemon center' / 6 sure". The points as Wendy sent them:

1. Gen 1 gifts from people (HMs, rods, Master Ball, about 40) only show in the completion pane; Gen 2 has them on the maps. Show them on the maps in all three Gen 1 games, the same way as Gen 2 (mark, label, Gifts section, legend, tick, missable note where true, PNG export, map totals).
2. Say "Night only" for the things that are: Officer Keith (Route 34), Officer Dirk (Route 35), Crystal's PokéFan Jaime (Route 39), TM03 Curse in Celadon. If you find others of the same kind in the ROMs, include them; day or morning only as well.
3. Celadon Mart Roof (Gen 1): mark all three vending machines, without listing the same shop three times.
4. Celadon Game Corner (Gen 2): show the man who gives 18 coins, like Gen 1's coin gifts.
5. "Pokémon Center" everywhere, both gens (delta typed it without the accent; the site already writes Pokémon). Same for "Pokémon Tower" and other names with Pokemon in them. Old links with the old name must still open the map.
6. Short unlock conditions: move tutor (Hall of Fame and Coin Case), the rival at Indigo Plateau and in the Dragon's Den (after the Mt Moon battle), Silph Co 9F healer (until Giovanni is beaten), and others of that kind you already know of.

Also: delta read "Gone after the battle, whatever the result" on Snorlax, Sudowoodo, Ho-Oh and Lugia as if they were not shown. Word it so it is clear there is one chance, short, for example "One battle only, whatever the result". Keep them displayed.

Rules: map reference, what and where, not how-to. No filler, no "about", no "you". Values from the ROMs. Existing ticks must carry over: the keys used by the completion pane for these gifts stay the same, so something ticked in the pane is ticked on the map, and totals do not count anything twice. No appearance changes beyond this. Tabs use tabs(), tables sit on the heading edge.
Tests: the small-change budget in AGENTS.md, plus data checks, and a check that a fully ticked 2.4.34 save stays ticked. Say what was not run.
