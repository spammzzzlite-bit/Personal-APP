import { useRef } from 'react'
import { nudged } from './beam'
import type { Course, Ifs, Part, Sum } from './sums'
import type { College } from './useCollege'

/** Supposing with the keys. A row of small steps is one step to undo; `settle` says it. */
export function useNudge(it: College) {
  const typed = useRef<{ was: Ifs; now: Ifs; c: Course; wait: number } | null>(null)
  const settle = () => {
    const t = typed.current
    typed.current = null
    if (!t) return
    clearTimeout(t.wait)
    it.supposed(t.c, t.was, t.now)
  }
  /** Whether the key was one for it. */
  const nudge = (e: React.KeyboardEvent, c: Course, sum: Sum, part: Part): boolean => {
    const next = nudged(e, sum, part, c.cuts)
    if (next === undefined) return false
    e.preventDefault()
    e.stopPropagation()
    const now: Record<string, number> = { ...it.seen.ifs }
    if (next === null) delete now[part.id]
    else now[part.id] = next
    clearTimeout(typed.current?.wait)
    typed.current = { was: typed.current?.was ?? it.seen.ifs, now, c, wait: window.setTimeout(settle, 700) }
    it.setIfs(now)
    return true
  }
  return { nudge, settle }
}
