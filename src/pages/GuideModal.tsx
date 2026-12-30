import { useState } from 'react'
import { useOpener } from '../state/opener'
import type { Prefs } from '../state/prefs'
import { PLATFORMS, detectOs, platformById } from '../lib/platforms'
import { CopyButton, Modal } from '../ui/controls'
import { Icon } from '../ui/Icon'

/** Asks where you play, shows the exact folder, and opens it from the same dialog. */
export function GuideModal({ prefs, onClose, onChoose }: { prefs: Prefs; onClose: () => void; onChoose: (platform: string, os: string | null) => void }) {
  const { openFolder } = useOpener()
  const [picked, setPicked] = useState<string | null>(prefs.platform)
  const [os, setOs] = useState<string | null>(prefs.os)
  const platform = platformById(picked)
  const variant = platform && (platform.variants.find((v) => v.os === os) ?? platform.variants.find((v) => v.os === detectOs()) ?? platform.variants[0])

  if (!platform || !variant)
    return (
      <Modal title="Where do you play Tears of the Kingdom?" onClose={onClose}>
        <ul className="platforms">
          {PLATFORMS.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  const v = p.variants.find((x) => x.os === detectOs()) ?? p.variants[0]
                  setPicked(p.id)
                  setOs(v.os)
                  onChoose(p.id, v.os)
                }}
              >
                <span>
                  <strong>{p.name}</strong>
                  <span className="soft small">{p.tagline}</span>
                </span>
                <Icon name="chevron" size={20} />
              </button>
            </li>
          ))}
        </ul>
        <p className="soft small" style={{ marginTop: 16 }}>
          Somewhere else?{' '}
          <button type="button" className="linkish" onClick={openFolder}>
            Open the folder yourself
          </button>
          . It is the one that holds slot_00, slot_01 and so on.
        </p>
      </Modal>
    )

  return (
    <Modal title={`Your save folder on ${platform.name}`} onClose={onClose}>
      <div className="stack">
        {platform.variants.length > 1 && (
          <div className="seg" role="radiogroup" aria-label="Your computer" style={{ justifySelf: 'start' }}>
            {platform.variants.map((v) => (
              <button
                key={v.os}
                type="button"
                role="radio"
                aria-checked={v.os === variant.os}
                onClick={() => {
                  setOs(v.os)
                  onChoose(platform.id, v.os)
                }}
              >
                {v.os}
              </button>
            ))}
          </div>
        )}
        <div className="path">
          <code>{variant.pickPath}</code>
          <CopyButton text={variant.pickPath} small />
        </div>
        <ol className="steps soft">
          {variant.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {platform.notes?.map((n) => (
          <p key={n} className="faint small">
            {n}
          </p>
        ))}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setPicked(null)}>
            I play somewhere else
          </button>
          <button type="button" className="btn btn-primary" onClick={openFolder}>
            <Icon name="folder" /> Open save folder
          </button>
        </div>
      </div>
    </Modal>
  )
}
