import { useEffect, useMemo, useRef, useState } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { addDays, dayText } from '../data/dates'
import { Way } from '../desk/kit'
import type { Links } from '../desk/module'
import { clamp, reducedMotion } from '../motion'
import { dayIn } from '../patterns/arrange'
import { Day } from '../patterns/Day'
import { useLive } from '../patterns/live'
import { Ask, Asked } from '../patterns/PatternsPanel'
import { dateAt } from '../patterns/rows'
import { days } from '../patterns/say'
import { Edges, PileWords, Reading, Scale, Squares, Things, useSeen, useSorting } from '../patterns/Squares'
import type { Patterns } from '../patterns/usePatterns'
import { Crest } from './Crest'
import { Dock } from './Dock'
import { Sheet } from './Sheet'
import { follow, pageWidth } from './touch'
import { narrowPlot } from './weeks'
import './patterns-small.css'

/**
 * Patterns in a narrow window: the same squares, as many weeks as fit, and the ones before with a tap. The answer is about all of
 * them, and in piles all of them are there. A finger that slides over the squares reads one day after the other.
 */
export function SmallPatterns({ world }: { world: World }) {
  const { patterns: it, links } = world
  const { live } = it
  const pinned = useLive(live, (s) => s.pinned)
  return (
    <div className="s-page headline desk-words s-pat">
      <Crest><Asked it={it} links={links} /></Crest>
      <Plot it={it} />
      {it.begun && <Dock><div className="of-patterns headline desk-words s-pat-dock"><Ask it={it} /></div></Dock>}
      {pinned && <OneDay it={it} date={pinned} links={links} />}
    </div>
  )
}

function Plot({ it }: { it: Patterns }) {
  const { live, table } = it
  const seen = useSeen(it)
  const { weeks, id, answer } = seen
  /** So many weeks before the newest ones. */
  const [ago, setAgo] = useState(0)
  const wide = pageWidth() - 32
  const { plot, most, height } = useMemo(() => narrowPlot(wide, window.innerHeight, weeks, ago), [wide, weeks, ago])
  const sorting = useSorting(seen, plot)
  const root = useRef<HTMLDivElement>(null)
  /** The piles are taller than the weeks. All of them should be in sight, with the button that brings them back. */
  const foot = useRef<HTMLDivElement>(null)
  const sorted = !!sorting
  useEffect(() => { if (sorted) foot.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }) }, [sorted])
  const dayAt = (e: { x: number; y: number }) => {
    const box = root.current!.getBoundingClientRect()
    const [x, y] = [e.x - box.left, e.y - box.top]
    if (sorting) {
      const { pitch, at } = sorting.laid
      for (const [i, [a, b]] of at) if (x >= plot.piles.x + a && x < plot.piles.x + a + pitch && y >= plot.piles.y + b && y < plot.piles.y + b + pitch) return dateAt(table, i)
      return null
    }
    const col = Math.floor((x - plot.x) / plot.pitch)
    const i = col < 0 || col >= plot.cols ? null : dayIn(weeks, col + plot.shift, Math.floor((y - plot.y) / plot.pitch))
    return i === null || i < 0 || i >= table.n ? null : dateAt(table, i)
  }
  const read = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    live.set({ hovered: dayAt({ x: e.clientX, y: e.clientY }) })
    follow(e, {
      move: (m) => live.set({ hovered: dayAt(m) ?? live.state.hovered }),
      end: (m, moved, off) => { live.set({ hovered: null }); const d = !moved && !off && dayAt(m); if (d) it.pin(d) },
    }, 8)
  }
  const go = (by: number) => { live.set({ hovered: null }); setAgo(clamp(ago + by * (plot.cols - 2), 0, most)) }
  return (
    <>
      {id ? <Things seen={seen} className="s-slide" /> : <p className="s-note">Every day you write something down fills a square here.</p>}
      <div ref={root} className="pat s-pat-plot" data-own data-sorted={!!sorting || undefined} style={{ height: sorting ? height.piles : height.weeks }}>
        {!sorting && most > 0 && (
          <span className="s-pat-years">
            <button type="button" className="s-way" aria-label="Earlier weeks" disabled={ago >= most} {...still} onClick={() => go(1)}><Way back /></button>
            <button type="button" className="s-way" aria-label="Later weeks" disabled={ago <= 0} {...still} onClick={() => go(-1)}><Way /></button>
          </span>
        )}
        <Edges seen={seen} plot={plot} />
        <div className="pat-field" onPointerDown={read} onPointerMove={(e) => { if (e.pointerType === 'mouse' && !e.buttons) live.set({ hovered: dayAt({ x: e.clientX, y: e.clientY }) }) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !e.buttons) live.set({ hovered: null }) }}>
          <i className="pat-ground-of" style={{ left: plot.x, top: plot.y, width: plot.cols * plot.pitch, height: plot.pitch * 7 }} />
          <Squares seen={seen} plot={plot} sorting={sorting} />
        </div>
        {sorting && <PileWords seen={seen} plot={plot} sorting={sorting} />}
        <Reading seen={seen} plot={plot} sorting={sorting} width={wide} />
      </div>
      {id && (
        <div ref={foot} className="s-pat-foot">
          <button type="button" className="solid pat-sort" aria-pressed={!!sorting} {...still} onClick={() => it.sort()}>{sorting ? 'Weeks' : 'Sort'}</button>
          <Scale seen={seen} wide={wide - 122} k={1} />
        </div>
      )}
      {sorting && sorting.out > 0 && <p className="s-note">{days(sorting.out)} left out, with nothing written about {answer ? 'it' : 'one of the two'}.</p>}
    </>
  )
}

/** One day with everything of it, and the ways to it on the other pages. */
function OneDay({ it, date, links }: { it: Patterns; date: string; links: Links }) {
  const { table, live, today } = it
  const { answer, over } = useSeen(it)
  return (
    <Sheet label={dayText(date, today)} onClose={() => live.set({ pinned: null })}>
      <div className="of-patterns pat s-pat-day">
        <button type="button" className="s-way" aria-label="The day before" disabled={date <= table.start} onClick={() => it.look(addDays(date, -1))}><Way back /></button>
        <button type="button" className="s-way" aria-label="The next day" disabled={date >= today} onClick={() => it.look(addDays(date, 1))}><Way /></button>
        <Day it={it} date={date} answer={answer} from={over.from} links={links} />
      </div>
    </Sheet>
  )
}
