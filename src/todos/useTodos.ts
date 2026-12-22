import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Todo } from '../data/format'
import { addDays, dayText } from '../data/dates'
import { remove as removeOne, save as saveOne, useStore } from '../data/store'
import { useToday } from '../health/useDays'
import { useUndo } from '../health/useUndo'
import { clockText, timeOf } from '../health/workouts'
import { areaOf, readTodo } from './words'

const nowMinutes = () => {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}
/** "today at 8:00 PM", "tomorrow", "Fri, Dec 25 at 10:00 AM" */
export function whenText(t: Pick<Todo, 'date' | 'time'>, today: string): string {
  const day = t.date === today ? 'today' : t.date === addDays(today, 1) ? 'tomorrow' : dayText(t.date, today)
  return t.time ? `${day} at ${clockText(t.time)}` : t.date === today ? 'any time today' : day
}

/** Everything about to-dos: typing one, ticking, moving and throwing it out, each with undo. */
export function useTodos() {
  const store = useStore()
  const { todos } = store
  const today = useToday()
  /** What is typed at the top. null while nothing is being added. */
  const [text, setText] = useState<string | null>(null)
  /** What it is, once you picked that yourself. */
  const [kind, setKind] = useState<string | null>(null)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()
  /** The one that was ticked last. */
  const [burst, setBurst] = useState<{ key: number; id: string } | null>(null)

  const draft = useMemo(() => {
    const read = text ? readTodo(text, today, nowMinutes()) : null
    return read && { ...read, kind: kind ?? read.kind }
  }, [text, kind, today])
  const latest = useRef(draft)
  latest.current = draft

  const begin = useCallback((first = '') => {
    setSaid(null)
    setText((t) => (t ?? '') + first)
  }, [setSaid])
  const cancel = useCallback(() => {
    setText(null)
    setKind(null)
  }, [])
  /** What it was taken for is wrong: goes on to the next area. */
  const another = useCallback(() => {
    const now = latest.current
    if (!now) return
    // One of each area, starting after the one it is in.
    const all = ['study', 'money', 'care', 'plain']
    const at = all.findIndex((id) => areaOf(id) === areaOf(now.kind))
    setKind(all[(at + 1) % all.length])
  }, [])

  const add = useCallback(() => {
    const read = latest.current
    if (!read) return null
    const now = new Date().toISOString()
    const made: Todo = { id: crypto.randomUUID(), ...read, done: null, created: now, changed: now }
    saveOne('todos', made)
    did(`${made.text}, ${whenText(made, today)}.`, `${made.text} taken back.`, () => removeOne('todos', made.id))
    cancel()
    return made
  }, [did, cancel, today])

  /** Ticks it, or takes the tick away again. */
  const finish = useCallback((t: Todo) => {
    const done = t.done ? null : { date: today, time: timeOf(nowMinutes()) }
    saveOne('todos', { ...t, done, changed: new Date().toISOString() })
    did(done ? `${t.text}, done.` : `${t.text} is open again.`, done ? `${t.text} is open again.` : `${t.text}, done.`, () => saveOne('todos', t))
    if (done) setBurst({ key: Date.now(), id: t.id })
  }, [did, today])
  const move = useCallback((t: Todo, to: { date: string; time: string }) => {
    if (t.time === to.time && t.date === to.date) return
    const next = { ...t, ...to, changed: new Date().toISOString() }
    saveOne('todos', next)
    did(`${t.text}, ${whenText(next, today)}.`, `${t.text}, ${whenText(t, today)} again.`, () => saveOne('todos', t))
  }, [did, today])
  const remove = useCallback((t: Todo) => {
    removeOne('todos', t.id)
    did(`${t.text} is gone.`, `${t.text} is back.`, () => saveOne('todos', t))
  }, [did])

  const undo = useCallback(() => {
    cancel()
    takeBack()
  }, [cancel, takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    cancel()
  }, [forgetSteps, cancel])
  const leave = useCallback(() => {
    cancel()
    setSaid(null)
  }, [cancel, setSaid])

  /** On the main page and in the calendar, a letter typed anywhere starts a new one. */
  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.tagName === 'INPUT'
    if (e.ctrlKey || e.metaKey || e.altKey || target.closest('[role="dialog"]')) return false
    if (typing && !target.matches('[data-todo]')) return false
    if (e.key === 'Escape' && text !== null) {
      cancel()
      return true
    }
    if (e.key === 'Enter' && typing) {
      add()
      return true
    }
    if (!typing && (text === null ? /^[\p{L}\p{N}]$/u.test(e.key) : e.key.length === 1)) {
      begin(e.key)
      return true
    }
    return typing
  }, [text, cancel, add, begin])
  useEffect(() => {
    if (store.problem) cancel()
  }, [store.problem, cancel])

  return useMemo(
    () => ({ store, todos, today, text, draft, said, undoable, burst, setText, begin, cancel, another, add, finish, move, remove, undo, forget, leave, key }),
    [store, todos, today, text, draft, said, undoable, burst, begin, cancel, another, add, finish, move, remove, undo, forget, leave, key],
  )
}
export type TodoState = ReturnType<typeof useTodos>
