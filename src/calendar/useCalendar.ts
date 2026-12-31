import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { DayNote, Lesson, Todo, Workout } from '../data/format'
import { addDays, fromKey, LAST, minutesNow } from '../data/dates'
import type { Muscle } from '../health/muscles'
import { sayingOn, step } from '../health/useUndo'
import { latestStart, minutesOf, musclesOf, nameFor, timeOf } from '../health/workouts'
import { clamp } from '../motion'
import { whenText, type TodoState } from '../todos/useTodos'
import { sinceOn, standing } from '../todos/when'
import { roleOf, type Aim } from '../todos/words'
import { takenOn, examsOf, fit, lastWeek, makeDays, sessionName, usualMinutes, weekOf, type Offer } from './days'
import { freeIn, partOf, parts, possible, roughly, type Limits, type PartId } from '../day/parts'
import { musclesIn, pieceOf, pieces, usualPart, type Mode, type PieceId, type What } from './pieces'
import { skyOf } from './skies'
import { onDay } from './say'
import { useBegin } from './useBegin'
import { useTimetable } from './useTimetable'
import { saidOf, stepsOf } from './laid'
import { layDay } from './lay'
import { layLine } from './line'
import { isAsked } from '../words/ask'
import { inOrder } from '../todos/order'
import { readSteps, stepOf, withSteps } from '../todos/steps'
import { behind, hoursFor, lengthFor, nextHour, queueOf, type Queued } from './queued'
import { clock } from '../data/derive'
import { isChar, keyDid, Letters, lineDone } from '../words/letters'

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
export const FROM = 'From today'
/** Something tomorrow could have, one click away. */
export interface Idea {
  id: string
  title: string
  kind: string
  /** Where it comes from. */
  note: string
  todo?: Todo
  again?: boolean
  offer?: Offer
}
/** From this hour on you are asked what you did, and not what you plan. */
export const EVENING = 20
/** The one of the queue that is meant: you went to it with the keys, or the pointer is on it. */
export interface On { id: string; by: 'key' | 'hand' }
/** A spot in a day. Without an hour it is on the sill. */
export interface Spot {
  date: string
  hour: number | null
}

/** One answer about something that is being put up, or that is there already. */
export interface Change {
  what?: What
  /** Roughly when, right now, or at no time at all. */
  part?: PartId | 'now' | 'any'
  hour?: number
  minutes?: number
  date?: string
  every?: number[] | null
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
  /** You said yourself whether you plan or write down. */
  const [chosen, setChosen] = useState<Mode | null>(null)
  /** The piece you took, and roughly when it is for. */
  const [taken, setTaken] = useState<PieceId | null>(null)
  const [part, setPart] = useState<PartId | null>(null)
  const [muscles, setMuscles] = useState<Muscle[] | null>(null)
  /** The plan for the gym that is being ticked, while it asks what you trained. */
  const [ticking, setTicking] = useState<Todo | null>(null)
  /** The day you are writing a line about. */
  const [noting, setNoting] = useState<string | null>(null)
  /** What the next click on the days does with what you picked up: it goes there, or a study session for it does. */
  const [hold, setHold] = useState<'move' | 'study' | null>(null)
  /** What the pointer is on, in words. */
  const [pointed, setPointed] = useState<string | null>(null)
  /** What was pulled along the day while its line is still being written, by its words. */
  const [slid, setSlid] = useState<ReadonlyMap<string, number>>(new Map())
  /** It is written beside the spot you clicked, and otherwise in the line at the top. */
  const [beside, setBeside] = useState(false)
  /** The one of the queue that the keys work on. null is the first. */
  const [on, setOnly] = useState<On | null>(null)
  /** What was just given an hour. It stays where it stood until you go on, so that the next one is a key away. */
  const [given, setGiven] = useState<{ id: string; at: number } | null>(null)
  /** What you left where it is while planning tomorrow. */
  const [passed, setPassed] = useState<ReadonlySet<string>>(new Set())
  /** The box opens with this answer. */
  const [asks, setAsks] = useState<'day' | null>(null)
  const timetable = useTimetable(todos)
  // What it was on may be gone, or say something else now.
  useEffect(() => setPointed(null), [todos.turn])
  const base = at ?? today
  const tomorrow = addDays(today, 1)

  const days = useMemo(() => makeDays(store, today, hour), [store, today, hour])
  const everyExam = useMemo(() => examsOf(store, today, hour), [store, today, hour])
  const exams = useMemo(() => everyExam.filter((e) => !e.over), [everyExam])
  /** The exam you are finding time for. */
  const finding = (here && hold === 'study' && todos.picked && exams.find((e) => e.todo.id === todos.picked!.id)) || null

  /** Several things in one line, "study 2h evening, gaming 1h, gym": each lies along the hours before anything is saved. */
  const { aim, facing: faced } = todos
  const laid = useMemo(() => {
    if (!text || todos.picked || (here && view === 'timetable')) return null
    // On Home nothing says whether it is planned or was done but the words and the hour.
    if (!here && !aim) return layLine(text, { today, now: minutesNow(), evening: hour >= EVENING, turned: todos.turned }, store, days, slid)
    const at = aim ?? faced ?? { date: today }
    return layDay(text, { today, now: minutesNow(), date: at.date, done: !!at.done, guess: !!at.guess, start: aim?.time ?? null }, store, days, slid)
  }, [here, text, todos.picked, todos.turned, view, aim, faced, today, hour, store, days, slid])
  const slide = useCallback((key: string, hour: number) => setSlid((was) => (was.get(key) === hour ? was : new Map(was).set(key, hour))), [])

  // While you type "fri", Friday comes into view. What you add stays in view for a moment.
  const [added, setAdded] = useState<string | null>(null)
  const [followed, setFollowed] = useState<string | null>(null)
  // What you open stays where you clicked it. Only a new day for it is gone to.
  const opened = useRef<{ id: string; date: string } | null>(null)
  if (opened.current?.id !== todos.picked?.id) opened.current = todos.picked && { id: todos.picked.id, date: todos.picked.date }
  const target = !here || planning ? null : added ?? (laid ? laid.date : text !== null && draft && !hold && draft.date !== opened.current?.date ? draft.date : null)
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
  const facing = !here ? null : planning ? tomorrow : view === 'day' ? base : weekOf(base).includes(today) ? today : weekOf(base)[0]
  /** Whether what you put up is a plan, or what you did. A day that is over is always the second. */
  const own: Mode = planning ? 'plan' : chosen ?? (hour >= EVENING ? 'did' : 'plan')
  /** Whether there is a choice: only today, or a week with today in it, has both. */
  const both = planning || facing === null || facing === today
  const mode: Mode = both ? own : facing < today ? 'did' : 'plan'
  useEffect(() => face(facing, facing !== null && facing <= today && mode === 'did', facing === today && mode === 'did' && !chosen), [face, facing, mode, today, chosen])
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
    setNoting(null)
    setHold(null)
    setAsks(null)
  }, [cancelTodo])
  // Nothing is being written any more.
  useEffect(() => {
    if (text !== null) return
    setTaken(null)
    setPart(null)
    setMuscles(null)
    setTicking(null)
    setSlid(new Map())
    setBeside(false)
  }, [text])
  // Put down some other way, it isn't on its way any more either.
  const holding = !!picked || !!todos.picked
  useEffect(() => {
    if (!holding) setHold(null)
  }, [holding])
  const look = useCallback((to: string, how?: View) => {
    // On its way, it comes along to the other day.
    if (!hold) drop()
    setPlanning(false)
    setOffering(false)
    setAdded(null)
    setAt(to === today ? null : to)
    if (how) setView(how)
  }, [drop, hold, today])
  const show = useCallback((to: View) => {
    if (!hold || to === 'timetable') drop()
    timetable.cancel()
    setPlanning(false)
    setOffering(false)
    // "Day" while you are on a day goes back to today.
    if (to === view) setAt(null)
    setView(to)
  }, [drop, hold, timetable, view])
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
    setPassed(new Set())
    setPlanning(on)
  }, [drop, setSaid])
  const setMode = useCallback((to: Mode) => {
    drop()
    setSaid(null)
    setPlanning(false)
    setChosen(to)
    if (planning) setAt(null)
  }, [drop, planning, setSaid])
  const leave = useCallback(() => {
    drop()
    setChosen(null)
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
    const there = (title: string) => next.blocks.some((b) => (b.todo?.text ?? b.title) === title) || next.tasks.some((t) => t.text === title)
    const ordinary = (t: Todo) => !['study', 'gym', 'walk', 'people', 'care', 'meal'].includes(t.kind)
    return [
      ...day.tasks.filter((t) => !t.done && !t.routine).map((todo) => ({ todo, again: false })),
      ...missed.filter((b) => ordinary(b.todo!)).map((b) => ({ todo: b.todo!, again: false })),
      ...missed.filter((b) => ['study', 'gym', 'walk'].includes(b.kind) && !there(b.title)).map((b) => ({ todo: b.todo!, again: true })),
    ]
  }, [planning, days, today, tomorrow, hour])
  const offers = useMemo(() => (view === 'week' && here ? lastWeek(days, base, today, minutesNow()) : []), [view, here, days, base, today])

  /** Where something of this length would land if you let go here. */
  const landing = useCallback((spot: Spot, minutes: number, own = false): { date: string; from: number; long: number } | null => {
    if (spot.hour === null) return null
    // Studying for an exam is only of use before it.
    if (finding && (spot.date > finding.todo.date || (spot.date === finding.todo.date && finding.todo.time && spot.hour >= startOf(finding.todo) / 60))) return null
    const f = own
      ? { from: Math.round(clamp(spot.hour, 0, LAST - 0.25) * 4) / 4, long: minutes / 60 }
      : fit(days.on(spot.date), spot.hour, minutes, !!finding)
    return f && { date: spot.date, ...f }
  }, [days, finding])
  /** How long what goes there would take. */
  const lasts = picked?.what === 'workout' ? picked.workout.minutes : finding ? usualMinutes(store, 'study') : todos.picked ? todos.picked.did?.minutes ?? todos.picked.minutes ?? 30 : 60

  const moveWorkout = useCallback((w: Workout, to: { date: string; from: number; minutes?: number; rough?: boolean }) => {
    if (to.date > today) return
    const start = timeOf(Math.min(Math.round(to.from * 60), latestStart(to.date)))
    const { rough: _, ...rest } = w
    const next: Workout = { ...rest, date: to.date, start, minutes: to.minutes ?? w.minutes, ...(to.rough ? { rough: true } : {}), changed: stamp() }
    if (next.date === w.date && next.start === w.start && next.minutes === w.minutes && !!next.rough === !!w.rough) return
    const name = nameFor(musclesOf(w), 2)
    act([step('workouts', w, next)], `${name}, ${whenText({ ...next, time: next.start }, today)}.`, `${name}, ${whenText({ ...w, time: w.start }, today)} again.`)
  }, [act, today])
  /** Puts a to-do somewhere: moves it, or gives tomorrow one of its own. */
  const put = useCallback((t: Todo, spot: { date: string; from: number | null; minutes?: number; rough?: boolean }) => {
    const time = spot.from === null ? null : timeOf(Math.round(spot.from * 60))
    if (planning && spot.date === tomorrow && t.date <= today && left.some((l) => l.again && l.todo.id === t.id)) {
      const now = stamp()
      const { done: _, did: _did, rough: _rough, ...rest } = t
      const made: Todo = { ...rest, id: crypto.randomUUID(), date: spot.date, time, ...(spot.minutes ? { minutes: spot.minutes } : {}), ...(spot.rough ? { rough: true } : {}), done: null, created: now, changed: now }
      return act([step('todos', null, made)], `${made.text}, ${whenText(made, today)}.`, `${made.text} taken back.`)
    }
    todos.move(t, { date: spot.date, time, minutes: spot.minutes, rough: spot.rough })
  }, [act, left, planning, today, todos, tomorrow])
  const session = useCallback((exam: Todo, date: string, from: number, long: number) => {
    const now = stamp()
    const made: Todo = { id: crypto.randomUUID(), date, time: timeOf(Math.round(from * 60)), minutes: Math.round(long * 60), text: sessionName(exam), kind: 'study', for: exam.id, done: null, created: now, changed: now }
    act([step('todos', null, made)], `${made.text}, ${whenText(made, today)}.`, `${made.text} taken back.`)
  }, [act, today])

  const busy = useCallback((date: string, did: boolean, but?: string) => takenOn(days.on(date), did, but), [days])
  const limits = useCallback((date: string, did: boolean): Limits => (date !== today || (!did && mode === 'did') ? {} : did ? { before: minutesNow() / 60 } : { after: minutesNow() / 60 }), [mode, today])
  /** Where that part of the day is still free, or the nearest part that can be meant. What you didn't say yourself (`usual`) also goes to another part when that one is full. */
  const around = useCallback((id: PartId, date: string, minutes: number, did: boolean, but?: string, usual = false): { part: PartId; hour: number } => {
    const [within, full] = [limits(date, did), busy(date, did, but)]
    const at = parts.findIndex((p) => p.id === id)
    // The nearest first, and of two as near the later one.
    const all = parts.map((p, i) => ({ id: p.id, far: Math.abs(i - at) - (i > at ? 0.5 : 0) })).filter((p) => possible(p.id, within)).sort((a, b) => a.far - b.far).map((p) => p.id)
    const found = (usual ? all.find((p) => freeIn(p, minutes, full, within) !== null) : null) ?? all[0] ?? id
    return { part: found, hour: roughly(found, minutes, full, within) }
  }, [limits, busy])

  /** Takes a piece. Without a spot it goes where that kind of thing usually is, and the questions change it from there. */
  const start = useCallback((id: PieceId, spot?: Spot) => {
    const p = pieceOf(id)
    if (id === 'class') {
      show('timetable')
      return timetable.begin()
    }
    const free = todos.text === '' && todos.aim && !todos.picked && !spot ? todos.aim : null
    const day = facing ?? today
    // An exam is hardly ever today.
    const date = spot?.date ?? free?.date ?? (p.role && day <= today ? tomorrow : day)
    const hourly = spot ? spot.hour : free?.time ? minutesOf(free.time) / 60 : undefined
    const now = minutesNow() / 60
    const did = !p.role && (date < today || (date === today && mode === 'did' && (typeof hourly !== 'number' || hourly < now)))
    const long = p.role || id === 'todo' || id === 'other' ? undefined : usualMinutes(store, p.kind)
    setPointed(null)
    setPicked(null)
    setNoting(null)
    setMuscles(null)
    setTicking(null)
    let aim: Aim = { date, time: null, minutes: free?.minutes ?? long, done: did }
    let at: PartId | null = null
    if (typeof hourly === 'number') {
      const to = free ? { from: hourly, long: (free.minutes ?? 60) / 60 } : fit(days.on(date), hourly, long ?? 60)
      aim = { ...aim, time: timeOf(Math.round((to?.from ?? hourly) * 60)), ...(aim.minutes ? { minutes: Math.max(5, Math.round((to?.long ?? aim.minutes / 60) * 60)) } : {}) }
    } else if (long) {
      const found = around(usualPart(store, p.kind), date, long, did, undefined, true)
      at = found.part
      aim = { ...aim, time: timeOf(Math.round(found.hour * 60)), rough: true }
    }
    setTaken(id)
    setPart(at)
    setBeside(!!spot)
    todos.start({ text: p.text, kind: p.kind, role: p.role, aim })
  }, [around, days, facing, mode, show, store, timetable, today, todos, tomorrow])

  /** One of the questions was answered about what you are writing. */
  const refine = useCallback((c: Change) => {
    const { draft: d, aim: a, facing: f } = todos
    const base = d ?? a ?? f ?? { date: today }
    const wrote = !!(a ?? f)?.done || (!a && !!d?.past)
    const date = c.date ?? base.date
    const did = wrote && date <= today
    const minutes = c.minutes ?? base.minutes
    const rough = c.part ? c.part !== 'any' && c.part !== 'now' : c.hour === undefined && !!base.rough
    let time = base.time ?? null
    let at: PartId | null = null
    if (rough) {
      const found = around((c.part as PartId | undefined) ?? d?.part ?? part ?? (base.time ? partOf(minutesOf(base.time) / 60) : 'evening'), date, minutes ?? 30, did)
      at = found.part
      time = timeOf(Math.round(found.hour * 60))
    } else if (c.part === 'any') time = null
    else if (c.part === 'now') time = timeOf(did ? Math.floor((minutesNow() - (minutes ?? 30)) / 5) * 5 : Math.ceil(minutesNow() / 5) * 5)
    else if (c.hour !== undefined) time = timeOf(Math.round(c.hour * 60))
    const every = c.every === null ? undefined : c.every ?? d?.every ?? a?.every
    setPart(at)
    if (c.what) setMuscles(c.what.muscles ?? null)
    todos.start({
      text: c.what?.text ?? d?.text ?? todos.text ?? '', kind: todos.kind, role: todos.role ?? d?.role ?? null,
      aim: { date, time, ...(minutes ? { minutes } : {}), done: wrote, ...(rough ? { rough } : {}), ...(every ? { every } : {}) },
    })
  }, [around, part, today, todos])

  /** It is something else after all: an exam and not a to-do. */
  const turn = useCallback((id: PieceId) => {
    const p = pieceOf(id)
    const { draft: d, aim: a, facing: f, text: typed } = todos
    const now = d ?? a ?? f ?? { date: today }
    const plain = !typed?.trim() || pieces.some((x) => x.text && x.text === typed)
    const words = plain ? p.text : d?.text ?? typed!
    const long = p.role || id === 'todo' || id === 'other' ? undefined : usualMinutes(store, p.kind)
    setTaken(id)
    setMuscles(null)
    todos.start({
      text: words, kind: p.kind, role: p.role ?? (roleOf({ text: words }) ? 'plain' : null),
      aim: { date: now.date, time: now.time ?? null, ...(p.role ? {} : now.minutes || long ? { minutes: now.minutes ?? long } : {}), done: !p.role && (!!(a ?? f)?.done || (!a && !!d?.past)), ...(now.rough ? { rough: true } : {}) },
    })
  }, [store, today, todos])

  /** The same about something that is there already: it changes at once. */
  const change = useCallback((c: Change) => {
    const w = picked?.what === 'workout' ? store.workouts.find((x) => x.id === picked.workout.id) ?? picked.workout : null
    const t = w || !todos.picked ? null : standing(todos.picked, today)
    if (w && c.what?.muscles) {
      const next: Workout = { ...w, muscles: [...c.what.muscles, ...w.muscles.filter((m) => !(musclesOf(w) as string[]).includes(m))], changed: stamp() }
      return act([step('workouts', w, next)], `${c.what.name} now.`, `${nameFor(musclesOf(w), 2)} again.`)
    }
    const x = w ? { date: w.date, time: w.start as string | null, minutes: w.minutes as number | undefined, rough: w.rough, id: w.id } : t && { date: t.date, time: t.did?.start ?? t.time, minutes: t.did?.minutes ?? t.minutes, rough: t.rough, id: t.id }
    if (!x) return
    const did = !!w || !!t?.done
    // Between today and tomorrow, an answer is about tomorrow.
    const date = c.date ?? (t && planning && left.some((l) => l.todo.id === t.id) ? tomorrow : x.date)
    const minutes = c.minutes ?? x.minutes
    let from = x.time ? minutesOf(x.time) / 60 : null
    let rough = !!x.rough && c.hour === undefined
    if (c.part === 'any') [from, rough] = [null, false]
    else if (c.part && c.part !== 'now') [from, rough] = [around(c.part, date, minutes ?? 30, did, x.id).hour, true]
    else if (c.hour !== undefined) from = c.hour
    if (w) return moveWorkout(w, { date, from: from!, minutes, rough })
    put(todos.picked!, { date, from, minutes, rough })
    if (planning || asks) cancelTodo()
    setAsks(null)
  }, [act, around, asks, cancelTodo, left, moveWorkout, picked, planning, put, store.workouts, today, todos.picked, tomorrow])

  /** Saves what you were writing. A workout you did goes to Health like any other. */
  const logGym = useCallback((of: { date: string; time: string; minutes?: number; rough?: boolean }, list: Muscle[]) => {
    const now = stamp()
    const w: Workout = { id: crypto.randomUUID(), date: of.date, start: of.time, minutes: of.minutes ?? 60, ...(of.rough ? { rough: true } : {}), muscles: list, created: now, changed: now }
    act([step('workouts', null, w)], `${nameFor(list, 2)}, ${whenText({ ...w, time: w.start }, today)}. It’s in Gym too.`, `${nameFor(list, 2)} taken back.`)
    todos.pop(w.id)
  }, [act, today, todos])
  const onAdded = useCallback((made: { date: string } | null) => {
    // While you plan, tomorrow is in view already.
    if (made && !planning) setAdded(made.date)
  }, [planning])
  const putUp = useCallback(() => {
    // A question is answered where it is typed, and never saved.
    if (!todos.picked && text && isAsked(text)) return
    /** The same words on the same day at the same hour are there already. */
    const there = (d: { text: string; date: string; time?: string | null; past?: boolean }) => !d.past && todos.list.some((t) => t.date === d.date && !t.done && (t.time ?? null) === (d.time ?? null) && t.text.toLowerCase() === d.text.toLowerCase())
    if (laid) {
      const fresh = { ...laid, strokes: laid.strokes.filter((s) => !there(s)), loose: laid.loose.filter((x) => !there(x)), kept: laid.kept.filter((d) => d.dates || d.every || !there(d)) }
      const steps = stepsOf(fresh, store, today)
      if (steps.length) act(steps, ...saidOf(fresh, today))
      else setSaid('All of that is there already.')
      // What couldn't be laid stays in the line.
      cancelTodo()
      if (laid.left.length) todos.begin(laid.left.join(', '), aim ?? undefined)
      return onAdded({ date: laid.date })
    }
    const d = todos.draft
    if (!d) return
    if (!todos.picked && !ticking && !d.every && !d.dates && there(d)) {
      cancelTodo()
      setSaid(`${d.text} is there already, ${whenText(d, today)}.`)
      return onAdded(d)
    }
    if (d.kind === 'gym' && d.past && !todos.picked) {
      const list = muscles ?? musclesIn(d.text, store, today)
      if (list && d.time) {
        logGym({ ...d, time: d.time }, list)
        cancelTodo()
        return onAdded(d)
      }
      if (ticking) {
        todos.finish(ticking)
        return cancelTodo()
      }
    }
    onAdded(todos.add())
  }, [act, aim, cancelTodo, setSaid, laid, logGym, muscles, onAdded, store, text, ticking, today, todos])

  /** It happened. A plan for the gym becomes the workout itself, and only asks what you trained if it doesn't say. */
  const tick = useCallback((t: Todo) => {
    const open = !t.done && t.kind === 'gym' && t.date <= today
    if (!open) {
      if (todos.picked) cancelTodo()
      return todos.finish(t)
    }
    const list = musclesIn(t.text, store, today)
    const minutes = t.minutes ?? usualMinutes(store, 'gym')
    const now = minutesNow()
    // Ticked before its time, it has just ended.
    const early = t.time && t.date === today && minutesOf(t.time) > now - 15
    const found = t.time && !early ? null : early ? null : around(usualPart(store, 'gym'), t.date, minutes, true, t.id, true)
    const time = early ? timeOf(Math.floor((now - minutes) / 5) * 5) : t.time ?? timeOf(Math.round(found!.hour * 60))
    const rough = early ? false : !!t.rough || !!found
    if (list) {
      cancelTodo()
      return logGym({ date: t.date, time, minutes, rough }, list)
    }
    drop()
    setTaken('gym')
    setPart(found?.part ?? null)
    setTicking(t)
    todos.start({ text: t.text, kind: 'gym', role: null, aim: { date: t.date, time, minutes, done: true, ...(rough ? { rough } : {}) } })
  }, [around, cancelTodo, drop, logGym, store, today, todos])

  /** How a day was: a sky, and a line about it if you like. */
  const setSky = useCallback((date: string, sky: string) => {
    const was = store.days.find((d) => d.id === date) ?? null
    drop()
    setNoting(date)
    if (was?.sky === sky) return
    const now = stamp()
    const is: DayNote = was ? { ...was, sky, changed: now } : { id: date, date, sky, created: now, changed: now }
    act([step('days', was, is)], `${skyOf(sky).name}. Kept with ${date === today ? 'today' : 'that day'}.`, was ? `${skyOf(was.sky).name} again.` : 'Taken back.')
  }, [act, drop, store.days, today])
  const setLine = useCallback((date: string, words: string) => {
    const was = store.days.find((d) => d.id === date)
    setNoting(null)
    const line = words.trim().slice(0, 400)
    if (!was || (was.text ?? '') === line) return
    const { text: _, ...rest } = was
    act([step('days', was, { ...rest, ...(line ? { text: line } : {}), changed: stamp() })], line ? 'Written down.' : 'The line is gone.', 'The line is as it was.')
  }, [act, store.days])
  const clearSky = useCallback((date: string) => {
    const was = store.days.find((d) => d.id === date)
    setNoting(null)
    if (was) act([step('days', was, null)], 'Removed.', `${skyOf(was.sky).name} again.`)
  }, [act, store.days])

  /** A click on a free spot: whatever you hold goes there, and otherwise you say what it is for. */
  const click = useCallback((spot: Spot, minutes?: number) => {
    const to = landing(spot, minutes ?? lasts)
    if (finding) return to ? session(finding.todo, to.date, to.from, to.long) : undefined
    // Beside an open box, a click only closes it.
    if ((picked || todos.picked || noting) && hold !== 'move') return drop()
    if (picked?.what === 'workout') {
      if (to) moveWorkout(picked.workout, { date: to.date, from: to.from })
      return setPicked(null)
    }
    if (todos.picked) {
      put(todos.picked, to ? { date: to.date, from: to.from } : { date: spot.date, from: null })
      return cancelTodo()
    }
    // What you are writing goes there, with what you said about it so far.
    if (laid) return
    if (todos.text) return refine(to ? { date: to.date, hour: to.from, ...(minutes ? { minutes: Math.round(to.long * 60) } : {}) } : { date: spot.date, part: 'any' })
    setNoting(null)
    const now = minutesNow() / 60
    const done = spot.date < today || (spot.date === today && mode === 'did' && (!to || to.from < now))
    setBeside(true)
    todos.begin('', to ? { date: to.date, time: timeOf(Math.round(to.from * 60)), minutes: Math.max(5, Math.round(to.long * 60)), done } : { date: spot.date, time: null, done })
  }, [landing, lasts, finding, session, picked, noting, hold, drop, moveWorkout, put, todos, cancelTodo, laid, refine, mode, today])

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

  /** Whether something is on a day already, for the months you pick a day from. */
  const busyOn = useCallback((d: string) => {
    const x = days.on(d)
    return x.blocks.length + x.exams.length + x.tasks.filter((t) => !t.routine).length > 0
  }, [days])
  /** What tomorrow could have: what is left from today, and what you did on that day last week. */
  const ideas = useMemo((): Idea[] => {
    if (!planning) return []
    const mine = left.map((l): Idea => ({ id: l.todo.id, title: l.todo.text, kind: l.todo.kind, note: FROM, todo: l.todo, again: l.again }))
    const same = (a: Idea, kind: string, title: string) => a.title.toLowerCase() === title.toLowerCase() || (kind === 'gym' && a.kind === 'gym')
    const before = lastWeek(days, tomorrow, today, minutesNow()).filter((o) => o.date === tomorrow && !mine.some((m) => same(m, o.kind, o.text)))
    const all = [...mine, ...before.map((o): Idea => ({ id: o.id, title: o.text, kind: o.kind, note: `Last ${fromKey(tomorrow).toLocaleDateString(undefined, { weekday: 'long' })}`, offer: o }))]
    return all.filter((x) => !passed.has(x.id))
  }, [days, left, passed, planning, today, tomorrow])
  /** Adds them to tomorrow: at the same hour if that is free, near it if not, and without one if they never had one. */
  const bring = useCallback((some: Idea[], own?: number) => {
    const now = stamp()
    const full = busy(tomorrow, false)
    const steps = some.map((x) => {
      const old = x.todo && store.todos.find((t) => t.id === x.todo!.id)
      if (x.todo && !x.again) {
        const { did: _, rough: _rough, time: _time, ...rest } = x.todo
        return step('todos', old ?? null, { ...rest, ...sinceOn(x.todo, tomorrow, today), date: tomorrow, time: own === undefined ? null : timeOf(Math.round(own * 60)), changed: now })
      }
      const kind = x.kind
      const minutes = x.offer?.minutes ?? x.todo?.minutes ?? usualMinutes(store, kind)
      const time = x.offer?.time ?? x.todo?.time
      const at = own ?? (time ? minutesOf(time) / 60 : null)
      const open = at !== null && (own !== undefined || full.every(([a, b]) => at + minutes / 60 <= a + 0.02 || at >= b - 0.02))
      const hour = open ? at : roughly(at !== null ? partOf(at) : usualPart(store, kind), minutes, full)
      full.push([hour, hour + minutes / 60])
      const base = { id: crypto.randomUUID(), text: x.title, kind, ...(x.todo?.for !== undefined ? { for: x.todo.for } : {}) }
      return step('todos', null, { ...base, date: tomorrow, time: timeOf(Math.round(hour * 60)), minutes, ...(!open || x.todo?.rough ? { rough: true } : {}), done: null, created: now, changed: now })
    })
    if (!steps.length) return
    const [only] = steps
    act(steps, steps.length > 1 ? `${steps.length} added to tomorrow.` : `${some[0].title}, ${whenText(only.is as Todo, today)}.`, steps.length > 1 ? `${steps.length} taken back.` : `${some[0].title} taken back.`)
  }, [act, busy, store, today, tomorrow])

  /* ---------- What has no hour, one after the other ---------- */

  const seen = planning ? tomorrow : date
  const begin = useBegin(todos, days, planning)
  const { looking, lookAt } = begin
  const queue = useMemo((): Queued[] => {
    if (looking) return looking
    const day = days.on(seen)
    const it = given && todos.list.find((t) => t.id === given.id && t.date === seen && t.time)
    const from = it ? minutesOf(it.time!) / 60 : 0
    const list = queueOf(day, hour, it ? { todo: it, at: given.at, why: [clock(from, true), behind(day, from, it.id)].filter(Boolean).join(', ') } : null)
    return planning ? [...ideas.map((x): Queued => ({ id: x.id, title: x.title, kind: x.kind, idea: x.id, ...(x.todo ? { todo: x.todo } : {}), why: x.note })), ...list] : list
  }, [days, seen, hour, given, todos.list, planning, ideas, looking])
  const setOn = useCallback((to: On | null) => {
    setOnly((was) => (was?.id === to?.id && was?.by === to?.by ? was : to))
    // You went on, so what just got its hour goes to its place.
    setGiven((g) => (g && g.id !== to?.id ? null : g))
  }, [])
  // It may be gone, or another day is there.
  useEffect(() => { if (on && !queue.some((x) => x.id === on.id)) setOnly(null) }, [on, queue])
  useEffect(() => setGiven(null), [seen, view])
  const first = queue.find((x) => !x.exam) ?? null
  /** The keys stay where they were: on the one that comes up in its place. */
  const goOn = useCallback((x: Queued) => {
    const at = queue.findIndex((q) => q.id === x.id)
    const next = queue.slice(at + 1).find((q) => !q.exam) ?? queue.slice(0, at).filter((q) => !q.exam).at(-1)
    setOn(on && next ? { id: next.id, by: 'key' } : null)
  }, [on, queue, setOn])
  /** Done. With steps it is the next step that is done, and the last one asks about the whole. */
  const finish = useCallback((x: Queued) => {
    if (given?.id === x.id) return goOn(x)
    if (x.idea) { goOn(x); return bring(ideas.filter((i) => i.id === x.idea)) }
    if (x.old) { goOn(x); return todos.move(x.todo!, { date: tomorrow, time: null }) }
    if (!x.todo || x.exam || seen > today) return
    const next = stepOf(x.todo)
    if (next) return todos.tickStep(x.todo, next.at)
    goOn(x)
    tick(x.todo)
  }, [bring, given, goOn, ideas, seen, tick, today, todos, tomorrow])
  /** Tomorrow, or from a day to come back to today. What tomorrow could have is left where it is. */
  const defer = useCallback((x: Queued) => {
    if (x.exam) return
    goOn(x)
    if (x.idea) return setPassed((was) => new Set(was).add(x.idea!))
    const t = x.todo!
    if (x.old) return todos.move(t, { date: tomorrow, time: null })
    todos.move({ ...t, date: seen }, { date: seen > today ? today : addDays(today, 1), time: t.time, ...(t.rough ? { rough: true } : {}) })
  }, [goOn, seen, today, todos, tomorrow])
  /** The hour it would get: the next free one, and the one after that when it has one. */
  const hourFor = useCallback((x: Queued): { from: number; long: number } | null => {
    if (x.exam) return null
    const long = x.todo ? lengthFor(x.todo, store) : ideas.find((i) => i.id === x.idea)?.offer?.minutes ?? 60
    const from = nextHour(hoursFor(days.on(seen), long, minutesNow() / 60, x.idea ? undefined : x.id), !x.idea && x.todo?.time ? minutesOf(x.todo.time) / 60 : null)
    return from === null ? null : { from, long: long / 60 }
  }, [days, ideas, seen, store])
  const giveHour = useCallback((x: Queued) => {
    const to = hourFor(x)
    if (!to) return setSaid(x.exam ? null : 'Nothing is free any more on this day.')
    if (x.idea) { goOn(x); return bring(ideas.filter((i) => i.id === x.idea), to.from) }
    if (given?.id !== x.id) setGiven({ id: x.id, at: Math.max(0, queue.findIndex((q) => q.id === x.id)) })
    setOnly((was) => was ?? { id: x.id, by: 'hand' })
    todos.move({ ...x.todo!, date: seen }, { date: seen, time: timeOf(Math.round(to.from * 60)) })
  }, [bring, given, goOn, hourFor, ideas, queue, seen, setSaid, todos])
  /** Opens its box with the month in it. */
  const another = useCallback((t: Todo) => {
    pickUp(todos.list.find((x) => x.id === t.id) ?? t)
    setAsks('day')
  }, [pickUp, todos.list])
  /** To another place in your order. `to` counts only what can be ordered. */
  const orderly = useMemo(() => days.on(seen).tasks.filter((t) => !t.done).sort(inOrder), [days, seen])
  const reorder = useCallback((id: string, to: number) => todos.reorder(orderly, id, Math.max(0, Math.min(to, orderly.length - 1))), [orderly, todos])
  const addSteps = useCallback((t: Todo, words: string) => {
    const more = readSteps(words)
    if (more.length) todos.setSteps(t, withSteps(t, more), more.length > 1 ? `${more.length} steps for ${t.text}.` : `${more[0].text}, a step of ${t.text}.`, 'The steps are as they were.')
  }, [todos])

  /** The letters of the queue that did something just now, and may have been the beginning of a word. */
  const letters = useRef(new Letters()).current
  /** The one whose day D asks for. */
  const byD = useRef<string | null>(null)
  /** Enter, Space, T, D, H, Delete and the arrows for the one of the queue that is meant. */
  const queueKey = (e: KeyboardEvent, el: HTMLElement): boolean => {
    if (view !== 'day' || picked || noting || offering || el.closest('[data-answer]')) return false
    const button = el.closest('button, a, [role="slider"]')
    if (button && !button.closest('.queue')) return false
    // Only what you went to: a pointer that rests on one means nothing with the keys.
    const at = on?.by === 'key' && queue.find((x) => x.id === on.id)
    const down = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (down) {
      const list = queue.filter((x) => !x.exam)
      if (!list.length) return false
      if (e.altKey) {
        const it = at || first
        const i = orderly.findIndex((t) => t.id === it?.id)
        if (i < 0) return true
        reorder(it!.id, i + down)
        setOn({ id: it!.id, by: 'key' })
        return true
      }
      const i = at ? list.indexOf(at) : 0
      setOn({ id: list[Math.max(0, Math.min(list.length - 1, i + down))].id, by: 'key' })
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    const low = e.key.toLowerCase()
    const when = performance.now()
    // Without going to one, only Enter means the first: a letter begins something new.
    const it = at || (e.key === 'Enter' ? first : null)
    if (!it || !['Enter', ' ', 'ArrowRight', 'Delete', 't', 'd', 'h'].includes(e.key.length === 1 ? low : e.key)) return false
    if (/^[tdh]$/.test(low) && !letters.free(low, when)) return false
    if (e.repeat) return true
    const letter = (does: () => void, undo: () => void) => {
      does()
      letters.did(e.key, when, () => { undo(); lineDone() })
      if (low !== 'd') keyDid(sayingOn('todos'), () => { todos.undo(); lineDone() })
    }
    if (e.key === 'Enter' || e.key === ' ') finish(it)
    else if (e.key === 'ArrowRight') defer(it)
    else if (e.key === 'Delete') { if (it.todo && !it.idea) { goOn(it); todos.remove(it.todo) } }
    else if (low === 't') letter(() => defer(it), () => (it.idea ? setPassed((was) => new Set([...was].filter((id) => id !== it.idea))) : todos.undo()))
    else if (low === 'h') { if (hourFor(it)) letter(() => giveHour(it), () => { todos.undo(); setGiven(null) }); else giveHour(it) }
    else if (it.todo && !it.idea) letter(() => { byD.current = it.todo!.id; another(it.todo!) }, drop)
    return true
  }

  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    // "tell mom", "dentist 4pm": what T or D did is taken back, also from the box that D opened, and the word has all its letters.
    if (!isChar(e)) letters.end()
    else if (letters.live(performance.now()) && (text === null || !!todos.picked) && !(/^[tdh]$/i.test(e.key) && letters.free(e.key, performance.now()) && !todos.picked)) {
      const word = letters.word(e.key, performance.now())!
      e.preventDefault()
      setOn(null)
      flushSync(() => todos.begin(word))
      return true
    }
    // Later than that too: D only opened a box, so nothing is lost with the word.
    if (byD.current && todos.picked?.id === byD.current && isChar(e) && /[\p{L}\p{N}]/u.test(e.key) && el.tagName !== 'INPUT') {
      byD.current = null
      drop()
      setOn(null)
      flushSync(() => todos.begin(`d${e.key}`))
      return true
    }
    if (el.closest('[role="dialog"]')) return false
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(el.tagName === 'INPUT' && (el as HTMLInputElement).value)) {
      if (!todos.undoable) return false
      timetable.cancel()
      todos.undo()
      return true
    }
    if (view === 'timetable') return timetable.key(e)
    if (hold) {
      if (e.key === 'Escape') return drop(), true
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return true
    }
    if (e.key === 'Enter' && (el.matches('[data-todo]') || (laid && !el.closest('button')))) return putUp(), true
    if (el.tagName === 'INPUT') {
      const idle = el.matches('.cal-line input') && !text
      if (idle && (e.key === 'Escape' || e.key === 'ArrowDown') && !e.altKey) {
        el.blur()
        if (e.key === 'ArrowDown' && first) setOn({ id: first.id, by: 'key' })
        return true
      }
      return false
    }
    if (text === null && queueKey(e, el)) return true
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (e.key === 'Escape' && text === null) {
      if (on) return setOn(null), (el.closest('.queue') ? el.blur() : undefined), true
      if (picked) return drop(), true
      if (noting) return setNoting(null), true
      if (offering) return setOffering(false), true
      if (looking) return lookAt(false), true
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todos, timetable, view, text, picked, hold, drop, offering, noting, planning, looking, lookAt, at, by, putUp, laid, on, queue, first, orderly, finish, defer, giveHour, hourFor, another, reorder, goOn, setOn])

  return useMemo(
    () => ({
      todos, timetable, today, tomorrow, view, date, base, days, exams, everyExam, finding, planning, left, offering, offers, picked, pointed, lasts, mode, both, taken, part, muscles, ticking, noting, hold, facing, laid, slide, beside, asks, queue, on, given, first, orderly, begin, goOn,
      setOn, finish, defer, giveHour, hourFor, another, reorder, addSteps, point: setPointed, look, show, by, plan, offer: setOffering, drop, landing, click, put, moveWorkout, session, pickUp, cancelClass, keep, ideas, bring, busyOn, putUp, start, refine, turn, change, tick, limits, setMode, setSky, setLine, clearSky, setNoting, setHold, key,
    }),
    [todos, timetable, today, tomorrow, view, date, base, days, exams, everyExam, finding, planning, left, offering, offers, picked, pointed, lasts, mode, both, taken, part, muscles, ticking, noting, hold, facing, laid, slide, beside, asks, queue, on, given, first, orderly, begin, goOn, setOn, finish, defer, giveHour, hourFor, another, reorder, addSteps, look, show, by, plan, drop, landing, click, put, moveWorkout, session, pickUp, cancelClass, keep, ideas, bring, busyOn, putUp, start, refine, turn, change, tick, limits, setMode, setSky, setLine, clearSky, key],
  )
}
export type Calendar = ReturnType<typeof useCalendar>
