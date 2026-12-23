import { useMemo } from 'react'
import type { Stage } from '../layout'
import { daysBetween } from '../data/dates'
import { Figure } from '../art/Figure'
import { Thumb } from '../Thumb'
import type { BarsProps } from './Bars'
import { muscleName } from './muscles'
import { bodyPlaces, deskPlaces, labelSpots } from './places'
import { DAYS } from './useDays'
import { LONGEST, type Gym } from './useGym'
import { aboutTime, agoText, beforeText, durationText, musclesOf, nameFor, on, toneOf, WEEKS } from './workouts'

/** Clicking with the mouse leaves the keyboard where it was, so Enter still logs. */
const keep = (e: React.PointerEvent) => e.preventDefault()

/** The gym: you from the front and from behind, the names of the muscles on both sides, and the days below. You from the front are in home/HealthLayer.tsx. */
export function GymWorld({ stage, gym }: { stage: Stage; gym: Gym }) {
  const { draft, near, day, today, last, times, seen, tones } = gym
  const { front, back: twin, labels } = bodyPlaces(stage)
  const { free } = deskPlaces(stage)
  const spots = useMemo(() => labelSpots(stage), [stage])
  const past = day !== today
  return (
    <div className="fill on-desk" inert={!!gym.store.problem}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        <g className="twin" style={{ '--from': `${front.x - twin.x}px` } as React.CSSProperties}>
          <g transform={`translate(${twin.x} ${twin.y}) scale(${twin.scale}) translate(0 -800)`}>
            <Figure view="back" tones={tones} near={near} onNear={gym.setNear} onPress={gym.press} onStroke={gym.stroke} />
          </g>
        </g>
        <g className="leaders">
          {spots.map((s) => (
            <g key={s.muscle} data-near={near === s.muscle || undefined}>
              <path d={s.line} />
              <circle cx={s.at[0]} cy={s.at[1]} r={3} />
            </g>
          ))}
        </g>
      </svg>
      {spots.map((s) => {
        const ago = last[s.muscle]
        const often = times[s.muscle]
        const picked = !!draft?.muscles.includes(s.muscle)
        return (
          <button
            key={s.muscle} type="button" className="label" data-side={s.side} data-near={near === s.muscle || undefined}
            style={{ top: s.y - 20, ...(s.side === 'left' ? { right: stage.w - labels.left } : { left: labels.right }) }} aria-pressed={picked}
            onPointerDown={keep} onPointerEnter={() => gym.setNear(s.muscle)} onPointerLeave={() => gym.setNear(null)}
            onFocus={() => gym.setNear(s.muscle)} onBlur={() => gym.setNear(null)} onClick={() => gym.toggle(s.muscle)}
          >
            <b>{muscleName(s.muscle)}</b>
            <span>{seen === 'weeks' ? (often ? (often === 1 ? 'once' : `${often} times`) : ' ') : ago ? (past ? beforeText(ago.days) : agoText(ago.days, ago.date, today)) : ' '}</span>
          </button>
        )
      })}

      <div className="look" style={{ right: stage.w - free.right, top: free.top - 4 }}>
        <div className="switch" role="group" aria-label="What the colours show">
          <Thumb at={seen} />
          <button type="button" aria-pressed={seen === 'recent'} onPointerDown={keep} onClick={() => gym.setSeen('recent')}>Recent</button>
          <button type="button" aria-pressed={seen === 'weeks'} onPointerDown={keep} onClick={() => gym.setSeen('weeks')}>4 weeks</button>
        </div>
        <div className="ramp">
          <span>{seen === 'recent' ? (past ? 'That day' : 'Today') : 'Most'}</span>
          {[0, 1, 2, 3, 4].map((n) => <i key={n} className={`c${n}`} />)}<i className="rest" />
          <span>{seen === 'recent' ? '5 days' : 'Not yet'}</span>
        </div>
      </div>

    </div>
  )
}

/** What the 28 bars are in the gym: how long you trained, in the colours of the body. */
export function useGymBars(stage: Stage, gym: Gym): BarsProps {
  const { draft, near, day, today, workouts, seen, pinned, hovered, burst } = gym
  /** Pointing at a day somewhere else on the page, like in the curve of a lift, brings its bar along. */
  const ago = hovered ? daysBetween(hovered, today) : gym.back
  const back = ago < gym.back || ago >= gym.back + DAYS ? Math.max(0, ago - DAYS / 2) : gym.back
  const first = useMemo(() => workouts.reduce((most, w) => Math.max(most, daysBetween(w.date, today)), 0), [workouts, today])
  const byDate = useMemo(() => {
    const list = draft?.of ? workouts.filter((w) => w.id !== draft.of!.id) : workouts
    return new Map([...new Set(list.map((w) => w.date))].map((date) => [date, on(list, date)]))
  }, [workouts, draft?.of])
  return {
    stage, today, back, day, pinned, floor: 90, burst, label: 'The last 28 days',
    bar: (date) => {
      const done = byDate.get(date) ?? []
      // While you look at a day in the past, the colours are the ones it had then.
      const age = daysBetween(date, day)
      return {
        value: done.reduce((sum, w) => sum + w.minutes, 0),
        tone: seen === 'recent' ? toneOf(age) : age >= 0 && age < WEEKS ? 'c0' : 'rest',
        words: done.map((w) => `${nameFor(musclesOf(w), 2)}, ${durationText(w.minutes)}`).join(' and '),
        // Pointing at a muscle shows the days it was trained on.
        dim: !!near && !done.some((w) => w.muscles.includes(near)),
      }
    },
    pulled: draft && {
      date: draft.date, value: draft.minutes, step: 5, least: 10, most: LONGEST,
      words: `${aboutTime(draft.start, draft.rough)}, ${durationText(draft.minutes)}`, onPull: (minutes) => gym.adjust({ minutes }),
    },
    onHover: (date) => (!draft || !date) && gym.setHovered(date),
    onChoose: gym.choose,
    onRun: (date) => (draft ? gym.choose(date) : gym.look(date)),
    // Before the first workout there is nothing to go back to.
    onBack: (to) => gym.setBack((b) => Math.min(to(b), Math.max(b, first))),
  }
}
