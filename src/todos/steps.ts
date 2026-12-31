import { MOST_STEPS, type Todo, type TodoStep } from '../data/format'

/** "outline, graphs, conclusion" are three steps, one on a line as well. A number or a dash in front is only how lists are written. */
export function readSteps(text: string): TodoStep[] {
  const parts = text.split(/\s*(?:[\n;]|,(?!\d)|->|→|\bthen\b)\s*/i)
  return parts.map((p) => p.replace(/^\s*(?:\d{1,2}[.)]|[-*•])\s+/, '').replace(/^and\s+/i, '').trim().slice(0, 200)).filter((p) => /[\p{L}\p{N}]/u.test(p)).map((p) => ({ text: p.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), done: false }))
}
/** So long is a first step: only to begin. */
export const FIRST = 15
/** Adds steps behind the ones there are, as many as there is room for. */
export const withSteps = (t: Todo, more: TodoStep[]): TodoStep[] => [...(t.steps ?? []), ...more].slice(0, MOST_STEPS)

/** The next open step. `last` when it is the only one left. */
export function stepOf(t: Pick<Todo, 'steps'>): { step: TodoStep; at: number; last: boolean } | null {
  const all = t.steps ?? []
  const at = all.findIndex((s) => !s.done)
  return at < 0 ? null : { step: all[at], at, last: all.filter((s) => !s.done).length === 1 }
}
/** It had steps, and all of them are done. */
export const allDone = (t: Pick<Todo, 'steps'>) => !!t.steps?.length && t.steps.every((s) => s.done)
/** "2 of 5" */
export const howFar = (t: Pick<Todo, 'steps'>) => (t.steps?.length ? `${t.steps.filter((s) => s.done).length} of ${t.steps.length} steps` : '')
