import type { Find } from '../data/format'
import { dayNumber, isRow, rowOf, weekdayAt, type Row, type RowId, type Table } from './rows'

/**
 * A question to your days. Each rule says between which numbers a row has to be, both included; null is open. Besides the rows
 * there are `weekday` (0 is Sunday) and `dates` (days since 1970). Different rows add up ("and"); several rules about the
 * same one are answers beside each other ("gold or good", "Mondays and Fridays").
 */
export type Rule = Find['rules'][number]
export interface Question { rules: Rule[]; after: boolean }
export const NOTHING: Question = { rules: [], after: false }
export const sameQuestion = (a: Question, b: Question) => a.after === b.after && a.rules.length === b.rules.length && a.rules.every((r) => b.rules.some((x) => x.row === r.row && x.from === r.from && x.to === r.to))
export const rulesOn = (q: Question, row: string) => q.rules.filter((r) => r.row === row)

/** The columns on the page: `n` days of the table, from the one at `from` on. */
export interface Stretch { from: number; n: number }

/** Of one day: it fits, it doesn't, nothing is known about it, or it isn't over yet. */
export const FITS = 1, OTHER = 0, UNKNOWN = 2, OPEN = 3

/** Whether a day fits the question itself, wherever the answer is then looked at. */
export function fits(t: Table, rules: Rule[], i: number): number {
  if (i < 0 || i >= t.n) return UNKNOWN
  let unknown = false
  const done: string[] = []
  for (const { row } of rules) {
    if (done.includes(row)) continue
    done.push(row)
    const v = row === 'weekday' ? weekdayAt(t, i) : row === 'dates' ? dayNumber(t.start) + i : isRow(row) ? t.rows.get(row)?.values[i] ?? NaN : NaN
    if (Number.isNaN(v)) unknown = true
    // One thing that doesn't fit is enough, whatever else isn't known.
    else if (!rules.some((r) => r.row === row && (r.from === null || v >= r.from - 1e-9) && (r.to === null || v <= r.to + 1e-9))) return OTHER
  }
  return unknown ? UNKNOWN : FITS
}

/** One row, for the days that fit and for the others. */
export interface Side {
  /** How many of those days say something about this row, and on how many there was any. */
  n: number
  some: number
  /** The median. With `often` it is the share of days there was any. NaN without a day. */
  typical: number
  rough: boolean
}
export interface Compared {
  id: RowId
  lit: Side
  others: Side
  /** The question is about this row, so of course it differs. */
  asked: boolean
  few: boolean
  /** How far apart the two are, in steps of how much this row varies anyway. Below zero: the days that fit have less. */
  apart: number
  /** The same, held against how much two groups of this size differ by chance alone. */
  clear: number
}
export interface Answer {
  /** For every column whether it is lit: for "the day after" that is the day behind the one that fits. */
  state: Uint8Array
  /** The days that fit the question itself. */
  asked: Uint8Array
  lit: number
  others: number
  unknown: number
  rows: Map<RowId, Compared>
  /** What differs clearly, the clearest first. */
  clear: Compared[]
}

/** With fewer values than this on either side a row says nothing. */
export const LEAST = 4
/** With fewer days than this the whole question says nothing. */
export const ENOUGH = 5
/**
 * From here on a difference counts as clear. With fourteen rows something always differs a little, so this is strict: of two
 * groups picked blindly from the same days, a row says "clearly different" in about one of a hundred (see the test).
 */
export const CLEAR = 2.4
/** And however many days there are, a difference this small against the usual ups and downs isn't worth a word. */
const WORTH = 0.5

export function median(list: Float64Array | number[]): number {
  const s = Float64Array.from(list).sort()
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN
}
/** What makes the median distance from the middle as wide as a standard deviation, when values spread evenly around it. */
const AS_SD = 1.4826

/** The usual ups and downs of a row: how far a value typically is from the middle of its own group. One odd day hardly counts. */
export function spreadOf(a: number[], b: number[]): number {
  const away = [...away1(a), ...away1(b)]
  if (away.length < 3) return NaN
  // The middle was taken from the same few values, so they seem nearer to it than they are.
  const few = Math.sqrt(away.length / (away.length - 2))
  const robust = AS_SD * median(away) * few
  // More than half of the values can be the same, like the number of classes. Then the plain average distance has to do.
  return robust > 0 ? robust : (1.2533 * few * away.reduce((x, y) => x + y, 0)) / away.length
}
const away1 = (list: number[]) => { const m = median(list); return list.map((v) => Math.abs(v - m)) }

/**
 * How often a value of the one group is above one of the other, held against chance: 0 is evenly mixed. It looks only at the
 * order of the values, so it can't be fooled by one odd day, by a row with many zeros, or by very few days.
 */
export function mixed(a: number[], b: number[]): number {
  const all = [...a.map((v) => ({ v, a: 1 })), ...b.map((v) => ({ v, a: 0 }))].sort((x, y) => x.v - y.v)
  const n = all.length
  let [sum, ties] = [0, 0]
  for (let i = 0; i < n;) {
    let j = i
    while (j < n && all[j].v === all[i].v) j++
    for (let k = i; k < j; k++) if (all[k].a) sum += (i + j + 1) / 2
    ties += (j - i) ** 3 - (j - i)
    i = j
  }
  const by = sum - (a.length * (n + 1)) / 2
  const sd = Math.sqrt(((a.length * b.length) / 12) * (n + 1 - ties / (n * (n - 1))))
  return sd ? by / sd : 0
}

/**
 * How clear a difference is: the two medians apart, in steps of the row's own usual ups and downs, held against how far two
 * medians from so many days are apart by chance (1.25 is what a median is less sure than a mean). It is never clearer than
 * the order of all the values confirms (`mixed`). It says how sure the difference is and never why it is there.
 */
export function compareAmounts(a: number[], b: number[]): { apart: number; clear: number } {
  const by = median(a) - median(b)
  const spread = spreadOf(a, b)
  if (!by || Number.isNaN(spread) || Number.isNaN(by)) return { apart: 0, clear: 0 }
  const order = Math.max(0, mixed(a, b) * Math.sign(by))
  if (!spread) return { apart: Math.sign(by) * 3, clear: order }
  return { apart: by / spread, clear: Math.min(order, Math.abs(by) / (spread * 1.2533 * Math.sqrt(1 / a.length + 1 / b.length))) }
}
/** The same for how often there was any: so many of these days, so many of the others. A little is taken off, because days come whole. */
export function compareShares(some1: number, n1: number, some2: number, n2: number): { apart: number; clear: number } {
  const by = some1 / n1 - some2 / n2
  const all = (some1 + some2) / (n1 + n2)
  const spread = Math.sqrt(all * (1 - all))
  if (!spread || !by) return { apart: 0, clear: 0 }
  return { apart: by / spread, clear: Math.max(0, Math.abs(by) - (1 / n1 + 1 / n2) / 2) / (spread * Math.sqrt(1 / n1 + 1 / n2)) }
}

export function sideOf(row: Row, days: number[]): Side & { list: number[] } {
  const list: number[] = []
  let [some, rough] = [0, false]
  for (const i of days) {
    const v = row.values[i]
    if (Number.isNaN(v)) continue
    list.push(v)
    if (v > 0) some++
    if (row.rough[i]) rough = true
  }
  return { list, n: list.length, some, typical: row.def.often ? (list.length ? some / list.length : NaN) : median(list), rough: rough && !row.def.often }
}

/** Answers a question over some columns, for the rows that are looked at. */
export function answer(t: Table, q: Question, over: Stretch, look: readonly RowId[]): Answer {
  const state = new Uint8Array(over.n)
  const asked = new Uint8Array(over.n)
  const [ins, outs]: [number[], number[]] = [[], []]
  let unknown = 0
  for (let c = 0; c < over.n; c++) {
    const i = over.from + c
    // Before the first day there is nothing, also nothing to leave out.
    if (i < 0) { state[c] = UNKNOWN; continue }
    asked[c] = fits(t, q.rules, i) === FITS && (i < t.over || q.after) ? 1 : 0
    const s = i >= t.over ? OPEN : fits(t, q.rules, q.after ? i - 1 : i)
    state[c] = s
    if (s === FITS) ins.push(i)
    else if (s === OTHER) outs.push(i)
    else if (s === UNKNOWN) unknown++
  }
  const on = new Map<RowId, Compared>()
  for (const id of look) {
    const row = t.rows.get(id)
    if (!row) continue
    const { list: a, ...lit } = sideOf(row, ins)
    const { list: b, ...others } = sideOf(row, outs)
    const few = lit.n < LEAST || others.n < LEAST
    const { apart, clear } = few ? { apart: 0, clear: 0 } : row.def.often ? compareShares(lit.some, lit.n, others.some, others.n) : compareAmounts(a, b)
    on.set(id, { id, lit, others, asked: q.rules.some((r) => r.row === id), few, apart, clear })
  }
  const enough = ins.length >= ENOUGH && outs.length >= ENOUGH
  const clear = enough ? [...on.values()].filter((c) => !c.asked && !c.few && c.clear >= CLEAR && Math.abs(c.apart) >= WORTH && worthSaying(c)).sort((a, b) => b.clear - a.clear) : []
  return { state, asked, lit: ins.length, others: outs.length, unknown, rows: on, clear }
}
/** The row that says the most about the days of a question: what differs clearly, or else comes nearest to it. */
export const tellingOf = (a: Answer): RowId | null =>
  a.clear[0]?.id ?? [...a.rows.values()].filter((c) => !c.asked && !c.few).sort((x, y) => y.clear - x.clear)[0]?.id ?? null
/** Two numbers that are written the same are not different. */
const worthSaying = (c: Compared) => {
  const { near, often } = rowOf(c.id)
  return !!often || Math.round(c.lit.typical / near) !== Math.round(c.others.typical / near)
}
