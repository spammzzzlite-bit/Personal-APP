import './daily.css'
import { still } from '../calendar/Answers'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { Thumb } from '../Thumb'
import { OneLine } from './OneLine'
import { shows, type Habits } from './useHabits'
import { Weeks } from './Weeks'

/** Daily: the day as one line through your night, your weight, your water and your steps. Or the last four weeks of all of it. */
export function DailyWorld({ stage, habits, hour }: { stage: Stage; habits: Habits; hour: number }) {
  if (habits.store.problem) return null
  const { base, top } = deskPlaces(stage)
  return (
    <div className="fill on-desk">
      <div className="fill one-line" data-away={habits.weeks || undefined} inert={habits.weeks}><OneLine stage={stage} habits={habits} hour={hour} /></div>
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
