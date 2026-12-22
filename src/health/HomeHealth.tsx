import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import { ground, hill, type Pose, type Stage } from '../layout'
import { progress, useFrame } from '../motion'
import type { SupplementState } from '../supplements/useSupplements'
import { amountText, Pill } from '../supplements/kinds'
import type { StepsState } from '../steps/useSteps'
import { walkFor } from '../steps/path'
import { PieceArt } from '../wall/PieceArt'
import { boxOf } from '../wall/pieces'
import type { WallState } from '../wall/useWall'
import { Cloth } from '../weight/Balloon'
import { valueIn, weightText } from '../weight/trend'
import { readWeight, type WeightState } from '../weight/useWeight'
import { cheer } from './party'
import type { Place } from './sides'
import { minutesOf, timeOf } from './workouts'

/** Part of the main page: it is gone before the hill it belongs to has opened. */
function OnMain({ inside, here, className, children }: { inside: MotionValue<number>; here: boolean; className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [there, setThere] = useState(here)
  if (here && !there) setThere(true)
  useFrame(() => {
    const shown = 1 - progress(inside.get(), 0, 0.3)
    if (root.current) root.current.style.opacity = String(shown)
    if (there && !here && !shown) setThere(false)
  })
  return there && <div ref={root} className={`layer ${className}`} inert={!here}>{children}</div>
}

interface Common {
  stage: Stage
  inside: MotionValue<number>
  here: boolean
  go: (place: Place) => void
}

/** A line across the sky, with today's piece on it and one true thing about how it is going. */
export function SkyLine({ stage, inside, here, go, wall }: Common & { wall: WallState }) {
  const { lit, notes } = wall
  const note = notes[0]
  if (!lit && !note) return null
  // From behind the books to the edge, sagging where the picture hangs.
  const [a, b] = [{ x: stage.w * 0.5, y: hill(stage, 'college').peak - 168 }, { x: stage.w + 20, y: 196 }]
  const sag = 74
  const lineAt = (x: number) => {
    const t = (x - a.x) / (b.x - a.x)
    return a.y + (b.y - a.y) * t + sag * 4 * t * (1 - t) * 0.5
  }
  const slopeAt = (x: number) => (Math.atan2(lineAt(x + 10) - lineAt(x - 10), 20) * 180) / Math.PI
  const points = Array.from({ length: 41 }, (_, i) => a.x + ((b.x - a.x) * i) / 40)
  const room = Math.min(176, hill(stage, 'money').peak - 60 - lineAt(stage.w - 150))
  const fit = lit ? (() => {
    const one = boxOf({ ...lit, size: 1 })
    return Math.min(1.15, 196 / one.w, room / one.h)
  })() : 1
  const size = lit && boxOf({ ...lit, size: fit })
  const [px, nx] = [stage.w - 60 - (size?.w ?? 0) / 2, lit ? stage.w - 60 - size!.w - 128 : stage.w - 220]
  return (
    <OnMain inside={inside} here={here} className="sky-line">
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true"><path className="line-rope" d={`M${points.map((x) => `${x.toFixed(1)} ${lineAt(x).toFixed(1)}`).join('L')}`} /></svg>
      {lit && (
        <button type="button" className="pegged" style={{ left: px, top: lineAt(px) - 3, rotate: `${slopeAt(px) * 0.5}deg` }} aria-label={`Today on your wall${lit.text ? `: ${lit.text}` : ''}`} onClick={() => go('wall')}>
          <span key={lit.id}><PieceArt piece={{ ...lit, size: fit }} /><i style={{ left: '22%' }} /><i style={{ left: '78%' }} /></span>
        </button>
      )}
      {note && (
        <button type="button" className="pegged note" style={{ left: nx, top: lineAt(nx) - 3, rotate: `${slopeAt(nx) * 0.7}deg` }} onClick={() => go('wall')}>
          <span key={note.text}><b>{note.text}</b><i style={{ left: '50%' }} /></span>
        </button>
      )}
    </OnMain>
  )
}

interface Props extends Common {
  figure: Pose
  weight: WeightState
  steps: StepsState
  supplements: SupplementState
  /** Something was logged from here, so its words and its undo belong here too. */
  onLog: (place: Place) => void
}

/** What you use of Weight, Steps and Supplements, around you on the main page. Nothing you don't use. */
export function HomeHealth({ stage, inside, here, go, figure, weight, steps, supplements, onLog }: Props) {
  return (
    <OnMain inside={inside} here={here} className="home-health">
      {weight.last && <OnString figure={figure} weight={weight} go={go} onLog={onLog} />}
      <AtHand figure={figure} supplements={supplements} onLog={onLog} />
      {(steps.items.length > 0 || steps.todayTarget) && <Trail stage={stage} steps={steps} go={go} />}
    </OnMain>
  )
}

/** The balloon you hold. When you haven't weighed in for a while it hangs lower and asks, once a day. */
function OnString({ figure, weight, go, onLog }: { figure: Pose; weight: WeightState; go: Props['go']; onLog: Props['onLog'] }) {
  const { last, unit, asking, today } = weight
  const [text, setText] = useState('')
  const value = readWeight(text, unit)
  const hand = { x: figure.x - 140 * figure.scale, y: figure.y - 322 * figure.scale }
  const r = 100 * figure.scale * 1.08
  const at = asking ? { x: 96, y: hand.y + 6 } : { x: 104, y: hand.y - 330 * figure.scale }
  // Tied on where the cloth ends.
  const knot = at.y + r * 1.37
  const log = () => {
    if (value === null) return
    const now = new Date()
    weight.put(value, today, timeOf(minutesOf(`${now.getHours()}:${now.getMinutes()}`)), null)
    setText('')
    onLog('weight')
    cheer({ x: at.x, y: at.y - 300 * figure.scale, size: 'puff' })
  }
  return (
    <>
      <svg className="fill" width={1} height={1}>
        <g className="on-string" data-low={!!asking || undefined} style={{ transformOrigin: `${hand.x}px ${hand.y}px` }}>
          <path className="string" d={`M${hand.x} ${hand.y}Q${at.x + (hand.x - at.x) * 0.3} ${Math.max(hand.y, knot) + (asking ? 46 : 20)} ${at.x} ${knot}`} />
          <g className="hot-balloon" transform={`translate(${at.x} ${at.y}) scale(${r / 100})`} onClick={() => go('weight')}><Cloth line={9} /></g>
        </g>
      </svg>
      {asking ? (
        <form className="weigh-ask" style={{ left: 48, top: at.y - r - 112 }} onSubmit={(e) => { e.preventDefault(); log() }}>
          <b>Weigh in?</b>
          <span className="ask-line">
            <input value={text} inputMode="decimal" autoComplete="off" aria-label={`Weight in ${unit}`} placeholder={weightText(valueIn(last!, unit))} onChange={(e) => setText(e.target.value)} />{unit}
          </span>
          {text ? <button type="submit" className="quiet" disabled={value === null}>Log</button> : <button type="button" className="quiet" onClick={weight.later}>Not today</button>}
        </form>
      ) : (
        <button type="button" className="weight-tag" style={{ left: at.x, top: at.y - r - 34 }} onClick={() => go('weight')} aria-label={`Weight, ${weightText(valueIn(last!, unit))} ${unit}`}>{weightText(valueIn(last!, unit))} {unit}</button>
      )}
    </>
  )
}

/** Your list around your shoulder. One tap logs it, without leaving the page. */
function AtHand({ figure, supplements, onLog }: { figure: Pose; supplements: SupplementState; onLog: Props['onLog'] }) {
  const { list, doses, today, burst } = supplements
  const [near, setNear] = useState<string | null>(null)
  const count = useMemo(() => {
    const out = new Map<string, number>()
    for (const d of doses) if (d.date === today) out.set(d.supplement, (out.get(d.supplement) ?? 0) + 1)
    return out
  }, [doses, today])
  const middle = { x: figure.x, y: figure.y - 520 * figure.scale }
  const reach = 395 * figure.scale
  const size = 130 * figure.scale
  // Five near your shoulder and five behind them. None of them reaches up into the headline.
  const top = Math.max(middle.y - reach * 0.8, 178 + size / 2)
  const spot = (i: number) => {
    const r = i < 5 ? reach : reach + size * 1.02
    const step = (size * 1.01) / r
    const a = i < 5 ? Math.max(Math.asin((top - middle.y) / r), -0.29 - ((Math.min(5, list.length) - 1) / 2) * step) + i * step : Math.asin((top - middle.y) / r) + (i - 5) * step
    return { x: middle.x + r * Math.cos(a), y: middle.y + r * Math.sin(a) }
  }
  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const i = list.findIndex((s) => s.id === burst.id)
    if (i < 0) return
    const s = list[i]
    cheer({ ...(i < 10 ? spot(i) : middle), size: burst.big ? 'big' : 'puff', ...(burst.big ? {} : { colors: ['c0', 'paper', `food-${s.tint}`] }) })
  }, [burst])
  const shown = list.find((s) => s.id === near)
  return (
    <>
      {list.slice(0, 10).map((s, i) => {
        const { x, y } = spot(i)
        const n = count.get(s.id) ?? 0
        return (
          <button
            key={s.id} type="button" className="dose" data-taken={n > 0 || undefined} style={{ left: x - size / 2, top: y - size / 2, width: size, height: size }}
            aria-label={`Log ${s.name}${n ? `, taken ${n > 1 ? `${n} times ` : ''}today` : ''}`}
            onPointerEnter={() => setNear(s.id)} onPointerLeave={() => setNear(null)} onFocus={() => setNear(s.id)} onBlur={() => setNear(null)}
            onClick={() => { supplements.take(s, today); onLog('supplements') }}
          >
            <i /><svg viewBox="-60 -60 120 120" width={size} height={size} aria-hidden="true"><Pill drawing={s.drawing} tint={s.tint} line={7} /></svg>
            {n > 1 && <em>×{n}</em>}
          </button>
        )
      })}
      {shown && <span className="point-pill dose-name" style={{ left: spot(list.indexOf(shown)).x, top: spot(list.indexOf(shown)).y - size / 2 + 12 }}>{[shown.name, amountText(shown)].filter(Boolean).join(', ')}</span>}
    </>
  )
}

/** The path at the foot of the hill, walked as far as you came today. */
function Trail({ stage, steps, go }: { stage: Stage; steps: StepsState; go: Props['go'] }) {
  const { items, today, todayTarget, goal } = steps
  const count = items.find((s) => s.date === today)?.count ?? 0
  const share = Math.min(1, walkFor(count, todayTarget?.value ?? goal))
  const { cx } = hill(stage, 'health')
  const y = ground(stage).home
  const [x0, x1] = [cx - 226, cx + 122]
  const d = `M${x0} ${y - 14}C${x0 + 90} ${y - 2} ${x0 + 96} ${y - 48} ${x0 + 176} ${y - 40}S${x1 - 96} ${y - 8} ${x1} ${y - 38}`
  const up = !!todayTarget && share >= 1
  return (
    <button type="button" className="small-trail" onClick={() => go('steps')} aria-label={`Steps, ${count.toLocaleString()}${todayTarget ? ` of ${todayTarget.value!.toLocaleString()}` : ''}`}>
      <svg className="fill" width={1} height={1} aria-hidden="true">
        <path className="trail-under" d={d} />
        <path className="trail-bed" d={d} />
        <path className="trail-done" d={d} pathLength={1} style={{ strokeDasharray: `${share} 2`, opacity: share > 0.01 ? 1 : 0 }} />
        <path className="pole" d={`M${x1} ${y - 38}V${y - 80}`} />
        {todayTarget && <path className="small-flag" data-up={up || undefined} d={`M${x1 + 1} ${y - 79}L${x1 + 25} ${y - 70}L${x1 + 1} ${y - 61}Z`} />}
        <path className="trail-reach" d={d} />
      </svg>
      <b style={{ left: x1 + 31, top: y - 62 }}>{count ? count.toLocaleString() : 'Steps'}</b>
    </button>
  )
}
