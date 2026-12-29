import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue } from 'motion/react'
import type { World } from '../anything/world'
import { views as calendarViews } from '../calendar/useCalendar'
import { addDays, dayText } from '../data/dates'
import { Catch } from '../desk/Catch'
import { Switch } from '../desk/kit'
import type { FieldId } from '../front/plan'
import { leads } from '../front/facts'
import type { Page } from '../Header'
import { Said, Unreadable } from '../health/Said'
import { places, type Place } from '../health/sides'
import { modules } from '../modules'
import { reducedMotion } from '../motion'
import { Thumb } from '../Thumb'
import { DockAt } from './Dock'
import { Sheet } from './Sheet'
import { SmallCalendar } from './SmallCalendar'
import { SmallCollege } from './SmallCollege'
import { SmallDaily } from './SmallDaily'
import { SmallFood } from './SmallFood'
import { SmallGym } from './SmallGym'
import { SmallHome, type HomeKeys } from './SmallHome'
import { SmallMoney } from './SmallMoney'
import { SmallOutreach } from './SmallOutreach'
import { SmallPatterns } from './SmallPatterns'
import { SmallToday } from './SmallToday'
import { SmallWall } from './SmallWall'
import { usePullBack } from './pull'
import { AreaSign, Back, Copies, Fold, Glass } from './signs'
import { useKeyboardRoom, useSideways } from './touch'

/** Below this the pages are laid out one under the other instead of on a stage. */
export const isSmall = (width: number, height: number) => width < 720 || (width < 1000 && width / height < 0.95)

export interface SmallProps {
  world: World
  page: Page
  place: Place
  /** Opens the line for everything. */
  onAsk: () => void
}

const TABS: Page[] = ['home', 'health', 'calendar', 'college', 'money']
const MORE: Page[] = ['outreach', 'patterns']
const nameOf = (id: Page) => modules.find((m) => m.id === id)?.name ?? 'Home'
/** How long what was just done is said. Ctrl+Z, and Undo under More, work longer. */
const SAYS = 9000

/** The field a page grows out of. The day is the Calendar's, on Home. */
const fieldOf = (at: string): FieldId => (at.startsWith('health/') ? at.slice(7) as FieldId : at.startsWith('home') ? 'calendar' : at.slice(0, -1) as FieldId)
const dayIsOpen = () => !!(window.history.state as { day?: boolean } | null)?.day
/** Home builds itself up once, when the app opens. */
let arrived = false
/** As high as the row of pages at the bottom. */
const TABS_TALL = 58

/**
 * The app in a narrow window: the same pages with the same hooks, one thing under the other. What you touch most is at
 * the bottom, and everything that opens comes up from there.
 */
export function Small({ world, page, place, onAsk }: SmallProps) {
  const { today, links, calendar: cal } = world
  const { store } = world.gym
  const main = useRef<HTMLElement>(null)
  const under = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLElement>(null)
  const home = useRef<HomeKeys>(null)
  const [dock, setDock] = useState<HTMLElement | null>(null)
  const [more, setMore] = useState(false)
  useKeyboardRoom()

  /** Moves the page to another day, where it has days. */
  const step = (by: number) => {
    if (page === 'calendar') return cal.by(by)
    const { day, look } = { gym: world.gym, food: world.food, daily: world.daily, wall: null }[place] ?? { day: '', look: null }
    if (!look) return world.wall.step(by)
    const to = addDays(day, by)
    if (to <= today) look(to)
  }
  const days = page === 'health' ? !(place === 'gym' ? world.gym.draft : place === 'food' ? world.food.draft : null) && place !== 'wall' : page === 'calendar' && cal.view !== 'timetable'
  useSideways(main, days && !store.problem ? step : null)

  /** The day is open over Home. It is a step of its own, so that Back closes it. */
  const [day, setDay] = useState(dayIsOpen)
  const homeward = useRef(false)
  useEffect(() => {
    const pop = () => {
      const on = dayIsOpen()
      // From a page you came to from the day, Home is still Home.
      if (homeward.current && on) window.history.back()
      else setDay(on)
      homeward.current = false
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  const openDay = useCallback(() => {
    window.history.pushState({ day: true }, '')
    setDay(true)
  }, [])
  const closeDay = useCallback(() => {
    if (dayIsOpen()) window.history.back()
    else setDay(false)
  }, [])
  const toHome = useCallback(() => {
    if (page === 'home') return closeDay()
    homeward.current = true
    setTimeout(() => (homeward.current = false), 500)
    links.go('home')
  }, [page, closeDay, links])
  const open = useCallback((id: FieldId) => (id === 'calendar' ? openDay() : links.go(leads[id].area, leads[id].place)), [openDay, links])

  /** Where you are inside, or nothing on Home itself. */
  const there = page !== 'home' ? `${page}/${page === 'health' ? place : ''}` : day ? 'home/day' : null
  const reduced = reducedMotion()
  /** How far the field has grown into its page. While it does, both are there. */
  const [by] = useState(() => motionValue(there || (!arrived && !reduced) ? 1 : 0))
  const [turning, setMoving] = useState(!there && by.get() > 0)
  const was = useRef(there)
  // Between two of them from the first moment, so that nothing is taken away and built up anew.
  const moving = turning || !was.current !== !there
  const last = useRef(there)
  if (there) last.current = there
  const shown = there ?? (moving ? last.current : null)
  const turn = useCallback((to: 0 | 1, slow = 0.46) => {
    if (reducedMotion()) { by.jump(to); return setMoving(false) }
    setMoving(true)
    const run = animate(by, to, { duration: slow, ease: [0.3, 0.05, 0.15, 1] })
    run.then(() => by.get() === to && setMoving(false))
    return run
  }, [by])
  useEffect(() => {
    const first = !arrived
    arrived = true
    if (!first || there || !by.get()) return
    const run = turn(0, 0.8)
    const skip = () => { run?.stop(); by.jump(0); setMoving(false) }
    window.addEventListener('pointerdown', skip, { once: true })
    window.addEventListener('keydown', skip, { once: true })
    return () => { window.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A new page begins at its top, with its headline for the keyboard.
  useLayoutEffect(() => {
    if (was.current === there) return
    const from = was.current
    was.current = there
    setMore(false)
    under.current!.style.transform = ''
    if (!there || !from) turn(there ? 1 : 0)
    if (!there) return void main.current!.blur()
    main.current!.scrollTop = 0
    main.current!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [there, turn])

  /** What a phone keeps free at its top and its foot. */
  const [inset, setInset] = useState(0)
  const { innerWidth: wide, innerHeight: high } = window
  useLayoutEffect(() => {
    const of = (el: Element, side: 'marginTop' | 'marginBottom') => parseFloat(getComputedStyle(el)[side]) || 0
    setInset(of(tabs.current!, 'marginBottom') + of(under.current!.firstElementChild!, 'marginTop'))
  }, [wide, high])

  usePullBack(under, there && !store.problem ? {
    move: (part) => {
      setMoving(true)
      by.stop()
      by.set(1 - part * 0.6)
      under.current!.style.transform = `translateY(${(part * 90).toFixed(1)}px)`
    },
    end: (goes) => {
      if (goes) return toHome()
      under.current!.style.transform = ''
      turn(1, 0.24)
    },
  } : null)

  // The bar of the browser takes the ground of the hour.
  useEffect(() => {
    const el = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (el) el.content = getComputedStyle(document.documentElement).getPropertyValue(there ? '--desk' : '--f-calendar-g').trim()
  }, [world.hour, there])

  const said = useSaid(world)
  const { undo } = said
  useEffect(() => {
    // The page scrolls here, so the keys that scroll do that and nothing else.
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (page === 'home' && !document.querySelector('.s-over, .any')) {
        if (e.key === 'Escape' && (day || home.current?.let())) { e.stopImmediatePropagation(); return day ? closeDay() : undefined }
        if (!day && e.key.startsWith('Arrow') && at.tagName !== 'INPUT') { e.preventDefault(); e.stopImmediatePropagation(); return home.current?.walk(e.key) }
      }
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && !at.closest('[data-arrows], input, button, [role="dialog"], [role="button"]')) return e.stopPropagation()
      if (page !== 'home' || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey || (at as HTMLInputElement).value) return
      e.preventDefault()
      e.stopImmediatePropagation()
      undo?.()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [page, undo, day, closeDay])

  const tab = (id: Page) => {
    if (id === 'home') return there ? toHome() : void home.current?.let()
    if (id !== page) return links.go(id)
    // Where you are already, it is the way back to now.
    main.current!.scrollTo({ top: 0, behavior: 'smooth' })
    if (id === 'calendar') cal.look(today)
    if (id === 'health' && place !== 'wall') world[place].look(today)
  }
  /** What is under Home while a field grows or shrinks is still the page you came from. */
  const [on, side] = (shown?.split('/') ?? [null, '']) as [Page | null, string]
  const desk = on === 'college' || on === 'money' || on === 'outreach' || on === 'patterns' ? world[on] : null
  const heading = on === 'health' ? <Switch label="In Health" at={side as Place} all={places} onPick={(id) => links.go('health', id)} />
    : on === 'calendar' ? <Switch label="In the Calendar" at={cal.view} all={calendarViews} onPick={cal.show} />
      : desk?.views ? <Switch label={desk.views.label} at={desk.views.at} all={desk.views.all} onPick={desk.views.go} />
        : <b className="s-name">{dayText(today, today)}</b>
  const problem = store.problem && <div className="s-page headline desk-words"><Unreadable store={store} title={null} onBackups={world.openBackups} /></div>

  return (
    <div className="small-app on-desk" data-shell data-page={page} data-home={!there || undefined}>
      <div ref={under} className="s-under" data-empty={!shown && !problem || undefined} inert={!there && !problem}>
        <header className="s-head">
          {heading}
          {on === 'home' && <button type="button" className="s-fold" aria-label="Back to Home" onClick={toHome}><Fold /></button>}
          <button type="button" className="s-ask" aria-label="Find or log anything" onClick={onAsk}><Glass /></button>
        </header>
        <DockAt value={dock}>
          <main ref={main} className={`s-main${desk ? ` of-${on}` : ''}`} data-scroll tabIndex={-1}>
            {(shown || problem) && (
              <Catch what={shown ?? ''} key={shown}>
                {problem || (on === 'home' ? <SmallToday world={world} />
                  : on === 'calendar' ? <SmallCalendar world={world} />
                    : on === 'college' ? <SmallCollege world={world} />
                      : on === 'money' ? <SmallMoney world={world} />
                        : on === 'outreach' ? <SmallOutreach world={world} />
                          : on === 'patterns' ? <SmallPatterns world={world} />
                            : side === 'gym' ? <SmallGym world={world} /> : side === 'food' ? <SmallFood world={world} /> : side === 'daily' ? <SmallDaily world={world} /> : <SmallWall world={world} />)}
              </Catch>
            )}
          </main>
        </DockAt>
        <div ref={setDock} className="s-dock" />
      </div>
      {!problem && (!there || moving) && (
        <SmallHome keys={home} world={world} w={wide} h={high - TABS_TALL - inset} by={by} grown={fieldOf(last.current ?? 'calendar/')} over={!!shown} here={!there} reduced={reduced} onOpen={open} onAsk={onAsk} />
      )}
      {said.shown && <div className="s-said"><Said store={store} said={said.words} undoable={said.undoable} undo={() => undo?.()} /></div>}
      <nav ref={tabs} className="s-tabs" aria-label="Pages">
        <Thumb at={page} />
        {TABS.map((id) => <button key={id} type="button" className="s-tab" aria-current={page === id ? 'page' : undefined} onClick={() => tab(id)}><AreaSign id={id} /><span>{nameOf(id)}</span></button>)}
        <button type="button" className="s-tab" aria-current={MORE.includes(page) ? 'page' : undefined} aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}><AreaSign id={MORE.includes(page) ? page : 'more'} /><span>{MORE.includes(page) ? nameOf(page) : 'More'}</span></button>
      </nav>
      {more && (
        <Sheet label="More" onClose={() => setMore(false)}>
          <div className="s-more">
            {MORE.map((id) => <button key={id} type="button" className={`of-${id}`} aria-current={page === id ? 'page' : undefined} onClick={() => { setMore(false); links.go(id) }}><AreaSign id={id} /><b>{nameOf(id)}</b><span>{world[id as 'outreach' | 'patterns'].status}</span></button>)}
            <hr />
            {undo && <button type="button" onClick={() => { setMore(false); undo() }}><Back /><b>Undo</b><span>The last thing you did</span></button>}
            <button type="button" data-backups onClick={() => { setMore(false); world.openBackups() }}><Copies /><b>Backups</b><span>{store.problem ? 'Your data can’t be read' : 'Your data, and every copy of it'}</span></button>
          </div>
        </Sheet>
      )}
    </div>
  )
}

/** What was done last, wherever that was, and the way back. Every part of the app keeps its own steps; the latest one speaks. */
function useSaid(world: World) {
  const { gym, food, daily, wall, todos, college, money, outreach, patterns } = world
  const all = [gym, food, daily, wall, todos, college, money, outreach, patterns]
  const signs = all.map((x) => `${x.undoable} ${x.said ?? ''}`)
  const known = useRef(signs)
  const [last, setLast] = useState<{ i: number; key: number; fresh: boolean } | null>(null)
  useEffect(() => {
    const i = signs.findIndex((s, i) => s !== known.current[i] && all[i].said)
    const gone = signs.some((s, i) => s !== known.current[i] && !all[i].said)
    known.current = signs
    if (i >= 0) setLast({ i, key: performance.now(), fresh: true })
    else if (gone) setLast((l) => l && !all[l.i].said ? { ...l, fresh: false } : l)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signs.join('|')])
  useEffect(() => {
    if (!last?.fresh) return
    const timer = setTimeout(() => setLast((l) => l && { ...l, fresh: false }), SAYS)
    return () => clearTimeout(timer)
  }, [last])
  const it = last && all[last.i]
  const latest = useRef(it)
  latest.current = it
  const undoable = it?.undoable ?? 0
  const back = useCallback(() => latest.current?.undo(), [])
  const { store } = gym
  return useMemo(() => ({
    words: it?.said ?? null, undoable, undo: undoable ? back : null, shown: !!(last?.fresh && it?.said) || store.waiting > 0 || !!store.refused,
  }), [it?.said, undoable, back, last?.fresh, store.waiting, store.refused])
}
