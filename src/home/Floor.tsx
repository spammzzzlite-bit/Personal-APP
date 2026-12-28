import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { MotionValue } from 'motion/react'
import { Tick } from './Tick'
import { Figure } from '../art/Figure'
import { LAST } from '../data/dates'
import { clock, type Live } from '../data/derive'
import { describe } from '../data/copy'
import { Dish } from '../food/Dish'
import { cheer } from '../health/party'
import { timeOf } from '../health/workouts'
import type { Stage } from '../layout'
import { progress, useFrame } from '../motion'
import { Pill } from '../supplements/kinds'
import { signOf } from '../todos/signs'
import type { TodoState } from '../todos/useTodos'
import { areaOf } from '../todos/words'
import { ScaleArt } from '../weight/ScaleArt'
import { floorAxis, floorHour, floorX, type Doors } from './doors'
import { lineOf } from './Land'
import { ADD, crowded, NAMED, type Standing } from './today'

export interface Held {
  id: string
  x: number
  y: number
  /** Where it would land: at a time, or gone through the last door. */
  on: { time: string } | 'away' | null
}

interface Props {
  stage: Stage
  doors: Doors
  inside: MotionValue<number>
  here: boolean
  /** The hour now, or the one you look at. */
  hour: number
  things: Standing[]
  todos: TodoState
  held: Held | null
  setHeld: (h: Held | null) => void
  onPick: (id: string | null) => void
  onOpen: (x: Live) => void
  /** Something was ticked, moved or thrown out here. */
  onLog: () => void
}

/** The same opening as the doorways of the room: square feet, round shoulders. */
const arch = (w: number, h: number) => {
  const [x, r] = [w / 2, w * 0.3]
  return `M${-x} 0V${r - h}A${r} ${r} 0 0 1 ${r - x} ${-h}H${x - r}A${r} ${r} 0 0 1 ${x} ${r - h}V0Z`
}

/** Today, standing on the floor. A click opens something, its circle ticks it, pulling it along gives it another time. */
export function Floor(props: Props) {
  const { stage, doors, inside, here, hour, things, todos, held, setHeld, onPick, onLog } = props
  const root = useRef<HTMLDivElement>(null)
  const [there, setThere] = useState(here)
  if (here && !there) setThere(true)
  /** What stood here before. Anything else has just been logged, and drops in. */
  const seen = useRef<Set<string> | null>(null)
  const fresh = useRef(new Map<string, number>())
  const [flown, setFlown] = useState<{ key: number; x: number; y: number; draft: { kind: string } } | null>(null)
  const latest = useRef(things)
  latest.current = things
  /** Letting go after a pull is also a click, which must not open anything. */
  const pulled = useRef(false)
  const y = lineOf(stage, doors)

  if (here) {
    const known = seen.current
    if (known) for (const s of things) if (!known.has(s.id) && s.id !== 'ghost') fresh.current.set(s.id, Date.now())
    seen.current = new Set(things.map((s) => s.id))
  }
  useFrame(() => {
    const shown = 1 - progress(inside.get(), 0, 0.28)
    if (root.current) {
      root.current.style.opacity = String(shown)
      root.current.style.transform = shown === 1 ? '' : `translateY(${((1 - shown) * 26).toFixed(1)}px)`
    }
    if (there && !here && !shown) setThere(false)
  })
  const { burst } = todos
  const puffed = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === puffed.current) return
    puffed.current = burst.key
    const s = latest.current.find((t) => t.id === burst.id)
    if (s && here) cheer({ x: s.x, y: y - 44, size: 'puff' })
  }, [burst, here, y])

  const grab = (s: Standing) => (e: React.PointerEvent) => {
    const todo = s.live?.todo
    pulled.current = false
    if (e.button || !todo) return
    e.preventDefault()
    const start = { x: e.clientX, y: e.clientY }
    const off = { x: s.x - e.clientX / stage.k, y: y - e.clientY / stage.k }
    let last: Held | null = null
    const move = (ev: PointerEvent) => {
      if (!last && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      if (!last) document.documentElement.classList.add('grabbing')
      pulled.current = true
      const [px, py] = [ev.clientX / stage.k, ev.clientY / stage.k]
      const { gate } = doors
      const away = Math.hypot(px - gate.x, py - gate.y) < gate.r * 1.12
      const time = timeOf(Math.min(LAST * 60 - 15, Math.round(floorHour(stage, px + off.x) * 4) * 15))
      last = { id: s.id, x: px + off.x, y: py + off.y, on: away ? 'away' : py > doors.floor - 34 ? { time } : null }
      setHeld(last)
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('grabbing')
      if (!last) return
      setHeld(null)
      if (ev.type === 'pointercancel' || !last.on) return
      if (last.on === 'away') {
        setFlown({ key: Date.now(), x: last.x, y: last.y, draft: todo })
        todos.remove(todo)
      } else todos.move(todo, { date: todos.today, time: last.on.time })
      onLog()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const press = (s: Standing) => () => {
    if (pulled.current) return void (pulled.current = false)
    if (s.id === ADD) return todos.begin()
    if (s.draft) return todos.another()
    const { todo } = s.live!
    if (!todo) return props.onOpen(s.live!)
    todos.pick(todo)
  }
  const keys = (s: Standing) => (e: React.KeyboardEvent) => {
    const todo = s.live?.todo
    if (!todo) return
    const by = { ArrowRight: 15, ArrowLeft: -15 }[e.key]
    if (e.key !== 'Delete' && !by) return
    e.preventDefault()
    e.stopPropagation()
    if (by) {
      const from = todo.time ? Number(todo.time.slice(0, 2)) * 60 + Number(todo.time.slice(3)) : Math.round(floorHour(stage, s.x) * 4) * 15
      todos.move(todo, { date: todos.today, time: timeOf(Math.min(LAST * 60 - 15, Math.max(300, from + by))) })
    } else todos.remove(todo)
    onLog()
  }

  if (!there) return null
  return (
    <div ref={root} className="layer floor" style={{ opacity: 0 }} inert={!here}>
      <Hours stage={stage} y={y} hour={hour} bare={crowded(things, stage)} />
      {things.map((s) => {
        const mine = held?.id === s.id ? held : null
        const x = mine ? mine.x : s.x
        const up = mine ? mine.y : y
        const moment = s.as === 'moment'
        const tall = stage.h - doors.floor
        const [w, h] = moment ? [40, 48] : s.as === 'lit' ? [108, tall * 0.6] : s.as === 'done' ? [Math.min(50, s.room - 2), 54] : [Math.min(60, s.room - 4), 72]
        const area = s.live ? s.live.area : s.draft ? areaOf(s.draft.kind) : 'calendar'
        const landed = fresh.current.get(s.id)
        const todo = s.live?.todo
        return (
          <Fragment key={s.id}>
          <button
            data-id={s.id} type="button" className="standing" data-as={s.as} data-tight={s.room < NAMED || undefined} data-area={area} data-real={!s.live?.todo && !s.draft ? true : undefined}
            data-held={mine ? (mine.on === 'away' ? 'away' : 'yes') : undefined} data-fresh={landed && Date.now() - landed < 1500 ? '' : undefined}
            style={{ transform: `translate(${x.toFixed(1)}px, ${up.toFixed(1)}px)`, '--w': `${w}px`, '--h': `${h}px`, '--room': `${s.room - 8}px` } as CSSProperties}
            aria-label={s.live ? describe(s.live) : `${s.title}, ${s.when}`}
            onPointerDown={s.draft ? (e) => e.preventDefault() : grab(s)} onClick={press(s)} onKeyDown={keys(s)}
            onPointerEnter={() => onPick(s.id)} onPointerLeave={() => onPick(null)} onFocus={() => onPick(s.id)} onBlur={() => onPick(null)}
          >
            <svg width={1} height={1} aria-hidden="true">
              {moment ? <Moment x={s.live!} /> : (
                <>
                  <path className="standing-shape" style={{ d: `path("${arch(w, h)}")` } as CSSProperties} />
                  <g className="standing-sign" style={{ transform: `translateY(${-h * 0.45}px) scale(${s.as === 'lit' ? 1.05 : (s.as === 'done' ? 0.52 : 0.56) * Math.min(1, w / 50)})` }}>
                    {s.live?.workout
                      ? <g transform="scale(0.088) translate(0 -400)"><Figure view="front" tones={Object.fromEntries(s.live.workout.muscles.map((m) => [m, 'c0']))} plain /></g>
                      
                      : s.id === ADD ? <path className="standing-plus" d="M-20 0H20M0 -20V20" /> : <path d={signOf(s.live?.todo?.kind ?? s.draft?.kind ?? 'plain')} fillRule="evenodd" />}
                  </g>
                </>
              )}
            </svg>
            {mine ? (
              <span className="standing-name"><b>{mine.on === 'away' ? 'Throw out' : mine.on ? clock(Number(mine.on.time.slice(0, 2)) + Number(mine.on.time.slice(3)) / 60, true) : s.title}</b></span>
            ) : (s.as === 'lit' || s.as === 'open' || s.as === 'ghost') && (
              <span className="standing-name"><b>{s.title}</b>{!(s.live?.loose && s.room < NAMED) && <span>{s.when}</span>}</span>
            )}
          </button>
          {todo && !mine && (s.as === 'lit' || s.as === 'open') && s.room > 38 && <Tick done={false} title={todo.text} x={x} y={up - h} onTick={() => { todos.finish(todo); onLog() }} />}
          </Fragment>
        )
      })}
      {flown && (
        <span key={flown.key} className="standing flown" data-as="open" data-area={areaOf(flown.draft.kind)} style={{ transform: `translate(${flown.x}px, ${flown.y}px)`, '--w': '60px', '--h': '72px', '--to-x': `${doors.gate.x}px`, '--to-y': `${doors.gate.y}px` } as CSSProperties} onAnimationEnd={() => setFlown(null)}>
          <svg width={1} height={1} aria-hidden="true">
            <path className="standing-shape" style={{ d: `path("${arch(60, 72)}")` } as CSSProperties} />
            <g className="standing-sign" style={{ transform: 'translateY(-32px) scale(0.56)' }}><path d={signOf(flown.draft.kind)} fillRule="evenodd" /></g>
          </svg>
        </span>
      )}
    </div>
  )
}

/** The hours of the day along the floor, and how far it has come. */
function Hours({ stage, y, hour, bare }: { stage: Stage; y: number; hour: number; bare: boolean }) {
  const { x0, x1 } = floorAxis(stage)
  const now = floorX(stage, hour)
  return (
    <svg className="fill floor-hours" width={stage.w} height={stage.h} aria-hidden="true">
      <path className="floor-line" d={`M${x0} ${y}H${x1}`} />
      <path className="floor-line gone" d={`M${x0} ${y}H${now.toFixed(1)}`} />
      {!bare && Array.from({ length: Math.floor((stage.to - 6) / 3) + 1 }, (_, i) => 6 + i * 3).map((h) => {
        const x = floorX(stage, h)
        return <g key={h}><path className="floor-tick" d={`M${x.toFixed(1)} ${y}v5`} /><text x={x} y={y + 18} textAnchor="middle">{clock(h, true).replace(/:00/, '').replace(h % 12 && h !== 6 ? /\s*[AP]M/i : '', '')}</text></g>
      })}
    </svg>
  )
}

/** A meal, a weigh-in or what you took: a small drawing, without a doorway of its own. */
function Moment({ x }: { x: Live }) {
  if (x.meal) return <g transform="translate(0 -24)"><Dish foods={x.meal.foods} r={19} plate /></g>
  if (x.weight) return <g transform="translate(0 -38) scale(0.17)"><ScaleArt line={13} /></g>
  const all = x.doses!.slice(0, 3)
  return <g transform="translate(0 -22)">{all.map((d, i) => <g key={d.id} transform={`translate(${(i - (all.length - 1) / 2) * 13} ${i % 2 ? -9 : 0}) scale(0.34)`}><Pill drawing={d.drawing} tint={d.tint} line={7} /></g>)}</g>
}
