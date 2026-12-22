import { memo, useMemo, type CSSProperties } from 'react'
import { FoodArt } from '../art/Foods'
import type { Food } from '../data/format'
import { massOf } from './meals'
import { arrange, radii } from './pack'

/** Where a meal's foods lie when it is drawn small, filling a circle of radius r. */
export function lay(foods: Food[], r: number) {
  // Very small, only the largest food can still be made out.
  const shown = r < 16 ? [foods.reduce((a, b) => (massOf(b) > massOf(a) ? b : a), foods[0])] : foods.slice(0, 6)
  if (!shown[0]) return []
  const sizes = radii(shown.map((f) => ({ mass: massOf(f), times: 1 })), r, { fill: 0.72, least: 0.34, most: 1 })
  const list = arrange(sizes, r)
  const by = r / Math.max(...list.map((b) => Math.hypot(b.x, b.y) + b.r))
  return list.map((b, i) => ({ x: b.x * by, y: b.y * by, r: b.r * by, drawing: shown[i].drawing }))
}

/** A whole meal, small: its foods lying together, on a plate of their own or not. */
export const Dish = memo(function Dish({ foods, r, plate }: { foods: Food[]; r: number; plate?: boolean }) {
  const lying = useMemo(() => lay(foods, plate ? r * 0.76 : r), [foods, r, plate])
  return (
    <>
      {plate && <circle className="ink" r={r} fill="var(--paper)" style={{ '--w': Math.max(2.4, r / 8) } as CSSProperties} />}
      {lying.map((b, i) => (
        <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
          <FoodArt id={b.drawing} r={b.r} />
        </g>
      ))}
    </>
  )
})
