import type { CSSProperties } from 'react'
import type { Stage } from '../layout'
import { foodPlaces } from '../food/places'
import { gymPlaces } from './places'

const wave = (w: number, h: number, y: number[], bottom: number) => {
  const step = (w + 160) / (y.length - 1)
  let d = `M-80 ${y[0] * h}`
  for (let i = 1; i < y.length; i++) {
    const x = -80 + step * i
    d += `C${x - step * 0.55} ${y[i - 1] * h} ${x - step * 0.45} ${y[i] * h} ${x} ${y[i] * h}`
  }
  return `${d}V${bottom}H-80Z`
}

/**
 * What stands behind you: the sun, and ridges that slide past each other as you move.
 * On the way to Food the sun rolls over, and your plate is its other side.
 */
export function HealthScene({ stage, burst }: { stage: Stage; burst?: number }) {
  const { figure, scale, days } = gymPlaces(stage)
  const { sun, plate } = foodPlaces(stage)
  const r = scale * 392
  const h = stage.h - (days.top - 76)
  return (
    <>
      <div
        className="disc"
        style={{
          left: figure.x - r, top: figure.y - 432 * scale - r, width: 2 * r, height: 2 * r,
          '--to-x': `${sun.x - figure.x}px`, '--to-y': `${sun.y - (figure.y - 432 * scale)}px`, '--to': sun.r / r,
        } as CSSProperties}
      >
        {burst && <i key={burst} className="ring" />}
        <i className="core" />
        <svg className="dinner" viewBox={`${-sun.r} ${-sun.r} ${2 * sun.r} ${2 * sun.r}`} aria-hidden="true">
          <circle r={sun.r} fill="var(--health-disc)" />
          <circle r={plate.r} fill="var(--paper)" stroke="var(--ink)" strokeWidth={7} />
          <circle className="well" r={plate.r * 0.76} />
        </svg>
      </div>
      <svg className="ridge far" style={{ top: days.top - 76 }} width={stage.w} height={h} aria-hidden="true">
        <path d={wave(stage.w, 100, [0.42, 0.1, 0.55, 0.36, 0.5, 0.08, 0.4], h)} fill="var(--health-ridge)" />
      </svg>
      <svg className="ridge near" style={{ top: days.top - 26 }} width={stage.w} height={h} aria-hidden="true">
        <path d={wave(stage.w, 60, [0.1, 0.3, 0.05, 0.32, 0.12, 0.34, 0.1], h)} fill="var(--health-ridge2)" />
      </svg>
    </>
  )
}
