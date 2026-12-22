import { useRef } from 'react'
import { clamp, lerp, Spring, useFrame } from '../motion'
import type { IllustrationProps } from './types'

const INK = '#141A17'

/** An empty panel being marked out: one corner is fixed, the other follows the cursor. */
export function NewPanel({ read, pointer, active, reduced }: IllustrationProps) {
  const box = useRef<SVGPathElement>(null)
  const plus = useRef<SVGPathElement>(null)
  const handles = useRef<(SVGRectElement | null)[]>([])
  const spring = useRef({ x: new Spring(0.62, 190, 20), y: new Spring(0.25, 190, 20) })
  const last = useRef('')

  useFrame((dt) => {
    const { w, h, floor, wide } = read()
    // Fully covered by an open panel: nothing to draw, and nothing to divide by.
    if (w < 1) return
    const p = pointer()
    const pad = lerp(Math.min(16, w * 0.2), 28, wide)
    const top = floor - h
    const { x: sx, y: sy } = spring.current
    sx.target = p ? clamp(p.x / w, 0.12, 0.97) : active ? 0.62 : 0.6
    sy.target = p ? clamp((p.y - top) / h, 0.02, 0.86) : active ? 0.12 : 0.3
    let moved = sx.step(dt, reduced)
    moved = sy.step(dt, reduced) || moved
    const pose = `${w.toFixed(2)},${h.toFixed(2)}`
    if (!moved && pose === last.current) return
    last.current = pose

    const x0 = pad
    const y1 = floor - pad
    // As a strip the frame simply fills it; widened, its corner is the cursor's.
    const x1 = lerp(w - pad, sx.x * w, wide)
    const y0 = lerp(y1 - Math.min(h * 0.5, 190), top + sy.x * h, wide)
    const stroke = lerp(2, 3, wide)
    box.current?.setAttribute('d', `M${x0} ${y0}H${x1}V${y1}H${x0}Z`)
    box.current?.setAttribute('stroke-width', String(stroke))
    box.current?.setAttribute('stroke-dasharray', `${stroke * 4} ${stroke * 3}`)

    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    const arm = Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 0.24
    plus.current?.setAttribute('d', `M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`)
    plus.current?.setAttribute('stroke-width', String(clamp(arm * 0.3, 3, 26)))

    const size = lerp(6, 13, wide)
    ;[
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ].forEach(([x, y], i) => {
      const node = handles.current[i]
      node?.setAttribute('x', String(x - size / 2))
      node?.setAttribute('y', String(y - size / 2))
      node?.setAttribute('width', String(size))
      node?.setAttribute('height', String(size))
    })
  })

  return (
    <g stroke={INK}>
      <path ref={box} fill="none" />
      <path ref={plus} fill="none" />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          ref={(el) => {
            handles.current[i] = el
          }}
          fill="#E9ECE8"
          strokeWidth={2.5}
        />
      ))}
    </g>
  )
}
