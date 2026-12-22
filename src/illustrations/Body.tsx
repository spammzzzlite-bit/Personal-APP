import { useMemo, useRef } from 'react'
import { clamp, lerp, pick, ramp, Spring, useFrame } from '../motion'
import { back, face, fingers, front, head, seat, silhouette, type Muscle } from './bodyShapes'
import { centre, shape } from './smooth'
import type { IllustrationProps } from './types'

const INK = '#141A17'
const REST = '#A33524'
const TONES = ramp(REST, '#E9ECE8', 40)
/** Units between the front and back figures. */
const GAP = 424
const REACH = 62

const outlinePath = shape(silhouette)
const headPath = shape(head)
const seatPath = shape(seat)
const facePaths = face.map((f) => shape(f))
const fingerPath = fingers.join('')

interface Part {
  key: string
  figure: 0 | 1
  side: 1 | -1
  d: string
  cx: number
  cy: number
}

function parts(muscles: Muscle[], figure: 0 | 1): Part[] {
  return ([1, -1] as const).flatMap((side) =>
    muscles.map((m, i) => {
      const [cx, cy] = centre(m.points)
      return { key: `${figure}${side}${i}`, figure, side, d: shape(m.points), cx, cy }
    }),
  )
}

export function Body({ read, pointer, active, reduced }: IllustrationProps) {
  const all = useMemo(() => [...parts(front, 0), ...parts(back, 1)], [])
  const paths = useRef<(SVGPathElement | null)[]>([])
  const light = useRef(all.map(() => 0))
  const figures = [useRef<SVGGElement>(null), useRef<SVGGElement>(null)]
  const faceRef = useRef<SVGGElement>(null)
  const pupils = useRef<SVGGElement>(null)
  const look = useRef({ x: new Spring(0, 120, 18), y: new Spring(0, 120, 18) })
  const sweep = useRef(0)
  const last = useRef('')

  useFrame((dt) => {
    const { w, h, floor, wide, upright, nameSize, nameBottom } = read()
    // Fully covered by an open panel: nothing to draw, and nothing to divide by.
    if (w < 1) return
    // A strip shows the whole figure. With room, it becomes a poster: head over the foot of
    // the name, cropped at the thigh by the bottom of the screen.
    const whole = Math.min((h * 0.965) / 800, (w * 0.94) / 372)
    const headTop = nameBottom - nameSize * 0.2
    const scale = lerp(whole, (floor - headTop) / 545, upright)
    const top = lerp(floor - h * 0.02 - 800 * whole, headTop, upright)
    const frontX = w / 2 - (GAP / 2) * scale * wide
    // At rest the back view waits fully outside the panel; widening brings it in.
    const apart = GAP * lerp(1.35, 1, wide)
    const origins = [frontX, frontX + apart * scale]

    const pose = `${w.toFixed(2)},${h.toFixed(2)},${wide}`
    if (pose !== last.current) {
      last.current = pose
      figures.forEach((f, i) => f.current?.setAttribute('transform', `translate(${origins[i]} ${top}) scale(${scale})`))
    }

    // With the keyboard, light runs down the front once and settles on the chest.
    let p = pointer()
    if (active && !p) {
      sweep.current = reduced ? 1 : Math.min(1, sweep.current + dt / 1.5)
      const s = sweep.current
      const y = s < 0.8 ? lerp(120, 520, s / 0.8) : lerp(520, 185, (s - 0.8) / 0.2)
      p = { x: origins[0] + 34 * scale, y: top + y * scale }
    } else sweep.current = 0

    const fx = p ? (p.x - origins[0]) / scale : 0
    const fy = p ? (p.y - top) / scale : 0
    const probe = p ? new DOMPoint() : null

    for (let i = 0; i < all.length; i++) {
      const part = all[i]
      let target = 0
      if (p && probe) {
        const x = (fx - part.figure * apart) * part.side
        const distance = Math.hypot(x - part.cx, fy - part.cy)
        if (distance < 130) {
          probe.x = x
          probe.y = fy
          const path = paths.current[i]!
          // The unpainted stroke reaches over the dark gaps, so the light never drops out between muscles.
          target = path.isPointInFill(probe)
            ? 1
            : Math.max(path.isPointInStroke(probe) ? 0.8 : 0, 0.42 * clamp(1 - distance / REACH) ** 1.4)
        }
      }
      const now = light.current[i]
      if (now === target) continue
      // Quick to light, slow to fade, so the cursor leaves a trail across the body.
      const rate = target > now ? 26 : 2.6
      let next = reduced ? target : now + (target - now) * (1 - Math.exp(-rate * dt))
      if (Math.abs(next - target) < 0.01) next = target
      light.current[i] = next
      paths.current[i]?.setAttribute('fill', pick(TONES, next))
    }

    const { x, y } = look.current
    x.target = p ? clamp(fx / 260, -1, 1) : 0
    y.target = p ? clamp((fy - 50) / 420, -1, 1) : 0
    const movedX = x.step(dt, reduced)
    const movedY = y.step(dt, reduced)
    if (movedX || movedY) {
      faceRef.current?.setAttribute('transform', `translate(${x.x * 5} ${y.x * 3})`)
      pupils.current?.setAttribute('transform', `translate(${x.x * 2.6} ${y.x * 1.2})`)
    }
  })

  const figure = (which: 0 | 1) => (
    <g ref={figures[which]}>
      {([1, -1] as const).map((side) => (
        <g key={side} transform={side === -1 ? 'scale(-1 1)' : undefined} fill={INK}>
          <path d={outlinePath} />
          <path d={headPath} />
          <path d={fingerPath} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
          {which === 1 && <path d={seatPath} />}
          {all.map((part, i) =>
            part.figure === which && part.side === side ? (
              <path
                key={part.key}
                ref={(el) => {
                  paths.current[i] = el
                }}
                d={part.d}
                fill={REST}
                strokeWidth={11}
              />
            ) : null,
          )}
        </g>
      ))}
      {which === 0 && (
        <g ref={faceRef}>
          {([1, -1] as const).map((side) => (
            <g key={side} transform={side === -1 ? 'scale(-1 1)' : undefined} fill={REST}>
              {facePaths.map((d) => (
                <path key={d} d={d} />
              ))}
              <ellipse cx={16} cy={47} rx={6.4} ry={3.8} fill="#E9ECE8" />
            </g>
          ))}
          <g ref={pupils} fill={INK}>
            <circle cx={16} cy={47} r={3.1} />
            <circle cx={-16} cy={47} r={3.1} />
          </g>
        </g>
      )}
    </g>
  )

  return (
    <>
      {figure(1)}
      {figure(0)}
    </>
  )
}
