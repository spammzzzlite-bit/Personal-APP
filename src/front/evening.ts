import { addDays } from '../data/dates'
import { lists, type Saved } from '../data/format'
import type { DayNote, Dose, Meal, Sleep, Spend, Steps, Supplement, Todo, Water, Weight, Workout } from '../data/format'
import { slotOf } from '../food/slots'

/** One part of the day that isn't written down, and where it is written. */
export interface Blank {
  id: 'night' | 'weight' | 'water' | 'steps' | 'supplements' | 'meals' | 'gym' | 'spent' | 'sky'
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
  weights: Weight[]
  workouts: Workout[]
  spends: Spend[]
  todos: Todo[]
}
/** How far back something counts as something you write down. What you never did, or gave up, isn't asked. */
const LOOK = 14
/** A meal at this time of day is usual if there was one on this many of those days. */
const OFTEN = 4

/** The meals of today that aren't there yet, of those you usually have. */
export function mealsLeft(meals: Meal[], today: string) {
  const from = addDays(today, -LOOK)
  const slotsOn = new Map<string, Set<string>>()
  for (const m of meals) if (m.date >= from && m.date <= today) slotsOn.set(m.date, (slotsOn.get(m.date) ?? new Set()).add(slotOf(m.time)))
  const had = slotsOn.get(today)
  return (['breakfast', 'lunch', 'dinner'] as const).filter((id) => !had?.has(id) && [...slotsOn].filter(([date, s]) => date !== today && s.has(id)).length >= OFTEN)
}
/** What of today isn't there yet, of what you usually write down. What belongs to one part of the app stands together, and how it was comes last. */
export function blanksOf(kept: Kept, today: string): Blank[] {
  const from = addDays(today, -LOOK)
  const recent = (date: string) => date >= from && date < today
  const open = <T extends { date: string }>(list: T[]) => list.some((x) => recent(x.date)) && !list.some((x) => x.date === today)
  const out: Blank[] = []
  /** Something you do on many days, but not on all. */
  const often = <T extends { date: string }>(list: T[]) => new Set(list.filter((x) => recent(x.date)).map((x) => x.date)).size >= OFTEN && !list.some((x) => x.date === today)
  if (open(kept.sleeps)) out.push({ id: 'night', words: 'your night' })
  if (often(kept.weights)) out.push({ id: 'weight', words: 'your weight' })
  if (open(kept.water)) out.push({ id: 'water', words: 'water' })
  if (open(kept.steps)) out.push({ id: 'steps', words: 'steps' })
  if (kept.supplements.length && open(kept.doses)) out.push({ id: 'supplements', words: 'what you took' })
  const missing = mealsLeft(kept.meals, today)
  if (missing.length === 3) out.push({ id: 'meals', words: 'what you ate' })
  else for (const id of missing) out.push({ id: 'meals', words: id })
  // Only on a day you planned it for, or usually go on.
  const planned = kept.todos.some((t) => t.date === today && t.kind === 'gym' && !t.done)
  if (!kept.workouts.some((w) => w.date === today) && (planned || [7, 14].some((n) => kept.workouts.some((w) => w.date === addDays(today, -n))))) out.push({ id: 'gym', words: 'what you trained' })
  if (often(kept.spends)) out.push({ id: 'spent', words: 'what you spent' })
  if (open(kept.days)) out.push({ id: 'sky', words: 'how it was' })
  return out
}

/** Nothing was ever written down here. A choice you made, like pounds, doesn't count. */
export const untouched = (of: Saved['health'] & { problem: string | null }) => !of.problem && lists.every((list) => list === 'settings' || !of[list].length)
export const listed = (all: string[], most = 3) => {
  const list = all.length > most ? [...all.slice(0, most - 1), `${all.length - most + 1} more`] : all
  return list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}
