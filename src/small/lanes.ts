import { ENOUGH, FITS, type Answer, type Question } from '../patterns/ask'
import { WORDS } from '../patterns/drawing'
import type { Lane, Places } from '../patterns/places'
import type { RowId, Table } from '../patterns/rows'
import { findingText, moreOrLess, silence, wonderedText } from '../patterns/say'

/* Where the rows of Patterns stand in a narrow window, and what is said over them. The questions and the answers are its own. */

/** One row, and the dates under the one you pull in. */
export const [SLIM, DATES] = [40, 44]
/** What is between two rows, and between the words of the tall one and the knob at its top. */
export const [AIR, KNOB] = [12, 8]

/**
 * The row you pull in stands first and tall, the dates right under it, and all the others below over the same days. The words
 * of each stand above it, so that the days have the whole width. `titles` is how high the heading over a row is, where a group begins.
 */
export function narrowPlaces(width: number, tall: number, picked: boolean, ids: readonly RowId[], titles: ReadonlyMap<RowId, number>): Places {
  let y = 0
  const lanes = ids.map((id, i): Lane => {
    const mine = picked && !i
    const dates = i === (picked ? 1 : 0)
    const head = WORDS + (dates ? DATES : mine ? KNOB : AIR) + (titles.get(id) ?? 0)
    const lane = { top: y + head, high: mine ? tall : SLIM, head }
    y = lane.top + lane.high
    return lane
  })
  return { left: 0, lane: 0, right: width, wide: width, base: y, top: 0, lanes, strip: 0, foot: 2 }
}

/** What is clearly different comes first, the clearest at the top. The rest stays in your order, and the row you pull in is not among them. */
export const inOrder = (look: readonly RowId[], clear: readonly RowId[], picked: string) => {
  const rest = look.filter((id) => id !== picked)
  return { clear: clear.filter((id) => rest.includes(id)), rest: rest.filter((id) => !clear.includes(id)) }
}

export interface Short { what: string; lit: string; others: string }
/** The answer in two lines: what differs most clearly, with both numbers, or why there is nothing to say. Never why it is so. */
export function inShort(a: Answer, q: Question, t: Table, look: RowId | null = null): { clear: Short[]; none: string | null } {
  // What you wondered about is answered in any case.
  const wondered = look && a.lit >= ENOUGH && a.others >= ENOUGH ? a.rows.get(look) : undefined
  const none = wondered ? null : silence(a, q)
  return { none, clear: none ? [] : [...(wondered ? [wondered] : []), ...a.clear.filter((c) => c !== wondered)].slice(0, 2).map((c) => { if (c === wondered) return wonderedText(c, a, t); const { lit, others } = findingText(c, t); return { what: moreOrLess(c), lit, others } }) }
}

/** The lit days that stand next to each other, as [first column, how many]. */
export function runsOf(state: ArrayLike<number>): [number, number][] {
  const out: [number, number][] = []
  for (let c = 0; c < state.length; c++) {
    if (state[c] !== FITS) continue
    const last = out.at(-1)
    if (last && last[0] + last[1] === c) last[1]++
    else out.push([c, 1])
  }
  return out
}
