import { addDays } from '../data/dates'
import type { DayNote, Dose, Meal, Sleep, Steps, Supplement, Water } from '../data/format'
import { slotOf } from '../food/slots'

/** One part of the day that isn't written down, and where it is written. */
export interface Blank {
  id: 'night' | 'meals' | 'water' | 'steps' | 'supplements' | 'sky'
  words: string
}
interface Kept {
  meals: Meal[]
  sleeps: Sleep[]
  water: Water[]
  steps: Steps[]
  supplements: Supplement[]
  doses: Dose[]
  days: DayNote[]
}
/** How far back something counts as something you write down. What you never did, or gave up, isn't asked. */
const LOOK = 14
/** A meal at this time of day is usual if there was one on this many of those days. */
const OFTEN = 4

/** What of today isn't there yet, of what you usually write down. In the order of the day. */
export function blanksOf(kept: Kept, today: string): Blank[] {
  const from = addDays(today, -LOOK)
  const recent = (date: string) => date >= from && date < today
  const open = <T extends { date: string }>(list: T[]) => list.some((x) => recent(x.date)) && !list.some((x) => x.date === today)
  const out: Blank[] = []
  if (open(kept.sleeps)) out.push({ id: 'night', words: 'your night' })
  const slotsOn = new Map<string, Set<string>>()
  for (const m of kept.meals) if (recent(m.date) || m.date === today) slotsOn.set(m.date, (slotsOn.get(m.date) ?? new Set()).add(slotOf(m.time)))
  const had = slotsOn.get(today)
  const missing = (['breakfast', 'lunch', 'dinner'] as const).filter((id) => !had?.has(id) && [...slotsOn].filter(([date, s]) => date !== today && s.has(id)).length >= OFTEN)
  if (missing.length === 3) out.push({ id: 'meals', words: 'what you ate' })
  else for (const id of missing) out.push({ id: 'meals', words: id })
  if (open(kept.water)) out.push({ id: 'water', words: 'water' })
  if (open(kept.steps)) out.push({ id: 'steps', words: 'steps' })
  if (kept.supplements.length && open(kept.doses)) out.push({ id: 'supplements', words: 'what you took' })
  if (open(kept.days)) out.push({ id: 'sky', words: 'how it was' })
  return out
}
