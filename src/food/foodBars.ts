import { useMemo } from 'react'
import { daysBetween } from '../data/dates'
import type { Food } from '../data/format'
import type { BarsProps } from '../health/Bars'
import type { Stage } from '../layout'
import { aboutTime } from '../health/workouts'
import { splitOf } from './energy'
import { eaten, gramsOf, sumGrams, isBlank, isGuess, isOpen, kcalOf, kcalText, NONE_YET, partText, withoutText } from './meals'
import { changed, PORTION, type FoodState, type Lens } from './useFood'

const LEAST: Record<Lens, number> = { calories: 1800, protein: 80, carbs: 240, fat: 70 }
const amount = (foods: Food[], lens: Lens) => (lens === 'calories' ? kcalOf(foods) : gramsOf(foods)[lens])
export const amountOf = (foods: Food[], lens: Lens) => (isBlank(foods) ? NONE_YET : lens === 'calories' ? kcalText(foods) : `${isGuess(foods, lens) ? '~' : ''}${sumGrams(gramsOf(foods)[lens])} g ${lens}`)

/** What the 28 bars are in Food: the calories of each day, in the colours of where they come from, or just its protein, carbs or fat. */
export function useFoodBars(stage: Stage, food: FoodState): BarsProps {
  const { meals, shown, draft, day, today, pinned, back, burst, lens, pulling } = food
  const first = useMemo(() => meals.reduce((most, m) => Math.max(most, daysBetween(m.date, today)), 0), [meals, today])
  const open = draft?.of?.id
  const byDate = useMemo(() => {
    const out = new Map<string, Food[]>()
    for (const m of meals) if (m.id !== open) out.set(m.date, [...(out.get(m.date) ?? []), ...m.foods])
    return out
  }, [meals, open])
  /** The meal that is open, as if you had had it once. */
  const once = draft && draft.items.map((i) => i.food)
  const whole = once && draft.items.map(eaten)
  const unit = once ? amount(once, lens) : 0
  return {
    stage, today, back, day, pinned, burst, floor: LEAST[lens], slim: true, label: 'What you ate in the last 28 days',
    bar: (date) => {
      const foods = (pulling && date === day ? shown.flatMap((m) => m.foods) : byDate.get(date)) ?? []
      const split = splitOf(foods)
      const all = split.protein + split.carbs + split.fat || 1
      return {
        value: amount(foods, lens),
        parts: lens === 'calories' ? [split.fat / all, (split.fat + split.carbs) / all] : lens === 'protein' ? [0, 0] : lens === 'carbs' ? [0, 1] : [1, 1],
        words: foods.length ? [amountOf(foods, lens), withoutText(foods)].filter(Boolean).join(', ') : '',
        open: isOpen(foods),
      }
    },
    pulled: draft && whole?.length && unit ? {
      date: draft.date, value: amount(whole, lens), step: unit / 4, least: unit * PORTION.least, most: unit * PORTION.most,
      words: `${aboutTime(draft.time, draft.rough)}, ${amountOf(whole, lens)}${draft.items.every((i) => i.times === draft.items[0].times) && draft.items[0].times !== 1 ? `, ${partText(draft.items[0].times)} × of it` : ''}`,
      onPull: (value) => food.helping(value / unit),
    } : null,
    line: lens === 'calories' || lens === 'protein' ? {
      on: (date) => food.aimOn(lens, date), step: lens === 'calories' ? 50 : 5, least: lens === 'calories' ? 500 : 10, most: lens === 'calories' ? 8000 : 400,
      words: (value) => `Target ${value.toLocaleString()} ${lens === 'calories' ? 'kcal' : 'g'}`, onPull: (value, done) => food.aim(lens, value, done),
    } : null,
    onHover: (date) => (!draft || !date) && food.setHovered(date),
    onChoose: food.choose,
    onRun: (date) => (draft && changed(draft) ? food.choose(date) : food.look(date)),
    onBack: (to) => food.setBack((b) => Math.min(to(b), Math.max(b, first))),
  }
}
