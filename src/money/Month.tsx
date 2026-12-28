import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { dayText } from '../data/dates'
import { hold } from '../desk/kit'
import type { Stage } from '../layout'
import { clamp, reducedMotion } from '../motion'
import { Flight, namesFor, plotOf, wide, type Block, type Rect } from './flight'
import { onHand, takeHold, theHand, useHolding } from './hand'
import { nameText, daysIn, dayIn, marksTo, monthName, monthOf, sumOf, type Thing } from './sums'
import type { Money } from './useMoney'

/** Set by the year when you go into one of its months: the small flight grows into the large one. */
export const grownFrom: { at: { x: number; y: number; w: number; h: number } | null } = { at: null }
/** A click that only closed the box does nothing else. */
export const closing = { now: false }
/** The limit is pulled in round steps, each a few units of the screen. */
const stepOf = (most: number) => marksTo(most, 90)[0] ?? 100

interface Ghost extends Block { what: string; amount: string }

/** The month as stairs: every day a step, standing on all the days before it. */
export function Month({ stage, it }: { stage: Stage; it: Money }) {
  const { month, today, days, text, gone, near, hovered, pinned, limit, lastClimb, ahead, aiming, income } = it
  const holding = useHolding()
  // While something is in your hand it is about that, and nothing else steps back.
  const lit = holding ? null : it.lit
  const plot = useMemo(() => plotOf(stage), [stage])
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
  // From the year: the small flight you clicked grows into this one.
  useLayoutEffect(() => {
    const from = grownFrom.at
    grownFrom.at = null
    if (!from || reducedMotion()) return
    root.current?.querySelector('.steps-all')?.animate([{ transform: `translate(${from.x - plot.left * (from.w / plot.width)}px, ${from.y + from.h - plot.base * (from.h / high)}px) scale(${from.w / plot.width}, ${from.h / high})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(0.3, 0.9, 0.25, 1)' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
  const marks = useMemo(() => marksTo(most, Math.max(3, Math.floor(high / 84))), [most, high])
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

  /* Hands */
  const shown = hovered && monthOf(hovered) === month ? Number(hovered.slice(8)) - 1 : null
  const fixed = pinned && monthOf(pinned) === month ? Number(pinned.slice(8)) - 1 : null
  const day = shown ?? fixed
  /** The day under the pointer, and the thing if it is large enough to be meant. */
  const find = (px: number, py: number): { day: number; thing: Thing | null } | null => {
    const i = Math.floor((px - plot.left) / col)
    if (i < 0 || i > until) return null
    let from = i ? it.climb[i - 1] : 0
    let best: { t: Thing; far: number } | null = null
    for (const t of things[i]) {
      if (gone.has(t.id) || t.own <= 0) continue
      const [y0, y1] = [y(from + t.own), y(from)]
      from += t.own
      if (y1 - y0 < 5) continue
      const far = py < y0 ? y0 - py : py > y1 ? py - y1 : 0
      if (far <= 4 && (!best || far < best.far)) best = { t, far }
    }
    return { day: i, thing: best?.t ?? null }
  }
  const point = (px: number, py: number) => {
    const at = find(px, py)
    it.setHovered(at ? dayIn(month, at.day) : null)
    it.setNear(at?.thing?.id ?? null)
    return at
  }
  const press = useRef<ReturnType<typeof find>>(null)
  const nearThing = near ? things.flat().find((t) => t.id === near) ?? null : null
  const list = day === null ? [] : things[day].filter((t) => !gone.has(t.id))
  const liftOne = (i: number, t: Thing | null) => it.lift(t ? { by: 'thing', id: t.id } : { by: 'day', id: dayIn(month, i) })

  const onKey = (e: React.KeyboardEvent) => {
    const i = day ?? until
    const by = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[e.key]
    if (by) {
      e.preventDefault()
      it.setNear(null)
      // Out of the first or the last day it goes on in the next month.
      if (day !== null && Math.abs(by) === 1 && (i + by < 0 || i + by > until)) return by > 0 && here ? undefined : it.show(by < 0 ? it.before : nextOf(month))
      return it.setHovered(dayIn(month, clamp(day === null ? i : i + by, 0, until)))
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const steps = things[i].filter((t) => t.own > 0 && !gone.has(t.id))
      const k = steps.findIndex((t) => t.id === near)
      const to = k + (e.key === 'ArrowUp' ? 1 : -1)
      it.setHovered(dayIn(month, i))
      return it.setNear((k < 0 && e.key === 'ArrowDown' ? steps.at(-1) : steps[to])?.id ?? null)
    }
    if (e.key === ' ') {
      e.preventDefault()
      if (sumOf(list)) liftOne(i, nearThing)
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      if (nearThing) it.setOpen({ is: 'spend', id: nearThing.id })
      else it.choose(dayIn(month, i))
    }
  }
  /** One swipe is one month. What a trackpad adds after your fingers left is not another one. */
  const swipe = useRef({ sum: 0, at: 0, held: false })
  const onWheel = (e: React.WheelEvent) => {
    const s = swipe.current
    if (e.timeStamp - s.at > 260) [s.sum, s.held] = [0, false]
    s.at = e.timeStamp
    s.sum += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (s.held || Math.abs(s.sum) < 60) return
    s.held = true
    it.show(s.sum > 0 ? nextOf(month) : it.before)
  }
  const say = (i: number) => {
    const left = things[i].filter((t) => !gone.has(t.id))
    return `${dayText(dayIn(month, i), today)}, ${left.length ? `${text(sumOf(left))}: ${left.map((t) => `${t.what} ${text(t.own)}`).join(', ')}` : 'nothing'}. ${text(it.climb[i])} so far`
  }
  /** Where the thing that is open stands. */
  const opened = it.open?.is === 'spend' ? blocks.find((b) => b.id === it.open!.id && !gone.has(b.id)) : undefined
  const under = opened ? (opened.day ? it.climb[opened.day - 1] : 0) + sumOf(things[opened.day].slice(0, things[opened.day].findIndex((t) => t.id === opened.id)).filter((t) => !gone.has(t.id))) : 0
  const topOf = (i: number) => y(it.climb[i])
  const noteX = day === null ? 0 : plot.left + (day + 0.5) * col

  return (
    <div ref={root} className="fill month-stairs" data-lit={!!lit || undefined} data-out={gone.size > 0 || undefined}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        {marks.map((c) => <path key={c} className="scale-line" d={`M${plot.left} ${y(c).toFixed(1)}H${plot.right + 6}`} />)}
        {day !== null && <rect className="steps-column" data-fixed={(shown === null) || undefined} x={plot.left + day * col} width={col} y={plot.top - 8} height={plot.base - plot.top + 30} rx={6} />}
        <g className="steps-all">
          {last > 0 && <path className="steps-last" />}
          <path className="steps-body" />
          {blocks.map((b) => (
            <rect key={b.id} className="block" data-block={b.id} data-spend={b.id} data-pale={(lit && !lit.has(b.id)) || undefined} data-near={(near === b.id || (it.open?.is === 'spend' && it.open.id === b.id)) || undefined} x={plot.left + b.day * col + 0.75} width={Math.max(2, col - 1.5)} rx={1.5} />
          ))}
          {ghosts.map((b) => <rect key={b.id} className="block new" data-block={b.id} x={plot.left + b.day * col + 1.25} width={Math.max(2, col - 2.5)} rx={1.5} />)}
          <path className="steps-edge" />
          <path className="steps-were" data-on={gone.size > 0 || undefined} />
          {planned.length > 0 && (
            <g className="steps-ahead">
              <path d={`M${plot.left + (until + 1) * col} ${y(now)}${planned.map((p) => `H${plot.left + p.day * col}V${p.top}H${p.x1}`).join('')}`} />
              {planned.map((p) => <rect key={`${p.d.bill.id} ${p.d.date}`} data-bill={p.d.bill.id} x={plot.left + p.day * col + 1.25} width={col - 2.5} y={p.top} height={Math.max(1.5, y(p.from) - p.top)} rx={1.5} />)}
            </g>
          )}
        </g>
        <path className="scale-base" d={`M${plot.left} ${plot.base}H${plot.right}`} />
        {income > 0 && <path className="scale-came" d={income > most ? `M${plot.right + 8} ${cameAt + 7}l5 -8l5 8Z` : `M${plot.right} ${cameAt}l8 -5v10Z`} />}
      </svg>

      {limit !== null && <LimitLine stage={stage} it={it} limit={limit} y={y(limit)} text={limitText} most={most} high={high} free={here} />}
      {marks.map((c) => <span key={c} className="scale-mark" data-off={(income > 0 && Math.abs(y(c) - cameAt) < 19) || undefined} style={{ left: plot.right + 12, top: y(c) }}>{text(c)}</span>)}
      {income > 0 && <button type="button" className="scale-in" aria-label={`${text(income)} came in. Show it`} style={{ left: income > most ? plot.right + 20 : plot.right + 11, top: cameAt }} onClick={() => it.pick({ by: 'in', id: '' })}>{text(income)}<small>came in</small></button>}
      {Array.from({ length: n }, (_, i) => <span key={i} className="step-day" data-today={(here && i === until) || undefined} data-later={i > until || undefined} data-on={day === i || undefined} style={{ left: plot.left + i * col, width: col, top: plot.base + 4 }}>{i + 1}</span>)}
      {names.map((b) => {
        const block = all.find((x) => x.id === b.id)!
        return <span key={b.id} className="step-name" data-name={b.id} data-x={b.x} data-off={b.off} data-side={b.side} data-pale={(lit && !lit.has(b.id)) || undefined} data-near={near === b.id || undefined}><b>{b.what}</b> {block.amount}</span>
      })}
      {planned.map((p) => p.named && <span key={`${p.d.bill.id} ${p.d.date}`} className="step-name" data-x={p.x1} data-due={p.top - 11}><b>{p.what}</b> {text(p.amount)}</span>)}
      {last > 0 && <span className="line-name" style={{ right: stage.w - plot.right, top: y(last) - 19 }}>{lastText}</span>}

      <div
        className="month-touch" role="slider" tabIndex={0} data-arrows aria-label={`The days of ${monthName(month, today)}. Up and down go through the things of a day, Enter opens, Space lifts out`}
        aria-valuemin={1} aria-valuemax={until + 1} aria-valuenow={(day ?? until) + 1} aria-valuetext={nearThing ? `${nameText(nearThing.what)} ${text(nearThing.own)}` : say(day ?? until)}
        style={{ left: plot.left, top: plot.top - 8, width: plot.width, height: plot.base - plot.top + 34 }} data-on={!!nearThing || undefined}
        onPointerMove={(e) => { if (!e.buttons && (e.movementX || e.movementY)) point(e.clientX / stage.k, e.clientY / stage.k) }}
        onPointerLeave={() => { if (!theHand()) { it.setHovered(null); it.setNear(null) } }}
        onPointerDown={(e) => {
          const at = (press.current = point(e.clientX / stage.k, e.clientY / stage.k))
          const has = at && (at.thing ?? things[at.day].find((t) => !gone.has(t.id) && t.own > 0))
          if (has) takeHold(e, stage, it, at.thing ? { by: 'thing', id: at.thing.id } : { by: 'day', id: dayIn(month, at.day) })
        }}
        onClick={() => {
          const at = press.current
          press.current = null
          if (at?.thing) return it.setOpen({ is: 'spend', id: at.thing.id })
          if (closing.now || !at) return
          it.choose(dayIn(month, at.day))
        }}
        onWheel={onWheel} onKeyDown={onKey} onBlur={() => { it.setHovered(null); it.setNear(null) }}
      />
      {planned.map((p) => <button key={`${p.d.bill.id} ${p.d.date}`} type="button" className="ahead-touch" data-bill={p.d.bill.id} aria-label={`${p.what}, ${text(p.amount)}, due ${dayText(p.d.date, today)}. Open it`} title={`${p.what}, ${text(p.amount)}, due ${dayText(p.d.date, today)}`} style={{ left: plot.left + p.day * col, width: col, top: p.top - 6, height: Math.max(18, y(p.from) - p.top + 10) }} onClick={() => it.setOpen({ is: 'bill', id: p.d.bill.id })} />)}

      {opened && <i className="box-anchor" style={{ left: clamp(plot.left + opened.day * col, plot.left + 210 - col / 2, plot.right - 150), width: col, top: y(under + opened.own), height: Math.max(2, y(under) - y(under + opened.own)) }} />}
      {shown !== null && !holding && !it.open && (
        <div className="step-note" data-end={noteX > plot.right - 110 ? 'right' : noteX < plot.left + 90 ? 'left' : undefined} style={{ left: noteX, top: topOf(shown) - 10 }} aria-hidden="true">
          <b>{nearThing ? nearThing.what : dayText(dayIn(month, shown), today)}</b>
          <span>{nearThing ? `${text(nearThing.own)}${nearThing.spend.paidBy || nearThing.spend.split?.length ? `, your part of ${text(Math.round(nearThing.spend.amount * 100))}` : ''}` : list.length ? `${text(sumOf(list))}${list.length > 1 ? `, ${list.length} things` : `, ${list[0].what}`}` : gone.size && things[shown].length ? 'nothing without it' : 'nothing'}</span>
        </div>
      )}
    </div>
  )
}
const nextOf = (m: string) => (m.endsWith('12') ? `${Number(m.slice(0, 4)) + 1}-01` : `${m.slice(0, 5)}${String(Number(m.slice(5)) + 1).padStart(2, '0')}`)

/** The most you want to spend, once you set it. This month's can be pulled; those that are over stay as they were. */
function LimitLine({ stage, it, limit, y, text, most, high, free }: { stage: Stage; it: Money; limit: number; y: number; text: string; most: number; high: number; free: boolean }) {
  const plot = plotOf(stage)
  const by = stepOf(most)
  const at = (c: number, end = most) => Math.round(clamp(c, by, Math.max(end, limit)) / by) * by
  return (
    <div className="limit" data-held={it.aiming !== null || undefined} style={{ left: plot.left, width: plot.width, top: y }}>
      <span className="line-name">{text}</span>
      {free && (
        <span
          className="limit-grip" role="slider" tabIndex={0} data-arrows aria-label="Limit for a month" aria-valuemin={by / 100} aria-valuemax={100_000_000} aria-valuenow={limit / 100} aria-valuetext={text}
          onPointerDown={(e) => {
            e.stopPropagation()
            let value = limit
            hold(e, stage.k, {
              cursor: 'ns',
              move: (p) => { value = at(limit - (p.dy / high) * most); it.setLimit(value, false) },
              end: () => it.setLimit(value),
              cancel: () => it.setLimit(null, false),
            })
          }}
          onKeyDown={(e) => {
            const go = { ArrowUp: by, ArrowDown: -by }[e.key]
            if (!go) return
            e.preventDefault()
            it.setLimit(at(limit + go, 10_000_000_000))
          }}
        ><i /></span>
      )}
    </div>
  )
}
