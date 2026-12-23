import { signOf } from '../todos/signs'

const signs = {
  exam: 'M0 -29A29 29 0 1 0 0 29A29 29 0 1 0 0 -29ZM0 -21A21 21 0 1 1 0 21A21 21 0 1 1 0 -21ZM-4 -15H4V-2L14 6L9 12L-4 3Z',
  due: 'M-22 -30H-15V-26H24L14 -11L24 4H-15V30H-22Z',
  class: 'M-28 -24H28V14H5L15 28H7L0 18L-7 28H-15L-5 14H-28ZM-20 -16V6H20V-16Z',
  other: 'M-5 -26H5V-5H26V5H5V26H-5V5H-26V-5H-5Z',
} as const
/** The small drawing of a kind of thing. */
export function Icon({ id, kind, size = 18 }: { id?: string; kind: string; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="-36 -36 72 72" aria-hidden="true"><path d={signs[id as keyof typeof signs] ?? signOf(kind)} fillRule="evenodd" fill="currentColor" /></svg>
}
/** A tick in a small circle, or only the circle. */
export function Check({ on, size = 18 }: { on: boolean; size?: number }) {
  return (
    <svg className="check-ring" data-on={on || undefined} width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true">
      <circle r={8.4} /><path d="M-3.9 0.3L-1.2 3.1L4.1 -2.9" />
    </svg>
  )
}
export const Arrow = ({ to }: { to: 'left' | 'right' }) => (
  <svg width={10} height={16} viewBox="0 0 10 16" aria-hidden="true"><path d={to === 'left' ? 'M8 2L2 8L8 14' : 'M2 2L8 8L2 14'} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
)
