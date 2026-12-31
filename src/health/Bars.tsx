import { useEffect, useRef, useState } from 'react'
import { addDays, dayText, fromKey } from '../data/dates'
import { MARGIN, type Stage } from '../layout'
import { clamp } from '../motion'
import { deskPlaces, slimPlaces } from './places'
import { DAYS } from './useDays'

export interface Bar {
  /** How high it is, in whatever the place counts. */
  value: number
  /** Its colour class. Without one it is the full colour. */
  tone?: string
  /** For a bar of three colours: where the second and the third begin, from below, as shares of it. */
  parts?: [number, number]
  /** What was done, for the note above it. Empty when nothing was. */
  words: string
  /** Something of that day isn't known, so it ends in dashes. */
  open?: boolean
  /** Steps back while something else is pointed at. */
  dim?: boolean
}
/** What is being written down: it stands on its day, and can be pulled up, down and to another day. */
export interface Pulled {
  date: string
  value: number
  step: number
  least: number
  most: number
  /** What it says beside your hand. */
  words: string
  onPull: (value: number) => void
}
/** A line at the height you want to get to. It can be pulled. */
export interface Line {
  on: (date: string) => number | null
  step: number
  least: number
  most: number
  words: (value: number) => string
  /** `done` is when you let go. */
  onPull: (value: number, done: boolean) => void
}
export interface BarsProps {
  stage: Stage
  today: string
  /** How many days ago the last bar is. */
  back: number
  /** The day everything on the page is seen from. */
  day: string
  pinned: string | null
  bar: (date: string) => Bar
  /** The least the highest bar stands for, so that one short day doesn't fill the screen. */
  floor: number
  pulled?: Pulled | null
  line?: Line | null
  burst?: { key: number; date: string } | null
  onHover: (date: string | null) => void
  onChoose: (date: string) => void
  /** Running along the bars with the button down. */
  onRun: (date: string) => void
  onBack: (to: (back: number) => number) => void
  label: string
  /** A slim row that grows while you point at it, where the page itself has the room. */
  slim?: boolean
}

/**
 * The last 28 days, one bar each, along the bottom of every place. The bars stay and only change what they stand for.
 * Point at one, or run along them, and the whole page is as it was on that day. A click stays there.
 */
export function Bars({ stage, today, back, day, pinned, bar, floor, pulled, line, burst, onHover, onChoose, onRun, onBack, label, slim = false }: BarsProps) {
  const [grown, setGrown] = useState(false)
  const { top, base, height } = slim ? slimPlaces(stage, grown) : deskPlaces(stage)
  const width = (stage.w - 2 * MARGIN) / DAYS
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1 - back))
  const all = days.map(bar)
  /** The scale stands still while a bar is being pulled, or it would run away from your hand. */
  const [held, setHeld] = useState<number | null>(null)
  const wanted = days.map((date) => line?.on(date) ?? null)
  const most = Math.max(...all.map((b, i) => Math.max(b.value + (pulled?.date === days[i] ? pulled.value : 0), wanted[i] ?? 0)))
  // Pulled up to the top, its bar stays there and the others give way. So it never covers what stands above.
  const high = Math.max(held ?? floor, most)
  const tall = (value: number) => (value > 0 ? Math.max(5, (value / high) * height) : 0)
  const wheel = useRef(0)
  const run = useRef<{ x: number; ran: boolean } | null>(null)
  const ran = useRef(false)
  const el = useRef<HTMLDivElement>(null)
  const earlier = useRef<HTMLButtonElement>(null)
  const dayAt = (px: number) => days[Math.floor((px / stage.k - MARGIN) / width)]

  useEffect(() => {
    if (!burst) return
    const at = el.current?.querySelector(`[data-date="${burst.date}"] .bar-solid`)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    at?.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 700, easing: 'ease-out' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burst?.key])

  const latest = useRef({ pulled, onChoose, line })
  latest.current = { pulled, onChoose, line }
  /** While the line is in your hand it says what it is at. */
  const [aiming, setAiming] = useState(false)
  const goal = wanted.at(-1) ?? null
  const grabLine = (e: React.PointerEvent) => {
    if (e.button || goal === null) return
    e.preventDefault()
    e.stopPropagation()
    const from = e.clientY
    let value = goal
    setHeld(high)
    setAiming(true)
    document.documentElement.classList.add('stretching')
    const move = (ev: PointerEvent) => {
      const { step, least, most: top } = line!
      value = clamp(Math.round((goal + ((from - ev.clientY) / stage.k / height) * high) / step) * step, least, top)
      latest.current.line?.onPull(value, false)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('stretching')
      setHeld(null)
      setAiming(false)
      latest.current.line?.onPull(value, true)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const grab = (e: React.PointerEvent) => {
    if (e.button || !pulled) return
    e.preventDefault()
    e.stopPropagation()
    const from = { x: e.clientX, y: e.clientY, value: pulled.value, date: pulled.date }
    const { step } = pulled
    // Something longer or shorter than you can pull to is not cut off by touching it.
    const [least, longest] = [Math.min(pulled.least, pulled.value), Math.max(pulled.most, pulled.value)]
    let way: 'up' | 'along' | null = null
    setHeld(high)
    const move = (ev: PointerEvent) => {
      const [dx, dy] = [(ev.clientX - from.x) / stage.k, (from.y - ev.clientY) / stage.k]
      if (!way) {
        if (Math.hypot(dx, dy) < 5) return
        way = Math.abs(dx) > Math.abs(dy) ? 'along' : 'up'
        document.documentElement.classList.add(way === 'up' ? 'stretching' : 'grabbing')
      }
      if (way === 'up') return latest.current.pulled?.onPull(clamp(Math.round((from.value + (dy / height) * high) / step) * step, least, longest))
      const to = dayAt(ev.clientX)
      if (to && to !== latest.current.pulled?.date) latest.current.onChoose(to)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('stretching', 'grabbing')
      setHeld(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** The note above a bar: of the day you point at or are on, unless it is today without a reason. */
  const noted = pulled ? days.indexOf(pulled.date) : day !== today || pinned ? days.indexOf(day) : -1
  const words = noted < 0 ? '' : pulled ? pulled.words : all[noted].words
  const title = noted < 0 ? '' : days[noted] === today ? 'Today' : dayText(days[noted], today)
  const end = noted < 3 ? 'left' : noted > DAYS - 4 ? 'right' : undefined
  /** It stands clear of every bar under it. */
  const wide = Math.ceil(((title.length + words.length) * 7.4 + 8) / width)
  const under = noted < 0 ? [] : days.map((date, i) => (Math.abs(i - noted) <= (end ? wide : wide / 2 + 0.5) ? tall(all[i].value + (pulled?.date === date ? pulled.value : 0)) : 0))
  const stands = Math.max(0, ...under)

  return (
    <div
      ref={el} className="bars" role="group" aria-label={label} data-held={held !== null || undefined} data-slim={slim || undefined} data-grown={(slim && grown) || undefined}
      style={{ top, height: stage.h - top }}
      onPointerEnter={() => slim && setGrown(true)}
      onPointerLeave={() => { onHover(null); setGrown(false) }}
      onFocus={(e) => slim && e.target.matches(':focus-visible') && setGrown(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setGrown(false)}
      onPointerDown={(e) => {
        if (e.button) return
        ran.current = false
        run.current = { x: e.clientX, ran: false }
        window.addEventListener('pointerup', () => (run.current = null), { once: true })
      }}
      onPointerMove={(e) => {
        const r = run.current
        if (!r || (!r.ran && Math.abs(e.clientX - r.x) < 7)) return
        r.ran = ran.current = true
        const to = dayAt(e.clientX)
        if (to) onRun(to)
      }}
      onWheel={(e) => {
        wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        const by = Math.trunc(wheel.current / 26)
        if (!by) return
        wheel.current -= by * 26
        onHover(null)
        onBack((b) => Math.max(0, b - by))
      }}
    >
      {slim && grown && <i className="bars-ground" />}
      <i className="bars-base" style={{ top: base - top, left: MARGIN, right: MARGIN }} />
      <button type="button" className="bars-more" style={{ left: 10, top: base - top + 9 }} ref={earlier} aria-label="Earlier days" onClick={() => onBack((b) => b + 14)}><Way /></button>
      {days.map((date, i) => {
        const { value, tone, parts, words: what, dim, open } = all[i]
        const d = fromKey(date)
        const named = i === 0 || d.getDate() === 1
        const year = i === 0 && date.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined
        return (
          <button
            key={i} type="button" className="bar-day" data-date={date} style={{ left: MARGIN + i * width, width, '--nth': i } as React.CSSProperties}
            data-here={(pulled?.date ?? pinned ?? today) === date || undefined} data-seen={day === date || undefined} data-dim={dim || undefined} data-monday={(d.getDay() === 1 && i > 0) || undefined} data-later={date > day || undefined}
            aria-label={`${dayText(date, today)}${what ? `, ${what}` : ''}`} aria-pressed={pinned === date}
            // Only when you move: bars that come up under your hand, like on the way in from the Calendar, don't change the day.
            onPointerMove={(e) => day !== date && (e.movementX || e.movementY) && onHover(date)} onPointerDown={(e) => e.preventDefault()}
            // Running along the bars ends in a click too, which must not let go of the day again.
            onClick={() => (ran.current ? (ran.current = false) : onChoose(date))}
          >
            <i className={`bar-solid ${parts ? 'three' : tone ?? 'c0'}`} style={{ height: tall(value), bottom: stage.h - base, ...(parts ? { '--one': parts[0], '--two': parts[1] } : {}) } as React.CSSProperties} />
            {open && <i className="bar-open" style={{ height: 13, bottom: stage.h - base + (value ? tall(value) : 0) }} />}
            {wanted[i] !== null && <i className="bar-goal" data-first={(wanted[i - 1] ?? null) === null || undefined} style={{ bottom: stage.h - base + tall(wanted[i]!) }} />}
            <span className="bar-date" style={{ top: base - top + 9 }}>{named ? d.toLocaleDateString(undefined, { month: 'short', ...(year ? { year } : { day: 'numeric' }) }) : d.getDate()}</span>
          </button>
        )
      })}
      {/* It is one bar for all days, so that it glides from one to the next. */}
      {pulled && noted >= 0 && (
        <i className="bar-own" style={{ left: MARGIN + noted * width + 5, width: width - 10, height: tall(pulled.value), bottom: stage.h - base + (all[noted].value ? tall(all[noted].value) + 3 : 0) }} onPointerDown={grab}><i /></i>
      )}
      {line && goal !== null && back === 0 && (!slim || grown) && (
        <span
          className="goal-grip" role="slider" tabIndex={0} data-arrows aria-label="Target" aria-valuemin={line.least} aria-valuemax={line.most} aria-valuenow={goal} aria-valuetext={line.words(goal)}
          style={{ left: stage.w - MARGIN + 2, top: base - top - tall(goal) }} onPointerDown={grabLine}
          onKeyDown={(e) => {
            const by = { ArrowUp: line.step, ArrowDown: -line.step }[e.key]
            if (!by) return
            e.preventDefault()
            line.onPull(clamp(goal + by, line.least, line.most), true)
          }}
        ><i />{aiming && <b>{line.words(goal)}</b>}</span>
      )}
      {noted >= 0 && !aiming && (!slim || grown) && (
        <div className="bar-note" data-end={end} style={{ ...(end === 'left' ? { left: MARGIN } : end === 'right' ? { right: MARGIN } : { left: MARGIN + (noted + 0.5) * width }), top: base - top - stands - (pulled ? 20 : 8) }} aria-hidden="true">
          <b>{title}</b>{words && <span>{words}</span>}
        </div>
      )}
      {back > 0 && <button type="button" className="bars-more later" style={{ right: 10, top: base - top + 9 }} aria-label="Later days" onClick={() => { if (back <= 14) earlier.current?.focus({ preventScroll: true }); onBack((b) => Math.max(0, b - 14)) }}><Way /></button>}
    </div>
  )
}

const Way = () => <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true"><path d="M7.5 2L2.5 7L7.5 12" /></svg>
