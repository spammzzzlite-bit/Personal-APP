import { useMemo, useRef } from 'react'
import { still } from '../calendar/Answers'
import { Bubble } from '../calendar/Bubble'
import { hold, Way } from '../desk/kit'
import type { Links } from '../desk/module'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { dayIn } from './arrange'
import { Day } from './Day'
import { Dots, useDots } from './Dots'
import { useLive } from './live'
import { patternPlaces } from './places'
import { dateAt } from './rows'
import { days, shortDate } from './say'
import { Edges, PileWords, Reading, Scale, Squares, Things, useSeen, useSorting } from './Squares'
import type { Patterns } from './usePatterns'

/** A square for every day, in the weeks of a year. They show one thing at a time, and with S they leave their weeks and stand in piles. */
export function PatternsWorld({ stage, it, links }: { stage: Stage; it: Patterns; hour: number; links: Links }) {
  const { live, table, store } = it
  const seen = useSeen(it)
  const { weeks, id, answer, over } = seen
  const { names, plot, foot, dots: room } = useMemo(() => patternPlaces(stage, weeks.cols), [stage, weeks.cols])
  const sorting = useSorting(seen, plot)
  const dots = useDots(seen, room)
  const pinned = useLive(live, (s) => s.pinned)
  const hand = useLive(live, (s) => s.hand)
  const wheel = useRef(0)
  if (store.problem) return null
  /** The day under a place on the page. In the weeks also between two squares, so that the hand can run along them. */
  const dayAt = (x: number, y: number) => {
    const i = dayIn(weeks, Math.floor((x / stage.k - plot.x) / plot.pitch), Math.floor((y / stage.k - plot.y) / plot.pitch))
    return i === null || i < 0 || i >= table.n ? null : dateAt(table, i)
  }
  const under = (e: React.PointerEvent | React.MouseEvent) => (sorting ? (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day ?? null : dayAt(e.clientX, e.clientY))
  const take = (e: React.PointerEvent) => {
    const first = sorting ? null : dayAt(e.clientX, e.clientY)
    if (!first) return
    const was = live.state.q
    let to = first
    const far = (x: number, y: number) => dayAt(clamp(x, plot.x + 1, plot.x + plot.cols * plot.pitch - 1) * stage.k, clamp(y, plot.y + 1, plot.y + plot.pitch * 7 - 1) * stage.k)
    hold(e, stage.k, {
      cursor: 'grab',
      move: ({ x, y }) => {
        to = far(x, y) ?? to
        const [a, b] = first < to ? [first, to] : [to, first]
        it.stretch(a, b, false, was)
        live.set({ hovered: null, hand: { x, y, big: a === b ? shortDate(a, it.today) : `${shortDate(a, it.today)} to ${shortDate(b, it.today)}`, small: days(Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1) } })
      },
      end: () => { live.set({ hand: null }); it.stretch(first, to, true, was) },
      cancel: () => live.set({ hand: null, q: was }),
    })
  }
  // The line of the dots is the scale as well. It isn't there twice.
  const beside = sorting ? null : dots
  return (
    <div className="fill pat" data-sorted={!!sorting || undefined}>
      {id ? <div className="pat-line" style={{ top: names }}><Things seen={seen} /></div> : <p className="pat-line pat-first" style={{ top: names }}>Every day you write something down in Health, College, Money, Outreach or the Calendar fills a square here.</p>}
      <Edges seen={seen} plot={plot} />
      <div
        className="pat-field" data-scroll
        onPointerMove={(e) => { if (e.movementX || e.movementY) live.set({ hovered: under(e), among: false }) }} onPointerLeave={() => live.set({ hovered: null })} onPointerDown={take}
        onClick={(e) => { const d = under(e); if (d) it.pin(d) }}
        onWheel={(e) => { wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; const by = Math.trunc(wheel.current / 40); if (by) { wheel.current -= by * 40; it.setBack(-by) } }}
      >
        <i className="pat-ground-of" style={{ left: plot.x, top: plot.y, width: plot.cols * plot.pitch, height: plot.pitch * 7 }} />
        <Squares seen={seen} plot={plot} sorting={sorting} />
      </div>
      {dots && <Dots seen={seen} room={room!} dots={dots} wide={stage.w} k={stage.k} />}
      {beside && <div className="pat-axis" style={{ left: room!.x, top: room!.y + room!.h + 4 }}><Scale seen={seen} wide={room!.w} k={stage.k} along={beside} /></div>}
      {sorting && <PileWords seen={seen} plot={plot} sorting={sorting} />}
      <Reading seen={seen} plot={plot} sorting={sorting} width={stage.w} />
      <div className="pat-foot" style={{ right: sorting ? 36 : stage.w - plot.x - plot.cols * plot.pitch, transform: `translateY(${(sorting ? foot.piles : foot.weeks).toFixed(1)}px)` }}>
        {id && <button type="button" className="solid pat-sort" aria-pressed={!!sorting} {...still} onClick={() => it.sort()}>{sorting ? 'Back into weeks' : 'Sort'}<kbd>S</kbd></button>}
        {(weeks.before > 0 || weeks.after > 0) && !sorting && (
          <span className="pat-years">
            <button type="button" className="round-button" aria-label="Earlier" disabled={!weeks.before} {...still} onClick={() => it.setBack(13)}><Way back /></button>
            <button type="button" className="round-button" aria-label="Later" disabled={!weeks.after} {...still} onClick={() => it.setBack(-13)}><Way /></button>
          </span>
        )}
        <p>{sorting ? sorting.out > 0 && `${days(sorting.out)} left out, with nothing written about ${answer ? 'it' : 'one of the two'}.` : beside?.missing}</p>
        {!beside && id && id !== 'sky' && <span className="pat-end">{id === 'bed' ? 'earlier' : 'less'}</span>}
        {!beside && <Scale seen={seen} wide={360} k={stage.k} />}
        {!beside && id && id !== 'sky' && <span className="pat-end">{id === 'bed' ? 'later' : 'more'}</span>}
      </div>
      {hand?.big && <div className="in-hand" style={{ transform: `translate(${(hand.x > stage.w - 260 ? hand.x - 18 : hand.x + 18).toFixed(0)}px, ${(hand.y - 58).toFixed(0)}px)${hand.x > stage.w - 260 ? ' translateX(-100%)' : ''}` }}><b>{hand.big}</b><span>{hand.small}</span></div>}
      {pinned && <Bubble key={`${sorting ? 's' : 'w'}`} stage={stage} subject={pinned} selector={`.pat-sq[data-day="${pinned}"], .pat-dots:not([data-gone]) [data-day="${pinned}"]`} label="This day" onAway={(at) => { if (!at.closest('.pat-field, .pat-dots')) live.set({ pinned: null }) }}><Day it={it} date={pinned} answer={answer} from={over.from} links={links} /></Bubble>}
    </div>
  )
}
