import { describe, expect, it } from 'vitest'
import { fill, makeSave } from '../../test/synthetic'
import { FULL, USER, hasFixture, readFixture } from '../../test/fixtures'
import { hash } from './hash'
import { applyChanges, diffBytes, SaveFile, SaveFormatError, T } from './savefile'
import { addItem, countItems, freshFuseLife, maxDurability, readHorses, readPouch, removeItem, repairAll, setBonus, setFuse, updateHorse, updateItem } from './pouch'
import { linkPosition, readPlayer, setMaxLife, setMaxStamina, setSlots } from './player'
import { awayText, CATEGORIES, mapPercent, markDone, questStep, readDone, readStarted, sortByDistance, tally, TARGETS, targetsOf, type Target } from './completion'
import { editorPins, pinBudget, placePins, readPins, removePins } from './pins'
import { pickSaveTime, readCaption, readSlotStats } from './slot'

const NONE = hash('None')
const pad = (list: string[], n: number) => [...list, ...fill(n - list.length, '')]
const nums = (list: number[], n: number) => [...list, ...fill(n - list.length, -1)]

const small = () =>
  SaveFile.parse(
    makeSave(
      [
        [T.Int, 'PlayerStatus.MaxLife', 12],
        [T.Float, 'PlayerStatus.MaxStamina', 1000],
        [T.IntArray, 'Pouch.Weapon.ValidNum', [9]],
        [T.String64Array, 'Pouch.Weapon.Content.Name', pad(['Weapon_Sword_001', 'Weapon_Sword_002', 'Weapon_Sword_003'], 10)],
        [T.IntArray, 'Pouch.Weapon.Content.Life', nums([5, 23, 27], 10)],
        [T.EnumArray, 'Pouch.Weapon.Content.Effect.Type', fill(10, NONE)],
        [T.IntArray, 'Pouch.Weapon.Content.Effect.Value', nums([0, 0, 0], 10)],
        [T.String64Array, 'Pouch.Weapon.Content.Combined.Name', fill(10, '')],
        [T.IntArray, 'Pouch.Weapon.Content.Combined.Life', nums([0, 0, 0], 10)],
        [T.IntArray, 'Pouch.Weapon.Content.ExtraLife', nums([0, 0, 0], 10)],
        [T.IntArray, 'Pouch.Weapon.Content.RecordExtraLife', fill(10, -1)],
        [T.IntArray, 'Pouch.Weapon.EquipIndex', [2]],
        [T.String64Array, 'Pouch.KeyItem.Content.Name', pad(['Parasail'], 8)],
        [T.IntArray, 'Pouch.KeyItem.Content.StockNum', nums([-1], 8)],
        [T.EnumArray, 'MapData.IconData.StampData.Type', fill(4, hash('Invalid'))],
        [T.Vector2Array, 'MapData.IconData.StampData.Pos', fill(8, 0)],
        [T.EnumArray, 'MapData.IconData.StampData.Layer', fill(4, hash('Ground'))],
      ],
      ['00000000000000ff', 'f000000000000001'],
    ),
  )

describe('hash', () => {
  it('matches known game keys', () => {
    expect(hash('')).toBe(0)
    expect(hash('Invalid')).toBe(0x7e3d1e46)
    expect(hash('Sword')).toBe(0xb3005873)
    expect(hash('Underground')).toBe(0xf0235d8d)
  })
})

describe('SaveFile', () => {
  it('rejects other files with a clear message', () => {
    expect(() => SaveFile.parse(new Uint8Array(10))).toThrow(SaveFormatError)
    expect(() => SaveFile.parse(new Uint8Array(5000))).toThrow(/not a Tears of the Kingdom/)
  })

  it('does not share memory with its input or its copies', () => {
    const bytes = makeSave([[T.Int, 'A', 1]])
    const a = SaveFile.parse(bytes)
    const b = a.clone()
    b.setInt('A', 2)
    expect([a.getInt('A'), b.getInt('A')]).toEqual([1, 2])
    expect(a.equals(b)).toBe(false)
    expect(diffBytes(a.bytes, b.bytes)).toHaveLength(1)
  })

  it('keeps the id list sorted, unique and ended by a zero', () => {
    const s = small()
    s.addGuids(['8000000000000000', '00000000000000ff'])
    expect(s.guidCount).toBe(3)
    const again = SaveFile.parse(s.bytes)
    expect(again.guidCount).toBe(3)
    for (const id of ['00000000000000ff', '8000000000000000', 'f000000000000001']) expect(again.hasGuid(id)).toBe(true)
    expect(again.hasGuid('0000000000000001')).toBe(false)
  })

  it('undoes and redoes from its change records', () => {
    const a = small()
    const b = a.clone()
    setMaxLife(b, 160)
    addItem(b, 'weapons', 'Weapon_Sword_070')
    const changes = diffBytes(a.bytes, b.bytes)
    expect(changes.reduce((n, c) => n + c.before.length, 0)).toBeLessThan(2000)
    expect(diffBytes(applyChanges(b.bytes, changes, 'before'), a.bytes)).toEqual([])
    expect(diffBytes(applyChanges(a.bytes, changes, 'after'), b.bytes)).toEqual([])
  })
})

describe('inventory', () => {
  it('closes the gap and keeps the equipped weapon when removing', () => {
    const s = small()
    removeItem(s, 'weapons', 0)
    const list = readPouch(s, 'weapons')
    expect(list.map((i) => i.id)).toEqual(['Weapon_Sword_002', 'Weapon_Sword_003'])
    expect(list.find((i) => i.equipped)?.id).toBe('Weapon_Sword_003')
    expect(s.getIntAt('Pouch.Weapon.Content.Life', 2)).toBe(-1)
    removeItem(s, 'weapons', 1)
    expect(s.getIntAt('Pouch.Weapon.EquipIndex', 0)).toBe(-1)
  })

  it('adds up to the slots the player has', () => {
    const s = small()
    for (let i = 0; i < 6; i++) addItem(s, 'weapons', 'Weapon_Sword_001')
    expect(() => addItem(s, 'weapons', 'Weapon_Sword_001')).toThrow(/full/)
    expect(countItems(s, 'weapons')).toBe(9)
    expect(readPouch(s, 'weapons')[8]).toMatchObject({ life: 20, effect: NONE, fuse: '', recordLife: -1 })
  })

  it('repairs, fuses and applies bonuses', () => {
    const s = small()
    expect(repairAll(s)).toBe(1)
    expect(readPouch(s, 'weapons')[0].life).toBe(20)
    setBonus(s, 'weapons', 0, hash('DurabilityUp'), 30)
    let w = readPouch(s, 'weapons')[0]
    expect([w.life, maxDurability(w)]).toEqual([50, 50])
    setFuse(s, 'weapons', 0, 'Weapon_Sword_003')
    w = readPouch(s, 'weapons')[0]
    expect(w).toMatchObject({ fuse: 'Weapon_Sword_003', fuseLife: 27, extraLife: 25, recordLife: 25, life: 50 })
    setFuse(s, 'weapons', 0, '')
    expect(readPouch(s, 'weapons')[0]).toMatchObject({ fuse: '', extraLife: 0, recordLife: -1 })
    setBonus(s, 'weapons', 0, NONE, 5)
    expect(readPouch(s, 'weapons')[0]).toMatchObject({ life: 20, effectValue: 0 })
  })

  it('charges fused gems and does not guess at Zonai devices', () => {
    const s = small()
    setFuse(s, 'weapons', 0, 'Item_Ore_B')
    expect(readPouch(s, 'weapons')[0]).toMatchObject({ fuse: 'Item_Ore_B', fuseLife: 100, extraLife: 25 })
    setFuse(s, 'weapons', 0, 'Item_Enemy_151')
    expect(readPouch(s, 'weapons')[0].fuseLife).toBe(0)
    expect([freshFuseLife('SpObj_FlameThrower_A_01'), freshFuseLife('Item_Ore_E')]).toEqual([null, null])
  })

  it('stacks countable key items and refuses duplicates of the others', () => {
    const s = small()
    addItem(s, 'key', 'Obj_KorokNuts', { count: 5 })
    addItem(s, 'key', 'Obj_KorokNuts', { count: 2 })
    expect(readPouch(s, 'key').map((i) => i.count)).toEqual([-1, 7])
    expect(() => addItem(s, 'key', 'Parasail')).toThrow(/already/)
  })
})

describe('map pins', () => {
  it('fills free slots, skips taken spots and only removes its own', () => {
    const s = small()
    placePins(s, [{ x: 100, z: 100, layer: 1 }], 'Heart')
    const spots = [{ x: 104.5, z: 100, layer: 1 as const }, { x: 104.5, z: 100, layer: 0 as const }, { x: 900.3, z: -20.7, layer: 2 as const }]
    expect(placePins(s, spots, 'Leaf')).toBe(2)
    expect(readPins(s).map((p) => p.layer)).toEqual([1, 0, 2])
    const mine = editorPins(s, spots)
    expect(mine).toHaveLength(2)
    removePins(s, mine)
    expect(readPins(s)).toMatchObject([{ icon: 'Heart' }])
    expect(pinBudget(s)).toEqual({ total: 4, used: 1, free: 3 })
  })
})

describe('data tables', () => {
  it('has unique ids and the expected totals', () => {
    expect(new Set(TARGETS.map((t) => t.id)).size).toBe(TARGETS.length)
    const totals = Object.fromEntries(CATEGORIES.map((c) => [c.id, targetsOf(c.id).length]))
    expect(totals).toMatchObject({ shrines: 152, lightroots: 120, towers: 15, koroks: 800, friends: 100, bubbuls: 147, wells: 58, tears: 12, mainQuests: 23, adventures: 60, shrineQuests: 31, sideQuests: 139, locations: 360, compendium: 509 })
  })
})

describe('nearest places', () => {
  const at = (id: string, x: number, layer: 0 | 1 | 2) => ({ id, category: 'koroks', name: id, x, y: 0, z: 0, layer }) as Target
  const list = [at('sky, close', 40, 2), at('surface, far', 1500, 1), at('surface, close', 90, 1)]
  const link = { x: 0, z: 0, layer: 1 as const }
  it('puts the layer Link stands on first', () => expect(sortByDistance(list, link).map((t) => t.id)).toEqual(['surface, close', 'surface, far', 'sky, close']))
  it('uses plain distance without a layer', () => expect(sortByDistance(list, { x: 0, z: 0 })[0].id).toBe('sky, close'))
  it('does not promise a walk to another layer', () => expect([awayText(list[1], link), awayText(list[0], link)]).toEqual(['1,500 m away', '40 m across']))
})

describe('save times', () => {
  it('prefers the reading that agrees with the file time', () => {
    const c = { savedAt: 1_000_000_000_000, savedAtUtc: 1_000_000_000_000 + 7 * 3600_000 }
    expect(pickSaveTime(c, c.savedAt)).toBe(c.savedAt)
    expect(pickSaveTime(c, c.savedAtUtc + 2000)).toBe(c.savedAtUtc)
    expect(pickSaveTime(c, c.savedAt + 1e10)).toBe(c.savedAt)
  })
})

describe.skipIf(!hasFixture(USER) || !hasFixture(FULL))('real saves', () => {
  const user = () => SaveFile.parse(readFixture(USER))
  const full = () => SaveFile.parse(readFixture(FULL))
  const totals = (s: SaveFile) => {
    const done = readDone(s)
    return Object.fromEntries(CATEGORIES.map((c) => [c.id, tally(targetsOf(c.id), done).done]))
  }

  it('reads progress that matches what was counted by hand', () => {
    expect(totals(user())).toMatchObject({ shrines: 25, koroks: 12, friends: 3, lightroots: 3, towers: 5, caves: 21, bubbuls: 6, wells: 2, chasms: 2, locations: 35, tears: 3 })
    expect(totals(full())).toMatchObject({ shrines: 152, koroks: 800, friends: 100, lightroots: 120, towers: 15, bubbuls: 147, addison: 81, wills: 19, oldmaps: 30, compendium: 509 })
    expect(mapPercent(user()).done).toBe(257)
    expect(mapPercent(full())).toEqual({ done: 2473, total: 2492, unknown: 19 })
  })

  it('reads the player, the caption and Link', () => {
    const s = user()
    expect(readPlayer(s)).toMatchObject({ maxLife: 20, maxStamina: 2000, maxEnergy: 3000 })
    expect(linkPosition(s)).toMatchObject({ layer: 1 })
    const c = readCaption(readFixture('user/caption.sav'))
    expect(c.savedAt).toBeGreaterThan(Date.UTC(2026, 0, 1))
    expect(c.picture!.length).toBeGreaterThan(5000)
    expect(c.location).not.toMatch(/_/)
    expect(readSlotStats(s)).toMatchObject({ hearts: 5, wheels: 2, shrines: 25, koroks: 18, version: '1.4', verified: true })
  })

  it('reads and edits every pouch without touching anything else', () => {
    const s = user()
    expect(readPouch(s, 'weapons')).toHaveLength(10)
    expect(readPouch(s, 'armors').filter((i) => i.equipped)).toHaveLength(3)
    const before = s.clone()
    const at = addItem(s, 'food', 'Item_Cook_A_01', { hearts: 40, effect: hash('AttackUp'), effectValue: 3, effectTime: 600 })
    expect(readPouch(s, 'food')[at]).toMatchObject({ hearts: 40, effectValue: 3, count: 1 })
    removeItem(s, 'food', at)
    expect(readPouch(s, 'food')).toEqual(readPouch(before, 'food'))
    const mid = s.clone()
    updateItem(s, 'materials', 0, { count: 999 })
    expect(diffBytes(mid.bytes, s.bytes)).toHaveLength(1)
  })

  it('moves food with its recipe when an earlier meal is removed', () => {
    const s = user()
    const recipe = (i: number) => Array.from({ length: 5 }, (_, k) => s.getStringAt('Pouch.Food.Content.MaterialName', i * 5 + k))
    const list = readPouch(s, 'food')
    const last = [list.at(-1)!.id, recipe(list.length - 1)]
    removeItem(s, 'food', 0)
    expect([readPouch(s, 'food').at(-1)!.id, recipe(list.length - 2)]).toEqual(last)
    expect(recipe(list.length - 1)).toEqual(['', '', '', '', ''])
  })

  it('edits horses', () => {
    const s = user()
    const [first] = readHorses(s)
    updateHorse(s, first.index, { name: 'Bayu', bond: 1, stamina: 5 })
    expect(readHorses(s)[0]).toMatchObject({ name: 'Bayu', bond: 1, stamina: 5, speed: first.speed })
    expect(() => updateHorse(s, first.index, { name: 'far too long' })).toThrow()
  })

  it('marks everything it can, once, and keeps the file valid', () => {
    const s = user()
    const size = s.bytes.length
    const markable = TARGETS.filter((t: Target) => CATEGORIES.find((c) => c.id === t.category)!.effects)
    const had = readDone(s)
    const seeds = readPouch(s, 'key').find((i) => i.id === 'Obj_KorokNuts')?.count ?? 0
    const changed = markDone(s, markable)
    expect(changed).toBe(markable.filter((t) => !had.has(t.id)).length)
    expect(markDone(s, markable)).toBe(0)
    const again = SaveFile.parse(s.bytes)
    expect(again.bytes.length).toBe(size)
    const done = readDone(again)
    expect(markable.every((t) => done.has(t.id))).toBe(true)
    expect(readPouch(again, 'key').find((i) => i.id === 'Obj_KorokNuts')!.count).toBe(Math.min(999, seeds + (800 - 12) + 2 * 97))
    expect(mapPercent(again).done).toBeGreaterThan(2000)
  })

  it('knows started quests', () => {
    const s = user()
    const started = [...readStarted(s)].filter((id) => id.startsWith('quest:'))
    expect(started.length).toBeGreaterThan(3)
    for (const id of started) {
      const q = questStep(s, id)!
      expect(q.step).toBeGreaterThan(0)
      expect(q.step).toBeLessThanOrEqual(q.steps)
    }
  })

  it('changes limits inside the allowed range only', () => {
    const s = user()
    setMaxLife(s, 9999)
    setMaxStamina(s, 1290)
    setSlots(s, 'weapons', 99)
    expect(readPlayer(s)).toMatchObject({ maxLife: 160, maxStamina: 1200, slots: { weapons: 20 } })
  })

  it('places all 300 pins at most', () => {
    const s = user()
    const { free } = pinBudget(s)
    const spots = targetsOf('koroks').map((t) => ({ x: t.x!, z: t.z!, layer: t.layer! }))
    expect(placePins(s, spots, 'Leaf')).toBe(free)
    expect(pinBudget(s).free).toBe(0)
  })
})
