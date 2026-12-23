import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Dose, Food, Meal, Steps, Supplement, Target, Unit, Water, Weight, Workout } from '../data/format'
import { LIMITS } from '../data/format'
import { addDays, dayText, daysBetween, minutesNow } from '../data/dates'
import { useStore } from '../data/store'
import { roughly } from '../day/parts'
import { estimate } from '../food/estimate'
import { timeFor } from '../food/useFood'
import { logged, noteAbout } from '../health/notes'
import { byTab, useDays, useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { freshMinutes, freshStart, latestStart, minutesOf, NIGHT, on as workoutsOn, timeOf } from '../health/workouts'
import { journey } from '../steps/walks'
import { doseText, looksLike, readSupplement } from '../supplements/kinds'
import { newPiece } from '../wall/pieces'
import { targetOn } from '../weight/trend'
import { readLine, type Part } from './line'

/** What the bars along the bottom are about. */
export const shows = [{ id: 'steps', name: 'Steps' }, { id: 'water', name: 'Water' }, { id: 'supplements', name: 'Supplements' }] as const
export type Show = (typeof shows)[number]['id']
/** One number a day, both of them. */
export type Number_ = 'steps' | 'water'
/** Something on your list, while you change it. */
export interface Editing {
  of: Supplement | null
  name: string
  amount: string
  unit: string
}
/** What Claude said about a meal of the line. */
export interface Guess {
  name: string
  foods: Food[]
  /** All of it is in. */
  whole: boolean
}

export const readAmount = (text: string): number | null | undefined => {
  if (!text.trim()) return null
  const n = Number(text.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 && n <= LIMITS.amount ? n : undefined
}
export const dosesOn = (doses: Dose[], date: string) => doses.filter((d) => d.date === date).sort((a, b) => a.time.localeCompare(b.time) || a.created.localeCompare(b.created))
export const litres = (ml: number) => `${(Math.round(ml / 10) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} l`
export const mlText = (ml: number) => (ml < 1000 ? `${ml.toLocaleString()} ml` : litres(ml))
export const sayOf = (what: Number_, value: number) => (what === 'steps' ? `${value.toLocaleString()} steps` : mlText(value))

type Mark = Extract<Part, { is: 'meal' }>
const stamp = () => new Date().toISOString()

/** Everything Daily remembers while you use it: steps, water, supplements, and the line for the whole day. There is one day and one undo for all of it. */
export function useHabits() {
  const store = useStore()
  const { steps, water, supplements, doses, targets, wall, meals, usuals, workouts, weights, settings } = store
  const today = useToday()
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, undefined)
  const { said, setSaid, undoable, act, undo: takeBack, forget: forgetSteps } = useUndo()
  const [show, setShow] = useState<Show>('steps')
  /** A number that is being pulled, and not saved yet. */
  const [pulling, setPulling] = useState<{ what: Number_; date: string; value: number } | null>(null)
  const [aiming, setAiming] = useState<{ what: Number_; value: number } | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  /** The last thing that went in, so that it can answer. */
  const [burst, setBurst] = useState<{ key: number; date: string; what: Show } | null>(null)
  const unit: Unit = settings.find((s) => s.id === 'unit')?.value === 'lb' ? 'lb' : 'kg'
  /** The day things go to. What you only point at is never written to. */
  const on = pinned ?? today

  const [text, setText] = useState('')
  const [guesses, setGuesses] = useState<Record<string, Guess>>({})
  /** The meal Claude is thinking about. */
  const [asking, setAsking] = useState<string | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  /** You pressed Enter with something in the line that can't be read. */
  const [stuck, setStuck] = useState(false)
  const stop = useRef<() => void>(() => undefined)

  const list = useMemo(() => [...supplements].sort((a, b) => a.created.localeCompare(b.created)), [supplements])
  const stepsBy = useMemo(() => new Map(steps.map((s) => [s.date, s])), [steps])
  const waterBy = useMemo(() => new Map(water.map((w) => [w.date, w])), [water])
  const dosesBy = useMemo(() => {
    const out = new Map<string, Map<string, Dose[]>>()
    for (const d of doses) {
      const of = out.get(d.date) ?? new Map<string, Dose[]>()
      out.set(d.date, of.set(d.supplement, [...(of.get(d.supplement) ?? []), d]))
    }
    return out
  }, [doses])
  const amount = useCallback(
    (what: Number_, date: string) => (pulling?.what === what && pulling.date === date ? pulling.value : what === 'steps' ? stepsBy.get(date)?.count : waterBy.get(date)?.ml) ?? 0,
    [pulling, stepsBy, waterBy],
  )

  /** What has to be saved for a day to have this number. */
  const numbered = useCallback((what: Number_, date: string, value: number): Step[] => {
    const now = stamp()
    if (what === 'water') {
      const was = waterBy.get(date) ?? null
      const is: Water | null = value ? { ...(was ?? { id: crypto.randomUUID(), created: now }), date, ml: value, changed: now } : null
      return was || is ? [step('water', was, is)] : []
    }
    const was = stepsBy.get(date) ?? null
    const is: Steps | null = value ? { ...(was ?? { id: crypto.randomUUID(), created: now }), date, count: value, changed: now } : null
    if (!was && !is) return []
    // A long walk that is finished hangs a postcard on the wall.
    const after = [...steps.filter((s) => s.date !== date), ...(is ? [is] : [])]
    const cards = journey(after).done.slice(journey(steps).done.length).filter((w) => !wall.some((p) => p.card === w.id))
    const made = cards.reduce<typeof wall>((all, w) => [...all, newPiece({ kind: 'postcard', text: w.name, card: w.id }, [...wall, ...all])], [])
    return [step('steps', was, is), ...made.map((p) => step('wall', null, p))]
  }, [steps, stepsBy, waterBy, wall])
  /** The walks among some changes. */
  const walked = (changes: Step[]) => changes.flatMap((s) => (s.list === 'wall' && s.is?.kind === 'postcard' ? [s.is.text] : []))
  const carded = (names: string[]) => (names.length ? ` ${names.at(-1)}, walked end to end. The postcard is on your wall.` : '')

  /** A number for a day: pulled, typed or clicked. `done` is when you let go. */
  const put = useCallback((what: Number_, value: number, { date = on, done = true }: { date?: string; done?: boolean } = {}) => {
    const most = what === 'steps' ? LIMITS.steps : LIMITS.water
    value = Math.round(Math.min(most, Math.max(0, value)))
    if (!done) return setPulling({ what, date, value })
    setPulling(null)
    const was = (what === 'steps' ? stepsBy.get(date)?.count : waterBy.get(date)?.ml) ?? 0
    if (value === was) return
    const changes = numbered(what, date, value)
    const items = changes.flatMap((s) => (s.list === 'steps' && s.is ? [s.is] : []))
    const note = what === 'steps' && value > was ? noteAbout({ ...store, steps: [...steps.filter((s) => s.date !== date), ...items] }, 'steps', today) : undefined
    act(changes, value ? `${was ? `${sayOf(what, value)} now.` : logged(date === today ? note : undefined)}${carded(walked(changes))}` : `${sayOf(what, was)} taken away.`, was ? `${sayOf(what, was)} again.` : `${sayOf(what, value)} taken back.`)
    setBurst({ key: Date.now(), date, what })
    setEditing(null)
  }, [on, stepsBy, waterBy, numbered, store, steps, today, act])

  /** When you took it: now, or at your usual time if you write it down later. */
  const doseOf = useCallback((s: Supplement, date: string, much: number | null = s.amount): Dose => {
    const lately = doses.filter((d) => d.supplement === s.id).sort((a, b) => a.created.localeCompare(b.created)).at(-1)
    const time = date !== today ? lately?.time ?? '09:00' : minutesNow() >= NIGHT * 60 && lately && minutesOf(lately.time) < minutesNow() ? lately.time : timeOf(minutesNow())
    const { name, unit: measure, drawing, tint } = s
    const now = stamp()
    return { id: crypto.randomUUID(), date, time, supplement: s.id, name, amount: much, unit: measure, drawing, tint, created: now, changed: now }
  }, [doses, today])
  /** Fills squares or empties them, all of them as one change. */
  const mark = useCallback((cells: { id: string; date: string }[], to: boolean) => {
    const made: Dose[] = []
    const changes: Step[] = []
    for (const { id, date } of cells) {
      const had = dosesBy.get(date)?.get(id) ?? []
      const s = list.find((x) => x.id === id)
      if (date > today || !!had.length === to) continue
      if (!to) changes.push(...had.map((d) => step('doses', d, null)))
      else if (s) {
        made.push(doseOf(s, date))
        changes.push(step('doses', null, made.at(-1)!))
      }
    }
    if (!changes.length) return
    const { id, date } = cells[0]
    const name = list.find((x) => x.id === id)?.name ?? dosesBy.get(date)?.get(id)?.[0].name ?? 'It'
    if (cells.length > 1) act(changes, to ? 'Logged, all of these.' : 'All of these taken off.', to ? 'Taken back.' : 'They are back.')
    else if (to) act(changes, logged(date === today ? noteAbout({ ...store, doses: [...doses, ...made] }, 'doses', today, name) : undefined), `${name} taken back.`)
    else act(changes, `${name} taken off ${date === today ? 'today' : dayText(date, today)}.`, `${name} is back.`)
    setBurst({ key: Date.now(), date, what: 'supplements' })
  }, [today, dosesBy, list, act, doseOf, store, doses])
  const missing = useCallback((date: string) => list.filter((s) => !dosesBy.get(date)?.has(s.id)), [list, dosesBy])
  const tookAll = useCallback((date: string = on) => {
    const left = missing(date)
    if (!left.length) return
    act(left.map((s) => step('doses', null, doseOf(s, date))), 'Everything on your list, logged.', 'Taken back.')
    setBurst({ key: Date.now(), date, what: 'supplements' })
  }, [on, missing, act, doseOf])

  const edit = useCallback((of: Supplement | null) => {
    setSaid(null)
    setEditing(of ? { of, name: of.name, amount: of.amount === null ? '' : String(of.amount), unit: of.unit } : { of: null, name: '', amount: '', unit: '' })
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>('[data-supplement]')
      el?.focus({ preventScroll: true })
      el?.select()
    })
  }, [setSaid])
  const adjust = useCallback((by: Partial<Editing>) => setEditing((e) => e && { ...e, ...by }), [])
  /** A new one is one line, "Creatine 3 g". Each part of one on the list has a field of its own. */
  const keep = useCallback(() => {
    if (!editing) return
    const now = stamp()
    const { of } = editing
    if (!of) {
      const read = readSupplement(editing.name)
      if (!read) return
      const made: Supplement = { id: crypto.randomUUID(), ...read, ...(looksLike(read.name) ?? { drawing: 'capsule', tint: 'gold' }), created: now, changed: now }
      act([step('supplements', null, made)], `${doseText(made)} is on your list.`, `${made.name} is off your list again.`)
    } else {
      const much = readAmount(editing.amount)
      const name = editing.name.trim().slice(0, 60)
      if (much === undefined || !name) return
      const is = { ...of, name, amount: much, unit: editing.unit.trim().slice(0, 20) }
      if (is.name !== of.name || is.amount !== of.amount || is.unit !== of.unit) act([step('supplements', of, { ...is, changed: now })], 'Changed. What you logged stays as it was.', 'Changed back.')
    }
    setEditing(null)
  }, [editing, act])
  /** What you took of it stays in your days. */
  const drop = useCallback((x: Supplement) => {
    setEditing(null)
    act([step('supplements', x, null)], `${x.name} is off your list. What you logged stays.`, `${x.name} is back on your list.`)
  }, [act])

  const aimOn = useCallback(
    (what: Number_, date: string) => (aiming?.what === what && date >= today ? aiming.value : targetOn(targets, what, date)?.value ?? null),
    [aiming, targets, today],
  )
  const aim = useCallback((what: Number_, value: number | null, done = true) => {
    if (!done) return setAiming({ what, value: value! })
    setAiming(null)
    const id = `${what}-${today}`
    const was = targets.find((t) => t.id === id) ?? null
    if (value === (targetOn(targets, what, today)?.value ?? null)) return
    const now = stamp()
    act([step('targets', was, { ...(was ?? { id, created: now }), what, date: today, value, changed: now } as Target)], value === null ? 'Target taken away.' : 'Target set.', value === null ? 'Target is back.' : 'Target changed back.')
  }, [targets, today, act])

  // The line for the whole day.
  const parts = useMemo(() => readLine(text, { supplements: list, usuals, meals, workouts, unit }), [text, list, usuals, meals, workouts, unit])
  const foodsOf = useCallback((p: Mark): Guess | null => (p.ready ? { name: p.ready.name, foods: p.ready.foods, whole: true } : guesses[p.name] ?? null), [guesses])

  const write = useCallback((to: string) => {
    stop.current()
    setAsking(null)
    setTrouble(null)
    setStuck(false)
    setSaid(null)
    setText(to)
  }, [setSaid])
  /** One thing goes out of the line, with its words. */
  const without = useCallback((p: Part) => {
    const at = text.indexOf(p.words)
    if (at < 0) return
    write(`${text.slice(0, at)}${text.slice(at + p.words.length)}`.replace(/(?:^|[,;\n])\s*(?:and\s*)?(?=[,;\n]|$)/gi, '').replace(/^\s*[,;]\s*/, '').trim())
  }, [text, write])

  /** Asks about one meal after the other, with nothing but its words. */
  const ask = useCallback(async (waiting: Mark[]) => {
    stop.current()
    const control = new AbortController()
    stop.current = () => control.abort()
    setTrouble(null)
    for (const { name } of waiting) {
      setAsking(name)
      setGuesses((g) => ({ ...g, [name]: { name, foods: [], whole: false } }))
      let fine = false
      await estimate({ text: name }, control.signal, (told) => {
        if (control.signal.aborted) return
        if ('food' in told) setGuesses((g) => ({ ...g, [name]: { ...g[name], foods: [...(g[name]?.foods ?? []), told.food] } }))
        else if ('done' in told) {
          fine = true
          setGuesses((g) => ({ ...g, [name]: { ...told.done, whole: true } }))
        } else if ('trouble' in told) setTrouble(told.text)
      })
      if (control.signal.aborted) return
      if (!fine) break
    }
    setAsking(null)
  }, [])

  const save = useCallback(() => {
    const date = on
    const now = stamp()
    const changes: Step[] = []
    const names: string[] = []
    const eaten: Meal[] = [...meals]
    const busy = workoutsOn(workouts, date).map((w) => [minutesOf(w.start) / 60, (minutesOf(w.start) + w.minutes) / 60] as [number, number])
    for (const p of parts) {
      if (p.is === 'steps') { changes.push(...numbered('steps', date, p.count)); names.push('steps') }
      else if (p.is === 'water') { changes.push(...numbered('water', date, p.ml)); names.push('water') }
      else if (p.is === 'dose') { changes.push(step('doses', null, doseOf(p.of, date, p.amount))); names.push(p.of.name) }
      else if (p.is === 'weight') {
        const was = weights.find((w) => w.date === date) ?? null
        const time = date === today ? timeOf(Math.min(minutesNow(), was ? minutesOf(was.time) : NIGHT * 60)) : was?.time ?? '08:00'
        changes.push(step('weights', was, { ...(was ?? { id: crypto.randomUUID(), created: now }), date, time, value: p.value, unit, changed: now } as Weight))
        names.push('weight')
      } else if (p.is === 'gym') {
        const minutes = p.minutes ?? freshMinutes(workouts)
        const latest = latestStart(date)
        const at = p.time ? { start: timeOf(Math.min(minutesOf(p.time), latest)), rough: false }
          : p.part ? { start: timeOf(Math.min(roughly(p.part, minutes, busy, date === today ? { before: minutesNow() / 60 } : {}) * 60, latest)), rough: true }
            : freshStart(workouts, date, minutes)
        const made: Workout = { id: crypto.randomUUID(), date, start: at.start, minutes, ...(at.rough ? { rough: true } : {}), ...(p.lifts.length ? { lifts: p.lifts } : {}), muscles: p.muscles, created: now, changed: now }
        busy.push([minutesOf(made.start) / 60, (minutesOf(made.start) + minutes) / 60])
        changes.push(step('workouts', null, made))
        names.push('workout')
      } else if (p.is === 'meal') {
        const { name, foods } = foodsOf(p)!
        const slot = p.slot === 'late' ? null : p.slot
        const made: Meal = { id: crypto.randomUUID(), date, ...withRough(timeFor(eaten, date, today, { slot, r: p.ready ?? undefined })), name, foods, ...(p.ready?.usual ? { usual: p.ready.usual } : {}), created: now, changed: now }
        eaten.push(made)
        changes.push(step('meals', null, made))
        names.push(name)
      }
    }
    if (!changes.length) return
    const all = names.length > 1 ? `${names.length} things logged${date === today ? '' : ` on ${dayText(date, today)}`}.` : 'Logged.'
    act(changes, `${all}${carded(walked(changes))}`, 'All of it taken back.')
    setBurst({ key: Date.now(), date, what: show })
    setText('')
    setGuesses({})
    setTrouble(null)
    setStuck(false)
  }, [on, parts, meals, workouts, weights, unit, today, numbered, doseOf, foodsOf, act, show])
  /** Enter in the line: ask about the meals, and once everything is there, save it all. */
  const enter = useCallback(() => {
    if (!parts.length || asking) return
    if (parts.some((p) => p.is === 'puzzle')) return setStuck(true)
    const open = parts.filter((p): p is Mark => p.is === 'meal' && !foodsOf(p)?.whole)
    if (open.length) return void ask(open)
    save()
  }, [parts, asking, foodsOf, ask, save])
  /** Claude can't be reached, or you don't want to wait: everything else is saved, and the meals stay in the line. */
  const cancelAsk = useCallback(() => {
    stop.current()
    setAsking(null)
    setGuesses((g) => Object.fromEntries(Object.entries(g).filter(([, x]) => x.whole)))
  }, [])

  const undo = useCallback(() => {
    setEditing(null)
    setPulling(null)
    takeBack()
  }, [takeBack])
  const reset = useCallback(() => {
    stop.current()
    setAsking(null)
    setEditing(null)
    setPulling(null)
    setAiming(null)
  }, [])
  const forget = useCallback(() => {
    forgetSteps()
    reset()
    setPinned(null)
  }, [forgetSteps, reset, setPinned])
  /** Leaving the page keeps what you were writing. */
  const leave = useCallback(() => {
    reset()
    setPinned(null)
    setHovered(null)
    setBack(0)
    setSaid(null)
  }, [reset, setPinned, setHovered, setBack, setSaid])
  const look = useCallback((date: string) => setPinned(date >= today ? null : date), [today, setPinned])
  const choose = useCallback((date: string) => {
    if (date > today) return
    setPinned((now) => (now === date || date === today ? null : date))
    setSaid(null)
  }, [today, setPinned, setSaid])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'INPUT'
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (el as HTMLInputElement).value)) {
      undo()
      return true
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (el.closest('[role="dialog"]')) return true
    const inLine = el.matches('[data-line]')
    if (e.key === 'Escape' && (typing || asking || editing || text || pinned)) {
      if (asking) cancelAsk()
      else if (typing && !(editing && !inLine)) el.blur()
      else if (editing) setEditing(null)
      else if (text) write('')
      else setPinned(null)
      return true
    }
    if (e.key === 'Enter' && editing && typing && !inLine) {
      keep()
      return true
    }
    if (e.key === 'Enter' && (inLine || (text && !typing && (!byTab() || el.tagName !== 'BUTTON')))) {
      enter()
      return true
    }
    // Whatever you type anywhere goes into the line.
    if (!typing && !editing && e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key)) {
      write(text + e.key)
      setTimeout(() => {
        const field = document.querySelector<HTMLInputElement>('.headline [data-line]')
        field?.focus({ preventScroll: true })
        field?.setSelectionRange(field.value.length, field.value.length)
      })
      return true
    }
    return typing || !!el.closest('[data-arrows]')
  }, [undo, asking, editing, text, pinned, cancelAsk, write, setPinned, keep, enter])
  useEffect(() => {
    if (store.problem) reset()
  }, [store.problem, reset])

  const trip = useMemo(() => journey(steps), [steps])
  /** The oldest day there is anything on, for how far the bars go back. */
  const first = useMemo(() => [...steps, ...water, ...doses].reduce((most, x) => Math.max(most, daysBetween(x.date, today)), 0), [steps, water, doses, today])
  const used = steps.length > 0 || water.length > 0 || supplements.length > 0 || targets.some((t) => (t.what === 'steps' || t.what === 'water') && t.value !== null)

  return useMemo(() => ({
    store, today, day, on, pinned, hovered, back, said, undoable, show, pulling, aiming, editing, burst, text, parts, asking, trouble, stuck, list, dosesBy, trip, first, used,
    /** Meals Claude hasn't seen yet. */
    open: parts.filter((p) => p.is === 'meal' && !foodsOf(p)?.whole),
    dayName: day === today ? 'Today' : dayText(day, today),
    /** The last days the grid shows, the day you look at always among them. */
    grid: (count: number) => {
      const ago = daysBetween(day, today)
      const end = ago >= back && ago < back + count ? addDays(today, -back) : day
      return Array.from({ length: count }, (_, i) => addDays(end, i - count + 1))
    },
    amount, put, mark, missing, tookAll, edit, adjust, keep, drop, aim, aimOn, foodsOf, write, without, enter, cancelAsk, setShow, setHovered, setBack, setEditing,
    choose, look, leave, undo, forget, key,
  }), [
    store, today, day, on, pinned, hovered, back, said, undoable, show, pulling, aiming, editing, burst, text, parts, asking, trouble, stuck, list, dosesBy, trip, first, used,
    amount, put, mark, missing, tookAll, edit, adjust, keep, drop, aim, aimOn, foodsOf, write, without, enter, cancelAsk, setHovered, setBack,
    choose, look, leave, undo, forget, key,
  ])
}
export type Habits = ReturnType<typeof useHabits>
const withRough = ({ time, rough }: { time: string; rough: boolean }) => ({ time, ...(rough ? { rough } : {}) })
