<img src="assets/icon.svg" width="64" height="64" alt="">

# TotK Save Editor

A free save editor and 100% completion helper for **The Legend of Zelda: Tears of the Kingdom** (Nintendo Switch saves). It runs in your browser, and your save files never leave your computer.

![Start page: a cross-section of Hyrule with every collectible lit](docs/screenshot.png)

## What it does

- **Finds the right save.** Open your save folder and every slot is listed newest first, with the picture, the place, the real save time, play time, hearts and shrines.
- **Shows Hyrule as one picture.** A cross-section of the Sky, the Surface and the Depths, drawn from the real position of every collectible. What you have done is lit.
- **Tracks 100%.** Shrines, lightroots, Skyview Towers, places, caves, wells, chasms, hidden and lost Koroks, Bubbulfrogs, Sage's Wills, Dragon's Tears, old maps, schema stones, Yiga schematics, Addison signs, bosses, quests with the step you are on, and the Hyrule Compendium. Filter by region and search; the nearest to Link comes first.
- **Pins what you miss on your in-game map.** Pick a list and the editor places the game's own map pins on it, up to the 300 the game holds. Your own pins are never touched, and the editor's pins can be removed in one click.
- **Interactive map** of all three layers. It also works without a save: tick things off by hand, with export and import.
- **Edits** rupees, Pony Points, hearts, stamina, energy cells, gear slots, the whole inventory (durability, bonuses, fused items, armor level and dye, amounts) and horses.
- **Mark as done** (optional cheat) sets the flags the game would set and adds the usual reward. Quests, towers and Dragon's Tears are left to the game.
- **Keeps you safe.** Backup first, undo for everything, and a check that refuses to overwrite a save the game wrote after you opened it.

## How saving works

Browsers may not write into app folders (`~/Library`, `%APPDATA%`), so saving takes one extra step:

1. Click **Save changes** and download the backup zip of your original save.
2. Close the game and download the edited `progress.sav`.
3. Paste the one-line command into Terminal or PowerShell. It copies the file into the right slot, but only if the game is closed and has not saved again since.

"Restore a backup" does the same with the backup zip. In Chrome, a copied folder or an SD card can be opened with direct saving instead.

## Supported saves

Nintendo Switch saves of game versions 1.0 to 1.4, from nxnative on the Mac, Ryujinx, the yuzu family, and real consoles through JKSV or Checkpoint. Reading was checked with saves of 1.1 to 1.4. Loading an edited save in the game has not been confirmed yet, so keep the backup.

## Development

```sh
npm install
npm run dev        # http://localhost:5173/zelda-totk-save-editor/
npm test
npm run build      # static site in dist/
```

- `src/lib/save/`: the save format, inventory, map pins and completion, as plain TypeScript with tests. Real saves for tests go in the git-ignored `fixtures-local/`; tests that need them are skipped without it.
- `src/strata/`: the cross-section. `src/map/`: the map.
- `src/data/`: game data, built by `scripts/build-data.mjs`. See `docs/research/data-sources.md`.
- `docs/SPEC.md`: what the product does and which choices were made.
- Every push to `main` is deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Credits

Data from [Marc Robledo's savegame editors](https://github.com/marcrobledo/savegame-editors), [zeldamods/radar-totk](https://github.com/zeldamods/radar-totk) and [HyruleSync](https://github.com/neimex23/HyruleSync). The map pictures are the game's map, from the tile set that [objmap-totk.zeldamods.org](https://objmap-totk.zeldamods.org) serves; none of its code is used. See `THIRD-PARTY-NOTICES.md`.

## Legal

This is an unofficial fan-made tool. It is not affiliated with, endorsed by or sponsored by Nintendo. The Legend of Zelda and Tears of the Kingdom are trademarks of Nintendo. The source code is MIT licensed and provided as-is; game data, item pictures and map pictures belong to Nintendo and are not covered by that licence (see `LICENSE`).
