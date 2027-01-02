import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Dose, Food, Meal, Sleep, Steps, Supplement, Target, Unit, Water, Weight, Workout } from '../data/format'
import { LIMITS } from '../data/format'
import { addDays, dateKey, dayText, daysBetween, minutesNow, TURN } from '../data/dates'
import { save as store1, setChoice, useStore } from '../data/store'
import { roughly } from '../day/parts'
import { estimate } from '../food/estimate'
import { timeFor } from '../food/useFood'
import { logged, noteAbout } from '../health/notes'
import { byTab, useDays, useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { nameFor, freshMinutes, freshStart, latestStart, minutesOf, NIGHT, on as workoutsOn, timeOf } from '../health/workouts'
import { journey } from '../steps/walks'
import { doseText, looksLike, readSupplement } from '../supplements/kinds'
import { dayIn } from '../todos/when'
import { newPiece } from '../wall/pieces'
import { convert, reached, spotsOf, targetOn, tenth, trendAt, trendNow, valueIn, weightText } from '../weight/trend'
import { wholeAside } from '../words/when'
import { behind } from '../words/letters'
import { listed as inRow, NONE, noneOn, nonesOn, withNone, type None } from '../front/evening'
import { openNow, PARTS, usualIn, type Ask, type Num } from './asks'
import { readLine, type Known, type Part } from './line'
import { apart } from './apart'
import { LATEST, longText, nightOf, nightsTo, offered, untilNow, savedAs, usualOf, type Night } from './sleep'

/** What the bars along the bottom are about. */
export const shows = [{ id: 'sleep', name: 'Sleep' }, { id: 'steps', name: 'Steps' }, { id: 'water', name: 'Water' }, { id: 'supplements', name: 'Supplements' }] as const
export type Show = (typeof shows)[number]['id']
/** One number a day, both of them. */
export type Number_ = 'steps' | 'water'
/** Everything that can answer when it went in. */
export type What = Show | 'weight'
/** How far back the line of your weight goes. */
export const spans = [{ days: 28, name: '4 weeks' }, { days: 91, name: '3 months' }, { days: 365, name: 'A year' }] as const
export type Span = (typeof spans)[number]['days']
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
  const { steps, water, sleeps, supplements, doses, targets, wall, meals, usuals, workouts, weights, settings } = store
  const today = useToday()
  const [text, setText] = useState('')
  /** A day the line names: "yesterday 8200 steps". The page stands on it while you type. */
  const aside = useMemo(() => (text.trim() ? wholeAside(text, today) : null), [text, today])
  const { day, pinned, setPinned, hovered, setHovered, back, setBack } = useDays(today, aside?.date)
  const { said, setSaid, undoable, act, undo: takeBack, forget: forgetSteps } = useUndo('daily')
  const [show, setShow] = useState<Show>('steps')
  /** A number that is being pulled, and not saved yet. */
  const [pulling, setPulling] = useState<{ what: Number_; date: string; value: number } | null>(null)
  const [aiming, setAiming] = useState<{ what: Number_ | 'weight'; value: number } | null>(null)
  /** The weigh-in or the night in your hand, not saved yet. */
  const [sliding, setSliding] = useState<{ date: string; value: number } | null>(null)
  const [dreaming, setDreaming] = useState<{ date: string; night: Night } | null>(null)
  /** The day as one line, or the last four weeks of all of it. */
  const [weeks, setWeeks] = useState(false)
  const [span, setSpan] = useState<Span>(28)
  const [editing, setEditing] = useState<Editing | null>(null)
  /** The part whose number is being typed, what its field says before it is saved, and what you said not now to. */
  const [hand, setHand] = useState<Ask | null>(null)
  /** What the ring was turned to. Without it, it is what the page asks for. */
  const [face, setFace] = useState<Ask | null>(null)
  const [trying, setTrying] = useState<{ what: Num; date: string; value: number | Night } | null>(null)
  const [later, setLater] = useState<ReadonlySet<string>>(new Set())
  /** The last thing that went in, so that it can answer. */
  const [burst, setBurst] = useState<{ key: number; date: string; what: What } | null>(null)
  const unit: Unit = settings.find((s) => s.id === 'unit')?.value === 'lb' ? 'lb' : 'kg'
  /** The day things go to. What you only point at is never written to. */
  const on = aside?.date ?? pinned ?? today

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
  const weighed = useMemo(() => new Map(weights.map((w) => [w.date, w])), [weights])
  const sleptBy = useMemo(() => new Map(sleeps.map((s) => [s.date, s])), [sleeps])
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
    const { from: _from, ...typed } = was ?? { id: crypto.randomUUID(), created: now, from: undefined }
    const is: Steps | null = value ? { ...typed, date, count: value, changed: now } : null
    if (!was && !is) return []
    // A long walk that is finished hangs a postcard on the wall.
    const after = [...steps.filter((s) => s.date !== date), ...(is ? [is] : [])]
    const cards = journey(after).done.slice(journey(steps).done.length).filter((w) => !wall.some((p) => p.card === w.id))
    const made = cards.reduce<typeof wall>((all, w) => [...all, newPiece({ kind: 'postcard', text: w.name, card: w.id }, [...wall, ...all])], [])
    return [step('steps', was, is), ...made.map((p) => step('wall', null, p))]
  }, [steps, stepsBy, waterBy, wall])
  /** What the phone counted, for the days nobody typed a number for. It says nothing and is nothing to undo; only a finished walk hangs its postcard. */
  const counted = useCallback((days: { date: string; count: number }[]) => {
    const now = stamp()
    let all = steps
    for (const { date, count } of days) {
      const was = all.find((s) => s.date === date)
      if (was && (was.from !== 'phone' || was.count >= count)) continue
      const is: Steps = { ...(was ?? { id: crypto.randomUUID(), created: now }), date, count: Math.min(count, LIMITS.steps), from: 'phone', changed: now }
      all = [...all.filter((s) => s.date !== date), is]
      store1('steps', is)
    }
    if (all === steps) return
    const cards = journey(all).done.slice(journey(steps).done.length).filter((w) => !wall.some((p) => p.card === w.id))
    cards.reduce<typeof wall>((made, w) => { const p = newPiece({ kind: 'postcard', text: w.name, card: w.id }, [...wall, ...made]); store1('wall', p); return [...made, p] }, [])
  }, [steps, wall])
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
    act(changes, value ? `${was ? `${sayOf(what, value)} now.` : logged(sayOf(what, value), date, today, date === today ? note : undefined)}${carded(walked(changes))}` : `${sayOf(what, was)} taken away.`, was ? `${sayOf(what, was)} again.` : `${sayOf(what, value)} taken back.`)
    setBurst({ key: Date.now(), date, what })
    setEditing(null)
  }, [on, stepsBy, waterBy, numbered, store, steps, today, act])

  // Weight. The unit is the one you use now; what was typed in the other one is worked out.
  const heavy = useCallback((date: string) => {
    if (sliding?.date === date) return sliding.value
    const w = weighed.get(date)
    return w ? valueIn(w, unit) : null
  }, [sliding, weighed, unit])
  /** Every weigh-in, the one in your hand among them, so that the line bends while you pull. */
  const spots = useMemo(() => {
    if (!sliding) return spotsOf(weights, unit)
    const held = { id: 'held', date: sliding.date, time: '08:00', value: sliding.value, unit, created: '', changed: '' }
    return spotsOf([...weights.filter((w) => w.date !== sliding.date), held], unit)
  }, [weights, unit, sliding])
  /** The line on a day. Before the first weigh-in there is none. */
  const trendOn = useCallback((date: string) => {
    if (!spots.length || date < spots[0].date) return null
    // It goes no further than your last weigh-in: what comes after isn't known.
    return trendAt(spots, Math.min(spots.at(-1)!.day, daysBetween(spots[0].date, date)))
  }, [spots])
  const weighIn = useCallback((date: string, value: number): Weight => {
    const was = weighed.get(date)
    const lately = [...weights].filter((w) => w.date < date).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.time ?? '08:00'
    // Written down at night, it was at your usual time.
    const time = was?.time ?? (date === today && minutesNow() < NIGHT * 60 ? timeOf(minutesNow()) : lately)
    const now = stamp()
    return { ...(was ?? { id: crypto.randomUUID(), created: now }), date, time, value, unit, changed: now } as Weight
  }, [weighed, weights, today, unit])
  /** What you weighed on a day, one weigh-in a day. null takes it away. */
  const weigh = useCallback((value: number | null, { date = on, done = true }: { date?: string; done?: boolean } = {}) => {
    if (value !== null) {
      const [least, most] = LIMITS.weight[unit]
      value = tenth(Math.min(most, Math.max(least, value)))
      if (!done) return setSliding({ date, value })
    }
    setSliding(null)
    const was = weighed.get(date) ?? null
    if (value === null ? !was : was && valueIn(was, unit) === value) return
    const say = (w: Weight) => `${weightText(valueIn(w, unit))} ${unit}`
    if (value === null) return act([step('weights', was, null)], `${say(was!)} taken away.`, `${say(was!)} again.`)
    const is = weighIn(date, value)
    const after = [...weights.filter((w) => w.date !== date), is]
    const target = targetOn(targets, 'weight', today)
    const there = (list: Weight[]) => { const now = trendNow(spotsOf(list, unit)); return !!target && now !== null && reached(now, target, unit) }
    // The line has to get there, so it takes more than one light morning.
    const words = date === today && there(after) && !there(weights) ? 'Your line is at your target.' : was ? `${say(is)} now.` : logged(say(is), date, today, date === today ? noteAbout({ ...store, weights: after }, 'weights', today) : undefined)
    act([step('weights', was, is)], words, was ? `${say(was)} again.` : `${say(is)} taken back.`)
    setBurst({ key: Date.now(), date, what: 'weight' })
    setEditing(null)
  }, [on, unit, weighed, weights, weighIn, act, store, targets, today])

  // Sleep.
  /** As far as a day has come, for getting up. */
  const latestOn = useCallback((date: string) => (date === today ? Math.min(LATEST, minutesNow()) : LATEST), [today])
  const slept = useCallback((date: string): Night | null => {
    if (dreaming?.date === date) return dreaming.night
    const s = sleptBy.get(date)
    return s ? nightOf(s) : null
  }, [dreaming, sleptBy])
  /** The four weeks up to a day, and what is usual in them. */
  const nights = useMemo(() => nightsTo(sleptBy, day, 28), [sleptBy, day])
  const usual = useMemo(() => usualOf(nights), [nights])
  /** Your usual night, for a day without one. */
  const [offer, early] = useMemo((): [Night | null, boolean] => {
    if (day !== on || sleptBy.has(on)) return [null, false]
    const habit = usualOf(nightsTo(sleptBy, on, 14)) ?? usual
    const is = offered(habit, latestOn(on))
    // The page is open in the morning, so you are up, also before your usual hour.
    const now = !is && on === today && isMorning(minutesNow()) ? untilNow(habit, minutesNow()) : null
    return [is ?? now, !!now]
  }, [day, on, sleptBy, usual, latestOn, today])
  const rest = useCallback((night: Night | null, { date = on, done = true }: { date?: string; done?: boolean } = {}) => {
    if (night && !done) return setDreaming({ date, night })
    setDreaming(null)
    const was = sleptBy.get(date) ?? null
    const say = (n: Night) => `${longText(n.to - n.from)} of sleep`
    if (!night) return was ? act([step('sleeps', was, null)], 'That night taken away.', 'The night is back.') : undefined
    if (was) {
      const n = nightOf(was)
      if (n.from === night.from && n.to === night.to && !!n.rough === !!night.rough) return
    }
    const now = stamp()
    const { rough: _rough, ...rest } = was ?? { id: crypto.randomUUID(), created: now, rough: false }
    const is = { ...rest, date, ...savedAs(night), changed: now } as Sleep
    act([step('sleeps', was, is)], was ? `${say(night)} now.` : `${say(night)}, logged.`, was ? `${say(nightOf(was))} again.` : 'Taken back.')
    setBurst({ key: Date.now(), date, what: 'sleep' })
    setEditing(null)
  }, [on, sleptBy, act])

  /** What is usual in the four weeks before a day, each from at least four of them. */
  const usuals4 = useMemo(() => {
    const days = Array.from({ length: 28 }, (_, i) => addDays(day, -i - 1))
    const of = (get: (d: string) => number | null | undefined, by: number) => usualIn(days.flatMap((d) => get(d) || []), by)
    return {
      sleep: of((d) => { const s = sleptBy.get(d); if (!s) return null; const n = nightOf(s); return n.to - n.from }, 5), weight: of((d) => { const w = weighed.get(d); return w && valueIn(w, unit) }, 0.1),
      water: of((d) => waterBy.get(d)?.ml, 50), steps: of((d) => stepsBy.get(d)?.count, 100),
    }
  }, [day, sleptBy, weighed, waterBy, stepsBy, unit])
  /** What stands there in dashes as long as nothing is written down: what it usually is, or what you are typing. */
  const offers = useMemo(() => {
    const own = trying?.date === on ? trying : null
    const free = (what: Num, has: boolean, usual: number | null) => (day !== on || has ? null : own?.what === what ? (own.value as number) : usual)
    const trend = trendOn(on)
    return {
      sleep: day !== on || sleptBy.has(on) || dreaming ? null : own?.what === 'sleep' ? (own.value as Night) : offer,
      weight: free('weight', weighed.has(on) || !!sliding, trend === null ? null : tenth(trend)),
      water: free('water', waterBy.has(on) || pulling?.what === 'water', usuals4.water && Math.round(usuals4.water.middle / 250) * 250),
      steps: free('steps', stepsBy.has(on) || pulling?.what === 'steps', usuals4.steps && Math.round(usuals4.steps.middle / 500) * 500),
    }
  }, [trying, day, on, sleptBy, dreaming, offer, weighed, sliding, trendOn, waterBy, stepsBy, pulling, usuals4])
  /** What the field of a part says. The drawing goes with it: in dashes, or if it is written down already, as it will be. */
  const attempt = useCallback((what: Num, value: number | Night | null) => {
    const there = { sleep: sleptBy, weight: weighed, water: waterBy, steps: stepsBy }[what].has(on)
    if (!there) return setTrying(value === null ? null : { what, date: on, value })
    if (what === 'sleep') setDreaming(value === null ? null : { date: on, night: value as Night })
    else if (what === 'weight') setSliding(value === null ? null : { date: on, value: value as number })
    else setPulling(value === null ? null : { what, date: on, value: value as number })
  }, [on, sleptBy, weighed, waterBy, stepsBy])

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
    if (cells.length > 1) act(changes, to ? `${made.length} days or supplements logged.` : 'All of these taken off.', to ? 'Taken back.' : 'They are back.')
    else if (to) act(changes, logged(name, date, today, date === today ? noteAbout({ ...store, doses: [...doses, ...made] }, 'doses', today, name) : undefined), `${name} taken back.`)
    else act(changes, `${name} taken off ${date === today ? 'today' : dayText(date, today)}.`, `${name} is back.`)
    setBurst({ key: Date.now(), date, what: 'supplements' })
  }, [today, dosesBy, list, act, doseOf, store, doses])
  const missing = useCallback((date: string) => list.filter((s) => !dosesBy.get(date)?.has(s.id)), [list, dosesBy])
  /** What of the list is still asked for: neither taken nor said that you didn't. */
  const untaken = useCallback((date: string) => { const no = nonesOn(settings, date); return missing(date).filter((s) => !no.includes(notOf(s))) }, [missing, settings])
  const tookAll = useCallback((date: string = on) => {
    const left = untaken(date)
    if (!left.length) return
    act(left.map((s) => step('doses', null, doseOf(s, date))), logged(inRow(left.map((s) => s.name), 4), date, today), 'Taken back.')
    setBurst({ key: Date.now(), date, what: 'supplements' })
  }, [on, untaken, act, doseOf, today])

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
    (what: Number_ | 'weight', date: string) => {
      if (aiming?.what === what && date >= today) return aiming.value
      const t = targetOn(targets, what, date)
      return t ? (what === 'weight' ? valueIn({ value: t.value!, unit: t.unit! }, unit) : t.value) : null
    },
    [aiming, targets, today, unit],
  )
  const aim = useCallback((what: Number_ | 'weight', value: number | null, done = true) => {
    if (!done) return setAiming({ what, value: value! })
    setAiming(null)
    const id = `${what}-${today}`
    const was = targets.find((t) => t.id === id) ?? null
    const t = targetOn(targets, what, today)
    if (value === null ? !t : t && t.value === value && (what !== 'weight' || t.unit === unit)) return
    const now = stamp()
    const line = what === 'weight' && value !== null ? trendNow(spotsOf(weights, unit)) : null
    const more = what === 'weight' ? { unit, from: line === null ? undefined : tenth(line) } : {}
    act([step('targets', was, { ...(was ?? { id, created: now }), what, date: today, value, ...more, changed: now } as Target)], value === null ? 'Target taken away.' : 'Target set.', value === null ? 'Target is back.' : 'Target changed back.')
  }, [targets, today, act, weights, unit])

  /** What a day has, and what you have written down at all these days. */
  const there = useCallback((date: string): Set<Ask> => new Set([sleptBy.has(date) && 'sleep', weighed.has(date) && 'weight', waterBy.has(date) && 'water', stepsBy.has(date) && 'steps', list.length > 0 && !untaken(date).length && 'supplements'].filter((x): x is Ask => !!x)), [sleptBy, weighed, waterBy, stepsBy, list, untaken])
  const uses = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => addDays(on, -i - 1))
    const by: Record<Ask, (d: string) => boolean> = { sleep: (d) => sleptBy.has(d), weight: (d) => weighed.has(d), water: (d) => waterBy.has(d), steps: (d) => stepsBy.has(d), supplements: (d) => dosesBy.has(d) }
    return new Set(PARTS.filter((a) => days.filter(by[a]).length > 2 && (a !== 'supplements' || list.length > 0)))
  }, [on, sleptBy, weighed, waterBy, stepsBy, dosesBy, list])
  const has = useMemo(() => there(on), [there, on])
  /** What the page asks, one after the other: what you write down these days and isn't there yet, each at its hour. */
  const openFor = useCallback((has: ReadonlySet<Ask>) => {
    const not = new Set<Ask>([...(nonesOn(settings, on) as Ask[]), ...PARTS.filter((a) => later.has(`${on} ${a}`))])
    return openNow({ hour: on === today ? minutesNow() / 60 : 24, has, uses, not })
  }, [settings, on, today, later, uses])
  const hour = Math.floor(minutesNow() / 60)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const gaps = useMemo(() => openFor(has), [openFor, has, hour])
  const asks = useMemo(() => (day === on && !weeks && !editing ? gaps : []), [day, on, weeks, editing, gaps])

  // The line for the whole day.
  /** What it has to know about a day to read it. */
  const knownOn = useCallback((date: string): Known => ({
    days: { today, on: date, of: knownOn },
    supplements: list, usuals, meals, workouts, unit, latest: latestOn(date), usual: usualOf(nightsTo(sleptBy, date, 28)),
    has: { steps: stepsBy.get(date)?.count ?? 0, water: waterBy.get(date)?.ml ?? 0 },
  }), [today, list, usuals, meals, workouts, unit, latestOn, sleptBy, stepsBy, waterBy])
  const line = aside?.rest ?? text
  /** As long as the page asks how you slept, "1 to 9" is the answer. */
  const asksNight = on === today && !pinned && !sleptBy.has(today) && isMorning(minutesNow())
  const [asked] = gaps
  const parts = useMemo(() => readLine(line, { ...knownOn(on), asksNight, asks: asked }), [line, on, knownOn, asksNight, asked])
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
    const found = placeOf(p, text)
    if (!found) return
    write(`${text.slice(0, found.index!)}${text.slice(found.index! + found[0].length)}`.replace(/(?:^|[,;\n])\s*(?:and\s*)?(?=[,;\n]|$)/gi, '').replace(/^\s*[,;]\s*/, '').trim())
  }, [text, write])

  /** Something that wasn't clear is what you say now. */
  const instead = useCallback((p: Part, words: string) => {
    const found = placeOf(p, text)
    if (found) write(`${text.slice(0, found.index!)}${words}${text.slice(found.index! + found[0].length)}`)
  }, [text, write])

  /** Asks about one meal after the other, with nothing but its words. */
  const ponder = useCallback(async (waiting: Mark[]) => {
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

  /** What has to be saved for a day that was read. Its meals have to be known by now. */
  const changesOn = useCallback((parts: Part[], date: string) => {
    const now = stamp()
    const changes: Step[] = []
    const names: string[] = []
    const eaten: Meal[] = [...meals]
    const busy = workoutsOn(workouts, date).map((w) => [minutesOf(w.start) / 60, (minutesOf(w.start) + w.minutes) / 60] as [number, number])
    for (const p of parts) {
      if (p.is === 'steps') { changes.push(...numbered('steps', date, p.count)); names.push(sayOf('steps', p.count)) }
      else if (p.is === 'water') { changes.push(...numbered('water', date, p.ml)); names.push(sayOf('water', p.ml)) }
      else if (p.is === 'dose') { changes.push(step('doses', null, doseOf(p.of, date, p.amount))); names.push(p.of.name) }
      else if (p.is === 'weight') {
        changes.push(step('weights', weighed.get(date) ?? null, weighIn(date, p.value)))
        names.push(`${weightText(p.value)} ${unit}`)
      } else if (p.is === 'sleep') {
        const was = sleptBy.get(date) ?? null
        changes.push(step('sleeps', was, { ...(was ? { id: was.id, created: was.created } : { id: crypto.randomUUID(), created: now }), date, ...savedAs(p.night), changed: now }))
        names.push(`${longText(p.night.to - p.night.from)} of sleep`)
      } else if (p.is === 'gym') {
        const minutes = p.minutes ?? freshMinutes(workouts)
        const latest = latestStart(date)
        const at = p.time ? { start: timeOf(Math.min(minutesOf(p.time), latest)), rough: false }
          : p.part ? { start: timeOf(Math.min(roughly(p.part, minutes, busy, date === today ? { before: minutesNow() / 60 } : {}) * 60, latest)), rough: true }
            : freshStart(workouts, date, minutes)
        const made: Workout = { id: crypto.randomUUID(), date, start: at.start, minutes, ...(at.rough ? { rough: true } : {}), ...(p.lifts.length ? { lifts: p.lifts } : {}), muscles: p.muscles, created: now, changed: now }
        busy.push([minutesOf(made.start) / 60, (minutesOf(made.start) + minutes) / 60])
        changes.push(step('workouts', null, made))
        names.push(nameFor(p.muscles))
      } else if (p.is === 'meal') {
        const { name, foods } = foodsOf(p)!
        const slot = p.slot === 'late' ? null : p.slot
        const made: Meal = { id: crypto.randomUUID(), date, ...withRough(timeFor(eaten, date, today, { slot, r: p.ready ?? undefined })), name, foods, ...(p.ready?.usual ? { usual: p.ready.usual } : {}), created: now, changed: now }
        eaten.push(made)
        changes.push(step('meals', null, made))
        names.push(name)
      }
    }
    return { changes, names }
  }, [meals, workouts, weighed, weighIn, sleptBy, today, numbered, doseOf, foodsOf])
  /** The same for a line with more than one day in it. `days` says what is kept on which. */
  const changesFor = useCallback((parts: Part[], date: string) => {
    const dates = [...new Set(parts.map((p) => p.date ?? date))]
    const days = dates.map((d) => ({ date: d, ...changesOn(parts.filter((p) => (p.date ?? date) === d), d) }))
    const cards = new Set<string>()
    // A walk is finished once.
    const changes = days.flatMap((d) => d.changes).filter((c) => { const card = c.list === 'wall' ? c.is?.card : undefined; return !card || (!cards.has(card) && !!cards.add(card)) })
    return { changes, names: days.flatMap((d) => d.names), days }
  }, [changesOn])
  /** Saves it as one change. False when there is nothing in it. */
  const log = useCallback((parts: Part[], date: string) => {
    const { changes, days } = changesFor(parts, date)
    if (!changes.length) return false
    const all = days.filter((d) => d.names.length).map((d) => logged(inRow(d.names, 4), d.date, today)).join(' ')
    act(changes, `${all}${carded(walked(changes))}`, 'All of it taken back.')
    setBurst({ key: Date.now(), date, what: show })
    return true
  }, [changesFor, today, act, show])
  /** There was none of it on a day, as the evening keeps it. */
  const noneOf = useCallback((what: None, date: string) => {
    const was = settings.find((s) => s.id === NONE) ?? null
    act([step('settings', was, { id: NONE, value: withNone(settings, date, what), changed: stamp() })], noneOn(what, date, today), 'It is open again.')
  }, [settings, act, today])
  /** "no creatine": only that one, and the others are still asked for. */
  const noDose = useCallback((some: Supplement[], date: string) => {
    const was = settings.find((s) => s.id === NONE) ?? null
    const value = some.reduce((value, s) => withNone([{ id: NONE, value, changed: '' }], date, notOf(s)), was?.value ?? '')
    act([step('settings', was, { id: NONE, value, changed: stamp() })], `${noDoseText(some, date, today)}.`, `${inRow(some.map((s) => s.name))} open again.`)
  }, [settings, act, today])
  const save = useCallback(() => {
    if (!log(parts, on)) return
    // The page goes back to the day it was on: what is written next is about that one.
    setText('')
    setGuesses({})
    setTrouble(null)
    setStuck(false)
  }, [log, parts, on])
  /** Enter in the line: ask about the meals, and once everything is there, save it all. */
  const enter = useCallback(() => {
    if (!parts.length || asking) return
    const { now, open, words } = apart(parts, (p) => !!foodsOf(p)?.whole)
    if (!words) return save()
    // What is clear doesn't wait for the rest. Only that stays in the line, for the same day.
    if (now.length && log(now, on)) {
      setText(aside && parts.some((p) => !now.includes(p) && !p.said) ? `${aside.said} ${words}` : words)
    }
    setStuck(parts.some((p) => p.is === 'puzzle'))
    if (open.length) void ponder(open)
  }, [parts, asking, foodsOf, ponder, save, log, on, aside])
  /** Claude can't be reached, or you don't want to wait: everything else is saved, and the meals stay in the line. */
  const cancelAsk = useCallback(() => {
    stop.current()
    setAsking(null)
    setGuesses((g) => Object.fromEntries(Object.entries(g).filter(([, x]) => x.whole)))
  }, [])

  const undo = useCallback(() => {
    setEditing(null)
    setPulling(null)
    setSliding(null)
    setDreaming(null)
    takeBack()
  }, [takeBack])
  const reset = useCallback(() => {
    stop.current()
    setAsking(null)
    setEditing(null)
    setPulling(null)
    setSliding(null)
    setDreaming(null)
    setAiming(null)
    setHand(null)
    setTrying(null)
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
    setFace(null)
  }, [reset, setPinned, setHovered, setBack, setSaid])
  const look = useCallback((date: string) => setPinned(date >= today ? null : date), [today, setPinned])
  const choose = useCallback((date: string) => {
    if (date > today) return
    setPinned((now) => (now === date || date === today ? null : date))
    setSaid(null)
  }, [today, setPinned, setSaid])

  const ask = hand ?? (dreaming || sliding || pulling ? null : asks[0] ?? null)
  /** From one part to the next: Enter goes on to what is still open, Tab to the one beside it. False where there is none. */
  const goOn = useCallback((from: Ask | null, by: 1 | -1, kept: boolean): boolean => {
    const to = kept ? openFor(new Set([...has, from!])).find((a) => PARTS.indexOf(a) > PARTS.indexOf(from!)) ?? null : from ? PARTS[PARTS.indexOf(from) + by] ?? null : asks[0] ?? 'sleep'
    setHand(to === 'supplements' ? null : to)
    setFace(to ?? from)
    if (to === 'supplements') setTimeout(() => (document.querySelector<HTMLElement>('[data-took-all]') ?? document.querySelector<HTMLElement>('.ring-pill, .s-pill'))?.focus({ preventScroll: true }))
    return !!to
  }, [openFor, has, asks])
  /** There was none of it, when the page asks for it: a bare Enter says that and never a number nobody measured. */
  const noneNow = useCallback((what: Num) => { if (what !== 'sleep' && gaps.includes(what)) noneOf(what, on) }, [gaps, noneOf, on])
  /** The answer of Enter, and on to the next question. Your usual night is kept roughly; what is measured or counted has to come from you. */
  const keepAsked = useCallback(() => {
    if (!ask) return
    if (ask === 'supplements') { setFace(ask); return tookAll() }
    if (ask === 'sleep') { if (!offers.sleep) return setHand(ask); rest(offers.sleep) } else noneNow(ask)
    goOn(ask, 1, true)
  }, [ask, offers, rest, noneNow, tookAll, goOn])
  /** A press on the usual number, with its name on the button. */
  const asUsual = useCallback(() => {
    if ((ask !== 'water' && ask !== 'steps') || !offers[ask]) return
    put(ask, offers[ask]!)
    goOn(ask, 1, true)
  }, [ask, offers, put, goOn])
  const notNow = useCallback(() => { if (ask) setLater((s) => new Set([...s, `${on} ${ask}`])); setHand(null); setFace(null) }, [ask, on])
  /** Words typed where a number was asked for. */
  const intoLine = useCallback((words: string) => {
    setHand(null)
    write(words)
    setTimeout(() => document.querySelector<HTMLElement>('.headline input[data-line]')?.focus({ preventScroll: true }))
  }, [write])
  // Another day, or another way to write, and nothing is in hand.
  useEffect(() => { setHand(null); setTrying(null) }, [on, weeks])

  /** Nothing of all this was ever written down. */
  const blank = !steps.length && !water.length && !sleeps.length && !doses.length && !weights.length && !pulling && !sliding && !dreaming
  /** Before noon the night is what is new: as long as it isn't written down, the page asks for it. */
  const morning = !pinned && ask === 'sleep' && on === today && isMorning(minutesNow())
  /** The day before, with the cursor in the line: what wasn't written down last night. */
  const toYesterday = useCallback(() => {
    setPinned(addDays(today, -1))
    setSaid(null)
    setTimeout(() => document.querySelector<HTMLElement>('.headline input[data-line]')?.focus({ preventScroll: true }))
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
    if (e.key === 'Escape' && (typing || asking || editing || text || pinned || weeks)) {
      if (asking) cancelAsk()
      else if (typing && !(editing && !inLine)) el.blur()
      else if (editing) setEditing(null)
      else if (text) write('')
      else if (pinned) setPinned(null)
      else setWeeks(false)
      return true
    }
    if (e.key === 'Enter' && editing && typing && !inLine) {
      keep()
      return true
    }
    const free = !typing && !editing && (!byTab() || !el.matches('button, a, [role="slider"]'))
    if (e.key === 'Enter' && ask && !text && (inLine || free)) {
      e.preventDefault()
      if (!e.repeat) keepAsked()
      return true
    }
    if (e.key === 'Tab' && !text && !weeks && !editing && !store.problem && (inLine ? !e.shiftKey : el === document.body)) {
      e.preventDefault()
      return goOn(null, 1, false)
    }
    if (e.key === 'Enter' && (inLine || (text && !typing && (!byTab() || el.tagName !== 'BUTTON')))) {
      enter()
      return true
    }
    // Whatever you type anywhere goes into the line.
    if (!typing && !editing && e.key.length === 1 && /[\p{L}\p{N}]/u.test(e.key)) {
      e.preventDefault()
      // At once, or the next key is still lost.
      flushSync(() => {
        write(behind(text, e.key, !parts.some((p) => p.is === 'puzzle')))
        setWeeks(false)
      })
      const field = document.querySelector<HTMLInputElement>('.headline input[data-line]')
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
      return true
    }
    return typing || !!el.closest('[data-arrows]')
  }, [undo, asking, editing, text, parts, pinned, weeks, cancelAsk, write, setPinned, keep, enter, ask, keepAsked, goOn, store.problem])
  useEffect(() => {
    if (store.problem) reset()
  }, [store.problem, reset])

  const trip = useMemo(() => journey(steps), [steps])
  /** The oldest day there is anything on, for how far the bars go back. */
  const first = useMemo(() => [...steps, ...water, ...doses, ...weights, ...sleeps].reduce((most, x) => Math.max(most, daysBetween(x.date, today)), 0), [steps, water, doses, weights, sleeps, today])
  const used = steps.length > 0 || sleeps.length > 0 || water.length > 0 || supplements.length > 0 || targets.some((t) => (t.what === 'steps' || t.what === 'water') && t.value !== null)

  /** The last weigh-in. */
  const last = useMemo(() => [...weights].sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null, [weights])
  const setUnit = useCallback((to: Unit) => {
    if (sliding) setSliding({ ...sliding, value: tenth(convert(sliding.value, unit, to)) })
    setChoice('unit', to)
  }, [sliding, unit])
  /** How many were on your list on a day. What you added later wasn't left out then. */
  const listed = useCallback((date: string) => {
    const n = list.filter((s) => dateKey(new Date(s.created)) <= date || dosesBy.get(date)?.has(s.id)).length
    return n || list.length
  }, [list, dosesBy])

  return useMemo(() => ({
    store, today, day, on, pinned, hovered, back, said, undoable, show, pulling, aiming, editing, burst, text, parts, asking, trouble, stuck, list, dosesBy, trip, first, used, blank, morning, early, ask, hand, face, trying, has, uses, offers, usuals4,
    unit, weeks, span, sliding, dreaming, spots, nights, usual, offer, last, stepsBy, waterBy, weighed, sleptBy,
    /** Meals Claude hasn't seen yet. */
    open: parts.filter((p) => p.is === 'meal' && !foodsOf(p)?.whole),
    dayName: weeks && !hovered && !pinned ? (back ? `4 weeks to ${dayText(addDays(today, -back), today)}` : 'The last 4 weeks') : day === today ? 'Today' : dayText(day, today),
    heavy, trendOn, weigh, slept, rest, latestOn, listed, setUnit, setWeeks, setSpan,
    amount, put, counted, mark, missing, untaken, noDose, tookAll, edit, adjust, keep, drop, aim, aimOn, foodsOf, knownOn, changesFor, log, noneOf, write, without, instead, enter, cancelAsk, setShow, setHovered, setBack, setEditing, setFace,
    choose, look, leave, undo, forget, key, toYesterday, setHand, attempt, goOn, keepAsked, noneNow, asUsual, notNow, intoLine,
  }), [
    store, today, day, on, pinned, hovered, back, said, undoable, show, pulling, aiming, editing, burst, text, parts, asking, trouble, stuck, list, dosesBy, trip, first, used, blank, morning, early, ask, hand, face, trying, has, uses, offers, usuals4,
    unit, weeks, span, sliding, dreaming, spots, nights, usual, offer, last, stepsBy, waterBy, weighed, sleptBy,
    heavy, trendOn, weigh, slept, rest, latestOn, listed, setUnit,
    amount, put, counted, mark, missing, untaken, noDose, tookAll, edit, adjust, keep, drop, aim, aimOn, foodsOf, knownOn, changesFor, log, noneOf, write, without, instead, enter, cancelAsk, setHovered, setBack,
    choose, look, leave, undo, forget, key, toYesterday, setHand, attempt, goOn, keepAsked, noneNow, asUsual, notNow, intoLine,
  ])
}
/** Where one thing stands in the line. There may be more spaces in it, or a comma between the two halves of a night. */
export const placeOf = (p: Part, text: string) => {
  const plain = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const words = (gap: string) => plain(p.words).replace(/ /g, gap)
  // Its day goes with it, wherever that stands.
  const day = p.said && plain(p.said)
  return (day && text.match(new RegExp(`(?:${day}[\\s,:]+)?${words(`[\\s,]+(?:${day}[\\s,]+)?`)}(?:\\s+${day})?`))) || text.match(new RegExp(words('[\\s,]+')))
}
/** How the choice of a day keeps that one of the list wasn't taken. */
const notOf = (s: Supplement) => `no:${s.id.slice(0, 8)}`
export const noDoseText = (some: Supplement[], date: string, today: string) => `No ${inRow(some.map((s) => s.name))} ${dayIn(date, today)}`
/** From when the day begins until noon. */
export const isMorning = (minutes: number) => minutes >= TURN * 60 && minutes < 720
export type Habits = ReturnType<typeof useHabits>
const withRough = ({ time, rough }: { time: string; rough: boolean }) => ({ time, ...(rough ? { rough } : {}) })
