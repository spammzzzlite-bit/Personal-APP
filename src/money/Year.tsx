import { useMemo } from 'react'
import type { Stage } from '../layout'
import { plotOf } from './flight'
import { grownFrom } from './stairs'
import { climb, daysIn, dayIn, FEW, marksTo, monthName, monthOf, nth, sumOf, yearMonths } from './sums'
import type { Money } from './useMoney'

/** About as wide as it is written. */
const wideOf = (t: string) => t.length * 7.2
/** A year as twelve small flights of stairs, side by side on one scale, or as a few large ones when there are only a few. A click goes into one. */
export function Year({ stage, it }: { stage: Stage; it: Money }) {
  const { month, days, today, text, gone, lit, limitOf } = it
  const plot = plotOf(stage)
  const year = month.slice(0, 4)
  const months = useMemo(() => yearMonths(days, year, today), [days, year, today])
  const few = months.length <= FEW
  const flights = useMemo(() => months.map((m) => {
    const until = m === monthOf(today) ? Number(today.slice(8)) : m < monthOf(today) ? daysIn(m) : 0
    const steps = climb(days, m, (t) => gone.has(t.id)).slice(0, until)
    const own = Array.from({ length: until }, (_, d) => {
      const list = (days.get(dayIn(m, d)) ?? []).filter((t) => !gone.has(t.id))
      return { all: sumOf(list), lit: lit ? sumOf(list.filter((t) => lit.has(t.id))) : null }
    })
    return { m, until, steps, own, full: climb(days, m).slice(0, until).at(-1) ?? 0, limit: until ? limitOf(m) : null }
  }), [months, days, today, gone, lit, limitOf])
  const most = Math.max(...flights.map((f) => Math.max(f.full, f.limit ?? 0))) * 1.03 || 100_000
  const high = plot.base - plot.top
  const y = (c: number) => plot.base - (c / most) * high
  const cell = months.length === 1 ? plot.width * 0.6 : plot.width / months.length
  const wide = cell - (few ? 34 : 14)
  /** Until this day of the month they can all be compared. */
  const now = Number(today.slice(8))
  return (
    <div className="fill year-stairs" data-few={few || undefined}>
      <svg className="fill" width={stage.w} height={stage.h} aria-hidden="true">
        {marksTo(most, Math.max(3, Math.floor(high / 84))).map((c) => <path key={c} className="scale-line" d={`M${plot.left} ${y(c).toFixed(1)}H${plot.right + 6}`} />)}
        {flights.map((f, i) => {
          const x = plot.left + i * cell + 7
          const step = wide / daysIn(f.m)
          const line = f.steps.map((c, d) => `V${y(c).toFixed(1)}H${(x + (d + 1) * step).toFixed(1)}`).join('')
          /** Every day's own part, and of it what is lit. */
          const parts = (of: 'all' | 'lit') => f.own.map((o, d) => { const v = o[of] ?? 0; const from = (d ? f.steps[d - 1] : 0); return v ? `M${(x + d * step + 0.2).toFixed(1)} ${y(from).toFixed(1)}V${y(from + v).toFixed(1)}h${(step - 0.4).toFixed(2)}V${y(from).toFixed(1)}Z` : '' }).join('')
          return (
            <g key={f.m}>
              {!!f.steps.at(-1) && <><path className="steps-body" d={`M${x} ${plot.base}${line}V${plot.base}Z`} /><path className="block" data-pale={!!lit || undefined} d={parts('all')} />{lit && <path className="block" d={parts('lit')} />}<path className="steps-edge" d={`M${x} ${plot.base}${line}`} /></>}
              {f.limit !== null && <path className="year-limit" d={`M${x} ${y(f.limit).toFixed(1)}h${wide}`} />}
              <path className="scale-base" d={`M${x} ${plot.base}h${wide}`} />
              {few && <Close f={f} x={x} step={step} y={y} it={it} now={now} />}
            </g>
          )
        })}
      </svg>
      {marksTo(most, Math.max(3, Math.floor(high / 84))).map((c) => <span key={c} className="scale-mark" style={{ left: plot.right + 12, top: y(c) }}>{text(c)}</span>)}
      {flights.map((f, i) => {
        const sum = f.steps.at(-1) ?? 0
        const some = f.until > 0
        return (
          <button
            key={f.m} type="button" className="year-month" disabled={!some} data-now={f.m === monthOf(today) || undefined} style={{ left: plot.left + i * cell, width: cell, top: plot.top - 8, height: plot.base - plot.top + 34 }}
            aria-label={`${monthName(f.m, today)}, ${text(sum)}. Go into it`}
            onClick={() => {
              grownFrom.at = { x: plot.left + i * cell + 7, y: plot.top, w: wide, h: high }
              it.setView('month')
              it.show(f.m)
            }}
          >
            {!!sum && <span className="year-sum" style={{ top: y(sum) - plot.top + 8 - (few ? 26 : 21), ...(few ? { left: 0, right: cell - 7 - (f.until * wide) / daysIn(f.m) } : {}) }}>{text(Math.round(sum / 100) * 100)}</span>}
            <span className="year-name">{few ? monthName(f.m, `${year}-01-01`) : monthName(f.m, `${year}-01-01`).slice(0, 3)}</span>
          </button>
        )
      })}
    </div>
  )
}

/** With room for it: the days along the bottom, what made the largest steps, and in a month that is over how far it was by this day. */
function Close({ f, x, step, y, it, now }: { f: { m: string; until: number; steps: number[] }; x: number; step: number; y: (c: number) => number; it: Money; now: number }) {
  const { days, gone, today, text } = it
  const end = x + daysIn(f.m) * step
  const large = f.steps.flatMap((c, d) => {
    const from = d ? f.steps[d - 1] : 0
    const [most] = (days.get(dayIn(f.m, d)) ?? []).filter((t) => !gone.has(t.id)).sort((a, b) => b.own - a.own)
    return most && y(from) - y(c) > 22 ? [{ d, at: (y(from) + y(c)) / 2 + 4.5, what: most.what.length > 22 ? `${most.what.slice(0, 20).trimEnd()}…` : most.what }] : []
  })
  const past = f.m < monthOf(today) && now < daysIn(f.m) && y(f.steps[now - 1]) - y(f.steps.at(-1)!) > 28 && f.steps[now - 1]
  const said = past ? `${text(Math.round(past / 100) * 100)} by the ${nth(now)}` : ''
  const at = x + now * step
  return (
    <>
      {[1, 10, 20, daysIn(f.m)].map((d) => <text key={d} className="year-day" x={x + (d - 0.5) * step} y={y(0) + 16}>{d}</text>)}
      {large.map(({ d, at, what }) => {
        const left = x + d * step
        // Under the stairs beside it, or where the month ends too soon, before it.
        const after = left + step + 6 + wideOf(what) < Math.min(end, x + f.until * step)
        if (!after && left - 7 - wideOf(what) < x) return null
        return <text key={d} className="year-what" x={after ? left + step + 6 : left - 7} y={at} textAnchor={after ? 'start' : 'end'}>{what}</text>
      })}
      {past ? <g className="year-by"><circle cx={at} cy={y(past)} r={3.5} /><text x={at - 9} y={y(past) - 8} textAnchor="end">{said}</text></g> : null}
    </>
  )
}
