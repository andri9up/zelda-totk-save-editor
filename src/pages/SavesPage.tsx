import { useEffect, useState } from 'react'
import { useSession, type LoadedSlot } from '../state/session'
import { useOpener } from '../state/opener'
import { formatDateTime, formatPlayTime, formatRelative } from '../lib/save/slot'
import { Icon } from '../ui/Icon'
import { Notice } from '../ui/controls'

function useNow(ms = 30_000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}

const slotName = (id: string) => (id ? id.replace(/^slot_0?/, 'Slot ') : 'Single file')
const kind = (s: LoadedSlot) => (s.caption ? (s.caption.isAuto ? 'Autosave' : 'Manual save') : 'Save')

export function SavesPage({ onOpen, onGuide }: { onOpen: () => void; onGuide: () => void }) {
  const { slots, folders, openSlot } = useSession()
  const { openFolder } = useOpener()
  const now = useNow()
  const [newest, ...rest] = slots.filter((s) => !s.error)
  const broken = slots.filter((s) => s.error)
  const many = folders.length > 1
  const profile = (s: LoadedSlot) => (many ? s.folder.rootDir.split('/').slice(-2).join('/') : null)
  const open = (s: LoadedSlot) => {
    openSlot(s)
    onOpen()
  }

  return (
    <div className="page stack-l">
      <div className="row-between">
        <h1>Pick a save</h1>
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={onGuide}>
            Where is my save folder?
          </button>
          <button type="button" className="btn" onClick={openFolder}>
            <Icon name="folder" /> Open another folder
          </button>
        </div>
      </div>
      {many && <Notice>Found saves of {folders.length} profiles. Each save shows the folder it came from.</Notice>}

      {newest && (
        <button type="button" className="save-hero" onClick={() => open(newest)}>
          <Picture slot={newest} />
          <span className="save-hero-body">
            <span className="row">
              <span className="tag tag-brass">Newest</span>
              <span className="tag">{kind(newest)}</span>
              <span className="faint small">{[slotName(newest.entry.id), profile(newest)].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="save-place">{newest.caption?.location ?? 'Unknown place'}</span>
            <span className="soft">
              Saved {formatRelative(newest.when, now)}, {formatDateTime(newest.when)}
              {newest.whenSource === 'file' && ' (file time)'}
            </span>
            <Facts slot={newest} />
            <span className="btn btn-primary btn-big">Open this save</span>
          </span>
        </button>
      )}

      {rest.length > 0 && (
        <section className="stack">
          <h2>Older saves</h2>
          <ul className="save-list">
            {rest.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => open(s)}>
                  <Picture slot={s} />
                  <span className="stack-s">
                    <span>
                      <strong>{s.caption?.location ?? 'Unknown place'}</strong>
                      <span className="faint"> · {[kind(s), slotName(s.entry.id), profile(s)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="soft small">
                      {formatRelative(s.when, now)}, {formatDateTime(s.when)}
                      {s.whenSource === 'file' && ' (file time)'}
                    </span>
                  </span>
                  <Facts slot={s} short />
                  <Icon name="chevron" size={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {broken.map((s) => (
        <Notice key={s.key} kind="danger">
          <strong>{slotName(s.entry.id)} could not be read.</strong> {s.error}
        </Notice>
      ))}
    </div>
  )
}

function Picture({ slot }: { slot: LoadedSlot }) {
  return <span className="save-pic">{slot.thumbUrl ? <img src={slot.thumbUrl} alt="" /> : <Icon name="surface" size={34} />}</span>
}

function Facts({ slot, short }: { slot: LoadedSlot; short?: boolean }) {
  const s = slot.stats!
  return (
    <span className={`save-facts${short ? ' is-short' : ''}`}>
      <span>
        <Icon name="clock" size={15} /> {formatPlayTime(s.playTimeSec)}
      </span>
      <span>
        <Icon name="heart" size={15} /> {s.hearts} hearts
      </span>
      {!short && (
        <>
          <span>
            <Icon name="wheel" size={15} /> {s.wheels.toFixed(1).replace('.0', '')} stamina wheels
          </span>
          <span>
            <Icon name="rupee" size={15} /> {s.rupees.toLocaleString('en-US')} rupees
          </span>
        </>
      )}
      <span>
        <Icon name="shrine" size={15} /> {s.shrines} shrines
      </span>
      <span>
        <Icon name="leaf" size={15} /> {s.koroks} Korok Seeds
      </span>
      {!s.verified && !short && <span className="bad">Game version {s.version}: not tested yet, keep your backup</span>}
    </span>
  )
}
