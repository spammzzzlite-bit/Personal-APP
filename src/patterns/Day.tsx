import { SkyIcon, skies } from '../calendar/skies'
import { dayText } from '../data/dates'
import type { Links } from '../desk/module'
import { FITS, UNKNOWN, type Answer } from './ask'
import { dayNumber, rowOf, type RowId, type Table } from './rows'
import { dayValue } from './say'
import type { Patterns } from './usePatterns'

/** Where a day can be opened. Only places that have something of it, and the Calendar, which has every day. */
export function waysOf(t: Table, i: number, links: Links, date: string): { name: string; go: () => void }[] {
  const has = (id: RowId) => (t.rows.get(id)?.values[i] ?? 0) > 0
  return [
    { name: 'Calendar', on: true, go: () => links.day(date) },
    { name: 'Gym', on: has('gym'), go: () => links.health('gym', date) },
    { name: 'Food', on: has('calories'), go: () => links.health('food', date) },
    { name: 'Daily', on: has('sleep') || has('weight') || has('water') || has('steps') || has('taken'), go: () => links.health('daily', date) },
    { name: 'Money', on: has('spent'), go: () => links.money(date) },
  ].filter((x) => x.on)
}

/** Everything of one day, whether it is one of the lit ones, and the ways to it on the other pages. A click on a thing shows it in the squares. */
export function Day({ it, date, answer, from, links }: { it: Patterns; date: string; answer: Answer | null; from: number; links: Links }) {
  const { table, today, shown } = it
  const i = dayNumber(date) - dayNumber(table.start)
  const note = table.notes.get(date)
  const sky = note && skies.find((s) => s.id === note.sky)
  const list = shown.map((id) => ({ id, text: dayValue(table, id, i) })).filter((r) => r.text !== '–' && r.id !== 'sky')
  const state = answer?.state[i - from]
  return (
    <div className="box pat-day">
      <h2>{date === today ? 'Today' : dayText(date, today)}</h2>
      {sky && <p className="pat-sky"><SkyIcon sky={sky.id} size={20} /><span><b>{sky.name}</b>{note.text && <>. {note.text}</>}</span></p>}
      {(answer || i >= table.over) && <p>{i >= table.over ? 'It isn’t over yet, so it isn’t counted.' : state === FITS ? 'One of those days.' : state === UNKNOWN ? 'Left out: what you ask about isn’t written down.' : 'One of the others.'}</p>}
      {list.length > 0 ? <dl>{list.map((r) => <div key={r.id}><dt><button type="button" onClick={() => it.show(r.id)}>{rowOf(r.id).name}</button></dt><dd>{r.text}</dd></div>)}</dl> : !sky && <p>Nothing written down.</p>}
      <div className="acts">{waysOf(table, i, links, date).map((o) => <button key={o.name} type="button" className="act" onClick={o.go}>{o.name}</button>)}</div>
    </div>
  )
}
