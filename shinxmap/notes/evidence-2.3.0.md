# What 2.3.0 shows and why

Made by `tests/evidence.py` from `build_report.json`. Paths are inside the named decompilation. `gone`: lost for good. `one`: choose one of several.

## Red and Blue (pokered)

### Missable: 124

| Map | What | Kind | Line on the page | Evidence |
|---|---|---|---|---|
| OAKS_LAB | CHARMANDER, SQUIRTLE, BULBASAUR | one | Choose one of the three | scripts/OaksLab.asm: BIT_GOT_STARTER is set after one choice |
| FIGHTING_DOJO | HITMONLEE, HITMONCHAN | one | Choose Hitmonlee or Hitmonchan | scripts/FightingDojo.asm: CheckEitherEventSet EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN |
| CINNABAR_LAB_FOSSIL_ROOM | OMANYTE, KABUTO | one | Only from the fossil taken in Mt Moon | scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject |
| ROUTE_12 | SNORLAX | gone | Gone after the battle, whatever the result | scripts/Route12.asm: HideObject before the battle, so it is gone after a loss too |
| ROUTE_16 | SNORLAX | gone | Gone after the battle, whatever the result | scripts/Route16.asm: HideObject before the battle, so it is gone after a loss too |
| MT_MOON_B2F | DOME FOSSIL, HELIX FOSSIL | one | Choose one fossil | scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject |
| OAKS_LAB | 5 POKE BALLS | gone | After the rival on Route 22, only while the player owns one species and no Poké Balls | scripts/OaksLab.asm OaksLabOak1Text: wPokedexOwned cp 2, IsItemInBag POKE_BALL, EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE |
| ROUTE_22 | RIVAL | gone | Gone after beating Brock | scripts/PewterGym.asm: HideObject TOGGLE_ROUTE_22_RIVAL_1, ResetEvents EVENT_1ST_ROUTE22_RIVAL_BATTLE |
| VIRIDIAN_GYM | COOLTRAINER♂ x3, BLACKBELT x3, TAMER x2 | gone | No battle after beating Giovanni | scripts/ViridianGym.asm: the win sets the beaten flag of every trainer there |
| PEWTER_GYM | JR.TRAINER♂ | gone | No battle after beating Brock | scripts/PewterGym.asm: the win sets the beaten flag of every trainer there |
| CERULEAN_GYM | JR.TRAINER♀, SWIMMER | gone | No battle after beating Misty | scripts/CeruleanGym.asm: the win sets the beaten flag of every trainer there |
| POWER_PLANT | VOLTORB x6, ELECTRODE x2, ZAPDOS | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| VERMILION_GYM | GENTLEMAN, ROCKER, SAILOR | gone | No battle after beating Lt. Surge | scripts/VermilionGym.asm: the win sets the beaten flag of every trainer there |
| SS_ANNE_BOW | SAILOR x2 | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_KITCHEN | GREAT_BALL | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_1F_ROOMS | TM08 Body Slam, GENTLEMAN x2, YOUNGSTER, LASS | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_2F_ROOMS | MAX_ETHER, RARE_CANDY, GENTLEMAN x2, FISHERMAN, LASS | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_B1F_ROOMS | ETHER, TM44 Rest, MAX_POTION, HYPER_POTION, SAILOR x5, FISHERMAN | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| CELADON_GYM | LASS x2, BEAUTY x3, JR.TRAINER♀, COOLTRAINER♀ | gone | No battle after beating Erika | scripts/CeladonGym.asm: the win sets the beaten flag of every trainer there |
| FUCHSIA_GYM | JUGGLER x4, TAMER x2 | gone | No battle after beating Koga | scripts/FuchsiaGym.asm: the win sets the beaten flag of every trainer there |
| SEAFOAM_ISLANDS_B4F | ARTICUNO | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| CINNABAR_GYM | SUPER NERD x4, BURGLAR x3 | gone | No battle after beating Blaine | scripts/CinnabarGym.asm: the win sets the beaten flag of every trainer there |
| FIGHTING_DOJO | BLACKBELT x4 | gone | No battle after beating the Karate Master | scripts/FightingDojo.asm: the win sets the beaten flag of every trainer there |
| SAFFRON_GYM | CHANNELER x3, PSYCHIC x4 | gone | No battle after beating Sabrina | scripts/SaffronGym.asm: the win sets the beaten flag of every trainer there |
| VICTORY_ROAD_2F | MOLTRES | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| SILPH_CO_2F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_2 |
| SILPH_CO_2F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_3 |
| SILPH_CO_2F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_4 |
| SILPH_CO_2F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_5 |
| SILPH_CO_3F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_3F_1 |
| SILPH_CO_3F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_3F_2 |
| SILPH_CO_4F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_1 |
| SILPH_CO_4F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_2 |
| SILPH_CO_4F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_3 |
| SILPH_CO_5F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_1 |
| SILPH_CO_5F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_2 |
| SILPH_CO_5F | JUGGLER | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_3 |
| SILPH_CO_5F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_4 |
| SILPH_CO_6F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_1 |
| SILPH_CO_6F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_2 |
| SILPH_CO_6F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_3 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_1 |
| SILPH_CO_7F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_2 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_3 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_4 |
| SILPH_CO_8F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_1 |
| SILPH_CO_8F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_2 |
| SILPH_CO_8F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_3 |
| CERULEAN_CAVE_B1F | MEWTWO | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| SILPH_CO_9F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_1 |
| SILPH_CO_9F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_2 |
| SILPH_CO_9F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_3 |
| SILPH_CO_10F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_10F_1 |
| SILPH_CO_10F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_10F_2 |
| SILPH_CO_11F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_11F_2 |
| SILPH_CO_11F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_11F_3 |

### Looked at, not missable

- SS_ANNE_2F RIVAL (`o113`): he blocks the way to HM01, and the ship only leaves after HM01
- SILPH_CO_11F GIOVANNI (`e1935`): he is the event

### Healers: 15 maps

- CELADON_POKECENTER at (3, 1): scripts/CeladonPokecenter.asm CeladonPokecenterNurseText
- CERULEAN_POKECENTER at (3, 1): scripts/CeruleanPokecenter.asm CeruleanPokecenterNurseText
- CINNABAR_POKECENTER at (3, 1): scripts/CinnabarPokecenter.asm CinnabarPokecenterNurseText
- FUCHSIA_POKECENTER at (3, 1): scripts/FuchsiaPokecenter.asm FuchsiaPokecenterNurseText
- INDIGO_PLATEAU_LOBBY at (7, 5): scripts/IndigoPlateauLobby.asm IndigoPlateauLobbyNurseText
- LAVENDER_POKECENTER at (3, 1): scripts/LavenderPokecenter.asm LavenderPokecenterNurseText
- MT_MOON_POKECENTER at (3, 1): scripts/MtMoonPokecenter.asm MtMoonPokecenterNurseText
- PEWTER_POKECENTER at (3, 1): scripts/PewterPokecenter.asm PewterPokecenterNurseText
- POKEMON_TOWER_5F at (10, 8), (11, 8), (10, 9), (11, 9): scripts/PokemonTower5F.asm PokemonTower5FDefaultScript
- REDS_HOUSE_1F at (5, 4): scripts/RedsHouse1F.asm RedsHouse1FMomHealScript, once the player has a Pokemon
- ROCK_TUNNEL_POKECENTER at (3, 1): scripts/RockTunnelPokecenter.asm RockTunnelPokecenterNurseText
- SAFFRON_POKECENTER at (3, 1): scripts/SaffronPokecenter.asm SaffronPokecenterNurseText
- SILPH_CO_9F at (3, 14): scripts/SilphCo9F.asm SilphCo9FNurseText, until Giovanni is beaten
- VERMILION_POKECENTER at (3, 1): scripts/VermilionPokecenter.asm VermilionPokecenterNurseText
- VIRIDIAN_POKECENTER at (3, 1): scripts/ViridianPokecenter.asm ViridianPokecenterNurseText

Heals that are not healers:

- OAKS_LAB - scripts/OaksLab.asm OaksLabRivalEndBattleScript - once, after the rival battle

### Shops and prizes: 24

- ViridianMartClerkText - VIRIDIAN_MART - 4
- PewterMartClerkText - PEWTER_MART - 7
- CeruleanMartClerkText - CERULEAN_MART - 7
- UnusedBikeShopClerkText - unused in the game
- VermilionMartClerkText - VERMILION_MART - 6
- LavenderMartClerkText - LAVENDER_MART - 9
- CeladonMart2FClerk1Text - CELADON_MART_2F - 9
- CeladonMart2FClerk2Text - CELADON_MART_2F - 9
- CeladonMart4FClerkText - CELADON_MART_4F - 5
- CeladonMart5FClerk1Text - CELADON_MART_5F - 7
- CeladonMart5FClerk2Text - CELADON_MART_5F - 5
- FuchsiaMartClerkText - FUCHSIA_MART - 6
- UnusedMartClerkText - unused in the game
- CinnabarMartClerkText - CINNABAR_MART - 7
- SaffronMartClerkText - SAFFRON_MART - 6
- IndigoPlateauLobbyClerkText - INDIGO_PLATEAU_LOBBY - 7
- VendingPrices - CELADON_MART_ROOF - 3
- GameCornerClerk1Text - GAME_CORNER - 1
- PrizeMenuMon1 - red - 3
- PrizeMenuMon2 - red - 3
- PrizeMenuTMs - red - 3
- PrizeMenuMon1 - blue - 3
- PrizeMenuMon2 - blue - 3
- PrizeMenuTMs - blue - 3

### Trades: 9

- 6 - LOLA - CERULEAN_TRADE_HOUSE - scripts/CeruleanTradeHouse.asm CeruleanTradeHouseGamblerText
- 3 - SAILOR - CINNABAR_LAB_FOSSIL_ROOM - scripts/CinnabarLabFossilRoom.asm CinnabarLabFossilRoomScientist2Text
- 7 - DORIS - CINNABAR_LAB_TRADE_ROOM - scripts/CinnabarLabTradeRoom.asm CinnabarLabTradeRoomGrampsText
- 8 - CRINKLES - CINNABAR_LAB_TRADE_ROOM - scripts/CinnabarLabTradeRoom.asm CinnabarLabTradeRoomBeautyText
- 0 - TERRY - ROUTE_11_GATE_2F - scripts/Route11Gate2F.asm Route11Gate2FYoungsterText
- 5 - MARC - ROUTE_18_GATE_2F - scripts/Route18Gate2F.asm Route18Gate2FYoungsterText
- 1 - MARCEL - ROUTE_2_TRADE_HOUSE - scripts/Route2TradeHouse.asm Route2TradeHouseGameboyKidText
- 9 - SPOT - UNDERGROUND_PATH_ROUTE_5 - scripts/UndergroundPathRoute5.asm UndergroundPathRoute5LittleGirlText
- 4 - DUX - VERMILION_TRADE_HOUSE - scripts/VermilionTradeHouse.asm VermilionTradeHouseLittleGirlText
- not used by any map: CHIKUCHIKU

### Gift and overworld Pokemon: 26

- OAKS_LAB: CHARMANDER L5, gift (`x:OAKS_LAB:gift:CHARMANDER`)
- OAKS_LAB: SQUIRTLE L5, gift (`x:OAKS_LAB:gift:SQUIRTLE`)
- OAKS_LAB: BULBASAUR L5, gift (`x:OAKS_LAB:gift:BULBASAUR`)
- MT_MOON_POKECENTER: MAGIKARP L5, gift (`e1023`)
- CELADON_MANSION_ROOF_HOUSE: EEVEE L25, gift (`o69`)
- FIGHTING_DOJO: HITMONLEE L30, gift (`e854`)
- FIGHTING_DOJO: HITMONCHAN L30, gift (`e855`)
- SILPH_CO_7F: LAPRAS L15, gift (`s48`)
- CINNABAR_LAB_FOSSIL_ROOM: OMANYTE L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:OMANYTE`)
- CINNABAR_LAB_FOSSIL_ROOM: KABUTO L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:KABUTO`)
- CINNABAR_LAB_FOSSIL_ROOM: AERODACTYL L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:AERODACTYL`)
- ROUTE_12: SNORLAX L30, wild (`e1167`)
- ROUTE_16: SNORLAX L30, wild (`e1225`)
- POKEMON_TOWER_6F: MAROWAK L30, battle (`e271`)
- POWER_PLANT: VOLTORB L40, wild (`e1121`)
- POWER_PLANT: VOLTORB L40, wild (`e1122`)
- POWER_PLANT: VOLTORB L40, wild (`e1123`)
- POWER_PLANT: ELECTRODE L43, wild (`e1124`)
- POWER_PLANT: VOLTORB L40, wild (`e1125`)
- POWER_PLANT: VOLTORB L40, wild (`e1126`)
- POWER_PLANT: ELECTRODE L43, wild (`e1127`)
- POWER_PLANT: VOLTORB L40, wild (`e1128`)
- POWER_PLANT: ZAPDOS L50, wild (`e1129`)
- SEAFOAM_ISLANDS_B4F: ARTICUNO L50, wild (`e2522`)
- VICTORY_ROAD_2F: MOLTRES L50, wild (`e1342`)
- CERULEAN_CAVE_B1F: MEWTWO L70, wild (`e2241`)
- left out: ViridianCity - the old man shows how to catch

## Yellow (pokeyellow)

### Missable: 120

| Map | What | Kind | Line on the page | Evidence |
|---|---|---|---|---|
| FIGHTING_DOJO | HITMONLEE, HITMONCHAN | one | Choose Hitmonlee or Hitmonchan | scripts/FightingDojo.asm: CheckEitherEventSet EVENT_GOT_HITMONLEE, EVENT_GOT_HITMONCHAN |
| CINNABAR_LAB_FOSSIL_ROOM | OMANYTE, KABUTO | one | Only from the fossil taken in Mt Moon | scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject |
| ROUTE_12 | SNORLAX | gone | Gone after the battle, whatever the result | scripts/Route12.asm: HideObject before the battle, so it is gone after a loss too |
| ROUTE_16 | SNORLAX | gone | Gone after the battle, whatever the result | scripts/Route16.asm: HideObject before the battle, so it is gone after a loss too |
| MT_MOON_B2F | DOME FOSSIL, HELIX FOSSIL | one | Choose one fossil | scripts/MtMoonB2F.asm: the Super Nerd takes the other fossil, HideObject |
| OAKS_LAB | 5 POKE BALLS | gone | After the rival on Route 22, only while the player owns one species and no Poké Balls | scripts/OaksLab.asm OaksLabOak1Text: wPokedexOwned cp 2, IsItemInBag POKE_BALL, EVENT_BEAT_ROUTE22_RIVAL_1ST_BATTLE |
| ROUTE_22 | RIVAL | gone | Gone after beating Brock | scripts/PewterGym.asm: HideObject TOGGLE_ROUTE_22_RIVAL_1, ResetEvents EVENT_1ST_ROUTE22_RIVAL_BATTLE |
| VIRIDIAN_GYM | COOLTRAINER♂ x3, BLACKBELT x3, TAMER x2 | gone | No battle after beating Giovanni | scripts/ViridianGym.asm: the win sets the beaten flag of every trainer there |
| PEWTER_GYM | JR.TRAINER♂ | gone | No battle after beating Brock | scripts/PewterGym.asm: the win sets the beaten flag of every trainer there |
| CERULEAN_GYM | JR.TRAINER♀, SWIMMER | gone | No battle after beating Misty | scripts/CeruleanGym.asm: the win sets the beaten flag of every trainer there |
| POWER_PLANT | VOLTORB x6, ELECTRODE x2, ZAPDOS | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| VERMILION_GYM | GENTLEMAN, ROCKER, SAILOR | gone | No battle after beating Lt. Surge | scripts/VermilionGym.asm: the win sets the beaten flag of every trainer there |
| SS_ANNE_BOW | SAILOR x2 | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_KITCHEN | GREAT_BALL | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_1F_ROOMS | TM08 Body Slam, GENTLEMAN x2, YOUNGSTER, LASS | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_2F_ROOMS | MAX_ETHER, RARE_CANDY, GENTLEMAN x2, FISHERMAN, LASS | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| SS_ANNE_B1F_ROOMS | ETHER, TM44 Rest, MAX_POTION, HYPER_POTION, SAILOR x5, FISHERMAN | gone | Gone when the ship leaves, after HM01 Cut | scripts/VermilionDock.asm: EVENT_GOT_HM01, then EVENT_SS_ANNE_LEFT |
| CELADON_GYM | LASS x2, BEAUTY x3, JR.TRAINER♀, COOLTRAINER♀ | gone | No battle after beating Erika | scripts/CeladonGym.asm: the win sets the beaten flag of every trainer there |
| FUCHSIA_GYM | JUGGLER x4, TAMER x2 | gone | No battle after beating Koga | scripts/FuchsiaGym.asm: the win sets the beaten flag of every trainer there |
| SEAFOAM_ISLANDS_B4F | ARTICUNO | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| CINNABAR_GYM | SUPER NERD x4, BURGLAR x3 | gone | No battle after beating Blaine | scripts/CinnabarGym.asm: the win sets the beaten flag of every trainer there |
| FIGHTING_DOJO | BLACKBELT x4 | gone | No battle after beating the Karate Master | scripts/FightingDojo.asm: the win sets the beaten flag of every trainer there |
| SAFFRON_GYM | CHANNELER x3, PSYCHIC x4 | gone | No battle after beating Sabrina | scripts/SaffronGym.asm: the win sets the beaten flag of every trainer there |
| VICTORY_ROAD_2F | MOLTRES | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| SILPH_CO_2F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_2 |
| SILPH_CO_2F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_3 |
| SILPH_CO_2F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_4 |
| SILPH_CO_2F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_2F_5 |
| SILPH_CO_3F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_3F_1 |
| SILPH_CO_3F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_3F_2 |
| SILPH_CO_4F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_1 |
| SILPH_CO_4F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_2 |
| SILPH_CO_4F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_4F_3 |
| SILPH_CO_5F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_1 |
| SILPH_CO_5F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_2 |
| SILPH_CO_5F | JUGGLER | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_3 |
| SILPH_CO_5F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_5F_4 |
| SILPH_CO_6F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_1 |
| SILPH_CO_6F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_2 |
| SILPH_CO_6F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_6F_3 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_1 |
| SILPH_CO_7F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_2 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_3 |
| SILPH_CO_7F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_7F_4 |
| SILPH_CO_8F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_1 |
| SILPH_CO_8F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_2 |
| SILPH_CO_8F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_8F_3 |
| CERULEAN_CAVE_B1F | MEWTWO | gone | Gone after the battle, even if the player runs | home/trainers.asm EndTrainerBattle: flag set and HideObject unless you black out |
| SILPH_CO_9F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_1 |
| SILPH_CO_9F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_2 |
| SILPH_CO_9F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_9F_3 |
| SILPH_CO_10F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_10F_1 |
| SILPH_CO_10F | SCIENTIST | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_10F_2 |
| SILPH_CO_11F | ROCKET | gone | Gone after beating Giovanni on 11F | scripts/SilphCo11F.asm: HideObject TOGGLE_SILPH_CO_11F_2 |

### Looked at, not missable

- SS_ANNE_2F RIVAL (`o115`): he blocks the way to HM01, and the ship only leaves after HM01
- SILPH_CO_11F GIOVANNI (`e1935`): he is the event

### Healers: 15 maps

- CELADON_POKECENTER at (3, 1): scripts/CeladonPokecenter.asm CeladonPokecenterNurseText
- CERULEAN_POKECENTER at (3, 1): scripts/CeruleanPokecenter.asm CeruleanPokecenterNurseText
- CINNABAR_POKECENTER at (3, 1): scripts/CinnabarPokecenter.asm CinnabarPokecenterNurseText
- FUCHSIA_POKECENTER at (3, 1): scripts/FuchsiaPokecenter.asm FuchsiaPokecenterNurseText
- INDIGO_PLATEAU_LOBBY at (7, 5): scripts/IndigoPlateauLobby.asm IndigoPlateauLobbyNurseText
- LAVENDER_POKECENTER at (3, 1): scripts/LavenderPokecenter.asm LavenderPokecenterNurseText
- MT_MOON_POKECENTER at (3, 1): scripts/MtMoonPokecenter.asm MtMoonPokecenterNurseText
- PEWTER_POKECENTER at (3, 1): scripts/PewterPokecenter.asm PewterPokecenterNurseText
- POKEMON_TOWER_5F at (10, 8), (11, 8), (10, 9), (11, 9): scripts/PokemonTower5F.asm PokemonTower5FDefaultScript
- REDS_HOUSE_1F at (5, 4): scripts/RedsHouse1F.asm RedsHouse1FMomHealScript, once the player has a Pokemon
- ROCK_TUNNEL_POKECENTER at (3, 1): scripts/RockTunnelPokecenter.asm RockTunnelPokecenterNurseText
- SAFFRON_POKECENTER at (3, 1): scripts/SaffronPokecenter.asm SaffronPokecenterNurseText
- SILPH_CO_9F at (3, 14): scripts/SilphCo9F.asm SilphCo9FNurseText, until Giovanni is beaten
- VERMILION_POKECENTER at (3, 1): scripts/VermilionPokecenter.asm VermilionPokecenterNurseText
- VIRIDIAN_POKECENTER at (3, 1): scripts/ViridianPokecenter.asm ViridianPokecenterNurseText

Heals that are not healers:

- OAKS_LAB - scripts/OaksLab.asm OaksLabRivalEndBattleScript - once, after the rival battle

### Shops and prizes: 21

- ViridianMartClerkText - VIRIDIAN_MART - 5
- PewterMartClerkText - PEWTER_MART - 7
- CeruleanMartClerkText - CERULEAN_MART - 8
- UnusedBikeShopClerkText - unused in the game
- VermilionMartClerkText - VERMILION_MART - 6
- LavenderMartClerkText - LAVENDER_MART - 9
- CeladonMart2FClerk1Text - CELADON_MART_2F - 9
- CeladonMart2FClerk2Text - CELADON_MART_2F - 9
- CeladonMart4FClerkText - CELADON_MART_4F - 5
- CeladonMart5FClerk1Text - CELADON_MART_5F - 7
- CeladonMart5FClerk2Text - CELADON_MART_5F - 5
- FuchsiaMartClerkText - FUCHSIA_MART - 6
- UnusedMartClerkText - unused in the game
- CinnabarMartClerkText - CINNABAR_MART - 7
- SaffronMartClerkText - SAFFRON_MART - 6
- IndigoPlateauLobbyClerkText - INDIGO_PLATEAU_LOBBY - 7
- VendingPrices - CELADON_MART_ROOF - 3
- GameCornerClerkText - GAME_CORNER - 1
- PrizeMenuMon1 - yellow - 3
- PrizeMenuMon2 - yellow - 3
- PrizeMenuTMs - yellow - 3

### Trades: 7

- 3 - STICKY - CINNABAR_LAB_FOSSIL_ROOM - scripts/CinnabarLabFossilRoom.asm CinnabarLabFossilRoomScientist2Text
- 7 - BUFFY - CINNABAR_LAB_TRADE_ROOM - scripts/CinnabarLabTradeRoom.asm CinnabarLabTradeRoomGrampsText
- 8 - CEZANNE - CINNABAR_LAB_TRADE_ROOM - scripts/CinnabarLabTradeRoom.asm CinnabarLabTradeRoomBeautyText
- 0 - GURIO - ROUTE_11_GATE_2F - scripts/Route11Gate2F.asm Route11Gate2FYoungsterText
- 5 - SPIKE - ROUTE_18_GATE_2F - scripts/Route18Gate2F.asm Route18Gate2FCookText
- 1 - MILES - ROUTE_2_TRADE_HOUSE - scripts/Route2TradeHouse.asm Route2TradeHouseGameboyKidText
- 9 - RICKY - UNDERGROUND_PATH_ROUTE_5 - scripts/UndergroundPathRoute5.asm UndergroundPathRoute5LittleGirlText
- not used by any map: STINGER
- not used by any map: BART
- not used by any map: MARTY

### Gift and overworld Pokemon: 27

- OAKS_LAB: PIKACHU L5, gift (`s51`)
- MT_MOON_POKECENTER: MAGIKARP L5, gift (`e1023`)
- CELADON_MANSION_ROOF_HOUSE: EEVEE L25, gift (`o69`)
- FIGHTING_DOJO: HITMONLEE L30, gift (`e854`)
- FIGHTING_DOJO: HITMONCHAN L30, gift (`e855`)
- SILPH_CO_7F: LAPRAS L15, gift (`s48`)
- CINNABAR_LAB_FOSSIL_ROOM: OMANYTE L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:OMANYTE`)
- CINNABAR_LAB_FOSSIL_ROOM: KABUTO L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:KABUTO`)
- CINNABAR_LAB_FOSSIL_ROOM: AERODACTYL L30, gift (`x:CINNABAR_LAB_FOSSIL_ROOM:gift:AERODACTYL`)
- CERULEAN_MELANIES_HOUSE: BULBASAUR L10, gift (`e168`)
- ROUTE_24: CHARMANDER L10, gift (`e1359`)
- VERMILION_CITY: SQUIRTLE L10, gift (`e327`)
- ROUTE_12: SNORLAX L30, wild (`e1167`)
- ROUTE_16: SNORLAX L30, wild (`e1225`)
- POKEMON_TOWER_6F: MAROWAK L30, battle (`e271`)
- POWER_PLANT: VOLTORB L40, wild (`e1121`)
- POWER_PLANT: VOLTORB L40, wild (`e1122`)
- POWER_PLANT: VOLTORB L40, wild (`e1123`)
- POWER_PLANT: ELECTRODE L43, wild (`e1124`)
- POWER_PLANT: VOLTORB L40, wild (`e1125`)
- POWER_PLANT: VOLTORB L40, wild (`e1126`)
- POWER_PLANT: ELECTRODE L43, wild (`e1127`)
- POWER_PLANT: VOLTORB L40, wild (`e1128`)
- POWER_PLANT: ZAPDOS L50, wild (`e1129`)
- SEAFOAM_ISLANDS_B4F: ARTICUNO L50, wild (`e2522`)
- VICTORY_ROAD_2F: MOLTRES L50, wild (`e1342`)
- CERULEAN_CAVE_B1F: MEWTWO L70, wild (`e2241`)
- left out: PalletTown - story scene, Oak catches it
- left out: ViridianCity - the old man shows how to catch

## Gold and Silver (pokegold)

### Missable: 136

| Map | What | Kind | Line on the page | Evidence |
|---|---|---|---|---|
| MAHOGANY_MART_1F | MART_MAHOGANY_1 | gone | Gone after the Rocket hideout is cleared | maps/MahoganyMart1F.asm: the seller goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| MAHOGANY_TOWN | RAGECANDYBAR | gone | Gone after the Rocket hideout is cleared | maps/MahoganyTown.asm: EVENT_CLEARED_ROCKET_HIDEOUT ends the sale |
| TEAM_ROCKET_BASE_B2F | ELECTRODE x3 | gone | Gone once caught or beaten | maps/TeamRocketBaseB2F.asm: the object disappears after the battle |
| WHIRL_ISLAND_LUGIA_CHAMBER | LUGIA | gone | Gone after the battle, whatever the result | maps/WhirlIslandLugiaChamber.asm: EVENT_FOUGHT_LUGIA is set before the battle |
| LAKE_OF_RAGE | GYARADOS | gone | Gone after the battle unless the player loses | maps/LakeOfRage.asm: the object disappears after the battle |
| ROUTE_36 | SUDOWOODO | gone | Gone after the battle, whatever the result | maps/Route36.asm: disappear ROUTE36_WEIRD_TREE in DidntCatchSudowoodo too |
| VERMILION_CITY | SNORLAX | gone | Gone after the battle, whatever the result | maps/VermilionCity.asm: disappear, then EVENT_FOUGHT_SNORLAX |
| TIN_TOWER_ROOF | HO_OH | gone | Gone after the battle, whatever the result | maps/TinTowerRoof.asm: EVENT_FOUGHT_HO_OH is set before the battle |
| ELMS_LAB | CYNDAQUIL, TOTODILE, CHIKORITA | one | Choose one of the three | maps/ElmsLab.asm: the other balls answer EVENT_GOT_A_POKEMON_FROM_ELM |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap1: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap2: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap3: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap4: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap5: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap6: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap7: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap8: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap9: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap10: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap11: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap12: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap13: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap14: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap15: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap16: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap17: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap18: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap19: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap20: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap21: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap22: EVENT_EXPLODING_TRAP after the battle |
| AZALEA_GYM | Bug Catcher Benny | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_BENNY |
| AZALEA_GYM | Bug Catcher Al | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_AL |
| AZALEA_GYM | Bug Catcher Josh | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_JOSH |
| AZALEA_GYM | Twins Amy & May x2 | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_TWINS_AMY_AND_MAY |
| BLACKTHORN_GYM_1F | Cooltrainer Mike | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_MIKE |
| BLACKTHORN_GYM_1F | Cooltrainer Paul | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_PAUL |
| BLACKTHORN_GYM_1F | Cooltrainer Lola | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERF_LOLA |
| BLACKTHORN_GYM_2F | Cooltrainer Cody | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_CODY |
| BLACKTHORN_GYM_2F | Cooltrainer Fran | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERF_FRAN |
| BURNED_TOWER_1F | Rival | gone | Gone after the rival battle in the Goldenrod Underground | maps/GoldenrodUndergroundSwitchRoomEntrances.asm: setevent EVENT_RIVAL_BURNED_TOWER |
| CELADON_GYM | Lass Michelle | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_LASS_MICHELLE |
| CELADON_GYM | Picnicker Tanya | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_PICNICKER_TANYA |
| CELADON_GYM | Beauty Julia | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_JULIA |
| CELADON_GYM | Twins Jo & Zoe x2 | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_TWINS_JO_AND_ZOE |
| CERULEAN_GYM | Swimmer♀ Diana | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERF_DIANA |
| CERULEAN_GYM | Swimmer♀ Briana | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERF_BRIANA |
| CERULEAN_GYM | Swimmer♂ Parker | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERM_PARKER |
| CIANWOOD_GYM | Blackbelt Yoshi | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_YOSHI |
| CIANWOOD_GYM | Blackbelt Lao | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_LAO |
| CIANWOOD_GYM | Blackbelt Nob | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_NOB |
| CIANWOOD_GYM | Blackbelt Lung | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_LUNG |
| ECRUTEAK_GYM | Sage Jeffrey | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_SAGE_JEFFREY |
| ECRUTEAK_GYM | Sage Ping | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_SAGE_PING |
| ECRUTEAK_GYM | Medium Martha | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_MARTHA |
| ECRUTEAK_GYM | Medium Grace | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_GRACE |
| FAST_SHIP_B1F | Sailor Jeff, Picnicker Debra, Juggler Fritz | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_NNW_NNE_NE | Hiker Noland | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_SE_SSE_CAPTAINS_CABIN | PokéFan Colin, Twins Meg & Peg x2 | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_SW_SSW_NW | Firebreather Lyle | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FUCHSIA_GYM | Lass Alice | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_LASS_ALICE |
| FUCHSIA_GYM | Lass Linda | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_LASS_LINDA |
| FUCHSIA_GYM | Picnicker Cindy | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_PICNICKER_CINDY |
| FUCHSIA_GYM | Camper Barry | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_CAMPER_BARRY |
| GOLDENROD_GYM | Lass Carrie | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_LASS_CARRIE |
| GOLDENROD_GYM | Lass Bridget | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_LASS_BRIDGET |
| GOLDENROD_GYM | Beauty Victoria | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_VICTORIA |
| GOLDENROD_GYM | Beauty Samantha | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_SAMANTHA |
| GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES | Burglar Duncan, Burglar Eddie, Rocket Grunt x4 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| GOLDENROD_UNDERGROUND_WAREHOUSE | Rocket Grunt x3 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| MAHOGANY_GYM | Skier Roxanne | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_SKIER_ROXANNE |
| MAHOGANY_GYM | Boarder Ronald | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_RONALD |
| MAHOGANY_GYM | Skier Clarissa | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_SKIER_CLARISSA |
| MAHOGANY_GYM | Boarder Brad | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_BRAD |
| MAHOGANY_GYM | Boarder Douglas | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_DOUGLAS |
| PEWTER_GYM | Camper Jerry | gone | No battle after beating Brock | maps/PewterGym.asm: the Leader's script sets EVENT_BEAT_CAMPER_JERRY |
| RADIO_TOWER_1F | Rocket Grunt | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_2F | Rocket Grunt x4 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_3F | Rocket Grunt x3, Scientist Marc | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_4F | Rocket Grunt x2, Rocket Executive, Scientist Rich | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_5F | Rocket Executive | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| SAFFRON_GYM | Medium Rebecca | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_REBECCA |
| SAFFRON_GYM | Psychic Franklin | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_PSYCHIC_FRANKLIN |
| SAFFRON_GYM | Medium Doris | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_DORIS |
| SAFFRON_GYM | Psychic Jared | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_PSYCHIC_JARED |
| SLOWPOKE_WELL_B1F | Rocket Grunt x3 | gone | Gone after the last Rocket in the well | maps/SlowpokeWellB1F.asm TrainerGruntM1: disappear for all four |
| TEAM_ROCKET_BASE_B1F | Rocket Grunt, Scientist Jed | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B1F | Rocket Grunt x8 | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB1F.asm SecurityCamera: checkevent EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B2F | Rocket Grunt x3 | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B3F | Rocket Grunt x2, Scientist Ross, Scientist Mitch | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| VERMILION_GYM | Gentleman Gregory | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_GENTLEMAN_GREGORY |
| VERMILION_GYM | Guitarist Vincent | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_GUITARIST_VINCENT |
| VERMILION_GYM | Juggler Horton | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_JUGGLER_HORTON |
| VIOLET_GYM | Bird Keeper Rod | gone | No battle after beating Falkner | maps/VioletGym.asm: the Leader's script sets EVENT_BEAT_BIRD_KEEPER_ROD |
| VIOLET_GYM | Bird Keeper Abe | gone | No battle after beating Falkner | maps/VioletGym.asm: the Leader's script sets EVENT_BEAT_BIRD_KEEPER_ABE |

### Looked at, not missable

- SLOWPOKE_WELL_B1F Rocket Grunt (`e1265`): he is the event

### Healers: 25 maps

- OLIVINE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- MAHOGANY_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ECRUTEAK_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- BLACKTHORN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CINNABAR_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CERULEAN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_10_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- AZALEA_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VIOLET_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_32_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- GOLDENROD_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VERMILION_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- PEWTER_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- INDIGO_PLATEAU_POKECENTER_1F at (3, 7): jumpstd PokecenterNurseScript
- FUCHSIA_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- LAVENDER_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- SILVER_CAVE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CELADON_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CIANWOOD_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VIRIDIAN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- SAFFRON_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CHERRYGROVE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_26_HEAL_HOUSE at (2, 3): teacher
- ELMS_LAB at (2, 1): healing machine
- FAST_SHIP_CABINS_SW_SSW_NW at (7, 1), (7, 2): your bed

Heals that are not healers:

- SLOWPOKE_WELL_B1F - once, after the last Rocket
- TEAM_ROCKET_BASE_B2F - once, Lance
- SILVER_CAVE_ROOM_3 - after Red
- FAST_SHIP_CABINS_NNW_NNE_NE - story scene
- HALL_OF_FAME - after the Hall of Fame
- CHERRYGROVE_CITY - after the rival battle
- MR_POKEMONS_HOUSE - once, Oak

### Shops and prizes: 41

- MART_OLIVINE - OLIVINE_MART - 9
- MART_MAHOGANY_1 - MAHOGANY_MART_1F - 4
- MART_MAHOGANY_2 - MAHOGANY_MART_1F - 9
- MART_ECRUTEAK - ECRUTEAK_MART - 10
- MART_BLACKTHORN - BLACKTHORN_MART - 9
- MART_CERULEAN - CERULEAN_MART - 9
- MART_AZALEA - AZALEA_MART - 9
- MART_VIOLET - VIOLET_MART - 10
- MART_GOLDENROD_2F_1 - GOLDENROD_DEPT_STORE_2F - 7
- MART_GOLDENROD_2F_2 - GOLDENROD_DEPT_STORE_2F - 8
- MART_GOLDENROD_3F - GOLDENROD_DEPT_STORE_3F - 7
- MART_GOLDENROD_4F - GOLDENROD_DEPT_STORE_4F - 5
- MART_GOLDENROD_5F_1 - GOLDENROD_DEPT_STORE_5F - 5
- MART_VERMILION - VERMILION_MART - 8
- MART_PEWTER - PEWTER_MART - 7
- MART_MT_MOON - MOUNT_MOON_GIFT_SHOP - 6
- MART_INDIGO_PLATEAU - INDIGO_PLATEAU_POKECENTER_1F - 7
- MART_FUCHSIA - FUCHSIA_MART - 7
- MART_LAVENDER - LAVENDER_MART - 8
- MART_CELADON_2F_1 - CELADON_DEPT_STORE_2F - 7
- MART_CELADON_2F_2 - CELADON_DEPT_STORE_2F - 10
- MART_CELADON_3F - CELADON_DEPT_STORE_3F - 5
- MART_CELADON_4F - CELADON_DEPT_STORE_4F - 3
- MART_CELADON_5F_1 - CELADON_DEPT_STORE_5F - 5
- MART_CELADON_5F_2 - CELADON_DEPT_STORE_5F - 7
- MART_CIANWOOD - CIANWOOD_PHARMACY - 5
- MART_VIRIDIAN - VIRIDIAN_MART - 9
- MART_SAFFRON - SAFFRON_MART - 8
- MART_CHERRYGROVE - CHERRYGROVE_MART - 4
- MART_CHERRYGROVE_DEX - CHERRYGROVE_MART - 5
- vending machine - CELADON_DEPT_STORE_6F - 3
- vending machine - GOLDENROD_DEPT_STORE_6F - 3
- GameCornerCoinVendorScript - GOLDENROD_GAME_CORNER - 2
- GameCornerCoinVendorScript - CELADON_GAME_CORNER - 2
- TM prizes - GOLDENROD_GAME_CORNER - 3
- Pokemon prizes gold - GOLDENROD_GAME_CORNER - 3
- Pokemon prizes silver - GOLDENROD_GAME_CORNER - 3
- TM prizes - CELADON_GAME_CORNER_PRIZE_ROOM - 3
- Pokemon prizes gold - CELADON_GAME_CORNER_PRIZE_ROOM - 3
- MAHOGANYTOWN_RAGECANDYBAR_PRICE - MAHOGANY_TOWN - 1
- ROUTE39FARMHOUSE_MILK_PRICE - ROUTE_39_FARMHOUSE - 1
- elsewhere: MART_UNDERGROUND - GOLDENROD_UNDERGROUND - weekday section
- elsewhere: MARTTYPE_BARGAIN - GOLDENROD_UNDERGROUND - weekday section

### Trades: 6

- 2 - NPC_TRADE_TIM - OLIVINE_TIMS_HOUSE - Krabby - Voltorb
- 3 - NPC_TRADE_EMY - BLACKTHORN_EMYS_HOUSE - Dragonair - Rhydon
- 1 - NPC_TRADE_KYLE - VIOLET_KYLES_HOUSE - Bellsprout - Onix
- 0 - NPC_TRADE_MIKE - GOLDENROD_DEPT_STORE_5F - Drowzee - Machop
- 4 - NPC_TRADE_CHRIS - PEWTER_POKECENTER_1F - Gloom - Rapidash
- 5 - NPC_TRADE_KIM - ROUTE_14 - Chansey - Aerodactyl

### Gift and overworld Pokemon: 41

- UNION_CAVE_B2F: Lapras L20, wild (`x:UNION_CAVE_B2F:static:LAPRAS`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1760`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1761`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1762`)
- MOUNT_MORTAR_B1F: Tyrogue L10, gift (`e97`)
- WHIRL_ISLAND_LUGIA_CHAMBER: Lugia L70, wild (`e792`)
- WHIRL_ISLAND_LUGIA_CHAMBER: Lugia L40, wild (`e792`)
- LAKE_OF_RAGE: Gyarados L30, wild (`e1873`)
- ROUTE_36: Sudowoodo L20, wild (`e42`)
- VIOLET_POKECENTER_1F: Togepi L5, gift (`e45`)
- ROUTE_35_GOLDENROD_GATE: Spearow L10, gift (`e80`)
- BILLS_FAMILYS_HOUSE: Eevee L20, gift (`e79`)
- VERMILION_CITY: Snorlax L50, wild (`e1872`)
- TIN_TOWER_ROOF: Ho-Oh L40, wild (`e791`)
- TIN_TOWER_ROOF: Ho-Oh L70, wild (`e791`)
- ELMS_LAB: Cyndaquil L5, gift (`e27`)
- ELMS_LAB: Totodile L5, gift (`e28`)
- ELMS_LAB: Chikorita L5, gift (`e29`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e745`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e746`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e747`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e748`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e749`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e750`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e751`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e752`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e753`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e754`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e755`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e756`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e757`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e758`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e759`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e760`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e761`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e762`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e763`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e764`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e765`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e766`)
- MANIAS_HOUSE: Shuckle L15, gift (`e69`)
- left out: ROUTE_29 - RATTATA - the catching lesson, never your battle

## Crystal (pokecrystal)

### Missable: 140

| Map | What | Kind | Line on the page | Evidence |
|---|---|---|---|---|
| MAHOGANY_MART_1F | MART_MAHOGANY_1 | gone | Gone after the Rocket hideout is cleared | maps/MahoganyMart1F.asm: the seller goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| MAHOGANY_TOWN | RAGECANDYBAR | gone | Gone after the Rocket hideout is cleared | maps/MahoganyTown.asm: EVENT_CLEARED_ROCKET_HIDEOUT ends the sale |
| TIN_TOWER_1F | SUICUNE | gone | Gone after the battle, whatever the result | maps/TinTower1F.asm: EVENT_FOUGHT_SUICUNE |
| TEAM_ROCKET_BASE_B2F | ELECTRODE x3 | gone | Gone once caught or beaten | maps/TeamRocketBaseB2F.asm: the object disappears after the battle |
| ILEX_FOREST | CELEBI | gone | Gone after the battle, whatever the result | maps/IlexForest.asm: the GS Ball is used up before the battle |
| WHIRL_ISLAND_LUGIA_CHAMBER | LUGIA | gone | Gone after the battle, whatever the result | maps/WhirlIslandLugiaChamber.asm: EVENT_FOUGHT_LUGIA is set before the battle |
| LAKE_OF_RAGE | GYARADOS | gone | Gone after the battle unless the player loses | maps/LakeOfRage.asm: the object disappears after the battle |
| ROUTE_36 | SUDOWOODO | gone | Gone after the battle, whatever the result | maps/Route36.asm: disappear ROUTE36_WEIRD_TREE in DidntCatchSudowoodo too |
| VERMILION_CITY | SNORLAX | gone | Gone after the battle, whatever the result | maps/VermilionCity.asm: disappear, then EVENT_FOUGHT_SNORLAX |
| TIN_TOWER_ROOF | HO_OH | gone | Gone after the battle, whatever the result | maps/TinTowerRoof.asm: EVENT_FOUGHT_HO_OH is set before the battle |
| ELMS_LAB | CYNDAQUIL, TOTODILE, CHIKORITA | one | Choose one of the three | maps/ElmsLab.asm: the other balls answer EVENT_GOT_A_POKEMON_FROM_ELM |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap1: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap2: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap3: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap4: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap5: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap6: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap7: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap8: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap9: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap10: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap11: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap12: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap13: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap14: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap15: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap16: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap17: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap18: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | GEODUDE | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap19: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap20: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | KOFFING | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap21: EVENT_EXPLODING_TRAP after the battle |
| TEAM_ROCKET_BASE_B1F | VOLTORB | gone | Gone after the battle unless the player loses | maps/TeamRocketBaseB1F.asm ExplodingTrap22: EVENT_EXPLODING_TRAP after the battle |
| CIANWOOD_CITY | Mysticalman Eusine | gone | Gone after battling Suicune | maps/TinTower1F.asm: setmapscene CIANWOOD_CITY, SCENE_CIANWOODCITY_NOOP |
| AZALEA_GYM | Bug Catcher Benny | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_BENNY |
| AZALEA_GYM | Bug Catcher Al | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_AL |
| AZALEA_GYM | Bug Catcher Josh | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_BUG_CATCHER_JOSH |
| AZALEA_GYM | Twins Amy & May x2 | gone | No battle after beating Bugsy | maps/AzaleaGym.asm: the Leader's script sets EVENT_BEAT_TWINS_AMY_AND_MAY |
| BLACKTHORN_GYM_1F | Cooltrainer Mike | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_MIKE |
| BLACKTHORN_GYM_1F | Cooltrainer Paul | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_PAUL |
| BLACKTHORN_GYM_1F | Cooltrainer Lola | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERF_LOLA |
| BLACKTHORN_GYM_2F | Cooltrainer Cody | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERM_CODY |
| BLACKTHORN_GYM_2F | Cooltrainer Fran | gone | No battle after beating Clair | maps/BlackthornGym1F.asm: the Leader's script sets EVENT_BEAT_COOLTRAINERF_FRAN |
| CELADON_GYM | Lass Michelle | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_LASS_MICHELLE |
| CELADON_GYM | Picnicker Tanya | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_PICNICKER_TANYA |
| CELADON_GYM | Beauty Julia | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_JULIA |
| CELADON_GYM | Twins Jo & Zoe x2 | gone | No battle after beating Erika | maps/CeladonGym.asm: the Leader's script sets EVENT_BEAT_TWINS_JO_AND_ZOE |
| CERULEAN_GYM | Swimmer♀ Diana | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERF_DIANA |
| CERULEAN_GYM | Swimmer♀ Briana | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERF_BRIANA |
| CERULEAN_GYM | Swimmer♂ Parker | gone | No battle after beating Misty | maps/CeruleanGym.asm: the Leader's script sets EVENT_BEAT_SWIMMERM_PARKER |
| CIANWOOD_GYM | Blackbelt Yoshi | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_YOSHI |
| CIANWOOD_GYM | Blackbelt Lao | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_LAO |
| CIANWOOD_GYM | Blackbelt Nob | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_NOB |
| CIANWOOD_GYM | Blackbelt Lung | gone | No battle after beating Chuck | maps/CianwoodGym.asm: the Leader's script sets EVENT_BEAT_BLACKBELT_LUNG |
| ECRUTEAK_GYM | Sage Jeffrey | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_SAGE_JEFFREY |
| ECRUTEAK_GYM | Sage Ping | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_SAGE_PING |
| ECRUTEAK_GYM | Medium Martha | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_MARTHA |
| ECRUTEAK_GYM | Medium Grace | gone | No battle after beating Morty | maps/EcruteakGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_GRACE |
| FAST_SHIP_B1F | Sailor Jeff, Picnicker Debra, Juggler Fritz | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_NNW_NNE_NE | Hiker Noland | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_SE_SSE_CAPTAINS_CABIN | PokéFan Colin, Twins Meg & Peg x2 | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FAST_SHIP_CABINS_SW_SSW_NW | Firebreather Lyle | gone | Only on the first S.S. Aqua trip | maps/VermilionPort.asm: setevent EVENT_FAST_SHIP_PASSENGERS_FIRST_TRIP on leaving the ship |
| FUCHSIA_GYM | Lass Alice | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_LASS_ALICE |
| FUCHSIA_GYM | Lass Linda | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_LASS_LINDA |
| FUCHSIA_GYM | Picnicker Cindy | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_PICNICKER_CINDY |
| FUCHSIA_GYM | Camper Barry | gone | No battle after beating Janine | maps/FuchsiaGym.asm: the Leader's script sets EVENT_BEAT_CAMPER_BARRY |
| GOLDENROD_GYM | Lass Carrie | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_LASS_CARRIE |
| GOLDENROD_GYM | Lass Bridget | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_LASS_BRIDGET |
| GOLDENROD_GYM | Beauty Victoria | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_VICTORIA |
| GOLDENROD_GYM | Beauty Samantha | gone | No battle after beating Whitney | maps/GoldenrodGym.asm: the Leader's script sets EVENT_BEAT_BEAUTY_SAMANTHA |
| GOLDENROD_UNDERGROUND_SWITCH_ROOM_ENTRANCES | Burglar Duncan, Burglar Eddie, Rocket Grunt x4 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| GOLDENROD_UNDERGROUND_WAREHOUSE | Rocket Grunt x3 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| MAHOGANY_GYM | Skier Roxanne | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_SKIER_ROXANNE |
| MAHOGANY_GYM | Boarder Ronald | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_RONALD |
| MAHOGANY_GYM | Skier Clarissa | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_SKIER_CLARISSA |
| MAHOGANY_GYM | Boarder Brad | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_BRAD |
| MAHOGANY_GYM | Boarder Douglas | gone | No battle after beating Pryce | maps/MahoganyGym.asm: the Leader's script sets EVENT_BEAT_BOARDER_DOUGLAS |
| PEWTER_GYM | Camper Jerry | gone | No battle after beating Brock | maps/PewterGym.asm: the Leader's script sets EVENT_BEAT_CAMPER_JERRY |
| RADIO_TOWER_1F | Rocket Grunt | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_2F | Rocket Grunt x4 | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_3F | Rocket Grunt x3, Scientist Marc | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_4F | Rocket Grunt x2, Rocket Executive, Scientist Rich | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| RADIO_TOWER_5F | Rocket Executive | gone | Gone after the Radio Tower is cleared | maps/RadioTower5F.asm RadioTower5FRocketBossScript: setevent EVENT_RADIO_TOWER_ROCKET_TAKEOVER |
| SAFFRON_GYM | Medium Rebecca | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_REBECCA |
| SAFFRON_GYM | Psychic Franklin | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_PSYCHIC_FRANKLIN |
| SAFFRON_GYM | Medium Doris | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_MEDIUM_DORIS |
| SAFFRON_GYM | Psychic Jared | gone | No battle after beating Sabrina | maps/SaffronGym.asm: the Leader's script sets EVENT_BEAT_PSYCHIC_JARED |
| SLOWPOKE_WELL_B1F | Rocket Grunt x3 | gone | Gone after the last Rocket in the well | maps/SlowpokeWellB1F.asm TrainerGruntM1: disappear for all four |
| TEAM_ROCKET_BASE_B1F | Rocket Grunt, Scientist Jed | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B1F | Rocket Grunt x8 | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB1F.asm SecurityCamera: checkevent EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B2F | Rocket Grunt x3 | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| TEAM_ROCKET_BASE_B3F | Rocket Grunt x2, Scientist Ross, Scientist Mitch | gone | Gone after the Rocket hideout is cleared | maps/TeamRocketBaseB2F.asm: everyone goes with EVENT_TEAM_ROCKET_BASE_POPULATION |
| VERMILION_GYM | Gentleman Gregory | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_GENTLEMAN_GREGORY |
| VERMILION_GYM | Guitarist Vincent | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_GUITARIST_VINCENT |
| VERMILION_GYM | Juggler Horton | gone | No battle after beating Lt. Surge | maps/VermilionGym.asm: the Leader's script sets EVENT_BEAT_JUGGLER_HORTON |
| VIOLET_GYM | Bird Keeper Rod | gone | No battle after beating Falkner | maps/VioletGym.asm: the Leader's script sets EVENT_BEAT_BIRD_KEEPER_ROD |
| VIOLET_GYM | Bird Keeper Abe | gone | No battle after beating Falkner | maps/VioletGym.asm: the Leader's script sets EVENT_BEAT_BIRD_KEEPER_ABE |
| WISE_TRIOS_ROOM | Sage Gaku, Sage Masa | gone | Gone after battling Suicune | maps/WiseTriosRoom.asm WiseTriosRoomWiseTrioCallback: EVENT_FOUGHT_SUICUNE |

### Looked at, not missable

- BURNED_TOWER_1F Rival (`x:BURNED_TOWER_1F:battle:RIVAL1`): Morty's gym needs Burned Tower first
- SLOWPOKE_WELL_B1F Rocket Grunt (`e1265`): he is the event
- WISE_TRIOS_ROOM Sage Koji (`e1483`): he opens the way to Suicune

### Healers: 25 maps

- OLIVINE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- MAHOGANY_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ECRUTEAK_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- BLACKTHORN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CINNABAR_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CERULEAN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_10_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- AZALEA_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VIOLET_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_32_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- GOLDENROD_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VERMILION_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- PEWTER_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- INDIGO_PLATEAU_POKECENTER_1F at (3, 7): jumpstd PokecenterNurseScript
- FUCHSIA_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- LAVENDER_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- SILVER_CAVE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CELADON_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CIANWOOD_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- VIRIDIAN_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- SAFFRON_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- CHERRYGROVE_POKECENTER_1F at (3, 1): jumpstd PokecenterNurseScript
- ROUTE_26_HEAL_HOUSE at (2, 3): teacher
- ELMS_LAB at (2, 1): healing machine
- FAST_SHIP_CABINS_SW_SSW_NW at (7, 1), (7, 2): your bed

Heals that are not healers:

- SLOWPOKE_WELL_B1F - once, after the last Rocket
- TEAM_ROCKET_BASE_B2F - once, Lance
- SILVER_CAVE_ROOM_3 - after Red
- FAST_SHIP_CABINS_NNW_NNE_NE - story scene
- HALL_OF_FAME - after the Hall of Fame
- MOBILE_BATTLE_ROOM - not reachable
- CHERRYGROVE_CITY - after the rival battle
- MR_POKEMONS_HOUSE - once, Oak

### Shops and prizes: 43

- MART_OLIVINE - OLIVINE_MART - 9
- MART_MAHOGANY_1 - MAHOGANY_MART_1F - 4
- MART_MAHOGANY_2 - MAHOGANY_MART_1F - 9
- MART_ECRUTEAK - ECRUTEAK_MART - 10
- MART_BLACKTHORN - BLACKTHORN_MART - 9
- MART_CERULEAN - CERULEAN_MART - 9
- MART_AZALEA - AZALEA_MART - 9
- MART_VIOLET - VIOLET_MART - 10
- MART_GOLDENROD_2F_1 - GOLDENROD_DEPT_STORE_2F - 7
- MART_GOLDENROD_2F_2 - GOLDENROD_DEPT_STORE_2F - 8
- MART_GOLDENROD_3F - GOLDENROD_DEPT_STORE_3F - 7
- MART_GOLDENROD_4F - GOLDENROD_DEPT_STORE_4F - 5
- MART_GOLDENROD_5F_1 - GOLDENROD_DEPT_STORE_5F - 5
- MART_VERMILION - VERMILION_MART - 8
- MART_PEWTER - PEWTER_MART - 7
- MART_MT_MOON - MOUNT_MOON_GIFT_SHOP - 6
- MART_INDIGO_PLATEAU - INDIGO_PLATEAU_POKECENTER_1F - 7
- MART_FUCHSIA - FUCHSIA_MART - 7
- MART_LAVENDER - LAVENDER_MART - 8
- MART_CELADON_2F_1 - CELADON_DEPT_STORE_2F - 7
- MART_CELADON_2F_2 - CELADON_DEPT_STORE_2F - 10
- MART_CELADON_3F - CELADON_DEPT_STORE_3F - 5
- MART_CELADON_4F - CELADON_DEPT_STORE_4F - 3
- MART_CELADON_5F_1 - CELADON_DEPT_STORE_5F - 5
- MART_CELADON_5F_2 - CELADON_DEPT_STORE_5F - 7
- MART_CIANWOOD - CIANWOOD_PHARMACY - 5
- MART_VIRIDIAN - VIRIDIAN_MART - 9
- MART_SAFFRON - SAFFRON_MART - 8
- MART_CHERRYGROVE - CHERRYGROVE_MART - 4
- MART_CHERRYGROVE_DEX - CHERRYGROVE_MART - 5
- vending machine - CELADON_DEPT_STORE_6F - 3
- vending machine - GOLDENROD_DEPT_STORE_6F - 3
- GameCornerCoinVendorScript - GOLDENROD_GAME_CORNER - 2
- GameCornerCoinVendorScript - CELADON_GAME_CORNER - 2
- TM prizes - GOLDENROD_GAME_CORNER - 3
- Pokemon prizes crystal - GOLDENROD_GAME_CORNER - 3
- TM prizes - CELADON_GAME_CORNER_PRIZE_ROOM - 3
- Pokemon prizes crystal - CELADON_GAME_CORNER_PRIZE_ROOM - 3
- MAHOGANYTOWN_RAGECANDYBAR_PRICE - MAHOGANY_TOWN - 1
- ROUTE39FARMHOUSE_MILK_PRICE - ROUTE_39_FARMHOUSE - 1
- RooftopSaleMart1 - GOLDENROD_DEPT_STORE_ROOF - 5
- RooftopSaleMart2 - GOLDENROD_DEPT_STORE_ROOF - 5
- BuenaPrizeItems - RADIO_TOWER_2F - 9
- elsewhere: MART_UNDERGROUND - GOLDENROD_UNDERGROUND - weekday section
- elsewhere: MARTTYPE_BARGAIN - GOLDENROD_UNDERGROUND - weekday section
- elsewhere: MARTTYPE_ROOFTOP - GOLDENROD_DEPT_STORE_ROOF - rooftop sale, below

### Trades: 7

- 2 - NPC_TRADE_TIM - OLIVINE_TIMS_HOUSE - Krabby - Voltorb
- 3 - NPC_TRADE_EMY - BLACKTHORN_EMYS_HOUSE - Dragonair - Dodrio
- 6 - NPC_TRADE_FOREST - POWER_PLANT - Dugtrio - Magneton
- 1 - NPC_TRADE_KYLE - VIOLET_KYLES_HOUSE - Bellsprout - Onix
- 0 - NPC_TRADE_MIKE - GOLDENROD_DEPT_STORE_5F - Abra - Machop
- 4 - NPC_TRADE_CHRIS - PEWTER_POKECENTER_1F - Haunter - Xatu
- 5 - NPC_TRADE_KIM - ROUTE_14 - Chansey - Aerodactyl

### Gift and overworld Pokemon: 43

- TIN_TOWER_1F: Suicune L40, wild (`e821`)
- UNION_CAVE_B2F: Lapras L20, wild (`x:UNION_CAVE_B2F:static:LAPRAS`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1760`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1761`)
- TEAM_ROCKET_BASE_B2F: Electrode L23, wild (`e1762`)
- ILEX_FOREST: Celebi L30, wild (`x:ILEX_FOREST:static:CELEBI`)
- MOUNT_MORTAR_B1F: Tyrogue L10, gift (`e97`)
- WHIRL_ISLAND_LUGIA_CHAMBER: Lugia L60, wild (`e792`)
- DRAGON_SHRINE: Dratini L15, gift (`e189`)
- LAKE_OF_RAGE: Gyarados L30, wild (`e1873`)
- ROUTE_36: Sudowoodo L20, wild (`e42`)
- VIOLET_POKECENTER_1F: Togepi L5, gift (`e45`)
- ROUTE_35_GOLDENROD_GATE: Spearow L10, gift (`e80`)
- BILLS_FAMILYS_HOUSE: Eevee L20, gift (`e79`)
- VERMILION_CITY: Snorlax L50, wild (`e1872`)
- TIN_TOWER_ROOF: Ho-Oh L60, wild (`e791`)
- ELMS_LAB: Cyndaquil L5, gift (`e27`)
- ELMS_LAB: Totodile L5, gift (`e28`)
- ELMS_LAB: Chikorita L5, gift (`e29`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e745`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e746`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e747`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e748`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e749`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e750`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e751`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e752`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e753`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e754`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e755`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e756`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e757`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e758`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e759`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e760`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e761`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e762`)
- TEAM_ROCKET_BASE_B1F: Geodude L21, wild (`e763`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e764`)
- TEAM_ROCKET_BASE_B1F: Koffing L21, wild (`e765`)
- TEAM_ROCKET_BASE_B1F: Voltorb L23, wild (`e766`)
- MANIAS_HOUSE: Shuckle L15, gift (`e69`)
- DAY_CARE: Odd Egg L5, gift (`e830`)
- left out: ROUTE_29 - RATTATA - the catching lesson, never your battle

