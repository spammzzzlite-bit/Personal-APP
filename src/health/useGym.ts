import { behind } from '../words/letters'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { liftsIn, readLine, type Part } from '../daily/line'
import { bitsOf, dayFor, type Bit } from './bits'
import { minutesNow } from '../data/dates'
import { keptBy } from '../data/derive'
import { roughly } from '../day/parts'
import type { Lift, Unit, Workout } from '../data/format'
import { MOST_LIFTS } from '../data/format'
import { removeWorkout, saveWorkout, useStore } from '../data/store'
import { historyOf, readLift, sameLift } from './lifts'
import { isMuscle, type Muscle } from './muscles'
import { logged, noteAbout } from './notes'
import { byTab, useDays, useToday } from './useDays'
import { goesWith, planOn, type Plan } from './plans'
import { useUndo } from './useUndo'
import { sidedOf } from '../words/when'
import { freshMinutes, freshStart, latestStart, minutesOf, musclesOf, nameFor, shares, timeOf, timesIn, tones as tonesOf, trained, type Look } from './workouts'

export interface Draft {
  /** The workout being changed, or null for a new one. */
  of: Workout | null
  date: string
  start: string
  minutes: number
  /** You only know roughly when it was. */
  rough: boolean
  /** The time you gave. Without one it is the usual time, which another day or length may change. */
  given: { start: string; rough: boolean } | null
  muscles: Muscle[]
  lifts: Lift[]
}
/** A workout as it is, to change it. */
function drafted(w: Workout): Draft {
  const time = { start: w.start, rough: !!w.rough }
  return { of: w, date: w.date, minutes: w.minutes, ...time, given: time, muscles: musclesOf(w), lifts: w.lifts ?? [] }
}
/** The longest a workout can be pulled. A longer one can still be typed. */
export const LONGEST = 240

const UNREAD = 'Write the exercise, then weight x reps, like bench 70x8.'
const FULL = `A workout holds ${MOST_LIFTS} lifts. Take one away first.`
/** It needs a muscle. One that only has muscles this version doesn't know has some too. */
export const savable = (d: Draft) => d.muscles.length > 0 || !!d.of?.muscles.some((m) => !isMuscle(m))

/** The time of a draft on its day. What you gave is kept, also while the day it is on right now isn't that far yet. */
function timed(workouts: Workout[], d: Omit<Draft, 'start' | 'rough'>, plan: Plan | null = null): Draft {
  const latest = latestStart(d.date, new Date())
  const at = d.given ?? (plan?.time && fitsPlan(d, plan) && minutesOf(plan.time) <= latest ? { start: plan.time, rough: plan.rough } : null)
  if (!at) return { ...d, ...freshStart(workouts, d.date, d.minutes) }
  return minutesOf(at.start) > latest ? { ...d, start: timeOf(latest), rough: true } : { ...d, ...at }
}
/** What was planned for that day is the first answer, for its own muscles. */
const fitsPlan = (d: Pick<Draft, 'of' | 'date' | 'muscles'>, plan: Plan) => !d.of && d.date === plan.todo.date && goesWith(d.muscles, plan.muscles)
const lengthFor = (workouts: Workout[], d: Pick<Draft, 'of' | 'date' | 'muscles'>, plan: Plan | null) => (plan?.minutes && fitsPlan(d, plan) ? plan.minutes : freshMinutes(workouts))
/** The line of the gym: one workout, read like Daily reads it. `why` is what can't be. */
export interface Typed {
  part: Extract<Part, { is: 'gym' }> | null
  why: string | null
  /** The day it names. Without one it is the day you are on. */
  date: string | null
  /** Only lifts were typed: the workout of that day they go to. */
  to: Workout | null
  /** The pieces that aren't clear. The others count without them, and these stay in the line. */
  bits: Bit[]
  /** What it would take, for a line that is clear and still no workout. */
  offer: Bit['offer']
}
/** The words are about training, also what can't be read of them: they are never offered to another page. */
export const isGyms = (t: Typed | null) => !!t && (t.bits.length > 0 || !!t.offer)

interface About { workouts: Workout[]; unit: Unit; today: string; pinned: string | null; sure?: readonly string[] }
/** What a line of the gym means. `pinned` is the day you are on, and `sure` what you said is right as it stands. */
export function readTyped(line: string, about: About): Typed | null {
  const { workouts, unit, today, pinned, sure = [] } = about
  if (!line.trim()) return null
  const aside = sidedOf(line, today)
  const date = aside?.date ?? null
  const day = date ?? pinned ?? today
  const latest = day === today ? minutesNow() : 0
  const rest = aside?.rest ?? line
  const parts = readLine(rest, { supplements: [], usuals: [], meals: [], workouts, unit, usual: null, latest, has: { steps: 0, water: 0 } })
  if (/\b(?:tomorrow|tmrw?|next (?:week|mon|tue|wed|thu|fri|sat|sun))/i.test(line)) return { part: parts.find((p) => p.is === 'gym') ?? null, why: 'That day hasn’t come yet. What is still to come goes into the Calendar.', date, to: null, bits: [], offer: null }
  const known = { workouts, unit, day, latest, sure }
  const all = wholeOf(parts, line, day, date, about)
  const cut = bitsOf(line, rest, known, parts)
  if (cut) {
    const clear = cut.clear ? wholeOf(readLine(cut.clear, { supplements: [], usuals: [], meals: [], workouts, unit, usual: null, latest, has: { steps: 0, water: 0 } }), cut.clear, day, date, about) : { ...all, part: null, to: null, why: cut.bits[0].why }
    // Nothing is taken apart that can be read as it is.
    if (cut.bits.length || !clear.why) return { ...clear, ...(cut.bits.length && clear.why ? { why: `“${cut.bits[0].words}”: ${cut.bits[0].why}` } : {}), bits: cut.bits, offer: null }
  }
  return { ...all, bits: [], offer: all.why ? dayFor(line, parts, known) : null }
}
function wholeOf(parts: Part[], line: string, day: string, date: string | null, { workouts, unit }: About): Omit<Typed, 'bits' | 'offer'> {
  const found = parts.filter((p): p is Extract<Part, { is: 'gym' }> => p.is === 'gym')
  const other = parts.find((p) => p.is !== 'gym')
  const lifts = liftsIn(parts, unit)
  const [to] = lifts ? workouts.filter((w) => w.date === day).slice(-1) : []
  if (to) return { part: { is: 'gym', words: line, muscles: [], minutes: null, part: null, time: null, lifts: lifts! }, why: null, date, to }
  const why = other ? (other.is === 'puzzle' ? `“${other.words}”: ${other.why}` : other.is === 'meal' ? `I can’t read “${other.words}”. Like push day 1h evening.` : `“${other.words}” goes into Daily.`) : found.length > 1 ? 'One workout at a time.' : null
  return { part: found[0] ?? null, why, date, to: null }
}

/** Everything the gym remembers while you use it. What it saves lives in data/store.ts. */
export function useGym() {
  const store = useStore()
  const { workouts, settings, todos } = store
  const today = useToday()
  const [draft, showDraft] = useState<Draft | null>(null)
  /** A whole workout in one line: "leg day yesterday 45 min, squat 80x5". The page stands on the day it names. */
  const [line, setLine] = useState('')
  /** What looks like a slip and isn't. */
  const [sure, setSure] = useState<readonly string[]>([])
  const aside = useMemo(() => (line.trim() ? sidedOf(line, today) : null), [line, today])
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, draft?.date ?? aside?.date)
  const [near, setNear] = useState<Muscle | null>(null)
  const [seen, setSeen] = useState<Look>('recent')
  /** The best lift being typed, and what is wrong with it. */
  const [lift, setLift] = useState('')
  const [puzzled, setPuzzled] = useState<string | null>(null)
  const { said, setSaid, undoable, did, undo: takeBack, forget: forgetSteps } = useUndo('gym')
  /** The day something was logged on last, so that its bar shows it. */
  const [burst, setBurst] = useState<{ key: number; date: string } | null>(null)
  const unit: Unit = settings.find((s) => s.id === 'unit')?.value === 'lb' ? 'lb' : 'kg'

  const planned = useMemo(() => planOn(todos, keptBy(todos, workouts), draft?.date ?? pinned ?? today), [todos, workouts, draft?.date, pinned, today])
  const plan = useRef(planned)
  plan.current = planned

  const typed = useMemo(() => readTyped(line, { workouts, unit, today, pinned, sure }), [line, workouts, unit, today, pinned, sure])

  const editing = draft?.of?.id
  const others = useMemo(() => (editing ? workouts.filter((w) => w.id !== editing) : workouts), [workouts, editing])
  const last = useMemo(() => trained(others, day), [others, day])
  const times = useMemo(() => timesIn(others, day), [others, day])
  const lifts = useMemo(() => historyOf(others, day), [others, day])
  /** The colour of each muscle, white or black while it is picked. */
  const tones = useMemo(() => {
    const all = seen === 'recent' ? tonesOf(last) : shares(times)
    for (const m of draft?.muscles ?? typed?.part?.muscles ?? []) all[m] = 'hot'
    return all
  }, [seen, last, times, draft?.muscles, typed])

  // A new draft begins with an empty line for lifts.
  const writing = !!draft
  useEffect(() => {
    setLift('')
    setPuzzled(null)
  }, [writing, editing])

  /** The draft as it is right now, for things that come faster than the page is drawn, and how it was before each change. */
  const now = useRef<Draft | null>(null)
  const steps = useRef<{ was: Draft | null; kind: string; at: number }[]>([])
  /** Changes what is being written. A row of small changes of one kind, like pulling a bar, is one step to take back. */
  const setDraft = useCallback((next: Draft | null | ((d: Draft | null) => Draft | null), kind = '') => {
    const was = now.current
    const to = typeof next === 'function' ? next(was) : next
    if (to === was) return
    const last = steps.current.at(-1)
    if (!to || (!was && to.of)) steps.current = []
    else if (kind && last?.kind === kind && performance.now() - last.at < 800) last.at = performance.now()
    else steps.current.push({ was, kind, at: performance.now() })
    now.current = to
    showDraft(to)
  }, [])
  // The workout being changed may be changed somewhere else meanwhile, like in the Calendar. What you didn't touch follows.
  useEffect(() => {
    const d = now.current
    if (!d?.of) return
    const { of } = d
    const is = workouts.find((w) => w.id === of.id)
    if (!is) return setDraft(null)
    if (is === of || is.changed === of.changed) return
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
    const [before, after] = [drafted(of), drafted(is)]
    const next = {
      ...d, of: is,
      date: d.date === before.date ? after.date : d.date,
      minutes: d.minutes === before.minutes ? after.minutes : d.minutes,
      given: same(d.given, before.given) ? after.given : d.given,
      muscles: same(d.muscles, before.muscles) ? after.muscles : d.muscles,
      lifts: same(d.lifts, before.lifts) ? after.lifts : d.lifts,
    }
    now.current = timed(workouts, next, plan.current)
    steps.current = []
    showDraft(now.current)
  }, [workouts, setDraft, draft?.of])

  const undo = useCallback(() => {
    // While something is being written it takes back the last change to that, and never what was saved before.
    if (!now.current) return takeBack()
    const step = steps.current.pop()
    if (!step) return
    now.current = step.was
    showDraft(step.was)
  }, [takeBack])
  const forget = useCallback(() => {
    forgetSteps()
    setDraft(null)
    setPinned(null)
  }, [forgetSteps, setDraft, setPinned])

  const fresh = useCallback(
    (list: Muscle[]): Draft => {
      const d = { of: null, muscles: list, lifts: [], given: null, date: pinned ?? today }
      return timed(workouts, { ...d, minutes: lengthFor(workouts, d, plan.current) }, plan.current)
    },
    [workouts, pinned, today],
  )
  /** Something was said about it already, so it stays open when no muscle is left. */
  const begun = useCallback(
    (d: Draft) => !!(d.of || d.lifts.length || d.given || lift.trim() || d.date !== (pinned ?? today) || d.minutes !== lengthFor(workouts, d, plan.current)),
    [lift, pinned, today, workouts],
  )
  /** Other muscles may be the planned ones, or not any more. A time or a length you gave stays. */
  const withMuscles = useCallback((d: Draft, muscles: Muscle[]): Draft => {
    const next = { ...d, muscles }
    if (d.minutes === lengthFor(workouts, d, plan.current)) next.minutes = lengthFor(workouts, next, plan.current)
    return timed(workouts, next, plan.current)
  }, [workouts])
  const put = useCallback(
    (m: Muscle, on: boolean) => {
      setSaid(null)
      setDraft((d) => {
        if (!d) return on ? fresh([m]) : null
        if (d.muscles.includes(m) === on) return d
        const list = on ? [...d.muscles, m] : d.muscles.filter((x) => x !== m)
        // Taking away the last muscle of a new log is the same as not starting it.
        return list.length || begun(d) ? withMuscles(d, list) : null
      })
    },
    [fresh, begun, withMuscles, setDraft, setSaid],
  )
  const toggle = useCallback((m: Muscle) => put(m, !draft?.muscles.includes(m)), [draft, put])
  /** While the button is down, every muscle you go over does what the first one did. */
  const stroking = useRef<boolean | null>(null)
  const press = useCallback(
    (m: Muscle) => {
      stroking.current = !draft?.muscles.includes(m)
      put(m, stroking.current)
      window.addEventListener('pointerup', () => (stroking.current = null), { once: true })
    },
    [draft, put],
  )
  const stroke = useCallback((m: Muscle) => void (stroking.current !== null && put(m, stroking.current)), [put])
  const pick = useCallback(
    (list: Muscle[]) => {
      setSaid(null)
      if (!draft) return setDraft(fresh(list))
      const on = list.length === draft.muscles.length && list.every((m) => draft.muscles.includes(m))
      if (on && !begun(draft)) setDraft(null)
      else setDraft(withMuscles(draft, on && !draft.of ? [] : list))
    },
    [draft, fresh, begun, withMuscles, setDraft, setSaid],
  )
  const edit = useCallback((w: Workout) => {
    setDraft(drafted(w))
    setHovered(null)
    setSaid(null)
  }, [setDraft, setHovered, setSaid])
  const adjust = useCallback(
    ({ start, rough = false, ...by }: Partial<Pick<Draft, 'date' | 'start' | 'minutes' | 'rough'>>) =>
      setDraft((d) => d && timed(workouts, { ...d, ...by, ...(start ? { given: { start, rough } } : {}) }, plan.current), start ? 'time' : Object.keys(by).join()),
    [setDraft, workouts],
  )
  const cancel = useCallback(() => setDraft(null), [setDraft])

  const writeLift = useCallback((text: string) => {
    setLift(text)
    setPuzzled(null)
  }, [])
  /** The lifts with one more. The same exercise again takes the place of what was there. */
  const withLift = useCallback(
    (list: Lift[], one: Lift) => {
      const known = lifts.find((h) => sameLift(h.name, one.name))?.name
      const named = known ? { ...one, name: known } : one
      const at = list.findIndex((l) => sameLift(l.name, named.name))
      if (at < 0 && list.length >= MOST_LIFTS) return null
      return at < 0 ? [...list, named] : list.map((l, i) => (i === at ? named : l))
    },
    [lifts],
  )
  /** Adds what was typed, or a set you did before. False when it can't be read. */
  const addLift = useCallback(
    (one?: Lift) => {
      const read = one ?? readLift(lift, unit)
      const lifts = read && now.current && withLift(now.current.lifts, read)
      setPuzzled(lifts ? null : read ? FULL : UNREAD)
      if (!lifts) return false
      setDraft((d) => d && { ...d, lifts }, `lift ${read.name}`)
      if (!one) setLift('')
      return true
    },
    [lift, unit, withLift, setDraft],
  )
  const dropLift = useCallback((name: string) => setDraft((d) => d && { ...d, lifts: d.lifts.filter((l) => l.name !== name) }), [setDraft])

  const saveOne = useCallback((draft: Draft, lift: string) => {
    if (!savable(draft)) return
    // What still stands in the line counts too.
    const typed = lift.trim() ? readLift(lift, unit) : null
    if (lift.trim() && !typed) return setPuzzled(UNREAD)
    const at = new Date().toISOString()
    const { of, date, start, minutes, rough } = draft
    // Anything this version doesn't know about stays in the log.
    const list = [...draft.muscles, ...(of?.muscles.filter((m) => !isMuscle(m)) ?? [])]
    const sets = typed ? withLift(draft.lifts, typed) : draft.lifts
    if (!sets) return setPuzzled(FULL)
    const { rough: _, lifts: __, ...rest } = of ?? {}
    const about = { ...(rough ? { rough } : {}), ...(sets.length ? { lifts: sets } : {}) }
    const workout: Workout = of
      ? { ...(rest as Workout), ...about, date, start, minutes, muscles: list, changed: at }
      : { id: crypto.randomUUID(), date, start, minutes, ...about, muscles: list, created: at, changed: at }
    saveWorkout(workout)
    if (of) did('Changed.', 'Changed back.', () => saveWorkout(of))
    else {
      const note = date === today ? noteAbout({ ...store, workouts: [...workouts, workout] }, 'workouts', today) : undefined
      did(logged(nameFor(musclesOf(workout)), workout.date, today, note), `${nameFor(musclesOf(workout))} taken back.`, () => removeWorkout(workout.id))
    }
    setBurst({ key: Date.now(), date })
    setPinned(date === today ? null : date)
    setDraft(null)
  }, [unit, withLift, did, today, store, workouts, setDraft, setPinned])
  const save = useCallback(() => void (draft && saveOne(draft, lift)), [draft, lift, saveOne])

  const write = useCallback((text: string) => {
    setSaid(null)
    setLine(text)
  }, [setSaid])
  const itIs = useCallback((words: string) => setSure((all) => [...all, words]), [])
  /** The workout a line means, on the day you are on. What it doesn't say is what was planned, or what is usual. */
  const meant = useCallback((p: NonNullable<Typed['part']>): Draft => {
    const d = { of: null, muscles: p.muscles, lifts: p.lifts, date: typed?.date ?? pinned ?? today }
    const minutes = p.minutes ?? lengthFor(workouts, d, plan.current)
    const busy = workouts.filter((w) => w.date === d.date).map((w) => [minutesOf(w.start) / 60, (minutesOf(w.start) + w.minutes) / 60] as [number, number])
    const given = p.time ? { start: p.time, rough: false } : p.part ? { start: timeOf(roughly(p.part, minutes, busy, d.date === today ? { before: minutesNow() / 60 } : {}) * 60), rough: true } : null
    return timed(workouts, { ...d, minutes, given }, plan.current)
  }, [workouts, pinned, today, typed])
  /** Lifts for a workout that is there already. false when it can hold no more. */
  const addLifts = useCallback((w: Workout, lifts: Lift[]) => {
    const list = lifts.reduce<Lift[] | null>((all, l) => all && withLift(all, l), w.lifts ?? [])
    if (!list) {
      setSaid(FULL)
      return false
    }
    const is = { ...w, lifts: list, changed: new Date().toISOString() }
    saveWorkout(is)
    did(`${lifts.map((l) => l.name).join(', ')} added to ${nameFor(musclesOf(w)).toLowerCase()}.`, 'Changed back.', () => saveWorkout(w))
    return true
  }, [withLift, did, setSaid])
  const enterLine = useCallback(() => {
    if (!typed?.part || typed.why) return
    // Nothing gets lost: what isn't clear stays in the line, and goes to the same workout once it is.
    const left = typed.bits.map((b) => b.words).join(', ')
    if (typed.to) return void (addLifts(typed.to, typed.part.lifts) && setLine(left))
    saveOne(meant(typed.part), '')
    setLine(left)
  }, [typed, meant, saveOne, addLifts])

  const remove = useCallback(
    (w: Workout) => {
      removeWorkout(w.id)
      setDraft(null)
      const name = nameFor(musclesOf(w))
      did(`${name} deleted.`, `${name} is back.`, () => saveWorkout(w))
    },
    [did, setDraft],
  )

  /** A click on a day looks at it, or moves the workout you are writing to it. */
  const choose = useCallback(
    (date: string) => {
      if (date > today) return
      if (draft) adjust({ date })
      else {
        setPinned((now) => (now === date || date === today ? null : date))
        setSaid(null)
      }
    },
    [draft, adjust, today, setPinned, setSaid],
  )
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    setPinned(null)
    setHovered(null)
    setNear(null)
    setBack(0)
    setSaid(null)
  }, [setPinned, setHovered, setBack, setSaid])

  /** Going to a day: arriving from another page, or running along the bars. */
  const look = useCallback(
    (date: string) => {
      setPinned(date === today ? null : date)
      const was = now.current
      if (!was) return
      // Something half written would hide that day. It is put aside, and undo brings it back.
      setDraft(null)
      did('What you were writing was put aside.', 'Here it is again.', () => setDraft(was))
    },
    [today, setPinned, setDraft, did],
  )

  /** Keys that belong to the gym. True when it used one. */
  const key = useCallback(
    (e: KeyboardEvent): boolean => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT'
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (target as HTMLInputElement).value)) {
        undo()
        return true
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false
      // Enter held down is still one Enter, and on a button in one of the small boxes it means that button.
      if (e.key === 'Enter' && e.repeat) return true
      if (e.key === 'Enter' && target.closest('[role="dialog"]')) return false
      if (e.key === 'Escape' && line && !draft) {
        if (typing) target.blur()
        else setLine('')
        return true
      }
      if (e.key === 'Escape' && (draft || pinned)) {
        // One thing at a time: out of the field, away with the words that can't be read, and only then the workout.
        if (typing) target.blur()
        else if (draft && lift) writeLift('')
        else if (draft) setDraft(null)
        else setPinned(null)
        return true
      }
      if (e.key === 'Enter' && !draft && line && (typing || !byTab() || target.tagName !== 'BUTTON')) return enterLine(), true
      // Enter logs, unless you walked to a button with Tab and mean that one.
      if (e.key === 'Enter' && draft && (typing || !byTab() || target.tagName !== 'BUTTON')) {
        // Leaving the field also reads a duration that was typed.
        target.blur()
        setTimeout(() => document.querySelector<HTMLButtonElement>('[data-save]')?.click())
        return true
      }
      // Letters you type while a workout is open are a lift.
      if (draft && !typing && /^[a-z]$/i.test(e.key) && !target.closest('[role="dialog"]')) document.querySelector<HTMLInputElement>('[data-lift]')?.focus()
      // Without one they are the line for a whole workout.
      if (!draft && !typing && document.querySelector('.desk-column') && e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key) && !target.closest('[role="dialog"]')) {
        e.preventDefault()
        flushSync(() => write(behind(line, e.key)))
        const field = document.querySelector<HTMLInputElement>('.headline input[data-line]')
        field?.focus({ preventScroll: true })
        field?.setSelectionRange(field.value.length, field.value.length)
        return true
      }
      return typing || !!target.closest('[data-arrows]')
    },
    [line, write, enterLine, draft, pinned, lift, undo, writeLift, setDraft, setPinned],
  )

  return useMemo(
    () => ({
      store, workouts, today, day, last, times, tones, lifts, unit, draft, pinned, hovered, near, back, said, burst, undoable, seen, lift, puzzled, planned, line, typed, write, itIs, enterLine, addLifts, meant,
      setHovered, setNear, setBack, setSeen, toggle, press, stroke, pick, edit, adjust, cancel, writeLift, addLift, dropLift, save, remove, choose, look, leave, undo, forget, key,
    }),
    [store, workouts, today, day, last, times, tones, lifts, unit, draft, pinned, hovered, near, back, said, burst, undoable, seen, lift, puzzled, planned, line, typed, write, itIs, enterLine, addLifts, meant, setHovered, setBack, toggle, press, stroke, pick, edit, adjust, cancel, writeLift, addLift, dropLift, save, remove, choose, look, leave, undo, forget, key],
  )
}
export type Gym = ReturnType<typeof useGym>
