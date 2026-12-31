import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { useKeyDid } from '../words/letters'

/** How long what was just done is said. Ctrl+Z works longer. */
const SAYS = 9000

/** What was done last, wherever that was, and the way back. Every part of the app keeps its own steps; the latest one speaks. */
export function useSaid(world: World) {
  const { gym, food, daily, wall, todos, college, money, outreach, patterns, later } = world
  const all = [gym, food, daily, wall, todos, college, money, outreach, patterns, later]
  const signs = all.map((x) => `${x.undoable} ${x.said ?? ''}`)
  const known = useRef(signs)
  const [last, setLast] = useState<{ i: number; key: number; fresh: boolean } | null>(null)
  useEffect(() => {
    const i = signs.findIndex((s, i) => s !== known.current[i] && all[i].said)
    const gone = signs.some((s, i) => s !== known.current[i] && !all[i].said)
    known.current = signs
    if (i >= 0) setLast({ i, key: performance.now(), fresh: true })
    else if (gone) setLast((l) => l && !all[l.i].said ? { ...l, fresh: false } : l)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signs.join('|')])
  useEffect(() => {
    if (!last?.fresh) return
    const timer = setTimeout(() => setLast((l) => l && { ...l, fresh: false }), SAYS)
    return () => clearTimeout(timer)
  }, [last])
  const it = last && all[last.i]
  const latest = useRef(it)
  latest.current = it
  const undoable = it?.undoable ?? 0
  const back = useCallback(() => latest.current?.undo(), [])
  const { store } = gym
  /** What a key did before what is being typed is said until the line is done. */
  const did = useKeyDid()
  return useMemo(() => (did ? { words: did.words, undoable: 1, undo: did.undo, fresh: true, shown: true, did: true } : {
    words: it?.said ?? null, undoable, undo: undoable ? back : null, fresh: !!(last?.fresh && it?.said), shown: !!(last?.fresh && it?.said) || store.waiting > 0 || !!store.refused, did: false,
  }), [did, it?.said, undoable, back, last?.fresh, store.waiting, store.refused])
}
