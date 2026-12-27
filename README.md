<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="logo-light.png"><img src="logo.png" alt="shinxmap" width="560"></picture></p>

**[shinxmap.net](https://shinxmap.net)** · made with <3 by [deltaryz](https://deltaryz.com)

Interactive map browser and progress tracker for the Gen 1 and Gen 2 Pokémon games, with emulator/flashcart save data import. Optimized for both mobile and desktop.

All game information is extracted from real game ROMs and save data with help from the [pret](https://github.com/pret) disassembly projects. No ROMs are provided.

![Screenshot of Crystal version's full Johto map with all icons enabled](img/johto.png)

Despite being a lifelong PokéFan, I have never actually completed a Pokédex. I wanted to 'Catch 'Em All' for the first time ever, and I found existing resources tedious to utilize as reference - sometimes even measurably incorrect.

This naturally led me to carry out some ROM data forensics in an effort to discern the info I wanted, quickly followed by tools to streamline said forensics and reuse it across games - eventually, this is what became shinxmap.

shinxmap is the natural conclusion of me asking "how can I make this info easier to reference?", in whatever format and layout my neurodivergent brain found most intuitive and ergonomic.

It began as a simple PNG map renderer with basic encounter tables.

![Screenshot of Route 44's detailed info panel](img/route44.png)
![Screenshot of the overview displaying multiple rooms of Silver Cave and how their exits connect](img/cavemap.png)

## Features

### The Whole Game
All map sections, optionally including interiors and sprites, can simultaneously be displayed at full 1:1 resolution. Visually explore the locations of all items, trainers, HM obstacles, exits, floors, encounter tables, weekly events, and more, without ever reloading the page.
### Point and Click
All warps and exits can be followed by simply clicking the tile, and map connections highlight on mouseover. All items and trainers hotlink their corresponding positions and info when you click them, on both the maps and info sheets. The completion pane also hotlinks all relevant maps and encounter locations, similar to a Pokédex. Map and completion lists have instant text filtering.
### Version Differences
All version-specific maps, encounter data, color palettes, and completion requirements are available. The current displayed version and palette can be hot-swapped at any time. Completion and save data is tracked separately per version.
### Full Completion Tracking
Every single item, trainer, key, event, and Pokémon seen or caught can be tracked to help any aspiring trainer "Catch 'Em All" (and then some). Multiple versions can be combined to track cumulative completion. Completion can measure all that can be done in a single cartridge and save file, or entire-gen completion with a full Pokédex.
### Import Real Save Data
Multiple flashcart and emulator save formats are supported, so your current completion status can be visualized with no tedious bookkeeping required. See at a glance exactly which hidden items and rare Pokémon you've missed, and where they are. Completed items can be hidden to condense information and only show what you need to do next.
### PNG Export
Create an easily shareable PNG render of the current map and all of its information, for easier sharing and quick reference.

![PNG render of Saffron Gym, exported from Crystal](img/crystal-saffron.png)

### AI usage disclaimer

This is a heavily AI-assisted project. The code in this repository was written by AI, and ROM data analysis was conducted by AI.

Most user-facing text is hand-written, including the full contents of this readme (yes, even the references list).

This project was almost entirely completed from an iPhone 12 mini, standing outside in a wet Seattle winter. I did not have access to proper development tools, or even a keyboard.

I am an experienced web developer and have written web apps by hand for over 10 years. I put everything I make - regardless of what tools I used, AI or not - through extensive testing, QA, and iterative design work. I care deeply about the quality of what is produced, and I do not release anything I am not proud of.

I make things because I intend to use those things myself, which means I care that it does its job well. This is not a "one-prompt wonder" kind of project - hundreds of iterations, corrections, and alterations have ben made. AI output is always taken with skepticism and appropriate caution. I never trust it at face value, no matter how confident it is.

This project would not have existed at all without AI. I hope its quality and usefulness can speak for itself.

All git commits will have `user.name` set as the AI model that facilitated it, or `deltaryz` when it was me pushing a commit with my own hands. I believe in transparency and honesty, it benefits no one to hide how something was made. Users deserve to make informed decisions about what they are reading and running on their computer.

Please do create issues for any bugs or inaccuracies that are found.

Please don't kill me

## Credits and References

### Dependencies and Tools
- [fzstd](https://github.com/101arrowz/fzstd) for save decompression
- [PyBoy](https://docs.pyboy.dk/) for automated emulator testing and RAM dumping
- [RGBDS](https://rgbds.gbdev.io/)
- Playwright (Chromium, WebKit) for browser and layout tests
- Fonts:
  - [inter](https://github.com/rsms/inter)
  - [Space Grotesk](https://github.com/floriankarsten/space-grotesk)
### General game info and reference
- Nintendo and Game Freak for producing these wonderful games
- [pret](https://github.com/pret)'s disassembly projects
- [veekun's tables](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) (pokeapi)
- [Bulbapedia](https://bulbapedia.bulbagarden.net/)
- [Serebii](https://www.serebii.net/pokearth/)
- Dragonflycave's catch formula writeups
  - [Gen 1](https://www.dragonflycave.com/mechanics/gen-i-capturing)
  - [Gen 2](https://www.dragonflycave.com/mechanics/gen-ii-capturing)
- [GlitchCity](https://glitchcity.wiki/wiki/Trainer_escape_glitch) wiki
### Saves and savestate formats
- PKHeX
  - [Gen 1](https://github.com/kwsch/PKHeX/blob/master/PKHeX.Core/Saves/Substructures/Gen12/SAV1Offsets.cs)
  - [Gen 2](https://github.com/kwsch/PKHeX/blob/master/PKHeX.Core/Saves/Substructures/Gen12/SAV2Offsets.cs)
- [SameBoy](https://github.com/LIJI32/SameBoy/blob/master/BESS.md)
- [mGBA](https://github.com/mgba-emu/mgba/blob/master/include/mgba/internal/gb/serialize.h) (serialize.h)
- Gambatte (statesaver.cpp)
  - [Gambatte-Speedrun](https://github.com/pokemon-speedrunning/gambatte-core/blob/master/libgambatte/src/statesaver.cpp)
  - [RetroArch core](https://github.com/libretro/gambatte-libretro/blob/master/libgambatte/src/statesaver.cpp)
- [VBA-M](https://github.com/visualboyadvance-m/visualboyadvance-m/blob/master/src/core/gb/gb.cpp) (gb.cpp)
- RetroArch
  - [savestates](https://github.com/libretro/RetroArch/blob/master/tasks/task_save.c) (task_save.c)
  - [rzip](https://github.com/libretro/libretro-common/blob/master/streams/rzip_stream.c) (rzip_stream.c)
- [Goomba](https://github.com/libertyernie/goombasav/blob/master/goombasav.h) / Goomba Color (goombasav.h)
- [Pan Docs](https://gbdev.io/pandocs/MBC3.html), MBC3 clock
- Real-world save data and savestate specimens from:
  - [Internet Archive](https://archive.org/)
  - [Zophar's Domain](https://www.zophar.net/savestates/gameboy.html)
  - [Speedrun.com](https://www.speedrun.com/pkmnredblue/resources)