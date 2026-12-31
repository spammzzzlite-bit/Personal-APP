import { useLayoutEffect, useRef } from 'react'
import { dayText } from '../data/dates'
import { hold } from '../desk/kit'
import type { Stage } from '../layout'
import { clamp, reducedMotion } from '../motion'
import { MONEY_BAND, type Plot } from './flight'
import { Day } from './Day'
import { Bill } from './Foot'
import { closing, takeHold, theHand } from './hand'
import { grownFrom, useStairs } from './stairs'
import { nameText, dayIn, marksTo, monthName, monthOf, sumOf, type Thing } from './sums'
import type { Money } from './useMoney'

/** How wide an open day is. */
const DAY = 384
/** The limit is pulled in round steps, each a few units of the screen. */
const stepOf = (most: number) => marksTo(most, 90)[0] ?? 100

/** The month as stairs: every day a step, standing on all the days before it. */
export function Month({ stage, it, plot }: { stage: Stage; it: Money; plot: Plot }) {
  const { month, today, text, gone, near, hovered, pinned, limit, income } = it
  const { root, holding, lit, n, col, here, until, things, blocks, ghosts, all, last, most, high, y, names, marks, cameAt, planned, way, evenText, evenAt, lastText, limitText, say } = useStairs(it, plot, 84, 104)
  // From the year: the small flight you clicked grows into this one.
  useLayoutEffect(() => {
    const from = grownFrom.at
    grownFrom.at = null
    if (!from || reducedMotion()) return
    root.current?.querySelector('.steps-all')?.animate([{ transform: `translate(${from.x - plot.left * (from.w / plot.width)}px, ${from.y + from.h - plot.base * (from.h / high)}px) scale(${from.w / plot.width}, ${from.h / high})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(0.3, 0.9, 0.25, 1)' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      return it.walk(e.key === 'ArrowLeft' ? -1 : 1)
    }
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      it.setNear(null)
      const to = dayIn(month, e.key === 'Home' ? 0 : until)
      return pinned ? it.look(to) : it.setHovered(to)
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
      if (nearThing) it.see(nearThing.id)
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
  const topOf = (i: number) => y(it.climb[i])
  const noteX = day === null ? 0 : plot.left + (day + 0.5) * col
  /** The open day hangs beside its step, to the left of it, where the steps before are lower. On the first days it is on the right. */
  const dayX = fixed === null ? 0 : plot.left + fixed * col
  const beside = dayX - DAY - 14 >= plot.left - 24 ? dayX - DAY - 14 : dayX + col + 14
  /** What there is to say at the hand: the largest things, and the rest as one. */
  const few = [...list].sort((a, b) => b.own - a.own).slice(0, list.length > 5 ? 4 : 5)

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
          {(way || planned.length > 0) && (
            <g className="steps-ahead">
              <path d={way} />
              {planned.map((p) => <rect key={`${p.d.bill.id} ${p.d.date}`} x={p.x + 1.25} width={col - 2.5} y={p.top} height={Math.max(1.5, p.under - p.top)} rx={1.5} />)}
            </g>
          )}
        </g>
        <path className="scale-base" d={`M${plot.left} ${plot.base}H${plot.right}`} />
        {income > 0 && <path className="scale-came" d={income > most ? `M${plot.right + 8} ${cameAt + 7}l5 -8l5 8Z` : `M${plot.right} ${cameAt}l8 -5v10Z`} />}
      </svg>

      {limit !== null && <LimitLine plot={plot} k={stage.k} it={it} limit={limit} y={y(limit)} text={limitText} most={most} high={high} free={here} />}
      {marks.map((c) => <span key={c} className="scale-mark" data-off={(income > 0 && Math.abs(y(c) - cameAt) < 19) || undefined} style={{ left: plot.right + 12, top: y(c) }}>{text(c)}</span>)}
      {income > 0 && <button type="button" className="scale-in" aria-label={`${text(income)} came in. Show it`} style={{ left: income > most ? plot.right + 20 : plot.right + 11, top: cameAt }} onClick={() => it.pick({ by: 'in', id: '' })}>{text(income)}<small>came in</small></button>}
      {Array.from({ length: n }, (_, i) => <span key={i} className="step-day" data-today={(here && i === until) || undefined} data-later={i > until || undefined} data-on={day === i || undefined} style={{ left: plot.left + i * col, width: col, top: plot.base + 4 }}>{i + 1}</span>)}
      {names.map((b) => {
        const block = all.find((x) => x.id === b.id)!
        return <span key={b.id} className="step-name" data-name={b.id} data-x={b.x} data-off={b.off} data-side={b.side} data-pale={(lit && !lit.has(b.id)) || undefined} data-near={near === b.id || undefined}><b>{b.what}</b> {block.amount}</span>
      })}
      {evenAt && <span className="step-name even" data-due style={{ left: evenAt.x, top: evenAt.y }}>{evenText}</span>}
      {last > 0 && <span className="line-name" style={{ right: stage.w - plot.right, top: y(last) - 19 }}>{lastText}</span>}

      <div
        className="month-touch" role="slider" tabIndex={0} data-arrows data-days aria-label={`The days of ${monthName(month, today)}. Up and down go through the things of a day, Enter opens, Space lifts out`}
        aria-valuemin={1} aria-valuemax={until + 1} aria-valuenow={(day ?? until) + 1} aria-valuetext={nearThing ? `${nameText(nearThing.what)} ${text(nearThing.own)}` : say(day ?? until)}
        style={{ left: plot.left, top: plot.top - 8, width: plot.width, height: plot.base - plot.top + 34 }} data-on={!!nearThing || undefined} data-day={day !== null || undefined}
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
          if (closing.now || !at) return
          if (at.thing) return it.see(at.thing.id)
          it.choose(dayIn(month, at.day))
        }}
        onWheel={onWheel} onKeyDown={onKey} onBlur={() => { it.setHovered(null); it.setNear(null) }}
      />
      {/* What is still to come, each at its step, with the one button it needs. */}
      {planned.map((p) => <div key={`${p.d.bill.id} ${p.d.date} ${p.d.bill.amount}`} className="due" data-due style={{ left: p.spot.x, top: p.spot.y }}><Bill it={it} due={p.d} day={p.day <= until && p.d.date < today} /></div>)}

      {shown !== null && shown !== fixed && !holding && (
        <div className="step-note" data-end={noteX > plot.right - 150 ? 'right' : noteX < plot.left + 150 ? 'left' : undefined} style={{ left: noteX, top: Math.max(topOf(shown) - 10, MONEY_BAND + 34 + few.length * 20) }} aria-hidden="true">
          <p><b>{dayText(dayIn(month, shown), today)}</b><b>{list.length ? text(sumOf(list)) : gone.size && things[shown].length ? 'nothing without it' : 'nothing'}</b></p>
          {few.map((t) => <p key={t.id} data-near={near === t.id || undefined}><span>{t.what.length > 26 ? `${t.what.slice(0, 24).trimEnd()}…` : t.what}</span><span>{text(t.own)}</span></p>)}
          {list.length > few.length && <p><span>and the rest</span><span>{text(sumOf(list) - sumOf(few))}</span></p>}
        </div>
      )}
      {fixed !== null && !holding && <div className="day-box" style={{ left: beside, top: plot.top - 24, width: DAY, maxHeight: plot.base - plot.top }}><Day it={it} stage={stage} near /></div>}
    </div>
  )
}
const nextOf = (m: string) => (m.endsWith('12') ? `${Number(m.slice(0, 4)) + 1}-01` : `${m.slice(0, 5)}${String(Number(m.slice(5)) + 1).padStart(2, '0')}`)

/** The most you want to spend, once you set it. This month's can be pulled; those that are over stay as they were. */
export function LimitLine({ plot, k, it, limit, y, text, most, high, free }: { plot: Plot; k: number; it: Money; limit: number; y: number; text: string; most: number; high: number; free: boolean }) {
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
            hold(e, k, {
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
