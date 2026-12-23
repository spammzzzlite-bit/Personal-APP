import { useState } from 'react'
import { still } from '../calendar/Answers'
import { LIMITS } from '../data/format'
import { Drop } from '../health/Drop'
import { Roll } from '../Roll'
import { readSteps } from '../steps/walks'
import { mlText, sayOf, type Habits, type Number_ } from './useHabits'

/** Reads "2.5", "2.5 l", "750" or "750 ml". A small number is litres. */
export function readMl(text: string, now = 0): number | null {
  const m = text.trim().toLowerCase().replace(/(\d),(\d{3})\b/, '$1$2').replace(',', '.').match(/^(\+)?\s*(\d+(?:\.\d+)?)\s*(l|litres?|liters?|ml)?$/)
  if (!m) return null
  const n = Number(m[2])
  const ml = Math.round(m[3] === 'ml' || (!m[3] && n > 20) ? n : n * 1000) + (m[1] ? now : 0)
  return ml <= LIMITS.water ? ml : null
}

/** The name and the number of one of the two, with its target. A click on the number types another one. */
export function Amount({ habits, what, value }: { habits: Habits; what: Number_; value: number }) {
  const [text, setText] = useState<string | null>(null)
  const read = (t: string) => (what === 'steps' ? readSteps(t, value) : readMl(t, value))
  const settle = () => {
    const to = text === null || !text.trim() ? null : read(text)
    if (to !== null) habits.put(what, to)
    setText(null)
  }
  const name = what === 'steps' ? 'Steps' : 'Water'
  const live = habits.day === habits.on
  return (
    <div className="amount">
      <h2>{name}</h2>
      {text === null ? (
        <button type="button" className="big" disabled={!live} data-none={!value || undefined} aria-label={`${name}: ${sayOf(what, value)}. Click to type it`} {...still} onClick={() => setText(value ? (what === 'steps' ? String(value) : mlText(value)) : '')}>
          {habits.pulling?.what === what ? <span>{what === 'steps' ? value.toLocaleString() : mlText(value)}</span> : <Roll value={value} text={(n) => (what === 'steps' ? Math.round(n).toLocaleString() : mlText(Math.round(n / 10) * 10))} />}
        </button>
      ) : (
        <input
          className="big" autoFocus autoComplete="off" value={text} placeholder={what === 'steps' ? '6,000' : '2 l'} aria-label={`${name} that day`} data-puzzled={(!!text.trim() && read(text) === null) || undefined}
          onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={settle}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== 'Escape') return
            e.preventDefault()
            e.stopPropagation()
            if (e.key === 'Escape') setText(null)
            else e.currentTarget.blur()
          }}
        />
      )}
      <Target habits={habits} what={what} />
    </div>
  )
}

/** A target, only if you want one. The app never suggests a number. */
function Target({ habits, what }: { habits: Habits; what: Number_ }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const value = habits.aimOn(what, habits.today)
  const said = value === null ? '' : what === 'steps' ? value.toLocaleString() : mlText(value)
  const set = () => {
    const read = what === 'steps' ? readSteps(text, 0) : readMl(text)
    if (read) habits.aim(what, read)
    setOpen(false)
  }
  return (
    <span className="answer aim">
      <button type="button" className="quiet" aria-expanded={open} {...still} onClick={() => { setText(said); setOpen(!open) }}>{value ? `Target ${said}` : 'Set a target'}</button>
      {open && (
        <Drop label={`Target for ${what}`} onClose={() => setOpen(false)}>
          <div className="choices">
            <input className="room-field" autoFocus aria-label={what === 'steps' ? 'Steps a day' : 'Water a day'} value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set() } }} />
            <span>{what === 'steps' ? 'steps a day' : 'a day'}</span>
            <button type="button" className="choice" {...still} onClick={set}>Set</button>
            {value !== null && <button type="button" className="choice" {...still} onClick={() => { habits.aim(what, null); setOpen(false) }}>Take away</button>}
          </div>
        </Drop>
      )}
    </span>
  )
}
