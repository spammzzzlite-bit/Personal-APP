import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { still } from '../calendar/Answers'
import { dailyAt } from '../day/theme'
import type { Stage } from '../layout'
import { reducedMotion } from '../motion'
import { Amount } from './Amount'
import { AIR, HEADING, LITRES, roomFor, type Box } from './places'
import { mlText, type Habits } from './useHabits'
import { Water } from './water'

const POURS = [250, 500, 1000]
/** What you drank, as a glass. Pull its surface, click a height, or pour some in. */
export function Glass({ stage, habits, hour, box }: { stage: Stage; habits: Habits; hour: number; box: Box }) {
  const { day, on } = habits
  const value = habits.amount('water', day)
  const target = habits.aimOn('water', day)
  const [held, setHeld] = useState<number | null>(null)
  const most = held ?? roomFor(Math.max(value, (target ?? 0) * 1.02), LITRES)
  const height = box.height - HEADING - 46
  const canvas = useRef<HTMLCanvasElement>(null)
  const water = useRef<Water>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [near, setNear] = useState<number | null>(null)
  const colours = useMemo(() => dailyAt(hour), [hour])
  const [top, bottom] = [46 + AIR, height + AIR - 2]

  useLayoutEffect(() => {
    water.current = new Water(canvas.current!)
    return () => water.current?.stop()
  }, [])
  useLayoutEffect(() => {
    const w = water.current!
    w.still = reducedMotion()
    w.held = held !== null
    w.resize(box.width + 2 * AIR, height + 2 * AIR, Math.min(2.5, stage.k * window.devicePixelRatio))
    const by = most > 10_000 ? 2000 : most > 5000 ? 1000 : 500
    const marks = Array.from({ length: Math.floor(most / by) }, (_, i) => ({ share: ((i + 1) * by) / most, name: ((i + 1) * by) % 1000 ? '' : mlText((i + 1) * by) }))
    w.set({ x0: AIR + 2, x1: AIR + box.width - 2, top, bottom, taper: 20, share: value / most, target: target === null ? null : target / most, marks, ...colours, font: "600 13px 'Instrument Sans Variable', sans-serif" })
  }, [value, most, target, colours, held, box.width, height, stage.k, top, bottom])

  const at = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect()
    const [x, y] = [(e.clientX - r.left) / stage.k, (e.clientY - r.top) / stage.k]
    return { x, y, value: Math.min(most, Math.max(0, Math.round((((bottom - y) / (bottom - top)) * most) / 50) * 50)) }
  }
  const live = day === on
  const grab = (e: React.PointerEvent) => {
    if (e.button || !live) return
    e.preventDefault()
    setHeld(most)
    let to = at(e).value
    const show = (p: ReturnType<typeof at>) => {
      to = p.value
      setNear(p.y)
      if (last.current) water.current?.touch(p.x, p.y, (p.x - last.current.x) * 1.6, 0)
      last.current = p
      habits.put('water', to, { done: false })
    }
    show(at(e))
    const move = (ev: PointerEvent) => show(at(ev))
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setHeld(null)
      setNear(null)
      last.current = null
      habits.put('water', to)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const shown = near !== null && live ? Math.min(most, Math.max(0, Math.round((((bottom - near) / (bottom - top)) * most) / 50) * 50)) : null
  return (
    <section className="habit" style={{ ...box }} aria-label="Water">
      <Amount habits={habits} what="water" value={value} />
      <div
        className="glass" style={{ top: HEADING, height }} data-held={held !== null || undefined} data-off={!live || undefined}
        role="slider" tabIndex={0} data-arrows aria-label="Water" aria-valuemin={0} aria-valuemax={most} aria-valuenow={value} aria-valuetext={mlText(value)}
        onKeyDown={(e) => {
          const by = { ArrowUp: 250, ArrowRight: 50, ArrowDown: -250, ArrowLeft: -50 }[e.key]
          if (!by) return
          e.preventDefault()
          habits.put('water', value + by)
        }}
        onPointerMove={(e) => {
          if (held !== null) return
          const p = at(e)
          setNear(p.y)
          if (last.current) water.current?.touch(p.x, p.y, p.x - last.current.x, p.y - last.current.y)
          last.current = p
        }}
        onPointerLeave={() => { if (held !== null) return; setNear(null); last.current = null }}
        onPointerDown={grab}
      >
        <canvas ref={canvas} style={{ left: -AIR, top: -AIR, width: box.width + 2 * AIR, height: height + 2 * AIR }} />
        {shown !== null && <b className="at-hand" data-side style={{ left: 12, top: near! - AIR }}>{mlText(shown)}</b>}
      </div>
      <div className="pours">
        {POURS.map((ml) => <button key={ml} type="button" className="pour" disabled={!live} aria-label={`Add ${mlText(ml)}`} {...still} onClick={() => habits.put('water', value + ml)}>+{ml < 1000 ? ml : '1 l'}</button>)}
      </div>
    </section>
  )
}
