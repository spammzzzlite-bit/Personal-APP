import { useRef, type ReactNode } from 'react'
import type { Stage } from '../layout'
import { MARGIN } from '../layout'
import { addDays, dayText, fromKey } from '../data/dates'
import { gymPlaces } from './places'
import { DAYS } from './useDays'

export function dayBox(stage: Stage, index: number) {
  const width = (stage.w - 2 * MARGIN) / DAYS
  return { left: MARGIN + index * width, width }
}
/** Where a date lies along the row, or null when it isn't on it. */
export function dayAt(stage: Stage, x: number, today: string, back: number): string | null {
  const { width } = dayBox(stage, 0)
  const i = Math.floor((x - MARGIN) / width)
  return i < 0 || i >= DAYS ? null : addDays(today, i - DAYS + 1 - back)
}

interface RowProps {
  stage: Stage
  today: string
  back: number
  /** The day that is open, or being written on. */
  here: string
  pinned: string | null
  burst: { key: number; date: string } | null
  setHovered: (date: string | null) => void
  setBack: (to: (back: number) => number) => void
  choose: (date: string) => void
  /** What a day holds: its colour class, what lies on its board, and words for it. */
  board: (date: string) => { tone?: string; done: boolean; names: string; later?: boolean; children?: ReactNode }
}

/** The floor you stand on, in the places that still have the old look: one board per day. */
export function DayRow({ stage, today, back, here, pinned, burst, setHovered, setBack, choose, board }: RowProps) {
  const { top, height } = gymPlaces(stage).days
  const end = addDays(today, -back)
  const wheel = useRef(0)
  return (
    <div
      className="days"
      style={{ top, height }}
      onPointerLeave={() => setHovered(null)}
      onWheel={(e) => {
        wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        const by = Math.trunc(wheel.current / 26)
        if (!by) return
        wheel.current -= by * 26
        setHovered(null)
        setBack((b) => Math.max(0, b - by))
      }}
    >
      <button type="button" className="shift" style={{ left: 10 }} aria-label="Earlier days" onClick={() => setBack((b) => b + 14)}>
        <Arrow />
      </button>
      {Array.from({ length: DAYS }, (_, i) => addDays(end, i - DAYS + 1)).map((date, i) => {
        const { tone, done, names, later, children } = board(date)
        const d = fromKey(date)
        const first = i === 0 || d.getDate() === 1
        return (
          <button
            key={date}
            type="button"
            className={`day ${tone ?? ''}`}
            style={dayBox(stage, i)}
            data-done={done || undefined}
            data-later={later || undefined}
            data-here={here === date || undefined}
            data-burst={burst?.date === date ? (burst.key % 2 ? 'a' : 'b') : undefined}
            aria-label={`${dayText(date, today)}${names ? `, ${names}` : ''}`}
            aria-pressed={pinned === date}
            onPointerEnter={() => setHovered(date)}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => choose(date)}
          >
            <span className={first ? 'board wide' : 'board'}>
              {first ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : d.getDate()}
              {children}
            </span>
          </button>
        )
      })}
      {back > 0 && (
        <button type="button" className="shift later" style={{ right: 10 }} aria-label="Later days" onClick={() => setBack((b) => Math.max(0, b - 14))}>
          <Arrow />
        </button>
      )}
    </div>
  )
}

export const Arrow = () => (
  <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true">
    <path d="M11 3L4 10L11 17" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
