import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { animate, motionValue, useReducedMotion } from 'motion/react'
import type { Stage } from '../layout'
import { clamp, lerp, useFrame } from '../motion'
import { daysBetween, dayText } from '../data/dates'
import { DayRow } from '../health/Days'
import { cheer } from '../health/party'
import type { Moving } from '../health/sides'
import { weightPlaces } from './places'
import { cloudsTo, trendAt, valueIn, weightText } from './trend'
import type { WeightState } from './useWeight'

const FLY = { type: 'spring', stiffness: 60, damping: 13, mass: 1, restDelta: 0.05 } as const
const GLIDE = { type: 'spring', stiffness: 90, damping: 20, restDelta: 0.002 } as const
const RANGES = [{ days: 28, name: '4 weeks' }, { days: 91, name: '3 months' }, { days: 365, name: '1 year' }]
const cloud = 'M-34 15C-48 15 -50 -3 -36 -5C-36 -19 -16 -24 -7 -15C1 -27 23 -24 25 -9C42 -12 49 15 32 15Z'

/** The sky you fly through. Your height is your weight, and the line behind you is how you got here. */
export function WeightWorld({ stage, weight, balloon, active }: { stage: Stage; weight: WeightState; balloon: Moving['balloon']; active: boolean }) {
  const { spots, today, day, draft, value, target, unit, burst, back, items, pinned } = weight
  const p = weightPlaces(stage)
  const reduced = useReducedMotion() ?? false
  const [range, setRange] = useState(28)
  const [near, setNear] = useState<string | null>(null)
  const [held, setHeld] = useState<'balloon' | 'target' | null>(null)

  const ago = (date: string) => daysBetween(today, date)
  const first = spots.length ? ago(spots[0].date) : 0
  const at = draft && !draft.aim ? draft.date : day
  // The sky starts where your weigh-ins start, and always reaches the day you look at.
  const start = -Math.max(Math.min(range - 1, Math.max(9, -first)), -ago(at) + 1)
  const goal = target ? valueIn({ value: target.value!, unit: target.unit! }, unit) : null
  const aimed = draft?.aim ? value : null
  const clouds = useMemo(() => (target ? cloudsTo(target, spots, unit) : []), [target, spots, unit])

  /** The line, a point for every part of a day. */
  const curve = useMemo(() => {
    if (spots.length < 2) return []
    const [a, b] = [Math.max(first, start), ago(spots[spots.length - 1].date)]
    const n = Math.min(160, Math.max(2, Math.round((b - a) * 4)))
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = lerp(a, b, i / n)
      return [x, trendAt(spots, x - first)] as const
    })
  }, [spots, start, first, today])
  const lineAt = (date: string) => {
    if (!spots.length) return null
    return trendAt(spots, clamp(ago(date), first, ago(spots[spots.length - 1].date)) - first)
  }

  const writing = draft && !draft.aim ? value : null
  // The scale follows what is there, but holds still while you pull on something.
  const scale = useRef({ lo: 0, hi: 0 })
  if (!held) {
    const seen = [
      ...spots.filter((s) => ago(s.date) >= start - 1).map((s) => s.value), ...curve.map((c) => c[1]),
      ...[goal, aimed, writing, lineAt(at)].filter((x) => x !== null),
    ]
    if (seen.length) {
      const [lo, hi] = [Math.min(...seen), Math.max(...seen)]
      const least = unit === 'kg' ? 2.4 : 5
      const room = Math.max((least - (hi - lo)) / 2, (hi - lo) * 0.09)
      scale.current = { lo: lo - room, hi: hi + room }
    }
  }
  const { lo, hi } = scale.current
  const [view] = useState(() => ({ lo: motionValue(lo), hi: motionValue(hi), start: motionValue(start) }))
  const yAt = (v: number, a = lo, b = hi) => lerp(p.sky.bottom, p.sky.top, (v - a) / Math.max(1e-6, b - a))
  const valueAt = (y: number) => lerp(lo, hi, (p.sky.bottom - y) / (p.sky.bottom - p.sky.top))
  const xAt = (offset: number, s = start) => lerp(p.from, p.to, (offset - s) / -s)

  const settled = useRef(false)
  useLayoutEffect(() => {
    const move = (v: typeof view.lo, to: number, how: typeof FLY | typeof GLIDE, now: boolean) => {
      if (now) v.jump(to)
      else if (v.get() !== to) animate(v, to, how)
    }
    const now = reduced || !settled.current
    // Coming from an empty sky there is nothing to glide from.
    const fresh = view.hi.get() === 0
    move(view.lo, lo, GLIDE, now || fresh)
    move(view.hi, hi, GLIDE, now || fresh)
    move(view.start, start, GLIDE, now)
    const to = writing ?? lineAt(at)
    move(balloon.x, xAt(ago(at)), FLY, now)
    move(balloon.y, to === null ? p.sky.bottom : clamp(yAt(to), p.sky.top - 24, p.sky.bottom + 8), FLY, now || held === 'balloon')
    settled.current = true
  })

  const line = useRef<SVGPathElement>(null)
  const rest = useRef<SVGPathElement>(null)
  const goalLine = useRef<SVGGElement>(null)
  const goalWords = useRef<HTMLButtonElement>(null)
  const rig = useRef<SVGGElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const dots = useRef(new Map<string, SVGGElement>())
  const puffs = useRef(new Map<number, SVGGElement>())
  const last = useRef('')
  // Everything React changed has to be put in its place again.
  useLayoutEffect(() => {
    last.current = ''
  })
  useFrame(() => {
    const [a, b, s, bx, by] = [view.lo.get(), view.hi.get(), view.start.get(), balloon.x.get(), balloon.y.get()]
    const key = [a, b, s, bx, by].map((v) => v.toFixed(3)).join()
    if (key === last.current) return
    last.current = key
    const y = (v: number) => yAt(v, a, b)
    const x = (o: number) => xAt(o, s)
    line.current?.setAttribute('d', curve.length ? `M${curve.map(([o, v]) => `${x(o).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}` : '')
    const end = spots.at(-1)
    const tail = end && ago(end.date) < 0 ? `M${x(ago(end.date))} ${y(lineAt(end.date)!)}H${x(0)}` : ''
    rest.current?.setAttribute('d', tail)
    for (const spot of spots) {
      const o = ago(spot.date)
      const el = dots.current.get(spot.id)
      if (!el) continue
      el.setAttribute('transform', `translate(${x(o).toFixed(1)} ${y(spot.value).toFixed(1)})`)
      el.style.display = o < s - 0.5 ? 'none' : ''
    }
    clouds.forEach((c, i) => {
      // A cloud you came through lies where that was. The others wait ahead of you.
      const cx = c.date ? x(ago(c.date)) : p.from + (p.to - p.from) * (0.42 + 0.42 * ((i * 0.618 + 0.2) % 1))
      const el = puffs.current.get(c.value)
      if (!el) return
      el.setAttribute('transform', `translate(${cx.toFixed(1)} ${y(c.value).toFixed(1)})`)
      el.style.display = cx < p.from - 10 ? 'none' : ''
    })
    const g = aimed ?? goal
    if (g !== null) {
      const at = clamp(y(g), p.sky.top - 40, p.sky.bottom + 14)
      goalLine.current?.setAttribute('transform', `translate(0 ${at.toFixed(1)})`)
      if (goalWords.current) goalWords.current.style.transform = `translateY(${at.toFixed(1)}px)`
    }
    rig.current?.setAttribute('transform', `translate(${bx.toFixed(2)} ${by.toFixed(2)})`)
    if (tag.current) tag.current.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`
  })

  const seen = useRef(burst?.key)
  const opened = useRef(new Set(clouds.filter((c) => c.open).map((c) => c.value)))
  useEffect(() => {
    const fresh = clouds.filter((c) => c.open && !opened.current.has(c.value))
    opened.current = new Set(clouds.filter((c) => c.open).map((c) => c.value))
    if (!burst || burst.key === seen.current) return
    seen.current = burst.key
    const timer = setTimeout(() => {
      if (burst.big) cheer({ x: balloon.x.get(), y: balloon.y.get() - p.hang, size: 'big' })
      fresh.forEach((c) => {
        const box = puffs.current.get(c.value)?.getBoundingClientRect()
        if (box) cheer({ x: (box.left + box.width / 2) / stage.k, y: (box.top + box.height / 2) / stage.k, size: 'puff', colors: ['paper', 'c0', 'paper', 'c1'] })
      })
    }, 420)
    return () => clearTimeout(timer)
  }, [burst, clouds])

  const pull = (what: 'balloon' | 'target') => (e: React.PointerEvent) => {
    if (e.button || weight.store.problem) return
    e.preventDefault()
    const from = what === 'balloon' ? balloon.y.get() : yAt(aimed ?? goal!)
    const startY = e.clientY
    let moved = false
    const move = (ev: PointerEvent) => {
      const dy = (ev.clientY - startY) / stage.k
      if (!moved && Math.abs(dy) < 4) return
      if (!moved) {
        moved = true
        setHeld(what)
        document.documentElement.classList.add('lifting')
      }
      const y = clamp(from + dy, p.sky.top, p.sky.bottom)
      const text = weightText(valueAt(y))
      if (what === 'balloon') balloon.y.jump(y)
      weight.begin(text, what === 'target' ? { aim: true } : draft && !draft.aim ? {} : { aim: false })
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.documentElement.classList.remove('lifting')
      setHeld(null)
      if (!moved && what === 'target') weight.aim(weightText(goal!))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  const logged = useMemo(() => new Map(items.map((w) => [w.date, w])), [items])
  const dense = -start > 40
  const rim = { x: p.basket.w / 2, y: -p.basket.h / 2 }
  const mouth = p.r * 1.3 - p.hang
  const pointed = near ? spots.find((s) => s.id === near) ?? null : null
  return (
    <>
      <svg className="fill flight" width={stage.w} height={stage.h}>
        <defs>
          <linearGradient id="trail-fade" gradientUnits="userSpaceOnUse" x1={p.from} x2={p.from + (p.to - p.from) * 0.5} y1="0" y2="0">
            <stop offset="0" stopColor="var(--paper)" stopOpacity={0.35} />
            <stop offset="1" stopColor="var(--paper)" />
          </linearGradient>
        </defs>
        {(goal !== null || aimed !== null) && (
          <g ref={goalLine} className="goal-line" data-aiming={!!draft?.aim || undefined}>
            <path d={`M${p.from} 0H${stage.w - 40}`} />
            {goal !== null && <rect className="pull-area" x={p.from} y={-9} width={stage.w - 40 - p.from} height={18} onPointerDown={pull('target')} />}
          </g>
        )}
        {clouds.map((c) => (
          <g key={c.value} ref={(el) => void (el ? puffs.current.set(c.value, el) : puffs.current.delete(c.value))} className="way-cloud" data-open={c.open || undefined}>
            <g><path d={cloud} /><text y={7}>{c.value}</text></g>
          </g>
        ))}
        <path ref={rest} className="trail-rest" />
        <path ref={line} className="trail-line" stroke="url(#trail-fade)" />
        {spots.map((s) => (
          <g
            key={s.id} ref={(el) => void (el ? dots.current.set(s.id, el) : dots.current.delete(s.id))} className="weigh-dot"
            data-near={near === s.id || s.date === day || undefined}
            onPointerEnter={() => setNear(s.id)} onPointerLeave={() => setNear(null)} onClick={() => weight.choose(s.date)}
          >
            <circle className="reach" r={dense ? 7 : 14} />
            <circle className="dot" r={dense ? 3.6 : 6} />
          </g>
        ))}
        <g ref={rig} className="rig">
          <path className="ropes" d={`M${-p.r * 0.19} ${mouth}L${-rim.x + 5} ${rim.y}M${p.r * 0.19} ${mouth}L${rim.x - 5} ${rim.y}M${-p.r * 0.1} ${mouth}L${-rim.x * 0.42} ${rim.y}M${p.r * 0.1} ${mouth}L${rim.x * 0.42} ${rim.y}`} />
          <path key={burst?.key ?? 0} className="flame" data-lit={!!burst || undefined} data-held={held === 'balloon' || undefined} style={{ transformOrigin: `0 ${mouth + 26}px` }} d={`M-9 ${mouth + 24}C-15 ${mouth + 6} -5 ${mouth - 4} 0 ${mouth - 30}C5 ${mouth - 4} 15 ${mouth + 6} 9 ${mouth + 24}Z`} />
          <path className="basket" d={`M${-rim.x} ${rim.y}H${rim.x}L${rim.x - 7} ${-rim.y - 9}Q${rim.x - 8} ${-rim.y} ${rim.x - 17} ${-rim.y}H${-rim.x + 17}Q${-rim.x + 8} ${-rim.y} ${-rim.x + 7} ${-rim.y - 9}Z`} />
          <path className="weave" d={`M${-rim.x + 5} ${rim.y + p.basket.h * 0.4}H${rim.x - 5}M${-rim.x + 7} ${rim.y + p.basket.h * 0.7}H${rim.x - 7}`} />
          <rect className="rim" x={-rim.x - 6} y={rim.y - 5} width={p.basket.w + 12} height={12} rx={6} />
          <g
            className="lift" role="slider" tabIndex={active ? 0 : -1} data-arrows
            aria-label="Weight. Pull the balloon up or down." aria-valuemin={lo} aria-valuemax={hi} aria-valuenow={writing ?? lineAt(at) ?? undefined}
            onPointerDown={pull('balloon')}
            onKeyDown={(e) => {
              const by = { ArrowUp: 0.1, ArrowDown: -0.1 }[e.key]
              const now = writing ?? lineAt(at)
              if (!by || now === null) return
              e.preventDefault()
              weight.begin(weightText(now + by), draft && !draft.aim ? {} : { aim: false })
            }}
          >
            <circle cy={-p.hang} r={p.r} /><rect x={-rim.x - 6} y={-p.hang + p.r * 0.8} width={p.basket.w + 12} height={p.hang - p.r * 0.8 + p.basket.h / 2} />
          </g>
        </g>
      </svg>
      {(writing !== null || held === 'balloon') && (
        <div ref={tag} className="lift-tag"><b style={{ top: -p.hang - 17, bottom: 'auto' }}>{value === null ? '' : `${weightText(value)} ${unit}`}</b></div>
      )}
      {(goal !== null || aimed !== null) && (
        <button ref={goalWords} type="button" className="goal-words" style={{ left: p.from }} onPointerDown={goal !== null ? pull('target') : undefined} onClick={(e) => e.detail === 0 && weight.aim(weightText(aimed ?? goal!))}>
          <Pennant /> Target {weightText(aimed ?? goal!)} {unit}
        </button>
      )}
      {pointed && (
        <Pill x={xAt(ago(pointed.date))} y={yAt(pointed.value)}>{weightText(pointed.value)} {unit}, {pointed.date === today ? 'today' : dayText(pointed.date, today)}</Pill>
      )}
      {-first >= 28 && (
        <div className="range" role="group" aria-label="How far back">
          {RANGES.filter((_, i) => !i || -first >= RANGES[i - 1].days).map((r) => (
            <button key={r.days} type="button" aria-pressed={range === r.days} onClick={() => setRange(r.days)}>{r.name}</button>
          ))}
        </div>
      )}
      <DayRow
        stage={stage} today={today} back={back} here={draft && !draft.aim ? draft.date : pinned ?? today} pinned={pinned} burst={burst}
        setHovered={(date) => (!draft || !date) && weight.setHovered(date)} setBack={weight.setBack} choose={weight.choose}
        board={(date) => {
          const w = logged.get(date)
          return { tone: 'weighed', done: !!w, later: daysBetween(date, day) < 0, names: w ? `${weightText(valueIn(w, unit))} ${unit}` : '' }
        }}
      />
    </>
  )
}

export const Pennant = () => (
  <svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true"><path d="M2 19V2L15 6.5L2 11" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /></svg>
)
export const Pill = ({ x, y, children }: { x: number; y: number; children: React.ReactNode }) => (
  <span className="point-pill" style={{ left: x, top: y }}>{children}</span>
)
