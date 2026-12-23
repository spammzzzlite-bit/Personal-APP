import type { Supplement } from '../data/format'
import { gramsOf, kcalText } from '../food/meals'
import { mlText } from '../daily/useHabits'
import type { Place } from '../health/sides'
import { weightText } from '../weight/trend'
import type { Day } from './days'

export interface Sum {
  place: Place
  big: string
  small: string
}
/** What was logged in Health on a day. What wasn't isn't mentioned. */
export function sumsOf(day: Day, supplements: Supplement[]): Sum[] {
  const { meals, weight, steps, water, doses } = day
  const out: Sum[] = []
  if (steps) out.push({ place: 'daily', big: steps.count.toLocaleString(), small: 'steps' })
  if (meals.length) {
    const foods = meals.flatMap((m) => m.foods)
    out.push({ place: 'food', big: kcalText(foods), small: `${Math.round(gramsOf(foods).protein)} g protein` })
  }
  if (weight) out.push({ place: 'weight', big: `${weightText(weight.value)} ${weight.unit}`, small: 'weight' })
  if (water) out.push({ place: 'daily', big: mlText(water.ml), small: 'water' })
  if (doses.length) {
    const kinds = new Set(doses.map((d) => d.supplement)).size
    const all = supplements.length
    out.push({ place: 'daily', big: day.off === 0 && all >= kinds ? `${kinds} of ${all}` : String(kinds), small: `supplement${kinds === 1 && !(day.off === 0 && all > 1) ? '' : 's'}` })
  }
  return out
}
