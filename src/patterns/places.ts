import { deskPlaces } from '../health/places'
import { MARGIN, type Stage } from '../layout'
import { clamp } from '../motion'
import type { Rule } from './ask'
import { rowOf, type Row, type RowId } from './rows'

/** The names of the rows, with where the days are typically. */
export const LABEL = 196
/** The tallest a row gets, so that three of them don't fill the page, and the least it needs for its two lines of words. */
const TALLEST = 170
const LEAST = 35.5
/** How much more room a row with a line in it gets, so that the line is easy to take hold of. */
const ROOMY = 2.3
export interface Lane {
  top: number
  high: number
  /** In a narrow window its words stand above it and not beside it, this high. */
  head?: number
}
export const padOf = (high: number) => (high > 58 ? 9 : 5.5)
export const bodyOf = (high: number) => high - 2 * padOf(high)
/** Which rows get more room: the ones with a line in them, and at rest the one that is offered. */
export const roomyRows = (ids: readonly RowId[], lined: readonly Rule[], lead: RowId | null) => ids.map((id) => id === lead || lined.some((r) => r.row === id && !(id === 'sky' && r.from === r.to)))
/** `roomy` says of every row, from the top, whether a line is in it. */
export function patternPlaces(s: Stage, roomy: readonly boolean[]) {
  const { free, base } = deskPlaces(s)
  const left = free.left + 4
  const lane = left + LABEL + 14
  const right = s.w - MARGIN
  const all = base - 118
  const count = Math.max(1, roomy.length)
  const more = roomy.filter(Boolean).length
  let one = Math.min(TALLEST, all / (count + more * (ROOMY - 1)))
  if (one < LEAST) one = Math.min(LEAST, all / count)
  const large = more ? Math.min(TALLEST * 1.25, one * ROOMY, (all - one * (count - more)) / more) : 0
  /** The rows stand on the dates. */
  const top = base - one * (count - more) - large * more
  let y = top
  const lanes = roomy.map((r): Lane => { const high = r ? large : one; y += high; return { top: y - high, high } })
  return { left, lane, right, wide: right - lane, base, top, lanes, strip: top - 34 }
}
/** `foot` is how far the lit columns go on below the last row, onto the dates. */
export type Places = ReturnType<typeof patternPlaces> & { foot?: number }

export interface Scale {
  lo: number
  hi: number
  /** It grows down from the top, like a night. */
  hangs: boolean
  /** Something is more than the row can show: it is cut, and says so. */
  cut: boolean
}
/** From where to where a row goes. Amounts begin at zero; only weight and the hour you went to bed show just the part they are in. */
export function scaleOf(id: RowId, row: Row, from: number, n: number): Scale {
  const known = Array.from(row.values.subarray(Math.max(0, from), from + n)).filter((v) => !Number.isNaN(v))
  const [least, most] = known.length ? [Math.min(...known), Math.max(...known)] : [0, 1]
  if (id === 'sky') return { lo: 0.5, hi: 5.5, hangs: false, cut: false }
  if (id === 'taken') return { lo: 0, hi: 100, hangs: false, cut: false }
  if (id === 'weight') { const room = Math.max(0.4, (most - least) * 0.12); return { lo: least - room, hi: most + room, hangs: false, cut: false } }
  if (id === 'bed') { const room = Math.max(20, (most - least) * 0.12); return { lo: least - room, hi: most + room / 2, hangs: true, cut: false } }
  // One big payment would make all the others too small to see.
  const sorted = known.filter((v) => v > 0).sort((a, b) => a - b)
  const usual = sorted[Math.floor(sorted.length * 0.9)] ?? 1
  const cut = id === 'spent' && most > usual * 2
  return { lo: 0, hi: Math.max(rowOf(id).step, cut ? usual * 1.35 : most * 1.04), hangs: id === 'sleep', cut }
}
/** How far down the body of a row a value is, from 0 at the top to 1. */
export const downAt = (s: Scale, v: number) => { const x = clamp((v - s.lo) / (s.hi - s.lo)); return s.hangs ? x : 1 - x }
const valueAt = (s: Scale, down: number) => s.lo + (s.hangs ? down : 1 - down) * (s.hi - s.lo)

/** Things that are counted stand on whole numbers, so a line goes between two of them. */
const between = (id: RowId, edge: 'from' | 'to') => (rowOf(id).whole ? (edge === 'from' ? -0.5 : 0.5) : 0)
export const lineDown = (id: RowId, s: Scale, edge: 'from' | 'to', v: number) => downAt(s, v + between(id, edge))
/** What a line means at this height, or null at the edge it came from, where it says nothing. */
export function lineValue(id: RowId, s: Scale, edge: 'from' | 'to', down: number): number | null {
  const { step } = rowOf(id)
  const raw = valueAt(s, clamp(down))
  const v = Math.round((Math.round((raw - between(id, edge)) / step) * step) * 1000) / 1000
  const { whole } = rowOf(id)
  if (edge === 'from') return v <= (whole ? Math.ceil(s.lo) : s.lo + step / 2) ? null : v
  return v >= (whole ? Math.floor(s.hi) : s.hi - step / 4) ? null : v || 0
}
