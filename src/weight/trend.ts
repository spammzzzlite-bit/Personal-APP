import type { Target, Unit, Weight } from '../data/format'
import { daysBetween } from '../data/dates'

export const tenth = (x: number) => Math.round(x * 10) / 10
export const weightText = (x: number) => tenth(x).toFixed(1)
const LB = 2.2046226
export const convert = (value: number, from: Unit, to: Unit) => (from === to ? value : from === 'kg' ? value * LB : value / LB)
export const valueIn = (w: { value: number; unit: Unit }, unit: Unit) => (w.unit === unit ? w.value : tenth(convert(w.value, w.unit, unit)))

export const byDate = <T extends { date: string }>(a: T, b: T) => a.date.localeCompare(b.date)

export interface Spot {
  id: string
  date: string
  /** Days since the first weigh-in. */
  day: number
  value: number
}
export function spotsOf(weights: Weight[], unit: Unit): Spot[] {
  const list = [...weights].sort(byDate)
  return list.map((w) => ({ id: w.id, date: w.date, day: daysBetween(list[0].date, w.date), value: valueIn(w, unit) }))
}

/** How many days on each side have a say in the line. */
const WIDTH = 5.5
/**
 * A smooth line through the weigh-ins. At every day it is a straight fit through the ones around it,
 * nearer ones counting more, so it doesn't lag behind and one odd morning hardly moves it.
 */
export function trendAt(spots: Spot[], day: number): number {
  const near = Math.min(...spots.map((s) => Math.abs(s.day - day)))
  const width = Math.max(WIDTH, near * 0.7)
  let [w, x, y] = [0, 0, 0]
  const weigh = spots.map((s) => Math.exp(-0.5 * ((s.day - day) / width) ** 2))
  spots.forEach((s, i) => {
    w += weigh[i]
    x += weigh[i] * s.day
    y += weigh[i] * s.value
  })
  x /= w
  y /= w
  let [xx, xy] = [0, 0]
  spots.forEach((s, i) => {
    xx += weigh[i] * (s.day - x) ** 2
    xy += weigh[i] * (s.day - x) * (s.value - y)
  })
  // With few weigh-ins the slope is trusted less.
  return y + (xy / (xx + w * 5)) * (day - x)
}
export const trendNow = (spots: Spot[]) => (spots.length ? trendAt(spots, spots[spots.length - 1].day) : null)

/** The target in force on a day. */
export const targetOn = (targets: Target[], what: Target['what'], date: string): Target | null => {
  const found = targets.filter((t) => t.what === what && t.date <= date).sort((a, b) => byDate(a, b) || a.changed.localeCompare(b.changed)).at(-1)
  return found && found.value !== null ? found : null
}

/** Whether a weight has got to the target, coming from where you were when you set it. */
export function reached(value: number, target: Target, unit: Unit): boolean {
  const goal = valueIn({ value: target.value!, unit: target.unit! }, unit)
  const from = target.from === undefined ? goal : valueIn({ value: target.from, unit: target.unit! }, unit)
  return from > goal ? value <= goal + 0.001 : from < goal ? value >= goal - 0.001 : Math.abs(value - goal) < 0.05
}

export interface Cloud {
  value: number
  /** You have been this far since you set the target. It never closes again. */
  open: boolean
  /** The day you came through it. */
  date?: string
}
/** The way to the target in small pieces, six at most. */
export function cloudsTo(target: Target, spots: Spot[], unit: Unit): Cloud[] {
  if (target.from === undefined) return []
  const goal = valueIn({ value: target.value!, unit: target.unit! }, unit)
  const from = valueIn({ value: target.from, unit: target.unit! }, unit)
  const way = Math.abs(goal - from)
  const down = from > goal
  const step = [1, 2, 5, 10, 20, 50].find((s) => way / s <= 6.5) ?? 100
  const since = spots.filter((s) => s.date >= target.date)
  const out: Cloud[] = []
  for (let v = down ? Math.ceil(from / step - 1.0001) * step : Math.floor(from / step + 1.0001) * step; down ? v > goal + step * 0.2 : v < goal - step * 0.2; v += down ? -step : step) {
    const through = since.find((s) => (down ? s.value <= v : s.value >= v))
    out.push({ value: v, open: !!through, date: through?.date })
  }
  return out
}
