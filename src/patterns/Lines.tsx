import { useCallback, useRef } from 'react'
import { hold } from '../desk/kit'
import { median, type Question } from './ask'
import { bodyOf, lineDown, lineValue, padOf, type Scale } from './places'
import type { View } from './PatternsWorld'
import { rowOf, type RowId } from './rows'
import { days, rangeText, shortDate, valueText } from './say'
import type { Edge, Patterns } from './usePatterns'

/** What the hand says while it holds a line: what it means, and how many days are lit. */
const count = (v: View) => {
  const { live } = v.it
  const a = live.state.q.rules.length ? v.it.answerTo(v.it.table, live.state.q, { from: v.from, n: v.n }, v.it.lookAt(live.state.q)) : null
  return a ? `${days(a.lit)}${live.state.q.after ? ' after one' : ''}` : 'Let go, and it is gone'
}

/**
 * Pulls a line across a row. From below it leaves out what is less, from above what is more: what it passes over goes out, and
 * what lies ahead of it stays lit. Pulled sideways instead, it picks a stretch of days.
 */
export function useLinePull(view: View) {
  const latest = useRef(view)
  latest.current = view
  return useCallback((e: React.PointerEvent, id: RowId, edge?: Edge) => {
    const { it, stage, rows, places } = latest.current
    const { live } = it
    const { scale, lane } = rows.find((r) => r.id === id)!
    const was = live.state.q
    const begun = latest.current.dayAt(e.clientX / stage.k)
    let way: Edge | 'along' | null = edge ?? null
    const does = (p: { x: number; y: number; dx: number; dy: number }, done: boolean) => {
      if (!way) {
        way = Math.abs(p.dx) > Math.abs(p.dy) && begun ? 'along' : p.dy > 0 === scale.hangs ? 'from' : 'to'
        if (way === 'along') document.documentElement.classList.replace('stretching', 'winding')
      }
      const hand = (big: string) => live.set({ hovered: null, hand: { x: p.x, y: p.y, big, small: count(latest.current) } })
      if (way === 'along') {
        const to = latest.current.dayAt(Math.min(places.right - 1, Math.max(places.lane, p.x))) ?? begun!
        it.stretch(begun!, to, done, was)
        hand(begun === to ? shortDate(to, it.today) : `${shortDate(begun! < to ? begun! : to, it.today)} to ${shortDate(begun! < to ? to : begun!, it.today)}`)
      } else {
        const v = lineValue(id, scale, way, (p.y - lane.top - padOf(lane.high)) / bodyOf(lane.high))
        it.edge(id, way, v, done, was)
        const r = live.state.q.rules.find((x) => x.row === id)
        hand(r ? rangeText(id, r.from, r.to, it.table) : 'No line')
      }
    }
    hold(e, stage.k, {
      cursor: 'ns', move: (p) => does(p, false),
      end: (p) => { does(p, true); document.documentElement.classList.remove('winding'); live.set({ hand: null }) },
      cancel: () => { document.documentElement.classList.remove('winding'); live.set({ q: was, hand: null }) },
    })
  }, [])
}
export type LinePull = ReturnType<typeof useLinePull>

/** The arrow keys on a line. Holding one down is one change. */
export function useLineKeys(it: Patterns) {
  /** The question before a key was pressed. */
  const was = useRef<Question | null>(null)
  const keys = (e: React.KeyboardEvent, id: RowId, scale: Scale, edge: Edge, v: number | null) => {
    if (e.ctrlKey || e.metaKey) return
    const { step, big } = rowOf(id)
    const took = () => { e.preventDefault(); e.stopPropagation() }
    if (e.altKey) {
      const by = { ArrowUp: -1, ArrowDown: 1 }[e.key]
      if (!by) return
      took()
      return it.moveTo(id, it.shown.indexOf(id) + by)
    }
    if (e.key === 'Enter' || e.key === ' ') { took(); return it.live.set({ about: { row: id, held: true } }) }
    if ((e.key === 'Delete' || e.key === 'Backspace') && v !== null) { took(); return it.edge(id, edge, null) }
    // Up and down go the way you see it, right and left to more and less.
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: scale.hangs ? -1 : 1, ArrowDown: scale.hangs ? 1 : -1 }[e.key]
    if (!by) return
    took()
    was.current ??= it.live.state.q
    const row = it.table.rows.get(id)!
    const known = Array.from(row.values).filter((x) => x > 0 || (id === 'bed' && !Number.isNaN(x)))
    const next = v === null ? Math.round(median(known) / step) * step : Math.round((v + by * (e.shiftKey ? big : step)) / step) * step
    const [lo, hi] = [rowOf(id).whole ? Math.ceil(scale.lo) : scale.lo, rowOf(id).whole ? Math.floor(scale.hi) : scale.hi]
    it.edge(id, edge, edge === 'from' ? (next <= lo && v !== null ? null : Math.min(next, hi)) : next >= hi && v !== null ? null : Math.max(next, lo), false)
  }
  const commit = () => {
    if (was.current) it.ask(it.live.state.q, was.current)
    was.current = null
  }
  return { keys, commit }
}

/** The lines, and at the edge of every row the place where one begins. */
export function Lines({ view, over, pull }: { view: View; over: string | null; pull: LinePull }) {
  const { it, rows, places, answer } = view
  const q = it.live.state.tryout ?? it.live.state.q
  const { keys, commit } = useLineKeys(it)
  return (
    <>
      {rows.map(({ id, scale, lane: { top, high } }) => {
        const def = rowOf(id)
        const r = q.rules.find((x) => x.row === id && !(id === 'sky' && x.from === x.to))
        const edges = (['from', 'to'] as const).filter((edge) => r?.[edge] != null)
        const mid = (edge: Edge, v: number) => top + padOf(high) + lineDown(id, scale, edge, v) * bodyOf(high)
        const grip = (edge: Edge, v: number | null) => (
          <span
            className="pat-grip" role="slider" tabIndex={0} data-arrows data-edge={edge} aria-orientation="vertical" aria-label={`${def.name}, ${edge === 'from' ? 'at least' : 'at most'}`}
            aria-valuemin={Math.round(scale.lo)} aria-valuemax={Math.round(scale.hi)} aria-valuenow={v ?? Math.round(scale.lo)} aria-valuetext={v === null ? 'No line. The arrow keys draw one' : `${rangeText(id, r!.from, r!.to, it.table)}${answer ? `, ${days(answer.lit)}` : ''}`}
            onPointerDown={(e) => { e.stopPropagation(); pull(e, id, edge) }} onKeyDown={(e) => keys(e, id, scale, edge, v)} onKeyUp={commit} onBlur={commit}
          ><i /></span>
        )
        return (
          <div key={id} className="pat-row" data-over={over === id || undefined}>
            {(edges.length ? edges : (['from'] as const)).map((edge) => {
              const v = r?.[edge] ?? null
              const y = v === null ? (scale.hangs ? top + 3 : top + high - 3) : mid(edge, v)
              return (
                <div key={edge} className="pat-line" data-on={v !== null || undefined} style={{ left: places.lane - 11, width: places.wide + 11, transform: `translateY(${y.toFixed(1)}px)` }} title={v === null ? undefined : valueText(id, v, it.table)}>
                  {v !== null && <i className="pat-hair" onPointerDown={(e) => pull(e, id, edge)} />}
                  {grip(edge, v)}
                </div>
              )
            })}
          </div>
        )
      })}
    </>
  )
}
