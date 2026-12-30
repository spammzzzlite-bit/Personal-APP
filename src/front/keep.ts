import type { FoodState } from '../food/useFood'

type Keeps = (name: string, time: string, date: string) => void
/** A meal nobody knows the numbers of, kept with its words alone. Food says how such a one is stored; until it does, it is one food of zero with every number open to a guess. */
export function keepMeal(food: FoodState, name: string, time: string, date: string) {
  const own = (food as FoodState & { keepWithoutNumbers?: Keeps }).keepWithoutNumbers
  if (own) return own(name, time, date)
  const title = name.replace(/^./, (c) => c.toUpperCase()).slice(0, 200)
  food.logAgain({ key: '', name: title, foods: [{ name: title, amount: 'numbers later', protein: 0, carbs: 0, fat: 0, estimated: ['protein', 'carbs', 'fat', 'calories'], drawing: 'other' }], time } as Parameters<FoodState['logAgain']>[0], { date, at: time })
}
