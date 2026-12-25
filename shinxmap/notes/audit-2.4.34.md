# Game data audit, 2.4.34

All six ROMs read separately with code of its own (`tests/audit/rom1.py`, `rom2.py`), every value of the site's data compared (`gen1.py`, `gen2.py`), then the text of every map of every game compared with the data (`labels.js`). Baseline: 2.4.33, `e9eba93`. Addresses are file offsets.

## Checked

| | Red | Blue | Yellow | Gold | Silver | Crystal |
|---|---|---|---|---|---|---|
| wild tables, rates, fishing, headbutt, rock smash, swarms, contest, roamers | 2,216 | 2,222 | 2,116 | 10,837 | 10,889 | 10,482 |
| trainers: place, sight, flag, class, Pokemon, moves, rematches | 7,233 | 7,233 | 7,061 | 8,332 | 8,332 | 9,014 |
| items, hidden items, trees, gifts, coins | 731 | 731 | 755 | 1,322 | 1,322 | 1,557 |
| shops, prizes, trades | 252 | 252 | 250 | 667 | 667 | 722 |
| gift and overworld Pokemon | 77 | 77 | 79 | 115 | 115 | 155 |
| doors, lifts, holes, edges, ways by script | 1,117 | 1,117 | 1,122 | 5,561 | 5,561 | 5,760 |
| blocks, tiles, palettes | 91,879 | 91,879 | 95,327 | 150,276 | 150,276 | 181,003 |
| missable marks, healers, weekdays | 243 | 243 | 236 | 257 | 257 | 267 |
| Pokedex numbers, base stats | 159 | 159 | 147 | 299 | 299 | 307 |
| **all** | 103,907 | 103,913 | 107,093 | 177,666 | 177,718 | 209,267 |

Labels: 222 maps in Red and Blue, 223 in Yellow, 355 in Gold and Silver, 372 in Crystal. On each: title, legend, sections, checkboxes, count in the list, names on the map, item names, what can be missed, exits.

## Wrong and fixed, most serious first

| Games | Where | ROM | The site had |
|---|---|---|---|
| Yellow | Jessie & James (Mt Moon B2F, Rocket Hideout B4F, Pokemon Tower 7F, Silph Co 11F) | four battles, Rocket teams 42 to 45 (`0x49EEC`, `0x456B1`, `0x60E1E`, `0x623CB`) | none of them |
| Red, Blue, Yellow | Game Corner floor | 12 hidden coin spots, 240 coins (`0x76822`, Yellow `0x7611E`) | none of them |
| Red, Blue | all eight Gym Leaders | LoneMoves counts from 0 (`0x39D22`): Onix Bide, Starmie BubbleBeam, Raichu Thunderbolt, Vileplume Mega Drain, Weezing Toxic, Alakazam Psywave, Arcanine Fire Blast, Rhydon Fissure | the special move one Pokemon too early |
| Red, Blue, Yellow | 154 trainer Pokemon in Red and Blue, 125 in Yellow | a known move is not taught again (WriteMonMoves `0x3AFB8`, Yellow `0x3B13F`) | the move twice and an earlier one lost: Route 6 Raticate L16 has Tackle, Tail Whip, Quick Attack, Hyper Fang |
| Gold, Silver, Crystal | Blackthorn Gym 1F and 2F (5), Fuchsia Gym (4) | Clair (`0x14C024`, Crystal `0x194E24`) and Janine (`0x1700D3`, Crystal `0x195DB9`) mark all their trainers as beaten | no mark |
| Gold, Silver | Rainbow Wing and Silver Wing | Gold: Rainbow at Radio Tower 5F, Silver in Pewter City (`0x13583E`). Silver the other way round | both wings in both places |
| Crystal | Kurt's House | Level, Moon, Friend, Fast, Heavy and Love Ball | only the Lure Ball |
| all | Snorlax (Routes 12 and 16, Vermilion City), Sudowoodo, Ho-Oh, Lugia | gone after every battle, also a lost one (`0x59619`, `0x59959`; Sudowoodo `0x12E1E9`, Crystal `0x19407B`) | Sudowoodo "unless the player runs", the others "even if the player runs" |
| Gold, Silver, Crystal | ways by script | Abra to New Bark Town, any time; National Park gates: Bug-Catching Contest; ports: S.S. Aqua; Battle Tower: after the battles | "Taken there by the story" |
| Red, Blue | 116 indoor maps, Super Game Boy colors | the colors of the last town (`0x71EC7`) | the color of a route |
| Red, Blue, Yellow | encounter rate | out of 256: 25 is 9.8% | "Rate 25", in the image export too |
| Red, Blue, Yellow | Vicegrip, Guard Spec., Thunderstone, TM10 Double-Edge, Poké Flute | as here | Vise Grip, Guard Spec, Thunder Stone, Double Edge, Poke Flute |
| Red, Blue, Yellow | completion pane | 19 TMs handed over by people | the number without the move |
| Gold, Silver, Crystal | Pokémon Fan Club | as the other Pokémon maps | Pokemon Fan Club |
| all | seven short lines | | "you" or "your" for the player |

## Shown differently on purpose or left out: delta decided

Built in 2.4.36: Gen 1's gifts on the maps, all three vending machines, the healer in Silph Co 9F, the times of day, the 18 coins, what the move tutor and the rival need first, "Pokémon Center" and "Pokémon Tower" everywhere, and "One battle only" for the overworld Pokémon. The lines below are as they stood in 2.4.34. Built in 2.4.38: all four vending machine tiles (8,1 to 11,1) on 6F of the Gen 2 department stores in Celadon and Goldenrod.

- Gen 1: about 40 items that people hand over (HMs, rods, Master Ball ...) stand in the completion pane but not on the maps. Gen 2 shows them on the maps.
- Celadon Mart Roof (Gen 1): three vending machines, one marked. The others stand at 11,1 and 12,2.
- Silph Co 9F: the healer stops after Giovanni. The page does not say so.
- Gen 2, only at night: Officer Keith (Route 34), Officer Dirk (Route 35), Crystal's PokéFan Jaime (Route 39), TM03 Curse in the Celadon Mansion Roof House. The page does not say so.
- Celadon Game Corner (Gen 2): a man gives 18 coins at 8,10. Not shown; Gen 1's coin gifts are.
- Battle Tower: the prize, five of a random vitamin, is not shown.
- Move tutor: needs the Hall of Fame and the Coin Case. The rival at Indigo Plateau and in the Dragon's Den needs the Mt Moon battle first. The rows do not say so.
- The rival at Indigo Plateau returns every week and counts once, like a trainer. Cal in the Trainer House is left out of the count.
- Names: Gen 1 "Pokecenter", "Pokemon Tower" and capitals for trainer classes, Gen 2 "Pokémon Center" and mixed case.
- Red Scale: only named in the line below Gyarados.
- Celebi and the GS Ball: on the original cartridge only through a mobile event in Japan.

Rightly not shown: unused maps, doors without a way through, Burned Tower's trainers without a script, the catching lesson on Route 29, the five headbutt tables the game never reads.
