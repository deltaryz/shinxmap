# Events

Something that makes something else appear, change or become available. Written by `python3 mechanics.py events` from the lists in `mechanics.py`; `tests/mechanics_check.py` looks up each flag in the ROMs. The save import reads the flag named here (number in brackets).

All events of a game can be done in one save, together with everything that counts while Full Completion Mode is off, and none shuts out another. Some close other things (S.S. Anne leaves, Team Rocket leaves Silph Co): what is closed has the missable mark and has to be done before.
"Can it be missed": can its flag become impossible to set for good. No game clears one of these flags after the event, or sets one again that counts when cleared. `tests/mechanics_check.py` looks for that, `node tests/complete.js` ticks everything and expects 100%.

Kenya, Gold, Silver and Crystal: the man on Route 31 takes any Pokémon whose mail has the guard's text (`CheckPokeMail`). The guard gives it once. The text is lost when the mail is put into the Pack or deleted in the PC, or goes with a traded Pokémon. The player cannot write it again: its line break comes after 15 letters, that of a written mail after 16. TM50 Nightmare and the HP Up are lost with it, so the event stays, and all three have the mark.

## Red, Blue, Yellow

| Map | Event | What it changes | Flag | Can it be missed | Games |
| --- | --- | --- | --- | --- | --- |
| Silph Co 11F | Giovanni beaten | President gives the Master Ball, Team Rocket leaves Silph Co and Saffron City | `EVENT_BEAT_SILPH_CO_GIOVANNI` (1935) | no | Red, Blue, Yellow |
| Rocket Hideout B4F | Rocket #4 talked to after the battle | Lift Key lies on the floor | `EVENT_ROCKET_DROPPED_LIFT_KEY` (1702) | no | Red, Blue |
| Rocket Hideout B4F | Giovanni beaten | Silph Scope lies on the floor | `EVENT_BEAT_ROCKET_HIDEOUT_GIOVANNI` (1703) | no | Red, Blue, Yellow |
| Oak's Lab | Oak's Parcel delivered | Viridian Mart opens for business | `EVENT_OAK_GOT_PARCEL` (56) | no | Red, Blue, Yellow |
| Mt Moon B2F | Super Nerd beaten | One of the two fossils can be taken | `EVENT_BEAT_MT_MOON_EXIT_SUPER_NERD` (1401) | no | Red, Blue, Yellow |
| Bill's House | Bill turned back into a human | Bill gives the S.S. Ticket | `EVENT_USED_CELL_SEPARATOR_ON_BILL` (1371) | no | Red, Blue, Yellow |
| Vermilion Dock | S.S. Anne has left | Trainers and items on board are gone | `EVENT_SS_ANNE_LEFT` (1506) | no | Red, Blue, Yellow |
| Fighting Dojo | Karate Master beaten | Hitmonlee or Hitmonchan can be taken | `EVENT_BEAT_KARATE_MASTER` (849) | no | Red, Blue, Yellow |
| Vermilion Gym | Lt. Surge beaten | Officer Jenny gives Squirtle in Vermilion City | `EVENT_BEAT_LT_SURGE` (359) | no | Yellow |
| Rocket Hideout B4F | Rocket #2 beaten | Lift Key lies on the floor | `EVENT_ROCKET_DROPPED_LIFT_KEY` (1702) | no | Yellow |

## Gold, Silver, Crystal

| Map | Event | What it changes | Flag | Can it be missed | Games |
| --- | --- | --- | --- | --- | --- |
| Team Rocket Base B2F | Radio transmitter stopped | Trainers at the Lake of Rage, Mahogany Gym opens | `EVENT_CLEARED_ROCKET_HIDEOUT` (34) | no | Gold, Silver, Crystal |
| Vermilion Port | First trip on the S.S. Aqua | Other trainers on board from now on | `EVENT_FAST_SHIP_FIRST_TIME` (48) | no | Gold, Silver, Crystal |
| Ruins of Alph Kabuto Chamber | Kabuto puzzle complete | Allows encounters with Unown A - K | `EVENT_SOLVED_KABUTO_PUZZLE` (673) | no | Gold, Silver, Crystal |
| Ruins of Alph Omanyte Chamber | Omanyte puzzle complete | Allows encounters with Unown L - R | `EVENT_SOLVED_OMANYTE_PUZZLE` (674) | no | Gold, Silver, Crystal |
| Ruins of Alph Aerodactyl Chamber | Aerodactyl puzzle complete | Allows encounters with Unown S - W | `EVENT_SOLVED_AERODACTYL_PUZZLE` (675) | no | Gold, Silver, Crystal |
| Ruins of Alph Ho-Oh Chamber | Ho-Oh puzzle complete | Allows encounters with Unown X - Z | `EVENT_SOLVED_HO_OH_PUZZLE` (672) | no | Gold, Silver, Crystal |
| Elm's Lab | Mystery Egg given to Elm | Cherrygrove Mart sells Poké Balls | `EVENT_GAVE_MYSTERY_EGG_TO_ELM` (31) | no | Gold, Silver, Crystal |
| Violet Gym | Falkner beaten | Elm's aide gives the Togepi Egg in Violet City | `EVENT_BEAT_FALKNER` (1213) | no | Gold, Silver, Crystal |
| Slowpoke Well B1F | Team Rocket driven out of the well | Kurt makes Poké Balls from apricorns | `EVENT_CLEARED_SLOWPOKE_WELL` (43) | no | Gold, Silver, Crystal |
| Ilex Forest | Farfetch'd brought back | Charcoal maker gives HM01 Cut | `EVENT_HERDED_FARFETCHD` (41) | no | Gold, Silver, Crystal |
| Goldenrod Gym | Whitney beaten | Flower Shop gives the Squirtbottle | `EVENT_BEAT_WHITNEY` (1215) | no | Gold, Silver, Crystal |
| Route 36 | Sudowoodo beaten or caught | TM08 Rock Smash from a man on this route | `EVENT_FOUGHT_SUDOWOODO` (42) | no | Gold, Silver, Crystal |
| Route 31 | Mail delivered with Kenya | HP Up from the guard in the gate south of Route 35 | `EVENT_GAVE_KENYA` (81) | yes: gone once Kenya's mail is lost | Gold, Silver, Crystal |
| Burned Tower B1F | Beasts released | Raikou, Entei and Suicune roam Johto | `EVENT_RELEASED_THE_BEASTS` (123) | no | Gold, Silver |
| Dance Theater | All five Kimono Girls beaten | HM03 Surf from the gentleman | `EVENT_BEAT_KIMONO_GIRL_NAOKO` (1247) and `EVENT_BEAT_KIMONO_GIRL_SAYO` (1248) and `EVENT_BEAT_KIMONO_GIRL_ZUKI` (1249) and `EVENT_BEAT_KIMONO_GIRL_KUNI` (1250) and `EVENT_BEAT_KIMONO_GIRL_MIKI` (1251) | no | Gold, Silver, Crystal |
| Ecruteak Pokémon Center 1F | Bill met | Bill gives Eevee in Goldenrod City | `EVENT_MET_BILL` (1810), on from the start, cleared by it | no | Gold, Silver, Crystal |
| Route 39 Barn | Miltank fed until healthy | MooMoo Milk for sale in the farmhouse | `EVENT_HEALED_MOOMOO` (61) | no | Gold, Silver, Crystal |
| Olivine Lighthouse 6F | Jasmine asked for medicine | Secretpotion from the pharmacy in Cianwood City | `EVENT_JASMINE_EXPLAINED_AMPHYS_SICKNESS` (55) | no | Gold, Silver, Crystal |
| Olivine Lighthouse 6F | Ampharos cured | Jasmine is back in Olivine Gym | `EVENT_JASMINE_RETURNED_TO_GYM` (32) | no | Gold, Silver, Crystal |
| Cianwood Gym | Chuck beaten | HM02 Fly from his wife outside | `EVENT_BEAT_CHUCK` (1218) | no | Gold, Silver, Crystal |
| Radio Tower 5F | Team Rocket driven out of the tower | Mahogany Mart and Blackthorn Gym open, gifts on 3F and 4F | `EVENT_CLEARED_RADIO_TOWER` (33) | no | Gold, Silver, Crystal |
| Hall of Fame | Elite Four beaten | S.S.Ticket from Elm | `EVENT_BEAT_ELITE_FOUR` (68) | no | Gold, Silver |
| Power Plant | Manager talked to | Machine Part hidden in Cerulean Gym | `EVENT_MET_MANAGER_AT_POWER_PLANT` (202) | no | Gold, Silver, Crystal |
| Power Plant | Machine Part returned | Magnet Train runs, Lavender Radio Tower gives the EXPN Card | `EVENT_RETURNED_MACHINE_PART` (201) | no | Gold, Silver, Crystal |
| Cerulean Gym | Rocket met | Rocket to battle on Route 24 | `EVENT_MET_ROCKET_GRUNT_AT_CERULEAN_GYM` (203) | no | Gold, Silver, Crystal |
| Route 25 | Misty met | Misty and her trainers are in Cerulean Gym | `EVENT_TRAINERS_IN_CERULEAN_GYM` (1903), on from the start, cleared by it | no | Gold, Silver, Crystal |
| Copycat's House 2F | Copycat asked for her doll | Lost Item from the Fan Club in Vermilion City | `EVENT_MET_COPYCAT_FOUND_OUT_ABOUT_LOST_ITEM` (207) | no | Gold, Silver, Crystal |
| Mt Moon | Rival beaten | Rival in Dragon's Den and at Indigo Plateau | `EVENT_BEAT_RIVAL_IN_MT_MOON` (793) | no | Gold, Silver, Crystal |
| Cinnabar Island | Blue talked to | Blue is in Viridian Gym | `EVENT_VIRIDIAN_GYM_BLUE` (1910), on from the start, cleared by it | no | Gold, Silver, Crystal |
| Burned Tower B1F | Beasts released | Raikou and Entei roam Johto | `EVENT_RELEASED_THE_BEASTS` (123) | no | Crystal |
| Hall of Fame | Elite Four beaten | S.S.Ticket from Elm, move tutor in Goldenrod City | `EVENT_BEAT_ELITE_FOUR` (68) | no | Crystal |
