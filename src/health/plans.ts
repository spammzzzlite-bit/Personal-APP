import { readLine } from '../daily/line'
import type { Todo } from '../data/format'
import { roleOf } from '../todos/words'
import { muscles, starters, type Muscle } from './muscles'

const bare = { supplements: [], usuals: [], meals: [], workouts: [], unit: 'kg' as const, usual: null, latest: 0, has: { steps: 0, water: 0 } }
const known = new Map<string, Muscle[] | null>()
/** What a plan for the gym says of the muscles: "Push day with Raj" is push. null when it only says gym. */
export function saidMuscles(text: string): Muscle[] | null {
  if (known.has(text)) return known.get(text)!
  const words = text.toLowerCase()
  const own = starters.filter((s) => new RegExp(`\\b${s.name.split(' ')[0].toLowerCase()}s?\\b`).test(words)).flatMap((s) => s.muscles)
  const read = own.length ? own : readLine(text.replace(/\bwith .*$/i, ''), bare).flatMap((p) => (p.is === 'gym' ? p.muscles : []))
  const all = read.length ? muscles.map((m) => m.id).filter((m) => read.includes(m)) : null
  if (known.size > 500) known.clear()
  known.set(text, all)
  return all
}
/** A workout can be the one that was planned. Legs are not the push day: that one stays open. */
export const goesWith = (list: readonly string[], plan: Muscle[] | null) => !plan || !list.length || list.some((m) => (plan as string[]).includes(m))

export interface Plan { todo: Todo; muscles: Muscle[] | null; time: string | null; rough: boolean; minutes: number | null }
/** What was planned for the gym on a day and didn't happen yet. `kept` has the ones that did. */
export function planOn(todos: Todo[], kept: ReadonlyMap<string, string>, date: string): Plan | null {
  const open = todos.filter((t) => t.kind === 'gym' && t.date === date && !t.done && !kept.has(t.id) && (roleOf(t) ?? 'plain') === 'plain')
  const [t] = open.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  return t ? { todo: t, muscles: saidMuscles(t.text), time: t.time, rough: !!t.rough, minutes: t.minutes ?? null } : null
}
