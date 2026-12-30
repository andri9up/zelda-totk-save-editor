import type { SaveFile } from './savefile'
import { hash } from './hash'
import { addItem } from './pouch'
import type { Layer } from './player'
import targetData from '../../data/targets.json'
import questData from '../../data/quests.json'
import compendiumData from '../../data/compendium.json'
import mapPercentData from '../../data/map-percent.json'
import type { IconName } from '../../ui/Icon'
import type { PinIcon } from './pins'

export type CategoryId =
  | 'shrines' | 'lightroots' | 'towers' | 'locations' | 'caves' | 'wells' | 'chasms'
  | 'koroks' | 'friends' | 'bubbuls' | 'wills' | 'tears' | 'oldmaps' | 'schema' | 'yiga' | 'addison'
  | 'hinox' | 'talus' | 'molduga' | 'flux' | 'frox' | 'gleeok'
  | 'mainQuests' | 'adventures' | 'shrineQuests' | 'sideQuests' | 'compendium'

export type ChapterId = 'explore' | 'collect' | 'bosses' | 'quests'
export const CHAPTERS: { id: ChapterId; label: string }[] = [
  { id: 'explore', label: 'Exploration' },
  { id: 'collect', label: 'Collection' },
  { id: 'bosses', label: 'Overworld bosses' },
  { id: 'quests', label: 'Quests and records' },
]

export interface CategoryInfo {
  id: CategoryId
  chapter: ChapterId
  label: string
  one: string
  many: string
  icon: IconName
  /** Icon used when these are pinned on the in-game map. */
  pin: PinIcon | null
  blurb: string
  /** What "mark as done" changes, or null when the editor only guides. */
  effects: string[] | null
  /** Why it cannot be marked. */
  guide?: string
}

const QUEST_GUIDE = 'A quest changes many story flags at once, so finish it in the game. The editor shows the step you are on.'
const defeat = (what: string) => [`Marks each ${what} as defeated once. It still comes back with the Blood Moon.`]
const cat = (id: CategoryId, chapter: ChapterId, label: string, one: string, many: string, icon: IconName, pin: PinIcon | null, blurb: string, effects: string[] | null, guide?: string): CategoryInfo => ({ id, chapter, label, one, many, icon, pin, blurb, effects, guide })

export const CATEGORIES: CategoryInfo[] = [
  cat('shrines', 'explore', 'Shrines', 'shrine', 'shrines', 'shrine', 'Rhombus', 'All 152 shrines, on the surface and in the sky.', ['Marks each shrine as found and finished.', 'Gives one Light of Blessing per shrine.']),
  cat('lightroots', 'explore', 'Lightroots', 'lightroot', 'lightroots', 'lightroot', 'Star', 'Each lightroot sits right under a shrine and lights up part of the Depths.', ['Marks each lightroot as found and activated.', 'The Depths around it show on the map.']),
  cat('towers', 'explore', 'Skyview Towers', 'tower', 'towers', 'tower', 'Star', 'Fifteen towers. Each one maps its region and the sky above.', null, 'Several towers belong to quests, so launch from them in the game.'),
  cat('locations', 'explore', 'Named places', 'place', 'places', 'pin', 'Star', 'Towns, ruins, peaks and sky islands that show their name on the map.', ['Marks each place as discovered.']),
  cat('caves', 'explore', 'Caves', 'cave entrance', 'cave entrances', 'cave', 'Pot', 'Every cave entrance the map can show.', ['Marks each cave as discovered. Its Bubbulfrog is a separate entry.']),
  cat('wells', 'explore', 'Wells', 'well', 'wells', 'well', 'Pot', 'All 58 wells, for Fera in Lookout Landing.', ['Marks each well as discovered.']),
  cat('chasms', 'explore', 'Chasms', 'chasm', 'chasms', 'chasm', 'Skull', 'The ways down into the Depths.', ['Marks each chasm as discovered.']),

  cat('koroks', 'collect', 'Hidden Koroks', 'hidden Korok', 'hidden Koroks', 'leaf', 'Leaf', 'Koroks that hide behind a small puzzle. One seed each.', ['Marks each Korok as found.', 'Gives one Korok Seed per Korok.']),
  cat('friends', 'collect', 'Lost Koroks', 'lost Korok', 'lost Koroks', 'friends', 'Leaf', 'Koroks with a big backpack who need a lift to their friend. Two seeds each.', ['Marks each pair as reunited.', 'Gives two Korok Seeds per pair.']),
  cat('bubbuls', 'collect', 'Bubbulfrogs', 'Bubbulfrog', 'Bubbulfrogs', 'gem', 'Pot', 'One glowing frog per cave. Koltin trades the gems.', ['Marks each Bubbulfrog as defeated.', 'Gives one Bubbul Gem each.']),
  cat('wills', 'collect', "Sage's Wills", "Sage's Will", "Sage's Wills", 'sage', 'TreasureBox', 'Chests on sky islands that make the Sage avatars stronger.', ["Marks each chest as opened.", "Gives one Sage's Will each."]),
  cat('tears', 'collect', "Dragon's Tears", "Dragon's Tear", "Dragon's Tears", 'tear', 'Star', 'Memories inside the geoglyphs. The last one opens after the others.', null, 'Each tear plays a story scene, so collect them in the game.'),
  cat('oldmaps', 'collect', 'Old Maps', 'Old Map', 'Old Maps', 'scroll', 'TreasureBox', 'Sky chests that mark a treasure in the Depths.', ['Marks each chest as opened.', 'Gives one Old Map each.']),
  cat('schema', 'collect', 'Schema Stones', 'Schema Stone', 'Schema Stones', 'schema', 'Rhombus', 'Autobuild plans in the Depths.', ['Marks each stone as found.', 'Gives one Schema Stone each.']),
  cat('yiga', 'collect', 'Yiga Schematics', 'Yiga Schematic', 'Yiga Schematics', 'schema', 'Sword', 'Autobuild plans held in Yiga hideouts in the Depths.', ['Marks each schematic as found.', 'Gives one Yiga Schematic each.']),
  cat('addison', 'collect', 'Addison signs', 'Addison sign', 'Addison signs', 'sign', 'Human', 'Prop up the sign with Ultrahand and Addison pays you.', ['Marks each sign as finished. The small reward is not added.']),

  cat('hinox', 'bosses', 'Hinox', 'Hinox', 'Hinox', 'skull', 'Skull', 'Defeat each one once for the monster medal.', defeat('Hinox')),
  cat('talus', 'bosses', 'Talus', 'Talus', 'Taluses', 'skull', 'Skull', 'Stone, igneo, frost and battle Taluses.', defeat('Talus')),
  cat('molduga', 'bosses', 'Molduga', 'Molduga', 'Moldugas', 'skull', 'Skull', 'Four live under the sand of the Gerudo Desert.', defeat('Molduga')),
  cat('flux', 'bosses', 'Flux Constructs', 'Flux Construct', 'Flux Constructs', 'skull', 'Skull', 'Guardians made of Zonai blocks.', defeat('Flux Construct')),
  cat('frox', 'bosses', 'Frox', 'Frox', 'Froxes', 'skull', 'Skull', 'They wait in the Depths.', defeat('Frox')),
  cat('gleeok', 'bosses', 'Gleeok', 'Gleeok', 'Gleeoks', 'skull', 'Skull', 'Three heads: fire, ice or lightning.', defeat('Gleeok')),

  cat('mainQuests', 'quests', 'Main Quests', 'Main Quest', 'Main Quests', 'crown', 'Star', 'The story of Tears of the Kingdom.', null, QUEST_GUIDE),
  cat('adventures', 'quests', 'Side Adventures', 'Side Adventure', 'Side Adventures', 'flag', 'Star', 'The larger side stories.', null, QUEST_GUIDE),
  cat('shrineQuests', 'quests', 'Shrine Quests', 'Shrine Quest', 'Shrine Quests', 'shrine', 'Rhombus', 'Quests that open a hidden shrine.', null, QUEST_GUIDE),
  cat('sideQuests', 'quests', 'Side Quests', 'Side Quest', 'Side Quests', 'flag', 'Human', 'Small favours all over Hyrule.', null, QUEST_GUIDE),
  cat('compendium', 'quests', 'Hyrule Compendium', 'entry', 'entries', 'camera', null, 'Pictures of creatures, monsters, materials, equipment and treasure.', ['Registers each entry the way buying it from Robbie does, with the stock picture.']),
]
const INFO = new Map(CATEGORIES.map((c) => [c.id, c]))
export const categoryInfo = (id: CategoryId) => INFO.get(id)!

export interface Target {
  /** Stable id: "<category>:<flag or object id>". Also used for tracking by hand. */
  id: string
  category: CategoryId
  name: string
  /** Quest giver and place, compendium section. */
  detail?: string
  region: string | null
  x?: number
  y?: number
  z?: number
  layer?: Layer
}
export type Placed = Target & { x: number; y: number; z: number; layer: Layer }
export const isPlaced = (t: Target): t is Placed => t.x !== undefined

type Kind = 'bool' | 'clear' | 'open' | 'guid'
interface Rule {
  kind: Kind | 'quest' | 'picture'
  flag: number
  guid?: string
  also: number[]
  steps?: number[]
}

export const REGIONS: string[] = targetData.regions
export const TARGETS: Target[] = []
const RULES = new Map<string, Rule>()

for (const g of targetData.groups as { id: CategoryId; kind: Kind; items: (string | number | null)[][] }[]) {
  for (const [flag, name, x, y, z, region, layer, ...also] of g.items) {
    const id = `${g.id}:${typeof flag === 'number' ? flag.toString(16).padStart(8, '0') : flag}`
    TARGETS.push({ id, category: g.id, name: name as string, region: region === null ? null : REGIONS[region as number], x: x as number, y: y as number, z: z as number, layer: layer as Layer })
    RULES.set(id, { kind: g.kind, flag: typeof flag === 'number' ? flag : 0, guid: typeof flag === 'string' ? flag : undefined, also: also as number[] })
  }
}

const QUEST_CATEGORY: Record<string, CategoryId> = { main: 'mainQuests', adventure: 'adventures', shrine: 'shrineQuests', side: 'sideQuests' }
interface QuestRow { flag: number; type: string; name: string; giver: string; place: string; steps: number; stepHashes: number[]; pos: number[] | null; region: number | null }
for (const q of questData as QuestRow[]) {
  const id = `quest:${q.flag.toString(16).padStart(8, '0')}`
  const at = q.pos ? { x: q.pos[0], y: q.pos[1], z: q.pos[2], layer: q.pos[3] as Layer } : {}
  TARGETS.push({ id, category: QUEST_CATEGORY[q.type], name: q.name, detail: [q.giver && `From ${q.giver}`, q.place].filter(Boolean).join(', '), region: q.region === null ? null : REGIONS[q.region], ...at })
  RULES.set(id, { kind: 'quest', flag: q.flag, also: [], steps: q.stepHashes })
}
for (const [flag, name, section] of compendiumData as [number, string, string][]) {
  const id = `compendium:${flag.toString(16).padStart(8, '0')}`
  TARGETS.push({ id, category: 'compendium', name, detail: section, region: null })
  RULES.set(id, { kind: 'picture', flag, also: [] })
}

export const TARGET_BY_ID = new Map(TARGETS.map((t) => [t.id, t]))
export const PLACED: Placed[] = TARGETS.filter(isPlaced)
const BY_CATEGORY = new Map(CATEGORIES.map((c) => [c.id, TARGETS.filter((t) => t.category === c.id)]))
export const targetsOf = (id: CategoryId): Target[] => BY_CATEGORY.get(id)!

const CLEAR = hash('Clear')
const OPEN = hash('Open')
const COMPLETE = hash('Complete')
const NOT_READY = hash('NotReady')
const UNOPENED = hash('Unopened')
const BOUGHT = hash('Buy')

function isDone(sf: SaveFile, r: Rule): boolean {
  if (r.kind === 'guid') return sf.hasGuid(r.guid!)
  if (!sf.has(r.flag)) return false
  switch (r.kind) {
    case 'bool':
      return sf.getBool(r.flag)
    case 'clear':
      return sf.getUint(r.flag) === CLEAR
    case 'open':
      return sf.getUint(r.flag) === OPEN
    case 'quest':
      return sf.getUint(r.flag) === COMPLETE
    case 'picture':
      return sf.getUint(r.flag) !== UNOPENED
  }
}

/** Ids of everything this save has finished. */
export function readDone(sf: SaveFile): Set<string> {
  const out = new Set<string>()
  for (const [id, r] of RULES) if (isDone(sf, r)) out.add(id)
  return out
}

/** Found but not finished: a shrine on the map, a quest in the log. */
export function readStarted(sf: SaveFile): Set<string> {
  const out = new Set<string>()
  for (const [id, r] of RULES) {
    if (isDone(sf, r)) continue
    if (r.kind === 'quest') {
      if (sf.has(r.flag) && sf.getUint(r.flag) !== NOT_READY && questStep(sf, id)!.step > 0) out.add(id)
    } else if ((r.kind === 'clear' || r.kind === 'open' || id.startsWith('towers:')) && r.also[0] && sf.has(r.also[0]) && sf.getBool(r.also[0])) out.add(id)
  }
  return out
}

/** Step the quest is on (0 = not started) out of its real steps. */
export function questStep(sf: SaveFile, id: string): { step: number; steps: number } | null {
  const r = RULES.get(id)
  if (!r?.steps || !sf.has(r.flag)) return null
  const steps = r.steps.length - 2
  return { step: Math.max(0, Math.min(steps, r.steps.indexOf(sf.getUint(r.flag)))), steps }
}

// ---- marking as done --------------------------------------------------------------------------------

const REWARD: Partial<Record<CategoryId, [item: string, each: number]>> = {
  shrines: ['Obj_DungeonClearSeal', 1],
  koroks: ['Obj_KorokNuts', 1],
  friends: ['Obj_KorokNuts', 2],
  bubbuls: ['CaveMasterMedal', 1],
  wills: ['Obj_SageWill', 1],
  oldmaps: ['Obj_TreasureMap_00', 1],
  schema: ['Obj_AutoBuilderDraft_00', 1],
  yiga: ['Obj_AutoBuilderDraftAssassin_00', 1],
}

export const canMark = (id: CategoryId) => categoryInfo(id).effects !== null

/** Marks targets as finished and hands out what the game would have given. Returns how many changed. */
export function markDone(sf: SaveFile, targets: Target[]): number {
  const guids: string[] = []
  const rewards = new Map<string, number>()
  let n = 0
  for (const t of targets) {
    const r = RULES.get(t.id)
    if (!r || !canMark(t.category) || isDone(sf, r)) continue
    if (r.kind !== 'guid' && !sf.has(r.flag)) continue
    if (r.kind === 'guid') guids.push(r.guid!)
    else if (r.kind === 'bool') sf.setBool(r.flag, true)
    else if (r.kind === 'clear') sf.setUint(r.flag, CLEAR)
    else if (r.kind === 'open') sf.setUint(r.flag, OPEN)
    else if (r.kind === 'picture') sf.setUint(r.flag, BOUGHT)
    else continue
    for (const f of r.also) if (sf.has(f)) sf.setBool(f, true)
    const reward = REWARD[t.category]
    if (reward) rewards.set(reward[0], (rewards.get(reward[0]) ?? 0) + reward[1])
    n++
  }
  if (guids.length) sf.addGuids(guids)
  for (const [item, count] of rewards) addItem(sf, 'key', item, { count })
  return n
}

// ---- summaries ----------------------------------------------------------------------------------------

export interface Tally {
  done: number
  total: number
}
export function tally(list: Target[], done: ReadonlySet<string>): Tally {
  let n = 0
  for (const t of list) if (done.has(t.id)) n++
  return { done: n, total: list.length }
}

const MAP_ROWS = mapPercentData as unknown as [string, [number, number][], string, number[] | null][]

/**
 * The percentage the game shows on its map. The game counts 2,492 things; a few of their flags are
 * not in every save version, so this is an estimate that can only be a little too low.
 */
export function mapPercent(sf: SaveFile): Tally & { unknown: number } {
  let done = 0
  let unknown = 0
  for (const [, conditions] of MAP_ROWS) {
    if (conditions.some(([f]) => !sf.has(f))) unknown++
    else if (conditions.every(([f, carry]) => (carry ? sf.getUint(f) === CLEAR : sf.getUint(f) !== 0))) done++
  }
  return { done, total: MAP_ROWS.length, unknown }
}

/** Nearest first. With a layer, places on that layer come before the ones you would have to fly or dive to. */
export function sortByDistance<P extends Target>(list: P[], from: { x: number; z: number; layer?: Layer }): P[] {
  const other = (t: Target) => +(from.layer !== undefined && t.layer !== from.layer)
  const d = (t: Target) => (t.x === undefined ? Infinity : Math.hypot(t.x - from.x, t.z! - from.z))
  return list.map((t) => [other(t), d(t), t] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , t]) => t)
}

export const distance = (t: Target, from: { x: number; z: number }) => (t.x === undefined ? null : Math.hypot(t.x - from.x, t.z! - from.z))
/** "225 m away", or "46 m across" for a place on another layer, where the height is not counted. */
export const awayText = (t: Target, from: { x: number; z: number; layer: Layer }) =>
  `${Math.round(distance(t, from) ?? 0).toLocaleString('en-US')} m ${t.layer === from.layer ? 'away' : 'across'}`
export const noun = (id: CategoryId, n: number) => (n === 1 ? categoryInfo(id).one : categoryInfo(id).many)
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`
/** The way the game writes coordinates: east, north, height. */
export const gameCoords = (t: { x: number; y: number; z: number }) => [t.x, -t.z, t.y - 105].map((v) => `${v < 0 ? '−' : ''}${String(Math.abs(Math.round(v))).padStart(4, '0')}`).join(', ')
