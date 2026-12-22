import { useMemo } from 'react'
import { LIMITS, type Steps } from '../data/format'
import { addDays } from '../data/dates'
import { remove, save, useStore } from '../data/store'
import { flagsIn, flagUp, FULL_WEEK, logged, noteAbout } from '../health/notes'
import { useDaily, type Kind } from '../health/useDaily'
import { useToday } from '../health/useDays'
import { newPiece } from '../wall/pieces'
import { targetOn } from '../weight/trend'
import { journey } from './walks'

/** Reads "6200", "6,200", "6.2k", and "+1500" on top of what is there. */
export function readSteps(text: string, now: number): number | null {
  const found = text.trim().match(/^(\+)?\s*(\d[\d.,\s]*)(k)?$/i)
  if (!found) return null
  const [, plus, digits, k] = found
  const count = Math.round(k ? Number(digits.replace(',', '.')) * 1000 : Number(digits.replace(/[.,\s]/g, '')))
  const sum = count + (plus ? now : 0)
  return Number.isFinite(sum) && sum >= 0 && sum <= LIMITS.steps ? sum : null
}
/** Offered until you set your own. */
export const OFFER = 7000

/** Everything Steps remembers while you use it. */
export function useSteps() {
  const store = useStore()
  const { targets, wall } = store
  const today = useToday()
  const kind = useMemo<Kind<Steps>>(
    () => ({
      list: 'steps',
      what: 'steps',
      read: (text, now) => readSteps(text, now?.count ?? 0),
      readTarget: (text) => readSteps(text, 0) || null,
      write: (s) => String(s.count),
      say: (s) => `${s.count.toLocaleString()} steps`,
      make: (count) => ({ count }),
      target: () => ({}),
      after: (before, items, item) => {
        // A long walk that is finished sends a postcard to the wall.
        const had = journey(before).done.length
        const cards = journey(items).done.slice(had).filter((w) => !wall.some((p) => p.card === w.id))
        const made = cards.reduce<typeof wall>((list, w) => [...list, newPiece({ kind: 'postcard', text: w.name, card: w.id }, [...wall, ...list])], [])
        made.forEach((p) => save('wall', p))
        const back = made.length ? () => made.forEach((p) => remove('wall', p.id)) : undefined

        const was = before.find((s) => s.date === item.date)
        const up = flagUp(item, targets) && !(was && flagUp(was, targets))
        const flags = (list: Steps[]) => flagsIn({ steps: list, targets }, today)
        const whole = up && item.date > addDays(today, -7) && flags(items) === FULL_WEEK && flags(before) < FULL_WEEK
        const card = made.length ? ` ${cards.at(-1)!.name}, walked end to end. The postcard is on your wall.` : ''
        if (whole) return { big: true, back, words: `Flag up. That’s ${FULL_WEEK} in 7 days, a full week.${card}` }
        if (up) return { big: true, back, words: `The flag is up.${card}` }
        if (card) return { big: true, back, words: card.trim() }
        return { back, words: logged(noteAbout({ ...store, steps: items }, 'steps', today)) }
      },
    }),
    [store, targets, wall, today],
  )
  const daily = useDaily(kind)
  const goal = daily.target?.value ?? OFFER
  const trip = useMemo(() => journey(store.steps), [store.steps])
  const todayTarget = targetOn(targets, 'steps', today)
  return useMemo(() => ({ ...daily, goal, trip, todayTarget }), [daily, goal, trip, todayTarget])
}
export type StepsState = ReturnType<typeof useSteps>
