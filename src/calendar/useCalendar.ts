import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lesson, Setting, Todo, Workout } from '../data/format'
import { addDays } from '../data/dates'
import { step } from '../health/useUndo'
import { latestStart, minutesOf, musclesOf, nameFor, timeOf } from '../health/workouts'
import { clamp } from '../motion'
import { nowMinutes, whenText, type TodoState } from '../todos/useTodos'
import { examsOf, fit, lastWeek, makeDays, sessionName, usualMinutes, weekOf, type Offer } from './days'
import { onDay } from './say'
import { useTimetable } from './useTimetable'

export type View = 'day' | 'week' | 'timetable'
export const views: { id: View; name: string }[] = [{ id: 'day', name: 'Day' }, { id: 'week', name: 'Week' }, { id: 'timetable', name: 'Timetable' }]
/** Something picked up that isn't a to-do. */
export type Picked = { what: 'workout'; workout: Workout } | { what: 'lesson'; lesson: Lesson; date: string }
/** What waits between today and tomorrow. */
export interface Left {
  todo: Todo
  /** Study or the gym: it stays on its day, and tomorrow gets one of its own. */
  again: boolean
}
/** From this hour on you can plan tomorrow. */
export const EVENING = 20
/** A spot in a day. Without an hour it is on the sill. */
export interface Spot {
  date: string
  hour: number | null
}

const fromHash = (): View => views.find((v) => v.id === window.location.hash.split('/')[1])?.id ?? 'day'
const stamp = () => new Date().toISOString()
const startOf = (t: Todo) => (t.time ? minutesOf(t.time) : 0)

/** Everything about the Calendar: which days you see, what you picked up, and where it goes. */
export function useCalendar(todos: TodoState, hour: number, here: boolean) {
  const { store, today, act, draft, text, cancel: cancelTodo, face, setSaid } = todos
  const [view, setView] = useState<View>(() => (window.location.hash.startsWith('#calendar') ? fromHash() : 'day'))
  /** The day you went to. null is today, also after midnight. */
  const [at, setAt] = useState<string | null>(null)
  const [planning, setPlanning] = useState(false)
  const [offering, setOffering] = useState(false)
  const [picked, setPicked] = useState<Picked | null>(null)
  /** What the pointer is on, in words. */
  const [pointed, setPointed] = useState<string | null>(null)
  const timetable = useTimetable(todos)
  // What it was on may be gone, or say something else now.
  useEffect(() => setPointed(null), [todos.turn])
  const base = at ?? today
  const tomorrow = addDays(today, 1)

  const days = useMemo(() => makeDays(store, today, hour), [store, today, hour])
  const everyExam = useMemo(() => examsOf(store, today, hour), [store, today, hour])
  const exams = useMemo(() => everyExam.filter((e) => !e.over), [everyExam])
  /** The exam you are finding time for. */
  const finding = (here && todos.picked && exams.find((e) => e.todo.id === todos.picked!.id)) || null

  // While you type "fri", Friday comes into view. What you add stays in view for a moment.
  const [added, setAdded] = useState<string | null>(null)
  const [followed, setFollowed] = useState<string | null>(null)
  const target = !here || planning ? null : added ?? (text !== null && draft && !finding ? draft.date : null)
  useEffect(() => {
    if (!target) return setFollowed(null)
    const timer = setTimeout(() => setFollowed(target), 280)
    return () => clearTimeout(timer)
  }, [target])
  useEffect(() => {
    if (!added) return
    const timer = setTimeout(() => setAdded(null), 1500)
    return () => clearTimeout(timer)
  }, [added])
  const date = followed ?? base

  // Words without a day go to the one you are looking at.
  const facing = !here ? null : planning ? tomorrow : view === 'day' ? base : weekOf(base).includes(today) ? null : weekOf(base)[0]
  useEffect(() => face(facing), [face, facing])
  useEffect(() => {
    if (!here) return
    const hash = view === 'day' ? '#calendar' : `#calendar/${view}`
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash)
  }, [here, view])

  /** Puts everything down again. */
  const drop = useCallback(() => {
    cancelTodo()
    setPicked(null)
    setPointed(null)
  }, [cancelTodo])
  const look = useCallback((to: string, how?: View) => {
    drop()
    setPlanning(false)
    setOffering(false)
    setAdded(null)
    setAt(to === today ? null : to)
    if (how) setView(how)
  }, [drop, today])
  const show = useCallback((to: View) => {
    drop()
    timetable.cancel()
    setPlanning(false)
    setOffering(false)
    // "Day" while you are on a day goes back to today.
    if (to === view) setAt(null)
    setView(to)
  }, [drop, timetable, view])
  const by = useCallback((n: number) => {
    setPointed(null)
    setAdded(null)
    setPlanning(false)
    if (view === 'day') setAt((d) => { const to = addDays(d ?? today, n); return to === today ? null : to })
    if (view === 'week') setAt((d) => { const to = addDays(d ?? today, n * 7); return weekOf(to).includes(today) ? null : to })
  }, [view, today])
  const plan = useCallback((on: boolean) => {
    drop()
    setSaid(null)
    setAdded(null)
    setFollowed(null)
    setAt(null)
    setView('day')
    setPlanning(on)
  }, [drop, setSaid])
  const leave = useCallback(() => {
    drop()
    timetable.cancel()
    setPlanning(false)
    setOffering(false)
    setAt(null)
    setAdded(null)
  }, [drop, timetable])
  const wasHere = useRef(here)
  useEffect(() => {
    if (wasHere.current && !here) leave()
    wasHere.current = here
  }, [here, leave])

  /** Today's things that go on tomorrow, or could. */
  const left = useMemo((): Left[] => {
    if (!planning) return []
    const [day, next] = [days.on(today), days.on(tomorrow)]
    const missed = day.blocks.filter((b) => b.todo && !b.did && !b.todo.routine && b.plan![1] <= hour)
    const there = (title: string) => next.blocks.some((b) => b.title === title) || next.tasks.some((t) => t.text === title)
    const ordinary = (t: Todo) => !['study', 'gym', 'walk', 'people', 'care', 'meal'].includes(t.kind)
    return [
      ...day.tasks.filter((t) => !t.done && !t.routine).map((todo) => ({ todo, again: false })),
      ...missed.filter((b) => ordinary(b.todo!)).map((b) => ({ todo: b.todo!, again: false })),
      ...missed.filter((b) => ['study', 'gym', 'walk'].includes(b.kind) && !there(b.title)).map((b) => ({ todo: b.todo!, again: true })),
    ]
  }, [planning, days, today, tomorrow, hour])
  const offers = useMemo(() => (view === 'week' && here ? lastWeek(days, base, today, nowMinutes()) : []), [view, here, days, base, today])

  /** Where something of this length would land if you let go here. */
  const landing = useCallback((spot: Spot, minutes: number, own = false): { date: string; from: number; long: number } | null => {
    if (spot.hour === null) return null
    // Studying for an exam is only of use before it.
    if (finding && (spot.date > finding.todo.date || (spot.date === finding.todo.date && finding.todo.time && spot.hour >= startOf(finding.todo) / 60))) return null
    const f = own
      ? { from: Math.round(clamp(spot.hour, 0, 23.75) * 4) / 4, long: minutes / 60 }
      : fit(days.on(spot.date), spot.hour, minutes, !!finding)
    return f && { date: spot.date, ...f }
  }, [days, finding])
  /** How long what goes there would take. */
  const lasts = picked?.what === 'workout' ? picked.workout.minutes : finding ? usualMinutes(store, 'study') : todos.picked ? todos.picked.did?.minutes ?? todos.picked.minutes ?? 30 : 60

  const moveWorkout = useCallback((w: Workout, to: { date: string; from: number; minutes?: number }) => {
    if (to.date > today) return
    const start = timeOf(Math.min(Math.round(to.from * 60), latestStart(to.date)))
    const next: Workout = { ...w, date: to.date, start, minutes: to.minutes ?? w.minutes, changed: stamp() }
    if (next.date === w.date && next.start === w.start && next.minutes === w.minutes) return
    const name = nameFor(musclesOf(w), 2)
    act([step('workouts', w, next)], `${name}, ${whenText({ date: next.date, time: next.start, minutes: next.minutes }, today)}.`, `${name}, ${whenText({ date: w.date, time: w.start, minutes: w.minutes }, today)} again.`)
  }, [act, today])
  /** Puts a to-do somewhere: moves it, or gives tomorrow one of its own. */
  const put = useCallback((t: Todo, spot: { date: string; from: number | null; minutes?: number }) => {
    const time = spot.from === null ? null : timeOf(Math.round(spot.from * 60))
    if (planning && spot.date === tomorrow && t.date <= today && left.some((l) => l.again && l.todo.id === t.id)) {
      const now = stamp()
      const { done: _, did: _did, ...rest } = t
      const made: Todo = { ...rest, id: crypto.randomUUID(), date: spot.date, time, ...(spot.minutes ? { minutes: spot.minutes } : {}), done: null, created: now, changed: now }
      return act([step('todos', null, made)], `${made.text}, ${whenText(made, today)}.`, `${made.text} taken back.`)
    }
    todos.move(t, { date: spot.date, time, minutes: spot.minutes })
  }, [act, left, planning, today, todos, tomorrow])
  const session = useCallback((exam: Todo, date: string, from: number, long: number) => {
    const now = stamp()
    const made: Todo = { id: crypto.randomUUID(), date, time: timeOf(Math.round(from * 60)), minutes: Math.round(long * 60), text: sessionName(exam), kind: 'study', for: exam.id, done: null, created: now, changed: now }
    act([step('todos', null, made)], `${made.text}, ${whenText(made, today)}.`, `${made.text} taken back.`)
  }, [act, today])

  /** A click on a free spot: whatever you hold goes there, and otherwise you say what it is for. */
  const click = useCallback((spot: Spot, minutes?: number) => {
    const to = landing(spot, minutes ?? lasts)
    if (finding) return to ? session(finding.todo, to.date, to.from, to.long) : undefined
    if (picked?.what === 'workout') {
      if (to) moveWorkout(picked.workout, { date: to.date, from: to.from })
      return setPicked(null)
    }
    setPicked(null)
    if (todos.picked) {
      put(todos.picked, to ? { date: to.date, from: to.from } : { date: spot.date, from: null })
      return cancelTodo()
    }
    todos.begin('', to ? { date: to.date, time: timeOf(Math.round(to.from * 60)), minutes: Math.max(5, Math.round(to.long * 60)) } : { date: spot.date, time: null })
  }, [landing, lasts, finding, session, picked, moveWorkout, put, todos, cancelTodo])

  const pickUp = useCallback((x: Todo | Picked) => {
    drop()
    setSaid(null)
    if ('what' in x) setPicked(x)
    else todos.pick(x)
  }, [drop, setSaid, todos])
  /** This class doesn't take place on this day, or it does after all. */
  const cancelClass = useCallback((l: Lesson, on: string) => {
    const off = l.off.includes(on)
    const said = [`${l.name} is on ${onDay(on, today)}.`, `No ${l.name} ${onDay(on, today)}.`]
    act([step('classes', l, { ...l, off: off ? l.off.filter((d) => d !== on) : [...l.off, on], changed: stamp() })], said[off ? 0 : 1], said[off ? 1 : 0])
    setPicked(null)
  }, [act, today])

  const keep = useCallback((some: Offer[]) => {
    const now = stamp()
    const made = some.map((o): Todo => ({ id: crypto.randomUUID(), date: o.date, time: o.time, minutes: o.minutes, text: o.text, kind: o.kind, done: null, created: now, changed: now }))
    if (!made.length) return
    act(made.map((m) => step('todos', null, m)), made.length > 1 ? `${made.length} planned, as last week.` : `${made[0].text}, ${whenText(made[0], today)}.`, made.length > 1 ? `${made.length} taken back.` : `${made[0].text} taken back.`)
    if (made.length === offers.length) setOffering(false)
  }, [act, offers.length, today])

  /** When your day starts and ends, which is where the windows end. */
  const setAwake = useCallback((which: 'day-starts' | 'day-ends', hour: number) => {
    const was = store.settings.find((s) => s.id === which) ?? null
    const is: Setting = { id: which, value: timeOf(Math.round(hour * 60) % 1440), changed: stamp() }
    if (was?.value === is.value) return
    const words = which === 'day-starts' ? 'Your day starts' : 'Your day ends'
    act([step('settings', was, is)], `${words} at ${whenText({ date: today, time: is.value }, today).replace('today at ', '')}.`, `${words} as before.`)
  }, [act, store.settings, today])

  const onAdded = useCallback((made: { date: string } | null) => {
    // While you plan, tomorrow is in view already.
    if (made && !planning) setAdded(made.date)
  }, [planning])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    if (el.closest('[role="dialog"]')) return false
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(el.tagName === 'INPUT' && (el as HTMLInputElement).value)) {
      if (!todos.undoable) return false
      timetable.cancel()
      todos.undo()
      return true
    }
    if (view === 'timetable') return timetable.key(e)
    if (e.key === 'Enter' && el.matches('[data-todo]')) return onAdded(todos.add()), true
    if (e.ctrlKey || e.metaKey || e.altKey || el.tagName === 'INPUT') return false
    if (e.key === 'Escape' && text === null) {
      if (picked) return setPicked(null), true
      if (offering) return setOffering(false), true
      if (planning) return setPlanning(false), true
      if (at) return setAt(null), true
      return false
    }
    if (el.closest('[data-arrows]')) return false
    const n = { ArrowRight: 1, ArrowLeft: -1, ...(view === 'week' ? { ArrowDown: 1, ArrowUp: -1 } : {}) }[e.key]
    if (n) return by(n), true
    const week = { PageDown: 7, PageUp: -7 }[e.key]
    if (week) return by(view === 'day' ? week : week / 7), true
    if (e.key === 'Home') return setAt(null), true
    return false
  }, [todos, timetable, view, text, picked, offering, planning, at, by, onAdded])

  return useMemo(
    () => ({
      todos, timetable, today, tomorrow, view, date, base, days, exams, everyExam, finding, planning, left, offering, offers, picked, pointed, lasts,
      point: setPointed, look, show, by, plan, offer: setOffering, drop, landing, click, put, moveWorkout, session, pickUp, cancelClass, keep, setAwake, onAdded, key,
    }),
    [todos, timetable, today, tomorrow, view, date, base, days, exams, everyExam, finding, planning, left, offering, offers, picked, pointed, lasts, look, show, by, plan, drop, landing, click, put, moveWorkout, session, pickUp, cancelClass, keep, setAwake, onAdded, key],
  )
}
export type Calendar = ReturnType<typeof useCalendar>
