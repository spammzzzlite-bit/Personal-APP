import type { Food } from '../data/format'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { splitOf } from './energy'
import { isBlank } from './meals'
import { ends, type End, type Source } from './threads'

/** One thread is this much, in kcal. */
const THREAD = 10
/** How close together they lie at most, and the room a name needs. */
const LOOSE = 3
const NAME = 46
/** How many threads look for their place while Claude thinks. */
const SEEKING = 60

/** A meal, or a food of the one that is open: what stands on the left of the page. */
export interface Group {
  key: string
  foods: Food[]
  dim?: boolean
  ghost?: boolean
  still?: boolean
}
export interface Row {
  key: string
  /** The top of its bundle, how tall that is, and the middle of its name. */
  y: number
  tall: number
  at: number
}
export interface Layout {
  sources: Source[]
  rows: Row[]
  tops: Record<End, number>
  talls: Record<End, number>
  /** The middle of what is written beside each end. */
  ats: Record<End, number>
  gap: number
  start: number
  seeking: { y: number; tall: number } | null
}

/** Where the threads run: between the words on the left and the bars below. Everything in it counts from its own corner. */
export function flowPlaces(s: Stage) {
  const { free } = deskPlaces(s)
  const left = free.left - 8
  const width = free.right - left
  return { left, width, height: free.bottom + 14, x0: 222, x1: width - 178, top: free.top + 50, bottom: free.bottom - 4 }
}

function countOf(foods: Food[]): Record<End, number> {
  const split = splitOf(foods)
  // Very little of something is still one thread.
  return Object.fromEntries(ends.map((end) => [end, split[end] < 3 ? 0 : Math.max(1, Math.round(split[end] / THREAD))])) as Record<End, number>
}

/** Finds a place for everything: as loose as there is room for, and every name on its own line. `held` keeps it as it was while something is pulled, and `under` is kept free below it. */
export function layFlow(stage: Stage, groups: Group[], seeks: boolean, held: { gap: number; start: number } | null, under = 0): Layout {
  const { top, bottom: foot } = flowPlaces(stage)
  const bottom = foot - under
  const room = bottom - top
  const counts = groups.map((g) => countOf(g.foods))
  const sums = counts.map((c) => ends.reduce((n, end) => n + c[end], 0))
  const totals = Object.fromEntries(ends.map((end) => [end, counts.reduce((n, c) => n + c[end], 0)])) as Record<End, number>
  const shown = ends.filter((end) => end !== 'other' || totals.other)
  const many = groups.length + (seeks ? 1 : 0)
  // With very much on a day the names move closer.
  const name = Math.min(NAME, (room - 6 * (many - 1)) / Math.max(1, many))
  const between = many > 1 ? Math.min(18, Math.max(6, (room - many * name) / (many - 1))) : 0
  const tallAt = (gap: number) => sums.reduce((n, c) => n + Math.max(c * gap, name), 0) + (seeks ? SEEKING : 0) + between * Math.max(0, many - 1)
  const endAt = (gap: number) => shown.reduce((n, end) => n + Math.max(totals[end] * gap, 62), 0) + 30 * (shown.length - 1)
  let gap = held?.gap ?? LOOSE
  while (gap > 0.4 && Math.max(tallAt(gap), endAt(gap)) > room) gap *= 0.97

  const start = held ? Math.min(held.start, Math.max(top, bottom - tallAt(gap))) : top + (room - tallAt(gap)) / 2
  let y = start
  const rows = groups.map((g, i) => {
    const tall = sums[i] * gap
    const slot = Math.max(tall, name)
    const row = { key: g.key, y: y + (slot - tall) / 2, tall, at: y + slot / 2 }
    y += slot + between
    return row
  })
  const spare = Math.min(64, (room - endAt(gap)) / Math.max(1, shown.length - 1))
  let e = top + (room - endAt(gap) - spare * (shown.length - 1)) / 2
  const tops = {} as Record<End, number>
  const talls = {} as Record<End, number>
  const ats = {} as Record<End, number>
  for (const end of ends) {
    const tall = totals[end] * gap
    const slot = Math.max(tall, 62)
    tops[end] = e + (slot - tall) / 2
    talls[end] = tall
    ats[end] = e + slot / 2
    if (shown.includes(end)) e += slot + 30 + spare
  }
  return {
    rows, tops, talls, ats, gap, start,
    sources: groups.map((g, i) => ({ key: g.key, count: counts[i], y: rows[i].y, open: isBlank(g.foods), dim: g.dim, ghost: g.ghost, still: g.still })),
    seeking: seeks ? { y: y + (SEEKING - 48) / 2, tall: 48 } : null,
  }
}
