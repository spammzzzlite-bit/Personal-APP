import { useMemo } from 'react'
import type { Stage } from '../layout'
import { Figure } from '../art/Figure'
import { Days } from './Days'
import { muscleName, type Muscle } from './muscles'
import { gymPlaces, labelSpots } from './places'
import { Sparks } from './Sparks'
import type { Gym } from './useGym'
import { agoText, beforeText, quickPicks, toneOf } from './workouts'

/** The side a set of muscles is best seen from. */
const behind: Muscle[] = ['traps', 'upper-back', 'lower-back', 'triceps', 'glutes', 'hamstrings']
const ahead: Muscle[] = ['chest', 'biceps', 'abs', 'obliques', 'quads']
const viewOf = (list: Muscle[]) => (list.filter((m) => behind.includes(m)).length > list.filter((m) => ahead.includes(m)).length ? 'back' : 'front')
/** Clicking with the mouse leaves the keyboard where it was, so Enter still logs. */
const keep = (e: React.PointerEvent) => e.preventDefault()

interface Props {
  stage: Stage
  gym: Gym
  tones: Partial<Record<Muscle, string>>
}

/** The gym. You stand in the middle; the mirror, the labels and the days are around you. */
export function GymWorld({ stage, gym, tones }: Props) {
  const { draft, near, day, today, workouts, last } = gym
  const { mirror, labels } = gymPlaces(stage)
  const spots = useMemo(() => labelSpots(stage), [stage])
  const picks = useMemo(() => quickPicks(workouts, today), [workouts, today])
  const arch = (r: number, top: number) => `M${-r} ${mirror.y}V${top + r}A${r} ${r} 0 0 1 ${r} ${top + r}V${mirror.y}Z`
  const past = day !== today

  return (
    <>
      <svg className="fill mirror" width={stage.w} height={stage.h} aria-hidden="true">
        <clipPath id="mirror-glass"><path d={arch(mirror.half, mirror.top)} /></clipPath>
        <g transform={`translate(${mirror.x} 0)`}>
          <path d={arch(mirror.half, mirror.top)} fill="var(--health-glass)" stroke="var(--ink)" strokeWidth={13} strokeLinejoin="round" />
          <g clipPath="url(#mirror-glass)">
            <circle className="orb-back" cx={mirror.half * 0.42} cy={mirror.top + 126} r={46} fill="var(--sun)" />
            <path className="ground-back" d={`M${-mirror.half - 30} ${mirror.y - 66}Q${-mirror.half * 0.3} ${mirror.y - 104} ${mirror.half + 30} ${mirror.y - 52}V${mirror.y + 9}H${-mirror.half - 30}Z`} fill="var(--health)" />
            <path className="shine" d={`M${-mirror.half + 26} ${mirror.top + 168}L${-mirror.half + 70} ${mirror.top + 82}M${-mirror.half + 26} ${mirror.top + 212}L${-mirror.half + 48} ${mirror.top + 169}`} />
          </g>
          <g transform={`translate(0 ${mirror.foot}) scale(${mirror.scale}) translate(0 -800)`}>
            <Figure view="back" tones={tones} near={near} onNear={gym.setNear} onPick={gym.toggle} />
          </g>
          <path d={arch(mirror.half, mirror.top)} fill="none" stroke="var(--ink)" strokeWidth={5} />
        </g>
      </svg>

      <svg className="fill leaders" width={stage.w} height={stage.h} aria-hidden="true">
        {spots.map((s) => {
          const tone = draft?.muscles.includes(s.muscle) ? 'hot' : last[s.muscle] ? toneOf(last[s.muscle]!.days) : 'rest'
          return (
            <g key={s.muscle} className={tone} data-near={near === s.muscle || undefined}>
              <path d={s.line} pathLength={1} />
              <circle className="there" cx={s.at[0]} cy={s.at[1]} r={8} />
              <circle className="here" cx={s.side === 'left' ? labels.left + 13 : labels.right - 13} cy={s.y} r={5.5} />
            </g>
          )
        })}
      </svg>
      {spots.map((s) => {
        const seen = last[s.muscle]
        const on = !!draft?.muscles.includes(s.muscle)
        return (
          <button
            key={s.muscle}
            type="button"
            className="label"
            data-side={s.side}
            data-near={near === s.muscle || undefined}
            data-on={on || undefined}
            style={{ top: s.y - 14, ...(s.side === 'left' ? { right: stage.w - labels.left } : { left: labels.right }) }}
            aria-pressed={on}
            onPointerDown={keep}
            onPointerEnter={() => gym.setNear(s.muscle)}
            onPointerLeave={() => gym.setNear(null)}
            onFocus={() => gym.setNear(s.muscle)}
            onBlur={() => gym.setNear(null)}
            onClick={() => gym.toggle(s.muscle)}
          >
            <b>{muscleName(s.muscle)}</b>
            <span>{seen ? (past ? beforeText(seen.days) : agoText(seen.days, seen.date, today)) : ' '}</span>
          </button>
        )
      })}

      <div className="picks" role="group" aria-label="Quick picks">
        {picks.map((p) => {
          const on = !!draft && p.muscles.length === draft.muscles.length && p.muscles.every((m) => draft.muscles.includes(m))
          return <Pick key={p.muscles.join()} {...p} on={on} onPick={gym.pick} />
        })}
      </div>

      <Days stage={stage} gym={gym} />
      <Sparks stage={stage} gym={gym} />
    </>
  )
}

/** A set of muscles, drawn as a small you. */
function Pick({ name, muscles, on, onPick }: { name: string; muscles: Muscle[]; on: boolean; onPick: (m: Muscle[]) => void }) {
  const tones = useMemo(() => Object.fromEntries(muscles.map((m) => [m, 'hot'])), [muscles])
  return (
    <button type="button" className="pick" aria-pressed={on} onPointerDown={keep} onClick={() => onPick(muscles)}>
      <svg width="62" height="112" viewBox="-222 -20 444 836" aria-hidden="true">
        <Figure view={viewOf(muscles)} tones={tones} plain />
      </svg>
      <span>{name}</span>
    </button>
  )
}
