import type { Meal } from '../data/format'
import { gramsOf, macros, mealsOn } from './meals'

const [W, H, R, ACROSS] = [104, 236, 9.4, 5]
/** The day in three small jars beside you on the hill. A click opens Food. */
export function HillJars({ meals, today, drops, onOpen }: { meals: Meal[]; today: string; drops: number[]; onOpen?: () => void }) {
  const grams = gramsOf(mealsOn(meals, today).flatMap((m) => m.foods))
  const fits = ACROSS * 12
  // One bead is five grams, or more on a big day.
  const each = Math.max(5, ...macros.map((m) => grams[m.id] / fits))
  return (
    <g className="hill-jars" onClick={onOpen && ((e) => { e.stopPropagation(); onOpen() })}>
      {macros.map(({ id }, j) => (
        <g key={id} transform={`translate(${250 + j * 132} ${drops[j]})`}>
          <path d={`M-14 ${-H}H0V-18Q0 0 18 0H${W - 18}Q${W} 0 ${W} -18V${-H}H${W + 14}`} fill="var(--jar)" stroke="var(--ink)" strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" />
          {Array.from({ length: Math.min(fits, Math.ceil(grams[id] / each)) }, (_, i) => {
            const row = Math.floor(i / ACROSS)
            return <circle key={i} cx={13 + R / 2 + (i % ACROSS) * 18 + (row % 2 ? 4 : 0)} cy={-17 - row * 17.4} r={R} fill={`var(--${id})`} />
          })}
        </g>
      ))}
    </g>
  )
}
