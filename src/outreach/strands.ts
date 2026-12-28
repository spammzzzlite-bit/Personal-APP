import { addDays, daysBetween } from '../data/dates'
import type { Lead } from '../data/format'
import { DAYS } from '../health/useDays'
import { clamp } from '../motion'
import { inOrder, startOf, type Way } from './leads'

/* Where a thread runs and what hangs on it. Only numbers: Cord.tsx draws them, OutreachWorld.tsx says where they stand. */

/** As many days as are still to come, behind the same 28 as in the bars. */
export const AHEAD = 14
export const ALL = DAYS + AHEAD
export interface Axis {
  /** The first day. */
  from: string
  width: number
  /** How wide a day is. */
  step: number
  today: string
  /** The middle of today. It may be outside when you look further back. */
  now: number
}
export function axisFor(width: number, today: string, back: number): Axis {
  const step = width / ALL
  const from = addDays(today, 1 - DAYS - back)
  return { from, width, step, today, now: (DAYS + back - 0.5) * step }
}
export const xOf = (a: Axis, date: string) => (daysBetween(a.from, date) + 0.5) * a.step
export const dateAt = (a: Axis, x: number) => addDays(a.from, clamp(Math.floor(x / a.step), 0, ALL - 1))

export interface Knot {
  /** Which of its touches it is. */
  i: number
  way: Way
  date: string
  x: number
  /** Below the line is what you sent, above it what came. */
  y: number
}
/** What hangs on a thread. Several of one day hang under each other, like beads. */
export function knotsOf(l: Lead, a: Axis, slim: boolean): Knot[] {
  const [first, next] = slim ? [5, 4.5] : [11, 9]
  const count = new Map<string, number>()
  return inOrder(l.touches).flatMap((t) => {
    const x = xOf(a, t.date)
    if (x < 0 || x > a.width) return []
    const side = t.way === 'sent' ? 1 : t.way === 'reply' ? -1 : 0
    const key = `${t.date}${side}`
    const nth = count.get(key) ?? 0
    count.set(key, nth + 1)
    return [{ i: t.i, way: t.way, date: t.date, x: x + (side ? 0 : nth * 5), y: side * (first + Math.min(nth, 2) * next) }]
  })
}

/** How much goes back and forth at each point: 0 where only one writes, or nobody. */
export function lively(l: Lead, a: Axis): (x: number) => number {
  // In days, so that it stays the same in every width, and what lies before the window counts too.
  const at = (ways: Way[]) => l.touches.filter((t) => ways.includes(t.way)).map((t) => xOf(a, t.date))
  const [mine, theirs] = [at(['sent', 'met']), at(['reply', 'met'])]
  const near = (list: number[], x: number) => list.reduce((sum, at) => sum + Math.exp(-(((x - at) / (3.4 * a.step)) ** 2)), 0)
  return (x) => clamp(1.5 * Math.min(near(mine, x), near(theirs, x)))
}

/** From where to where the thread is really there. */
export const reach = (l: Lead, a: Axis): [number, number] => {
  const from = clamp(xOf(a, startOf(l)), 0, a.width)
  return [from, a.now]
}
export const STRANDS = 3
const [TURN, POINT] = [30, 3]
/** Moves everything on the way: the thread gives where it was touched, and its ends stay where they are. */
export type Bend = (x: number) => number
/** The strands of a thread. Where both write they wind round each other, elsewhere they lie on one line. */
export function strands(from: number, to: number, live: (x: number) => number, high: number, bend: Bend | null): string[] {
  const out: string[] = Array.from({ length: STRANDS }, () => '')
  if (to - from < 1) return out
  const n = Math.max(2, Math.round((to - from) / POINT))
  for (let i = 0; i <= n; i++) {
    const x = from + ((to - from) * i) / n
    const wide = high * live(x)
    const off = bend ? bend(x) : 0
    for (let s = 0; s < STRANDS; s++) {
      const y = off + (wide > 0.05 ? wide * Math.sin((x / TURN + s / STRANDS) * 2 * Math.PI) : 0)
      out[s] += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(2)}`
    }
  }
  return out
}
/** The part that is still to come: it hangs from today to the step, or to your hand. */
export function hanging(from: number, x: number, y: number, slack: number): string {
  const wide = x - from
  return `M${from.toFixed(1)} 0C${(from + wide * 0.36).toFixed(1)} ${slack.toFixed(1)} ${(from + wide * 0.7).toFixed(1)} ${(slack + y * 0.3).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
}
