import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Real saves live in the git-ignored fixtures-local/ folder; tests that need them are skipped elsewhere. */
const path = (name: string) => join(process.cwd(), 'fixtures-local', name)
export const hasFixture = (name: string) => existsSync(path(name))
export const readFixture = (name: string) => new Uint8Array(readFileSync(path(name)))
export const USER = 'user/progress.sav'
export const FULL = 'ref/progress.sav'
