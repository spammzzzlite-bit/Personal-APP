import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { addDays, fromKey } from '../data/dates'
import { mondayOf } from './days'
import { Arrow } from './Icon'
import { dayName, longDay } from './say'

const firstOf = (date: string) => `${date.slice(0, 7)}-01`
const month = (first: string, by: number) => firstOf(addDays(by > 0 ? addDays(first, 31) : first, by > 0 ? 0 : -1))
/** The same day in another month, or its last one. */
function inMonth(date: string, by: number): string {
  const first = month(firstOf(date), by)
  const last = Number(addDays(month(first, 1), -1).slice(8))
  return `${first.slice(0, 8)}${String(Math.min(last, Number(date.slice(8)))).padStart(2, '0')}`
}

interface Props {
  value: string | null
  today: string
  min?: string
  max?: string
  /** Whether something is on that day already. */
  busy?: (date: string) => boolean
  /** Takes the keyboard at once. */
  focus?: boolean
  onPick: (date: string) => void
}
/** A month to pick a day from. It opens on the month of the day it is about. */
export function MonthGrid({ value, today, min, max, busy, focus, onPick }: Props) {
  /** The day the arrow keys are on. Its month is the one shown. */
  const [at, setAt] = useState(value ?? today)
  const [way, setWay] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const keyed = useRef(!!focus)
  useEffect(() => setAt(value ?? today), [value, today])
  useLayoutEffect(() => {
    if (keyed.current) root.current?.querySelector<HTMLElement>(`[data-date="${at}"]`)?.focus({ preventScroll: true })
    keyed.current = false
  }, [at])
  const first = firstOf(at)
  const start = mondayOf(first)
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const outside = (d: string) => (!!min && d < min) || (!!max && d > max)
  const go = (to: string, key = false) => {
    keyed.current = key
    setWay(firstOf(to) === first ? 0 : to > at ? 1 : -1)
    setAt(to)
  }
  return (
    <div ref={root} className="month" role="group" aria-label="Pick a day">
      <div className="month-top">
        <b aria-live="polite">{fromKey(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b>
        {today.slice(0, 7) !== first.slice(0, 7) && <button type="button" className="month-today" onClick={() => go(today)}>Today</button>}
        <button type="button" className="round-button" aria-label="The month before" onClick={() => go(inMonth(at, -1))}><Arrow to="left" /></button>
        <button type="button" className="round-button" aria-label="The next month" onClick={() => go(inMonth(at, 1))}><Arrow to="right" /></button>
      </div>
      <div className="month-week" aria-hidden="true">{[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d}>{dayName(d).slice(0, 2)}</span>)}</div>
      <div
        key={first} className="month-days" data-arrows data-way={way || undefined}
        onKeyDown={(e) => {
          const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
          const to = by ? addDays(at, by) : e.key === 'PageUp' ? inMonth(at, -1) : e.key === 'PageDown' ? inMonth(at, 1) : null
          if (!to) return
          e.preventDefault()
          e.stopPropagation()
          go(to, true)
        }}
      >
        {days.map((d) => (
          <button
            key={d} type="button" data-date={d} data-out={d.slice(0, 7) !== first.slice(0, 7) || undefined} data-today={d === today || undefined} aria-pressed={d === value} aria-label={longDay(d, today)}
            disabled={outside(d)} tabIndex={d === at ? 0 : -1} onPointerDown={(e) => e.preventDefault()} onClick={() => onPick(d)}
          >
            {Number(d.slice(8))}{busy?.(d) && <i />}
          </button>
        ))}
      </div>
    </div>
  )
}

/** A month that opens under a button, and goes when you pick a day or click elsewhere. */
export function MonthDrop({ onClose, side = 'left', ...grid }: Props & { onClose: () => void; side?: 'left' | 'right' }) {
  const el = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (el.current?.parentElement?.contains(e.target as Node)) return
      close.current()
      // The click that closes it does nothing else to the day under it.
      if ((e.target as Element).closest?.('.air, .tasks-air')) e.stopPropagation()
    }
    // Before the page hears it, for which Escape means something else.
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      e.preventDefault()
      close.current()
      el.current?.parentElement?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [])
  return <div ref={el} className="month-drop" role="dialog" aria-label="Pick a day" data-side={side}><MonthGrid {...grid} focus onPick={(d) => { grid.onPick(d); onClose() }} /></div>
}

/** A date in a sentence. Clicking it opens a month. */
export function DateToken({ value, text, label, today, min, max, side, onSet }: { value: string | null; text: string; label: string; today: string; min?: string; max?: string; side?: 'left' | 'right'; onSet: (date: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="date-token">
      <button type="button" className="date-word" aria-label={`${label}, ${text}`} aria-expanded={open} onClick={() => setOpen(!open)}>{text}</button>
      {open && <MonthDrop value={value} today={today} min={min} max={max} side={side} onPick={onSet} onClose={() => setOpen(false)} />}
    </span>
  )
}
