import type { Dose, Meal, Todo, Workout } from '../data/format'
import type { Span } from '../data/dates'
import { examSpan, type Block, type Day } from '../calendar/days'
import { minutesOf } from '../health/workouts'
import type { AreaId } from '../modules'
import { areaOf, roleOf } from '../todos/words'

/** One thing of a day, on the line that runs down the page. */
export interface Row {
  key: string
  /** The hour it stands at. null has no hour: it waits right behind now. */
  at: number | null
  /** When it ends, if that is known. */
  to?: number
  as: 'class' | 'open' | 'done' | 'exam' | 'due' | 'meal' | 'taken' | 'weight'
  title: string
  area: AreaId
  kind: string
  rough?: boolean
  /** A room, or a class that doesn't take place. */
  note?: string
  off?: boolean
  todo?: Todo
  workout?: Workout
  meal?: Meal
}
/** Minutes within which things you took belong together, as on the main page. */
const TOGETHER = 25 / 60
const hourOf = (time: string) => minutesOf(time) / 60

function taken(doses: Dose[]): Row[] {
  const out: Row[] = []
  let last = -1
  for (const d of [...doses].sort((a, b) => a.time.localeCompare(b.time) || a.created.localeCompare(b.created))) {
    const at = hourOf(d.time)
    const before = out.at(-1)
    if (before && at - last <= TOGETHER) before.title += `, ${d.name}`
    else out.push({ key: d.id, at, as: 'taken', title: d.name, area: 'health', kind: 'care' })
    last = at
  }
  return out
}
const blockRow = (b: Block): Row => {
  const at = b.did ?? b.plan!
  const long = !!b.workout || !!b.todo?.minutes || !!b.todo?.did
  return { key: b.id, at: at[0], ...(long ? { to: at[1] } : {}), as: b.did ? 'done' : 'open', title: b.title, area: b.area, kind: b.kind, rough: !!(b.workout?.rough || (b.todo?.rough && !b.todo.did)), todo: b.todo, workout: b.workout }
}

/**
 * Everything on a day from morning to night: classes, plans, what was done, meals, what you took. `now` cuts it in two:
 * what has begun, and what is to come, with what has no hour first, as on the floor of the main page.
 */
export function rowsOf(day: Day, now: number): { before: Row[]; after: Row[] } {
  const timed: Row[] = [
    ...day.slots.map((s): Row => ({ key: s.lesson.id, at: s.from, to: s.to, as: 'class', title: s.lesson.name, area: 'college', kind: 'study', note: s.off ? 'Not this time' : s.lesson.place, off: s.off })),
    ...day.blocks.map(blockRow),
    ...day.meals.map((m): Row => ({ key: m.id, at: hourOf(m.time), as: 'meal', title: m.name, area: 'health', kind: 'meal', rough: m.rough, meal: m })),
    ...taken(day.doses),
    ...(day.weight ? [{ key: day.weight.id, at: hourOf(day.weight.time), as: 'weight', title: 'Weighed', area: 'health', kind: 'care' } as Row] : []),
  ]
  const loose: Row[] = []
  for (const t of day.exams) {
    const span = examSpan(t)
    const as = roleOf(t) === 'exam' ? 'exam' : 'due'
    ;(span ? timed : loose).push({ key: t.id, at: span?.[0] ?? null, ...(span && span[1] > span[0] ? { to: span[1] } : {}), as, title: t.text, area: 'college', kind: t.kind, todo: t })
  }
  for (const t of day.tasks) loose.push({ key: t.id, at: null, as: t.done ? 'done' : 'open', title: t.text, area: areaOf(t.kind), kind: t.kind, todo: t })
  timed.sort((a, b) => a.at! - b.at! || (a.to ?? a.at!) - (b.to ?? b.at!))
  // A day that is over has no "now" on it, and one to come begins with what has no hour.
  const cut = day.off < 0 ? Infinity : day.off > 0 ? -1 : now
  return { before: timed.filter((r) => r.at! <= cut), after: [...loose, ...timed.filter((r) => r.at! > cut)] }
}

/** Something with a beginning and an end that needs a place beside others at the same time. */
export interface Timed { key: string; at: Span }
export interface Lane { lane: number; of: number }
/** Things at the same time stand beside each other, each as wide as there is room for among the ones it meets. */
export function lanesOf(items: Timed[]): Map<string, Lane> {
  const out = new Map<string, Lane>()
  let group: { key: string; lane: number }[] = []
  let ends: number[] = []
  let until = -Infinity
  const close = () => {
    for (const g of group) out.set(g.key, { lane: g.lane, of: ends.length })
    ;[group, ends] = [[], []]
  }
  for (const it of [...items].sort((a, b) => a.at[0] - b.at[0] || b.at[1] - a.at[1])) {
    if (it.at[0] >= until - 0.001) close()
    let lane = ends.findIndex((end) => end <= it.at[0] + 0.001)
    if (lane < 0) lane = ends.push(0) - 1
    ends[lane] = it.at[1]
    group.push({ key: it.key, lane })
    until = Math.max(group.length > 1 ? until : -Infinity, it.at[1])
  }
  close()
  return out
}

/** How the calories of a day add up: each meal begins where the last one ended. */
export function addUp<T>(list: T[], amount: (x: T) => number): { of: T; from: number; to: number }[] {
  let at = 0
  return list.map((of) => ({ of, from: at, to: (at += Math.max(0, amount(of))) }))
}
/** Round marks along a scale, at most about six of them. */
export function marksTo(most: number): number[] {
  const step = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => most / s <= 6) ?? 10_000
  return Array.from({ length: Math.floor(most / step) }, (_, i) => (i + 1) * step)
}
