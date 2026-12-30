import { PLACED, type Placed } from '../lib/save/completion'
import type { Layer } from '../lib/save/player'

/**
 * The cross-section of Hyrule. Every collectible has a real position, so the land can be drawn from
 * them: the height of each ridge is the smoothed height of the places around it. North is at the
 * back, south at the front.
 */

export const X_MIN = -5150
export const X_MAX = 5150
const Z_MIN = -4100
const Z_MAX = 4100
export const SLICES = 13
const COLUMNS = 260

/** Share of the picture each layer gets, from the top, and the heights that fill it. */
interface Band {
  top: number
  bottom: number
  low: number
  high: number
  /** How far the southern edge sits below the northern one, as a share of the picture. */
  tilt: number
}
const BANDS: Record<Layer, Band> = {
  2: { top: 0.05, bottom: 0.36, low: 760, high: 2750, tilt: 0.025 },
  1: { top: 0.385, bottom: 0.6, low: 90, high: 690, tilt: 0.085 },
  0: { top: 0.745, bottom: 0.89, low: -860, high: -260, tilt: 0.07 },
}
export const HORIZON = 0.6
export const CRUST = 0.7

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const north = (z: number) => clamp01((z - Z_MIN) / (Z_MAX - Z_MIN))

/** Position in the picture, both axes 0-1. */
export function project(x: number, y: number, z: number, layer: Layer): [number, number] {
  const b = BANDS[layer]
  const h = clamp01((y - b.low) / (b.high - b.low))
  return [(x - X_MIN) / (X_MAX - X_MIN), b.bottom - h * (b.bottom - b.top) + north(z) * b.tilt]
}

export interface Ridge {
  /** 0 = back (north), 1 = front (south). */
  depth: number
  /** Picture heights (0-1), one per column. */
  line: Float32Array
}

const noise = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453
  return (v - Math.floor(v)) * 2 - 1
}
/** Straight-edged value noise, -1 to 1. */
const crag = (x: number) => {
  const i = Math.floor(x)
  return noise(i) + (noise(i + 1) - noise(i)) * (x - i)
}

function ridges(points: Placed[], layer: Layer, base: number): Ridge[] {
  const RX = 150
  const RZ = 380
  const out: Ridge[] = []
  for (let s = 0; s < SLICES; s++) {
    const depth = s / (SLICES - 1)
    const z = Z_MIN + depth * (Z_MAX - Z_MIN)
    const near = points.filter((p) => Math.abs(p.z - z) < RZ * 2.6)
    const line = new Float32Array(COLUMNS + 1)
    for (let c = 0; c <= COLUMNS; c++) {
      const x = X_MIN + (c / COLUMNS) * (X_MAX - X_MIN)
      let sum = base * 0.09
      let weight = 0.09
      for (const p of near) {
        const dx = (p.x - x) / RX
        if (dx > 3 || dx < -3) continue
        const dz = (p.z - z) / RZ
        // High ground counts more, so summits survive the smoothing.
        const w = Math.exp(-0.5 * (dx * dx + dz * dz)) * (1 + Math.pow(Math.max(0, p.y - base) / 170, 1.6))
        sum += w * p.y
        weight += w
      }
      const height = sum / weight
      // Rock is never smooth: steeper relief the higher the ground, the same shape on every visit.
      const rough = (crag(c * 0.16 + s * 17.3) + crag(c * 0.41 + s * 31.7) * 0.5) * (10 + Math.max(0, height - base) * 0.17)
      line[c] = project(0, height + rough, z, layer)[1]
    }
    out.push({ depth, line })
  }
  return out
}

let cached: { surface: Ridge[]; depths: Ridge[] } | null = null
export function terrain() {
  cached ??= {
    surface: ridges(PLACED.filter((p) => p.layer === 1), 1, 105),
    depths: ridges(PLACED.filter((p) => p.layer === 0), 0, -640),
  }
  return cached
}

export interface Mark {
  target: Placed
  x: number
  y: number
}
let marks: Mark[] | null = null
/** Every collectible in picture coordinates, west to east. */
export function allMarks(): Mark[] {
  marks ??= PLACED.map((target) => {
    const [x, y] = project(target.x, target.y, target.z, target.layer)
    return { target, x, y }
  }).sort((a, b) => a.x - b.x)
  return marks
}

/** How many points of an island's shape form its top edge. */
export const ISLAND_TOP = 6
/** Sky islands: places close to each other share one rock. Points run clockwise from the top left. */
export interface Island {
  near: number
  /** Offsets from (x, y): horizontal in shares of the width, vertical in shares of the height. */
  shape: [number, number][]
}
let isles: Island[] | null = null
export function islands(): Island[] {
  if (isles) return isles
  const left = PLACED.filter((p) => p.layer === 2)
  isles = []
  while (left.length) {
    const group = [left.pop()!]
    for (let i = 0; i < group.length; i++) {
      for (let k = left.length - 1; k >= 0; k--) {
        const a = group[i]
        const b = left[k]
        if (Math.abs(a.x - b.x) < 190 && Math.abs(a.z - b.z) < 260 && Math.abs(a.y - b.y) < 90) group.push(...left.splice(k, 1))
      }
    }
    const xs = group.map((g) => g.x)
    const mid = group.reduce((n, g) => n + g.z, 0) / group.length
    const low = Math.min(...group.map((g) => g.y))
    const seed = xs[0] * 0.013 + mid * 0.007
    const reach = 42 + 46 * (noise(seed) + 1)
    const from = Math.min(...xs) - reach
    const to = Math.max(...xs) + reach * (0.7 + 0.3 * noise(seed + 9))
    const [x0, y0] = project(from, low, mid, 2)
    const [x1] = project(to, low, mid, 2)
    const w = x1 - x0
    // An uneven top: a step up or down somewhere along the way.
    const cut = 0.32 + 0.3 * (noise(seed + 4) * 0.5 + 0.5)
    const step = noise(seed + 6) * 0.0045
    const shape: [number, number][] = [
      [x0, y0 + 0.005],
      [x0 + w * 0.09, y0],
      [x0 + w * cut, y0],
      [x0 + w * (cut + 0.05), y0 + step],
      [x1 - w * 0.12, y0 + step],
      [x1, y0 + 0.007],
    ]
    const steps = 5 + Math.min(9, group.length)
    // The root hangs lowest off to one side, and is as deep as the island is wide.
    const lean = Math.pow(1.9, noise(seed + 2))
    for (let i = steps - 1; i > 0; i--) {
      const t = i / steps
      const belly = Math.pow(Math.sin(Math.PI * Math.pow(t, lean)), 1.4)
      shape.push([x0 + w * (t + noise(seed + i) * 0.035), y0 + 0.008 + belly * (0.012 + Math.min(0.055, w * 0.75)) * (0.72 + 0.4 * noise(seed * 3 + i * 5))])
    }
    isles.push({ near: north(mid), shape })
  }
  return isles.sort((a, b) => a.near - b.near)
}

/** The visible hillside around a lightroot: for each lit slice, its top and bottom edge. */
export interface Glade {
  target: Placed
  x: number
  strips: { from: number; top: number[]; bottom: number[] }[]
}
let glades: Glade[] | null = null
export function litGround(): Glade[] {
  if (glades) return glades
  const { depths } = terrain()
  // The highest line in front of each slice; anything below it is hidden.
  const front = depths.map((_, s) => depths[0].line.map((_v, c) => Math.min(1, ...depths.slice(s + 1).map((r) => r.line[c]))))
  const half = 9
  glades = PLACED.filter((p) => p.category === 'lightroots').map((target) => {
    const at = Math.round(((target.x - X_MIN) / (X_MAX - X_MIN)) * COLUMNS)
    const mid = Math.round(north(target.z) * (SLICES - 1))
    const strips: Glade['strips'] = []
    for (let s = Math.max(0, mid - 1); s <= Math.min(SLICES - 1, mid + 1); s++) {
      const from = Math.max(0, at - half)
      const top: number[] = []
      const bottom: number[] = []
      for (let c = from; c <= Math.min(COLUMNS, at + half); c++) {
        const y = depths[s].line[c]
        const thick = 0.034 * Math.sqrt(Math.max(0, 1 - Math.pow((c - at) / (half + 0.5), 2)))
        top.push(y)
        bottom.push(Math.max(y, Math.min(front[s][c], y + thick)))
      }
      strips.push({ from, top, bottom })
    }
    return { target, x: at / COLUMNS, strips }
  })
  return glades
}
export const columnX = (c: number) => c / COLUMNS
