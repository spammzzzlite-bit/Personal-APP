import type { Food, Meal } from '../data/format'
import { MARGIN, type Stage } from '../layout'
import { splitOf } from './energy'
import { isBlank, mealsOn } from './meals'
import { sameMeal, slotOf, slots, type Offer, type SlotId } from './slots'
import { ends, type End, type Source } from './threads'

/*
 * The day's table: a row for each time of day, what you ate in it, and from every meal its threads to the three ends on the
 * right. Everything finds its place here, so that no name ever touches another. Only numbers, no React.
 */

/** The ground of the page: the headline and the line to write in, right across. */
export const FOOD_BAND = 206
/** What the slim row of days takes along the bottom. */
export const FOOD_FOOT = 58
/** One thread is this much, in kcal. */
const THREAD = 10
/** How far apart they lie at most: where they begin, and where they end. */
const LOOSE = 2.4
const WIDE = 9
/** The edge of a row, what an offer takes, and the least an end needs for its number. */
const PAD = 13
const OFFER = 62
const END = 84
/** With very much on a day the meals move closer: two lines for a long name, then one, then all of it in one. */
const LEVELS = [{ one: 60, two: 84 }, { one: 46, two: 46 }, { one: 30, two: 30 }]
/** A name longer than this goes on in a second line. */
export const LONG = 27
/** How many lines of offers, two in each: in the open row while it is empty, in it once you ate, and in the other empty ones. */
const CUTS = [[3, 2, 1], [3, 1, 1], [2, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 0]]
/** The table of an open meal: its head, and what is under its foods. */
export const LIST_HEAD = 60
const LIST_FOOT = 92
const REST_ROOM = 50
/** How many threads look for their place while Claude thinks. */
const SEEKING = 60

export function tablePlaces(s: Stage) {
  return { left: MARGIN, words: MARGIN + 124, x0: 716, x1: s.w - MARGIN - 184, right: s.w - MARGIN, top: FOOD_BAND, bottom: s.h - FOOD_FOOT - 6 }
}

/** What stands in one time of day: what you had then, and what you usually have. */
export interface SlotRow {
  id: SlotId
  name: string
  meals: Meal[]
  /** `n` is its key. It keeps that while others are logged, so that 1 and then 2 are the two you saw. */
  offers: (Offer & { n: number })[]
  open: boolean
  /** It hasn't begun yet. */
  ahead: boolean
}
/** The rows of a day. `over` is how far it has come, in minutes. What you had moves out of what is offered, and the order of the rest stays. */
export function dayRows(meals: Meal[], offers: Record<string, Offer[]>, open: SlotId | null, over: number, offering = true): SlotRow[] {
  return slots.map((s) => {
    const had = meals.filter((m) => slotOf(m.time) === s.id)
    const ahead = s.from * 60 > over
    return { id: s.id, name: s.name, meals: had, offers: offering ? (offers[s.id] ?? []).map((o, i) => ({ ...o, n: i + 1 })).filter((o) => !had.some((m) => sameMeal(m, o))) : [], open: open === s.id && !ahead, ahead }
  })
}
/** The row that is open: the one you chose, that of now, or on another day the first that has nothing yet. */
export function openRow(meals: Meal[], day: string, today: string, now: string, chosen: SlotId | null): SlotId | null {
  return chosen ?? (day === today ? slotOf(now) : slots.find((s) => !mealsOn(meals, day).some((m) => slotOf(m.time) === s.id))?.id ?? null)
}

export interface Placed { key: string; y: number; tall: number }
export interface Laid {
  /** 0 is as large as it gets, 2 has everything of a meal in one line. */
  level: number
  rows: (Placed & { meals: (Placed & { bundle: number; thick: number })[]; offersAt: number; offers: number })[]
  gap: number
  wide: number
  tops: Record<End, number>
  talls: Record<End, number>
  ats: Record<End, number>
  /** What every row has over what it needs. */
  each: number
}
export type Counts = Record<End, number>
export function countOf(foods: Food[]): Counts {
  const split = splitOf(foods)
  // Very little of something is still one thread.
  return Object.fromEntries(ends.map((end) => [end, split[end] < 3 ? 0 : Math.max(1, Math.round(split[end] / THREAD))])) as Counts
}
const sumOf = (c: Counts) => ends.reduce((n, end) => n + c[end], 0)

/** The three ends, or four with alcohol, as far apart as there is room for. */
export function layEnds(all: Counts[], top: number, bottom: number) {
  const totals = Object.fromEntries(ends.map((end) => [end, all.reduce((n, c) => n + c[end], 0)])) as Counts
  const shown = ends.filter((end) => end !== 'other' || totals.other)
  const need = (wide: number) => shown.reduce((n, end) => n + Math.max(totals[end] * wide, END), 0) + 18 * (shown.length - 1)
  let wide = WIDE
  while (wide > 0.3 && need(wide) > bottom - top) wide *= 0.97
  const spare = Math.max(0, Math.min(96, (bottom - top - need(wide)) / shown.length))
  let y = top + (bottom - top - need(wide) - spare * (shown.length - 1)) / 2
  const [tops, talls, ats] = [{}, {}, {}] as [Counts, Counts, Counts]
  for (const end of ends) {
    const slot = Math.max(totals[end] * wide, END)
    talls[end] = totals[end] * wide
    tops[end] = y + (slot - talls[end]) / 2
    ats[end] = y + slot / 2
    if (shown.includes(end)) y += slot + 18 + spare
  }
  return { wide, tops, talls, ats }
}

/** Finds a place for every row and every meal. `held` keeps what is above as it was while something is pulled. */
export function layDay(stage: Stage, rows: SlotRow[], more: Counts[] = [], held: { gap: number; each: number } | null = null): Laid {
  const { top, bottom } = tablePlaces(stage)
  const room = bottom - top
  const linesOf = (r: SlotRow, cut: number[]) => Math.min(Math.ceil(r.offers.length / 2), r.open ? cut[r.meals.length ? 1 : 0] : r.meals.length ? 0 : cut[2])
  const counts = new Map(rows.flatMap((r) => r.meals.map((m) => [m.id, countOf(m.foods)] as const)))
  const nameOf = (m: Meal, level: number) => (m.name.length > LONG ? LEVELS[level].two : LEVELS[level].one)
  const tallOf = (r: SlotRow, level: number, cut: number[], gap: number, name = 1) => {
    const lines = linesOf(r, cut)
    return Math.max(LEVELS[level].one, r.meals.reduce((n, m) => n + Math.max(nameOf(m, level) * name, sumOf(counts.get(m.id)!) * gap), 0) + lines * OFFER + (lines && r.meals.length ? 8 : 0)) + PAD * (level > 1 ? 1 : 2)
  }
  const all = (level: number, cut: number[], gap: number, name = 1) => rows.reduce((n, r) => n + tallOf(r, level, cut, gap, name), 0)
  let [level, cut] = [2, CUTS[5]]
  // First fewer offers, then closer lines. What was eaten is never left out.
  find: for (const l of [0, 1, 2]) for (const c of CUTS) if (all(l, c, 0) <= room) { [level, cut] = [l, c]; break find }
  let name = 1
  while (name > 0.4 && all(level, cut, 0, name) > room) name *= 0.95
  let gap = held?.gap ?? LOOSE
  while (gap > 0.1 && all(level, cut, gap, name) > room) gap *= 0.97
  const each = Math.max(0, Math.min(held?.each ?? Infinity, (room - all(level, cut, gap, name)) / Math.max(1, rows.length)))
  let y = top
  const placed = rows.map((r) => {
    const tall = tallOf(r, level, cut, gap, name) + each
    const lines = linesOf(r, cut)
    let at = y + PAD / (level > 1 ? 2 : 1) + Math.min(each / 2, 14)
    const meals = r.meals.map((m) => {
      const thick = sumOf(counts.get(m.id)!) * gap
      const slot = Math.max(nameOf(m, level) * name, thick)
      const one = { key: m.id, y: at, tall: slot, bundle: at + (slot - thick) / 2, thick }
      at += slot
      return one
    })
    const row = { key: r.id, y, tall, meals, offersAt: at + (meals.length ? 8 : 0), offers: Math.min(r.offers.length, lines * 2) }
    y += tall
    return row
  })
  return { level, rows: placed, gap, each, ...layEnds([...counts.values(), ...more], top + 14, bottom - 6) }
}
/** Where the threads of a day come from. */
export const sourcesOf = (laid: Laid, meals: Meal[], how: (m: Meal) => Partial<Source>): Source[] =>
  laid.rows.flatMap((r) => r.meals).flatMap((p) => {
    const m = meals.find((x) => x.id === p.key)
    return m ? [{ key: m.id, count: countOf(m.foods), y: isBlank(m.foods) ? p.y + Math.min(p.tall, 30) / 2 + 2 : p.bundle, gap: laid.gap, open: isBlank(m.foods), ...how(m) }] : []
  })

/** The foods of an open meal stand under each other, and the rest of the day steps back below them. */
export function layList(stage: Stage, foods: Food[], rest: Food[] | null, seeks: boolean, held: number | null = null) {
  const { top, bottom } = tablePlaces(stage)
  const room = bottom - top - LIST_HEAD - LIST_FOOT - (rest ? REST_ROOM : 0)
  const line = Math.max(28, Math.min(78, room / Math.max(1, foods.length)))
  const counts = foods.map((f) => countOf([f]))
  const most = Math.max(1, ...counts.map(sumOf))
  let gap = Math.min(LOOSE, (line - 8) / most)
  if (held) gap = Math.min(gap, held)
  const restCount = rest && countOf(rest)
  const restGap = restCount ? Math.min(LOOSE, 40 / Math.max(1, sumOf(restCount))) : LOOSE
  const y = top + LIST_HEAD
  return {
    line, gap,
    lines: counts.map((c, i) => ({ y: y + i * line, tall: line, bundle: y + i * line + (line - sumOf(c) * gap) / 2, thick: sumOf(c) * gap, count: c })),
    rest: restCount && { y: bottom - REST_ROOM / 2, count: restCount, gap: restGap, bundle: bottom - REST_ROOM / 2 - (sumOf(restCount) * restGap) / 2 },
    seeking: seeks ? { y: y + foods.length * line + 24, tall: SEEKING } : null,
    ...layEnds([...counts, ...(restCount ? [restCount] : [])], top + 14, bottom - 6),
  }
}
