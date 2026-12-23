import { useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { clamp, progress, smooth, useFrame } from '../motion'
import type { At, Place } from './sides'

/** The places that have the new look. The others still have the sun and the hills, until it is their turn. */
export const calm: Place[] = ['gym', 'food', 'daily']
export const isCalm = (place: Place | null) => !!place && calm.includes(place)

/** How much of the quiet ground is there: 1 in a place with the new look, 0 on the main page and in the others. */
export const veil = (open: MotionValue<number>, at: At) =>
  smooth(progress(open.get(), 0.08, 0.7)) * smooth(progress(clamp(calm.reduce((sum, id) => sum + at[id].get(), 0)), 0.12, 0.8))

/** The quiet ground the new places stand on, the same as in the Calendar. It lies over the old scenery. */
export function Desk({ open, at }: { open: MotionValue<number>; at: At }) {
  const el = useRef<HTMLDivElement>(null)
  const last = useRef(-1)
  useFrame(() => {
    const v = veil(open, at)
    if (v === last.current) return
    last.current = v
    el.current!.style.opacity = String(v)
    el.current!.style.visibility = v ? 'visible' : 'hidden'
  })
  return <div ref={el} className="layer health-desk" />
}
