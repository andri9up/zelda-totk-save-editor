const cache = new Map<string, number>()
const enc = new TextEncoder()

const rotl = (x: number, r: number) => (x << r) | (x >>> (32 - r))

/** MurmurHash3 (x86, 32 bit, seed 0). TOTK names every save entry and enum value this way. */
export function hash(text: string): number {
  const known = cache.get(text)
  if (known !== undefined) return known
  const d = enc.encode(text)
  const tail = d.length & ~3
  let h = 0
  const mix = (k: number) => Math.imul(rotl(Math.imul(k, 0xcc9e2d51), 15), 0x1b873593)
  for (let i = 0; i < tail; i += 4) {
    h ^= mix(d[i] | (d[i + 1] << 8) | (d[i + 2] << 16) | (d[i + 3] << 24))
    h = (Math.imul(rotl(h, 13), 5) + 0xe6546b64) | 0
  }
  let k = 0
  for (let i = d.length - 1; i >= tail; i--) k = (k << 8) | d[i]
  if (d.length > tail) h ^= mix(k)
  h ^= d.length
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h = (h ^ (h >>> 16)) >>> 0
  cache.set(text, h)
  return h
}
