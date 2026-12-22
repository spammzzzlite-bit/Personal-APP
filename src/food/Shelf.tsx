import { useMemo, useRef, useState } from 'react'
import { ground, hourAt, type Stage } from '../layout'
import { dayText } from '../data/dates'
import { Arrow, dayAt } from '../health/Days'
import { clockText, latestStart, timeOf } from '../health/workouts'
import { Dish } from './Dish'
import { readyFrom, shelfFor, sumText, type Ready } from './meals'
import { foodPlaces } from './places'
import type { FoodState } from './useFood'

const R = 34
interface Carried {
  what: Ready
  x: number
  y: number
  /** Where it would land. */
  on: { kind: 'plate' } | { kind: 'line'; time: string } | { kind: 'day'; date: string } | null
}

/** The meals you eat often. A click logs one; carried to the day line, a day or the plate, it lands there. */
export function Shelf({ stage, food }: { stage: Stage; food: FoodState }) {
  const { usuals, meals, today, day, back } = food
  const { shelf, plate, days } = foodPlaces(stage)
  const now = new Date()
  const half = Math.floor((now.getHours() * 60 + now.getMinutes()) / 30) * 30
  // The order follows the time of day, but never changes under your hand.
  const order = useRef<{ key: string; ids: string[] }>({ key: '', ids: [] })
  const key = `${today} ${half} ${usuals.map((u) => u.id).sort().join()}`
  if (order.current.key !== key) order.current = { key, ids: shelfFor(usuals, meals, half, today).map((u) => u.id) }
  const list = useMemo(() => order.current.ids.map((id) => usuals.find((u) => u.id === id)!).filter(Boolean), [usuals, key])

  const room = Math.floor(shelf.w / shelf.pitch) - 1
  const [from, setFrom] = useState(0)
  const first = Math.max(0, Math.min(from, list.length - room))
  const shown = list.slice(first, first + room)
  const wheel = useRef(0)
  const checking = !!food.draft?.items.length
  const [carried, setCarried] = useState<Carried | null>(null)
  const x = (i: number) => shelf.x + shelf.pitch * (i + 0.5)

  const landing = (px: number, py: number): Carried['on'] => {
    if (Math.hypot(px - plate.x, py - plate.y) < plate.r) return { kind: 'plate' }
    if (py > days.top - 8 && py < days.top + days.height + 6) {
      const date = dayAt(stage, px, today, back)
      return date && date <= today ? { kind: 'day', date } : null
    }
    if (py < ground(stage).inside) return null
    return { kind: 'line', time: timeOf(Math.min(Math.round((hourAt(stage, px) * 60) / 5) * 5, latestStart(day))) }
  }
  const grab = (what: Ready, at: { x: number; y: number }) => (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    const start = { x: e.clientX, y: e.clientY }
    let moved = false
    let last: Carried | null = null
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      moved = true
      const [px, py] = [ev.clientX / stage.k, ev.clientY / stage.k]
      last = { what, x: px, y: py, on: landing(px, py) }
      setCarried(last)
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setCarried(null)
      if (ev.type === 'pointercancel') return
      if (!moved) return food.logAgain(what, at)
      if (!last?.on) return
      const spot = { x: last.x, y: last.y }
      if (last.on.kind === 'plate') food.plateUp(what)
      else food.logAgain(what, spot, last.on.kind === 'line' ? { time: last.on.time } : { date: last.on.date })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const on = carried?.on
  return (
    <div
      className="shelf"
      role="group"
      aria-label="Your shelf"
      onWheel={(e) => {
        wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        const by = Math.trunc(wheel.current / 50)
        if (!by) return
        wheel.current -= by * 50
        setFrom(Math.max(0, Math.min(list.length - room, first + by)))
      }}
    >
      <i className="shelf-board" style={{ left: shelf.x, top: shelf.y, width: shelf.w }} />
      {!list.length && <p style={{ left: shelf.x + 108, top: shelf.y - 62, width: 330 }}>Meals you keep stand here.<br />One click logs them again.</p>}
      {shown.map((u, i) => {
        const what = readyFrom(u)
        const spot = { x: x(i), y: shelf.y - R }
        return (
          <div key={u.id} className="kept" style={{ left: x(i) - shelf.pitch / 2, top: shelf.y - 2 * R - 2, width: shelf.pitch }} data-carried={carried?.what.key === u.id || undefined}>
            <button
              type="button" className="kept-log" aria-label={`${checking ? 'Add' : 'Log'} ${u.name}, ${sumText(u.foods)}`}
              onPointerDown={grab(what, spot)}
              onPointerEnter={() => food.setTryout(what)}
              onPointerLeave={() => food.setTryout(null)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && food.setTryout(what)}
              onBlur={() => food.setTryout(null)}
              // The pointer is handled above; this is Enter and Space.
              onClick={(e) => e.detail === 0 && food.logAgain(what, spot)}
            >
              <svg width={2 * R} height={2 * R} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true"><Dish foods={u.foods} r={R} plate /></svg>
              <span>{u.name}</span>
            </button>
            <button type="button" className="quiet" aria-label={`Change ${u.name}`} onClick={() => food.editUsual(u)}>Edit</button>
          </div>
        )
      })}
      <button type="button" className="kept new" style={{ left: x(shown.length) - shelf.pitch / 2, top: shelf.y - 2 * R - 2, width: shelf.pitch }} onClick={food.newUsual}>
        <svg width={2 * R} height={2 * R} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true">
          <circle r={R - 2} /><path d="M-10 0H10M0 -10V10" />
        </svg>
        <span>New</span>
      </button>
      {first > 0 && <Turn left={shelf.x - 26} top={shelf.y - R - 14} label="Earlier on the shelf" onClick={() => setFrom(first - 1)} />}
      {first < list.length - room && <Turn left={shelf.x + shelf.w - 4} top={shelf.y - R - 14} later label="Further along the shelf" onClick={() => setFrom(first + 1)} />}

      {carried && (
        <div className="carried" style={{ transform: `translate(${carried.x}px, ${carried.y}px)` }}>
          <svg width={2 * R} height={2 * R} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true"><Dish foods={carried.what.foods} r={R} plate /></svg>
          {on && <b>{on.kind === 'plate' ? (food.draft?.items.length ? 'Add to this meal' : 'Change it first') : on.kind === 'line' ? `Log at ${clockText(on.time)}` : `Log on ${on.date === today ? 'today' : dayText(on.date, today)}`}</b>}
        </div>
      )}
    </div>
  )
}

const Turn = ({ left, top, later, label, onClick }: { left: number; top: number; later?: boolean; label: string; onClick: () => void }) => (
  <button type="button" className={later ? 'turn later' : 'turn'} style={{ left, top }} aria-label={label} onClick={onClick}>
    <Arrow />
  </button>
)
