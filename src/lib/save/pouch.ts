import type { SaveFile } from './savefile'
import { hash } from './hash'
import { baseDurability, fuseDurability, isCountable, itemInfo, itemName, type PouchId } from '../data/items'
import { SLOTS, type SlotKind } from './player'

/**
 * Inventory. Each pouch is a set of parallel lists; used slots come first and an empty name ends
 * them. Empty number slots hold -1 and empty effect slots hold the hash of "None".
 */

type Column = { key: string; type: 'text' | 'int' | 'enum'; per?: number }
interface PouchDef {
  prefix: string
  columns: Record<string, Column>
  /** Lists whose first element is the slot number of an equipped item (-1 = none). */
  equipped: string[]
  /** Most items the game itself allows (the lists can be longer). */
  limit: number
}

const text = (key: string, per?: number): Column => ({ key, type: 'text', per })
const int = (key: string): Column => ({ key, type: 'int' })
const en = (key: string): Column => ({ key, type: 'enum' })

const GEAR = { id: text('Name'), life: int('Life'), effect: en('Effect.Type'), effectValue: int('Effect.Value') }
const FUSE = { fuse: text('Combined.Name'), fuseLife: int('Combined.Life'), extraLife: int('ExtraLife') }

export const POUCHES: Record<PouchId, PouchDef> = {
  weapons: { prefix: 'Pouch.Weapon', columns: { ...GEAR, ...FUSE, recordLife: int('RecordExtraLife') }, equipped: ['Pouch.Weapon.EquipIndex'], limit: 20 },
  bows: { prefix: 'Pouch.Bow', columns: GEAR, equipped: ['Pouch.Bow.EquipIndex'], limit: 14 },
  shields: { prefix: 'Pouch.Shield', columns: { ...GEAR, ...FUSE }, equipped: ['Pouch.Shield.EquipIndex'], limit: 20 },
  armors: {
    prefix: 'Pouch.Armor',
    columns: { id: text('Name'), dye: en('ColorVariation') },
    equipped: ['Pouch.Armor.EquipIndexes.Head', 'Pouch.Armor.EquipIndexes.Upper', 'Pouch.Armor.EquipIndexes.Bottom'],
    limit: 300,
  },
  arrows: { prefix: 'Pouch.Arrow', columns: { id: text('Name'), count: int('StockNum') }, equipped: ['Pouch.Arrow.EquipIndex'], limit: 1 },
  materials: {
    prefix: 'Pouch.Material',
    columns: { id: text('Name'), count: int('StockNum'), getOrder: int('GetOrder'), useOrder: int('UseOrder') },
    equipped: ['Pouch.Material.EquipIndex'],
    limit: 510,
  },
  food: {
    prefix: 'Pouch.Food',
    columns: {
      id: text('Name'),
      count: int('StockNum'),
      hearts: int('LifeRecover'),
      effect: en('Effect.Type'),
      effectValue: int('Effect.Level'),
      effectTime: int('Effect.Time'),
      price: int('Price'),
      recipe: text('MaterialName', 5),
    },
    equipped: [],
    limit: 60,
  },
  devices: { prefix: 'Pouch.SpecialParts', columns: { id: text('Name'), count: int('StockNum'), useOrder: int('UseOrder') }, equipped: ['Pouch.SpecialParts.EquipIndex'], limit: 60 },
  key: { prefix: 'Pouch.KeyItem', columns: { id: text('Name'), count: int('StockNum') }, equipped: [], limit: 200 },
}

export interface PouchItem {
  index: number
  id: string
  count: number
  life: number
  /** Hash of the effect name (weapon bonus, food effect). */
  effect: number
  effectValue: number
  effectTime: number
  hearts: number
  price: number
  fuse: string
  fuseLife: number
  extraLife: number
  recordLife: number
  dye: number
  equipped: boolean
}
type Field = Exclude<keyof PouchItem, 'index' | 'equipped'> | 'getOrder' | 'useOrder' | 'recipe'
export type ItemPatch = Partial<Omit<PouchItem, 'index' | 'equipped'>>

const NONE = hash('None')
export const MAX_COUNT = 999
const list = (d: PouchDef, c: Column) => `${d.prefix}.Content.${c.key}`

export function pouchSize(sf: SaveFile, pouch: PouchId): number {
  const d = POUCHES[pouch]
  return sf.has(list(d, d.columns.id)) ? sf.arrayLength(list(d, d.columns.id)) : 0
}

/** How many items fit: the slots Hestu opened for gear, the game's own limit for the rest. */
export function pouchLimit(sf: SaveFile, pouch: PouchId): number {
  const hard = Math.min(POUCHES[pouch].limit, pouchSize(sf, pouch))
  if (pouch in SLOTS) return Math.min(hard, sf.getIntAt(SLOTS[pouch as SlotKind].key, 0))
  return hard
}

export function countItems(sf: SaveFile, pouch: PouchId): number {
  const d = POUCHES[pouch]
  const names = list(d, d.columns.id)
  const size = pouchSize(sf, pouch)
  let n = 0
  while (n < size && sf.getStringAt(names, n)) n++
  return n
}

export function readPouch(sf: SaveFile, pouch: PouchId): PouchItem[] {
  const d = POUCHES[pouch]
  const equipped = new Set(d.equipped.filter((k) => sf.has(k)).map((k) => sf.getIntAt(k, 0)))
  return Array.from({ length: countItems(sf, pouch) }, (_, index) => {
    const num = (f: Field, empty = -1) => {
      const c = d.columns[f]
      if (!c) return empty
      return c.type === 'enum' ? sf.getUintAt(list(d, c), index) : sf.getIntAt(list(d, c), index)
    }
    return {
      index,
      id: sf.getStringAt(list(d, d.columns.id), index),
      count: num('count', 1),
      life: num('life'),
      effect: num('effect', NONE),
      effectValue: num('effectValue'),
      effectTime: num('effectTime'),
      hearts: num('hearts'),
      price: num('price'),
      fuse: d.columns.fuse ? sf.getStringAt(list(d, d.columns.fuse), index) : '',
      fuseLife: num('fuseLife'),
      extraLife: num('extraLife'),
      recordLife: num('recordLife'),
      dye: num('dye', NONE),
      equipped: equipped.has(index),
    }
  })
}

function writeCell(sf: SaveFile, d: PouchDef, field: string, index: number, value: string | number) {
  const c = d.columns[field]
  if (!c) return
  if (c.type === 'text') sf.setStringAt(list(d, c), index, String(value))
  else if (c.type === 'enum') sf.setUintAt(list(d, c), index, value as number)
  else sf.setIntAt(list(d, c), index, value as number)
}

export function updateItem(sf: SaveFile, pouch: PouchId, index: number, patch: ItemPatch) {
  if (index < 0 || index >= countItems(sf, pouch)) throw new Error('That item is no longer in this pouch.')
  for (const [field, value] of Object.entries(patch)) if (value !== undefined) writeCell(sf, POUCHES[pouch], field, index, value)
}

function clearRow(sf: SaveFile, d: PouchDef, index: number) {
  for (const c of Object.values(d.columns)) {
    if (c.type === 'text') for (let k = 0; k < (c.per ?? 1); k++) sf.setStringAt(list(d, c), index * (c.per ?? 1) + k, '')
    else if (c.type === 'enum') sf.setUintAt(list(d, c), index, NONE)
    else sf.setIntAt(list(d, c), index, -1)
  }
}

/** Removes a slot, closes the gap and keeps the equipped items pointing at the same things. */
export function removeItem(sf: SaveFile, pouch: PouchId, index: number) {
  const d = POUCHES[pouch]
  const n = countItems(sf, pouch)
  if (index < 0 || index >= n) throw new Error('That item is no longer in this pouch.')
  for (const c of Object.values(d.columns)) {
    const key = list(d, c)
    const per = c.per ?? 1
    for (let i = index * per; i < (n - 1) * per; i++) {
      if (c.type === 'text') sf.setStringAt(key, i, sf.getStringAt(key, i + per))
      else sf.setUintAt(key, i, sf.getUintAt(key, i + per))
    }
  }
  clearRow(sf, d, n - 1)
  for (const key of d.equipped) {
    if (!sf.has(key)) continue
    const at = sf.getIntAt(key, 0)
    if (at === index) sf.setIntAt(key, 0, -1)
    else if (at > index) sf.setIntAt(key, 0, at - 1)
  }
}

const STACKS = new Set<PouchId>(['arrows', 'materials', 'devices', 'key'])
export const stacks = (pouch: PouchId) => STACKS.has(pouch)

/**
 * Adds an item, or raises the count when the pouch already stacks it. Returns the slot number.
 * Gear arrives with full durability and nothing fused to it.
 */
export function addItem(sf: SaveFile, pouch: PouchId, id: string, patch: ItemPatch = {}): number {
  const d = POUCHES[pouch]
  const n = countItems(sf, pouch)
  const names = list(d, d.columns.id)
  const amount = Math.max(1, patch.count ?? 1)
  if (stacks(pouch)) {
    for (let i = 0; i < n; i++) {
      if (sf.getStringAt(names, i) !== id) continue
      if (pouch === 'key' && !isCountable(id)) throw new Error(`${itemName(id)} is already in this save.`)
      const have = Math.max(0, sf.getIntAt(list(d, d.columns.count), i))
      sf.setIntAt(list(d, d.columns.count), i, Math.min(MAX_COUNT, have + amount))
      return i
    }
  }
  if (n >= pouchLimit(sf, pouch)) {
    throw new Error(pouch in SLOTS ? 'This pouch is full. Add slots in the Link tab, or remove something first.' : 'This pouch is full. Remove something first.')
  }
  clearRow(sf, d, n)
  const defaults: ItemPatch =
    pouch === 'weapons' || pouch === 'bows' || pouch === 'shields'
      ? { life: baseDurability(id), effect: NONE, effectValue: 0, fuseLife: 0, extraLife: 0 }
      : pouch === 'food'
        ? { hearts: 4, effect: NONE, effectValue: 0, effectTime: 0, price: 1 }
        : {}
  const count = pouch === 'key' && !isCountable(id) ? -1 : Math.min(MAX_COUNT, amount)
  updateRow(sf, d, n, { ...defaults, ...patch, id, count })
  if (pouch === 'key') unlockKeyItem(sf, id)
  return n
}

function updateRow(sf: SaveFile, d: PouchDef, index: number, patch: ItemPatch) {
  for (const [field, value] of Object.entries(patch)) if (value !== undefined) writeCell(sf, d, field, index, value)
}

/** Some key items only work once the game also has their flag. */
function unlockKeyItem(sf: SaveFile, id: string) {
  const flags: string[] = []
  if (id.startsWith('Obj_SubstituteCloth_')) {
    const pattern = id.slice('Obj_SubstituteCloth_'.length)
    flags.push(`OwnedParasailPattern.${pattern === 'Default' ? 'Default' : `Pattern${pattern}`}`)
  } else if (id.startsWith('GameRomHorseReins_')) flags.push(`OwnedCustomizableHorseTack_Reins.${id}`)
  else if (id.startsWith('GameRomHorseSaddle_')) flags.push(`OwnedCustomizableHorseTack_Saddle.${id}`)
  else if (id === 'Obj_WarpDLC') flags.push('IsGet.Obj_WarpDLC', 'IsGetAnyway.Obj_WarpDLC', 'IsGet.Obj_Warp', 'IsGetAnyway.Obj_Warp')
  else flags.push(`IsGet.${id}`, `IsGetAnyway.${id}`)
  for (const f of flags) if (sf.has(f)) sf.setBool(f, true)
}

// ---- durability -----------------------------------------------------------------------------------

const LONGER = new Set([hash('DurabilityUp'), hash('DurabilityUpPlus')])

export function maxDurability(item: Pick<PouchItem, 'id' | 'effect' | 'effectValue'>): number {
  return baseDurability(item.id) + (LONGER.has(item.effect) ? Math.max(0, item.effectValue) : 0)
}

/** What the durability fields should be for a full repair, or with a new bonus or fused item. */
export function repaired(pouch: PouchId, item: PouchItem): ItemPatch {
  const patch: ItemPatch = { life: maxDurability(item) }
  if (pouch === 'weapons') {
    const extra = item.fuse ? fuseDurability(item.id) : 0
    patch.extraLife = extra
    patch.recordLife = item.fuse ? extra : -1
  }
  if (item.fuse && itemInfo(item.fuse) && /^Weapon_/.test(item.fuse)) patch.fuseLife = baseDurability(item.fuse)
  return patch
}

export const needsRepair = (pouch: PouchId, item: PouchItem) =>
  item.life < maxDurability(item) || (pouch === 'weapons' && !!item.fuse && item.extraLife < fuseDurability(item.id))

export function repairAll(sf: SaveFile): number {
  let n = 0
  for (const pouch of ['weapons', 'bows', 'shields'] as const) {
    for (const item of readPouch(sf, pouch)) {
      if (!needsRepair(pouch, item)) continue
      updateItem(sf, pouch, item.index, repaired(pouch, item))
      n++
    }
  }
  return n
}

/**
 * What Combined.Life holds right after fusing: a fused weapon's durability, 100 for a charged gem, 0 for
 * plain parts. Seen in real saves. Null = unknown (Zonai devices store a time, Opal was never seen).
 */
export function freshFuseLife(id: string): number | null {
  if (/^Weapon_/.test(id)) return baseDurability(id)
  if (/^Item_Ore_[BCD]$/.test(id)) return 100
  return /^SpObj_|^Item_Ore_E$/.test(id) ? null : 0
}

export function setFuse(sf: SaveFile, pouch: 'weapons' | 'shields', index: number, id: string) {
  const item = readPouch(sf, pouch)[index]
  if (!item) throw new Error('That item is no longer in this pouch.')
  const next = { ...item, fuse: id }
  const { life: _keep, ...rest } = repaired(pouch, next)
  updateItem(sf, pouch, index, { fuse: id, fuseLife: freshFuseLife(id) ?? 0, extraLife: 0, ...rest })
}

/** Changes the bonus and refills the durability it affects. */
export function setBonus(sf: SaveFile, pouch: 'weapons' | 'bows' | 'shields', index: number, effect: number, value: number) {
  const item = readPouch(sf, pouch)[index]
  if (!item) throw new Error('That item is no longer in this pouch.')
  const before = maxDurability(item)
  const next = { ...item, effect, effectValue: effect === NONE ? 0 : Math.max(1, value) }
  const after = maxDurability(next)
  // A full item stays full, a worn one keeps its wear, and nothing ends above its new maximum.
  const life = item.life >= before ? after : Math.min(item.life, after)
  updateItem(sf, pouch, index, { effect, effectValue: next.effectValue, life })
}

// ---- horses -----------------------------------------------------------------------------------------

const H = 'OwnedHorseList'
export interface Horse {
  index: number
  actor: string
  name: string
  /** 0-1. */
  bond: number
  strength: number
  /** 1-4, shown as 2-5 stars. */
  speed: number
  /** 2-5 stars, 0 = endless. */
  stamina: number
  /** 1-4, shown as 2-5 stars. */
  pull: number
}

export function readHorses(sf: SaveFile): Horse[] {
  if (!sf.has(`${H}.ActorName`)) return []
  const out: Horse[] = []
  for (let i = 0; i < sf.arrayLength(`${H}.ActorName`); i++) {
    const actor = sf.getStringAt(`${H}.ActorName`, i)
    if (!actor) continue
    out.push({
      index: i,
      actor,
      name: sf.getWideStringAt(`${H}.Name`, i),
      bond: sf.getFloatAt(`${H}.Familiarity`, i),
      strength: sf.getIntAt(`${H}.Toughness`, i),
      speed: sf.getIntAt(`${H}.Speed`, i),
      stamina: sf.getIntAt(`${H}.ChargeNum`, i),
      pull: sf.getIntAt(`${H}.HorsePower`, i),
    })
  }
  return out
}

export const HORSE_NAME_MAX = 9
export function updateHorse(sf: SaveFile, index: number, patch: Partial<Omit<Horse, 'index' | 'actor'>>) {
  if (patch.name !== undefined) {
    const name = patch.name.trim()
    if (!name || name.length > HORSE_NAME_MAX) throw new Error(`Horse names need 1 to ${HORSE_NAME_MAX} characters.`)
    sf.setWideStringAt(`${H}.Name`, index, name)
  }
  if (patch.bond !== undefined) sf.setFloatAt(`${H}.Familiarity`, index, Math.min(1, Math.max(0, patch.bond)))
  if (patch.strength !== undefined) sf.setIntAt(`${H}.Toughness`, index, Math.min(350, Math.max(1, Math.round(patch.strength))))
  if (patch.speed !== undefined) sf.setIntAt(`${H}.Speed`, index, patch.speed)
  if (patch.stamina !== undefined) sf.setIntAt(`${H}.ChargeNum`, index, patch.stamina)
  if (patch.pull !== undefined) sf.setIntAt(`${H}.HorsePower`, index, patch.pull)
}
