import { inOrder } from '../todos/order'
import type { Dose, Meal, Todo, Weight, Workout } from './format'
import { addDays, daysBetween, fromKey, LAST, minutesNow, todayKey, type Span } from './dates'
import { minutesOf, musclesOf, nameFor } from '../health/workouts'
import { muscleName, type Muscle } from '../health/muscles'
import { goesWith, saidMuscles } from '../health/plans'
import { weightText } from '../weight/trend'
import { didOf, placeOf, planOf } from '../todos/when'
import { areaOf, roleOf } from '../todos/words'
import type { AreaId } from '../modules'

export type State = 'done' | 'now' | 'planned'

/** Something on a day: what was planned, what was done, or both. */
export interface Entry {
  id: string
  /** 0 is today, -1 yesterday, 1 tomorrow. */
  day: number
  area: AreaId
  title: string
  /** Fits inside a one-hour block. */
  short: string
  plan: Span | null
  did: Span | null
  /** A real workout from the saved file. */
  workout?: Workout & { muscles: Muscle[] }
}
export interface Live extends Entry {
  state: State
  /** What has happened so far, cut off at the current time. */
  done: Span | null
  /** Something you ate, on the line at that time. */
  meal?: Meal
  /** Moments: a weigh-in, or what you took around the same time. */
  weight?: Weight
  doses?: Dose[]
  /** Something you want to do, or did. */
  todo?: Todo
  /** It has no time of its own, so where it stands in the day says nothing. */
  loose?: boolean
  /** This workout is what a gym to-do was for. */
  kept?: boolean
}
/** Something that happened at a moment, and has a small drawing on the line instead of a stretch. */
export const isMoment = (x: Live) => !!(x.meal || x.weight || x.doses)

/** A logged workout as an entry in the day, like any other. */
function workoutEntry(w: Workout, today: string): Live {
  const day = daysBetween(today, w.date)
  const from = minutesOf(w.start) / 60
  const did: Span = [from, from + w.minutes / 60]
  const muscles = musclesOf(w)
  // Real logs follow the real clock, not the time of day being previewed.
  const running = day === 0 && minutesNow() / 60 < did[1] - 0.01
  return {
    id: w.id, day, area: 'health', title: nameFor(muscles), short: muscles.length ? muscleName(muscles[0]) : 'Gym',
    plan: null, did, workout: { ...w, muscles }, state: running ? 'now' : 'done', done: did,
  }
}

function mealEntry(m: Meal, today: string): Live {
  const at = minutesOf(m.time) / 60
  const did: Span = [at, at]
  return { id: m.id, day: daysBetween(today, m.date), area: 'health', title: m.name, short: m.name.split(/[ ,]/)[0], plan: null, did, meal: m, state: 'done', done: did }
}

const moment = (id: string, on: string, time: string, today: string, title: string): Live => {
  const at = minutesOf(time) / 60
  return { id, day: daysBetween(today, on), area: 'health', title, short: title.split(/[ ,]/)[0], plan: null, did: [at, at], state: 'done', done: [at, at] }
}
/** Minutes within which things you took belong together. */
const TOGETHER = 25
function doseEntries(doses: Dose[], today: string): Live[] {
  const out: Live[] = []
  const list = [...doses].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.created.localeCompare(b.created))
  for (const d of list) {
    const last = out.at(-1)?.doses
    if (last && last[0].date === d.date && minutesOf(d.time) - minutesOf(last[0].time) <= TOGETHER) last.push(d)
    else out.push({ ...moment(d.id, d.date, d.time, today, d.name), doses: [d] })
  }
  return out.map((x) => (x.doses!.length > 1 ? { ...x, title: [...new Set(x.doses!.map((d) => d.name))].join(', ') } : x))
}

/**
 * A gym to-do ticks itself: the first workout logged after you wrote it down, on its day, is the one
 * you meant. A to-do without a time waits for the next workout. Nothing is saved for this, so
 * changing or taking back the workout puts everything right by itself. One you ticked yourself and then
 * also logged is that workout too. A workout with other muscles than the plan says is another one, and leaves it open.
 */
export function keptBy(todos: Todo[], workouts: Workout[]): Map<string, string> {
  const out = new Map<string, string>()
  const used = new Set<string>()
  const logs = [...workouts].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const fits = (t: Todo, w: Workout) => goesWith(musclesOf(w), saidMuscles(t.text))
  for (const t of [...todos].sort((a, b) => Number(!a.done) - Number(!b.done) || a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'))) {
    if (t.kind !== 'gym' || (roleOf(t) ?? 'plain') !== 'plain') continue
    const on = t.done ? (t.time ? t.date : t.done.date) : null
    const found = logs.find((w) => !used.has(w.id) && fits(t, w) && (on ? w.date === on : w.created > t.created && (t.time || t.routine ? w.date === t.date : w.date >= t.date)))
    if (!found) continue
    used.add(found.id)
    out.set(t.id, found.id)
  }
  return out
}

/** Things without a time stand in the calendar where the day is still free. */
function settle(live: Live[], hour: number) {
  const apart = 1.4
  for (const x of live) {
    if (!x.loose) continue
    const taken = live.filter((y) => y !== x && y.day === x.day && !(y.loose && y.plan![0] < 0)).map((y) => ({ from: (y.plan ?? y.did)![0], to: Math.max(y.plan?.[1] ?? 0, y.did?.[1] ?? 0) }))
    const first = x.day === 0 ? Math.max(hour + 0.4, 6) : 9
    let at = first
    const end = LAST - 0.6
    while (at < end && taken.some((y) => at < y.to + 0.3 && at + apart > y.from)) at += 0.25
    x.plan = at < end ? [at, at + 0.5] : [Math.min(first, end), Math.min(first, end) + 0.5]
  }
}
function todoEntries(todos: Todo[], kept: Map<string, string>, hour: number, today: string): Live[] {
  return [...todos].sort((a, b) => a.date.localeCompare(b.date) || a.created.localeCompare(b.created)).flatMap((t): Live[] => {
    if (kept.has(t.id)) return []
    const { date, loose } = placeOf(t, today)
    const day = daysBetween(today, date)
    const base = { id: t.id, day, area: areaOf(t.kind), title: t.text, short: t.text.split(/[ ,]/)[0], todo: t }
    if (!loose) {
      const plan = planOf(t)!
      if (t.done) return [{ ...base, plan, did: didOf(t), state: 'done', done: didOf(t) }]
      return [{ ...base, plan, did: null, state: day === 0 && hour >= plan[0] && hour < plan[1] ? 'now' : 'planned', done: null }]
    }
    if (t.done) {
      const at = Math.min(minutesOf(t.done.time) / 60, LAST - 0.5)
      return [{ ...base, plan: null, did: [at, at + 0.5], state: 'done', done: [at, at + 0.5] }]
    }
    return [{ ...base, plan: [-1, -0.5], did: null, state: 'planned', done: null, loose: true }]
  })
}

/** Hours that something without an end stays in the light after its time. */
const LINGERS = 2

export interface Logs {
  workouts: Workout[]
  meals: Meal[]
  weights: Weight[]
  doses: Dose[]
  todos: Todo[]
}
/** Everything the main page and the calendar show. */
export function derive(hour: number, { workouts, meals, weights, doses, todos }: Logs, date: string) {
  const kept = keptBy(todos, workouts)
  const todoOf = new Map([...kept].map(([id, workout]) => [workout, todos.find((t) => t.id === id)!]))
  const live: Live[] = [
    ...todoEntries(todos, kept, hour, date),
    ...workouts.map((w) => {
      const t = todoOf.get(w.id)
      return { ...workoutEntry(w, date), kept: !!t, plan: t ? planOf(t) : null }
    }),
    ...meals.map((m) => mealEntry(m, date)),
    ...weights.map((w): Live => ({ ...moment(w.id, w.date, w.time, date, `${weightText(w.value)} ${w.unit}`), weight: w })), ...doseEntries(doses, date),
  ]
  settle(live, hour)

  const today = live.filter((x) => x.day === 0)
  const open = today.filter((x) => x.todo && x.state !== 'done')
  const timed = open.filter((x) => !x.loose).sort((a, b) => a.plan![0] - b.plan![0])
  // What you said has an end is over then. Anything else steps back after a while, so that an old thing never stands in the way.
  const past = timed.filter((x) => x.plan![0] <= hour)
  const begun = past.filter((x) => hour < (x.todo!.minutes ? x.plan![1] : x.plan![0] + LINGERS)).at(-1)
  const ahead = timed.filter((x) => x.plan![0] > hour)
  // The first is the one that stands first in the Calendar.
  const loose = open.filter((x) => x.loose).sort((a, b) => inOrder(a.todo!, b.todo!))
  const soon = ahead[0] && ahead[0].plan![0] - hour <= 1 ? ahead[0] : undefined
  /** The one thing to do now, or else next. */
  const focus = today.find((x) => x.workout && x.state === 'now') ?? begun ?? soon ?? loose[0] ?? ahead[0] ?? past.at(-1) ?? null
  /** What has a time and comes after it. */
  const then = ahead.find((x) => x !== focus) ?? null
  const doneToday = today.filter((x) => (x.todo && x.state === 'done') || x.kept).length
  const tomorrow = live.filter((x) => x.day === 1 && x.todo).sort((a, b) => a.plan![0] - b.plan![0])[0] ?? null

  return {
    hour,
    live,
    today,
    focus,
    then,
    tomorrow,
    doneToday,
    plannedToday: doneToday + open.length,
  }
}
export type Snapshot = ReturnType<typeof derive>

// Making one takes far longer than using it.
const clockwork = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
/** 14.5 → "2:30", or "2:30 PM" with `full`. Follows the laptop's own 12 or 24 hour setting. */
export function clock(hour: number, full = false): string {
  const minutes = Math.round(hour * 60)
  const parts = clockwork.formatToParts(new Date(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60))
  return parts.filter((p) => full || p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
}

export function dayDate(offset: number): Date {
  return fromKey(addDays(todayKey(), offset))
}
