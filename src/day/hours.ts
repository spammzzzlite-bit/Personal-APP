import type { Store } from '../data/store'
import { awakeOf } from '../calendar/days'
import { addDays, LAST } from '../data/dates'
import { minutesOf } from '../health/workouts'
import { clamp } from '../motion'

/** How far back and ahead something can be to count. */
const [BACK, AHEAD] = [30, 60]

/**
 * The hours that run along every page: your own day, and a little on both sides of it. Something later or earlier
 * than that, or being up at this very moment, makes them longer. They are whole hours, so they rarely change.
 */
export function hoursOf(s: Store, today: string, hour: number): [number, number] {
  const [starts, ends] = awakeOf(s.settings)
  const [first, last] = [addDays(today, -BACK), addDays(today, AHEAD)]
  let [from, to] = [starts - 2, ends + 1]
  const see = (time: string, minutes = 0) => {
    const at = minutesOf(time) / 60
    from = Math.min(from, at)
    to = Math.max(to, at + minutes / 60)
  }
  const near = (x: { date: string }) => x.date >= first && x.date <= last
  for (const w of s.workouts) if (near(w)) see(w.start, w.minutes)
  for (const list of [s.meals, s.weights, s.doses]) for (const x of list) if (near(x)) see(x.time)
  for (const t of s.todos) {
    if (!near(t)) continue
    if (t.time) see(t.time, t.minutes)
    if (t.did) see(t.did.start, t.did.minutes)
  }
  for (const r of s.routines) if (r.time && !r.until) see(r.time, r.minutes)
  for (const l of s.classes) if (!l.until || l.until >= first) see(l.start, l.minutes)
  // Still up: the rest of the night at once, instead of an hour at a time.
  if (hour > to - 0.4) to = LAST
  return [clamp(Math.floor(from + 0.001), 5, 6), clamp(Math.ceil(to - 0.001), 24, LAST)]
}
