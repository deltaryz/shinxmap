# shinxmap: six performance sessions

delta, verbatim (2026-12-25): "have it like dedicate a full session to each of these categories: map rendering in general, panning, the everything mode specifically, zooming, changing maps, navigating menus / do not change appearance, but put time into profiling performance and squeezing gains from each thing"

Also delta: "honestly i am impressed at how good it already runs, even with all layers on my iphone doesnt actually chug that much / but damn it im gonna squeeze anything i can get", and earlier: "minimize per-frame operations, dont render anything if youve already rendered it, but also try to get panning and zooming super smooth".

One task per category, in this order:
1. Map rendering in general (chunks, block pixels, zoom levels, memory, first load)
2. Panning (drag, glide, edges, wheel/trackpad)
3. Everything Mode (opts.all)
4. Zooming (buttons, pinch, wheel, fly, Fit)
5. Changing maps (open, follow a door, back, Show on map, switching version and palette)
6. Navigating menus (map list, filter, Options, completion pane, sections of a long map page, checkbox ticks)

For each one:
- Profile first, on the current live site, and write down where the time goes. Then fix the largest costs, measure again, repeat until what is left is not worth its complexity. If a change gives no measurable gain, take it out.
- Appearance and behaviour do not change. Compare screenshots before and after (at rest, all palettes, both generations); differing pixels must be 0 or explained.
- Devices that matter: iPhone 12 mini, iOS 17 Safari, sometimes 75% page zoom; a 2560 px wide desktop. Stay within iOS Safari canvas memory.
- Edge blinks and slowdown over time are no longer seen by delta. Do not hunt for them; only make sure memory and frame time stay flat.
- Keep the code easy to read (see AGENTS.md).
- Test budget in AGENTS.md applies to tests. Profiling may take longer, but each run about a minute.
- Report per category: median and worst frame time or response time before and after, phone and desktop size, Chromium and WebKit, and what was tried and dropped. Say that sandbox numbers are not iPhone numbers.
- Leave a separate finished copy in releases_worker/perf-<n>-site with hashes, on top of the newest live version. Build only, Wendy publishes.
