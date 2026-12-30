import type { SaveFile } from './savefile'

export const HEARTS = { perHeart: 4, min: 4, max: 160, step: 4 }
/** 1000 = one full wheel; a stamina vessel adds a fifth of a wheel. */
export const STAMINA = { perWheel: 1000, min: 1000, max: 3000, step: 200 }
/** 1000 = one battery cell on the HUD strip; the game starts at 3 and stops at 48. */
export const ENERGY = { perCell: 1000, min: 3000, max: 48000, step: 1000 }
export const RUPEES = { min: 0, max: 999_999 }
export const PONY = { min: 0, max: 999 }
export const SLOTS = {
  weapons: { key: 'Pouch.Weapon.ValidNum', min: 9, max: 20 },
  bows: { key: 'Pouch.Bow.ValidNum', min: 5, max: 14 },
  shields: { key: 'Pouch.Shield.ValidNum', min: 4, max: 20 },
} as const
export type SlotKind = keyof typeof SLOTS

const PLAY_TIME = 0xe573f564

/** World layers, from the bottom up. */
export const LAYERS = ['Depths', 'Surface', 'Sky'] as const
export type Layer = 0 | 1 | 2

/** Heights in the game's own coordinate display are 105 m lower than in the files. */
export const SEA_LEVEL = 105

export const layerOf = (y: number): Layer => (y > 750 ? 2 : y < -110 ? 0 : 1)

export interface Position {
  x: number
  y: number
  z: number
  layer: Layer
}

export interface Player {
  maxLife: number
  maxStamina: number
  maxEnergy: number
  rupees: number
  ponyPoints: number
  playTimeSec: number
  slots: Record<SlotKind, number>
}

const int = (sf: SaveFile, key: string, fallback = 0) => (sf.has(key) ? sf.getInt(key) : fallback)
const float = (sf: SaveFile, key: string, fallback = 0) => (sf.has(key) ? sf.getFloat(key) : fallback)

export function readPlayer(sf: SaveFile): Player {
  const slot = (k: SlotKind) => (sf.has(SLOTS[k].key) ? sf.getIntAt(SLOTS[k].key, 0) : SLOTS[k].min)
  return {
    maxLife: int(sf, 'PlayerStatus.MaxLife', 12),
    maxStamina: float(sf, 'PlayerStatus.MaxStamina', 1000),
    maxEnergy: float(sf, 'PlayerStatus.MaxEnergy', 3000),
    rupees: int(sf, 'PlayerStatus.CurrentRupee'),
    ponyPoints: int(sf, 'HorseInnMemberPoint'),
    playTimeSec: sf.has(PLAY_TIME) ? sf.getUint(PLAY_TIME) : 0,
    slots: { weapons: slot('weapons'), bows: slot('bows'), shields: slot('shields') },
  }
}

const clamp = (v: number, r: { min: number; max: number; step?: number }) => {
  const step = r.step ?? 1
  return Math.min(r.max, Math.max(r.min, Math.round(v / step) * step))
}

export const setMaxLife = (sf: SaveFile, v: number) => sf.setInt('PlayerStatus.MaxLife', clamp(v, HEARTS))
export const setMaxStamina = (sf: SaveFile, v: number) => sf.setFloat('PlayerStatus.MaxStamina', clamp(v, STAMINA))
export const setMaxEnergy = (sf: SaveFile, v: number) => sf.setFloat('PlayerStatus.MaxEnergy', clamp(v, ENERGY))
export const setRupees = (sf: SaveFile, v: number) => sf.setInt('PlayerStatus.CurrentRupee', clamp(v, RUPEES))
export const setPonyPoints = (sf: SaveFile, v: number) => sf.setInt('HorseInnMemberPoint', clamp(v, PONY))
export const setSlots = (sf: SaveFile, k: SlotKind, v: number) => sf.setIntAt(SLOTS[k].key, 0, clamp(v, SLOTS[k]))

/** Where Link stood when the game saved, or null when he was inside a shrine or temple. */
export function linkPosition(sf: SaveFile): Position | null {
  if (!sf.has('PlayerStatus.SavePos')) return null
  if (sf.has('Sequence_CurrentBanc')) {
    const field = sf.getString64('Sequence_CurrentBanc')
    if (field && field !== 'MainField') return null
  }
  const [x, y, z] = sf.getVec3('PlayerStatus.SavePos')
  if (![x, y, z].every(Number.isFinite) || Math.abs(x) > 6000 || Math.abs(z) > 5000 || (x === 0 && z === 0)) return null
  return { x, y, z, layer: layerOf(y) }
}
