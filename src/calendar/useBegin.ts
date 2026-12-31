import { useCallback, useEffect, useMemo, useState } from 'react'
import { minutesNow } from '../data/dates'
import type { Todo } from '../data/format'
import { setChoice } from '../data/store'
import { step } from '../health/useUndo'
import { timeOf } from '../health/workouts'
import { bitName, learnable, learnOn, toDay, toLater, type Bit } from '../later/day'
import { stepOf } from '../todos/steps'
import type { TodoState } from '../todos/useTodos'
import { isOld, sinceOn, whenText } from '../todos/when'
import { inOrder } from '../todos/order'
import type { Days } from './days'
import { freeFrom, type Queued } from './queued'

/** A first step is only to begin, and a part to learn is short too. */
const FIRST = 15
const LEARN = 30
/** The day on which nothing from Later is to be offered. */
const NOT = 'learn-not'
const stamp = () => new Date().toISOString()

/** Three small helps: a first step now, what has been there for a while, and one part of what is to be learnt when nothing else is open. */
export function useBegin(todos: TodoState, days: Days, planning: boolean) {
  const { store, today, act } = todos
  /* What has been there for a while */
  const old = useMemo(() => (planning ? days.on(today).tasks.filter((t) => isOld(t, today)).sort(inOrder) : []), [days, planning, today])
  /** The ones you are looking at, one after the other. null: you aren't. */
  const [looking, setLooking] = useState<ReadonlySet<string> | null>(null)
  const seen = useMemo(() => old.filter((t) => looking?.has(t.id)), [old, looking])
  useEffect(() => { if (looking && (!planning || !seen.length)) setLooking(null) }, [looking, planning, seen.length])
  const lookAt = useCallback((on: boolean) => setLooking(on ? new Set(old.map((t) => t.id)) : null), [old])
  const keepIt = useCallback((t: Todo) => act([step('todos', t, { ...t, since: today, changed: stamp() })], `${t.text} stays.`, `${t.text} is as it was.`), [act, today])
  const putAway = useCallback((all: Todo[]) => {
    const now = { date: today, time: timeOf(minutesNow()), at: stamp() }
    if (all.length) act(all.flatMap((t) => toLater(t, store.slips, now)), all.length > 1 ? `${all.length} things are in Later.` : `${all[0].text} is in Later.`, all.length > 1 ? 'They are here again.' : `${all[0].text} is here again.`)
  }, [act, store.slips, today])

  /* The next step, now */
  const quarter = useCallback((minutes = FIRST) => freeFrom(days.on(today), minutesNow() / 60, minutes), [days, today])
  const beginAt = useCallback((t: Todo) => {
    const at = quarter()
    if (at === null) return
    const was = store.todos.find((x) => x.id === t.id) ?? null
    const { rough: _, ...rest } = was ?? t
    const is: Todo = { ...rest, ...sinceOn(was ?? t, today, today), date: today, time: timeOf(Math.round(at * 60)), minutes: FIRST, changed: stamp() }
    act([step('todos', was, is)], `${stepOf(t)?.step.text ?? t.text}, ${whenText(is, today)}.`, `${t.text} has no hour again.`)
  }, [act, quarter, store.todos, today])

  /* From Later into an empty day */
  const [skips, setSkips] = useState(0)
  const off = store.settings.find((s) => s.id === NOT)?.value === today
  const all = useMemo(() => (off ? [] : learnable(store.slips, store.todos, today)), [off, store.slips, store.todos, today])
  const learn = learnOn(all, today, skips)
  /** What its button says: now, or from when on there is room for it. Only what begins now opens its link at once. */
  const learnSoon = learn ? quarter(LEARN) : null
  const soon = learnSoon === null || learnSoon - minutesNow() / 60 < 0.2
  const learnNow = useCallback((b: Bit) => {
    const at = quarter(LEARN)
    const made = toDay(b, today, stamp(), at === null ? null : { time: timeOf(Math.round(at * 60)), minutes: LEARN })
    act([step('todos', null, made)], `${bitName(b)}, ${whenText(made, today)}.`, 'It is only in Later again.')
  }, [act, quarter, today])
  const another = useCallback(() => setSkips((n) => n + 1), [])
  const notToday = useCallback(() => setChoice(NOT, today), [today])

  const list = useMemo((): Queued[] | null => (looking && seen.length ? seen.map((t) => ({ id: t.id, title: t.text, kind: t.kind, todo: t, old: true, why: '' })) : null), [looking, seen])
  return useMemo(() => ({ old, looking: list, lookAt, keepIt, putAway, quarter, beginAt, learn, learnAt: soon ? null : learnSoon, more: all.length > 1, learnNow, another, notToday }), [old, list, lookAt, keepIt, putAway, quarter, beginAt, learn, soon, learnSoon, all.length, learnNow, another, notToday])
}
export type Begin = ReturnType<typeof useBegin>
