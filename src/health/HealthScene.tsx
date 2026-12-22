import { useRef, type ReactNode } from 'react'
import type { Stage } from '../layout'
import { progress, useFrame } from '../motion'
import { Envelope } from '../weight/Balloon'
import { foodPlaces } from '../food/places'
import { gymPlaces } from './places'
import { Sides } from './SideBySide'
import { placeIds, type At, type Place, type Stands } from './sides'

const wave = (w: number, h: number, y: number[], bottom: number) => {
  const step = (w + 160) / (y.length - 1)
  let d = `M-80 ${y[0] * h}`
  for (let i = 1; i < y.length; i++) {
    const x = -80 + step * i
    d += `C${x - step * 0.55} ${y[i - 1] * h} ${x - step * 0.45} ${y[i] * h} ${x} ${y[i] * h}`
  }
  return `${d}V${bottom}H-80Z`
}

interface Props {
  stage: Stage
  place: Place
  at: At
  stands: Stands
  burst?: number
  /** Scenery a place has behind you: under the sun, on it, and in front of it. */
  under: Partial<Record<Place, ReactNode>>
  onSun: Partial<Record<Place, ReactNode>>
  behind: Partial<Record<Place, ReactNode>>
}

/**
 * What stands behind you: the sun, and ridges that slide past each other as you move. The sun is
 * something else in every place, your plate or a balloon, and rolls or flies there as you go.
 */
export function HealthScene({ stage, place, at, stands, burst, under, onSun, behind }: Props) {
  const { scale, days } = gymPlaces(stage)
  const { sun, plate } = foodPlaces(stage)
  const disc = useRef<HTMLDivElement>(null)
  const flat = useRef<HTMLDivElement>(null)
  const ridges = useRef<(SVGSVGElement | null)[]>([])
  const last = useRef('')
  const r = scale * 392
  const h = stage.h - (days.top - 76)

  useFrame(() => {
    const to = { x: 0, y: 0, r: 0 }
    let all = 0
    for (const id of placeIds) {
      const w = at[id].get()
      if (Math.abs(w) < 0.0005) continue
      const d = stands[id].disc()
      all += w
      to.x += d.x * w
      to.y += d.y * w
      to.r += d.r * w
    }
    const set: Record<string, string> = {
      '--x': `${(to.x / all - r).toFixed(2)}px`, '--y': `${(to.y / all - r).toFixed(2)}px`, '--s': Math.max(0.02, to.r / all / r).toFixed(4),
      '--flip': at.food.get().toFixed(4), '--gym': at.gym.get().toFixed(4), '--air': at.weight.get().toFixed(4), '--room': at.wall.get().toFixed(4),
    }
    const key = Object.values(set).join()
    if (key === last.current) return
    last.current = key
    for (const el of [disc.current!, flat.current!]) for (const name in set) el.style.setProperty(name, set[name])
    // The wall stands indoors.
    for (const el of ridges.current) if (el) el.style.opacity = String(1 - progress(at.wall.get(), 0.2, 0.8))
  })

  return (
    <>
      <Sides place={place} at={at} of={under} className="behind" from={0.3} to={0.9} />
      <div ref={disc} className="disc" style={{ width: 2 * r, height: 2 * r }}>
        {burst && <i key={burst} className="ring" />}
        <i className="core" />
        <svg className="dinner" viewBox={`${-sun.r} ${-sun.r} ${2 * sun.r} ${2 * sun.r}`} aria-hidden="true">
          <circle r={sun.r} fill="var(--health-disc)" />
          <circle r={plate.r} fill="var(--paper)" stroke="var(--ink)" strokeWidth={7} />
          <circle className="well" r={plate.r * 0.76} />
        </svg>
      </div>
      {/* What never turns over lies flat, which keeps its lines sharp. */}
      <div ref={flat} className="disc flat" style={{ width: 2 * r, height: 2 * r }}>
        <Sides place={place} at={at} of={onSun} className="on-sun" from={0.45} to={0.95} />
        <Envelope />
      </div>
      <svg ref={(el) => void (ridges.current[0] = el)} className="ridge far" style={{ top: days.top - 76 }} width={stage.w} height={h} aria-hidden="true">
        <path d={wave(stage.w, 100, [0.42, 0.1, 0.55, 0.36, 0.5, 0.08, 0.4], h)} fill="var(--health-ridge)" />
      </svg>
      <Sides place={place} at={at} of={behind} className="behind" from={0.3} to={0.9} />
      <svg ref={(el) => void (ridges.current[1] = el)} className="ridge near" style={{ top: days.top - 26 }} width={stage.w} height={h} aria-hidden="true">
        <path d={wave(stage.w, 60, [0.1, 0.3, 0.05, 0.32, 0.12, 0.34, 0.1], h)} fill="var(--health-ridge2)" />
      </svg>
    </>
  )
}
