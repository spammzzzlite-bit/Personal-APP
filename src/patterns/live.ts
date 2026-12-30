import { useSyncExternalStore } from 'react'
import { answer, NOTHING, type Answer, type Question, type Stretch } from './ask'
import type { RowId, Table } from './rows'

export interface State {
  q: Question
  /** What you type or point at, shown in the rows before it is asked. */
  tryout: Question | null
  /** What the squares show. Without a choice it is how the days were. */
  thing: RowId | null
  /** The squares have left their weeks and stand in piles. */
  sorted: boolean
  /** How many days ago the last week on the page is, in whole weeks. */
  back: number
  hovered: string | null
  /** The hand is among the dots, so what is said of the day stands there. */
  among: boolean
  pinned: string | null
  text: string
  /** Enter was pressed, and some of it couldn't be read. */
  stuck: boolean
  /** A line in your hand, and where the hand is. */
  hand: { x: number; y: number; big: string; small: string } | null
}
const START: State = { q: NOTHING, tryout: null, thing: null, sorted: false, back: 0, hovered: null, among: false, pinned: null, text: '', stuck: false, hand: null }

/**
 * What changes with every move of the hand. It is kept outside of React's own state, because App holds every page: like this a
 * line can be pulled over a year of days and only the squares and the words that follow it are drawn again.
 */
export class Live {
  state = START
  private listeners = new Set<() => void>()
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

/** Remembers the last few answers, so that the words and the squares don't both work it out. */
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
