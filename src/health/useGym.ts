import { useCallback, useMemo, useState } from 'react'
import type { Workout } from '../data/format'
import { removeWorkout, saveWorkout, useStore } from '../data/store'
import { isMuscle, type Muscle } from './muscles'
import { byTab, useDays, useToday } from './useDays'
import { useUndo } from './useUndo'
import { freshTimes, latestStart, minutesOf, musclesOf, nameFor, timeOf, trained } from './workouts'

export interface Draft {
  /** The workout being changed, or null for a new one. */
  of: Workout | null
  date: string
  start: string
  minutes: number
  /** You only know roughly when it was. */
  rough: boolean
  muscles: Muscle[]
}

const inThePast = (d: Draft): Draft => ({ ...d, start: timeOf(Math.min(minutesOf(d.start), latestStart(d.date, new Date()))) })

/** Everything the gym remembers while you use it. What it saves lives in data/store.ts. */
export function useGym() {
  const store = useStore()
  const { workouts } = store
  const today = useToday()
  const [draft, setDraft] = useState<Draft | null>(null)
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, draft?.date)
  const [near, setNear] = useState<Muscle | null>(null)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()
  /** The latest workout logged here, for the sparks. */
  const [burst, setBurst] = useState<{ key: number; workout: Workout } | null>(null)

  const editing = draft?.of?.id
  const last = useMemo(() => trained(editing ? workouts.filter((w) => w.id !== editing) : workouts, day), [workouts, day, editing])

  const undo = useCallback(() => {
    setDraft(null)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setDraft(null)
    setPinned(null)
  }, [forgetSteps, setPinned])

  const begin = useCallback(
    (list: Muscle[]) => {
      setDraft({ of: null, muscles: list, ...freshTimes(workouts, pinned) })
      setSaid(null)
    },
    [workouts, pinned, setSaid],
  )
  const toggle = useCallback(
    (m: Muscle) => {
      if (!draft) return begin([m])
      const list = draft.muscles.includes(m) ? draft.muscles.filter((x) => x !== m) : [...draft.muscles, m]
      // Taking away the last muscle of a new log is the same as not starting it.
      setDraft(list.length || draft.of ? { ...draft, muscles: list } : null)
    },
    [draft, begin],
  )
  const pick = useCallback(
    (list: Muscle[]) => {
      if (!draft) return begin(list)
      const on = list.length === draft.muscles.length && list.every((m) => draft.muscles.includes(m))
      if (on && !draft.of) setDraft(null)
      else setDraft({ ...draft, muscles: list })
    },
    [draft, begin],
  )
  const edit = useCallback((w: Workout) => {
    setDraft({ of: w, date: w.date, start: w.start, minutes: w.minutes, rough: !!w.rough, muscles: musclesOf(w) })
    setHovered(null)
    setSaid(null)
  }, [])
  const adjust = useCallback((by: Partial<Draft>) => setDraft((d) => d && inThePast({ ...d, ...(by.start ? { rough: false } : {}), ...by })), [])
  const cancel = useCallback(() => setDraft(null), [])

  const save = useCallback(() => {
    if (!draft?.muscles.length) return
    const now = new Date().toISOString()
    const { of, date, start, minutes, rough } = draft
    // Anything this version doesn't know about stays in the log.
    const list = [...draft.muscles, ...(of?.muscles.filter((m) => !isMuscle(m)) ?? [])]
    const { rough: _, ...rest } = of ?? {}
    const about = rough ? { rough } : {}
    const workout: Workout = of
      ? { ...(rest as Workout), ...about, date, start, minutes, muscles: list, changed: now }
      : { id: crypto.randomUUID(), date, start, minutes, ...about, muscles: list, created: now, changed: now }
    saveWorkout(workout)
    if (of) did('Changed.', 'Changed back.', () => saveWorkout(of))
    else did('Logged.', `${nameFor(musclesOf(workout))} taken back.`, () => removeWorkout(workout.id))
    setBurst({ key: Date.now(), workout })
    setPinned(date === today ? null : date)
    setDraft(null)
  }, [draft, did, today])

  const remove = useCallback(
    (w: Workout) => {
      removeWorkout(w.id)
      setDraft(null)
      const name = nameFor(musclesOf(w))
      did(`${name} deleted.`, `${name} is back.`, () => saveWorkout(w))
    },
    [did],
  )

  /** A click on a day looks at it, or moves the workout you are writing to it. */
  const choose = useCallback(
    (date: string) => {
      if (date > today) return
      if (draft) setDraft(inThePast({ ...draft, date }))
      else {
        setPinned((now) => (now === date || date === today ? null : date))
        setSaid(null)
      }
    },
    [draft, today],
  )
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    setPinned(null)
    setHovered(null)
    setNear(null)
    setBack(0)
    setSaid(null)
  }, [])

  /** Arriving from a workout on another page. */
  const look = useCallback((date: string) => setPinned(date === today ? null : date), [today])

  /** Keys that belong to the gym. True when it used one. */
  const key = useCallback(
    (e: KeyboardEvent): boolean => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT'
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
        undo()
        return true
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (e.key === 'Escape' && (draft || pinned)) {
        if (draft) setDraft(null)
        else setPinned(null)
        return true
      }
      // Enter logs, unless you walked to a button with Tab and mean that one.
      if (e.key === 'Enter' && draft && !target.closest('[role="dialog"]') && (typing || !byTab() || target.tagName !== 'BUTTON')) {
        // Leaving the field also reads a duration that was typed.
        target.blur()
        setTimeout(() => document.querySelector<HTMLButtonElement>('[data-save]')?.click())
        return true
      }
      return typing || !!target.closest('[data-arrows]')
    },
    [draft, pinned, undo],
  )

  return useMemo(
    () => ({
      store, workouts, today, day, last, draft, pinned, hovered, near, back, said, burst, undoable,
      setHovered, setNear, setBack, toggle, pick, edit, adjust, cancel, save, remove, choose, look, leave, undo, forget, key,
    }),
    [store, workouts, today, day, last, draft, pinned, hovered, near, back, said, burst, undoable, toggle, pick, edit, adjust, cancel, save, remove, choose, look, leave, undo, forget, key],
  )
}
export type Gym = ReturnType<typeof useGym>
