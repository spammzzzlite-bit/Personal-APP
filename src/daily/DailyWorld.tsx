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
      <div className={`switch small bars-switch${habits.weeks ? '' : ' on-field'}`} role="group" aria-label="What the bars show" style={{ left: 36, top: Math.min(top, base) - 60 }}>
        <Thumb at={habits.show} />
        {shows.map((s) => <button key={s.id} type="button" aria-pressed={habits.show === s.id} {...still} onClick={() => habits.setShow(s.id)}>{s.name}</button>)}
      </div>
    </div>
  )
}
