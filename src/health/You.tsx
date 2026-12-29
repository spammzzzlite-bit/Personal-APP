import { useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import { Figure } from '../art/Figure'
import type { Stage } from '../layout'
import { progress, smooth, useFrame } from '../motion'
import type { Muscle } from './muscles'
import { bodyPlaces } from './places'
import { without, type At } from './sides'

interface Props {
  stage: Stage
  open: MotionValue<number>
  at: At
  inside: boolean
  tones: Partial<Record<Muscle, string>>
  near: Muscle | null
  onNear?: (m: Muscle | null) => void
  onPress?: (m: Muscle) => void
  onStroke?: (m: Muscle) => void
  world: ReactNode
}
/** Health: you from the front, in the gym, and everything else of its four places. On Home the field of the gym draws its own, and lands exactly here. */
export function You({ stage, open, at, inside, tones, near, onNear, onPress, onStroke, world }: Props) {
  const figure = useRef<SVGGElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)
  const { front } = bodyPlaces(stage)
  useFrame(() => {
    const o = open.get()
    if (mounted && !inside && o < 0.02) setMounted(false)
    if (!root.current || !figure.current) return
    const there = 1 - smooth(progress(without.reduce((sum, id) => sum + at[id].get(), 0), 0, 0.55))
    const key = `${o.toFixed(4)} ${there.toFixed(3)}`
    if (key === last.current) return
    last.current = key
    const shown = smooth(progress(o, 0.7, 0.97))
    figure.current.style.opacity = String(there * shown)
    figure.current.style.visibility = there * shown ? '' : 'hidden'
    root.current.style.opacity = String(shown)
    root.current.style.transform = shown === 1 ? '' : `translateY(${((1 - shown) * 12).toFixed(1)}px)`
    root.current.style.setProperty('--rise', String(smooth(progress(o, 0.42, 1))))
  })
  if (!mounted) return null
  return (
    <div className="layer" data-area="health" data-inside={inside || undefined}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <g ref={figure} className="you" style={{ opacity: 0 }} transform={`translate(${front.x} ${front.y}) scale(${front.scale}) translate(0 -800)`}>
          <g className={inside ? 'mark live' : 'mark'}><Figure view="front" tones={tones} near={near} onNear={onNear} onPress={onPress} onStroke={onStroke} /></g>
        </g>
      </svg>
      <div ref={root} className="world" style={{ opacity: 0, color: 'var(--on-desk)' }} inert={!inside}>{world}</div>
    </div>
  )
}
