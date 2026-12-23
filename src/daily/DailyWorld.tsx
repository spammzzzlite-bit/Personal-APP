import './daily.css'
import { still } from '../calendar/Answers'
import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { Thumb } from '../Thumb'
import { Glass } from './Glass'
import { Grid } from './Grid'
import { dailyPlaces } from './places'
import { StepsPath } from './Steps'
import { shows, type Habits } from './useHabits'

/** Daily: the glass, the way you walked, and what you take. */
export function DailyWorld({ stage, habits, hour }: { stage: Stage; habits: Habits; hour: number }) {
  if (habits.store.problem) return null
  const { glass, steps, grid } = dailyPlaces(stage)
  const { base, top } = deskPlaces(stage)
  return (
    <div className="fill on-desk">
      <Glass stage={stage} habits={habits} hour={hour} box={glass} />
      <StepsPath stage={stage} habits={habits} hour={hour} box={steps} />
      <Grid habits={habits} box={grid} />
      <div className="switch bars-switch" role="group" aria-label="What the bars show" style={{ left: 48, top: Math.min(top, base) - 66 }}>
        <Thumb at={habits.show} />
        {shows.map((s) => <button key={s.id} type="button" aria-pressed={habits.show === s.id} {...still} onClick={() => habits.setShow(s.id)}>{s.name}</button>)}
      </div>
    </div>
  )
}
