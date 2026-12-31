import { useEffect, useRef, useState, type ReactNode } from 'react'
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
  /** What it usually is, while there is nothing: in dashes, and only there once you keep it. */
  shown?: string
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
  /** `asIs` when it is exactly what was offered. */
  onSet: (value: T, asIs: boolean) => void
  /** Enter on what is only offered, where that is not enough to save it: a weight nobody measured. */
  onNone?: () => void
  onDrop?: () => void
  /** One step up or down, or a different one with Shift. `at` is where the cursor stands. null when there is nothing to step from. */
  step?: (text: string, way: 1 | -1, far: boolean, at: number) => string | null
  /** On a page that goes through all of them: whether this one is in hand, and where it goes from here. `kept` after Enter. */
  open?: boolean
  onOpen?: (open: boolean) => void
  onGo?: (by: 1 | -1, kept: boolean) => boolean
  /** What stands in the field when there is nothing yet. Only Enter keeps it as it is. */
  offered?: string
  /** What the field says now, for the drawing. null when it is let go. */
  onTry?: (value: T | null) => void
  /** Words that are no such number go into the line for everything. */
  onWords?: (text: string) => void
  /** Stands beside the field while you type. */
  beside?: ReactNode
  /** Beside the name, and beside the number. */
  corner?: ReactNode
  children?: ReactNode
}
/** The name and the number of one part. A click on the number types another one. */
export function Figure<T>({ name, value, text: say, shown, held, live, typed, hint, keys, read, onSet, onNone, onDrop, step, open, onOpen, onGo, offered = '', onTry, onWords, beside, corner, children }: Props<T>) {
  const [words, setText] = useState<string | null>(null)
  const start = typed || offered
  // On a page that goes through them it is open when it is in hand.
  const text = open === undefined ? words : open && live ? words ?? start : null
  const meant = text?.trim() ? read(text) : null
  /** Nothing was typed or stepped yet. Whatever was is yours, also when it is the usual number again. */
  const asIs = !typed && !!offered && words === null
  const done = useRef(false)
  const shut = () => { done.current = true; setText(null); onTry?.(null) }
  const close = () => { shut(); onOpen?.(false) }
  useEffect(() => { if (open) done.current = false; else setText(null) }, [open])
  const change = (to: string) => {
    setText(to)
    const r = to.trim() ? read(to) : null
    onTry?.(r && 'is' in r ? r.is : null)
  }
  /** What was typed or stepped is saved wherever you go. What is only offered is not, unless you say so. */
  const settle = (kept: boolean) => {
    if (done.current) return
    const is = meant && 'is' in meant && (kept || !asIs) ? meant : null
    close()
    if (is && asIs && onNone) onNone()
    else if (is && text !== typed) onSet(is.is, asIs)
    else if (kept && !typed && !text?.trim()) onNone?.()
  }
  return (
    <div className="figure-line" data-typing={text !== null || undefined}>
      <h2>{name}</h2>
      <span className="figure-aim">{corner}</span>
      {text === null ? (
        <button type="button" className="big" disabled={!live} data-none={(value === null && !shown) || undefined} data-shown={(value === null && !!shown) || undefined} aria-label={`${name}: ${value === null ? `nothing yet${shown ? `, usually ${shown}` : ''}` : say(value)}. Click to type it`} {...still} onClick={() => { done.current = false; if (onOpen) onOpen(true); else setText(typed) }}>
          {value === null ? live && shown ? shown : '–' : held ? <span>{say(value)}</span> : <Roll value={value} text={say} />}
        </button>
      ) : (
        <span className="typing">
          <input
            className="big" autoFocus autoComplete="off" inputMode={keys} value={text} placeholder={hint} aria-label={`${name} that day`} data-puzzled={(!!text.trim() && !(meant && 'is' in meant)) || undefined} data-shown={asIs || undefined}
            style={{ width: text.length * 16 + 26 }}
            onFocus={(e) => e.target.select()} onChange={(e) => change(e.target.value)} onBlur={() => settle(false)}
            onKeyDown={(e) => {
              const way = { ArrowUp: 1, ArrowDown: -1 }[e.key] as 1 | -1 | undefined
              if (way && step) {
                e.preventDefault()
                e.stopPropagation()
                const el = e.currentTarget
                const [from, to] = [el.selectionStart ?? 0, el.selectionEnd ?? 0]
                const whole = to - from === text.length
                const next = step(text.trim() || hint, way, e.shiftKey, whole ? text.length : to)
                if (next === null || next === text.trim()) return
                change(next)
                requestAnimationFrame(() => (whole ? el.select() : el.setSelectionRange(from, from)))
                return
              }
              if (e.key === 'Tab' && onGo) {
                settle(false)
                if (onGo(e.shiftKey ? -1 : 1, false)) e.preventDefault()
                e.stopPropagation()
                return
              }
              if (e.key !== 'Enter' && e.key !== 'Escape') return
              e.preventDefault()
              e.stopPropagation()
              if (e.key === 'Escape') return close()
              if (text.trim() && !(meant && 'is' in meant)) {
                if (!onWords || (meant && 'why' in meant && /^[\d\s:.,]+$/.test(text))) return
                close()
                return onWords(text)
              }
              if (e.repeat) return
              settle(true)
              onGo?.(1, true)
            }}
          />
          {beside}
          {onDrop && <button type="button" className="quiet" {...still} onClick={() => { close(); onDrop() }}>Take away</button>}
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
