import type { Store } from '../data/store'
import { step, type Step } from '../health/useUndo'
import { minutesOf, timeOf } from '../health/workouts'
import { dayIn } from '../todos/when'
import type { Laid } from './lay'
import { musclesIn } from './pieces'

/** What a line that was laid out saves: each as a to-do, or as the workout it was. */
export function stepsOf(laid: Laid, store: Store, today: string): Step[] {
  const now = new Date().toISOString()
  return [...laid.strokes.map((d) => {
    const { date, text, kind, minutes } = d
    const base = { id: crypto.randomUUID(), date, minutes, ...(d.rough ? { rough: true } : {}), created: now, changed: now }
    const list = (d.past && kind === 'gym' && musclesIn(text, store, today)) || null
    if (list) return step('workouts', null, { ...base, start: d.time, muscles: list })
    return step('todos', null, { ...base, time: d.time, text, kind, done: d.past ? { date, time: timeOf(minutesOf(d.time) + minutes) } : null })
  }), ...laid.loose.map(({ date, text, kind, past }) => step('todos', null, { id: crypto.randomUUID(), date, time: null, text, kind, done: past ? { date, time: '12:00' } : null, created: now, changed: now }))]
}
/** What was done with them, and how it is taken back. */
export const saidOf = (laid: Laid, today: string) => {
  const all = [...laid.strokes, ...laid.loose]
  return [`${all.length} things ${all.every((d) => d.past) ? 'written down' : 'added'}, ${dayIn(laid.date, today)}.`, `${all.length} taken back.`] as const
}
