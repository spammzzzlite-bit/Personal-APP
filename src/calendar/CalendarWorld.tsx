import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MotionValue } from 'motion/react'
import type { Todo } from '../data/format'
import type { Span } from '../data/sample'
import { clock } from '../data/derive'
import { addDays, fromKey, LAST } from '../data/dates'
import { AIR } from '../day/theme'
import { cheer } from '../health/party'
import type { Place } from '../health/sides'
import { minutesOf, timeOf } from '../health/workouts'
import { axis, hourAt, hourX, named, type Stage } from '../layout'
import { clamp, progress, useFrame } from '../motion'
import { areaOf, USUAL } from '../todos/words'
import { sessionName, usualMinutes, weekOf, without, type Block, type Day, type Offer, type Slot } from './days'
import { Rose } from './Rose'
import { dayText, examNote, examWhen, monthDay, nameOf } from './say'
import { dayPlaces, HOURS_Y, LEFT, planPlaces, TRAY_Y, weekPlaces } from './shapes'
import { Sill } from './Sill'
import { sumsOf, type Sum } from './Sum'
import { Stand } from './Stand'
import { TimetableWorld } from './TimetableWorld'
import { Tray, Glass } from './Tray'
import type { Piece } from './pieces'
import type { Calendar, Spot } from './useCalendar'
import { Wall, type Ghost, type Hands, type Held } from './Wall'

/** Sideways or down, this far is one day or one week. */
const SWIPE = 60

interface Props {
  stage: Stage
  cal: Calendar
  hour: number
  now: MotionValue<number>
  /** 0 until the ground has tipped up into the Calendar. */
  open: MotionValue<number>
  here: boolean
  onGrab: (e: React.PointerEvent) => void
  onNudge: (by: number) => void
  /** Goes to a day in Health. */
  onHealth: (place: Place, date: string, id?: string) => void
}
interface At {
  y: number
  h: number
  big: boolean
  dx: number
  shown: boolean
}
/** What is in your hand while you drag. */
interface Drag extends Held {
  to: { date: string; from: number | null; long: number } | null
  kind: string
  title: string
}

export function CalendarWorld(props: Props) {
  const { stage, cal, hour, now, open, here } = props
  const root = useRef<HTMLDivElement>(null)
  const [there, setThere] = useState(here)
  if (here && !there) setThere(true)
  useFrame(() => {
    const c = open.get()
    if (root.current) root.current.style.opacity = String(progress(c, 0.7, 1))
    if (there && !here && c < 0.4) setThere(false)
  })
  useSwipe(here, cal.by)
  /** The view it is still coming from. */
  const [was, setWas] = useState(cal.view)
  useEffect(() => {
    const timer = setTimeout(() => setWas(cal.view), 500)
    return () => clearTimeout(timer)
  }, [cal.view])
  if (!there) return null
  /** Where an hour would be, also outside of the day. */
  const { x0, x1 } = axis(stage)
  const skyX = (h: number) => x0 + ((h - stage.from) / (stage.to - stage.from)) * (x1 - x0)
  return (
    <div ref={root} className="layer calendar-world" data-view={cal.view} data-from={was !== cal.view ? was : undefined} inert={!here} style={{ color: 'var(--on-calendar)', opacity: 0 }}>
      <svg width={0} height={0} aria-hidden="true">
        <linearGradient id="every-hour" gradientUnits="userSpaceOnUse" x1={skyX(AIR[0])} x2={skyX(AIR.at(-1)!)} y1={0} y2={0}>
          {AIR.map((h, i) => <stop key={h} offset={(h - AIR[0]) / (AIR.at(-1)! - AIR[0])} style={{ stopColor: `var(--air-${i})` }} />)}
        </linearGradient>
      </svg>
      {cal.view === 'timetable' ? <TimetableWorld stage={stage} tt={cal.timetable} /> : <Days {...props} now={now} hour={hour} />}
    </div>
  )
}

function Days({ stage, cal, hour, now, here, onGrab, onNudge, onHealth }: Props) {
  const { today, tomorrow, view, date, days, todos, planning, finding } = cal
  const { draft, text, aim, burst } = todos
  const week = useMemo(() => weekOf(date), [date])
  const [hover, setHover] = useState<Spot | null>(null)
  /** A stretch being drawn in the open air. */
  const [drawn, setDrawn] = useState<{ date: string; from: number; long: number } | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  /** Letting go after a pull is also a click, which must not tick anything. */
  const pulled = useRef(false)
  const D = dayPlaces(stage)
  const W = weekPlaces(stage)
  const P = planPlaces(stage)

  const shown = useMemo(() => [...new Set(planning ? [today, tomorrow] : [...week, addDays(date, -1), addDays(date, 1)])].sort(), [week, date, planning, today, tomorrow])
  const placeOf = (d: string): At => {
    if (planning) {
      if (d === today) return { y: P.today.top, h: P.today.foot - P.today.top, big: false, dx: 0, shown: true }
      return { y: P.tomorrow.top, h: P.tomorrow.foot - P.tomorrow.top, big: true, dx: 0, shown: true }
    }
    if (view === 'week') {
      const i = week.indexOf(d)
      return { y: W.top + clamp(i < 0 ? (d < date ? -1 : 7) : i, -1, 7) * W.pitch, h: W.h, big: false, dx: 0, shown: i >= 0 }
    }
    return { y: D.top, h: D.foot - D.top, big: true, dx: d === date ? 0 : d < date ? -110 : 110, shown: d === date }
  }
  const visible = shown.map((d) => ({ d, at: placeOf(d) })).filter((x) => x.at.shown)

  /** What the pointer is over: an hour of a day, its sill, or the name of another day. */
  const spotAt = (cx: number, cy: number, off = 0): Spot | null => {
    const [px, py] = [cx / stage.k, cy / stage.k]
    const named = document.elementFromPoint(cx, cy)?.closest<HTMLElement>('[data-day]')?.dataset.day
    if (named) return { date: named, hour: -1 }
    const hourly = hourAt(stage, px) - off
    for (const { d, at } of visible) {
      if (py < at.y - (at.big ? 34 : 14) || py > at.y + at.h + (at.big ? 40 : 18)) continue
      if (!at.big && px < hourX(stage, stage.from) - 10) return { date: d, hour: null }
      return { date: d, hour: clamp(hourly, 0, LAST - 0.25) }
    }
    const sill = planning ? P.sill : D.sill
    if (view === 'day' && Math.abs(py - sill + 20) < 74) return { date: planning ? tomorrow : date, hour: null }
    return null
  }

  const air = (e: React.PointerEvent, on: string) => {
    if (drag) return
    const at = hourAt(stage, e.clientX / stage.k)
    if (e.type === 'pointermove') {
      if (!drawn) setHover((h) => (h && h.date === on && h.hour !== null && Math.floor(h.hour * 4) === Math.floor(at * 4) ? h : { date: on, hour: at }))
      return
    }
    if (e.button) return
    const start = e.clientX
    let line: { date: string; from: number; long: number } | null = null
    const holds = !!(finding || cal.picked || todos.picked)
    // What you are putting up can be slid along before it is saved.
    const mine = !holds && text !== null ? ghosts.get(on) : null
    const slid = mine?.sure && mine.from !== null && at >= mine.from && at <= mine.from + mine.long ? { ...mine, from: mine.from } : null
    let to: Spot | null = null
    const move = (ev: PointerEvent) => {
      if (holds || (!line && Math.abs(ev.clientX - start) < 9)) return
      if (slid) {
        const spot = spotAt(ev.clientX, ev.clientY, at - slid.from)
        document.documentElement.classList.add('grabbing')
        to = spot && (spot.hour === null ? spot : { date: spot.date, hour: spot.hour < 0 ? slid.from : Math.round(spot.hour * 4) / 4 })
        line = { date: on, from: slid.from, long: slid.long }
        return setDrag({ id: 'new', part: 'move', dx: 0, dy: 0, kind: slid.kind, title: slid.title, to: to && { date: to.date, from: to.hour, long: slid.long } })
      }
      const until = hourAt(stage, ev.clientX / stage.k)
      const [a, b] = [Math.min(at, until), Math.max(at, until)]
      const from = Math.floor(a * 4) / 4
      line = { date: on, from, long: Math.max(0.25, Math.ceil(b * 4) / 4 - from) }
      setDrawn(line)
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setDrawn(null)
      setHover(null)
      if (slid) {
        document.documentElement.classList.remove('grabbing')
        setDrag(null)
        if (to && ev.type !== 'pointercancel') cal.refine({ date: to.date, ...(to.hour === null ? { part: 'any' } : { hour: to.hour }) })
        // A plain click on it changes nothing.
        return
      }
      if (ev.type === 'pointercancel') return
      if (line) cal.click({ date: on, hour: line.from + 0.01 }, line.long * 60)
      else cal.click({ date: on, hour: at })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const grab: Hands['grab'] = (e, x, part) => {
    pulled.current = false
    if (e.button) return
    e.preventDefault()
    e.stopPropagation()
    const block = x.block
    const todo = block?.todo ?? x.todo
    const span: Span | null = block ? block.did ?? block.plan : todo?.time ? [minutesOf(todo.time) / 60, (minutesOf(todo.time) + (todo.minutes ?? USUAL)) / 60] : null
    const length = span ? span[1] - span[0] : (todo?.minutes ?? USUAL) / 60
    const start = { x: e.clientX, y: e.clientY }
    // It stays under the same part of your hand.
    const off = part === 'move' && span ? hourAt(stage, e.clientX / stage.k) - span[0] : part === 'move' ? length / 2 : 0
    let last: Drag | null = null
    const quarter = (h: number) => Math.round(h * 4) / 4
    const move = (ev: PointerEvent) => {
      if (!last && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      if (!last) document.documentElement.classList.add(part === 'move' ? 'grabbing' : 'winding')
      pulled.current = true
      let to: Drag['to'] = null
      if (part === 'move') {
        const spot = spotAt(ev.clientX, ev.clientY, off)
        // On the name of a day it keeps its hour.
        if (spot) to = { date: spot.date, from: spot.hour === null ? null : spot.hour < 0 ? span?.[0] ?? null : quarter(clamp(spot.hour, 0, LAST - 0.25)), long: length }
        // A workout is something you did: not later than now, and never without an hour.
        if (block?.workout && to && (to.date > today || to.from === null)) to = null
        if (block?.workout && to?.date === today) to.from = Math.min(to.from!, Math.max(0, hour))
      } else if (span) {
        const at = quarter(hourAt(stage, ev.clientX / stage.k))
        const [a, b] = part === 'start' ? [Math.min(at, span[1] - 0.25), span[1]] : [span[0], Math.max(at, span[0] + 0.25)]
        to = { date: x.date, from: a, long: b - a }
      }
      last = { id: x.id, part, dx: (ev.clientX - start.x) / stage.k, dy: (ev.clientY - start.y) / stage.k, to, kind: block?.kind ?? todo?.kind ?? 'plain', title: block?.title ?? todo?.text ?? '' }
      setDrag(last)
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing', 'winding')
      if (!last) return
      setDrag(null)
      setTimeout(() => (pulled.current = false), 60)
      const { to } = last
      if (ev.type === 'pointercancel' || !to) return
      const minutes = part === 'move' ? undefined : Math.round(to.long * 60)
      if (block?.workout) return cal.moveWorkout(block.workout, { date: to.date, from: to.from!, minutes })
      if (todo) cal.put({ ...todo, date: x.date }, { date: to.date, from: to.from, minutes })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** A piece from above: pulled onto a day it lands there, and a click puts it where it usually is. */
  const [flying, setFlying] = useState<{ piece: Piece; x: number; y: number } | null>(null)
  const take = (piece: Piece) => {
    if (pulled.current) return void (pulled.current = false)
    if (piece.id === 'meal') return onHealth('food', view === 'week' ? today : date)
    cal.start(piece.id)
  }
  const fetchPiece = (e: React.PointerEvent, piece: Piece) => {
    pulled.current = false
    if (e.button || piece.id === 'meal' || piece.id === 'class') return
    e.preventDefault()
    const start = { x: e.clientX, y: e.clientY }
    const minutes = piece.role || piece.id === 'todo' || piece.id === 'other' ? USUAL : usualMinutes(todos.store, piece.kind)
    let last: Spot | null | undefined
    const move = (ev: PointerEvent) => {
      if (last === undefined && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      if (last === undefined) document.documentElement.classList.add('grabbing')
      pulled.current = true
      const spot = spotAt(ev.clientX, ev.clientY, minutes / 120)
      // On the name of a day it has no hour yet.
      last = spot && (spot.hour !== null && spot.hour < 0 ? { date: spot.date, hour: null } : spot)
      const to = last && last.hour !== null ? cal.landing(last, minutes) : null
      setFlying({ piece, x: ev.clientX / stage.k, y: ev.clientY / stage.k })
      setDrag({ id: 'new', part: 'move', dx: 0, dy: 0, kind: piece.kind, title: piece.name, to: last ? (to ? { date: to.date, from: to.from, long: to.long } : { date: last.date, from: null, long: minutes / 60 }) : null })
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
      setFlying(null)
      setDrag(null)
      setTimeout(() => (pulled.current = false), 60)
      if (ev.type !== 'pointercancel' && last) cal.start(piece.id, last)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const latest = useRef({} as Hands)
  latest.current = {
    air, grab,
    gone: () => setHover(null),
    point: (words) => cal.point(words),
    open: (d) => cal.look(d, 'day'),
    keep: (o: Offer) => cal.keep([o]),
    toss: (b) => { if (b.todo) todos.remove(b.todo) },
    tick: (b) => {
      if (pulled.current) return void (pulled.current = false)
      if (b.todo) cal.tick(b.todo)
    },
    pick: (x: Block | Slot | Todo, on) => {
      if (pulled.current) return void (pulled.current = false)
      if ('lesson' in x) return cal.pickUp({ what: 'lesson', lesson: x.lesson, date: on })
      if ('plan' in x) return x.workout ? cal.pickUp({ what: 'workout', workout: x.workout }) : cal.pickUp(x.todo!)
      cal.pickUp(todos.todos.find((t) => t.id === x.id) ?? x)
    },
    nudge: (b, on, by) => {
      const from = (b.did ?? b.plan)![0] + by / 60
      if (from < 0 || from > LAST - 0.25) return
      if (b.workout) cal.moveWorkout(b.workout, { date: on, from })
      else if (b.todo) todos.move(b.todo, { date: on, time: timeOf(Math.round(from * 60)) })
    },
  }
  const hands = useMemo((): Hands => {
    const pass = <K extends keyof Hands>(k: K) => ((...a: unknown[]) => (latest.current[k] as (...a: unknown[]) => void)(...a)) as Hands[K]
    return { tick: pass('tick'), pick: pass('pick'), keep: pass('keep'), open: pass('open'), grab: pass('grab'), nudge: pass('nudge'), toss: pass('toss'), point: pass('point'), air: pass('air'), gone: pass('gone') }
  }, [])

  /** What would be there: in your hand, being typed, or just pointed at. */
  const ghosts = useMemo(() => {
    const out = new Map<string, Ghost>()
    const add = (g: Ghost) => out.set(g.date, g)
    if (drag) {
      if (drag.to) add({ date: drag.to.date, from: drag.to.from, long: drag.to.long, kind: drag.kind, title: drag.title, sure: true })
      return out
    }
    const words = { kind: draft?.kind ?? todos.kind ?? 'plain', title: draft?.text ?? '' }
    if (drawn) {
      add({ ...drawn, ...words, sure: true })
      return out
    }
    const { picked } = todos
    if (text !== null && !finding) {
      const same = picked && draft && draft.text === picked.text && draft.date === picked.date && draft.time === (picked.did?.start ?? picked.time) && draft.minutes === (picked.did?.minutes ?? picked.minutes) && !draft.every && !draft.dates
      if (draft && !same) {
        const from = draft.time ? minutesOf(draft.time) / 60 : null
        const on = draft.every ? shown.filter((d) => d >= draft.date && draft.every!.includes(fromKey(d).getDay())) : draft.dates ?? [draft.date]
        for (const d of on) add({ date: d, from, long: (draft.minutes ?? (draft.role === 'exam' ? 120 : USUAL)) / 60, ...words, sure: true })
      } else if (!draft && aim) add({ date: aim.date, from: aim.time ? minutesOf(aim.time) / 60 : null, long: (aim.minutes ?? USUAL) / 60, ...words, sure: true })
    }
    if (hover) {
      const to = cal.landing(hover, cal.lasts)
      const what = finding ? { kind: 'study', title: sessionName(finding.todo) } : cal.picked?.what === 'workout' ? { kind: 'gym', title: 'Here' } : picked ? { kind: picked.kind, title: picked.text } : words
      if (to && !out.has(to.date) && (cal.hold || !(picked || cal.picked || cal.noting))) add({ ...to, ...what, sure: false })
    }
    return out
  }, [drag, drawn, draft, text, aim, hover, finding, cal, todos, shown])
  // Only what changed gives a day something new to draw.
  const steady = useRef(new Map<string, Ghost>())
  const ghostOn = (d: string) => {
    const g = ghosts.get(d) ?? null
    const was = steady.current.get(d) ?? null
    if (g && was && JSON.stringify(g) === JSON.stringify(was)) return was
    if (g) steady.current.set(d, g)
    else steady.current.delete(d)
    return g
  }
  const heldId = drag ? { id: drag.id, part: drag.part, dx: drag.dx, dy: drag.dy } : null

  const lit = useMemo(() => {
    if (!finding) return null
    const { todo } = finding
    const end = todo.time ? minutesOf(todo.time) / 60 : 0
    return (d: string, gaps: Span[]) => (d < todo.date ? gaps : d === todo.date ? without([0, end], without([0, LAST], gaps)) : []).filter(([a, b]) => b - a >= 0.5)
  }, [finding])
  const litOn = useMemo(() => new Map(shown.map((d) => [d, lit ? lit(d, days.on(d).gaps) : null])), [shown, lit, days])
  const offersOn = useMemo(() => new Map(shown.map((d) => [d, cal.offering ? cal.offers.filter((o) => o.date === d) : null])), [shown, cal.offering, cal.offers])
  const examsOn = useMemo(() => new Map(shown.map((d) => [d, cal.everyExam.filter((e) => days.on(d).exams.some((t) => t.id === e.todo.id))])), [shown, cal.everyExam, days])
  const pickedId = cal.picked ? (cal.picked.what === 'workout' ? cal.picked.workout.id : cal.picked.lesson.id) : todos.picked?.id ?? null
  /** A puff where something was ticked. */
  const puffed = useRef(burst?.key)
  const [poured, setPoured] = useState<string | null>(null)
  useLayoutEffect(() => {
    if (!burst || burst.key === puffed.current) return
    puffed.current = burst.key
    if (!here) return
    setPoured(burst.id)
    const box = document.querySelector(`.calendar-world [data-id="${CSS.escape(burst.id)}"]`)?.getBoundingClientRect()
    if (box) cheer({ x: (box.left + box.width / 2) / stage.k, y: (box.top + box.height * 0.4) / stage.k, size: 'puff' })
    const timer = setTimeout(() => setPoured(null), 900)
    return () => clearTimeout(timer)
  }, [burst, here, stage.k])

  const day = days.on(planning ? tomorrow : date)
  const sums = useMemo(() => new Map(shown.map((d) => [d, sumsOf(days.on(d), todos.store.supplements)])), [shown, days, todos.store.supplements])
  const often = (t: Todo) => todos.routineOf(t)?.days ?? null
  const [prev, next] = [addDays(date, -1), addDays(date, 1)]
  const doneTasks = day.tasks.filter((t) => t.done).length

  return (
    <>
      {view === 'week' && week.includes(today) && <div className="today-band" style={{ top: W.top + week.indexOf(today) * W.pitch - 11, height: W.pitch - 2 }} />}
      <div className="hours-of-day" aria-hidden="true" style={{ top: planning ? HOURS_Y - 6 : HOURS_Y - (view === 'week' ? 3 : 0) }}>
        {named(stage).map((h) => <span key={h} style={{ left: hourX(stage, h) }}>{clock(h, true).replace(/:00/, '')}</span>)}
      </div>

      {shown.map((d) => {
        const at = placeOf(d)
        const own = heldId && (drag!.to?.date === d || days.on(d).blocks.some((b) => b.id === drag!.id) || days.on(d).exams.some((t) => t.id === drag!.id)) ? heldId : null
        return (
          <div key={d} className="day-layer" data-kept={d === date || undefined}>
            <Wall
              stage={stage} day={days.on(d)} today={today} {...at} hour={d === today ? hour : null} now={now} hands={hands} ghost={ghostOn(d)} held={own} picked={pickedId} burst={poured}
              lit={litOn.get(d) ?? null} offers={offersOn.get(d) ?? null} exams={examsOn.get(d)!}
            />
            <button
              type="button" className="day-title" data-day={d} data-big={at.big || undefined} data-off={!at.shown || undefined} data-today={(d === today && !at.big) || undefined} disabled={!at.shown || (view === 'day' && !planning)}
              style={{ transform: `translate(${LEFT + at.dx}px, ${at.y + (at.big ? 12 : -4)}px)` }} onClick={() => cal.look(d, 'day')}
            >
              <b>{planning && d === tomorrow ? 'Tomorrow' : nameOf(d, today)}</b>
              <span>{d === today ? dayText(d, today) : nameOf(d, today) === 'Today' || at.big ? dayText(d, today) : monthDay(d, today)}</span>
            </button>
          </div>
        )
      })}

      {view === 'week' && week.map((d, i) => <RowSides key={d} stage={stage} day={days.on(d)} y={W.top + i * W.pitch} h={W.h} hands={hands} sums={sums.get(d)!} exams={cal.everyExam} ghost={ghosts.get(d) ?? null} drag={drag} picked={pickedId} today={today} daily={(t) => often(t)?.length === 7} />)}

      {view === 'day' && !planning && (
        <div className="day-links" key={date} style={{ top: D.top + 86 }}>
          {day.holiday && <p>{day.holiday.text},<br />no classes</p>}
          {date !== today && <button type="button" onClick={() => cal.look(today)}><b>{date > today ? '‹ Back to today' : 'Back to today ›'}</b></button>}
          {!(date > today && prev === today) && <button type="button" data-day={prev} onClick={() => cal.look(prev)}><i>‹</i> {nameOf(prev, today)}</button>}
          {!(date < today && next === today) && <button type="button" data-day={next} onClick={() => cal.look(next)}>{nameOf(next, today)} <i>›</i></button>}
        </div>
      )}
      {view === 'day' && (
        <>
          <div className="sill-title" style={{ top: (planning ? P.sill : D.sill) - 54 }}>
            <b>{planning ? 'Coming along' : 'Any time'}</b>
            <span>{planning ? 'Click one for an hour' : doneTasks ? `${doneTasks} of ${day.tasks.length} done` : ''}</span>
          </div>
          <Sill
            key={planning ? 'plan' : date} stage={stage} day={day} today={today} y={planning ? P.sill : D.sill} left={planning ? cal.left : null} exams={cal.everyExam} sums={sums.get(day.date) ?? []}
            ghost={ghosts.get(day.date) ?? null} held={heldId} picked={pickedId} burst={poured} hands={hands} often={often}
            onSum={(s: Sum) => onHealth(s.place, day.date, s.id)} onEmpty={() => cal.click({ date: day.date, hour: null })}
          />
          {!planning && (['day-starts', 'day-ends'] as const).map((which, i) => <Edge key={which} stage={stage} which={which} at={days.awake[i]} other={days.awake[1 - i]} top={D.top} foot={day.blocks.some((b) => [b.did, b.plan].some((s) => s && s[0] < days.awake[i] + 0.5 && s[1] > days.awake[i] - 0.5)) ? D.top + (D.foot - D.top) * 0.4 - 12 : D.foot} onSet={(h) => cal.setAwake(which, h)} />)}
        </>
      )}

      {(planning || (view === 'day' && date === today) || (view === 'week' && week.includes(today))) && (() => {
        const at = placeOf(today)
        return <Marker stage={stage} now={now} hour={hour} y={at.y} h={at.h} onGrab={onGrab} onNudge={onNudge} />
      })()}

      <Tray cal={cal} date={date} top={TRAY_Y} away={cal.offering || !!cal.hold} onGrab={fetchPiece} onTake={take} />
      {flying && <div className="in-hand" style={{ transform: `translate(${flying.x.toFixed(1)}px, ${flying.y.toFixed(1)}px)` }}><Glass piece={flying.piece} w={46} h={58} /></div>}

      <div className="exams">
        {cal.exams.slice(0, cal.exams.length > 3 ? 6 : 3).map((e, i) => {
          const named = cal.exams.length > 3 ? i < 2 : true
          const r = named ? clamp(53 - e.days * 0.85, 34, 53) : 25
          return (
            <button key={e.todo.id} type="button" className="exam" data-id={e.todo.id} data-picked={pickedId === e.todo.id || undefined} aria-label={`${e.todo.text}, ${examWhen(e.todo, today)}. ${examNote(e)}. Click it to change it, or to find time for it.`} onClick={() => cal.pickUp(e.todo)} onPointerEnter={() => cal.point(named ? 'Click it to change it, or to find time for it.' : `${e.todo.text}, ${examWhen(e.todo, today)}, ${examNote(e)}.`)} onPointerLeave={() => cal.point(null)}>
              <Rose exam={e} r={r} />
              {named && <span><b>{e.todo.text}</b><span>{examWhen(e.todo, today)}</span><span>{examNote(e)}</span></span>}
            </button>
          )
        })}
      </div>
    </>
  )
}

/** Beside a day of the week: what has no hour on the left, and what was logged in Health on the right. */
function RowSides({ stage, day, y, h, hands, sums, exams, ghost, drag, picked, today, daily }: { stage: Stage; day: Day; y: number; h: number; hands: Hands; sums: Sum[]; exams: Calendar['exams']; ghost: Ghost | null; drag: Drag | null; picked: string | null; today: string; daily: (t: Todo) => boolean }) {
  const from = LEFT + 134
  const to = hourX(stage, day.windows[0]?.[0] ?? 7) - 16
  const step = 30
  // What comes every day is only said for the days up to today.
  const items = [...day.exams.filter((t) => !t.time), ...day.tasks.filter((t) => day.off <= 0 || !daily(t))]
  const most = Math.max(1, Math.floor((to - from) / step))
  const loose = ghost?.sure && ghost.from === null
  const list = items.slice(0, items.length > most ? most - 1 : most)
  const line = day.off === 0 ? 'var(--on-calendar-deep)' : 'var(--on-calendar)'
  return (
    <div className="row-sides" style={{ transform: `translateY(${y + h}px)`, color: line }}>
      {list.map((t, i) => {
        const exam = !t.time && exams.find((e) => e.todo.id === t.id)
        const mine = drag?.id === t.id ? drag : null
        const about = `${t.text}${t.done ? ', done.' : exam && exam.role ? `. ${examNote(exam)}.` : '. Click it to tick or change it, or drag it to an hour.'}`
        return (
          <button
            key={t.id} type="button" className="dot-task" data-id={t.id} data-picked={picked === t.id || undefined} data-held={mine ? 'moving' : undefined} aria-label={about} style={{ transform: `translate(${from + i * step + (mine?.dx ?? 0)}px, ${mine?.dy ?? 0}px)` }}
            onPointerDown={(e) => hands.grab(e, { id: t.id, todo: t, date: day.date }, 'move')} onClick={() => hands.pick(t, day.date)}
            onPointerEnter={() => hands.point(about)} onPointerLeave={() => hands.point(null)} onFocus={() => hands.point(about)} onBlur={() => hands.point(null)}
          >
            {exam && day.exams.some((e) => e.id === t.id) ? <span className="dot-rose"><Rose exam={exam} r={17} /></span> : <Stand id={`dot-${t.id}`} kind={t.kind} area={areaOf(t.kind)} w={21} h={29} done={!!t.done} small line={line} pane="transparent" sign={line} />}
          </button>
        )
      })}
      {items.length > list.length && <button type="button" className="dot-more" style={{ transform: `translate(${from + list.length * step}px, 0)` }} onClick={() => hands.open(day.date)} aria-label={`${items.length - list.length} more. Open the day`}>+{items.length - list.length}</button>}
      {loose && <div className="dot-task ghost" style={{ transform: `translate(${from + Math.min(items.length, most - 1) * step}px, 0)` }}><Stand id="dot-ghost" kind={ghost.kind} area={areaOf(ghost.kind)} w={21} h={29} done={false} small line={line} pane={ghost.title ? `var(--${areaOf(ghost.kind) === 'calendar' ? 'paper' : areaOf(ghost.kind)})` : 'transparent'} sign={areaOf(ghost.kind) === 'calendar' ? 'var(--on-paper)' : `var(--on-${areaOf(ghost.kind)})`} /></div>}
      {sums.length > 0 && (() => {
        const about = `${nameOf(day.date, today)}: ${sums.map((s) => [s.big, s.place === 'food' || s.place === 'steps' ? s.small : ''].filter(Boolean).join(s.place === 'food' ? ', ' : ' ')).join('. ')}.`
        return (
          <button type="button" className="row-sums" style={{ left: stage.w - 113, height: h + 6, top: -h - 3 }} aria-label={about} onClick={() => hands.open(day.date)} onPointerEnter={() => hands.point(about)} onPointerLeave={() => hands.point(null)}>
            <svg width={80} height={h} viewBox={`0 ${-h} 80 ${h}`} aria-hidden="true">{sums.map((s, i) => <g key={s.place} transform={`translate(${10 + i * 20} ${-h / 2 + 9}) scale(0.37)`}>{s.art}</g>)}</svg>
          </button>
        )
      })()}
    </div>
  )
}

/** The time it is, in the wall of today. Dragging it peeks at another hour. */
function Marker({ stage, now, hour, y, h, onGrab, onNudge }: { stage: Stage; now: MotionValue<number>; hour: number; y: number; h: number; onGrab: (e: React.PointerEvent) => void; onNudge: (by: number) => void }) {
  const el = useRef<HTMLDivElement>(null)
  useFrame(() => {
    if (el.current) el.current.style.left = `${hourX(stage, now.get()).toFixed(1)}px`
  })
  return (
    <div
      ref={el} className="now-mark" role="slider" tabIndex={0} data-arrows aria-label="Time of day" aria-valuemin={stage.from} aria-valuemax={stage.to} aria-valuenow={Math.round(hour * 100) / 100} aria-valuetext={clock(hour, true)}
      style={{ transform: `translateY(${y - 7}px)`, height: h + 7 }} onPointerDown={onGrab}
      onKeyDown={(e) => {
        const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        onNudge(by)
      }}
    >
      <i />
    </div>
  )
}

/** Where your day starts or ends. Pull it if you get up earlier. It ends above whatever stands there, so that can still be clicked. */
function Edge({ stage, which, at, other, top, foot, onSet }: { stage: Stage; which: 'day-starts' | 'day-ends'; at: number; other: number; top: number; foot: number; onSet: (hour: number) => void }) {
  const [pull, setPull] = useState<number | null>(null)
  const limit = (h: number) => (which === 'day-starts' ? clamp(h, 5, Math.min(12, other - 6)) : clamp(h, Math.max(17, other + 6), LAST))
  const x = hourX(stage, pull ?? at)
  const words = which === 'day-starts' ? 'Your day starts' : 'Your day ends'
  return (
    <div
      className="day-edge" role="slider" tabIndex={0} data-arrows data-pulled={pull !== null || undefined} aria-label={words} aria-valuemin={5} aria-valuemax={LAST} aria-valuenow={at} aria-valuetext={clock(at, true)}
      style={{ left: x + (which === 'day-starts' ? -21 : -3), top: top + (foot - top > 150 ? 50 : 20), height: foot - top - (foot - top > 150 ? 60 : 24) }}
      onKeyDown={(e) => {
        const by = { ArrowRight: 0.5, ArrowLeft: -0.5 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        onSet(limit(at + by))
      }}
      onPointerDown={(e) => {
        if (e.button) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        setPull(at)
      }}
      onPointerMove={(e) => pull !== null && setPull(limit(Math.round(hourAt(stage, e.clientX / stage.k) * 2) / 2))}
      onPointerUp={() => {
        if (pull !== null) onSet(pull)
        setPull(null)
      }}
      onPointerCancel={() => setPull(null)}
    >
      <i />
      <span>{words} at {clock(pull ?? at, true)}</span>
    </div>
  )
}

/** One swipe on the trackpad, or one click of a wheel, is one step. What the trackpad adds after your fingers left doesn't count. */
function useSwipe(on: boolean, step: (n: number) => void) {
  const latest = useRef(step)
  latest.current = step
  useEffect(() => {
    if (!on) return
    let [sum, last, low, held] = [0, 0, 0, false]
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || (e.target as Element).closest?.('[role="dialog"]')) return
      // Otherwise the browser takes a sideways swipe as "back".
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 32 : 1
      const [dx, dy] = [e.deltaX * unit, e.deltaY * unit]
      const d = Math.abs(dx) > Math.abs(dy) * 1.2 ? dx : Math.abs(dy) > Math.abs(dx) * 1.2 ? dy : 0
      const at = e.timeStamp
      const wheel = e.deltaMode === 1 || (Math.abs(dy) >= 90 && !dx)
      // A strong swipe that is only getting weaker is still the same one after a short stall, such as while the new day is drawn.
      const same = held && low > 12 && Math.abs(d) <= low
      if (at - last > (wheel ? 70 : same ? 450 : 190)) [sum, held] = [0, false]
      last = at
      if (held) {
        // It only fades. When it grows again, that is a new swipe.
        if (Math.abs(d) > low * 2 && Math.abs(d) > 26) [sum, held] = [0, false]
        else return void (low = Math.min(low, Math.max(4, Math.abs(d))))
      }
      sum += d
      if (Math.abs(sum) < SWIPE) return
      latest.current(Math.sign(sum))
      ;[sum, held, low] = [0, true, Math.max(4, Math.abs(d))]
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [on])
}
