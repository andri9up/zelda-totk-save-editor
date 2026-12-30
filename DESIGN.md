---
name: TotK Save Editor
colors:
  ground: "#0b2624"
  well: "#071b1b"
  panel: "#10312e"
  raise: "#17403a"
  raise-2: "#1f5048"
  line: "#28504a"
  line-strong: "#4a7a6e"
  ink: "#f4edd9"
  soft: "#c1cfbf"
  faint: "#98aea2"
  brass: "#ebc476"
  brass-hot: "#f6d897"
  on-brass: "#21180a"
  done: "#97e8c1"
  gloom: "#f0929a"
typography:
  display:
    fontFamily: "Commissioner Variable, Avenir Next, sans-serif"
    fontWeight: 560
    lineHeight: 1.12
  body:
    fontFamily: "Commissioner Variable, Avenir Next, sans-serif"
    fontSize: "15px"
    fontWeight: 420
    lineHeight: 1.5
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: "13px"
    lineHeight: 1.5
rounded:
  control: "4px"
  dialog: "6px"
---

# Design

## Overview

An editor that feels like the menu of a big adventure game: calm, dark, precise. Its signature is **the cross-section of Hyrule** (`src/strata/`): Sky, Surface and Depths in one picture, drawn from the real position of every collectible and lit by the player's own progress. It leads the start page and the overview. Everywhere else the interface steps back and the lists do the work.

## Colors

Deep teal ground, ivory text, one brass accent.

- **Brass** marks the primary action, the chosen item and progress. One primary button per view.
- **Mint** (`done`) means finished, nothing else.
- **Gloom pink** means danger, and lights the Depths in the cross-section.
- Map marks take their colour from the chapter: brass exploration, green collection, coral bosses, blue quests.

## Typography

One family, Commissioner. Headings turn on its flared axes (`FLAR` 100, `VOLM` 100), which gives a carved look without a second typeface. Body text stays plain. Numbers that line up use tabular figures. File paths and commands use the system monospace.

## Layout

Top bar with six tabs, a page of at most 1360 px, and a command bar at the bottom with undo, the state of the save, and Save. Below 860 px the tabs move to the bottom of the screen. Lists are ruled lines, not cards. The map fills the window.

## Elevation & Depth

Flat. Depth comes from the four ground tones. Only dialogs, messages, the map's floating panels and tooltips cast a shadow.

## Shapes

4 px corners on controls, 6 px on dialogs. Four brass corner brackets mark the chosen inventory slot, the way the game's cursor does.

## Components

- **Buttons:** brass (primary), outlined teal, ghost, and pink outline for removing.
- **Segmented control** (`.seg`) for two to five exclusive choices.
- **Command bar:** shows only the shortcuts that work on the current tab.
- **Dialogs:** one question or task each, rendered on the page body. Errors still show above them.
- **Icons:** one drawn set, 24 px grid, 1.7 px line (`src/ui/Icon.tsx`).
- **Motion:** the lights sweep in from the west once; panels rise in 0.3 s. All of it stops with reduced motion.

## Do's and Don'ts

- Do say what an action changes in the save before it happens.
- Do show how many are left, then where the nearest one is.
- Don't add glows, gradient text, side stripes, small labels above headings or grids of equal cards.
- Don't use a check mark for something that is not done yet.
- Don't call a place on another layer "away"; height is not counted.
