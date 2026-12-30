// Downloads the three TOTK map layers served by objmap-totk.zeldamods.org into
// public/map/{sky,surface,depths}/{z}/{x}/{y}.webp. Only images are fetched; no objmap code is used.
//
// Usage: node scripts/build-map-tiles.mjs [--max-zoom 6] [--concurrency 6]
//
// Grid: world X -6000..6000, Z -5000..5000. At zoom z the map is 187.5 * 2^z by 156.25 * 2^z px in
// 256 px tiles, so z6 is 1 px per metre. The server has no zoom 0 or 1; the app starts at 2.
// Files already on disk are skipped, so an interrupted run can be resumed.
import { mkdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const SOURCE = 'https://objmap-totk.zeldamods.org/game_files/map'
const LAYERS = { surface: 'Ground', depths: 'Depths', sky: 'Sky' }
const arg = (n, d) => (process.argv.includes(`--${n}`) ? Number(process.argv[process.argv.indexOf(`--${n}`) + 1]) : d)
const maxZoom = arg('max-zoom', 6)
const concurrency = arg('concurrency', 6)
const out = join(process.cwd(), 'public', 'map')

const jobs = []
for (let z = 2; z <= maxZoom; z++)
  for (const layer of Object.keys(LAYERS))
    for (let x = 0; x < Math.ceil((187.5 * 2 ** z) / 256); x++)
      for (let y = 0; y < Math.ceil((156.25 * 2 ** z) / 256); y++) jobs.push([layer, z, x, y])

const stats = Object.fromEntries(Object.keys(LAYERS).map((l) => [l, { files: 0, bytes: 0, missing: 0 }]))
async function one([layer, z, x, y]) {
  const file = join(out, layer, `${z}`, `${x}`, `${y}.webp`)
  const have = await stat(file).catch(() => null)
  if (have) {
    stats[layer].files++
    stats[layer].bytes += have.size
    return
  }
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${SOURCE}/${LAYERS[layer]}/maptex/${z}/${x}/${y}.webp`, { headers: { 'User-Agent': 'map-tile-fetch/1.0' } })
      if (res.status === 404) return void stats[layer].missing++
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const bytes = Buffer.from(await res.arrayBuffer())
      if (bytes.subarray(8, 12).toString('latin1') !== 'WEBP') throw new Error('not a WebP file')
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, bytes)
      stats[layer].files++
      stats[layer].bytes += bytes.length
      return
    } catch (e) {
      if (attempt >= 4) throw new Error(`${layer} ${z}/${x}/${y}: ${e.message}`)
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt))
    }
  }
}
let next = 0
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < jobs.length) await one(jobs[next++])
  }),
)
for (const [l, s] of Object.entries(stats)) console.log(`${l}: ${s.files} tiles, ${(s.bytes / 2 ** 20).toFixed(1)} MB, ${s.missing} missing`)
