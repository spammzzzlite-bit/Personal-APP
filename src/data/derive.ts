import type { Group } from '../art/figureShapes'
import {
  courses, entries, goals, meals, purchases, stepCurve, supplements,
  type CourseId, type Entry, type Span,
} from './sample'

export type State = 'done' | 'now' | 'planned' | 'missed'

export interface Live extends Entry {
  state: State
  /** What has happened so far, cut off at the current time. */
  done: Span | null
}

const WEEK = 7

/** Everything the app shows, worked out from the list of entries and the current hour. */
export function derive(hour: number) {
  const live: Live[] = entries.map((entry) => {
    const { day, did, plan } = entry
    if (day > 0) return { ...entry, state: 'planned', done: null }
    if (day < 0) return { ...entry, state: did ? 'done' : 'missed', done: did }
    if (did && hour >= did[1]) return { ...entry, state: 'done', done: did }
    if (did && hour >= did[0]) return { ...entry, state: 'now', done: [did[0], hour] }
    return { ...entry, state: !did && plan && hour > plan[1] ? 'missed' : 'planned', done: null }
  })

  const today = live.filter((x) => x.day === 0)
  const planned = today.filter((x) => x.plan)
  const current = today.find((x) => x.state === 'now') ?? null
  const upcoming = today.filter((x) => x.state === 'planned')
  const week = live.filter((x) => x.day <= 0 && x.day > -WEEK)
  const length = (span: Span | null) => (span ? span[1] - span[0] : 0)

  const workouts = week.filter((x) => x.workout && x.state === 'done')
  const lastTrained = new Map<Group, { days: number; workout: string }>()
  for (const w of workouts) {
    for (const muscle of w.workout!.muscles) {
      const days = -w.day
      if (days < (lastTrained.get(muscle)?.days ?? Infinity)) lastTrained.set(muscle, { days, workout: w.workout!.name })
    }
  }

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

  const eaten = meals.filter((m) => hour >= m.at)
  const sum = (key: 'protein' | 'carbs' | 'fat') => eaten.reduce((total, m) => total + m[key], 0)
  const k = stepCurve.findIndex((_, i) => i === stepCurve.length - 1 || hour < stepCurve[i + 1][0])
  const [h0, s0] = stepCurve[k]
  const [h1, s1] = stepCurve[k + 1] ?? [h0 + 1, s0]
  const steps = hour < 6 ? 0 : Math.round(s0 + ((s1 - s0) * (hour - h0)) / (h1 - h0))

  return {
    hour,
    live,
    today,
    current,
    upcoming,
    doneToday: planned.filter((x) => x.state === 'done').length,
    plannedToday: planned.length,
    workouts: workouts.length,
    workoutShare: Math.min(1, workouts.length / goals.workouts),
    lastTrained,
    studyHours,
    studyShare: Math.min(1, studyHours / goals.studyHours),
    byCourse,
    studyDays,
    spending,
    spentWeek: spending.reduce((total, d) => total + d.total, 0),
    macros: { protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') },
    supplements: supplements.map((s) => ({ ...s, taken: hour >= s.at })),
    steps,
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
