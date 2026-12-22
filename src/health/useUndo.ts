import { useCallback, useRef, useState } from 'react'
import type { List, Lists } from '../data/format'
import { remove, save } from '../data/store'

/** One change to what is saved: what was there, and what is there now. null is nothing. */
export type Step = { [L in List]: { list: L; was: Lists[L] | null; is: Lists[L] | null } }[List]
export const step = <L extends List>(list: L, was: Lists[L] | null, is: Lists[L] | null) => ({ list, was, is }) as Step
const write = (list: List, x: Lists[List] | null, other: Lists[List] | null) => (x ? save(list, x as never) : other && remove(list, other.id))

/** Every change can be taken back, the latest first, and says so in words. */
export function useUndo() {
  const steps = useRef<{ said: string; run: () => void }[]>([])
  const [undoable, setUndoable] = useState(0)
  const [said, setSaid] = useState<string | null>(null)
  /** Goes up with every change, also when it says the same words again. */
  const [turn, setTurn] = useState(0)

  const did = useCallback((words: string, undone: string, run: () => void) => {
    steps.current.push({ said: undone, run })
    setUndoable(steps.current.length)
    setSaid(words)
    setTurn((n) => n + 1)
  }, [])
  /** Saves some changes that belong together, and takes them back together. */
  const act = useCallback((steps: Step[], words: string, undone: string) => {
    for (const s of steps) write(s.list, s.is, s.was)
    did(words, undone, () => [...steps].reverse().forEach((s) => write(s.list, s.was, s.is)))
  }, [did])
  const undo = useCallback(() => {
    const last = steps.current.pop()
    if (!last) return
    setUndoable(steps.current.length)
    last.run()
    setSaid(last.said)
    setTurn((n) => n + 1)
  }, [])
  /** After a restore the old steps no longer fit what is there. */
  const forget = useCallback(() => {
    steps.current = []
    setUndoable(0)
    setSaid(null)
  }, [])
  return { said, setSaid, turn, undoable, did, act, undo, forget }
}
