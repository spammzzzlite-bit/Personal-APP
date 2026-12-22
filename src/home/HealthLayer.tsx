import { useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import type { MotionValue } from 'motion/react'
import { Figure } from '../art/Figure'
import type { Muscle } from '../health/muscles'
import { placeIds, type At, type Place, type Stands } from '../health/sides'
import type { Pose, Stage } from '../layout'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import { doorPath, HERE, mirrorDoor, mix, nicheBox, through, type Door, type Doors, type Frames } from './doors'
import { goneOf, type Open, type Walk } from './useWalk'

interface Shared {
  stage: Stage
  doors: Doors
  frames: Frames
  open: Open
  walk: Walk
  at: At
  /** The places on the wall, from the top, as they are now. */
  niches: Place[]
}
/** The place you are in most. */
const mostly = (at: At) => placeIds.reduce((a, b) => (at[b].get() > at[a].get() ? b : a))

/**
 * What is behind you in Health. For the gym it rises around you while the doorway turns into the
 * mirror. Every other place is in its niche, small, and grows out of it until it is the whole screen.
 */
export function HealthScenery({ stage, doors, frames, open, walk, at, niches, inside, children }: Shared & { inside: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const rim = useRef<SVGPathElement>(null)
  const last = useRef('')
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)
  const mirror = useMemo(() => mirrorDoor(stage), [stage])
  const slots = useRef(niches)
  slots.current = niches

  useFrame(() => {
    const o = clamp(open.health.get())
    if (mounted && !inside && o < 0.004) setMounted(false)
    if (!root.current || !rim.current) return
    const main = mostly(at)
    const gone = { ...goneOf(open, walk), health: 0 }
    const key = [o.toFixed(4), main, gone.college.toFixed(4), gone.money.toFixed(4), gone.calendar.toFixed(4), stage.w, stage.h, slots.current.join()].join()
    if (key === last.current) return
    last.current = key
    const { style } = root.current
    // In a niche everything is already in its place, only small.
    style.setProperty('--rise', main === 'gym' ? String(smooth(progress(o, 0.12, 0.92))) : '1')
    rim.current.style.visibility = 'hidden'
    if (o > 0.995) {
      style.opacity = '1'
      style.clipPath = style.transform = ''
      return
    }
    if (main === 'gym') {
      const straight = through(mix(HERE, frames.front, gone), doors.arch)
      const arch = Object.fromEntries((Object.keys(straight) as (keyof Door)[]).map((k) => [k, lerp(straight[k], mirror[k], o)])) as unknown as Door
      style.opacity = String(smooth(progress(o, 0.04, 0.5)))
      style.transform = ''
      style.clipPath = `path(evenodd, "M-60 -60H${stage.w + 60}V${stage.h + 60}H-60Z${doorPath(arch)}")`
      return
    }
    const nth = slots.current.indexOf(main)
    const box = nicheBox(doors, Math.max(0, nth))
    const by = Math.max(box.w / stage.w, box.h / stage.h)
    const s = lerp(by, 1, o)
    const x = lerp(box.x + box.w / 2 - (by * stage.w) / 2, 0, o)
    const y = lerp(box.y + box.h / 2 - (by * stage.h) / 2, 0, o)
    const side = lerp((stage.w - box.w / by) / 2, 0, o)
    const over = lerp((stage.h - box.h / by) / 2, 0, o)
    const curve = lerp((box.h * 0.5) / by, 0, o)
    style.opacity = String(progress(o, 0, 0.07))
    style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(4)})`
    style.clipPath = `inset(${over.toFixed(1)}px ${side.toFixed(1)}px round ${((stage.w - 2 * side) / 2).toFixed(1)}px ${((stage.w - 2 * side) / 2).toFixed(1)}px 0 0 / ${curve.toFixed(1)}px ${curve.toFixed(1)}px 0 0)`
    rim.current.style.visibility = 'visible'
    rim.current.style.opacity = String(progress(o, 0, 0.07))
    rim.current.setAttribute('d', doorPath({ x0: x + side * s, x1: x + (stage.w - side) * s, top: y + over * s, foot: y + (stage.h - over) * s, curve: Math.max(0.1, curve * s) }))
  })
  return mounted && (
    <>
      <div ref={root} className="scenery health-scenery" data-area="health" style={{ opacity: 0, transformOrigin: '0 0' }}>{children}</div>
      <svg className="fill layer" width={stage.w} height={stage.h} aria-hidden="true"><path ref={rim} className="room-line" fill="none" /></svg>
    </>
  )
}

interface You extends Shared {
  stands: Stands
  inside: boolean
  home: boolean
  tones: Partial<Record<Muscle, string>>
  near: Muscle | null
  gaze: Ref<SVGGElement>
  onNear?: (m: Muscle | null) => void
  onPick?: (m: Muscle) => void
  /** Clicking you as a whole. */
  onClick?: () => void
  onFocus: (on: boolean) => void
  /** The height your feet are at, for the floor in front. */
  feet: MotionValue<number>
  world: ReactNode
}
/** You: from behind on the main page, turning round as you go into Health. */
export function You({ stage, doors, frames, open, walk, at, stands, inside, home, tones, near, gaze, onNear, onPick, onClick, onFocus, feet, world }: You) {
  const mark = useRef<SVGGElement>(null)
  const turned = useRef<SVGGElement>(null)
  const back = useRef<SVGGElement>(null)
  const front = useRef<SVGGElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)

  useFrame(() => {
    const g = goneOf(open, walk)
    const o = g.health
    if (mounted && !inside && o < 0.02) setMounted(false)
    let p: Pose = mix(doors.figure, frames.figure, { ...g, health: 0 })
    p = { ...p, x: p.x - walk.lean.x.get() * 15 * (1 - clamp(open.inside.get())) }
    if (o > 0.0002) {
      const to = { x: 0, y: 0, scale: 0 }
      let all = 0
      for (const id of placeIds) {
        const w = at[id].get()
        if (Math.abs(w) < 0.0005) continue
        const f = stands[id].figure()
        all += w
        to.x += f.x * w
        to.y += f.y * w
        to.scale += f.scale * w
      }
      p = { x: lerp(p.x, to.x / all, o), y: lerp(p.y, to.y / all, o), scale: lerp(p.scale, to.scale / all, o) }
    }
    // Pointed at, you start to turn.
    const turn = Math.max(progress(o, 0.1, 0.6), walk.toward.health.get() * 0.13)
    const key = [p.x.toFixed(2), p.y.toFixed(2), p.scale.toFixed(4), turn.toFixed(3), o.toFixed(4)].join()
    if (key === last.current) return
    last.current = key
    feet.set(p.y)
    mark.current!.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(4)})`)
    turned.current!.setAttribute('transform', `scale(${Math.max(0.03, Math.abs(Math.cos(Math.PI * smooth(turn)))).toFixed(4)} 1) translate(0 -800)`)
    back.current!.style.display = turn < 0.5 ? '' : 'none'
    front.current!.style.display = turn < 0.5 ? 'none' : ''
    if (root.current) {
      const shown = smooth(progress(o, 0.76, 0.99))
      root.current.style.opacity = String(shown)
      root.current.style.transform = shown === 1 ? '' : `translateY(${((1 - shown) * 16).toFixed(1)}px)`
      root.current.style.setProperty('--rise', String(smooth(progress(o, 0.42, 1))))
    }
  })

  return (
    <div className="layer" data-area="health" data-inside={inside || undefined}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <g ref={mark} className={onClick ? 'hot you' : 'you'} onClick={onClick} onPointerEnter={home ? () => onFocus(true) : undefined} onPointerLeave={home ? () => onFocus(false) : undefined}>
          <g ref={turned} className={inside && !home ? 'mark live' : 'mark'}>
            <g ref={back}><Figure view="back" tones={tones} /></g>
            <g ref={front} style={{ display: 'none' }}><Figure view="front" tones={tones} near={near} gaze={gaze} onNear={onNear} onPick={onPick} /></g>
          </g>
        </g>
      </svg>
      {mounted && <div ref={root} className="world" style={{ opacity: 0, color: 'var(--on-health)' }} inert={!inside}>{world}</div>}
    </div>
  )
}
