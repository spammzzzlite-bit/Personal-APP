import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { animate, motionValue, type MotionValue } from 'motion/react'
import type { World } from '../anything/world'
import type { Night } from '../daily/sleep'
import { addDays, daysBetween } from '../data/dates'
import { clock, dayDate, type Snapshot } from '../data/derive'
import type { Todo } from '../data/format'
import type { Page } from '../Header'
import type { Place } from '../health/sides'
import type { Undoer } from '../health/useUndo'
import { minutesOf, timeOf } from '../health/workouts'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { waysOf } from '../anything/readers'
import { elsewhere, whereOf } from '../anything/belongs'
import { usualOf, nightsTo, offered } from '../daily/sleep'
import type { Stroke as Lying } from '../calendar/lay'
import { queueOf } from '../calendar/queued'
import { firstOf } from '../calendar/say'
import { bitLink, bitName } from '../later/day'
import { siteOf } from '../later/sites'
import { useLive } from '../later/live'
import { AddLine } from '../todos/AddLine'
import { stepOf } from '../todos/steps'
import { wantsStep } from '../todos/when'
import { areaOf } from '../todos/words'
import { isAsked } from '../words/ask'
import { Asked, Digits } from './Asked'
import { Engraved, inkOf, Ring, Rim, Whole } from './Dial'
import { endOf } from './evening'
import { leads, useFacts } from './facts'
import { fit, lengthOf } from './plan'
import { quickOf, sectionsOf, type Act } from './sections'
import { finish, Stroke } from './Stroke'
import { around, places, thingsOn, under, type PlaceId, type Thing } from './things'
import { PLACES, angleAt, angleOf, band, coasts, cut, DAY, frameOf, hourOf, next, opening, passed, placeAt, ringTo, settle, shapeOf, shortWay, slotAt, TRACK, turnOf } from './turn'
import { useWalkOn } from './walk'
import { SHORT, stopsOf, usualHours, type StopId } from './wind'
import { isChar, Letters } from '../words/letters'
import './front.css'

/** The dial has weight: it takes a moment to come and rocks once as it falls into its detent. */
const FALL = { type: 'spring', stiffness: 150, damping: 20, mass: 1, restDelta: 0.0005 } as const
const SNAP = { type: 'spring', stiffness: 900, damping: 15, mass: 0.6 } as const
const FAR = [0.45, 0, 0.15, 1] as const
const GO = { duration: 0.42, ease: [0.5, 0, 0.2, 1] } as const
const ARRIVE = { duration: 0.8, ease: [0.16, 0.9, 0.25, 1] } as const

interface Props {
  world: World
  data: Snapshot
  stage: Stage
  /** You are on Home. */
  here: boolean
  reduced: boolean
  title: Ref<HTMLHeadingElement>
  /** What was just done from here, until its words make room again. */
  logged: { said: string | null; undoable: number; undo: () => void } | null
  /** Keys go here first while you are on Home. True when it was one of ours. */
  keys: { current: ((e: KeyboardEvent) => boolean) | null }
  go: (page: Page, place?: Place) => void
  onAsk: () => void
  onLog: (to: Undoer) => void
  /** In a small window: how the day opens as a list, and how far Home is open while a page is pulled back into it, null when nobody pulls. */
  slim?: { onList: () => void; pulled: MotionValue<number> | null }
}

const placeOf = (kind: string): PlaceId => (kind === 'gym' ? 'gym' : areaOf(kind) === 'health' ? 'daily' : (areaOf(kind) as PlaceId))
const dayName = (turn: number) => (turn === 0 ? 'Today' : turn === -1 ? 'Yesterday' : turn === 1 ? 'Tomorrow' : dayDate(turn).toLocaleDateString(undefined, { weekday: 'long' }))
const dateName = (turn: number) => dayDate(turn).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
const quarter = (v: number) => Math.round(v * 4) / 4
const timeAt = (t: number) => timeOf(Math.round(hourOf(t) * 60))
/** How wide a button is about. */
const wideOf = (a: Act, first: boolean) => a.text.length * 8.4 + (first ? 38 + (a.by ? a.by.length * 7 + 10 : 0) : 32)

/** Home: your days as one great dial that turns under a mark, and the ten places on the ring inside it. */
export function Front({ stage, world, data, here, reduced, title, logged, keys, go, onAsk, onLog, slim }: Props) {
  const { today, todos } = world
  const it = useFacts(world, data)
  const now = world.hour
  const { calendar: cal } = world
  // Typed here, words are read as in Ctrl K.
  todos.reads.current = (text) => waysOf(text, world)
  const small = !!slim
  const shape = useMemo(() => shapeOf(stage, small), [stage, small])
  const { cx, cy, R, ring, edge, zoom, deep, slot: wideSlot } = shape

  const [t] = useState(() => motionValue(now))
  const [inner] = useState(() => motionValue(places.indexOf(it.loud) * wideSlot))
  const [needle] = useState(() => motionValue(0))
  const [open] = useState(() => motionValue(here ? 0 : 1))
  const [rise] = useState(() => motionValue(here && !reduced ? 1 : 0))
  /** What the mark is on, so that the words follow and nothing else is drawn again. */
  const [at, setAt] = useState(now)
  const [moving, setMoving] = useState(false)
  /** The dial goes with the time, until you turn it. */
  const [away, setAway] = useState(false)
  /** The slot of the ring that was brought to the mark, while the words are about it. */
  const [chosen, setChosen] = useState(false)
  const [overSlot, setOverSlot] = useState<number | null>(null)
  const [overThing, setOverThing] = useState<string | null>(null)
  /** A to-do you hold under the mark while the day turns beneath it. */
  const [held, setHeld] = useState<Todo | null>(null)
  /** One you pull along the rim, and the hour it is at. */
  const [pulled, setPulled] = useState<{ todo: Todo; at: number } | null>(null)
  const [gone, setGone] = useState(!here)
  const root = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLDivElement>(null)
  const rim = useRef<SVGGElement>(null)
  const inside = useRef<SVGGElement>(null)
  const flap = useRef<SVGGElement>(null)
  const plate = useRef<SVGSVGElement>(null)
  const wound = useRef<SVGPathElement>(null)
  const seam = useRef<SVGPathElement>(null)
  /** Which segment opens: how far from the mark it stands. */
  const door = useRef(0)

  const turn = turnOf(at)
  const five = Math.floor(now * 12) / 12
  const days = [world.calendar.days, world.food.meals, world.food.offers, world.daily.sleptBy, world.daily.dosesBy, world.money.days, world.outreach.leads]
  const things = useMemo(() => around(world, turn, five), [turn, five, today, ...days]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Only one half turn each way is on the dial: beyond it lies the same hour of another day. */
  const middle = Math.round(at / 2) * 2
  const near = useMemo(() => things.filter((x) => Math.abs(x.at - middle) < 11), [things, middle])
  const stops = useMemo(() => [...things.map((x) => x.at), now].sort((a, b) => a - b), [things, now])

  /** What was just kept for later is said here too, by the drawer itself (later/Catching.tsx). */
  const keeps = useLive(world.later.live, (s) => !!s.kept || !!s.says)

  /* The evening, today's or one that is being finished: `back` days before. */
  const [back, setBack] = useState(0)
  const date = addDays(today, -back)
  const off = -back * DAY
  const lacks = useMemo(() => (back ? it.openOn(date) : { blanks: it.blanks, left: it.left }), [back, date, it.openOn, it.blanks, it.left]) // eslint-disable-line react-hooks/exhaustive-deps
  const stopsOn = (of: typeof lacks, back: number) => stopsOf(of.blanks, of.left.split(' '), usualHours(world), back ? DAY : five).map((s) => (back ? { ...s, at: s.at - back * DAY } : s))
  const blank = useMemo(() => stopsOn(lacks, back), [lacks, back, five]) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = useMemo(() => blank.map((s) => s.id), [blank])
  /** Where each question stands. It stays there once it is answered. */
  const stood = useRef(new Map<string, number>())
  const words = useRef(new Map<string, string>())
  const { asked, asking, close, over: ended, list, begin, key: askKey } = useWalkOn<StopId>({ world, date, open: ids, here, onLog, onBegin: useCallback(() => { stood.current.clear(); setHeld(null); setChosen(false) }, []) })
  /** Tonight's questions, or those of a day that is over. */
  const ask = useCallback((days = 0) => {
    if (days !== back) words.current.clear()
    setBack(days)
    begin(days ? stopsOn(it.openOn(addDays(today, -days)), days).map((s) => s.id) : undefined)
  }, [back, begin, it.openOn, today, five]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (back && !asked && !ended) setBack(0) }, [back, asked, ended])
  /** What you did as it is being typed into a question. */
  const [lying, setLying] = useState<Lying[] | null>(null)
  // Where its outline lies already, or else at its own hour.
  for (const s of blank) if (!stood.current.has(s.id)) stood.current.set(s.id, (!back && things.find((x) => x.usual && ('night' in x.usual ? s.id === 'night' : x.usual.slot === s.id))?.at) || s.at)
  /** The open places as they lie on the rim. Your usual meals and night are there as outlines already, and what has an hour of its own lies at it once it is written. */
  const marks = useMemo(() => (turn !== -back || !(it.evening || back) ? [] : [...new Set([...ids, ...(list ?? [])])].flatMap((id) => {
    const full = !ids.includes(id)
    const at = stood.current.get(id) ?? 0
    if (full ? !['water', 'steps', 'did', 'spent', 'sky'].includes(id) : !back && things.some((x) => x.usual && ('night' in x.usual ? id === 'night' : x.usual.slot === id))) return []
    return [{ id, at, full }]
  })), [turn, back, it.evening, ids, list, things])
  const spots = useMemo(() => marks.map((m) => m.at), [marks])
  const spot = asked ? stood.current.get(asked) ?? now : null
  const notch = useRef<((by: 1 | -1) => void) | null>(null)
  const { sleptBy, latestOn } = world.daily
  const usualNight = back ? offered(usualOf(nightsTo(sleptBy, date, 14)), latestOn(date)) : world.daily.offer
  const [night, setNight] = useState<{ value: Night; part: 'from' | 'to'; usual: boolean }>({ value: { from: 0, to: 480 }, part: 'to', usual: false })
  const sleeping = asked === 'night'

  const live = useRef({ stops, now, away, here, held, sleeping, asked, off })
  live.current = { stops, now, away, here, held, sleeping, asked, off }

  /* Drawn straight from the values, without React in between. */
  useLayoutEffect(() => {
    let was = t.get()
    const paint = () => {
      rim.current?.setAttribute('transform', `rotate(${(-angleOf(t.get())).toFixed(3)})`)
      if (wound.current) wound.current.setAttribute('d', live.current.asked && t.get() - live.current.off > 6.02 ? band(R - 4, R + 0.5, angleOf(6), angleOf(Math.min(t.get() - live.current.off, 29.9))) : '')
    }
    const paintRing = () => inside.current?.setAttribute('transform', `rotate(${(-inner.get()).toFixed(3)})`)
    const paintNeedle = () => flap.current?.setAttribute('transform', `rotate(${needle.get().toFixed(2)})`)
    const paintOpen = () => {
      const p = open.get()
      const el = root.current!
      el.style.visibility = p >= 1 ? 'hidden' : ''
      const hole = p > 0 && p < 1 ? opening(p, shape, door.current, stage.w, stage.h) : ''
      // The segment is drawn around the middle of the dial, so the window around it is too.
      face.current!.style.clipPath = hole ? `path(evenodd, 'M0 0H${stage.w}V${stage.h}H0Z${moved(hole, cx, cy)}')` : ''
      face.current!.style.setProperty('--gone', String(clamp(p * 2.4)))
      seam.current!.setAttribute('d', hole)
      seam.current!.style.opacity = String(1 - p)
    }
    const paintRise = () => {
      const v = rise.get()
      plate.current!.style.transform = v ? `translateY(${(v * 190).toFixed(1)}px)` : ''
      root.current!.style.setProperty('--come', String(1 - v))
    }
    const all = [
      t.on('change', (v) => {
        paint()
        const by = passed(was, v, live.current.stops)
        was = v
        if (by && !reduced && rise.get() < 0.02) {
          needle.jump(Math.sign(by) * -9)
          animate(needle, 0, SNAP)
        }
        setAt(Math.round(v * 24) / 24)
      }),
      inner.on('change', paintRing), needle.on('change', paintNeedle), open.on('change', paintOpen), rise.on('change', paintRise),
    ]
    paint(); paintRing(); paintNeedle(); paintOpen(); paintRise()
    return () => all.forEach((off) => off())
  }, [stage, shape, cx, cy, R, t, inner, needle, open, rise, reduced, asked, gone])

  const roll = useCallback((to: number, velocity?: number) => {
    setMoving(true)
    if (reduced) {
      t.jump(to)
      setAt(to)
      return setMoving(false)
    }
    const far = Math.abs(to - t.get())
    animate(t, to, far > 6 ? { duration: Math.min(1.1, 0.5 + far * 0.04), ease: FAR, onComplete: () => setMoving(false) } : { ...FALL, ...(velocity === undefined ? {} : { velocity }), onComplete: () => setMoving(false) })
  }, [t, reduced])
  /** Turns to an hour. To now, and it goes on with the time. */
  const turnTo = useCallback((to: number, velocity?: number) => {
    const home = Math.abs(to - live.current.now) < 0.02
    if (live.current.sleeping) to = quarter(to)
    else setAway(!home)
    setChosen(false)
    setOverThing(null)
    roll(home && !live.current.sleeping ? live.current.now : to, velocity)
  }, [roll])
  const bring = useCallback((place: number) => {
    const to = ringTo(inner.get(), place, wideSlot)
    if (reduced) inner.jump(to)
    else animate(inner, to, FALL)
  }, [inner, reduced, wideSlot])
  const choose = useCallback((place: number) => { setChosen(true); bring(place) }, [bring])

  /* With the time. In the morning a new day begins, and the dial is simply where it is. */
  const day0 = useRef(today)
  useEffect(() => {
    if (day0.current !== today) {
      const by = daysBetween(day0.current, today) * DAY
      day0.current = today
      t.jump(t.get() - by)
    }
    if (!away && !live.current.asked) roll(now)
  }, [now, away, today, roll, t])

  /* From question to question, and back to now when they are over. */
  const walked = useRef(false)
  useEffect(() => {
    if (asked === 'night') {
      const value = usualNight ?? { from: 0, to: 480, rough: true }
      setNight({ value, part: 'to', usual: !!usualNight })
      return roll(value.to / 60 + off)
    }
    if (spot !== null) roll(spot)
    else if (walked.current) { setAway(false); roll(live.current.now) }
  }, [asked]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { walked.current = !!asked }, [asked])
  /** The end of the night under the mark goes with the dial. */
  const settled = sleeping && !moving ? Math.round(quarter(at - off) * 60) : null
  useEffect(() => {
    if (settled === null) return
    setNight((n) => {
      if (Math.abs(n.value[n.part] - settled) < 8) return n
      const { from, to } = n.value
      const latest = latestOn(date)
      const value = n.part === 'from' ? { from: clamp(settled, -240, to - 60), to } : { from, to: clamp(settled, Math.max(240, from + 60), Math.min(900, latest)) }
      if (value[n.part] !== settled) roll(value[n.part] / 60 + off)
      return { ...n, value, usual: false }
    })
  }, [settled]) // eslint-disable-line react-hooks/exhaustive-deps
  const take = useCallback((part: 'from' | 'to') => { setNight((n) => ({ ...n, part })); roll(night.value[part] / 60 + off) }, [night.value, off, roll])
  // What you did comes into view as you type it.
  useEffect(() => {
    if (asked !== 'did') return
    if (!lying?.length) return roll(spot ?? live.current.now)
    const [a, b] = [lying[0], lying.at(-1)!].map((s) => daysBetween(today, s.date) * DAY + minutesOf(s.time) / 60)
    roll((a + b) / 2)
  }, [lying]) // eslint-disable-line react-hooks/exhaustive-deps

  /* A page pulled down with a finger lets Home close in around it. */
  const pulledBy = slim?.pulled ?? null
  useLayoutEffect(() => {
    if (!pulledBy) return
    setGone(false)
    const follow = () => open.jump(pulledBy.get())
    follow()
    return pulledBy.on('change', follow)
  }, [pulledBy, open])

  /* It arrives once: the dial comes up and runs in to now. Any key or click and it is there. */
  useEffect(() => {
    if (rise.get() === 0) return
    t.jump(live.current.now - 4)
    const a = [animate(rise, 0, ARRIVE), animate(t, live.current.now, ARRIVE)]
    // Before anything else hears the key or the click, and only as long as it is on its way.
    const skip = () => { off(); a.forEach((x) => x.complete()) }
    const off = () => { window.removeEventListener('pointerdown', skip, true); window.removeEventListener('keydown', skip, true) }
    window.addEventListener('pointerdown', skip, true)
    window.addEventListener('keydown', skip, true)
    void Promise.all(a).then(off)
    return off
  }, [rise, t])

  /* Going in and coming back */
  const wasHere = useRef(here)
  useLayoutEffect(() => {
    if (wasHere.current === here) return
    wasHere.current = here
    if (here) {
      setGone(false)
      setChosen(false)
      if (!live.current.away) t.jump(live.current.now)
    } else setHeld(null)
    const done = () => { if (!here) setGone(true) }
    if (reduced) { open.jump(here ? 0 : 1); done() } else animate(open, here ? 0 : 1, { ...GO, onComplete: done })
  }, [here, reduced, open, t])

  /** What you type goes to its hour while you type it. */
  const writes = here && todos.text !== null && !todos.picked
  const hourIn = (s: { date: string; time: string }) => daysBetween(today, s.date) * DAY + minutesOf(s.time) / 60
  /** Several things lie on the rim before they are saved, and a question is none of them. */
  const query = writes && isAsked(todos.text!)
  /** When the words belong to another page, the box under the line says so, and nothing is drawn as if it were a to-do. */
  const typed = todos.text ?? ''
  const owner = useMemo(() => {
    if (!writes || query || todos.aim || todos.facing || todos.kind || todos.role || !typed.trim() || (todos.stays && typed.startsWith(todos.stays))) return null
    const r = elsewhere({ by: 'todos', text: typed, day: null, clear: () => undefined, home: true }, world)
    return r && whereOf(r)
  }, [writes, query, typed, todos.aim, todos.facing, todos.kind, todos.role, todos.stays, world])
  const draft = owner ? null : todos.draft
  const lies = writes && !query && !owner ? cal.laid : null
  const row = lies?.strokes ?? null
  const kept = lies?.kept.find((x) => x.time)
  const goal = query || owner ? null : row?.length ? hourIn(row[0]) : lies ? (kept ? hourIn({ date: kept.date, time: kept.time! }) : null) : writes && draft?.time ? hourIn({ date: draft.date, time: draft.time }) : null
  // Turned to an hour that was only read on the way, the dial goes back to now.
  const lost = !!owner || (writes && !!todos.why && !lies)
  useEffect(() => { if (lost && live.current.away) turnTo(live.current.now) }, [lost, turnTo])
  useEffect(() => { if (goal !== null) turnTo(goal) }, [goal, turnTo])
  /** Added, it is what the mark goes to. */
  const save = useCallback(() => {
    if (query || owner || !(draft || lies)) return
    if (goal !== null) laid.current = { id: null, hour: goal, had: new Set(todos.list.map((x) => x.id)) }
    // As in the Calendar: several things at once, and what was trained goes to Gym.
    cal.putUp()
    onLog('todos')
  }, [query, owner, draft, lies, goal, cal, todos.list, onLog])
  // The evening is over until you do something else.
  useEffect(() => { if (ended && (away || chosen || todos.text !== null)) close() }, [ended, away, chosen, todos.text, close])
  /** What was just done is said until you turn on to something else. */
  const spoke = logged?.said ?? null
  const spokeAt = useRef<{ said: string | null; at: number | null }>({ said: null, at: null })
  if (spokeAt.current.said !== spoke) spokeAt.current = { said: spoke, at: null }
  if (spoke && !moving && spokeAt.current.at === null) spokeAt.current.at = at
  const says = !!spoke && !(away && spokeAt.current.at !== null && Math.abs(spokeAt.current.at - at) > 0.2)
  const on = under(things, at)
  const pointed = overThing && !moving && !asked && !pulled ? things.find((x) => x.key === overThing) ?? null : null
  const thing = pointed ?? (away ? on : null)
  const sections = useMemo(() => sectionsOf(world, it, data, () => todos.begin()), [it, data, world.gym.workouts, world.food.meals, world.daily.sleptBy, world.daily.waterBy, world.daily.dosesBy, world.money.days, world.outreach.leads, world.college.coming, world.wall.pieces, world.patterns.offers]) // eslint-disable-line react-hooks/exhaustive-deps
  const [slot, setSlot] = useState(() => slotAt(inner.get(), wideSlot))
  useEffect(() => inner.on('change', (v) => setSlot(slotAt(v, wideSlot))), [inner, wideSlot])
  const about = overSlot !== null && !asked && !pulled ? sections[placeAt(overSlot)] : chosen ? sections[placeAt(slot)] : null
  /** The rings are geared: where the thing under the mark belongs comes to the mark as well. */
  const stop = asked && blank.find((s) => s.id === asked)
  const follows = stop ? stop.place : goal !== null && draft ? placeOf(draft.kind) : away ? on?.place ?? null : on?.place ?? it.loud
  useEffect(() => { if (!chosen && follows !== null && !moving && here) bring(places.indexOf(follows)) }, [follows, chosen, moving, bring, here])

  const enter = useCallback((id: PlaceId, at?: number) => {
    door.current = at === undefined ? ringTo(inner.get(), places.indexOf(id), wideSlot) - inner.get() : at * wideSlot - inner.get()
    go(leads[id].area, leads[id].place)
  }, [go, inner, wideSlot])
  const openThing = useCallback((x: Thing) => {
    if (x.todo) return todos.pick(x.todo)
    const { links } = world
    enter(x.place)
    if (x.place === 'gym' || x.place === 'food' || x.place === 'daily') links.health(x.place, x.date)
    else if (x.place === 'money') links.money(x.date)
    else if (x.place === 'college') links.subject(x.title)
    else if (x.place === 'calendar') links.day(x.date)
  }, [todos, world, enter])

  /* Holding a to-do: it stays, the day moves. */
  const hold = useCallback((todo: Todo) => { setHeld(todo); setAway(true) }, [])
  /** Laid beside others it may be moved a little, so the mark goes to it and not to its hour. */
  const laid = useRef<{ id: string | null; hour: number; had: Set<string> } | null>(null)
  useEffect(() => {
    const l = laid.current
    const it = l && things.find((x) => x.todo && (l.id ? x.todo.id === l.id : !l.had.has(x.todo.id)) && x.hour !== null && Math.abs(turnOf(x.at) * DAY + x.hour - l.hour) < 0.02)
    if (!it) return
    laid.current = null
    turnTo(it.at)
  }, [things, turnTo])
  const lay = useCallback((todo: Todo, to: number) => {
    laid.current = { id: todo.id, hour: to, had: new Set() }
     todos.move(todo, { date: addDays(today, turnOf(to)), time: timeAt(to) })
    onLog('todos')
  }, [todos, today, onLog])
  const putDown = useCallback(() => {
    if (!held) return
    const to = quarter(t.get())
    lay(held, to)
    setHeld(null)
    turnTo(to)
  }, [held, t, lay, turnTo])
  /** What is typed on another day belongs to it, also where something lies already. */
  const planOn = useCallback((first: string) => todos.begin(first, { date: addDays(today, turnOf(t.get())), ...(turnOf(t.get()) < 0 ? { done: true } : {}) }), [t, todos, today])
  /** The evening goes on into tomorrow: the dial turns to its first free hour, and what you type lies there. */
  const [ahead, setAhead] = useState(false)
  const planTomorrow = useCallback(() => {
    const { gaps } = cal.days.on(addDays(today, 1))
    const free = gaps.find(([a, b]) => a <= 9 && b >= 10) ? 9 : gaps[0]?.[0] ?? 9
    setAhead(true)
    turnTo(DAY + Math.ceil(free * 4) / 4)
  }, [cal.days, today, turnTo])
  useEffect(() => { if (ahead && !moving && turn !== 1) setAhead(false) }, [ahead, moving, turn])
  const plan = useCallback((first = '') => {
    const to = quarter(t.get())
    todos.begin(first, { date: addDays(today, turnOf(to)), time: timeAt(to), ...(to < now ? { done: true } : {}) })
  }, [t, todos, today, now])

  const act = (a: Act) => { a.does(); if (a.place) onLog(a.place) }
  /** Of something with steps the next one is done, and only at the end all of it. */
  const does = (todo: Todo) => { const next = !todo.done && stepOf(todo); if (next) todos.tickStep(todo, next.at); else if (todo.done) todos.finish(todo); else finish(world, todo) }
  const tick = (todo: Todo): Act => ({ key: 'tick', text: todo.done ? 'Not done after all' : stepOf(todo) ? 'Step done' : 'Done', by: 'Space', place: 'todos', does: () => does(todo) })
  const change = (todo: Todo): Act => ({ key: 'change', text: 'Change', does: () => todos.pick(todo) })
  const opens = (link: string) => () => { window.open(link, '_blank', 'noopener,noreferrer') }
  /** What helps to begin it: what opens with it, and its next step for a quarter of an hour. */
  const begins = (todo: Todo): Act[] => {
    const next = stepOf(todo)
    const link = next?.step.link ?? todo.link
    const at = next && (!todo.time || todo.date < today) ? cal.begin.quarter() : null
    return [
      ...(link ? [{ key: 'link', text: `Open ${siteOf(link).name}`, does: opens(link) }] : []),
      ...(at !== null ? [{ key: 'begin', text: `Just ${todo.steps!.some((s) => s.done) ? 'this step' : 'the first step'}, ${at - now < 0.2 ? 'now' : `at ${clock(at, true)}`}`, place: 'todos' as const, does: () => cal.begin.beginAt(todo) }] : []),
      ...(wantsStep(todo, today) ? [{ key: 'step', text: 'First step?', does: () => todos.pick(todo) }] : []),
    ]
  }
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
      if (todo.done) return [tick(todo), change(todo)]
      const move: Act = { key: 'move', text: 'Move', by: 'M', does: () => { turnTo(x.at); hold(todo) } }
      return x.at < now + 1 ? [tick(todo), move, change(todo)] : [move, tick(todo), change(todo)]
    }
    return [{ key: 'open', text: `Open ${leads[x.place].name}`, by: 'Enter', does: () => openThing(x) }]
  }

  /* What is said */
  const writing = it.blanks.length > 0
  const said = ((): { hour: string; day: string; big: string; line: ReactNode; acts: Act[]; todo?: Todo; ink?: CSSProperties } => {
    const hour = clock(hourOf(at), true)
    const day = away ? `${dayName(turn)}${Math.abs(turn) < 2 ? `, ${dayDate(turn).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}` : ` ${dayDate(turn).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`}` : dateName(0)
    if (held) return { hour: clock(hourOf(quarter(at)), true), day, big: held.text, line: 'Turn the day until it lies where you want it.', acts: [{ key: 'put', text: 'Put it here', by: 'Enter', does: putDown }, { key: 'no', text: 'Leave it', does: () => setHeld(null) }] }
    if (pulled) return { hour: clock(hourOf(pulled.at), true), day, big: pulled.todo.text, line: 'Let go, and it lies there.', acts: [] }
    if (about) return { hour: about.value, day: about.what, big: leads[about.id].name, line: about.said.big === leads[about.id].name ? about.said.line : [about.said.big && `${about.said.big}${about.said.line && !/^(to|in|written)\b/.test(about.said.line) ? '.' : ''}`, about.said.line].filter(Boolean).join(' '), acts: [{ key: 'in', text: `Open ${leads[about.id].name}`, by: 'Enter', does: () => enter(about.id, overSlot ?? slot) }, ...about.acts] }
    const step = thing?.todo && !thing.todo.done ? stepOf(thing.todo) : null
    if (thing) return { hour: thing.hour === null ? 'Any time' : clock(thing.hour, true), day: pointed ? dayName(turnOf(thing.at)) : day, big: step?.step.text ?? thing.title, line: step ? `${thing.title}. ${thing.about}` : thing.about, acts: actsOf(thing), todo: thing.todo && !thing.todo.done ? thing.todo : undefined }
    if (away) {
      const past = at < now
      if (ahead && turn === 1) {
        const first = firstOf(cal.days.on(addDays(today, 1)))
        return { hour, day, big: 'Plan tomorrow', line: `${first ? `It starts with ${cut(first.title, 30, 1)} at ${clock(first.at, true)}.` : 'Nothing is planned yet.'} Type what you want to do, and it lies at its hour.`, acts: [{ key: 'add', text: 'Plan something', by: 'Enter', does: () => planOn('') }, { key: 'cal', text: 'Plan it in the Calendar', does: () => { enter('calendar'); cal.plan(true) } }] }
      }
      if (turn < 0 && it.openOn(addDays(today, turn)).blanks.length) return { hour, day, big: 'Nothing written here', line: 'Type what you did then, and it lies here.', acts: [{ key: 'write', text: 'Write the day down', by: 'Enter', does: () => ask(-turn) }, { key: 'add', text: `Something at ${hour}`, does: () => plan() }] }
      return { hour, day, big: past ? 'Nothing written here' : 'Free', line: past ? 'Type what you did then, and it lies here.' : 'Type something, and it lies here.', acts: [{ key: 'add', text: past ? 'Write it down' : 'Plan something here', by: past ? undefined : 'Enter', does: () => plan() }] }
    }
    const add: Act = { key: 'add', text: 'Plan something', does: () => todos.begin() }
    if (it.empty) return { hour, day, big: 'Begin with any one thing', line: 'Type what you have to do, like “Pay rent 8pm”, and it lies at its hour.', acts: [{ ...add, by: 'or just type' }, { key: 'ask', text: 'Write something down', does: onAsk }] }
    const first = data.focus?.todo && data.focus.state !== 'done' && !it.lesson ? data.focus.todo : undefined
    const quick = quickOf(world)
    if (ended) {
      const end = endOf(lacks.blanks)
      const more = lacks.blanks.length > 0
      const on: Act = { key: 'on', text: 'Plan tomorrow', does: planTomorrow }
      return { hour, day, big: back && !more ? `That’s ${dayName(-back)[0].toLowerCase() === 'y' ? 'yesterday' : dayName(-back)}` : end.big, line: end.line, acts: back ? [...(more ? [{ key: 'write', text: 'Go on', by: 'Enter', does: () => ask(back) }] : []), add] : [{ ...on, by: 'Enter' }, ...(more ? [{ key: 'write', text: 'What is still open', does: () => ask() }] : []), add] }
    }
    if (writing) return { hour, day, big: it.said.calendar.big, line: `${it.doing ? `${it.doing}. ` : ''}What isn’t written down yet lies open on the dial.`, acts: [{ key: 'write', text: 'Begin', by: 'Enter', does: () => ask() }, ...(first ? [{ ...tick(first), text: `Done: ${cut(first.text, 20, 1)}` }] : []), ...quick] }
    const { big, line } = it.said[it.loud]
    const then = it.loud === 'calendar' ? line : it.after || `${line} ${it.said.calendar.big}.`
    const again: Act[] = it.yesterday ? [{ key: 'back', text: 'Finish yesterday', quiet: true, does: () => ask(1) }] : []
    const learn = !it.lesson && !queueOf(it.day, five).length ? cal.begin.learn : null
    if (learn) {
      const link = bitLink(learn)
      return { hour, day, big, line: `From what you wanted to learn: ${bitName(learn)}. ${then}`, todo: first, acts: [
        { key: 'learn', text: cal.begin.learnAt === null ? 'Learn it now' : `Learn it at ${clock(cal.begin.learnAt, true)}`, place: 'todos', does: () => { if (link && cal.begin.learnAt === null) opens(link)(); cal.begin.learnNow(learn) } }, ...(cal.begin.more ? [{ key: 'other', text: 'Another one', does: cal.begin.another }] : []), { key: 'not', text: 'Not today', does: cal.begin.notToday }, ...(first ? [change(first)] : []), ...again, add,
      ] }
    }
    if (first) return { hour, day, big, line: then, todo: first, acts: [tick(first), ...begins(first), change(first), ...again, add, ...quick] }
    const own = it.loud === 'calendar' ? [] : sections[places.indexOf(it.loud)].acts
    return { hour, day, big, line: then, acts: [...(it.lesson ? [{ key: 'in', text: 'Open College', does: () => { enter('college'); world.links.subject(it.lesson!.lesson.name) } }] : own.slice(0, 1)), add, ...again, ...quick] }
  })()

  /* Keys */
  const goalRef = useRef<number | null>(null)
  const digits = useRef(new Letters())
  /** The digit that brought the place there that is under the mark. */
  const lone = useRef('')
  const follow = () => { setChosen(false); bring(places.indexOf(follows ?? it.loud)) }
  keys.current = (e) => {
    if (!here || e.ctrlKey || e.metaKey || e.altKey) return false
    const target = (e.target ?? document.body) as HTMLElement
    const k = e.key
    const way = { ArrowRight: 1, ArrowLeft: -1 }[k] as 1 | -1 | undefined
    const up = { ArrowUp: 1, ArrowDown: -1 }[k] as 1 | -1 | undefined
    if (asked) {
      if (sleeping && way) {
        goalRef.current = (moving && goalRef.current !== null ? goalRef.current : night.value[night.part] / 60 + off) + way * 0.25
        return turnTo(goalRef.current), true
      }
      if (sleeping && up) return take(night.part === 'to' ? 'from' : 'to'), true
      if (up && notch.current) return notch.current(up), true
      return askKey(e)
    }
    if (todos.text !== null && !todos.picked && k === 'Enter' && target.matches('[data-todo]')) return save(), true
    if (todos.text !== null || target.closest('input, textarea, [role="dialog"], header')) return false
    if (way) {
      const from = moving && goalRef.current !== null ? goalRef.current : t.get()
      const to = held ? quarter(from) + way * 0.25 : e.shiftKey ? from + way * DAY : next(from, way, live.current.stops)
      goalRef.current = to
      return turnTo(to), true
    }
    if (k === 'PageUp' || k === 'PageDown') return turnTo(settle(t.get() + (k === 'PageUp' ? -DAY : DAY), 0, live.current.stops)), true
    if (k === 'Home') return turnTo(now), true
    if (up) return choose((slotAt(inner.get(), wideSlot) + (chosen ? -up : 0) + 10 * PLACES) % PLACES), true
    // "8200 steps" begins like the key of a place: what follows at once says that you are typing.
    const when = performance.now()
    const digit = /^\d$/.test(k)
    if (!isChar(e)) digits.current.end()
    else if (digits.current.live(when) && !(digit && !away && digits.current.free(k, when))) return todos.begin(digits.current.word(k, when)!), true
    // A space right behind a lone digit is never Done, however long you thought about it.
    else if (k === ' ' && chosen && lone.current) return follow(), todos.begin(`${lone.current} `), true
    if (digit && !away) {
      const { activeElement: el } = document
      if (root.current!.contains(el)) (el as HTMLElement).blur()
      digits.current.did(k, when, follow)
      lone.current = k
      return choose((Number(k) + 9) % 10), true
    }
    lone.current = ''
    if (k === 'Escape') {
      if (pulled) return setPulled(null), true
      if (held) return setHeld(null), true
      if (chosen) return setChosen(false), true
      if (away) return turnTo(now), true
      return false
    }
    if (held) {
      if (k === 'Enter') putDown()
      // "mail raj": M only took it up, so nothing is lost with the word.
      if (/^\p{L}$/u.test(k)) return setHeld(null), todos.begin(`m${k}`), true
      return k.length === 1 || k === 'Enter'
    }
    if (target.closest('button, [role="button"]') && (k === 'Enter' || k === ' ')) return false
    if (k === 'Enter') {
      const a = said.acts.find((x) => x.by === 'Enter') ?? (away ? said.acts[0] : undefined)
      if (a) act(a)
      return !!a
    }
    const todo = thing?.todo ?? (away ? undefined : data.focus?.state !== 'done' && !it.lesson ? data.focus?.todo : undefined)
    if (k === ' ' && todo) return act(tick(todo)), true
    if (!chosen && !pointed && k === 'm' && thing?.todo && !thing.todo.done) return turnTo(thing.at), hold(thing.todo), true
    if (k === 'Delete' && thing?.todo) return todos.remove(thing.todo), onLog('todos'), true
    // What you begin to type while the dial is turned to an open hour goes there.
    if (/^[\p{L}\p{N}]$/u.test(k) && away && !ahead && (!on || (on.as === 'night' && Math.abs(on.at - at) > 0.06))) return plan(k), true
    if (/^[\p{L}\p{N}]$/u.test(k) && away && turn) return planOn(k), true
    return false
  }

  /* The wheel: each notch is worth a little, and once it stops the nearest thing catches the dial. */
  const turned = useRef({ to: 0, timer: 0, from: 0 })
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!live.current.here || (e.target as Element).closest('[data-scroll]')) return
      e.preventDefault()
      const by = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 33 : 1)
      if (!by) return
      const w = turned.current
      if (live.current.asked && !live.current.sleeping) {
        // It changes the answer instead, one step for every notch.
        w.to += by
        if (Math.abs(w.to) >= 60) { notch.current?.(w.to > 0 ? -1 : 1); w.to = 0 }
        return
      }
      if ((e.target as Element).closest('.dl-ring') && !live.current.asked) {
        clearTimeout(w.timer)
        inner.set(inner.get() + by * 0.1)
        w.timer = window.setTimeout(() => { w.timer = 0; choose(placeAt(slotAt(inner.get(), wideSlot))) }, 130)
        return
      }
      if (!w.timer) w.to = w.from = t.get()
      clearTimeout(w.timer)
      w.to += by * (live.current.sleeping ? 0.0025 : 0.0042)
      if (!live.current.sleeping) setAway(true)
      setChosen(false)
      roll(w.to)
      w.timer = window.setTimeout(() => {
        w.timer = 0
        const { stops, held, sleeping } = live.current
        const way = w.to > w.from ? 1 : -1
        let to = held || sleeping ? quarter(w.to) : settle(w.to, 0, stops)
        // A single notch always gets somewhere.
        if (!held && !sleeping && (to - w.from) * way < 0.02) to = next(w.from, way, stops)
        turnTo(to)
      }, 120)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [t, inner, roll, turnTo, choose, gone, wideSlot])

  /* By hand: the point you hold stays under it, and thrown it runs on. On something still to be done, that goes with the hand and the day stays. */
  const dragged = useRef(false)
  const grab = (e: React.PointerEvent) => {
    if (e.button || (asked && !sleeping)) return
    const box = root.current!.getBoundingClientRect()
    const k = box.width / stage.w || 1
    const spotOf = (ev: { clientX: number; clientY: number }) => [(ev.clientX - box.left) / k, (ev.clientY - box.top) / k] as const
    const el = e.target as Element
    const isRing = !!el.closest('.dl-ring')
    // A thumb on it turns the day: to move something there is Move.
    const mine = held || asked || e.pointerType === 'touch' ? null : things.find((x) => x.key === el.closest('.dl-thing[data-moves]')?.getAttribute('data-key'))
    const [x0, y0] = spotOf(e)
    let last = angleAt(shape, x0, y0)
    let sum = 0
    const start = isRing ? inner.get() : t.get()
    const trail: [number, number][] = []
    let to = mine?.at ?? 0
    let edgeOn = 0
    dragged.current = false
    t.stop()
    const move = (ev: PointerEvent) => {
      const [x, y] = spotOf(ev)
      const a = angleAt(shape, x, y)
      sum += shortWay(last, a)
      last = a
      if (!dragged.current && Math.hypot(x - x0, y - y0) < 5) return
      if (!dragged.current) {
        dragged.current = true
        document.documentElement.classList.add('grabbing')
        setChosen(false)
        setOverThing(null)
        if (mine) setMoving(false)
        else if (!isRing) { if (!asked) setAway(true); setMoving(true) }
      }
      if (mine) {
        // At the edge of the window the day comes along.
        edgeOn = x < 50 ? -1 : x > stage.w - 50 ? 1 : 0
        return pull()
      }
      if (isRing) return inner.set(start - sum)
      const v = start - sum / 15
      trail.push([ev.timeStamp || performance.now(), v])
      if (trail.length > 6) trail.shift()
      t.set(v)
    }
    const pull = () => { to = quarter(mine!.at + sum / 15 + t.get() - start); setPulled({ todo: mine!.todo!, at: to }) }
    const along = mine ? window.setInterval(() => { if (edgeOn) { t.set(t.get() + edgeOn * 0.05); setAway(true); pull() } }, 16) : 0
    const end = (ev: Event) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      window.clearInterval(along)
      document.documentElement.classList.remove('grabbing')
      setPulled(null)
      if (!dragged.current) {
        // A press on the rim itself: the day turns to there.
        const far = Math.hypot(x0 - cx, y0 - cy) / zoom
        if (ev.type !== 'pointerup' || el.closest('.dl-thing, .dl-ring') || far > R || far < ring) return
        const there = start + angleAt(shape, x0, y0) / 15
        return turnTo(live.current.held || live.current.sleeping ? quarter(there) : settle(there, 0, live.current.stops))
      }
      setTimeout(() => (dragged.current = false))
      if (mine) { if (ev.type === 'pointerup' && to !== mine.at) lay(mine.todo!, to); return }
      if (isRing) return choose(placeAt(slotAt(inner.get(), wideSlot)))
      const [a, b] = [trail[0], trail.at(-1)!]
      const speed = b[0] - a[0] > 8 ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0
      turnTo(live.current.held || live.current.sleeping ? quarter(coasts(t.get(), speed)) : settle(t.get(), speed, live.current.stops), speed)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const pick = useCallback((x: Thing) => {
    if (dragged.current || live.current.held || live.current.asked) return
    if (Math.abs(x.at - t.get()) < 0.03) return openThing(x)
    turnTo(x.at)
  }, [t, turnTo, openThing])
  const openSlot = useCallback((s: number) => { if (!dragged.current && !live.current.held) enter(places[placeAt(s)], s) }, [enter])
  const over = useCallback((key: string | null) => setOverThing(key), [])
  const onTurn = useCallback((to: number) => { if (!live.current.asked) turnTo(to) }, [turnTo])
  const seen = useMemo((): [number, number] => { const lies = (x: number) => (Math.asin(clamp((x - cx) / zoom / (R - 60), -1, 1)) * 180) / Math.PI / 15; return [lies(0), lies(stage.w)] }, [cx, R, zoom, stage.w])
  const tomorrow = useMemo(() => (it.evening && !away ? thingsOn(world, 1, five).filter((x) => x.hour !== null).sort((a, b) => a.at - b.at)[0] ?? null : null), [things, it.evening, away]) // eslint-disable-line react-hooks/exhaustive-deps

  const { left, right, tall, most, rows } = frameOf(stage, shape)
  const top = left.top
  if (!here && gone) return <div ref={root} className="dl" hidden><div ref={face}><svg ref={plate}><path ref={seam} /></svg></div></div>
  const set = fit(said.big, right.width, tall, most, rows)
  const wide = ((held ?? pulled?.todo ?? draft)?.minutes ?? 0) / 60
  const hand = held ? inkOf(placeOf(held.kind)) : pulled ? inkOf(placeOf(pulled.todo.kind)) : draft ? inkOf(placeOf(draft.kind)) : undefined
  let room = right.width
  // In a small window the row goes on under the thumb.
  const acts = small ? said.acts : said.acts.filter((a, i) => (room -= wideOf(a, !i) + 10) > 0)
  const line = !away && !about && !thing && !writing && it.evening && tomorrow && typeof said.line === 'string' && !said.line.includes('omorrow') ? `${said.line} Tomorrow starts with ${tomorrow.title} at ${clock(tomorrow.hour!, true)}.` : said.line
  const ghost = (from: number, long: number, text = '', ink = hand) => (
    <g className="dl-ghost" style={ink}>
      <path d={long ? band(R - TRACK.band[1], R - TRACK.band[0], angleOf(from), angleOf(from + long), 1.5) : band(R - TRACK.mark - 10, R - TRACK.mark + 10, angleOf(from) - 0.18, angleOf(from) + 0.18)} />
      {text && long >= 0.75 && <text transform={`rotate(${angleOf(from + long / 2)})`} y={-R + 38}>{cut(text, long * 236 - 20, 8.4)}</text>}
    </g>
  )

  return (
    <div ref={root} className="dl" data-slim={shape.slim ?? undefined} inert={!here} data-held={!!held || undefined} data-away={away || undefined} data-asking={!!asked || undefined} style={{ width: stage.w, height: stage.h }} onMouseDown={(e) => { if (!(e.target as Element).closest('input')) e.preventDefault() }}>
      <div ref={face} className="dl-window">
        <svg ref={plate} className="dl-plate" width={stage.w} height={stage.h} onPointerDown={grab}>
          <g transform={`translate(${cx} ${cy}) scale(${zoom})`}>
            <g ref={rim}>
              <Engraved shape={shape} hour={(((Math.round(at)) % 24) + 24) % 24} dawn={turn + (hourOf(at) >= 18 ? 1 : 0)} />
              <path ref={wound} className="dl-wound" />
              <path className="dl-now" d={band(R - TRACK.tick, R, angleOf(now) - 0.045, angleOf(now) + 0.045)} />
              <Rim shape={shape} things={near} blanks={spots} on={!about ? on?.key ?? null : null} held={held?.id ?? pulled?.todo.id ?? null} onPick={pick} onOver={over} />
              {marks.map((m) => (
                <g key={m.id} transform={`rotate(${angleOf(m.at)})`}>
                  <circle className="dl-blank" data-full={m.full || undefined} data-on={m.id === asked || undefined} cy={-(R - TRACK.mark)} r={6} />
                  <text className="dl-out" data-blank x={13} y={-(R - TRACK.mark) + 5.5}>{cut(SHORT[m.id], ((Math.min(...spots.filter((s) => s > m.at + 0.05), ...near.filter((x) => x.as !== 'band' && x.at > m.at).map((x) => x.at), m.at + 1) - m.at) * angleOf(1) * Math.PI / 180) * (R - TRACK.mark) - 18, 7)}</text>
                </g>
              ))}
              {sleeping && (() => {
                const ends = { from: night.value.from / 60, to: night.value.to / 60, [night.part]: moving ? at - off : night.value[night.part] / 60 }
                return ends.to > ends.from && <path className="dl-slept" style={inkOf('daily')} d={band(R - TRACK.band[1], R - TRACK.band[0], angleOf(ends.from), angleOf(ends.to))} />
              })()}
              {(lying ?? (row && (row.length > 1 || lies!.kept.length) ? row : [])).map((s) => <g key={s.key}>{ghost(hourIn(s), s.minutes / 60, s.text, inkOf(placeOf(s.kind)))}</g>)}
              {lies?.kept.map((x, i) => x.time && <g key={`kept ${i}`}>{ghost(hourIn({ date: x.date, time: x.time }), (x.minutes ?? 0) / 60, x.text, inkOf(placeOf(x.kind)))}</g>)}
              {pulled && <>{ghost(pulled.at, wide, pulled.todo.text)}<g transform={`rotate(${angleOf(pulled.at)})`} className="dl-at"><path d={`M0 ${-R + TRACK.tick}V${-R - 14}`} /><text y={-R - 22}>{clock(hourOf(pulled.at), true)}</text></g></>}
            </g>
            <circle r={ring} className="dl-well" />
            <g ref={inside} className="dl-ring"><Ring shape={shape} low={(stage.h - cy) / zoom} sections={sections} on={slot} over={overSlot} onOpen={openSlot} onOver={setOverSlot} /></g>
            <circle r={ring - deep} className="dl-hub" />
            <circle r={ring} className="dl-edge" />
            {(held || (goal !== null && !lies)) && ghost(0, wide, held?.text ?? draft?.text)}
          </g>
          <g className="dl-mark">
            <path d={`M${cx} ${top + 4}V${edge - 14}`} />
            <path d={`M${cx} ${edge}V${edge + (TRACK.tick + 22) * zoom}`} data-thin />
            <g transform={`translate(${cx} ${edge - 16})`}><g ref={flap}><path className="dl-needle" d="M-6 -4H6L0.900 22H-0.900Z" /></g></g>
          </g>
        </svg>
        {small && (
          <div className="dl-top">
            <button type="button" onClick={() => { door.current = 0; slim.onList() }}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5H4M3 10H4M3 15H4M8 5H17M8 10H17M8 15H17" /></svg>The day as a list</button>
            <button type="button" aria-label="Find or log anything" onClick={onAsk}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.500" /><path d="M13.200 13.200L17 17" /></svg></button>
          </div>
        )}
        {(!small || (shape.slim === 'beside' && top > 300)) && <Whole things={things} open={blank} at={at} now={now} away={away || !!asked} seen={[at + seen[0], at + seen[1]]} onTurn={onTurn} />}
        {asking ? <Asked way={asking} at={spot ?? now} world={world} it={it} date={date} words={words} onLay={setLying} left={left} right={right} night={{ ...night, take }} notch={notch} slim={small} /> : (
          <>
            <div className="dl-hour" style={left}>
              <p className="dl-digits" style={small ? { fontSize: digitsIn(said.hour, shape.slim === 'over' ? cx - 28 : left.width, 62 * Math.max(1, zoom)) } : said.hour.length > 7 && !/[AP]M$/.test(said.hour) ? { fontSize: 72 } : undefined}><Digits text={said.hour} /></p>
              <p>{said.day}</p>
              {away && !held && (small || !writes) && <button type="button" className="dl-word" onClick={() => turnTo(now)}>Back to now</button>}
            </div>
            <div className="dl-says" style={right}>
              {writes && !small ? <div className="dl-add" style={{ '--size': `${Math.min(84, (right.width - 8) / lengthOf(todos.text ?? '')).toFixed(1)}px` } as CSSProperties}><AddLine todos={todos} laid={cal.laid} asked={query} there={owner} onSave={save} /></div> : (
                <>
                  <h1 ref={title} tabIndex={-1} style={{ fontSize: set.size }}>
                    {said.todo ? <Stroke rows={set.lines} k={stage.k} label={said.todo.text} onDone={() => { does(said.todo!); onLog('todos') }} onOpen={() => todos.pick(said.todo!)} /> : set.lines.map((l) => <span key={l}>{l} </span>)}
                  </h1>
                  {keeps && here ? <div id="dl-kept" className="dl-about" data-said /> : logged && says && !held && !pulled && !chosen && !pointed && overSlot === null ? <p className="dl-about" data-said role="status">{logged.said}{logged.undoable > 0 && <button type="button" className="dl-word" onClick={logged.undo}>Undo</button>}</p> : <p className="dl-about">{line}</p>}
                  <div className="dl-acts">
                    {acts.map((a, i) => <button key={a.key} type="button" data-first={(!i && !a.quiet) || undefined} data-quiet={a.quiet || undefined} data-id={a.key === 'change' ? (said.todo ?? thing?.todo)?.id : undefined} onClick={() => act(a)}>{a.text}{a.by && !i && !small && <kbd>{a.by}</kbd>}</button>)}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
      <svg className="dl-seam" width={stage.w} height={stage.h} aria-hidden="true"><path ref={seam} transform={`translate(${cx} ${cy})`} /></svg>
    </div>
  )
}
/** How large the hour, or a number in its place, may be in a small window. */
export function digitsIn(text: string, wide: number, most: number) {
  const [, big, unit] = text.match(/^(.*?)(\s*(?:[AP]M|ml|l|kg|lb))?$/i)!
  return Math.round(clamp((wide - (unit ? unit.trim().length * 13 + 8 : 0)) / lengthOf(big), 24, most))
}
/** A path of arcs and lines, moved. */
function moved(d: string, x: number, y: number) {
  return d.replace(/([ML])([-\d.]+) ([-\d.]+)/g, (_, c, a, b) => `${c}${(+a + x).toFixed(1)} ${(+b + y).toFixed(1)}`).replace(/(A[-\d.]+ [-\d.]+ 0 [01] [01] )([-\d.]+) ([-\d.]+)/g, (_, c, a, b) => `${c}${(+a + x).toFixed(1)} ${(+b + y).toFixed(1)}`)
}
