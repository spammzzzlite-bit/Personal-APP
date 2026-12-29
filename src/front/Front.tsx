import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { animate, motionValue } from 'motion/react'
import { likely } from '../anything/likely'
import type { World } from '../anything/world'
import { addDays, daysBetween } from '../data/dates'
import { clock, dayDate, type Snapshot } from '../data/derive'
import type { Todo } from '../data/format'
import type { Page } from '../Header'
import type { Place } from '../health/sides'
import { minutesOf, timeOf } from '../health/workouts'
import { EVENING } from '../calendar/useCalendar'
import { blanksOf, type Blank } from '../home/evening'
import type { Glance } from '../home/glance'
import type { Stage } from '../layout'
import { AddLine } from '../todos/AddLine'
import { areaOf } from '../todos/words'
import { Engraved, inkOf, Ring, Rim, TRACK } from './Dial'
import './front.css'
import { sectionsOf, type Act } from './sections'
import { around as thingsAround, names, places, thingsOn, under, type PlaceId, type Thing } from './things'
import { angleAt, angleOf, around, band, blades, coasts, DAY, depthOf, hourOf, iris, next, passed, ringTo, settle, shapeOf, shortWay, SLOT, slotAt, turnOf } from './turn'

/** The dial has weight: it takes a moment to come and rocks once as it falls into its detent. */
const FALL = { type: 'spring', stiffness: 150, damping: 19, mass: 1, restDelta: 0.0005 } as const
const SNAP = { type: 'spring', stiffness: 900, damping: 15, mass: 0.6 } as const
const IRIS = { duration: 0.56, ease: [0.55, 0, 0.25, 1] } as const
const ARRIVE = { duration: 0.85, ease: [0.16, 0.9, 0.25, 1] } as const

interface Props {
  stage: Stage
  world: World
  data: Snapshot
  glance: Glance
  /** Nothing is written down anywhere yet. */
  fresh: boolean
  /** You are on the main page. */
  here: boolean
  reduced: boolean
  title: Ref<HTMLHeadingElement>
  /** What was just written down from here, with its way back. */
  note: ReactNode
  /** Keys go here first while you are on the main page. True when it was one of ours. */
  keys: { current: ((e: KeyboardEvent) => boolean) | null }
  go: (page: Page, place?: Place) => void
  onAsk: () => void
  onLog: (place: NonNullable<Act['place']>) => void
}

const pageOf = (id: PlaceId): [Page, Place?] => (id === 'gym' || id === 'food' || id === 'daily' || id === 'wall' ? ['health', id] : [id])
const placeOf = (kind: string): PlaceId => (kind === 'gym' ? 'gym' : areaOf(kind) === 'health' ? 'daily' : (areaOf(kind) as PlaceId))
const dayName = (turn: number) => (turn === 0 ? 'Today' : turn === -1 ? 'Yesterday' : turn === 1 ? 'Tomorrow' : dayDate(turn).toLocaleDateString(undefined, { weekday: 'long' }))
const dateName = (turn: number) => dayDate(turn).toLocaleDateString(undefined, turn > -2 && turn < 2 ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'long', day: 'numeric' })
/** As large as its room lets it be: on one line, or on two when it is long. */
function fit(text: string, wide: number) {
  const one = wide / (text.length * 0.5)
  return one >= 66 ? { size: Math.min(112, one), two: false } : { size: Math.max(42, Math.min(68, (wide / (text.length * 0.5)) * 1.8)), two: true }
}

/** The main page: your days as one great dial that turns under a mark, and the nine places on the ring inside it. */
export function Front({ stage, world, data, glance, fresh, here, reduced, title, note, keys, go, onAsk, onLog }: Props) {
  const { today, todos } = world
  const now = world.hour
  const shape = useMemo(() => shapeOf(stage), [stage])
  const { cx, cy, R, ring, edge } = shape
  const deep = depthOf(shape, stage.h)

  const [t] = useState(() => motionValue(now))
  const [inner] = useState(() => motionValue(0))
  const [needle] = useState(() => motionValue(0))
  const [open] = useState(() => motionValue(here ? 0 : 1))
  const [rise] = useState(() => motionValue(here && !reduced ? 1 : 0))
  /** What the mark is on, to five minutes, so that the words follow and nothing else is drawn again. */
  const [at, setAt] = useState(now)
  const [moving, setMoving] = useState(false)
  /** The dial goes with the time, until you turn it. */
  const [away, setAway] = useState(false)
  /** The place that was brought to the mark, while the words are about it. */
  const [chosen, setChosen] = useState<number | null>(null)
  const [overSlot, setOverSlot] = useState<number | null>(null)
  const [overThing, setOverThing] = useState<string | null>(null)
  /** A to-do you hold under the mark while the day turns beneath it. */
  const [held, setHeld] = useState<Todo | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const rim = useRef<SVGGElement>(null)
  const inside = useRef<SVGGElement>(null)
  const flap = useRef<SVGGElement>(null)
  const plate = useRef<SVGSVGElement>(null)
  const shutter = useRef<SVGGElement>(null)
  /** Where the iris opens, and into what. */
  const [through, setThrough] = useState<PlaceId>('gym')
  const eye = useRef<[number, number]>([cx, edge + 300])

  const turn = turnOf(at)
  const quarter = Math.floor(now * 12) / 12
  const things = useMemo(() => thingsAround(world, turn, quarter), [turn, quarter, today, world.calendar.days, world.food.meals, world.food.offers, world.daily.sleptBy, world.daily.dosesBy, world.money.days, world.outreach.leads])
  /** Only one half turn each way is on the dial: beyond it lies the same hour of another day. */
  const middle = Math.round(at / 2) * 2
  const near = useMemo(() => things.filter((x) => Math.abs(x.at - middle) < 11), [things, middle])
  const sections = useMemo(() => sectionsOf(world, data, glance, fresh), [data, world.food.meals, world.daily.sleptBy, world.daily.waterBy, world.daily.dosesBy, world.money.days, world.outreach.leads, world.college.coming, world.wall.pieces, fresh])
  const stops = useMemo(() => [...things.map((x) => x.at), now].sort((a, b) => a - b), [things, now])
  const live = useRef({ stops, now, away, here, held })
  live.current = { stops, now, away, here, held }

  /* Drawn straight from the values, without React in between. */
  useLayoutEffect(() => {
    let was = t.get()
    const paint = () => rim.current?.setAttribute('transform', `rotate(${(-angleOf(t.get())).toFixed(3)})`)
    const paintRing = () => inside.current?.setAttribute('transform', `rotate(${(-inner.get()).toFixed(3)})`)
    const paintNeedle = () => flap.current?.setAttribute('transform', `rotate(${needle.get().toFixed(2)})`)
    const paintIris = () => {
      const p = open.get()
      const el = root.current!
      const { w, h } = stage
      if (p >= 1) {
        el.style.visibility = 'hidden'
        el.style.clipPath = ''
        return
      }
      el.style.visibility = ''
      const hole = iris(p, ...eye.current, w, h)
      el.style.clipPath = p > 0 ? `path('${around(hole, w, h)}')` : ''
      const s = shutter.current!
      s.style.display = p > 0 ? '' : 'none'
      if (p <= 0) return
      const all = blades(p, ...eye.current, w, h)
      ;[...s.children].forEach((c, i) => c.setAttribute('d', all[i]))
    }
    const paintRise = () => {
      const v = rise.get()
      plate.current!.style.transform = v ? `translateY(${(v * 260).toFixed(1)}px)` : ''
      root.current!.style.setProperty('--come', String(1 - v))
    }
    const all = [
      t.on('change', (v) => {
        paint()
        const by = passed(was, v, live.current.stops)
        was = v
        if (by && !reduced && rise.get() < 0.02) {
          needle.jump(Math.sign(by) * -11)
          animate(needle, 0, SNAP)
        }
        setAt(Math.round(v * 24) / 24)
      }),
      inner.on('change', paintRing), needle.on('change', paintNeedle), open.on('change', paintIris), rise.on('change', paintRise),
    ]
    paint(); paintRing(); paintNeedle(); paintIris(); paintRise()
    return () => all.forEach((off) => off())
  }, [stage, t, inner, needle, open, rise, reduced])

  const roll = useCallback((to: number, velocity?: number) => {
    setMoving(true)
    if (reduced) {
      t.jump(to)
      setAt(to)
      return setMoving(false)
    }
    const far = Math.abs(to - t.get()) > 14
    animate(t, to, far ? { duration: 1.05, ease: [0.5, 0, 0.15, 1], onComplete: () => setMoving(false) } : { ...FALL, ...(velocity === undefined ? {} : { velocity }), onComplete: () => setMoving(false) })
  }, [t, reduced])
  /** Turns to an hour. To now, and it goes on with the time. */
  const turnTo = useCallback((to: number, velocity?: number) => {
    const home = Math.abs(to - live.current.now) < 0.02
    setAway(!home)
    setChosen(null)
    setOverThing(null)
    roll(home ? live.current.now : to, velocity)
  }, [roll])
  const bring = useCallback((place: number) => {
    const to = ringTo(inner.get(), place)
    if (reduced) inner.jump(to)
    else animate(inner, to, FALL)
  }, [inner, reduced])
  const choose = useCallback((place: number) => {
    setChosen(place)
    bring(place)
  }, [bring])

  /* With the time. In the morning a new day begins, and the dial is simply where it is. */
  const day0 = useRef(today)
  useEffect(() => {
    if (day0.current !== today) {
      const by = daysBetween(day0.current, today) * DAY
      day0.current = today
      t.jump(t.get() - by)
    }
    if (!away) roll(now)
  }, [now, away, today, roll, t])

  /* It arrives once: the dial comes up and runs in to now. Any key or click and it is there. */
  useEffect(() => {
    if (rise.get() === 0) return
    t.jump(live.current.now - 5)
    const a = [animate(rise, 0, ARRIVE), animate(t, live.current.now, ARRIVE)]
    const skip = () => a.forEach((x) => x.complete())
    window.addEventListener('pointerdown', skip, { once: true })
    window.addEventListener('keydown', skip, { once: true })
    return () => {
      window.removeEventListener('pointerdown', skip)
      window.removeEventListener('keydown', skip)
    }
  }, [rise, t])

  /* Going in and coming back. */
  const wasHere = useRef(here)
  useLayoutEffect(() => {
    if (wasHere.current === here) return
    wasHere.current = here
    if (here) {
      setChosen(null)
      if (!live.current.away) t.jump(live.current.now)
    } else setHeld(null)
    if (reduced) open.jump(here ? 0 : 1)
    else animate(open, here ? 0 : 1, IRIS)
  }, [here, reduced, open, t])

  /** What you type goes to its hour while you type it. */
  const { draft } = todos
  const goal = here && todos.text !== null && draft?.time ? daysBetween(today, draft.date) * DAY + minutesOf(draft.time) / 60 : null
  const on = under(things, at)
  const pointed = overThing && !moving ? things.find((x) => x.key === overThing) ?? null : null
  const thing = pointed ?? on
  const section = overSlot !== null ? overSlot % places.length : chosen
  const place = section !== null ? sections[section] : null
  /** The rings are geared: where the thing under the mark belongs comes to the mark as well. */
  const follows = goal !== null && draft ? places.indexOf(placeOf(draft.kind)) : on ? places.indexOf(on.place) : null
  useEffect(() => {
    if (chosen === null && follows !== null && !moving) bring(follows)
  }, [follows, chosen, moving, bring])
  const [slot, setSlot] = useState(0)
  useEffect(() => inner.on('change', (v) => setSlot(slotAt(v))), [inner])

  const enter = useCallback((id: PlaceId, from?: { clientX: number; clientY: number }) => {
    const box = root.current!.getBoundingClientRect()
    const k = box.width / stage.w || 1
    eye.current = from ? [(from.clientX - box.left) / k, (from.clientY - box.top) / k] : [cx, edge + 300]
    setThrough(id)
    go(...pageOf(id))
  }, [go, stage, cx, edge])
  const openThing = useCallback((x: Thing, from?: { clientX: number; clientY: number }) => {
    if (x.todo) return todos.pick(x.todo)
    const { links } = world
    enter(x.place, from)
    if (x.place === 'gym' || x.place === 'food' || x.place === 'daily') links.health(x.place, x.date)
    else if (x.place === 'money') links.money(x.date)
    else if (x.place === 'college') links.subject(x.title)
    else if (x.place === 'calendar') links.day(x.date)
  }, [todos, world, enter])

  /* Holding a to-do: it stays, the day moves. */
  const hold = useCallback((todo: Todo) => {
    setHeld(todo)
    setAway(true)
  }, [])
  const putDown = useCallback(() => {
    if (!held) return
    const to = Math.round(t.get() * 4) / 4
    todos.move(held, { date: addDays(today, turnOf(to)), time: timeOf(Math.round(hourOf(to) * 60)) })
    setHeld(null)
    onLog('todos')
    turnTo(to)
  }, [held, t, todos, today, onLog, turnTo])

  useEffect(() => { if (goal !== null) turnTo(goal) }, [goal, turnTo])

  const act = (a: Act) => {
    a.does()
    if (a.place) onLog(a.place)
  }
  const tick = (todo: Todo): Act => ({ key: 'tick', text: todo.done ? 'Not done after all' : 'Done', by: 'Space', place: 'todos', does: () => { todos.finish(todo); if (!todo.time && away && todo.date <= today) turnTo(now) } })
  const actsOf = (x: Thing): Act[] => {
    if (x.usual) {
      const { usual } = x
      return ['night' in usual
        ? { key: 'usual', text: 'As usual', by: 'Enter', place: 'daily', does: () => world.daily.log([{ is: 'sleep', words: '', night: usual.night }], today) }
        : { key: 'usual', text: 'Had it', by: 'Enter', place: 'food', does: () => world.food.logAgain(usual.meal, { date: today, slot: usual.slot, at: timeOf(Math.round(minutesOf(usual.meal.time) / 5) * 5) }) },
      { key: 'open', text: 'Something else', does: () => openThing(x) }]
    }
    if (x.todo) {
      const { todo } = x
      return [...(x.at < now + 1 || todo.done ? [tick(todo)] : []), ...(todo.done ? [] : [{ key: 'move', text: 'Move', by: 'M', does: () => hold(todo) }]), ...(x.at >= now + 1 && !todo.done ? [tick(todo)] : []), { key: 'open', text: 'Change', by: 'Enter', does: () => todos.pick(todo) }]
    }
    return [{ key: 'open', text: `Open in ${names[x.place]}`, by: 'Enter', does: () => openThing(x) }]
  }

  /* Keys */
  keys.current = (e) => {
    if (!here || e.ctrlKey || e.metaKey || e.altKey || todos.text !== null) return false
    const target = e.target as HTMLElement
    if (target.closest('input, textarea, [role="dialog"], header')) return false
    const button = target.closest('button, [role="button"]')
    const k = e.key
    const way = { ArrowRight: 1, ArrowLeft: -1 }[k] as 1 | -1 | undefined
    if (way) {
      const from = t.isAnimating() && goalRef.current !== null ? goalRef.current : t.get()
      const to = held ? Math.round(from * 4) / 4 + way * 0.25 : e.shiftKey ? from + way * DAY : next(from, way, live.current.stops)
      goalRef.current = to
      turnTo(to)
      return true
    }
    if (k === 'PageUp' || k === 'PageDown') return turnTo(settle(t.get() + (k === 'PageUp' ? -DAY : DAY), 0, live.current.stops)), true
    if (k === 'Home') return turnTo(now), true
    if (k === 'ArrowUp' || k === 'ArrowDown') return choose(((chosen ?? slotAt(inner.get()) % 9) + (k === 'ArrowDown' ? (chosen === null ? 0 : 1) : -1) + 9) % 9), true
    if (/^[1-9]$/.test(k)) return choose(Number(k) - 1), true
    if (k === 'Escape') {
      if (held) return setHeld(null), true
      if (chosen !== null) return setChosen(null), true
      if (away) return turnTo(now), true
      return false
    }
    if (held) {
      if (k === 'Enter') putDown()
      return k.length === 1 || k === 'Enter'
    }
    if (button && (k === 'Enter' || k === ' ')) return false
    if (k === 'Enter') {
      if (chosen !== null) return enter(places[chosen]), true
      if (!on) return false
      const a = actsOf(on).find((x) => x.by === 'Enter')
      if (a) act(a)
      return !!a
    }
    if (k === ' ' && on?.todo) return act(tick(on.todo)), true
    if (chosen === null && k === 'm' && on?.todo && !on.todo.done) return hold(on.todo), true
    if (k === 'Delete' && on?.todo) return todos.remove(on.todo), onLog('todos'), true
    // What you begin to type while the dial is turned to an open hour goes there.
    if (/^[\p{L}\p{N}]$/u.test(k) && away && !on) {
      const to = Math.round(t.get() * 4) / 4
      return todos.begin(k, { date: addDays(today, turnOf(to)), time: timeOf(Math.round(hourOf(to) * 60)), ...(to < now ? { done: true } : {}) }), true
    }
    return false
  }
  const goalRef = useRef<number | null>(null)

  /* The wheel: each notch is worth a little, and once it stops the nearest thing catches the dial. */
  const turned = useRef({ to: 0, timer: 0, from: 0 })
  useEffect(() => {
    const el = root.current!
    const onWheel = (e: WheelEvent) => {
      if (!live.current.here || (e.target as Element).closest('input, textarea, [data-scroll]')) return
      e.preventDefault()
      const by = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 33 : 1)
      if (!by) return
      const w = turned.current
      if ((e.target as Element).closest('.f-ring')) {
        clearTimeout(w.timer)
        inner.set(inner.get() + by * 0.12)
        w.timer = window.setTimeout(() => choose(slotAt(inner.get()) % 9), 130)
        return
      }
      if (!w.timer) w.to = w.from = t.get()
      clearTimeout(w.timer)
      w.to += by * 0.0042
      setAway(true)
      setChosen(null)
      roll(w.to)
      w.timer = window.setTimeout(() => {
        w.timer = 0
        const { stops, held } = live.current
        const way = w.to > w.from ? 1 : -1
        let to = held ? Math.round(w.to * 4) / 4 : settle(w.to, 0, stops)
        // A single notch always gets somewhere.
        if (!held && (to - w.from) * way < 0.02) to = next(w.from, way, stops)
        turnTo(to)
      }, 120)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [t, inner, roll, turnTo, choose])

  /* By hand: the point you hold stays under it, and thrown it runs on. */
  const dragged = useRef(false)
  const grab = (e: React.PointerEvent) => {
    if (e.button) return
    const box = root.current!.getBoundingClientRect()
    const k = box.width / stage.w || 1
    const spot = (ev: { clientX: number; clientY: number }) => [(ev.clientX - box.left) / k, (ev.clientY - box.top) / k] as const
    const isRing = !!(e.target as Element).closest('.f-ring')
    const [x0, y0] = spot(e)
    let last = angleAt(shape, x0, y0)
    let sum = 0
    const begin = isRing ? inner.get() : t.get()
    const trail: [number, number][] = []
    dragged.current = false
    t.stop()
    const move = (ev: PointerEvent) => {
      const [x, y] = spot(ev)
      const a = angleAt(shape, x, y)
      sum -= shortWay(last, a)
      last = a
      if (!dragged.current && Math.hypot(x - x0, y - y0) < 5) return
      if (!dragged.current) {
        dragged.current = true
        document.documentElement.classList.add('grabbing')
        setChosen(null)
        if (!isRing) {
          setAway(true)
          setMoving(true)
        }
      }
      if (isRing) return inner.set(begin + sum)
      const v = begin + sum / 15
      trail.push([ev.timeStamp || performance.now(), v])
      if (trail.length > 6) trail.shift()
      t.set(v)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
      if (!dragged.current) return
      setTimeout(() => (dragged.current = false))
      if (isRing) return choose(slotAt(inner.get()) % 9)
      const [a, b] = [trail[0], trail.at(-1)!]
      const speed = b[0] - a[0] > 8 ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0
      turnTo(live.current.held ? Math.round(coasts(t.get(), speed) * 4) / 4 : settle(t.get(), speed, live.current.stops), speed)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const pick = useCallback((x: Thing) => {
    if (dragged.current || live.current.held) return
    if (Math.abs(x.at - t.get()) < 0.03) return openThing(x)
    turnTo(x.at)
  }, [t, turnTo, openThing])
  const openSlot = useCallback((s: number, e: { clientX: number; clientY: number }) => {
    if (dragged.current || live.current.held) return
    enter(places[s % 9], e)
  }, [enter])
  const over = useCallback((key: string | null) => setOverThing(key), [])

  /* What is said */
  const evening = now >= EVENING
  const blanks = evening && !fresh ? blanksOf(world.gym.store, today) : []
  const fill = (b: Blank) => {
    if (b.id === 'sky') {
      world.links.day(today)
      return world.calendar.setNoting(today)
    }
    enter(b.id === 'meals' ? 'food' : 'daily')
    world.links.health(b.id === 'meals' ? 'food' : 'daily', today)
  }
  const list = (what: Blank[]) => what.map((b, i) => <span key={b.words}>{i > 0 && (i === what.length - 1 ? ' and ' : ', ')}<button type="button" className="f-word" onClick={() => fill(b)}>{b.words}</button></span>)
  const coming = things.find((x) => x.at > now + 0.02 && x.at < 30 && !x.done && !x.usual && x.hour !== null) ?? null
  const tomorrow = useMemo(() => thingsOn(world, 1, quarter).filter((x) => x.hour !== null).sort((a, b) => a.at - b.at)[0] ?? null, [things])
  const said = ((): { hour: string; day: string; title: string; about: ReactNode; acts: Act[]; ink?: CSSProperties } => {
    const hour = clock(hourOf(at), true)
    const day = turn === 0 && !away ? dateName(0) : `${dayName(turn)}, ${dayDate(turn).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
    if (held) {
      const to = Math.round(at * 4) / 4
      return { hour: clock(hourOf(to), true), day, title: held.text, about: 'Turn the day until it lies where you want it.', acts: [{ key: 'put', text: 'Put it here', by: 'Enter', does: putDown }, { key: 'no', text: 'Leave it', by: 'Esc', does: () => setHeld(null) }], ink: inkOf(on?.place ?? 'calendar') }
    }
    if (place) return { hour: place.value, day: place.what, title: names[place.id], about: place.about, acts: [{ key: 'in', text: `Open ${names[place.id]}`, by: 'Enter', does: () => enter(place.id) }, ...place.acts], ink: inkOf(place.id) }
    if (fresh && !away) return { hour, day, title: 'This is your day', about: 'What you write down lies at its hour, and so does what you plan. Begin with any one thing.', acts: [{ key: 'ask', text: 'Write something down', by: 'Ctrl K', does: onAsk }, { key: 'add', text: 'Plan something', does: () => todos.begin() }] }
    if (thing) {
      const then = thing === on && !away && coming && coming !== on ? ` Then ${coming.title} at ${clock(coming.hour!, true)}.` : ''
      return { hour: thing === on && !away ? hour : thing.hour === null ? '' : clock(thing.hour, true), day: thing === pointed ? `${dayName(turnOf(thing.at))}${thing.hour === null ? ', any time' : ''}` : thing.hour === null ? `${day}, any time` : day, title: thing.title, about: thing === on && !away && blanks.length ? <>{thing.about} Not written down yet: {list(blanks)}.</> : thing.about + then, acts: actsOf(thing), ink: inkOf(thing.place) }
    }
    if (!away) {
      const quick = likely(world).map((q): Act => ({ key: q.key, text: q.title, place: q.by[0] as Act['place'], does: () => { q.does() } }))
      const add: Act = { key: 'add', text: 'Plan something', does: () => todos.begin() }
      if (evening && !(coming && coming.at - now < 1.5)) return { hour, day, title: 'How was today?', about: blanks.length ? <>Not written down yet: {list(blanks)}.</> : tomorrow ? `All written down. Tomorrow starts with ${tomorrow.title} at ${clock(tomorrow.hour!, true)}.` : 'All written down.', acts: quick.length ? quick : [add] }
      if (coming) return { hour, day, title: `Free until ${clock(coming.hour!)}`, about: `Then ${coming.title}. Type to plan something before it.`, acts: [add, ...quick] }
      return { hour, day, title: data.plannedToday && data.plannedToday === data.doneToday ? 'All of today is done' : 'Nothing more today', about: tomorrow ? `Tomorrow starts with ${tomorrow.title} at ${clock(tomorrow.hour!, true)}.` : 'Type to plan something, like “Pay rent 8pm”.', acts: [add, ...quick] }
    }
    const past = at < now
    const to = Math.round(at * 4) / 4
    return { hour, day, title: past ? 'Nothing written here' : 'Still free', about: past ? 'Start typing what you did then.' : 'Start typing, and it lies here.', acts: [{ key: 'add', text: past ? 'Write it down' : 'Plan something here', does: () => todos.begin('', { date: addDays(today, turnOf(to)), time: timeOf(Math.round(hourOf(to) * 60)), ...(past ? { done: true } : {}) }) }] }
  })()
  const [digits, half] = [said.hour.replace(/\s*[AP]M$/i, ''), said.hour.match(/[AP]M$/i)?.[0] ?? '']
  const room = stage.w - cx - 28 - 48
  const { size, two } = fit(said.title, room)
  const left = cx - 28 - 48
  const long = ((held ? held.minutes : draft?.minutes) ?? 0) / 60
  const hand = held ? said.ink : draft ? inkOf(placeOf(draft.kind)) : undefined

  return (
    <div ref={root} className="front" inert={!here} data-held={!!held || undefined} data-away={away || undefined} style={{ width: stage.w, height: stage.h, ...(hand ?? said.ink) }}>
      <svg ref={plate} className="f-plate" width={stage.w} height={stage.h} onPointerDown={grab}>
        <g transform={`translate(${cx} ${cy})`}>
          <g ref={rim}>
            <Engraved shape={shape} hour={(((Math.round(at)) % 24) + 24) % 24} dawn={turn + (hourOf(at) >= 18 ? 1 : 0)} />
            <g transform={`rotate(${angleOf(now)})`} className="f-now"><path d={`M0 ${-R}V${-R + TRACK.tick + 26}`} /></g>
            <Rim shape={shape} things={near} on={section === null ? on?.key ?? null : null} held={held?.id ?? null} onPick={pick} onOver={over} />
          </g>
          <circle r={ring} className="f-well" />
          <path className="f-window" d={band(ring - deep, ring - 9, -SLOT / 2, SLOT / 2, 4)} style={inkOf(places[slot % 9])} />
          <g ref={inside} className="f-ring"><Ring shape={shape} deep={deep} sections={sections} on={slot} over={overSlot} onOpen={openSlot} onOver={setOverSlot} /></g>
          {(held || goal !== null) && (
            <g className="f-hand" style={hand} data-plan={!held || undefined}>
              <path d={long ? band(R - TRACK.band[1], R - TRACK.band[0], 0, angleOf(long), 2) : band(R - TRACK.band[1], R - TRACK.band[0], -0.35, 0.35)} />
              {held && long >= 0.75 && <text transform={`rotate(${angleOf(long) / 2})`} y={-R + 39}>{held.text.length > long * 24 ? held.text.split(' ')[0] : held.text}</text>}
            </g>
          )}
        </g>
        <g className="f-mark">
          <path d={`M${cx} 112V${edge - 6}`} />
          <path d={`M${cx} ${edge}V${edge + TRACK.tick + 26}`} data-thin />
          <g transform={`translate(${cx} ${edge - 22})`}><g ref={flap}><path className="f-needle" d="M-9 -6H9L0 28Z" /></g></g>
        </g>
      </svg>
      <div className="f-hour" style={{ left: 48, width: left, top: edge - 240 }}>
        <p className="f-digits" style={{ fontSize: digits.length > 6 ? 72 : 112 }}>{digits}{half && <small>{half}</small>}</p>
        <p>{said.day}</p>
        {away && !held && todos.text === null && <button type="button" className="f-word" onClick={() => turnTo(now)}>Back to now</button>}
      </div>
      <div className="f-says" style={{ left: cx + 28, width: room, top: edge - 240 }}>
        {todos.text !== null ? (
          <div className="headline f-add"><AddLine todos={todos} onAdd={() => onLog('todos')} />{todos.picked && <button type="button" className="f-word" onClick={() => { todos.remove(todos.picked!); onLog('todos') }}>Delete it</button>}</div>
        ) : (
          <>
            <h1 ref={title} tabIndex={-1} style={{ fontSize: size }} data-two={two || undefined}>{said.title}</h1>
            {note && !held && chosen === null ? note : <p className="f-about">{said.about}</p>}
            <div className="f-acts">
              {said.acts.slice(0, 4).map((a, i) => <button key={a.key} type="button" data-first={!i || undefined} onClick={() => act(a)}>{a.text}{a.by && !i && <kbd>{a.by}</kbd>}</button>)}
            </div>
          </>
        )}
      </div>
      <svg className="f-shutter" width={stage.w} height={stage.h} aria-hidden="true"><g ref={shutter} style={{ ...inkOf(through), display: 'none' }}>{places.map((p, i) => <path key={p} data-odd={i % 2 || undefined} />)}</g></svg>
    </div>
  )
}
