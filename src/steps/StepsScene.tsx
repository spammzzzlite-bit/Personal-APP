import { useLayoutEffect, useMemo, useRef } from 'react'
import type { MotionValue } from 'motion/react'
import type { Stage } from '../layout'
import { useFrame } from '../motion'
import { Print } from '../art/Gym'
import { addDays } from '../data/dates'
import { dayBox } from '../health/Days'
import { flagUp } from '../health/notes'
import { DAYS } from '../health/useDays'
import { stepsPlaces, CLOUD } from './path'
import type { StepsState } from './useSteps'

/** What is behind you in Steps: a mountain for each of the days below, the hill, and the path as far as you have walked. */
export function StepsScene({ stage, steps, walk }: { stage: Stage; steps: StepsState; walk: MotionValue<number> }) {
  const { items, targets, today, day, back, goal } = { ...steps, targets: steps.store.targets }
  const p = useMemo(() => stepsPlaces(stage), [stage])
  const { ground, all, prints } = useMemo(() => {
    const prints: { x: number; y: number; at: number; turn: number; size: number }[] = []
    // Steps get shorter towards the top, where everything is further away.
    for (let at = 0.012, i = 0; at < 0.97; i++) {
      const s = p.point(at)
      const side = (i % 2 ? 1 : -1) * p.half(s.near) * 0.34
      prints.push({ x: s.x - Math.sin(s.turn) * side, y: s.y + Math.cos(s.turn) * side * 0.62, at, turn: (s.turn * 180) / Math.PI + 90, size: 0.17 + s.near * 0.32 })
      at += 0.0075 + s.near * 0.0105
    }
    return { ground: p.ribbon(1, 5), all: p.ribbon(1), prints }
  }, [p])

  const end = addDays(today, -back)
  /** One mountain a day. The high ones stand behind the low ones. */
  const peaks = useMemo(() => {
    const on = new Map(items.map((s) => [s.date, s]))
    const days = Array.from({ length: DAYS }, (_, i) => on.get(addDays(end, i - DAYS + 1)) ?? null)
    // One very long day doesn't make hills of all the others.
    const most = Math.min(goal * 2, Math.max(goal * 1.3, ...days.map((d) => d?.count ?? 0)))
    const { width } = dayBox(stage, 0)
    const foot = p.floor + 10
    return days.map((log, i) => {
      const x = dayBox(stage, i).left + width / 2
      const y = p.floor - 22 - (log ? 16 + Math.min(1.08, log.count / most) * (p.floor - 388) : 0)
      const half = width * (log ? 1.25 + (0.75 * (p.floor - y)) / 240 : 1.2)
      // A little crooked, each in its own way.
      const lean = Math.sin(i * 12.9) * width * 0.14
      const front = `M${x - half} ${foot}L${x - half * 0.42 + lean} ${y + (foot - y) * 0.37}L${x - 6} ${y + 7}Q${x} ${y - 3} ${x + 6} ${y + 7}L${x + half * 0.42 + lean} ${y + (foot - y) * 0.43}L${x + half} ${foot}Z`
      const side = `M${x + 1} ${y + 2}Q${x + 3} ${y + 2} ${x + 6} ${y + 7}L${x + half * 0.42 + lean} ${y + (foot - y) * 0.43}L${x + half} ${foot}H${x + half * 0.3}L${x + lean * 0.4 - 4} ${y + (foot - y) * 0.52}L${x + 7} ${y + (foot - y) * 0.3}Z`
      return { i, log, x, y, front, side, flag: !!log && flagUp(log, targets) }
    })
  }, [items, targets, end, goal, stage, p])

  const walked = useRef<SVGPathElement>(null)
  const marks = useRef<(SVGGElement | null)[]>([])
  const puffs = useRef<(SVGPathElement | null)[]>([])
  const last = useRef(-1)
  useLayoutEffect(() => {
    last.current = -1
  }, [p])
  useFrame(() => {
    const now = walk.get()
    if (now === last.current) return
    last.current = now
    walked.current?.setAttribute('d', now > 0.004 ? p.ribbon(Math.min(1, now)) : '')
    prints.forEach((m, i) => {
      const el = marks.current[i]
      const on = String(m.at < now - 0.008)
      if (el && el.dataset.on !== on) el.dataset.on = on
    })
    puffs.current.forEach((el, i) => {
      const on = String(now > 1 + (i + 0.4) * CLOUD)
      if (el && el.dataset.on !== on) el.dataset.on = on
    })
  })

  return (
    <svg className="fill steps-scene" width={stage.w} height={stage.h} aria-hidden="true">
      {peaks.map((k) => (
        <g key={k.i} className="peak" data-here={(k.log?.date === day && day !== today) || undefined}>
          <path className="front" style={{ d: `path("${k.front}")` } as React.CSSProperties} />
          <path className="side" style={{ d: `path("${k.side}")` } as React.CSSProperties} />
        </g>
      ))}
      {peaks.map((k) => k.flag && (
        <path key={k.log!.date} className="peak-flag" d={`M${k.x} ${k.y + 2}V${k.y - 21}L${k.x + 13} ${k.y - 16}L${k.x} ${k.y - 10}`} />
      ))}
      {p.clouds.map((c, i) => (
        <path key={i} ref={(el) => void (puffs.current[i] = el)} className="over-cloud" d="M-26 13C-37 13 -38 0 -27 -1C-26 -10 -11 -11 -5 -5C3 -12 21 -9 21 1C33 0 35 13 23 13Z" transform={`translate(${c.x} ${c.y})`} />
      ))}
      <path className="hill-body" d={p.land} />
      <path className="path-edge" d={ground} />
      <path className="path-bed" d={all} />
      <path ref={walked} className="path-walked" />
      {prints.map((m, i) => (
        <g key={i} ref={(el) => void (marks.current[i] = el)} className="print" transform={`translate(${m.x.toFixed(1)} ${m.y.toFixed(1)}) rotate(${m.turn.toFixed(0)}) scale(${(m.size * (i % 2 ? 1 : -1)).toFixed(3)} ${m.size.toFixed(3)})`}><Print filled /></g>
      ))}
    </svg>
  )
}
