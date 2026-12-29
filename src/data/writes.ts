import type { List, Lists } from './format'

/** One thing that was saved or taken away: as it was, and as it is now. */
export interface Write { list: List; was: Lists[List] | null; is: Lists[List] | null }

/** What was written in this very moment, for whoever says afterwards that something was done. */
let fresh: Write[] = []
let seen: Write[] | null = null
export function wrote(w: Write) {
  seen?.push(w)
  if (!fresh.length) queueMicrotask(() => (fresh = []))
  fresh.push(w)
}
/** Takes them, so that the next thing done at the same time doesn't count them again. */
export function justWritten(): Write[] {
  const now = fresh
  fresh = []
  return now
}
/** Everything that is written while something runs. */
export function watch(run: () => void): Write[] {
  const all: Write[] = (seen = [])
  try { run() } finally { seen = null }
  fresh = []
  return all
}
