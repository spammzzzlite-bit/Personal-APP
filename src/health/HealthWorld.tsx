import { useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import type { Place } from '../Header'
import { progress, smooth, useFrame } from '../motion'

interface Props {
  place: Place
  /** 0 in the gym, 1 at the table. */
  table: MotionValue<number>
  gym: ReactNode
  food: ReactNode
}
/** The two sides of Health. Only the one you are in is there; the other goes once it has faded. */
export function HealthWorld({ place, table, gym, food }: Props) {
  const sides = { gym, food }
  const [there, setThere] = useState({ gym: place === 'gym', food: place === 'food' })
  if (!there[place]) setThere({ ...there, [place]: true })
  const els = { gym: useRef<HTMLDivElement>(null), food: useRef<HTMLDivElement>(null) }
  useFrame(() => {
    const t = table.get()
    const shown = { gym: 1 - progress(t, 0.04, 0.4), food: progress(t, 0.6, 0.97) }
    for (const side of ['gym', 'food'] as const) {
      const el = els[side].current
      if (el) {
        el.style.opacity = String(shown[side])
        el.style.transform = `translateY(${(1 - smooth(shown[side])) * 22}px)`
      }
      if (there[side] && side !== place && !shown[side]) setThere((now) => ({ ...now, [side]: false }))
    }
  })
  return (['gym', 'food'] as const).map((side) => there[side] && (
    <div key={side} ref={els[side]} className="world" style={{ opacity: 0 }} inert={side !== place}>{sides[side]}</div>
  ))
}
