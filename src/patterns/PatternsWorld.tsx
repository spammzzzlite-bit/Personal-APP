import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Empty } from '../desk/kit'
import type { Links } from '../desk/module'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { reducedMotion } from '../motion'
import { About } from './About'
import { canvasBox, Lanes, patternsAt, type Scene } from './drawing'
import { Dates } from './Dates'
import { Labels } from './Labels'
import { Lines, useLinePull } from './Lines'
import { stretchOf, useLive } from './live'
import { Look } from './Look'
import { lineDown, patternPlaces, scaleOf } from './places'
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
  /** Rows with a line in them get more room, once the hand has let go of it. */
  const roomy = useLive(live, (s) => (s.hand ? null : s.q.rules))
  const settled = useRef(roomy ?? [])
  if (roomy) settled.current = roomy
  const lined = settled.current
  // A row that was put away is there for as long as it is asked about.
  const look = useMemo(() => it.lookAt(asking), [it, asking])
  const ids = useMemo(() => (order ? look.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)) : look), [look, order])
  const { from, n } = stretchOf(table, span, back)
  const count = look.length
  const places = useMemo(() => patternPlaces(stage, ids.map((id) => lined.some((r) => r.row === id && !(id === 'sky' && r.from === r.to)))), [stage, ids, lined])
  const scales = useMemo(() => new Map(look.map((id) => [id, scaleOf(id, table.rows.get(id)!, from, n)])), [look, table, from, n])
  const on = asking.rules.length > 0
  const answer = on ? it.answerTo(table, asking, { from, n }, look) : null
  const view = useMemo<View>(() => {
    const w = places.wide / n
    return {
      stage, it, places, from, n, answer, w, after: asking.after && on, asked: new Set(asking.rules.map((r) => r.row)), rows: ids.map((id, i) => ({ id, scale: scales.get(id)!, lane: places.lanes[i] })), near,
      out: asking.rules.flatMap((r) => { const scale = isRow(r.row) && !(r.row === 'sky' && r.from === r.to) ? scales.get(r.row) : null; return scale ? [{ id: r.row as RowId, from: r.from === null ? null : lineDown(r.row as RowId, scale, 'from', r.from), to: r.to === null ? null : lineDown(r.row as RowId, scale, 'to', r.to) }] : [] }),
      dayAt: (x) => { const c = Math.floor((x - places.lane) / w); return c < 0 || c >= n || from + c < 0 ? null : dateAt(table, from + c) },
    }
  }, [stage, it, places, from, n, answer, asking, on, ids, scales, table, near])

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
  if (!drawn) return <NotYet stage={stage} it={it} />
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

/** Before there are enough days: what will be here, and from when on. */
function NotYet({ stage, it }: { stage: Stage; it: Patterns }) {
  const { free, base } = deskPlaces(stage)
  const { table } = it
  const left = BEGINS - table.written
  return (
    <div className="fill pat">
      <div className="pat-wait" style={{ left: free.left + 4, top: free.top + 88 }}>
        <Empty title="Your days, side by side">
          Everything you write down in Health, College, Money, Outreach and the Calendar becomes a row here, all over the same days. Then you pull a line across one of them, like sleep over 7 hours, and see what those days had in common.
          {' '}{table.written ? `It begins with ${BEGINS} days. ${table.written === 1 ? 'One is' : `${table.written} are`} written down, so ${left === 1 ? 'one more is' : `${left} more are`} needed.` : `It begins once you have written something down on ${BEGINS} days.`}
        </Empty>
      </div>
      <div className="pat-first" style={{ left: free.left + 4, right: stage.w - free.right, top: base, '--tall': `${base - free.top - 330}px` } as CSSProperties}>
        {Array.from({ length: BEGINS }, (_, i) => <i key={i} data-there={i < table.written || undefined} />)}
      </div>
    </div>
  )
}
