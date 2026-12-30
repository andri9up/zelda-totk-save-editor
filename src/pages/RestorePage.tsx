import { useRef, useState } from 'react'
import { backupFromFiles, downloadBytes, putBackCommand, readBackupZip, stamp, type BackupContents } from '../lib/fs/export'
import { formatDateTime, formatRelative, readCaption } from '../lib/save/slot'
import { SaveFile } from '../lib/save/savefile'
import { detectOs, platformById } from '../lib/platforms'
import type { Prefs } from '../state/prefs'
import { CopyButton, Notice } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { defaultDownloads, DownloadsField, SHELL_FOR_OS, TERMINAL_HOW } from './SaveFlow'

interface RestoreSlot {
  id: string
  files: Record<string, Uint8Array>
  savedAt: number | null
  location: string
  ok: boolean
}

function inspect(contents: BackupContents): RestoreSlot[] {
  return contents.slots.map((s) => {
    const out: RestoreSlot = { id: s.id, files: s.files, savedAt: null, location: '', ok: true }
    try {
      SaveFile.parse(s.files['progress.sav'])
    } catch {
      out.ok = false
    }
    try {
      const c = s.files['caption.sav'] && readCaption(s.files['caption.sav'])
      if (c) Object.assign(out, { savedAt: c.savedAt, location: c.location })
    } catch {
      /* the caption is only a description */
    }
    return out
  })
}

export function RestorePage({ prefs }: { prefs: Prefs }) {
  const zip = useRef<HTMLInputElement>(null)
  const folder = useRef<HTMLInputElement>(null)
  const [slots, setSlots] = useState<RestoreSlot[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [got, setGot] = useState<Record<string, { name: string; target: string }[]>>({})
  const platform = platformById(prefs.platform)
  const variant = platform?.variants.find((v) => v.os === prefs.os) ?? platform?.variants[0]
  const shell = platform?.id === 'switch' ? null : (variant?.shell ?? SHELL_FOR_OS[detectOs()])
  const known = Object.entries(prefs.customRoot).find(([k, v]) => k.startsWith(`${prefs.platform ?? 'none'}|`) && v)?.[1]
  const [root, setRoot] = useState(known ?? (platform?.id === 'nxnative' ? variant!.pickPath : ''))

  const [downloads, setDownloads] = useState(defaultDownloads(shell ?? null))

  const open = async (files: File[]) => {
    setError(null)
    setGot({})
    try {
      let contents: BackupContents
      if (files.length === 1 && /\.zip$/i.test(files[0].name)) contents = readBackupZip(new Uint8Array(await files[0].arrayBuffer()))
      else {
        const all: Record<string, Uint8Array> = {}
        for (const f of files) all[(f as File & { webkitRelativePath?: string }).webkitRelativePath || `save/${f.name}`] = new Uint8Array(await f.arrayBuffer())
        contents = backupFromFiles(all)
      }
      if (!contents.slots.length) throw new Error('There is no Tears of the Kingdom save in this backup.')
      setSlots(inspect(contents))
    } catch (e) {
      setSlots(null)
      setError(e instanceof Error ? e.message : 'This zip could not be read.')
    }
  }

  /** One file per click: browsers block a second automatic download. */
  const get = (s: RestoreSlot, target: string) => {
    const name = `TotK-restore-${s.id}-${stamp()}-${target}`
    downloadBytes(s.files[target], name)
    setGot((g) => ({ ...g, [s.id]: [...(g[s.id] ?? []).filter((f) => f.target !== target), { name, target }] }))
  }

  const pick = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? [])
    if (files.length) open(files)
    input.value = ''
  }

  return (
    <div
      className="page page-narrow stack-l"
      data-own-drop
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const files = Array.from(e.dataTransfer.files)
        if (files.length) open(files)
      }}
    >
      <section className="stack">
        <h1>Restore a backup</h1>
        <p className="soft">
          Before your first save the editor downloads a zip of the original, named like <code>TotK-backup-slot_01-….zip</code>. Open it here, or drop it on this page, to put
          that save back.
        </p>
        <div className="row">
          <button type="button" className="btn btn-primary btn-big" onClick={() => zip.current?.click()}>
            <Icon name="restore" size={20} /> Open backup zip
          </button>
          <button type="button" className="btn btn-big" onClick={() => folder.current?.click()}>
            <Icon name="folder" size={20} /> Open unzipped folder
          </button>
        </div>
        <p className="faint small">Safari unzips downloads by itself. In that case open the folder.</p>
        <input ref={zip} type="file" accept=".zip,application/zip" hidden aria-label="Backup zip" onChange={(e) => pick(e.currentTarget)} />
        <input ref={folder} type="file" hidden multiple aria-label="Backup folder" {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} onChange={(e) => pick(e.currentTarget)} />
      </section>

      {error && <Notice kind="danger">{error}</Notice>}

      {slots && (
        <section className="stack">
          <Notice kind="warn">Close the game before you restore.{platform?.id === 'ryujinx' && ' Ryujinx keeps two copies of a save, in folders “0” and “1”. Restore both.'}</Notice>
          {shell && (
            <div className="field">
              <label className="field-label" htmlFor="restore-root">
                Save folder (the one that holds slot_00, slot_01…)
              </label>
              <input id="restore-root" className="input mono" value={root} placeholder="Paste the full path of your save folder" onChange={(e) => setRoot(e.target.value)} />
            </div>
          )}
          {shell && <DownloadsField value={downloads} onChange={setDownloads} />}
          {slots.map((s) => {
            const files = got[s.id]
            const cmd =
              files && shell && root.trim()
                ? putBackCommand({
                    shell,
                    saveRoot: root.trim(),
                    slotId: s.id === 'save' ? '' : s.id,
                    files: files.map((f) => ({ downloaded: f.name, target: f.target })),
                    downloadsDir: downloads.trim() || undefined,
                    processName: platform?.processName,
                  })
                : null
            return (
              <article key={s.id} className="restore-slot stack">
                <div className="row-between">
                  <div>
                    <h2>{s.location || s.id}</h2>
                    <p className="soft small">
                      {s.id}, {s.savedAt ? `saved ${formatDateTime(s.savedAt)} (${formatRelative(s.savedAt)})` : 'save time unknown'}
                    </p>
                  </div>
                  <div className="row">
                    <button type="button" className="btn btn-primary" disabled={!s.ok} onClick={() => get(s, 'progress.sav')}>
                      <Icon name="download" /> Get the save
                    </button>
                    {s.files['caption.sav'] && (
                      <button type="button" className="btn" disabled={!s.ok} onClick={() => get(s, 'caption.sav')}>
                        Get its picture for the load menu
                      </button>
                    )}
                  </div>
                </div>
                {!s.ok && <Notice kind="danger">The save in this backup is damaged and cannot be restored.</Notice>}
                {files &&
                  (cmd ? (
                    <>
                      <p className="soft small">
                        {TERMINAL_HOW[shell!]} Then paste this command:
                      </p>
                      <div className="code-block">{cmd}</div>
                      <div>
                        <CopyButton text={cmd} label="Copy command" primary />
                      </div>
                    </>
                  ) : (
                    <ul className="soft small" style={{ margin: 0, paddingLeft: 20 }}>
                      {files.map((f) => (
                        <li key={f.name}>
                          Copy <code>{f.name}</code> into {s.id} and rename it to <code>{f.target}</code>.
                        </li>
                      ))}
                      {!shell && <li>Then use Restore in JKSV or Checkpoint.</li>}
                    </ul>
                  ))}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
