import type { CSSProperties } from 'react'

const R = 46
const TILT = 13
export const COIN = 19
export const PITCH = 118

interface Item {
  what: string
  coins: number
}
interface Props {
  stacks: { day: number; items: Item[]; total: number }[]
  picked: number | null
  onPick?: (day: number | null) => void
  lifted?: boolean
  /** How far each stack stands below the top of the hill. */
  drops: number[]
}
export const coinsWidth = PITCH * 6 + R * 2

/** Seven days of spending, one stack a day, one coin per coin. Stands on y = 0. */
export function Coins({ stacks, picked, onPick, lifted, drops }: Props) {
  return (
    <g onPointerLeave={onPick && (() => onPick(null))}>
      {stacks.map(({ day, items, total }, i) => {
        const open = picked === day
        let n = 0
        return (
          <g
            key={day}
            className="settle"
            style={{ '--x': `${R + i * PITCH}px`, '--drop': `${drops[i]}px` } as CSSProperties}
            onPointerEnter={onPick && (() => onPick(day))}
          >
            {onPick && <rect x={-PITCH / 2} y={-360} width={PITCH} height={360} fill="transparent" />}
            {items.map((item, g) =>
              Array.from({ length: item.coins }, (_, c) => {
                const k = n++
                const last = k === total - 1
                const y = -k * COIN - (open ? g * 40 + 6 : lifted ? k * 1.6 : 0)
                return (
                  <g key={`${g}-${c}`} className="slide" style={{ transform: `translate(${(((k * 7) % 5) - 2) * 1.3}px, ${y}px)`, transitionDelay: `${k * 8}ms` }}>
                    <path
                      d={`M${-R} ${-COIN}V0A${R} ${TILT} 0 0 0 ${R} 0V${-COIN}Z`}
                      fill={g % 2 ? 'var(--money-soft)' : 'var(--paper)'}
                      stroke="var(--line)"
                      strokeWidth={2.4}
                    />
                    <path d={edge} stroke="var(--line)" strokeWidth={1.4} />
                    <ellipse cy={-COIN} rx={R} ry={TILT} fill={g % 2 ? 'var(--money-soft)' : 'var(--paper)'} stroke="var(--line)" strokeWidth={2.4} />
                    {(last || c === item.coins - 1) && (
                      <ellipse cy={-COIN} rx={R - 11} ry={TILT - 4} fill="none" stroke="var(--line)" strokeWidth={2} strokeDasharray="2 4" />
                    )}
                  </g>
                )
              }),
            )}
          </g>
        )
      })}
    </g>
  )
}

/** Reeding on the rim. */
const edge = Array.from({ length: 17 }, (_, k) => {
  const a = ((k + 1) / 18) * Math.PI
  const x = R * Math.cos(a)
  const y = TILT * Math.sin(a)
  return `M${x.toFixed(1)} ${(y - COIN + 3).toFixed(1)}V${(y - 2).toFixed(1)}`
}).join('')

/** An empty jar, waiting for a decision. Stands on y = 0. */
export function Jar({ x, w, h, label }: { x: number; w: number; h: number; label: string }) {
  return (
    <g transform={`translate(${x} 0)`} className="jar">
      <path
        d={`M${w * 0.2} ${-h + 16}V${-h + 26}C${w * 0.2} ${-h + 44} 0 ${-h + 44} 0 ${-h + 70}V-18Q0 0 18 0H${w - 18}Q${w} 0 ${w} -18V${-h + 70}C${w} ${-h + 44} ${w * 0.8} ${-h + 44} ${w * 0.8} ${-h + 26}V${-h + 16}Z`}
        fill="var(--money-soft)"
        stroke="var(--on-money)"
        strokeWidth={3}
      />
      <rect x={w * 0.14} y={-h} width={w * 0.72} height={20} rx={5} fill="var(--on-money)" />
      <text x={w / 2} y={-h * 0.36} className="jar-mark">?</text>
      <text x={w / 2} y={29} className="jar-label">{label}</text>
    </g>
  )
}
