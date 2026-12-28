import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayText } from '../data/dates'
import { clamp, reducedMotion } from '../motion'
import { Flight, namesFor, wide, type Block, type Plot, type Rect } from './flight'
import { onHand, theHand, useHolding } from './hand'
import { dayIn, daysIn, marksTo, monthName, monthOf, sumOf } from './sums'
import type { Money } from './useMoney'

/** Set by the year when you go into one of its months: the small flight grows into the large one. */
export const grownFrom: { at: { x: number; y: number; w: number; h: number } | null } = { at: null }

interface Ghost extends Block { what: string; amount: string }

/**
 * The month as stairs, wherever they stand: what is drawn, on which scale, what has its name beside it, and how it moves.
 * It draws into `root`, where the parts have the names Month.tsx gives them. `apart` is about how far two amounts on the scale are from each other.
 */
export function useStairs(it: Money, plot: Plot, apart = 84) {
  const { month, today, days, text, gone, limit, lastClimb, ahead, aiming, income } = it
  const holding = useHolding()
  // While something is in your hand it is about that, and nothing else steps back.
  const lit = holding ? null : it.lit
  const n = daysIn(month)
  const col = plot.width / n
  const here = month === monthOf(today)
  /** The last day that has a step. The days to come have none. */
  const until = here ? Number(today.slice(8)) - 1 : n - 1
  const things = useMemo(() => Array.from({ length: n }, (_, i) => days.get(dayIn(month, i)) ?? []), [days, month, n])
  const blocks = useMemo(() => things.flatMap((list, day) => list.filter((t) => t.own > 0).map((t) => ({ id: t.id, day, own: t.own, what: t.what, amount: text(t.own), kind: t.kind }))), [things, text])
  /** What the line is about to add stands there already, as an outline. */
  const ghosts = useMemo<Ghost[]>(() => it.parts.flatMap((p, i) => {
    if (p.is !== 'spend' || monthOf(p.date) !== month) return []
    const own = p.amount - p.split.reduce((sum, x) => sum + x.part, 0)
    return own > 0 ? [{ id: `new-${i}`, day: Number(p.date.slice(8)) - 1, own, what: p.what, amount: text(own) }] : []
  }), [it.parts, month, text])
  const all = useMemo(() => [...blocks, ...ghosts], [blocks, ghosts])

  const full = useMemo(() => things.reduce<number[]>((sums, list) => [...sums, (sums.at(-1) ?? 0) + sumOf(list)], []), [things])
  const total = full.at(-1) ?? 0
  const last = lastClimb.at(-1) ?? 0
  const added = ghosts.reduce((sum, g) => sum + g.own, 0)
  const due = ahead.reduce((sum, d) => sum + Math.round(d.bill.amount * 100), 0)
  const wanted = Math.max(total + added + due, last, limit ?? 0) * 1.03 || 100_000
  /** While the limit is in your hand the scale stands still. */
  const held = useRef(wanted)
  if (aiming === null) held.current = wanted
  const most = held.current
  const high = plot.base - plot.top
  const y = (c: number) => plot.base - (c / most) * high
  const now = (it.climb.at(-1) ?? 0)

  /* What moves */
  const root = useRef<HTMLDivElement>(null)
  /** What is drawn for each thing, found once after every change and not in every frame. */
  const drawn = useRef({ blocks: new Map<string, SVGRectElement>(), names: new Map<string, HTMLElement>() })
  const paint = useRef<() => void>(() => undefined)
  const [flight] = useState(() => new Flight(() => paint.current()))
  const old = useRef<{ month: string; ids: Set<string>; ghosts: Ghost[] }>({ month: '', ids: new Set(), ghosts: [] })
  paint.current = () => {
    const box = root.current
    if (!box) return
    const at = (c: number) => plot.base - (c / flight.most) * high
    const own = new Map<number, number>()
    const tops: number[] = []
    for (const b of all) {
      const from = flight.ground(b.day) + (own.get(b.day) ?? 0)
      const part = b.own * flight.part(b.id)
      own.set(b.day, (own.get(b.day) ?? 0) + part)
      const tall = Math.max(0, at(from) - at(from + part))
      const el = drawn.current.blocks.get(b.id)
      if (el) {
        // A hair between two things of a day, as long as there is something of them.
        const gap = tall > 5 ? 1 : 0
        el.setAttribute('y', (at(from + part) + (gap ? 0.5 : 0)).toFixed(2))
        el.setAttribute('height', Math.max(part > 0 ? 0.8 : 0, tall - gap).toFixed(2))
      }
      const name = drawn.current.names.get(b.id)
      if (name) {
        name.style.transform = `translate(${name.dataset.x}px, ${(at(from + part / 2) + Number(name.dataset.off)).toFixed(1)}px) translate(${name.dataset.side === 'left' ? '-100%' : '0'}, -50%)`
        name.style.opacity = String(clamp(flight.part(b.id) * 2 - 1))
      }
    }
    for (let i = 0; i < n; i++) tops[i] = flight.ground(i) + (own.get(i) ?? 0)
    const reach = Math.max(until, ...ghosts.map((g) => g.day))
    const line = (list: number[], to: number) => list.slice(0, to + 1).map((c, i) => `V${at(c).toFixed(2)}H${(plot.left + (i + 1) * col).toFixed(2)}`).join('')
    const put = (which: string, d: string) => box.querySelector(which)?.setAttribute('d', d)
    put('.steps-body', `M${plot.left} ${plot.base}${line(tops.map((_, i) => flight.ground(i)), reach)}V${plot.base}Z`)
    put('.steps-edge', `M${plot.left} ${plot.base}${line(tops, reach)}`)
    put('.steps-were', `M${plot.left} ${plot.base}${line(full, until)}`)
    put('.steps-last', `M${plot.left} ${plot.base}${line(Array.from({ length: n }, (_, i) => lastClimb[Math.min(i, lastClimb.length - 1)] ?? 0), n - 1)}`)
    const top = tops[until] ?? 0
    const coming = box.querySelector<SVGGElement>('.steps-ahead')
    if (coming) coming.setAttribute('transform', `translate(0 ${(at(top) - y(now)).toFixed(2)})`)
    box.querySelectorAll<HTMLElement>('[data-due]').forEach((el) => (el.style.transform = `translate(${el.dataset.x}px, ${(Number(el.dataset.due) + at(top) - y(now)).toFixed(1)}px) translate(-100%, -50%)`))
  }
  useLayoutEffect(() => {
    flight.still = reducedMotion()
    const map = <T extends Element>(what: string, key: string) => new Map([...(root.current?.querySelectorAll<T & HTMLElement>(what) ?? [])].map((el) => [el.dataset[key]!, el as T]))
    drawn.current = { blocks: map<SVGRectElement>('[data-block]', 'block'), names: map<HTMLElement>('[data-name]', 'name') }
    const was = old.current
    const fresh = was.month !== month
    // What was an outline a moment ago is there now. It only fills, and nothing jumps.
    const filled = new Set(!fresh && was.ghosts.length > ghosts.length ? was.ghosts.map((g) => g.day) : [])
    flight.set(n, all, most, (id) => there(id), (b) => (fresh ? (was.month ? 1 : 0) : filled.has(b.day) ? 1 : 0))
    // Out of the year the stairs are there already, only small.
    if (grownFrom.at) flight.land()
    old.current = { month, ids: new Set(all.map((b) => b.id)), ghosts }
    paint.current()
  })
  const there = (id: string) => {
    if (gone.has(id)) return 0
    const hand = theHand()
    return hand?.ids.has(id) ? 1 - hand.t : 1
  }
  const aim = useRef(there)
  aim.current = there
  useEffect(() => onHand(() => flight.aim((id) => aim.current(id))), [flight])
  useEffect(() => () => flight.stop(), [flight])
  /* Names, and what must stay free of them */
  const lastName = last > 0 ? monthName(it.before, today) : ''
  const lastText = `${lastName} ${text(last)}`
  const limitText = limit === null ? '' : `Limit ${text(limit)}`
  const reserved = useMemo(() => {
    const out: Rect[] = []
    if (last > 0) out.push({ x0: plot.right - wide(lastText) - 8, x1: plot.right, y0: y(last) - 20, y1: y(last) + 2 })
    if (limit !== null) out.push({ x0: plot.left, x1: plot.left + wide(limitText) + 10, y0: y(limit) - 20, y1: y(limit) + 2 })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last, lastText, limit, limitText, plot, most])
  const names = useMemo(() => namesFor(all.filter((b) => !gone.has(b.id)), plot, col, y, reserved), [all, gone, plot, col, most, reserved]) // eslint-disable-line react-hooks/exhaustive-deps
  const marks = useMemo(() => marksTo(most, Math.max(3, Math.floor(high / apart))), [most, high, apart])
  /** What came in, on the scale. Above the top of it there is an arrow. */
  const cameAt = income > most ? plot.top + 8 : y(income)
  const planned = useMemo(() => {
    let sum = now
    const list = ahead.map((d) => {
      const amount = Math.round(d.bill.amount * 100)
      // One from before today that is still open stands on today.
      const at = { d, day: d.date <= today ? until : Number(d.date.slice(8)) - 1, from: sum, amount }
      sum += amount
      return at
    })
    const taken = [...reserved]
    return list.map((p) => {
      const what = `${p.d.bill.what} ${text(p.amount)}`
      const [x1, top] = [Math.min(plot.right, plot.left + (p.day + 1) * col), y(p.from + p.amount)]
      const r = { x0: x1 - wide(what) - 6, x1, y0: top - 20, y1: top - 2 }
      const named = r.x0 > plot.left + (until + 1) * col - 30 && !taken.some((t) => r.x0 < t.x1 && t.x0 < r.x1 && r.y0 < t.y1 && t.y0 < r.y1)
      if (named) taken.push(r)
      return { ...p, what: p.d.bill.what, x1, top, named }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ahead, now, until, reserved, plot, col, most, text])
  const say = (i: number) => {
    const left = things[i].filter((t) => !gone.has(t.id))
    return `${dayText(dayIn(month, i), today)}, ${left.length ? `${text(sumOf(left))}: ${left.map((t) => `${t.what} ${text(t.own)}`).join(', ')}` : 'nothing'}. ${text(it.climb[i])} so far`
  }
  return { root, holding, lit, n, col, here, until, now, things, blocks, ghosts, all, last, most, high, y, names, marks, cameAt, planned, lastText, limitText, say }
}
