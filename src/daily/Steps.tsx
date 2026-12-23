import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dailyAt } from '../day/theme'
import type { Stage } from '../layout'
import { reducedMotion } from '../motion'
import { kmOf, kmText } from '../steps/walks'
import { Amount } from './Amount'
import { AIR, HEADING, pathIn, roomFor, STEPS, type Box } from './places'
import { Strides } from './strides'
import type { Habits } from './useHabits'

const ROWS = 3
/** Your steps, as the way you walked. Its end is pulled along, or a click puts it somewhere. */
export function StepsPath({ stage, habits, hour, box }: { stage: Stage; habits: Habits; hour: number; box: Box }) {
  const { day, on, pulling, trip } = habits
  const value = habits.amount('steps', day)
  const target = habits.aimOn('steps', day)
  /** How long the path is stays while you pull. */
  const [held, setHeld] = useState<number | null>(null)
  const most = held ?? roomFor(Math.max(value, (target ?? 0) * 1.05), STEPS)
  const each = most / 100
  const height = box.height - HEADING - 34
  const path = useMemo(() => pathIn(box.width, height, ROWS), [box.width, height])
  const canvas = useRef<HTMLCanvasElement>(null)
  const strides = useRef<Strides>(null)
  const [near, setNear] = useState<{ x: number; y: number; value: number } | null>(null)
  const colours = useMemo(() => dailyAt(hour), [hour])
  const spots = useMemo(() => Array.from({ length: 100 }, (_, i) => {
    const p = path.at((i + 0.5) / 100)
    return { ...p, x: p.x + AIR, y: p.y + AIR }
  }), [path])

  useLayoutEffect(() => {
    strides.current = new Strides(canvas.current!)
    return () => strides.current?.stop()
  }, [])
  useLayoutEffect(() => {
    const s = strides.current!
    s.still = reducedMotion()
    s.held = held !== null
    s.resize(box.width + 2 * AIR, height + 2 * AIR, Math.min(2.5, stage.k * window.devicePixelRatio))
    s.set({ spots, count: value / each, target: target === null ? null : target / each, ink: colours.ink, quiet: colours.quiet, full: colours.full, low: 4, high: Math.min(17, path.pitch * 0.3) })
  }, [spots, value, each, target, colours, held, box.width, height, stage.k, path.pitch])

  /** Where on the path the pointer is, in hundreds. */
  const at = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect()
    const [x, y] = [(e.clientX - r.left) / stage.k - AIR, (e.clientY - r.top) / stage.k - AIR]
    const { share } = path.near(x, y)
    return { x, y, value: Math.min(most, Math.round((share * most) / each) * each) }
  }
  const live = day === on
  const grab = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.preventDefault()
    setHeld(most)
    let to = at(e)
    const show = (p: typeof to) => {
      to = p
      setNear(p)
      strides.current?.point({ x: p.x + AIR, y: p.y + AIR })
      habits.put('steps', p.value, { done: false })
    }
    show(to)
    const move = (ev: PointerEvent) => show(at(ev))
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setHeld(null)
      setNear(null)
      strides.current?.point(null)
      habits.put('steps', to.value)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  useEffect(() => () => strides.current?.stop(), [])
  const end = path.at(Math.min(1, value / most))
  const thousands = most / 10
  const { now, km, done } = trip
  return (
    <section className="habit" style={{ ...box }} aria-label="Steps">
      <Amount habits={habits} what="steps" value={value} />
      <div
        className="walked" style={{ top: HEADING, height }} data-held={held !== null || undefined} data-off={!live || undefined}
        onPointerMove={(e) => { if (held !== null) return; const p = at(e); setNear(p); strides.current?.point({ x: p.x + AIR, y: p.y + AIR }) }}
        onPointerLeave={() => { if (held !== null) return; setNear(null); strides.current?.point(null) }}
        onPointerDown={grab}
      >
        <canvas ref={canvas} style={{ left: -AIR, top: -AIR, width: box.width + 2 * AIR, height: height + 2 * AIR }} />
        {Array.from({ length: 10 }, (_, i) => i + 1).map((i) => {
          const p = path.at(i / 10)
          // Round a turn there is no room for a number.
          return Math.abs(p.dy) < 0.3 && <i key={i} className="mile" style={{ left: p.x, top: p.y + Math.min(17, path.pitch * 0.3) + 5 }}>{((i * thousands) / 1000).toLocaleString()}k</i>
        })}
        <span
          className="walk-end" role="slider" tabIndex={0} data-arrows aria-label="Steps" aria-valuemin={0} aria-valuemax={most} aria-valuenow={value} aria-valuetext={`${value.toLocaleString()} steps`}
          style={{ transform: `translate(${end.x}px, ${end.y}px)` }}
          onKeyDown={(e) => {
            const by = { ArrowRight: 100, ArrowUp: 1000, ArrowLeft: -100, ArrowDown: -1000 }[e.key]
            if (!by) return
            e.preventDefault()
            habits.put('steps', value + by)
          }}
        ><i /></span>
        {near && (pulling || live) && <b className="at-hand" style={{ left: near.x, top: near.y }}>{near.value.toLocaleString()}</b>}
      </div>
      <p className="trip">
        {value > 0 && <span>About {kmText(kmOf(value))} km</span>}
        {now && km > 0 && <><span>{now.name}: {kmText(km)} of {kmText(now.km)} km</span><i><i style={{ width: `${Math.min(100, (km / now.km) * 100)}%` }} /></i></>}
        {!now && done.length > 0 && <span>Every long walk, end to end</span>}
      </p>
    </section>
  )
}
