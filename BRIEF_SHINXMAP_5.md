# shinxmap phase 5: export PNG

delta, verbatim: "there should be a little “export PNG” button on any map page that gives us the standalone render from our original tool for that map"

The original tool is `area_overview.py` in this folder (canonical copy; README.md explains it). Run it for a few maps first (route, cave, gym, town) and look at the output: that image is the target.

- Small button in every map modal, both generations. Result: one PNG with the same layout as the original: title bar in the game's font, map at whole-number scale with doors, items, hidden items, trainers and sight lines, then the grid of encounters, fishing and trainers.
- Build it in the browser from the page's own data, so it uses the version and color mode on screen, and needs no server. Gen 1 output should match the original tool closely; put them side by side and list the differences. Do not edit area_overview.py.
- Gen 2 has no original. Use the same layout with Gen 2's data (time of day, headbutt, rock smash, trees and so on).
- Include sections added in phases 2 to 4 only where they are map facts (shops, trades, gifts). No checkboxes, progress or save data in the image.
- Sprites or fonts must load from the site. Watch iOS Safari's canvas limits (delta has an iPhone 12 mini, iOS 17) on the largest maps; lower the scale rather than fail, and never give a blank image.
- iPhone: open the share sheet with the file so it can be saved to Photos, with a fallback that shows the image to long-press (selection and touch-callout are switched off site-wide, so enable callout on that image). Desktop: plain download. Name: shinxmap-<game>-<map>.png.
- Scope rule: "this is mostly a map reference not a granular how to". No extra text on the page.

Acceptance: export every map in every version without error, blank or cut-off content; compare text in the exports' source data with the page; look at the largest, smallest, wordiest and an empty map in both generations; WebKit and Chromium. Earlier tests still pass. Build only, Wendy publishes.

Run one browser test lane at a time: parallel lanes crashed the sandbox in phase 3 (limit 3 GB, 256 processes).

## Optimization pass: delta's extra wishes (2026-12-24)
delta: "make sure the optimization pass takes special care to minimize per-frame operations, dont render anything if youve already rendered it, but also try to get panning and zooming super smooth".
- Applies most to the overworld with "show everything" on (opts.all, live since 2.2.28): drawAll, drawMapOverlay, drawRegionOverlay and the place names redo all their work every frame, including measureText, tally() and sorting the maps.
- delta uses an iPhone 12 mini (iOS 17 Safari, often at 75% page zoom) and a 2560 px wide desktop. Keep canvas memory within what iOS Safari allows.
- delta once saw jittery panning on the desktop with the toggle off, gone after a reload. Cause unknown. Look for anything that builds up over a long session (chunk cache, animation loops, repeated dirty() calls).
- Still visually identical at rest. Whole zoom steps stay.
- Report before/after: work per frame, median and worst frame time while panning and zooming, toggle on and off, phone and desktop size, Chromium and WebKit.
