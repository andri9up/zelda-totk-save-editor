# Data sources

`node scripts/build-data.mjs <folder>` builds `src/data/*.json` and `public/items/`. The folder holds:

| Name | Source | Used version | Licence |
|---|---|---|---|
| `marc` | github.com/marcrobledo/savegame-editors | 6ac5e38 | MIT |
| `radar` | github.com/zeldamods/radar-totk | f32fc26 | BSD 2-Clause |
| `quests/sync.json` | `quest-data.json` of github.com/neimex23/HyruleSync | 2026-12 | MIT |

Source files are read as text and never executed. `scripts/build-map-tiles.mjs` fetches the map pictures.

## Corrections made by the build

- Two place flags were listed twice and are kept once (360 named places).
- Layer from height: above 750 is Sky, below −110 is Depths. Lightroots and schema stones are always in the Depths.
- Heights of 0 or 11000 are placeholders; the height of the nearest neighbours is used.

## Not used

Several other projects were read during research but have no licence, or one that does not fit. No data or code of theirs is included.
