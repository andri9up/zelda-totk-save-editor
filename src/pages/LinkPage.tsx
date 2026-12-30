import { useSession } from '../state/session'
import { ENERGY, HEARTS, PONY, readPlayer, RUPEES, setMaxEnergy, setMaxLife, setMaxStamina, setPonyPoints, setRupees, setSlots, SLOTS, STAMINA, type SlotKind } from '../lib/save/player'
import { formatPlayTime } from '../lib/save/slot'
import { count } from '../lib/save/completion'
import { NumberField, Slider } from '../ui/controls'
import { Icon } from '../ui/Icon'

const HEART = 'M12 20.500S3.500 15 3.500 9A4.700 4.700 0 0 1 12 6.300 4.700 4.700 0 0 1 20.500 9c0 6-8.500 11.500-8.500 11.500z'
const POUCH_LABEL: Record<SlotKind, string> = { weapons: 'Weapon slots', bows: 'Bow slots', shields: 'Shield slots' }

export function LinkPage() {
  const { session, edit } = useSession()
  const p = readPlayer(session!.gd)
  const hearts = p.maxLife / HEARTS.perHeart
  const wheels = p.maxStamina / STAMINA.perWheel
  const cells = p.maxEnergy / ENERGY.perCell
  const full = Object.keys(SLOTS).every((k) => p.slots[k as SlotKind] >= SLOTS[k as SlotKind].max)

  return (
    <div className="page link-page">
      <section className="stack-l">
        <div className="row-between">
          <h1>Link</h1>
          <p className="soft row" style={{ gap: 6 }}>
            <Icon name="clock" size={15} /> {formatPlayTime(p.playTimeSec)} played
          </p>
        </div>

        <div className="stat">
          <div className="row-between">
            <h2>Hearts</h2>
            <span className="stat-value num">{hearts}</span>
          </div>
          <div className="hearts" role="group" aria-label={`${hearts} of 40 hearts`}>
            {Array.from({ length: HEARTS.max / HEARTS.perHeart }, (_, i) => (
              <button
                key={i}
                type="button"
                tabIndex={-1}
                aria-label={count(i + 1, 'heart')}
                className={i < hearts ? 'is-full' : undefined}
                onClick={() => edit(`Set hearts to ${i + 1}`, (sf) => setMaxLife(sf, (i + 1) * HEARTS.perHeart))}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={HEART} />
                </svg>
              </button>
            ))}
          </div>
          <Slider label="Hearts" value={hearts} min={1} max={40} step={1} onChange={(v) => edit(`Set hearts to ${v}`, (sf) => setMaxLife(sf, v * HEARTS.perHeart))} />
          <p className="faint small">A new game starts with 3. The game itself stops at 40.</p>
        </div>

        <div className="stat">
          <div className="row-between">
            <h2>Stamina</h2>
            <span className="stat-value num">
              {wheels.toFixed(1).replace('.0', '')} {wheels === 1 ? 'wheel' : 'wheels'}
            </span>
          </div>
          <div className="wheels" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <Wheel key={i} fill={Math.min(1, Math.max(0, wheels - i))} />
            ))}
          </div>
          <Slider
            label="Stamina wheels"
            value={wheels}
            min={1}
            max={3}
            step={0.2}
            format={(v) => `${v.toFixed(1)} wheels`}
            onChange={(v) => edit(`Set stamina to ${v.toFixed(1)} wheels`, (sf) => setMaxStamina(sf, Math.round(v * STAMINA.perWheel)))}
          />
        </div>

        <div className="stat">
          <div className="row-between">
            <h2>Energy Cells</h2>
            <span className="stat-value num">{cells}</span>
          </div>
          <div className="cells" aria-hidden="true">
            {Array.from({ length: ENERGY.max / ENERGY.perCell }, (_, i) => (
              <i key={i} className={i < cells ? 'is-full' : undefined} />
            ))}
          </div>
          <Slider label="Energy Cells" value={cells} min={3} max={48} step={1} onChange={(v) => edit(`Set Energy Cells to ${v}`, (sf) => setMaxEnergy(sf, v * ENERGY.perCell))} />
          <p className="faint small">Counted in single cells. The Crystal Refinery adds them one by one, up to 48.</p>
        </div>
      </section>

      <aside className="stack-l">
        <section className="stack">
          <h2>Purse</h2>
          <NumberField label="Rupees" value={p.rupees} min={RUPEES.min} max={RUPEES.max} onChange={(v) => edit(`Set rupees to ${v.toLocaleString('en-US')}`, (sf) => setRupees(sf, v))} />
          <div className="row">
            {[1000, 10_000, 100_000].map((n) => (
              <button key={n} type="button" className="btn btn-s" disabled={p.rupees >= RUPEES.max} onClick={() => edit(`Added ${n.toLocaleString('en-US')} rupees`, (sf) => setRupees(sf, p.rupees + n))}>
                +{n.toLocaleString('en-US')}
              </button>
            ))}
          </div>
          <NumberField label="Pony Points" value={p.ponyPoints} min={PONY.min} max={PONY.max} hint="The stables give their last reward at 50." onChange={(v) => edit(`Set Pony Points to ${v}`, (sf) => setPonyPoints(sf, v))} />
        </section>
        <section className="stack">
          <h2>Room for gear</h2>
          {(Object.keys(SLOTS) as SlotKind[]).map((k) => (
            <NumberField key={k} label={POUCH_LABEL[k]} value={p.slots[k]} min={SLOTS[k].min} max={SLOTS[k].max} onChange={(v) => edit(`Set ${POUCH_LABEL[k].toLowerCase()} to ${v}`, (sf) => setSlots(sf, k, v))} />
          ))}
          <button
            type="button"
            className="btn"
            disabled={full}
            onClick={() => edit('Opened every gear slot', (sf) => (Object.keys(SLOTS) as SlotKind[]).forEach((k) => setSlots(sf, k, SLOTS[k].max)))}
          >
            Open every slot
          </button>
          <p className="faint small">Hestu asks for Korok Seeds to open these. Your seeds stay as they are.</p>
        </section>
      </aside>
    </div>
  )
}

function Wheel({ fill }: { fill: number }) {
  const r = 24
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 64 64" width="76" height="76">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="12" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--well)" strokeWidth="9.5" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="#8fdc7c" strokeWidth="9" strokeDasharray={`${c * fill} ${c}`} transform="rotate(-90 32 32)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d="M32 2v12" stroke="var(--ground)" strokeWidth="2" transform={`rotate(${i * 72} 32 32)`} />
      ))}
    </svg>
  )
}
