import { useMemo } from 'react'
import type { Stage } from '../layout'
import { plotOf } from './flight'
import { grownFrom } from './stairs'
import { climb, daysIn, dayIn, marksTo, monthName, monthOf, sumOf } from './sums'
import type { Money } from './useMoney'

/** A year as twelve small flights of stairs, side by side on one scale. A click goes into one. */
export function Year({ stage, it }: { stage: Stage; it: Money }) {
  const { month, days, today, text, gone, lit, limitOf } = it
  const plot = plotOf(stage)
  const year = month.slice(0, 4)
  const flights = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const m = `${year}-${String(i + 1).padStart(2, '0')}`
    const until = m === monthOf(today) ? Number(today.slice(8)) : m < monthOf(today) ? daysIn(m) : 0
    const steps = climb(days, m, (t) => gone.has(t.id)).slice(0, until)
    const own = Array.from({ length: until }, (_, d) => {
      const list = (days.get(dayIn(m, d)) ?? []).filter((t) => !gone.has(t.id))
      return { all: sumOf(list), lit: lit ? sumOf(list.filter((t) => lit.has(t.id))) : null }
    })
    return { m, until, steps, own, full: climb(days, m).slice(0, until).at(-1) ?? 0, limit: until ? limitOf(m) : null }
  }), [year, days, today, gone, lit, limitOf])
  const most = Math.max(...flights.map((f) => Math.max(f.full, f.limit ?? 0))) * 1.03 || 100_000
  const high = plot.base - plot.top
  const y = (c: number) => plot.base - (c / most) * high
  const cell = plot.width / 12
  const wide = cell - 14
  return (
    <div className="fill year-stairs">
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
            {!!sum && <span className="year-sum" style={{ top: y(sum) - plot.top + 8 - 21 }}>{text(Math.round(sum / 100) * 100)}</span>}
            <span className="year-name">{monthName(f.m, `${year}-01-01`).slice(0, 3)}</span>
          </button>
        )
      })}
    </div>
  )
}
