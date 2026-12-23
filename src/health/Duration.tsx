import { useEffect, useState } from 'react'
import { durationText, parseDuration } from './workouts'

/** Type "70", "1h 10" or "1:10"; the up and down keys step by five minutes. */
export function Duration({ minutes, onChange }: { minutes: number; onChange: (minutes: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => setText(null), [minutes])
  const settle = () => {
    const read = text === null ? null : parseDuration(text)
    if (read) onChange(read)
    setText(null)
  }
  return (
    <input
      className="room-field length" aria-label="Duration" value={text ?? durationText(minutes)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={settle}
      onKeyDown={(e) => {
        const by = { ArrowUp: 5, ArrowDown: -5 }[e.key]
        if (!by) return
        e.preventDefault()
        onChange(Math.max(5, Math.min(1440, ((text === null ? null : parseDuration(text)) ?? minutes) + by)))
      }}
    />
  )
}
