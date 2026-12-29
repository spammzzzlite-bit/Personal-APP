import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { animate, motionValue, useReducedMotion, type MotionValue } from 'motion/react'
import { FigureCuts } from './art/Figure'
import { Anything } from './anything/Anything'
import type { World } from './anything/world'
import { CollegePanel } from './college/CollegePanel'
import { CollegeWorld } from './college/CollegeWorld'
import { useCollege } from './college/useCollege'
import { Arriving } from './desk/Arriving'
import { Catch } from './desk/Catch'
import type { Links } from './desk/module'
import { Front, type FrontKeys } from './front/Front'
import { DeskPage } from './desk/Page'
import { MoneyPanel } from './money/MoneyPanel'
import { MoneyWorld } from './money/MoneyWorld'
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
import type { AreaId } from './modules'
import { hoursOf } from './day/hours'
import { useDay } from './day/useDay'
import { Header, type Page } from './Header'
import { Still } from './Still'
import { Words } from './Words'
import { BackupPanel } from './BackupPanel'
import { minutesNow } from './data/dates'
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
import { Sides } from './health/SideBySide'
import { placeCalled, placeIds, standsFor, type At, type Place } from './health/sides'
import { useGym } from './health/useGym'
import { tones as tonesOf, trained } from './health/workouts'
import { doorsOf, framesOf } from './home/doors'
import { You } from './home/HealthLayer'
import { untouched } from './home/glance'
import { useWalk } from './home/useWalk'
import { axis, stageFor } from './layout'
import { modules } from './modules'
import { clamp, progress, smooth, useFrame } from './motion'
import { Boxes, ItemBox } from './calendar/Boxes'
import { CalendarPanel } from './calendar/CalendarPanel'
import { CalendarWorld } from './calendar/CalendarWorld'
import { calendarStage } from './calendar/shapes'
import { useCalendar, views as calendarViews } from './calendar/useCalendar'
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
const doorTo = (id: Page) => document.querySelector<HTMLElement>(`.front [data-door="${id}"]`)
type Logged = Place | 'todos' | 'money' | 'outreach'
/** The pages that stand on the quiet ground and bring their own keys, words and undo. */
const desks = ['college', 'money', 'outreach', 'patterns'] as const
type DeskId = (typeof desks)[number]
const isDesk = (page: Page): page is DeskId => (desks as readonly string[]).includes(page)

/** You, the figure of the gym, are only there on the way to Health and in it. On the main page the field of the gym draws its own. */
function Body({ open, children }: { open: MotionValue<number>; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  useFrame(() => {
    const shown = String(smooth(progress(open.get(), 0.5, 0.92)))
    if (!el.current || el.current.style.opacity === shown) return
    el.current.style.opacity = shown
    el.current.style.visibility = shown === '0' ? 'hidden' : ''
  })
  return <div ref={el} className="layer" style={{ opacity: 0, visibility: 'hidden' }}>{children}</div>
}

/** The header and the words of a page come once its field has filled the window, and those of the main page once the fields are back. */
function Top({ inside, home, children }: { inside: MotionValue<number>; home: boolean; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  useFrame(() => {
    const shown = String(home ? 1 - progress(inside.get(), 0, 0.3) : smooth(progress(inside.get(), 0.62, 0.95)))
    if (el.current && el.current.style.opacity !== shown) el.current.style.opacity = shown
  })
  return <div ref={el} className="top on-desk" data-home={home || undefined}>{children}</div>
}

export function App() {
  const reduced = useReducedMotion() ?? false
  const day = useDay(reduced)
  const [ready, setReady] = useState(false)
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight])
  const [page, setPage] = useState<Page>(() => fromHash().page)
  /** The place in Health you are in, or were last. */
  const [place, setPlace] = useState<Place>(() => fromHash().place ?? 'gym')
  /** Set briefly while one page turns into another. */
  const [turning, setTurning] = useState<'in' | 'out' | null>(null)
  const [backups, setBackups] = useState(false)
  /** The line for everything is open. */
  const [asking, setAsking] = useState(false)
  /** Where something logged from the main page went, and until when it says so. */
  const [logged, setLogged] = useState<{ place: Logged; key: number; fresh: boolean } | null>(null)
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
  const undoes = { ...health, todos, money, outreach }
  const [at] = useState(() => Object.fromEntries(placeIds.map((id) => [id, motionValue(id === place ? 1 : 0)])) as At)
  const stands = useMemo(() => standsFor(stage), [stage])
  const inside = page === 'health' ? place : null
  const inGym = inside === 'gym'
  const pushed = useRef(false)
  const keys = useRef(false)
  const front = useRef<FrontKeys>(null)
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
    setBackups(false)
    setLogged(null)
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

  const walk = useWalk({ page, area: null, reduced, go })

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
      if (page === 'home' && !problem && front.current?.key(e)) return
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
      if (page === 'home') {
        if (!e.key.startsWith('Arrow')) return
        e.preventDefault()
        return front.current?.walk(e.key)
      }
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!by) return
      e.preventDefault()
      const all: Page[] = ['home', ...modules.map((m) => m.id)]
      go(all[clamp(all.indexOf(page) + by, 1, all.length - 1)])
    }
    const onPointer = () => (keys.current = false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [page, place, go, backups, logged, problem, asking])

  // The words make room again; undo stays.
  useEffect(() => {
    if (!logged?.fresh) return
    const timer = setTimeout(() => setLogged((now) => now && { ...now, fresh: false }), 9000)
    return () => clearTimeout(timer)
  }, [logged])
  const onLog = useCallback((to: Logged) => setLogged({ place: to, key: Date.now(), fresh: true }), [])
  const onPlan = useCallback(() => {
    onLog('todos')
  }, [onLog])
  // In the Calendar whatever changes says so.
  const { turn } = todos
  const turned = useRef(turn)
  useEffect(() => {
    if (turned.current !== turn && page === 'calendar') onLog('todos')
    turned.current = turn
  }, [turn, page, onLog])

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
  const ask = useCallback(() => setAsking(true), [])
  const toggleBackups = useCallback(() => setBackups((b) => !b), [])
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
      const { x0, x1 } = axis(along)
      const pressed = { x: e.clientX, y: e.clientY }
      let moved = false
      const to = (px: number) => scrub(clamp(along.from + ((px / stage.k - x0) / (x1 - x0)) * (along.to - along.from), along.from, along.to - 0.02))
      const move = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - pressed.x, ev.clientY - pressed.y) < 4) return
        moved = true
        to(ev.clientX)
      }
      const end = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', end)
        window.removeEventListener('pointercancel', end)
        document.documentElement.classList.remove('winding')
        release()
      }
      clearTimeout(letGo.current)
      document.documentElement.classList.add('winding')
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', end)
      window.addEventListener('pointercancel', end)
    },
    [stage, along, scrub, release],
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

  /** What was just done from the main page is said in the field it was done in. */
  const justLogged = page === 'home' && logged?.fresh
    ? { field: logged.place === 'todos' ? 'calendar' as const : logged.place, said: gym.store.waiting ? 'Not saved yet: open start.bat and it saves by itself.' : undoes[logged.place].said, undoable: undoes[logged.place].undoable, undo: () => { undoes[logged.place].undo(); onLog(logged.place) } }
    : null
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
    stage, day.hour, data, reduced, page, place, turning, backups, logged, problem, gym.store.waiting,
    ...Object.values(eaten), ...Object.values(kept), wall, todos, calendar, college.shelf, college.status, college.views, money.stairs, money.status, money.views, outreach.letters, outreach.status, outreach.views, patterns.status, patterns.views, college.coming, outreach.due, money.days, go, openEntry, gym.look, tonesToday,
  ]

  return (
    <div className="stage" style={{ width: stage.w, height: stage.h, transform: `scale(${stage.k})` }}>
      <FigureCuts />
      <main>
        <Desk open={[open.health, open.college, open.calendar, open.money, open.outreach, open.patterns]} />
        {!problem && <Front world={world} data={data} stage={stage} page={page} place={place} open={open} reduced={reduced} go={go} onLog={onLog} logged={justLogged} onAsk={ask} backups={backups} onBackups={toggleBackups} keys={front} />}
        <Body open={open.health}><You
          stage={stage} doors={doors} frames={frames} open={open} walk={walk} at={at} stands={stands} inside={page === 'health'} home={false} tones={inGym ? gym.tones : tonesToday} near={near} feet={feet}
          onNear={inGym ? gym.setNear : undefined} onPress={inGym && !problem ? gym.press : undefined} onStroke={gym.stroke}
          onFocus={() => undefined}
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
        /></Body>
        <Still on={rest}>
          <CalendarWorld stage={stage} cal={calendar} hour={day.hour} now={day.value} open={open.calendar} here={page === 'calendar' && !problem} onGrab={grab} onNudge={nudge} onHealth={links.health} />
          <Party stage={stage} />
        </Still>
        <DeskPage area="college" open={open.college} inside={page === 'college'}><Still on={[stage, day.hour, links, ...Object.values(college)]}><CollegeWorld stage={stage} it={college} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="money" open={open.money} inside={page === 'money'}><Still on={[stage, day.hour, links, ...Object.values(money)]}><MoneyWorld stage={stage} it={money} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="outreach" open={open.outreach} inside={page === 'outreach'}><Still on={[stage, day.hour, links, ...Object.values(outreach)]}><OutreachWorld stage={stage} it={outreach} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="patterns" open={open.patterns} inside={page === 'patterns'}><Still on={[stage, day.hour, links, ...Object.values(patterns)]}><PatternsWorld stage={stage} it={patterns} hour={day.hour} links={links} /></Still></DeskPage>
      </main>
      {!problem && page === 'calendar' && <Boxes stage={stage} cal={calendar} onGym={(id) => { const w = workouts.find((x) => x.id === id); if (w) { go('health', 'gym'); gym.look(w.date) } }} />}
      {!problem && page === 'home' && todos.picked && <ItemBox stage={stage} cal={calendar} home={onPlan} />}
      <Top inside={open.inside} home={page === 'home' && !problem}>
        <Still on={rest}><Header page={page} place={place} day={day} onGo={go} views={page === 'calendar' ? { label: 'In the Calendar', at: calendar.view, all: calendarViews, go: (id) => calendar.show(id as never) } : isDesk(page) ? desk[page].views : null} backups={backups} onBackups={toggleBackups} waiting={gym.store.waiting} onAsk={ask} /></Still>
        <Words className={page === 'health' ? `headline ${place} desk-words` : isDesk(page) ? `headline ${page} desk-words of-${page}` : 'headline'} key={page === 'health' ? place : page}>
          {page === 'home' ? problem && (
            <>
              <h1 ref={title} tabIndex={-1}>Your data can’t be read</h1>
              <p>Nothing has been changed or overwritten.<button type="button" className="quiet add-open" onClick={() => setBackups(true)}>Restore a backup</button></p>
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
      </Top>
      {line}
    </div>
  )
}
