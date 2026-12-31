import { useSyncExternalStore } from 'react'

export type Side = 'maybe' | 'must'
export interface State {
  /** What is typed: what doesn't fit it steps out of the drawer. */
  text: string
  /** The one your hand is on, and the one that is out. */
  at: string | null
  out: string | null
  /** It came out by chance. */
  pulled: boolean
  /** You went to it with the keys, so M is about it. Never because the pointer rests there. */
  keyed: boolean
  /** The site you point at in the words: what is from there comes up a little. */
  site: string | null
  /** In a small window only one side is there. */
  side: Side
  /** What was just kept, said on whichever page you are. */
  kept: { id: string; says: string; key: number; /** It was put on the other side since. */ moved?: boolean; /** One paste that became several things, and the one it was. */ apart?: { names: string; of: string } } | null
  /** The side something is being pulled over to. */
  over: Side | null
  /** Something can't be kept, or was just taken back. */
  says: { text: string; key: number; long?: boolean } | null
}
const START: State = { text: '', at: null, out: null, pulled: false, keyed: false, site: null, side: 'maybe', kept: null, over: null, says: null }

/** What changes with every move of the hand is kept outside of React's own state, as in Patterns: only the slips that move are drawn again. */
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
