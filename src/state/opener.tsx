import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSession } from './session'
import { canPickWritableFolder, filesFromDrop, filesFromInput, pickWritableFolder } from '../lib/fs/folder'

interface Opener {
  openFolder: () => void
  openFile: () => void
  /** Chrome only, and only for folders Chrome lets a page write to (a copy, an SD card). */
  openDirect: (() => void) | null
}
const Ctx = createContext<Opener | null>(null)
export const useOpener = () => useContext(Ctx)!

/** File pickers and the drop target. A save folder can be dropped anywhere on the page. */
export function OpenerProvider({ onLoaded, children }: { onLoaded: () => void; children: ReactNode }) {
  const { loadFiles, session, toast } = useSession()
  const folder = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const busy = !!session

  const finish = useCallback(
    (n: number) => {
      if (n) onLoaded()
      else toast('No Tears of the Kingdom save in there. Open the folder that holds slot_00, slot_01 and so on.', 'error')
    },
    [onLoaded, toast],
  )

  useEffect(() => {
    const files = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files') && !busy && !document.querySelector('[data-own-drop]')
    const onOver = (e: DragEvent) => {
      if (!files(e)) return
      e.preventDefault()
      setOver(true)
    }
    const onLeave = (e: DragEvent) => e.relatedTarget === null && setOver(false)
    const onDrop = async (e: DragEvent) => {
      if (!files(e)) return
      e.preventDefault()
      setOver(false)
      finish(await loadFiles(await filesFromDrop(e.dataTransfer!)))
    }
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [busy, loadFiles, finish])

  const api = useMemo<Opener>(
    () => ({
      openFolder: () => folder.current?.click(),
      openFile: () => file.current?.click(),
      openDirect: canPickWritableFolder()
        ? async () => {
            try {
              finish(await loadFiles(await pickWritableFolder()))
            } catch (e) {
              if ((e as Error).name === 'AbortError') return
              toast('Chrome does not let a page write to that folder. Use "Open save folder"; you get a one-line command to put the file back.', 'error')
            }
          }
        : null,
    }),
    [finish, loadFiles, toast],
  )

  const pick = async (input: HTMLInputElement) => {
    if (input.files?.length) finish(await loadFiles(filesFromInput(input.files)))
    input.value = ''
  }

  return (
    <Ctx.Provider value={api}>
      {children}
      <input ref={folder} type="file" hidden multiple aria-label="Save folder" {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} onChange={(e) => pick(e.currentTarget)} />
      <input ref={file} type="file" hidden accept=".sav" aria-label="Save file" onChange={(e) => pick(e.currentTarget)} />
      {over && (
        <div className="drop-veil" aria-hidden="true">
          <p>Drop your save folder</p>
        </div>
      )}
    </Ctx.Provider>
  )
}
