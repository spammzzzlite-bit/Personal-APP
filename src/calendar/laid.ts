import type { Store } from '../data/store'
import { step, type Step } from '../health/useUndo'
import { clockText, minutesOf, timeOf } from '../health/workouts'
import { dayIn, type Draft } from '../todos/when'
import { endOf } from '../todos/words'
import { allOf, type Laid } from './lay'
import { musclesIn } from './pieces'
import { daysText, join } from './say'
import { fromKey } from '../data/dates'

/** What a line that was laid out saves: each as a to-do, or as the workout it was. */
export function stepsOf(laid: Laid, store: Store, today: string): Step[] {
  const now = new Date().toISOString()
  return [...laid.strokes.map((d) => {
    const { date, text, kind, role, minutes } = d
    const base = { id: crypto.randomUUID(), date, minutes, ...(d.rough ? { rough: true } : {}), created: now, changed: now }
    const list = (d.past && kind === 'gym' && musclesIn(text, store, today)) || null
    if (list) return step('workouts', null, { ...base, start: d.time, muscles: list })
    return step('todos', null, { ...base, time: d.time, text, kind, ...(role ? { role } : {}), done: d.past ? { date, time: timeOf(minutesOf(d.time) + minutes) } : null })
  }), ...laid.loose.map(({ date, text, kind, role, past }) => step('todos', null, { id: crypto.randomUUID(), date, time: null, text, kind, ...(role ? { role } : {}), done: past ? { date, time: '12:00' } : null, created: now, changed: now })), ...laid.kept.flatMap((d) => stepsFor(d, today))]
}
/** One thing as it was read, as it is saved: on each of its days, or as a daily task. */
export function stepsFor({ said: _, part: _part, every, dates, past, date, ...rest }: Draft, today: string): Step[] {
  const now = new Date().toISOString()
  if (every) return [step('routines', null, { id: crypto.randomUUID(), from: date < today ? date : today, until: null, off: [], ...(rest.minutes ? { minutes: rest.minutes } : {}), text: rest.text, kind: rest.kind, time: rest.time, days: every, created: now, changed: now })]
  return (dates ?? [date]).map((d) => step('todos', null, { id: crypto.randomUUID(), ...rest, date: d, done: past ? { date: d, time: rest.time ? timeOf(endOf(rest)) : '12:00' } : null, created: now, changed: now }))
}
const cut = (t: string, most: number) => (t.length > most ? `${t.slice(0, most - 1).trimEnd()}…` : t)
/** When one of them is, in a line with others: "6:00 PM", "tomorrow, 6:00 PM", "Mon, Dec 21, any time". */
export function atOf(d: { date: string; time?: string | null; rough?: boolean; dates?: string[]; every?: number[] }, today: string): string {
  if (d.every || d.dates) return [d.every ? daysText(d.every) : join(d.dates!.map((x) => (x === today ? 'today' : fromKey(x).toLocaleDateString(undefined, { weekday: 'short' })))), d.time && clockText(d.time)].filter(Boolean).join(', ')
  const day = d.date === today ? '' : dayIn(d.date, today)
  return [day, d.time ? `${d.rough ? '~' : ''}${clockText(d.time)}` : day ? '' : 'any time'].filter(Boolean).join(', ')
}
/** What was done with them, each by its name, and how it is taken back. */
export const saidOf = (laid: Laid, today: string) => {
  const all = allOf(laid)
  const names = (of: typeof all) => join(of.slice(0, of.length > 4 ? 3 : 4).map((d) => `${cut(d.text, 34)}${d.every || d.dates ? ` ${atOf({ ...d, time: null }, today)}` : d.date === today ? '' : ` ${dayIn(d.date, today)}`}`).concat(of.length > 4 ? [`${of.length - 3} more`] : []))
  const [was, next] = [all.filter((d) => d.past), all.filter((d) => !d.past)]
  return [[was.length && `Done: ${names(was)}.`, next.length && `${was.length ? 'To do' : 'Added'}: ${names(next)}.`].filter(Boolean).join(' '), all.length > 1 ? `${all.length} taken back.` : `${all[0].text} taken back.`] as const
}
