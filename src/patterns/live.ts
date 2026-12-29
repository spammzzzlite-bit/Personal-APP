import { useSyncExternalStore } from 'react'
import { answer, NOTHING, type Answer, type Question, type Stretch } from './ask'
import { rowIds, type RowId, type Table } from './rows'

export const spans = [{ id: '28', name: '4 weeks', days: 28 }, { id: '91', name: '3 months', days: 91 }, { id: '365', name: 'Year', days: 365 }] as const
export type SpanId = (typeof spans)[number]['id']
export const daysOf = (id: SpanId) => spans.find((s) => s.id === id)!.days

export interface State {
  q: Question
  /** What you type or point at, shown in the rows before it is asked. */
  tryout: Question | null
  /** The row you wondered about: "sleep vs spending" is answered for that one first. */
  look: RowId | null
  span: SpanId
  /** How many days ago the last column is. */
  back: number
  hovered: string | null
  pinned: string | null
  text: string
  /** Enter was pressed, and some of it couldn't be read. */
  stuck: boolean
  /** The row whose name you are on; `held` once you clicked it. */
  about: { row: RowId; held: boolean } | null
  /** The row you point at in the words on the left. */
  near: RowId | null
  /** A line in your hand, and where the hand is. */
  hand: { x: number; y: number; big: string; small: string } | null
  /** A name in your hand: the order as it would be. */
  order: string[] | null
}
const START: State = { q: NOTHING, tryout: null, look: null, span: '28', back: 0, hovered: null, pinned: null, text: '', stuck: false, about: null, near: null, hand: null, order: null }

/**
 * What changes with every move of the hand. It is kept outside of React's own state, because App holds every page: like this a
 * line can be pulled over a year of days and only the rows and the words that follow it are drawn again.
 */
export class Live {
  state = START
  /** The click that is on its way closed a small box. It does nothing else. */
  closing = false
  private listeners = new Set<() => void>()
  close() {
    this.set({ about: null })
    this.closing = true
    window.addEventListener('pointerup', () => setTimeout(() => (this.closing = false)), { once: true })
  }
  set(next: Partial<State>) {
    if (Object.entries(next).every(([k, v]) => Object.is(this.state[k as keyof State], v))) return
    this.state = { ...this.state, ...next }
    this.listeners.forEach((f) => f())
  }
  subscribe = (f: () => void) => {
    this.listeners.add(f)
    return () => { this.listeners.delete(f) }
  }
}
/** One part of it. The part has to stay the same object as long as it is the same. */
export const useLive = <T,>(live: Live, part: (s: State) => T): T => useSyncExternalStore(live.subscribe, () => part(live.state), () => part(live.state))

/** The columns: as many days as were chosen, or as there are, and never fewer than four weeks. Days before the first one stay empty. */
export function stretchOf(t: Table, span: SpanId, back: number): Stretch {
  const n = Math.max(28, Math.min(daysOf(span), t.n))
  return { from: t.n - back - n, n }
}

/** The order of the rows, kept as one line in the settings: "sleep steps -water" has water put away. */
export function readOrder(saved: string | undefined): { shown: RowId[]; away: RowId[] } {
  const said = (saved ?? '').split(' ').filter((x) => rowIds.includes(x.replace(/^-/, '') as RowId))
  const away = said.filter((x) => x[0] === '-').map((x) => x.slice(1) as RowId)
  const shown = said.filter((x) => x[0] !== '-') as RowId[]
  // One that came later stands after the one it stands after by itself.
  for (const [i, id] of rowIds.entries()) if (!shown.includes(id) && !away.includes(id)) shown.splice(shown.indexOf(rowIds.slice(0, i).reverse().find((x) => shown.includes(x))!) + 1, 0, id)
  return { shown, away }
}
export const writeOrder = (shown: readonly RowId[], away: readonly RowId[]) => [...shown, ...away.map((x) => `-${x}`)].join(' ')

/** Remembers the last few answers, so that the words and the rows don't both work it out. */
export function answers() {
  let known: { t: Table; q: Question; from: number; n: number; look: readonly RowId[]; a: Answer }[] = []
  return (t: Table, q: Question, over: Stretch, look: readonly RowId[]): Answer => {
    const had = known.find((k) => k.t === t && k.q === q && k.from === over.from && k.n === over.n && k.look === look)
    if (had) return had.a
    const a = answer(t, q, over, look)
    known = [{ t, q, from: over.from, n: over.n, look, a }, ...known.filter((k) => k.t === t)].slice(0, 12)
    return a
  }
}
