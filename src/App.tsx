import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue, useReducedMotion, type MotionValue } from 'motion/react'
import { FigureCuts } from './art/Figure'
import { Anything } from './anything/Anything'
import { Elsewhere } from './anything/Elsewhere'
import type { World } from './anything/world'
import { CollegePanel } from './college/CollegePanel'
import { Drops, receiver, takeLink } from './college/Drops'
import { CollegeWorld } from './college/CollegeWorld'
import { useCollege } from './college/useCollege'
import { Arriving } from './desk/Arriving'
import { Catch } from './desk/Catch'
import type { Links } from './desk/module'
import { Front } from './front/Front'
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
import { Catching } from './later/Catching'
import { LaterPanel } from './later/LaterPanel'
import { LaterWorld } from './later/LaterWorld'
import { useLater } from './later/useLater'
import { Sheet } from './small/Sheet'
import { isSmall } from './small/narrow'
import { Arrived } from './small/Hub'
import { Small } from './small/Small'
import { derive } from './data/derive'
import type { AreaId } from './modules'
import { hoursOf } from './day/hours'
import { useDay } from './day/useDay'
import { Header, type Page } from './Header'
import { Still } from './Still'
import { Words } from './Words'
import { pageStyle, type PageId } from './day/theme'
import { foldOf } from './desk/fold'
import { JustDone } from './desk/JustDone'
import { arrived, hearKeys } from './words/letters'
import { Broken } from './front/Broken'
import { BackupPanel } from './BackupPanel'
import { Unreadable } from './health/Said'
import { minutesNow } from './data/dates'
import { ONLINE, words as notYet } from './data/where'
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
import { placeCalled, placeIds, type At, type Place } from './health/sides'
import { useGym } from './health/useGym'
import { doAgain, hush, nextAgain, nextBack, takeBackLast, tellOn, type Undoer } from './health/useUndo'
import { You } from './health/You'
import { tones as tonesOf, trained } from './health/workouts'
import { axis, stageFor } from './layout'
import { modules } from './modules'
import { clamp } from './motion'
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
const doorTo = (id: Page) => document.querySelector<HTMLElement>(`.dl [data-door="${id}"]`)
type Logged = Undoer
/** The pages that stand on the quiet ground and bring their own keys, words and undo. */
const desks = ['college', 'money', 'outreach', 'patterns', 'later'] as const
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
  const later = useLater()
  const todos = useTodos()
  const [starts, ends] = useMemo(() => hoursOf(gym.store, gym.today, minutesNow() / 60), [gym.store, gym.today, Math.floor(day.hour)])
  const stage = useMemo(() => stageFor(size[0], size[1], [starts, ends]), [size, starts, ends])
  const calendar = useCalendar(todos, day.hour, page === 'calendar')
  /** The hours as they run along the page you are on. */
  const along = useMemo(() => (page === 'calendar' && calendar.view !== 'timetable' ? calendarStage(stage, calendar.view) : stage), [page, calendar.view, stage])
  /** Every place in Health, by name. */
  const health = { gym, food, daily, wall }
  const desk = { college, money, outreach, patterns, later }
  /** What can be undone from the main page. */
  const undoes = { ...health, ...desk, todos }
  const [at] = useState(() => Object.fromEntries(placeIds.map((id) => [id, motionValue(id === place ? 1 : 0)])) as At)
  const inside = page === 'health' ? place : null
  const inGym = inside === 'gym'
  const pushed = useRef(false)
  const keys = useRef(false)
  const front = useRef<((e: KeyboardEvent) => boolean) | null>(null)
  const title = useRef<HTMLHeadingElement>(null)

  const [open] = useState(() => {
    const start = (id: AreaId) => motionValue(page === id ? 1 : 0)
    return {
      health: start('health'), college: start('college'), calendar: start('calendar'), money: start('money'), outreach: start('outreach'), patterns: start('patterns'), later: start('later'),
      inside: motionValue(page === 'home' ? 0 : 1),
    }
  })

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
  const since = useRef<Page>(page)
  useLayoutEffect(() => {
    // Home opens over the next page, so that one already stands as it is.
    const past = since.current === 'home' || page === 'home'
    since.current = page
    const move = (value: MotionValue<number>, to: number) => {
      if (reduced || (past && to)) value.jump(to)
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

  // One Enter answers one thing, on every page, and the one that opened a page answers nothing on it.
  useEffect(hearKeys, [])
  useEffect(arrived, [page, place])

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
  const small = isSmall(size[0], size[1])
  /** What the page you are on does. */
  const hereNow: Undoer = page === 'health' ? place : isDesk(page) ? page : 'todos'
  /** Takes back what was done last anywhere, or does it again. It is said on the page you are on, and which one it was done on. */
  const stepBack = useCallback((ahead: boolean): string => {
    const own = [hereNow] as const
    const next = ahead ? nextAgain() : nextBack(own)
    const now = latest.current
    const said = !next ? `There is nothing to ${ahead ? 'do again' : 'take back'}.` : `${ahead ? 'Done again' : 'Taken back'} in ${next.where}: ${next.what}.`
    const mine = next?.by.length === 1 && next.by[0] === hereNow
    // The page itself first closes what it has open, but not what you are writing.
    if (mine && !ahead && !((hereNow === 'gym' || hereNow === 'food') && now[hereNow].draft)) now[hereNow].undo()
    else {
      now.todos.cancel()
      if (ahead) doAgain()
      else takeBackLast(own)
    }
    const field = page === 'home' && !small
    if (!mine && !(next && field)) {
      next?.by.forEach(hush)
      tellOn(hereNow, said, !next)
    }
    if (page === 'home' || page === 'calendar') setLogged({ place: next && field ? next.by[0] : 'todos', key: Date.now(), fresh: true })
    return said
  }, [hereNow, page, small])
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
      const [mod, letter] = [(e.ctrlKey || e.metaKey) && !e.altKey, e.key.toLowerCase()]
      if (mod && !problem && (letter === 'z' || (letter === 'y' && !e.shiftKey))) {
        const field = e.target as HTMLInputElement
        // In a field with something in it the browser takes back what you typed, and what you are writing in Health has its own steps.
        if (field.matches('input:not([type="checkbox"], [type="radio"], [type="range"]), textarea') && field.value) return
        const ahead = letter === 'y' || e.shiftKey
        if (!(page === 'health' && (place === 'gym' || place === 'food') && latest.current[place].draft)) {
          e.preventDefault()
          if (page === 'calendar') planner.current.timetable.cancel()
          return void stepBack(ahead)
        }
        if (ahead) return e.preventDefault()
      }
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
      if (page === 'home' && !problem && front.current?.(e)) {
        // What is typed into an answer goes there.
        if (document.activeElement?.tagName !== 'INPUT' || ['Enter', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault()
        return
      }
      const plans = page === 'home' || page === 'calendar'
      if (page === 'calendar' && !problem && planner.current.key(e)) {
        const inside = (e.target as HTMLElement).tagName === 'INPUT'
        if (!inside || e.key === 'Enter' || e.key === 'Escape' || e.ctrlKey || e.metaKey) e.preventDefault()
        return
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
      if (page === 'home') return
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
  }, [page, place, go, backups, problem, asking, stepBack])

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
  // A page that can't be read has a copy to bring back by itself. The old steps no longer fit after that, either.
  const wasBroken = useRef(false)
  useEffect(() => {
    if (wasBroken.current && !problem) restored()
    wasBroken.current = !!problem
  }, [problem, restored])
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
  const world: World = { today, hour: day.hour, gym, food, daily, wall, todos, calendar, college, money, outreach, patterns, later, links, openBackups: () => setBackups(true), history: { undo: () => stepBack(false), redo: () => stepBack(true), next: () => nextBack([hereNow]), again: nextAgain } }

  /** The page whose colours the window has. On the way home it keeps them until the dial has closed over it. */
  const lastPage = useRef<PageId>('calendar')
  if (page !== 'home') lastPage.current = page === 'health' ? place : page
  const on = page !== 'home' || turning ? lastPage.current : null
  const colours = useMemo(() => pageStyle(on ?? 'calendar', day.hour), [on, day.hour])
  const fold = on && foldOf(on, stage, on === 'outreach' ? !!outreach.opened : on === 'college' ? college.view === 'now' && (college.edited ? 'edit' : college.line.front.course ? true : 'words') : daily.weeks, !!gym.store.problem)
  if (!ready || !gym.store.ready) return <Arriving />
  /** What was put on another page from here is said here. On Home it is said beside the mark. */
  const putElsewhere = (by: Undoer[], said: string, many: boolean) => {
    if (page === 'home' && !small && !many) return onLog(by[0])
    by.forEach(hush)
    tellOn(hereNow, said)
    if (page === 'calendar' || page === 'home') onLog('todos')
  }
  const belongs = !asking && !backups && <Elsewhere world={world} here={hereNow} k={small ? 1 : stage.k} onDone={putElsewhere} />
  const learns = page === 'college' ? receiver(college) : null
  const catching = (
    <>
      <Catching it={later} off={!!problem} own={page === 'later'} wall={page === 'health' && place === 'wall'} small={small} {...(learns ? { first: (text: string) => takeLink(college, text), where: `Let go to put it with ${learns.subject?.short ?? learns.name}` } : {})} />
      {page === 'college' && <Drops it={college} />}
    </>
  )
  const line = asking && <Anything world={world} onClose={() => setAsking(false)} />
  if (small) {
    return (
      <>
        <FigureCuts />
        <Small world={world} page={page} place={place} onAsk={() => setAsking(true)} keys={front} />
        {backups && <Sheet label="Backups" onClose={closeBackups}><BackupPanel onClose={closeBackups} onRestored={restored} /></Sheet>}
        {belongs}
        {catching}
        {line}
        {ONLINE && <Arrived world={world} />}
      </>
    )
  }

  /** What was just done from Home is said beside the mark. */
  const justLogged = page === 'home' && logged?.fresh
    ? { said: gym.store.waiting ? `Not saved yet. ${notYet.off}` : undoes[logged.place].said, undoable: undoes[logged.place].undoable, undo: () => { undoes[logged.place].undo(); onLog(logged.place) } }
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
    ...Object.values(eaten), ...Object.values(kept), wall, todos, calendar, college.status, college.views, money.stairs, money.status, money.views, outreach.letters, outreach.status, outreach.views, patterns.status, patterns.views, college.coming, outreach.due, money.days, later.newest, go, openEntry, gym.look, tonesToday,
  ]

  return (
    <div className="stage" style={{ ...colours, width: stage.w, height: stage.h, transform: `scale(${stage.k})` }}>
      <FigureCuts />
      <main>
        <Desk open={[open.health, open.college, open.calendar, open.money, open.outreach, open.patterns, open.later]} fold={fold} w={stage.w} h={stage.h} />
        {problem && page === 'home' && <Broken store={gym.store} stage={stage} title={title} onBackups={toggleBackups} />}
        <You
          stage={stage} open={open.health} at={at} inside={page === 'health'} tones={inGym ? gym.tones : tonesToday} near={near}
          onNear={inGym ? gym.setNear : undefined} onPress={inGym && !problem ? gym.press : undefined} onStroke={gym.stroke}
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
          <CalendarWorld stage={stage} cal={calendar} hour={day.hour} now={day.value} open={open.calendar} here={page === 'calendar' && !problem} onGrab={grab} onNudge={nudge} onHealth={links.health} />
          <Party stage={stage} />
        </Still>
        <DeskPage area="college" open={open.college} inside={page === 'college'}><Still on={[stage, day.hour, links, ...Object.values(college)]}><CollegeWorld stage={stage} it={college} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="money" open={open.money} inside={page === 'money'}><Still on={[stage, day.hour, links, ...Object.values(money)]}><MoneyWorld stage={stage} it={money} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="outreach" open={open.outreach} inside={page === 'outreach'}><Still on={[stage, day.hour, links, ...Object.values(outreach)]}><OutreachWorld stage={stage} it={outreach} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="patterns" open={open.patterns} inside={page === 'patterns'}><Still on={[stage, day.hour, links, ...Object.values(patterns)]}><PatternsWorld stage={stage} it={patterns} hour={day.hour} links={links} /></Still></DeskPage>
        <DeskPage area="later" open={open.later} inside={page === 'later'}><LaterWorld stage={stage} it={later} /></DeskPage>
      </main>
      {!problem && page === 'calendar' && <Boxes stage={stage} cal={calendar} onGym={(id) => { const w = workouts.find((x) => x.id === id); if (w) { go('health', 'gym'); gym.look(w.date) } }} />}
      {!problem && page === 'home' && todos.picked && <ItemBox stage={stage} cal={calendar} home={onPlan} />}
      {page !== 'home' && <div className="top on-desk words-top">
        <Words className={page === 'health' ? `headline ${place} desk-words on-field` : isDesk(page) ? `headline ${page} desk-words of-${page} on-field` : page === 'calendar' ? (problem ? 'headline desk-words on-field' : 'headline on-field') : 'headline'} key={page === 'health' ? place : page}>
          {page === 'calendar' ? (
            problem ? <Unreadable store={gym.store} title={title} onBackups={() => setBackups(true)} /> : (
              <CalendarPanel stage={stage} cal={calendar} hour={day.hour} title={title} fresh={!!logged?.fresh} />
            )
          ) : isDesk(page) ? (
            <Catch what={page} key={page}>
              {page === 'college' ? <CollegePanel it={college} cal={calendar} links={links} stage={stage} {...panelProps} /> : page === 'money' ? <MoneyPanel it={money} links={links} stage={stage} {...panelProps} /> : page === 'outreach' ? <OutreachPanel it={outreach} links={links} stage={stage} {...panelProps} /> : page === 'later' ? <LaterPanel it={later} links={links} stage={stage} {...panelProps} /> : <PatternsPanel it={patterns} links={links} stage={stage} {...panelProps} />}
            </Catch>
          ) : (
            panels[place]
          )}
        </Words>
      </div>}
      {!problem && <Front world={world} data={data} stage={stage} here={page === 'home'} reduced={reduced} title={page === 'home' ? title : null} logged={justLogged} keys={front} go={go} onAsk={ask} onLog={onLog} />}
      <div className="top on-desk front-head">
        <Still on={rest}><Header page={page} place={place} day={day} onGo={go} views={page === 'calendar' ? { label: 'In the Calendar', at: calendar.view, all: calendarViews, go: (id) => calendar.show(id as never) } : isDesk(page) ? desk[page].views : null} backups={backups} onBackups={toggleBackups} waiting={gym.store.waiting} onAsk={ask} /></Still>
        {backups && <BackupPanel onClose={closeBackups} onRestored={restored} />}
      </div>
      {fold && !problem && page !== 'home' && page !== 'calendar' && <JustDone world={world} fold={fold} under={on === 'wall' || (on === 'college' && college.view === 'now' && !college.edited)} own={on === 'outreach' ? outreach.said : undefined} />}
      {belongs}
      {catching}
      {line}
    </div>
  )
}
