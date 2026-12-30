import type { SaveFile } from './savefile'
import { hash } from './hash'
import type { Layer } from './player'

/** The stamps a player can put on the in-game map. The game keeps 300 of them. */
export const PIN_ICONS = ['Sword', 'Pot', 'Human', 'Rhombus', 'Heart', 'Star', 'TreasureBox', 'Skull', 'Leaf', 'Ore'] as const
export type PinIcon = (typeof PIN_ICONS)[number]
export const PIN_LABEL: Record<PinIcon, string> = { Sword: 'Sword', Pot: 'Pot', Human: 'Person', Rhombus: 'Diamond', Heart: 'Heart', Star: 'Star', TreasureBox: 'Chest', Skull: 'Skull', Leaf: 'Leaf', Ore: 'Ore' }

const TYPE = 'MapData.IconData.StampData.Type'
const POS = 'MapData.IconData.StampData.Pos'
const LAYER = 'MapData.IconData.StampData.Layer'
const EMPTY = hash('Invalid')
const LAYER_NAMES = ['Underground', 'Ground', 'Sky'] as const
const LAYER_HASH = LAYER_NAMES.map(hash)

export interface Pin {
  index: number
  icon: PinIcon | null
  x: number
  z: number
  layer: Layer
}

export const supportsPins = (sf: SaveFile) => [TYPE, POS, LAYER].every((k) => sf.has(k))

export function readPins(sf: SaveFile): Pin[] {
  if (!supportsPins(sf)) return []
  const out: Pin[] = []
  for (let i = 0; i < sf.arrayLength(TYPE); i++) {
    const type = sf.getUintAt(TYPE, i)
    if (type === EMPTY || type === 0) continue
    const [x, z] = sf.getVec2At(POS, i)
    const layer = LAYER_HASH.indexOf(sf.getUintAt(LAYER, i))
    out.push({ index: i, icon: PIN_ICONS.find((p) => hash(p) === type) ?? null, x, z, layer: (layer === -1 ? 1 : layer) as Layer })
  }
  return out
}

export function pinBudget(sf: SaveFile) {
  const total = supportsPins(sf) ? sf.arrayLength(TYPE) : 0
  const used = readPins(sf).length
  return { total, used, free: total - used }
}

export interface Spot {
  x: number
  z: number
  layer: Layer
}

/** Two pins closer than this would cover each other on the in-game map. */
const CLOSE = 12
const near = (a: Spot, b: Spot) => a.layer === b.layer && Math.hypot(a.x - b.x, a.z - b.z) < CLOSE

export const pinAt = (pins: Pin[], spot: Spot) => pins.find((p) => near(p, spot))

/** Puts pins on free slots, in order, skipping spots that already have one. Returns how many it placed. */
export function placePins(sf: SaveFile, spots: Spot[], icon: PinIcon): number {
  if (!supportsPins(sf)) return 0
  const taken: Spot[] = readPins(sf)
  let slot = 0
  const total = sf.arrayLength(TYPE)
  let placed = 0
  for (const s of spots) {
    if (taken.some((t) => near(t, s))) continue
    while (slot < total && ![EMPTY, 0].includes(sf.getUintAt(TYPE, slot))) slot++
    if (slot >= total) break
    sf.setUintAt(TYPE, slot, hash(icon))
    sf.setVec2At(POS, slot, s.x, s.z)
    sf.setUintAt(LAYER, slot, LAYER_HASH[s.layer])
    taken.push(s)
    placed++
  }
  return placed
}

/**
 * Pins this editor placed. They sit on the exact position of a known target, which a player
 * placing one by hand cannot hit, so the player's own pins never match.
 */
export function editorPins(sf: SaveFile, spots: Spot[]): Pin[] {
  const exact = new Set(spots.map((s) => `${Math.fround(s.x)}|${Math.fround(s.z)}|${s.layer}`))
  return readPins(sf).filter((p) => exact.has(`${p.x}|${p.z}|${p.layer}`))
}

export function removePins(sf: SaveFile, pins: Pin[]) {
  for (const p of pins) {
    sf.setUintAt(TYPE, p.index, EMPTY)
    sf.setVec2At(POS, p.index, 0, 0)
    sf.setUintAt(LAYER, p.index, LAYER_HASH[1])
  }
}
