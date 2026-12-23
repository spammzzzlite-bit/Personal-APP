import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import { lerp, progress, useFrame } from '../motion'
import { axis, ground, hourX, named, type Stage } from '../layout'
import { clock, isMoment, type Live, type Snapshot } from '../data/derive'
import { status } from '../data/copy'
import type { AreaId } from '../data/sample'
import type { Place } from '../health/sides'
import { Row } from './Row'

interface Props {
  stage: Stage
  data: Snapshot
  hour: MotionValue<number>
  /** 1 in every area, 0 on the main page, where the floor is deep and the day stands on it (home/Floor.tsx). */
  inside: MotionValue<number>
  /** 1 when the calendar is open: the ground fills the screen. */
  open: MotionValue<number>
  page: AreaId | 'home'
  area: AreaId | null
  /** The place in Health you are in. */
  place?: Place
  /** 1 where the quiet ground of the new places covers it, which have no hours along the bottom. */
  away: () => number
  /** That it is, or will be in a moment. */
  gone: boolean
  /** The meal being changed, which is shown by what lies on the line. */
  hide?: string
  picked: string | null
  /** The height your feet are at. The ground is in front of you once you stand behind it. */
  feet: MotionValue<number>
  onFocus: (on: boolean) => void
  onPick: (id: string | null) => void
  /** Opens a page, and the workout or meal if one was clicked. */
  onOpen: (area: AreaId, entry?: Live) => void
  /** The day shown along the ground, 0 for today. In Health you can look at others. */
  offset: number
  dayName: string
  /** Lies on the line of the day. */
  children?: ReactNode
  onGrab: (e: React.PointerEvent) => void
  onNudge: (by: number) => void
}

/** The calendar is the ground everything stands on. Inside every area, today runs along it. */
export function Ground(props: Props) {
  const { stage, data, hour, inside, open, page, picked, onPick, onOpen, offset } = props
  const land = useRef<SVGPathElement>(null)
  const today = useRef<HTMLDivElement>(null)
  const hours = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLButtonElement>(null)
  const small = useRef<HTMLButtonElement>(null)
  const past = useRef<HTMLElement>(null)
  const ahead = useRef<HTMLElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const isOpen = page === 'calendar'
  /** The line of today is only there inside an area. */
  const [lined, setLined] = useState(page !== 'home')
  if (page !== 'home' && !lined) setLined(true)

  const { x0, x1 } = axis(stage)
  const g = ground(stage)

  useFrame(() => {
    const i = inside.get()
    const c = open.get()
    const h = hour.get()
    const behind = i > 0.9 || (i > 0.02 && props.feet.get() < lerp(g.home, g.inside, i) - 2)
    const there = 1 - props.away()
    const key = [i.toFixed(4), c.toFixed(4), there.toFixed(4), h.toFixed(3), stage.w, stage.h, stage.from, stage.to, lined, offset, behind].join()
    if (key === last.current) return
    last.current = key

    const top = lerp(lerp(g.home, g.inside, i), -80, c)
    land.current!.setAttribute('d', `M-20 ${top}H${stage.w + 20}V${stage.h + 40}H-20Z`)
    land.current!.style.visibility = behind && there ? 'visible' : 'hidden'
    land.current!.style.opacity = String(there)

    // In the Calendar the day has windows of its own.
    const shown = progress(i, 0.45, 0.85) * (1 - progress(c, 0, 0.35)) * there
    today.current!.style.transform = `translateY(${g.line}px)`
    hours.current!.style.transform = `translateY(${g.line - 40}px)`
    for (const el of [today.current!, hours.current!]) {
      el.style.opacity = String(shown)
      el.style.visibility = shown ? 'visible' : 'hidden'
    }
    label.current!.style.opacity = String(1 - progress(i, 0, 0.3))
    small.current!.style.opacity = String(progress(i, 0.6, 1) * (1 - progress(c, 0, 0.4)) * there)

    const x = hourX(stage, h)
    // The marker takes the place of the hour label it stands on.
    for (const el of hours.current!.children as HTMLCollectionOf<HTMLElement>) {
      el.style.opacity = String(offset ? 1 : progress(Math.abs(el.offsetLeft - x), 24, 34))
    }
    // A day that is over is a solid line, with no marker on it.
    const reach = offset ? x1 - x0 : x - x0
    past.current!.style.width = `${reach}px`
    ahead.current!.style.clipPath = `inset(0 0 0 ${reach}px)`
    knob.current!.style.visibility = offset ? 'hidden' : 'visible'
    knob.current!.style.transform = `translateX(${x}px)`
    if (lined && page === 'home' && i < 0.02) setLined(false)
  })

  // Inside a module its own entries stand out; one of them leads on to the calendar.
  const openEntry = (x: Live) => onOpen(x.workout || isMoment(x) ? 'health' : 'calendar', x)
  const focus = {
    onPointerEnter: () => props.onFocus(true),
    onPointerLeave: () => props.onFocus(false),
    onFocus: () => props.onFocus(true),
    onBlur: () => props.onFocus(false),
  }
  const entries = useMemo(() => data.live.filter((x) => x.day === offset && x.id !== props.hide), [data.live, offset, props.hide])

  return (
    <div className="layer ground" style={{ color: 'var(--on-calendar)' }}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <path ref={land} className="land" fill="var(--calendar)" style={{ pointerEvents: page === 'home' || props.gone ? 'none' : 'auto' }} />
      </svg>

      <div ref={hours} className="hours" aria-hidden="true">
        {named(stage).map((h) => (
          <span key={h} style={{ left: hourX(stage, h) }}>{clock(h, true).replace(/:00/, '')}</span>
        ))}
      </div>

      <div ref={today} className="row today" inert={page === 'home' || isOpen || props.gone}>
        <i ref={ahead} className="line ahead" style={{ left: x0, width: x1 - x0 }} />
        <i ref={past} className="line" style={{ left: x0 }} />
        {lined && !isOpen && <Row stage={stage} picked={picked} onPick={onPick} onOpen={openEntry} area={props.area} place={props.place} entries={entries} />}
        {props.children}
        <div
          ref={knob}
          className="knob"
          role="slider"
          tabIndex={0}
          aria-label="Time of day"
          aria-valuemin={stage.from}
          aria-valuemax={stage.to}
          aria-valuenow={Math.round(data.hour * 100) / 100}
          aria-valuetext={clock(data.hour, true)}
          onPointerDown={props.onGrab}
          onKeyDown={(e) => {
            const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
            if (!by) return
            e.preventDefault()
            e.stopPropagation()
            props.onNudge(by)
          }}
        >
          <i />
        </div>
      </div>

      <button ref={label} type="button" className="door-name ground-label" data-door="calendar" style={{ top: stage.h - 84 }} inert={page !== 'home'} {...focus} onClick={() => onOpen('calendar')}>
        <b>Calendar</b><span>{status('calendar', data)}</span>
      </button>
      <button ref={small} type="button" className="strip-label" style={{ top: g.inside + 22 }} inert={page === 'home' || isOpen || props.gone} onClick={() => onOpen('calendar')}>
        <b>{offset ? props.dayName : 'Today'}</b>
        <span>{offset ? 'Click for the calendar' : status('calendar', data)}</span>
      </button>
    </div>
  )
}
