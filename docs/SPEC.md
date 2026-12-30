# TotK Save Editor: specification

Date: 2026-12-30. Companion to the owner's BotW Save Editor, sharing its flow and its safety rules.

## Pages

| Page | Job |
|---|---|
| Start | Open the save folder, or use the map without a save |
| Your saves | Slots, newest first |
| Overview | Map percentage, cross-section, three nearest things of different kinds, every category |
| Checklist | One category: missing / done / all, by region, nearest first; pin, show on map, mark done |
| Map | Three layers, filters, search, list; ticking by hand without a save |
| Link, Inventory, Horses | Editing |
| Restore a backup, About | Safety and credits |

## Decisions

1. **Own app, not a fork.** The existing online editor has no quest tracker, map, region filter, backup or undo.
2. **Same layer first.** "Nearest" lists places on Link's layer before the others. Height is not counted, so other layers say "m across".
3. **Pins.** Editor pins sit at the exact stored position of a known place. That is how they are told apart from the player's own, which are never changed.
4. **Mark as done** covers things that are one flag plus a reward. Quests, towers and Dragon's Tears change many flags at once and stay with the game.
5. **Percentage.** The game counts 2,492 things on its map. 19 of their flags are unknown to the community lists, so the number is shown as an estimate.
6. **Undo** keeps only the bytes each edit changed.
7. **Saving** never touches the game folder from the page, except with Chrome's direct access. The command refuses if the game is running (nxnative), the path is wrong, or the file is newer than the one opened.
8. **Armor** is offered at base level; the level is then set on the item. Leftover and cutscene items are shown when owned but never offered.
9. **Fuse** offers materials, monster parts, gear and loose objects. Zonai devices and Opal are left out: they store a remaining time or charge, and only one sample of a device was seen. An existing one stays as it is.
10. **Map** opens with shrines, lightroots and towers; the choice is remembered.

## Save format (progress.sav, little endian)

- `0x01020304`, version at 4, data offset at 8. From 0x28: pairs of (murmur3 hash of the entry name, value or offset). Hash 0 marks a new type.
- Entry `0xa3db7114` points at the sorted list of finished object ids (Koroks and the like).
- Sizes: 2,307,552 (1.0), 2,307,656 (1.1 and 1.2), 2,307,856 (1.4).
- Heights shown by the game are 105 lower than stored ones.

## Not proven yet

- Loading an edited save in the game itself. The put-back command, the backup and re-reading the edited file are tested; the game's reaction is not. One open report for the reference editor (issue 478) describes a freeze when saving on an emulator after editing.
- The PowerShell command runs in CI on Windows only, and CI has not run yet.
