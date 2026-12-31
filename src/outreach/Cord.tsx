import { useLayoutEffect, useMemo, useRef } from 'react'
import { addDays, daysBetween } from '../data/dates'
import type { Lead } from '../data/format'
import { hold } from '../desk/kit'
import { clamp, reducedMotion } from '../motion'
import { isOpen, lastTouch } from './leads'
import { hanging, knotsOf, lively, reach, STRANDS, strands, xOf, type Axis, type Knot } from './strands'

/** The open knot of the next step hangs a little below the line. */
export const DROP = 13
const SWING = 1.5
export interface Hand { x: number; date: string | null }
export interface CordProps {
  lead: Lead
  axis: Axis
  k: number
  height: number
  slim?: boolean
  /** The one in front, with its words around it. */
  large?: boolean
  due: boolean
  /** The day its next step stands on, which is today once its day has come. null: nothing hangs there. */
  next: string | null
  /** The knot you point at. */
  lit: number | null
  /** Knots your words were found in, when you look for something. */
  found?: Set<number> | null
  /** What is only being typed: this knot, and the next step. */
  trial?: { i: number | null; next: boolean } | null
  /** Goes up when something was just done with it. */
  wave: number
  onPoint?: (i: number | null) => void
  onClick?: () => void
  /** Hangs on another day, or is let go before today: then it is done. */
  knob?: { label: string; value: string; onMove: (at: { x: number; y: number; date: string; done: boolean } | null) => void; onDrop: (date: string, done: boolean) => void; onClick: () => void; onKey: (days: number) => void }
}

/**
 * One thread through time. What was sent hangs below it and what came stands above it; where both write it is a cord of
 * three strands, and where nothing happens it runs thin. It swings when you run over it, and sleeps while nothing moves.
 */
export function Cord({ lead, axis, k, height, slim, large, due, next, lit, found, trial, wave, onPoint, onClick, knob }: CordProps) {
  const svg = useRef<SVGSVGElement>(null)
  const knots = useMemo(() => knotsOf(lead, axis, !!slim, large), [lead, axis, slim, large])
  const live = useMemo(() => lively(lead, axis), [lead, axis])
  const [from, until] = useMemo(() => reach(lead, axis), [lead, axis])
  const open = isOpen(lead)
  const last = lastTouch(lead)
  const to = clamp(open ? until : last ? xOf(axis, last.date) + 7 : from, 0, axis.width)
  // Large, a step whose day has come sits on the cord itself.
  const drop = slim ? 6 : large ? (due ? 0 : 20) : DROP
  // Something that happened today already hangs there, so the open one makes room.
  const beside = next && knots.some((n) => n.way === 'sent' && Math.abs(n.x - xOf(axis, next)) < 3) ? (large ? 30 : 11) : 0
  const rest = next && { x: xOf(axis, next) + beside, y: drop }
  const seen = rest && rest.x >= -2 && rest.x <= axis.width + 2 ? rest : null

  /** What moves: where it was touched, a wave that runs along it, and the open knot. */
  const move = useRef({ touch: { x: 0, by: 0, since: 9 }, wave: 9, knot: { x: 0, y: 0, vx: 0, vy: 0, held: false, there: false }, frame: 0, last: 0 })
  const now = useRef({ from, to, live, rest: seen, slim, knots })
  now.current = { from, to, live, rest: seen, slim, knots }

  const draw = () => {
    const el = svg.current
    if (!el) return
    const { from, to, live, rest, slim, knots } = now.current
    const m = move.current
    const swings = m.touch.since < SWING || m.wave < 1
    const bend = !swings ? null : (x: number) => {
      // Held at both ends.
      const ends = clamp((x - from) / 24) * clamp((to - x) / 24)
      const t = m.touch.since
      const swing = t < SWING ? m.touch.by * Math.exp(-3.4 * t) * Math.cos(27 * t) * Math.exp(-(((x - m.touch.x) / 96) ** 2)) : 0
      const run = m.wave < 1 ? -9 * Math.exp(-(((x - (from + (to - from + 80) * m.wave - 40)) / 34) ** 2)) : 0
      return ends * (swing + run)
    }
    const lines = strands(from, to, live, slim ? 2.6 : large ? 15 : 6.4, bend, large ? 62 : undefined)
    el.querySelectorAll<SVGPathElement>('.strand').forEach((p, i) => p.setAttribute('d', lines[i] ?? ''))
    el.querySelectorAll<SVGGElement>('.knot').forEach((g, i) => {
      const n: Knot | undefined = knots[i]
      if (n) g.setAttribute('transform', `translate(${n.x.toFixed(1)} ${(bend ? bend(n.x) : 0).toFixed(1)})`)
    })
    if (!rest) return
    el.querySelector('.to-come')?.setAttribute('d', hanging(to, m.knot.x, m.knot.y, slim ? 2 : 9))
    el.querySelector('.open-knot')?.setAttribute('transform', `translate(${m.knot.x.toFixed(1)} ${m.knot.y.toFixed(1)})`)
  }
  const wake = () => {
    const m = move.current
    if (m.frame) return
    m.last = 0
    const tick = (t: number) => {
      const dt = m.last ? Math.min(0.034, (t - m.last) / 1000) : 0.016
      m.last = t
      m.touch.since += dt
      if (m.wave < 1) m.wave += dt * 1.5
      const { rest } = now.current
      let awake = m.touch.since < SWING || m.wave < 1
      if (rest && !m.knot.held) {
        // It swings home from where you let it go.
        for (const [p, v] of [['x', 'vx'], ['y', 'vy']] as const) {
          m.knot[v] += ((rest[p] - m.knot[p]) * 240 - m.knot[v] * (p === 'x' ? 24 : 15)) * dt
          m.knot[p] += m.knot[v] * dt
        }
        if (Math.abs(rest.x - m.knot.x) + Math.abs(rest.y - m.knot.y) > 0.1 || Math.abs(m.knot.vx) + Math.abs(m.knot.vy) > 2) awake = true
        else Object.assign(m.knot, rest, { vx: 0, vy: 0 })
      }
      draw()
      m.frame = awake ? requestAnimationFrame(tick) : 0
    }
    m.frame = requestAnimationFrame(tick)
  }
  useLayoutEffect(() => {
    const { knot } = move.current
    if (seen && (!knot.there || reducedMotion()) && !knot.held) Object.assign(knot, seen, { vx: 0, vy: 0 })
    knot.there = !!seen
    draw()
    if (seen && !knot.held && (knot.x !== seen.x || knot.y !== seen.y)) wake()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, live, knots, slim, height, seen?.x, seen?.y])
  useLayoutEffect(() => () => cancelAnimationFrame(move.current.frame), [])
  const waved = useRef(wave)
  useLayoutEffect(() => {
    if (waved.current === wave) return
    waved.current = wave
    if (!wave || reducedMotion()) return
    move.current.wave = 0
    wake()
  }, [wave])

  const was = useRef<{ x: number; y: number } | null>(null)
  const over = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    const p = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k - height / 2 }
    const before = was.current
    was.current = p
    // Crossing it plucks it, a quick hand more than a slow one.
    if (before && !e.buttons && !reducedMotion() && p.x > from && p.x < to && (before.y > 0 !== p.y > 0 || (Math.abs(p.y) < 5 && Math.abs(p.x - before.x) > 2 && move.current.touch.since > 0.5))) {
      const crossed = before.y > 0 !== p.y > 0
      move.current.touch = { x: p.x, by: crossed ? clamp(Math.abs(p.y - before.y) * 0.9, 4, 12) * Math.sign(p.y - before.y || 1) : 3, since: 0 }
      wake()
    }
    const near = knots.reduce<Knot | null>((a, b) => (!a || Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a), null)
    onPoint?.(near && p.x < axis.now + 10 ? near.i : null)
  }

  const grab = (e: React.PointerEvent) => {
    if (!knob || !seen || !rest) return
    const { knot } = move.current
    let at = { x: rest.x, date: next!, done: false }
    const letGo = () => {
      knot.held = false
      knob.onMove(null)
      if (reducedMotion()) {
        Object.assign(knot, now.current.rest)
        draw()
      } else wake()
    }
    hold(e, k, {
      cursor: 'grab',
      move: ({ dx, dy, x, y }) => {
        knot.held = true
        const px = clamp(rest.x + dx, Math.max(0, axis.now - (large ? 3 : 9) * axis.step), axis.width)
        Object.assign(knot, { x: px, y: clamp(rest.y + dy, -height * 0.8, height * 1.1), vx: 0, vy: 0 })
        const days = Math.round((px - axis.now) / axis.step)
        at = { x: px, date: addDays(axis.today, days), done: days < 0 }
        knob.onMove({ x, y, date: at.date, done: at.done })
        draw()
      },
      end: () => {
        knob.onDrop(at.date, at.done)
        letGo()
      },
      cancel: letGo,
    })
  }

  return (
    <div className="cord" data-slim={slim || undefined} data-large={large || undefined} data-due={due || undefined} data-shut={!open || undefined} data-lit={lit !== null || undefined} style={{ width: axis.width, height }}>
      <svg ref={svg} width={axis.width} height={height} viewBox={`0 ${-height / 2} ${axis.width} ${height}`} aria-hidden="true">
        {seen && <path className="to-come" />}
        {Array.from({ length: STRANDS }, (_, i) => <path key={i} className="strand" data-nth={i} />)}
        {from > 0 && <circle className="begins" cx={from} r={slim ? 1.6 : large ? 3.4 : 2.4} />}
        {!open && last && <path className="ends" d={`M${to} -6V6`} />}
        {knots.map((n) => (
          <g key={n.i} className="knot" data-way={n.way} data-lit={lit === n.i || undefined} data-back={(!!found && !found.has(n.i)) || undefined} data-trial={trial?.i === n.i || undefined}>
            {n.way === 'met' ? <circle r={slim ? 3 : large ? 8 : 5.6} /> : n.way === 'note' ? <circle r={slim ? 1.4 : large ? 4 : 2.6} /> : <><path d={`M0 0V${n.y}`} /><circle cy={n.y} r={slim ? 2.2 : large ? 6.5 : 4.6} /></>}
          </g>
        ))}
        {seen && <g className="open-knot" data-trial={trial?.next || undefined}><circle r={slim ? 3 : large ? 10.5 : 7} /></g>}
      </svg>
      <div className="cord-touch" data-still={!onClick || undefined} onPointerMove={slim ? undefined : over} onPointerLeave={slim ? undefined : () => { was.current = null; onPoint?.(null) }} onClick={onClick} />
      {knob && rest && seen && (
        <span
          className="knob" role="slider" tabIndex={0} data-arrows data-knob={lead.id} aria-label={knob.label} aria-valuenow={daysBetween(axis.today, next!)} aria-valuetext={knob.value}
          style={{ left: rest.x - 17, top: height / 2 + rest.y - 17 }} onPointerDown={grab} onClick={knob.onClick}
          onKeyDown={(e) => {
            const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[e.key]
            if (by) {
              e.preventDefault()
              knob.onKey(e.shiftKey && Math.abs(by) === 1 ? by * 7 : by)
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              knob.onClick()
            }
          }}
        />
      )}
    </div>
  )
}
