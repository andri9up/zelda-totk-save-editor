import { useMemo, useState } from 'react'
import { useSession } from '../state/session'
import { useProgress } from '../state/progress'
import type { Route } from '../App'
import { CATEGORIES, CHAPTERS, awayText, categoryInfo, mapPercent, PLACED, REGIONS, sortByDistance, tally, targetsOf, type CategoryId } from '../lib/save/completion'
import { pinAt, readPins, supportsPins } from '../lib/save/pins'
import { usePinOne } from './actions'
import { LAYERS } from '../lib/save/player'
import { Strata } from '../strata/Strata'
import { Progress } from '../ui/controls'
import { Icon } from '../ui/Icon'

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function OverviewPage({ go }: { go: (r: Route, q?: Record<string, string>) => void }) {
  const { session } = useSession()
  const gd = session!.gd
  const { done, link } = useProgress(gd)!
  const [hot, setHot] = useState<CategoryId | null>(null)
  const only = useMemo(() => (hot ? new Set([hot]) : null), [hot])
  const map = useMemo(() => mapPercent(gd), [gd])
  const percent = Math.floor((map.done / map.total) * 1000) / 10

  const rows = useMemo(() => CATEGORIES.map((c) => ({ info: c, ...tally(targetsOf(c.id), done) })), [done])
  const regions = useMemo(
    () => REGIONS.map((name) => ({ name, ...tally(PLACED.filter((t) => t.region === name), done) })).sort((a, b) => b.done / b.total - a.done / a.total),
    [done],
  )
  const near = useMemo(() => {
    const missing = PLACED.filter((t) => !done.has(t.id) && categoryInfo(t.category).chapter !== 'quests')
    if (!link) return []
    // One of each kind, so three Koroks in a row never hide the shrine behind them.
    const kinds = new Set<CategoryId>()
    return sortByDistance(missing, link)
      .filter((t) => !kinds.has(t.category) && kinds.add(t.category))
      .slice(0, 3)
  }, [done, link])

  const pins = useMemo(() => readPins(gd), [gd])
  const pinOne = usePinOne()

  return (
    <>
      <section className="overview-top">
        <div className="overview-head">
          <h1>{percent}% of Hyrule is on your map</h1>
          <p>
            {map.done.toLocaleString('en-US')} of the {map.total.toLocaleString('en-US')} things the in-game map counts. This is an estimate; the game may show a little more.
          </p>
        </div>
        <Strata
          className="overview-strata"
          done={done}
          only={only}
          link={link}
          onPick={(t) => go('map', { focus: t.id })}
          label={`Cross-section of Hyrule. ${map.done} of ${map.total} things are done and lit; the rest are dim. The lists below hold the same information.`}
        />
      </section>

      <div className="page stack-l">
        <section className="stack">
          <div className="row-between">
            <h2>Nearest to Link</h2>
            {near.length > 0 && (
              <button type="button" className="linkish" onClick={() => go('map')}>
                Open the map
              </button>
            )}
          </div>
          {!link ? (
            <p className="soft">Link was inside a shrine or temple when you saved, so there is no position to measure from. Save outside to see what is close by.</p>
          ) : near.length ? (
            <ul className="near">
              {near.map((t) => (
                <li key={t.id}>
                  <Icon name={categoryInfo(t.category).icon} size={22} />
                  <div>
                    <strong>{t.name}</strong>
                    <span className="soft small">
                      {t.name.toLowerCase().includes(categoryInfo(t.category).one.toLowerCase()) ? (t.region ?? LAYERS[t.layer]) : sentence(categoryInfo(t.category).one)}, <span className="num">{awayText(t, link)}</span>
                    </span>
                  </div>
                  <div className="row">
                    <button type="button" className="btn btn-s" onClick={() => go('map', { focus: t.id })}>
                      Show on map
                    </button>
                    {supportsPins(gd) &&
                      (pinAt(pins, t) ? (
                        <span className="good small">Pinned</span>
                      ) : (
                        <button type="button" className="btn btn-ghost btn-s" aria-label={`Pin ${t.name} in the game`} onClick={() => pinOne(t)}>
                          <Icon name="pin" size={16} /> Pin
                        </button>
                      ))}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="good">Nothing left. You found it all.</p>
          )}
        </section>

        <section className="chapters" onPointerLeave={() => setHot(null)}>
          {CHAPTERS.map((ch) => (
            <div key={ch.id}>
              <h2>{ch.label}</h2>
              <ul>
                {rows
                  .filter((r) => r.info.chapter === ch.id)
                  .map((r) => (
                    <li key={r.info.id}>
                      <button
                        type="button"
                        className={r.done === r.total ? 'is-done' : undefined}
                        onPointerEnter={() => setHot(r.info.pin ? r.info.id : null)}
                        onFocus={() => setHot(r.info.pin ? r.info.id : null)}
                        onBlur={() => setHot(null)}
                        onClick={() => go('checklist', { show: r.info.id })}
                      >
                        <Icon name={r.done === r.total ? 'check' : r.info.icon} />
                        <span>{r.info.label}</span>
                        <span className="num">
                          {r.done}
                          <span className="faint">/{r.total}</span>
                        </span>
                        <Progress done={r.done} total={r.total} label={r.info.label} />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="stack">
          <h2>By Skyview Tower region</h2>
          <ul className="regions">
            {regions.map((r) => (
              <li key={r.name}>
                <button type="button" onClick={() => go('map', { region: r.name })}>
                  <span>{r.name}</span>
                  <Progress done={r.done} total={r.total} label={r.name} />
                  <span className="num">
                    {r.done}
                    <span className="faint">/{r.total}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
