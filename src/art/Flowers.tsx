import type { ReactNode } from 'react'
import type { AreaId } from '../data/sample'

const leaf = 'M0 -6C4 -6 7 -8 8 -12C3 -12 0 -10 0 -6ZM0 -3C-4 -3 -7 -5 -8 -9C-3 -9 0 -7 0 -3Z'
/** One kind of flower per area. The stem stands on 0,0 and the head is around y = -22. */
const heads: Record<AreaId, ReactNode> = {
  // tulip
  health: <path d="M-7 -28L-3.5 -24L0 -29L3.5 -24L7 -28C8.5 -19 5 -15 0 -15S-8.5 -19 -7 -28Z" fill="var(--peg-health)" />,
  // bellflower
  college: <path d="M0 -29C5 -29 5.5 -24 6 -20L9 -15L4.5 -16.5L0 -14L-4.5 -16.5L-9 -15L-6 -20C-5.5 -24 -5 -29 0 -29Z" fill="var(--peg-college)" />,
  // daisy
  calendar: (
    <>
      <g fill="var(--peg-calendar)">
        {[0, 60, 120].map((a) => (
          <rect key={a} x={-8.5} y={-2.8} width={17} height={5.6} rx={2.8} transform={`translate(0 -21) rotate(${a})`} />
        ))}
      </g>
      <circle cy={-21} r={3} fill="var(--peg-money)" />
    </>
  ),
  // sunflower
  money: (
    <>
      <g fill="var(--peg-money)">
        {[0, 30, 60].map((a) => (
          <rect key={a} x={-6.2} y={-6.2} width={12.4} height={12.4} rx={1.5} transform={`translate(0 -21) rotate(${a})`} />
        ))}
      </g>
      <circle cy={-21} r={3.8} fill="var(--line)" />
    </>
  ),
}

/** Growing out of a finished block: one flower for every hour of it. */
export function Flowers({ area, left, width, hours }: { area: AreaId; left: number; width: number; hours: number }) {
  const count = Math.max(1, Math.round(hours))
  return (
    <svg className="flowers" style={{ left }} width={width} height={30} viewBox={`0 -30 ${width} 30`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${(width * (i + 0.5)) / count} 0) scale(${i % 2 ? 0.86 : 1})`}>
          <path d="M0 2V-18" stroke="currentColor" strokeWidth={2.2} />
          <path d={leaf} fill="currentColor" />
          {heads[area]}
        </g>
      ))}
    </svg>
  )
}
