import { useEffect, useRef, useState } from 'react'
import { dayText } from '../data/dates'
import { LIMITS } from '../data/format'
import { clamp } from '../motion'
import { still } from '../calendar/Answers'
import { fitting, setText, type History } from './lifts'
import type { Gym } from './useGym'

/** The best lifts of the workout being written. All of it is optional, and one line is enough. */
export function LiftEditor({ gym }: { gym: Gym }) {
  const { draft, lift, puzzled, lifts } = gym
  const list = useRef<HTMLUListElement>(null)
  const had = draft!.lifts
  // A lift that was just added is in sight.
  const count = useRef(had.length)
  useEffect(() => {
    const row = list.current?.children[had.length - 1] as HTMLElement | undefined
    if (had.length > count.current && row) list.current!.scrollTop = row.offsetTop + row.offsetHeight + 30 - list.current!.clientHeight
    count.current = had.length
  }, [had.length])
  const offered = fitting(lifts, draft!.muscles, had).slice(0, Math.max(0, 4 - had.length))
  return (
    <div className="lifts" role="group" aria-label="Best lifts">
      <div className="lift-line" data-puzzled={!!puzzled || undefined}>
        <input
          data-lift value={lift} maxLength={80} spellCheck={false} autoComplete="off" aria-label="A best lift" aria-invalid={!!puzzled || undefined} placeholder="Best lift, like bench 70x8"
          onChange={(e) => gym.writeLift(e.target.value)}
          onKeyDown={(e) => {
            // With words in it, Enter adds the lift. The next one saves the workout.
            if (e.key === 'Enter' && lift.trim()) {
              e.preventDefault()
              e.stopPropagation()
              if (!e.repeat) gym.addLift()
            }
            if (e.key === 'Escape' && lift) {
              e.stopPropagation()
              gym.writeLift('')
            }
          }}
        />
        {lift.trim() && <button type="button" className="lift-add" {...still} onClick={() => gym.addLift()}>Add</button>}
      </div>
      {puzzled && <p className="lift-hint" role="alert">{puzzled}</p>}
      <ul ref={list}>
        {had.map((l) => (
          <li key={l.name}>
            <b>{l.name}</b>
            {l.weight !== null && <span className="set"><Dial value={l.weight} step={l.unit === 'kg' ? 2.5 : 5} least={0.5} most={LIMITS.lift} label={`${l.name}, weight`} onSet={(weight) => gym.addLift({ ...l, weight })} />{l.unit}</span>}
            {l.reps !== null && <span className="set">{l.weight !== null && <i>×</i>}<Dial value={l.reps} step={1} least={1} most={LIMITS.reps} label={`${l.name}, how often`} onSet={(reps) => gym.addLift({ ...l, reps })} />{l.weight === null && (l.reps === 1 ? 'rep' : 'reps')}</span>}
            <button type="button" className="lift-drop" aria-label={`Take ${l.name} away`} {...still} onClick={() => gym.dropLift(l.name)}><svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M10 2L2 10" /></svg></button>
          </li>
        ))}
        {offered.map((h) => (
          <li key={h.name} className="offered">
            <button type="button" {...still} onClick={() => gym.addLift(h.latest.lift)}><b>{h.name}</b><span>{setText(h.latest.lift)} last time</span><i aria-hidden="true">+</i></button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A number you can pull sideways, step with the arrow keys, or type. */
function Dial({ value, step, least, most, label, onSet }: { value: number; step: number; least: number; most: number; label: string; onSet: (value: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  const el = useRef<HTMLInputElement>(null)
  const fit = (v: number) => clamp(Math.round(v * 100) / 100, least, most)
  /** Escape was pressed: what was typed doesn't count. */
  const left = useRef(false)
  const settle = () => {
    const v = Number(typed?.replace(',', '.'))
    if (!left.current && typed?.trim() && v > 0) onSet(fit(step === 1 ? Math.round(v) : v))
    left.current = false
    setTyped(null)
  }
  const text = typed ?? String(value)
  return (
    <input
      ref={el} className="dial" inputMode="decimal" aria-label={label} value={text} style={{ width: `${Math.max(2, text.length) + 0.9}ch` }}
      onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value)} onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: step, ArrowDown: -step }[e.key]
        if (by) {
          e.preventDefault()
          setTyped(null)
          onSet(fit(value + by))
        } else if (e.key === 'Enter' || e.key === 'Escape') {
          // Enter takes the number, and only the next one saves. Escape leaves it as it was.
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Escape') left.current = true
          document.querySelector<HTMLElement>('[data-lift]')?.focus({ preventScroll: true })
        }
      }}
      // A press may be the start of a pull. Only a click goes into the field, and its text is never dragged.
      onMouseDown={(e) => { if (document.activeElement !== el.current) e.preventDefault() }}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button) return
        const from = { x: e.clientX, value }
        let pulled = false
        const move = (ev: PointerEvent) => {
          const dx = ev.clientX - from.x
          if (!pulled && Math.abs(dx) < 5) return
          if (!pulled) {
            pulled = true
            el.current?.blur()
            document.documentElement.classList.add('winding')
          }
          onSet(fit(from.value + Math.round(dx / 9) * step))
        }
        const end = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
          document.documentElement.classList.remove('winding')
          if (!pulled) el.current?.focus({ preventScroll: true })
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
      }}
    />
  )
}

/** Every exercise you wrote down: the best set last time, and how it went until then. */
export function LiftList({ gym }: { gym: Gym }) {
  const { lifts, day } = gym
  const [open, setOpen] = useState<string | null>(null)
  const shown = lifts.find((h) => h.name === open)
  /** The exercise you come back from, for the keyboard. */
  const back = useRef<string | null>(null)
  useEffect(() => {
    if (shown || !back.current) return
    document.querySelector<HTMLElement>(`[data-lift-row="${CSS.escape(back.current)}"]`)?.focus({ preventScroll: true })
    back.current = null
  })
  if (!lifts.length) return gym.workouts.length && !gym.workouts.some((w) => w.lifts?.length) ? <p className="lift-hint">Write down a best lift with a workout, like bench 70x8, and it shows here how it goes.</p> : null
  if (shown) return <Curve gym={gym} history={shown} onClose={() => { setOpen(null); back.current = shown.name }} />
  return (
    <div className="lifts" role="group" aria-label="Your lifts">
      <h2>Best lifts</h2>
      <ul>
        {lifts.map((h) => (
          <li key={h.name}>
            <button type="button" className="lift-row" data-lift-row={h.name} data-now={h.latest.date === day || undefined} onClick={() => setOpen(h.name)}>
              <b>{h.name}</b><Spark days={h.days} /><span>{setText(h.latest.lift)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Where a day stands in a curve: along by date, up by how strong the set was. */
function along(days: History['days'], w: number, h: number) {
  const times = days.map((d) => Date.parse(d.date))
  const [from, to] = [times[0], times.at(-1)!]
  const values = days.map((d) => d.value)
  const [low, high] = [Math.min(...values), Math.max(...values)]
  return days.map((d, i) => ({ d, x: to === from ? w / 2 : ((times[i] - from) / (to - from)) * w, y: high === low ? h / 2 : h - ((d.value - low) / (high - low)) * h }))
}
const lineOf = (spots: { x: number; y: number }[]) => spots.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')

function Spark({ days }: { days: History['days'] }) {
  const spots = along(days.slice(-12), 84, 18)
  const last = spots.at(-1)!
  return (
    <svg className="spark" width={96} height={30} viewBox="-6 -6 96 30" aria-hidden="true">
      {spots.length > 1 && <path d={lineOf(spots)} />}
      <circle cx={spots.length > 1 ? last.x : 84} cy={last.y} r={3.2} />
    </svg>
  )
}

const W = 384
const H = 104
/** One exercise over time. Pointing along it goes through the days, and the whole page goes with you. */
function Curve({ gym, history, onClose }: { gym: Gym; history: History; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  // The days after the one you point at stay on the curve, so it doesn't change under your hand.
  const full = useRef(history)
  if (history.days.length >= full.current.days.length || !gym.hovered) full.current = history
  const { days, name } = full.current
  const spots = along(days, W - 16, H - 16)
  const [at, setAt] = useState<number | null>(null)
  const now = spots[at ?? spots.length - 1] ?? spots.at(-1)!
  useEffect(() => root.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), [])
  const point = (x: number | null) => {
    const next = x === null ? null : spots.reduce((a, b, i) => (Math.abs(b.x - x) < Math.abs(spots[a].x - x) ? i : a), 0)
    setAt(next)
    gym.setHovered(next === null ? null : spots[next].d.date)
  }
  return (
    <div
      ref={root} className="lifts curve" role="group" aria-label={name}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
    >
      <h2><button type="button" aria-label="Back to all lifts" onClick={onClose}><svg width={9} height={14} viewBox="0 0 9 14" aria-hidden="true"><path d="M7 2L2 7L7 12" /></svg>{name}</button></h2>
      <p><b>{setText(now.d.lift)}</b> {dayText(now.d.date, gym.today)}</p>
      <svg
        width={W} height={H} viewBox={`-8 -8 ${W} ${H}`} role="img" aria-label={`${setText(days[0].lift)} on ${dayText(days[0].date, gym.today)}, ${setText(days.at(-1)!.lift)} on ${dayText(days.at(-1)!.date, gym.today)}`}
        onPointerMove={(e) => { const box = e.currentTarget.getBoundingClientRect(); point(((e.clientX - box.left) / box.width) * W - 8) }}
        onPointerLeave={() => point(null)} onClick={() => gym.look(now.d.date)}
      >
        <path className="under" d={`M0 ${H - 16}H${W - 16}`} />
        {spots.length > 1 && <path className="way" pathLength={1} d={lineOf(spots)} />}
        {spots.map((p) => <circle key={p.d.date} cx={p.x} cy={p.y} r={3} />)}
        <line x1={now.x} x2={now.x} y1={now.y} y2={H - 16} />
        <circle className="now" cx={now.x} cy={now.y} r={6} />
      </svg>
      <p className="ends" data-one={days.length === 1 || undefined}><span>{dayText(days[0].date, gym.today)}</span><span>{days.length > 1 && dayText(days.at(-1)!.date, gym.today)}</span></p>
    </div>
  )
}
