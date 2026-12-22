import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'
import { addDays, daysBetween } from '../data/dates'
import { dayBox } from './Days'
import { gymPlaces, labelSpots } from './places'
import { DAYS } from './useDays'
import type { Gym } from './useGym'

interface Spark {
  x: number; y: number; vx: number; vy: number; size: number; wait: number; color: number
}
const LIFE = 1.05

/** When a workout is logged, sparks jump off the muscles and land on its day. */
export function Sparks({ stage, gym }: { stage: Stage; gym: Gym }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const { burst, today, back } = gym
  const seen = useRef(burst?.key)

  useEffect(() => {
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const el = canvas.current
    const pen = el?.getContext('2d')
    if (!el || !pen || reduced) return

    // You flex.
    document.querySelector('[data-area="health"] .mark')?.animate(
      [{ transform: 'none' }, { transform: 'scale(1.03, 0.98)' }, { transform: 'scale(0.988, 1.016)' }, { transform: 'none' }],
      { duration: 460, easing: 'ease-out' },
    )

    const { days, figure, mirror } = gymPlaces(stage)
    const index = DAYS - 1 - daysBetween(burst.workout.date, addDays(today, -back))
    const box = dayBox(stage, Math.max(0, Math.min(DAYS - 1, index)))
    const goal = { x: box.left + box.width / 2, y: days.top + days.height / 2 }
    const from = labelSpots(stage)
      .filter((s) => burst.workout.muscles.includes(s.muscle))
      // Both halves of the body.
      .flatMap((s) => [s.at, [2 * (s.side === 'left' ? figure.x : mirror.x) - s.at[0], s.at[1]] as [number, number]])
    const sparks: Spark[] = from.flatMap(([x, y]) =>
      Array.from({ length: Math.max(5, Math.round(120 / from.length)) }, () => {
        const a = Math.random() * Math.PI * 2
        const v = 110 + Math.random() * 420
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, size: 2.5 + Math.random() * 5.5, wait: Math.random() * 0.12, color: Math.floor(Math.random() * 4) }
      }),
    )
    const css = getComputedStyle(document.documentElement)
    const colors = ['--c0', '--c0', '--c1', '--paper'].map((n) => css.getPropertyValue(n))
    const sharp = stage.k * window.devicePixelRatio
    el.width = stage.w * sharp
    el.height = stage.h * sharp
    pen.scale(sharp, sharp)

    let frame = 0
    let last = performance.now()
    let t = 0
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      t += dt
      pen.clearRect(0, 0, stage.w, stage.h)
      for (const s of sparks) {
        const age = t - s.wait
        if (age < 0 || age > LIFE) continue
        // First they fly free, then the day pulls them in.
        const pull = Math.max(0, age - 0.24) ** 2 * 420
        s.vx += ((goal.x - s.x) * pull - s.vx * 3.2) * dt
        s.vy += ((goal.y - s.y) * pull - s.vy * 3.2 + (pull ? 0 : 420)) * dt
        const near = Math.hypot(goal.x - s.x, goal.y - s.y)
        s.x += s.vx * dt
        s.y += s.vy * dt
        pen.globalAlpha = Math.min(1, (LIFE - age) * 5, near / 26)
        pen.strokeStyle = colors[s.color]
        pen.lineWidth = s.size
        pen.lineCap = 'round'
        pen.beginPath()
        pen.moveTo(s.x, s.y)
        pen.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03)
        pen.stroke()
      }
      if (t < LIFE + 0.15) frame = requestAnimationFrame(tick)
      else pen.clearRect(0, 0, stage.w, stage.h)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      el.width = 0
    }
    // Only a new log sets it off.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burst])

  return <canvas ref={canvas} className="sparks" style={{ width: stage.w, height: stage.h }} aria-hidden="true" />
}
