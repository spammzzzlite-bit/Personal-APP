import { useRef, useState, type ReactNode } from 'react'
import { Way } from '../desk/kit'
import { addDays, daysBetween, dayText, fromKey } from '../data/dates'
import { MonthGrid } from '../calendar/MonthGrid'
import type { BarsProps } from '../health/Bars'
import { DAYS } from '../health/useDays'
import { clamp } from '../motion'
import { Sheet } from './Sheet'
import { follow } from './touch'

/**
 * The 28 bars, as wide as the window. Run a finger along them and the whole page goes back in time, as with the mouse on a
 * large one. Above them stands the day and what it holds; a tap on it opens the month, for days further away.
 */
export function Strip({ bars: p, corner }: { bars: BarsProps; corner?: ReactNode }) {
  const { today, back, day, floor } = p
  const [month, setMonth] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1 - back))
  const all = days.map(p.bar)
  const goals = days.map((d) => p.line?.on(d) ?? null)
  const high = Math.max(floor, ...all.map((b) => b.value), ...goals.map((g) => g ?? 0))
  const tall = (v: number) => `${v > 0 ? Math.max(7, (v / high) * 100) : 0}%`
  const at = days.indexOf(day)
  const words = p.bar(day).words
  const name = day === today ? 'Today' : dayText(day, today)
  const go = (to: string) => p.onRun(to > today ? today : to)
  const run = (e: React.PointerEvent) => {
    if (e.button) return
    e.preventDefault()
    const box = el.current!.getBoundingClientRect()
    let now = day
    const to = (x: number) => {
      const next = days[clamp(Math.floor(((x - box.left) / box.width) * DAYS), 0, DAYS - 1)]
      if (next === now) return
      now = next
      go(next)
    }
    el.current!.focus({ preventScroll: true })
    to(e.clientX)
    follow(e, { move: ({ x }) => to(x), end: () => undefined })
  }
  return (
    <div className="s-strip" data-own>
      <div className="s-strip-top">
        <button type="button" className="s-way" aria-label="The day before" onClick={() => go(addDays(day, -1))}><Way back /></button>
        <button type="button" className="s-strip-day" aria-label={`${name}${words ? `, ${words}` : ''}. Pick another day`} onClick={() => setMonth(true)}><b>{name}</b>{words && <span>{words}</span>}</button>
        <button type="button" className="s-way" aria-label="The next day" disabled={day >= today} onClick={() => go(addDays(day, 1))}><Way /></button>
        {corner}
      </div>
      <div
        ref={el} className="s-bars" role="slider" tabIndex={0} data-arrows aria-label={p.label} aria-valuemin={1 - DAYS - back} aria-valuemax={0} aria-valuenow={-daysBetween(day, today)} aria-valuetext={`${name}${words ? `, ${words}` : ', nothing'}`}
        onPointerDown={run}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowDown: -7, ArrowRight: 1, ArrowUp: 7 }[e.key]
          if (!by) return
          e.preventDefault()
          e.stopPropagation()
          go(addDays(day, by))
        }}
      >
        {days.map((d, i) => {
          const { value, tone, parts, dim } = all[i]
          const date = fromKey(d)
          return (
            <span key={i} className="s-bar" data-seen={i === at || undefined} data-later={d > day || undefined} data-dim={dim || undefined}>
              <span><i className={`bar-solid ${parts ? 'three' : tone ?? 'c0'}`} style={{ height: tall(value), ...(parts ? { '--one': parts[0], '--two': parts[1] } : {}) } as React.CSSProperties} />{goals[i] !== null && <i className="s-goal" style={{ bottom: tall(goals[i]!) }} />}</span>
              {date.getDay() === 1 && i < DAYS - 2 && <small>{date.getDate() < 8 ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : date.getDate()}</small>}
            </span>
          )
        })}
      </div>
      {month && <Sheet label="Pick a day" onClose={() => setMonth(false)}><MonthGrid value={day} today={today} max={today} busy={(d) => p.bar(d).value > 0} focus onPick={(d) => { setMonth(false); go(d) }} /></Sheet>}
    </div>
  )
}
