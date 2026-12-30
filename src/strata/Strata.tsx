import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { categoryInfo, gameCoords, type CategoryId, type Placed } from '../lib/save/completion'
import { LAYERS } from '../lib/save/player'
import { Icon } from '../ui/Icon'
import { allMarks, columnX, CRUST, HORIZON, ISLAND_TOP, islands, litGround, terrain, project, type Mark } from './terrain'
import './strata.css'

/** Where the layer names sit, from the top: Depths, Surface, Sky. */
const NAME_TOPS = [CRUST + 0.035, HORIZON - 0.035, 0.07] as const
const SWEEP_MS = 2600
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const rgb = (c: number[], alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`

function trace(ctx: CanvasRenderingContext2D, line: Float32Array, w: number, h: number) {
  const n = line.length - 1
  ctx.beginPath()
  ctx.moveTo(0, line[0] * h)
  for (let i = 1; i < n; i++) {
    const x = (i / n) * w
    ctx.lineTo(x, line[i] * h)
  }
  ctx.lineTo(w, line[n] * h)
}

/** Land, sky and rock. Drawn once per size. */
function paintLand(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON * h)
  sky.addColorStop(0, '#0d2d33')
  sky.addColorStop(0.42, '#1b4d4f')
  sky.addColorStop(0.72, '#5d7f69')
  sky.addColorStop(0.92, '#c9a767')
  sky.addColorStop(1, '#dcb978')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  for (const i of islands()) {
    const top = i.shape[1][1] * h
    const fill = ctx.createLinearGradient(0, top, 0, top + 0.07 * h)
    fill.addColorStop(0, rgb(mix([96, 134, 112], [48, 98, 84], i.near)))
    fill.addColorStop(1, rgb(mix([52, 92, 86], [14, 48, 47], i.near)))
    ctx.fillStyle = fill
    ctx.beginPath()
    for (const [x, y] of i.shape) ctx.lineTo(x * w, y * h)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(246,224,168,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const [x, y] of i.shape.slice(0, ISLAND_TOP)) ctx.lineTo(x * w, y * h)
    ctx.stroke()
  }

  const { surface, depths } = terrain()
  for (const r of surface) {
    trace(ctx, r.line, w, h)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fillStyle = rgb(mix([139, 141, 104], [11, 44, 41], Math.pow(r.depth, 0.62)))
    ctx.fill()
    trace(ctx, r.line, w, h)
    ctx.strokeStyle = rgb(mix([236, 208, 146], [92, 158, 136], r.depth), 0.36 - r.depth * 0.14)
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // The crust between the surface and the Depths.
  const rock = ctx.createLinearGradient(0, (HORIZON + 0.075) * h, 0, h)
  rock.addColorStop(0, 'rgba(9,34,33,0)')
  rock.addColorStop(0.1, '#092221')
  rock.addColorStop(0.26, '#1a1320')
  rock.addColorStop(1, '#2a0f20')
  ctx.fillStyle = rock
  ctx.fillRect(0, (HORIZON + 0.075) * h, w, h)
  for (const r of depths) {
    trace(ctx, r.line, w, h)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fillStyle = rgb(mix([58, 25, 45], [19, 9, 17], Math.pow(r.depth, 0.8)))
    ctx.fill()
    trace(ctx, r.line, w, h)
    ctx.strokeStyle = rgb([205, 96, 112], 0.24 - r.depth * 0.12)
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

export interface StrataProps {
  /** Finished ids; null = no save, everything is shown lit. */
  done: ReadonlySet<string> | null
  /** Only these categories stand out. */
  only?: ReadonlySet<CategoryId> | null
  link?: { x: number; y: number; z: number; layer: 0 | 1 | 2 } | null
  onPick?: (t: Placed) => void
  label: string
  className?: string
}

/** Hyrule from the west to the east, all three layers, with every collectible at its real height. */
export function Strata({ done, only, link, onPick, label, className }: StrataProps) {
  const box = useRef<HTMLDivElement>(null)
  const land = useRef<HTMLCanvasElement>(null)
  const lights = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState<Mark | null>(null)
  const marks = useMemo(() => allMarks(), [])
  const swept = useRef(false)

  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!size.w || !size.h) return
    const c = land.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = size.w * dpr
    c.height = size.h * dpr
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    paintLand(ctx, size.w, size.h)
  }, [size])

  useEffect(() => {
    if (!size.w || !size.h) return
    const c = lights.current!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = size.w * dpr
    c.height = size.h * dpr
    const ctx = c.getContext('2d')
    if (!ctx) return
    const { w, h } = size
    const unit = Math.max(0.75, Math.min(1.5, w / 1440))
    // Keep the dots off the layer names on the left.
    const clear = Math.max(...Array.from(box.current!.querySelectorAll<HTMLElement>('.strata-layers li'), (li) => li.offsetLeft + li.offsetWidth)) + 8
    const names = NAME_TOPS
    let raf = 0

    const draw = (front: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      // An active lightroot lights up the ground around it, the way it does in the game.
      for (const g of litGround()) {
        if (g.x > front || (done && !done.has(g.target.id)) || (only && !only.has('lightroots'))) continue
        for (const { from, top, bottom } of g.strips) {
          const side = ctx.createLinearGradient(columnX(from) * w, 0, columnX(from + top.length - 1) * w, 0)
          side.addColorStop(0, 'rgba(196,84,122,0)')
          side.addColorStop(0.5, 'rgba(214,98,130,0.5)')
          side.addColorStop(1, 'rgba(196,84,122,0)')
          ctx.beginPath()
          top.forEach((y, i) => ctx.lineTo(columnX(from + i) * w, y * h))
          for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(columnX(from + i) * w, bottom[i] * h)
          ctx.closePath()
          ctx.fillStyle = side
          ctx.fill()
        }
      }
      for (const pass of [false, true]) {
        for (const m of marks) {
          if (m.x * w < clear && names.some((y) => Math.abs(m.y * h - y * h - 8) < 15)) continue
          const lit = (!done || done.has(m.target.id)) && m.x <= front
          if (lit !== pass) continue
          const chosen = !only || only.has(m.target.category)
          const x = m.x * w
          const y = m.y * h
          if (!chosen) {
            ctx.fillStyle = 'rgba(243,236,216,0.10)'
            ctx.fillRect(x - 0.5, y - 0.5, 1, 1)
            continue
          }
          const r = (only ? 2.7 : m.target.category === 'koroks' ? 1.25 : 1.75) * unit
          ctx.beginPath()
          ctx.arc(x, y, r, 0, Math.PI * 2)
          if (lit) {
            const flash = Math.max(0, 1 - (front - m.x) * 9)
            ctx.fillStyle = m.target.layer === 0 ? '#ffdcb4' : m.target.layer === 2 ? '#fff6dc' : '#c9f7dc'
            ctx.fill()
            if (flash > 0 && front < 1.1) {
              ctx.globalAlpha = flash * 0.5
              ctx.beginPath()
              ctx.arc(x, y, r * (1 + flash * 3), 0, Math.PI * 2)
              ctx.fill()
              ctx.globalAlpha = 1
            }
          } else if (only) {
            ctx.strokeStyle = '#f0c876'
            ctx.lineWidth = 1.1
            ctx.stroke()
          } else {
            ctx.fillStyle = m.target.layer === 1 ? 'rgba(6,24,23,0.62)' : 'rgba(243,236,216,0.26)'
            ctx.fill()
          }
        }
      }
    }

    if (swept.current || reducedMotion()) draw(2)
    else {
      const t0 = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / SWEEP_MS)
        draw((1 - Math.pow(1 - t, 2.4)) * 1.12)
        if (t < 1) raf = requestAnimationFrame(step)
        else swept.current = true
      }
      raf = requestAnimationFrame(step)
    }
    return () => cancelAnimationFrame(raf)
  }, [size, marks, done, only])

  const find = (e: { clientX: number; clientY: number }): Mark | null => {
    const r = box.current!.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    let best: Mark | null = null
    let bestD = 15
    for (const m of marks) {
      if (only && !only.has(m.target.category)) continue
      const d = Math.hypot(m.x * size.w - px, m.y * size.h - py)
      if (d < bestD) {
        bestD = d
        best = m
      }
    }
    return best
  }

  const linkAt = link ? project(link.x, link.y, link.z, link.layer) : null
  const tipSide = hover && hover.x > 0.72 ? 'left' : 'right'

  return (
    <div
      ref={box}
      className={`strata ${className ?? ''}${hover && onPick ? ' is-hot' : ''}`}
      onPointerMove={(e) => e.pointerType !== 'touch' && setHover(find(e))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        const m = find(e)
        if (m && onPick) onPick(m.target)
        else setHover(m)
      }}
    >
      <canvas ref={land} aria-hidden="true" />
      <canvas ref={lights} role="img" aria-label={label} />
      <ul className="strata-layers" aria-hidden="true">
        <li style={{ top: `${NAME_TOPS[2] * 100}%` }}>{LAYERS[2]}</li>
        <li style={{ top: `${NAME_TOPS[1] * 100}%` }}>{LAYERS[1]}</li>
        <li style={{ top: `${NAME_TOPS[0] * 100}%` }}>{LAYERS[0]}</li>
      </ul>
      {linkAt && (
        <span className="strata-link" style={{ left: `${linkAt[0] * 100}%`, top: `${linkAt[1] * 100}%` }}>
          <Icon name="link" size={15} /> Link
        </span>
      )}
      {hover && (
        <div className={`strata-tip strata-tip-${tipSide}`} style={{ '--x': `${hover.x * size.w}px`, '--y': `${hover.y * size.h}px` } as CSSProperties}>
          <strong>{hover.target.name}</strong>
          <span>
            {categoryInfo(hover.target.category).label}
            {done ? (done.has(hover.target.id) ? ', done' : ', missing') : ''}
          </span>
          <span className="num">
            {hover.target.region ?? LAYERS[hover.target.layer]} · {gameCoords(hover.target)}
          </span>
        </div>
      )}
    </div>
  )
}
