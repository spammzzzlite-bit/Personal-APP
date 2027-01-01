import { useMemo } from 'react'
import './daily.css'
import { still } from '../calendar/Answers'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { Thumb } from '../Thumb'
import { Console } from './Console'
import { consolePlaces } from './places'
import { shows, type Habits } from './useHabits'
import { Weeks } from './Weeks'

/** Daily: a console for your night, your weight, your water, your steps and what you take. Or the last four weeks of all of it. */
export function DailyWorld({ stage, habits }: { stage: Stage; habits: Habits }) {
  const { base, top } = deskPlaces(stage)
  const pills = new Set([...habits.list.map((s) => s.id), ...(habits.dosesBy.get(habits.day)?.keys() ?? [])]).size
  const places = useMemo(() => ({ ...consolePlaces(stage, pills), w: stage.w, h: stage.h }), [stage, pills])
  if (habits.store.problem) return null
  return (
    <div className="fill on-desk">
      <div className="fill the-console" data-away={habits.weeks || undefined} inert={habits.weeks}><Console habits={habits} places={places} k={stage.k} /></div>
      {habits.weeks && <Weeks stage={stage} habits={habits} />}
      <div className="bars-of" style={{ left: 36, top: Math.min(top, base) - 45 }}>
        <span aria-hidden="true">4 weeks of</span>
        <div className="switch small" role="group" aria-label="What the bars show">
          <Thumb at={habits.weeks ? 'all' : habits.show} />
          {shows.map((s) => <button key={s.id} type="button" aria-pressed={!habits.weeks && habits.show === s.id} {...still} onClick={() => { habits.setShow(s.id); habits.setWeeks(false) }}>{s.name}</button>)}
          <button type="button" aria-pressed={habits.weeks} aria-label="All of it, over 4 weeks" {...still} onClick={() => habits.setWeeks(true)}>All</button>
        </div>
      </div>
    </div>
  )
}
