import { useMemo } from 'react'
import { addDays } from '../data/dates'
import type { BarsProps } from '../health/Bars'
import { DAYS } from '../health/useDays'
import type { Stage } from '../layout'
import { useHolding } from './hand'
import { cutAt, sumOf } from './sums'
import { ownSum, type Money } from './useMoney'

/** What the 28 bars are in Money: your own part of what each day cost, without what is lifted out. */
export function useMoneyBars(stage: Stage, it: Money): BarsProps {
  const { days, today, back, gone, text } = it
  const lit = useHolding() ? null : it.lit
  /** One rent would press all other days flat. A bar far above the rest is cut, and drawn as cut; its note says all of it. */
  const cut = useMemo(() => cutAt(Array.from({ length: DAYS }, (_, i) => ownSum(days.get(addDays(today, -back - i)) ?? [], gone))), [days, today, back, gone])
  return {
    stage, today, back, day: it.day, pinned: it.pinned, burst: it.burst, floor: 1, label: 'What you spent in the last 28 days',
    bar: (date) => {
      const list = (days.get(date) ?? []).filter((t) => !gone.has(t.id))
      const sum = sumOf(list)
      const over = cut !== null && sum > cut
      const strong = lit ? sumOf(list.filter((t) => lit.has(t.id))) : sum
      return {
        value: over ? cut : sum, words: sum ? text(sum) : '',
        ...(lit && !strong ? { tone: over ? 'c4 cut' : 'c4' } : lit && strong < sum ? { parts: [strong / sum, 1] as [number, number] } : { tone: over ? 'c0 cut' : 'c0' }),
      }
    },
    pulled: null, line: null,
    onHover: it.setHovered,
    onChoose: it.choose,
    onRun: (date) => { if (date <= today && date !== it.pinned) it.look(date) },
    onBack: (to) => it.setBack((b) => Math.min(to(b), Math.max(b, it.far))),
  }
}
