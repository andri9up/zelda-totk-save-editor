import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { iconPathFor } from '../lib/data/items'

/** Picture of an item; falls back to a plain block when there is no picture for it. */
export function ItemIcon({ id, effect, size = 56 }: { id: string; effect?: number; size?: number }) {
  const src = `${import.meta.env.BASE_URL}${iconPathFor(id, effect)}`
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (failed)
    return (
      <span className="item-block" style={{ width: size, height: size }} aria-hidden="true">
        <Icon name="fused" size={Math.round(size * 0.62)} />
      </span>
    )
  return <img src={src} width={size} height={size} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setFailed(true)} />
}
