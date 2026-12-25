# shinxmap: delta's requests from the evening of 2026-12-24 that are NOT done yet

Live is 2.2.43 (branch live). 2.2.36 to 2.2.43 (target focus effect, starter labels, no sight prose) must be ported into the 2.3.0 build first. Details and message ids: ../journal/2026-12-24_shinxmap-fallback-focus.md

**Done in live 2.2.44: items 4, 5, 6, 7, 9, 12.** Still open: 1, 2, 3, 8, 10, 11, 13, 14.

Bugs
1. Route 15 exits say "The maps join here, but there is no way across" for Fuchsia City and Route 14 although a road connects them. False negative in edges() in gsc_export.py; tests/edges_check.py skips noted edges, so it cannot catch this. Fix the crossing detection, check every noted edge in both generations, make the test cover them.
2. The move tutor "stands outside" the Goldenrod Game Corner but the button highlights an arcade machine inside. It must take you to the tutor on the outdoor map.
3. Game Corner Pokémon and TMs are bought with coins and can be bought again: call them "Coin prizes", not Gifts, and do not count them as one-time pickups.
4. The completion summary shows Seen/Caught 0/0. The fallback model suspected wildOf being called with a list index as the game (map callback arguments); check.

Behavior
5. Target focus effect: fade in 175 ms (hold 1500, fade out 600 stay).
6. Desktop: phone rematch buttons in "Day of the week" also scroll to and highlight that trainer's battle info.
7. Progress tracker on: a trainer with several teams opens on the first battle that is not checked off.
8. Fit button: exact fractional fit, kept while panning; the next zoom change goes back to whole steps. This is a deliberate exception to the whole-step rule, note it in AGENTS.md.

Options and header
9. Remove "Roamer paths" from Options; the Suicune button stays.
10. Progress tracker switch moves out of Options: its own control above the Options button, phone and desktop.
11. Progress tracker settings stay visible at the bottom of Options even when tracking is off.
12. Remove "The file stays on this device." Backup note becomes: "Safari can clear saved progress after 7 days of Safari use without interacting with this site. Home Screen apps are exempt from this limit. Keep a backup."
13. Version buttons: one letter on phones (R, B, Y; same idea for Gen 2), full names on desktop (Red, Blue, Yellow). Belongs to the version split.

Look
14. New style for buttons and controls: option B in ../scratch/ui-styles/material-studies.png (Material 1 with soft gradients, small corners, shallow shadows, same colors). delta picked it because the current look is "very ai-coded". Do it after the cleanup.
