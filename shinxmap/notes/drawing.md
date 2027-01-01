# shinxmap: how the map is drawn

For whoever changes `view.js`, `anim.js`, `draw.js` or the maps' part of `frlg.js`. What a user sees and delta asked for stands with the reason; what was tried and is gone is at the end or in `history.md`. Times are from Node or the sandbox unless a device is named: no number here is from an iPhone. Versions in brackets say when a thing came in.

Contents: One frame · Words · Zoom steps and density · Pieces of the map · Finished tiles · The moving frame · Names (where, which, sizes, sliding, buttons) · While the scale changes · Flights · Coming and going (fades, ripple, all at once, under fading names) · Moving tiles · The ring · The glow · Memory · Traps of the browsers · Checking a change · Tried and left out

## One frame
There are two views, both a `View` (`view.js`): `region`, the overworld, and `local`, the open map. Each has one visible canvas (`v.c`), and nothing is drawn outside of a frame.

1. Something happens. `dirty()` says "the content may have changed" and throws the finished tiles away; `dirty(true)` says "the picture only moved". Either asks for one frame, however often it is called.
2. `frame(now)`: a running glide, flight (`fly()`) or zoom to a step (`settle()`) takes its next position here, so what is on screen is never a frame old. Then `draw()`.
3. `draw()` chooses the cheapest way to the same picture, in this order:
   - only the ring of a target has changed: the stored picture without it is put back (`v.still`);
   - a flight is on: the ground, and two stretched pictures of what stands on it (`castThings()`);
   - only names are still coming or going: what lies below them is copied (`landedOn()`), in browsers other than Apple's painted on a canvas of its own first (`onBelow()`);
   - the overworld with its layers at less than 12 px a tile, or a drag: finished tiles (`onTiles()`), or a picture standing in for those that are missing (`fill()`);
   - else `paint()`: `ground1()` lays down the pieces of the map (`chunk()`, `world()`), then `things()` the lines, dots, frames and markers.
4. Names come last, written anew in every frame (`drawNames()`, `drawTags()`), then the mark under the mouse, the ring (`drawFocus()`) and the glow on its own canvas.
5. `trimChunks()` keeps the store below its limit. `ahead()` uses the time between frames for what the next ones will need: pieces, tiles, sheets, names.
6. If anything is unfinished (`fading`, `coarse`, `tags.late`, `landed`) the frame asks for the next one. **The picture at rest is the last of these, and it is painted as if from nothing**: no copy, no tile of a drag, no stretched picture is left on screen.

Moving tiles do not go through this: between two frames a timer calls `tick()`, which copies only the rectangles that changed (`patch()`, `anim.js`).

Where to begin: a new thing on the map goes into `things()` by way of `drawRegionThings()` and `drawMapOverlay()` (`draw.js`), and needs `dirty()` when its state changes, nothing else. It is then in tiles, flights and exported images by itself. Give it a place in `hit()` if it can be tapped and in `covered()` if water can move below it.

## Words
| Word | Meaning |
|---|---|
| map pixel | a pixel of the game. A tile of the map (`CELL`) is 16 of them, also in FireRed |
| `s`, `d`, `k` | CSS pixels a map pixel, canvas pixels a CSS pixel, canvas pixels a map pixel: `k = s * d` |
| `level` | 0 to 4: pieces are kept at 1, 1/2, 1/4, 1/8 and 1/16 (`levelOf(k)`) |
| level of names (`tags.level`) | another thing: the zoom step whose arrangement the names have |
| piece, chunk | a canvas with a part of one map's ground, up to 512 x 512 canvas pixels |
| world | one picture of all maps at 1/8 or 1/16 |
| tile (finished tile) | a square of the overworld with all that stands on it. Not a tile of the game |
| sheet | all pictures of a tileset's moving tiles in one map's colors |
| things | what stands on the maps: dots, frames, markers, lines |
| tags | the names of a view |
| cast | a flight that is being drawn, from two pictures |
| landed | the picture below names that still come or go |
| coarse | this frame had to use a stand-in; another follows |
| busy | this frame made pieces, so no ripple may begin in it |

## Zoom steps and density
Both maps rest only on whole steps, counted in canvas pixels per map pixel: 1/16, 1/8, 1/4, 1/2, 1, 2, 3 ... Anything between is a gesture or an animation, with one exception: the Fit button shows the map at exactly the scale where it fits (`View.fitted`), kept while panning and resizing; the next zoom goes back to whole steps. It may go below 1/16, the smallest step, when the overworld needs that (Gen 2 on a phone): minus then does nothing, plus goes to 1/16. On screens with a pixel ratio of 2 or more one canvas pixel of the overworld is 2x2 screen pixels (`density()`), or 1x1 with "Use retina resolution" (`opts.hd`). `realRatio()` and `pageZoom()` allow for Safari's page zoom on iPhones and iPads. `tests/zoom.js` checks it.
- **An open map always has one canvas pixel for each of the screen's** (delta), whatever "Use retina resolution" says: `density(whole)`. The two views share only the pieces of the maps, which know no density; flights never go from one view to the other.
- An open map begins at a whole pixel (`round(5vw,1px)`).
- **A drag moves everything by whole canvas pixels** (after 2.19.68, `onGrid()`; delta, iPhone: "some of the labels get jittery while panning around"). While the scale stays the same, and no zoom is on, the whole picture moves by whole canvas pixels: the ground did so always, but what is counted from its corner, the names of places and what lies beside them, went by parts of a pixel, and shook against it in nearly every frame of a drag (delta: "jittery while panning around"). So the part of a pixel by which the corner is off stays what it was when the view came to this scale, as under finished tiles (onTiles()); draw() puts x and y back afterwards. Never half a pixel exactly: there the sums of a map near by and one far off round to different sides, in every frame anew. At rest after a zoom the picture is as before; after a drag markers and names of places are less than a canvas pixel from where they were. A name of a place that is held at the window's edge still glides along its map, and what lies beside it goes with it. `tests/jitter.js`.

## Pieces of the map
Map pixels come from chunks: canvases of up to 512 x 512 px, one per map, step and place, kept up to `CACHE_PX`, least recently used out first.
- First use costs, repeats do not. The script of a repeated region frame takes 0.2 ms in the sandbox, the rest is the browser painting. Caching name widths, marker positions or the order of names would gain nothing.
- A tileset is decoded when it is first drawn (`tilePixels()`), its shrunk blocks are made per palette and step (`blockPixels()`). Full size has no such table: `chunk()` takes the pixels straight from the tiles.
- Every chunk is put together in one shared buffer (`sketch`) and lives on a canvas without alpha, so the browser does not have to blend it.
- Neighboring maps round the same whole number, so there is no gap between them ("The interiors around the overworld" in details.md).
- Panning (2.4.29): `ahead()` builds the pieces just outside the window between frames, on the side the map is heading for, all round once it rests (150 ms later). A move or glide that changes nothing, at the edge or on a map that fits, draws nothing.
- The glide runs inside the frame that `dirty()` asked for, so its position is on screen in the same frame. It goes on from the last position a frame has shown: `drawn` holds it.
- Zooming (2.4.31): `ahead()` also builds the chunks of the steps above and below once the map rests, and during a zoom those of the step it is heading for (`nextStep()`). Before, up to 36 canvases were made inside the frames in which the level changes, the longest frames of a zoom. Fit from close up crosses several steps in 420 ms and still builds some on the way.
- A flight (`fly()`), a zoom to a step (`settle()`) and a glide take their next position in `frame()`, the frame that shows it, and their first frame already moves. Before, each position was shown one frame late and the first frame stood still.
- **Pieces of the map**: `ground()` makes the nearest to the middle first, by what they cost: 1.2 ms each and 5 ms for 512 x 512 pixels (`dear()`, an estimate from WebKit's profile, our clock does not see it), 7 a frame (`BITE`), one always. For the others the same place stands in from the scale before or one closer (`standIn()`), no longer from the smallest picture of all maps if it can be helped. Between two frames `ahead()` makes half as much in a bite, and nothing while the frames themselves still lack pieces.
- **First frames after a jump** (`ground()` in `view.js`): on the move, new chunks are made for `ROUGH` = 6 ms a frame; the others are drawn from the smallest world canvas for a frame or two (`coarse`). The same in the frames right after a zoom or drag (`settling`), and never more than `PIECES` = 6 new ones in a frame, by size (`BITE`): the last frame of a wheel zoom used to make all that were missing at once, up to 27. A view that was not reached by a movement is whole in its first frame.
- **Chunks, tiles and worlds** are copied once by `ahead()` as soon as they are made; tiles that are no longer needed are let go 5 at a time (`emptyBin()`).
- **Other palettes** (`otherColors()`): their tiles are colored ahead at rest.
- **Sheets of moving tiles** are for 1:1, one step closer than where the names come. They were made ahead right in the zoom; now only at rest (`nextSheets()`, from 1:4 on), or in a frame that needs them, and then alone.
- **Ground behind the overworld** (`sky()`, `covers()`, `duskOf()` in `view.js`): pass 1 copied a finished background as large as the window, and WebKit without a graphics chip pays per copied pixel, so dragging got slower than before. Now plain stripes, at most one step of 255 beside the gradient, and a map that covers a stripe over its whole height is left out. Cutting finer was tried and is slower: many small rectangles cost more than they save. The whole window is painted at scales between the steps, with more than 40 maps in sight and between two games.
**Tilesets ahead of time (`warming()` in `anim.js`, `warmUp()` and `warmLater()` in `main.js`).** The loading screen decodes and shrinks tilesets for up to `WARM` = 950 ms, then goes on without the rest. The rest comes 3 ms at a time, only 400 ms after the last touch and while nothing moves; that part runs on computers too. No canvas. The tables are those the page would make later anyway, only sooner: 10 to 15 MB a game. FireRed has none.
- The trees of Gen 2 with berries and apricorns are part of the map pixels since 2.4.53 (`plant()` in view.js), at every zoom step and in the export.

## Finished tiles
On by default everywhere (2.4.52; from 2.4.44 on computers only): `opts.layers` is null until the button is used, `opts.all` is worked out from it.

The stack button (`#allBtn`, `opts.all`) draws each visible map's own overlay on the overworld (`drawAll()`), 2.3.0's shops, trades, healers, overworld Pokemon and missable marks included. Under 7 px a tile everything is a dot, exits too: nothing is hidden by zoom while it is on. With a mouse `thingAt()` names what is under it; a tap or click opens the place.

A frame had up to 3600 small rectangles or 700 outlines, the same ones as in the frame before. Up to 12 px a tile, map and overlay are kept together in finished tiles (2.4.30; `View.onTiles()`, `tileStep()`; none where there is only background, `inUse()`), in the same store and under the same limit as the pieces. A pan only moves them; names, glow and the ring are drawn on top in every frame.
- **Size** (`tilesFor()`): 256 x 256 canvas pixels, 512 x 512 on a canvas of more than 3 million pixels. 48 CSS pixels all round are painted with each tile and thrown away. A whole iPad window in Node: 130 to 330 ms in tiles of 256, 35 to 100 in tiles of 512.
- A frame is painted directly (`paint()`) when the scale has just changed, after any change of content, and at rest while more than three tiles are missing. In a drag never, see `fill()` below. `ahead()` makes the tiles between frames.
- `dirty()` means "the content may have changed" and throws the tiles away. Only what merely moves the picture calls `dirty(true)`. New code that changes what is shown needs nothing but `dirty()`.
- `hold` is what the tiles were made for: the scale, and the part of a pixel by which the corner of the view is off. It stays the same during a pan, or no tile would fit twice; everything on the map moves by whole pixels with it. `center()` and a new scale take the exact position again.
- `patch()` paints only the surroundings of what is under the mouse.
- **From 12 to 24 px a tile** little is in the window, and at rest all is painted. But in a drag painting that little anew in every frame was two thirds of the garbage there, so while the map moves, markers and lines come out of tiles too (`roomy()`, `bed()`; touch screens, whole steps). They are made while it rests and hold no ground. Soft edges of thin lines may differ by some steps of color between the two, as further out since ever.
- **No frame of a drag paints the whole map because tiles are missing** (`fill()`). What was in view when the move began is laid down from a picture of all that stands there: the one the last flight has left (`pics`), or one painted in the first frame, once. What came in since is made in the frame for `ROUGH` ms; what is still missing shows bare ground until a frame soon after. At rest all is painted as ever. `urgent()`: tiles that soon reach beyond that picture are made first.
- **Why no tile was ready 2.5 s after a zoom**: every frame in which names come in begins the wait of `ahead()` anew, and after that 66 tiles came at 3 ms a bite. Frames of the moving tiles do not put it off, but each one painted all marks again until the next whole frame; `patch()` now takes the tiles as soon as they are there.
- **Old canvases are used again** (`spares`): making one and giving its memory back costs more than wiping it. 6 MB at the most, and they count as part of the store. Where there are `most` tiles already, or `need` and the store is full, the one used longest ago is taken. need: as many as lie in and around the window. It was 48 for all, fewer than an iPad shows: each new tile took one that was still in view, and the whole map was painted in every frame (delta, 15 a second). In Firefox there are none, see there.
- A dot is 6 CSS pixels wide with its dark edge, at every scale (`dotSize`). Without a mouse (the test of "Small buttons", `mouse` in store.js) it has 3 furthest out and grows in line with the scale (delta) up to the size of what takes its place, outline included (`sizeAt()`): a filled tile of 7 px and an item's frame of 9 at 7 px a tile, the marker of an exit, 11.5, at 6, of a map edge at 10. Furthest out is `View.far()`: the smallest step, or the fit where that is smaller, so it differs with window, game and interiors. A finished tile is only a part of the window and takes it from there (`part()`). The white dots of missable things have 4, without a mouse 2 growing to 4. Tree scores have a size of their own. FireRed draws no exit before it is a marker (`opts.all` is off there). What a finger hits stayed as large (`thingAt()`).
- **First picture of a game**: the dots of the maps are worked out for `ROUGH` = 6 ms a frame (`drawDots()`), counting only the making. That matters: counted from the start of the frame, a slow machine spends all of it on dots it already has, never makes the missing ones and asks for frames forever. `firstWork()` makes the worlds during the loading screen.
- `onTiles()` looks for tiles only when there can be some.
- WebKit without a graphics card pays for every copied pixel (27 ms for a phone's window), so in the sandbox its frames get no shorter, on a desktop even a little longer, although the script takes a third or less. That is why empty tiles are left out: with tiles of 512 px, sea included, a desktop frame took twice as long there. Only a real iPhone can show the difference.
- `tests/all.js` compares tiles with a direct painting after every kind of change; `tests/pan.js ... all` measures.

## The moving frame
delta, iPhone: "panning around the map (not zooming), at a zoom level where the exit labels and completion numbers are present, still occasionally hitches, seemingly when things appear or disappear"; then: "optimize everything even if it's not measurably slowing down", RAM and garbage too, "like game boy ram".
- **The longest frames** were those before which a whole finished tile was made (13 to 29 ms in Node, a usual frame 9), and those in which the names of maps that came in were arranged, up to five maps in one. Both only the first time over a place. Now a tile is made in pieces between frames (`tileStep()`), and names are arranged ahead, for where the map will be in 24 frames (`namesAhead()`).
- **Names that stay are no new objects**: each has one record per scale (`recordsOf()`), whose numbers are written over (`wordsSteady()`, `placesSteady()`). `fadeSteady()` handles the frame in which no name fades; whatever is more than that goes the long way, `fadeNames()`. Lists of `slideNames()` stay (`slid8`, `ways8`).
- **Names are written in every frame.** In 2.19.76 and 2.19.77 they were copied from small prepared pictures while the map moved: no gain in time in WebKit, and some 20 to 60 pixels a frame off by up to 56 of 255. Taken out again.
- Left out: shifting the window's own picture and painting only the new edge (WebKit copies the whole window for it, 5 ms per 512 x 512 without a graphics chip, and the background and the names held at the edge do not move along); one size for all pieces of the map (they are as large as their maps).
`tests/tiles.js`, `tests/jitter.js`, `tests/still.js`; `prof.js`, group `pan`.

## Names: where they stand
- **Colored exits** (`loopsOf()`, `drawLoops()` in draw.js, for the page and the image): exits that lead to another place on the same map. Both ends and the line have one color of `HUES`, one-way ones end in a frame or, at another exit, an arrow; all that lead to one tile share a color. Lines lie under everything else and take no taps. Below 14 px a tile they keep their width; the image never has less than 16, so it is the same as before. The 15th color, `#ffe14d`, is close to the yellow of other exits (`#ffd23f`): one pair in each Saffron Gym. Changing it changes the image.
- **Places of the names** (`thingNames()`, `exitWork()`): the image's own code. `tagsOf()` keeps them per map and zoom step, counted from the corner of the map, so a drag only moves them. On the page a name of an exit that would cover something is left out (`spare`); the image has them all. The overworld looks at every ninth place only where there is none at the exit itself (`'some'`).
- **On the overworld** (`regionTags()`) every map has its names inside its own edges, so no two maps get in each other's way and each is worked out by itself. The names of the places go first (`placesTaken()`), then things from 7 px a tile on, then exits from 6 (map edges from 10), as their markers. The most a frame spends on new ones is 3 ms while something moves (in a zoom on those of the step it goes to) and 12 at rest: `exitWork()` stops after each name and goes on in the next frame. `nextNames()` prepares the surroundings and the next steps.
- `tagsOf()` in full: All names of the open map (delta: one button for them all). Their places are found once per zoom step, for the whole map and not for the window, and kept: while a finger moves they only move along. {m: the list of exits they are of, s: the scale, things, exits}, places counted from the corner of the map. turn: changes when anything on the map may have changed; as long as nothing else is taken the exits' names stay where they are. The overworld has them too, each inside its own map, so that no two maps can get in each other's way and each is worked out by itself. place: what the names of the places take of this map, [x, y, width, height] each: they go first. until: when to stop; then what there was before comes back, or nothing, and the next call goes on

### Arranged beforehand
- **Arranged beforehand, overworld only** (`names_build.js`, delta: what can be baked should be, the page only moves what does not fit). `data/names-rb.json`, `names-y.json`, `names-gs.json`, `names-c.json` hold what `roomyWork()` finds with nothing ticked, or an arrangement with more names where there is one (looked for with wider names of places, and with none), for every map at the 73 steps of screens with 1, 1.25, 1.5, 1.75, 2, 2.5, 2.625, 2.75, 3 and 3.5 pixels, 1, 2 and 3 also with "Use retina resolution", of a browser at 67, 75, 80, 90 and 110% on screens of 1 and 2 pixels, and of an iPhone at 75, 85 and 115% (`RATIOS`). Only choices are kept, three characters a name: which exit, where its lines break, the number of its place (`spotAt()`). Positions come from the letters as the browser measures them. Where they stand does not depend on the window: what does (names of places at the top, sliding, fades) is worked out in every frame as before.
- `nudgeWork()` begins with these and looks at each name once. One that would cover something is arranged anew by `exitWork()`, alone, between the others: other letters, another screen (nearest step), the mark of a save, headbutt trees. The names left out for want of room are tried again only when something on the map is hidden or gone, a name of a place or a warning sign too, or the step is not in the file (0.2%). **Missing names are not fine** (delta): if one still finds no place, the page arranges that map by itself and takes that if it has more names. So a zoom nobody thought of (Firefox rounds 110% to 109.09) costs time on some maps, never names. So a tick moves the names it has to and no others. Counts make the names of places wider: a name of an exit under one looks for room beside it first, and stays where it was (then `slideNames()` moves it) only if there is none. The names of things are still placed by the page (`thingNames()`, a tenth of the time).
- `placesTaken()` takes from the same file whose names of places lie on a map, and no longer looks at all names of the region. Only at the steps the file has: at a step between, other names of places give way.
- Nothing waits for the file (`askArranged()`). Until it is there, without it, and for the second state of a map of FireRed, the page arranges all names itself. `tests/arranged.js` compares both. Open maps and images do not use it.

### At the edge, and the marker between two maps
- The name of an exit at the side of its map ends in one line with the frame of the exit's tile, one pixel outside the map (delta): `brimmed()`, the same for names from the file and those the page arranges; not in images.
On the crossing with the shortest walk between the doors of the two maps, then the widest; only tiles the player can reach, on both sides. Plain "reachable" is not enough: some cliff tops are walkable. Where the border is fenced off along its whole length, the note names the gate house (or Ilex Forest) the player goes through and the mark sits where the road meets the border (`gate_way()`). `tests/edges_check.py` checks both kinds, the noted ones by walking with and without the named map.

### Names of places
- **Names of places are pinned to the top of their map** (delta), in the middle of what the window shows of it (`placeName()`). When only a part of a map is there, the name moves along the edge of the window.

### Sizes and taps
- **Sizes**, one for all names of exits and things in a frame, that of the level (`wordSize()`, delta). Overworld: half a tile, 11 to 15 px, less 2 (`LESS`), so 9 to 13. Open map: half a tile, 11 to 15 px, but at steps below 10.7 px a tile `6 + tile * 15 / 32`, at least 8 (delta): 8.5 at 5.3, where a phone shows a town whole, 11 at the next step. Images are never that small. `Saved here` and roamers 10. Names of places: 10 to 13 far out, then 14, interiors 11 below 1:1, and in between two steps evenly from one size to the other (`placeSize()`, delta).
- A name on an open map smaller than 11 px takes taps as far around it as an exit does (20 px a finger, 3 the mouse), still last of all (`wordAt()`).
- They are drawn in every frame (`drawNames()` on the overworld, `drawTags()` on an open map), not into the finished tiles.
- `covered()` asks the same code, so nothing is kept clear for names that are off.

### Sliding
- **Sliding** (`slideNames()`, delta): nothing lies under the name of a place. A name of an exit or a thing that one comes over moves up, down, left or right, whichever is nearest, at most 56 px (`SLIDE`), and gets a line to its tiles when it ends up away from them. A smaller name in its way there is pushed on once in the same direction, or passed. It is left out only where no place within 56 px is free. The side it took is kept as long as it works, up to a fifth further (67 px), so nothing flips to and fro. Worked out anew in every frame from where the name would be without; a name 1 to 5 px clear of the other keeps its place (B36). While it lies against the same thing it moves along with that; from one to another it crossfades, and the marker of an exit and the name of that exit are two things (B40).

### Names beside the buttons
delta: a name that would lie under the buttons floating over an open map moves beside them, so that what is below can still be read and tapped. `dodge()` in `draw.js`, after `wordsHere()`: in every frame, for the end of a flight, and for a tap. In every layout, the row lies over the map in the wide one too. The overworld is as it was. Exported images have no `floats`.
- `floats()` in `nav.js`: the real boxes of the groups of buttons, read once per size of the window and set of buttons (`rowSeen`), again when the row changes its size. Never while the map moves. The menu button lies over no open map: that begins below the bar.
- Only names that come within `DODGE_AIR` (6 px) of a button move. Candidates are the sides of buttons, tiles with something on them, exits, other names and the window near by; the nearest free one wins, and nothing is covered by it. None within `DODGE_FAR` (170 px): the name stays below the buttons, and what looks out of it there is as taken as any other name: one that has moved onto it already looks for another place (`home` in `dodge()`).
- Nothing flips: a place is remembered by what it lies against (`v.slides`) and kept while it is free, with 3 px of tolerance, unless another is `DODGE_KEEP` (45 px) nearer; a name that is further than 8 px away goes back only when its own place is 16 px clear. It moves along with what it lies against; another place is a crossfade as ever (`fadeNames()`). So after a drag a name can be at another place than on a map opened there. One that lies against another name which changes over to another place changes over too: along with what it lies against it goes only as far as the map itself has moved in that frame (`along` in `fadeNames()`, `pan` in `fadeSteady()`); before, it jumped.
- The line to its tiles is the one names away from their exit always had (`far`); names of things have it on an open map now too.
- Taps: `wordAt()`, `wordHit()`. A name of an exit, item, Pokemon or barrier does what its tile does (before only those of exits did). Last of all as before, but a name that has moved goes before what is only near the finger.
- Without a name, so nothing can move: trainers, shops, trades, and colored exits (both ends on the same map).
- `tests/dodge.js` (all maps, no browser), `tests/dodge_page.js` (the page).
- A place is a side of something in either direction, or the name's own (`'n'`): a button, a tile, another name, the edge of the window. So it moves along with what it lies against, and the name glides out from under a button as the map moves. Sums only, nothing is measured.

### Letters beforehand
- **Letters beforehand** (`inkSome()`): at rest the names of the steps next to this one, and of the step where names of exits come, are arranged and written once on a canvas nobody sees, 6 in a bite, a line once per page. Then nothing runs.

## While the scale changes
- **While the scale changes** (wheel, pinch, both maps; the buttons: "Flights") the names have the size, places and line breaks of one zoom step, the level (`levelNow()`, `tags.level`): when the zoom comes to another step, all of them take that step's arrangement right then (delta), each map as soon as it is worked out (`heldTags()`, `ongoing()`); no frame is without. In between they stay at their tiles (`tagsHere()`); a line to an exit grows and shrinks with the map. At the end of a zoom nothing is left to change.
- Under two fingers a level turns only once the scale is 5% past its step (`DEBOUNCE`), so trembling at a step changes nothing.
- **Which names are shown follows every frame** (delta). Borders in pixels a tile, overworld (`SHOW`): exits 6, map edges 10, things 7, names of places in full and with their counts 5, short and bare below. Open map (`OPEN`): things 12, exits always. The name of a place comes and goes with the room on its map (`roomFor()`). Under two fingers a kind turns only 5% past its border (5.7 and 6.3 for exits). A zoom that knows its end (button, wheel, after a pinch) turns right on the border, and never away from what it will be (`shownNow()`). At rest there is no such memory: what is shown depends on the scale alone.
- **Which name of a place gives way to another** is decided when a level is reached and holds until the next (`heldPlaces()`, `tags.out`). A name that would come on the way but gives way where the zoom ends does not come at all (B38).
- A name that comes between two levels takes the place arranged for the step the zoom ends at, or for one within a factor of 2.1, if that is there, or a plain one right at its exit or thing (`someplace()`, `plainTags()`: one set a map for all scales, 0.1 ms each; `nextNames()` prepares them at rest). More than 4 ms in one frame go over to the next.

## Flights
A flight places everything once (after 2.19.50). delta: with the whole-map button nothing is to be worked out for scales that are there for two frames. The section at the end of `draw.js` (`View.castNow()`), hooks in `fly()`, `draw()` and `paint()` of `view.js`. All devices, both maps, FireRed too.
- For every flight that ends at another scale (`fly()`): whole map, + and -, the keys, a jump to a place. Not for wheel and pinch, what they settle to (`settle()`), a flight at the same scale, or reduced motion, which has no flight. Length and curve are those of `fly()`.
- `landing()` is the view where it ends. In the first frame `placeNames()`, `regionTags()` and `slideNames()` run once for it; until it is reached `castNames()` only moves the result, with sums: no text is measured, no name looks at another. If names are not prepared yet they get 5 to 10 ms a frame, and what is missing when they are wanted comes at the end as it always did.
- Names have their final size from the start, but one that is there before and after goes from its old size and place to the new one. Zooming in, new names come only between 4 and 1.5 times the distance to the end, before that they would lie on each other. Zooming out they come at once, within `FADE`, and the old ones are gone when the scale has halved.
- Dots, frames, lines and signs are two pictures, of the start and of the end, stretched and faded over. The picture of the start is gone at 4 times its size. The ground is painted in every frame as before, and builds its chunks for the steps on the way as before.
- The picture of the end comes in when it is less than 4 times too large or small and is alone from 1.5 on; that of the start goes at the latest between 2 and 4 times its size, or dots would swell to blurred blots (`CAST`).
- The last frame paints the things directly and takes the names as they were placed (`landed`), so it is the picture at rest, pixel for pixel. A finger, the wheel or a second finger ends the flight; the next frame places everything for that view, and names go over from what was shown (`castEnd()`). Another press goes on from the picture of now. A tick, an option or the fonts on the way: placed once more, for the same end.
- **Memory**: up to two canvases during a flight, for the end when zooming in at most 8 million pixels (`CAST.most`). The picture a flight lands on is kept as the start of the next one (`pics`): two always, up to four as long as they have no more than `CAST.keep` pixels together; four would take 77 MB on an iPad. The likely next ones are made while the page is at rest, on phones only (`nextPictures()`). `warm()` makes the browser do the dear first copy of a new canvas in a frame of its own. `CAST.brim` went from .3 to .1: less around the window.
- `tests/once.js`.

## Coming and going

### Fades
- **Fades** (`fadeNames()`, delta): what comes or goes does so in 160 ms (`FADE`), linear, from the opacity it has. A name that takes another place, size or line break changes over in the same time, both parts together always at full opacity. The old part stays where it was (B39), also when the new place lies outside the window (B37). No fade for what the window's edge uncovers or covers (names of places do fade there), for what only moves, at the first arrangement of a game or a map, when the window of an open map changes, or with reduced motion: there every change is at once, with the same names in the same places.
- A name that is arranged once more while it changes over goes on from all that is visible, and back to an old place from the opacity that one has. The name of a place that is written differently (short, in full, another count) changes over too; its size and place are always those of this frame.

### The ripple
Everything in small batches (after 2.19.73). delta, iPhone: "when labels appear and also disappear it still hitches a little"; "Start from closest to center of screen, give the ripple a little longer / less labels per frame, batch the map loading as well so the sharper pieces dont come in all at once. Dont redraw what isnt changing."
- **Length** (after 2.19.74, delta: "approximately the same amount of time to complete no matter how many labels there are"): `RIPPLE` in `draw.js`, 650 ms from the first name until the last is there, its fade included: what Viridian City took. Before, 2 a frame: Goldenrod 900, Saffron 950, Silph Co 1,217 ms. `rippled()` gives each frame what is left by the time that is left, one in 1/60 s at least; by the clock, so the same at 60 and 120 Hz. Names that join in do not make it longer, but for a third when they come at its very end; one broken off by another tap begins anew. `?ripple=400` in the address tries another length (200 to 5000, not kept).
- **Names come** the nearest to the middle first. What only the edge of the window uncovers is whole at once as ever and does not wait, up to 6 a frame (`EDGERS`).
- **Names go** in the same way and time (`staying()`): the others stay whole until it is their turn (`stay` in `fadeNames()`, `left` in `castNames()`). Once the picture has shrunk to 0.45 of what it was (`HEAP`) all go, they would lie in a heap. Names that only change over, short to full or to another place, do so as before, all in one.
- **Names last**: while a frame makes pieces, or the picture of a flight's end, no ripple begins (`busy`), for `LULL` = 4 frames at most; once it runs it does not wait for them.
- **An open map shows all its names at once** (delta), no ripple, on opening and on zoom.
- Not limited either: the first picture of a game, and reduced motion. A limit in numbers and not only in time, because an iPhone does the drawing after our script, where no clock of ours sees it.
`tests/still.js`, `tests/batch.js`, `tests/fades.js`; `prof.js`, group `names`, has the phases `names go`.

### Names that all go
Zooming out to a step that shows no name of an exit or a thing there is no ripple: all that go fade together in `FADE` ms (delta). `allGo()` decides by the scale the zoom ends at; under fingers, which have no end, when the last kind goes. By wheel all kinds go as the zoom begins (`ongoing()`), and no longer each at its own border.
- They are written once on a canvas as large as they need (`hazeOf()`), which is laid over the map scaled with it, paler in every frame (`layHaze()`), and given back after 160 ms. At other steps, and for names that come, the ripple is as it was. Names of places that go in the same step are in the picture as well.
- Against writing each name at falling opacity (Node, drawing by the processor, where a copy is dearest; 59 to 98 names): first frame 6.9 to 12.6 ms against 5.7 to 10.5, each later one 2.9 to 5.4, a whole fade 33 to 61 ms against 57 to 105. It also looks better: the names shrink with the map, where written ones keep their size, run into each other and leave dark patches.
- None of the canvases there are could be used: `below`, `aside` and the one of the ring have no transparency, the pictures of flights are needed in the same frames.

### Under fading names
After a flight some names still come in, a few a frame. Nothing else changes until they are there: the names stay as they were placed for its end (v.landed: {things, exits, places, at: that view, more: are some still to come or go, or pieces of the map?}), and all below them is put down once, with the picture the flight has made of its end (pic), and copied from then on. The same when a pinch, the wheel or a drag has come to rest while names still come or go (drawNames()). In the frames after that only those names are painted that change, and what they touch (drawNames() again): shown says what is on the canvas, part that it still is. Such a copy is for the way only: in WebKit it is not the same to the last pixel as what was painted. The frame after the copy lays all of it down and writes every name once more (laid), or boxes of the copy would stand beside what was painted. And when the last name is there one more frame paints everything as ever, with the names still as they were placed (drawNames()), and that one stays.

- **Nothing is written again that does not change**: when the view has come to rest and names are still on their way, what lies below them is kept as a picture (`landed`, until now only after a flight). Of the names only those are painted whose opacity changes, and those they touch (`nameUnits()`, `changedUnits()`): below them the picture is put back first. The last frame paints everything as ever, so at rest no copy is on screen. Not with a mark under the mouse or a finger, nor with roamers' names on the map: then all names are written over the picture. While the map moves, and after a pinch until the last piece is there, every frame is painted whole.
- **After a pinch one frame was not the painted picture** in WebKit: names were painted over the real picture in one part and over its copy in the other, and a copy is not the same to the last pixel there. Now names are written in part only on a frame that was laid down from the copy as a whole (`laid`).
- Only Apple's browsers copy the visible canvas for this. Elsewhere what lies below the names is painted on `below` first (`onBelow()`, `keepLanded()`), see "Traps of the browsers".
- **For tests**: a frame laid down from the copy is not the picture at rest. Wait until `fading`, `tags.late` and `landed` are all empty before reading the canvas. In WebKit the copy differs by some steps of color; in Node it is exact, so a test that stops one frame too early passes there and fails in WebKit (`gen3.js` until 2.19.83, `SPOIL=1` before `still.js` shows it in Node).

## Moving tiles
`anim.py` writes `an` into the map files, `site/shared/anim.js` shows it. The format is in the docstring of `anim.py`.

- Gen 1 (`UpdateMovingBgTiles`): water every 20 frames, or every 21 with a flower one frame later, rotated a pixel right four times and left four times. Which tilesets: byte 11 of the header.
- Gen 2 (`_AnimateTileset`): one command of the tileset's list per frame, so not everything changes in the same frame, and a round is 8 times the length of the list. On a Game Boy Color color 0 of the water palette also goes 0, 1, 2, 1, for every tile with that palette. Flowers have other pictures there.
- All counters start at 0 when a map is opened. Frame 0 is the still picture. In the first round a tile keeps its picture from the tileset until its first turn, so the first round differs from the others.
- Not moving, on purpose: the trees of Ilex Forest (in Crystal only while Celebi is there, in Gold and Silver never) and the flicker of dark caves (only without Flash; the maps show them lit).
- Where: an open map at every step, the overworld from one canvas pixel per map pixel up and only while no map is open (delta). Switches: `world`, `details`. Never with reduced motion, on a hidden page, or in the export, which uses the still chunks.
- One clock per view (`View.t0`), so neighbors on the overworld run in step.
- How: `kindsOf()` sorts the moving cells of a tileset, `motion()` gives the rectangles of one map, `tileSheet()` holds all their pictures in the map's colors. A step at rest is `View.patch()`: only the rectangles that changed are copied to the window. Where marks or names lie over them, those are painted again on a canvas aside and only these spots are copied back. Everything else is `draw()` with chunks of their own (`movingChunk()`).
- That canvas has one box as its clip. A clip of all the spots, over 200 at sea in Gen 2, took WebKit 100 ms a step instead of 20 in the sandbox.
- Between two steps there is only a timer, set to the next frame in which something changes.
- `kanto.idle` does not wait for moving tiles. `kanto.hold(n)` stops them at frame n, 0 is the still picture, null lets them run. `tests/lib.js` holds at 0 in every test unless `start()` gets `moving` = true.
- `tests/gb.js` runs the games' own code on a small Game Boy processor; `tests/anim.js` compares every tileset with it.
FireRed has its own `kindsOf()`, `motion()` and `tileSheet()`: `frlg.md`.

## The ring around a target
`drawFocus()` is shared by both canvases and runs after all overlays: a ring with two soft shadows like those of `--drop`, painted as radial gradients (`ringShade()`, the curve of the same blur; change both), and a neutral black vignette around the target (clear center, .32 at 18% of the gradient, .46 from 50%; reach 75% of the farthest corner). 175 ms in, 1500 ms hold, 600 ms out, starting with the camera flight. Reduced motion keeps the ring still. Nothing is drawn or scheduled once it is over. The option "Selection vignette" (`vig`, on by default) leaves out the vignette only.
- At full strength (175 to 1600 ms) only its surroundings change, `focusBox()`. Once two frames in a row differ in nothing else (`this.ring`), Apple's browsers store them without the ring (`this.still`), put that picture back in every frame and draw the ring on it; the others paint everything, as they never copy the visible canvas. Vignette and shadows over the whole window were the largest part of these frames. Clipping to the surroundings instead was left out: in WebKit lines bleed one pixel out of a clip, more with every frame.
- The ring asks for frames with `dirty(true)`, so finished tiles stay. `ahead()` waits until it is over: building meanwhile made the ring jerky in WebKit (gaps of 180 instead of 115 to 140 ms in the sandbox, with everything shown).

## The glow of missable signs
The red glow behind missable signs has its own canvas on top. It is painted only when the map is; the throbbing is a CSS animation of that canvas's opacity, so a map at rest costs no drawing. The sign's own shape is cut out of the glow. The canvas is only as large as the signs need, in steps of 128 px, and moves with them: one as large as the window doubles the time of a frame in WebKit. Not where the map's canvas ends between two CSS pixels (375 px wide at a density of 1.5): browsers squeeze it by one screen pixel there, and only a canvas of the same size stays exactly on it.
`drawGlow()` stretches the finished glow with the map between .8 and 1.25 times its scale instead of painting it in every frame. On a phone 375 px wide at 1.5 the canvas has 562.5 pixels, rounded up to 563: that is the case in which it keeps the size of the window.

## Memory
All ground, worlds, sheets and finished tiles are in one store, `chunks`, a Map in the order of use; `chunkPx` counts its canvas pixels (4 bytes each), `trimChunks()` lets the oldest go at the end of a frame. Limit `CACHE_PX` in `store.js`:

| Where | Limit |
|---|---|
| touch screen | five screens full, 14 to 28 million pixels: 56 MB on an iPhone 12 mini, 77 on an iPad, 112 at the most |
| computer | 64 million, 256 MB |
| Firefox on a computer | five screens, 32 to 64 million; each picture is there twice, in main memory and on the chip |

Outside of it: the two visible canvases, one or two for a flight, up to four kept pictures of flights (`CAST.keep`), `below` or the landed picture, one for fading names (`v.haze`, 160 ms), the numbers of the tilesets (10 to 15 MB a game). A canvas that is no longer needed gets the size 0 at once (`bin()`, `giveBack()`); WebKit does not wait for the collector with that memory. In new code: a fixed size, known in bytes, or a place in this store.

## Traps of the browsers
Each of these has cost a release. The sandbox's browsers have no graphics chip, so the first two cannot be seen here at all.

| Never | Why | Instead |
|---|---|---|
| `shadowBlur`, `shadowColor` on a canvas that is not empty | Chromium on a graphics chip shifts the pixels below (2.19.81) | gradients (`ringShade()`), or the shadow on a small empty canvas (`stick()` in `export.js`) |
| copy the visible canvas, outside of Safari | Chromium: suspected in the same smears. Firefox: sends it to the chip again | `below`; `COPIES` is true for Apple only |
| copy many times from a canvas in Firefox | it is sent to the chip again at every copy | an `ImageBitmap`: `easel()`, `frozen()`, `ICE` |
| leave a copied picture on screen in WebKit | a copy is not the same to the last pixel | one more frame painted as ever |
| many small copies or a clip of many boxes in WebKit | without a chip it pays for each copied pixel, and 100 ms for such a clip | few large ones, one box as the clip |
| a large shadow or filter for each of many pictures | a tenth of a second each on a whole image | paint it once and copy |
| a canvas with no CSS filter over a picture (iOS 17) | stays empty on delta's iPhone | an image as a background (`moves.js`) |
| trust `devicePixelRatio` in Safari | page zoom leaves it as it is | `realRatio()`, `pageZoom()` |

### Chromium: shadows on a canvas (2.19.81)
On delta's computer the map smeared sideways in Chrome (after 2.19.79; cause found by Wendy).
- **Never `shadowBlur` on a canvas that is not empty.** In Chromium 156 with a GPU (seen on an RX 6800 XT, delta's computer) a line with a blurred shadow pushes the pixels already there a pixel or two sideways, in strips right of its middle, other ones with every size of the ring. It depends on the place and is more frequent on wide canvases. The same ring without a shadow, gradients, text, lines and copies of canvases did nothing of the kind, at 26 places in each of three widths.
- The ring of a target has its two shadows as radial gradients (`ringShade()` in `draw.js`), the curve of the same blur. `report.js` still uses `shadowBlur` on a filled canvas; it is a canvas of its own, never on screen; not looked at yet. If names of boxes ever look shifted in an image made in Chrome, this is the first place.
- Only Apple's browsers copy the visible canvas (`COPIES`): the picture below fading names and the box around a ring. Elsewhere the names fade over a second painting (`below`, `onBelow()`), and the ring has no copy of its surroundings. On 2.19.78 one frame with names fading was seen with the right third off; the cause of that one is not proven.

### Firefox: a canvas is sent again at every copy (after 2.19.79)
delta's profile (Waterfox 153, Linux, AMD, 200 Hz): 72% of a frame in `drawImage`, 55% of everything `memcpy`. Firefox sends a canvas that is the source of a copy to the graphics chip again at every copy, changed or not (bugzilla 2097484); an `ImageBitmap` stays there. **delta confirms (2027-01-01) that Firefox is clearly smoother this way.**
- `ICE` (`store.js`): is this Firefox (`Gecko/` and a number in the user agent, which no Safari or Chrome has), with `transferToImageBitmap`? All else below hangs on it; every other browser runs the same calls on the same canvases as before.
- **What is finished is a picture**: pieces of the maps (`chunk()`), the two smallest steps (`world()`), sheets of moving tiles (`tileSheet()`), finished tiles (`tileStep()`), pictures of a flight (`castPaint()`), the 16 x 16 pictures of things (`spriteOf()`), the names that fade together (`hazeOf()`). `easel()` gives the canvas to make one on, in Firefox one for all of them, in main memory (`willReadFrequently`): most are written pixel by pixel. `frozen()` takes the picture out without a copy.
- **Pieces with moving tiles** changed with every step of the water, so they cannot be pictures. In Firefox there are none: `movesOn()` lays what has moved straight from the sheet on the still piece in the window. Less memory too, 1 MB for each of them. `pieceOn()` makes the sheet even where nothing of a piece moves: `pieceReady()` asks for it, and without it a zoom could end in a map that is painted again in every frame, for ever.
- **Memory**: each picture is there twice, in main memory and on the chip, so the store (`CACHE_PX`) is 32 Mpx = 128 MB instead of 64 on a computer, more only where five screens are. `giveBack()` closes a picture at once; the collector would let them pile up. There are no spare tiles to keep: `kiln` is the one canvas on which all are made.
- Nothing that is drawn in a drag, a zoom or a ripple is copied from a canvas there any more.
- `tests/fox.js`, `tests/foxtime.js`.
- In Firefox a step of the moving tiles paints everything (`tick()`): `patch()` copies many spots out of one canvas.
- Known gap: FireRed's own `chunk()`, `world()` and `tileSheet()` do not use `easel()` and `frozen()`, so Firefox still copies from canvases there. Pieces could simply become pictures; the worlds not, as `changeLook()` writes into them.

### WebKit
- It has no graphics chip in the sandbox and then pays for every copied pixel: a frame that copies less gets shorter there, one that only runs less script may not. Only a real iPhone shows the difference.
- A new canvas is dear at its first copy, which no clock of ours sees: `dear()` counts 1.2 ms and 5 ms for 512 x 512 pixels, from its profile.
- It keeps the memory of a dropped canvas for a while: set its size to 0.

### Large screens and page zoom on an iPad (after 2.19.77)
delta's iPad (1180 x 820, 2x): 15 frames a second in 2.19.76. Every limit follows the size of the canvas, and every change to the drawing is checked at that size too: `ipad` as DEVICE of `prof.js`, `tiles.js`, `ipad.js`.
- **Page zoom on an iPad** (`pageZoom()`): everything looked "crispy" at 75% and 85%, as Safari leaves devicePixelRatio at 2 and calls itself a Macintosh (maxTouchPoints 5; a Mac has 0). The zoom is outerWidth / clientWidth, measured on delta's iPad: 1180 / 1388 at 85%, 1180 / 1573 at 75%, 375 / 500 at 75% in Split View. The screen stays 820 x 1180 in all of these, so it says nothing. Within 1% of a step of Safari, or else 1. Widths only, the bars change the height. Asked again after every resize.
- **An open map**: `pageZoom()` is kept until the window changes, since asking for it laid the page out in the middle of the work.

## Checking a change
The pictures at rest have to stay the same, pixel for pixel, unless the change is meant to be seen. In this order:

1. Node, minutes: `loops.js pixels OLD_SITE` (with `GAME=`), `still.js`, `once.js`, `batch.js` with the older build behind them, `tiles.js`, `jitter.js`, `early.js`. `prof.js` is the page in Node with a real canvas; `OLD_SITE` is the `site/` of an unpacked older commit.
2. What it costs: `prof.js`, groups `drag`, `zoom`, `names`, `pan` (`drawcost.js`, `render.js`, `pan.js` in a browser). Compare two builds on the same quiet machine, never a number with one from this file.
3. A browser, on doritobox: `labels.js`, `all.js`, `zoomcost.js`, `labelzoom.js`, `same.js`. Firefox: `foxtime.js`.
4. Look at the pictures, on a large screen too (`ipad` as DEVICE).

`kanto.hold(0)` stops the water, `kanto.idle` says that nothing else moves. `tests/zoomcost.js` proves that no zoom frame is drawn twice or has to build pieces (Fit excepted).

**Expectations that changed with the traps above.** A test that fails after such a change may be the one that is wrong; these were:

| Since | Test | What it expects now |
|---|---|---|
| 2.19.76 to 2.19.78 | `loops_zoom.js`, `batch.js`, `fades.js` | names are written again in every frame; the copied ones, and their test `stamps.js`, are gone, `tiles.js` holds the moving frame against a painted one |
| 2.19.79 | `once.js` | an opened map has full density, so its things may be painted more often in a zoom with slow frames |
| 2.19.79 | `fades.js`, `haze.js` | names that all go are one picture, scaled with the map |
| 2.19.81 | `prof.js`, `still.js`, `fox.js` | `CHROME=1`: no copy of the visible canvas; `GECKO=1`: pictures instead of canvases |
| 2.19.83 | `gen3.js`, `labels.js` | wait for `landed` as well before they read the canvas |
| 2.19.83 | `loops.js pixels` | names off on both builds, or FireRed's Celadon City differs from itself |

Known and harmless: `all.js`, "pans drawn from tiles only", and `zoomcost.js`, "twice" (checks.md, C95 and C96).

## Tried and left out
- Tried and left out: chunks of 256 px (frames that reach new ground: worst 9.9 to 3.7 ms in Chromium, no gain in WebKit, and Fit would get other pixels at the seams); `willReadFrequently` chunks (first draw 32 to 18 ms in the sandbox's WebKit, which paints without a graphics card; on an iPhone they may be sent to the graphics card again in every frame, so only with a real device); one shared picture for all small maps (57 draws at 1/16, but the first draw there costs no more than a repeat).
- Tried and left out: ready pictures for sight tiles (200 of them 1.6 to 1.3 ms in Chromium, other pixels), a stored order of the names (0.01 ms).
- A repeated drag frame has no part left that stands out.
- Zoom out of finished layers ("veils"), names copied from prepared pictures: `history.md`.
