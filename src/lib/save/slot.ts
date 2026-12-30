import { SaveFile } from './savefile'
import { HEARTS, STAMINA, readPlayer } from './player'
import { readDone } from './completion'
import placeNames from '../../data/place-names.json'

const PLACES = placeNames as Record<string, string>

export function placeName(key: string): string {
  if (!key) return 'Unknown place'
  const bare = key.replace(/^MapArea_/, '')
  return PLACES[key] ?? PLACES[bare] ?? bare.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
}

export interface CaptionInfo {
  /** Real-world save time (Unix ms), or null when the caption has none. */
  savedAt: number | null
  /** The same fields read as UTC: some emulators store UTC instead of local time. */
  savedAtUtc: number | null
  isAuto: boolean
  location: string
  /** The screenshot the game took when saving (JPEG). */
  picture: Uint8Array | null
}

const KEY = { year: 0x9811a3f7, month: 0xdfd840d3, day: 0xbd46f485, hour: 0x23f3d75e, minute: 0x27853bf7, second: 0x5ee50bed, auto: 0x25f03caa, place: 0xf74e0e8e, picture: 0x63696a32 }

/** caption.sav: the summary the game shows in its own load menu. Same table layout as progress.sav. */
export function readCaption(bytes: Uint8Array): CaptionInfo {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 0x40 || view.getUint32(0, true) !== 0x01020304) throw new Error('Not a caption file.')
  const end = Math.min(view.getUint32(8, true), bytes.length - 8)
  const table = new Map<number, number>()
  for (let o = 0x28; o + 8 <= end; o += 8) {
    const key = view.getUint32(o, true)
    if (key) table.set(key, view.getUint32(o + 4, true))
  }
  const f = [KEY.year, KEY.month, KEY.day, KEY.hour, KEY.minute, KEY.second].map((k) => table.get(k) ?? 0)
  const dated = f[0] > 2000 && f[0] < 2100 && f[1] >= 1 && f[1] <= 12 && f[2] >= 1 && f[2] <= 31
  const parts = [f[0], f[1] - 1, f[2], f[3], f[4], f[5]] as const

  const placeAt = table.get(KEY.place)
  let location = ''
  if (placeAt && placeAt + 64 <= bytes.length) {
    const raw = bytes.subarray(placeAt, placeAt + 64)
    location = new TextDecoder().decode(raw.subarray(0, Math.max(0, raw.indexOf(0))))
  }

  const picAt = table.get(KEY.picture)
  let picture: Uint8Array | null = null
  if (picAt && picAt + 4 < bytes.length) {
    const size = view.getUint32(picAt, true)
    const jpg = bytes.subarray(picAt + 4, picAt + 4 + size)
    if (jpg.length === size && jpg[0] === 0xff && jpg[1] === 0xd8) picture = jpg.slice()
  }

  return {
    savedAt: dated ? new Date(...parts).getTime() : null,
    savedAtUtc: dated ? Date.UTC(...parts) : null,
    isAuto: (table.get(KEY.auto) ?? 0) !== 0,
    location: placeName(location),
    picture,
  }
}

/** Local or UTC reading, whichever agrees with the file time. Copied files keep the local reading. */
export function pickSaveTime(c: Pick<CaptionInfo, 'savedAt' | 'savedAtUtc'>, fileMtime: number): number | null {
  if (c.savedAt === null || c.savedAtUtc === null) return c.savedAt
  const local = Math.abs(c.savedAt - fileMtime)
  const utc = Math.abs(c.savedAtUtc - fileMtime)
  return utc < local && utc < 36 * 3600_000 ? c.savedAtUtc : c.savedAt
}

export interface SlotStats {
  playTimeSec: number
  hearts: number
  /** In stamina wheels. */
  wheels: number
  rupees: number
  shrines: number
  lightroots: number
  koroks: number
  version: string
  verified: boolean
}

export function readSlotStats(sf: SaveFile): SlotStats {
  const p = readPlayer(sf)
  const done = readDone(sf)
  const count = (prefix: string) => {
    let n = 0
    for (const id of done) if (id.startsWith(prefix)) n++
    return n
  }
  return {
    playTimeSec: p.playTimeSec,
    hearts: p.maxLife / HEARTS.perHeart,
    wheels: p.maxStamina / STAMINA.perWheel,
    rupees: p.rupees,
    shrines: count('shrines:'),
    lightroots: count('lightroots:'),
    koroks: count('koroks:') + 2 * count('friends:'),
    version: sf.version.label,
    verified: sf.version.verified,
  }
}

export function formatPlayTime(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return h ? `${h} h ${String(m).padStart(2, '0')} m` : `${m} min`
}

export function formatRelative(ms: number, now = Date.now()): string {
  const diff = Math.max(0, now - ms) / 1000
  if (diff < 45) return 'just now'
  if (diff < 90) return '1 minute ago'
  const min = Math.round(diff / 60)
  if (min < 60) return `${min} minutes ago`
  const h = Math.round(min / 60)
  if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`
  const d = Math.round(h / 24)
  if (d < 30) return d === 1 ? 'yesterday' : `${d} days ago`
  const mo = Math.round(d / 30)
  if (mo < 12) return mo === 1 ? '1 month ago' : `${mo} months ago`
  const y = Math.round(mo / 12)
  return y === 1 ? '1 year ago' : `${y} years ago`
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
