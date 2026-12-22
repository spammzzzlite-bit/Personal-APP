import type { Dose, Meal, Weight, Workout } from './format'
import { daysBetween } from './dates'
import { minutesOf, musclesOf, nameFor } from '../health/workouts'
import { muscleName } from '../health/muscles'
import { weightText } from '../weight/trend'
import { courses, entries, goals, purchases, type CourseId, type Entry, type Span } from './sample'

export type State = 'done' | 'now' | 'planned' | 'missed'

export interface Live extends Entry {
  state: State
  /** What has happened so far, cut off at the current time. */
  done: Span | null
  /** Something you ate, on the line at that time. */
  meal?: Meal
  /** Moments: a weigh-in, or what you took around the same time. */
  weight?: Weight
  doses?: Dose[]
}
/** Something that happened at a moment, and has a small drawing on the line instead of a stretch. */
export const isMoment = (x: Live) => !!(x.meal || x.weight || x.doses)

const WEEK = 7

/** A logged workout as an entry in the day, like any other. */
function workoutEntry(w: Workout, today: string): Live {
  const day = daysBetween(today, w.date)
  const from = minutesOf(w.start) / 60
  const did: Span = [from, from + w.minutes / 60]
  const muscles = musclesOf(w)
  const now = new Date()
  // Real logs follow the real clock, not the time of day being previewed.
  const running = day === 0 && now.getHours() + now.getMinutes() / 60 < did[1] - 0.01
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

export interface Logs {
  workouts: Workout[]
  meals: Meal[]
  weights: Weight[]
  doses: Dose[]
}
/** Everything the main page and the calendar show: what you logged, the samples and the hour. */
export function derive(hour: number, { workouts, meals, weights, doses }: Logs, date: string) {
  const samples: Live[] = entries.map((entry) => {
    const { day, did, plan } = entry
    if (day > 0) return { ...entry, state: 'planned', done: null }
    if (day < 0) return { ...entry, state: did ? 'done' : 'missed', done: did }
    if (did && hour >= did[1]) return { ...entry, state: 'done', done: did }
    if (did && hour >= did[0]) return { ...entry, state: 'now', done: [did[0], hour] }
    return { ...entry, state: !did && plan && hour > plan[1] ? 'missed' : 'planned', done: null }
  })

  const live: Live[] = [
    ...samples, ...workouts.map((w) => workoutEntry(w, date)), ...meals.map((m) => mealEntry(m, date)),
    ...weights.map((w): Live => ({ ...moment(w.id, w.date, w.time, date, `${weightText(w.value)} ${w.unit}`), weight: w })), ...doseEntries(doses, date),
  ]

  const today = live.filter((x) => x.day === 0)
  const planned = today.filter((x) => x.plan)
  const current = today.find((x) => x.workout && x.state === 'now') ?? today.find((x) => x.state === 'now') ?? null
  const upcoming = today.filter((x) => x.state === 'planned' && x.plan![0] >= hour)
  const week = live.filter((x) => x.day <= 0 && x.day > -WEEK)
  const length = (span: Span | null) => (span ? span[1] - span[0] : 0)

  const studying = week.filter((x) => x.study)
  const hoursBy = (test: (x: Live) => boolean) => studying.filter(test).reduce((sum, x) => sum + length(x.done), 0)
  const studyHours = hoursBy(() => true)
  const byCourse = Object.fromEntries(courses.map((c) => [c.id, hoursBy((x) => x.course === c.id)])) as Record<CourseId, number>
  const studyDays = Array.from({ length: WEEK }, (_, i) => {
    const day = i - WEEK + 1
    return { day, parts: courses.map((c) => ({ course: c.id, hours: hoursBy((x) => x.day === day && x.course === c.id) })).filter((p) => p.hours > 0) }
  })

  const spending = Array.from({ length: WEEK }, (_, i) => {
    const day = i - WEEK + 1
    const items = [
      ...week.filter((x) => x.day === day && x.coins && x.state === 'done').map((x) => ({ what: x.title, coins: x.coins! })),
      ...purchases.filter((p) => p.day === day && (day < 0 || hour >= p.at)).map(({ what, coins }) => ({ what, coins })),
    ]
    return { day, items, total: items.reduce((sum, x) => sum + x.coins, 0) }
  })

  return {
    hour,
    live,
    today,
    current,
    upcoming,
    doneToday: planned.filter((x) => x.state === 'done').length,
    plannedToday: planned.length,
    studyHours,
    studyShare: Math.min(1, studyHours / goals.studyHours),
    byCourse,
    studyDays,
    spending,
    spentWeek: spending.reduce((total, d) => total + d.total, 0),
  }
}
export type Snapshot = ReturnType<typeof derive>

/** 14.5 → "2:30", or "2:30 PM" with `full`. Follows the laptop's own 12 or 24 hour setting. */
export function clock(hour: number, full = false): string {
  const minutes = Math.round(hour * 60)
  const parts = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).formatToParts(
    new Date(2000, 0, 1, Math.floor(minutes / 60) % 24, minutes % 60),
  )
  return parts.filter((p) => full || p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
}

export const hoursText = (h: number) => `${Math.round(h * 10) / 10}`

export function dayDate(offset: number): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
}
export function ago(days: number): string {
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}
