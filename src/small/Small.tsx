import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { views as calendarViews } from '../calendar/useCalendar'
import { addDays, dayText } from '../data/dates'
import { Catch } from '../desk/Catch'
import { Switch } from '../desk/kit'
import type { Page } from '../Header'
import { Said, Unreadable } from '../health/Said'
import { places, type Place } from '../health/sides'
import { modules } from '../modules'
import { Thumb } from '../Thumb'
import { DockAt } from './Dock'
import { Sheet } from './Sheet'
import { SmallCalendar } from './SmallCalendar'
import { SmallCollege } from './SmallCollege'
import { SmallDaily } from './SmallDaily'
import { SmallFood } from './SmallFood'
import { SmallGym } from './SmallGym'
import { SmallMoney } from './SmallMoney'
import { SmallOutreach } from './SmallOutreach'
import { SmallPatterns } from './SmallPatterns'
import { SmallToday } from './SmallToday'
import { SmallWall } from './SmallWall'
import { AreaSign, Back, Copies, Glass } from './signs'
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
const nameOf = (id: Page) => modules.find((m) => m.id === id)?.name ?? 'Today'
/** How long what was just done is said. Ctrl+Z, and Undo under More, work longer. */
const SAYS = 9000

/**
 * The app in a narrow window: the same pages with the same hooks, one thing under the other. What you touch most is at
 * the bottom, and everything that opens comes up from there.
 */
export function Small({ world, page, place, onAsk }: SmallProps) {
  const { today, links, calendar: cal } = world
  const { store } = world.gym
  const main = useRef<HTMLElement>(null)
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

  // A new page begins at its top, with its headline for the keyboard.
  const there = `${page}/${page === 'health' ? place : ''}`
  const was = useRef(there)
  useLayoutEffect(() => {
    if (was.current === there) return
    was.current = there
    main.current!.scrollTop = 0
    main.current!.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
    setMore(false)
  }, [there])

  // The bar of the browser takes the ground of the hour.
  useEffect(() => {
    const el = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (el) el.content = getComputedStyle(document.documentElement).getPropertyValue('--desk').trim()
  }, [world.hour])

  const said = useSaid(world)
  const { undo } = said
  useEffect(() => {
    // The page scrolls here, so the keys that scroll do that and nothing else.
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key) && !at.closest('[data-arrows], input, button, [role="dialog"], [role="button"]')) return e.stopPropagation()
      if (page !== 'home' || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey || (at as HTMLInputElement).value) return
      e.preventDefault()
      e.stopImmediatePropagation()
      undo?.()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [page, undo])

  const tab = (id: Page) => {
    if (id !== page) return links.go(id)
    // Where you are already, it is the way back to now.
    main.current!.scrollTo({ top: 0, behavior: 'smooth' })
    if (id === 'calendar') cal.look(today)
    if (id === 'health' && place !== 'wall') world[place].look(today)
  }
  const desk = page === 'college' || page === 'money' || page === 'outreach' || page === 'patterns' ? world[page] : null
  const heading = page === 'health' ? <Switch label="In Health" at={place} all={places} onPick={(id) => links.go('health', id)} />
    : page === 'calendar' ? <Switch label="In the Calendar" at={cal.view} all={calendarViews} onPick={cal.show} />
      : desk?.views ? <Switch label={desk.views.label} at={desk.views.at} all={desk.views.all} onPick={desk.views.go} />
        : <b className="s-name">{dayText(today, today)}</b>
  const problem = store.problem && <div className="s-page headline desk-words"><Unreadable store={store} title={null} onBackups={world.openBackups} /></div>

  return (
    <div className="small-app on-desk" data-shell data-page={page}>
      <header className="s-head">
        {heading}
        <button type="button" className="s-ask" aria-label="Find or log anything" onClick={onAsk}><Glass /></button>
      </header>
      <DockAt value={dock}>
        <main ref={main} className={`s-main${desk ? ` of-${page}` : ''}`} data-scroll tabIndex={-1}>
          <Catch what={there} key={there}>
            {problem || (page === 'home' ? <SmallToday world={world} />
              : page === 'calendar' ? <SmallCalendar world={world} />
                : page === 'college' ? <SmallCollege world={world} />
                  : page === 'money' ? <SmallMoney world={world} />
                    : page === 'outreach' ? <SmallOutreach world={world} />
                      : page === 'patterns' ? <SmallPatterns world={world} />
                        : place === 'gym' ? <SmallGym world={world} /> : place === 'food' ? <SmallFood world={world} /> : place === 'daily' ? <SmallDaily world={world} /> : <SmallWall world={world} />)}
          </Catch>
        </main>
      </DockAt>
      {said.shown && <div className="s-said"><Said store={store} said={said.words} undoable={said.undoable} undo={() => undo?.()} /></div>}
      <div ref={setDock} className="s-dock" />
      <nav className="s-tabs" aria-label="Pages">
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
