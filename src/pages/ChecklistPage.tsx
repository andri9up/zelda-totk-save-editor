import { useDeferredValue, useEffect, useId, useMemo, useState } from 'react'
import { useSession } from '../state/session'
import { useProgress } from '../state/progress'
import type { Route } from '../App'
import {
  CATEGORIES, CHAPTERS, awayText, canMark, categoryInfo, count, gameCoords, isPlaced, markDone, noun, questStep, REGIONS, sortByDistance, tally, targetsOf,
  type CategoryId, type Target,
} from '../lib/save/completion'
import { LAYERS } from '../lib/save/player'
import { Progress } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { MarkDialog, PinDialog } from './actions'

const PAGE = 150
type Show = 'missing' | 'done' | 'all'

export function ChecklistPage({ go, params }: { go: (r: Route, q?: Record<string, string>) => void; params: URLSearchParams }) {
  const { session, edit, toast } = useSession()
  const gd = session!.gd
  const { done, started, link } = useProgress(gd)!
  const asked = params.get('show')
  const id: CategoryId = CATEGORIES.find((c) => c.id === asked)?.id ?? 'shrines'
  const info = categoryInfo(id)
  const targets = targetsOf(id)
  const ids = { region: useId(), section: useId(), pick: useId() }

  const [show, setShow] = useState<Show>('missing')
  const [region, setRegion] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [marking, setMarking] = useState<Target[] | null>(null)
  const [pinning, setPinning] = useState(false)
  const q = useDeferredValue(query.trim().toLowerCase())

  const sections = useMemo(() => (id === 'compendium' ? [...new Set(targets.map((t) => t.detail!))] : null), [id, targets])
  useEffect(() => {
    setRegion('')
    setQuery('')
  }, [id])
  useEffect(() => setLimit(PAGE), [id, show, region, q])

  const list = useMemo(() => {
    const match = targets.filter((t) => {
      if (show !== 'all' && done.has(t.id) !== (show === 'done')) return false
      if (region && (sections ? t.detail : t.region) !== region) return false
      return !q || `${t.name} ${t.detail ?? ''} ${t.region ?? ''}`.toLowerCase().includes(q)
    })
    if (link && match.some(isPlaced)) return sortByDistance(match, link)
    return match
  }, [targets, show, region, q, done, link, sections])

  const missing = list.filter((t) => !done.has(t.id))
  const p = tally(targets, done)
  const where = region ? ` in ${region}` : ''

  const mark = (items: Target[]) => {
    const label = items.length === 1 ? `Marked ${items[0].name} as done` : `Marked ${count(items.length, info.one, info.many)}${where} as done`
    if (edit(label, (sf) => void markDone(sf, items))) toast(`${label}. Save your changes to keep it.`)
    setMarking(null)
  }

  return (
    <div className="page checklist">
      <nav className="rail" aria-label="Categories">
        {CHAPTERS.map((ch) => (
          <div key={ch.id}>
            <h2>{ch.label}</h2>
            <ul>
              {CATEGORIES.filter((c) => c.chapter === ch.id).map((c) => {
                const t = tally(targetsOf(c.id), done)
                return (
                  <li key={c.id}>
                    <button type="button" aria-current={c.id === id ? 'true' : undefined} onClick={() => go('checklist', { show: c.id })}>
                      <Icon name={t.done === t.total ? 'check' : c.icon} />
                      <span>{c.label}</span>
                      <span className="num faint">{t.total - t.done || 'Done'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="field rail-select">
        <label className="field-label" htmlFor={ids.pick}>
          Category
        </label>
        <select id={ids.pick} className="input" value={id} onChange={(e) => go('checklist', { show: e.target.value })}>
          {CHAPTERS.map((ch) => (
            <optgroup key={ch.id} label={ch.label}>
              {CATEGORIES.filter((c) => c.chapter === ch.id).map((c) => {
                const t = tally(targetsOf(c.id), done)
                return (
                  <option key={c.id} value={c.id}>
                    {c.label} ({t.done}/{t.total})
                  </option>
                )
              })}
            </optgroup>
          ))}
        </select>
      </div>

      <section className="stack">
        <div className="checklist-head">
          <div className="row-between">
            <h1>{info.label}</h1>
            <span className="num checklist-count">
              {p.done} <span className="faint">of {p.total}</span>
            </span>
          </div>
          <Progress done={p.done} total={p.total} label={info.label} />
          <p className="soft">
            {info.blurb} {info.guide}
          </p>
        </div>

        <div className="filters">
          <div className="seg" role="radiogroup" aria-label="Show">
            {(['missing', 'done', 'all'] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={show === s} onClick={() => setShow(s)}>
                {s === 'missing' ? 'Missing' : s === 'done' ? 'Done' : 'All'}
              </button>
            ))}
          </div>
          <select id={ids.region} className="input" aria-label={sections ? 'Section' : 'Region'} value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">{sections ? 'All sections' : 'All regions'}</option>
            {(sections ?? REGIONS).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <div className="search">
            <Icon name="search" size={16} />
            <input className="input" type="search" data-search placeholder={`Search ${info.many}`} aria-label={`Search ${info.many}`} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>

        {(info.pin || canMark(id)) && missing.length > 0 && (
          <div className="row">
            {info.pin && (
              <button type="button" className="btn" onClick={() => setPinning(true)}>
                <Icon name="pin" /> Pin {missing.length} on my in-game map
              </button>
            )}
            {info.pin && (
              <button type="button" className="btn" onClick={() => go('map', { show: id, ...(region ? { region } : {}) })}>
                <Icon name="map" /> See them on the map
              </button>
            )}
            {canMark(id) && (
              <button type="button" className="btn btn-ghost" onClick={() => setMarking(missing)}>
                <Icon name="circle" /> Mark {missing.length === 1 ? 'it' : `all ${missing.length}`} as done
              </button>
            )}
          </div>
        )}

        {list.length === 0 ? (
          <p className="empty">{q || region ? 'Nothing matches these filters.' : show === 'missing' ? `You have found all ${p.total}.` : 'Nothing here yet.'}</p>
        ) : (
          <ul className="targets">
            {list.slice(0, limit).map((t) => {
              const is = done.has(t.id)
              const quest = id === 'mainQuests' || id === 'adventures' || id === 'shrineQuests' || id === 'sideQuests' ? questStep(gd, t.id) : null
              return (
                <li key={t.id} className={is ? 'is-done' : undefined}>
                  <span className="target-state">
                    <Icon name={is ? 'check' : info.icon} size={20} title={is ? 'Done' : 'Missing'} />
                  </span>
                  <span className="target-name">
                    <strong>{t.name}</strong>
                    <span className="soft small">{[t.detail, sections ? null : t.region].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="target-tags">
                    {started.has(t.id) && <span className="tag tag-brass">{quest ? `Step ${quest.step} of ${quest.steps}` : 'Discovered'}</span>}
                    {t.layer !== undefined && t.layer !== 1 && <span className={`tag tag-${t.layer}`}>{LAYERS[t.layer]}</span>}
                  </span>
                  <span className="target-where num soft small">
                    {isPlaced(t) && (
                      <>
                        {gameCoords(t)}
                        {!is && link && <span className="faint">{awayText(t, link)}</span>}
                      </>
                    )}
                  </span>
                  <span className="target-actions">
                    {isPlaced(t) && (
                      <button type="button" className="btn btn-ghost btn-s icon-btn" title="Show on the map" aria-label={`Show ${t.name} on the map`} onClick={() => go('map', { focus: t.id })}>
                        <Icon name="map" />
                      </button>
                    )}
                    {!is && canMark(id) && (
                      <button type="button" className="btn btn-ghost btn-s mark-one" aria-label={`Mark ${t.name} as done`} onClick={() => setMarking([t])}>
                        <Icon name="circle" size={16} /> <span>Mark done</span>
                      </button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        {list.length > limit && (
          <button type="button" className="btn" style={{ justifySelf: 'center' }} onClick={() => setLimit((l) => l + PAGE)}>
            Show {Math.min(PAGE, list.length - limit)} more of {list.length - limit}
          </button>
        )}
      </section>

      {marking && <MarkDialog items={marking} where={where} onClose={() => setMarking(null)} onConfirm={() => mark(marking)} />}
      {pinning && <PinDialog targets={missing.filter(isPlaced)} title={`Pin missing ${noun(id, 2)}${where}`} onClose={() => setPinning(false)} />}
    </div>
  )
}
