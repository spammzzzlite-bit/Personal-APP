import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { still } from '../calendar/Answers'
import { addDays, daysBetween, dayText } from '../data/dates'
import { clamp } from '../motion'
import { kmOf, kmText } from '../steps/walks'
import { Thumb } from '../Thumb'
import { weightText } from '../weight/trend'
import { usualText } from './asks'
import { Target } from './Figure'
import { Machine, minuteAt, ringOf, spotOn, turned, THICK, TURN_STEPS, wideOf, type ConsolePlaces } from './machine'
import { SleepFigure, StepsFigure, WaterFigure, WeightFigure } from './Numbers'
import { HEADING, LITRES, roomFor, type Box } from './places'
import { follow } from './pull'
import { atText, steadyText, type Night } from './sleep'
import { PillStrip } from './PillStrip'
import { mlText, spans, type Habits } from './useHabits'

const QUARTER = 15
/** What a hand on the clock snaps to, in minutes. */
const SNAP = 5
/** The longest night the clock can show, a little less than once round. */
const ROUND = 715

/**
 * Daily: one faceplate with a control for each thing. The night is turned on a clock, the weight flicked on a drum, the water pulled up in a tank, the
 * steps wound on with a wheel, and what you take is pressed out of its strip. Large pages and small windows have the same one, only in other places.
 */
export function Console({ habits, places: p, k = 1, small = false, count }: { habits: Habits; places: ConsolePlaces & { strip?: Box }; k?: number; small?: boolean; /** Under the steps, in place of what is usual. */ count?: ReactNode }) {
  const { day, on, unit, spots, usual, offers, usuals4, dosesBy } = habits
  const live = day === on
  const field = useRef<HTMLDivElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const machine = useRef<Machine>(null)
  const [held, setHeld] = useState<'night' | 'weight' | 'water' | 'steps' | null>(null)

  const night = habits.slept(day)
  const latest = habits.latestOn(on)
  /** While there is no night the two hands wait at your usual one, or where most nights are. */
  const wait = useMemo((): Night => { if (offers.sleep) return offers.sleep; const to = Math.min(510, latest); return { from: Math.min(60, to - 60), to } }, [offers.sleep, latest])
  const shownNight = night ?? wait
  const heavy = habits.heavy(day)
  const trend = habits.trendOn(day)
  const waitWeight = offers.weight ?? trend ?? (unit === 'kg' ? 70 : 154)
  const ml = habits.amount('water', day)
  const thirst = habits.aimOn('water', day)
  const [frozen, setFrozen] = useState<number | null>(null)
  const holds = frozen ?? roomFor(Math.max(ml * 1.02, offers.water ?? 0, (thirst ?? 0) * 1.02), LITRES)
  const walked = habits.amount('steps', day)
  const before = useMemo(() => spots.filter((s) => s.date < day && daysBetween(s.date, day) <= 28).map((s) => s.value), [spots, day])

  // Built anew only when there is other room for it, and before it is shown anything.
  const shape = JSON.stringify(p)
  useLayoutEffect(() => { const m = (machine.current ??= new Machine(art.current!)); m.build(p) }, [shape]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => () => { machine.current?.stop(); machine.current = null }, [])
  useLayoutEffect(() => {
    machine.current!.show({
      night, wait, usual: usual && usual.nights >= 4 ? usual : null, weight: heavy, waitWeight, unit, before, aimWeight: habits.aimOn('weight', day),
      ml, holds, usualMl: live ? offers.water : null, aimMl: thirst, steps: walked, usualSteps: live ? offers.steps : null,
    })
  })

  const grab = (e: React.PointerEvent, what: NonNullable<typeof held>, move: (at: { x: number; y: number }, by: { x: number; y: number }) => void, end: (moved: boolean, off: boolean) => void, look: string) => {
    if (e.button || !live) return null
    e.stopPropagation()
    setHeld(what)
    ;(e.currentTarget as HTMLElement).focus?.({ preventScroll: true })
    return follow(e, k, field.current!, { move, end: (moved, off) => { setHeld(null); end(moved, off) } }, look)
  }

  // The night.
  const fits = (n: Night) => n.to - n.from >= 60 && n.to - n.from <= ROUND && n.to >= 240 && n.to <= latest && n.from >= -360
  const turn = (e: React.PointerEvent, part: 'from' | 'to' | 'all') => {
    const was = shownNight
    let now: Night | null = null
    let [last, sum] = [0, 0]
    const start = grab(e, 'night', (at) => {
      const m = minuteAt(p.clock, at.x, at.y)
      sum += turned(last, m, 720)
      last = m
      const by = Math.round(sum / SNAP) * SNAP
      const long = was.to - was.from
      const next: Night = part === 'all' ? { from: clamp(was.from + by, Math.max(-360, 240 - long), latest - long), to: 0 } : part === 'from' ? { from: clamp(was.from + by, Math.max(-360, was.to - ROUND), was.to - 60), to: was.to } : { from: was.from, to: clamp(was.to + by, Math.max(240, was.from + 60), Math.min(latest, was.from + ROUND)) }
      if (part === 'all') next.to = next.from + long
      if (next.to <= next.from) return
      now = next
      habits.rest(now, { done: false })
    }, (_, off) => { if (now) habits.rest(off ? night : now) }, 'grabbing')
    if (start) last = minuteAt(p.clock, start.x, start.y)
  }
  const nudge = (e: React.KeyboardEvent, part: 'from' | 'to') => {
    const by = { ArrowLeft: -QUARTER, ArrowRight: QUARTER, ArrowDown: -60, ArrowUp: 60 }[e.key]
    if (!by || !live) return
    e.preventDefault()
    e.stopPropagation()
    const next = { from: shownNight.from, to: shownNight.to, [part]: shownNight[part] + by }
    if (fits(next)) habits.rest(next)
  }
  const ring = ringOf(p.clock)
  const arc = (() => {
    const [x0, y0] = spotOn(p.clock, shownNight.from, ring)
    const long = Math.min(719, shownNight.to - shownNight.from)
    const [x1, y1] = spotOn(p.clock, shownNight.from + long, ring)
    return `M${x0} ${y0}A${ring} ${ring} 0 ${long > 360 ? 1 : 0} 1 ${x1} ${y1}`
  })()

  // The scale. It runs on a little when you flick it.
  const spin = (e: React.PointerEvent) => {
    const was = heavy ?? waitWeight
    let now = was
    let turnedIt = false
    let [speed, x, t] = [0, e.clientX, e.timeStamp]
    const seen = (ev: PointerEvent) => { const d = Math.max(1, ev.timeStamp - t); speed = speed * 0.5 + ((ev.clientX - x) / k / d) * 0.5; x = ev.clientX; t = ev.timeStamp }
    window.addEventListener('pointermove', seen)
    const started = grab(e, 'weight', (_, by) => { if (!(turnedIt ||= Math.abs(by.x) > 4)) return; now = Math.round((was - by.x / wideOf(unit)) * 10) / 10; habits.weigh(now, { done: false }) }, (_, off) => {
      window.removeEventListener('pointermove', seen)
      if (!turnedIt) return
      if (off) return habits.weigh(heavy)
      const on = performance.now() - t > 80 ? 0 : clamp(speed * (unit === 'kg' ? 0.7 : 1.5), unit === 'kg' ? -2.5 : -5, unit === 'kg' ? 2.5 : 5)
      habits.weigh(Math.round((now - (Math.abs(on) < 0.25 ? 0 : on)) * 10) / 10)
    }, 'widening')
    if (!started) window.removeEventListener('pointermove', seen)
  }

  // The water. What you take hold of is the level, wherever you press.
  const pull = (e: React.PointerEvent) => {
    const was = ml || (live && offers.water) || 0
    let now = ml
    let last = { x: 0, y: 0 }
    const start = grab(e, 'water', (at, by) => {
      now = clamp(Math.round((was - (by.y / (p.tank.height * 0.94)) * holds) / 50) * 50, 0, holds)
      machine.current?.stir((at.x - p.tank.left) / p.tank.width, (at.x - last.x) * 5 + (at.y - last.y) * 2)
      last = at
      habits.put('water', now, { done: false })
    }, (moved, off) => { setFrozen(null); if (moved) habits.put('water', off ? ml : now) }, 'stretching')
    if (start) { last = start; setFrozen(holds) }
  }

  // The steps.
  const wind = (e: React.PointerEvent) => {
    const at = (h: { x: number; y: number }) => (Math.atan2(h.y - p.wheel.y, h.x - p.wheel.x) / (2 * Math.PI)) * TURN_STEPS
    const was = walked || (live && offers.steps) || 0
    let now = walked
    let [last, sum] = [0, 0]
    const start = grab(e, 'steps', (h) => {
      const a = at(h)
      sum += turned(last, a, TURN_STEPS)
      last = a
      now = Math.max(0, Math.round((was + sum) / 100) * 100)
      habits.put('steps', now, { done: false })
    }, (moved, off) => { if (moved) habits.put('steps', off ? walked : now) }, 'grabbing')
    if (start) last = at(start)
  }
  const keys = (does: (by: 1 | -1, far: boolean) => void) => (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key] as 1 | -1 | undefined
    if (!by || !live) return
    e.preventDefault()
    e.stopPropagation()
    does(by, e.key === 'ArrowUp' || e.key === 'ArrowDown')
  }
  const tab = live ? 0 : -1
  const box = (b: { left: number; top: number; width: number; height?: number }) => ({ left: b.left, top: b.top, width: b.width, height: b.height })
  const tall = spots.length ? daysBetween(spots[0].date, habits.today) + 1 : 0
  return (
    <>
    <div ref={field} className="console" data-small={small || undefined} data-held={held ?? undefined} data-live={live || undefined} style={{ width: p.w, height: p.h, '--tank': `${p.tank.height}px`, '--odo': `${p.odo.height}px` } as CSSProperties}>
      <svg ref={art} className="console-art" width={p.w} height={p.h} viewBox={`0 0 ${p.w} ${p.h}`} aria-hidden="true" />

      <section aria-label="Sleep" className="console-sleep" style={{ left: p.clock.x - p.clock.r * 0.6, top: p.clock.y - 46, width: p.clock.r * 1.2 }}>
        <SleepFigure habits={habits} held={held === 'night'} walk />
      </section>
      <svg className="console-arc" width={p.w} height={p.h} aria-hidden="true">{live && night && <path d={arc} strokeWidth={p.clock.r * THICK} onPointerDown={(e) => turn(e, 'all')} />}</svg>
      {live && (['from', 'to'] as const).map((part) => {
        const [x, y] = spotOn(p.clock, shownNight[part], ring)
        return (
          <span
            key={part} className="console-hand" data-waits={!night || undefined} role="slider" tabIndex={tab} data-arrows aria-label={part === 'from' ? 'To bed' : 'Up'} aria-valuemin={-360} aria-valuemax={latest} aria-valuenow={shownNight[part]} aria-valuetext={`${atText(shownNight[part])}${night ? '' : ', not written down yet'}`}
            style={{ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` }} onPointerDown={(e) => turn(e, part)} onKeyDown={(e) => nudge(e, part)}
          >{part === 'from' ? <Moon /> : <Sun />}</span>
        )
      })}
      {p.clock.y + p.clock.r + 24 < p.h && <p className="console-note mid" style={{ left: p.clock.x - p.clock.r, top: p.clock.y + p.clock.r + 12, width: p.clock.r * 2 }}>{steadyText(usual) ?? (live && !night ? 'Turn the moon and the sun, or type 1 to 9.' : '')}</p>}

      <section aria-label="Weight" style={{ left: p.drum.left, top: p.drum.top - HEADING, width: p.drum.width }}>
        <WeightFigure habits={habits} held={held === 'weight'} walk corner={<Target habits={habits} what="weight" />}>
          {!small && <Trend habits={habits} width={Math.min(250, p.drum.width - 190)} />}
        </WeightFigure>
      </section>
      <div
        className="console-drum" role="slider" tabIndex={tab} data-arrows aria-label="Weight" aria-valuemin={0} aria-valuemax={unit === 'kg' ? 400 : 880} aria-valuenow={heavy ?? waitWeight} aria-valuetext={heavy === null ? 'not written down yet' : `${weightText(heavy)} ${unit}`}
        style={box(p.drum)} onPointerDown={spin} onKeyDown={keys((by, far) => habits.weigh((heavy ?? waitWeight) + by * (far ? 1 : 0.1)))}
      />
      <p className="console-note" style={{ left: p.drum.left, top: p.drum.top + p.drum.height + 9, width: p.drum.width }}>
        <span>{usuals4.weight ? `${usualText(usuals4.weight, weightText)} ${unit}` : live && heavy === null ? 'Flick the drum, or click the number and type it.' : ''}</span>
        {!small && tall > 28 && (
          <span className="switch small" role="group" aria-label="How far back">
            <Thumb at={String(habits.span)} />
            {spans.filter((_, i) => !i || tall > spans[i - 1].days).map((s) => <button key={s.days} type="button" aria-pressed={habits.span === s.days} {...still} onClick={() => habits.setSpan(s.days)}>{s.name}</button>)}
          </span>
        )}
      </p>

      <section aria-label="Water" style={{ left: p.tank.left, top: p.tank.top - HEADING, width: p.tank.width }}><WaterFigure habits={habits} held={held === 'water'} walk corner={<Target habits={habits} what="water" />} /></section>
      <div
        className="console-tank" role="slider" tabIndex={tab} data-arrows aria-label="Water" aria-valuemin={0} aria-valuemax={holds} aria-valuenow={ml} aria-valuetext={mlText(ml)}
        // On a phone only what is around the level is pulled, so that the page still scrolls under your thumb.
        style={small ? { ...box(p.tank), top: clamp(p.tank.top + p.tank.height * (1 - 0.94 * ((ml || offers.water || 0) / holds)) - 46, p.tank.top, p.tank.top + p.tank.height - 92), height: 92 } : box(p.tank)}
        onPointerDown={pull} onKeyDown={keys((by, far) => { machine.current?.stir(0.3, 40); habits.put('water', ml + by * (far ? 250 : 50)) })}
      />
      <p className="console-note" style={{ left: p.tank.left, top: p.tank.top + p.tank.height + 9, width: p.tank.width }}><span>{usualText(usuals4.water, mlText, true) ?? (live && !ml ? 'Pull it up, or pour.' : '')}</span></p>

      <section aria-label="Steps" className="console-steps" style={{ left: p.odo.left, top: p.odo.top - HEADING, width: p.odo.width, height: HEADING + p.odo.height }}>
        <StepsFigure habits={habits} held={held === 'steps'} walk corner={<Target habits={habits} what="steps" />}><span className="times">{walked > 0 ? `about ${kmText(kmOf(walked))} km` : live ? offers.steps ? 'your usual, faint' : 'wind the wheel' : ''}</span></StepsFigure>
      </section>
      <div
        className="console-wheel" role="slider" tabIndex={tab} data-arrows aria-label="Steps" aria-valuemin={0} aria-valuemax={200000} aria-valuenow={walked} aria-valuetext={walked ? `${walked.toLocaleString()} steps` : 'nothing yet'}
        style={{ left: p.wheel.x - p.wheel.r, top: p.wheel.y - p.wheel.r, width: p.wheel.r * 2, height: p.wheel.r * 2 }} onPointerDown={wind} onKeyDown={keys((by, far) => habits.put('steps', (walked || offers.steps || 0) + by * (far ? 1000 : 100)))}
      />
      <p className="console-note" style={{ left: p.odo.left, top: p.tank.top + p.tank.height + 9, width: p.odo.width }}>{count ?? <span>{usualText(usuals4.steps, (n) => n.toLocaleString(), true) ?? ''}</span>}</p>
    </div>
    <PillStrip key={on} habits={habits} place={p.strip} taken={dosesBy.get(day)} />
    </>
  )
}

/** Where your weight has been going, beside the number. A click opens that day. */
function Trend({ habits, width }: { habits: Habits; width: number }) {
  const { spots, day, today, unit } = habits
  const [over, setOver] = useState<number | null>(null)
  const span = Math.max(28, Math.min(habits.span, spots.length ? daysBetween(spots[0].date, day) + 1 : 0))
  const line = useMemo(() => Array.from({ length: 41 }, (_, i) => { const date = addDays(day, Math.round((i / 40 - 1) * (span - 1))); return { date, is: habits.trendOn(date) } }), [habits.trendOn, day, span]) // eslint-disable-line react-hooks/exhaustive-deps
  const known = line.flatMap((p, i) => (p.is === null ? [] : [{ i, ...p, is: p.is }]))
  if (known.length < 2 || spots.length < 3) return null
  const height = 27
  const [low, high] = [Math.min(...known.map((p) => p.is)), Math.max(...known.map((p) => p.is))]
  const room = Math.max(high - low, unit === 'kg' ? 1.2 : 2.6)
  const x = (i: number) => 3 + (i / 40) * (width - 8)
  const y = (v: number) => height / 2 - ((v - (low + high) / 2) / room) * (height - 10)
  const change = known.at(-1)!.is - known[0].is
  const at = over === null ? null : known.reduce((a, b) => (Math.abs(b.i - over) < Math.abs(a.i - over) ? b : a))
  const words = at ? `${dayText(at.date, today)}, ${weightText(at.is)}` : `${Math.abs(change) < 0.05 ? 'As' : `${weightText(Math.abs(change))} ${unit} ${change < 0 ? 'less' : 'more'} than`} ${known[0].i ? 'at your first' : `${Math.round(span / 7)} weeks ago`}`
  const from = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return clamp(Math.round(((e.clientX - r.left) / r.width) * 40), 0, 40) }
  return (
    <button type="button" className="console-trend" aria-label={`Your line: ${words}`} {...still} onPointerMove={(e) => setOver(from(e))} onPointerLeave={() => setOver(null)} onClick={(e) => e.detail && at && habits.look(at.date)}>
      <small>{words}</small>
      <svg width={width} height={height} aria-hidden="true">
        <path d={known.map((p, n) => `${n ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.is).toFixed(1)}`).join('')} />
        <circle cx={x((at ?? known.at(-1)!).i)} cy={y((at ?? known.at(-1)!).is)} r="3.6" />
      </svg>
    </button>
  )
}
const Moon = () => <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><path d="M3.200 -8.500A9 9 0 1 0 8.500 4.200A7.600 7.600 0 0 1 3.200 -8.500Z" /></svg>
const Sun = () => <svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="4.400" /><path className="rays" d={Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `M${(Math.cos(a) * 7.4).toFixed(1)} ${(Math.sin(a) * 7.4).toFixed(1)}L${(Math.cos(a) * 10.6).toFixed(1)} ${(Math.sin(a) * 10.6).toFixed(1)}` }).join('')} /></svg>
