import { describe, expect, it } from 'vitest'
import { execFileSync, spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync, writeFileSync, mkdirSync, readFileSync, utimesSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { groupSaveFolders, type InputFile } from './folder'
import { putBackCommand, readBackupZip, cleanPastedPath, MSG } from './export'
import { resolveSaveRoot } from '../platforms'
import { zipSync } from 'fflate'

const f = (path: string): InputFile => ({ path, file: new File(['x'], path.split('/').pop()!) })

describe('groupSaveFolders', () => {
  it('finds slots in a picked "save" folder and ignores foreign files', () => {
    const folders = groupSaveFolders([
      f('save/slot_00/progress.sav'), f('save/slot_00/caption.sav'), f('save/slot_00/footprint.sav'), f('save/slot_00/notes.txt'),
      f('save/slot_01/progress.sav'), f('save/slot_01/caption.sav'),
      f('save/option.sav'), f('save/album/picture.jpg'),
    ])
    expect(folders).toHaveLength(1)
    expect(folders[0]).toMatchObject({ pickedName: 'save', rootDir: 'save' })
    expect(folders[0].slots.map((s) => s.id)).toEqual(['slot_00', 'slot_01'])
    expect(folders[0].slots[0].extras.map((x) => x.name)).toEqual(['caption.sav', 'footprint.sav'])
  })

  it('ignores save.work / save-backups when the title folder is picked', () => {
    const folders = groupSaveFolders([
      f('0100F2C0115B6000/save/slot_00/progress.sav'),
      f('0100F2C0115B6000/save.work/slot_00/progress.sav'),
      f('0100F2C0115B6000/save-backups/2026-11-28 start/save/slot_00/progress.sav'),
    ])
    expect(folders).toHaveLength(1)
    expect(folders[0].rootDir).toBe('0100F2C0115B6000/save')
  })

  it('pairs Ryujinx committed and working copies', () => {
    const folders = groupSaveFolders([f('save/0000000000000004/0/slot_01/progress.sav'), f('save/0000000000000004/1/slot_01/progress.sav')])
    expect(folders).toHaveLength(1)
    expect(folders[0]).toMatchObject({ rootDir: 'save/0000000000000004/0', mirrorRootDir: 'save/0000000000000004/1' })
  })

  it('accepts a lone progress.sav', () => {
    const folders = groupSaveFolders([f('progress.sav')])
    expect(folders[0].slots[0]).toMatchObject({ id: '', dir: '' })
  })
})

describe('resolveSaveRoot', () => {
  it('maps picked folders back to absolute paths', () => {
    const nx = '~/Library/Application Support/nxnative/0100F2C0115B6000/save'
    expect(resolveSaveRoot(nx, 'save', 'save')).toBe(nx)
    expect(resolveSaveRoot(nx, '0100F2C0115B6000', '0100F2C0115B6000/save')).toBe(nx)
    expect(resolveSaveRoot('%APPDATA%\\Ryujinx\\bis\\user\\save', 'save', 'save/0000000000000004/0')).toBe('%APPDATA%\\Ryujinx\\bis\\user\\save\\0000000000000004\\0')
    expect(resolveSaveRoot(nx, 'Desktop', 'Desktop/save')).toBeNull()
  })
})

describe('cleanPastedPath', () => {
  it('cleans what people paste', () => {
    expect(cleanPastedPath('  "C:\\Users\\me\\AppData\\Roaming\\Ryujinx\\bis\\user\\save\\"  ')).toBe('C:\\Users\\me\\AppData\\Roaming\\Ryujinx\\bis\\user\\save')
    expect(cleanPastedPath('/Users/me/Library/Application\\ Support/nxnative/0100F2C0115B6000/save/')).toBe('/Users/me/Library/Application Support/nxnative/0100F2C0115B6000/save')
    expect(cleanPastedPath('~\\Downloads')).toBe('~\\Downloads')
    expect(cleanPastedPath("'/tmp/a b'")).toBe('/tmp/a b')
  })
})

describe('readBackupZip', () => {
  it('reads slot folders from a backup', () => {
    const zip = zipSync({ 'slot_01/progress.sav': new Uint8Array([1]), 'slot_01/caption.sav': new Uint8Array([2]), 'README.txt': new Uint8Array([3]) })
    expect(readBackupZip(zip).slots).toEqual([{ id: 'slot_01', files: { 'progress.sav': new Uint8Array([1]), 'caption.sav': new Uint8Array([2]) } }])
  })
})

describe.skipIf(process.platform === 'win32')('putBackCommand (real shell)', () => {
  const setup = () => {
    const home = mkdtempSync(join(tmpdir(), 'totk-home-'))
    const root = join(home, 'Library/Application Support/nxnative/0100F2C0115B6000/save')
    mkdirSync(join(root, 'slot_01'), { recursive: true })
    mkdirSync(join(home, 'Downloads'))
    writeFileSync(join(root, 'slot_01/progress.sav'), 'old')
    utimesSync(join(root, 'slot_01/progress.sav'), 1795604983, 1795604983)
    writeFileSync(join(home, 'Downloads/TotK-slot_01-edited.sav'), 'new')
    return { home, root }
  }
  const shell = process.platform === 'darwin' ? 'mac' : 'linux'
  const cmd = (mtime: number) =>
    putBackCommand({
      shell,
      saveRoot: '~/Library/Application Support/nxnative/0100F2C0115B6000/save',
      slotId: 'slot_01',
      files: [{ downloaded: 'TotK-slot_01-edited.sav', target: 'progress.sav' }],
      loadedMtime: mtime,
      newMtime: 1795700000,
    })

  it('copies when the save is unchanged', () => {
    const { home, root } = setup()
    const out = execFileSync('/bin/sh', ['-c', cmd(1795604983_000)], { env: { HOME: home, PATH: process.env.PATH } }).toString()
    expect(out).toContain('Done')
    expect(readFileSync(join(root, 'slot_01/progress.sav'), 'utf8')).toBe('new')
    // stamped with the known time, so the next save from the editor can be checked again
    expect(Math.floor(statSync(join(root, 'slot_01/progress.sav')).mtimeMs / 1000)).toBe(1795700000)
  })

  it('says so when the downloaded file is missing', () => {
    const { home, root } = setup()
    const c = putBackCommand({ shell, saveRoot: '~/Library/Application Support/nxnative/0100F2C0115B6000/save', slotId: 'slot_01', files: [{ downloaded: 'nope.sav', target: 'progress.sav' }], loadedMtime: 1795604983_000 })
    const out = execFileSync('/bin/sh', ['-c', c], { env: { HOME: home, PATH: process.env.PATH } }).toString().trim()
    expect(out).toBe(MSG.noDownload)
    expect(readFileSync(join(root, 'slot_01/progress.sav'), 'utf8')).toBe('old')
  })

  it('says so when the save folder path is wrong', () => {
    const { home } = setup()
    const c = putBackCommand({ shell, saveRoot: '~/Library/Application Support/wrong', slotId: 'slot_01', files: [{ downloaded: 'TotK-slot_01-edited.sav', target: 'progress.sav' }], loadedMtime: 1795604983_000 })
    const out = execFileSync('/bin/sh', ['-c', c], { env: { HOME: home, PATH: process.env.PATH } }).toString().trim()
    expect(out).toBe(MSG.noSlot)
  })

  it('handles awkward folder names', () => {
    const home = mkdtempSync(join(tmpdir(), "totk 'q' $x `y`-"))
    const root = join(home, "my saves/it's \"here\" $HOME")
    mkdirSync(join(root, 'slot_02'), { recursive: true })
    mkdirSync(join(home, 'Downloads'))
    writeFileSync(join(root, 'slot_02/progress.sav'), 'old')
    writeFileSync(join(home, 'Downloads/e.sav'), 'new')
    const c = putBackCommand({ shell, saveRoot: root, slotId: 'slot_02', files: [{ downloaded: 'e.sav', target: 'progress.sav' }], downloadsDir: join(home, 'Downloads') })
    const out = execFileSync('/bin/sh', ['-c', c], { env: { HOME: '/nonexistent', PATH: process.env.PATH } }).toString().trim()
    expect(out).toBe(MSG.done)
    expect(readFileSync(join(root, 'slot_02/progress.sav'), 'utf8')).toBe('new')
  })

  it('runs in zsh too (default macOS Terminal shell)', () => {
    const { home, root } = setup()
    try {
      execFileSync('zsh', ['-c', 'true'])
    } catch {
      return
    }
    const out = execFileSync('zsh', ['-c', cmd(1795604983_000)], { env: { HOME: home, PATH: process.env.PATH } }).toString()
    expect(out).toContain('Done')
    expect(readFileSync(join(root, 'slot_01/progress.sav'), 'utf8')).toBe('new')
  })

  it.runIf(process.platform === 'darwin')('refuses while the game is running', () => {
    const { home, root } = setup()
    // A copy of "sleep" under its own name stands in for the game.
    copyFileSync('/bin/sleep', join(home, 'fakegame'))
    const game = spawn(join(home, 'fakegame'), ['20'], { stdio: 'ignore' })
    const c = putBackCommand({ shell: 'mac', saveRoot: root, slotId: 'slot_01', files: [{ downloaded: 'TotK-slot_01-edited.sav', target: 'progress.sav' }], processName: 'fakegame' })
    const out = execFileSync('/bin/sh', ['-c', c], { env: { HOME: home, PATH: process.env.PATH } }).toString().trim()
    game.kill()
    expect(out).toBe(MSG.running)
    expect(readFileSync(join(root, 'slot_01/progress.sav'), 'utf8')).toBe('old')
  })

  it('refuses when the game saved again', () => {
    const { home, root } = setup()
    const out = execFileSync('/bin/sh', ['-c', cmd(1795600000_000)], { env: { HOME: home, PATH: process.env.PATH } }).toString()
    expect(out).toContain('Stopped')
    expect(readFileSync(join(root, 'slot_01/progress.sav'), 'utf8')).toBe('old')
  })
})
