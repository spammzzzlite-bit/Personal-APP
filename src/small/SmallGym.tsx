import { useMemo, useRef } from 'react'
import type { World } from '../anything/world'
import { still } from '../calendar/Answers'
import { Figure, type View } from '../art/Figure'
import { Switch } from '../desk/kit'
import { LiftEditor, LiftList } from '../health/BestLifts'
import { About, Composer, Picks } from '../health/GymPanel'
import { useGymBars } from '../health/GymWorld'
import { muscleName, type Muscle } from '../health/muscles'
import type { Gym } from '../health/useGym'
import { agoText, beforeText } from '../health/workouts'
import { Crest } from './Crest'
import { Dock, plainStage } from './Dock'
import { Strip } from './Strip'

const SIDES: { view: View; name: string; muscles: Muscle[] }[] = [
  { view: 'front', name: 'Front', muscles: ['shoulders', 'chest', 'biceps', 'forearms', 'abs', 'obliques', 'quads'] },
  { view: 'back', name: 'Back', muscles: ['traps', 'upper-back', 'triceps', 'lower-back', 'glutes', 'hamstrings', 'calves'] },
]

/** The gym in a narrow window: you from both sides, side by side, every muscle to tap, and what you write down under your thumb. */
export function SmallGym({ world: { gym } }: { world: World }) {
  const { seen, day, today, draft } = gym
  const title = useRef<HTMLHeadingElement>(null)
  const bars = useGymBars(plainStage(), gym)
  const past = day !== today
  return (
    <div className="s-page headline desk-words s-gym">
      <Crest><About gym={gym} title={title} /></Crest>
      <Picks gym={gym} />
      <div className="s-gym-look">
        <Switch label="What the colours show" at={seen} all={[{ id: 'recent', name: 'Recent' }, { id: 'weeks', name: '4 weeks' }]} onPick={gym.setSeen} />
        <div className="ramp">
          <span>{seen === 'recent' ? (past ? 'That day' : 'Today') : 'Most'}</span>
          {[0, 1, 2, 3, 4].map((n) => <i key={n} className={`c${n}`} />)}<i className="rest" />
          <span>{seen === 'recent' ? '5 days' : 'Not yet'}</span>
        </div>
      </div>
      <div className="s-body">{SIDES.map((s) => <Side key={s.view} gym={gym} {...s} />)}</div>
      {draft ? <LiftEditor gym={gym} /> : <LiftList gym={gym} />}
      <Dock>{draft ? <div className="s-write-dock desk-words"><Composer gym={gym} title={null} /></div> : <Strip bars={bars} />}</Dock>
    </div>
  )
}

/** Rings around a fingertip, nearest first: a muscle is narrower than a finger, and the nearest one is meant. */
const AROUND = [0, 7, 14, 21].flatMap((r) => (r ? Array.from({ length: 8 }, (_, i) => [r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]) : [[0, 0]]))
function muscleAt(x: number, y: number): Muscle | null {
  for (const [dx, dy] of AROUND) {
    const found = document.elementFromPoint(x + dx, y + dy)?.closest<SVGElement>('.s-side [data-muscle]')?.dataset.muscle
    if (found) return found as Muscle
  }
  return null
}

function Side({ gym, view, name, muscles }: { gym: Gym; view: View; name: string; muscles: Muscle[] }) {
  const { tones, last, times, seen, day, today, draft } = gym
  const picked = useMemo(() => new Set(draft?.muscles), [draft?.muscles])
  const past = day !== today
  return (
    <section className="s-side" aria-label={name}>
      {/* With the button down you can go over several. A finger that moves is scrolling, so it taps. */}
      <svg
        viewBox="-216 -8 432 816" aria-hidden="true"
        onPointerDown={(e) => { const m = e.pointerType === 'mouse' && !e.button && muscleAt(e.clientX, e.clientY); if (m) { e.preventDefault(); gym.press(m) } }}
        onPointerMove={(e) => { const m = e.pointerType === 'mouse' && e.buttons & 1 && muscleAt(e.clientX, e.clientY); if (m) gym.stroke(m) }}
        onClick={(e) => { const m = (e.nativeEvent as PointerEvent).pointerType !== 'mouse' && muscleAt(e.clientX, e.clientY); if (m) gym.toggle(m) }}
      >
        <Figure view={view} tones={tones} />
      </svg>
      <ul>
        {muscles.map((m) => {
          const ago = last[m]
          const often = times[m]
          return (
            <li key={m}>
              <button type="button" aria-pressed={picked.has(m)} {...still} onClick={() => gym.toggle(m)}>
                <i className={tones[m] ?? 'rest'} aria-hidden="true" /><b>{muscleName(m)}</b>
                <span>{seen === 'weeks' ? (often ? (often === 1 ? 'once' : `${often} times`) : '') : ago ? (past ? beforeText(ago.days) : agoText(ago.days, ago.date, today)) : ''}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
