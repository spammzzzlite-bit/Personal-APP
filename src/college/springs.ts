import { useLayoutEffect, useRef } from 'react'
import { reducedMotion, useFrame } from '../motion'

/** How stiff they are, and how soon they come to rest. A little goes over, so that it feels like something you pushed. */
const [STIFF, DAMP] = [300, 27]
export interface Springs {
  at: (key: string) => number | undefined
}
interface One { at: number; to: number; speed: number }

/**
 * Many numbers that go to where they should be, each like on a spring. Nothing runs while nothing moves.
 * `held` ones are in the hand, and are where they should be at once. A new one begins where `from` says, or there already.
 */
export function useSprings(to: Map<string, number>, { held, from, write }: { held?: (key: string) => boolean; from?: (key: string, now: Springs) => number | undefined; write: (now: Springs) => void }) {
  const all = useRef(new Map<string, One>())
  const awake = useRef(false)
  const now = useRef<Springs>({ at: (key) => all.current.get(key)?.at })
  const put = useRef(write)
  put.current = write
  useLayoutEffect(() => {
    const [had, still] = [all.current, reducedMotion()]
    const next = new Map<string, One>()
    let moves = false
    for (const [key, value] of to) {
      const was = had.get(key)
      const start = was ? was.at : from?.(key, now.current) ?? value
      const one = still || held?.(key) ? { at: value, to: value, speed: 0 } : { at: start, to: value, speed: was?.speed ?? 0 }
      moves ||= one.at !== one.to || one.speed !== 0
      next.set(key, one)
    }
    all.current = next
    awake.current = moves
    put.current(now.current)
  })
  useFrame((dt) => {
    if (!awake.current) return
    let moves = false
    // Two small steps are steadier than a long one.
    for (let half = 0; half < 2; half++) {
      for (const one of all.current.values()) {
        if (one.at === one.to && !one.speed) continue
        one.speed += ((one.to - one.at) * STIFF - one.speed * DAMP) * (dt / 2)
        one.at += one.speed * (dt / 2)
        if (Math.abs(one.to - one.at) < 0.01 && Math.abs(one.speed) < 0.1) Object.assign(one, { at: one.to, speed: 0 })
        else moves = true
      }
    }
    awake.current = moves
    put.current(now.current)
  })
}
