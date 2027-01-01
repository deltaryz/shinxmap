# shinxmap: history

How things were and why they are no longer so. Nothing here describes the code of today: that is in `details.md`, `drawing.md` and `frlg.md`. Read it before you bring an idea back. Checks and errors: `checks.md`.

## Zoom out of finished layers ("veils"), 2.19.43 to 2.19.57
Four parts, touch screens only (`mouse.matches` false) unless it says otherwise. Computers keep painting as before.
**Zoom out of finished layers ("veils"): taken out again after 2.19.57.** In a browser a pinch was slower with it than without (frames over 25 ms: WebKit 3 to 12%, Chromium 10 to 29% on Red): laying window-sized canvases over each other cost more than the dots they saved. It is `../scratch_mock/perf1/undo/zoom_layers_back.diff`, its test `../scratch_mock/perf1/part_A/veils.js`.

## The undo patches of the two performance passes (after 2.19.57 and 2.19.59)
Each part has its own patch in `../scratch_mock/perf1/undo/`, see `HOWTO.md` there.
Every change is a group in `../scratch_mock/perf2/edits.py` and has its own patch in `../scratch_mock/perf2/undo/`; `HOWTO.md` there. What it answers: `../scratch_mock/perf2/pass1_compared.txt`.

## Limits on new names, before the ripple (2.19.67 to 2.19.73)
- **A few new names a frame** (delta, after 2.19.67: a hitch where the names of the exits come in, only the first time). There are no pictures of names, they are written onto the map's canvas in every frame, and all of 50 to 100 came in one. Then at most `NEWCOMERS` = 2 a frame on the overworld (6 at first), `FEWER` = 1 when the script of that frame has taken 8 ms already (`queued()`), names of places included, the nearest to the middle of the window first. It is a number and not only a time because an iPhone does the drawing after the script. In `fadeNames()` for wheel, pinch and drags, in `castNames()` for flights; a flight that ends before all are there hands them over (`half`). One that waits has its place and the others keep clear of it. Not limited: the first picture of a game, reduced motion, an open map.
It was replaced by a length in time, `RIPPLE`: 2 a frame took 900 ms in Goldenrod City and 1,217 ms in Silph Co (drawing.md, "The ripple").

## Names copied from prepared pictures while the map moves (2.19.76 to 2.19.78)
`stamped()` in `draw.js`, its test `tests/stamps.js` (in git until 2.19.83). No gain in time in WebKit, and some 20 to 60 pixels a frame off by up to 56 of 255. Names are written in every frame again.

## Everything Mode, Full Completion Mode, one page a generation
The stack button, once called Everything Mode, is on by default since 2.4.44 on computers and 2.4.52 everywhere. `opts.full`, a second way to count, was there until 2.12.4. Before 2.4.0 a page showed a pair of games at once and marked what belonged to one. What is stored of these is still read, or falls away with the next save of the options.

## Backgrounds as large as the window (between 2.19.57 and 2.19.59)
Pass 1 copied a finished background; WebKit without a graphics chip pays per copied pixel, so dragging got slower. Plain stripes since (`sky()`).
