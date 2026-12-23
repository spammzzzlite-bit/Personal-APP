import { useEffect, useRef } from 'react'
import { frame, cancelFrame, type FrameData } from 'motion/react'

/**
 * Runs in Motion's render step, after every spring has moved, so everything that depends on a
 * spring is written in the same frame.
 */
export function useFrame(callback: (dt: number) => void) {
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => {
    const tick = ({ delta }: FrameData) => latest.current(Math.min(delta, 40) / 1000)
    frame.render(tick, true)
    return () => cancelFrame(tick)
  }, [])
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const progress = (v: number, from: number, to: number) =>
  from === to ? 1 : clamp((v - from) / (to - from))
export const smooth = (t: number) => t * t * (3 - 2 * t)
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
