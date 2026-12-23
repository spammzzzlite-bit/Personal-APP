import type { Supplement } from '../data/format'
import { mealCount } from '../data/copy'
import { gramsOf } from '../food/meals'
import type { Place } from '../health/sides'
import { weightText } from '../weight/trend'
import type { Day } from './days'

export interface Sum {
  place: Place
  /** Its own meal, for going there. */
  id?: string
  big: string
  small: string
}
/** What was logged in Health on a day. What wasn't isn't mentioned. */
export function sumsOf(day: Day, supplements: Supplement[]): Sum[] {
  const { meals, weight, steps, doses } = day
  const out: Sum[] = []
  if (steps) out.push({ place: 'steps', big: steps.count.toLocaleString(), small: 'steps' })
  if (meals.length) out.push({ place: 'food', id: meals[0].id, big: mealCount(meals.length), small: `${Math.round(gramsOf(meals.flatMap((m) => m.foods)).protein)} g protein` })
  if (weight) out.push({ place: 'weight', big: `${weightText(weight.value)} ${weight.unit}`, small: 'weight' })
  if (doses.length) {
    const kinds = new Set(doses.map((d) => d.supplement)).size
    const all = supplements.length
    out.push({ place: 'supplements', big: day.off === 0 && all >= kinds ? `${kinds} of ${all}` : String(kinds), small: `supplement${kinds === 1 && !(day.off === 0 && all > 1) ? '' : 's'}` })
  }
  return out
}
