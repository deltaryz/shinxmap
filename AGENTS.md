# shinxmap: notes for agents

Interactive map reference for Pokemon Gen 1 and Gen 2, live at https://wendy.monster/shinxmap/. Owner: delta.
Read `shinxmap/README.md` for the files and commands, `shinxmap/notes/details.md` for data formats and game rules. This file is what the code does not tell you.

## Folders
- `shinxmap/`: source, build scripts, tests. `shinxmap/site/` is the finished build.
- `releases/live/`: exact copy of what is published, including hotfixes newer than `shinxmap/site/`. When they differ, live wins: port it, never overwrite it.
- `releases/<version>-site/`: snapshots. Do not edit.
- `mascot/`: Shinx, title and icon art, made by scripts (`shinx.py`, `title.py`, `tail_favicon.py`).
- `old-renderer/`: the encounter map tool shinxmap grew out of. The build imports it and reads its fonts and `rom_font*.png`; it takes ROMs and disassemblies from the repo root.
- `gsc/`: decompilations and ROMs the data comes from. `agents/BRIEF_SHINXMAP*.md`: spec of each phase.
- `saves_ref/`: private. Nothing from it (trainer names, IDs, file names, contents) goes into the site, tests, README, screenshots or reports.

## Who does what
- Workers build and test. Only Wendy publishes, from `../sites/shinxmap/`.
- Small tweaks are hotfixed live by Wendy and then sent to the running task as a correction.
- The host does not serve index.html for subfolders: link to `gen1/index.html`, not `gen1/`.
- Every change to a js, css or image file needs a new `?v=` in all three html files.

## Traps in the code
- The scripts in `site/shared/` share one global scope and load in a fixed order (README). A new file needs a script tag in both `gen1/index.html` and `gen2/index.html`.
- `kanto.idle` tells the tests that nothing moves: a new animation has to end in it. Moving tiles never end and are left out: the tests hold them still with `kanto.hold(0)` (`tests/lib.js`).
- The media query for the wide layout is in `app.css` and as `wide` in `nav.js`; `drawFocus()` in `draw.js` repeats the `--drop` shadow. Change both.
- Storage keys and the keys of checked entries are never renamed, renumbered or reused.

## Design rules from delta
- It is a map reference: what and where, not how. Labels, at most one short line of text. No tutorials.
- No hint toasts.
- No "about" or "roughly" when the exact number is in the ROM.
- Never print a sentence that says something is absent, empty or not counted. Leave the element out.
- No obvious statements, no walls of text. Break lines when there is more than one point.
- Anything with variants (time of day, rod, weekday, team) is one row of buttons that swaps the data below it, both in one box: `tabs(bar, body)` in `info.js`.
- Boxes, rows and tables line up with the edge of the heading above them.
- One game at a time: the map only shows what is in the selected version (Red, Blue, Yellow, Gold, Silver, Crystal; from phase 5 on). What a version lacks is listed only in the completion pane, and merging games happens only there.
- The count beside a map name is everything on it: items, hidden items, gifts, trainers, every species. Rematches, shop goods and daily things do not count.
- Totals without Full Completion Mode: everything one cartridge and one save can do, without a second player: also evolving, breeding, HMs, key items and story items. Seen also counts what is only shown: trainers' teams, the rival, Pokedex entries on signs. 100% is always possible; a choice (starters, fossils, what gets the only Fire Stone) counts once. With it (switch in the completion pane, off by default) they cover everything. Only the switch changes the mode, never an import, undo or reset, and switching changes no tick.
- Section order: Pokemon categories, Roaming last of them, items, hidden items, trainers, the rest, exits.
- Map zoom rests only on whole steps in real screen pixels: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... In between is allowed only during a gesture or animation, and after the Fit button, which is exact on purpose (delta, 2.4.1) until the next zoom. No other scaling tricks on the maps.
- Everything that floats over the map uses the `--drop` shadow. Dark pink-purple palette, no DejaVu or Liberation fonts.
- Controls look raised: 3px corners, a soft gradient (`--up`) over the background color, a shallow shadow (`--lift`); chosen and pressed ones are sunk (`--in`, `--sink`). The roamer button stays a circle.
- Call the player "the player", never "you".
- Do not swap in a different approach or workaround without asking delta first.

## Before saying it is done
- Phone (375 wide, WebKit) and desktop, both gens, no script errors, at least one map opened and closed.
- Tracker changes: tick, untick, reload, hide completed, backup and restore, and that no other game changed.
- The worker sandbox has 3 GB and 256 threads: two browsers at most (`tests/suite.js` keeps to that). Leftover browsers use up the threads, and then WebKit "crashes" on a new page.
- `tests/last_run.txt` is written by `suite.js` only, never by hand.
- Look at the screenshots, do not only take them. Say what was not tested; nothing here runs on a real iPhone.

## Later, not now
- Emulator on the page (own ROM and save) that updates the map while playing. Do not start without delta asking.

## Git
- Repo root is this folder. Author is the model that did the work, by name (`Claude Opus 5.6`, noreply@anthropic.com), set per commit if it differs. Workers commit locally only.
- Pull before working on anything and before every commit: delta edits files on GitHub by hand (root `README.md` first). Workers have no key, Wendy fetches into `origin/main`. Check `git log main..origin/main`; if it lists anything, merge or rebase that first and never overwrite delta's edits.
- `main`: source and builds. Commit each finished step with a message that says what changed and why. Commit only what passed its tests; mark unfinished work as `wip:`.
- `live`: what is published, one commit per publish, written with `./commit_live.sh "message"`. `git diff main live -- shinxmap/site` shows hotfixes not ported yet.
- `.gitignore` is an allow list, plus ROM, save, state, patch and archive extensions that stay out of every folder. Those come last in the file, so no allow line can bring them back. Never add ROMs, saves, decompilations or release snapshots, and never rewrite history.

## Test budget (delta, 2026-12-24)
"i dont want one single iteration to take two hours", "maybe dont run literally every test every time".
- All browser tests run on doritobox, always (delta: "make sure any tests always happen on doritobox"). Workers cannot reach it: they report the commands, Wendy runs them there.
- Small change: only the test files it touches, one engine, one screen size. About 2 minutes.
- Release: data and save checks, every feature once in WebKit on phone size only (delta: "strip it to just mobile"), plus one page-load check on desktop. Target 10 minutes, hard limit 15.
- The full matrix (both engines, both sizes, both generations) only when the drawing, zoom or gesture code was rewritten.
- Do not rerun passed tests because an unrelated text or style changed. Name what was not run in the report.
