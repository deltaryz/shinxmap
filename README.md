<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="logo-light.png"><img src="logo.png" alt="shinxmap" width="560"></picture></p>

Interactive map browser and progress tracker for the Gen 1 and Gen 2 Pokémon games. Runs in the browser, on phones and desktop.

**[shinxmap.net](https://shinxmap.net)** · [deltaryz.com](https://deltaryz.com)

| Map | Games |
|---|---|
| Kanto | Red, Blue, Yellow |
| Johto and Kanto | Gold, Silver, Crystal |

Each game has its own data. You only see what is in the version you picked.

## Features

- **Connected overworld.** Tap a map to open it, tap a door or warp to go through it.
- **Map data.** Wild encounters with exact rates, trainers with teams and moves, items, hidden items, shops, gifts, trades and exits. Anything you can permanently miss is marked.
- **Progress tracker.** Tick off items, trainers, and Pokémon seen and caught, separately per game. A completion pane lists what is left.
- **Save import.** Fills in the tracker from a cartridge save (`.sav`, `.srm`), 3DS Virtual Console save, or an emulator savestate. The file never leaves your browser.
- **Gen 1:** trainer line of sight and Trainer Fly glitch tiles.
- **Gen 2:** roaming Pokémon routes, headbutt tree odds for your trainer ID, and events by weekday and time of day.
- **Palettes.** Game Boy gray and green, Super Game Boy, Game Boy Color.
- **PNG export** of any map with its data.

The data is extracted from the ROMs with help from the [pret](https://github.com/pret) disassemblies. No ROMs are included.

## AI usage

The code in this repository was written by AI: mostly Claude Opus, with some GPT. deltaryz came up with the project, directed the design and features, and tested it.

Map data comes from scripts that read the ROMs, not from a model's memory, and an audit script compares it with all six ROMs. Mistakes are still possible.
