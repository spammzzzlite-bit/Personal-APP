import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'
import { FoodArt } from '../art/Foods'
import { aboutTime } from '../health/workouts'
import { Dish, lay } from './Dish'
import { eaten, massOf, mealsOn, sumText } from './meals'
import { radii, settle, type Body } from './pack'
import { foodPlaces } from './places'
import type { FoodState } from './useFood'

interface Thing {
  key: string
  r: number
  /** The room it takes, with what is written under it. */
  room: number
  /** Where the writing under it goes. */
  foot: number
  art: ReactNode
  /** Written on the pill beside it. */
  pill: string
  /** Written under it, always. */
  under?: string
  label: string
  /** How much of it there is; only foods you are checking can be pulled bigger. */
  times?: number
}
interface Lying extends Body {
  /** The size it is growing to. */
  to: number
  /** Seconds since it landed. */
  age: number
}
const INSTANT = 9

/** What is on the plate: the foods you are checking, or the day's meals. All of it can be moved about and thrown off. */
export function Plate({ stage, food }: { stage: Stage; food: FoodState }) {
  const { draft, meals, day, near, chosen, spots, asking, photo } = food
  const { plate, inner } = foodPlaces(stage)
  const reduced = useReducedMotion() ?? false

  const things = useMemo<Thing[]>(() => {
    if (draft) {
      const sizes = radii(draft.items.map((i) => ({ mass: massOf(i.food), times: i.times })), inner)
      return draft.items.map((i, n) => {
        const now = eaten(i)
        const pill = now.amount || now.name || 'Food'
        return {
          key: i.key, r: sizes[n], room: sizes[n], foot: 0, times: i.times, pill,
          art: <FoodArt id={i.food.drawing} r={sizes[n]} />,
          label: `${now.name}, ${pill}. Up and down arrow keys change how much, Delete takes it off.`,
        }
      })
    }
    const list = mealsOn(meals, day)
    const sizes = radii(list.map((m) => ({ mass: m.foods.reduce((sum, f) => sum + massOf(f), 0), times: 1 })), inner, { fill: 0.5, least: 0.2, most: 0.5 })
    return list.map((m, n) => ({
      key: m.id, r: sizes[n], room: sizes[n] + 9, foot: Math.max(0, ...lay(m.foods, sizes[n]).map((b) => b.y + b.r)) + 15, art: <Dish foods={m.foods} r={sizes[n]} />, pill: m.name, under: aboutTime(m.time, m.rough),
      label: `${m.name}, ${aboutTime(m.time, m.rough)}, ${sumText(m.foods)}. Enter opens it, Delete deletes it.`,
    }))
  }, [draft, meals, day, inner])

  const bodies = useRef(new Map<string, Lying>())
  const els = useRef(new Map<string, SVGGElement>())
  const over = useRef<SVGGElement>(null)
  const ghosts = useRef<SVGGElement>(null)
  const frame = useRef(0)
  const latest = useRef({ things, inner, plate, near, reduced })
  latest.current = { things, inner, plate, near, reduced }

  /** Runs only while something moves. */
  const wake = useCallback(() => {
    if (frame.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const { things: list, inner: R, plate: p, near: at } = latest.current
      const lying = list.map((t) => bodies.current.get(t.key)!).filter(Boolean)
      let awake = settle(lying, R) > 0.06
      for (const t of list) {
        const b = bodies.current.get(t.key)
        const el = els.current.get(t.key)
        if (!b || !el) continue
        b.age += dt
        b.r += (b.to - b.r) * Math.min(1, dt * 14)
        if (b.age < 0.6 || Math.abs(b.to - b.r) > 0.1 || b.held) awake = true
        // It drops onto the plate and gives a little.
        const fall = b.age < 0.6 ? 1 + 0.9 * Math.exp(-b.age * 13) * Math.cos(b.age * 17) : 1
        const grow = (b.r / t.room) * (b.held ? 1.06 : 1) * fall
        el.setAttribute('transform', `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) scale(${grow.toFixed(4)})`)
        el.style.opacity = String(Math.min(1, b.age * 12))
        spots.current.set(t.key, { x: p.x + b.x, y: p.y + b.y })
        if (at === t.key) over.current?.setAttribute('transform', `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)})`)
      }
      frame.current = awake ? requestAnimationFrame(tick) : 0
    }
    frame.current = requestAnimationFrame(tick)
  }, [spots])
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  const first = useRef(true)
  useLayoutEffect(() => {
    const map = bodies.current
    const here = new Set(things.map((t) => t.key))
    for (const [key, b] of map) {
      if (here.has(key)) continue
      // It is gone at once; what you see leaving is only its picture.
      const el = els.current.get(key)
      map.delete(key)
      els.current.delete(key)
      spots.current.delete(key)
      if (!el || !ghosts.current || latest.current.reduced) continue
      const thrown = Math.hypot(b.x, b.y) > inner
      const far = thrown ? 1.9 : 1
      ghosts.current.append(el)
      const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) scale(${s})`
      el.animate([{ transform: at(b.x, b.y, 1), opacity: 1 }, { transform: at(b.x * far, b.y * far + (thrown ? 160 : 0), thrown ? 0.7 : 0.3), opacity: 0 }], { duration: thrown ? 420 : 200, easing: 'ease-in' }).onfinish = () => el.remove()
    }
    things.forEach((t, i) => {
      const b = map.get(t.key)
      if (b) return void (b.to = t.room)
      // It lands where there is most room.
      const others = [...map.values()]
      let best = { x: 0, y: 0, room: -Infinity }
      for (let n = 0; n < 40; n++) {
        const [d, a] = [Math.max(0, inner - t.room) * Math.sqrt((n + 0.5) / 40), n * 2.4 + 3.6]
        const [x, y] = [Math.cos(a) * d, Math.sin(a) * d]
        const room = Math.min(inner, ...others.map((o) => Math.hypot(o.x - x, o.y - y) - o.r - t.room)) - d * 0.02
        if (room > best.room) best = { x, y, room }
      }
      map.set(t.key, { x: best.x + i * 0.01, y: best.y, r: t.room, to: t.room, age: first.current || reduced ? INSTANT : 0 })
    })
    if (first.current || reduced) {
      const list = things.map((t) => map.get(t.key)!)
      for (const b of list) b.r = b.to
      for (let n = 0; n < 120; n++) settle(list, inner)
    }
    first.current = false
    wake()
  }, [things, inner, reduced, wake, spots])
  useEffect(wake, [near, plate.x, plate.y, wake])

  /** Pointing at something stays a moment, so you can reach its handle. */
  const leaving = useRef(0)
  const point = (key: string | null) => {
    clearTimeout(leaving.current)
    if (key) food.setNear(key)
    else leaving.current = window.setTimeout(() => food.setNear(null), 140)
  }

  const away = (key: string) => {
    const meal = meals.find((m) => m.id === key)
    if (draft) food.throwOff(key)
    else if (meal) food.remove(meal)
  }
  const grab = (key: string) => (e: React.PointerEvent<SVGGElement>) => {
    if (e.button) return
    const b = bodies.current.get(key)!
    const start = { x: e.clientX, y: e.clientY, bx: b.x, by: b.y }
    let moved = false
    const speed = { x: 0, y: 0, at: performance.now(), px: e.clientX, py: e.clientY }
    const move = (ev: PointerEvent) => {
      const [dx, dy] = [ev.clientX - start.x, ev.clientY - start.y]
      if (!moved && Math.hypot(dx, dy) < 5) return
      moved = true
      b.held = true
      b.x = start.bx + dx / stage.k
      b.y = start.by + dy / stage.k
      const now = performance.now()
      const dt = Math.max(1, now - speed.at)
      speed.x = ((ev.clientX - speed.px) / dt / stage.k) * 1000
      speed.y = ((ev.clientY - speed.py) / dt / stage.k) * 1000
      Object.assign(speed, { at: now, px: ev.clientX, py: ev.clientY })
      els.current.get(key)?.setAttribute('data-off', String(Math.hypot(b.x, b.y) > inner * 1.04))
      wake()
    }
    const end = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      b.held = false
      els.current.get(key)?.removeAttribute('data-off')
      if (ev.type === 'pointercancel') return wake()
      if (!moved) return draft ? undefined : food.pick(key)
      // Let go outside, or thrown that way.
      const still = performance.now() - speed.at > 90
      const [x, y] = still ? [b.x, b.y] : [b.x + speed.x * 0.12, b.y + speed.y * 0.12]
      if (Math.hypot(x, y) > inner * 1.04) {
        Object.assign(b, { x, y })
        away(key)
      }
      wake()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const wheel = useRef(0)
  const current = things.find((t) => t.key === near)
  /** Pulling the ring: twice the area is twice as much. */
  const pull = (t: Thing) => (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const b = bodies.current.get(t.key)!
    const from = (ev: { clientX: number; clientY: number }) => Math.hypot(ev.clientX / stage.k - plate.x - b.x, ev.clientY / stage.k - plate.y - b.y)
    const start = from(e)
    const was = t.times!
    const move = (ev: PointerEvent) => {
      clearTimeout(leaving.current)
      food.portion(t.key, was * (from(ev) / start) ** 2)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('pulling')
    }
    document.documentElement.classList.add('pulling')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const ring = current ? current.r + 13 : 0
  const at = current && bodies.current.get(current.key)
  // The pill goes under it, or above when there is no room left.
  const above = !!at && at.y + ring + 34 > plate.r + (current!.under ? 24 : 0)
  const wide = current ? Math.min(250, current.pill.length * 7.7 + 26) : 0
  return (
    <svg className="fill serving" width={stage.w} height={stage.h}>
      <g transform={`translate(${plate.x} ${plate.y})`}>
        {asking && <circle className="working" r={plate.r * 0.86} pathLength={60} aria-hidden="true" />}
        {photo && (
          <g className="photo" data-small={!!draft?.items.length || undefined} style={{ '--x': `${-plate.r * 0.8}px`, '--y': `${plate.r * 0.74}px` } as React.CSSProperties} aria-hidden="true">
            <clipPath id="photo-cut"><circle r={plate.r * 0.86} /></clipPath>
            <image href={photo.url} x={-plate.r * 0.86} y={-plate.r * 0.86} width={plate.r * 1.72} height={plate.r * 1.72} preserveAspectRatio="xMidYMid slice" clipPath="url(#photo-cut)" />
            <circle className="photo-rim" r={plate.r * 0.86} />
          </g>
        )}
        <g ref={ghosts} aria-hidden="true" />
        {things.map((t) => (
          <g
            key={t.key}
            ref={(el) => void (el && els.current.set(t.key, el))}
            className="thing-on"
            role="button"
            tabIndex={0}
            data-arrows
            aria-label={t.label}
            aria-pressed={draft ? undefined : chosen === t.key}
            data-near={near === t.key || undefined}
            data-dim={(chosen && chosen !== t.key && !draft && near !== t.key) || undefined}
            style={{ opacity: 0 }}
            onPointerEnter={() => point(t.key)}
            onPointerLeave={() => point(null)}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && food.setNear(t.key)}
            onBlur={() => food.setNear(null)}
            onPointerDown={grab(t.key)}
            onWheel={(e) => {
              if (t.times === undefined) return
              wheel.current -= e.deltaY
              const by = Math.trunc(wheel.current / 60)
              wheel.current -= by * 60
              if (by) food.portion(t.key, t.times + Math.sign(by) * 0.25)
            }}
            onKeyDown={(e) => {
              const by = { ArrowUp: 0.25, ArrowRight: 0.25, '+': 0.25, ArrowDown: -0.25, ArrowLeft: -0.25, '-': -0.25 }[e.key]
              if (e.key === 'Delete' || e.key === 'Backspace') away(t.key)
              else if (by && t.times !== undefined) food.portion(t.key, t.times + by)
              else if (!draft && (e.key === 'Enter' || e.key === ' ')) food.pick(t.key)
              else return
              e.preventDefault()
              e.stopPropagation()
            }}
          >
            <circle className="reach" r={t.r} />
            {t.art}
            {t.under && <text className="under-dish" y={t.foot}>{t.under}</text>}
          </g>
        ))}
        {current && (
          <g ref={over} className="over" transform={at && `translate(${at.x} ${at.y})`}>
            {current.times !== undefined && (
              <>
                <circle className="reach-ring" r={ring + 4} onPointerEnter={() => point(current.key)} onPointerLeave={() => point(null)} />
                <circle className="pull-ring" r={ring} />
                <g className="pull" transform={`translate(${ring * 0.707} ${ring * 0.707})`} onPointerEnter={() => point(current.key)} onPointerLeave={() => point(null)} onPointerDown={pull(current)}>
                  <circle className="reach" r={20} />
                  <circle className="pull-knob" r={11} />
                </g>
              </>
            )}
            <g className="pill" transform={`translate(0 ${above ? -ring - 22 : current.under ? current.foot + 24 : ring + 22})`}>
              <rect x={-wide / 2} y={-14} width={wide} height={28} rx={14} />
              <text y={5}>{current.pill.length > 30 ? `${current.pill.slice(0, 29)}…` : current.pill}</text>
            </g>
          </g>
        )}
      </g>
    </svg>
  )
}
