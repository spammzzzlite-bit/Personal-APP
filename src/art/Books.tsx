import type { CSSProperties, ReactNode } from 'react'
import { courses, type CourseId } from '../data/sample'

export const courseColor: Record<CourseId, { fill: string; trim: string; text: string }> = {
  dragon: { fill: 'var(--health)', trim: 'var(--health-deep)', text: 'var(--on-health)' },
  moon: { fill: 'var(--paper)', trim: 'var(--college-soft)', text: 'var(--on-paper)' },
  kite: { fill: 'var(--money)', trim: 'var(--money-deep)', text: 'var(--on-money)' },
  naps: { fill: 'var(--college-soft)', trim: 'var(--college-deep)', text: 'var(--on-college-soft)' },
}

/** One emblem per course, about 60 units across. */
const emblems: Record<CourseId, ReactNode> = {
  // a flame
  dragon: <path d="M2 -32C6 -16 24 -10 22 10C21 24 11 31 0 31C-12 31 -22 23 -22 9C-22 -1 -15 -6 -13 -15C-7 -12 -4 -7 -4 -1C2 -8 4 -20 2 -32ZM0 25C6 25 10 21 10 15C10 8 3 5 2 -1C-3 4 -10 8 -10 16C-10 21 -6 25 0 25Z" fillRule="evenodd" />,
  // a cratered moon
  moon: <path d="M0 -29A29 29 0 1 0 0 29A29 29 0 1 0 0 -29ZM-9 -14A7 7 0 1 1 -9 0A7 7 0 1 1 -9 -14ZM12 -4A5 5 0 1 1 12 6A5 5 0 1 1 12 -4ZM1 10A6 6 0 1 1 1 22A6 6 0 1 1 1 10Z" fillRule="evenodd" />,
  // a kite and its tail
  kite: <path d="M0 -34L21 -8L0 20L-21 -8ZM-2 21H2C2 27 10 28 8 36L4 35C5 31 -2 29 -2 21Z" />,
  // three zeds
  naps: <path d="M-22 4H2V10L-12 26H2V32H-22V26L-8 10H-22ZM2 -14H20V-9L10 3H20V8H2V3L12 -9H2ZM14 -32H27V-28L20 -20H27V-16H14V-20L21 -28H14Z" />,
}

interface Spine {
  id: CourseId
  x: number
  t: number
  l: number
}
const sizes: [CourseId, number, number][] = [
  ['dragon', 116, 372],
  ['moon', 92, 336],
  ['kite', 104, 396],
  ['naps', 88, 344],
]
let at = 0
export const spines: Spine[] = sizes.map(([id, t, l]) => {
  const spine = { id, x: at, t, l }
  at += t + 5
  return spine
})
export const booksWidth = at - 5

interface Props {
  picked: CourseId | null
  onPick?: (id: CourseId | null) => void
  /** Nudge the books up one after another. */
  lifted?: boolean
  /** How far each book stands below the top of the hill. */
  drops: number[]
}

/** This semester's four courses. Stands on y = 0, starting at x = 0. */
export function Books({ picked, onPick, lifted, drops }: Props) {
  return (
    <g onPointerLeave={onPick && (() => onPick(null))}>
      {spines.map(({ id, x, t, l }, i) => {
        const course = courses.find((c) => c.id === id)!
        const c = courseColor[id]
        const up = picked === id ? -30 : lifted ? -16 : 0
        return (
          <g key={id} className="settle" style={{ '--x': `${x}px`, '--drop': `${drops[i]}px` } as CSSProperties}>
            <g
              className="slide"
              style={{ transform: `translateY(${up}px)`, transitionDelay: lifted ? `${i * 45}ms` : '0ms' }}
              onPointerEnter={onPick && (() => onPick(id))}
            >
              <path d={`M0 8V${-l + 7}Q0 ${-l} 7 ${-l}H${t - 7}Q${t} ${-l} ${t} ${-l + 7}V8Z`} fill={c.fill} />
              <rect y={-l + 20} width={t} height={7} fill={c.trim} />
              <rect y={-34} width={t} height={7} fill={c.trim} />
              <rect y={-22} width={t} height={3} fill={c.trim} />
              <g transform={`translate(${t / 2} ${-l + 68}) scale(${Math.min(0.94, t / 112)})`} fill={c.text}>
                {emblems[id]}
              </g>
              <text
                transform={`translate(${t / 2} ${-48}) rotate(-90)`}
                className="spine-title"
                dominantBaseline="central"
                fontSize={Math.min(34, t * 0.33, (l - 152) / (course.name.length * 0.475))}
                style={{ fill: c.text }}
              >
                {course.name}
              </text>
            </g>
          </g>
        )
      })}
    </g>
  )
}
