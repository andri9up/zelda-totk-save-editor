import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSession, type LoadedSlot } from '../state/session'
import { useProgress } from '../state/progress'
import { useOpener } from '../state/opener'
import type { Route } from '../App'
import {
  CATEGORIES, CHAPTERS, awayText, canMark, categoryInfo, count, gameCoords, isPlaced, markDone, PLACED, questStep, REGIONS, sortByDistance, TARGET_BY_ID,
  type CategoryId, type Placed,
} from '../lib/save/completion'
import { LAYERS, type Layer } from '../lib/save/player'
import { pinAt, readPins, supportsPins } from '../lib/save/pins'
import { formatRelative } from '../lib/save/slot'
import { downloadBytes } from '../lib/fs/export'
import { clearManual, exportManual, ImportError, loadManual, parseManualImport, saveManual, toggleManual } from '../lib/map/manualProgress'
import { HyruleMap, type MapControl, type View } from '../map/HyruleMap'
import { colorOf, type MarkState } from '../map/marks'
import { Modal, Notice, Tabs } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { MarkDialog, PinDialog, usePinOne } from './actions'
import '../map/map.css'

const PAGE = 100
const SHOWN_KEY = 'totk-map-categories-v1'
const MAPPED = CATEGORIES.filter((c) => c.pin)
const KNOWN = new Set(PLACED.map((t) => t.id))
/** What a new visitor sees: the places that open up the rest of the map. */
const FIRST: CategoryId[] = ['shrines', 'lightroots', 'towers']
const LAYER_ICONS = ['depths', 'surface', 'sky'] as const

function loadShown(): Set<CategoryId> {
  try {
    const saved = JSON.parse(localStorage.getItem(SHOWN_KEY) ?? 'null') as CategoryId[] | null
    if (saved) return new Set(saved.filter((id) => MAPPED.some((c) => c.id === id)))
  } catch {
    /* fall through to the default */
  }
  return new Set(FIRST)
}

const WHERE = ['in the Depths', 'on the Surface', 'in the Sky'] as const
const saveLabel = (s: LoadedSlot) => `${s.caption?.location ?? 'Save'}, ${formatRelative(s.when)}`

export function MapPage({ go, params }: { go: (r: Route, q?: Record<string, string>) => void; params: URLSearchParams }) {
  const { session, slots, edit, toast } = useSession()
  const { openFolder } = useOpener()
  const readable = useMemo(() => slots.filter((s) => s.gd), [slots])
  const [byHand, setByHand] = useState(false)
  const [slotKey, setSlotKey] = useState('')
  const slot = readable.find((s) => s.key === slotKey) ?? readable[0]
  const gd = session?.gd ?? (byHand ? null : (slot?.gd ?? null))
  const progress = useProgress(gd)
  const [manual, setManual] = useState(() => loadManual(localStorage, KNOWN))
  const done = progress?.done ?? manual
  const started = progress?.started
  const link = progress?.link ?? null
  const pins = useMemo(() => (gd ? readPins(gd) : []), [gd])

  const [layer, setLayer] = useState<Layer>(link?.layer ?? 1)
  const [shown, setShown] = useState(loadShown)
  const [status, setStatus] = useState<'missing' | 'all'>('missing')
  const [region, setRegion] = useState('')
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'filter' | 'list'>('filter')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [view, setView] = useState<View | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const [marking, setMarking] = useState<Placed | null>(null)
  const [pinning, setPinning] = useState(false)
  const [reset, setReset] = useState(false)
  const control = useRef<MapControl>(null)
  const importer = useRef<HTMLInputElement>(null)
  const ids = { save: useId(), region: useId() }
  const q = useDeferredValue(query.trim().toLowerCase())

  const choose = (next: Set<CategoryId>) => {
    setShown(next)
    try {
      localStorage.setItem(SHOWN_KEY, JSON.stringify([...next]))
    } catch {
      /* private mode */
    }
  }

  // Links from other tabs: ?focus=<place>, ?show=<category>, ?region=<name>.
  const mapReady = view !== null
  useEffect(() => {
    if (!mapReady) return
    const t = TARGET_BY_ID.get(params.get('focus') ?? '')
    const wanted = params.get('region')
    const only = MAPPED.find((c) => c.id === params.get('show'))
    if (only) setShown(new Set([only.id]))
    if (wanted && REGIONS.includes(wanted)) {
      setRegion(wanted)
      control.current?.fit(PLACED.filter((p) => p.region === wanted))
    }
    if (t && isPlaced(t)) {
      setLayer(t.layer)
      setSelected(t.id)
      control.current?.flyTo(t)
    } else if (only) {
      const rest = PLACED.filter((p) => p.category === only.id && !done.has(p.id))
      if (rest.length && !rest.some((p) => p.layer === 1)) setLayer(rest[0].layer)
    }
    // Runs once per link, not when progress changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, mapReady])

  const stateOf = useCallback((id: string): MarkState => (done.has(id) ? 'done' : started?.has(id) ? 'started' : 'missing'), [done, started])

  /** Everything the filters allow, on all layers. */
  const matching = useMemo(
    () =>
      PLACED.filter((t) => {
        if (q ? !`${t.name} ${t.detail ?? ''} ${categoryInfo(t.category).label}`.toLowerCase().includes(q) : !shown.has(t.category)) return false
        if (status === 'missing' && done.has(t.id)) return false
        return !region || t.region === region
      }),
    [shown, status, region, q, done],
  )
  const pick = selected ? (TARGET_BY_ID.get(selected) as Placed) : null
  const onLayer = useMemo(() => {
    const list = matching.filter((t) => t.layer === layer)
    return pick && pick.layer === layer && !list.includes(pick) ? [...list, pick] : list
  }, [matching, layer, pick])
  const perLayer = useMemo(() => [0, 1, 2].map((l) => matching.filter((t) => t.layer === l).length), [matching])
  const missing = useMemo(() => matching.filter((t) => !done.has(t.id)), [matching, done])

  const from = link ?? view
  const list = useMemo(() => {
    if (q) return matching
    return from ? sortByDistance(matching.filter((t) => t.layer === layer), from) : matching
  }, [matching, layer, from, q])
  useEffect(() => setLimit(PAGE), [q, shown, region, layer, status])

  const tallies = useMemo(() => {
    const m = new Map<CategoryId, number>()
    for (const t of PLACED) if (!done.has(t.id) && (!region || t.region === region)) m.set(t.category, (m.get(t.category) ?? 0) + 1)
    return m
  }, [done, region])

  const select = useCallback((id: string | null) => setSelected(id), [])
  /** Another layer hides the chosen place, so its card goes too. */
  const chooseLayer = useCallback((l: Layer) => {
    setLayer(l)
    setSelected((id) => (id && TARGET_BY_ID.get(id)?.layer !== l ? null : id))
  }, [])
  const flyTo = (t: Placed) => {
    setLayer(t.layer)
    setSelected(t.id)
    setOpen(false)
    control.current?.flyTo(t)
  }
  const chooseRegion = (r: string) => {
    setRegion(r)
    control.current?.fit(PLACED.filter((p) => !r || p.region === r))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea') || e.metaKey || e.ctrlKey || document.querySelector('[role="dialog"]')) return
      if (e.key === '1') chooseLayer(2)
      if (e.key === '2') chooseLayer(1)
      if (e.key === '3') chooseLayer(0)
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chooseLayer])

  const tick = (id: string) => {
    const next = toggleManual(manual, id)
    setManual(next)
    if (!saveManual(localStorage, next)) toast('This browser refused to store your progress. Use “Export” before you close the page.', 'error')
  }
  const importFile = async (file: File) => {
    try {
      const r = parseManualImport(await file.text(), KNOWN)
      setManual(r.done)
      saveManual(localStorage, r.done)
      toast(`Loaded ${count(r.done.size, 'finished place')}${r.unknown ? `, skipped ${r.unknown} this version does not know` : ''}.`)
    } catch (e) {
      toast(e instanceof ImportError ? e.message : 'That file could not be read.', 'error')
    }
  }

  const pinOne = usePinOne()
  const mark = (t: Placed) => {
    if (edit(`Marked ${t.name} as done`, (sf) => void markDone(sf, [t]))) toast(`Marked ${t.name} as done. Save your changes to keep it.`)
    setMarking(null)
  }

  return (
    <div className="map-page">
      <aside className={`map-panel${open ? ' is-open' : ''}`} aria-label="Map filters">
        <button type="button" className="map-handle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'close' : 'filter'} /> {open ? 'Show the map' : `Filters and list, ${missing.length.toLocaleString('en-US')} missing`}
        </button>
        <div className="map-panel-body">
          {!session && (
            <section className="stack-s">
              {readable.length > 0 ? (
                <>
                  <Tabs label="Progress from" value={byHand ? 'hand' : 'save'} onChange={(v) => setByHand(v === 'hand')} tabs={[{ id: 'save', label: 'From my save' }, { id: 'hand', label: 'By hand' }]} />
                  {!byHand && (
                    <>
                      <select id={ids.save} className="input" aria-label="Save" value={slot?.key} onChange={(e) => setSlotKey(e.target.value)}>
                        {readable.map((s) => (
                          <option key={s.key} value={s.key}>
                            {saveLabel(s)}
                          </option>
                        ))}
                      </select>
                      <p className="faint small">
                        To pin or mark places,{' '}
                        <button type="button" className="linkish" onClick={() => go('saves')}>
                          open a save in the editor
                        </button>
                        .
                      </p>
                    </>
                  )}
                </>
              ) : (
                <p className="soft small">
                  Tick what you find by hand, or{' '}
                  <button type="button" className="linkish" onClick={openFolder}>
                    open your save folder
                  </button>{' '}
                  to fill it in at once.
                </p>
              )}
              {!gd && (
                <div className="row">
                  <button type="button" className="btn btn-s" disabled={!manual.size} onClick={() => downloadBytes(new TextEncoder().encode(exportManual(manual)), 'totk-map-progress.json', 'application/json')}>
                    Export
                  </button>
                  <button type="button" className="btn btn-s" onClick={() => importer.current?.click()}>
                    Import
                  </button>
                  <button type="button" className="btn btn-s btn-ghost" disabled={!manual.size} onClick={() => setReset(true)}>
                    Start over
                  </button>
                  <input
                    ref={importer}
                    type="file"
                    accept=".json"
                    hidden
                    aria-label="Progress file"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) importFile(f)
                      e.target.value = ''
                    }}
                  />
                </div>
              )}
            </section>
          )}

          <div className="search">
            <Icon name="search" size={16} />
            <input
              className="input"
              type="search"
              data-search
              placeholder="Search every place"
              aria-label="Search every place"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                if (e.target.value) setTab('list')
              }}
            />
          </div>
          <Tabs label="Panel" value={tab} onChange={setTab} tabs={[{ id: 'filter', label: 'Filters' }, { id: 'list', label: `List (${list.length.toLocaleString('en-US')})` }]} />

          {tab === 'filter' ? (
            <>
              <div className="map-pair">
                <select id={ids.region} className="input" aria-label="Region" value={region} onChange={(e) => chooseRegion(e.target.value)}>
                  <option value="">All regions</option>
                  {REGIONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <label className="check">
                  <input type="checkbox" checked={status === 'all'} onChange={(e) => setStatus(e.target.checked ? 'all' : 'missing')} /> Show done
                </label>
              </div>
              {shown.size < MAPPED.length && (
                <button type="button" className="btn btn-s map-all" onClick={() => choose(new Set(MAPPED.map((c) => c.id)))}>
                  Show everything
                </button>
              )}
              {CHAPTERS.map((ch) => {
                const cats = MAPPED.filter((c) => c.chapter === ch.id)
                const on = cats.filter((c) => shown.has(c.id)).length
                return (
                  <section key={ch.id} className="map-chapter">
                    <div className="row-between">
                      <h2>{ch.label}</h2>
                      <button
                        type="button"
                        className="linkish small"
                        onClick={() => {
                          const next = new Set(shown)
                          for (const c of cats) if (on) next.delete(c.id)
                          else next.add(c.id)
                          choose(next)
                        }}
                      >
                        {on ? 'Hide all' : 'Show all'}
                      </button>
                    </div>
                    <ul>
                      {cats.map((c) => (
                        <li key={c.id}>
                          <button type="button" aria-pressed={shown.has(c.id)} onClick={() => choose(new Set(shown.has(c.id) ? [...shown].filter((x) => x !== c.id) : [...shown, c.id]))}>
                            <span className="map-dot" style={{ '--c': colorOf(c.id) } as React.CSSProperties}>
                              <Icon name={c.icon} size={14} />
                            </span>
                            <span>{c.label}</span>
                            <span className="num">{tallies.get(c.id) ?? <Icon name="check" size={15} title="All done" />}</span>
                          </button>
                          <button type="button" className="map-only" onClick={() => choose(new Set([c.id]))} aria-label={`Show only ${c.label}`}>
                            Only
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
              {session && (
                <button type="button" className="btn" disabled={!missing.length} onClick={() => setPinning(true)}>
                  <Icon name="pin" /> Pin these on my in-game map
                </button>
              )}
            </>
          ) : list.length ? (
            <ul className="map-list">
              {list.slice(0, limit).map((t) => (
                <li key={t.id}>
                  <button type="button" aria-current={t.id === selected ? 'true' : undefined} onClick={() => flyTo(t)}>
                    <span className="map-dot" style={{ '--c': colorOf(t.category) } as React.CSSProperties}>
                      <Icon name={done.has(t.id) ? 'check' : categoryInfo(t.category).icon} size={14} />
                    </span>
                    <span>
                      <strong>{t.name}</strong>
                      <span className="faint small">
                        {categoryInfo(t.category).label}
                        {q && `, ${LAYERS[t.layer]}`}
                      </span>
                    </span>
                    {link && <span className="num soft small">{awayText(t, link)}</span>}
                  </button>
                </li>
              ))}
              {list.length > limit && (
                <li>
                  <button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>
                    Show more
                  </button>
                </li>
              )}
            </ul>
          ) : (
            <p className="empty">Nothing matches. Show more categories, or clear the search.</p>
          )}
        </div>
      </aside>

      <div className="map-stage">
        <HyruleMap
          layer={layer}
          places={onLayer}
          stateOf={stateOf}
          pins={pins}
          link={link}
          selected={selected}
          onSelect={select}
          onView={setView}
          control={control}
          label={`Map of Hyrule, ${LAYERS[layer]}. The list in the panel holds the same places.`}
        />
        <div className="map-layers" role="radiogroup" aria-label="Layer">
          {([2, 1, 0] as const).map((l, i) => (
            <button key={l} type="button" role="radio" aria-checked={layer === l} onClick={() => chooseLayer(l)} title={`Key ${i + 1}`}>
              <Icon name={LAYER_ICONS[l]} size={22} />
              <span>{LAYERS[l]}</span>
              <span className="num">{perLayer[l].toLocaleString('en-US')}</span>
            </button>
          ))}
        </div>
        <div className="map-zoom">
          <button type="button" className="btn icon-btn" aria-label="Zoom in" onClick={() => control.current?.zoom(1)}>
            <Icon name="plus" />
          </button>
          <button type="button" className="btn icon-btn" aria-label="Zoom out" onClick={() => control.current?.zoom(-1)}>
            <Icon name="minus" />
          </button>
          {link && (
            <button
              type="button"
              className="btn icon-btn"
              aria-label="Go to Link"
              title="Go to Link"
              onClick={() => {
                chooseLayer(link.layer)
                control.current?.flyTo(link, 5)
              }}
            >
              <Icon name="link" />
            </button>
          )}
        </div>
        {pick && (
          <PlaceCard
            place={pick}
            state={stateOf(pick.id)}
            quest={gd ? questStep(gd, pick.id) : null}
            away={link ? `${awayText(pick, link)}${pick.layer === link.layer ? '' : `, ${WHERE[pick.layer]}`}` : null}
            onClose={() => setSelected(null)}
          >
            {!gd && (
              <button type="button" className={`btn${done.has(pick.id) ? '' : ' btn-primary'}`} onClick={() => tick(pick.id)}>
                <Icon name={done.has(pick.id) ? 'undo' : 'check'} /> {done.has(pick.id) ? 'Not found yet' : 'I found this'}
              </button>
            )}
            {session && gd && !done.has(pick.id) && (
              <>
                {supportsPins(gd) &&
                  (pinAt(pins, pick) ? (
                    <span className="tag tag-brass">
                      <Icon name="pin" size={14} /> Pinned on your in-game map
                    </span>
                  ) : (
                    <button type="button" className="btn btn-primary" onClick={() => pinOne(pick)}>
                      <Icon name="pin" /> Pin in the game
                    </button>
                  ))}
                {canMark(pick.category) && (
                  <button type="button" className="btn" onClick={() => setMarking(pick)}>
                    <Icon name="check" /> Mark as done
                  </button>
                )}
              </>
            )}
          </PlaceCard>
        )}
      </div>

      {marking && <MarkDialog items={[marking]} onClose={() => setMarking(null)} onConfirm={() => mark(marking)} />}
      {pinning && <PinDialog targets={missing} title={`Pin ${count(missing.length, 'missing place')}${region ? ` in ${region}` : ''}`} onClose={() => setPinning(false)} />}
      {reset && (
        <Modal title="Clear everything you ticked?" onClose={() => setReset(false)}>
          <div className="stack">
            <Notice kind="warn">This removes {count(manual.size, 'ticked place')} from this browser. Export first if you may want them back.</Notice>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setReset(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  clearManual(localStorage)
                  setManual(new Set())
                  setReset(false)
                }}
              >
                Clear my ticks
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function PlaceCard({ place: t, state, quest, away, onClose, children }: { place: Placed; state: MarkState; quest: { step: number; steps: number } | null; away: string | null; onClose: () => void; children: React.ReactNode }) {
  const info = categoryInfo(t.category)
  return (
    <section className="place-card" aria-label={t.name}>
      <div className="place-head">
        <span className="map-dot" style={{ '--c': colorOf(t.category) } as React.CSSProperties}>
          <Icon name={info.icon} size={20} />
        </span>
        <div>
          <h2>{t.name}</h2>
          <p className="soft small">{[info.one.charAt(0).toUpperCase() + info.one.slice(1), t.detail].filter(Boolean).join('. ')}</p>
        </div>
        <button type="button" className="btn btn-ghost icon-btn btn-s" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <dl>
        <div>
          <dt>Status</dt>
          <dd className={state === 'done' ? 'good' : undefined}>
            {state === 'done' ? 'Done' : state === 'started' ? (quest ? `Step ${quest.step} of ${quest.steps}` : 'Discovered, not finished') : quest ? 'Not started' : 'Missing'}
          </dd>
        </div>
        <div>
          <dt>Layer</dt>
          <dd>{LAYERS[t.layer]}</dd>
        </div>
        <div>
          <dt>Coordinates</dt>
          <dd className="num">{gameCoords(t)}</dd>
        </div>
        {t.region && (
          <div>
            <dt>Region</dt>
            <dd>{t.region}</dd>
          </div>
        )}
        {away !== null && (
          <div>
            <dt>From Link</dt>
            <dd className="num">{away}</dd>
          </div>
        )}
      </dl>
      <div className="row">{children}</div>
    </section>
  )
}
