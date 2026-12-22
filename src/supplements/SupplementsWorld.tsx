import { useEffect, useMemo, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Supplement } from '../data/format'
import type { Stage } from '../layout'
import { daysBetween } from '../data/dates'
import { DayRow } from '../health/Days'
import { cheer } from '../health/party'
import { clockText } from '../health/workouts'
import { amountText, Pill } from './kinds'
import { supplementPlaces } from './places'
import { dosesOn, type SupplementState } from './useSupplements'

/** The angle each one floats at. Never straight below you, where the days are. */
export const angleOf = (i: number, n: number) => (n === 1 ? -0.5 : -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n) + (i * 2 * Math.PI) / n)

/** The rays of the sun. Each of your supplements has its own share of them, and they light when you take it. */
export function Rays({ stage, supplements }: { stage: Stage; supplements: SupplementState }) {
  const { list, taken } = supplements
  const { sun, ring } = supplementPlaces(stage)
  const n = list.length
  const each = n ? Math.max(1, Math.round(28 / n)) : 28
  const count = n ? each * n : 28
  const has = new Set(taken.map((d) => d.supplement))
  const all = n > 0 && list.every((s) => has.has(s.id))
  return (
    <svg className="rays" data-all={all || undefined} viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: count }, (_, k) => {
        const i = Math.floor(k / each)
        const step = (2 * Math.PI) / count
        const a = n ? angleOf(i, n) + (k - i * each - (each - 1) / 2) * step : k * step
        const reach = (100 / sun.r) / Math.hypot(Math.cos(a) / ring.rx, Math.sin(a) / ring.ry)
        // The upper ones end before the words of what floats there.
        const long = (k % 2 ? 0.58 : 0.67) * (Math.sin(a) < -0.4 && Math.abs(Math.cos(a)) > 0.15 ? 0.86 : 1)
        const lit = n > 0 && has.has(list[i].id)
        const [w, out] = lit ? [Math.min(11, 150 / count + 5), reach * long] : [3.4, 114 + (reach * long - 114) * 0.3]
        return <rect key={`${n}-${k}`} className="ray" data-lit={lit || undefined} transform={`rotate(${((a * 180) / Math.PI).toFixed(2)})`} style={{ x: 114, y: -w / 2, width: Math.max(4, out - 114), height: w, rx: w / 2 } as React.CSSProperties} />
      })}
    </svg>
  )
}

/** You in the sun, and your supplements around you. */
export function SupplementsWorld({ stage, supplements }: { stage: Stage; supplements: SupplementState }) {
  const { list, taken, day, today, pinned, back, doses, burst, open } = supplements
  const { sun, ring, figure } = supplementPlaces(stage)
  const reduced = useReducedMotion()
  const n = list.length
  const size = Math.max(58, Math.min(94, 640 / Math.max(6, n)))
  const items = useRef(new Map<string, HTMLButtonElement>())
  const mouth = { x: figure.x, y: figure.y - 706 * figure.scale }
  // The lowest ones keep their words above the days.
  const lowest = supplementPlaces(stage).floor - size / 2 - 58
  const spot = (i: number) => ({ x: sun.x + ring.rx * Math.cos(angleOf(i, n)), y: Math.min(lowest, sun.y + ring.ry * Math.sin(angleOf(i, n))) })

  const seen = useRef(burst?.key)
  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const i = list.findIndex((s) => s.id === burst.id)
    const art = items.current.get(burst.id)?.querySelector('svg')
    if (i < 0 || !art || reduced) return
    // It flies to you, and a fresh one takes its place.
    const from = spot(i)
    const flying = art.cloneNode(true) as SVGElement
    flying.classList.add('flying')
    art.closest('.world')!.append(flying)
    const at = (x: number, y: number, s: number, turn: number) => `translate(${x - size / 2}px, ${y - size / 2}px) scale(${s}) rotate(${turn}deg)`
    const flight = flying.animate(
      [
        { transform: at(from.x, from.y, 1, 0), easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { transform: at((from.x + mouth.x) / 2, Math.min(from.y, mouth.y) - 46, 1.12, 160), offset: 0.52, easing: 'cubic-bezier(0.4, 0, 0.8, 0.7)' },
        { transform: at(mouth.x, mouth.y, 0.2, 340) },
      ],
      { duration: 460 },
    )
    flight.onfinish = () => {
      flying.remove()
      cheer({ ...mouth, size: 'puff', colors: ['c0', 'paper', `food-${list[i].tint}`] })
      if (burst.big) setTimeout(() => cheer({ x: sun.x, y: sun.y - 30, size: 'big' }), 420)
    }
    return () => {
      flight.cancel()
      flying.remove()
    }
  }, [burst])

  const byDate = useMemo(() => {
    const out = new Map<string, typeof doses>()
    for (const d of doses) if (!out.has(d.date)) out.set(d.date, dosesOn(doses, d.date))
    return out
  }, [doses])
  const editing = open?.kind === 'item' ? open : null
  return (
    <>
      {list.map((s, i) => {
        const { x, y } = spot(i)
        const mine = taken.filter((d) => d.supplement === s.id)
        const look: Pick<Supplement, 'drawing' | 'tint' | 'name'> = editing?.of?.id === s.id ? editing : s
        return (
          <div key={s.id} className="float" data-taken={mine.length > 0 || undefined} data-top={(y < sun.y && Math.abs(x - sun.x) < 40) || undefined} style={{ left: x, top: y, '--size': `${size}px`, '--late': `${(i * -1.37).toFixed(2)}s` } as React.CSSProperties}>
            <button
              ref={(el) => void (el ? items.current.set(s.id, el) : items.current.delete(s.id))}
              type="button" className="take" aria-label={`Log ${s.name}${s.amount === null ? '' : `, ${amountText(s)}`}`}
              onPointerDown={(e) => e.preventDefault()} onClick={() => supplements.take(s)}
            >
              <i className="halo" />
              <svg key={mine.length} width={size} height={size} viewBox="-60 -60 120 120" aria-hidden="true"><Pill drawing={look.drawing} tint={look.tint} /></svg>
              {mine.length > 1 && <em>×{mine.length}</em>}
              <b>{look.name || s.name}</b>
              <span>{mine.length ? `${clockText(mine.at(-1)!.time)}` : amountText(s)}</span>
            </button>
            <button type="button" className="change" aria-label={`Change ${s.name}`} title="Change" onClick={() => supplements.edit(s)}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 15L4 11L12 3L15 6L7 14Z" /></svg>
            </button>
          </div>
        )
      })}
      <DayRow
        stage={stage} today={today} back={back} here={open?.kind === 'dose' ? open.date : pinned ?? today} pinned={pinned} burst={burst}
        setHovered={(date) => (!open || !date) && supplements.setHovered(date)} setBack={supplements.setBack} choose={supplements.choose}
        board={(date) => {
          const done = byDate.get(date) ?? []
          return {
            tone: 'dosed', done: done.length > 0, later: daysBetween(date, day) < 0, names: done.map((d) => d.name).join(', '),
            children: done.length > 0 && <span className="had" aria-hidden="true">{done.slice(0, 7).map((d) => <i key={d.id} style={{ width: 6, flex: '0 0 6px', background: `var(--food-${d.tint})` }} />)}</span>,
          }
        }}
      />
    </>
  )
}
