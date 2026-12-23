import type { Food, Macro } from '../data/format.ts'

/** What a gram of each gives, in kcal. */
export const PER_GRAM: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 }
type Three = Pick<Food, Macro>

/** What the three come to. Old meals have no calories of their own, and get them from here. */
export const fromMacros = (f: Three) => f.protein * PER_GRAM.protein + f.carbs * PER_GRAM.carbs + f.fat * PER_GRAM.fat
/** The three are rounded and so is a label, so a little off is still the same number. */
export const addsUp = (calories: number, f: Three) => Math.abs(calories - fromMacros(f)) <= Math.max(15, calories * 0.12)
export const caloriesOf = (f: Food) => f.calories ?? fromMacros(f)

/** Where the calories of some foods come from. They add up to all of them; `other` is what the three don't explain. */
export type Split = Record<Macro | 'other', number>
export function splitOf(foods: Food[]): Split {
  const out: Split = { protein: 0, carbs: 0, fat: 0, other: 0 }
  for (const f of foods) {
    const three = fromMacros(f)
    const all = caloriesOf(f)
    const more = all > three && !addsUp(all, f) ? all - three : 0
    const by = three ? (all - more) / three : 0
    out.protein += f.protein * PER_GRAM.protein * by
    out.carbs += f.carbs * PER_GRAM.carbs * by
    out.fat += f.fat * PER_GRAM.fat * by
    out.other += three ? more : all
  }
  return out
}
