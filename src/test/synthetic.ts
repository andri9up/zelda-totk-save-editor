import { hash } from '../lib/save/hash'
import { T } from '../lib/save/savefile'

type Entry = [type: T, key: string | number, value: number | number[] | string[]]

const isArray = (t: T) => [T.IntArray, T.FloatArray, T.EnumArray, T.Vector2Array, T.String64Array, T.WString16Array].includes(t)

/** Builds a small save with the real file layout: entry table, pointed-to data, sorted id list. */
export function makeSave(entries: Entry[], guids: string[] = []): Uint8Array {
  const byType = new Map<T, Entry[]>()
  for (const e of entries) byType.set(e[0], [...(byType.get(e[0]) ?? []), e])
  // The reader rejects files with an implausibly small table, so pad it like a real one.
  const pad = Array.from({ length: 1000 }, (_, i): Entry => [T.Int, `Filler_${i}`, 0])
  byType.set(T.Int, [...(byType.get(T.Int) ?? []), ...pad])
  const total = [...byType.values()].reduce((n, l) => n + l.length + 1, 0) + 1
  const dataStart = 0x28 + total * 8
  const bytes = new Uint8Array(dataStart + 400_000)
  const v = new DataView(bytes.buffer)
  v.setUint32(0, 0x01020304, true)
  v.setUint32(4, 0x0049e946, true)
  v.setUint32(8, dataStart, true)
  let o = 0x28
  let d = dataStart
  const pair = (a: number, b: number) => {
    v.setUint32(o, a, true)
    v.setUint32(o + 4, b, true)
    o += 8
  }
  for (const [type, list] of [...byType].sort((a, b) => a[0] - b[0])) {
    pair(0, type)
    for (const [, key, value] of list) {
      const k = typeof key === 'number' ? key : hash(key)
      if (!Array.isArray(value)) {
        if (type === T.Float) {
          v.setFloat32(o + 4, value, true)
          v.setUint32(o, k, true)
          o += 8
        } else pair(k, value >>> 0)
        continue
      }
      pair(k, d)
      if (isArray(type)) {
        v.setUint32(d, type === T.Vector2Array ? value.length / 2 : value.length, true)
        d += 4
      }
      for (const x of value) {
        if (typeof x === 'string') {
          if (type === T.WString16Array) {
            for (let i = 0; i < x.length; i++) v.setUint16(d + i * 2, x.charCodeAt(i), true)
            d += 32
          } else {
            bytes.set(new TextEncoder().encode(x), d)
            d += 64
          }
        } else {
          if (type === T.EnumArray) v.setUint32(d, x, true)
          else if (type === T.IntArray) v.setInt32(d, x, true)
          else v.setFloat32(d, x, true)
          d += 4
        }
      }
    }
  }
  pair(0xa3db7114, d)
  guids.map((g) => BigInt(`0x${g}`)).sort((a, b) => (a < b ? -1 : 1)).forEach((g, i) => v.setBigUint64(d + i * 8, g, true))
  return bytes
}

export const fill = <X,>(n: number, x: X): X[] => Array.from({ length: n }, () => x)
