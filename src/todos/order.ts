import type { Todo } from '../data/format'

/*
 * What has no hour stands in one order: your own. Until you pull something, that is the order you wrote it in, so something new comes
 * after what is there. A place is a number on the same scale as that moment, and a daily task stands behind everything else.
 */
const LAST = 1e15
/** Where a to-do stands among those without an hour. */
export const rankOf = (t: Todo): number => t.order ?? Date.parse(t.created) + (t.routine ? LAST : 0)
export const inOrder = (a: Todo, b: Todo) => rankOf(a) - rankOf(b) || a.id.localeCompare(b.id)

/** Below this two places can't be told apart any more, and all of them get new ones. */
const LEAST = 0.01
const MINUTE = 60_000
/** Puts one at a place among the others: which of them get which number. Mostly that is only the one that was moved. */
export function movedTo(list: Todo[], id: string, to: number): { id: string; order: number }[] {
  const was = list.findIndex((t) => t.id === id)
  const rest = list.filter((t) => t.id !== id)
  const at = Math.max(0, Math.min(to, rest.length))
  if (was < 0 || at === was) return []
  const [before, after] = [rest[at - 1], rest[at]].map((t) => t && rankOf(t))
  if (before === undefined) return [{ id, order: after! - MINUTE }]
  if (after === undefined) return [{ id, order: before + 1 }]
  if (after - before > LEAST) return [{ id, order: (before + after) / 2 }]
  // Several were written in the same moment.
  const all = [...rest.slice(0, at), list[was], ...rest.slice(at)]
  const first = rankOf(rest[0])
  return all.flatMap((t, i) => (rankOf(t) === first + i ? [] : [{ id: t.id, order: first + i }]))
}
