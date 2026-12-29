import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { reducedMotion } from '../motion'
import { About } from './About'
import { canvasBox, Lanes, patternsAt, type Scene } from './drawing'
import { Dates } from './Dates'
import { Labels } from './Labels'
import { Lines, useLinePull, type LinePull } from './Lines'
import { stretchOf, useLive } from './live'
import type { Offer } from './offers'
import { still } from '../calendar/Answers'
import { Look } from './Look'
import { bodyOf, lineDown, padOf, patternPlaces, roomyRows, scaleOf } from './places'
import { dateAt, isRow, type RowId } from './rows'
import { BEGINS, type Patterns } from './usePatterns'

/** What every part of the page needs to know about where things stand. */
export interface View extends Omit<Scene, 'table'> {
  stage: Stage
  it: Patterns
  /** The width of a day. */
  w: number
  /** The day under a place on the screen, in units of the stage. null beside the days. */
  dayAt: (x: number) => string | null
}

/** All rows over the same days. A line across one of them lights up the days that fit, in every row at once. */
export function PatternsWorld({ stage, it, hour, links }: { stage: Stage; it: Patterns; hour: number; links: Links }) {
  const { live, table, begun, store } = it
  const asking = useLive(live, (s) => s.tryout ?? s.q)
  const span = useLive(live, (s) => s.span)
  const back = useLive(live, (s) => s.back)
  const order = useLive(live, (s) => s.order)
  const near = useLive(live, (s) => s.near)
  /** At rest one row stands out, with its line ready to be pulled. */
  const way = useLive(live, (s) => !s.q.rules.length && !s.tryout) ? it.way : null
  const lead = way ? (way.q.rules[0].row as RowId) : null
  /** Rows with a line in them get more room, once the hand has let go of it. */
  const roomy = useLive(live, (s) => (s.hand ? null : s.q.rules))
  const settled = useRef(roomy ?? [])
  /** The offered row keeps its room while its line is in the hand. */
  const led = useRef(lead)
  if (roomy) [settled.current, led.current] = [roomy, lead]
  const wideRow = led.current
  const lined = settled.current
  // A row that was put away is there for as long as it is asked about.
  const look = useMemo(() => it.lookAt(asking), [it, asking])
  const ids = useMemo(() => (order ? look.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)) : look), [look, order])
  const { from, n } = stretchOf(table, span, back)
  const count = look.length
  const places = useMemo(() => patternPlaces(stage, roomyRows(ids, lined, wideRow)), [stage, ids, lined, wideRow])
  const scales = useMemo(() => new Map(look.map((id) => [id, scaleOf(id, table.rows.get(id)!, from, n)])), [look, table, from, n])
  const on = asking.rules.length > 0
  const answer = on ? it.answerTo(table, asking, { from, n }, look) : null
  const view = useMemo<View>(() => {
    const w = places.wide / n
    return {
      stage, it, places, from, n, answer, w, after: asking.after && on, asked: new Set(asking.rules.map((r) => r.row)), rows: ids.map((id, i) => ({ id, scale: scales.get(id)!, lane: places.lanes[i] })), near, lead,
      out: asking.rules.flatMap((r) => { const scale = isRow(r.row) && !(r.row === 'sky' && r.from === r.to) ? scales.get(r.row) : null; return scale ? [{ id: r.row as RowId, from: r.from === null ? null : lineDown(r.row as RowId, scale, 'from', r.from), to: r.to === null ? null : lineDown(r.row as RowId, scale, 'to', r.to) }] : [] }),
      dayAt: (x) => { const c = Math.floor((x - places.lane) / w); return c < 0 || c >= n || from + c < 0 ? null : dateAt(table, from + c) },
    }
  }, [stage, it, places, from, n, answer, asking, on, ids, scales, table, near, lead])

  const canvas = useRef<HTMLCanvasElement>(null)
  const lanes = useRef<Lanes | null>(null)
  const names = useRef<HTMLDivElement>(null)
  const drawn = begun && count > 0 && !store.problem
  useLayoutEffect(() => {
    if (!drawn) return
    const made = new Lanes(canvas.current!, patternsAt(hour), reducedMotion())
    made.onPlace = (id, y) => {
      const el = names.current?.querySelector<HTMLElement>(`[data-row="${id}"]`)
      if (el) el.style.transform = `translateY(${(y - 20).toFixed(1)}px)`
    }
    lanes.current = made
    return () => made.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn])
  useLayoutEffect(() => {
    if (!lanes.current) return
    lanes.current.paint = patternsAt(hour)
    lanes.current.wake()
  }, [hour])
  const box = canvasBox(places)
  useLayoutEffect(() => {
    if (drawn) lanes.current?.resize(box.w, box.h, Math.min(2.5, stage.k * window.devicePixelRatio))
  }, [drawn, stage, box.w, box.h])
  useLayoutEffect(() => {
    if (drawn) lanes.current?.set({ ...view, table })
  }, [drawn, view, table])

  const pull = useLinePull(view)
  /** A row near the hand shows where its line can be taken hold of. */
  const [over, setOver] = useState<string | null>(null)
  const rowAt = (y: number) => ids[places.lanes.findIndex((l) => y >= l.top && y < l.top + l.high)] ?? null
  if (store.problem) return null
  if (!drawn) return <NotYet stage={stage} it={it} links={links} />
  return (
    <div
      className="fill pat" data-scroll onWheel={(e) => wheel(e, it)}
      // Here and not on the days themselves, so that crossing a line doesn't let go of the day.
      onPointerMove={(e) => {
        const [x, y] = [e.clientX / stage.k, e.clientY / stage.k]
        const beside = y < places.top || !!(e.target as Element).closest('.bubble, .drop, .pat-day')
        setOver(beside || x < places.lane - 16 ? null : rowAt(y))
        // Only when you move: what comes up under your hand changes nothing.
        if (e.movementX || e.movementY) live.set({ hovered: beside ? null : view.dayAt(x) })
      }}
      onPointerLeave={() => { setOver(null); live.set({ hovered: null }) }}
    >
      <canvas ref={canvas} className="pat-canvas" aria-hidden="true" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
      <div
        className="pat-lanes" data-row={over ?? undefined} style={{ left: places.lane, top: places.top, width: places.wide, height: places.base - places.top }}
        onPointerDown={(e) => { const id = rowAt(e.clientY / stage.k); if (id) pull(e, id) }}
        onClick={(e) => {
          if (live.closing) return
          const [date, id] = [view.dayAt(e.clientX / stage.k), rowAt(e.clientY / stage.k)]
          const c = date ? Math.floor((e.clientX / stage.k - places.lane) / view.w) : 0
          // A sign is a question by itself: all days like this one.
          const sign = id === 'sky' && date ? table.rows.get('sky')!.values[from + c] : NaN
          if (!Number.isNaN(sign)) it.toggle('sky', sign)
          else if (date) it.pin(date)
        }}
      />
      <div ref={names}><Labels view={view} /></div>
      {way && <Invite view={view} way={way} pull={pull} />}
      <Lines view={view} over={over} pull={pull} />
      <Dates view={view} />
      <Look view={view} links={links} />
      <Hand view={view} />
      <About view={view} />
    </div>
  )
}

let rest = 0
/** Earlier and later days, like along the bars of the other pages. */
function wheel(e: React.WheelEvent, it: Patterns) {
  rest += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  const by = Math.trunc(rest / 26)
  if (!by) return
  rest -= by * 26
  it.live.set({ hovered: null })
  it.setBack((b) => b - by)
}

/** What the line in your hand is at, beside the hand. */
function Hand({ view: { it, stage } }: { view: View }) {
  const hand = useLive(it.live, (s) => s.hand)
  if (!hand) return null
  const left = hand.x > stage.w - 260
  return <div className="in-hand" style={{ transform: `translate(${(left ? hand.x - 18 : hand.x + 18).toFixed(0)}px, ${Math.max(70, hand.y - 58).toFixed(0)}px)${left ? ' translateX(-100%)' : ''}` }}><b>{hand.big}</b><span>{hand.small}</span></div>
}

/** The line of the first question, already lying on its row. Pull it, or click it and it draws itself. */
function Invite({ view: { it, rows, places }, way, pull }: { view: View; way: Offer; pull: LinePull }) {
  const { row, from } = way.q.rules[0]
  const at = rows.find((r) => r.id === row)
  if (!at || from === null) return null
  const y = at.lane.top + padOf(at.lane.high) + lineDown(at.id, at.scale, 'from', from) * bodyOf(at.lane.high)
  return (
    <button type="button" className="pat-invite" style={{ left: places.lane, width: places.wide, top: y }} {...still} aria-label={`${way.name}. Draw this line`} onPointerDown={(e) => pull(e, at.id, 'from')} onClick={() => it.play(way)}>
      <span>Pull this line. {way.name}: {way.lit}</span>
    </button>
  )
}

const FIRST: [name: string, drawn: 'hang' | 'bars' | 'discs', at: (c: number) => number][] = [
  ['Sleep', 'hang', (c) => 0.5 + 0.42 * Math.sin(c * 1.9 + 0.6)], ['Steps', 'bars', (c) => 0.55 + 0.36 * Math.sin(c * 2.3)], ['Gym', 'discs', (c) => (c % 3 === 1 || c % 7 === 4 ? 0.5 : 0)], ['Study', 'bars', (c) => (c % 7 > 4 ? 0 : 0.5 + 0.4 * Math.sin(c * 1.3 + 2))],
]
/** Before there are enough days: what will be here in dashes, how far it is, and the way to begin. */
function NotYet({ stage, it, links }: { stage: Stage; it: Patterns; links: Links }) {
  const { free, base } = deskPlaces(stage)
  const { table, today } = it
  const left = BEGINS - table.written
  const [x, y] = [free.left + 4, free.top + 40]
  const [names, wide] = [84, free.right - free.left - 8]
  const [w, tall] = [(wide - names) / 28, Math.min(96, (base - y - 260) / 4)]
  const line = 0.62
  const lit = Array.from({ length: 28 }, (_, c) => c).filter((c) => FIRST[0][2](c) >= line)
  return (
    <div className="fill pat">
      <svg className="pat-soon" style={{ left: x, top: y }} width={wide} height={tall * 4 + 34} aria-hidden="true">
        {lit.map((c) => <rect key={c} className="lit" x={names + c * w + 1.5} y={0} width={w - 3} height={tall * 4 + 4} rx={6} />)}
        {FIRST.map(([name, drawn, at], r) => (
          <g key={name} transform={`translate(0 ${r * tall})`}>
            {r > 0 && <path className="rule" d={`M0 .5H${wide}`} />}
            <text x={0} y={tall / 2 + 5}>{name}</text>
            {Array.from({ length: 28 }, (_, c) => {
              const [v, body, x] = [at(c), tall - 16, names + c * w + 5]
              return !v ? null : drawn === 'discs' ? <circle key={c} cx={names + (c + 0.5) * w} cy={tall / 2} r={6} /> : <rect key={c} x={x} y={drawn === 'hang' ? 8 : 8 + (1 - v) * body} width={w - 10} height={v * body} rx={3} />
            })}
          </g>
        ))}
        <path className="line" d={`M${names - 8} ${8 + line * (tall - 16)}H${wide}`} />
        <text className="says" x={wide} y={tall * 4 + 26} textAnchor="end">A line across one row, and the days that fit light up in all of them.</text>
      </svg>
      <div className="pat-wait" style={{ left: x, top: y + tall * 4 + 58 }}>
        <Empty title={table.written ? `${left === 1 ? 'One more day' : `${left} more days`}, and you can ask` : 'It begins with five days'}>
          Everything you write down in Health, College, Money, Outreach and the Calendar becomes a row here. One line in Daily is enough for a day, also for one that is over.
        </Empty>
        <div className="acts pat-start">
          <button type="button" className="solid" {...still} onClick={() => links.go('health', 'daily')}>Write today down</button>
          <button type="button" className="act" {...still} onClick={() => links.day(today)}>Say how it was</button>
          <span className="pat-five" role="img" aria-label={`${table.written} of ${BEGINS} days`}>{Array.from({ length: BEGINS }, (_, i) => <i key={i} data-there={i < table.written || undefined} />)}</span>
        </div>
      </div>
    </div>
  )
}
