import { useRef, useState, type ReactNode } from 'react'
import { progress, smooth, useFrame } from '../motion'
import { placeIds, type At, type Place } from './sides'

interface Props {
  place: Place
  at: At
  /** What each place has here. */
  of: Partial<Record<Place, ReactNode>>
  className: string
  /** How it comes in, by how much of it is there. */
  from: number
  to: number
}
/** Something for each place in Health. Only the one you are in is there; the others go once they have faded. */
export function Sides({ place, at, of, className, from, to }: Props) {
  const [there, setThere] = useState<Partial<Record<Place, boolean>>>({ [place]: true })
  if (!there[place]) setThere({ ...there, [place]: true })
  const els = useRef<Partial<Record<Place, HTMLDivElement | null>>>({})
  useFrame(() => {
    for (const side of placeIds) {
      if (!there[side]) continue
      const shown = progress(at[side].get(), from, to)
      const el = els.current[side]
      if (el) {
        const opacity = String(shown)
        if (el.style.opacity !== opacity) {
          el.style.opacity = opacity
          el.style.transform = shown === 1 ? '' : `translateY(${(1 - smooth(shown)) * 22}px)`
        }
      }
      if (side !== place && !shown) setThere((now) => ({ ...now, [side]: false }))
    }
  })
  return placeIds.map((side) => there[side] && of[side] && (
    <div key={side} ref={(el) => void (els.current[side] = el)} className={className} style={{ opacity: 0 }} inert={side !== place}>{of[side]}</div>
  ))
}
