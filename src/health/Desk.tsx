import { useRef } from 'react'
import type { MotionValue } from 'motion/react'
import { progress, smooth, useFrame } from '../motion'

/** How much of the quiet ground is there: 1 in Health, 0 on the main page. */
export const veil = (open: MotionValue<number>) => smooth(progress(open.get(), 0.08, 0.7))

/** The quiet ground Health stands on, the same as in the Calendar. */
export function Desk({ open }: { open: MotionValue<number> }) {
  const el = useRef<HTMLDivElement>(null)
  const last = useRef(-1)
  useFrame(() => {
    const v = veil(open)
    if (v === last.current) return
    last.current = v
    el.current!.style.opacity = String(v)
    el.current!.style.visibility = v ? 'visible' : 'hidden'
  })
  return <div ref={el} className="layer health-desk" />
}
