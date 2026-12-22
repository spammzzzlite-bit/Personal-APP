import { useEffect, useRef } from 'react'
import { frame, cancelFrame, type FrameData } from 'motion/react'

/**
 * Runs in Motion's render step, after every spring has moved. All panel edges, names and
 * artwork are written in the same step, so nothing trails a frame behind.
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

/** A small spring for artwork that has dozens of independent parts. */
export class Spring {
  v = 0
  target: number
  constructor(
    public x: number,
    private stiffness = 260,
    private damping = 22,
  ) {
    this.target = x
  }
  /** Advances and reports whether the value moved. */
  step(dt: number, instant = false): boolean {
    const gap = this.target - this.x
    if (gap === 0 && this.v === 0) return false
    if (instant || (Math.abs(gap) < 0.0005 && Math.abs(this.v) < 0.005)) {
      this.x = this.target
      this.v = 0
      return true
    }
    const n = Math.ceil(dt / 0.008)
    const h = dt / n
    for (let i = 0; i < n; i++) {
      this.v += ((this.target - this.x) * this.stiffness - this.v * this.damping) * h
      this.x += this.v * h
    }
    return true
  }
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const progress = (v: number, from: number, to: number) =>
  from === to ? 1 : clamp((v - from) / (to - from))
export const smooth = (t: number) => t * t * (3 - 2 * t)

/** `steps + 1` flat colours between two hex values. */
export function ramp(from: string, to: string, steps = 32): string[] {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const a = rgb(from)
  const b = rgb(to)
  return Array.from({ length: steps + 1 }, (_, i) => {
    const c = a.map((v, k) => Math.round(lerp(v, b[k], i / steps)))
    return `rgb(${c.join(' ')})`
  })
}
export const pick = (colors: string[], t: number) => colors[Math.round(clamp(t) * (colors.length - 1))]
