import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MotionValue } from 'motion/react'
import type { Todo } from '../data/format'
import type { Span } from '../data/dates'
import { clock } from '../data/derive'
import { addDays, fromKey, LAST } from '../data/dates'
import type { Place } from '../health/sides'
import { minutesOf, timeOf } from '../health/workouts'
import { axis, hourAt, hourX, type Stage } from '../layout'
import { clamp, progress, useFrame } from '../motion'
import { USUAL } from '../todos/words'
import { DayRow, inkOf, type Ghost, type Hands, type Held } from './DayRow'
import { useSwipe } from '../useSwipe'
import { AWAKE, sessionName, usualMinutes, weekOf, without, type Block, type Day, type Exam, type Offer, type Slot } from './days'
import { Check, Icon } from './Icon'
import { dayText, examNote, examWhen, long as longText, monthDay, nameOf, range } from './say'
import { calendarStage, dayPlaces, LEFT, ROWS, RULER_Y, TRAY_Y, weekPlaces, wide } from './shapes'
import { SkyIcon, skyOf } from './skies'
import { sumsOf, type Sum } from './Sum'
import { Tasks } from './Tasks'
import { TimetableWorld } from './TimetableWorld'
import { Tray } from './Tray'
import type { Piece } from './pieces'
import type { Calendar, Spot } from './useCalendar'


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
  onHealth: (place: Place, date: string) => void
}
interface At {
  y: number
  h: number
  big: boolean
  dx: number
  shown: boolean
}
/** What is in your hand while you drag, and where the hand is. */
interface Drag extends Held {
  to: { date: string; from: number | null; long: number } | null
  kind: string
  title: string
  x: number
  y: number
  done?: boolean
}

export function CalendarWorld(props: Props) {
  const { stage, cal, hour, now, open, here } = props
  const root = useRef<HTMLDivElement>(null)
  const [there, setThere] = useState(here)
  if (here && !there) setThere(true)
  useFrame(() => {
    const c = open.get()
    if (root.current) root.current.style.opacity = String(progress(c, 0.55, 0.95))
    if (there && !here && c < 0.4) setThere(false)
  })
  useSwipe(here, cal.by)
  /** The view it is still coming from. */
  const [was, setWas] = useState(cal.view)
  useEffect(() => {
    const timer = setTimeout(() => setWas(cal.view), 500)
    return () => clearTimeout(timer)
  }, [cal.view])
  const shows = cal.view === 'week' ? 'week' : 'day'
  const own = useMemo(() => calendarStage(stage, shows), [stage, shows])
  if (!there) return null
  return (
    <div ref={root} className="layer calendar-world" data-view={cal.view} data-from={was !== cal.view ? was : undefined} inert={!here} style={{ opacity: 0 }}>
      {cal.view === 'timetable' ? <TimetableWorld stage={stage} tt={cal.timetable} /> : <Days {...props} stage={own} now={now} hour={hour} />}
    </div>
  )
}

function Days({ stage, cal, hour, now, here, onGrab, onNudge, onHealth }: Props) {
  const { today, tomorrow, view, days, todos, planning, finding } = cal
  /** Planning tomorrow is tomorrow, with what could go there under it. */
  const date = planning ? tomorrow : cal.date
  const { draft, text, aim, burst } = todos
  const week = useMemo(() => weekOf(date), [date])
  const [hover, setHover] = useState<Spot | null>(null)
  /** A stretch being drawn over open hours. */
  const [drawn, setDrawn] = useState<{ date: string; from: number; long: number; x: number; y: number } | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  /** What was just let go. It is in its new place at once. */
  const [landed, setLanded] = useState<string | null>(null)
  /** The one of several things in a line that is in your hand. */
  const [sliding, setSliding] = useState<{ key: string; x: number; y: number } | null>(null)
  /** Letting go after a pull is also a click, which must not open anything. */
  const pulled = useRef(false)
  const D = dayPlaces(stage)
  const W = weekPlaces(stage)
  const { x0, x1 } = axis(stage)
  const big = view === 'day'
  /** Which way the last step went, so the new week comes from there. */
  const step = useRef({ monday: week[0], way: 1 })
  if (step.current.monday !== week[0]) step.current = { monday: week[0], way: week[0] > step.current.monday ? 1 : -1 }

  const shown = useMemo(() => [...new Set([...week, addDays(date, -1), addDays(date, 1)])].sort(), [week, date])
  const placeOf = (d: string): At => {
    if (!big) {
      const i = week.indexOf(d)
      return { y: W.top + clamp(i < 0 ? (d < date ? -1 : 7) : i, -1, 7) * W.pitch, h: W.h, big: false, dx: 0, shown: i >= 0 }
    }
    return { y: D.top, h: D.foot - D.top, big: true, dx: d === date ? 0 : d < date ? -90 : 90, shown: d === date }
  }
  const visible = shown.map((d) => ({ d, at: placeOf(d) })).filter((x) => x.at.shown)

  /** What the pointer is over: an hour of a day, its list without hours, or the way to another day. */
  const spotAt = (cx: number, cy: number, off = 0): Spot | null => {
    const [px, py] = [cx / stage.k, cy / stage.k]
    const named = document.elementFromPoint(cx, cy)?.closest<HTMLElement>('[data-day]')?.dataset.day
    if (named) return { date: named, hour: -1 }
    const hourly = hourAt(stage, px) - off
    for (const { d, at } of visible) {
      if (py < at.y - (at.big ? 34 : 0) || py >= at.y + at.h + (at.big ? 6 : 0)) continue
      if (!at.big && px < x0 - 10) return { date: d, hour: null }
      return { date: d, hour: clamp(hourly, 0, LAST - 0.25) }
    }
    if (big && py > D.tasks - 8 && py < D.last - 4) return { date, hour: null }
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
      const [x, y] = [ev.clientX / stage.k, ev.clientY / stage.k]
      if (slid) {
        const spot = spotAt(ev.clientX, ev.clientY, at - slid.from)
        document.documentElement.classList.add('grabbing')
        to = spot && (spot.hour === null ? spot : { date: spot.date, hour: spot.hour < 0 ? slid.from : Math.round(spot.hour * 4) / 4 })
        line = { date: on, from: slid.from, long: slid.long }
        return setDrag({ id: 'new', part: 'move', x, y, kind: slid.kind, title: slid.title, done: slid.done, to: to && { date: to.date, from: to.hour, long: slid.long } })
      }
      const until = hourAt(stage, x)
      const [a, b] = [Math.min(at, until), Math.max(at, until)]
      const from = Math.floor(a * 4) / 4
      line = { date: on, from, long: Math.max(0.25, Math.ceil(b * 4) / 4 - from) }
      setDrawn({ ...line, x, y })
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
    // It stays under the same part of your hand. Taken by its name beside it, the start is under it.
    const off = part === 'move' && span ? clamp(hourAt(stage, e.clientX / stage.k) - span[0], 0, length) : 0
    let last: Drag | null = null
    const quarter = (h: number) => Math.round(h * 4) / 4
    const move = (ev: PointerEvent) => {
      if (!last && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      if (!last) {
        document.documentElement.classList.add(part === 'move' ? 'grabbing' : 'winding')
        setHover(null)
      }
      pulled.current = true
      let to: Drag['to'] = null
      if (part === 'move') {
        const spot = spotAt(ev.clientX, ev.clientY, off)
        // On the way to another day it keeps its hour.
        if (spot) to = { date: spot.date, from: spot.hour === null ? null : spot.hour < 0 ? span?.[0] ?? null : quarter(clamp(spot.hour, 0, LAST - 0.25)), long: length }
        // A workout is something you did: not later than now, and never without an hour.
        if (block?.workout && to && (to.date > today || to.from === null)) to = null
        if (block?.workout && to?.date === today) to.from = Math.min(to.from!, Math.max(0, hour))
      } else if (span) {
        const at = quarter(hourAt(stage, ev.clientX / stage.k))
        const [a, b] = part === 'start' ? [Math.min(at, span[1] - 0.25), span[1]] : [span[0], Math.max(at, span[0] + 0.25)]
        to = { date: x.date, from: a, long: b - a }
      }
      last = { id: x.id, part, x: ev.clientX / stage.k, y: ev.clientY / stage.k, to, kind: block?.kind ?? todo?.kind ?? 'plain', title: block?.title ?? todo?.text ?? '', done: !!block?.did }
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
      setLanded(x.id)
      setTimeout(() => setLanded(null), 120)
      const minutes = part === 'move' ? undefined : Math.round(to.long * 60)
      if (block?.workout) return cal.moveWorkout(block.workout, { date: to.date, from: to.from!, minutes })
      if (todo) cal.put({ ...todo, date: x.date }, { date: to.date, from: to.from, minutes })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** Pulls one along the day. What follows it in the line comes along by itself. */
  const slide: Hands['slide'] = (e, s) => {
    if (e.button) return
    // The line keeps its cursor.
    e.preventDefault()
    e.stopPropagation()
    const [from, long] = [minutesOf(s.time) / 60, s.minutes / 60]
    const off = hourAt(stage, e.clientX / stage.k) - from
    const start = e.clientX
    let on = false
    const move = (ev: PointerEvent) => {
      if (!on && Math.abs(ev.clientX - start) < 5) return
      on = true
      document.documentElement.classList.add('grabbing')
      setSliding({ key: s.key, x: ev.clientX / stage.k, y: ev.clientY / stage.k })
      cal.slide(s.key, clamp(Math.round((hourAt(stage, ev.clientX / stage.k) - off) * 4) / 4, 0, (s.past && s.date === today ? Math.max(long, hour) : LAST) - long))
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
      setSliding(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /** A piece from above: pulled onto a day it lands there, and a click puts it where it usually is. */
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
      const spot = spotAt(ev.clientX, ev.clientY)
      // On the way to a day it has no hour yet.
      last = spot && (spot.hour !== null && spot.hour < 0 ? { date: spot.date, hour: null } : spot)
      const to = last && last.hour !== null ? cal.landing(last, minutes) : null
      setDrag({ id: 'new', part: 'move', x: ev.clientX / stage.k, y: ev.clientY / stage.k, kind: piece.kind, title: piece.name, to: last ? (to ? { date: to.date, from: to.from, long: to.long } : { date: last.date, from: null, long: minutes / 60 }) : null })
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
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
    air, grab, slide,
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
    return { tick: pass('tick'), pick: pass('pick'), keep: pass('keep'), open: pass('open'), grab: pass('grab'), nudge: pass('nudge'), toss: pass('toss'), point: pass('point'), slide: pass('slide'), air: pass('air'), gone: pass('gone') }
  }, [])

  /** What would be there: in your hand, being typed, or just pointed at. */
  const ghosts = useMemo(() => {
    const out = new Map<string, Ghost>()
    const add = (g: Ghost) => out.set(g.date, g)
    if (drag) {
      if (drag.to) add({ date: drag.to.date, from: drag.to.from, long: drag.to.long, kind: drag.kind, title: drag.title, done: drag.done, sure: true })
      return out
    }
    const words = { kind: draft?.kind ?? todos.kind ?? 'plain', title: draft?.text ?? '', done: !!draft?.past }
    if (drawn) {
      add({ date: drawn.date, from: drawn.from, long: drawn.long, ...words, sure: true })
      return out
    }
    const { picked } = todos
    if (cal.laid) return out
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
      const what = finding ? { kind: 'study', title: sessionName(finding.todo) } : cal.picked?.what === 'workout' ? { kind: 'gym', title: '' } : picked ? { kind: picked.kind, title: picked.text } : words
      if (to && !out.has(to.date) && (cal.hold || !(picked || cal.picked || cal.noting))) add({ ...to, ...what, sure: false })
    }
    return out
  }, [drag, drawn, draft, text, aim, hover, finding, cal, todos, shown])
  const strokes = useMemo(() => new Map(shown.map((d) => [d, cal.laid?.strokes.filter((s) => s.date === d) ?? null])), [shown, cal.laid])
  /** What of the line has no hour, for a day of the week. */
  const looseOn = (d: string): Ghost | null => { const of = cal.laid?.loose.filter((x) => x.date === d) ?? []; return of.length ? { date: d, from: null, long: 0, kind: of[0].kind, title: of.map((x) => x.text).join(', '), sure: true } : null }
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
  const held = useMemo((): Held | null => (drag ? { id: drag.id, part: drag.part } : null), [drag?.id, drag?.part])

  const lit = useMemo(() => {
    if (!finding) return null
    const { todo } = finding
    const end = todo.time ? minutesOf(todo.time) / 60 : 0
    return (d: string, gaps: Span[]) => (d < todo.date ? gaps : d === todo.date ? without([0, end], without([0, LAST], gaps)) : [])
      .map(([a, b]): Span => [Math.max(a, AWAKE[0]), Math.min(b, AWAKE[1])]).filter(([a, b]) => b - a >= 0.5)
  }, [finding])
  const litOn = useMemo(() => new Map(shown.map((d) => [d, lit ? lit(d, days.on(d).gaps) : null])), [shown, lit, days])
  const offersOn = useMemo(() => new Map(shown.map((d) => [d, cal.offering ? cal.offers.filter((o) => o.date === d) : null])), [shown, cal.offering, cal.offers])
  const examsOn = useMemo(() => new Map(shown.map((d) => [d, cal.everyExam.filter((e) => days.on(d).exams.some((t) => t.id === e.todo.id))])), [shown, cal.everyExam, days])
  const pickedId = cal.picked ? (cal.picked.what === 'workout' ? cal.picked.workout.id : cal.picked.lesson.id) : todos.picked?.id ?? null
  /** What was just ticked fills up with its colour. */
  const filled = useRef(burst?.key)
  const [poured, setPoured] = useState<string | null>(null)
  useLayoutEffect(() => {
    if (!burst || burst.key === filled.current) return
    filled.current = burst.key
    if (!here) return
    setPoured(burst.id)
    const timer = setTimeout(() => setPoured(null), 700)
    return () => clearTimeout(timer)
  }, [burst, here])

  const day = days.on(date)
  const sums = useMemo(() => new Map(shown.map((d) => [d, sumsOf(days.on(d), todos.store.supplements)])), [shown, days, todos.store.supplements])
  const often = (t: Todo) => todos.routineOf(t)?.days ?? null
  const doneTasks = day.tasks.filter((t) => t.done).length
  const empty = big && !day.blocks.length && !day.slots.length && !day.exams.some((t) => t.time) && !ghosts.size && !cal.laid && !cal.hold
  const seesToday = big ? date === today : week.includes(today)
  /** The hours that are meant right now, on the ruler and down to the days. */
  const mark = ((): Ghost | undefined => {
    if (!cal.laid) return [...ghosts.values()].find((g) => g.from !== null && visible.some((v) => v.d === g.date))
    // Of several each says its own time, and the hours only that of the one in your hand.
    const s = sliding && cal.laid.strokes.find((x) => x.key === sliding.key)
    return s ? { date: s.date, from: minutesOf(s.time) / 60, long: s.minutes / 60, kind: s.kind, title: s.text, sure: true } : undefined
  })()
  const foot = big ? D.foot : W.top + 7 * W.pitch

  /** What is said right at the hand. */
  const hand = (() => {
    if (sliding && mark) return { x: sliding.x, y: sliding.y, title: mark.title, when: range(mark.from!, mark.from! + mark.long) }
    const it = drag ?? (drawn && { ...drawn, part: 'end', title: '', to: drawn })
    if (!it) return null
    const { to } = it
    const time = to && to.from !== null ? range(to.from, to.from + to.long) : null
    const on = to && (!big || to.date !== date) ? dayText(to.date, today) : ''
    return { x: it.x, y: it.y, title: it.title, when: !to ? 'Let go to cancel' : [on, time ?? 'Any time', it.part !== 'move' ? longText(to.long) : ''].filter(Boolean).join(', ') }
  })()

  return (
    <>
      <Ruler stage={stage} every={big ? 1 : 2} top={RULER_Y} foot={foot} mark={mark ?? null} now={seesToday ? hour : null} />
      {!big && seesToday && <div className="today-band" style={{ top: W.top + week.indexOf(today) * W.pitch, height: W.pitch }} />}
      {!big && week.map((d, i) => <i key={d} className="row-line" style={{ top: W.top + i * W.pitch }} />)}
      {big && <><i className="row-line" style={{ top: D.top }} /><i className="row-line" style={{ top: D.foot }} /></>}
      {/* The line of now runs behind what is on the day, so it never crosses a name. */}
      {seesToday && <Marker stage={stage} now={now} hour={hour} top={RULER_Y} foot={foot} quiet={!!mark && mark.from !== null && Math.abs(hourX(stage, hour) - hourX(stage, mark.from + mark.long / 2)) < (mark.sure ? 112 : 78)} onGrab={onGrab} onNudge={onNudge} />}
      {big && day.slots.length > 0 && <span className="gutter" style={{ top: D.top + 14 }}>Classes</span>}
      {big && <span className="gutter" style={{ top: D.top + (day.slots.length ? 74 : 16) }}>Schedule</span>}
      {empty && <p className="empty-day" style={{ left: x0, width: x1 - x0, top: (D.top + D.foot) / 2 - 24 }}><span>{day.holiday ? `${day.holiday.text}, no classes.` : day.off < 0 ? 'Nothing written down.' : 'Nothing here yet.'} Click a time, or drag across it.</span><span><small>Or write it in one line: {cal.mode === 'did' ? '“study physics 2h evening, gaming 1h, gym 45 min”' : date === today ? '“call home 6pm, study physics 2h evening”' : '“gym 8am, study physics 2h afternoon”'}.</small></span></p>}

      {shown.map((d) => {
        const at = placeOf(d)
        const own = held && days.on(d).blocks.some((b) => b.id === held.id) || held && days.on(d).exams.some((t) => t.id === held.id) ? held : null
        return (
          <div key={d} className="day-layer" data-kept={d === date || undefined} style={{ '--way': step.current.way } as React.CSSProperties}>
            <DayRow
              stage={stage} day={days.on(d)} today={today} {...at} hands={hands} ghost={ghostOn(d)} strokes={strokes.get(d) ?? null} held={own} landed={landed} picked={pickedId} burst={poured}
              lit={litOn.get(d) ?? null} offers={offersOn.get(d) ?? null} exams={examsOn.get(d)!}
            />
            {!big && at.shown && (
              <button type="button" className="day-name" data-day={d} data-today={d === today || undefined} style={{ transform: `translate(${LEFT - 10}px, ${at.y + 9}px)` }} onClick={() => cal.look(d, 'day')}>
                <b>{nameOf(d, today)}</b><span>{monthDay(d, today)}</span>
              </button>
            )}
          </div>
        )
      })}

      {!big && week.map((d, i) => <RowSides key={d} stage={stage} day={days.on(d)} y={W.top + i * W.pitch} h={W.pitch} hands={hands} sums={sums.get(d)!} exams={cal.everyExam} ghost={ghosts.get(d) ?? looseOn(d)} held={held} picked={pickedId} today={today} way={step.current.way} daily={(t) => often(t)?.length === 7} />)}

      {big && (
        <>
          <span className="gutter" style={{ top: D.tasks + 7 }}>Any time{doneTasks > 0 && <small>{doneTasks} of {day.tasks.length} done</small>}</span>
          <div className="day-foot" key={date} style={{ top: D.tasks, left: x0, width: stage.w - LEFT - x0 }}>
            <Tasks day={day} today={today} room={stage.w - LEFT - x0} exams={cal.everyExam} ghost={ghosts.get(date) ?? null} loose={cal.laid?.loose.filter((x) => x.date === date)} held={held} picked={pickedId} burst={poured} hands={hands} often={often} onEmpty={() => cal.click({ date, hour: null })} />
          </div>
          {(planning || (sums.get(date) ?? []).length > 0) && <i className="row-line" style={{ top: D.last - 6 }} />}
          {planning ? <Ideas stage={stage} cal={cal} top={D.last} left={x0} hands={hands} held={held} pulled={pulled} /> : (sums.get(date) ?? []).length > 0 && (
            <>
              <span className="gutter" style={{ top: D.last + 13 }}>Health</span>
              <div className="sums" style={{ top: D.last + 4, left: x0 - 12 }}>
                {sums.get(date)!.map((s: Sum) => <button key={s.small} type="button" className="sum" onClick={() => onHealth(s.place, date)} aria-label={`${s.big} ${s.small}. Open in Health`}><b>{s.big}</b> {s.small}</button>)}
              </div>
            </>
          )}
        </>
      )}

      {mark && <RulerMark stage={stage} mark={mark} top={RULER_Y} foot={foot} />}

      <Tray cal={cal} date={date} top={TRAY_Y} away={cal.offering || !!cal.hold} onGrab={fetchPiece} onTake={take} />
      <Exams cal={cal} picked={pickedId} />
      {hand && (
        <div className="in-hand" role="status" style={{ transform: `translate(${(hand.x > stage.w - 300 ? hand.x - 16 : hand.x + 16).toFixed(1)}px, ${(hand.y + 20 > stage.h - 60 ? hand.y - 66 : hand.y + 20).toFixed(1)}px)${hand.x > stage.w - 300 ? ' translateX(-100%)' : ''}` }}>
          <b>{hand.when}</b>{hand.title && <span>{hand.title}</span>}
        </div>
      )}
    </>
  )
}

/** The hours above the days, and their lines down through them. */
function Ruler({ stage, every, top, foot, mark, now }: { stage: Stage; every: number; top: number; foot: number; mark: Ghost | null; now: number | null }) {
  const all = Array.from({ length: LAST - stage.from + 1 }, (_, i) => stage.from + i)
  // Under a time that is being said, the hours make room for it.
  const near = (x: number) => (now !== null && Math.abs(x - hourX(stage, now)) < 54) || (mark && mark.from !== null && Math.abs(x - hourX(stage, mark.from + mark.long / 2)) < (mark.sure ? 92 : 58))
  return (
    <div className="ruler" aria-hidden="true">
      {all.map((h) => <i key={h} data-strong={h === 24 || undefined} data-soft={(h - stage.from) % 3 !== 0 || undefined} style={{ left: hourX(stage, h), top: top + 26, height: foot - top - 26 }} />)}
      {all.filter((h) => (h - all[0]) % every === 0).map((h) => <span key={h} data-away={near(hourX(stage, h)) || undefined} style={{ left: hourX(stage, h), top }}>{clock(h, true).replace(/:00/, '')}</span>)}
    </div>
  )
}
/** The time of what is moved, drawn or pointed at: on the ruler, with a line down from where it starts and ends. */
function RulerMark({ stage, mark, top, foot }: { stage: Stage; mark: Ghost; top: number; foot: number }) {
  const [a, b] = [mark.from!, mark.from! + mark.long]
  const said = mark.sure ? range(a, b) : clock(a, true)
  const half = wide(said, 14, 650) / 2 + 10
  const [xa, xb] = [hourX(stage, a), hourX(stage, b)]
  const mid = clamp(mark.sure ? (xa + xb) / 2 : xa, half + 8, stage.w - half - 8)
  return (
    <div className="ruler-mark" data-sure={mark.sure || undefined} aria-hidden="true">
      <i style={{ left: xa, top: top + 24, height: foot - top - 24 }} />
      {mark.sure && <i style={{ left: xb, top: top + 24, height: foot - top - 24 }} />}
      <b style={{ left: mid, top: top - 3 }}>{said}</b>
    </div>
  )
}

/** Exams and deadlines, with the days left. Up to three stand there large, more become a list. Each has its name. */
function Exams({ cal, picked }: { cal: Calendar; picked: string | null }) {
  const { exams, today } = cal
  const many = exams.length > 3
  // When there is no room for all, exams come before deadlines.
  const first = exams.length > ROWS * 2 ? [...exams].sort((a, b) => Number(a.role === 'due') - Number(b.role === 'due')).slice(0, ROWS * 2 - 1) : exams
  const shown = exams.filter((e) => first.includes(e))
  const rest = exams.filter((e) => !first.includes(e))
  return (
    <div className="exams on-field" data-many={many || undefined}>
      {shown.map((e: Exam) => {
        const { id, text } = e.todo
        const about = `${text}, ${examWhen(e.todo, today)}, ${examNote(e)}.`
        // A long name takes the line of the note, which is said when you point at it.
        const long = wide(text, 15.5, 600) > 180
        const late = e.todo.date < today
        return (
          <button key={id} type="button" className="exam" data-id={id} data-role={e.role} data-picked={picked === id || undefined} aria-label={`${about} Click it to change it, or to find time for it.`} onClick={() => cal.pickUp(e.todo)} onPointerEnter={() => (many || long) && cal.point(about)} onPointerLeave={() => cal.point(null)}>
            {many
              ? <><span className="exam-in">{late ? 'Open' : !e.days ? 'Today' : <><b>{e.days}</b> {e.days === 1 ? 'day' : 'days'}</>}</span><b className="exam-name">{text}</b></>
              : <><span className="exam-days" data-word={!e.days || undefined}>{e.days ? <><b>{e.days}</b><small>{e.days === 1 ? 'day' : 'days'}</small></> : <b>{late ? 'Open' : 'Today'}</b>}</span><span className="exam-words" data-long={long || undefined}><b>{text}</b><small>{late ? dayText(e.todo.date, today) : examWhen(e.todo, today)}</small>{!long && <small>{examNote(e)}</small>}</span></>}
          </button>
        )
      })}
      {rest.length > 0 && <button type="button" className="exam" onClick={() => cal.look(rest[0].todo.date, 'week')} aria-label={`${rest.length} more. The next is ${rest[0].todo.text}, ${examWhen(rest[0].todo, today)}. Go there`}><span className="exam-in">and</span><span className="exam-name">{rest.length} more, the next in {rest[0].days} days</span></button>}
    </div>
  )
}

/** Beside a day of the week: what has no hour on the left, and what was logged in Health on the right. */
function RowSides({ stage, day, y, h, hands, sums, exams, ghost, held, picked, today, way, daily }: { stage: Stage; day: Day; y: number; h: number; hands: Hands; sums: Sum[]; exams: Exam[]; ghost: Ghost | null; held: Held | null; picked: string | null; today: string; way: number; daily: (t: Todo) => boolean }) {
  const { x0, x1 } = axis(stage)
  // What comes every day is only said for the days up to today.
  const items = [...day.exams.filter((t) => !t.time), ...day.tasks.filter((t) => day.off <= 0 || !daily(t))]
  const loose = ghost?.sure && ghost.from === null ? ghost : null
  const most = Math.max(2, Math.floor((h - 8) / 20)) - (loose ? 1 : 0)
  const list = items.slice(0, items.length > most ? most - 1 : most)
  const about = sums.map((s) => `${s.big} ${s.small}`).join(', ')
  return (
    <div className="row-sides" style={{ top: y, height: h, '--way': way } as React.CSSProperties}>
      <div className="row-tasks" style={{ left: 162, width: x0 - 162 - 12 }}>
        {list.map((t) => {
          const exam = exams.find((e) => e.todo.id === t.id)
          const said = `${t.text}${t.done ? ', done.' : exam ? `. ${examNote(exam)}.` : '. Click it to tick or change it, or drag it to an hour.'}`
          return (
            <button
              key={t.id} type="button" className="mini-task" data-id={t.id} data-done={!!t.done || undefined} data-exam={!!exam || undefined} data-held={held?.id === t.id || undefined} data-picked={picked === t.id || undefined} aria-label={said}
              onPointerDown={(e) => hands.grab(e, { id: t.id, todo: t, date: day.date }, 'move')} onClick={() => hands.pick(t, day.date)} onPointerEnter={() => hands.point(said)} onPointerLeave={() => hands.point(null)}
            >
              {exam ? <Icon id={exam.role} kind="study" size={14} /> : <Check on={!!t.done} size={14} />}<span>{t.text}</span>
            </button>
          )
        })}
        {items.length > list.length && <button type="button" className="mini-task mini-more" onClick={() => hands.open(day.date)}>+{items.length - list.length} more</button>}
        {loose && <span className="mini-task ghost" data-sure style={inkOf(loose.kind)}><Check on={false} size={14} /><span className="mini-body">{loose.title || 'New'}</span></span>}
      </div>
      {(sums.length > 0 || day.note) && (
        <button type="button" className="row-sums" style={{ left: x1 + 12, width: stage.w - x1 - 24 }} aria-label={`${nameOf(day.date, today)}: ${[day.note && skyOf(day.note.sky).name, about].filter(Boolean).join(', ')}. Open the day`} onClick={() => hands.open(day.date)} onPointerEnter={() => hands.point(`${[day.note && skyOf(day.note.sky).name, about].filter(Boolean).join(', ')}.`)} onPointerLeave={() => hands.point(null)}>
          {day.note && <SkyIcon sky={day.note.sky} size={20} />}
          <span>{sums.slice(0, 2).map((s) => <span key={s.small}>{s.small === 'weight' || s.place === 'food' ? s.big : `${s.big} ${s.small}`}</span>)}</span>
        </button>
      )}
    </div>
  )
}

/** Under tomorrow, while you plan it: what is left from today, and what you did on this day last week. One click adds it. */
function Ideas({ stage, cal, top, left, hands, held, pulled }: { stage: Stage; cal: Calendar; top: number; left: number; hands: Hands; held: Held | null; pulled: React.RefObject<boolean> }) {
  const { ideas } = cal
  const room = stage.w - LEFT - left - (ideas.length > 1 ? 104 : 0)
  let used = 0
  const list = ideas.filter((x) => (used += Math.min(250, wide(x.title, 15.5, 600)) + wide(x.note, 13.5) + 70) <= room)
  return (
    <>
      <span className="gutter" style={{ top: top + 14 }}>Suggested</span>
      <div className="ideas-row" style={{ top: top + 6, left, width: stage.w - LEFT - left }}>
        {!ideas.length && <span className="tasks-none">Nothing is left from today. Add what you like from above.</span>}
        {list.map((x) => (
          <button
            key={x.id} type="button" className="idea" data-id={x.id} data-held={held?.id === x.id || undefined} style={inkOf(x.kind)} aria-label={`Add ${x.title} to tomorrow, ${x.note}`}
            onPointerDown={x.todo ? (e) => hands.grab(e, { id: x.id, todo: x.todo, date: cal.today }, 'move') : undefined}
            onClick={() => { if (pulled.current) return void (pulled.current = false); cal.bring([x]) }}
          >
            <Icon id="other" kind="" size={15} /><b>{x.title}</b><small>{x.note}</small>
          </button>
        ))}
        {ideas.length > 1 && <button type="button" className="quiet ideas-all" onClick={() => cal.bring(ideas)}>Add all {ideas.length}</button>}
      </div>
    </>
  )
}

/** The time it is, through today. Dragging it peeks at another hour. */
function Marker({ stage, now, hour, top, foot, quiet, onGrab, onNudge }: { stage: Stage; now: MotionValue<number>; hour: number; top: number; foot: number; quiet: boolean; onGrab: (e: React.PointerEvent) => void; onNudge: (by: number) => void }) {
  const el = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLSpanElement>(null)
  useFrame(() => {
    if (!el.current || !said.current) return
    el.current.style.left = `${hourX(stage, now.get()).toFixed(1)}px`
    const text = clock(now.get(), true)
    if (said.current.textContent !== text) said.current.textContent = text
  })
  return (
    <div
      ref={el} className="now-mark" data-quiet={quiet || undefined} role="slider" tabIndex={0} data-arrows aria-label="Time of day" aria-valuemin={stage.from} aria-valuemax={stage.to} aria-valuenow={Math.round(hour * 100) / 100} aria-valuetext={clock(hour, true)}
      style={{ top: top + 20, height: foot - top - 20 }} onPointerDown={onGrab}
      onKeyDown={(e) => {
        const by = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key]
        if (!by) return
        e.preventDefault()
        e.stopPropagation()
        onNudge(by)
      }}
    >
      <span ref={said} /><i />
    </div>
  )
}
