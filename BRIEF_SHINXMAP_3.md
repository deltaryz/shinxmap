# shinxmap phase 3: save import

delta, on "drop in your .sav and it checks everything off itself": "absolutely add that. make sure you can read a variety of emulator and flashcart save formats"

Part of the progress tracker. Everything runs in the browser, the file is never uploaded.

- Read: file picker (iOS: no accept filter that greys out odd extensions) and drag and drop on desktop. Accept by content, never by extension.
- Detect the game (RB, Y, GS, C) by layout and checksums. Red vs Blue and Gold vs Silver cannot always be told apart: then ask which. Japanese and other languages differ in layout: support where the decomps or good documentation give exact offsets, otherwise say clearly it is not supported.
- Formats, at least: raw SRAM (.sav, .srm, .sa1, .ram, 32 KB) from emulators and flashcarts (EverDrive, EZ-Flash Junior, Analogue Pocket, cart dumpers); padded or oversized files; RTC footers of every common length (VBA/mGBA/BGB/SameBoy variants); saves with a header in front; RetroArch compressed SRAM (rzip) ; 3DS Virtual Console; Goomba and Goomba Color SRAM on GBA flashcarts (compressed, several games per file); Delta on iOS; zip and gzip containers. Savestates (RetroArch raw/rzip, mGBA incl. PNG, SameBoy, BGB, VBA) if WRAM or SRAM can be located and validated reliably. Research each format from emulator source or docs, cite it in the README, and list what you could not test against a real file.
- Gen 2 keeps a backup copy: use it if the main one fails its checksum, and say so. A corrupt file must never change progress.
- Before applying, show a summary (game, trainer name, badges, play time, counts of what will be checked) and let the user merge or replace. Replace is undoable once.
- Map: trainers beaten, item balls, hidden items, gifts, dex seen and caught. State what the save cannot tell (some flags reset, e.g. berries, daily items, rematches), and do not check those.
- Optional if it falls out easily: fill in the headbutt trainer ID, and the current map and roamer locations from a Gen 2 save. Show those on the map.

Test files: saves_ref/ has delta's real Red and Blue saves (raw .srm and mGBA RetroArch states, plus two older Red snapshots, which should be subsets of the newest Red). They are private: never put them, or anything from them (trainer name, ID), in site/, tests shipped with it, README or screenshots. Make synthetic fixtures for everything else from the decomp layouts. The Red progress on record: she had Lavender Town, Rock Tunnel and Route 9 and 10 fully cleared of trainers and items by March 2026, use that as a sanity check.

delta: "You might be able to find other save specimens online. Don't forget playwright and byparr". So look for real specimens before settling for synthetic ones, above all Yellow, Gold, Silver, Crystal, saves with RTC footers, Goomba, VC and savestates: save editor and emulator repos with test fixtures (PKHeX and similar), save sharing sites, speedrun practice saves. Downloads are untrusted data: own empty folder under saves_ref/web/, never execute anything, parse with limits, no ROMs. Record source URL per file, and do not ship them. Use playwright for script-heavy pages. Byparr runs on a machine you cannot reach: if a site blocks you, write the exact URLs and what they would cover to saves_ref/WANTED.md, carry on, and mention it in the report. Wendy will fetch those.

Acceptance: a parser test per format with good, truncated, corrupt and wrong-game input; import checked against an independent script decoding the same save; all earlier tests pass; phone and desktop screenshots looked at. Build only, Wendy publishes.

## Scope rule (delta, overrides anything wordier above)
delta, verbatim: "this is mostly a map reference not a granular how to for every single micro feature". Show what is there and where. No walkthrough steps or explanatory paragraphs on the site; a short label or one short line where a reader would otherwise be misled. Details and evidence go in the report, not the page.
Also delta: "we assume the player already knows How, they are just referencing What".
