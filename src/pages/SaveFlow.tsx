import { useMemo, useState, type ReactNode } from 'react'
import { useSession } from '../state/session'
import type { Prefs } from '../state/prefs'
import { CopyButton, Modal, Notice, Tabs } from '../ui/controls'
import { Icon } from '../ui/Icon'
import { downloadBytes, editedFileName, makeBackupZip, putBackCommand, type ShellKind } from '../lib/fs/export'
import { SaveChangedError, writeInPlace } from '../lib/fs/folder'
import { detectOs, platformById, resolveSaveRoot } from '../lib/platforms'
import { count } from '../lib/save/completion'

type Phase = 'confirm' | 'putback' | 'done'
const TARGET = 'progress.sav'

export function SaveFlow({ prefs, setPrefs, onClose }: { prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void; onClose: () => void }) {
  const { session, markBackupDone, markSaved, toast } = useSession()
  const [phase, setPhase] = useState<Phase>('confirm')
  const [closed, setClosed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [download, setDownload] = useState<{ name: string; newMtime: number; bytes: Uint8Array } | null>(null)
  const [byHand, setByHand] = useState(false)
  if (!session) return null
  const { slot, gd, changes } = session
  const direct = !!slot.entry.dirHandle

  /** Browsers make a picked file unreadable once it changes on disk, which tells us the game saved. */
  const stillUnchanged = async () => {
    if (slot.savedByEditor) return true
    try {
      await slot.entry.progress.slice(0, 16).arrayBuffer()
      return slot.entry.progress.lastModified === slot.mtime
    } catch {
      return false
    }
  }

  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
    } catch (e) {
      setError(e instanceof SaveChangedError || e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const backup = () =>
    run(async () => {
      const zip = await makeBackupZip(slot.entry, slot.originalBytes ?? slot.bytes!, slot.mtime)
      downloadBytes(zip.bytes, zip.name, 'application/zip')
      markBackupDone()
    })

  const save = () =>
    run(async () => {
      if (!(await stillUnchanged())) {
        throw new Error('The game saved this slot after you opened it, so your edits belong to an older save. Open the save folder again and redo them.')
      }
      const bytes = gd.bytes.slice()
      if (direct) {
        await writeInPlace(slot.entry, bytes, slot.mtime)
        const fresh = await (await slot.entry.dirHandle!.getFileHandle(TARGET)).getFile()
        markSaved({ bytes, newMtime: fresh.lastModified })
        setPhase('done')
        toast('Saved into your save folder.')
      } else {
        const now = new Date()
        const name = editedFileName(slot.entry, now)
        downloadBytes(bytes, name)
        setDownload({ name, newMtime: Math.floor(now.getTime() / 1000), bytes })
        setPhase('putback')
      }
    })

  const title = phase === 'putback' ? 'Put the edited save in place' : phase === 'done' ? 'Your save is ready' : 'Save your changes'
  return (
    <Modal title={title} onClose={onClose} wide={phase === 'putback'}>
      {phase === 'confirm' && session.needsReload && !session.dirty && (
        <Notice kind="warn">You put the last file back by hand. Open the save folder again before you make more changes, so the editor can tell if the game saves in between.</Notice>
      )}
      {phase === 'confirm' && (session.dirty || !session.needsReload) && (
        <div className="stack">
          <div className="change-list">
            <strong>{count(changes.length, 'change')}</strong>
            <ul>
              {changes.slice(-8).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
              {changes.length > 8 && <li>and {changes.length - 8} earlier</li>}
            </ul>
          </div>
          {!gd.version.verified && (
            <Notice kind="warn">This save comes from game version {gd.version.label}, which this editor has not been tested with. Keep the backup.</Notice>
          )}
          <Step done={session.backupDone} title="Back up the original save" text="Keep this zip. “Restore a backup” puts it back.">
            <button type="button" className={`btn${session.backupDone ? '' : ' btn-primary'}`} disabled={busy || session.backupDone} onClick={backup}>
              <Icon name={session.backupDone ? 'check' : 'download'} /> {session.backupDone ? 'Backed up' : 'Download backup'}
            </button>
          </Step>
          <label className="check save-closed">
            <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} />
            <span>
              <strong>The game is closed</strong>
              <span className="soft"> A running game can overwrite the edited save when it quits.</span>
            </span>
          </label>
          <Step
            title={direct ? 'Write the edited save' : 'Get the edited save'}
            text={!session.backupDone ? 'Back up first.' : !closed ? 'Quit the game, then tick the box above.' : direct ? 'It goes straight into the folder you opened.' : 'Then one command puts it into your save folder.'}
          >
            <button type="button" className={`btn${session.backupDone ? ' btn-primary' : ''}`} disabled={!closed || !session.backupDone || busy} onClick={save}>
              <Icon name="save" /> {busy ? 'Working…' : direct ? 'Save into folder' : 'Download edited save'}
            </button>
          </Step>
          {error && <Notice kind="danger">{error}</Notice>}
        </div>
      )}

      {phase === 'putback' && download && (
        <PutBack
          prefs={prefs}
          setPrefs={setPrefs}
          fileName={download.name}
          newMtime={download.newMtime}
          onDone={(usedCommand) => {
            markSaved({ bytes: download.bytes, newMtime: usedCommand ? download.newMtime * 1000 : undefined })
            setByHand(!usedCommand)
            setPhase('done')
          }}
        />
      )}

      {phase === 'done' && (
        <div className="stack">
          <p className="soft">Start the game and load this save. If anything looks wrong, close the game and use “Restore a backup” with the zip you downloaded.</p>
          {byHand && (
            <Notice kind="warn">Open the save folder here again before you make more changes. Then the editor can still tell if the game saves in between.</Notice>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Keep editing
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Step({ title, text, done, children }: { title: string; text: string; done?: boolean; children: ReactNode }) {
  return (
    <div className="save-step">
      <div>
        <strong className={done ? 'good' : undefined}>{title}</strong>
        <p className="soft small">{text}</p>
      </div>
      {children}
    </div>
  )
}

export const SHELL_FOR_OS: Record<string, ShellKind> = { macOS: 'mac', Windows: 'windows', Linux: 'linux' }
export const TERMINAL_HOW: Record<ShellKind, string> = {
  windows: 'Open PowerShell: press the Windows key, type PowerShell, press Enter.',
  linux: 'Open a terminal (Ctrl + Alt + T on most systems).',
  mac: 'Open Terminal: press ⌘ Space, type Terminal, press Return.',
}

export const defaultDownloads = (shell: ShellKind | null) => (shell === 'windows' ? '~\\Downloads' : '~/Downloads')
export function DownloadsField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <details>
      <summary className="small">My downloads go to another folder</summary>
      <div className="field" style={{ marginTop: 8 }}>
        <label className="field-label" htmlFor="dl-dir">
          Downloads folder
        </label>
        <input id="dl-dir" className="input mono" value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </details>
  )
}

function PutBack({ prefs, setPrefs, fileName, newMtime, onDone }: { prefs: Prefs; setPrefs: (p: Partial<Prefs>) => void; fileName: string; newMtime: number; onDone: (usedCommand: boolean) => void }) {
  const { session } = useSession()
  const slot = session!.slot
  const folder = slot.folder
  const platform = platformById(prefs.platform)
  const variant = platform?.variants.find((v) => v.os === prefs.os) ?? platform?.variants[0]
  const shell: ShellKind | null = platform?.id === 'switch' ? null : (variant?.shell ?? SHELL_FOR_OS[detectOs()] ?? 'mac')
  const lone = !slot.entry.id
  const slotId = slot.entry.id

  const guessed = useMemo(() => (variant ? resolveSaveRoot(variant.pickPath, folder.pickedName, folder.rootDir) : null), [variant, folder])
  const mirror = useMemo(() => (variant && folder.mirrorRootDir ? resolveSaveRoot(variant.pickPath, folder.pickedName, folder.mirrorRootDir) : null), [variant, folder])
  const storeKey = `${prefs.platform ?? 'none'}|${folder.rootDir}`
  const [root, setRoot] = useState(prefs.customRoot[storeKey] || (lone ? '' : guessed) || '')
  const [downloads, setDownloads] = useState(defaultDownloads(shell))
  const [how, setHow] = useState<'command' | 'hand'>(shell ? 'command' : 'hand')

  const remember = (v: string, stored = v) => {
    setRoot(v)
    setPrefs({ customRoot: { ...prefs.customRoot, [storeKey]: stored } })
  }

  const cmd =
    shell && root.trim()
      ? putBackCommand({
          shell,
          saveRoot: root.trim(),
          slotId,
          files: [{ downloaded: fileName, target: TARGET }],
          loadedMtime: slot.mtime,
          newMtime,
          downloadsDir: downloads.trim() || undefined,
          processName: platform?.processName,
          mirrorRoot: mirror ?? undefined,
        })
      : null

  return (
    <div className="stack">
      <p className="soft">
        <code>{fileName}</code> is in your Downloads folder. Browsers may not write into game folders, so this last step is yours.
      </p>
      {shell && (
        <Tabs
          label="How to put the file back"
          value={how}
          onChange={setHow}
          tabs={[
            { id: 'command', label: 'With one command' },
            { id: 'hand', label: 'By hand' },
          ]}
        />
      )}

      {how === 'command' && shell && (
        <>
          <div className="field">
            <label className="field-label" htmlFor="save-root">
              {lone ? 'Folder that holds this progress.sav' : `Save folder (the one that holds ${slotId})`}
            </label>
            <input id="save-root" className="input mono" value={root} placeholder={variant?.pickPath ?? 'Paste the full path of your save folder'} onChange={(e) => remember(e.target.value)} />
            {guessed && !lone && root.trim() !== guessed ? (
              <button type="button" className="linkish small" style={{ justifySelf: 'start' }} onClick={() => remember(guessed, '')}>
                Use the detected path
              </button>
            ) : (
              (!guessed || lone) && (
                <span className="field-hint">
                  {shell === 'mac'
                    ? 'In Finder, right-click the folder, hold Option, choose “Copy … as Pathname” and paste it here.'
                    : shell === 'windows'
                      ? 'In File Explorer, click the address bar, copy the path and paste it here.'
                      : 'Copy the folder path from your file manager and paste it here.'}
                </span>
              )
            )}
          </div>
          {cmd ? (
            <>
              <ol className="steps soft">
                <li>{TERMINAL_HOW[shell]}</li>
                <li>Copy this command, paste it there and press {shell === 'mac' ? 'Return' : 'Enter'}.</li>
              </ol>
              <div className="code-block">{cmd}</div>
              <div className="row-between">
                <CopyButton text={cmd} label="Copy command" primary />
                <button type="button" className="btn" onClick={() => onDone(true)}>
                  <Icon name="check" /> It printed “Done”
                </button>
              </div>
              <p className="faint small">
                If the line starts with “Stopped”, nothing was changed and it says why: wrong folder, file not in Downloads, the game is running, or the game saved again.
              </p>
            </>
          ) : (
            <Notice kind="warn">Paste the path of your save folder to get the command.</Notice>
          )}
          <DownloadsField value={downloads} onChange={setDownloads} />
        </>
      )}

      {how === 'hand' && (
        <>
          <ol className="steps soft">
            {shell ? (
              <>
                <li>
                  Open {lone ? 'the folder you took progress.sav from' : 'your save folder'}
                  {root ? ':' : '.'}
                  {root && (
                    <span className="path" style={{ marginTop: 6 }}>
                      <code>{root}</code>
                      <CopyButton text={root} small />
                    </span>
                  )}
                  {shell === 'mac' && root && ' In Finder press ⌘ ⇧ G, paste the path and press Return.'}
                </li>
                {slotId && (
                  <li>
                    Open <strong>{slotId}</strong>.
                  </li>
                )}
                <li>
                  Rename the old <code>{TARGET}</code> to <code>progress_old.sav</code>.
                </li>
                <li>
                  Move <code>{fileName}</code> in and rename it to <code>{TARGET}</code>.
                </li>
                {mirror && (
                  <li>
                    Ryujinx keeps a second copy. Do the same in <code>{mirror}</code>.
                  </li>
                )}
              </>
            ) : (
              <>
                <li>On the SD card, open the backup folder you made with JKSV or Checkpoint, then {slotId || 'the slot folder'}.</li>
                <li>
                  Replace <code>{TARGET}</code> there with <code>{fileName}</code>, renamed to <code>{TARGET}</code>.
                </li>
                <li>Put the card back and use Restore in JKSV or Checkpoint.</li>
              </>
            )}
          </ol>
          <div className="modal-actions">
            <button type="button" className="btn btn-primary" onClick={() => onDone(false)}>
              <Icon name="check" /> I replaced the file
            </button>
          </div>
        </>
      )}
    </div>
  )
}
