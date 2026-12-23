import { LAST, TURN } from '../data/dates'
import type { Span } from '../data/sample'
import { without } from '../calendar/days'

/**
 * The parts of a day, for when you only know roughly. Nobody remembers at two at night that it was ten past four.
 * `at` is where something goes if that is free. The ids are not saved, only the time they lead to.
 */
export const parts = [
  { id: 'morning', name: 'Morning', from: 5, to: 12, at: 9.5 },
  { id: 'afternoon', name: 'Afternoon', from: 12, to: 17, at: 14 },
  { id: 'evening', name: 'Evening', from: 17, to: 21, at: 18 },
  { id: 'night', name: 'Night', from: 21, to: 24, at: 21.5 },
  { id: 'late', name: 'Late night', from: 24, to: LAST, at: 24.5 },
] as const
/** The same for a meal, by its name. */
export const mealParts = [
  { id: 'breakfast', name: 'Breakfast', from: 5, to: 11, at: 8.5 },
  { id: 'lunch', name: 'Lunch', from: 11, to: 15.5, at: 13 },
  { id: 'snack', name: 'Snack', from: 15.5, to: 19, at: 17 },
  { id: 'dinner', name: 'Dinner', from: 19, to: 23, at: 20.5 },
  { id: 'late', name: 'Late night', from: 23, to: LAST, at: 24.5 },
] as const
export type PartId = (typeof parts)[number]['id']
export const partOf = (hour: number): PartId => (parts.find((p) => hour < p.to) ?? parts[4]).id

const up = (h: number) => Math.ceil(h * 4 - 0.001) / 4
const down = (h: number) => Math.floor(h * 4 + 0.001) / 4

/** What still limits it: what happened is over by now, and what is planned hasn't begun yet. */
export interface Limits {
  after?: number
  before?: number
}
/** Whether that part of the day can be meant at all. */
export const possible = (id: PartId, { after = 0, before = LAST }: Limits) => {
  const p = parts.find((x) => x.id === id)!
  return p.to - 0.25 > after && p.from + 0.25 < before
}
/** A likely hour in that part of the day: where it is usual, moved aside to where nothing else is. Null when nothing is free. */
export function freeIn(id: PartId, minutes: number, taken: Span[], { after = 0, before = LAST }: Limits = {}): number | null {
  const p = parts.find((x) => x.id === id)!
  const long = minutes / 60
  const [lo, hi] = [Math.max(id === 'morning' ? 7 : p.from, after), p.to - 0.25]
  // It may run on into the next part, but it begins in this one.
  const spots = without([Math.max(5, after), Math.min(LAST, before)], taken).flatMap(([a, b]) => {
    const [x, y] = [up(Math.max(a, lo)), down(Math.min(b - long, hi))]
    return y >= x ? [Math.min(y, Math.max(x, p.at))] : []
  })
  return spots.sort((x, y) => Math.abs(x - p.at) - Math.abs(y - p.at))[0] ?? null
}
/** The same, and over something else rather than somewhere you didn't say. What wouldn't be over yet begins with that part. */
export const roughly = (id: PartId, minutes: number, taken: Span[], within: Limits = {}): number =>
  freeIn(id, minutes, taken, within) ?? freeIn(id, minutes, [], within) ?? Math.max(TURN, parts.find((p) => p.id === id)!.from, down((within.before ?? LAST) - minutes / 60))
