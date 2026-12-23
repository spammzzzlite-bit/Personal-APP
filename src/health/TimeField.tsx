import { EARLY } from '../data/dates'

/** A time you can type. Half past one at night is "25:30" in the data, and simply 1:30 AM here. */
export function TimeField({ value, label, onSet, onKeyDown }: { value: string; label: string; onSet: (time: string) => void; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void }) {
  const hour = Number(value.slice(0, 2))
  return (
    <input
      className="token" type="time" aria-label={label} value={hour < 24 ? value : `${String(hour - 24).padStart(2, '0')}${value.slice(2)}`} onKeyDown={onKeyDown}
      onChange={(e) => {
        const typed = e.target.value
        if (!typed) return
        const h = Number(typed.slice(0, 2))
        onSet(h < EARLY ? `${h + 24}${typed.slice(2)}` : typed)
      }}
    />
  )
}
