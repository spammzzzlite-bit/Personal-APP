import { useRef, type ReactNode } from 'react'
import type { Steps, Weight } from '../data/format'
import { dayText } from '../data/dates'
import type { Daily } from './useDaily'

interface Props<T extends Weight | Steps> {
  daily: Daily<T>
  label: string
  hint: string
  /** After the number: its unit, or a button that changes it. */
  unit: ReactNode
  /** What the button says. */
  act: string
}
/** One number, big enough to be the only thing you have to look at. Enter logs it. */
export function NumberBox<T extends Weight | Steps>({ daily, label, hint, unit, act }: Props<T>) {
  const { draft, value } = daily
  return (
    <form
      className="number-box"
      onSubmit={(e) => {
        e.preventDefault()
        daily.save()
      }}
    >
      <input
        data-number inputMode="decimal" autoComplete="off" spellCheck={false} aria-label={label} placeholder={hint}
        value={draft?.text ?? ''} onChange={(e) => daily.begin(e.target.value)}
      />
      {unit}
      <button type="button" className="solid" disabled={value === null} onClick={daily.save}>{act}</button>
    </form>
  )
}

/** The day a number is for, and for a weigh-in the time. */
export function When<T extends Weight | Steps>({ daily, timed }: { daily: Daily<T>; timed?: boolean }) {
  const picker = useRef<HTMLInputElement>(null)
  const { draft, today } = daily
  if (!draft || draft.aim) return null
  return (
    <div className="when">
      <span className="date">
        <button type="button" className="token" onClick={() => picker.current?.showPicker()}>{draft.date === today ? 'Today' : dayText(draft.date, today)}</button>
        <input
          ref={picker} type="date" tabIndex={-1} aria-hidden="true" max={today} value={draft.date}
          onChange={(e) => e.target.value && e.target.value <= today && daily.adjust({ date: e.target.value })}
        />
      </span>
      {timed && <>at <input className="token" type="time" aria-label="Time" value={draft.time} onChange={(e) => e.target.value && daily.adjust({ time: e.target.value })} /></>}
    </div>
  )
}
