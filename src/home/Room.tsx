import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import type { AreaId } from '../data/sample'
import { clock } from '../data/derive'
import { type Pose, type Stage } from '../layout'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import type { Page } from '../Header'
import { doorPath, HERE, inner, mirrorDoor, mix, through, type Door, type Doors, type Frames } from './doors'
import { goneOf, type Open, type Walk } from './useWalk'

const stars = Array.from({ length: 15 }, (_, i) => ({ x: ((i * 0.618) % 1) * 2 - 1, y: ((i * 0.7548 + 0.12) % 1) * 2 - 1, r: i % 4 ? 1.5 : 2.4 }))
const poseText = (p: Pose) => `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(4)})`

interface Props {
  stage: Stage
  doors: Doors
  frames: Frames
  open: Open
  walk: Walk
  /** How much of being in Health is being in the gym, whose mirror is the doorway. */
  gym: MotionValue<number>
  hour: MotionValue<number>
  /** The hour the page shows, for the sun's label. */
  now: number
  page: Page
  reduced: boolean
  /** The name of each area and how it is going. */
  status: Record<'college' | 'money', string>
  onFocus: (area: AreaId, on: boolean) => void
  onGo: (to: Page) => void
  onGrab: (e: React.PointerEvent) => void
  onNudge: (by: number) => void
  /** Something is being dragged: the last door takes it away. */
  hungry: boolean
  /** Fills the last door while something is held in it. */
  eating: boolean
  books: ReactNode
  coins: ReactNode
  worlds: Record<'college' | 'money', ReactNode>
  /** On Health's wall. */
  children: ReactNode
}

/**
 * The three walls of the main page, one behind the other, with a doorway in each. Going to College
 * or Money is walking through: the near walls pass you by, and the wall you came for fills the screen.
 */
export function Room(props: Props) {
  const { stage, doors, frames, open, walk, gym, hour, page, reduced } = props
  const home = page === 'home'
  const mirror = useMemo(() => mirrorDoor(stage), [stage])
  const refs = useRef<Record<string, (HTMLElement & SVGGraphicsElement) | null>>({})
  const el = (name: string) => (node: Element | null) => void (refs.current[name] = node as never)
  const last = useRef('')
  const pointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    const onMove = (e: PointerEvent) => (pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 })
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((dt) => {
    const r = refs.current
    const i = clamp(open.inside.get())
    const { lean } = walk
    const goal = home && !reduced ? pointer.current : { x: 0, y: 0 }
    const pull = 1 - Math.exp(-dt * 6)
    for (const k of ['x', 'y'] as const) {
      const was = lean[k].get()
      const next = was + (goal[k] - was) * pull
      if (Math.abs(next - was) > 0.0004) lean[k].jump(next)
    }
    const [lx, ly] = [lean.x.get() * (1 - i), lean.y.get() * (1 - i)]
    const shift = (by: number) => `translate3d(${(-lx * by).toFixed(2)}px, ${(-ly * by * 0.45).toFixed(2)}px, 0)`
    r.front!.style.transform = shift(13)
    r.mid!.style.transform = shift(6)
    r.back!.style.transform = shift(2.5)

    const h = hour.get()
    const g = goneOf(open, walk)
    const mirrored = g.health * gym.get()
    const key = [g.health, g.college, g.calendar, g.money, mirrored, h].map((v) => v.toFixed(4)).join() + [stage.w, stage.h, i.toFixed(3)].join()
    if (key === last.current) return
    last.current = key

    const gone = { ...g, health: 0 }
    const F = mix(HERE, frames.front, gone)
    const M = mix(HERE, frames.mid, gone)
    const B = mix(HERE, frames.back, gone)
    const show = (name: string, on: boolean) => (r[name]!.style.visibility = on ? 'visible' : 'hidden')
    show('front', g.college + g.money < 0.97 && g.health < 0.995 && g.calendar < 0.995)
    show('mid', g.money < 0.97 && g.health < 0.995 && g.calendar < 0.995)
    show('back', g.college < 0.995 && g.health < 0.995 && g.calendar < 0.995)

    const all = `M-60 -60H${stage.w + 60}V${stage.h + 60}H-60Z`
    const d = (name: string, value: string) => r[name]!.setAttribute('d', value)

    // Health's wall. In the gym its doorway becomes the mirror.
    const straight = through(F, doors.arch)
    const arch = mirrored > 0.0005 ? (Object.fromEntries((Object.keys(straight) as (keyof Door)[]).map((k) => [k, lerp(straight[k], mirror[k], mirrored)])) as unknown as Door) : straight
    const [out, inn] = [doorPath(arch), doorPath(inner(arch, F.s * (1 - clamp(mirrored))))]
    d('wall1', all + out)
    d('side1', out + inn)
    d('line1', out)
    d('edge1', inn)
    r.glass!.style.display = mirrored > 0.002 ? '' : 'none'
    if (mirrored > 0.002) {
      const slid = smooth(progress(mirrored, 0.06, 0.6))
      const from = lerp(arch.x1 + 20, arch.x0 - 20, slid)
      d('cut', inn)
      d('pane', `M${from} -40H${stage.w}V${stage.h}H${from}Z`)
      d('shine', `M${from + 40} ${arch.top + 230}l66 -118M${from + 40} ${arch.top + 290}l34 -60`)
    }

    // College's.
    const door = through(M, doors.door)
    const ring = inner(door, M.s * 0.72)
    d('wall2', all + doorPath(door))
    d('side2', doorPath(door) + doorPath(ring))
    d('line2', doorPath(door))
    d('edge2', doorPath(ring))
    const y2 = M.s * doors.foot2 + M.y
    d('floor2', `M-60 ${y2.toFixed(1)}H${stage.w + 60}V${stage.h + 60}H-60Z`)

    // Money's, and the sky in its round door.
    const y3 = B.s * doors.foot3 + B.y
    d('floor3', `M-60 ${y3.toFixed(1)}H${stage.w + 60}V${stage.h + 60}H-60Z`)
    r.gate!.setAttribute('transform', poseText(mix(frames.gate.health, frames.gate, gone)))
    r.books!.setAttribute('transform', poseText(mix(frames.books.health, frames.books, gone)))
    r.coins!.setAttribute('transform', poseText(mix(frames.coins.health, frames.coins, gone)))

    const near = 1 - progress(i, 0, 0.22)
    const label = (name: string, f: typeof F, x: number, y: number) => {
      r[name]!.style.opacity = String(near)
      r[name]!.style.transform = `translate(${(f.s * x + f.x).toFixed(1)}px, ${(f.s * y + f.y).toFixed(1)}px)`
    }
    label('college', M, doors.door.x0 + 20, doors.door.top - 45)
    label('money', B, doors.door.x0 + 46, doors.door.top + 24)
    // What is in the wall goes with it.
    r.on1!.style.opacity = String(1 - progress(g.health, 0, 0.2))
    r.on1!.style.transform = F.s === 1 && !F.x && !F.y ? '' : `translate(${F.x.toFixed(1)}px, ${F.y.toFixed(1)}px) scale(${F.s.toFixed(4)})`

    // The sun crosses the window from left to right, and is low in it early and late.
    const day = (h - 12.75) / 7.5
    const dark = h < 12 ? 1 - progress(h, 4.8, 6) : progress(h, 19.9, 21) * (1 - progress(h, 28.8, 30))
    const { r: R } = doors.gate
    r.sun!.setAttribute('transform', `translate(${(clamp(day, -1, 1) * R * 0.36).toFixed(2)} ${(R * (0.02 + 0.42 * Math.min(1.2, Math.abs(day)) ** 2.4)).toFixed(2)})`)
    r.sun!.style.opacity = String(1 - progress(dark, 0, 0.6))
    const late = h
    r.moon!.setAttribute('transform', `translate(${(R * lerp(-0.3, 0.24, progress(late, 19.5, 29))).toFixed(2)} ${(R * lerp(0.1, -0.12, progress(late, 19.5, 24))).toFixed(2)})`)
    r.moon!.style.opacity = String(dark)
    r.stars!.style.opacity = String(dark)
  })

  const hot = (id: 'college' | 'money', and = '') =>
    home ? { className: `hot ${and}`, onPointerEnter: () => props.onFocus(id, true), onPointerLeave: () => props.onFocus(id, false), onClick: () => props.onGo(id) }  : { className: and }
  const name = (id: 'college' | 'money', title: string) => (
    <button
      ref={el(id) as never} type="button" className="door-name" data-door={id} style={{ color: `var(--on-${id})` }} inert={!home}
      onPointerEnter={() => props.onFocus(id, true)} onPointerLeave={() => props.onFocus(id, false)}
      onFocus={() => props.onFocus(id, true)} onBlur={() => props.onFocus(id, false)} onClick={() => props.onGo(id)}
    >
      <b>{title}</b><span>{props.status[id]}</span>
    </button>
  )
  const { r: R } = doors.gate

  return (
    <>
      <div ref={el('back') as never} className="layer" data-area="money">
        <svg className="fill" width={stage.w} height={stage.h} aria-hidden={!home}>
          <rect x={-60} y={-60} width={stage.w + 120} height={stage.h + 120} fill="var(--money)" {...hot('money')} />
          <path ref={el('floor3') as never} className="room-line" fill="var(--floor-3)" />
          <g
            ref={el('gate') as never} className="gate" data-hungry={props.hungry || undefined} data-eating={props.eating || undefined}
            {...(home ? {
              role: 'slider', tabIndex: 0, 'aria-label': 'Time of day', 'aria-valuemin': stage.from, 'aria-valuemax': stage.to, 'aria-valuenow': Math.round(props.now * 100) / 100, 'aria-valuetext': clock(props.now, true),
              onPointerDown: props.onGrab,
              onKeyDown: (e: React.KeyboardEvent) => {
                const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
                if (!by) return
                e.preventDefault()
                e.stopPropagation()
                props.onNudge(by)
              },
            } : {})}
          >
            <circle className="gate-side" cx={-5} cy={3} r={R + 13} fill="var(--money-deep)" />
            <clipPath id="gate-hole"><circle r={R} /></clipPath>
            <g clipPath="url(#gate-hole)">
              <circle r={R + 2} fill="var(--sky)" />
              <g ref={el('stars') as never} fill="var(--on-sky)">
                {stars.map((s, i) => <circle key={i} cx={s.x * R * 0.9} cy={s.y * R * 0.9} r={s.r} opacity={0.6} />)}
              </g>
              <circle ref={el('sun') as never} r={R * 0.58} fill="var(--sun)" />
              <g ref={el('moon') as never}><path transform={`scale(${(R * 0.42) / 58})`} d="M18 -55A58 58 0 1 0 52 26A47 47 0 0 1 18 -55Z" fill="var(--sun)" /></g>
            </g>
            <circle className="gate-rim" r={R} />
          </g>
          <g ref={el('coins') as never} {...hot('money')}>{props.coins}</g>
        </svg>
        {name('money', 'Money')}
        <World stage={stage} open={open.money} inside={page === 'money'} area="money" frame={() => ({ now: mix(HERE, frames.back, { ...goneOf(open, walk), health: 0 }), there: frames.back.money })}>{props.worlds.money}</World>
      </div>

      <div ref={el('mid') as never} className="layer" data-area="college">
        <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
          <path ref={el('wall2') as never} fillRule="evenodd" fill="var(--college)" {...hot('college')} />
          <path ref={el('side2') as never} fillRule="evenodd" fill="var(--college-deep)" />
          <path ref={el('floor2') as never} fill="var(--floor-2)" {...hot('college', 'room-line')} />
          <path ref={el('line2') as never} className="room-line" fill="none" />
          <path ref={el('edge2') as never} className="room-line" fill="none" />
          <g ref={el('books') as never} {...hot('college')}>{props.books}</g>
        </svg>
        {name('college', 'College')}
        <World stage={stage} open={open.college} inside={page === 'college'} area="college" frame={() => ({ now: mix(HERE, frames.mid, { ...goneOf(open, walk), health: 0 }), there: frames.mid.college })}>{props.worlds.college}</World>
      </div>

      <div ref={el('front') as never} className="layer" data-area="wall">
        <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
          <path ref={el('wall1') as never} fillRule="evenodd" fill="var(--health)" style={{ pointerEvents: home ? 'auto' : undefined }} />
          <path ref={el('side1') as never} fillRule="evenodd" fill="var(--health-deep)" style={{ pointerEvents: home ? 'auto' : undefined }} />
          <g ref={el('glass') as never} style={{ display: 'none' }}>
            <clipPath id="arch-hole"><path ref={el('cut') as never} /></clipPath>
            <g clipPath="url(#arch-hole)">
              <path ref={el('pane') as never} className="room-line" fill="var(--health-glass)" />
              <path ref={el('shine') as never} className="room-shine" />
            </g>
          </g>
          <path ref={el('edge1') as never} className="room-line" fill="none" />
          <path ref={el('line1') as never} className="room-line wide" fill="none" />
        </svg>
        <div ref={el('on1') as never} className="layer" style={{ transformOrigin: '0 0' }} inert={!home}>{props.children}</div>
      </div>
    </>
  )
}

/** Everything else in College or Money. It is on the same wall, so it comes nearer with it. */
function World({ stage, open, inside, area, frame, children }: { stage: Stage; open: MotionValue<number>; inside: boolean; area: AreaId; frame: () => { now: { s: number; x: number; y: number }; there: { s: number; x: number; y: number } }; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const [mounted, setMounted] = useState(inside)
  if (inside && !mounted) setMounted(true)
  useFrame(() => {
    const o = open.get()
    if (mounted && !inside && o < 0.02) setMounted(false)
    if (!root.current) return
    const { now, there } = frame()
    const s = now.s / there.s
    const key = `${o.toFixed(4)} ${s.toFixed(4)} ${now.x.toFixed(1)} ${stage.w}`
    if (key === last.current) return
    last.current = key
    root.current.style.opacity = String(smooth(progress(o, 0.7, 0.97)))
    root.current.style.transform = Math.abs(s - 1) < 0.0005 ? '' : `translate(${(now.x - there.x * s).toFixed(2)}px, ${(now.y - there.y * s).toFixed(2)}px) scale(${s.toFixed(4)})`
  })
  return mounted && <div ref={root} className="world" style={{ opacity: 0, transformOrigin: '0 0', color: `var(--on-${area})` }} inert={!inside}>{children}</div>
}
