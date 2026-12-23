import { useRef } from 'react'
import { axis, hourX, type Stage } from '../layout'
import { aboutTime, clockText, latestStart, minutesOf, timeOf } from './workouts'
import type { Gym } from './useGym'

const STEP = 5
const snap = (m: number) => Math.round(m / STEP) * STEP

/** The workout being written, on its day. Drag it to move it, or pull an end to change how long it was. */
export function DraftBlock({ stage, gym }: { stage: Stage; gym: Gym }) {
  const draft = gym.draft!
  const from = minutesOf(draft.start)
  const to = from + draft.minutes
  const left = hourX(stage, from / 60)
  const width = Math.max(14, hourX(stage, to / 60) - left)
  const held = useRef<{ part: string; x: number; from: number; to: number } | null>(null)

  const place = (part: string, was: { from: number; to: number }, by: number) => {
    let [a, b] = [was.from, was.to]
    const [lo, hi] = [Math.min(stage.from * 60, a), Math.max(stage.to * 60, b)]
    const latest = Math.max(lo, latestStart(draft.date))
    if (part === 'move') {
      const shift = Math.max(lo - a, Math.min(hi - b, latest - a, snap(a + by) - a))
      a += shift
      b += shift
    } else if (part === 'start') a = Math.max(lo, Math.min(b - STEP, latest, snap(a + by)))
    else b = Math.min(hi, Math.max(a + STEP, snap(b + by)))
    gym.adjust({ start: timeOf(a), minutes: b - a })
  }
  const grab = (part: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      held.current = { part, x: e.clientX, from, to }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = held.current
      if (!h || h.part !== part) return
      const { x0, x1 } = axis(stage)
      place(part, h, ((e.clientX - h.x) / stage.k / (x1 - x0)) * (stage.to - stage.from) * 60)
    },
    onPointerUp: () => (held.current = null),
    onPointerCancel: () => (held.current = null),
  })
  return (
    <div
      className="draft"
      style={{ left, width }}
      role="group"
      tabIndex={0}
      data-arrows
      aria-label={`${clockText(draft.start)} to ${clockText(timeOf(to))}. Arrow keys move it, Shift and arrow keys change how long it was.`}
      onKeyDown={(e) => {
        const by = { ArrowRight: STEP, ArrowLeft: -STEP }[e.key]
        if (!by) return
        e.preventDefault()
        place(e.shiftKey ? 'end' : 'move', { from, to }, by)
      }}
      {...grab('move')}
    >
      <i className="grip" {...grab('start')} />
      <i className="grip end" {...grab('end')} />
      <span className="draft-time">{aboutTime(draft.start, draft.rough)} to {clockText(timeOf(to))}</span>
    </div>
  )
}
