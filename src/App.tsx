import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { animate, motionValue, useReducedMotion, type MotionValue } from 'motion/react'
import { FigureCuts } from './art/Figure'
import { Books } from './art/Books'
import { Letters } from './art/Letters'
import { Stairs } from './art/Stairs'
import { Anything } from './anything/Anything'
import type { World } from './anything/world'
import { CollegePanel } from './college/CollegePanel'
import { CollegeWorld } from './college/CollegeWorld'
import { useCollege } from './college/useCollege'
import { Arriving } from './desk/Arriving'
import { Catch } from './desk/Catch'
import type { Links } from './desk/module'
import { DeskPage } from './desk/Page'
import { MoneyPanel } from './money/MoneyPanel'
import { MoneyWorld } from './money/MoneyWorld'
import { sumOf } from './money/sums'
import { useMoney } from './money/useMoney'
import { OutreachPanel } from './outreach/OutreachPanel'
import { OutreachWorld } from './outreach/OutreachWorld'
import { useOutreach } from './outreach/useOutreach'
import { PatternsPanel } from './patterns/PatternsPanel'
import { PatternsWorld } from './patterns/PatternsWorld'
import { usePatterns } from './patterns/usePatterns'
import { Sheet } from './small/Sheet'
import { isSmall, Small } from './small/Small'
import { derive } from './data/derive'
import { describe, headline, status } from './data/copy'
import type { AreaId } from './modules'
import { hoursOf } from './day/hours'
import { useDay } from './day/useDay'
import { Header, type Page } from './Header'
import { Still } from './Still'
import { Words } from './Words'
import { BackupPanel } from './BackupPanel'
import { addDays, minutesNow } from './data/dates'
import { isMoment, type Live } from './data/derive'
import { DailyPanel } from './daily/DailyPanel'
import { DailyWorld } from './daily/DailyWorld'
import { useHabits } from './daily/useHabits'
import { FoodPanel } from './food/FoodPanel'
import { FoodWorld } from './food/FoodWorld'
import { useFood } from './food/useFood'
import { DayBars } from './health/DayBars'
import { Desk } from './health/Desk'
import { GymPanel } from './health/GymPanel'
import { GymWorld } from './health/GymWorld'
import { Party } from './health/party'
import { Said } from './health/Said'
import { Sides } from './health/SideBySide'
import { placeCalled, placeIds, standsFor, type At, type Place } from './health/sides'
import { useGym } from './health/useGym'
import { tones as tonesOf, trained } from './health/workouts'
import { doorsOf, framesOf, FLOOR, floorAxis, floorX, nicheIds, placeOfNiche } from './home/doors'
import { Floor, type Held } from './home/Floor'
import { You } from './home/HealthLayer'
import { Land } from './home/Land'
import { blanksOf, type Blank } from './home/evening'
import { closer, FIRST, untouched, volumesOf } from './home/glance'
import { Niches } from './home/Niches'
import { Room as Walls } from './home/Room'
import { standingOf } from './home/today'
import { useWalk } from './home/useWalk'
import { axis, stageFor } from './layout'
import { modules } from './modules'
import { clamp } from './motion'
import { Boxes, ItemBox } from './calendar/Boxes'
import { CalendarPanel } from './calendar/CalendarPanel'
import { CalendarWorld } from './calendar/CalendarWorld'
import { calendarStage } from './calendar/shapes'
import { EVENING, useCalendar, views as calendarViews } from './calendar/useCalendar'
import { AddLine } from './todos/AddLine'
import { useTodos } from './todos/useTodos'
import { useWall } from './wall/useWall'
import { WallPanel } from './wall/WallPanel'
import { WallWorld } from './wall/WallWorld'

const SPRING = { type: 'spring', stiffness: 95, damping: 19.5, mass: 1, restDelta: 0.0005 } as const
/** "#college", or "#health" for the gym and "#health/food" and so on for the other places. */
const fromHash = (): { page: Page; place: Place | null } => {
  const [id, side] = window.location.hash.slice(1).split('/')
  const page = modules.find((m) => m.id === id)?.id ?? 'home'
  return { page, place: page !== 'health' ? null : placeCalled(side) }
}
const hashOf = (page: Page, place: Place) => (page === 'health' && place !== 'gym' ? `#health/${place}` : `#${page}`)
/** What leads to an area from the main page. */
const doorTo = (id: Page) => document.querySelector<HTMLElement>(`[data-door="${id}"]`)
type Logged = Place | 'todos'
/** The pages that stand on the quiet ground and bring their own keys, words and undo. */
const desks = ['college', 'money', 'outreach', 'patterns'] as const
type DeskId = (typeof desks)[number]
const isDesk = (page: Page): page is DeskId => (desks as readonly string[]).includes(page)

export function App() {
  const reduced = useReducedMotion() ?? false
  const day = useDay(reduced)
  const [ready, setReady] = useState(false)
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight])
  const [page, setPage] = useState<Page>(() => fromHash().page)
  /** The place in Health you are in, or were last. */
  const [place, setPlace] = useState<Place>(() => fromHash().place ?? 'gym')
  /** What the pointer or keyboard is on. */
  const [area, setArea] = useState<AreaId | null>(null)
  const [entry, setEntry] = useState<string | null>(null)
  /** Set briefly while one page turns into another. */
  const [turning, setTurning] = useState<'in' | 'out' | null>(null)
  const [backups, setBackups] = useState(false)
  /** The line for everything is open. */
  const [asking, setAsking] = useState(false)
  /** Where something logged from the main page went, and until when it says so. */
  const [logged, setLogged] = useState<{ place: Logged; key: number; fresh: boolean } | null>(null)
  /** A to-do being pulled along the floor. */
  const [held, setHeld] = useState<Held | null>(null)
  /** The sun or its light is in your hand. */
  const [peeking, setPeeking] = useState(false)
  const gym = useGym()
  const food = useFood()
  const daily = useHabits()
  const wall = useWall()
  const college = useCollege()
  const money = useMoney()
  const outreach = useOutreach()
  const patterns = usePatterns()
  const todos = useTodos()
  const [starts, ends] = useMemo(() => hoursOf(gym.store, gym.today, minutesNow() / 60), [gym.store, gym.today, Math.floor(day.hour)])
  const stage = useMemo(() => stageFor(size[0], size[1], [starts, ends]), [size, starts, ends])
  const calendar = useCalendar(todos, day.hour, page === 'calendar')
  /** The hours as they run along the page you are on. */
  const along = useMemo(() => (page === 'calendar' && calendar.view !== 'timetable' ? calendarStage(stage, calendar.view) : stage), [page, calendar.view, stage])
  /** Every place in Health, by name. */
  const health = { gym, food, daily, wall }
  const desk = { college, money, outreach, patterns }
  /** What can be undone from the main page. */
  const undoes = { ...health, todos }
  const [at] = useState(() => Object.fromEntries(placeIds.map((id) => [id, motionValue(id === place ? 1 : 0)])) as At)
  const stands = useMemo(() => standsFor(stage), [stage])
  const inside = page === 'health' ? place : null
  const inGym = inside === 'gym'
  const pushed = useRef(false)
  const keys = useRef(false)
  const title = useRef<HTMLHeadingElement>(null)

  const [open] = useState(() => {
    const start = (id: AreaId) => motionValue(page === id ? 1 : 0)
    return {
      health: start('health'), college: start('college'), calendar: start('calendar'), money: start('money'), outreach: start('outreach'), patterns: start('patterns'),
      inside: motionValue(page === 'home' ? 0 : 1),
    }
  })
  /** Nothing is written down anywhere yet, so the room says what it is. */
  const fresh = useMemo(() => untouched(gym.store), [gym.store])
  const doors = useMemo(() => doorsOf(stage, fresh), [stage, fresh])
  const frames = useMemo(() => framesOf(stage, doors), [stage, doors])
  const [light] = useState(() => motionValue(floorX(stage, day.hour)))
  const [feet] = useState(() => motionValue(9999))

  useEffect(() => {
    let live = true
    Promise.all([
      document.fonts.load('700 50px "Bricolage Grotesque Variable"'),
      document.fonts.load('500 16px "Instrument Sans Variable"'),
    ]).finally(() => live && setReady(true))
    const onResize = () => setSize([window.innerWidth, window.innerHeight])
    window.addEventListener('resize', onResize)
    return () => {
      live = false
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useLayoutEffect(() => {
    if (page !== 'health') return
    for (const id of placeIds) {
      const to = id === place ? 1 : 0
      // Coming from another page, Health opens straight on that place.
      if (reduced || open.health.get() < 0.05) at[id].jump(to)
      else if (at[id].get() !== to || at[id].isAnimating()) animate(at[id], to, SPRING)
    }
  }, [page, place, reduced, open, at])
  useLayoutEffect(() => {
    const move = (value: MotionValue<number>, to: number) => {
      if (reduced) value.jump(to)
      else if (value.get() !== to || value.isAnimating()) animate(value, to, SPRING)
    }
    for (const m of modules) move(open[m.id], page === m.id ? 1 : 0)
    move(open.inside, page === 'home' ? 0 : 1)
  }, [page, reduced, open])

  const latest = useRef(undoes)
  latest.current = undoes
  const planner = useRef(calendar)
  planner.current = calendar
  const onDesk = useRef(desk)
  onDesk.current = desk
  const clear = useCallback(() => {
    setArea(null)
    setEntry(null)
    setBackups(false)
    setLogged(null)
    setHeld(null)
    for (const id of placeIds) latest.current[id].leave()
    latest.current.todos.leave()
    for (const id of desks) onDesk.current[id].leave()
  }, [])
  const visit = useCallback((to: Page, side: Place | null) => {
    if (side) setPlace(side)
    setPage(to)
    setTurning(to === 'home' ? 'out' : 'in')
  }, [])
  useEffect(() => {
    if (!turning) return
    const timer = setTimeout(() => setTurning(null), 700)
    return () => clearTimeout(timer)
  }, [turning, page])
  const go = useCallback((to: Page, side: Place = place) => {
    const { page: now, place: there } = fromHash()
    if (now === to && (to !== 'health' || there === side)) return
    clear()
    if (now === to) {
      window.history.replaceState(null, '', hashOf(to, side))
      return setPlace(side)
    }
    if (to === 'home' && pushed.current) {
      window.history.back()
      return
    }
    // One step deep at most, so Back always returns to the main page.
    if (now === 'home') {
      window.history.pushState(null, '', hashOf(to, side))
      pushed.current = true
    } else window.history.replaceState(null, '', to === 'home' ? window.location.pathname : hashOf(to, side))
    visit(to, to === 'health' ? side : null)
  }, [visit, clear, place])
  useEffect(() => {
    const onPop = () => {
      const { page: to, place: side } = fromHash()
      pushed.current = to !== 'home'
      clear()
      visit(to, side)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [visit, clear])

  const walk = useWalk({ page, area: peeking || held ? null : area, reduced, go })

  // Focus goes to the new page's headline, and back to the door it came from.
  const from = useRef<Page>(page)
  useEffect(() => {
    if (from.current === page) {
      if (keys.current) title.current?.focus({ preventScroll: true })
      return
    }
    const was = from.current
    from.current = page
    if (page !== 'home') return title.current?.focus({ preventScroll: true })
    // The door may not be there yet: it comes back into sight as you walk away from it.
    let frame = 0
    const back = (left: number) => {
      const el = doorTo(was)
      el?.focus({ preventScroll: true })
      if (!keys.current) el?.blur()
      else if (left && document.activeElement !== el) frame = requestAnimationFrame(() => back(left - 1))
    }
    back(90)
    return () => cancelAnimationFrame(frame)
  }, [page, place])

  const { problem } = gym.store
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      keys.current = true
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        return setAsking((on) => !on)
      }
      // It has keys of its own.
      if (asking) return
      if (backups && e.key === 'Escape') return setBackups(false)
      // With a file that can't be read there is nothing to write to.
      if (page === 'health' && !problem && latest.current[place].key(e)) {
        if (e.key === 'Enter' || e.key === 'Escape' || e.ctrlKey || e.metaKey) e.preventDefault()
        return
      }
      if (isDesk(page) && !problem && onDesk.current[page].key(e)) {
        const inside = (e.target as HTMLElement).tagName === 'INPUT'
        if (!inside || e.key === 'Enter' || e.key === 'Escape' || e.ctrlKey || e.metaKey) e.preventDefault()
        return
      }
      const plans = page === 'home' || page === 'calendar'
      if (page === 'calendar' && !problem && planner.current.key(e)) {
        const inside = (e.target as HTMLElement).tagName === 'INPUT'
        if (!inside || e.key === 'Enter' || e.key === 'Escape' || e.ctrlKey || e.metaKey) e.preventDefault()
        return
      }
      if (page === 'home' && logged && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(e.target as HTMLInputElement).value) {
        e.preventDefault()
        latest.current[logged.place].undo()
        return setLogged({ ...logged, key: Date.now(), fresh: true })
      }
      if (plans && !problem && latest.current.todos.key(e)) {
        if (e.key === 'Enter' && page === 'home') setLogged({ place: 'todos', key: Date.now(), fresh: true })
        // Otherwise the letter would be typed twice.
        if (e.key === 'Enter' || e.key === 'Escape' || (e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault()
        return
      }
      if ((e.target as HTMLElement).closest('[data-arrows]') || (e.target as HTMLElement).tagName === 'INPUT') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        if (page === 'home') (document.activeElement as HTMLElement | null)?.blur()
        else go('home')
        return
      }
      if (page === 'health' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault()
        return go('health', placeIds[(placeIds.indexOf(place) + (e.key === 'ArrowDown' ? 1 : -1) + placeIds.length) % placeIds.length])
      }
      if (page === 'home' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        // Up and down go along the niches, as they do between the places inside.
        const all = [...document.querySelectorAll<HTMLElement>('.niche-face')]
        const now = all.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        return all[now < 0 ? (e.key === 'ArrowDown' ? 0 : all.length - 1) : clamp(now + (e.key === 'ArrowDown' ? 1 : -1), 0, all.length - 1)]?.focus()
      }
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!by) return
      e.preventDefault()
      const all: Page[] = page === 'home' ? modules.map((m) => m.id) : ['home', ...modules.map((m) => m.id)]
      if (page === 'home') {
        const at = area ? all.indexOf(area) : by > 0 ? -1 : all.length
        const next = all[clamp(at + by, 0, all.length - 1)]
        doorTo(next)?.focus()
      } else go(all[clamp(all.indexOf(page) + by, 1, all.length - 1)])
    }
    const onPointer = () => (keys.current = false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [page, place, area, go, backups, logged, problem, asking])

  // The words make room again; undo stays.
  useEffect(() => {
    if (!logged?.fresh) return
    const timer = setTimeout(() => setLogged((now) => now && { ...now, fresh: false }), 9000)
    return () => clearTimeout(timer)
  }, [logged])
  const onLog = useCallback((to: Logged) => setLogged({ place: to, key: Date.now(), fresh: true }), [])
  const onPlan = useCallback(() => {
    setEntry(null)
    onLog('todos')
  }, [onLog])
  // In the Calendar whatever changes says so.
  const { turn } = todos
  const turned = useRef(turn)
  useEffect(() => {
    if (turned.current !== turn && page === 'calendar') onLog('todos')
    turned.current = turn
  }, [turn, page, onLog])
  /** What was just done is said first, even if things then move along under the pointer. */
  const loggedAt = logged?.fresh ? logged.key : 0
  const onPick = useCallback((id: string | null) => setEntry(id && Date.now() - loggedAt < 900 ? null : id), [loggedAt])

  /** Dragging the sun, the moon or the marker on the day peeks at another time; letting go brings now back. */
  const { scrub, release } = day
  const letGo = useRef(0)
  const nudge = useCallback(
    (by: number) => {
      clearTimeout(letGo.current)
      scrub(clamp(day.value.get() + by, along.from, along.to - 0.02))
      letGo.current = window.setTimeout(release, 1600)
    },
    [day.value, along, scrub, release],
  )
  const closeBackups = useCallback(() => setBackups(false), [])
  const restored = useCallback(() => {
    for (const id of placeIds) latest.current[id].forget()
    latest.current.todos.forget()
    for (const id of desks) onDesk.current[id].forget()
    setLogged(null)
  }, [])
  const grab = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      // The light on the floor stays under your hand. The sun starts from where it is.
      const onFloor = page === 'home'
      const { x0, x1 } = onFloor ? floorAxis(stage) : axis(along)
      const [from, until] = onFloor ? [FLOOR, stage.to] : [along.from, along.to]
      /** A click on the window that goes nowhere looks out of it. */
      const window1 = onFloor && (e.currentTarget as Element).classList.contains('gate')
      const pressed = { x: e.clientX, y: e.clientY }
      let moved = false
      const start = onFloor && (e.currentTarget as Element).classList.contains('gate') ? floorX(stage, day.value.get()) - e.clientX / stage.k : 0
      const to = (px: number) => scrub(clamp(from + ((px / stage.k + start - x0) / (x1 - x0)) * (until - from), from, until - 0.02))
      const move = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - pressed.x, ev.clientY - pressed.y) < 4) return
        moved = true
        setPeeking(true)
        to(ev.clientX)
      }
      const end = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        document.documentElement.classList.remove('winding')
        setPeeking(false)
        release()
        if (window1 && !moved && ev.type === 'pointerup') go('patterns')
      }
      clearTimeout(letGo.current)
      document.documentElement.classList.add('winding')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    },
    [stage, along, page, day.value, scrub, release, go],
  )

  const { workouts, today } = gym
  const { meals } = food
  const { weights, doses } = gym.store
  const data = useMemo(() => derive(day.hour, { workouts, meals, weights, doses, todos: todos.list }, today), [day.hour, workouts, meals, weights, doses, todos.list, today])
  /** On the main page the body is as it is today; in the gym it follows the day you look at. */
  const tonesToday = useMemo(() => tonesOf(trained(workouts, today)), [workouts, today])
  const openEntry = useCallback(
    (to: AreaId, x?: Live) => {
      const { gym, food, daily } = latest.current
      if (!x || !(x.workout || isMoment(x))) return go(to)
      const side: Place = x.workout ? 'gym' : x.meal ? 'food' : 'daily'
      // Where it belongs, a click changes it. From anywhere else it leads there.
      if (inside !== side) go('health', side)
      if (x.workout) return inside === side ? gym.edit(gym.workouts.find((w) => w.id === x.id)!) : gym.look(x.workout.date)
      if (x.meal) return inside === side ? food.edit(x.meal) : food.look(x.meal.date, x.meal.id)
      daily.look((x.weight ?? x.doses![0]).date)
    },
    [inside, go],
  )
  /** While you peek, what the light passes over stands up. Otherwise it is what is now or next. */
  const things = useMemo(() => {
    const plain = standingOf(stage, data, peeking ? null : data.focus?.id ?? null, page === 'home' && !todos.picked ? todos.draft : null, today, page === 'home' && !peeking)
    if (!peeking) return plain
    const x = floorX(stage, data.hour)
    const near = plain.filter((s) => s.as === 'open' || s.as === 'done').sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]
    return near && Math.abs(near.x - x) < 62 ? plain.map((s) => (s === near ? { ...s, as: 'lit' as const, room: Math.max(s.room, 170) } : s)) : plain
  }, [stage, data, peeking, page, todos.draft, todos.picked, today])
  const lightAt = peeking ? floorX(stage, data.hour) : things.find((s) => s.as === 'lit')?.x ?? floorX(stage, data.hour)
  // What isn't used isn't shown: its place stays plain wall.
  const used = {
    weight: !!daily.last, food: meals.length > 0 || food.usuals.length > 0, daily: daily.used, wall: !!wall.lit || wall.notes.length > 0,
  }
  const niches = nicheIds.filter((id) => fresh || used[id])

  /** From one page to a thing on another. */
  const links = useMemo<Links>(() => ({
    go,
    day: (date) => { go('calendar'); planner.current.look(date, 'day') },
    timetable: () => { go('calendar'); planner.current.show('timetable') },
    health: (to, date) => { go('health', to); if (to !== 'wall') latest.current[to].look(date) },
    money: (date) => { go('money'); onDesk.current.money.look(date) },
    subject: (name) => { go('college'); onDesk.current.college.look(name) },
  }), [go])
  const world: World = { today, hour: day.hour, gym, food, daily, wall, todos, calendar, college, money, outreach, patterns, links, openBackups: () => setBackups(true) }

  if (!ready || !gym.store.ready) return <Arriving />
  const line = asking && <Anything world={world} onClose={() => setAsking(false)} />
  if (isSmall(size[0], size[1])) {
    return (
      <>
        <FigureCuts />
        <Small world={world} page={page} place={place} onAsk={() => setAsking(true)} />
        {backups && <Sheet label="Backups" onClose={closeBackups}><BackupPanel onClose={closeBackups} onRestored={restored} /></Sheet>}
        {line}
      </>
    )
  }

  const picked = entry ? data.live.find((x) => x.id === entry) ?? null : null
  const words = page === 'home' ? headline(page, data) : null
  const detail = picked
    ? `${describe(picked)}${page === 'home' && picked.todo && picked.state !== 'done' ? ' Click it to change or delete it, or slide it to another time.' : ''}`
    : null
  const plans = page === 'home'
  const shared = { stage, doors, frames, open, walk, at }
  const evening = plans && day.hour >= EVENING
  /** In the evening the line leads to what isn't written down yet, each word to its place. */
  const blanks = evening && !fresh ? blanksOf(gym.store, today) : []
  const fill = (b: Blank) => {
    if (b.id === 'meals') return links.health('food', today)
    if (b.id !== 'sky') return links.health('daily', today)
    links.day(today)
    calendar.setNoting(today)
  }
  const headed = !words ? '' : fresh ? 'This is your room' : evening && !data.focus && !data.plannedToday ? 'How was today?' : words.title
  const lead: ReactNode = fresh ? <>Everything in it fills up with what you write down. Begin with any one thing.</>
    : !blanks.length ? words?.note
      : <>Not written down yet: {blanks.map((b, i) => <span key={b.words}>{i > 0 && (i === blanks.length - 1 ? ' and ' : ', ')}<button type="button" className="quiet blank-word" onClick={() => fill(b)}>{b.words}</button></span>)}.</>
  /** Under the name of each area: how it is going, more of it while you point at it, or what to do first. */
  const due = outreach.due.map((d) => (d.lead.person ?? d.lead.name).split(' ')[0])
  const spent = sumOf(money.days.get(today) ?? [])
  const glance = { data, today, coming: college.coming, due, letters: outreach.letters.all, subjects: college.shelf.length, workouts: workouts.filter((w) => w.date > addDays(today, -7) && w.date <= today).length, spentToday: spent ? money.text(spent) : null }
  const under = (id: AreaId, now: string) => (fresh ? <>{FIRST[id].is}<em>{FIRST[id].first}</em></> : area === id && plans ? closer(id, glance) : now)
  const pointAt = (id: AreaId, on: boolean) => setArea((now) => (on ? id : now === id ? null : now))

  /** The muscle you point at changes nothing in the words. */
  const { near, ...unpointed } = gym
  /** The same for Food: what you point at, type or pull there shows only there. */
  const { near: _near, tryout: _tryout, hovered: _hovered, day: _day, shown: _shown, words: _words, draft: _draft, pulling: _pulling, lens: _lens, key: _key, back: _back, ...eaten } = food
  /** And for Daily. */
  const { hovered: _at, day: _on, dayName: _name, text: _text, parts: _parts, open: _open, pulling: _pull, amount: _amount, aimOn: _aimOn, editing: _editing, key: _keys, back: _from, show: _show, weeks: _weeks, span: _span, sliding: _sliding, dreaming: _dreaming, spots: _spots, nights: _nights, usual: _usual, offer: _offer,
    heavy: _heavy, trendOn: _trendOn, slept: _slept, latestOn: _latestOn, ...kept } = daily
  const panelProps = { title, onBackups: () => setBackups(true) }
  const panels: Record<Place, React.ReactNode> = {
    gym: <Still on={[stage, ...Object.values(unpointed)]}><GymPanel stage={stage} gym={gym} {...panelProps} /></Still>,
    food: <FoodPanel stage={stage} food={food} {...panelProps} />,
    daily: <DailyPanel stage={stage} habits={daily} {...panelProps} onOpen={links.health} />,
    wall: <WallPanel wall={wall} {...panelProps} />,
  }

  /** All that is drawn outside the gym depends on. What you point at or write down in the gym is not among it. */
  const rest = [
    stage, day.hour, data, things, niches.join(), reduced, page, place, area, entry, turning, backups, logged, held, peeking, problem, gym.store.waiting,
    ...Object.values(eaten), ...Object.values(kept), wall, todos, calendar, college.shelf, college.status, college.views, money.stairs, money.status, money.views, outreach.letters, outreach.status, outreach.views, patterns.status, patterns.views, college.coming, outreach.due, money.days, go, openEntry, onPick, gym.look, tonesToday,
  ]

  return (
    <div className="stage" style={{ width: stage.w, height: stage.h, transform: `scale(${stage.k})` }}>
      <FigureCuts />
      <main>
        <Still on={rest}>
          <Walls
            stage={stage} doors={doors} frames={frames} open={open} walk={walk} hour={day.value} now={day.hour} page={page} reduced={reduced}
            status={{ college: under('college', college.status), money: under('money', money.status), outreach: under('outreach', outreach.status), patterns: under('patterns', patterns.status) }}
            widths={{ college: doors.door.x0 - doors.books.x - 24, money: doors.gate.x - doors.gate.r - 28 - doors.stairs.x, patterns: doors.gate.r * 2 + 30, outreach: doors.arch.x1 - 24 - doors.rack.x }}
            onFocus={pointAt} onGo={go} onGrab={grab} onNudge={nudge} hungry={!!held} eating={held?.on === 'away'}
            books={<Books books={volumesOf(college.shelf, college.coming, today)} lifted={page === 'home' && area === 'college'} />}
            stairs={<Stairs {...money.stairs} wide={doors.month} lifted={page === 'home' && area === 'money'} />}
            letters={<Letters all={outreach.letters.all} due={due} lifted={page === 'home' && area === 'outreach'} />}
          >
            <Niches doors={doors} shown={niches} food={food} habits={daily} wall={wall} go={(to) => go('health', placeOfNiche(to))} onLog={(id) => onLog(placeOfNiche(id))} />
            <button
              type="button" className="door-name gym-name" data-door="health" style={{ top: doors.top + 2 }}
              onPointerEnter={() => pointAt('health', true)} onPointerLeave={() => pointAt('health', false)} onFocus={() => pointAt('health', true)} onBlur={() => pointAt('health', false)}
              onClick={() => go('health', 'gym')}
            >
              <b>Gym</b><span>{under('health', status('health', data))}</span>
            </button>
          </Walls>
          <Land stage={stage} doors={doors} frames={frames} open={open} walk={walk} light={light} to={lightAt} held={peeking} reduced={reduced} home={page === 'home'} onGrab={grab} onOpen={() => go('calendar')} onFocus={(on) => pointAt('calendar', on)} />
        </Still>
        <Desk open={[open.health, open.college, open.money, open.outreach, open.patterns]} />
        <You
          {...shared} stands={stands} inside={page === 'health'} home={page === 'home'} tones={inGym ? gym.tones : tonesToday} near={near} feet={feet}
          onNear={inGym ? gym.setNear : undefined} onPress={inGym && !problem ? gym.press : undefined} onStroke={gym.stroke}
          onClick={page === 'home' ? () => go('health', 'gym') : undefined} onFocus={(on) => pointAt('health', on)}
          world={(
            <><DayBars stage={stage} place={place} open={open.health} at={at} gym={gym} food={food} habits={daily} />
            <Sides
              place={place} at={at} className="world" from={0.6} to={0.97}
              of={{
                gym: <GymWorld stage={stage} gym={gym} />,
                food: <FoodWorld stage={stage} food={food} hour={day.hour} active={inside === 'food'} here={() => open.health.get() * at.food.get()} />,
                daily: <DailyWorld stage={stage} habits={daily} hour={day.hour} />,
                wall: <WallWorld stage={stage} wall={wall} active={inside === 'wall'} />,
              }}
            /></>
          )}
        />
        <Still on={rest}>
          <button
            type="button" className="door-name ground-label" data-door="calendar" style={{ top: stage.h - 84 }} inert={page !== 'home'} data-away={page !== 'home' || undefined}
            onPointerEnter={() => pointAt('calendar', true)} onPointerLeave={() => pointAt('calendar', false)} onFocus={() => pointAt('calendar', true)} onBlur={() => pointAt('calendar', false)}
            onClick={() => go('calendar')}
          >
            <b>Calendar</b><span>{under('calendar', status('calendar', data))}</span>
          </button>
          <CalendarWorld stage={stage} cal={calendar} hour={day.hour} now={day.value} open={open.calendar} here={page === 'calendar' && !problem} onGrab={grab} onNudge={nudge} onHealth={links.health} />
          <Floor stage={stage} doors={doors} inside={open.inside} here={page === 'home'} hour={day.hour} things={things} todos={todos} held={held} setHeld={setHeld} onPick={onPick} onOpen={(x) => openEntry('health', x)} onLog={onPlan} />
          <Party stage={stage} />
        </Still>
        <DeskPage area="college" open={open.college} inside={page === 'college'}><Still on={[stage, day.hour, links, ...Object.values(college)]}><CollegeWorld stage={stage} it={college} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="money" open={open.money} inside={page === 'money'}><Still on={[stage, day.hour, links, ...Object.values(money)]}><MoneyWorld stage={stage} it={money} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="outreach" open={open.outreach} inside={page === 'outreach'}><Still on={[stage, day.hour, links, ...Object.values(outreach)]}><OutreachWorld stage={stage} it={outreach} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="patterns" open={open.patterns} inside={page === 'patterns'}><Still on={[stage, day.hour, links, ...Object.values(patterns)]}><PatternsWorld stage={stage} it={patterns} hour={day.hour} links={links} /></Still></DeskPage>
      </main>
      {!problem && page === 'calendar' && <Boxes stage={stage} cal={calendar} onGym={(id) => { const w = workouts.find((x) => x.id === id); if (w) { go('health', 'gym'); gym.look(w.date) } }} />}
      {!problem && page === 'home' && todos.picked && <ItemBox stage={stage} cal={calendar} home={onPlan} />}
      <div className="top on-desk">
        <Still on={rest}><Header page={page} place={place} day={day} onGo={go} views={page === 'calendar' ? { label: 'In the Calendar', at: calendar.view, all: calendarViews, go: (id) => calendar.show(id as never) } : isDesk(page) ? desk[page].views : null} backups={backups} onBackups={() => setBackups((b) => !b)} waiting={gym.store.waiting} onAsk={() => setAsking(true)} /></Still>
        <Words className={page === 'health' ? `headline ${place} desk-words` : isDesk(page) ? `headline ${page} desk-words of-${page}` : 'headline'} key={page === 'health' ? place : page}>
          {words ? (
            <>
              {plans && problem ? (
                <>
                  <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
                  <p>Nothing has been changed or overwritten.<button type="button" className="quiet add-open" onClick={() => setBackups(true)}>Restore a backup</button></p>
                </>
              ) : plans && todos.text !== null && !todos.picked ? <AddLine todos={todos} onAdd={onPlan} /> : (
                <>
                  <h1 ref={title} tabIndex={-1}>{headed}</h1>
                  {plans && !detail && logged?.fresh && (undoes[logged.place].said || gym.store.waiting > 0) ? (
                    <Said store={gym.store} said={undoes[logged.place].said} undoable={undoes[logged.place].undoable} undo={() => { undoes[logged.place].undo(); onLog(logged.place) }} />
                  ) : (
                    <p>{detail ?? lead}{plans && !detail && <button type="button" className="quiet add-open" onClick={() => todos.begin()}>Add</button>}{plans && !detail && evening && !fresh && <button type="button" className="quiet add-open" onClick={() => links.day(today)}>What did you do today?</button>}</p>
                  )}
                </>
              )}
            </>
          ) : page === 'calendar' ? (
            problem ? (
              <>
                <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
                <p>Nothing has been changed or overwritten.<button type="button" className="quiet add-open" onClick={() => setBackups(true)}>Restore a backup</button></p>
              </>
            ) : (
              <CalendarPanel stage={stage} cal={calendar} hour={day.hour} title={title} fresh={!!logged?.fresh} />
            )
          ) : isDesk(page) ? (
            <Catch what={page} key={page}>
              {page === 'college' ? <CollegePanel it={college} links={links} stage={stage} {...panelProps} /> : page === 'money' ? <MoneyPanel it={money} links={links} stage={stage} {...panelProps} /> : page === 'outreach' ? <OutreachPanel it={outreach} links={links} stage={stage} {...panelProps} /> : <PatternsPanel it={patterns} links={links} stage={stage} {...panelProps} />}
            </Catch>
          ) : (
            panels[place]
          )}
        </Words>
        {backups && <BackupPanel onClose={closeBackups} onRestored={restored} />}
      </div>
      {line}
    </div>
  )
}
