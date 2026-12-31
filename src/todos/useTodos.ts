import { joined } from '../words/letters'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Routine, Todo, TodoStep } from '../data/format'
import { addDays, fromKey, minutesNow, todayKey } from '../data/dates'
import { useStore } from '../data/store'
import { tenseOf, whyNot } from '../words/tense'
import { useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { clockText, timeOf } from '../health/workouts'
import { makeDays } from '../calendar/days'
import { isBare, settle } from '../calendar/lay'
import { daysText, join } from '../calendar/say'
import { follow } from '../later/day'
import { movedTo } from './order'
import { dayIn, draftOf, happened, idOn, planned, routinesOn, sinceOn, whenText, type Draft } from './when'
import { areaOf, atNight, endOf, kindOf, readTodo, roleOf, type Aim, type Read } from './words'

export { whenText }
export type { Draft }

const stamp = () => new Date().toISOString()
const omit = <T extends object, K extends keyof T>(x: T, ...keys: K[]): Omit<T, K> => {
  const out = { ...x }
  for (const k of keys) delete out[k]
  return out
}

/** Everything about to-dos: typing one, changing, ticking, moving and throwing it out, each with undo. */
export function useTodos() {
  const store = useStore()
  const { todos, routines } = store
  const today = useToday()
  /** What is typed at the top. null while nothing is being added. */
  const [text, setText] = useState<string | null>(null)
  /** What it is, once you picked that yourself. */
  const [kind, setKind] = useState<string | null>(null)
  const [role, setRole] = useState<string | null>(null)
  /** The spot you clicked for it. Without one it goes to the day you are looking at. */
  const [aim, setAim] = useState<Aim | null>(null)
  const [facing, setFacing] = useState<Aim | null>(null)
  const face = useCallback((date: string | null, done = false, guess = false) => setFacing((was) => (!date ? null : was?.date === date && was.done === done && !!was.guess === guess ? was : { date, done, ...(guess ? { guess } : {}) })), [])
  /** The one you picked up to change. */
  const [held, setPicked] = useState<Todo | null>(null)
  const { said, setSaid, turn, undoable, did, act, undo: takeBack, forget: forgetSteps } = useUndo('todos')
  /** The one that was ticked last. */
  const [burst, setBurst] = useState<{ key: number; id: string } | null>(null)

  /** What is saved, and what today's daily tasks still ask for. */
  const list = useMemo(() => [...todos, ...routinesOn(routines, todos, today, today)], [todos, routines, today])
  /** As it is now, also after it was moved. */
  const picked = useMemo(() => held && (list.find((t) => t.id === held.id) ?? held), [held, list])
  const routineOf = useCallback((t: Todo) => (t.routine ? routines.find((r) => r.id === t.routine) ?? null : null), [routines])

  /** On Home the words are read as in Ctrl K, which puts its reader here: every way they can be meant, the likeliest first. */
  const reads = useRef<((text: string) => Draft[]) | null>(null)
  /** You said that it is the other way. */
  const [turned, setTurned] = useState(false)
  const ways = useMemo(() => (!text?.trim() || picked || aim || facing ? [] : reads.current?.(text) ?? []), [text, picked, aim, facing, today, store])
  /** Why nothing of it can be saved here: it didn't happen, or it is a night. */
  const why = useMemo(() => (text?.trim() && !picked ? whyNot(text) : null), [text, picked])
  /** Words that belong to another page, which you said stay here. */
  const [stays, setStays] = useState('')
  const draft = useMemo((): Draft | null => {
    if (!text?.trim() || why) return null
    const way = ways[turned ? 1 : 0] ?? ways[0]
    if (way) {
      const { past, ...plain } = way
      return { ...plain, ...(kind ? { kind } : {}), ...(role ? { role } : {}), ...(past && !['exam', 'due'].includes(role ?? '') ? { past } : {}) }
    }
    const now = minutesNow()
    const at = aim ?? facing ?? { date: today }
    // A past verb says that it is done, and "need to" that it isn't, whatever the page is on.
    const tense = tenseOf(text)
    const done = tense ? tense === 'did' : !!at.done && !(at.guess && isBare(readTodo(text, today, now, { ...at, done: true })))
    const read = picked ? changed(picked, text, today, now) : atNight(readTodo(text, today, now, { ...at, done }), text)
    if (!read) return null
    const is = draftOf(read, today, now, { kind, role, done, held: !!picked })
    return is.part ? settle(is, makeDays(store, today, now / 60), today, now, picked?.id) : is
  }, [text, why, kind, role, today, aim, facing, picked, store, ways, turned])
  const latest = useRef({ draft, picked, store })
  latest.current = { draft, picked, store }

  const cancel = useCallback(() => {
    setText(null)
    setKind(null)
    setRole(null)
    setAim(null)
    setTurned(false)
    setStays('')
    setPicked(null)
  }, [])
  const begin = useCallback((first = '', at?: Aim) => {
    setSaid(null)
    if (at) setAim(at)
    setText((t) => (t ?? '') + first)
  }, [setSaid])
  /** Starts one that is something already, or says more about the one being written. */
  const start = useCallback((x: { text: string; kind: string | null; role: string | null; aim: Aim }) => {
    setSaid(null)
    setKind(x.kind)
    setRole(x.role)
    setAim(x.aim)
    setText(x.text)
  }, [setSaid])
  /** Something was just done, so it gets its puff. */
  const pop = useCallback((id: string) => setBurst({ key: Date.now(), id }), [])
  /** Takes one up to change it: its words come to the top. */
  const pick = useCallback((t: Todo) => {
    cancel()
    setSaid(null)
    setPicked(t)
    setText(t.text)
  }, [cancel, setSaid])
  /** What it was taken for is wrong: goes on to the next area. */
  const another = useCallback(() => {
    const now = latest.current.draft
    if (!now) return
    // One of each area, starting after the one it is in.
    const all = ['study', 'money', 'care', 'plain']
    const at = all.findIndex((id) => areaOf(id) === areaOf(now.kind))
    setKind(all[(at + 1) % all.length])
  }, [])
  /** Done, and not still to do, or the other way round. */
  const flip = useCallback(() => setTurned((on) => !on), [])
  /** An exam, a deadline, or neither. */
  const turnInto = useCallback(() => {
    const now = latest.current.draft
    if (now) setRole(now.role === 'exam' ? 'due' : now.role === 'due' ? 'plain' : 'exam')
  }, [])

  const stored = (id: string) => latest.current.store.todos.find((x) => x.id === id) ?? null
  /** What was kept for later is done there as well. */
  const inLater = (t: Todo) => follow(latest.current.store.slips, t, todayKey(), stamp())
  const inList = (id: string) => latest.current.store.routines.find((x) => x.id === id) ?? null

  /** Saves what is being typed, or `given`, which was read somewhere else and leaves this alone. */
  const add = useCallback((given?: Draft) => {
    const read = given ?? latest.current.draft
    const of = given ? null : latest.current.picked
    if (!read) return null
    const at = stamp()
    const { said: _, part: _part, every, dates, past, date, ...rest } = read
    if (every) {
      const r = of?.routine ? inList(of.routine) : null
      const made: Routine = {
        ...(r ?? { id: crypto.randomUUID(), from: date < today ? date : today, until: null, off: [], created: at }),
        ...(rest.minutes ? { minutes: rest.minutes } : {}), text: rest.text, kind: rest.kind, time: rest.time, days: every, changed: at,
      }
      const own = of && stored(of.id)
      act([step('routines', r, made), ...(own && !own.done ? [step('todos', own, null)] : [])], `${made.text}, ${daysText(every)}${made.time ? ` at ${clockText(made.time)}` : ''}.`, r ? `${r.text} is as it was.` : `${made.text} taken back.`)
      if (!given) cancel()
      return { id: idOn(made, date), date }
    }
    if (of) {
      const was = stored(of.id)
      const base = was ?? of
      const { role: _role, ...fields } = rest
      const isRole = rest.role && rest.role !== roleOf({ text: rest.text }) ? { role: rest.role } : {}
      let is: Todo = { ...omit(base, 'role'), ...fields, ...isRole, date, changed: at }
      if (is.time !== base.time && !rest.rough) is = omit(is, 'rough')
      // What is done keeps its plan: a new time is when it really happened.
      if (base.done && base.time && rest.time && date === of.date && planned(base)) {
        is = { ...is, time: base.time, ...(base.minutes ? { minutes: base.minutes } : {}) }
        const real = { start: rest.time, minutes: rest.minutes ?? base.minutes ?? 30 }
        is = real.start === base.time && real.minutes === (base.minutes ?? 30) ? omit(is, 'did') : { ...is, did: real }
      } else if (base.done && date !== of.date) is = { ...omit(is, 'did'), done: { ...base.done, date } }
      const more = (dates ?? []).slice(1).map((d): Todo => ({ ...omit(is, 'did'), id: crypto.randomUUID(), date: d, done: null, created: at }))
      act([step('todos', was, is), ...more.map((m) => step('todos', null, m))], `${is.text}, ${dates ? listed(dates, is, today) : whenText(is.did ? { date, time: is.did.start, minutes: is.did.minutes } : is, today)}.`, `${base.text} is as it was.`)
      cancel()
      return { id: is.id, date }
    }
    const made = (dates ?? [date]).map((d): Todo => ({
      id: crypto.randomUUID(), ...rest, date: d, done: past ? { date: d, time: rest.time ? timeOf(endOf(rest)) : '12:00' } : null, created: at, changed: at,
    }))
    const [first] = made
    act(made.map((m) => step('todos', null, m)), `${first.text}, ${dates ? listed(dates, first, today) : whenText(first, today)}${past ? ', done' : ''}.`, `${first.text} taken back.`)
    if (past) pop(first.id)
    if (!given) cancel()
    return { id: first.id, date }
  }, [act, cancel, pop, today])

  /** Ticks it, or takes the tick away again. */
  const finish = useCallback((t: Todo) => {
    const was = stored(t.id)
    const base = was ?? t
    const now = minutesNow()
    if (base.done) {
      const open: Todo = { ...omit(base, 'did'), done: null, changed: stamp() }
      const r = base.routine ? inList(base.routine) : null
      const plain = r && r.text === base.text && r.time === base.time && r.minutes === base.minutes && !base.steps && base.order === undefined
      return act([step('todos', was, plain ? null : open), ...inLater(open)], `${t.text} is open again.`, `${t.text}, done.`)
    }
    const real = happened(base, today, now)
    // One day of something regular belongs to its day, also when you tick it the day after.
    const is: Todo = { ...base, ...(real ? { did: real } : {}), done: { date: base.routine ? base.date : today, time: timeOf(now) }, changed: stamp() }
    act([step('todos', was, is), ...inLater(is)], `${t.text}, done.`, `${t.text} is open again.`)
    setBurst({ key: Date.now(), id: t.id })
  }, [act, today])
  /** Gives it another day, another time, or another length. What is done keeps its plan, and moves what happened. */
  const move = useCallback((t: Todo, to: { date: string; time: string | null; minutes?: number; rough?: boolean }) => {
    const was = stored(t.id)
    // An exact time makes a rough one exact.
    const base = omit(was ?? t, 'rough', 'since')
    const since = sinceOn(was ?? t, to.date, today)
    if (base.time === to.time && t.date === to.date && (to.minutes ?? base.minutes) === base.minutes && !base.did && !!to.rough === !!(was ?? t).rough) return
    const minutes = to.minutes ?? base.minutes
    let next: Todo = { ...base, ...since, date: to.date, time: to.time, ...(minutes ? { minutes } : {}), ...(to.rough && to.time ? { rough: true } : {}), changed: stamp() }
    if (base.done) {
      const lasted = to.minutes ?? base.did?.minutes ?? base.minutes ?? 30
      // Written down after it was done, there is no plan to keep.
      if (base.time && to.time && to.date === base.date && base.minutes && planned(base)) {
        next = { ...base, did: { start: to.time, minutes: lasted }, changed: stamp() }
        if (to.time === base.time && lasted === base.minutes) next = omit(next, 'did')
      } else next = { ...omit(next, 'did'), done: { ...base.done, date: to.date } }
    }
    const shown = next.did ? { date: next.date, time: next.did.start, minutes: next.did.minutes } : next
    act([step('todos', was, next)], `${t.text}, ${whenText(shown, today)}${base.routine && !base.done ? ', just this once' : ''}.`, `${t.text}, ${whenText(t, today)} again.`)
  }, [act, today])
  /** What it is made of: said, ticked or taken away. */
  const setSteps = useCallback((t: Todo, steps: TodoStep[], words: string, undone: string) => {
    const was = stored(t.id)
    const base = omit(was ?? t, 'steps')
    const is: Todo = { ...base, ...(steps.length ? { steps } : {}), changed: stamp() }
    act([step('todos', was, is), ...inLater(is)], words, undone)
  }, [act])
  /** One step done, or open again. */
  const tickStep = useCallback((t: Todo, at: number) => {
    const all = (stored(t.id) ?? t).steps ?? []
    if (!all[at]) return
    const { text, done } = all[at]
    setSteps(t, all.map((s, i) => (i === at ? { ...s, done: !done } : s)), `${text}, ${done ? 'open again' : 'done'}.`, `${text} is ${done ? 'done' : 'open'} again.`)
  }, [setSteps])
  /** Pulls one to another place among those without an hour. */
  const reorder = useCallback((list: Todo[], id: string, to: number) => {
    const moved = movedTo(list, id, to)
    const it = list.find((t) => t.id === id)
    if (!moved.length || !it) return
    const others = list.filter((t) => t.id !== id)
    act(moved.map((m) => { const was = stored(m.id); return step('todos', was, { ...(was ?? list.find((t) => t.id === m.id)!), order: m.order, changed: stamp() }) }), to <= 0 ? `${it.text} comes first.` : `${it.text} comes after ${others[Math.min(to, others.length) - 1].text}.`, `${it.text} is where it was.`)
  }, [act])
  /** Throws it out. A daily task only goes from this one day. */
  const remove = useCallback((t: Todo) => {
    const was = stored(t.id)
    const r = t.routine ? inList(t.routine) : null
    const steps: Step[] = was ? [step('todos', was, null)] : []
    if (r) steps.push(step('routines', r, { ...r, off: [...r.off, t.date], changed: stamp() }))
    if (!steps.length) return
    act(steps, r ? `${t.text}, not ${dayIn(t.date, today)}.` : `${t.text} is gone.`, `${t.text} is back.`)
    cancel()
  }, [act, cancel, today])
  /** Ends a daily task. The days on which it was done stay. */
  const stop = useCallback((r: Routine) => {
    const { store } = latest.current
    const mine = store.todos.filter((t) => t.routine === r.id)
    const open = mine.filter((t) => !t.done && t.date >= today).map((t) => step('todos', t, null))
    const used = mine.some((t) => t.done)
    act([...open, step('routines', r, used ? { ...r, until: addDays(today, -1), changed: stamp() } : null)], `${r.text} doesn’t come back any more.`, `${r.text} is ${daysText(r.days)} again.`)
    cancel()
  }, [act, cancel, today])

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
    face(null)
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
    if (!typing && (text === null ? /^[\p{L}\p{N}]$/u.test(e.key) : e.key.length === 1 && e.key !== ' ')) {
      begin(joined(text ?? '', e.key).slice(text?.length ?? 0))
      return true
    }
    return typing
  }, [text, cancel, add, begin])
  useEffect(() => {
    if (store.problem) cancel()
  }, [store.problem, cancel])

  return useMemo(
    () => ({ store, todos, list, today, text, draft, why, stays, setStays, ways, reads, turned, flip, aim, kind, role, facing, start, pop, picked, said, turn, undoable, burst, setText, setAim, face, begin, pick, cancel, another, turnInto, add, finish, move, setSteps, tickStep, reorder, remove, stop, routineOf, act, did, setSaid, undo, forget, leave, key }),
    [store, todos, list, today, text, draft, why, stays, setStays, ways, reads, turned, flip, aim, kind, role, facing, start, pop, picked, said, turn, undoable, burst, begin, pick, cancel, another, turnInto, add, finish, move, setSteps, tickStep, reorder, remove, stop, routineOf, act, did, setSaid, undo, forget, leave, key],
  )
}
export type TodoState = ReturnType<typeof useTodos>

/** "Wed, Fri and Mon at 6:00 PM" */
export function listed(dates: string[], t: Pick<Todo, 'time' | 'minutes'>, today: string): string {
  const names = dates.map((d) => (d === today ? 'today' : fromKey(d).toLocaleDateString(undefined, { weekday: 'short' })))
  return `${join(names)}${t.time ? whenText({ ...t, date: today }, today).replace(/^today/, '') : ''}`
}

/** What new words make of something that is there. Its own name is never read again. */
function changed(t: Todo, typed: string, today: string, now: number): Read | null {
  const text = typed.trim()
  const time = t.did?.start ?? t.time
  const minutes = t.did?.minutes ?? t.minutes
  const role = roleOf(t)
  const same = { text: t.text, date: t.date, time, ...(minutes ? { minutes } : {}), kind: t.kind, ...(role ? { role } : {}), said: { day: false, time: false } }
  if (text === t.text) return same
  const kept = text.toLowerCase().startsWith(`${t.text.toLowerCase()} `)
  const read = readTodo(kept ? `X ${text.slice(t.text.length + 1)}` : text, today, now, { date: t.date, time, minutes, done: !!t.done })
  if (!read) return null
  const name = kept ? `${text.slice(0, t.text.length)}${read.text.slice(1)}` : read.text
  const before = kindOf(t.text)
  // A kind you chose yourself stays until the words clearly say something else.
  const kind = kindOf(name) === before ? t.kind : kindOf(name)
  const isRole = t.role ?? read.role ?? roleOf({ text: name })
  const long = read.minutes ?? minutes
  return { ...omit(read, 'role', 'minutes'), text: name, kind, ...(long ? { minutes: long } : {}), ...(isRole ? { role: isRole } : {}) }
}
