import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSession } from '../state/session'
import {
  addItem, freshFuseLife, MAX_COUNT, maxDurability, needsRepair, pouchLimit, readPouch, removeItem, repairAll, repaired, setBonus, setFuse, stacks, updateItem,
  type ItemPatch, type PouchItem,
} from '../lib/save/pouch'
import {
  armorTier, BOW_MODIFIERS, byHash, CATALOG, DYES, FOOD_EFFECTS, FUSABLES, fusable, isCountable, isDyeable, itemName, plainName, pristineOf, SHIELD_MODIFIERS, WEAPON_MODIFIERS,
  type Choice, type PouchId,
} from '../lib/data/items'
import { hash } from '../lib/save/hash'
import { SLOTS, type SlotKind } from '../lib/save/player'
import type { Route } from '../App'
import { count } from '../lib/save/completion'
import { Modal, NumberField, Slider, Tabs } from '../ui/controls'
import { Icon, type IconName } from '../ui/Icon'
import { ItemIcon } from '../ui/ItemIcon'

const POUCHES: { id: PouchId; label: string; icon: IconName; one: string }[] = [
  { id: 'weapons', label: 'Weapons', icon: 'sword', one: 'weapon' },
  { id: 'bows', label: 'Bows', icon: 'bow', one: 'bow' },
  { id: 'arrows', label: 'Arrows', icon: 'arrow', one: 'arrow' },
  { id: 'shields', label: 'Shields', icon: 'shield', one: 'shield' },
  { id: 'armors', label: 'Armor', icon: 'shirt', one: 'armor piece' },
  { id: 'materials', label: 'Materials', icon: 'leaf', one: 'material' },
  { id: 'food', label: 'Meals', icon: 'meal', one: 'meal' },
  { id: 'devices', label: 'Zonai devices', icon: 'gear', one: 'device' },
  { id: 'key', label: 'Key items', icon: 'key', one: 'key item' },
]
const GEAR = new Set<PouchId>(['weapons', 'bows', 'shields'])
const MODIFIERS: Partial<Record<PouchId, Choice[]>> = { weapons: WEAPON_MODIFIERS, bows: BOW_MODIFIERS, shields: SHIELD_MODIFIERS }

/** Fused gear is named after both parts, the way the game shows it. */
const title = (i: PouchItem) => (i.fuse ? `${plainName(i.id)} with ${itemName(i.fuse)}` : plainName(i.id))

export function InventoryPage({ go }: { go: (r: Route) => void }) {
  const { session, edit, toast } = useSession()
  const gd = session!.gd
  const [pouch, setPouch] = useState<PouchId>('weapons')
  const [at, setAt] = useState(0)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  /** On narrow screens the details are a sheet that opens when a slot is tapped. */
  const [sheet, setSheet] = useState(false)
  const def = POUCHES.find((p) => p.id === pouch)!
  const items = useMemo(() => readPouch(gd, pouch), [gd, pouch])
  const limit = pouchLimit(gd, pouch)
  const q = useDeferredValue(query.trim().toLowerCase())
  const shown = q ? items.filter((i) => title(i).toLowerCase().includes(q)) : items
  const item = items[Math.min(at, items.length - 1)]
  const full = items.length >= limit
  const worn = GEAR.has(pouch) && items.some((i) => needsRepair(pouch, i))
  const low = ['materials', 'devices', 'arrows'].includes(pouch) && items.some((i) => i.count < MAX_COUNT)

  const choosePouch = (id: PouchId) => {
    setPouch(id)
    setSheet(false)
    setAt(0)
    setQuery('')
  }

  return (
    <div className="page inventory">
      <div className="row-between">
        <h1>Inventory</h1>
        <div className="row">
          {worn && (
            <button type="button" className="btn" onClick={() => edit('Repaired all gear', (sf) => void repairAll(sf))}>
              <Icon name="wrench" /> Repair all gear
            </button>
          )}
          {low && (
            <button
              type="button"
              className="btn"
              onClick={() => edit(`Set all ${def.label.toLowerCase()} to ${MAX_COUNT}`, (sf) => items.forEach((i) => updateItem(sf, pouch, i.index, { count: MAX_COUNT })))}
            >
              Set all to {MAX_COUNT}
            </button>
          )}
          {!(pouch === 'arrows' && items.length) && (
            <button type="button" className="btn btn-primary" disabled={full} onClick={() => setAdding(true)}>
              <Icon name="plus" /> Add {def.one}
            </button>
          )}
        </div>
      </div>

      <div className="pouches" role="tablist" aria-label="Pouch">
        {POUCHES.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === pouch} onClick={() => choosePouch(p.id)}>
            <Icon name={p.icon} size={22} />
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      <div className="inventory-body">
        <section className="stack" aria-label={def.label}>
          <div className="row-between">
            <p className="soft num">
              {items.length} of {limit}
              {full && (GEAR.has(pouch) && limit < SLOTS[pouch as SlotKind].max ? (
                <>
                  , full.{' '}
                  <button type="button" className="linkish" onClick={() => go('link')}>
                    Add slots
                  </button>
                </>
              ) : (
                ', full. Remove one to add another.'
              ))}
            </p>
            {items.length > 12 && (
              <div className="search">
                <Icon name="search" size={16} />
                <input className="input" type="search" data-search placeholder={`Search ${def.label.toLowerCase()}`} aria-label={`Search ${def.label.toLowerCase()}`} value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
            )}
          </div>
          {shown.length ? (
            <ul className="slots">
              {shown.map((i) => (
                <li key={i.index}>
                  <button type="button" className="slot" aria-pressed={i.index === item?.index} aria-label={`${title(i)}${stacks(pouch) && i.count > 0 ? `, ${i.count}` : ''}${i.equipped ? ', equipped' : ''}`} onClick={() => (setAt(i.index), setSheet(true))}>
                    <ItemIcon id={i.id} effect={i.effect} />
                    {i.fuse && (
                      <span className="slot-fuse">
                        <ItemIcon id={i.fuse} size={26} />
                      </span>
                    )}
                    {i.equipped && <span className="slot-worn" title="Equipped" />}
                    <SlotNote pouch={pouch} item={i} />
                  </button>
                </li>
              ))}
              {!q && GEAR.has(pouch) && Array.from({ length: Math.max(0, limit - items.length) }, (_, k) => <li key={`e${k}`} className="slot slot-empty" aria-hidden="true" />)}
            </ul>
          ) : (
            <p className="empty">{q ? 'Nothing matches that search.' : `This pouch is empty. Add your first ${def.one}.`}</p>
          )}
        </section>
        {item && (
          <Inspector
            key={`${pouch}-${item.index}-${item.id}`}
            pouch={pouch}
            item={item}
            open={sheet}
            onClose={() => setSheet(false)}
            onRemove={() => {
              setSheet(false)
              if (edit(`Removed ${plainName(item.id)}`, (sf) => removeItem(sf, pouch, item.index))) setAt(Math.max(0, item.index - 1))
            }}
          />
        )}
      </div>

      {adding && (
        <ItemPicker
          title={`Add ${/^[aeiou]/.test(def.one) ? 'an' : 'a'} ${def.one}`}
          groups={[{ label: '', items: addable(pouch).map((i) => ({ id: i.id, name: plainName(i.id) })) }]}
          have={new Set(pouch === 'key' || pouch === 'armors' ? items.map((i) => armorTier(i.id)?.ids[0] ?? i.id) : [])}
          onClose={() => setAdding(false)}
          onPick={(id) => {
            let slot = 0
            if (edit(`Added ${plainName(id)}`, (sf) => void (slot = addItem(sf, pouch, id)))) {
              setAt(slot)
              setQuery('')
              toast(`Added ${plainName(id)}.`)
              setAdding(false)
            }
          }}
        />
      )}
    </div>
  )
}

/** Items worth offering: armor at its base level only, and nothing the game never names. */
function addable(pouch: PouchId) {
  return CATALOG[pouch].filter((i) => !i.special && (pouch !== 'armors' || (armorTier(i.id)?.level ?? 0) === 0))
}

/** Many world objects share a name (three kinds of "Board"); one of each is enough to choose from. */
const oncePerName = <T extends { name: string }>(items: T[]) => [...new Map(items.map((i) => [i.name, i])).values()]
const fusables = (kind: string) => FUSABLES.filter((f) => f.kind === kind)
/** What the game lets you fuse: pouch materials with monster and boss parts first (the strong ones), other gear and loose objects.
 * Zonai devices and Opal are left out: nobody knows yet what the save should hold for a fresh one. */
const FUSE_GROUPS = [
  { label: 'Materials', items: oncePerName([...fusables('Material'), ...addable('materials').map((i) => ({ id: i.id, name: plainName(i.id) }))]).sort((a, b) => +b.id.startsWith('Item_Enemy') - +a.id.startsWith('Item_Enemy')) },
  { label: 'Weapons', items: addable('weapons').map((i) => ({ id: i.id, name: plainName(i.id) })) },
  { label: 'Shields', items: addable('shields').map((i) => ({ id: i.id, name: plainName(i.id) })) },
  { label: 'Objects', items: oncePerName(fusables('Object')) },
].map((g) => ({ ...g, items: g.items.filter((i) => freshFuseLife(i.id) !== null) }))

function SlotNote({ pouch, item }: { pouch: PouchId; item: PouchItem }) {
  if (GEAR.has(pouch)) {
    const share = Math.min(1, item.life / maxDurability(item))
    return (
      <span className={`slot-life${share < 0.25 ? ' is-low' : ''}`}>
        <i style={{ width: `${Math.max(4, share * 100)}%` }} />
      </span>
    )
  }
  if (pouch === 'armors') {
    const tier = armorTier(item.id)
    return tier?.level ? (
      <span className="slot-stars" title={`Level ${tier.level}`}>
        {Array.from({ length: tier.level }, (_, k) => (
          <Icon key={k} name="star" size={14} />
        ))}
      </span>
    ) : null
  }
  return item.count > 1 || (stacks(pouch) && item.count > 0) ? <span className="slot-count num">{item.count}</span> : null
}

function Inspector({ pouch, item, open, onClose, onRemove }: { pouch: PouchId; item: PouchItem; open: boolean; onClose: () => void; onRemove: () => void }) {
  const { edit } = useSession()
  const name = plainName(item.id)
  const set = (label: string, patch: ItemPatch) => edit(`${name}: ${label}`, (sf) => updateItem(sf, pouch, item.index, patch))
  return (
    <aside className={`inspector${open ? ' is-open' : ''}`} aria-label={name}>
      <button type="button" className="btn btn-ghost icon-btn inspector-close" aria-label="Close" onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="inspector-head">
        <ItemIcon id={item.id} effect={item.effect} size={96} />
        <div>
          <h2>{name}</h2>
          {item.equipped && <span className="tag tag-brass">Equipped</span>}
        </div>
      </div>
      {GEAR.has(pouch) && <GearFields pouch={pouch as 'weapons' | 'bows' | 'shields'} item={item} />}
      {pouch === 'armors' && <ArmorFields item={item} />}
      {pouch === 'food' && <MealFields item={item} set={set} />}
      {(stacks(pouch) ? pouch !== 'key' || isCountable(item.id) : false) && (
        <>
          <NumberField label="How many" value={item.count} min={1} max={MAX_COUNT} onChange={(v) => set(`${v}`, { count: v })} />
          <button type="button" className="btn btn-s" style={{ justifySelf: 'start' }} disabled={item.count >= MAX_COUNT} onClick={() => set(`${MAX_COUNT}`, { count: MAX_COUNT })}>
            Fill to {MAX_COUNT}
          </button>
        </>
      )}
      {pouch === 'key' && !isCountable(item.id) && <p className="soft small">You have it or you don’t; the game does not count this one. Removing story items can break quests.</p>}
      {pouch !== 'arrows' && (
        <button type="button" className="btn btn-danger btn-s inspector-remove" onClick={onRemove}>
          <Icon name="trash" size={16} /> Remove
        </button>
      )}
    </aside>
  )
}

function GearFields({ pouch, item }: { pouch: 'weapons' | 'bows' | 'shields'; item: PouchItem }) {
  const { edit } = useSession()
  const [fusing, setFusing] = useState(false)
  const name = plainName(item.id)
  const max = maxDurability(item)
  const options = MODIFIERS[pouch]!
  const bonus = byHash(options, item.effect)
  const pristine = pouch === 'weapons' ? pristineOf(item.id) : undefined
  const apply = (label: string, fn: Parameters<typeof edit>[1]) => edit(`${name}: ${label}`, fn)

  return (
    <>
      <div className="stack-s">
        <div className="row-between">
          <span className="field-label">Durability</span>
          <span className="num">
            {item.life.toLocaleString('en-US')} <span className="faint">/ {max.toLocaleString('en-US')}</span>
          </span>
        </div>
        <Slider label="Durability" value={Math.min(item.life, max)} min={1} max={Math.max(2, max)} step={1} onChange={(v) => apply(`durability ${v}`, (sf) => updateItem(sf, pouch, item.index, { life: v }))} />
        <div className="row">
          <button type="button" className="btn btn-s" disabled={!needsRepair(pouch, item)} onClick={() => apply('repaired', (sf) => updateItem(sf, pouch, item.index, repaired(pouch, item)))}>
            <Icon name="wrench" size={16} /> Repair
          </button>
          {pristine && (
            <button
              type="button"
              className="btn btn-s"
              title="Swaps the gloom-worn version for the undamaged one"
              onClick={() =>
                apply('undecayed', (sf) => {
                  updateItem(sf, pouch, item.index, { id: pristine })
                  updateItem(sf, pouch, item.index, repaired(pouch, { ...item, id: pristine }))
                })
              }
            >
              <Icon name="star" size={16} /> Remove decay
            </button>
          )}
        </div>
      </div>

      <div className="map-pair">
        <div className="field">
          <label className="field-label" htmlFor="bonus">
            Bonus
          </label>
          <select id="bonus" className="input" value={bonus?.key ?? ''} onChange={(e) => apply(byHash(options, hash(e.target.value))!.label.toLowerCase(), (sf) => setBonus(sf, pouch, item.index, hash(e.target.value), Math.max(1, item.effectValue)))}>
            {!bonus && <option value="">Special</option>}
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {item.effect !== hash('None') && (
          <div className="bonus-value">
            <NumberField label="Amount" value={Math.max(0, item.effectValue)} min={1} max={9999} onChange={(v) => apply(`bonus ${v}`, (sf) => setBonus(sf, pouch, item.index, item.effect, v))} />
          </div>
        )}
      </div>

      {pouch !== 'bows' && (
        <div className="stack-s">
          <span className="field-label">Fused with</span>
          <button type="button" className="fuse-pick" onClick={() => setFusing(true)}>
            {item.fuse ? <ItemIcon id={item.fuse} size={36} /> : <Icon name="plus" size={20} />}
            <span>{item.fuse ? itemName(item.fuse) : 'Nothing'}</span>
            <span className="soft small">Change</span>
          </button>
          {item.fuse && (
            <button type="button" className="linkish small" style={{ justifySelf: 'start' }} onClick={() => apply('fused item removed', (sf) => setFuse(sf, pouch, item.index, ''))}>
              Take it off
            </button>
          )}
        </div>
      )}
      {fusing && pouch !== 'bows' && (
        <ItemPicker
          title={`Fuse something to ${name}`}
          groups={FUSE_GROUPS}
          onClose={() => setFusing(false)}
          onPick={(id) => {
            apply(`fused with ${fusable(id)?.name ?? itemName(id)}`, (sf) => setFuse(sf, pouch, item.index, id))
            setFusing(false)
          }}
        />
      )}
    </>
  )
}

function ArmorFields({ item }: { item: PouchItem }) {
  const { edit } = useSession()
  const tier = armorTier(item.id)
  const name = plainName(item.id)
  const dye = byHash(DYES, item.dye)
  return (
    <>
      <div className="stack-s">
        <span className="field-label">Great Fairy upgrades</span>
        {tier ? (
          <div className="stars" role="radiogroup" aria-label="Upgrade level">
            {[1, 2, 3, 4].map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={tier.level === l}
                aria-label={`Level ${l}`}
                className={tier.level >= l ? 'is-full' : undefined}
                onClick={() => edit(`${name}: level ${tier.level === l ? l - 1 : l}`, (sf) => updateItem(sf, 'armors', item.index, { id: tier.ids[tier.level === l ? l - 1 : l] }))}
              >
                <Icon name="star" size={28} />
              </button>
            ))}
          </div>
        ) : (
          <p className="soft small">This piece cannot be upgraded.</p>
        )}
      </div>
      {isDyeable(item.id) && (
        <fieldset className="dyes">
          <legend className="field-label">Dye: {dye?.label ?? 'Original'}</legend>
          {DYES.map((d) => (
            <label key={d.key} title={d.label}>
              <input type="radio" name="dye" checked={dye?.key === d.key} onChange={() => edit(`${name}: ${d.key === 'None' ? 'original color' : `dyed ${d.label.toLowerCase()}`}`, (sf) => updateItem(sf, 'armors', item.index, { dye: hash(d.key) }))} />
              <span className={d.key === 'None' ? 'dye-none' : undefined} style={{ background: d.color }} />
              <span className="visually-hidden">{d.label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  )
}

function MealFields({ item, set }: { item: PouchItem; set: (label: string, patch: ItemPatch) => void }) {
  const effect = byHash(FOOD_EFFECTS, item.effect)
  const none = !effect || effect.key === 'None'
  return (
    <>
      <NumberField label="Hearts it restores" value={Math.max(0, item.hearts) / 4} min={0} max={40} step={0.25} hint="Quarter hearts are allowed." onChange={(v) => set(`${v} hearts`, { hearts: Math.round(v * 4) })} />
      <div className="field">
        <label className="field-label" htmlFor="effect">
          Effect
        </label>
        <select
          id="effect"
          className="input"
          value={effect?.key ?? ''}
          onChange={(e) => {
            const next = FOOD_EFFECTS.find((f) => f.key === e.target.value)!
            const level = next.key === 'None' ? 0 : Math.min(next.max, Math.max(1, next.max > 3 ? next.max / 4 : item.effectValue))
            set(next.label.toLowerCase(), { effect: hash(next.key), effectValue: level, effectTime: next.timed ? Math.max(60, item.effectTime) : 0 })
          }}
        >
          {!effect && <option value="">Special</option>}
          {FOOD_EFFECTS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      {!none && (
        <div className="two-fields">
          <NumberField label={effect.max > 3 ? 'Amount' : 'Level'} value={Math.max(0, item.effectValue)} min={1} max={effect.max} onChange={(v) => set(`level ${v}`, { effectValue: v })} />
          {effect.timed && <NumberField label="Minutes" value={Math.max(0, item.effectTime) / 60} min={0.5} max={30} step={0.5} onChange={(v) => set(`${v} minutes`, { effectTime: Math.round(v * 60) })} />}
        </div>
      )}
      <NumberField label="Sells for" value={Math.max(0, item.price)} min={0} max={9999} suffix="rupees" onChange={(v) => set(`price ${v}`, { price: v })} />
    </>
  )
}

function ItemPicker({ title: heading, groups, have, onPick, onClose }: { title: string; groups: { label: string; items: { id: string; name: string }[] }[]; have?: ReadonlySet<string>; onPick: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(140)
  const [group, setGroup] = useState(groups[0].label)
  const q = useDeferredValue(query.trim().toLowerCase())
  useEffect(() => setLimit(140), [q, group])
  // A search looks through every group; without one, only the chosen group is listed.
  const found = groups.filter((g) => q || g.label === group).map((g) => ({ ...g, items: q ? g.items.filter((i) => i.name.toLowerCase().includes(q)) : g.items })).filter((g) => g.items.length)
  const total = found.reduce((n, g) => n + g.items.length, 0)
  let left = limit
  const sections: ReactNode[] = found.map((g) => {
    const part = g.items.slice(0, left)
    left -= part.length
    return part.length ? (
      <section key={g.label}>
        {q && g.label && <h3>{g.label}</h3>}
        <ul className="picker-list">
          {part.map((i) => (
            <li key={i.id}>
              <button type="button" disabled={have?.has(i.id)} onClick={() => onPick(i.id)}>
                <ItemIcon id={i.id} size={44} />
                <span>
                  {i.name}
                  {have?.has(i.id) && <span className="faint small"> (you have it)</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null
  })
  return (
    <Modal title={heading} onClose={onClose} wide>
      <div className="stack">
        <div className="search picker-search">
          <Icon name="search" size={16} />
          <input className="input" type="search" autoFocus placeholder={`Search ${count(groups.reduce((n, g) => n + g.items.length, 0), 'item')}`} aria-label="Search items" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {!q && groups.length > 1 && <Tabs label="Kind of item" tabs={groups.map((g) => ({ id: g.label, label: g.label }))} value={group} onChange={setGroup} />}
        {total ? sections : <p className="empty">No item has that name.</p>}
        {total > limit && (
          <button type="button" className="btn" onClick={() => setLimit(limit + 200)}>
            Show more
          </button>
        )}
      </div>
    </Modal>
  )
}
