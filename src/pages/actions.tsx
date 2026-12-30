import { useMemo, useState } from 'react'
import { useSession } from '../state/session'
import { categoryInfo, count, PLACED, sortByDistance, type Placed, type Target } from '../lib/save/completion'
import { linkPosition } from '../lib/save/player'
import { editorPins, PIN_ICONS, PIN_LABEL, pinAt, pinBudget, placePins, readPins, removePins, supportsPins, type PinIcon } from '../lib/save/pins'
import { Modal, Notice } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { PinGlyph } from '../ui/PinGlyph'

/** Puts one pin on the in-game map and says how it went. */
export function usePinOne() {
  const { edit, toast } = useSession()
  return (t: Placed) => {
    let placed = 0
    edit(`Pinned ${t.name} on the map`, (sf) => void (placed = placePins(sf, [t], categoryInfo(t.category).pin!)))
    toast(placed ? 'Pin added. Save your changes, then open the map in the game.' : 'All 300 pins are in use. Remove some first.', placed ? 'info' : 'error')
  }
}

/** Asks before changing the flags the game would set. */
export function MarkDialog({ items, where = '', onClose, onConfirm }: { items: Target[]; where?: string; onClose: () => void; onConfirm: () => void }) {
  const info = categoryInfo(items[0].category)
  const what = items.length === 1 ? items[0].name : `${count(items.length, info.one, info.many)}${where}`
  return (
    <Modal title={`Mark ${what} as done?`} onClose={onClose}>
      <div className="stack">
        <ul className="soft" style={{ margin: 0, paddingLeft: 20 }}>
          {info.effects!.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
        <p className="soft">You skip finding {items.length === 1 ? 'it' : 'them'} yourself. You can undo this until you close the save.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            <Icon name="check" /> Mark as done
          </button>
        </div>
      </div>
    </Modal>
  )
}

/** Puts pins for missing places on the map inside the game, nearest to Link first. */
export function PinDialog({ targets, title, onClose }: { targets: Placed[]; title: string; onClose: () => void }) {
  const { session, edit, toast } = useSession()
  const gd = session!.gd
  const [icon, setIcon] = useState<PinIcon>(categoryInfo(targets[0]?.category ?? 'shrines').pin ?? 'Star')
  const plan = useMemo(() => {
    const link = linkPosition(gd)
    const pins = readPins(gd)
    const ordered = (link ? sortByDistance(targets, link) : targets).filter((t) => !pinAt(pins, t))
    const mine = editorPins(gd, PLACED)
    return { ordered, mine, already: targets.length - ordered.length, own: pins.length - mine.length, ...pinBudget(gd) }
  }, [gd, targets])
  const n = Math.min(plan.free, plan.ordered.length)

  if (!supportsPins(gd)) {
    return (
      <Modal title={title} onClose={onClose}>
        <Notice kind="warn">This save has no list of map pins, so the editor cannot add any.</Notice>
      </Modal>
    )
  }

  const place = () => {
    let placed = 0
    if (edit(`Pinned ${count(n, 'place')} on the map`, (sf) => void (placed = placePins(sf, plan.ordered, icon)))) {
      toast(`Placed ${count(placed, 'pin')}. Save your changes, then open the map in the game.`)
    }
    onClose()
  }
  const clear = () => {
    const label = `Removed ${count(plan.mine.length, 'pin')} this editor placed`
    if (edit(label, (sf) => removePins(sf, plan.mine))) toast(`${label}.`)
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack">
        <fieldset className="pin-icons">
          <legend className="field-label">Pin</legend>
          {PIN_ICONS.map((p) => (
            <label key={p} title={PIN_LABEL[p]}>
              <input type="radio" name="pin" value={p} checked={icon === p} onChange={() => setIcon(p)} />
              <PinGlyph icon={p} />
              <span className="visually-hidden">{PIN_LABEL[p]}</span>
            </label>
          ))}
        </fieldset>
        <p className="soft">
          The game holds {plan.total} pins and you have {plan.free} free.{' '}
          {n < plan.ordered.length ? `The nearest ${n} to Link get one; run this again after you have cleared some.` : null}
          {plan.already > 0 && ` ${count(plan.already, 'place')} already ${plan.already === 1 ? 'has' : 'have'} a pin.`}
        </p>
        {plan.mine.length > 0 && (
          <div className="save-step">
            <p className="soft">
              {count(plan.mine.length, 'pin')} came from this editor. Your own {plan.own === 1 ? 'pin is' : `${plan.own} pins are`} never touched.
            </p>
            <button type="button" className="btn btn-s" onClick={clear}>
              <Icon name="trash" size={15} /> Remove editor pins
            </button>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!n} onClick={place}>
            <Icon name="pin" /> Place {count(n, 'pin')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
