import { minutesNow } from '../data/dates'
import { minutesOf, timeOf } from './workouts'

interface Choice {
  id: string
  name: string
  from: number
  to: number
  at: number
}
/** For when you only know roughly: one click says the part of the day, and an exact time can still be typed. */
export function Roughly({ choices, time, rough, minutes = 0, isToday, onSet }: { choices: readonly Choice[]; time: string; rough: boolean; minutes?: number; isToday: boolean; onSet: (time: string) => void }) {
  const hour = minutesOf(time) / 60
  const over = isToday ? Math.floor((minutesNow() - minutes) / 5) / 12 : Infinity
  return (
    <div className="roughly" role="group" aria-label="Roughly when">
      {choices.map((c) => (
        <button key={c.id} type="button" className="quiet" aria-pressed={rough && hour >= c.from && hour < c.to} disabled={over < c.from} onClick={() => onSet(timeOf(Math.min(over, c.at) * 60))}>{c.name}</button>
      ))}
    </div>
  )
}
