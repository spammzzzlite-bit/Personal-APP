import type { ReactNode } from 'react'
import type { Supplement } from '../data/format'
import { mealCount } from '../data/copy'
import { Dish } from '../food/Dish'
import { gramsOf } from '../food/meals'
import type { Place } from '../health/sides'
import { Pill } from '../supplements/kinds'
import { Balloon } from '../weight/Balloon'
import { weightText } from '../weight/trend'
import type { Day } from './days'

export interface Sum {
  place: Place
  /** Its own meal, for going there. */
  id?: string
  big: string
  small: string
  art: ReactNode
}
/** What was logged in Health on a day, one drawing each. What wasn't isn't mentioned. */
export function sumsOf(day: Day, supplements: Supplement[]): Sum[] {
  const { meals, weight, steps, doses } = day
  const out: Sum[] = []
  if (meals.length) {
    out.push({
      place: 'food', id: meals[0].id, big: mealCount(meals.length), small: `${Math.round(gramsOf(meals.flatMap((m) => m.foods)).protein)} g protein`,
      art: <g transform="translate(0 -26)"><Dish foods={meals[meals.length - 1].foods} r={24} plate /></g>,
    })
  }
  if (weight) out.push({ place: 'weight', big: `${weightText(weight.value)} ${weight.unit}`, small: '', art: <g transform="translate(0 -41) scale(0.19)"><Balloon line={13} /></g> })
  if (steps) {
    out.push({
      place: 'steps', big: steps.count.toLocaleString(), small: 'steps',
      art: (
        <g transform="translate(0 -1)">
          <path d="M-29 0L0 -47L29 0Z" fill="var(--knoll)" stroke="var(--ink)" strokeWidth={3.6} strokeLinejoin="round" />
          <path d="M-11 -3C7 -9 11 -16 0 -21S-2 -31 0 -40" fill="none" stroke="var(--c0)" strokeWidth={5.4} strokeLinecap="round" />
        </g>
      ),
    })
  }
  if (doses.length) {
    const kinds = new Set(doses.map((d) => d.supplement)).size
    const all = supplements.length
    const [first] = doses
    out.push({ place: 'supplements', big: day.off === 0 && all >= kinds ? `${kinds} of ${all}` : `${kinds} taken`, small: day.off === 0 && all >= kinds ? 'taken' : '', art: <g transform="translate(0 -26) scale(0.5)"><Pill drawing={first.drawing} tint={first.tint} line={7} /></g> })
  }
  return out
}
