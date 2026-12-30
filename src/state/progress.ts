import { useMemo } from 'react'
import type { SaveFile } from '../lib/save/savefile'
import { readDone, readStarted } from '../lib/save/completion'
import { linkPosition } from '../lib/save/player'

/** Everything the checklist, the map and the overview read from a save. */
export function useProgress(sf: SaveFile | null) {
  return useMemo(() => (sf ? { done: readDone(sf), started: readStarted(sf), link: linkPosition(sf) } : null), [sf])
}
