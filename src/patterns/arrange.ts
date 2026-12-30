import { clamp } from '../motion'
import { rulesOn, type Question, type Rule, type Stretch } from './ask'
import { rowOf, weekdayAt, type Row, type RowId, type Table } from './rows'

/*
 * Where every day stands: in its week, or in a pile with the days like it. And how strong its square is. Only numbers, no React.
 * A day is its place in the table everywhere; below 0 is before the first one, from `n` on is still to come.
 */

/** The weeks on the page: a year at most. Until then what there is, large, with some weeks to come; the squares get smaller as days come in. */
const [FEWEST, YEAR, AHEAD] = [14, 53, 6]
export interface Weeks {
  /** The Monday at the top left. */
  from: number
  cols: number
  /** The weeks in which there is a day of yours already. */
  begun: number
  /** Weeks before and after the ones on the page. */
  before: number
  after: number
}
const mondayOf = (t: Pick<Table, 'start'>) => -((weekdayAt(t, 0) + 6) % 7)
export function weeksOf(t: Pick<Table, 'start' | 'n'>, back = 0): Weeks {
  const first = mondayOf(t)
  const all = Math.floor((t.n - 1 - first) / 7) + 1
  const cols = clamp(all + AHEAD, FEWEST, YEAR)
  const most = Math.max(0, all - cols)
  const after = clamp(Math.round(back / 7), 0, most)
  return { from: first + (most - after) * 7, cols, begun: Math.min(cols, all), before: most - after, after }
}
/** The days on the page that there are already. All answers are about these. */
export function stretchOf(t: Pick<Table, 'start' | 'n'>, back = 0): Stretch {
  const { from, cols } = weeksOf(t, back)
  return { from: Math.max(0, from), n: Math.min(t.n, from + cols * 7) - Math.max(0, from) }
}
/** The week and the day of the week of a day, and the other way round. */
export const homeOf = (w: Pick<Weeks, 'from'>, i: number): [col: number, line: number] => [Math.floor((i - w.from) / 7), (((i - w.from) % 7) + 7) % 7]
export const dayIn = (w: Pick<Weeks, 'from' | 'cols'>, col: number, line: number) => (col < 0 || line < 0 || line > 6 || col >= w.cols ? null : w.from + col * 7 + line)

/** How strong the colour of a day can be. */
export const STRONGEST = 5
export interface Steps {
  id: RowId
  /** What each step begins at, the lowest first. */
  cuts: number[]
  /** The most there is, where the last step ends. */
  most: number
  /** Some days have none of it. That is a step of its own, before the others. */
  none: boolean
}
/** What a step begins at is rounded to this, so that it can be read. */
const roundTo = (id: RowId) => (id === 'steps' ? 500 : rowOf(id).step)
/** Up to five steps with about as many days in each. Where there are only a few different numbers, each is a step. */
export function stepsOf(row: Row, over: Stretch): Steps {
  const { id } = row.def
  if (id === 'sky') return { id, cuts: [1, 2, 3, 4, 5], most: 5, none: false }
  const all = Array.from(row.values.subarray(Math.max(0, over.from), over.from + over.n)).filter((v) => !Number.isNaN(v))
  const none = id !== 'bed' && all.some((v) => v === 0)
  const some = all.filter((v) => id === 'bed' || v > 0).sort((a, b) => a - b)
  if (!some.length) return { id, cuts: [], most: 0, none }
  const by = roundTo(id)
  const near = (v: number, how: (x: number) => number) => Math.round(how(Math.round((v / by) * 1000) / 1000) * by * 1000) / 1000
  const kinds = [...new Set(some)]
  if (rowOf(id).whole && kinds.length <= STRONGEST) return { id, cuts: kinds, most: kinds.at(-1)!, none }
  const cuts = [near(some[0], Math.floor)]
  for (let k = 1; k < STRONGEST; k++) {
    const at = near(some[Math.floor((some.length * k) / STRONGEST)], Math.round)
    if (at > Math.max(cuts.at(-1)!, some[0]) && at <= some.at(-1)!) cuts.push(at)
  }
  return { id, cuts, most: Math.max(near(some.at(-1)!, Math.ceil), cuts.at(-1)! + by), none }
}
/** The step a value is on: from 1 on, 0 for none, and -1 where nothing is known. */
export function stepOf(s: Steps, v: number): number {
  if (Number.isNaN(v)) return -1
  if (!v && s.none) return 0
  let k = 0
  while (k < s.cuts.length && v >= s.cuts[k] - 1e-9) k++
  return Math.max(1, k)
}
/** The last step is always the strongest, however few there are. */
export const strengthOf = (s: Steps, step: number) => (step < 1 ? step : s.cuts.length < 2 ? 4 : 1 + Math.round(((step - 1) * (STRONGEST - 1)) / (s.cuts.length - 1)))
/** A step as a question. What a step goes up to belongs to the next one. */
export function ruleOf(s: Steps, step: number): Omit<Rule, 'row'> {
  if (!step) return { from: null, to: 0 }
  const [from, next] = [s.cuts[step - 1], s.cuts[step]]
  if (rowOf(s.id).whole) return { from, to: s.id === 'sky' ? from : next === undefined ? null : next - 1 }
  // Nights are whole minutes and are said as such.
  return { from: step === 1 && !s.none ? null : from, to: next === undefined ? null : next - (s.id === 'sleep' || s.id === 'bed' ? 1 : 0.001) }
}

/** How long the scale under the squares is, counted in steps. */
export const longOf = (s: Steps) => s.cuts.length + (s.none ? 1 : 0)
/** Where a line stands on that scale: before the first of the days that fit, or behind the last. */
export function placeOf(s: Steps, side: 'from' | 'to', v: number | null): number {
  const long = longOf(s)
  if (v === null) return side === 'from' ? 0 : long
  const zero = s.none ? 1 : 0
  if (v <= 0 && s.none) return side === 'from' ? 0 : 1
  const at = stepOf(s, v)
  if (rowOf(s.id).whole) return zero + (side === 'from' ? (v > s.cuts[at - 1] ? at : at - 1) : v < s.cuts[0] ? 0 : at)
  const [a, b] = [s.cuts[at - 1], s.cuts[at] ?? s.most]
  // Right behind none stands "any at all", and the least there was a little further.
  return clamp(zero + at - 1 + clamp((v - a) / (b - a)), zero && v >= a ? zero + 0.05 : zero, long)
}
/** What a line says there. null at the end it came from, where it says nothing. */
export function valueAt(s: Steps, side: 'from' | 'to', place: number): number | null {
  const long = longOf(s)
  const zero = s.none ? 1 : 0
  const { step, whole } = rowOf(s.id)
  const at = clamp(place, 0, long)
  if (whole) {
    const k = Math.round(at)
    if (side === 'from') return k <= 0 ? null : s.cuts[Math.min(k - zero, s.cuts.length - 1)]
    return k >= long ? null : k - zero < 1 ? (zero ? 0 : s.cuts[0]) : s.cuts[k - zero - 1]
  }
  if (side === 'from' && at < (zero ? 0.5 : 0.04)) return null
  if (side === 'to' && at > long - 0.04) return null
  if (at < zero + 0.02) return side === 'from' ? step : zero ? 0 : Math.max(s.cuts[0], step)
  const k = Math.min(Math.floor(at - zero), s.cuts.length - 1)
  const [a, b] = [s.cuts[k], s.cuts[k + 1] ?? s.most]
  return Math.round(Math.round((a + (at - zero - k) * (b - a)) / step) * step * 1000) / 1000
}

/** Days like each other, in bars beside each other. The first day of a bar lies at its foot. */
export interface Pile { key: string; bars: number[][]; days: number }
/**
 * The days sorted: with a question the ones that fit and the others, each in bars from less to more of what is shown, so that the
 * two shapes can be held against each other. Without one a pile for each kind of day, from less at the foot to more at the top.
 */
export function pilesOf(t: Pick<Table, 'rows' | 'over'>, s: Steps, over: Stretch, state: Uint8Array | null): { piles: Pile[]; out: number } {
  const values = t.rows.get(s.id)?.values
  const sky = t.rows.get('sky')?.values
  const bars = () => Array.from({ length: longOf(s) }, (): number[] => [])
  const kinds = !state && s.id !== 'sky' && sky
  const piles = state ? [bars(), bars()] : kinds ? Array.from({ length: 5 }, (): number[][] => [[]]) : [bars()]
  let out = 0
  for (let i = over.from; i < Math.min(over.from + over.n, t.over); i++) {
    const v = values?.[i] ?? NaN
    const fits = state?.[i - over.from]
    const at = Number.isNaN(v) ? -1 : state ? (fits === 1 ? 0 : fits === 0 ? 1 : -1) : kinds ? (Number.isNaN(kinds[i]) ? -1 : kinds[i] - 1) : 0
    if (at < 0) out++
    else piles[at][kinds ? 0 : stepOf(s, v) - (s.none ? 0 : 1)].push(i)
  }
  if (kinds) for (const [bar] of piles) bar.sort((a, b) => values![a] - values![b] || a - b)
  return { out, piles: piles.map((bars, k) => ({ key: state ? ['fits', 'others'][k] : kinds ? `sky${k + 1}` : 'all', bars, days: bars.reduce((n, b) => n + b.length, 0) })) }
}

export interface Laid {
  /** Where each day is, from the top left of the room, and how large a square with its air is. */
  at: Map<number, [x: number, y: number]>
  pitch: number
  /** Where each pile stands and its bars, and how much room there is for its words. */
  piles: { x: number; w: number; room: number; tall: number; bars: { x: number; w: number }[] }[]
}
/** Between two bars, and at least between two piles, in squares. */
const [SLIT, AIR] = [0.35, 1.6]
/** Lays the piles onto the ground of a room, with squares as large as fit. Piles held against each other by height are `even`: as wide as each other. */
export function layPiles(piles: readonly Pile[], w: number, h: number, largest: number, even = false): Laid {
  const longest = piles.map((p) => Math.max(1, ...p.bars.map((b) => b.length)))
  let pitch = largest
  let [thick, wide] = [[] as number[], [] as number[]]
  for (; ; pitch -= 0.5) {
    const lines = Math.max(1, Math.floor(h / pitch + 1e-6))
    thick = longest.map((l) => Math.ceil((even ? Math.max(...longest) : l) / lines))
    wide = piles.map((p, k) => (p.bars.length * thick[k] + (p.bars.length - 1) * SLIT) * pitch)
    if (wide.reduce((a, b) => a + b, 0) + (piles.length - 1) * AIR * pitch <= w || pitch <= 5) break
  }
  const at: Laid['at'] = new Map()
  const share = w / piles.length
  const loose = (w - wide.reduce((a, b) => a + b, 0)) / Math.max(1, piles.length)
  const equal = wide.every((x) => x + AIR * pitch <= share)
  let x = 0
  const out = piles.map((p, k) => {
    const room = equal ? share : wide[k] + loose
    const bars = p.bars.map((bar, b) => {
      const left = x + b * (thick[k] + SLIT) * pitch
      bar.forEach((i, n) => at.set(i, [left + (n % thick[k]) * pitch, h - (Math.floor(n / thick[k]) + 1) * pitch]))
      return { x: left, w: thick[k] * pitch }
    })
    const laid = { x, w: wide[k], room, tall: Math.ceil(longest[k] / thick[k]) * pitch, bars }
    x += room
    return laid
  })
  return { at, pitch, piles: out }
}

/** The line on one side of a row, unless the question about it is of several parts. */
export const lineOf = (q: Question, id: RowId) => { const on = rulesOn(q, id); return on.length === 1 ? on[0] : null }
