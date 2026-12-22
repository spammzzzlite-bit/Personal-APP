import { useCallback, useMemo } from 'react'
import { LIMITS, type Unit, type Weight } from '../data/format'
import { daysBetween } from '../data/dates'
import { setChoice, useStore } from '../data/store'
import { logged, noteAbout } from '../health/notes'
import { useToday } from '../health/useDays'
import { useDaily, type Kind } from '../health/useDaily'
import { byDate, convert, reached, spotsOf, targetOn, tenth, trendNow, valueIn, weightText } from './trend'

/** Reads "72.4", "72,4" or "72.4 kg". */
export function readWeight(text: string, unit: Unit): number | null {
  const found = text.replace(',', '.').match(/^\s*(\d{1,3}(?:\.\d*)?)\s*(kg|lbs?)?\s*$/i)
  if (!found) return null
  const said = found[2]?.toLowerCase()
  const value = tenth(convert(Number(found[1]), said ? (said === 'kg' ? 'kg' : 'lb') : unit, unit))
  const [least, most] = LIMITS.weight[unit]
  return value >= least && value <= most ? value : null
}
/** Days without a weigh-in after which the main page asks. */
export const QUIET = 3

/** Everything Weight remembers while you use it. */
export function useWeight() {
  const store = useStore()
  const { weights, targets, settings } = store
  const today = useToday()
  const unit: Unit = settings.find((s) => s.id === 'unit')?.value === 'lb' ? 'lb' : 'kg'

  const kind = useMemo<Kind<Weight>>(
    () => ({
      list: 'weights',
      what: 'weight',
      read: (text) => readWeight(text, unit),
      readTarget: (text) => readWeight(text, unit),
      write: (w) => weightText(valueIn(w, unit)),
      say: (w) => `${weightText(valueIn(w, unit))} ${unit}`,
      make: (value, time) => ({ value, unit, time }),
      target: (_, items) => {
        const now = trendNow(spotsOf(items, unit))
        return { unit, ...(now === null ? {} : { from: tenth(now) }) }
      },
      after: (before, items, item) => {
        const target = targetOn(targets, 'weight', today)
        const words = logged(noteAbout({ ...store, weights: items }, 'weights', today))
        if (!target || item.date !== today) return { words }
        const [was, now] = [before, items].map((list) => trendNow(spotsOf(list, unit)))
        const there = (x: number | null) => x !== null && reached(x, target, unit)
        // The line has to get there, so it takes more than one light morning.
        if (there(now) && !there(was)) return { big: true, words: 'You’re at your target.' }
        const touched = (list: Weight[]) => list.some((w) => w.date >= target.date && there(valueIn(w, unit)))
        if (touched([item]) && !touched(before)) return { words: 'Logged. You touched your target.' }
        return { words }
      },
    }),
    [unit, store, targets, today],
  )
  const daily = useDaily(kind)
  const { draft, adjust } = daily

  const spots = useMemo(() => spotsOf(weights, unit), [weights, unit])
  const setUnit = useCallback(
    (to: Unit) => {
      // What is in the box is the same weight in the other unit.
      const now = draft ? readWeight(draft.text, unit) : null
      if (now !== null) adjust({ text: weightText(convert(now, unit, to)) })
      setChoice('unit', to)
    },
    [draft, unit, adjust],
  )

  const last = useMemo(() => [...weights].sort(byDate).at(-1) ?? null, [weights])
  const since = last ? daysBetween(last.date, today) : 0
  /** Days since the last weigh-in, once the main page may ask. Never before the first one. */
  const asking = last && since >= QUIET && settings.find((s) => s.id === 'weigh-later')?.value !== today ? since : null
  const later = useCallback(() => setChoice('weigh-later', today), [today])

  return useMemo(() => ({ ...daily, unit, setUnit, spots, last, asking, later }), [daily, unit, setUnit, spots, last, asking, later])
}
export type WeightState = ReturnType<typeof useWeight>
