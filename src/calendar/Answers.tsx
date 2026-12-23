import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TimeField } from '../health/TimeField'
import { durationText } from '../health/workouts'

/* What an answer looks like, in the Calendar's boxes and in Health: one word, and the others when you click it. */

export const long = (m: number) => (m === 90 ? '1½ h' : durationText(m))
/** Clicking an answer leaves you where you are typing. */
export const still = { onPointerDown: (e: React.PointerEvent) => e.preventDefault() }

export function Choice({ on, off, onClick, children }: { on: boolean; off?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="choice" aria-pressed={on} disabled={off} {...still} onClick={onClick}>{children}</button>
}
/** One answer as it is now. A click on it shows the others. */
export function Fact({ id, open, setOpen, label, children }: { id: string; open: string | null; setOpen: (id: string | null) => void; label: string; children: ReactNode }) {
  return <button type="button" className="fact" data-fact={id} aria-label={label} aria-expanded={open === id} {...still} onClick={() => setOpen(open === id ? null : id)}>{children}<svg width={10} height={7} viewBox="0 0 10 7" aria-hidden="true"><path d="M1 1.2L5 5.4L9 1.2" /></svg></button>
}
/** An exact time. It counts when you leave the field or press Enter, not with every digit. */
export function Exact({ value, label, onSet }: { value: string; label: string; onSet: (time: string) => void }) {
  const [typed, setTyped] = useState(value)
  /** Typing the time that is there already says that it is exact. */
  const touched = useRef(false)
  useEffect(() => setTyped(value), [value])
  const done = () => {
    if (touched.current || typed !== value) onSet(typed)
    touched.current = false
  }
  return <span className="exact" onBlur={done} onKeyDown={(e) => { if (/^[\dap]$/i.test(e.key)) touched.current = true }}><TimeField value={typed} label={label} onSet={setTyped} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); done() } }} /></span>
}
