// Builds src/data/*.json and public/items/*.webp from community research. See docs/research/data-sources.md.
//
// Usage: node scripts/build-data.mjs <sources dir> [--no-icons]
//   <sources dir> holds checkouts named: marc (marcrobledo/savegame-editors, MIT),
//   radar (zeldamods/radar-totk, BSD-2) and quests/sync.json (neimex23/HyruleSync quest-data.json, MIT).
//
// The sources are JavaScript files; they are parsed as text, never executed.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const src = process.argv[2]
if (!src) throw new Error('Usage: node scripts/build-data.mjs <sources dir>')
const M = join(src, 'marc', 'zelda-totk')
const text = (p) => readFile(p, 'utf8')
const json = async (p) => JSON.parse(await text(p))
const out = (name, data) => writeFile(join('src/data', name), JSON.stringify(data) + '\n')

// ---- murmur3 (the game's key hash) ---------------------------------------------------------------
const rotl = (x, n) => (x << n) | (x >>> (32 - n))
function hash(s) {
  const d = Buffer.from(s)
  let h = 0
  let i = 0
  const mix = (k) => Math.imul(rotl(Math.imul(k, 0xcc9e2d51), 15), 0x1b873593)
  for (; i + 4 <= d.length; i += 4) h = (Math.imul(rotl(h ^ mix(d.readInt32LE(i)), 13), 5) + 0xe6546b64) | 0
  if (i < d.length) {
    let k = 0
    for (let j = d.length - 1; j >= i; j--) k = (k << 8) | d[j]
    h ^= mix(k)
  }
  h ^= d.length
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

// ---- text parsing helpers --------------------------------------------------------------------------
const completism = await text(join(M, 'zelda-totk.completism.js'))
const coordinates = await text(join(M, 'zelda-totk.coordinates.js'))
const locale = await text(join(M, 'locale/zelda-totk.locale.en.js'))
const equipment = await text(join(M, 'zelda-totk.class.equipment.js'))
const armor = await text(join(M, 'zelda-totk.class.armor.js'))
const item = await text(join(M, 'zelda-totk.class.item.js'))

/** The body of `KEY:[ ... ]` (first match outside a comment line). */
function block(source, key, open = '[', close = ']') {
  const m = new RegExp(`^[ \\t]*'?${key.replace('.', '\\.')}'?[ \\t]*[:=][ \\t]*\\${open}`, 'm').exec(source)
  if (!m) throw new Error(`No block ${key}`)
  let i = m.index + m[0].length
  const start = i
  for (let depth = 1; depth; i++) {
    if (source.startsWith('//', i)) i = source.indexOf('\n', i)
    else if (source.startsWith('/*', i)) i = source.indexOf('*/', i) + 1
    else if (source[i] === "'") i = source.indexOf("'", i + 1)
    else if (source[i] === open) depth++
    else if (source[i] === close) depth--
  }
  return source.slice(start, i - 1)
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
/** Save flags: numbers, hash('…') calls, or '0x…' 64-bit ids. */
const flags = (key) =>
  [...strip(block(completism, key)).matchAll(/hash\('([^']+)'\)|'(0x[0-9a-f]+|\d{10,})'|(0x[0-9a-f]+)/gi)].map((m) =>
    m[1] ? hash(m[1]) : m[2] ? BigInt(m[2]).toString(16).padStart(16, '0') : Number(m[3]),
  )
/** Trailing "// …" comment of each entry, in order. */
const notes = (body, entry) => body.split('\n').filter((l) => entry.test(l)).map((l) => (l.split('//')[1] ?? '').trim())
const sum = (s) => s.replace(/\s/g, '').split(/(?=[+-])/).reduce((a, n) => a + Number(n), 0)
/** [x, y, z, layer]; layer 0 = Depths, 1 = Surface, 2 = Sky. "+ LAYER_FIX" marks low sky islands. */
const coords = (key) =>
  [...strip(block(coordinates, key)).matchAll(/\[\s*([-+\d. ]+),([-+\d. ]+)(\+ *LAYER_FIX)?\s*,([-+\d. ]+)\]/g)].map((m) => {
    const [x, y, z] = [m[1], m[2], m[4]].map(sum)
    return [x, y, z, layerOf(y, !!m[3])]
  })
const layerOf = (y, sky = false) => (sky || y > 750 ? 2 : y < -110 ? 0 : 1) // the deepest surface places are at about -105
const coordNotes = (key) => notes(block(coordinates, key), /^\s*\[/)
const strings = (body) => [...strip(body).matchAll(/'([^']+)'/g)].map((m) => m[1])
const numbers = (body) => Object.fromEntries([...strip(body).matchAll(/'?(\w+)'?\s*:\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]))

const itemName = Object.fromEntries([...locale.matchAll(/^\s*'?([\w]+)'?\s*:\s*'((?:\\.|[^'\\])*)'/gm)].map((m) => [m[1], m[2].replace(/\\(.)/g, '$1')]))
const names = await json(join(src, 'radar/names.json'))
const dungeon = await json(join(src, 'radar/Dungeon.json'))
const pct = await json(join(src, 'radar/map_pct.json'))

// ---- regions: the 15 Skyview Tower areas -----------------------------------------------------------
const beco = await readFile(join(src, 'radar/tools/MapTower.beco')) // the copy in content/ecosystem is BotW's
if (beco.readUInt32LE(0) !== 0x00112233) throw new Error('Not a beco file')
const rows = beco.readUInt32LE(4)
const divisor = beco.readUInt32LE(8)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
function area(x, z) {
  const px = clamp(x, -5000, 4999) + 5000 + 0.5
  const row = clamp(Math.trunc((clamp(z, -4000, 4000) + 4000 + 0.5) / divisor), 0, rows - 1)
  const at = (r) => (r === rows ? beco.length : 16 + rows * 4 + beco.readUInt32LE(16 + r * 4) * 2)
  let len = 0
  for (let o = at(row); o < at(row + 1); o += 4) {
    len += beco.readUInt16LE(o + 2)
    if (Math.trunc(divisor === 10 ? px / 10 : px) < len) return beco.readUInt16LE(o)
  }
  return null
}
const towers = pct.Towers.map((t) => ({ id: t.name, name: t.ui_name.replace(/ Skyview Tower$/, ''), pos: t.Trans[0], area: area(t.Trans[0][0], t.Trans[0][2]) }))
const areaToTower = new Map(towers.map((t, i) => [t.area, i]))
if (areaToTower.size !== towers.length) throw new Error(`Tower areas are not unique: ${towers.map((t) => t.area)}`)
const region = (x, z) => areaToTower.get(area(x, z)) ?? null

// ---- completion targets ----------------------------------------------------------------------------
const byInstance = new Map()
for (const list of Object.values(pct)) for (const e of list) for (const id of e.InstanceID ?? []) byInstance.set(id, e)
const nearest = (list, p) => list.reduce((best, e) => (Math.hypot(e.pos[0] - p[0], e.pos[2] - p[2]) < Math.hypot(best.pos[0] - p[0], best.pos[2] - p[2]) ? e : best))
const caves = pct.Caves.filter((e) => /^(Cave|Zora)/.test(e.name)).map((e) => ({ id: e.name, name: e.ui_name, pos: e.Trans[0] }))

const groups = []
/** Row: [flag, name, x, y, z, region, layer, ...flags the game also sets]. kind: how "done" is read. bool = flag is 1; clear/open = flag equals hash('Clear'/'Open'); guid = id is in the GUID list. */
function group(id, kind, flagKey, coordKey, name, extra = {}) {
  const f = flags(flagKey)
  const c = coords(coordKey)
  const n = coordNotes(coordKey)
  if (f.length !== c.length) throw new Error(`${id}: ${f.length} flags but ${c.length} positions`)
  const lists = (extra.also ?? []).map(flags)
  for (const l of lists) if (l.length !== f.length) throw new Error(`${id}: companion flags do not line up`)
  groups.push({
    id,
    kind,
    items: f.map((flag, i) => {
      const p = c[i].slice(0, 3).map((v) => Math.round(v * 10) / 10)
      const row = [flag, name(i, n[i] ?? '', c[i]), ...p, region(p[0], p[2]), c[i][3]]
      row.push(...lists.map((l) => l[i]))
      const place = extra.place && /\b(Cave_\w+|Zora\w+|Well_\w+|DeepHole_[\w-]+)/.exec(n[i] ?? '')?.[1]
      if (place) row.push(hash(`IsVisitLocation.${place}`))
      return row
    }).filter((row, i, all) => all.findIndex((r) => r[0] === row[0]) === i), // two names can share one flag
  })
}
const instanceName = (note) => byInstance.get(/^(\d{10,})/.exec(note)?.[1])?.ui_name
const paren = (note) => /\(([^)]+)\)\s*$/.exec(note)?.[1]
const plain = (label) => () => label

group('shrines', 'clear', 'SHRINES_STATUS', 'SHRINES', (i) => dungeon[`Dungeon${String(i).padStart(3, '0')}`], { also: ['SHRINES_FOUND'] })
const lightroots = pct.Shrines.filter((e) => e.name.startsWith('CheckPoint')).map((e) => ({ name: e.ui_name, pos: e.Trans[0] }))
group('lightroots', 'open', 'LIGHTROOTS_STATUS', 'LIGHTROOTS', (_i, _n, p) => nearest(lightroots, p).name, { also: ['LIGHTROOTS_FOUND'] })
group('towers', 'bool', 'TOWERS_ACTIVATED', 'TOWERS', (i) => `${towers[i].name} Skyview Tower`, { also: ['TOWERS_FOUND', 'TOWERS_MAP_REVEALED'] })
group('koroks', 'bool', 'KOROKS_HIDDEN', 'KOROKS_HIDDEN', (_i, note) => {
  const kind = /- (Goal Ring|Flower Trail|Land on Target)/.exec(note)?.[1]
  return kind ? `Korok: ${{ 'Goal Ring': 'race to the ring', 'Flower Trail': 'flower trail', 'Land on Target': 'land on the target' }[kind]}` : 'Hidden Korok'
})
group('friends', 'clear', 'KOROKS_CARRY', 'KOROKS_CARRY', plain('Korok who lost a friend'))
group('caves', 'bool', 'LOCATION_CAVES_VISITED2', 'LOCATION_CAVES', (_i, note, p) => instanceName(note) ?? nearest(caves, p).name, { place: true })
group('bubbuls', 'guid', 'BUBBULS_GUIDS', 'LOCATION_BUBBULS', (_i, note, p) => caves.find((c) => c.id === /\b(Cave_\w+|Zora\w+)/.exec(note)?.[1])?.name ?? nearest(caves, p).name, { also: ['BUBBULS_DEFEATED'] })
group('wells', 'bool', 'LOCATION_WELLS_VISITED2', 'LOCATION_WELLS', (_i, note) => instanceName(note) ?? 'Well', { place: true })
group('chasms', 'bool', 'LOCATION_CHASMS_VISITED2', 'LOCATION_CHASMS', (_i, note) => instanceName(note) ?? 'Chasm', { place: true })
group('locations', 'bool', 'LOCATIONS_VISITED', 'LOCATIONS', (_i, note) => paren(note) ?? note)
group('hinox', 'bool', 'BOSSES_HINOXES_DEFEATED', 'BOSSES_HINOXES', plain('Hinox'))
group('talus', 'bool', 'BOSSES_TALUSES_DEFEATED', 'BOSSES_TALUSES', plain('Talus'))
group('molduga', 'bool', 'BOSSES_MOLDUGAS_DEFEATED', 'BOSSES_MOLDUGAS', plain('Molduga'))
group('flux', 'bool', 'BOSSES_FLUX_CONSTRUCT_DEFEATED', 'BOSSES_FLUX_CONSTRUCT', plain('Flux Construct'))
group('frox', 'bool', 'BOSSES_FROXS_DEFEATED', 'BOSSES_FROXS', plain('Frox'))
group('gleeok', 'bool', 'BOSSES_GLEEOKS_DEFEATED', 'BOSSES_GLEEOKS', plain('Gleeok'))
group('wills', 'guid', 'SAGE_WILLS_FOUND', 'SAGE_WILLS', plain("Sage's Will"))
group('oldmaps', 'bool', 'TREASURE_MAPS_FOUND', 'TREASURE_MAPS', (_i, note) => { const a = /(Armor_\w+)/.exec(note)?.[1]; return a && itemName[a] ? `Old Map (${itemName[a]})` : 'Old Map' })
group('addison', 'guid', 'ADDISON_COMPLETED', 'ADDISON', plain('Addison and a Hudson sign'))
group('schema', 'bool', 'SCHEMATICS_STONE_FOUND', 'SCHEMATICS_STONE', (_i, note) => note.replace(/ *\(Schema stone\).*/, '') || 'Schema Stone')
group('yiga', 'bool', 'SCHEMATICS_YIGA_FOUND', 'SCHEMATICS_YIGA', (_i, note) => note.replace('Flamethower', 'Flamethrower') || 'Yiga Schematic')
const tears = pct['Dragon Tears']
groups.push({ id: 'tears', kind: 'bool', items: tears.map((t, i) => { const p = t.Trans[0].map((v) => Math.round(v * 10) / 10); return [hash(t.flag), `Dragon's Tear ${i + 1}`, ...p, region(p[0], p[2]), layerOf(p[1])] }) })
// Lightroots and Schema Stones exist only in the Depths, even where the listed height says otherwise.
for (const g of groups) if (g.id === 'lightroots' || g.id === 'schema') for (const r of g.items) r[6] = 0
// Some places are listed without a usable height (0, or 11000). Take it from the places around them.
const everyRow = groups.flatMap((g) => g.items)
const usable = (r) => r[3] !== 0 && r[3] < 5000
for (const r of everyRow) {
  if (usable(r)) continue
  const close = everyRow.filter((o) => usable(o) && o[6] === r[6]).map((o) => [Math.hypot(o[2] - r[2], o[4] - r[4]) + 1, o[3]]).sort((a, b) => a[0] - b[0]).slice(0, 4)
  r[3] = Math.round((close.reduce((a, [d, y]) => a + y / d, 0) / close.reduce((a, [d]) => a + 1 / d, 0)) * 10) / 10
}
await out('targets.json', { regions: towers.map((t) => t.name), groups })

// ---- quests ------------------------------------------------------------------------------------------
const quests = (await json(join(src, 'quests/sync.json'))).quests
for (const q of quests) if (hash(`Step_${q.id}`) !== q.hash || q.steps.at(-1) !== 'Complete') throw new Error(`Quest ${q.id} does not match its flag`)
/** Quests that point at a shrine share its layer (a few sky shrines hang lower than Hebra's peaks). */
const shrineLayer = (p) => groups[0].items.find((r) => Math.hypot(r[2] - p[0], r[4] - p[2]) < 60 && Math.abs(r[3] - p[1]) < 60)?.[6]
await out('quests.json', quests.map((q) => {
  const p = q.position && [q.position.x, q.position.y, q.position.z].map((v) => Math.round(v * 10) / 10)
  return { flag: q.hash, type: q.type, name: q.name, giver: q.giver === '-' ? '' : q.giver, place: q.location === '-' ? '' : q.location, steps: q.steps.slice(1, -1).length, stepHashes: q.steps.map(hash), pos: p && [...p, shrineLayer(p) ?? layerOf(p[1])], region: p ? region(p[0], p[2]) : null }
}))

// ---- compendium ----------------------------------------------------------------------------------------
const pictureFlags = new Map(Object.entries(names).map(([actor, name]) => [hash(`PictureBookData.${actor}.State`), { actor, name }]))
const kindOf = (a) => (/^Enemy/.test(a) ? 'Monsters' : /^(Weapon)/.test(a) ? 'Equipment' : /^(Animal|Assassin_Animal)/.test(a) ? 'Creatures' : /^Item/.test(a) ? 'Materials' : /Horse|Donkey|Nushi/.test(a) ? 'Creatures' : 'Treasures and other')
await out('compendium.json', flags('COMPENDIUM_STATUS').map((f) => {
  const e = pictureFlags.get(f)
  if (!e) throw new Error(`Unknown compendium entry ${f.toString(16)}`)
  return [f, e.name, kindOf(e.actor)]
}))

// ---- in-game map percentage ------------------------------------------------------------------------------
const pctItems = []
for (const [kind, list] of Object.entries(pct))
  for (const e of list) {
    const p = Array.isArray(e.Trans[0]) ? e.Trans[0] : null
    const conds = e.flag.split('&&').map((c) => c.trim().replace(/^\(|\)$/g, '')).map((c) => [/^\d+$/.test(c) ? Number(c) : hash(c), c.startsWith('KorokCarryProgress') ? 1 : 0])
    pctItems.push([kind, conds, e.ui_name, p ? p.map(Math.round) : null])
  }
await out('map-percent.json', pctItems)

// ---- place names (for the save list) -----------------------------------------------------------------------
const markers = await json(join(src, 'radar/LocationMarker.json'))
await out('place-names.json', { ...markers, ...Object.fromEntries(Object.entries(dungeon).filter(([k]) => !k.endsWith('_master'))) })

// ---- items ---------------------------------------------------------------------------------------------------
const equipAvail = block(equipment, 'Equipment.AVAILABILITY', '{', '}')
const itemAvail = block(item, 'Item.AVAILABILITY', '{', '}')
const list = (body, key) => strings(block(body, key)).filter((v, i, a) => a.indexOf(v) === i)
const cats = {
  weapons: list(equipAvail, 'weapons'),
  bows: list(equipAvail, 'bows'),
  shields: list(equipAvail, 'shields'),
  armors: strings(block(armor, 'Armor.AVAILABILITY')),
  ...Object.fromEntries(['arrows', 'materials', 'food', 'devices', 'key'].map((k) => [k, list(itemAvail, k)])),
}
const infoBody = armor.slice(armor.indexOf('Armor.INFO='))
const upgrades = [...strip(infoBody).matchAll(/\[('\d+'(?:\s*,\s*'\d+'){4})\]/g)].map((m) => strings(m[1]))
const dyeStart = strip(infoBody).lastIndexOf('[')
const dyeable = strings(strip(infoBody).slice(dyeStart))
const tiers = {}
for (const id of cats.armors) {
  const n = id.replace(/\D/g, '')
  const set = upgrades.find((u) => u.includes(n))
  if (set) tiers[id] = [set.indexOf(n), ...set.map((x) => id.replace(/\d+/, x))]
}
const capsule = { SpObj_LiftableWaterPump_Capsule_A_01: 'SpObj_WaterPump_A_01', SpObj_FastWheel_Capsule_B_01: 'SpObj_SwitchWheel_B_01', SpObj_CookSet_Capsule_A_01: 'SpObj_CookSetOnFire_A_01' }
const all = Object.fromEntries(Object.entries(cats).map(([c, ids]) => [c, ids.map((id) => [id, itemName[id] ?? names[id] ?? id])]))
await out('items.json', {
  categories: all,
  durability: numbers(block(equipment, 'Equipment.DEFAULT_DURABILITY', '{', '}')),
  fuseDurability: numbers(block(equipment, 'Equipment.FUSE_DURABILITY', '{', '}')),
  pristine: Object.fromEntries([...strip(block(equipment, 'Equipment.WEAPONS_DECAYED_TO_PRISTINE', '{', '}')).matchAll(/'(\w+)'\s*:\s*'(\w+)'/g)].map((m) => [m[1], m[2]])),
  tiers,
  dyeable: cats.armors.filter((id) => dyeable.includes((tiers[id]?.[1] ?? id).replace(/\D/g, ''))),
  countable: strings(block(item, 'Item.KEY_COUNTABLE')),
  fusables: [
    ...strings(block(equipment, 'Equipment.KNOWN_FUSABLE_MATERIALS')).map((id) => [id, 'Material', itemName[id] ?? names[id] ?? id]),
    ...cats.devices.map((id) => [capsule[id] ?? id.replace('_Capsule', ''), 'Zonai device', itemName[id] ?? id, id]),
    ...strings(block(equipment, 'Equipment.KNOWN_FUSABLE_OBJECTS')).map((id) => [id, 'Object', itemName[id] ?? names[id] ?? id]),
  ],
})

for (const g of groups) console.log(g.id.padEnd(11), String(g.items.length).padStart(4), g.items[0].slice(1, 6).join(' | '))
console.log('no region:', groups.flatMap((g) => g.items).filter((i) => i[5] === null).length, '· quests', quests.length, '· map %', pctItems.length)
console.log(Object.entries(all).map(([c, l]) => `${c} ${l.length} (${l.filter(([id, n]) => id === n).length} unnamed)`).join(', '), '· tiers', upgrades.length, '· dyeable', dyeable.length)

// ---- item pictures ---------------------------------------------------------------------------------------------
if (!process.argv.includes('--no-icons')) {
  const { default: sharp } = await import('sharp')
  await mkdir('public/items', { recursive: true })
  let bytes = 0
  let count = 0
  for (const cat of [...Object.keys(cats), 'horses']) {
    const dir = join(M, 'assets/item_icons', cat)
    const files = (await readdir(dir)).filter((f) => f.endsWith('.png'))
    await Promise.all(files.map(async (f) => {
      const buf = await sharp(join(dir, f)).resize(112, 112, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, effort: 5 }).toBuffer()
      bytes += buf.length
      count++
      await writeFile(join('public/items', f.replace('.png', '.webp')), buf)
    }))
  }
  console.log(`icons ${count}, ${(bytes / 2 ** 20).toFixed(1)} MB`)
}
