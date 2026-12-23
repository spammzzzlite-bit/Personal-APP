import { useLayoutEffect, useRef } from 'react'
import { EARLY } from '../data/dates'

/** A time you can type. Half past one at night is "25:30" in the data, and simply 1:30 AM here. */
export function TimeField({ value, label, onSet, onKeyDown }: { value: string; label: string; onSet: (time: string) => void; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void }) {
  const el = useRef<HTMLInputElement>(null)
  const hour = Number(value.slice(0, 2))
  const shown = hour < 24 ? value : `${String(hour - 24).padStart(2, '0')}${value.slice(2)}`
  // While it is half typed the browser says it is empty. Putting the old time back then would swallow what comes next.
  const show = () => void (el.current && el.current.value !== shown && (el.current.value = shown))
  useLayoutEffect(show, [shown])
  return (
    <input
      ref={el} className="token" type="time" aria-label={label} defaultValue={shown} onKeyDown={onKeyDown} onBlur={() => el.current?.value || show()}
      onChange={(e) => {
        const typed = e.target.value
        if (!typed) return
        const h = Number(typed.slice(0, 2))
        onSet(h < EARLY ? `${h + 24}${typed.slice(2)}` : typed)
      }}
    />
  )
}
