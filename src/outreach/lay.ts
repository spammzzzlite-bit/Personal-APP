import { addDays, daysBetween } from '../data/dates'
import type { Lead } from '../data/format'
import { HEAD, MARGIN, type Stage } from '../layout'
import { clamp } from '../motion'
import { startOf } from './leads'
import type { Axis, Knot } from './strands'

/* Where the one in front stands, and the words around the cord. Only numbers, no React. */

/** How far down the ground goes: over the answers, or, with somebody's whole story open, only over the cord. */
export const bandOf = (s: Pick<Stage, 'h'>, open: boolean) => (open ? 330 : 500 + Math.round(Math.min(84, (s.h - 778) * 0.42)))
/** From the top of the window: the middle of the cord, and how much room there is around it. */
export function cordAt(s: Pick<Stage, 'h'>, open: boolean): { y: number; room: number } {
  const [top, end] = [196, bandOf(s, open) - (open ? 14 : 76)]
  return { y: (top + end) / 2 + 4, room: end - top }
}
/** How much of the window lies before today. It is the same for everyone, so that today stays where it is. */
const PAST = 0.68
/** The days in front: as far back as this one goes, and as far on as their step, within reason. */
export function frontAxis(width: number, lead: Lead | null, today: string, past = PAST): Axis {
  const back = lead ? daysBetween(startOf(lead), today) + 3 : 28
  const on = lead?.next ? (daysBetween(today, lead.next.date) + 3) * (past / (1 - past)) : 0
  const days = Math.round(clamp(Math.max(back, on), 28, 63))
  const step = (width * past) / days
  return { from: addDays(today, 1 - days), width, step, today, now: (days - 0.5) * step }
}

export interface Said { i: number; up: boolean; left: number; width: number }
/** The least and the most a few words take, and what is between them and the next. */
const [LEAST, MOST, SPACE] = [96, 218, 20]
/**
 * Where the words stand around the cord: what came above it, what you sent below, each at its knot and none over another.
 * The latest come first. Those there is no room for wait until you point at their knot. `taken` is where the words of the next step begin, below.
 */
export function layWords(knots: (Pick<Knot, 'i' | 'way' | 'x'> & { long: number })[], axis: Pick<Axis, 'now' | 'width'>, taken: number | null): Said[] {
  const out: Said[] = []
  const order = [...knots].sort((a, b) => Number(a.way === 'note') - Number(b.way === 'note') || b.x - a.x || b.i - a.i)
  for (const { i, way, x, long } of order) {
    const up = way === 'reply' || way === 'met'
    const side = out.filter((s) => s.up === up)
    const right = side.filter((s) => s.left + s.width / 2 > x).map((s) => s.left - SPACE)
    const left = side.filter((s) => s.left + s.width / 2 <= x).map((s) => s.left + s.width + SPACE)
    // What was before today ends there, as long as its knot isn't right beside it.
    const end = Math.min(x < axis.now - 14 ? Math.max(axis.now - 32, Math.min(x + 12, axis.now - 14)) : up || taken === null ? axis.width - MARGIN : taken - SPACE, ...right)
    const from = Math.max(MARGIN - 8, ...left)
    const want = clamp(long * 3.7 + 14, 118, MOST)
    const at = Math.max(from, Math.min(x - 7, end - want))
    const width = Math.min(want, end - at)
    if (width < LEAST || at > x || at + width < x) continue
    out.push({ i, up, left: at, width })
  }
  return out
}
/** Under the header. The words of a page begin there. */
export const TOP = HEAD
/** Three columns for one, two or three groups: with fewer the longest gets more of them. */
export function slotsOf(counts: number[]): number[] {
  const out = counts.map(() => 1)
  for (let left = 3 - counts.length; left > 0 && out.length; left--) {
    const most = counts.reduce((best, n, i) => (n / out[i] > counts[best] / out[best] ? i : best), 0)
    out[most]++
  }
  return out
}
