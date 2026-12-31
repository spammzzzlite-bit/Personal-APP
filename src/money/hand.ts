import { useSyncExternalStore } from 'react'
import { hold } from '../desk/kit'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { isIn, type Lift } from './sums'
import type { Money } from './useMoney'

/** A click that only closed the box does nothing else. */
export const closing = { now: false }

/** What you are lifting out of the month right now. */
export interface Hand {
  lift: Lift
  words: string
  /** What it takes away, and what is left without it. */
  sum: number
  left: number
  ids: Set<string>
  x: number
  y: number
  /** From 0, still in its place, to 1, out of it. */
  t: number
}
/** It moves with every pixel, so it stands beside React: only what shows it follows it. */
let hand: Hand | null = null
const listeners = new Set<() => void>()
const set = (next: Hand | null) => {
  hand = next
  listeners.forEach((f) => f())
}
export const theHand = () => hand
export const onHand = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
/** Whether something is in it, for what needn't know where. */
export const useHolding = () => useSyncExternalStore(onHand, () => !!hand, () => !!hand)
export const useHand = () => useSyncExternalStore(onHand, theHand, theHand)

/** How far something is pulled until it is out. */
const FAR = 78
/** Takes hold of something in the stairs or in a list. Pulled far enough, the month goes on without it. */
export function takeHold(e: React.PointerEvent, stage: Stage, it: Money, lift: Lift) {
  const own = it.things.filter((t) => !it.gone.has(t.id) && isIn(lift, t, it.place))
  const sum = own.reduce((n, t) => n + t.own, 0)
  const about = { lift, words: it.liftName(lift), sum, left: it.total - it.less - sum, ids: new Set(own.map((t) => t.id)) }
  hold(e, stage.k, {
    cursor: 'grab',
    move: (p) => { if (own.length) set({ ...about, x: p.x, y: p.y, t: clamp((Math.hypot(p.dx, p.dy) - 6) / FAR) }) },
    end: () => {
      const out = hand && hand.t > 0.5
      if (out) it.lift(lift)
      set(null)
    },
    cancel: () => set(null),
  })
}
