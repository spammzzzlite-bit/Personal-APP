import { useEffect, useRef, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import type { AreaId } from '../modules'
import { clock } from '../data/derive'
import { type Pose, type Stage } from '../layout'
import { clamp, lerp, progress, useFrame } from '../motion'
import type { Page } from '../Header'
import { doorPath, HERE, inner, mix, through, type Doors, type Frames } from './doors'
import { goneOf, type Open, type Walk } from './useWalk'

const stars = Array.from({ length: 15 }, (_, i) => ({ x: ((i * 0.618) % 1) * 2 - 1, y: ((i * 0.7548 + 0.12) % 1) * 2 - 1, r: i % 4 ? 1.5 : 2.4 }))
const poseText = (p: Pose) => `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(4)})`

/** What lies behind the wall you stand in. */
type Behind = 'college' | 'money' | 'outreach' | 'patterns'

interface Props {
  stage: Stage
  doors: Doors
  frames: Frames
  open: Open
  walk: Walk
  hour: MotionValue<number>
  /** The hour the page shows, for the sun's label. */
  now: number
  page: Page
  reduced: boolean
  /** What stands under the name of each area, and what stands there while you point at it. */
  status: Record<Behind, ReactNode>
  /** How wide those lines may get. */
  widths: Record<Behind, number>
  onFocus: (area: AreaId, on: boolean) => void
  onGo: (to: Page) => void
  onGrab: (e: React.PointerEvent) => void
  onNudge: (by: number) => void
  /** Something is being dragged: the last door takes it away. */
  hungry: boolean
  /** Fills the last door while something is held in it. */
  eating: boolean
  books: ReactNode
  stairs: ReactNode
  letters: ReactNode
  /** On Health's wall. */
  children: ReactNode
}

/**
 * The three walls of the main page, one behind the other, with a doorway in each. Going to an area is walking to it: the
 * near walls pass you by, and its own comes up until the quiet ground of its page is there.
 */
export function Room(props: Props) {
  const { stage, doors, frames, open, walk, hour, page, reduced } = props
  const home = page === 'home'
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
    const key = [g.health, g.college, g.calendar, g.money, g.outreach, g.patterns, h].map((v) => v.toFixed(4)).join() + [stage.w, stage.h, i.toFixed(3)].join()
    if (key === last.current) return
    last.current = key

    const gone = { ...g, health: 0 }
    const F = mix(HERE, frames.front, gone)
    const M = mix(HERE, frames.mid, gone)
    const B = mix(HERE, frames.back, gone)
    const show = (name: string, on: boolean) => (r[name]!.style.visibility = on ? 'visible' : 'hidden')
    const gone1 = g.college + g.money + g.outreach + g.patterns
    const hidden = gone1 > 0.995 || g.health > 0.995 || g.calendar > 0.995
    show('front', !hidden && gone1 < 0.97)
    show('mid', !hidden && g.money + g.patterns < 0.97)
    show('back', !hidden)

    const all = `M-60 -60H${stage.w + 60}V${stage.h + 60}H-60Z`
    const d = (name: string, value: string) => r[name]!.setAttribute('d', value)

    // Health's wall.
    const arch = through(F, doors.arch)
    const [out, inn] = [doorPath(arch), doorPath(inner(arch, F.s))]
    d('wall1', all + out)
    d('side1', out + inn)
    d('line1', out)
    d('edge1', inn)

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
    r.stairs!.setAttribute('transform', poseText(mix(frames.stairs.health, frames.stairs, gone)))
    r.rack!.setAttribute('transform', poseText(mix(frames.rack.health, frames.rack, gone)))

    const near = 1 - progress(i, 0, 0.22)
    const label = (name: string, f: typeof F, x: number, y = doors.names) => {
      r[name]!.style.opacity = String(near)
      r[name]!.style.transform = `translate(${(f.s * x + f.x).toFixed(1)}px, ${(f.s * y + f.y).toFixed(1)}px)`
    }
    label('college', M, doors.books.x)
    label('money', B, doors.stairs.x)
    label('outreach', M, doors.rack.x)
    label('patterns', B, doors.gate.x - doors.gate.r - 11)
    // What is in the wall goes with it.
    r.on1!.style.opacity = String(1 - progress(g.health, 0, 0.2))
    r.on1!.style.transform = F.s === 1 && !F.x && !F.y ? '' : `translate(${F.x.toFixed(1)}px, ${F.y.toFixed(1)}px) scale(${F.s.toFixed(4)})`

    // The sun crosses the window from left to right, and is low in it early and late.
    const day = (h - 12.75) / 7.5
    const dark = h < 12 ? 1 - progress(h, 4.8, 6) : progress(h, 19.9, 21) * (1 - progress(h, 28.8, 30))
    const { r: R } = doors.gate
    r.sun!.setAttribute('transform', `translate(${(clamp(day, -1, 1) * R * 0.36).toFixed(2)} ${(R * (-0.24 + 0.42 * Math.min(1.2, Math.abs(day)) ** 2.4)).toFixed(2)})`)
    r.sun!.style.opacity = String(1 - progress(dark, 0, 0.6))
    const late = h
    r.moon!.setAttribute('transform', `translate(${(R * lerp(-0.3, 0.24, progress(late, 19.5, 29))).toFixed(2)} ${(R * lerp(-0.1, -0.24, progress(late, 19.5, 24))).toFixed(2)})`)
    r.moon!.style.opacity = String(dark)
    r.stars!.style.opacity = String(dark)
  })

  const hot = (id: Behind, and = '') =>
    home ? { className: `hot ${and}`, onPointerEnter: () => props.onFocus(id, true), onPointerLeave: () => props.onFocus(id, false), onClick: () => props.onGo(id) }  : { className: and }
  const name = (id: Behind, title: string) => (
    <button
      ref={el(id) as never} type="button" className="door-name" data-door={id} inert={!home} style={{ width: props.widths[id] }}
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
          <rect x={-60} y={-60} width={stage.w + 120} height={stage.h + 120} fill="var(--wall3)" {...hot('money')} />
          <path ref={el('floor3') as never} className="room-line" fill="var(--floor3)" />
          <g
            ref={el('gate') as never} className="gate" data-hungry={props.hungry || undefined} data-eating={props.eating || undefined}
            {...(home ? {
              role: 'slider', tabIndex: 0, 'aria-label': 'Time of day', 'aria-valuemin': stage.from, 'aria-valuemax': stage.to, 'aria-valuenow': Math.round(props.now * 100) / 100, 'aria-valuetext': clock(props.now, true),
              onPointerDown: props.onGrab, onPointerEnter: () => props.onFocus('patterns', true), onPointerLeave: () => props.onFocus('patterns', false),
              onKeyDown: (e: React.KeyboardEvent) => {
                const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
                if (!by) return
                e.preventDefault()
                e.stopPropagation()
                props.onNudge(by)
              },
            } : {})}
          >
            <circle className="gate-side" cx={-5} cy={3} r={R + 11} fill="var(--side3)" />
            <clipPath id="gate-hole"><circle r={R} /></clipPath>
            <g clipPath="url(#gate-hole)">
              <circle r={R + 2} fill="var(--sky)" />
              <g ref={el('stars') as never} fill="var(--on-sky)">
                {stars.map((s, i) => <circle key={i} cx={s.x * R * 0.9} cy={s.y * R * 0.9} r={s.r} opacity={0.6} />)}
              </g>
              <circle ref={el('sun') as never} r={R * 0.4} fill="var(--sun)" />
              <g ref={el('moon') as never}><path transform={`scale(${(R * 0.34) / 58})`} d="M18 -55A58 58 0 1 0 52 26A47 47 0 0 1 18 -55Z" fill="var(--sun)" /></g>
            </g>
            <circle className="gate-rim" r={R} />
          </g>
          <g ref={el('stairs') as never} {...hot('money')}>{props.stairs}</g>
        </svg>
        {name('money', 'Money')}
        {name('patterns', 'Patterns')}
      </div>

      <div ref={el('mid') as never} className="layer" data-area="college">
        <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
          <path ref={el('wall2') as never} fillRule="evenodd" fill="var(--wall2)" {...hot('college')} />
          <path ref={el('side2') as never} fillRule="evenodd" fill="var(--side2)" />
          <path ref={el('floor2') as never} fill="var(--floor2)" {...hot('college', 'room-line')} />
          <path ref={el('line2') as never} className="room-line" fill="none" />
          <path ref={el('edge2') as never} className="room-line" fill="none" />
          <g ref={el('books') as never} {...hot('college')}>{props.books}</g>
          <g ref={el('rack') as never} {...hot('outreach')}>{props.letters}</g>
        </svg>
        {name('college', 'College')}
        {name('outreach', 'Outreach')}
      </div>

      <div ref={el('front') as never} className="layer" data-area="wall">
        <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
          <path ref={el('wall1') as never} fillRule="evenodd" fill="var(--wall1)" style={{ pointerEvents: home ? 'auto' : undefined }} />
          <path ref={el('side1') as never} fillRule="evenodd" fill="var(--side1)" style={{ pointerEvents: home ? 'auto' : undefined }} />
          <path ref={el('edge1') as never} className="room-line" fill="none" />
          <path ref={el('line1') as never} className="room-line wide" fill="none" />
        </svg>
        <div ref={el('on1') as never} className="layer" style={{ transformOrigin: '0 0' }} inert={!home}>{props.children}</div>
      </div>
    </>
  )
}
