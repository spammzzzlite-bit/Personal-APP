import { useCallback, useRef, useState } from 'react'

/** Every change can be taken back, the latest first, and says so in words. */
export function useUndo() {
  const steps = useRef<{ said: string; run: () => void }[]>([])
  const [undoable, setUndoable] = useState(0)
  const [said, setSaid] = useState<string | null>(null)

  const did = useCallback((words: string, undone: string, run: () => void) => {
    steps.current.push({ said: undone, run })
    setUndoable(steps.current.length)
    setSaid(words)
  }, [])
  const undo = useCallback(() => {
    const last = steps.current.pop()
    if (!last) return
    setUndoable(steps.current.length)
    last.run()
    setSaid(last.said)
  }, [])
  /** After a restore the old steps no longer fit what is there. */
  const forget = useCallback(() => {
    steps.current = []
    setUndoable(0)
    setSaid(null)
  }, [])
  return { said, setSaid, undoable, did, undo, forget }
}
