import { useMemo, useRef } from 'react'
import type { Stage } from '../layout'
import { MARGIN } from '../layout'
import { addDays, dayText, daysBetween, fromKey } from '../data/dates'
import { gymPlaces } from './places'
import { DAYS, type Gym } from './useGym'
import { musclesOf, nameFor, on, toneOf } from './workouts'

export function dayBox(stage: Stage, index: number) {
  const width = (stage.w - 2 * MARGIN) / DAYS
  return { left: MARGIN + index * width, width }
}

/** The floor you stand on: one board per day, in the colour your muscles have cooled to since. */
export function Days({ stage, gym }: { stage: Stage; gym: Gym }) {
  const { today, day, back, workouts, draft, pinned, burst } = gym
  const { top, height } = gymPlaces(stage).days
  const end = addDays(today, -back)
  const wheel = useRef(0)
  const list = useMemo(
    () => Array.from({ length: DAYS }, (_, i) => {
      const date = addDays(end, i - DAYS + 1)
      return { date, done: on(workouts, date) }
    }),
    [end, workouts],
  )
  return (
    <div
      className="days"
      style={{ top, height }}
      onPointerLeave={() => gym.setHovered(null)}
      onWheel={(e) => {
        wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        const by = Math.trunc(wheel.current / 26)
        if (!by) return
        wheel.current -= by * 26
        gym.setHovered(null)
        gym.setBack((b) => Math.max(0, b - by))
      }}
    >
      <button type="button" className="shift" style={{ left: 10 }} aria-label="Earlier days" onClick={() => gym.setBack((b) => b + 14)}>
        <Arrow />
      </button>
      {list.map(({ date, done }, i) => {
        // While you look at a day in the past, the colours are the ones it had then.
        const age = daysBetween(date, day)
        const d = fromKey(date)
        const first = i === 0 || d.getDate() === 1
        const names = done.map((w) => nameFor(musclesOf(w))).join(', ')
        return (
          <button
            key={date}
            type="button"
            className={`day ${done.length ? toneOf(age) : ''}`}
            style={dayBox(stage, i)}
            data-done={done.length || undefined}
            data-later={age < 0 || undefined}
            data-here={(draft?.date ?? pinned ?? today) === date || undefined}
            data-burst={burst && burst.workout.date === date ? (burst.key % 2 ? 'a' : 'b') : undefined}
            aria-label={`${dayText(date, today)}${names ? `, ${names}` : ''}`}
            aria-pressed={pinned === date}
            onPointerEnter={() => !draft && gym.setHovered(date)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => gym.choose(date)}
          >
            <span className={first ? 'board wide' : 'board'}>
              {first ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : d.getDate()}
              {done.length > 1 && <span className="more" aria-hidden="true">{done.map((w) => <i key={w.id} />)}</span>}
            </span>
          </button>
        )
      })}
      {back > 0 && (
        <button type="button" className="shift later" style={{ right: 10 }} aria-label="Later days" onClick={() => gym.setBack((b) => Math.max(0, b - 14))}>
          <Arrow />
        </button>
      )}
    </div>
  )
}

const Arrow = () => (
  <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true">
    <path d="M11 3L4 10L11 17" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
