import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Steps, Target, Weight } from '../data/format'
import { dayText } from '../data/dates'
import { remove as removeOne, save as saveOne, useStore } from '../data/store'
import { targetOn } from '../weight/trend'
import { byTab, useDays, useToday } from './useDays'
import { useUndo } from './useUndo'
import { latestStart, minutesOf, timeOf } from './workouts'

/** What sets Weight and Steps apart. Everything else about one number a day is the same. */
export interface Kind<T extends Weight | Steps> {
  list: 'weights' | 'steps'
  what: Target['what']
  /** Reads what was typed. `now` is what the day holds already. */
  read: (text: string, now: T | null) => number | null
  readTarget: (text: string) => number | null
  /** The number as you would type it. */
  write: (x: T) => string
  /** "72.4 kg" */
  say: (x: T) => string
  make: (value: number, time: string) => Partial<T>
  target: (value: number, items: T[], was: Target | null) => Partial<Target>
  /** Runs once the number is in. Says what it came to, and gives back what has to be undone with it. */
  after?: (before: T[], items: T[], item: T) => { big?: boolean; words?: string; back?: () => void }
}

export interface Writing {
  /** The number for a day, or the target. */
  aim: boolean
  text: string
  date: string
  time: string
  /** The log being changed. */
  of: string | null
}
const nowTime = () => {
  const d = new Date()
  return timeOf(d.getHours() * 60 + d.getMinutes())
}

/** One number a day, and a target. */
export function useDaily<T extends Weight | Steps>(kind: Kind<T>) {
  const store = useStore()
  const items = store[kind.list] as T[]
  const { targets } = store
  const today = useToday()
  const [draft, setDraft] = useState<Writing | null>(null)
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, draft && !draft.aim ? draft.date : undefined)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo()
  /** The latest number logged here. `big` when it brought you to the target. */
  const [burst, setBurst] = useState<{ key: number; date: string; big: boolean } | null>(null)
  const on = useCallback((date: string) => items.find((x) => x.date === date) ?? null, [items])
  const log = on(day)
  const target = targetOn(targets, kind.what, day)

  const latest = useRef({ items, targets })
  latest.current = { items, targets }

  const begin = useCallback(
    (text: string, more: Partial<Writing> = {}) => {
      setSaid(null)
      setHovered(null)
      setDraft((d) => {
        if (d && !more.of && more.aim === undefined) return { ...d, text }
        const date = more.date ?? pinned ?? today
        return { aim: false, text, date, time: timeOf(Math.min(date === today ? minutesOf(nowTime()) : 480, latestStart(date))), of: null, ...more }
      })
    },
    [pinned, today, setSaid, setHovered],
  )
  const focus = () => setTimeout(() => {
    const el = document.querySelector<HTMLInputElement>('[data-number]')
    el?.focus()
    el?.setSelectionRange(el.value.length, el.value.length)
  })
  const edit = useCallback(
    (x: T) => {
      begin(kind.write(x), { of: x.id, date: x.date, ...('time' in x ? { time: x.time } : {}) })
      setTimeout(() => document.querySelector<HTMLInputElement>('[data-number]')?.select())
    },
    [begin, kind],
  )
  const aim = useCallback(
    (text: string) => {
      begin(text, { aim: true })
      setTimeout(() => document.querySelector<HTMLInputElement>('[data-number]')?.select())
    },
    [begin],
  )
  const adjust = useCallback((by: Partial<Writing>) => setDraft((d) => {
    if (!d) return d
    const next = { ...d, ...by }
    return { ...next, time: timeOf(Math.min(minutesOf(next.time), latestStart(next.date))) }
  }), [])
  const cancel = useCallback(() => setDraft(null), [])

  const value = useMemo(() => {
    if (!draft) return null
    return draft.aim ? kind.readTarget(draft.text) : kind.read(draft.text, (draft.of ? items.find((x) => x.id === draft.of) : on(draft.date)) ?? null)
  }, [draft, kind, items, on])

  /** Puts a number on a day. One that is there already makes way for it. */
  const put = useCallback(
    (amount: number, date: string, time: string, of: string | null) => {
      const before = latest.current.items
      const there = before.find((x) => x.date === date) ?? null
      const was = (of ? before.find((x) => x.id === of) : there) ?? null
      const pushed = there && was && there.id !== was.id ? there : null
      const now = new Date().toISOString()
      const item = { ...(was ?? { id: crypto.randomUUID(), created: now }), ...kind.make(amount, time), date, changed: now } as T
      if (pushed) removeOne(kind.list, pushed.id)
      saveOne(kind.list, item)
      const items = [...before.filter((x) => x.id !== item.id && x.id !== pushed?.id), item]
      const { big, words, back: also } = kind.after?.(before, items, item) ?? {}
      did(words ?? (was ? 'Changed.' : 'Logged.'), was ? 'Changed back.' : `${kind.say(item)} taken back.`, () => {
        if (was) saveOne(kind.list, was)
        else removeOne(kind.list, item.id)
        if (pushed) saveOne(kind.list, pushed)
        also?.()
      })
      setBurst({ key: Date.now(), date, big: !!big })
      return item
    },
    [kind, did],
  )
  const save = useCallback(() => {
    if (!draft || value === null) return
    if (draft.aim) {
      const id = `${kind.what}-${today}`
      const was = targets.find((t) => t.id === id) ?? null
      const now = new Date().toISOString()
      saveOne('targets', { ...(was ?? { id, created: now }), what: kind.what, date: today, value, ...kind.target(value, items, was), changed: now } as Target)
      did('Target set.', 'Target changed back.', () => (was ? saveOne('targets', was) : removeOne('targets', id)))
    } else {
      put(value, draft.date, draft.time, draft.of)
      setPinned(draft.date === today ? null : draft.date)
    }
    setDraft(null)
  }, [draft, value, kind, today, targets, items, did, put, setPinned])
  const dropTarget = useCallback(() => {
    const id = `${kind.what}-${today}`
    const was = targets.find((t) => t.id === id) ?? null
    const now = new Date().toISOString()
    saveOne('targets', { ...(was ?? { id, created: now }), what: kind.what, date: today, value: null, changed: now } as Target)
    did('Target taken away.', 'Target is back.', () => (was ? saveOne('targets', was) : removeOne('targets', id)))
    setDraft(null)
  }, [kind, today, targets, did])

  const remove = useCallback(
    (x: T) => {
      removeOne(kind.list, x.id)
      setDraft(null)
      did(`${kind.say(x)} deleted.`, `${kind.say(x)} is back.`, () => saveOne(kind.list, x))
    },
    [kind, did],
  )
  const undo = useCallback(() => {
    setDraft(null)
    takeBack()
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setDraft(null)
    setPinned(null)
  }, [forgetSteps, setPinned])

  /** A click on a day looks at it, or moves the number you are writing to it. */
  const choose = useCallback(
    (date: string) => {
      if (date > today) return
      if (draft && !draft.aim) return adjust({ date })
      setPinned((now) => (now === date || date === today ? null : date))
      setSaid(null)
    },
    [draft, today, adjust, setPinned, setSaid],
  )
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    setPinned(null)
    setHovered(null)
    setBack(0)
    setSaid(null)
  }, [setPinned, setHovered, setBack, setSaid])
  const look = useCallback((date: string) => setPinned(date === today ? null : date), [today, setPinned])

  const key = useCallback(
    (e: KeyboardEvent): boolean => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT'
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
        undo()
        return true
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      if (target.closest('[role="dialog"]')) return true
      if (e.key === 'Escape' && (draft || pinned)) {
        if (typing) target.blur()
        if (draft) setDraft(null)
        else setPinned(null)
        return true
      }
      if (e.key === 'Enter' && draft && (typing || !byTab() || target.tagName !== 'BUTTON')) {
        save()
        return true
      }
      // A number typed anywhere is the one for this day.
      if (!typing && /^[\d.,+]$/.test(e.key)) {
        if (draft) setDraft({ ...draft, text: draft.text + e.key })
        else begin(e.key, { of: null })
        focus()
        return true
      }
      return typing || !!target.closest('[data-arrows]')
    },
    [draft, pinned, undo, save, begin, setPinned],
  )
  useEffect(() => {
    if (store.problem) setDraft(null)
  }, [store.problem])

  return useMemo(
    () => ({
      store, items, today, day, pinned, hovered, back, said, undoable, draft, value, log, target, burst,
      dayName: day === today ? 'Today' : dayText(day, today),
      setHovered, setBack, begin, edit, aim, adjust, cancel, put, save, dropTarget, remove, choose, look, leave, undo, forget, key,
    }),
    [
      store, items, today, day, pinned, hovered, back, said, undoable, draft, value, log, target, burst,
      setHovered, setBack, begin, edit, aim, adjust, cancel, put, save, dropTarget, remove, choose, look, leave, undo, forget, key,
    ],
  )
}
export type Daily<T extends Weight | Steps> = ReturnType<typeof useDaily<T>>
