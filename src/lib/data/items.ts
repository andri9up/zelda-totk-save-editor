import raw from '../../data/items.json'
import { hash } from '../save/hash'

export type PouchId = 'weapons' | 'bows' | 'shields' | 'armors' | 'arrows' | 'materials' | 'food' | 'devices' | 'key'

interface ItemData {
  categories: Record<PouchId, [string, string][]>
  durability: Record<string, number>
  fuseDurability: Record<string, number>
  pristine: Record<string, string>
  tiers: Record<string, (string | number)[]>
  dyeable: string[]
  countable: string[]
  fusables: [string, string, string, string?][]
}
const data = raw as unknown as ItemData

export interface ItemInfo {
  id: string
  name: string
  pouch: PouchId
  /** Leftover, cutscene or companion version. Shown when owned, never offered. */
  special: boolean
}

/** Names starting with "*" are items the player cannot normally get. */
const readable = (id: string, name: string) => (name === id ? id.replace(/^(Obj|Item|Weapon|Armor)_/, '').replace(/_/g, ' ') : name.replace(/^\*/, ''))

export const CATALOG: Record<PouchId, ItemInfo[]> = Object.fromEntries(
  Object.entries(data.categories).map(([pouch, list]) => [pouch, list.map(([id, name]) => ({ id, name: readable(id, name), pouch: pouch as PouchId, special: name === id || name.startsWith('*') }))]),
) as Record<PouchId, ItemInfo[]>

const BY_ID = new Map<string, ItemInfo>()
for (const list of Object.values(CATALOG)) for (const i of list) if (!BY_ID.has(i.id)) BY_ID.set(i.id, i)

export interface Fusable {
  id: string
  kind: string
  name: string
  icon: string
}
export const FUSABLES: Fusable[] = data.fusables.map(([id, kind, name, icon]) => ({ id, kind, name: readable(id, name), icon: icon ?? id }))
const FUSABLE_BY_ID = new Map(FUSABLES.map((f) => [f.id, f]))

export const itemInfo = (id: string) => BY_ID.get(id)
export const itemName = (id: string) => BY_ID.get(id)?.name ?? FUSABLE_BY_ID.get(id)?.name ?? readable(id, id)
export const fusable = (id: string) => FUSABLE_BY_ID.get(id)

/** Names the save only stores as a hash (food effects, dyes…), so they can be shown again. */
export interface Choice {
  /** Name used inside the save (hashed there). */
  key: string
  label: string
}
export const byHash = <C extends Choice>(list: C[], h: number): C | undefined => list.find((c) => hash(c.key) === h)

export const DEFAULT_DURABILITY = 70
export const baseDurability = (id: string) => data.durability[id] ?? DEFAULT_DURABILITY
export const fuseDurability = (id: string) => data.fuseDurability[id] ?? 25
export const pristineOf = (id: string): string | undefined => data.pristine[id]
/** Key items the game counts. The others are stored with the quantity -1. */
const COUNTABLE = new Set(data.countable)
export const isCountable = (id: string) => COUNTABLE.has(id)
const DYEABLE = new Set(data.dyeable)
export const isDyeable = (id: string) => DYEABLE.has(id)

/** Great Fairy level of an armor piece (0-4), or null for pieces that cannot be upgraded. */
export function armorTier(id: string): { level: number; ids: string[] } | null {
  const t = data.tiers[id]
  return t ? { level: t[0] as number, ids: t.slice(1) as string[] } : null
}
const baseArmor = (id: string) => armorTier(id)?.ids[0] ?? id
/** Armor without the "★★" the name list carries; the level is shown separately. */
export const plainName = (id: string) => itemName(id).replace(/\s*★+$/, '')

export const WEAPON_MODIFIERS: Choice[] = [
  { key: 'None', label: 'No bonus' },
  { key: 'AttackUp', label: 'Attack up' },
  { key: 'AttackUpPlus', label: 'Attack up +' },
  { key: 'DurabilityUp', label: 'Durability up' },
  { key: 'DurabilityUpPlus', label: 'Durability up +' },
  { key: 'FinishBlow', label: 'Critical hit' },
  { key: 'LongThrow', label: 'Long throw' },
]
export const BOW_MODIFIERS: Choice[] = [
  ...WEAPON_MODIFIERS.slice(0, 5),
  { key: 'RapidFire', label: 'Quick shot' },
  { key: 'FiveWay', label: 'Multishot' },
]
export const SHIELD_MODIFIERS: Choice[] = [
  { key: 'None', label: 'No bonus' },
  { key: 'DurabilityUp', label: 'Durability up' },
  { key: 'DurabilityUpPlus', label: 'Durability up +' },
  { key: 'GuardUp', label: 'Shield guard up' },
  { key: 'GuardUpPlus', label: 'Shield guard up +' },
]
export const DYES: (Choice & { color: string })[] = [
  { key: 'None', label: 'Original', color: 'transparent' },
  { key: 'Blue', label: 'Blue', color: '#3f6fc4' },
  { key: 'Red', label: 'Red', color: '#b8322f' },
  { key: 'Yellow', label: 'Yellow', color: '#d9ad2c' },
  { key: 'White', label: 'White', color: '#ece9e1' },
  { key: 'Black', label: 'Black', color: '#2a2a2c' },
  { key: 'Purple', label: 'Purple', color: '#7a4aa0' },
  { key: 'Green', label: 'Green', color: '#4d8f3f' },
  { key: 'LightBlue', label: 'Light blue', color: '#79b8da' },
  { key: 'Navy', label: 'Navy', color: '#2b3a66' },
  { key: 'Orange', label: 'Orange', color: '#d5762a' },
  { key: 'Pink', label: 'Peach', color: '#e39aa4' },
  { key: 'Crimson', label: 'Crimson', color: '#7e1f2f' },
  { key: 'LightYellow', label: 'Light yellow', color: '#e8dc93' },
  { key: 'Brown', label: 'Brown', color: '#6e4a2f' },
  { key: 'Gray', label: 'Gray', color: '#84868a' },
]
/** `timed` effects need a duration; `max` is the strongest level the game uses. */
export const FOOD_EFFECTS: (Choice & { timed: boolean; max: number })[] = [
  { key: 'None', label: 'No effect', timed: false, max: 0 },
  { key: 'ResistHot', label: 'Heat resistance', timed: true, max: 2 },
  { key: 'ResistBurn', label: 'Flame guard', timed: true, max: 2 },
  { key: 'ResistCold', label: 'Cold resistance', timed: true, max: 2 },
  { key: 'ResistElectric', label: 'Shock resistance', timed: true, max: 3 },
  { key: 'SwimSpeedUp', label: 'Swim speed up', timed: true, max: 3 },
  { key: 'ClimbSpeedUp', label: 'Climb speed up', timed: true, max: 3 },
  { key: 'AttackUp', label: 'Attack up', timed: true, max: 3 },
  { key: 'AttackUpCold', label: 'Cold weather attack', timed: true, max: 3 },
  { key: 'AttackUpHot', label: 'Hot weather attack', timed: true, max: 3 },
  { key: 'AttackUpThunderstorm', label: 'Stormy weather attack', timed: true, max: 3 },
  { key: 'QuietnessUp', label: 'Stealth up', timed: true, max: 3 },
  { key: 'SandMoveUp', label: 'Sand speed up', timed: true, max: 3 },
  { key: 'SnowMoveUp', label: 'Snow speed up', timed: true, max: 3 },
  { key: 'DefenseUp', label: 'Defense up', timed: true, max: 3 },
  { key: 'AllSpeed', label: 'Speed up', timed: true, max: 3 },
  { key: 'MiasmaGuard', label: 'Gloom resistance', timed: true, max: 3 },
  { key: 'DivingMobilityUp', label: 'Skydive mobility up', timed: true, max: 3 },
  { key: 'NotSlippy', label: 'Slip resistance', timed: true, max: 3 },
  { key: 'LightEmission', label: 'Glow', timed: true, max: 3 },
  { key: 'LifeMaxUp', label: 'Extra hearts', timed: false, max: 160 },
  { key: 'StaminaRecover', label: 'Stamina recovery', timed: false, max: 3000 },
  { key: 'ExStaminaMaxUp', label: 'Extra stamina', timed: false, max: 2000 },
  { key: 'LifeRepair', label: 'Gloom recovery', timed: false, max: 160 },
]

const ELIXIR = 'Item_Cook_C_17'
/** Path of an item picture, relative to the site root. `effect` picks the elixir's colour. */
export function iconPathFor(id: string, effect?: number): string {
  const f = FUSABLE_BY_ID.get(id)
  let name = BY_ID.get(id)?.pouch === 'armors' ? baseArmor(id) : (f?.icon ?? id)
  if (id === ELIXIR && effect !== undefined) {
    const e = byHash(FOOD_EFFECTS, effect)
    if (e && e.key !== 'None') name = `${ELIXIR}_${e.key}`
  }
  return `items/${name}.webp`
}
