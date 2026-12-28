import { useMemo, useRef } from 'react'
import { hold } from '../desk/kit'
import { clamp } from '../motion'
import { NOTHING, type Answer, type Question } from './ask'
import { useLive } from './live'
import { LABEL } from './places'
import type { View } from './PatternsWorld'
import { rowOf, type RowId, type Table } from './rows'
import { join, rangeText, typicalText } from './say'

/** What stands under the name of a row: what is asked of it, or what is typical of the lit days and the others, or of all of them. */
export function wordsOn(id: RowId, q: Question, answer: Answer | null, all: Answer, table: Table) {
  const own = q.rules.filter((r) => r.row === id)
  const typical = all.rows.get(id)!.lit
  if (own.length) return <b>{join(own.map((r) => rangeText(id, r.from, r.to, table)))}</b>
  const c = answer?.rows.get(id)
  // With nothing lit there is nothing to hold against the others.
  if (c && answer!.lit) return c.few ? 'too few days to say' : <><b>{typicalText(id, c.lit, table)}</b>, others {typicalText(id, c.others, table)}</>
  return Number.isNaN(typical.typical) ? 'nothing in these days' : rowOf(id).often ? `${typicalText(id, typical, table)} days` : `typically ${typicalText(id, typical, table)}`
}

/** The names of the rows, and under each what is typical: of all days, or of the lit ones and the others. Pull a name to another place. */
export function Labels({ view }: { view: View }) {
  const { it, stage, places, rows, answer, from, n } = view
  const { live, table } = it
  const near = useLive(live, (s) => s.near)
  const about = useLive(live, (s) => s.about?.row ?? null)
  const q = useLive(live, (s) => s.tryout ?? s.q)
  const look = useMemo(() => it.lookAt(q), [it, q])
  const all = it.answerTo(table, NOTHING, { from, n }, look)
  const wait = useRef(0)

  const grab = (e: React.PointerEvent, id: RowId) => {
    clearTimeout(wait.current)
    const ids = rows.map((r) => r.id)
    let next = ids
    hold(e, stage.k, {
      move: (p) => {
        const to = clamp(places.lanes.findIndex((l) => p.y < l.top + l.high) + (p.y > places.base ? ids.length : 0), 0, ids.length - 1)
        const rest = ids.filter((x) => x !== id)
        rest.splice(to, 0, id)
        next = rest
        live.set({ order: next, about: null, hand: { x: p.x, y: p.y, big: rowOf(id).name, small: to === ids.indexOf(id) ? 'Where it was' : `Row ${to + 1} of ${ids.length}` } })
      },
      end: () => {
        const own = next.filter((x) => it.shown.includes(x))
        it.moveTo(id, own.indexOf(id))
        live.set({ order: null, hand: null })
      },
      cancel: () => live.set({ order: null, hand: null }),
    })
  }
  return (
    <>
      {rows.map(({ id, lane }) => {
        const { name, area } = rowOf(id)
        return (
          <div
            key={id} className={`pat-label of-${area}`} data-row={id} data-near={near === id || about === id || undefined} style={{ left: places.left - 10, width: LABEL + 16 }}
            // Where it stands follows the rows on the canvas, so that both move as one.
            ref={(el) => { if (el && !el.style.transform) el.style.transform = `translateY(${lane.top + lane.high / 2 - 20}px)` }}
          >
            <button
              type="button" className="pat-name" tabIndex={-1} aria-label={`About ${name}`}
              onPointerEnter={() => { clearTimeout(wait.current); if (!live.state.about?.held) wait.current = window.setTimeout(() => live.set({ about: { row: id, held: false } }), 280) }}
              onPointerLeave={() => { clearTimeout(wait.current); if (!live.state.about?.held) live.set({ about: null }) }}
              onPointerDown={(e) => grab(e, id)} onClick={() => { clearTimeout(wait.current); live.set({ about: live.state.about?.held && live.state.about.row === id ? null : { row: id, held: true } }) }}
            >
              <span>{name}</span>
              <small>{wordsOn(id, q, answer, all, table)}</small>
            </button>
          </div>
        )
      })}
    </>
  )
}
