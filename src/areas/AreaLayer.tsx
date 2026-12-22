import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import { climbStart, ridge, hill, type Pose, type Stage } from '../layout'
import type { AreaId } from '../data/sample'

interface Props {
  area: AreaId
  name: string
  stage: Stage
  /** 0 as a hill on the main page, 1 as a world filling the screen. */
  open: MotionValue<number>
  /** Rises to 1 when a layer behind this one opens, so this one sinks out of the way. */
  sink: MotionValue<number>
  inside: boolean
  onMain: boolean
  /** Share of this week's goal, drawn as the climb to the top. */
  climb?: number
  /** The last seven days as steps to the top: the colour of each, or null for a day left open. */
  steps?: (string | null)[]
  /** Where the climb ends, just beside the illustration. */
  summit: number
  status: string
  /** The status is showing what one entry adds. */
  linked: boolean
  focused: boolean
  dimmed: boolean
  onFocus: (on: boolean) => void
  onOpen: () => void
  landmark: ReactNode
  /** Scenery behind the landmark, inside the world. */
  backdrop?: ReactNode
  /** Where the landmark stands on the hill, and in the world. */
  poses: { home: Pose; world: Pose }
  /** Every place it can stand in the world, and how far it is there. Together they add up to 1. */
  stands?: { figure: () => Pose; at: MotionValue<number> }[]
  /** Everything else in the world. */
  children: ReactNode
}

/**
 * One area. It is a hill with an illustration on top; opening it raises the hill until its
 * colour is the whole screen, while the same illustration grows into its place there.
 */
export function AreaLayer(props: Props) {
  const { area, stage, open, sink, inside, onMain, climb, summit, poses, stands } = props
  const root = useRef<HTMLDivElement>(null)
  const land = useRef<SVGPathElement>(null)
  const trail = useRef<SVGGElement>(null)
  const mark = useRef<SVGGElement>(null)
  const label = useRef<HTMLButtonElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const scenery = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)

  const { cx, peak } = hill(stage, area)
  const climbPath = useMemo(() => {
    const start = climbStart(stage, area)
    const line = (from: number, to: number) => {
      let d = ''
      for (let x = from; x < to; x += 6) d += `${d ? 'L' : 'M'}${x} ${ridge(stage, area, x).toFixed(1)}`
      return `${d}L${to} ${ridge(stage, area, to).toFixed(1)}`
    }
    const reach = start + (summit - start) * clamp(climb ?? 0, 0.02, 1)
    const step = (i: number) => {
      const x = start + 26 + ((summit - start - 34) * i) / 6
      return [x, ridge(stage, area, x)] as const
    }
    return { top: ridge(stage, area, summit), all: line(start, summit), done: line(start, reach), at: [reach, ridge(stage, area, reach)] as const, step }
  }, [stage, area, climb, summit])

  useFrame(() => {
    const o = open.get()
    const s = sink.get()
    let there = poses.world
    if (stands && o > 0) {
      const to = { x: 0, y: 0, scale: 0 }
      let all = 0
      for (const { figure, at } of stands) {
        const w = at.get()
        if (Math.abs(w) < 0.0005) continue
        const f = figure()
        all += w
        to.x += f.x * w
        to.y += f.y * w
        to.scale += f.scale * w
      }
      there = { x: to.x / all, y: to.y / all, scale: to.scale / all }
    }
    const key = [there.x.toFixed(2), there.y.toFixed(2), there.scale.toFixed(4), o.toFixed(4), s.toFixed(4), stage.w, stage.h, mounted].join()
    if (key === last.current) return
    last.current = key

    let d = `M-20 ${stage.h + 40}`
    for (let x = -20; x <= stage.w + 20; x += 12) d += `L${x} ${lerp(ridge(stage, area, x), -70, o).toFixed(1)}`
    land.current!.setAttribute('d', `${d}V${stage.h + 40}Z`)

    const place = (of: keyof Pose) => lerp(poses.home[of], there[of], o)
    const p = { x: place('x'), y: place('y'), scale: place('scale') }
    mark.current!.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${p.scale})`)
    // On the hill the pieces follow the slope; in the world they stand level.
    mark.current!.style.setProperty('--slope', String(1 - clamp(o)))

    const home = 1 - progress(o, 0, 0.3)
    label.current!.style.opacity = String(home)
    trail.current!.style.opacity = String(home)
    root.current!.style.transform = `translateY(${clamp(s) * (stage.h - peak + 420)}px)`
    root.current!.style.visibility = s > 0.995 ? 'hidden' : 'visible'

    root.current!.style.setProperty('--rise', String(smooth(progress(o, 0.42, 1))))
    if (scenery.current) scenery.current.style.opacity = String(progress(o, 0.42, 0.62))
    if (world.current) {
      const shown = smooth(progress(o, 0.76, 0.99))
      world.current.style.opacity = String(shown)
      world.current.style.transform = `translateY(${(1 - shown) * 16}px)`
    }
    if (mounted && !inside && o < 0.02) setMounted(false)
  })

  const { focused, dimmed, onFocus, onOpen } = props
  const hover = onMain ? { onPointerEnter: () => onFocus(true), onPointerLeave: () => onFocus(false), onClick: onOpen } : {}

  return (
    <div ref={root} className="layer" data-area={area} data-inside={inside || undefined}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <path ref={land} className={onMain ? 'land hot' : 'land'} fill={`var(--${area})`} {...hover} />
        <g ref={trail} className="trail" data-dimmed={dimmed || undefined} stroke="var(--on-sky)">
          {climb !== undefined && (
            <>
              <path d={climbPath.all} strokeWidth={3} strokeDasharray="1 11" />
              <path d={climbPath.done} strokeWidth={6} />
              <path d={`M${summit} ${climbPath.top}V${climbPath.top - 46}`} strokeWidth={4} />
              <path d={`M${summit - 1} ${climbPath.top - 45}L${summit - 27} ${climbPath.top - 36}L${summit - 1} ${climbPath.top - 27}Z`} fill={`var(--${area})`} strokeWidth={3} />
              <circle cx={climbPath.at[0]} cy={climbPath.at[1]} r={8} fill={`var(--${area}-soft)`} strokeWidth={5} />
            </>
          )}
          {props.steps && (
            <>
              <path d={climbPath.all} strokeWidth={3} strokeDasharray="1 11" />
              {props.steps.map((color, i) => {
                const [x, y] = climbPath.step(i)
                return <circle key={i} className="step" cx={x} cy={y} r={color ? 10 : 5} fill={color ?? `var(--${area})`} strokeWidth={color ? 4 : 3} />
              })}
            </>
          )}
        </g>
      </svg>
      {mounted && props.backdrop && (
        <div ref={scenery} className="scenery" style={{ opacity: 0 }}>
          {props.backdrop}
        </div>
      )}
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <g ref={mark} className={onMain ? 'hot' : undefined} {...hover}>
          <g className="mark" data-focused={(onMain && focused) || undefined}>
            {props.landmark}
          </g>
        </g>
      </svg>
      <button
        ref={label}
        type="button"
        className="hill-label"
        style={{ left: cx - 170, top: peak + 22, color: `var(--on-${area})` }}
        inert={!onMain}
        onFocus={() => onFocus(true)}
        onBlur={() => onFocus(false)}
        {...hover}
      >
        <span className="hill-name">{props.name}</span>
        <span className="hill-status" key={props.status} data-linked={props.linked || undefined}>
          {props.status}
        </span>
      </button>
      {mounted && (
        <div ref={world} className="world" style={{ opacity: 0, color: `var(--on-${area})` }} inert={!inside}>
          {props.children}
        </div>
      )}
    </div>
  )
}
