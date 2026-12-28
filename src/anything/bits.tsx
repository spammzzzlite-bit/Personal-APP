import type { ReactNode } from 'react'
import { fromKey } from '../data/dates'
import { dayName } from '../calendar/say'

/* What all previews are made of. */

/** The pane is this wide inside. Everything small in it is drawn to that. */
export const W = 268
export const letter = (date: string) => dayName(fromKey(date).getDay()).slice(0, 1)

/** Seven days as bars. The last one is the day it is about, and what was there before is marked in it. */
export function Bars({ days, values, was, tall = 54, letters = true }: { days: string[]; values: number[]; was?: number; tall?: number; letters?: boolean }) {
  const most = Math.max(1, ...values)
  const [wide, gap] = [W / days.length, days.length > 10 ? 2 : 6]
  const h = (v: number) => (v > 0 ? Math.max(3, (v / most) * tall) : 0)
  return (
    <svg className="any-bars" width={W} height={tall + (letters ? 18 : 2)} aria-hidden="true">
      {values.map((v, i) => {
        const last = i === values.length - 1
        return (
          <g key={days[i]} transform={`translate(${(i * wide).toFixed(1)} 0)`} data-last={last || undefined}>
            <rect className="any-bar" x={gap / 2} y={tall - h(v)} width={wide - gap} height={h(v)} rx={Math.min(3, h(v) / 2)} />
            {last && !!was && was < v && <path className="any-was" d={`M${gap / 2} ${tall - h(was)}h${wide - gap}`} />}
            {!v && <path className="any-none" d={`M${wide / 2 - 4} ${tall - 0.5}h8`} />}
            {letters && <text x={wide / 2} y={tall + 14}>{letter(days[i])}</text>}
          </g>
        )
      })}
    </svg>
  )
}
/** Four weeks as a line, with a mark for each day it was. */
export const Strip = ({ days, on }: { days: string[]; on: (date: string) => boolean }) => (
  <svg className="any-strip" width={W} height={14} aria-hidden="true">{days.map((d, i) => <rect key={d} data-on={on(d) || undefined} x={(i * W) / days.length + 1} y={on(d) ? 0 : 5} width={W / days.length - 2} height={on(d) ? 12 : 2} rx={1.5} />)}</svg>
)
export const Big = ({ children, then }: { children: ReactNode; then?: ReactNode }) => <p className="any-big">{then ? <><span>{children}</span><i>then</i><b>{then}</b></> : <b>{children}</b>}</p>
export const Part = ({ name, children }: { name: string; children: ReactNode }) => <section className="any-part"><h3>{name}</h3>{children}</section>
export const Pair = ({ name, children, strong }: { name: ReactNode; children?: ReactNode; strong?: boolean }) => <p className="any-pair" data-strong={strong || undefined}><span>{name}</span>{children && <b>{children}</b>}</p>
export const Head = ({ title, note }: { title: ReactNode; note?: ReactNode }) => <><h2>{title}</h2>{note && <p className="any-note">{note}</p>}</>
