import { useState } from 'react'
import { still } from '../calendar/Answers'
import type { Dose } from '../data/format'
import { amountText } from '../supplements/kinds'
import { Editor, Pill } from './Pill'
import { HEADING, type Box } from './places'
import type { Habits } from './useHabits'

/** What you take, as a strip you press it out of. A press on an empty one puts it back. The list is your own, and nothing is ever suggested. */
export function PillStrip({ habits, place, taken }: { habits: Habits; /** Without one it stands in the page, as on a phone. */ place?: Box; taken?: Map<string, Dose[]> }) {
  const { list, day, on } = habits
  const live = day === on
  const small = !place
  const [changing, setChanging] = useState(false)
  // What is off your list now, but was taken that day.
  const gone = [...(taken?.entries() ?? [])].filter(([id]) => !list.some((s) => s.id === id)).map(([id, d]) => ({ ...d[0], id }))
  const all = [...list.map((s) => ({ ...s, own: true })), ...gone.map((s) => ({ ...s, own: false }))]
  const left = habits.untaken(on).length
  const count = taken?.size ?? 0
  const room = (place?.height ?? 0) - (live ? 72 : 0)
  const columns = small ? Math.min(3, all.length) : all.length > 3 ? 2 : 1
  const rows = Math.ceil(all.length / columns)
  return (
    <section className="strip" aria-label="Supplements" data-small={small || undefined} data-changing={changing || undefined} style={place && { left: place.left, top: place.top - HEADING, width: place.width }}>
      <div className="strip-head">
        <h2>{small ? 'Supplements' : 'Taken'}</h2>
        {all.length > 0 && <b>{`${count} of ${Math.max(count, habits.listed(day))}`}</b>}
        {small && live && left > 1 && !changing && <button type="button" className="pour" data-took-all {...still} onClick={() => habits.tookAll()}>Took all</button>}
      </div>
      {all.length > 0 ? (
        <div className="strip-card" data-tight={(!small && room / rows < 76) || undefined} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, height: small ? undefined : Math.min(room, rows * 98) }}>
          {all.map((s) => {
            const had = !!taken?.has(s.id)
            return (
              <button
                key={s.id} type="button" className="strip-cell pill-take" data-pill={s.id} data-taken={had || undefined} aria-pressed={changing ? undefined : had} disabled={!live || (changing && !s.own)} title={`${s.name}${amountText(s) ? `, ${amountText(s)}` : ''}`}
                aria-label={changing ? `Change ${s.name}` : `${s.name}${amountText(s) ? `, ${amountText(s)}` : ''}${had ? ', taken' : ''}`} {...still}
                onClick={() => { if (!changing) return habits.mark([{ id: s.id, date: on }], !had); setChanging(false); habits.edit(list.find((x) => x.id === s.id)!) }}
              >
                <span className="blister"><svg className="foil" width="34" height="34" viewBox="-17 -17 34 34" aria-hidden="true"><path d="M-12 -4L-5 -6L-3 -13L2 -6L11 -9L6 0L12 7L3 6L-1 13L-5 5L-13 6L-7 0Z" /></svg><Pill drawing={s.drawing} tint={s.tint} /></span>
                <span className="strip-name">{s.name}</span>
              </button>
            )
          })}
        </div>
      ) : live && <button type="button" className="strip-none" {...still} onClick={() => habits.edit(null)}><i>+</i>What do you take?</button>}
      {live && all.length > 0 && (
        <div className="strip-acts">
          {!small && left > 1 && !changing && <button type="button" className="pour" data-took-all {...still} onClick={() => habits.tookAll()}>Took all</button>}
          <button type="button" className="pour" aria-pressed={changing} {...still} onClick={() => setChanging(!changing)}>{changing ? 'Done' : 'Edit'}</button>
          <button type="button" className="pour add" aria-label="Add to your list" title="Add to your list" {...still} onClick={() => habits.edit(null)}>+</button>
        </div>
      )}
      {live && habits.editing && <Editor habits={habits} />}
    </section>
  )
}
