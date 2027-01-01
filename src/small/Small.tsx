import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue, type MotionValue } from 'motion/react'
import type { World } from '../anything/world'
import { views as calendarViews } from '../calendar/useCalendar'
import { addDays, dayText } from '../data/dates'
import { derive } from '../data/derive'
import { pageStyle, type PageId } from '../day/theme'
import { Catch } from '../desk/Catch'
import { useSaid } from '../desk/saying'
import { Switch } from '../desk/kit'
import { Broken } from '../front/Broken'
import { Front } from '../front/Front'
import { stageFor } from '../layout'
import type { Page } from '../Header'
import { Said, Unreadable } from '../health/Said'
import { places, type Place } from '../health/sides'
import { modules } from '../modules'
import { reducedMotion } from '../motion'
import { Thumb } from '../Thumb'
import { DockAt } from './Dock'
import { Hub } from './Hub'
import { phone } from './shell'
import { Sheet } from './Sheet'
import { SmallCalendar } from './SmallCalendar'
import { SmallCollege } from './SmallCollege'
import { SmallDaily } from './SmallDaily'
import { SmallFood } from './SmallFood'
import { SmallGym } from './SmallGym'
import { SmallLater } from './SmallLater'
import { SmallMoney } from './SmallMoney'
import { SmallOutreach } from './SmallOutreach'
import { SmallPatterns } from './SmallPatterns'
import { SmallToday, TodaySheets } from './SmallToday'
import { SmallWall } from './SmallWall'
import { usePullBack } from './pull'
import { AreaSign, Back, Copies, Fold, Glass } from './signs'
import { useKeyboardRoom, useSideways } from './touch'


export interface SmallProps {
  world: World
  page: Page
  place: Place
  /** Opens the line for everything. */
  onAsk: () => void
  /** The keys of Home (front/Front.tsx). */
  keys: { current: ((e: KeyboardEvent) => boolean) | null }
}

const TABS: Page[] = ['home', 'health', 'calendar', 'college', 'money']
const MORE: Page[] = ['outreach', 'patterns', 'later']
const nameOf = (id: Page) => modules.find((m) => m.id === id)?.name ?? 'Home'

/** Whose colours a page has. The day as a list has the Calendar's. */
const looksOf = (at: string): PageId => (at.startsWith('health/') ? at.slice(7) as PageId : at.startsWith('home') ? 'calendar' : at.slice(0, -1) as PageId)
/** As long as a segment of the dial takes to close over the page it was. */
const CLOSES = 460
const NOTHING = () => undefined
const dayIsOpen = () => !!(window.history.state as { day?: boolean } | null)?.day
/** As high as the row of pages at the bottom. */
const TABS_TALL = 58

/**
 * The app in a narrow window: the same pages with the same hooks, one thing under the other. What you touch most is at
 * the bottom, and everything that opens comes up from there.
 */
export function Small({ world, page, place, onAsk, keys }: SmallProps) {
  const { today, links, calendar: cal } = world
  const { store } = world.gym
  const main = useRef<HTMLElement>(null)
  const under = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLElement>(null)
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

  /** Where you are inside, or nothing on Home itself. */
  const there = page !== 'home' ? `${page}/${page === 'health' ? place : ''}` : day ? 'home/day' : null
  const reduced = reducedMotion()
  /** On the way back the page is still there until the dial has closed over it. */
  const was = useRef(there)
  const [leaving, setLeaving] = useState<string | null>(null)
  if (was.current && !there && !reduced && leaving !== was.current) setLeaving(was.current)
  const shown = there ?? leaving
  useEffect(() => {
    if (there) return setLeaving(null)
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(null), CLOSES)
    return () => clearTimeout(timer)
  }, [there, leaving])

  // A new page begins at its top, with its headline for the keyboard.
  useLayoutEffect(() => {
    if (was.current === there) return
    was.current = there
    setMore(false)
    under.current!.style.transform = ''
    if (!there) return void main.current!.blur()
    main.current!.scrollTop = 0
    main.current!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [there])

  /** The window has the colours of the page in it, and so has whatever comes up over it. */
  const wears = shown && looksOf(shown)
  useLayoutEffect(() => {
    if (!wears) return
    const { style } = document.body
    const colours = Object.entries(pageStyle(wears, world.hour))
    for (const [name, colour] of colours) style.setProperty(name, colour)
    return () => { for (const [name] of colours) style.removeProperty(name) }
  }, [wears, world.hour])

  /** What a phone keeps free at its top and its foot. */
  const [inset, setInset] = useState(0)
  const { innerWidth: wide, innerHeight: high } = window
  useLayoutEffect(() => {
    const of = (el: Element, side: 'marginTop' | 'marginBottom') => parseFloat(getComputedStyle(el)[side]) || 0
    setInset(of(tabs.current!, 'marginBottom') + of(under.current!.firstElementChild!, 'marginTop'))
  }, [wide, high])

  /** How far Home is open around a page that is being pulled down. */
  const [pulled, setPulled] = useState<MotionValue<number> | null>(null)
  usePullBack(under, there && !store.problem ? {
    move: (part) => {
      const v = pulled ?? motionValue(1)
      v.set(1 - part * 0.35)
      if (!pulled) setPulled(v)
      under.current!.style.transform = `translateY(${(part * 90).toFixed(1)}px)`
    },
    end: (goes) => {
      if (goes) { setPulled(null); return toHome() }
      under.current!.style.transform = ''
      if (pulled) void animate(pulled, 1, { duration: reduced ? 0 : 0.2 }).then(() => setPulled(null))
    },
  } : null)

  // The bar of the browser takes the ground of the hour.
  useEffect(() => {
    const el = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const ground = getComputedStyle(document.body).getPropertyValue(there ? '--field-desk' : '--dial-ground').trim()
    if (el) el.content = ground
    phone?.ground(ground)
  }, [world.hour, there, wears])

  const latest = more ? world.history.next() : null
  useEffect(() => {
    // The page scrolls here, so the keys that scroll do that and nothing else.
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (page === 'home' && !day) return
      if (day && page === 'home' && e.key === 'Escape' && !document.querySelector('.s-over, .any')) { e.stopImmediatePropagation(); return closeDay() }
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && !at.closest('[data-arrows], input, button, [role="dialog"], [role="button"]')) return e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [page, day, closeDay])

  const tab = (id: Page) => {
    if (id === 'home') return there ? toHome() : void keys.current?.(new KeyboardEvent('keydown', { key: 'Home' }))
    if (id !== page) return links.go(id)
    // Where you are already, it is the way back to now.
    main.current!.scrollTo({ top: 0, behavior: 'smooth' })
    if (id === 'calendar') cal.look(today)
    if (id === 'health' && place !== 'wall') world[place].look(today)
  }
  /** What is under Home while a field grows or shrinks is still the page you came from. */
  const [on, side] = (shown?.split('/') ?? [null, '']) as [Page | null, string]
  const desk = on === 'college' || on === 'money' || on === 'outreach' || on === 'patterns' || on === 'later' ? world[on] : null
  const heading = on === 'health' ? <Switch label="In Health" at={side as Place} all={places} onPick={(id) => links.go('health', id)} />
    : on === 'calendar' ? <Switch label="In the Calendar" at={cal.view} all={calendarViews} onPick={cal.show} />
      : desk?.views ? <Switch label={desk.views.label} at={desk.views.at} all={desk.views.all} onPick={desk.views.go} />
        : <b className="s-name">{dayText(today, today)}</b>
  /** On Home itself the dial says it. */
  const broken = !!store.problem && !there
  const problem = store.problem && !broken && <div className="s-page headline desk-words"><Unreadable store={store} title={null} onBackups={world.openBackups} /></div>

  const { workouts } = world.gym
  const { meals } = world.food
  const { list } = world.todos
  const data = useMemo(() => derive(world.hour, { workouts, meals, weights: store.weights, doses: store.doses, todos: list }, today), [world.hour, workouts, meals, store.weights, store.doses, list, today])
  const stage = useMemo(() => ({ ...stageFor(wide, high), w: wide, h: high - TABS_TALL - inset, k: 1 }), [wide, high, inset])
  const slim = useMemo(() => ({ onList: openDay, pulled }), [openDay, pulled])
  const said = useSaid(world)
  return (
    <div className="small-app on-desk" data-shell data-page={page} data-home={!there || undefined}>
      <div ref={under} className="s-under" data-empty={!shown && !problem || undefined} inert={!there && !problem}>
        <header className={shown ? 's-head on-field' : 's-head'}>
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
                            : on === 'later' ? <SmallLater world={world} />
                            : side === 'gym' ? <SmallGym world={world} /> : side === 'food' ? <SmallFood world={world} /> : side === 'daily' ? <SmallDaily world={world} /> : <SmallWall world={world} />)}
              </Catch>
            )}
          </main>
        </DockAt>
        <div ref={setDock} className="s-dock" />
      </div>
      {broken && <div className="s-front"><Broken store={store} stage={stage} small title={null} onBackups={world.openBackups} /></div>}
      {!store.problem && (
        <div className="s-front" data-here={!there || undefined}>
          <Front world={world} data={data} stage={stage} here={!there} reduced={reduced} title={null} logged={said.shown ? { said: said.words, undoable: said.undoable, undo: () => said.undo?.() } : null} keys={keys} go={links.go} onAsk={onAsk} onLog={NOTHING} slim={slim} />
        </div>
      )}
      {!there && !store.problem && <Hub stage={stage} world={world} onAsk={onAsk} />}
      {!there && !store.problem && <TodaySheets world={world} />}
      {said.shown && there && (on !== 'outreach' || store.waiting) && <div className="s-said"><Said store={store} said={said.words} undoable={said.undoable} undo={() => said.undo?.()} /></div>}
      <nav ref={tabs} className="s-tabs" aria-label="Pages">
        <Thumb at={page} />
        {TABS.map((id) => <button key={id} type="button" className="s-tab" aria-current={page === id ? 'page' : undefined} onClick={() => tab(id)}><AreaSign id={id} /><span>{nameOf(id)}</span></button>)}
        <button type="button" className="s-tab" aria-current={MORE.includes(page) ? 'page' : undefined} aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}><AreaSign id={MORE.includes(page) ? page : 'more'} /><span>{MORE.includes(page) ? nameOf(page) : 'More'}</span></button>
      </nav>
      {more && (
        <Sheet label="More" onClose={() => setMore(false)}>
          <div className="s-more">
            {MORE.map((id) => <button key={id} type="button" className={`of-${id}`} aria-current={page === id ? 'page' : undefined} onClick={() => { setMore(false); links.go(id) }}><AreaSign id={id} /><b>{nameOf(id)}</b><span>{world[id as 'outreach' | 'patterns' | 'later'].status}</span></button>)}
            <hr />
            {latest && <button type="button" onClick={() => { setMore(false); world.history.undo() }}><Back /><b>Undo</b><span>{`${latest.what}, in ${latest.where}`}</span></button>}
            <button type="button" data-backups onClick={() => { setMore(false); world.openBackups() }}><Copies /><b>Backups</b><span>{store.problem ? 'Your data can’t be read' : 'Your data, and every copy of it'}</span></button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
