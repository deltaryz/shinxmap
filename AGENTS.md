# shinxmap: notes for agents

Interactive map reference and progress tracker for Pokemon Red, Blue, Yellow, Gold, Silver and Crystal. A static site, live at https://shinxmap.net. Owner: delta. Repo: https://github.com/deltaryz/shinxmap.
This file is what the code does not tell you. The rest:

| Question | File |
|---|---|
| Files, script order, inputs, build and test commands, release steps | `shinxmap/README.md` |
| Data formats, keys, storage, the game rule behind each mark and number | `shinxmap/notes/details.md` |
| Every check, error, fix, known flaky test, and what was never checked | `shinxmap/notes/checks.md` |
| Audits against the ROMs, running games, saves and guides, with sources | `shinxmap/notes/audit-2.4.34.md`, `audit-2.md`, `sources.md` |
| Every event with its flag; what shops, trades and missable marks rest on | `shinxmap/notes/events.md`, `evidence-2.3.0.md` |
| Item and move lines (made by `tips.py`, do not edit there) | `shinxmap/notes/tooltips.md` |
| Specs of the first phases. History: this file and `notes/` win when they differ | `agents/BRIEF_SHINXMAP*.md` |

## What it does
- Overworld of the region with every interior beside it, connections, moving tiles, four color schemes. A button each hides the interiors, the connections, the names and the signs. Roamer paths in Gen 2.
- An open map, with buttons for its names and for everything on it: encounters, trainers with teams and lines of sight, items, hidden items, gifts, overworld Pokemon, shops, trades, exits, events, locks, obstacles, services, prerequisites, weekday entries, headbutt trees by trainer ID, missable marks. Export as PNG. Tooltips on items and moves, mouse and Tab only.
- Tracker per game, completion pane with merging, Trade required and Unobtainable, import of saves, savestates and zip files, backup and restore.

## Folders
In git: `shinxmap/`, `mascot/`, `old-renderer/`, `agents/`. The others exist only in the workspace; a build needs the ROMs and disassemblies listed in `shinxmap/README.md`, "Inputs for a data build".
- `shinxmap/`: source, build scripts, tests, notes. `shinxmap/site/` is the finished build. Game data is in `site/gen1/data/` and `site/gen2/data/`, shared tables in `site/shared/saves.json` and `comp.json`. What the build found or left out: `build_report.json`, `saves_report.json`.
- `releases/live/`: exact copy of what is published, including hotfixes newer than `shinxmap/site/`. When they differ, live wins: port it, never overwrite it.
- `releases/<version>-site/`: snapshots. Do not edit.
- `mascot/`: Shinx, title and icon art, made by scripts (`shinx.py`, `title.py`, `tail_favicon.py`).
- `old-renderer/`: the encounter map tool shinxmap grew out of. The build imports it and reads its fonts and `rom_font*.png`; it takes ROMs and disassemblies from the repo root.
- `pokemon_*.gb`, `pokered/`, `pokeyellow/`, `pokered_ref/`, `gsc/`, `shinxmap/sym/`: ROMs, disassemblies and symbol files the data comes from.
- `saves_ref/`, `saves_web/`: private. Nothing from them (trainer names, IDs, file names, contents) goes into the site, tests, README, screenshots or reports.

## How to write code here (delta, 2026-12-31, standing for every task)
delta: "Despite the frontend being modern html css js, you need to bring a different mentality and ethos and architecture, one that is more in line with low level ASM or C programming. Design everything as if every byte is precious, every CPU cycle is precious. Use the wisdom and lessons that were essential in 80s and 90s programming."
delta, 20:00 PST the same evening: “code like you’re making a rust compiler for the amiga 500 that british teenagers will input by hand from a magazine”
- Code that runs per frame, per pointer move or per label allocates nothing: no new arrays, objects, closures, strings or canvases. Fixed buffers and typed arrays, an index instead of an object, slots that get reused.
- Work out once, look up after: tables, atlases, prepared pictures. Draw only what changed.
- Every cache has a fixed size and a known cost in bytes. An iPhone 12 mini has to hold all of it.
- Spread unavoidable work over frames; nothing heavy starts in the frame that answers a finger.
- Downloads count too: no libraries, no unused bytes in code or data.
- Tiny gains are welcome, but never at the price of a wrong picture, jitter, throttled row animations or a changed feel. Correct first, and say in one line why a trick is there.

## Who does what
- Workers build and test. Only Wendy publishes, from `../sites/shinxmap/`.
- Small tweaks are made by Wendy, in the source and the published copy at once. A running task gets them as a correction.
- Read `git log` before you start: another worker or delta may have changed the same file.
- The host does not serve index.html for subfolders: link to `gen1/index.html`, not `gen1/`.
- Every change to a js, css or image file needs a new `?v=` in all three html files.
- The scripts of a page share one scope: a second function of the same name silently replaces the first. `NODE_PATH=... node tests/back.js gen1` and `release_check.py` find it.
- After any change in `site/`, run `python3 pwa.py site VERSION`: with a wrong checksum in `sw.js` no browser stores that version, so nothing works offline and no update takes over.

## Traps in the code
- The scripts in `site/shared/` share one global scope and load in a fixed order (README). A new file needs a script tag in both `gen1/index.html` and `gen2/index.html`.
- `kanto.idle` tells the tests that nothing moves: a new animation has to end in it. Moving tiles never end and are left out: the tests hold them still with `kanto.hold(0)` (`tests/lib.js`).
- The media query for the wide layout is in `app.css` and as `wide` in `nav.js`; `drawFocus()` in `draw.js` repeats the `--drop` shadow. Change both.
- Storage keys and the keys of checked entries are never renamed, renumbered or reused.
- Most data files are made by scripts: change the script or its lists (`mechanics.py`, `tips.py`, `interiors.py`, `rules.py`), not the JSON. After a change by hand run `pack.py`: the page loads the `.gz` copies.
- `rules.py` and the page can hold the same rule twice, as with the rival's starter (`WEAK` there, `playerStarter` in `info.js`). Fix both. A test can hold the same mistake: take the expected value from the game, not from the page.
- Showing or hiding interiors must never move the view (`stay()` in `view.js`).

## Data rules
- Facts come from the ROM, the disassembly or the running game, never from memory. Guides are leads, not proof.
- Leave out what a player can never reach or get, by tile and by version, not by a list (`tests/water_reach.py`). If the game allows it by an odd route, it stays.
- A line on losing, leaving or beating something says what the game does: "Disappears after the battle, win or lose", "Disappears when defeated, caught, or player runs" and "Disappears when defeated or caught" are three different cases (`tests/emu/ends.py`).
- Whatever can be missed for good has a mark. An event nobody can still get in some save is left out, unless something that counts is lost with it.
- Every check, and every error it finds, gets a row in `shinxmap/notes/checks.md`.

## Design rules from delta
- It is a map reference: what and where, not how. Labels, at most one short line of text. No tutorials. A tooltip calls its own item "this", not "it".
- No hint toasts.
- No "about" or "roughly" when the exact number is in the ROM.
- Never print a sentence that says something is absent, empty or not counted. Leave the element out.
- No obvious statements, no walls of text. Break lines when there is more than one point.
- Anything with variants (time of day, rod, weekday, team) is one row of buttons that swaps the data below it, both in one box: `tabs(bar, body)` in `info.js`.
- Boxes, rows and tables line up with the edge of the heading above them.
- One game at a time: the map only shows what is in the selected version (Red, Blue, Yellow, Gold, Silver, Crystal). What a version lacks is listed only in the completion pane, and merging games happens only there.
- The count beside a map name is everything on it: items, hidden items, gifts, trainers, events, every species. Locks, rematches, shop goods and daily things do not count.
- Totals: items, trainers and events are everything one cartridge and one save can do; Seen and Caught are out of 150 and 249, as the games' own diploma asks, without Mew and Celebi. A choice (starters, fossils, what gets the only Fire Stone) counts once. In the completion pane Pokémon has the species a save gets alone, Trade required the others, also the options not taken, and Unobtainable what no intended play gives, in no total. Merged games trade with each other and have one pick each. No mode and no switch.
- Section order: prerequisites, events, Pokemon categories, Roaming last of them, trainers, items, hidden items, locks, obstacles, service, shops, trades, gifts, the rest, exits.
- A map opened from an exit or an entry opens zoomed in on it; a tap on open ground shows the whole map. What was clicked last keeps a thick yellow outline with a soft glow.
- Never light up every line of a town at once.
- Making something faster must not change how it looks. Animation runs at the display's own refresh rate.
- Map zoom rests only on whole steps in real screen pixels: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... In between is allowed only during a gesture or animation, and after the Fit button, which is exact on purpose (delta, 2.4.1) until the next zoom. No other scaling tricks on the maps.
- Everything that floats over the map uses the `--drop` shadow. Dark pink-purple palette, no DejaVu or Liberation fonts.
- Controls look raised: 3px corners, a soft gradient (`--up`) over the background color, a shallow shadow (`--lift`); what is on keeps the same gradient over its own color, and only a button that is held down is sunk (`--in`, `--sink`). The roamer button stays a circle.
- On the maps, call the player "the player", never "you". The trainer tips on the front page do say "you".
- A new icon or picture: show delta a PNG before it goes in.
- Do not swap in a different approach or workaround without asking delta first.

## Before saying it is done
- Phone (375 wide, WebKit) and desktop, both gens, no script errors, at least one map opened and closed.
- Tracker changes: tick, untick, reload, hide completed, backup and restore, and that no other game changed.
- The worker sandbox has 3 GB and 256 threads: two browsers at most (`tests/suite.js` keeps to that). Leftover browsers use up the threads, and then WebKit "crashes" on a new page.
- `tests/last_run.txt` is written by `suite.js` only, never by hand.
- Look at the screenshots, do not only take them. Say what was not tested; nothing here runs on a real iPhone.

## Later, not now
- After 1.0: follow a running game, from an emulator on the page or a small bridge to RetroArch or mGBA. Gen 3. Do not start either without delta asking.

## Git
- Repo root is this folder. Author (`user.name`) is the exact model that did the work, with version (`Claude Opus 5.6`, noreply@anthropic.com); check `git config user.name` first, an older name may be left. Commits by hand are `deltaryz`. Workers commit locally only.
- Pull before working on anything and before every commit: delta edits files on GitHub by hand (root `README.md` first). Workers have no key, Wendy fetches into `origin/main`. Check `git log main..origin/main`; if it lists anything, merge or rebase that first and never overwrite delta's edits.
- `main`: source and builds. Commit each finished step with a message that says what changed and why. Commit only what passed its tests; mark unfinished work as `wip:`.
- `live`: what is published, one commit per publish, written with `./commit_live.sh "message"`. `git diff main live -- shinxmap/site` shows hotfixes not ported yet.
- `.gitignore` is an allow list, plus ROM, save, state, patch and archive extensions that stay out of every folder. Those come last in the file, so no allow line can bring them back. Never add ROMs, saves, decompilations or release snapshots, and never rewrite history.

## Test budget (delta, 2026-12-24)
"i dont want one single iteration to take two hours", "maybe dont run literally every test every time".
- All browser tests run on doritobox, always (delta: "make sure any tests always happen on doritobox"). Workers cannot reach it: they report the commands, Wendy runs them there.
- Small change: only the test files it touches, one engine, one screen size. About 2 minutes.
- Release: data and save checks, every feature once in WebKit on phone size only (delta: "strip it to just mobile"), plus one page-load check on desktop. Target 10 minutes, hard limit 15. The release list in `tests/suite.js` does not have `ways.js`, `fruit.js`, `hover.js`, `picked.js` and `won.js` yet: run them on their own when their feature changed. Known flaky tests are in `shinxmap/notes/checks.md`.
- The full matrix (both engines, both sizes, both generations) only when the drawing, zoom or gesture code was rewritten.
- Do not rerun passed tests because an unrelated text or style changed. Name what was not run in the report.
