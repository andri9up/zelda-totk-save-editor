import * as L from 'leaflet'
import { categoryInfo, type CategoryId, type ChapterId, type Placed } from '../lib/save/completion'
import { iconPath } from '../ui/Icon'

export type MarkState = 'missing' | 'started' | 'done'

export const CHAPTER_COLOR: Record<ChapterId, string> = { explore: '#f3cb79', collect: '#a2e59c', bosses: '#ff9c90', quests: '#a5d5f7' }
export const colorOf = (id: CategoryId) => CHAPTER_COLOR[categoryInfo(id).chapter]
const DARK = '#0a2120'

const paths = new Map<CategoryId, Path2D>()
function glyph(id: CategoryId): Path2D {
  let p = paths.get(id)
  if (!p) paths.set(id, (p = new Path2D(iconPath(categoryInfo(id).icon))))
  return p
}

/** Leaflet keeps these to itself, but its canvas renderer is built to be extended this way. */
interface CanvasInternals {
  _renderer: { _ctx: CanvasRenderingContext2D; _drawing: boolean }
  _point: L.Point
  _empty(): boolean
}

/**
 * One place on the map: a dot from far away, a round badge with the category's icon close up.
 * Drawn on one shared canvas, which stays smooth with thousands of them.
 */
export class PlaceMark extends L.CircleMarker {
  state: MarkState = 'missing'
  selected = false
  close = false
  constructor(readonly target: Placed) {
    super([target.z, target.x], { radius: 5, bubblingMouseEvents: false })
  }

  show(state: MarkState, close: boolean, selected: boolean) {
    if (this.state === state && this.close === close && this.selected === selected) return
    this.state = state
    this.close = close
    this.selected = selected
    this.setRadius(selected ? 16 : close ? 12 : state === 'done' ? 3 : 4.5)
  }

  /** Called by Leaflet's canvas renderer in place of its plain circle. */
  _updatePath() {
    const me = this as unknown as CanvasInternals
    if (!me._renderer._drawing || me._empty()) return
    const ctx = me._renderer._ctx
    const { x, y } = me._point
    const color = colorOf(this.target.category)
    const badge = this.close || this.selected
    const r = this.selected ? 14 : badge ? 10.5 : this.state === 'done' ? 2.4 : 3.9
    const done = this.state === 'done'
    ctx.save()
    ctx.globalAlpha = done && !this.selected ? 0.8 : 1
    if (this.selected) {
      ctx.beginPath()
      ctx.arc(x, y, r + 6, 0, Math.PI * 2)
      ctx.lineWidth = 2.5
      ctx.strokeStyle = '#fff6df'
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = done ? DARK : color
    ctx.fill()
    ctx.lineWidth = badge ? 1.75 : 1.25
    ctx.strokeStyle = done ? color : DARK
    ctx.stroke()
    if (badge) {
      const s = (r * 1.28) / 24
      ctx.translate(x - 12 * s, y - 12 * s)
      ctx.scale(s, s)
      ctx.lineWidth = 2.1
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = done ? color : DARK
      ctx.stroke(done ? CHECK() : glyph(this.target.category))
    }
    ctx.restore()
  }
}

let check: Path2D | null = null
const CHECK = () => (check ??= new Path2D(iconPath('check')))
