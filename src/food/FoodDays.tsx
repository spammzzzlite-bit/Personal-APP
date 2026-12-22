import { useMemo } from 'react'
import type { Stage } from '../layout'
import { addDays, daysBetween } from '../data/dates'
import { DayRow } from '../health/Days'
import { DAYS } from '../health/useDays'
import { gramsOf, macros, type Grams } from './meals'
import type { FoodState } from './useFood'

/** The same boards as in the gym. Each shows what the day held: longer is more, the colours are the jars'. */
export function FoodDays({ stage, food }: { stage: Stage; food: FoodState }) {
  const { today, day, back, meals, draft, pinned, burst } = food
  const held = useMemo(() => {
    const out = new Map<string, { names: string[]; grams: Grams; sum: number }>()
    for (const date of new Set(meals.map((m) => m.date))) {
      const list = meals.filter((m) => m.date === date)
      const grams = gramsOf(list.flatMap((m) => m.foods))
      out.set(date, { names: list.map((m) => m.name), grams, sum: grams.protein + grams.carbs + grams.fat })
    }
    return out
  }, [meals])
  const end = addDays(today, -back)
  const most = Math.max(1, ...Array.from({ length: DAYS }, (_, i) => held.get(addDays(end, -i))?.sum ?? 0))
  return (
    <DayRow
      stage={stage} today={today} back={back} here={draft?.kind === 'meal' ? draft.date : pinned ?? today} pinned={pinned}
      burst={burst && { key: burst.key, date: burst.meal.date }}
      setHovered={(date) => (!draft || !date) && food.setHovered(date)} setBack={food.setBack} choose={food.choose}
      board={(date) => {
        const had = held.get(date)
        return {
          tone: 'ate',
          done: !!had,
          later: daysBetween(date, day) < 0,
          names: had?.names.join(', ') ?? '',
          children: !!had && (
            <span className="had" style={{ width: `${26 + 64 * (had.sum / most)}%` }} aria-hidden="true">
              {macros.map(({ id }) => <i key={id} style={{ flexGrow: had.grams[id], background: `var(--${id})` }} />)}
            </span>
          ),
        }
      }}
    />
  )
}
