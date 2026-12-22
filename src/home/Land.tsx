import { useEffect, useRef } from 'react'
import { animate, type MotionValue } from 'motion/react'
import { ground, type Stage } from '../layout'
import { clamp, lerp, progress, useFrame } from '../motion'
import { HERE, mix, type Doors, type Frames } from './doors'
import { goneOf, type Open, type Walk } from './useWalk'

/** How wide the light is where it lands. */
export const POOL = 88
/** Where on the floor the day stands. */
export const lineOf = (s: Stage, d: Doors) => d.floor + (s.h - d.floor) * 0.6

interface Props {
  stage: Stage
  doors: Doors
  frames: Frames
  open: Open
  walk: Walk
  /** Where the light falls. */
  light: MotionValue<number>
  /** Where it should be, unless it follows a hand. */
  to: number
  held: boolean
  reduced: boolean
  home: boolean
  onGrab: (e: React.PointerEvent) => void
  onOpen: () => void
  onFocus: (on: boolean) => void
}
/** The floor you stand on, and the light that comes through the last door and falls on what is next. */
export function Land({ stage, doors, frames, open, walk, light, to, held, reduced, home, onGrab, onOpen, onFocus }: Props) {
  const land = useRef<SVGPathElement>(null)
  const edge = useRef<SVGPathElement>(null)
  const beam = useRef<SVGPathElement>(null)
  const pool = useRef<SVGEllipseElement>(null)
  const last = useRef('')

  useEffect(() => {
    if (held || reduced) light.jump(to)
    else if (Math.abs(light.get() - to) > 0.5) animate(light, to, { type: 'spring', stiffness: 70, damping: 17 })
  }, [to, held, reduced, light])

  useFrame(() => {
    const i = clamp(open.inside.get())
    const c = open.calendar.get()
    const x = light.get()
    // The light comes from the last wall, wherever that is while you walk.
    const far = mix(HERE, frames.back, goneOf(open, walk))
    const key = [i.toFixed(4), c.toFixed(4), x.toFixed(1), stage.w, stage.h, far.s.toFixed(4)].join()
    if (key === last.current) return
    last.current = key
    const top = lerp(lerp(doors.floor, ground(stage).inside, i), -80, c)
    land.current!.setAttribute('d', `M-20 ${top.toFixed(1)}H${stage.w + 20}V${stage.h + 40}H-20Z`)
    edge.current!.setAttribute('d', `M-20 ${top.toFixed(1)}H${stage.w + 20}`)
    // Inside an area the floor has no drawn edge.
    edge.current!.style.opacity = String(1 - progress(i, 0.3, 0.9))
    const y = lineOf(stage, doors) + 12
    const { gate, foot3 } = doors
    const shown = 1 - progress(i, 0, 0.2)
    for (const el of [beam.current!, pool.current!]) el.style.opacity = shown ? '' : '0'
    beam.current!.style.setProperty('--shown', String(shown))
    pool.current!.style.setProperty('--shown', String(shown))
    if (!shown) return
    const [from, foot] = [far.s * gate.x + far.x, far.s * foot3 + far.y]
    beam.current!.setAttribute('d', `M${(from - 44).toFixed(1)} ${foot.toFixed(1)}H${(from + 44).toFixed(1)}L${(x + POOL).toFixed(1)} ${y}H${(x - POOL).toFixed(1)}Z`)
    pool.current!.setAttribute('cx', x.toFixed(1))
    pool.current!.setAttribute('cy', String(y))
  })
  return (
    <svg className="fill layer" width={stage.w} height={stage.h} aria-hidden="true">
      <path ref={land} fill="var(--calendar)" className={home ? 'hot' : undefined} onClick={home ? onOpen : undefined} onPointerEnter={home ? () => onFocus(true) : undefined} onPointerLeave={home ? () => onFocus(false) : undefined} />
      <path ref={edge} className="room-line wide" fill="none" />
      <path ref={beam} className="beam" />
      <ellipse ref={pool} className="beam pool" rx={POOL} ry={14} style={{ pointerEvents: home ? 'auto' : undefined }} onPointerDown={home ? onGrab : undefined} />
    </svg>
  )
}
