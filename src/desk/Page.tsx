import { useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import type { AreaId } from '../modules'
import { progress, smooth, useFrame } from '../motion'
import { Catch } from './Catch'

/**
 * A page on the quiet ground: everything of an area but its words at the top left (those stand in `Words`). It is only
 * there while you are in it or on the way, so an area you never open costs nothing.
 */
export function DeskPage({ area, open, inside, children }: { area: AreaId; open: MotionValue<number>; inside: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const last = useRef(-1)
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)
  useFrame(() => {
    const o = open.get()
    if (mounted && !inside && o < 0.02) setMounted(false)
    if (!root.current || o === last.current) return
    last.current = o
    const shown = smooth(progress(o, 0.62, 0.98))
    root.current.style.opacity = String(shown)
    root.current.style.transform = shown === 1 ? '' : `translateY(${((1 - shown) * 18).toFixed(1)}px)`
  })
  return mounted && <div ref={root} className={`world on-desk of-${area}`} style={{ opacity: 0 }} inert={!inside}><Catch what={area}>{children}</Catch></div>
}
