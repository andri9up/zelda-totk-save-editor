import { hash } from './hash'

/**
 * progress.sav of Tears of the Kingdom.
 *
 * Little endian. Header: u32 magic, u32 version, u32 start of the entry data. From 0x28 on there is a
 * table of (u32 key hash, u32 value) pairs, split into sections by pairs whose key is 0 (the value is
 * then the section's type). Small types keep their value in the table; the others keep an offset.
 * The entry `MetaData.SaveTypeHash` closes the table and points to the list of 64-bit object ids
 * (sorted, ended by a zero). Everything this class does not understand is left byte for byte as is.
 */

export class SaveFormatError extends Error {}

const MAGIC = 0x01020304
const TABLE_START = 0x28
const TABLE_END_KEY = 0xa3db7114

/** Section types found in the entry table. */
export const enum T {
  Bool = 0,
  Int = 2,
  IntArray = 3,
  Float = 4,
  FloatArray = 5,
  Enum = 6,
  EnumArray = 7,
  Vector2Array = 9,
  Vector3 = 10,
  String64 = 16,
  String64Array = 17,
  UInt = 20,
  WString16Array = 27,
}

const VERSIONS: Record<number, { label: string; size: number }> = {
  0x0046c3c8: { label: '1.0', size: 2307552 },
  0x0047e0f4: { label: '1.1 or 1.2', size: 2307656 },
  0x0049e946: { label: '1.4', size: 2307856 },
}

export interface SaveVersion {
  label: string
  /** The editor has been checked against real saves of this version. */
  verified: boolean
}

type Key = string | number
const keyHash = (k: Key) => (typeof k === 'number' ? k : hash(k))

interface Layout {
  offsets: Map<number, number>
  types: Map<number, number>
  guidStart: number
  version: SaveVersion
}

const utf8 = new TextDecoder()
const utf16 = new TextDecoder('utf-16le')
const encoder = new TextEncoder()

export class SaveFile {
  readonly bytes: Uint8Array
  private readonly view: DataView
  private readonly layout: Layout
  private guidTotal = -1

  private constructor(bytes: Uint8Array, layout: Layout) {
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    this.layout = layout
  }

  static parse(input: Uint8Array): SaveFile {
    // A private, 4-byte aligned copy: callers keep their buffer, and diffs can compare whole words.
    const bytes = input.slice()
    if (bytes.length < 0x1000) throw new SaveFormatError('This file is too small to be a Tears of the Kingdom save.')
    const view = new DataView(bytes.buffer)
    if (view.getUint32(0, true) !== MAGIC) {
      throw new SaveFormatError('This is not a Tears of the Kingdom progress.sav file.')
    }
    const versionId = view.getUint32(4, true)
    const dataStart = view.getUint32(8, true)
    if (dataStart <= TABLE_START || dataStart > bytes.length) throw new SaveFormatError('The header of this save file is damaged.')

    const offsets = new Map<number, number>()
    const types = new Map<number, number>()
    let type = 0
    let guidStart = 0
    for (let o = TABLE_START; o + 8 <= dataStart; o += 8) {
      const key = view.getUint32(o, true)
      const value = view.getUint32(o + 4, true)
      if (key === TABLE_END_KEY) {
        guidStart = value
        break
      }
      if (key === 0) type = value
      else {
        offsets.set(key, o + 4)
        types.set(key, type)
      }
    }
    if (!guidStart || guidStart >= bytes.length || offsets.size < 1000) {
      throw new SaveFormatError('This save file is damaged or uses a layout this editor does not know.')
    }
    const known = VERSIONS[versionId]
    const version = known
      ? { label: known.label, verified: known.size === bytes.length }
      : { label: `unknown (0x${versionId.toString(16)})`, verified: false }
    return new SaveFile(bytes, { offsets, types, guidStart, version })
  }

  clone(): SaveFile {
    const copy = new SaveFile(this.bytes.slice(), this.layout)
    copy.guidTotal = this.guidTotal
    return copy
  }

  equals(other: SaveFile): boolean {
    return this === other || !diffBytes(other.bytes, this.bytes).length
  }

  get version(): SaveVersion {
    return this.layout.version
  }

  has(key: Key): boolean {
    return this.layout.offsets.has(keyHash(key))
  }

  /** Type of the section an entry lives in, or undefined when the save has no such entry. */
  typeOf(key: Key): number | undefined {
    return this.layout.types.get(keyHash(key))
  }

  private slot(key: Key): number {
    const at = this.layout.offsets.get(keyHash(key))
    if (at === undefined) throw new Error(`This save has no entry "${typeof key === 'number' ? `0x${key.toString(16)}` : key}".`)
    return at
  }

  /** Offset of the data an entry points to. */
  private data(key: Key): number {
    const at = this.view.getUint32(this.slot(key), true)
    if (at < TABLE_START || at + 4 > this.bytes.length) throw new Error('This save points outside of itself; it may be damaged.')
    return at
  }

  // ---- values kept in the table ---------------------------------------------------------------

  getBool(key: Key): boolean {
    return this.view.getUint32(this.slot(key), true) !== 0
  }
  setBool(key: Key, v: boolean) {
    this.view.setUint32(this.slot(key), v ? 1 : 0, true)
  }
  getInt(key: Key): number {
    return this.view.getInt32(this.slot(key), true)
  }
  setInt(key: Key, v: number) {
    this.view.setInt32(this.slot(key), v, true)
  }
  /** Unsigned value; enums read this way give the hash of their name. */
  getUint(key: Key): number {
    return this.view.getUint32(this.slot(key), true)
  }
  setUint(key: Key, v: number) {
    this.view.setUint32(this.slot(key), v >>> 0, true)
  }
  isEnum(key: Key, name: string): boolean {
    return this.getUint(key) === hash(name)
  }
  setEnum(key: Key, name: string) {
    this.setUint(key, hash(name))
  }
  getFloat(key: Key): number {
    return this.view.getFloat32(this.slot(key), true)
  }
  setFloat(key: Key, v: number) {
    this.view.setFloat32(this.slot(key), v, true)
  }

  // ---- values behind an offset ----------------------------------------------------------------

  getVec3(key: Key): [number, number, number] {
    const o = this.data(key)
    return [this.view.getFloat32(o, true), this.view.getFloat32(o + 4, true), this.view.getFloat32(o + 8, true)]
  }

  getString64(key: Key): string {
    return this.readText(this.data(key), 64)
  }

  arrayLength(key: Key): number {
    return this.view.getUint32(this.data(key), true)
  }

  private element(key: Key, i: number, size: number): number {
    const o = this.data(key)
    const n = this.view.getUint32(o, true)
    if (i < 0 || i >= n) throw new RangeError(`Index ${i} is outside of this list (${n}).`)
    return o + 4 + i * size
  }

  getIntAt(key: Key, i: number): number {
    return this.view.getInt32(this.element(key, i, 4), true)
  }
  setIntAt(key: Key, i: number, v: number) {
    this.view.setInt32(this.element(key, i, 4), v, true)
  }
  getUintAt(key: Key, i: number): number {
    return this.view.getUint32(this.element(key, i, 4), true)
  }
  setUintAt(key: Key, i: number, v: number) {
    this.view.setUint32(this.element(key, i, 4), v >>> 0, true)
  }
  getFloatAt(key: Key, i: number): number {
    return this.view.getFloat32(this.element(key, i, 4), true)
  }
  setFloatAt(key: Key, i: number, v: number) {
    this.view.setFloat32(this.element(key, i, 4), v, true)
  }
  getVec2At(key: Key, i: number): [number, number] {
    const o = this.element(key, i, 8)
    return [this.view.getFloat32(o, true), this.view.getFloat32(o + 4, true)]
  }
  setVec2At(key: Key, i: number, x: number, y: number) {
    const o = this.element(key, i, 8)
    this.view.setFloat32(o, x, true)
    this.view.setFloat32(o + 4, y, true)
  }

  private readText(o: number, size: number): string {
    const end = this.bytes.subarray(o, o + size).indexOf(0)
    return utf8.decode(this.bytes.subarray(o, o + (end === -1 ? size : end)))
  }

  getStringAt(key: Key, i: number): string {
    return this.readText(this.element(key, i, 64), 64)
  }
  setStringAt(key: Key, i: number, v: string) {
    const o = this.element(key, i, 64)
    const text = encoder.encode(v)
    if (text.length > 63) throw new Error('This name is too long for the save file.')
    this.bytes.fill(0, o, o + 64)
    this.bytes.set(text, o)
  }

  /** 16 UTF-16 units per element (horse names). */
  getWideStringAt(key: Key, i: number): string {
    const o = this.element(key, i, 32)
    const text = utf16.decode(this.bytes.subarray(o, o + 32))
    const end = text.indexOf('\0')
    return end === -1 ? text : text.slice(0, end)
  }
  setWideStringAt(key: Key, i: number, v: string) {
    if (v.length > 15) throw new Error('This name is too long for the save file.')
    const o = this.element(key, i, 32)
    this.bytes.fill(0, o, o + 32)
    for (let k = 0; k < v.length; k++) this.view.setUint16(o + k * 2, v.charCodeAt(k), true)
  }

  // ---- list of 64-bit object ids ----------------------------------------------------------------

  get guidCount(): number {
    if (this.guidTotal < 0) {
      let n = 0
      for (let o = this.layout.guidStart; o + 8 <= this.bytes.length; o += 8, n++) {
        if (this.view.getUint32(o, true) === 0 && this.view.getUint32(o + 4, true) === 0) break
      }
      this.guidTotal = n
    }
    return this.guidTotal
  }

  private guidAt(i: number): bigint {
    return this.view.getBigUint64(this.layout.guidStart + i * 8, true)
  }

  /** `id` is 16 hex digits. */
  hasGuid(id: string): boolean {
    const want = BigInt(`0x${id}`)
    let lo = 0
    let hi = this.guidCount - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      const v = this.guidAt(mid)
      if (v === want) return true
      if (v < want) lo = mid + 1
      else hi = mid - 1
    }
    return false
  }

  /** Adds ids to the list, keeping it sorted and ended by a zero, the way the game writes it. */
  addGuids(ids: string[]) {
    const all = new Set<bigint>()
    for (let i = 0; i < this.guidCount; i++) all.add(this.guidAt(i))
    const before = all.size
    for (const id of ids) all.add(BigInt(`0x${id}`))
    if (all.size === before) return
    const start = this.layout.guidStart
    if (start + (all.size + 1) * 8 > this.bytes.length) throw new Error('This save has no room for more entries.')
    const sorted = BigUint64Array.from(all).sort()
    sorted.forEach((v, i) => this.view.setBigUint64(start + i * 8, v, true))
    this.view.setBigUint64(start + sorted.length * 8, 0n, true)
    this.guidTotal = sorted.length
  }
}

// ---- small undo records -------------------------------------------------------------------------

/** One changed stretch of the file. A save is 2.3 MB, so undo keeps these instead of whole copies. */
export interface Change {
  at: number
  before: Uint8Array
  after: Uint8Array
}

export function diffBytes(before: Uint8Array, after: Uint8Array): Change[] {
  if (before.length !== after.length) throw new Error('Saves of different sizes cannot be compared.')
  const n = before.length >> 2
  const a = new Uint32Array(before.buffer, before.byteOffset, n)
  const b = new Uint32Array(after.buffer, after.byteOffset, n)
  const out: Change[] = []
  const push = (from: number, to: number) => out.push({ at: from, before: before.slice(from, to), after: after.slice(from, to) })
  let start = -1
  let last = -1
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) continue
    if (start !== -1 && i - last > 16) {
      push(start * 4, last * 4 + 4)
      start = -1
    }
    if (start === -1) start = i
    last = i
  }
  if (start !== -1) push(start * 4, last * 4 + 4)
  for (let i = n * 4; i < before.length; i++) if (before[i] !== after[i]) push(i, i + 1)
  return out
}

export function applyChanges(bytes: Uint8Array, changes: Change[], side: 'before' | 'after'): Uint8Array {
  const out = bytes.slice()
  for (const c of changes) out.set(c[side], c.at)
  return out
}
