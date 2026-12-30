import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Placed } from '../lib/save/completion'
import type { Layer, Position } from '../lib/save/player'
import type { Pin } from '../lib/save/pins'
import { pinShape } from '../ui/PinGlyph'
import { iconPath } from '../ui/Icon'
import { PlaceMark, type MarkState } from './marks'

/** 1 pixel per 64 m at zoom 0; world x -6000..6000 and z -5000..5000. */
const CRS = L.Util.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1 / 64, 93.75, 1 / 64, 78.125) }) as L.CRS
const WORLD = L.latLngBounds([-5000, -6000], [5000, 6000])
const FOLDER = ['depths', 'surface', 'sky'] as const
/** Places show their icon from this zoom on, or sooner when each has this many square pixels to itself. */
const CLOSE = 4
const ROOM = 5500

export interface View {
  x: number
  z: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export interface MapControl {
  flyTo: (t: { x: number; z: number }, zoom?: number) => void
  fit: (points: { x: number; z: number }[]) => void
  zoom: (by: number) => void
}

export interface HyruleMapProps {
  layer: Layer
  places: Placed[]
  stateOf: (id: string) => MarkState
  pins: Pin[]
  link: Position | null
  selected: string | null
  onSelect: (id: string | null) => void
  onView: (v: View) => void
  control: Ref<MapControl>
  label: string
}

const svg = (d: string, attrs: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" ${attrs}/></svg>`

export function HyruleMap({ layer, places, stateOf, pins, link, selected, onSelect, onView, control, label }: HyruleMapProps) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<L.Map | null>(null)
  const [near, setNear] = useState({ zoom: 0, bounds: WORLD, area: 1 })
  const close = useMemo(
    () => near.zoom >= CLOSE || places.reduce((n, p) => n + +near.bounds.contains([p.z, p.x]), 0) * ROOM < near.area,
    [near, places],
  )
  const [failed, setFailed] = useState(false)
  const first = useRef(link)
  const cb = useRef({ onSelect, onView })
  cb.current = { onSelect, onView }

  useEffect(() => {
    const m = L.map(box.current!, {
      crs: CRS,
      minZoom: 1,
      maxZoom: 8,
      zoomControl: false,
      attributionControl: false,
      maxBounds: WORLD.pad(0.35),
      maxBoundsViscosity: 0.7,
      renderer: L.canvas({ padding: 0.4 }),
      zoomAnimation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    // Fill the stage with map, centred on Link when we know where he is.
    const start = first.current
    m.setView(start ? [start.z, start.x] : [0, 0], Math.max(2, m.getBoundsZoom(L.latLngBounds([-4200, -5200], [4200, 5200]), true)))
    const view = () => {
      const b = m.getBounds()
      const c = m.getCenter()
      const size = m.getSize()
      setNear({ zoom: m.getZoom(), bounds: b, area: size.x * size.y })
      cb.current.onView({ x: c.lng, z: c.lat, minX: b.getWest(), maxX: b.getEast(), minZ: b.getSouth(), maxZ: b.getNorth() })
    }
    m.on('moveend zoomend resize', view)
    m.on('click', () => cb.current.onSelect(null))
    const ro = new ResizeObserver(() => m.invalidateSize({ pan: false }))
    ro.observe(box.current!)
    setMap(m)
    view()
    return () => {
      ro.disconnect()
      m.remove()
      setMap(null)
    }
  }, [])

  useImperativeHandle(
    control,
    () => ({
      flyTo: (t, zoom) => map?.flyTo([t.z, t.x], Math.max(zoom ?? 5, map.getZoom()), { duration: 0.8 }),
      fit: (points) => points.length && map?.flyToBounds(L.latLngBounds(points.map((p) => [p.z, p.x] as [number, number])).pad(0.12), { duration: 0.8, maxZoom: 6 }),
      zoom: (by) => map?.setZoom(map.getZoom() + by),
    }),
    [map],
  )

  useEffect(() => {
    if (!map) return
    setFailed(false)
    const tiles = L.tileLayer(`${import.meta.env.BASE_URL}map/${FOLDER[layer]}/{z}/{x}/{y}.webp`, {
      minNativeZoom: 2,
      maxNativeZoom: 6,
      minZoom: 1,
      maxZoom: 8,
      bounds: WORLD,
      noWrap: true,
    })
    let loaded = 0
    tiles.on('tileload', () => loaded++)
    tiles.on('tileerror', () => !loaded && setFailed(true))
    tiles.addTo(map)
    return () => void tiles.remove()
  }, [map, layer])

  // One mark per place, kept across redraws so filtering and panning stay cheap.
  const cache = useMemo(() => new Map<string, PlaceMark>(), [])
  useEffect(() => {
    if (!map) return
    const keep = new Set(places.map((p) => p.id))
    for (const [id, m] of cache) if (!keep.has(id)) m.remove()
    for (const p of places) {
      let m = cache.get(p.id)
      if (!m) {
        m = new PlaceMark(p)
        m.on('click', () => cb.current.onSelect(p.id))
        m.bindTooltip(p.name, { direction: 'top', offset: [0, -8], className: 'map-tip' })
        cache.set(p.id, m)
      }
      if (!map.hasLayer(m)) m.addTo(map)
      m.show(stateOf(p.id), close, p.id === selected)
      if (p.id === selected) m.bringToFront()
    }
  }, [map, places, stateOf, close, selected, cache])
  useEffect(() => () => cache.clear(), [cache, map])

  useEffect(() => {
    if (!map) return
    const group = L.layerGroup(
      pins
        .filter((p) => p.layer === layer)
        .map((p) =>
          L.marker([p.z, p.x], {
            icon: L.divIcon({ className: 'map-pin', html: svg(pinShape(p.icon ?? 'Star'), 'fill="currentColor" fill-rule="evenodd"'), iconSize: [24, 24], iconAnchor: [12, 26] }),
            interactive: false,
            keyboard: false,
          }),
        ),
    ).addTo(map)
    return () => void group.remove()
  }, [map, pins, layer])

  useEffect(() => {
    if (!map || !link) return
    const m = L.marker([link.z, link.x], {
      icon: L.divIcon({ className: `map-link${link.layer === layer ? '' : ' is-elsewhere'}`, html: svg(iconPath('link'), 'fill="currentColor"'), iconSize: [30, 30] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(map)
    return () => void m.remove()
  }, [map, link, layer])

  return (
    <div className={`map-canvas map-canvas-${FOLDER[layer]}`}>
      <div ref={box} className="map-leaflet" role="application" aria-label={label} />
      {failed && <p className="map-failed">The map picture could not be loaded. Places still show at their right position.</p>}
    </div>
  )
}
