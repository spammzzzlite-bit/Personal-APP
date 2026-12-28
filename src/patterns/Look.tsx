import { useState } from 'react'
import { Choice, still } from '../calendar/Answers'
import { SkyIcon, skies } from '../calendar/skies'
import { dayText, daysBetween } from '../data/dates'
import type { Links } from '../desk/module'
import { Drop } from '../health/Drop'
import { useLive } from './live'
import type { View } from './PatternsWorld'
import { rowOf, type RowId, type Table } from './rows'
import { dayValue } from './say'

/** Where a day can be opened. Only places that have something of it, and the Calendar, which has every day. */
function waysOf(t: Table, i: number, links: Links, date: string): { name: string; go: () => void }[] {
  const has = (id: RowId) => (t.rows.get(id)?.values[i] ?? 0) > 0
  return [
    { name: 'Calendar', on: true, go: () => links.day(date) },
    { name: 'Gym', on: has('gym'), go: () => links.health('gym', date) },
    { name: 'Food', on: has('calories'), go: () => links.health('food', date) },
    { name: 'Daily', on: has('sleep') || has('weight') || has('water') || has('steps') || has('taken'), go: () => links.health('daily', date) },
    { name: 'Money', on: has('spent'), go: () => links.money(date) },
  ].filter((x) => x.on)
}

/** One day through all rows: a thin line with what each row says beside it, and the line you wrote about that day above. */
export function Look({ view, links }: { view: View; links: Links }) {
  const { it, places, from, n, w, rows, answer } = view
  const { live, table, today } = it
  const hovered = useLive(live, (s) => s.hovered)
  const pinned = useLive(live, (s) => s.pinned)
  const busy = useLive(live, (s) => !!s.hand)
  const date = busy ? null : hovered ?? pinned
  const i = date ? daysBetween(table.start, date) : -1
  const c = i - from
  const { away } = it
  const gone = away.filter((id) => !rows.some((r) => r.id === id))
  const strip = { top: places.strip, height: 28 }
  if (!date || c < 0 || c >= n) {
    return (
      <>
        {answer && !busy && (
          <p className="pat-legend" style={{ ...strip, left: places.lane }}>
            <i data-is="lit" />the lit days<i data-is="others" />the others<i data-is="clear" />clearly apart
          </p>
        )}
        {gone.length > 0 && <Gone view={view} gone={gone} />}
      </>
    )
  }
  const x = places.lane + (c + 0.5) * w
  const right = c > n * 0.62
  const note = table.notes.get(date)
  const here = pinned === date
  return (
    <>
      <i className="pat-at" data-pinned={here || undefined} style={{ transform: `translateX(${x.toFixed(1)}px)`, top: places.top - 6, height: places.base - places.top + 6 }} />
      <div className="pat-day" data-right={right || undefined} style={{ ...strip, ...(right ? { right: it.live.state.pinned && here ? view.stage.w - places.right : view.stage.w - x - 1 } : { left: here ? places.lane : x }), maxWidth: places.wide }}>
        <b>{date === today ? 'Today' : dayText(date, today)}</b>
        {note?.text && <span className="pat-text">{note.text}</span>}
        {i >= table.over && !note?.text && <span>isn’t over yet, so it isn’t counted</span>}
        {here && <span className="pat-ways">{waysOf(table, i, links, date).map((o) => <button key={o.name} type="button" className="quiet" {...still} onClick={o.go}>{o.name}</button>)}</span>}
      </div>
      {rows.map(({ id }, k) => {
        const text = dayValue(table, id, i)
        const v = id === 'sky' ? table.rows.get('sky')!.values[i] : 0
        return text !== '–' && (
          <span key={id} className="pat-value" data-right={right || undefined} style={{ top: places.top + (k + 0.5) * places.each - 11, ...(right ? { right: view.stage.w - x + 7 } : { left: x + 7 }) }}>
            {id === 'sky' && v > 0 && <SkyIcon sky={skies[v - 1].id} size={17} />}{text}
          </span>
        )
      })}
    </>
  )
}

/** Rows that were put away, to bring back. */
function Gone({ view: { it, places }, gone }: { view: View; gone: RowId[] }) {
  const [open, setOpen] = useState(false)
  const one = gone.length === 1
  return (
    <div className="pat-gone answer" style={{ left: places.left, top: places.strip, height: 28 }}>
      <button type="button" className="quiet fact-word" aria-expanded={one ? undefined : open} {...still} onClick={() => (one ? it.bringBack(gone[0]) : setOpen(!open))}>{one ? `Bring back ${rowOf(gone[0]).name}` : `${gone.length} rows put away`}</button>
      {open && !one && (
        <Drop label="Rows you put away" onClose={() => setOpen(false)}>
          <div className="choices">{gone.map((id) => <Choice key={id} on={false} onClick={() => it.bringBack(id)}>{rowOf(id).name}</Choice>)}</div>
        </Drop>
      )}
    </div>
  )
}
