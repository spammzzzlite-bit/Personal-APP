import type { CSSProperties } from 'react'
import type { AreaId } from '../data/sample'
import { signOf } from '../todos/signs'
import { arch, as } from './shapes'

const glass = (area: AreaId) => (area === 'calendar' ? ['var(--paper)', 'var(--calendar-soft)', 'var(--paper)'] : [`var(--${area})`, `var(--${area}-soft)`, `var(--${area}-deep)`])
const onGlass = (area: AreaId) => (area === 'calendar' ? 'var(--on-paper)' : `var(--on-${area})`)

interface Props {
  id: string
  kind: string
  area: AreaId
  w: number
  h: number
  done: boolean
  /** Just ticked: the colour pours in. */
  fresh?: boolean
  /** The outline of what isn't done yet, what is behind it, and its drawing. */
  line: string
  pane: string
  sign: string
  /** What was planned, when it turned out differently: from the left edge. */
  plan?: { x: number; w: number }
  small?: boolean
}
/** One thing in a window: a dashed arch while it is planned, leaded glass once it is done. The origin is the left of its foot. */
export function Stand({ id, kind, area, w, h, done, fresh, line, pane, sign, plan, small }: Props) {
  const [base, soft, deep] = glass(area)
  const mid = w / 2
  const size = small ? Math.min(0.36, (w - 7) / 72) : Math.min(0.9, (w - 9) / 72)
  const clip = `glass-${id}`
  const move = (d: string): CSSProperties => as(d)
  return (
    <svg className="stand" width={1} height={1} aria-hidden="true">
      {done ? (
        <g className="glass" data-fresh={fresh || undefined}>
          <clipPath id={clip}><path style={move(arch(w, h))} /></clipPath>
          <g clipPath={`url(#${clip})`}>
            <path style={move(arch(w, h))} fill={base} />
            <path style={move(`M0 0V${-h * 0.38}L${mid} 0Z`)} fill={deep} />
            <path style={move(`M${w} ${-h}V${-h * 0.44}L${mid} ${-h}Z`)} fill={soft} />
            {!small && <path style={move(`M0 ${-h * 0.38}L${mid} 0M${w} ${-h * 0.44}L${mid} ${-h}`)} stroke="var(--ink)" strokeWidth={3} fill="none" />}
          </g>
          <path className="lead" style={move(arch(w, h))} fill="none" stroke="var(--ink)" strokeWidth={small ? 2.6 : 4} />
        </g>
      ) : <path className="open" style={move(arch(w, h))} fill={pane} stroke={line} strokeWidth={small ? 2.4 : 3.5} strokeDasharray={small ? '6 5' : '9 7'} />}
      {plan && <path className="open" transform={`translate(${plan.x} 0)`} style={move(arch(plan.w, h + (small ? 3 : 9)))} fill="none" stroke={line} strokeWidth={small ? 2 : 3} strokeDasharray={small ? '5 4' : '9 7'} />}
      <g className="mark" style={{ transform: `translate(${mid.toFixed(1)}px, ${(-h * (small ? 0.44 : 0.42)).toFixed(1)}px) scale(${size.toFixed(3)})` }}>
        <path d={signOf(kind)} fillRule="evenodd" fill={done ? onGlass(area) : sign} />
      </g>
    </svg>
  )
}
