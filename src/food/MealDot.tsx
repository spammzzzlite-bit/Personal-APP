import { useRef } from 'react'
import { hourX, axis, DAY, type Stage } from '../layout'
import { clockText, latestStart, minutesOf, timeOf } from '../health/workouts'
import { Dish } from './Dish'
import type { FoodState } from './useFood'

const R = 19

/** The meal you are checking, on the line of its day. Drag it to when you ate it. */
export function MealDot({ stage, food }: { stage: Stage; food: FoodState }) {
  const draft = food.draft!
  const at = minutesOf(draft.time)
  const held = useRef<{ x: number; at: number } | null>(null)
  const place = (to: number) => food.adjust({ time: timeOf(Math.max(0, Math.min(1435, latestStart(draft.date), Math.round(to / 5) * 5))) })
  return (
    <div
      className="meal-draft"
      style={{ left: hourX(stage, at / 60) - R, width: 2 * R, height: 2 * R, top: -R }}
      role="group"
      tabIndex={0}
      data-arrows
      aria-label={`Eaten at ${clockText(draft.time)}. Arrow keys move it.`}
      onKeyDown={(e) => {
        const by = { ArrowRight: 5, ArrowLeft: -5 }[e.key]
        if (!by) return
        e.preventDefault()
        place(at + by)
      }}
      onPointerDown={(e) => {
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        held.current = { x: e.clientX, at: Math.max(DAY.from * 60, at) }
      }}
      onPointerMove={(e) => {
        const { x0, x1 } = axis(stage)
        if (held.current) place(Math.max(DAY.from * 60, held.current.at + ((e.clientX - held.current.x) / stage.k / (x1 - x0)) * (DAY.to - DAY.from) * 60))
      }}
      onPointerUp={() => (held.current = null)}
      onPointerCancel={() => (held.current = null)}
    >
      <svg width={2 * R} height={2 * R} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true"><Dish foods={draft.items.map((i) => i.food)} r={R - 1} plate /></svg>
      <span className="draft-time">{clockText(draft.time)}</span>
    </div>
  )
}
