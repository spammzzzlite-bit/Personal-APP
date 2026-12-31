import { addDays } from '../data/dates'
import { lists, type Saved } from '../data/format'
import type { DayNote, Dose, Meal, Setting, Sleep, Spend, Steps, Supplement, Todo, Water, Weight, Workout } from '../data/format'
import { dayIn } from '../todos/when'
import { slotOf } from '../food/slots'
import type { Said } from './facts'

/** One part of the day that isn't written down, and where it is written. */
export interface Blank {
  id: 'night' | 'weight' | 'water' | 'steps' | 'supplements' | 'meals' | 'gym' | 'did' | 'spent' | 'sky'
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

/** What you said there was none of today. */
export type None = 'weight' | 'water' | 'steps' | 'supplements' | 'breakfast' | 'lunch' | 'dinner' | 'gym' | 'spent' | 'did'
export const noneText: Record<None, string> = {
  weight: 'No weigh-in today.', water: 'No water today.', steps: 'Steps not counted today.', supplements: 'Nothing taken today.', breakfast: 'No breakfast today.', lunch: 'No lunch today.', dinner: 'No dinner today.', gym: 'No gym today.', spent: 'Nothing spent today.', did: 'Nothing else today.',
}
/** The same for a day that is over. */
export const noneOn = (what: None, date: string, today: string) => (date === today ? noneText[what] : noneText[what].replace('today', dayIn(date, today)))
/** It is kept as a choice, "2026-12-17 gym lunch; 2026-12-16 spent", and only counts for its day: nothing is made up in a log for it. */
export const NONE = 'none-today'
const nones = (settings: Setting[]) => (settings.find((s) => s.id === NONE)?.value ?? '').split(';').map((x) => x.trim().split(' ')).filter(([date]) => date)
export const nonesOn = (settings: Setting[], date: string) => nones(settings).find(([d]) => d === date)?.slice(1) ?? []
/** The choice with one more in it. The last three days are kept, as an evening can be finished the day after. */
export function withNone(settings: Setting[], date: string, what: string) {
  const days = [[date, ...new Set([...nonesOn(settings, date), what])], ...nones(settings).filter(([d]) => d !== date)].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 3).map((x) => x.join(' '))
  // A choice has at most 200 letters in the file.
  while (days.length > 1 && days.join('; ').length > 200) days.pop()
  return days.join('; ')
}

/** The meals of today that aren't there yet, of those you usually have. */
export function mealsLeft(meals: Meal[], today: string, none: string[] = []) {
  const from = addDays(today, -LOOK)
  const slotsOn = new Map<string, Set<string>>()
  for (const m of meals) if (m.date >= from && m.date <= today) slotsOn.set(m.date, (slotsOn.get(m.date) ?? new Set()).add(slotOf(m.time)))
  const had = slotsOn.get(today)
  return (['breakfast', 'lunch', 'dinner'] as const).filter((id) => !had?.has(id) && !none.includes(id) && [...slotsOn].filter(([date, s]) => date !== today && s.has(id)).length >= OFTEN)
}
/** What of today isn't there yet, of what you usually write down. What belongs to one part of the app stands together, and how it was comes last. */
export function blanksOf(kept: Kept, today: string, none: string[] = []): Blank[] {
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
  const missing = mealsLeft(kept.meals, today, none)
  if (missing.length === 3) out.push({ id: 'meals', words: 'what you ate' })
  else for (const id of missing) out.push({ id: 'meals', words: id })
  // Only on a day you planned it for, or usually go on.
  const planned = kept.todos.some((t) => t.date === today && t.kind === 'gym' && !t.done)
  if (!kept.workouts.some((w) => w.date === today) && (planned || [7, 14].some((n) => kept.workouts.some((w) => w.date === addDays(today, -n))))) out.push({ id: 'gym', words: 'what you trained' })
  // For whoever plans or writes down what he does at all.
  if (kept.todos.some((t) => (t.date >= from && t.date <= today) || (t.done && t.done.date >= from && t.done.date <= today))) out.push({ id: 'did', words: 'what else you did' })
  if (often(kept.spends)) out.push({ id: 'spent', words: 'what you spent' })
  if (open(kept.days)) out.push({ id: 'sky', words: 'how it was' })
  return out.filter((b) => !none.includes(b.id))
}

/** Nothing was ever written down here. A choice you made, like pounds, doesn't count. */
export const untouched = (of: Saved['health'] & { problem: string | null }) => !of.problem && lists.every((list) => list === 'settings' || !of[list].length)
export const listed = (all: string[], most = 3) => {
  const list = all.length > most ? [...all.slice(0, most - 1), `${all.length - most + 1} more`] : all
  return list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}
/** What is said once the questions are over. It follows what is still open, also when something is taken back. */
export function endOf(blanks: Blank[], still = 'Still open'): Said {
  const left = [...new Set(blanks.map((b) => b.words))]
  return left.length ? { big: 'That’s it for now', line: `${still}: ${listed(left, 9)}.` } : { big: 'That’s the day', line: 'All of it is written down.' }
}
