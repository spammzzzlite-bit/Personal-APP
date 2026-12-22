import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { animate, motionValue, useReducedMotion, type MotionValue } from 'motion/react'
import { clamp, lerp, progress, smooth, useFrame } from '../motion'
import { axis, CALENDAR, calendarRow, DAY, ground, hourX, type Stage } from '../layout'
import { clock, dayDate, isMoment, type Live, type Snapshot } from '../data/derive'
import { status } from '../data/copy'
import type { AreaId } from '../data/sample'
import type { Place } from '../health/sides'
import { Row, type RowMode } from './Row'

const HOURS = [6, 9, 12, 15, 18, 21, 24]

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
  const band = useRef<HTMLDivElement>(null)
  const today = useRef<HTMLDivElement>(null)
  const hours = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLButtonElement>(null)
  const small = useRef<HTMLButtonElement>(null)
  const week = useRef<HTMLDivElement>(null)
  const past = useRef<HTMLElement>(null)
  const ahead = useRef<HTMLElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const last = useRef('')
  const isOpen = page === 'calendar'
  const [mounted, setMounted] = useState(isOpen)
  if (isOpen && !mounted) setMounted(true)
  /** The day in the top row of the calendar, and where the rows are on their way to it. */
  const [first, setFirst] = useState(CALENDAR.first)
  const [roll] = useState(() => motionValue<number>(CALENDAR.first))
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) roll.jump(first)
    else animate(roll, first, { type: 'spring', stiffness: 260, damping: 32 })
  }, [first, reduced, roll])
  useEffect(() => {
    if (!isOpen) return
    // It always opens on today.
    setFirst(CALENDAR.first)
    roll.jump(CALENDAR.first)
    let sum = 0
    const by = (days: number) => setFirst((now) => clamp(now + days, CALENDAR.earliest, CALENDAR.latest))
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || (e.target as Element).closest?.('[role="dialog"]')) return
      sum += e.deltaY * (e.deltaMode === 1 ? 32 : 1)
      const days = Math.trunc(sum / 50)
      sum -= days * 50
      if (days) by(days)
    }
    const onKey = (e: KeyboardEvent) => {
      const days = { ArrowDown: 1, ArrowUp: -1, PageDown: 7, PageUp: -7 }[e.key]
      if (!days || e.defaultPrevented || (e.target as Element).closest?.('[role="dialog"], [role="slider"], input')) return
      e.preventDefault()
      by(days)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, roll])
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
    const key = [i.toFixed(4), c.toFixed(4), h.toFixed(3), stage.w, stage.h, mounted, lined, offset, behind, roll.get().toFixed(3)].join()
    if (key === last.current) return
    last.current = key

    const top = lerp(lerp(g.home, g.inside, i), -80, c)
    land.current!.setAttribute('d', `M-20 ${top}H${stage.w + 20}V${stage.h + 40}H-20Z`)
    land.current!.style.visibility = behind ? 'visible' : 'hidden'

    const rolled = roll.get()
    const row = calendarRow(stage, -rolled)
    // Today rolls out of sight with the other days.
    const seen = c < 0.5 ? 1 : clamp(1 - rolled) * clamp(rolled + CALENDAR.rows)
    const line = lerp(g.line, row.line, c)
    today.current!.style.transform = `translateY(${line}px)`
    today.current!.parentElement!.style.setProperty('--grow', String(smooth(progress(c, 0.7, 1))))
    band.current!.style.transform = `translateY(${row.top}px)`
    const settled = progress(c, 0.74, 1)
    band.current!.style.opacity = String(settled * seen)
    today.current!.style.setProperty('--bed', `color-mix(in srgb, var(--calendar-deep) ${settled * 100}%, var(--calendar))`)
    hours.current!.style.transform = `translateY(${lerp(line - 40, calendarRow(stage, 0).top - 20, c)}px)`

    label.current!.style.opacity = String(1 - progress(i, 0, 0.3))
    const shown = progress(i, 0.45, 0.85)
    for (const [el, by] of [[today.current!, shown * seen], [hours.current!, shown]] as const) {
      el.style.opacity = String(by)
      el.style.visibility = by ? 'visible' : 'hidden'
    }
    small.current!.style.opacity = String(progress(i, 0.6, 1) * (1 - progress(c, 0, 0.4)))

    const x = hourX(stage, h)
    // The marker takes the place of the hour label it stands on.
    for (const el of hours.current!.children as HTMLCollectionOf<HTMLElement>) {
      el.style.opacity = String(c > 0.5 || offset ? 1 : progress(Math.abs(el.offsetLeft - x), 24, 34))
    }
    // A day that is over is a solid line, with no marker on it.
    const reach = offset ? x1 - x0 : x - x0
    past.current!.style.width = `${reach}px`
    ahead.current!.style.clipPath = `inset(0 0 0 ${reach}px)`
    knob.current!.style.visibility = offset ? 'hidden' : 'visible'
    knob.current!.style.transform = `translateX(${x}px)`

    if (week.current) {
      const shown = progress(c, 0.74, 1)
      week.current.style.opacity = String(shown)
      // Days unfold away from today.
      week.current.style.setProperty('--unfold', String(1 - shown))
      week.current.style.setProperty('--roll', `${(-(rolled - CALENDAR.first) * calendarRow(stage, 0).height).toFixed(1)}px`)
    }
    if (mounted && !isOpen && c < 0.02) setMounted(false)
    if (lined && page === 'home' && i < 0.02) setLined(false)
  })

  const rows = useMemo(
    () => Array.from({ length: CALENDAR.rows + 14 }, (_, i) => first - 7 + i).map((day) => ({ day, entries: data.live.filter((x) => x.day === day) })),
    [data.live, first],
  )
  const mode: RowMode = isOpen ? 'calendar' : 'inside'
  // Inside a module its own entries stand out; one of them leads on to the calendar.
  const openEntry = (x: Live) => onOpen(x.workout || isMoment(x) ? 'health' : 'calendar', x)
  const focus = {
    onPointerEnter: () => props.onFocus(true),
    onPointerLeave: () => props.onFocus(false),
    onFocus: () => props.onFocus(true),
    onBlur: () => props.onFocus(false),
  }
  const entries = useMemo(() => data.live.filter((x) => x.day === offset && x.id !== props.hide), [data.live, offset, props.hide])
  const rowProps = { stage, mode, picked, onPick, onOpen: openEntry }

  return (
    <div className="layer ground" data-mode={mode} style={{ color: 'var(--on-calendar)' }}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <path ref={land} className="land" fill="var(--calendar)" style={{ pointerEvents: page === 'home' ? 'none' : 'auto' }} />
      </svg>
      <div ref={band} className="band" style={{ height: calendarRow(stage, 0).height }} />

      {mounted && (
        <div ref={week} className="week" inert={!isOpen} style={{ opacity: 0 }}>
          {HOURS.map((h) => (
            <i key={h} className="grid" style={{ left: hourX(stage, h), top: calendarRow(stage, 0).top, height: stage.h - 30 - calendarRow(stage, 0).top }} />
          ))}
          <div className="rows">
            {rows.map(({ day, entries }) => {
              const date = dayDate(day)
              return (
                <div
                  key={day}
                  className="row"
                  inert={day < first || day >= first + CALENDAR.rows}
                  style={{ top: calendarRow(stage, day - CALENDAR.first).line, transform: `translateY(calc(var(--roll) + var(--unfold) * ${-day * 26}px))` }}
                >
                  <div className="row-day" data-today={day === 0 || undefined}>
                    <b>{day === 0 ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'long' })}</b>
                    <span>{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                  </div>
                  {day !== 0 && (
                    <>
                      <i className={day < 0 ? 'line' : 'line ahead'} style={{ left: x0, width: x1 - x0 }} />
                      <Row {...rowProps} mode="calendar" area={null} entries={entries} />
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div ref={hours} className="hours" aria-hidden="true">
        {HOURS.map((h) => (
          <span key={h} style={{ left: hourX(stage, h) }}>{clock(h, true).replace(/:00/, '')}</span>
        ))}
      </div>

      <div ref={today} className="row today" inert={page === 'home'}>
        <i ref={ahead} className="line ahead" style={{ left: x0, width: x1 - x0 }} />
        <i ref={past} className="line" style={{ left: x0 }} />
        {lined && <Row {...rowProps} area={mode === 'calendar' ? null : props.area} place={props.place} entries={entries} />}
        {props.children}
        <div
          ref={knob}
          className="knob"
          role="slider"
          tabIndex={0}
          aria-label="Time of day"
          aria-valuemin={DAY.from}
          aria-valuemax={DAY.to}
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
      <button ref={small} type="button" className="strip-label" style={{ top: g.inside + 22 }} inert={page === 'home' || isOpen} onClick={() => onOpen('calendar')}>
        <b>{offset ? props.dayName : 'Today'}</b>
        <span>{offset ? 'Click for the calendar' : status('calendar', data)}</span>
      </button>
    </div>
  )
}
