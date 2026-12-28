import { useState, type ReactNode } from 'react'
import { still } from '../calendar/Answers'
import { LIMITS } from '../data/format'
import { Drop } from '../health/Drop'
import { Roll } from '../Roll'
import { readSteps } from '../steps/walks'
import { readWeight, weightText } from '../weight/trend'
import { mlText, type Habits, type Number_ } from './useHabits'

/** Reads "2.5", "2.5 l", "750" or "750 ml". A small number is litres. */
export function readMl(text: string, now = 0): number | null {
  const m = text.trim().toLowerCase().replace(/(\d),(\d{3})\b/, '$1$2').replace(',', '.').match(/^(\+)?\s*(\d+(?:\.\d+)?)\s*(l|litres?|liters?|ml)?$/)
  if (!m) return null
  const n = Number(m[2])
  const ml = Math.round(m[3] === 'ml' || (!m[3] && n > 20) ? n : n * 1000) + (m[1] ? now : 0)
  return ml <= LIMITS.water ? ml : null
}

interface Props<T> {
  name: string
  /** null is nothing yet. */
  value: number | null
  text: (value: number) => string
  /** It is in your hand, so it says at once what it is. */
  held: boolean
  live: boolean
  /** What stands in the field when you click the number, and what it shows while it is empty. */
  typed: string
  hint: string
  /** Which keyboard a phone brings up. */
  keys?: 'decimal' | 'numeric'
  /** What the words mean, or why they can't be read. */
  read: (text: string) => { is: T } | { why: string } | null
  onSet: (value: T) => void
  onDrop?: () => void
  /** Stands beside the field while you type. */
  beside?: ReactNode
  /** Beside the name, and beside the number. */
  corner?: ReactNode
  children?: ReactNode
}
/** The name and the number of one part. A click on the number types another one. */
export function Figure<T>({ name, value, text: say, held, live, typed, hint, keys, read, onSet, onDrop, beside, corner, children }: Props<T>) {
  const [text, setText] = useState<string | null>(null)
  const meant = text?.trim() ? read(text) : null
  const settle = () => {
    if (meant && 'is' in meant) onSet(meant.is)
    setText(null)
  }
  return (
    <div className="figure-line" data-typing={text !== null || undefined}>
      <h2>{name}</h2>
      <span className="figure-aim">{corner}</span>
      {text === null ? (
        <button type="button" className="big" disabled={!live} data-none={value === null || undefined} aria-label={`${name}: ${value === null ? 'nothing yet' : say(value)}. Click to type it`} {...still} onClick={() => setText(typed)}>
          {value === null ? '–' : held ? <span>{say(value)}</span> : <Roll value={value} text={say} />}
        </button>
      ) : (
        <span className="typing">
          <input
            className="big" autoFocus autoComplete="off" inputMode={keys} value={text} placeholder={hint} aria-label={`${name} that day`} data-puzzled={(!!text.trim() && !(meant && 'is' in meant)) || undefined}
            onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={settle}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== 'Escape') return
              e.preventDefault()
              e.stopPropagation()
              if (e.key === 'Escape') setText(null)
              else if (!text.trim() || (meant && 'is' in meant)) e.currentTarget.blur()
            }}
          />
          {beside}
          {onDrop && <button type="button" className="quiet" {...still} onClick={() => { setText(null); onDrop() }}>Take away</button>}
          {meant && 'why' in meant && <em role="alert">{meant.why}</em>}
        </span>
      )}
      {text === null && children && <span className="beside">{children}</span>}
    </div>
  )
}

/** A target, only if you want one. The app never suggests a number. */
export function Target({ habits, what }: { habits: Habits; what: Number_ | 'weight' }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const value = habits.aimOn(what, habits.today)
  const { unit } = habits
  const said = value === null ? '' : what === 'steps' ? value.toLocaleString() : what === 'water' ? mlText(value) : `${weightText(value)} ${unit}`
  const set = () => {
    const read = what === 'steps' ? readSteps(text, 0) : what === 'water' ? readMl(text) : readWeight(text, unit)
    if (read) habits.aim(what, read)
    setOpen(false)
  }
  return (
    <span className="answer aim">
      <button type="button" className="quiet" aria-expanded={open} {...still} onClick={() => { setText(said); setOpen(!open) }}>{value ? `Target ${said}` : 'Set a target'}</button>
      {open && (
        <Drop label={`Target for ${what}`} onClose={() => setOpen(false)}>
          <div className="choices">
            <input className="room-field" autoFocus aria-label={what === 'steps' ? 'Steps a day' : what === 'water' ? 'Water a day' : `Weight in ${unit}`} value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set() } }} />
            <span>{what === 'steps' ? 'steps a day' : what === 'water' ? 'a day' : unit}</span>
            <button type="button" className="choice" {...still} onClick={set}>Set</button>
            {value !== null && <button type="button" className="choice" {...still} onClick={() => { habits.aim(what, null); setOpen(false) }}>Take away</button>}
          </div>
        </Drop>
      )}
    </span>
  )
}
