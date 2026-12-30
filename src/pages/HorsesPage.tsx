import { useEffect, useState } from 'react'
import { useSession } from '../state/session'
import { HORSE_NAME_MAX, readHorses, updateHorse, type Horse } from '../lib/save/pouch'
import { Slider } from '../ui/controls'
import { Icon } from '../ui/Icon'

const STARS = [2, 3, 4, 5]

export function HorsesPage() {
  const { session, edit } = useSession()
  const horses = readHorses(session!.gd)
  if (!horses.length)
    return (
      <div className="page">
        <h1>Horses</h1>
        <p className="empty">No horses yet. Register one at a stable, save, and it shows up here.</p>
      </div>
    )

  const change = (h: Horse, label: string, patch: Partial<Horse>) => edit(`${h.name}: ${label}`, (sf) => updateHorse(sf, h.index, patch))

  return (
    <div className="page stack-l">
      <h1>Horses</h1>
      <ul className="horses">
        {horses.map((h) => (
          <li key={h.index}>
            <div className="horse-name">
              <Icon name="horse" size={30} />
              <HorseName horse={h} onChange={(name) => change(h, `renamed to ${name}`, { name })} />
              <p className="faint small">{h.actor === 'GameRomHorseEpona' ? 'Epona' : `Strength ${h.strength}`}</p>
            </div>
            <div className="horse-stats">
              <Stat label="Speed" stars={h.speed + 1} onChange={(s) => change(h, `speed ${s} stars`, { speed: s - 1 })} />
              <Stat label="Stamina" stars={h.stamina} endless onChange={(s) => change(h, s ? `stamina ${s} stars` : 'endless stamina', { stamina: s })} />
              <Stat label="Pull" stars={h.pull + 1} onChange={(s) => change(h, `pull ${s} stars`, { pull: s - 1 })} />
            </div>
            <div className="horse-bond">
              <div className="row-between">
                <span className="field-label">Bond</span>
                <span className="num">{Math.round(h.bond * 100)}%</span>
              </div>
              <Slider label={`Bond with ${h.name}`} value={Math.round(h.bond * 100)} min={0} max={100} step={1} format={(v) => `${v}%`} onChange={(v) => change(h, `bond ${v}%`, { bond: v / 100 })} />
              <button type="button" className="btn btn-s" disabled={h.speed === 4 && h.pull === 4 && [0, 5].includes(h.stamina) && h.bond === 1} onClick={() => change(h, 'everything at its best', { speed: 4, pull: 4, stamina: 5, bond: 1 })}>
                Everything at its best
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )

}

function HorseName({ horse, onChange }: { horse: Horse; onChange: (name: string) => void }) {
  const [text, setText] = useState(horse.name)
  useEffect(() => setText(horse.name), [horse.name])
  const commit = () => {
    const name = text.trim()
    if (name && name !== horse.name) onChange(name)
    else setText(horse.name)
  }
  return (
    <input className="input" aria-label="Name" maxLength={HORSE_NAME_MAX} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  )
}

function Stat({ label, stars, endless, onChange }: { label: string; stars: number; endless?: boolean; onChange: (stars: number) => void }) {
  return (
    <div className="horse-stat">
      <span className="field-label">{label}</span>
      <div className="stars" role="radiogroup" aria-label={label}>
        {STARS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={stars === s} aria-label={`${s} stars`} className={stars >= s || stars === 0 ? 'is-full' : undefined} onClick={() => onChange(s)}>
            {s === 2 && <Icon name="star" size={20} />}
            <Icon name="star" size={20} />
          </button>
        ))}
        {endless && (
          <button type="button" role="radio" aria-checked={stars === 0} className="btn btn-s" onClick={() => onChange(0)}>
            Endless
          </button>
        )}
      </div>
    </div>
  )
}
