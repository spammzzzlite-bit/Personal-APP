import { clamp } from '../motion'

/** A shaker that fills up. 92 wide, stands on y = 0. */
export function Shaker({ share, color, id }: { share: number; color: string; id: string }) {
  const h = 172
  const body = `M6 ${-h}H86L80 -10Q79 0 68 0H24Q13 0 12 -10Z`
  const level = clamp(share) * (h - 8)
  return (
    <g>
      <clipPath id={id}>
        <path d={body} />
      </clipPath>
      <path d={body} fill="var(--health-soft)" />
      <g clipPath={`url(#${id})`}>
        <rect y={-level} width={92} height={level + 2} fill={color} />
        <path d={[0.25, 0.5, 0.75].map((f) => `M58 ${-f * (h - 8)}H92`).join('')} stroke="var(--line)" strokeWidth={3} opacity={0.55} />
      </g>
      <path d={body} fill="none" stroke="var(--line)" strokeWidth={4} strokeLinejoin="round" />
      <path d={`M0 ${-h - 24}Q0 ${-h - 30} 6 ${-h - 30}H86Q92 ${-h - 30} 92 ${-h - 24}V${-h + 4}H0Z`} fill="var(--line)" />
      <path d={`M18 ${-h - 30}V${-h - 44}Q18 ${-h - 50} 24 ${-h - 50}H40Q46 ${-h - 50} 46 ${-h - 44}V${-h - 30}Z`} fill="var(--line)" />
    </g>
  )
}

/** Two-tone capsule when taken, an empty shell when not. Centred on 0,0. */
export function Capsule({ taken, color }: { taken: boolean; color: string }) {
  return (
    <g transform="rotate(-32)" stroke="var(--line)" strokeWidth={4} strokeLinejoin="round">
      <rect x={-42} y={-19} width={84} height={38} rx={19} fill={taken ? 'var(--paper)' : 'var(--health-soft)'} strokeDasharray={taken ? undefined : '7 6'} />
      {taken && <path d="M0 -19H23A19 19 0 0 1 23 19H0Z" fill={color} />}
    </g>
  )
}

/** One shoe print, heel at the bottom. Centred on 0,0. */
export const Print = ({ filled }: { filled: boolean }) => (
  <path
    d="M0 -25C9 -25 13 -17 12 -8C11 -2 8 2 8 7H-7C-7 2 -11 -2 -12 -9C-13 -18 -8 -25 0 -25ZM-7 12H8C9 20 6 26 1 26C-5 26 -8 20 -7 12Z"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth={2.6}
    strokeLinejoin="round"
    opacity={filled ? 1 : 0.6}
  />
)
